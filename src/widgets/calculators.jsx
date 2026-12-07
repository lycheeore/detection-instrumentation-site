/* 交互式计算器：每个都对应课程里的一个高频计算考点。
   约定：全部给出「输入 → 判据 → 结果 → 步骤」，不给孤值。 */

import { useMemo, useState } from 'react'

const G = 9.81

/* ───────── 通用小部件 ───────── */
function Num({ label, value, onChange, unit, hint, step = 'any' }) {
  return (
    <div className="field">
      <label>{label}{unit ? <span className="muted"> （{unit}）</span> : null}</label>
      <input className="input mono" type="number" step={step} value={value} onChange={e => onChange(e.target.value)} />
      {hint ? <span className="hint">{hint}</span> : null}
    </div>
  )
}

function Sel({ label, value, onChange, options, hint }) {
  return (
    <div className="field">
      <label>{label}</label>
      <select className="select" value={value} onChange={e => onChange(e.target.value)}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      {hint ? <span className="hint">{hint}</span> : null}
    </div>
  )
}

function Out({ lines, steps, verdict, note }) {
  return (
    <div className="calc-out">
      {lines.map((l, i) => (
        <div key={i} className={`line ${l.hl ? 'hl' : ''}`}>
          <span className="k">{l.k}</span>
          <span className="v">{l.v}</span>
        </div>
      ))}
      {verdict ? <div className={`verdict ${verdict.ok ? 'ok' : 'warn'}`}>{verdict.text}</div> : null}
      {steps?.length ? (
        <div className="calc-steps">
          {steps.map((s, i) => <div key={i} className="step">{s}</div>)}
        </div>
      ) : null}
      {note ? <div className="note">{note}</div> : null}
    </div>
  )
}

const num = (v, d = 0) => {
  const n = Number(v)
  if (!Number.isFinite(n)) return '—'
  return n.toFixed(d)
}
const fx = (v, d = 2) => {
  const n = Number(v)
  if (!Number.isFinite(n)) return '—'
  const s = n.toFixed(d)
  return s.replace(/\.?0+$/, '') || '0'
}

/* ───────── 1. 精度等级：定级 / 选表 ───────── */
const GRADES = [0.1, 0.16, 0.25, 0.4, 0.5, 1.0, 1.5, 2.5, 4.0]

function AccuracyGrade() {
  const [mode, setMode] = useState('grade')
  const [dMax, setDMax] = useState('0.12')
  const [span, setSpan] = useState('10')
  const [req, setReq] = useState('1.2')

  const r = useMemo(() => {
    if (mode === 'grade') {
      const d = Number(dMax), L = Number(span)
      if (!(L > 0) || !Number.isFinite(d)) return null
      const gamma = (Math.abs(d) / L) * 100
      const g = GRADES.find(x => x >= gamma - 1e-9)
      return {
        lines: [
          { k: '最大引用误差 γ', v: `${fx(gamma, 4)} %`, hl: true },
          { k: '精度等级（定级，向上取）', v: g ? `${g} 级` : '超出 4.0 级，不合格' },
          { k: '该等级允许的最大绝对误差', v: g ? `±${fx((g / 100) * L, 4)}（与量程同单位）` : '—' },
        ],
        steps: [
          `γ = |Δmax| / 量程 × 100% = |${d}| / ${L} × 100% = ${fx(gamma, 4)} %`,
          `定级方向向上：在国标档 ${GRADES.join(' / ')} 中取第一个 ≥ γ 的档`,
        ],
        verdict: g ? { ok: true, text: `判定：${g} 级仪表` } : { ok: false, text: '判定：误差超出最高档，不合格' },
        note: '定级与选表方向相反：定级向上取（误差已定，求等级），选表向下取（精度要求已定，求可选等级）。',
      }
    }
    const q = Number(req)
    if (!Number.isFinite(q) || q <= 0) return null
    const g = [...GRADES].reverse().find(x => x <= q + 1e-9)
    return {
      lines: [
        { k: '要求最大引用误差', v: `≤ ${fx(q, 3)} %` },
        { k: '可选精度等级（选表，向下取）', v: g ? `${g} 级` : '无（要求高于 0.1 级）', hl: true },
        { k: '该等级的实际引用误差上限', v: g ? `${g} %` : '—' },
      ],
      steps: [
        `选表方向向下：在国标档中取「不超过要求」的最小档`,
        `要求 ${fx(q, 3)}% → 可用等级 ${g ?? '无'}`,
      ],
      verdict: g ? { ok: true, text: `选 ${g} 级（或更高精度）即可满足` } : { ok: false, text: '要求高于最高精度档，需换测量方法' },
      note: '若同时有量程要求，先按量程规则定满量程，再按本步定精度等级。',
    }
  }, [mode, dMax, span, req])

  return (
    <div className="calc-panel">
      <h3>精度等级：定级与选表</h3>
      <p className="desc">精度只有两个因素：最大绝对误差（分子）与量程（分母）。定级向上取整，选表向下取整。</p>
      <div className="btn-group mb-2">
        <button className={mode === 'grade' ? 'on' : ''} onClick={() => setMode('grade')} type="button">定级（已知误差 → 等级）</button>
        <button className={mode === 'pick' ? 'on' : ''} onClick={() => setMode('pick')} type="button">选表（已知要求 → 等级）</button>
      </div>
      <div className="calc-inputs">
        {mode === 'grade' ? (
          <>
            <Num label="最大绝对误差 |Δmax|" value={dMax} onChange={setDMax} hint="校验数据里各点 |示值−真值| 的最大值" />
            <Num label="量程 L" value={span} onChange={setSpan} hint="上限 − 下限，与 Δ 同单位" />
          </>
        ) : (
          <Num label="要求最大引用误差 γreq" unit="%" value={req} onChange={setReq} hint="工艺给出的允许误差" />
        )}
      </div>
      {r ? <Out {...r} /> : <div className="empty">填入数值后出结果</div>}
    </div>
  )
}

