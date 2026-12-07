/**
 * 知识关联 —— 三轨路线图
 *
 * 原先的力导向图把 198 个节点（39 文档 + 159 标签）全画出来，而 159 个标签里有 132 个
 * 只被一篇文档使用，等于把噪声当信号。这里只画真正有信息量的东西：
 *   · 文档按学习顺序（order）排成三条泳道，纵向即"先学什么后学什么"
 *   · 默认只画跨轨关联（31 条）—— 从"理解"到"应试"到"深挖"的流向
 *   · 同轨关联（85 条）按需显示，避免糊成一团
 * 布局完全确定性（固定坐标），不存在力导向那种每次打开都不一样的抖动。
 */
import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { catalog } from '../generated/index.js'
import { TRACK_META } from '../lib/search.js'

const LANES = [
  { key: 'system', title: '知识体系', hint: '讲透原理，按章节顺序' },
  { key: 'crash', title: '课程速成', hint: '录音划定的考试范围' },
  { key: 'deep', title: '拓展深入', hint: '往下挖一层' },
]

const COL_W = 280
const COL_GAP = 84
const ROW_H = 32
const CHIP_H = 26
const HEAD_H = 52
const SIDE = 30 // 同轨关联弧线的外凸量
// 画布宽度比三列多出右侧余量，同轨弧线才不会被裁；实际渲染按容器宽度等比缩放
const VB_W = 3 * COL_W + 2 * COL_GAP + SIDE + 6
const pct = v => `${(v / VB_W) * 100}%`

const TRACK_VAR = { system: 'var(--accent)', crash: 'var(--accent-2)', deep: 'var(--ok)' }

