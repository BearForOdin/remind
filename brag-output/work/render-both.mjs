import { spawn } from 'child_process'
import fs from 'fs'
import path from 'path'
import { pathToFileURL } from 'url'

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const WORK_DIR = path.resolve('brag-output/work')
const OUT_DIR = path.resolve('brag-output')
const PUBLIC_DIR = path.resolve('public')
const TIMINGS = JSON.parse(
  fs.readFileSync(path.join(WORK_DIR, 'vo-timings.json'), 'utf-8')
)
const AUDIO_PATH = path.join(WORK_DIR, 'final-audio.m4a')

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function getWsUrl(port) {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`)
      const list = await res.json()
      const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl)
      if (page) return page.webSocketDebuggerUrl
    } catch {}
    await sleep(250)
  }
  throw new Error('Chrome CDP unavailable on port ' + port)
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

async function renderVariant({
  name,
  stageHtml,
  width,
  height,
  outMp4,
  publicMp4,
  posterJpg,
  port,
}) {
  const profileDir = path.join(WORK_DIR, `chrome-profile-${name}`)
  fs.mkdirSync(profileDir, { recursive: true })

  const chrome = spawn(
    CHROME,
    [
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profileDir}`,
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--allow-file-access-from-files',
      `--window-size=${width},${height}`,
      'about:blank',
    ],
    { stdio: 'ignore' }
  )

  try {
    const wsUrl = await getWsUrl(port)
    const cdp = await createCDP(wsUrl)
    await cdp.send('Page.enable')
    await cdp.send('Runtime.enable')
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: false,
    })

    await cdp.send('Page.navigate', { url: pathToFileURL(stageHtml).href })
    await sleep(1000)

    await cdp.send('Runtime.evaluate', {
      expression: `window.__init(${JSON.stringify(TIMINGS)})`,
    })

    const fps = TIMINGS.fps || 30
    const totalFrames = TIMINGS.totalFrames

    // Capture crisp poster at frame 18 (hook fully faded in)
    await cdp.send('Runtime.evaluate', { expression: `window.__seek(18)` })
    const posterShot = await cdp.send('Page.captureScreenshot', {
      format: 'jpeg',
      quality: 92,
    })
    fs.writeFileSync(posterJpg, Buffer.from(posterShot.data, 'base64'))
    console.log(`POSTER SAVED: ${posterJpg}`)

    // Pipe JPEG frames directly to ffmpeg stdin -> H.264 + AAC
    const ffmpeg = spawn(
      'ffmpeg',
      [
        '-y',
        '-f',
        'image2pipe',
        '-vcodec',
        'mjpeg',
        '-framerate',
        String(fps),
        '-i',
        '-',
        '-i',
        AUDIO_PATH,
        '-c:v',
        'libx264',
        '-preset',
        'medium',
        '-crf',
        '18',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'copy',
        '-shortest',
        '-movflags',
        '+faststart',
        outMp4,
      ],
      { stdio: ['pipe', 'ignore', 'pipe'] }
    )

    let ffErr = ''
    ffmpeg.stderr.on('data', (d) => {
      ffErr += d.toString()
    })

    const ffDone = new Promise((res, rej) => {
      ffmpeg.on('close', (code) => {
        if (code === 0) res()
        else rej(new Error(`ffmpeg exited ${code}: ${ffErr.slice(-500)}`))
      })
    })

    // Frame 0 = baked poster for instant clean thumbnail in WhatsApp / LinkedIn / Explorer
    const posterBuf = fs.readFileSync(posterJpg)
    ffmpeg.stdin.write(posterBuf)

    for (let f = 1; f < totalFrames; f++) {
      await cdp.send('Runtime.evaluate', {
        expression: `window.__seek(${f})`,
      })
      const { data } = await cdp.send('Page.captureScreenshot', {
        format: 'jpeg',
        quality: 90,
      })
      const ok = ffmpeg.stdin.write(Buffer.from(data, 'base64'))
      if (!ok) {
        await new Promise((r) => ffmpeg.stdin.once('drain', r))
      }
      if (f % 150 === 0 || f === totalFrames - 1) {
        console.log(`[${name}] rendered ${f + 1}/${totalFrames} frames`)
      }
    }

    ffmpeg.stdin.end()
    await ffDone
    fs.copyFileSync(outMp4, publicMp4)
    console.log(`VIDEO COMPLETE: ${outMp4} -> ${publicMp4}`)
    cdp.close()
  } finally {
    chrome.kill('SIGKILL')
  }
}

async function main() {
  await renderVariant({
    name: '16x9',
    stageHtml: path.join(WORK_DIR, 'stage-16x9.html'),
    width: 1920,
    height: 1080,
    outMp4: path.join(OUT_DIR, 'pruai-demo-1080p.mp4'),
    publicMp4: path.join(PUBLIC_DIR, 'pruai-demo-1080p.mp4'),
    posterJpg: path.join(OUT_DIR, 'pruai-poster.jpg'),
    port: 9229,
  })

  await renderVariant({
    name: '9x16',
    stageHtml: path.join(WORK_DIR, 'stage-9x16.html'),
    width: 1080,
    height: 1920,
    outMp4: path.join(OUT_DIR, 'pruai-demo-9x16-1080p.mp4'),
    publicMp4: path.join(PUBLIC_DIR, 'pruai-demo-9x16-1080p.mp4'),
    posterJpg: path.join(OUT_DIR, 'pruai-poster-9x16.jpg'),
    port: 9230,
  })
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