/* ───────── 2. 压力表量程选择 ───────── */
const RANGES = [0.1, 0.16, 0.25, 0.4, 0.6, 1.0, 1.6, 2.5, 4.0, 6.0, 10, 16, 25, 40, 60]

function PressureSelect() {
  const [pmax, setPmax] = useState('1.6')
  const [pmin, setPmin] = useState('0.6')
  const [steady, setSteady] = useState('no')

  const r = useMemo(() => {
    const hi = Number(pmax), lo = Number(pmin)
    if (!Number.isFinite(hi) || !Number.isFinite(lo) || hi <= 0 || lo < 0 || lo > hi) return null
    const upper = steady === 'yes' ? 0.75 : 2 / 3
    const needMin = hi / upper
    const needMax = lo > 0 ? lo * 3 : Infinity
    const pick = RANGES.find(x => x >= needMin - 1e-9 && x <= needMax + 1e-9)
    const anyPick = RANGES.find(x => x >= needMin - 1e-9)
    return {
      lines: [
        { k: '满量程下限（由 pmax 定）', v: `≥ pmax / ${fx(upper, 3)} = ${fx(needMin, 3)}` },
        { k: '满量程上限（由 pmin 定）', v: Number.isFinite(needMax) ? `≤ 3 × pmin = ${fx(needMax, 3)}` : '无约束（pmin = 0）' },
        { k: '推荐标准量程', v: pick ? `${pick} MPa` : (anyPick ? `${anyPick} MPa（但低于 1/3 下限要求）` : '超出标准系列'), hl: true },
        { k: '实际工作区间占比', v: pick ? `${fx(lo / pick * 100, 1)} % ~ ${fx(hi / pick * 100, 1)} %` : '—' },
      ],
      steps: [
        `工作压力 ≤ 满量程 ${steady === 'yes' ? '3/4（平稳场合）' : '2/3'} → 满量程 ≥ ${fx(needMin, 3)}`,
        `最小工作压力 ≥ 满量程 1/3 → 满量程 ≤ ${Number.isFinite(needMax) ? fx(needMax, 3) : '∞'}`,
        `在标准系列 ${RANGES.join(' / ')} 中取满足两端的最小档`,
      ],
      verdict: pick
        ? { ok: true, text: `选 ${pick} MPa 量程：工作区间落在 1/3~${steady === 'yes' ? '3/4' : '2/3'} 内` }
        : { ok: false, text: '两端约束冲突：区间太宽，单量程表覆盖不了，考虑双量程或更大量程 + 更高精度' },
      note: '量程选大 → 引用误差分母变大 → 同样绝对误差下精度等级变差。所以量程不是越大越好。',
    }
  }, [pmax, pmin, steady])

  return (
    <div className="calc-panel">
      <h3>压力表量程选择</h3>
      <p className="desc">弹性元件的线性区与疲劳寿命决定了 1/3 ~ 2/3 规则：最大工作压力不超过满量程的 2/3，最小不低于 1/3。</p>
      <div className="calc-inputs">
        <Num label="最大工作压力 pmax" unit="MPa" value={pmax} onChange={setPmax} />
        <Num label="最小工作压力 pmin" unit="MPa" value={pmin} onChange={setPmin} hint="脉动场合别填 0" />
        <Sel label="压力是否平稳" value={steady} onChange={setSteady} options={[['no', '有脉动 / 波动（按 2/3）'], ['yes', '平稳（可放宽到 3/4）']]} />
      </div>
      {r ? <Out {...r} /> : <div className="empty">填入数值后出结果</div>}
    </div>
  )
}

