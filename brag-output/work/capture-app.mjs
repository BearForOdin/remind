import { spawn } from 'child_process'
import fs from 'fs'
import path from 'path'

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const OUT_DIR = path.resolve('brag-output/work/screens')
const PROFILE_DIR = path.resolve('brag-output/work/chrome-profile-cap')
const PORT = 9227
const URL = 'http://localhost:3000/pruai'

fs.mkdirSync(OUT_DIR, { recursive: true })
fs.mkdirSync(PROFILE_DIR, { recursive: true })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function getWsUrl() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`)
      const list = await res.json()
      const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl)
      if (page) return page.webSocketDebuggerUrl
    } catch {}
    await sleep(250)
  }
  throw new Error('Could not connect to Chrome CDP')
}

function createCDP(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl)
    let id = 0
    const pending = new Map()
    ws.onopen = () => {
      const send = (method, params = {}) =>
        new Promise((res, rej) => {
          const cid = ++id
          pending.set(cid, { res, rej })
          ws.send(JSON.stringify({ id: cid, method, params }))
        })
      resolve({ send, close: () => ws.close() })
    }
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data)
      if (msg.id && pending.has(msg.id)) {
        const { res, rej } = pending.get(msg.id)
        pending.delete(msg.id)
        if (msg.error) rej(new Error(msg.error.message))
        else res(msg.result)
      }
    }
    ws.onerror = reject
  })
}

async function evalJs(cdp, expr) {
  const res = await cdp.send('Runtime.evaluate', {
    expression: expr,
    returnByValue: true,
    awaitPromise: true,
  })
  if (res.exceptionDetails) {
    throw new Error(res.exceptionDetails.text || 'JS error')
  }
  return res.result?.value
}

async function waitForText(cdp, text, timeoutMs = 20000) {
  const start = Date.now()
  let lastSnippet = ''
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await evalJs(
        cdp,
        `document.body ? document.body.innerText : ''`
      )
      if (typeof res === 'string') {
        lastSnippet = res.slice(0, 180)
        if (res.includes(text)) return true
      }
    } catch {}
    await sleep(300)
  }
  throw new Error(`Timed out waiting for text: ${text}. Body snippet: ${JSON.stringify(lastSnippet)}`)
}

async function waitForHydration(cdp, timeoutMs = 25000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    const ready = await evalJs(
      cdp,
      `(() => {
        const b = Array.from(document.querySelectorAll('button')).find(x => (x.innerText || '').includes('Pay GHS'))
        if (!b) return false
        return Object.keys(b).some(k => k.startsWith('__reactProps') || k.startsWith('__reactFiber'))
      })()`
    )
    if (ready) return true
    await sleep(300)
  }
  throw new Error('Timed out waiting for React hydration on Pay GHS button')
}

async function clickButtonContaining(cdp, label) {
  const rect = await evalJs(
    cdp,
    `(() => {
      const btns = Array.from(document.querySelectorAll('button'))
      const target = btns.find(b => (b.innerText || '').trim().includes(${JSON.stringify(label)}))
      if (!target) return null
      const r = target.getBoundingClientRect()
      target.click()
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, label: target.innerText.trim() }
    })()`
  )
  if (!rect) throw new Error(`Button not found: ${label}`)
  return rect
}

async function hideDevOverlays(cdp) {
  await evalJs(
    cdp,
    `(() => {
      const style = document.getElementById('pruai-cap-style') || document.createElement('style')
      style.id = 'pruai-cap-style'
      style.textContent = 'nextjs-portal, #__next-build-indicator, [data-nextjs-dialog-overlay], [data-nextjs-toast] { display: none !important; opacity: 0 !important; visibility: hidden !important; }'
      document.head.appendChild(style)
      window.scrollTo(0, 0)
    })()`
  )
}

async function snap(cdp, filename) {
  await evalJs(cdp, 'window.scrollTo(0, 0)')
  await sleep(350)
  const { data } = await cdp.send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: false,
  })
  const out = path.join(OUT_DIR, filename)
  fs.writeFileSync(out, Buffer.from(data, 'base64'))
  console.log('CAPTURED:', filename)
}

async function main() {
  // Ensure clean demo state before capturing
  await fetch('http://127.0.0.1:3000/api/pruai/reset', { method: 'POST' })

  const chrome = spawn(
    CHROME,
    [
      `--remote-debugging-port=${PORT}`,
      `--user-data-dir=${PROFILE_DIR}`,
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--window-size=1440,860',
      'about:blank',
    ],
    { stdio: 'ignore' }
  )

  try {
    const wsUrl = await getWsUrl()
    const cdp = await createCDP(wsUrl)

    await cdp.send('Page.enable')
    await cdp.send('Runtime.enable')
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 860,
      deviceScaleFactor: 2,
      mobile: false,
    })

    await cdp.send('Page.navigate', { url: URL })
    await waitForText(cdp, 'Recovered APE', 30000)
    await waitForHydration(cdp, 25000)
    await sleep(600)
    await hideDevOverlays(cdp)

    const coords = {}

    // 1. Initial Persistency Dashboard
    await snap(cdp, 's1_persistency_initial.png')

    // 2. Click "Pay GHS" inside WhatsApp simulator to open MoMo sheet
    coords.payBtn = await clickButtonContaining(cdp, 'Pay GHS')
    await waitForText(cdp, 'Confirm GHS', 6000)
    await sleep(400)
    await snap(cdp, 's2_momo_modal.png')

    // 3. Confirm MoMo Payment -> receipt + KPI update
    coords.confirmMomo = await clickButtonContaining(cdp, 'Confirm GHS')
    await waitForText(cdp, 'Prudential Receipt', 6000)
    await sleep(500)
    await snap(cdp, 's3_momo_paid.png')

    // 4. Switch to Agent Copilot tab
    coords.agentTab = await clickButtonContaining(cdp, 'Agent Copilot')
    await waitForText(cdp, 'Quote & Welcome Check', 6000)
    await sleep(400)
    await snap(cdp, 's4_agent_initial.png')

    // 5. Send Welcome Check & customer confirms in Twi ("Mepene So")
    coords.sendWelcome = await clickButtonContaining(
      cdp,
      'Send Welcome Check to WhatsApp'
    )
    await waitForText(cdp, 'Mepene So', 15000)
    await sleep(500)
    coords.confirmTerms = await clickButtonContaining(cdp, 'Mepene So')
    await waitForText(cdp, 'Wo policy confirmation awie', 15000)
    await sleep(500)
    await snap(cdp, 's5_agent_confirmed.png')

    // 6. Switch to Claims tab & Run Check on clean Hospital Cash claim
    coords.claimsTab = await clickButtonContaining(cdp, 'Claims')
    await waitForText(cdp, 'Run Check', 15000)
    await sleep(500)
    coords.runCheck1 = await clickButtonContaining(cdp, 'Run Check')
    await waitForText(cdp, 'Approve MoMo Payout', 15000)
    await sleep(500)
    await snap(cdp, 's6_claims_clean.png')

    // 7. Approve MoMo Payout -> instant receipt
    coords.approveClaim = await clickButtonContaining(
      cdp,
      'Approve MoMo Payout'
    )
    await waitForText(cdp, 'Claim Payout Sent', 15000)
    await sleep(500)
    await snap(cdp, 's7_claims_paid.png')

    // 8. Select Flagged Fraud Claim (Emmanuel Quartey) & Run Check
    coords.fraudCard = await clickButtonContaining(cdp, 'Emmanuel Quartey')
    await sleep(400)
    coords.runCheckFraud = await clickButtonContaining(cdp, 'Run Check')
    await waitForText(cdp, 'Flagged — Altered Receipt', 15000)
    await sleep(500)
    await snap(cdp, 's8_claims_fraud.png')

    fs.writeFileSync(
      path.join(OUT_DIR, 'coords.json'),
      JSON.stringify(coords, null, 2)
    )
    console.log('ALL CAPTURES COMPLETE')
    cdp.close()
  } finally {
    chrome.kill('SIGKILL')
    // Reset demo state back to clean initial defaults
    await fetch('http://127.0.0.1:3000/api/pruai/reset', { method: 'POST' })
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
