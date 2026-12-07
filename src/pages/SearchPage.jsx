import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import { searchDocs, highlightParts, loadIndex, SUGGESTED, TRACK_META } from '../lib/search.js'

function Highlight({ text, query }) {
  return highlightParts(text, query).map((p, i) => (p.hit ? <mark key={i}>{p.t}</mark> : <span key={i}>{p.t}</span>))
}

const TRACK_OPTS = [['all', '全部'], ['system', '知识体系'], ['crash', '课程速成'], ['deep', '拓展深入']]

export default function SearchPage() {
  const [params, setParams] = useSearchParams()
  const [ready, setReady] = useState(false)
  useEffect(() => { loadIndex().then(() => setReady(true)) }, [])
  const q = params.get('q') || ''
  const track = params.get('track') || 'all'

  const results = useMemo(() => searchDocs(q, { track, limit: 200 }), [q, track, ready])
  const setQ = v => { const p = new URLSearchParams(params); if (v) p.set('q', v); else p.delete('q'); setParams(p, { replace: true }) }
  const setTrack = v => { const p = new URLSearchParams(params); p.set('track', v); setParams(p, { replace: true }) }

  return (
    <div className="content-narrow">
      <header className="page-head">
        <h1 className="page-title">全文检索</h1>
        <p className="page-sub">跨全部文档联合检索标题、小标题与正文。多个词用空格分隔，需全部命中。</p>
      </header>

      <div className="card mb-3">
        <div className="row" style={{ gap: 10 }}>
          <Icon name="search" style={{ width: 18, height: 18, color: 'var(--ink-3)' }} />
          <input
            className="input"
            style={{ border: 0, padding: '4px 0', fontSize: 16, background: 'transparent' }}
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder="例如：量程迁移 4-20mA"
            aria-label="搜索关键词"
          />
          {q ? <button className="btn sm ghost" onClick={() => setQ('')} type="button">清空</button> : null}
        </div>
        <div className="row wrap mt-2" style={{ gap: 10 }}>
          <div className="btn-group">
            {TRACK_OPTS.map(([v, label]) => (
              <button key={v} className={track === v ? 'on' : ''} onClick={() => setTrack(v)} type="button">{label}</button>
            ))}
          </div>
          {q ? <span className="small muted">{ready ? `共找到 ${results.length} 篇` : '正在载入索引…'}</span> : null}
        </div>
      </div>

      {!q && (
        <section className="card">
          <div className="small muted mb-1">常用检索词</div>
          <div className="chips">
            {SUGGESTED.map(s => (
              <button key={s} className="chip" style={{ cursor: 'pointer' }} onClick={() => setQ(s)} type="button">{s}</button>
            ))}
          </div>
        </section>
      )}

      {q && !results.length && (
        <div className="empty">没有找到包含「{q}」的内容。试试减少关键词，或放宽轨道筛选。</div>
      )}

      <div className="doc-list">
        {results.map(r => (
          <Link key={r.id} to={`/doc/${r.id}`} className="doc-row" style={{ alignItems: 'flex-start' }}>
            <span className="no">{TRACK_META[r.meta.track]?.short}</span>
            <span className="body">
              <span className="t" style={{ whiteSpace: 'normal' }}><Highlight text={r.meta.title} query={q} /></span>
              <span className="s" style={{ whiteSpace: 'normal', marginTop: 3, lineHeight: 1.55 }}>
                {r.hitHeads.length ? <><strong style={{ color: 'var(--ink-2)' }}>{r.hitHeads[0]}</strong> — </> : null}
                <Highlight text={r.snippet} query={q} />
              </span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  )
}
