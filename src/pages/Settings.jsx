import { useRef, useState } from 'react'
import Icon from '../components/Icon.jsx'
import { useStore } from '../lib/store.jsx'

export default function Settings() {
  const { cfg, state, updateCfg, setSyncCfg, runSync, connectGithub, disconnect, syncStatus, exportJson, importJson, clearAll, toast } = useStore()
  const [repo, setRepo] = useState(cfg.sync.repo || '')
  const [token, setToken] = useState(cfg.sync.token || '')
  const [branch, setBranch] = useState(cfg.sync.branch || 'main')
  const [endpoint, setEndpoint] = useState(cfg.sync.endpoint || 'http://127.0.0.1:8787')
  const [serverToken, setServerToken] = useState(cfg.sync.serverToken || '')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const [importMode, setImportMode] = useState('merge')
  const fileRef = useRef(null)

  const theme = cfg.theme || 'system'

  const doConnect = async () => {
    setBusy(true); setMsg(null)
    try {
      const login = await connectGithub({ repo, token, branch })
      setMsg({ ok: true, text: `已连接为 ${login}，正在做第一次同步…` })
      setTimeout(() => runSync(), 400)
    } catch (e) {
      setMsg({ ok: false, text: e.message || String(e) })
    } finally { setBusy(false) }
  }

  const doServer = async () => {
    setSyncCfg({ mode: 'server', endpoint, serverToken })
    setMsg({ ok: true, text: '已切到自建同步服务，正在同步…' })
    setTimeout(() => runSync(), 200)
  }

  const onFile = async e => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    try {
      const text = await f.text()
      const r = await importJson(text, importMode)
      setMsg({ ok: true, text: `导入完成${r.conflicts.length ? `，${r.conflicts.length} 处冲突按较新版本保留` : ''}` })
    } catch (err) {
      setMsg({ ok: false, text: `导入失败：${err.message || err}` })
    }
  }

  const counts = {
    progress: Object.keys(state.progress).length,
    favorites: Object.keys(state.favorites).length,
    excerpts: state.excerpts.length,
    notes: Object.keys(state.notes).filter(k => state.notes[k]?.text?.trim()).length,
    quiz: Object.keys(state.quiz).length,
  }

  return (
    <div className="content-narrow">
      <header className="page-head">
        <h1 className="page-title">学习设置</h1>
        <p className="page-sub">外观、跨设备同步、手动备份与恢复。公共知识与个人学习记录是分开的：前者随站点发布，后者只存在你这里。</p>
      </header>

      {msg ? (
        <div className="card mb-2" style={{ borderColor: msg.ok ? 'var(--ok)' : 'var(--warn)', background: msg.ok ? 'var(--ok-soft)' : 'var(--warn-soft)' }}>
          <span style={{ color: msg.ok ? 'var(--ok)' : 'var(--warn)', fontWeight: 600 }}>{msg.text}</span>
        </div>
      ) : null}

      <section className="card pad-lg mb-3">
        <h3 className="mt-0 mb-1">外观</h3>
        <div className="row wrap" style={{ gap: 10 }}>
          <div className="btn-group">
            {[['system', '跟随系统'], ['light', '浅色'], ['dark', '深色']].map(([v, l]) => (
              <button key={v} className={theme === v ? 'on' : ''} onClick={() => updateCfg({ theme: v === 'system' ? null : v })} type="button">{l}</button>
            ))}
          </div>
          <span className="small muted">图示与公式会跟着主题一起切换。</span>
        </div>
      </section>

      <section className="card pad-lg mb-3">
        <div className="row between mb-1">
          <h3 className="mt-0 mb-0">跨设备同步</h3>
          <span className={`sync-pill ${syncStatus.phase === 'ok' ? 'ok' : syncStatus.phase === 'err' ? 'err' : syncStatus.phase === 'syncing' ? 'pending' : ''}`}>
            <i />
            {cfg.sync.mode === 'local' ? '本地模式' : syncStatus.phase === 'ok' ? `已同步 ${new Date(syncStatus.at).toLocaleTimeString()}` : syncStatus.phase === 'err' ? '同步失败' : syncStatus.phase === 'syncing' ? '同步中' : '待同步'}
          </span>
        </div>
        <p className="small muted mt-0">
          两种后端任选：<b>GitHub 私有仓库</b>（无服务器，把记录写成仓库里的 progress.json）或<b>自建同步服务</b>（仓库里的 <code>server/sync-server.mjs</code>）。
          两边都是「整包 JSON + 逐条按更新时间合并」，冲突不覆盖、只提示。
        </p>

        <div className="btn-group mb-2">
          <button className={cfg.sync.mode === 'local' ? 'on' : ''} onClick={disconnect} type="button">本地模式</button>
          <button className={cfg.sync.mode === 'github' ? 'on' : ''} onClick={() => setSyncCfg({ mode: 'github' })} type="button">GitHub 私有仓库</button>
          <button className={cfg.sync.mode === 'server' ? 'on' : ''} onClick={() => setSyncCfg({ mode: 'server' })} type="button">自建同步服务</button>
        </div>

        {cfg.sync.mode === 'github' && (
          <>
            <div className="grid grid-2">
              <div className="field">
                <label>你的私有仓库名</label>
                <input className="input mono" value={repo} onChange={e => setRepo(e.target.value)} placeholder="你的用户名/仓库名" />
                <span className="hint">必须由你本人拥有、设为私有、已用 README 初始化</span>
              </div>
              <div className="field">
                <label>分支</label>
                <input className="input mono" value={branch} onChange={e => setBranch(e.target.value)} />
              </div>
            </div>
            <div className="field">
              <label>细粒度访问令牌（Fine-grained PAT）</label>
              <input className="input mono" type="password" value={token} onChange={e => setToken(e.target.value)} placeholder="github_pat_..." />
              <span className="hint">只勾选该仓库的 <b>Contents: Read and write</b>。令牌只保存在当前浏览器本地，不要在公共设备上保存。</span>
            </div>
            <div className="row wrap">
              <button className="btn primary" onClick={doConnect} disabled={busy || !repo || !token} type="button">
                <Icon name="link" />{busy ? '连接中…' : '连接并同步'}
              </button>
              {cfg.sync.token ? <button className="btn" onClick={() => runSync()} type="button"><Icon name="sync" />立即同步</button> : null}
              {cfg.sync.token ? <button className="btn danger" onClick={disconnect} type="button">断开并清除令牌</button> : null}
            </div>
            {syncStatus.error ? <div className="small" style={{ color: 'var(--warn)', marginTop: 8 }}>{syncStatus.error}</div> : null}
          </>
        )}

        {cfg.sync.mode === 'server' && (
          <>
            <div className="grid grid-2">
              <div className="field">
                <label>服务地址</label>
                <input className="input mono" value={endpoint} onChange={e => setEndpoint(e.target.value)} placeholder="http://127.0.0.1:8787" />
                <span className="hint">先在仓库根目录跑 <code>node server/sync-server.mjs</code></span>
              </div>
              <div className="field">
                <label>访问令牌（可空）</label>
                <input className="input mono" type="password" value={serverToken} onChange={e => setServerToken(e.target.value)} />
              </div>
            </div>
            <div className="row">
              <button className="btn primary" onClick={doServer} type="button"><Icon name="link" />连接并同步</button>
              <button className="btn" onClick={() => runSync()} type="button"><Icon name="sync" />立即同步</button>
            </div>
            {syncStatus.error ? <div className="small" style={{ color: 'var(--warn)', marginTop: 8 }}>{syncStatus.error}</div> : null}
          </>
        )}
      </section>

      <section className="card pad-lg mb-3">
        <h3 className="mt-0 mb-1">手动备份与恢复</h3>
        <p className="small muted mt-0">
          导出的是纯 JSON：阅读记录、掌握度、整篇与选段收藏、笔记、题卡进度，<b>不含令牌</b>。
          当前本地有：进度 {counts.progress} 篇 · 收藏 {counts.favorites} · 摘录 {counts.excerpts} · 笔记 {counts.notes} · 题卡 {counts.quiz}。
        </p>
        <div className="row wrap mb-2">
          <button className="btn primary" onClick={exportJson} type="button"><Icon name="download" />导出当前备份</button>
          <div className="btn-group">
            <button className={importMode === 'merge' ? 'on' : ''} onClick={() => setImportMode('merge')} type="button">合并导入</button>
            <button className={importMode === 'overwrite' ? 'on' : ''} onClick={() => setImportMode('overwrite')} type="button">覆盖导入</button>
          </div>
          <button className="btn" onClick={() => fileRef.current?.click()} type="button"><Icon name="upload" />选择备份文件</button>
          <input ref={fileRef} type="file" accept="application/json,.json" style={{ display: 'none' }} onChange={onFile} />
        </div>
        <div className="small muted">合并导入：备份里更新的记录覆盖本地，备份里没有的保留本地。覆盖导入：本地记录整体替换为备份内容。</div>
      </section>

      <section className="card pad-lg">
        <h3 className="mt-0 mb-1">危险操作</h3>
        <p className="small muted mt-0">清空只影响当前浏览器的本地学习记录，不会动站点内容，也不会动已同步到远端仓库的文件。</p>
        <button
          className="btn danger"
          onClick={() => {
            if (confirm('确认清空当前浏览器的全部学习记录？此操作不可撤销，建议先导出备份。')) { clearAll(); toast('已清空本地学习记录') }
          }}
          type="button"
        ><Icon name="trash" />清空本地学习记录</button>
      </section>
    </div>
  )
}