/* ───────── 3. 差压液位计：迁移 + 量程调整 ───────── */
function DpLevel() {
  const [vessel, setVessel] = useState('closed')
  const [hMin, setHMin] = useState('0')
  const [hMax, setHMax] = useState('2')
  const [rho, setRho] = useState('1000')
  const [hb, setHb] = useState('1.2')
  const [hi, setHi] = useState('2')
  const [rhoI, setRhoI] = useState('800')
  const [hQuery, setHQuery] = useState('1.2')
  const [lSet, setLSet] = useState('')

  const r = useMemo(() => {
    const H0 = Number(hMin), H1 = Number(hMax), p = Number(rho), b = Number(hb), i = Number(hi), pi = Number(rhoI)
    if (![H0, H1, p, b].every(Number.isFinite) || !(H1 > H0) || !(p > 0)) return null
    const dp = H => (p * G * (H + b)) - (vessel === 'closed' ? pi * G * i : 0)
    const dMin = dp(H0), dMax = dp(H1)
    const span = dMax - dMin
    const mig = Math.abs(dMin)
    const dir = Math.abs(dMin) < 1e-6 ? '无迁移' : dMin > 0 ? '正迁移' : '负迁移'
    const Lset = Number(lSet)
    const useAdj = Number.isFinite(Lset) && Lset > 0
    const L = useAdj ? Lset : span
    const upper = dMin + L
    const cur = dp(Number(hQuery))
    const I = 4 + 16 * ((cur - dMin) / L)

    return {
      lines: [
        { k: `Δp @ H=${fx(H0, 2)} m`, v: `${fx(dMin / 1000, 3)} kPa` },
        { k: `Δp @ H=${fx(H1, 2)} m`, v: `${fx(dMax / 1000, 3)} kPa` },
        { k: '迁移方向与迁移量', v: `${dir}，迁移量 ${fx(mig / 1000, 3)} kPa（取绝对值）`, hl: true },
        { k: '液位实际需要的量程', v: `${fx(span / 1000, 3)} kPa` },
        { k: useAdj ? '变送器设定量程（已调整）' : '变送器量程（未调整）', v: `${fx(L / 1000, 3)} kPa` },
        { k: '迁移后量程下限 / 上限', v: `${fx(dMin / 1000, 3)} / ${fx(upper / 1000, 3)} kPa` },
        { k: `H=${fx(Number(hQuery), 2)} m 时输出`, v: `${fx(I, 3)} mA`, hl: true },
      ],
      steps: [
        vessel === 'closed'
          ? `Δp(H) = ρg(H + h) − ρi·g·hi = ${p}×9.81×(H + ${b}) − ${pi}×9.81×${i}`
          : `Δp(H) = ρg(H + h) = ${p}×9.81×(H + ${b})`,
        `Δp(Hmin) = ${fx(dMin / 1000, 3)} kPa → ${dir}（判据：H=0 时 Δp 是否为 0）`,
        `迁移只改上下限，不改量程：量程 = Δp(Hmax) − Δp(Hmin) = ${fx(span / 1000, 3)} kPa`,
        useAdj ? `量程调整：先把下限迁到 ${fx(dMin / 1000, 3)} kPa，再把量程设为 ${fx(L / 1000, 3)} kPa → 上限 ${fx(upper / 1000, 3)} kPa` : '未做量程调整：量程 = 液位实际需要的量程',
        `I = 4 + 16 × (Δp − Δp下限) / 量程 = 4 + 16 × (${fx(cur / 1000, 3)} − ${fx(dMin / 1000, 3)}) / ${fx(L / 1000, 3)} = ${fx(I, 3)} mA`,
      ],
      verdict: I < 3.99 || I > 20.01
        ? { ok: false, text: I > 20 ? '输出超过 20 mA：变送器量程设小了，需要做量程调整' : '输出低于 4 mA：迁移方向或量程设错了' }
        : { ok: true, text: '输出在 4~20 mA 线性区间内' },
      note: '顺序铁律：先迁移，再调整。迁移改的是「4 mA 对应哪个 Δp」，调整改的是「20 mA 对应哪个 Δp」。',
    }
  }, [vessel, hMin, hMax, rho, hb, hi, rhoI, hQuery, lSet])

  return (
    <div className="calc-panel">
      <h3>差压液位计：迁移与量程调整</h3>
      <p className="desc">变送器测的是两个取压点之间的压差，工艺关心的是液位。两者差一个与安装位置、隔离液有关的常数——这就是迁移。</p>
      <div className="calc-inputs">
        <Sel label="容器" value={vessel} onChange={setVessel} options={[['open', '敞口（用压力变送器）'], ['closed', '密闭（用差压变送器）']]} />
        <Num label="液位下限 Hmin" unit="m" value={hMin} onChange={setHMin} hint="零液位通常填 0" />
        <Num label="液位上限 Hmax" unit="m" value={hMax} onChange={setHMax} />
        <Num label="被测介质密度 ρ" unit="kg/m³" value={rho} onChange={setRho} />
        <Num label="正压侧取压点低于零液位 h" unit="m" value={hb} onChange={setHb} hint="变送器在下方填正数，上方填负数" />
        {vessel === 'closed' ? (
          <>
            <Num label="负压侧隔离液柱高 hi" unit="m" value={hi} onChange={setHi} />
            <Num label="隔离液密度 ρi" unit="kg/m³" value={rhoI} onChange={setRhoI} hint="无隔离液时填 0" />
          </>
        ) : null}
        <Num label="想查的液位 H" unit="m" value={hQuery} onChange={setHQuery} />
        <Num label="变送器设定量程（可空）" unit="Pa" value={lSet} onChange={setLSet} hint="填了就算「已做量程调整」" />
      </div>
      {r ? <Out {...r} /> : <div className="empty">填入数值后出结果</div>}
    </div>
  )
}