export default function Graph() {
  const nav = useNavigate()
  // 悬停是临时焦点；点标签是锁定焦点（pin），不会被鼠标移开打断
  const [hov, setHov] = useState(null) // { kind:'doc', key }
  const [pin, setPin] = useState(null) // { kind:'tag', key }
  const focus = pin?.key || hov?.key || null
  const focusKind = pin?.kind || hov?.kind || null
  const [showSame, setShowSame] = useState(false)
  const [laneFilter, setLaneFilter] = useState('all')
  const wrapRef = useRef(null)

  const byId = useMemo(() => Object.fromEntries(catalog.map(c => [c.id, c])), [])

  // 每条泳道按 order 排好，给每个文档定死坐标
  const { lanes, pos, width, height } = useMemo(() => {
    const lanes = LANES.map((l, li) => ({
      ...l,
      x: li * (COL_W + COL_GAP),
      docs: catalog.filter(c => c.track === l.key).sort((a, b) => a.order - b.order),
    }))
    const pos = {}
    for (const l of lanes) {
      l.docs.forEach((d, ri) => {
        pos[d.id] = { x: l.x, y: HEAD_H + ri * ROW_H, col: lanes.indexOf(l) }
      })
    }
    const maxRows = Math.max(...lanes.map(l => l.docs.length))
    return { lanes, pos, width: VB_W, height: HEAD_H + maxRows * ROW_H + 8 }
  }, [])

  // 关联边：拆成跨轨 / 同轨两组，方向统一画成「左列 → 右列」
  // related 常常是双向的（A 写 B、B 也写 A），必须按无向边去重，否则详情列表会重复
  const edges = useMemo(() => {
    const seen = new Set()
    const cross = []
    const same = []
    for (const c of catalog) {
      for (const r of c.related || []) {
        const t = byId[r]
        if (!t || t.id === c.id) continue
        const key = [c.id, t.id].sort().join('|')
        if (seen.has(key)) continue
        seen.add(key)
        const isSame = t.track === c.track
        // 统一方向：让 x 小的一端做起点，曲线就不会左右乱穿
        const [from, to] = pos[c.id].x <= pos[t.id].x ? [c, t] : [t, c]
        const e = { id: key, from, to, kind: isSame ? 'same' : 'cross' }
        ;(isSame ? same : cross).push(e)
      }
    }
    return { cross, same }
  }, [byId, pos])

  // 每篇文档的关联总数（去重后，连入 + 连出）
  const degree = useMemo(() => {
    const m = {}
    for (const e of [...edges.cross, ...edges.same]) {
      m[e.from.id] = (m[e.from.id] || 0) + 1
      m[e.to.id] = (m[e.to.id] || 0) + 1
    }
    return m
  }, [edges])

  // 标签 → 文档
  const tagIndex = useMemo(() => {
    const m = {}
    for (const c of catalog) for (const t of c.tags || []) (m[t] ||= []).push(c)
    return Object.entries(m).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], 'zh'))
  }, [])

  // 当前焦点涉及的文档集合
  const lit = useMemo(() => {
    if (!focus) return null
    if (focusKind === 'tag') return new Set(tagIndex.find(([t]) => t === focus)?.[1].map(c => c.id) || [])
    const s = new Set([focus])
    for (const e of [...edges.cross, ...edges.same]) {
      if (e.from.id === focus) s.add(e.to.id)
      if (e.to.id === focus) s.add(e.from.id)
    }
    return s
  }, [focus, focusKind, edges, tagIndex])

  const litEdges = useMemo(() => {
    if (!lit || focusKind !== 'doc') return null
    const s = new Set()
    for (const e of [...edges.cross, ...edges.same]) {
      if (e.from.id === focus || e.to.id === focus) s.add(e.id)
    }
    return s
  }, [lit, focus, focusKind, edges])

  const focusDoc = focusKind === 'doc' ? byId[focus] : null

  const visible = d => laneFilter === 'all' || d.track === laneFilter

  const edgePath = e => {
    const a = pos[e.from.id]
    const b = pos[e.to.id]
    if (a.col === b.col) {
      // 同轨：从 chip 右侧外凸绕一圈回来
      const x = a.x + COL_W
      return `M ${x} ${a.y + CHIP_H / 2} C ${x + SIDE} ${a.y + CHIP_H / 2} ${x + SIDE} ${b.y + CHIP_H / 2} ${x} ${b.y + CHIP_H / 2}`
    }
    const x1 = a.x + COL_W
    const x2 = b.x
    const mid = (x1 + x2) / 2
    return `M ${x1} ${a.y + CHIP_H / 2} C ${mid} ${a.y + CHIP_H / 2} ${mid} ${b.y + CHIP_H / 2} ${x2} ${b.y + CHIP_H / 2}`
  }

  const pickTag = key => setPin(p => (p?.key === key ? null : { kind: 'tag', key }))

  return (
    <div className="content-narrow" style={{ maxWidth: 1120 }}>
      <header className="page-head">
        <h1 className="page-title">知识关联</h1>
        <p className="page-sub">
          三条轨道按学习顺序排开：<b>知识体系</b>讲透原理，<b>课程速成</b>对应考试范围，<b>拓展深入</b>往下挖一层。
          纵向是先后顺序，连线是"读完这篇该去看哪篇"。点文档进入，点标签看它覆盖了哪些文档。
        </p>
      </header>

      <div className="row wrap mb-2" style={{ gap: 10 }}>
        <div className="btn-group">
          {[['all', '全部轨道'], ...LANES.map(l => [l.key, l.title])].map(([v, l]) => (
            <button key={v} className={laneFilter === v ? 'on' : ''} onClick={() => setLaneFilter(v)} type="button">{l}</button>
          ))}
        </div>
        <label className="check-inline">
          <input type="checkbox" checked={showSame} onChange={e => setShowSame(e.target.checked)} />
          同时显示同轨关联（+{edges.same.length}）
        </label>
        {pin ? (
          <button className="btn sm ghost" onClick={() => setPin(null)} type="button">取消选中「{pin.key}」</button>
        ) : null}
        <span className="small muted">
          {catalog.length} 篇文档 · {edges.cross.length} 条跨轨关联{showSame ? ` · ${edges.same.length} 条同轨关联` : ''}
        </span>
      </div>

      <div className="map" ref={wrapRef} style={{ height }}>
        <svg className="map-edges" style={{ height }} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
          {edges.same.map(e => {
            if (!visible(e.from) || !visible(e.to)) return null
            const on = litEdges?.has(e.id)
            if (!showSame && !on) return null
            return (
              <path
                key={e.id} d={edgePath(e)} className={`map-edge same ${on ? 'on' : ''}`}
                data-from={e.from.id} data-to={e.to.id}
              />
            )
          })}
          {edges.cross.map(e => {
            if (!visible(e.from) || !visible(e.to)) return null
            const on = litEdges?.has(e.id)
            const dim = litEdges && !on
            return (
              <path
                key={e.id} d={edgePath(e)}
                className={`map-edge cross ${on ? 'on' : ''} ${dim ? 'dim' : ''}`}
                data-from={e.from.id} data-to={e.to.id}
              />
            )
          })}
        </svg>

        {lanes.map(l => {
          if (laneFilter !== 'all' && laneFilter !== l.key) return null
          return (
            <div key={l.key} className="map-lane" style={{ left: pct(l.x), width: pct(COL_W) }}>
              <div className="map-lane-head" style={{ height: HEAD_H }}>
                <span className="map-lane-dot" style={{ background: TRACK_VAR[l.key] }} />
                <b>{l.title}</b>
                <span className="map-lane-count">{l.docs.length}</span>
                <span className="map-lane-hint">{l.hint}</span>
              </div>
              {l.docs.map(d => {
                const isFocus = focusKind === 'doc' && focus === d.id
                const dim = lit && !lit.has(d.id)
                const y = pos[d.id].y
                return (
                  <button
                    key={d.id}
                    type="button"
                    className={`map-chip ${isFocus ? 'on' : ''} ${dim ? 'dim' : ''}`}
                    style={{ top: y, height: CHIP_H }}
                    onClick={() => nav(`/doc/${d.id}`)}
                    onPointerEnter={() => setHov({ kind: 'doc', key: d.id })}
                    onPointerLeave={() => setHov(h => (h?.key === d.id ? null : h))}
                    title={`${d.title}\n${d.subtitle || ''}`}
                  >
                    <i style={{ background: TRACK_VAR[d.track] }} />
                    <span className="map-chip-title">{d.title}</span>
                    {degree[d.id] ? <span className="map-chip-deg">{degree[d.id]}</span> : null}
                  </button>
                )
              })}
            </div>
          )
        })}

        {laneFilter === 'all' && focusDoc ? (
          <div className="map-focus" style={{ left: 0, width: pct(COL_W), top: HEAD_H + lanes[0].docs.length * ROW_H + 22 }}>
            <div className="map-focus-title">{focusDoc.title}</div>
            <div className="map-focus-sub">{focusDoc.subtitle || focusDoc.chapter}</div>
            <div className="map-focus-count">
              跨轨 <b>{edges.cross.filter(e => e.from.id === focusDoc.id || e.to.id === focusDoc.id).length}</b>
              <span>·</span>
              同轨 <b>{edges.same.filter(e => e.from.id === focusDoc.id || e.to.id === focusDoc.id).length}</b>
            </div>
            <div className="map-focus-list">
              {[...edges.cross, ...edges.same]
                .filter(e => e.from.id === focusDoc.id || e.to.id === focusDoc.id)
                .map(e => {
                  const other = e.from.id === focusDoc.id ? e.to : e.from
                  return (
                    <span key={e.id} className={e.kind}>
                      <i style={{ background: TRACK_VAR[other.track] }} />
                      {other.title}
                    </span>
                  )
                })}
            </div>
            <div className="map-focus-hint">点击卡片进入文档</div>
          </div>
        ) : null}

        {laneFilter === 'all' ? (
          <div className="map-note" style={{ left: pct(2 * (COL_W + COL_GAP)), width: pct(COL_W), top: HEAD_H + lanes[2].docs.length * ROW_H + 22 }}>
            <div className="map-note-title">怎么读这张图</div>
            <ul>
              <li><i className="lg-line cross" />跨轨关联 {edges.cross.length} 条 —— 原理 ↔ 应试 ↔ 深挖之间的桥</li>
              <li><i className="lg-line same" />同轨关联 {edges.same.length} 条 —— 轨道内部的先后与互指</li>
              <li><b className="lg-num">8</b>卡片右侧的数字 = 与它相连的文档数</li>
              <li>纵向是学习顺序：上面先学，下面后学</li>
            </ul>
          </div>
        ) : null}
      </div>

      {/* 焦点详情 */}
      <div className="map-detail">
        {focusDoc ? (
          <>
            <div className="map-detail-head">
              <span className="chip" style={{ color: TRACK_VAR[focusDoc.track] }}>{TRACK_META[focusDoc.track]?.name || focusDoc.track}</span>
              <b>{focusDoc.title}</b>
              <span className="small muted">{focusDoc.chapter} · 约 {focusDoc.estMinutes} 分钟</span>
              <button className="btn sm" onClick={() => nav(`/doc/${focusDoc.id}`)} type="button">打开这篇</button>
            </div>
            {focusDoc.subtitle ? <p className="small muted mt-1">{focusDoc.subtitle}</p> : null}
            <div className="map-detail-cols">
              <div>
                <div className="map-detail-label">跨轨关联 · 学完这篇去看</div>
                <div className="map-detail-list">
                  {edges.cross.filter(e => e.from.id === focusDoc.id || e.to.id === focusDoc.id).map(e => {
                    const other = e.from.id === focusDoc.id ? e.to : e.from
                    return (
                      <button key={e.id} type="button" className="map-link" onClick={() => nav(`/doc/${other.id}`)}>
                        <i style={{ background: TRACK_VAR[other.track] }} />
                        <span>{other.title}</span>
                        <em>{TRACK_META[other.track]?.name}</em>
                      </button>
                    )
                  })}
                  {!edges.cross.some(e => e.from.id === focusDoc.id || e.to.id === focusDoc.id)
                    ? <span className="small muted">这篇没有跨轨关联。</span> : null}
                </div>
              </div>
              <div>
                <div className="map-detail-label">同轨关联 · 顺着往下读</div>
                <div className="map-detail-list">
                  {edges.same.filter(e => e.from.id === focusDoc.id || e.to.id === focusDoc.id).map(e => {
                    const other = e.from.id === focusDoc.id ? e.to : e.from
                    return (
                      <button key={e.id} type="button" className="map-link" onClick={() => nav(`/doc/${other.id}`)}>
                        <i style={{ background: TRACK_VAR[other.track] }} />
                        <span>{other.title}</span>
                      </button>
                    )
                  })}
                  {!edges.same.some(e => e.from.id === focusDoc.id || e.to.id === focusDoc.id)
                    ? <span className="small muted">这篇没有同轨关联。</span> : null}
                </div>
              </div>
              <div>
                <div className="map-detail-label">标签 · 点一个看它覆盖哪些文档</div>
                <div className="chips">
                  {(focusDoc.tags || []).map(t => (
                    <button key={t} type="button" className={`chip ${focus === t && focusKind === 'tag' ? 'accent' : ''}`} onClick={() => pickTag(t)}>{t}</button>
                  ))}
                </div>
              </div>
            </div>
          </>
        ) : focusKind === 'tag' ? (
          <>
            <div className="map-detail-head">
              <span className="chip accent">标签</span>
              <b>{focus}</b>
              <span className="small muted">被 {lit?.size || 0} 篇文档使用</span>
              <button className="btn sm ghost" onClick={() => setPin(null)} type="button">取消选中</button>
            </div>
            <div className="map-detail-list mt-1">
              {(lit ? [...lit] : []).map(id => {
                const d = byId[id]
                return (
                  <button key={id} type="button" className="map-link" onClick={() => nav(`/doc/${id}`)}>
                    <i style={{ background: TRACK_VAR[d.track] }} />
                    <span>{d.title}</span>
                    <em>{TRACK_META[d.track]?.name}</em>
                  </button>
                )
              })}
            </div>
          </>
        ) : (
          <div className="small muted">
            把鼠标移到任一文档上，看它连到哪些文档；点一下直接进入。默认只画<b>跨轨关联</b>，
            因为它回答的是"学完原理该去背哪份、挖哪块"；勾选左上方开关可叠加同轨关联。
          </div>
        )}
      </div>

      {/* 标签索引 */}
      <section className="card mt-2">
        <h2 className="card-title">标签索引</h2>
        <p className="small muted mb-2">
          共 {tagIndex.length} 个标签，数字是使用它的文档数。点一个标签，上方地图会高亮覆盖的文档。
        </p>
        <div className="tag-cloud">
          {tagIndex.map(([t, docs]) => (
            <button
              key={t}
              type="button"
              className={`tag-chip ${focus === t && focusKind === 'tag' ? 'on' : ''} ${docs.length > 1 ? 'multi' : ''}`}
              onClick={() => pickTag(t)}
            >
              {t}<span>{docs.length}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="card mt-2">
        <h2 className="card-title">这张图怎么读</h2>
        <div className="map-legend-row">
          <span><i className="lg-line cross" />跨轨关联（{edges.cross.length}）—— 理解 ↔ 应试 ↔ 深挖之间的桥</span>
          <span><i className="lg-line same" />同轨关联（{edges.same.length}）—— 同一轨道内部的先后与互指</span>
          <span><i className="lg-dot" />文档右侧的数字 = 它连出的关联条数</span>
        </div>
        <p className="small muted mt-2">
          关于标签：{tagIndex.filter(([, d]) => d.length === 1).length} 个标签只被一篇文档使用，
          所以标签在这里是<b>每篇文档的索引词</b>，而不是全站的主干概念——真正的主干是上面那三条泳道的纵向顺序。
        </p>
      </section>
    </div>
  )
}
