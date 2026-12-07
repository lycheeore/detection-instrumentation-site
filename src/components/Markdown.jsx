import { createContext, useContext, Children, isValidElement, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import hljs from 'highlight.js/lib/common'
import { slugify } from '../lib/slug.js'
import { docById } from '../lib/search.js'
import Icon from './Icon.jsx'

const InPre = createContext(false)
const InQuote = createContext(false)

const CJK = /[\u3000-\u303f\u4e00-\u9fa5\uff00-\uffef]+/g
const TEXT_CMD = /\\(text|mathrm|mbox|textbf|textit)\{[^{}]*\}/g
// KaTeX 不认的裸符号：换成等价命令（\text{...} 内部不处理）
const SYMBOLS = [
  [/℃/g, '^{\\circ}\\text{C}'],
  [/°/g, '^{\\circ}'],
  [/Ω/g, '\\Omega'],
  [/±/g, '\\pm'],
  [/×/g, '\\times'],
  [/÷/g, '\\div'],
  [/≈/g, '\\approx'],
  [/≤/g, '\\le'],
  [/≥/g, '\\ge'],
  [/∝/g, '\\propto'],
  [/→/g, '\\to'],
  [/⇒/g, '\\Rightarrow'],
  [/∞/g, '\\infty'],
]

/**
 * 公式里的裸中文（X_{上}、p_{气相}、串联: …）KaTeX 会报警且按数学斜体排。
 * 统一包成 \text{}，已经包过的不重复包。跳过代码块。
 */
export function wrapCjkInMath(src) {
  const lines = src.split('\n')
  let inFence = false
  const out = lines.map(line => {
    if (/^\s*```/.test(line)) { inFence = !inFence; return line }
    if (inFence) return line
    // 先处理 $$...$$，再处理 $...$（行内）
    return line
      .replace(/\$\$[\s\S]*?\$\$/g, fixMath)
      .replace(/\$[^$\n]+\$/g, fixMath)
  })
  return out.join('\n')
}

function fixMath(seg) {
  const stash = []
  let s = seg.replace(TEXT_CMD, m => {
    stash.push(m)
    return `\u0000${stash.length - 1}\u0000`
  })
  for (const [re, rep] of SYMBOLS) s = s.replace(re, rep)
  s = s.replace(CJK, m => `\\text{${m}}`)
  return s.replace(/\u0000(\d+)\u0000/g, (_m, i) => stash[+i])
}

/** ::: kind 标题 … :::  →  > [!KIND] 标题  引用块（内容仍按 markdown 渲染） */
export function transformContainers(src) {  const lines = src.split('\n')
  const out = []
  let i = 0
  while (i < lines.length) {
    const m = lines[i].match(/^:::\s*(note|warn|check|formula|fold)\b\s*(.*)$/i)
    if (!m) { out.push(lines[i]); i++; continue }
    const kind = m[1].toUpperCase()
    const title = m[2].trim()
    const body = []
    let depth = 1
    i++
    while (i < lines.length) {
      if (/^:::\s*$/.test(lines[i])) { depth--; i++; if (!depth) break; continue }
      if (/^:::\s*(note|warn|check|formula|fold)\b/i.test(lines[i])) depth++
      body.push(lines[i])
      i++
    }
    out.push(`> [!${kind}] ${title}`)
    out.push('>')
    for (const b of body) out.push(b.trim() === '' ? '>' : '> ' + b)
    out.push('')
  }
  return out.join('\n')
}

function textOf(node) {
  if (node == null || node === false) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (isValidElement(node)) return textOf(node.props?.children)
  return ''
}

const CALLOUT = {
  NOTE: { cls: 'note', icon: 'info', label: '说明' },
  WARN: { cls: 'warn', icon: 'warn', label: '易错' },
  CHECK: { cls: 'check', icon: 'checkCircle', label: '自检' },
  FORMULA: { cls: 'formula', icon: 'formula', label: '公式' },
  FOLD: { cls: 'fold', icon: 'note', label: '展开' },
}

function Blockquote({ children }) {
  const arr = Children.toArray(children)
  const first = arr[0]
  let kind = null
  let title = ''
  let rest = arr
  if (isValidElement(first) && first.type === 'p') {
    const m = textOf(first.props.children).match(/^\[!(\w+)\]\s*([\s\S]*)$/)
    if (m && CALLOUT[m[1]]) {
      kind = m[1]
      title = m[2].trim()
      rest = arr.slice(1)
    }
  }
  if (!kind) return <blockquote>{children}</blockquote>
  const c = CALLOUT[kind]
  const head = title || c.label

  if (kind === 'FOLD') {
    return (
      <details className="fold">
        <summary>{head}</summary>
        <div className="fold-body">
          <InQuote.Provider value>{rest}</InQuote.Provider>
        </div>
      </details>
    )
  }
  return (
    <div className={`callout ${c.cls}`}>
      <div className="co-head">
        <Icon name={c.icon} />
        <span>{head}</span>
      </div>
      <div className="co-body">
        <InQuote.Provider value>{rest}</InQuote.Provider>
      </div>
    </div>
  )
}

let FIG = null
let FIG_PENDING = null
function loadFigures() {
  if (FIG) return Promise.resolve(FIG)
  if (!FIG_PENDING) FIG_PENDING = import('../generated/figures.js').then(m => { FIG = m.default; return FIG })
  return FIG_PENDING
}

function Figure({ id, alt }) {
  const [svg, setSvg] = useState(() => (FIG ? FIG[id] : null))
  useEffect(() => {
    let alive = true
    loadFigures().then(f => { if (alive) setSvg(f[id] || null) })
    return () => { alive = false }
  }, [id])
  if (!svg) {
    return <div className="fig-missing">{FIG ? `图 ${id} 尚未生成` : '正在载入图…'}</div>
  }
  return (
    <figure>
      <div className="fig-box" dangerouslySetInnerHTML={{ __html: svg }} />
      {alt ? <figcaption>{alt}</figcaption> : null}
    </figure>
  )
}

function Pre({ children }) {
  const [copied, setCopied] = useState(false)
  const child = Children.toArray(children)[0]
  const cls = (isValidElement(child) && child.props?.className) || ''
  const lang = cls.match(/language-([\w-]+)/)?.[1]
  const raw = textOf(isValidElement(child) ? child.props.children : children)
  const html = useMemo(() => {
    if (lang && hljs.getLanguage(lang)) {
      try { return hljs.highlight(raw, { language: lang, ignoreIllegals: true }).value } catch { return null }
    }
    return null
  }, [raw, lang])
  const copy = () => {
    navigator.clipboard?.writeText(raw).then(
      () => { setCopied(true); setTimeout(() => setCopied(false), 1400) },
      () => {},
    )
  }
  return (
    <pre>
      <button className="copy" onClick={copy} type="button">{copied ? '已复制' : '复制'}</button>
      <InPre.Provider value>
        {html ? <code className={cls} dangerouslySetInnerHTML={{ __html: html }} /> : <code className={cls}>{raw}</code>}
      </InPre.Provider>
    </pre>
  )
}

function Code({ className, children }) {
  const inPre = useContext(InPre)
  if (inPre) return <code className={className}>{children}</code>
  return <code className={className}>{children}</code>
}

function Anchor({ href = '', children, ...rest }) {
  if (href.startsWith('doc:')) {
    const id = href.slice(4)
    const d = docById(id)
    if (!d) return <span className="doclink missing" title={`文档 ${id} 不存在`}>{children}</span>
    return <Link className="doclink" to={`/doc/${id}`} title={d.subtitle || d.title}>{children}</Link>
  }
  if (href.startsWith('fig:')) return <Figure id={href.slice(4)} alt={textOf(children)} />
  if (/^(https?:)?\/\//.test(href) || href.startsWith('mailto:')) {
    return <a href={href} target="_blank" rel="noopener noreferrer" {...rest}>{children}</a>
  }
  if (href.startsWith('#')) return <a href={href} {...rest}>{children}</a>
  return <a href={href} {...rest}>{children}</a>
}

function Img({ src = '', alt = '' }) {
  if (src.startsWith('fig:')) return <Figure id={src.slice(4)} alt={alt} />
  return <img src={src} alt={alt} loading="lazy" style={{ maxWidth: '100%', borderRadius: 8 }} />
}

function Paragraph({ children }) {
  const arr = Children.toArray(children)
  if (arr.length === 1 && isValidElement(arr[0]) && arr[0].type === Figure) return arr[0]
  return <p>{children}</p>
}

function makeHeading(Tag) {
  return function Heading({ children }) {
    const inQuote = useContext(InQuote)
    const ctx = useContext(HeadingCtx)
    const text = textOf(children).trim()
    let id
    if (!inQuote && ctx && (Tag === 'h2' || Tag === 'h3')) {
      id = slugify(text, ctx.used)
    } else {
      id = slugify(text, null)
    }
    return <Tag id={id}>{children}</Tag>
  }
}

const HeadingCtx = createContext(null)

function Table({ children }) {
  return (
    <div className="table-wrap">
      <table>{children}</table>
    </div>
  )
}

const REMARK = [remarkGfm, remarkMath]
const REHYPE = [rehypeKatex]

// react-markdown 默认只放行 http/https/mailto/tel 与相对路径，会把 fig: / doc: 洗成空串。
// 这里显式放行站内自定义协议，其余一律照默认规则过滤。
const defaultUrlTransform = url => {
  const safe = ['http://', 'https://', 'mailto:', 'tel:', '/', './', '../', '#']
  if (safe.some(p => url.startsWith(p))) return url
  return ''
}
function urlTransform(url) {
  if (/^(fig|doc):[a-z0-9-]+$/i.test(url)) return url
  return defaultUrlTransform(url)
}

export default function Markdown({ source, className = '' }) {
  // 每次 source 变化重置已用 slug 集合
  const key = source ? source.length + ':' + source.slice(0, 64) : ''
  const ctx = useMemo(() => ({ used: new Set() }), [key])

  const text = useMemo(() => wrapCjkInMath(transformContainers(source || '')), [source])
  const h1 = useMemo(() => makeHeading('h1'), [])
  const h2 = useMemo(() => makeHeading('h2'), [])
  const h3 = useMemo(() => makeHeading('h3'), [])
  const h4 = useMemo(() => makeHeading('h4'), [])

  return (
    <div className={`prose ${className}`}>
      <HeadingCtx.Provider value={ctx}>
        <ReactMarkdown
          remarkPlugins={REMARK}
          rehypePlugins={REHYPE}
          urlTransform={urlTransform}
          components={{
            h1, h2, h3, h4,
            a: Anchor,
            img: Img,
            p: Paragraph,
            pre: Pre,
            code: Code,
            blockquote: Blockquote,
            table: Table,
          }}
        >
          {text}
        </ReactMarkdown>
      </HeadingCtx.Provider>
    </div>
  )
}