/* ───────── 4. 节流式流量：开方器 ───────── */
function OrificeFlow() {
  const [k, setK] = useState('10')
  const [dpMax, setDpMax] = useState('25')
  const [dp, setDp] = useState('16')
  const [qAlarm, setQAlarm] = useState('')

  const r = useMemo(() => {
    const K = Number(k), D = Number(dpMax), d = Number(dp)
    if (![K, D, d].every(Number.isFinite) || !(D > 0) || !(K > 0) || d < 0) return null
    const qMax = K * Math.sqrt(D)
    const q = K * Math.sqrt(d)
    const iNo = 4 + 16 * (d / D)
    const iYes = 4 + 16 * Math.sqrt(d / D)
    const lines = [
      { k: '满量程流量 qmax = K√Δpmax', v: `${fx(qMax, 3)}` },
      { k: '当前流量 q = K√Δp', v: `${fx(q, 3)}`, hl: true },
      { k: '无开方器：变送器输出', v: `${fx(iNo, 3)} mA（与 Δp 线性）` },
      { k: '有开方器：变送器输出', v: `${fx(iYes, 3)} mA（与 q 线性）`, hl: true },
      { k: '当前流量占满量程', v: `${fx((q / qMax) * 100, 2)} %` },
    ]
    const steps = [
      `流量方程（不可压缩）：q = K·√Δp，K 由节流件几何与介质密度决定`,
      `q = ${K} × √${d} = ${fx(q, 3)}`,
      `无开方器：I = 4 + 16 × Δp/Δpmax = 4 + 16 × ${d}/${D} = ${fx(iNo, 3)} mA`,
      `有开方器：I = 4 + 16 × √(Δp/Δpmax) = 4 + 16 × √(${d}/${D}) = ${fx(iYes, 3)} mA`,
      `关键：没有开方器时「流量—电流」是平方关系，刻度不均匀；有开方器才线性`,
    ]
    const qa = Number(qAlarm)
    if (Number.isFinite(qa) && qa > 0) {
      const dA = (qa / K) ** 2
      lines.push({ k: `报警流量 ${fx(qa, 3)} 对应差压`, v: `${fx(dA, 3)} kPa` })
      lines.push({ k: '报警电流（无 / 有开方器）', v: `${fx(4 + 16 * (dA / D), 3)} / ${fx(4 + 16 * Math.sqrt(dA / D), 3)} mA` })
      steps.push(`报警：Δp报警 = (q报警/K)² = (${fx(qa, 3)}/${K})² = ${fx(dA, 3)} kPa`)
      steps.push(`两种接法的报警电流差 = ${fx(Math.abs(16 * (dA / D) - 16 * Math.sqrt(dA / D)), 3)} mA`)
    }
    return {
      lines, steps,
      verdict: d > D ? { ok: false, text: '当前差压超过变送器量程，输出会顶到 20 mA' } : { ok: true, text: '差压在量程内' },
      note: '开方器的作用就是消掉 q 与 Δp 的平方关系。有/无开方器的信号变换是本节最常考的一条。',
    }
  }, [k, dpMax, dp, qAlarm])

  return (
    <div className="calc-panel">
      <h3>节流式流量：开方器换算</h3>
      <p className="desc">节流元件把流量变成差压，平方关系由此而来。核心问题是：有开方器和没有开方器，信号怎么变。</p>
      <div className="calc-inputs">
        <Num label="流量系数 K" value={k} onChange={setK} hint="q = K√Δp，K 含节流面积、密度、流出系数" />
        <Num label="变送器量程 Δpmax" unit="kPa" value={dpMax} onChange={setDpMax} />
        <Num label="当前差压 Δp" unit="kPa" value={dp} onChange={setDp} />
        <Num label="报警流量（可空）" value={qAlarm} onChange={setQAlarm} hint="填了会算报警电流" />
      </div>
      {r ? <Out {...r} /> : <div className="empty">填入数值后出结果</div>}
    </div>
  )
}

