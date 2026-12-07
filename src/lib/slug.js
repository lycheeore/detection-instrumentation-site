// 构建脚本与渲染器共用：保证目录里的锚点 id 与正文标题 id 完全一致。

export function slugify(text, used) {
  const base =
    String(text || '')
      .replace(/[*_`~]/g, '')
      .trim()
      .replace(/[^\w\u4e00-\u9fa5-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase() || 'sec'
  let k = base
  let i = 2
  while (used && used.has(k)) k = `${base}-${i++}`
  if (used) used.add(k)
  return k
}

/**
 * 按文档顺序抽取「顶层」标题（跳过代码块与引用块内部），并给出与渲染器一致的锚点 id。
 * 渲染器对 h2/h3 逐个调用 slugify，顺序与这里完全相同。
 */
export function extractHeadings(body) {
  const out = []
  const used = new Set()
  let inFence = false
  for (const line of body.split('\n')) {
    if (/^\s*```/.test(line)) { inFence = !inFence; continue }
    if (inFence) continue
    if (/^\s*>/.test(line)) continue // 引用/容器内部不算顶层标题
    const m = line.match(/^(#{1,4})\s+(.+?)\s*$/)
    if (!m) continue
    const text = m[2].replace(/[*_`~]/g, '').trim()
    const level = m[1].length
    const item = { level, text }
    if (level >= 2 && level <= 3) item.id = slugify(text, used)
    out.push(item)
  }
  return out
}
