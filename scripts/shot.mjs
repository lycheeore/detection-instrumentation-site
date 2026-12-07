#!/usr/bin/env node
// 零依赖 CDP 截图：node scripts/shot.mjs <url> <out.png> [--w 1440] [--h 900] [--wait 1200] [--full]
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { setTimeout as sleep } from 'node:timers/promises'

const args = process.argv.slice(2)
const url = args[0]
const out = args[1]
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d }
const W = Number(opt('w', 1440))
const H = Number(opt('h', 900))
const WAIT = Number(opt('wait', 1200))
const FULL = args.includes('--full')
const PORT = Number(opt('port', 9333))

const CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean)
// 本机若把 Chrome 装在 ~/.agent-browser/browsers/ 下，动态扫一遍（不写死用户名）
const AGENT_DIR = path.join(os.homedir(), '.agent-browser', 'browsers')
if (fs.existsSync(AGENT_DIR)) {
  for (const d of fs.readdirSync(AGENT_DIR)) CANDIDATES.unshift(path.join(AGENT_DIR, d, 'chrome.exe'))
}
const chrome = CANDIDATES.find(p => fs.existsSync(p))
if (!chrome) { console.error('找不到 Chrome，可用 CHROME_PATH 环境变量指定'); process.exit(2) }

const userDir = path.join(process.cwd(), '.figcheck', 'cdp-profile')
try { fs.rmSync(userDir, { recursive: true, force: true }) } catch {}
fs.mkdirSync(userDir, { recursive: true })
const proc = spawn(chrome, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${userDir}`,
  `--window-size=${W},${H}`, 'about:blank',
], { stdio: 'ignore' })

async function getWs() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/list`)
      const list = await r.json()
      const page = list.find(t => t.type === 'page')
      if (page) return page.webSocketDebuggerUrl
    } catch {}
    await sleep(200)
  }
  throw new Error('连不上 CDP')
}

let ws
try {
  ws = new WebSocket(await getWs())
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej })
  let id = 0
  const waiters = new Map()
  const logs = []
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data)
    if (m.id && waiters.has(m.id)) { waiters.get(m.id)(m); waiters.delete(m.id) }
    else if (m.method === 'Runtime.consoleAPICalled') logs.push(`[${m.params.type}] ` + m.params.args.map(a => a.value ?? a.description ?? '').join(' '))
    else if (m.method === 'Runtime.exceptionThrown') logs.push('[exception] ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text))
  }
  const send = (method, params = {}) => new Promise(res => { const i = ++id; waiters.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })

  await send('Page.enable')
  await send('Runtime.enable')
  await send('Network.enable')
  await send('Network.setCacheDisabled', { cacheDisabled: true })
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 2, mobile: false })
  await send('Page.navigate', { url })
  await sleep(700)

  // --eval "<js>"：在页面里先执行一段脚本（如设置主题），再重载
  const EVAL = opt('eval', '')
  if (EVAL) {
    await send('Runtime.evaluate', { expression: EVAL })
    await send('Page.reload')
  }
  await sleep(WAIT + 900)

  // 等网络与图片
  await send('Runtime.evaluate', { expression: 'document.fonts.ready.then(()=>1)', awaitPromise: true })
  await sleep(300)

  let clip
  if (FULL) {
    const r = await send('Runtime.evaluate', {
      expression: `JSON.stringify({h: document.documentElement.scrollHeight, w: document.documentElement.scrollWidth})`,
      returnByValue: true,
    })
    const m = JSON.parse(r.result.result.value)
    await send('Emulation.setDeviceMetricsOverride', { width: W, height: Math.min(m.h, 12000), deviceScaleFactor: 2, mobile: false })
    await sleep(400)
  }

  // --hover "<css>"：把鼠标移到元素中心，用来验证 hover 态
  const HOVER = opt('hover', '')
  if (HOVER) {
    const r = await send('Runtime.evaluate', {
      expression: `(() => { const e = document.querySelector(${JSON.stringify(HOVER)}); if (!e) return ''; const b = e.getBoundingClientRect(); return JSON.stringify({x: b.left + b.width/2, y: b.top + b.height/2}) })()`,
      returnByValue: true,
    })
    const pt = r.result.result.value ? JSON.parse(r.result.result.value) : null
    if (!pt) console.error(`--hover 找不到元素：${HOVER}`)
    else {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pt.x, y: pt.y })
      await sleep(500)
    }
  }

  // --sel "<css>" [--zoom 2]：只截某个元素，zoom 放大
  const SEL = opt('sel', '')
  if (SEL) {
    const r = await send('Runtime.evaluate', {
      expression: `(() => { const e = document.querySelector(${JSON.stringify(SEL)}); if (!e) return ''; const b = e.getBoundingClientRect(); return JSON.stringify({x: b.left + scrollX, y: b.top + scrollY, width: b.width, height: b.height}) })()`,
      returnByValue: true,
    })
    const box = r.result.result.value ? JSON.parse(r.result.result.value) : null
    if (!box) console.error(`--sel 找不到元素：${SEL}`)
    else clip = { ...box, scale: Number(opt('zoom', 1)) }
  }

  const shot = await send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip } : {}) })
  fs.writeFileSync(out, Buffer.from(shot.result.data, 'base64'))
  console.log(`✓ ${out}`)
  if (logs.length) console.log('控制台：\n' + logs.slice(0, 30).join('\n'))
} finally {
  try { ws?.close() } catch {}
  proc.kill()
}