/* ───────── 5. 热电偶：冷端修正与补偿导线 ───────── */
// IEC 60584 标准分度表，每 100 ℃ 取一点，线性插值。单位 mV。
const TC_TABLE = {
  K: { name: 'K 型（镍铬–镍硅）', spec: '−270 ~ 1300 ℃', range: [-200, 1300], t: [-200, -100, 0, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200, 1300], e: [-5.891, -3.554, 0, 4.096, 8.138, 12.209, 16.397, 20.644, 24.905, 29.129, 33.275, 37.326, 41.276, 45.119, 48.838, 52.410] },
  E: { name: 'E 型（镍铬–铜镍）', spec: '−270 ~ 1000 ℃', range: [-200, 900], t: [-200, -100, 0, 100, 200, 300, 400, 500, 600, 700, 800, 900], e: [-8.825, -5.237, 0, 6.319, 13.421, 21.036, 28.946, 37.005, 45.093, 53.112, 61.017, 68.787] },
  S: { name: 'S 型（铂铑10–铂）', spec: '−40 ~ 1600 ℃', range: [0, 1600], t: [0, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200, 1300, 1400, 1500, 1600], e: [0, 0.646, 1.441, 2.323, 3.259, 4.233, 5.239, 6.275, 7.345, 8.449, 9.587, 10.757, 11.951, 13.159, 14.373, 15.582, 16.777] },
  B: { name: 'B 型（铂铑30–铂铑6）', spec: '200 ~ 1800 ℃', range: [0, 1800], t: [0, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200, 1300, 1400, 1500, 1600, 1700, 1800], e: [0, 0.033, 0.178, 0.431, 0.787, 1.242, 1.792, 2.431, 3.154, 3.957, 4.834, 5.780, 6.786, 7.848, 8.956, 10.099, 11.263, 12.433, 13.591] },
}

function tcE(type, t) {
  const T = TC_TABLE[type]
  if (!T) return NaN
  const { t: xs, e: ys } = T
  if (t <= xs[0]) return ys[0] + (t - xs[0]) * (ys[1] - ys[0]) / (xs[1] - xs[0])
  if (t >= xs[xs.length - 1]) {
    const n = xs.length - 1
    return ys[n] + (t - xs[n]) * (ys[n] - ys[n - 1]) / (xs[n] - xs[n - 1])
  }
  for (let i = 0; i < xs.length - 1; i++) {
    if (t >= xs[i] && t <= xs[i + 1]) {
      return ys[i] + ((t - xs[i]) / (xs[i + 1] - xs[i])) * (ys[i + 1] - ys[i])
    }
  }
  return NaN
}

function tcT(type, mv) {
  // 反查：二分 + 线性插值
  const T = TC_TABLE[type]
  let lo = T.range[0], hi = T.range[1]
  const f = t => tcE(type, t) - mv
  const flo = f(lo), fhi = f(hi)
  if (flo * fhi > 0) return NaN
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2
    const fm = f(mid)
    if (flo * fm <= 0) { hi = mid; } else { lo = mid; }
  }
  return (lo + hi) / 2
}

