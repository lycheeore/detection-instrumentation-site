#!/usr/bin/env node
// 图静态体检：规范符合性检查。 用法：node scripts/check-figures.mjs [id ...]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIR = path.join(ROOT, 'content', 'figures')

const ALLOWED_VARS = [
  '--fig-ink', '--fig-ink2', '--fig-line', '--fig-bg',
  '--fig-fill', '--fig-fill2', '--fig-accent', '--fig-accent2',
  '--fig-ok', '--fig-warn', '--fig-font',
]
const FONT_SIZES = ['12', '13', '15', '18']
const STROKE_WIDTHS = ['1', '1.5', '2']

let targets = process.argv.slice(2)
const files = fs.existsSync(DIR)
  ? fs.readdirSync(DIR).filter(f => f.endsWith('.svg')).sort()
  : []
if (targets.length) targets = files.filter(f => targets.includes(f.replace(/\.svg$/, '')))
else targets = files

if (!targets.length) {
  console.log('content/figures/ 下没有 svg')
  process.exit(0)
}

let bad = 0
for (const f of targets) {
  const raw = fs.readFileSync(path.join(DIR, f), 'utf8')
  const errs = []
  const warns = []

  if (!/^<svg\b/.test(raw.trim())) errs.push('根元素必须是 <svg>')
  const vb = raw.match(/viewBox="([^"]+)"/)
  if (!vb) errs.push('缺少 viewBox')
  else {
    const p = vb[1].trim().split(/[\s,]+/).map(Number)
    if (p.length !== 4 || p.some(Number.isNaN)) errs.push(`viewBox 格式错误：${vb[1]}`)
    else {
      if (p[0] !== 0 || p[1] !== 0) errs.push(`viewBox 必须从 0 0 开始，当前 ${vb[1]}`)
      if (p[2] !== 680) errs.push(`viewBox 宽度必须 680，当前 ${p[2]}`)
      if (p[3] < 60) warns.push(`viewBox 高度 ${p[3]} 偏小`)
      // 越界检查
      const ys = [...raw.matchAll(/\by="(-?\d+(?:\.\d+)?)"/g)].map(m => +m[1])
      const maxY = Math.max(0, ...ys)
      if (vb && maxY > p[3]) errs.push(`有元素 y=${maxY} 超出 viewBox 高度 ${p[3]}`)
      if (vb && maxY < p[3] - 60) warns.push(`底部留白过多：最大 y=${maxY}，viewBox 高 ${p[3]}`)
    }
  }
  if (/<svg[^>]*\s(width|height)=/.test(raw)) errs.push('<svg> 上不要写 width/height')
  if (/<style[\s>]/i.test(raw)) errs.push('禁止 <style> 块')
  if (/<script[\s>]/i.test(raw)) errs.push('禁止 <script>')
  if (/(href|xlink:href)\s*=\s*"(?!#)/.test(raw)) errs.push('禁止外部引用')
  if (/#[0-9a-fA-F]{3,8}\b/.test(raw)) errs.push('出现硬编码颜色 #xxx，必须用 var(--fig-*)')
  if (/\brgb\(|\bhsl\(/.test(raw)) errs.push('出现硬编码颜色 rgb()/hsl()')
  if (/fill="(?!none|var\(|url\(|currentColor|transparent)/.test(raw) && !/fill="var\(--fig-/.test(raw)) {
    const m = raw.match(/fill="([^"]*)"/g).filter(s => !/fill="(none|url\(|currentColor|transparent)/.test(s) && !/var\(--fig-/.test(s))
    if (m.length) errs.push(`fill 用了非语义值：${[...new Set(m)].join(' ')}`)
  }
  if (!/role="img"/.test(raw)) warns.push('缺少 role="img"')
  if (!/aria-label="/.test(raw)) warns.push('缺少 aria-label')

  for (const m of raw.matchAll(/font-size="([^"]+)"/g)) {
    if (!FONT_SIZES.includes(m[1])) warns.push(`字号 ${m[1]} 不在允许集合 ${FONT_SIZES.join('/')}`)
  }
  for (const m of raw.matchAll(/stroke-width="([^"]+)"/g)) {
    if (!STROKE_WIDTHS.includes(m[1])) warns.push(`线宽 ${m[1]} 不在允许集合 ${STROKE_WIDTHS.join('/')}`)
  }
  if (/font-family="/.test(raw) && !/font-family="var\(--fig-font\)"/.test(raw)) {
    warns.push('font-family 建议统一写 var(--fig-font)')
  }

  const used = new Set([...raw.matchAll(/var\((--[a-z0-9-]+)\)/g)].map(m => m[1]))
  for (const v of used) if (!ALLOWED_VARS.includes(v)) errs.push(`未知变量 ${v}，只能用 ${ALLOWED_VARS.join(', ')}`)

  const tag = errs.length ? '✗' : warns.length ? '!' : '✓'
  console.log(`${tag} ${f}  (${raw.length} B)`)
  for (const e of errs) console.log(`    错误  ${e}`)
  for (const w of warns) console.log(`    提示  ${w}`)
  if (errs.length) bad++
}
console.log(`\n共 ${targets.length} 张，${bad} 张有错误`)
process.exit(bad ? 1 : 0)
