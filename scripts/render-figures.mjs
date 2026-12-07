#!/usr/bin/env node
// 把 SVG 图渲染成 PNG（浅色 + 深色），用于肉眼核对坐标是否错位。
// 用法：node scripts/render-figures.mjs [id ...]     输出到 .figcheck/
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIR = path.join(ROOT, 'content', 'figures')
const OUT = path.join(ROOT, '.figcheck')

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
if (!chrome) { console.error('找不到 Chrome/Edge，可用 CHROME_PATH 环境变量指定'); process.exit(2) }

const LIGHT = `
  --fig-ink:#26231F; --fig-ink2:#8E8881; --fig-line:#E3E0DA; --fig-bg:#FBFAF8;
  --fig-fill:#F4F2EF; --fig-fill2:#ECEAE6; --fig-accent:#4A6C8C; --fig-accent2:#B08A6A;
  --fig-ok:#6E8F73; --fig-warn:#A6503E;
  --fig-font:"Inter","Noto Sans SC","Microsoft YaHei",system-ui,sans-serif;`
const DARK = `
  --fig-ink:#E8E5E0; --fig-ink2:#9C958C; --fig-line:#3A3733; --fig-bg:#1C1A18;
  --fig-fill:#26231F; --fig-fill2:#302C28; --fig-accent:#7FA3C4; --fig-accent2:#C9A27E;
  --fig-ok:#8FB094; --fig-warn:#C87A68;
  --fig-font:"Inter","Noto Sans SC","Microsoft YaHei",system-ui,sans-serif;`

let ids = process.argv.slice(2)
const files = fs.existsSync(DIR) ? fs.readdirSync(DIR).filter(f => f.endsWith('.svg')).sort() : []
if (ids.length) ids = files.filter(f => ids.includes(f.replace(/\.svg$/, '')))
else ids = files
if (!ids.length) { console.log('没有图'); process.exit(0) }

fs.mkdirSync(OUT, { recursive: true })
for (const f of ids) {
  const id = f.replace(/\.svg$/, '')
  const svg = fs.readFileSync(path.join(DIR, f), 'utf8')
  const m = svg.match(/viewBox="([^"]+)"/)
  const h = m ? Math.ceil(+m[1].trim().split(/[\s,]+/)[3]) : 400
  for (const [theme, vars] of [['light', LIGHT], ['dark', DARK]]) {
    const html = `<!doctype html><meta charset="utf-8"><style>
html,body{margin:0;padding:0;background:var(--fig-bg)}
body{width:680px;padding:16px 0 16px 0;${vars}}
svg{display:block;width:680px;height:auto}
</style><body>${svg}</body>`
    const htmlPath = path.join(OUT, `${id}.${theme}.html`)
    fs.writeFileSync(htmlPath, html, 'utf8')
    const png = path.join(OUT, `${id}.${theme}.png`)
    // Chrome 无头模式常以非 0 退出码收尾，但截图其实已经写好了 —— 一律以文件是否存在为准
    try { fs.rmSync(png, { force: true }) } catch {}
    const r = spawnSync(chrome, [
      '--headless', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
      // 独立 profile：多个进程同时渲染时不会抢默认 profile 的锁
      `--user-data-dir=${path.join(OUT, 'profile-' + process.pid)}`,
      '--force-device-scale-factor=2',
      `--window-size=680,${h + 32}`,
      `--screenshot=${png.replace(/\\/g,"/")}`,
      pathToFileURL(htmlPath).href.replace(/\\/g,"/"),
    ], { encoding: 'utf8' })
    if (!fs.existsSync(png)) {
      console.error(`✗ ${id} ${theme}: ${(r.stderr || r.error?.message || '').split('\n').slice(-3).join(' | ')}`)
    } else {
      console.log(`✓ ${png}`)
    }
  }
}