function Thermocouple() {
  const [type, setType] = useState('K')
  const [t, setT] = useState('500')
  const [t0, setT0] = useState('30')
  const [wire, setWire] = useState('none')

  const r = useMemo(() => {
    const T = Number(t), T0 = Number(t0)
    if (!Number.isFinite(T) || !Number.isFinite(T0)) return null
    const tab = TC_TABLE[type]
    const eT = tcE(type, T)
    const eT0 = tcE(type, T0)
    const measured = eT - eT0           // 仪表读到的热电势（冷端在 t0）
    const corrected = measured + eT0    // 计算修正法：加回冷端电势
    const shown = tcT(type, measured)   // 若不修正，仪表按 0℃ 基准查表给出的示值
    const real = tcT(type, corrected)
    const lines = [
      { k: `E(${fx(T, 0)}℃, 0℃)`, v: `${fx(eT, 3)} mV` },
      { k: `E(${fx(T0, 0)}℃, 0℃)`, v: `${fx(eT0, 3)} mV` },
      { k: `仪表实测热电势 E(t, t0)`, v: `${fx(measured, 3)} mV` },
      { k: '不修正时仪表示值', v: `${fx(shown, 1)} ℃（偏低 ${fx(T - shown, 1)} ℃）` },
      { k: '计算修正后的真实温度', v: `${fx(real, 1)} ℃`, hl: true },
    ]
    const steps = [
      `中间温度定律：E(t, 0) = E(t, t0) + E(t0, 0)`,
      `E(t, t0) = ${fx(eT, 3)} − ${fx(eT0, 3)} = ${fx(measured, 3)} mV`,
      `计算修正：E(t, 0) = ${fx(measured, 3)} + ${fx(eT0, 3)} = ${fx(corrected, 3)} mV → 查表得 ${fx(real, 1)} ℃`,
    ]
    let verdict = { ok: true, text: '冷端不在 0℃ 时必须修正，否则示值偏低' }
    if (wire === 'reverse') {
      const err = tcT(type, corrected - 2 * eT0)
      lines.push({ k: '补偿导线接反后示值', v: `${fx(err, 1)} ℃（偏差 ${fx(err - T, 1)} ℃）`, hl: true })
      steps.push(`补偿导线接反：回路电势少 2×E(t0,0) = ${fx(2 * eT0, 3)} mV`)
      steps.push(`示值 = 查表(${fx(corrected - 2 * eT0, 3)} mV) = ${fx(err, 1)} ℃`)
      verdict = { ok: false, text: '补偿导线接反：示值明显偏低，必须保证极性正确' }
    } else if (wire === 'mismatch') {
      const eWrong = tcE('E', T0) // 举例：错配成 E 型补偿导线
      const err = tcT(type, corrected - eT0 + eWrong)
      lines.push({ k: '补偿导线分度号错配（按 E 型算）', v: `${fx(err, 1)} ℃（偏差 ${fx(err - T, 1)} ℃）`, hl: true })
      steps.push(`错配：补偿导线在 t0 产生的是 ${fx(eWrong, 3)} mV 而不是 ${fx(eT0, 3)} mV`)
      verdict = { ok: false, text: '分度号错配：热电偶、补偿导线、显示仪表必须三者一致' }
    }
    return {
      lines, steps, verdict,
      note: `分度表按 IEC 60584 标准值每 100 ℃ 取点线性插值（${tab.name}，讲义给的测温范围 ${tab.spec}；本表覆盖 ${tab.range[0]}~${tab.range[1]} ℃）。考试请以讲义附表为准，量级与方向一致。`,
    }
  }, [type, t, t0, wire])

  return (
    <div className="calc-panel">
      <h3>热电偶：冷端修正与补偿导线</h3>
      <p className="desc">补偿导线只是把冷端「搬家」到恒温处，不改变总热电势；真正的补偿要靠计算修正法或补偿电桥。</p>
      <div className="calc-inputs">
        <Sel label="分度号" value={type} onChange={setType} options={Object.entries(TC_TABLE).map(([k, v]) => [k, v.name])} />
        <Num label="测量端温度 t" unit="℃" value={t} onChange={setT} />
        <Num label="冷端温度 t0" unit="℃" value={t0} onChange={setT0} />
        <Sel label="补偿导线" value={wire} onChange={setWire} options={[['none', '接法正确'], ['reverse', '极性接反'], ['mismatch', '分度号错配']]} />
      </div>
      {r ? <Out {...r} /> : <div className="empty">填入数值后出结果</div>}
    </div>
  )
}

/* ───────── 6. 转子流量计：密度修正与改量程 ───────── */
const FLOATS = [['7900', '不锈钢 7900'], ['2500', '玻璃 2500'], ['11340', '铅 11340'], ['2700', '铝 2700'], ['1400', '塑料 1400']]

