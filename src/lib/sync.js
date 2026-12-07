// 同步后端：两条路
//   ① GitHub Contents API —— 把学习记录写进你自己的私有仓库 progress.json（无服务器，跨设备）
//   ② 自建同步服务 —— server/sync-server.mjs 提供的 /api/progress（自己跑服务时用）
// 两条路都是「整包 JSON + 逐实体按 updatedAt 合并」，冲突不覆盖、只提示。
import { mergeStates, normalize, emptyState } from './db.js'

const GH = 'https://api.github.com'

class SyncError extends Error {
  constructor(status, msg) {
    super(msg)
    this.status = status
  }
}

function ghHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  }
}

function decodeB64(b64) {
  const bin = atob(b64.replace(/\s/g, ''))
  const bytes = Uint8Array.from(bin, c => c.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

function encodeB64(str) {
  const bytes = new TextEncoder().encode(str)
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin)
}

async function ghFetch(url, token, init = {}) {
  const res = await fetch(url, { ...init, headers: { ...ghHeaders(token), ...(init.headers || {}) } })
  if (res.status === 401) throw new SyncError(401, '令牌无效或已过期')
  if (res.status === 403) throw new SyncError(403, '权限不足或 API 额度用尽（需要 Contents 读写权限）')
  if (res.status === 404) throw new SyncError(404, '仓库或文件不存在，或令牌无权访问')
  if (!res.ok) throw new SyncError(res.status, `请求失败（HTTP ${res.status}）`)
  return res
}

const enc = p => p.split('/').map(encodeURIComponent).join('/')

// ───────── GitHub ─────────
async function ghPull(cfg) {
  const { repo, token, branch, path: file } = cfg
  const url = `${GH}/repos/${repo}/contents/${enc(file)}?ref=${encodeURIComponent(branch)}`
  try {
    const res = await ghFetch(url, token)
    const j = await res.json()
    if (j.type !== 'file' || j.encoding !== 'base64') throw new SyncError(0, '远端文件格式不受支持')
    return { state: normalize(JSON.parse(decodeB64(j.content))), sha: j.sha }
  } catch (e) {
    if (e instanceof SyncError && e.status === 404) return { state: emptyState(), sha: null }
    throw e
  }
}

async function ghPush(cfg, state, sha) {
  const { repo, token, branch, path: file } = cfg
  const url = `${GH}/repos/${repo}/contents/${enc(file)}`
  const body = {
    message: `chore: 更新学习记录 ${new Date().toISOString()}`,
    content: encodeB64(JSON.stringify(state, null, 2)),
    branch,
  }
  if (sha) body.sha = sha
  const res = await ghFetch(url, token, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const j = await res.json()
  return j.content?.sha || null
}

export async function ghVerifyUser(token) {
  const res = await ghFetch(`${GH}/user`, token)
  const j = await res.json()
  return { login: j.login }
}

// ───────── 自建服务 ─────────
async function localPull(cfg) {
  const res = await fetch(`${cfg.endpoint.replace(/\/$/, '')}/api/progress`, { headers: cfg.token ? { Authorization: `Bearer ${cfg.token}` } : {} })
  if (res.status === 404) return { state: emptyState(), rev: null }
  if (!res.ok) throw new SyncError(res.status, `同步服务返回 HTTP ${res.status}`)
  const j = await res.json()
  return { state: normalize(j.state || j), rev: j.rev ?? null }
}

async function localPush(cfg, state, rev) {
  const res = await fetch(`${cfg.endpoint.replace(/\/$/, '')}/api/progress`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...(cfg.token ? { Authorization: `Bearer ${cfg.token}` } : {}) },
    body: JSON.stringify({ state, rev }),
  })
  if (res.status === 409) throw new SyncError(409, '远端已被其他设备修改，正在重新合并')
  if (!res.ok) throw new SyncError(res.status, `同步服务返回 HTTP ${res.status}`)
  const j = await res.json()
  return j.rev ?? null
}

// ───────── 统一入口 ─────────
export async function pull(cfg) {
  return cfg.mode === 'github' ? ghPull(cfg) : localPull(cfg)
}

export async function push(cfg, state, rev) {
  return cfg.mode === 'github' ? ghPush(cfg, state, rev) : localPush(cfg, state, rev)
}

/** 双向同步：拉远端 → 与本地合并 → 推回。返回合并后的状态与冲突清单。 */
export async function syncNow(cfg, localState) {
  const { state: remote, sha } = await pull(cfg)
  const { state: merged, conflicts } = mergeStates(localState, remote)
  merged.updatedAt = Date.now()
  const newRev = await push(cfg, merged, sha)
  return { state: merged, conflicts, rev: newRev }
}
