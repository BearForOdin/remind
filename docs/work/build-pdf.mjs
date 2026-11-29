import { spawn } from 'child_process'
import fs from 'fs'
import path from 'path'
import { pathToFileURL } from 'url'

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const HTML_PATH = path.resolve('docs/work/pruai-proposal.html')
const PDF_DOCS = path.resolve('docs/PruAI-Executive-Proposal.pdf')
const PDF_PUBLIC = path.resolve('public/PruAI-Executive-Proposal.pdf')
const PROFILE_DIR = path.resolve('docs/work/chrome-profile-pdf')
const PORT = 9228

fs.mkdirSync(PROFILE_DIR, { recursive: true })
fs.mkdirSync(path.dirname(PDF_DOCS), { recursive: true })
fs.mkdirSync(path.dirname(PDF_PUBLIC), { recursive: true })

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
  throw new Error('Chrome CDP unavailable for PDF build')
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

async function main() {
  const chrome = spawn(
    CHROME,
    [
      `--remote-debugging-port=${PORT}`,
      `--user-data-dir=${PROFILE_DIR}`,
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--allow-file-access-from-files',
      'about:blank',
    ],
    { stdio: 'ignore' }
  )

  try {
    const wsUrl = await getWsUrl()
    const cdp = await createCDP(wsUrl)
    await cdp.send('Page.enable')
    await cdp.send('Page.navigate', { url: pathToFileURL(HTML_PATH).href })
    await sleep(1600)

    const { data } = await cdp.send('Page.printToPDF', {
      printBackground: true,
      preferCSSPageSize: true,
      marginTop: 0,
      marginBottom: 0,
      marginLeft: 0,
      marginRight: 0,
    })

    const buf = Buffer.from(data, 'base64')
    fs.writeFileSync(PDF_DOCS, buf)
    fs.writeFileSync(PDF_PUBLIC, buf)
    console.log(`PDF GENERATED: ${PDF_DOCS} (${buf.length} bytes)`)
    console.log(`PDF COPIED: ${PDF_PUBLIC}`)
    cdp.close()
  } finally {
    chrome.kill('SIGKILL')
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