function Rotameter() {
  const [phase, setPhase] = useState('liquid')
  const [q0, setQ0] = useState('100')
  const [rho0, setRho0] = useState('1000')
  const [rho, setRho] = useState('800')
  const [rhoF, setRhoF] = useState('7900')
  const [kTarget, setKTarget] = useState('')
  const [p0, setP0] = useState('0.1')
  const [p, setP] = useState('0.5')
  const [T0, setT0] = useState('20')
  const [T, setT] = useState('60')

  const r = useMemo(() => {
    const Q0 = Number(q0), R0 = Number(rho0), R = Number(rho), RF = Number(rhoF)
    if (![Q0, R0, R, RF].every(Number.isFinite) || !(RF > R) || !(RF > R0)) return null
    const lines = []
    const steps = []
    let q
    if (phase === 'liquid') {
      q = Q0 * Math.sqrt((RF - R) / (RF - R0))
      lines.push({ k: '标定读数 q0', v: `${fx(Q0, 3)}` })
      lines.push({ k: '实际流量 q', v: `${fx(q, 3)}（修正系数 ${fx(Math.sqrt((RF - R) / (RF - R0)), 4)}）`, hl: true })
      steps.push(`液体密度修正：q = q0 × √[(ρf − ρ)/(ρf − ρ0)]`)
      steps.push(`q = ${Q0} × √[(${RF} − ${R})/(${RF} − ${R0})] = ${fx(q, 3)}`)
      steps.push(`物理含义：介质变轻 → 转子受到的浮力变小 → 同样压差下升得更高 → 实际流量大于读数`)
    } else {
      const P0 = Number(p0), P = Number(p), t0 = Number(T0), t = Number(T)
      if (![P0, P, t0, t].every(Number.isFinite) || !(P0 > 0) || !(P > 0)) return null
      const rhoGas0 = R0, rhoGas = R
      q = Q0 * Math.sqrt(rhoGas0 / rhoGas) * (P / P0) * ((t0 + 273.15) / (t + 273.15))
      lines.push({ k: '标定读数 q0', v: `${fx(Q0, 3)}` })
      lines.push({ k: '实际流量 q', v: `${fx(q, 3)}`, hl: true })
      steps.push(`气体：q ∝ 1/√ρ，且与压力成正比、与绝对温度成反比`)
      steps.push(`q = q0 × √(ρ0/ρ) × (p/p0) × (T0/T)，T 必须用 K`)
      steps.push(`q = ${Q0} × √(${rhoGas0}/${rhoGas}) × (${P}/${P0}) × (${t0 + 273.15}/${t + 273.15}) = ${fx(q, 3)}`)
    }
    const kt = Number(kTarget)
    if (Number.isFinite(kt) && kt > 0) {
      const newRf = kt * kt * (RF - R) + R
      lines.push({ k: `量程扩大 ${fx(kt, 2)} 倍所需转子密度`, v: `${fx(newRf, 0)} kg/m³`, hl: true })
      steps.push(`改量程 = 换转子材料改密度：q ∝ √(ρf − ρ)`)
      steps.push(`ρf新 = k²(ρf旧 − ρ) + ρ = ${fx(kt, 2)}² × (${RF} − ${R}) + ${R} = ${fx(newRf, 0)} kg/m³`)
      steps.push(`对照常见材料：不锈钢 7900、玻璃 2500、铅 11340、铝 2700、塑料 1400`)
    }
    return {
      lines, steps,
      verdict: { ok: true, text: phase === 'liquid' ? '液体密度修正是重点；气体只需知道与压力、温度有关' : '气体修正注意 T 必须用 K' },
      note: '转子流量计是「恒压差、变节流面积」：压差由转子重量与浮力平衡决定，所以恒定；变化的是流通面积。',
    }
  }, [phase, q0, rho0, rho, rhoF, kTarget, p0, p, T0, T])

  return (
    <div className="calc-panel">
      <h3>转子流量计：密度修正与改量程</h3>
      <p className="desc">恒压差、变节流面积。读数是在标定介质下刻的，换介质必须按密度修正；改量程靠换转子材料。</p>
      <div className="calc-inputs">
        <Sel label="介质" value={phase} onChange={setPhase} options={[['liquid', '液体'], ['gas', '气体']]} />
        <Num label="标定读数 q0" value={q0} onChange={setQ0} hint="刻度上读到的数" />
        <Num label={phase === 'liquid' ? '标定介质密度 ρ0' : '标定状态密度 ρ0'} unit="kg/m³" value={rho0} onChange={setRho0} hint="液体常为水 1000" />
        <Num label="实际介质密度 ρ" unit="kg/m³" value={rho} onChange={setRho} />
        <Sel label="转子材料" value={rhoF} onChange={setRhoF} options={FLOATS} hint="或直接改下面的数值" />
        <Num label="转子密度 ρf" unit="kg/m³" value={rhoF} onChange={setRhoF} />
        {phase === 'gas' ? (
          <>
            <Num label="标定压力 p0" unit="MPa" value={p0} onChange={setP0} />
            <Num label="实际压力 p" unit="MPa" value={p} onChange={setP} />
            <Num label="标定温度 T0" unit="℃" value={T0} onChange={setT0} />
            <Num label="实际温度 T" unit="℃" value={T} onChange={setT} />
          </>
        ) : null}
        <Num label="目标量程倍数 k（可空）" value={kTarget} onChange={setKTarget} hint="填了会反算需要的转子密度" />
      </div>
      {r ? <Out {...r} /> : <div className="empty">填入数值后出结果（需满足 ρf > ρ 且 ρf > ρ0）</div>}
    </div>
  )
}

