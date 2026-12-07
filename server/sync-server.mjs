#!/usr/bin/env node
// 自建同步服务（可选）：把学习记录存成一个本地 JSON 文件，多设备通过它同步。
// 用法：node server/sync-server.mjs [--port 8787] [--file .sync/progress.json] [--token 你的令牌]
// 站点「学习设置 → 自建同步服务」填 http://127.0.0.1:8787 即可。
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const argv = process.argv.slice(2)
const arg = (name, def) => {
  const i = argv.indexOf(`--${name}`)
  return i >= 0 ? argv[i + 1] : def
}
const PORT = Number(arg('port', 8787))
const FILE = path.resolve(ROOT, arg('file', '.sync/progress.json'))
const TOKEN = arg('token', process.env.SYNC_TOKEN || '')

fs.mkdirSync(path.dirname(FILE), { recursive: true })

function readStore() {
  try {
    const j = JSON.parse(fs.readFileSync(FILE, 'utf8'))
    return { state: j.state || {}, rev: j.rev || 1 }
  } catch {
    return { state: {}, rev: 0 }
  }
}

function writeStore(state, rev) {
  fs.writeFileSync(FILE, JSON.stringify({ rev, state, savedAt: new Date().toISOString() }, null, 2), 'utf8')
}

function send(res, code, obj) {
  const body = JSON.stringify(obj)
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, PUT, OPTIONS',
  })
  res.end(body)
}

const server = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') return send(res, 204, {})

  const url = new URL(req.url, `http://${req.headers.host}`)
  if (url.pathname === '/api/health') return send(res, 200, { ok: true, file: path.relative(ROOT, FILE) })

  if (url.pathname !== '/api/progress') return send(res, 404, { error: 'not found' })

  if (TOKEN) {
    const auth = req.headers.authorization || ''
    if (auth !== `Bearer ${TOKEN}`) return send(res, 401, { error: 'unauthorized' })
  }

  if (req.method === 'GET') {
    const { state, rev } = readStore()
    if (!rev) return send(res, 404, { error: 'empty' })
    return send(res, 200, { state, rev })
  }

  if (req.method === 'PUT') {
    let body = ''
    req.on('data', c => { body += c; if (body.length > 8e6) req.destroy() })
    req.on('end', () => {
      let payload
      try { payload = JSON.parse(body) } catch { return send(res, 400, { error: 'bad json' }) }
      const cur = readStore()
      // 乐观锁：客户端带的 rev 必须等于当前 rev，否则说明别处改过，让客户端重新拉取合并
      if (payload.rev != null && cur.rev && Number(payload.rev) !== cur.rev) {
        return send(res, 409, { error: 'conflict', rev: cur.rev })
      }
      const next = cur.rev + 1
      writeStore(payload.state || {}, next)
      return send(res, 200, { rev: next })
    })
    return
  }

  send(res, 405, { error: 'method not allowed' })
})

server.listen(PORT, '127.0.0.1', () => {
  console.log(`同步服务已启动：http://127.0.0.1:${PORT}`)
  console.log(`  数据文件：${path.relative(ROOT, FILE)}`)
  console.log(`  令牌：${TOKEN ? '已启用' : '未设置（仅本机可信环境使用）'}`)
})