/* ───────── 7. 误差综合 ───────── */
function ErrorCombine() {
  const [terms, setTerms] = useState([{ name: '传感器', v: '0.5' }, { name: '放大器', v: '0.2' }, { name: 'A/D 转换', v: '0.3' }])

  const r = useMemo(() => {
    const vals = terms.map(t => Number(t.v)).filter(Number.isFinite)
    if (!vals.length) return null
    const worst = vals.reduce((s, v) => s + Math.abs(v), 0)
    const rss = Math.sqrt(vals.reduce((s, v) => s + v * v, 0))
    return {
      lines: [
        { k: '误差项数', v: `${vals.length}` },
        { k: '最坏情况（线性相加）', v: `±${fx(worst, 4)} %`, hl: true },
        { k: '独立随机（方和根）', v: `±${fx(rss, 4)} %`, hl: true },
        { k: '两者之比', v: `${fx(worst / (rss || 1), 3)}` },
      ],
      steps: [
        `最坏情况：γ = Σ|γi| = ${vals.map(v => `|${v}|`).join(' + ')} = ${fx(worst, 4)} %`,
        `方和根：γ = √Σγi² = √(${vals.map(v => `${v}²`).join(' + ')}) = ${fx(rss, 4)} %`,
        `什么时候用哪个：各误差源可能同时同向偏（系统误差主导）→ 线性相加；彼此独立、随机性为主 → 方和根`,
      ],
      verdict: { ok: true, text: `若题目没说独立性，按最坏情况 ${fx(worst, 3)}% 答；说了「相互独立」按 ${fx(rss, 3)}% 答` },
      note: '课程里的「误差综合」与「误差分配」方向相反：综合是从各环节误差求总误差，分配是把总误差指标分给各环节。',
    }
  }, [terms])

  const upd = (i, patch) => setTerms(t => t.map((x, k) => (k === i ? { ...x, ...patch } : x)))

  return (
    <div className="calc-panel">
      <h3>误差综合：串联环节</h3>
      <p className="desc">多个环节的相对误差怎么合成，取决于误差源是否独立。这一条直接接第 1 章的误差理论。</p>
      <div className="calc-inputs">
        {terms.map((t, i) => (
          <div key={i} className="field">
            <label>
              环节 {i + 1}
              <button className="btn sm ghost" style={{ height: 20, padding: '0 6px', marginLeft: 6 }} onClick={() => setTerms(x => x.filter((_, k) => k !== i))} type="button">删</button>
            </label>
            <input className="input" value={t.name} onChange={e => upd(i, { name: e.target.value })} placeholder="名称" style={{ marginBottom: 5 }} />
            <input className="input mono" type="number" step="any" value={t.v} onChange={e => upd(i, { v: e.target.value })} placeholder="相对误差 %" />
          </div>
        ))}
      </div>
      <button className="btn sm mb-2" onClick={() => setTerms(t => [...t, { name: `环节 ${t.length + 1}`, v: '0.1' }])} type="button">+ 加一个环节</button>
      {r ? <Out {...r} /> : <div className="empty">至少填一个误差项</div>}
    </div>
  )
}

export const CALCULATORS = [
  { key: 'accuracy', name: '精度等级', tag: '第 1 章', Comp: AccuracyGrade },
  { key: 'pressure', name: '压力表量程', tag: '第 3 章 · 压力', Comp: PressureSelect },
  { key: 'level', name: '差压液位迁移', tag: '第 3 章 · 物位', Comp: DpLevel },
  { key: 'orifice', name: '节流开方换算', tag: '第 3 章 · 流量', Comp: OrificeFlow },
  { key: 'thermocouple', name: '热电偶冷端修正', tag: '第 2/3 章 · 温度', Comp: Thermocouple },
  { key: 'rotameter', name: '转子密度修正', tag: '第 3 章 · 流量', Comp: Rotameter },
  { key: 'error', name: '误差综合', tag: '第 1 章', Comp: ErrorCombine },
]
