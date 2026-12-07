#!/usr/bin/env node
// 一次性/可重跑：把「期末复习」资料转成 crash 轨内容。
// 用法：node scripts/import-crash.mjs [--src <目录>]
// 产物：content/crash/*.md（已改写 frontmatter、去掉重复 H1、wikilink → doc: 链接、<details> → ::: fold）
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const argv = process.argv.slice(2)
const srcIdx = argv.indexOf('--src')
const SRC = srcIdx >= 0 ? argv[srcIdx + 1] : process.env.CRASH_SRC
if (!SRC) {
  console.error('用法：node scripts/import-crash.mjs --src <期末复习资料目录>')
  console.error('或设环境变量 CRASH_SRC 指向该目录')
  process.exit(1)
}
const OUT = path.join(ROOT, 'content', 'crash')

// 源文件名（不含扩展名）→ 目标文档 id
const MAP = {
  '00-从这里开始': 'crs-00-overview',
  '01-考试作战地图': 'crs-01-map',
  '02-填空速记卡': 'crs-02-fill',
  '03-必背简答手册': 'crs-03-short',
  '04-计算题模板': 'crs-04-calc',
  '05-综合设计题框架': 'crs-05-design',
  '06-真题还原': 'crs-06-past',
  '07-知识主线': 'crs-07-thread',
  '10-第一章-检测技术基础': 'sys-01-basics',
  '11-第二章-检测元件': 'sys-02-elements',
  '12-温度检测': 'sys-03-temperature',
  '13-压力检测': 'sys-04-pressure',
  '14-物位检测': 'sys-05-level',
  '15-流量检测': 'sys-06-flow',
  '16-成分检测': 'sys-07-composition',
  '17-显示仪表': 'sys-08-display',
  '18-现代检测': 'sys-09-modern',
  '20-模拟卷': 'crs-20-mock',
  '21-考前速览': 'crs-21-last',
  '22-错题补丁': 'crs-22-patch',
  '23-专题-热电偶三者匹配': 'crs-23-tc-match',
  '24-专题-差压液位计迁移': 'crs-24-dp-migration',
  '30-录音考点提纲': 'crs-30-syllabus',
  '31-录音原文-上': 'crs-31-rec-a',
  '32-录音原文-下': 'crs-32-rec-b',
  '40-习题-课后K01-K54': 'crs-40-k',
  '41-习题-课堂T01-T68': 'crs-41-t',
  '42-真题原卷Z01-Z09': 'crs-42-z',
  '43-溯源表': 'crs-43-trace',
}

// 只导入 crash 轨自己的文件（1x 属于 system 轨，由写作者重写）
const SPEC = [
  ['00-从这里开始', 10, '备考总案', '范围裁定 · 资料地图 · 三向索引', '高', 20, ['范围', '计划', '索引']],
  ['01-考试作战地图', 20, '考试作战地图', '试卷结构 · 命题规律 · 答题模板', '高', 15, ['试卷结构', '答题模板', '策略']],
  ['02-填空速记卡', 30, '填空速记卡', '142 条 · 遮右默答', '高', 40, ['填空', '速记', '易混']],
  ['03-必背简答手册', 40, '必背简答手册', 'A 级 20 条 · B 级速查', '高', 50, ['简答', '背诵', '判分点']],
  ['04-计算题模板', 50, '计算题模板', 'M1–M6 · 判据 → 公式 → 五步', '高', 55, ['计算', '模板', '精度等级', '迁移', '开方器']],
  ['05-综合设计题框架', 60, '综合设计题框架', '四段式 + 三套范例', '高', 45, ['设计题', '选型', '答题框架']],
  ['06-真题还原', 70, '真题还原与解析', '2016 A/B 卷 + 2018 卷', '高', 60, ['真题', '解析', '必考清单']],
  ['07-知识主线', 80, '知识主线', '四问串全书', '中', 20, ['主线', '总览', '串联']],
  ['20-模拟卷', 90, '模拟卷 A', '50 题 · 附答案与解析', '高', 120, ['模拟卷', '自测', '答案']],
  ['21-考前速览', 100, '考前速览', '最后一小时 · 数字 / 对比 / 陷阱', '高', 30, ['速览', '必背数字', '陷阱']],
  ['22-错题补丁', 110, '错题补丁', '模拟卷失分点专项', '中', 45, ['错题', '补丁', '补漏']],
  ['23-专题-热电偶三者匹配', 120, '专题一 · 热电偶三者匹配', '对应选择 2-4', '高', 25, ['热电偶', '分度号', '补偿导线', '错配']],
  ['24-专题-差压液位计迁移', 130, '专题二 · 差压液位计迁移', '对应计算 4-4', '高', 35, ['物位', '迁移', '量程调整', '差压变送器']],
  ['30-录音考点提纲', 140, '录音考点提纲', '老师亲口划的重点 · 带时间码', '高', 40, ['考纲', '录音', '重点', '时间码']],
  ['31-录音原文-上', 150, '录音原文（上）', '最后一课转写 · 66 分钟前半', '低', 60, ['录音', '原文', '转写']],
  ['32-录音原文-下', 160, '录音原文（下）', '最后一课转写 · 66 分钟后半', '低', 40, ['录音', '原文', '转写']],
  ['40-习题-课后K01-K54', 170, '课后习题 K01–K54', '题源 · 对答案找原题', '中', 90, ['习题', '题源', '课后']],
  ['41-习题-课堂T01-T68', 180, '课堂习题 T01–T68', '题源 · 老师讲过的题', '中', 110, ['习题', '题源', '课堂']],
  ['42-真题原卷Z01-Z09', 190, '真题原卷 Z01–Z09', '九套卷面转录', '中', 70, ['真题', '原卷', '题源']],
  ['43-溯源表', 200, '溯源表', '原件 MD5 指纹 · 可复核', '不考', 5, ['溯源', '校验', 'MD5']],
]

function splitFrontmatter(text) {
  if (!text.startsWith('---')) return { fm: {}, body: text }
  const end = text.indexOf('\n---', 3)
  if (end < 0) return { fm: {}, body: text }
  const raw = text.slice(3, end)
  const body = text.slice(end + 4).replace(/^\r?\n/, '')
  const fm = {}
  for (const line of raw.split(/\r?\n/)) {
    const m = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/)
    if (m) fm[m[1]] = m[2].trim()
  }
  return { fm, body }
}

function convertBody(body) {
  let out = body.replace(/\r\n/g, '\n')

  // 1) 去掉正文首个 H1（标题由 frontmatter 提供）
  out = out.replace(/^\s*#\s+[^\n]*\n+/, '')

  // 2) <details><summary>X</summary> … </details>  →  ::: fold X … :::
  out = out.replace(
    /^[ \t]*<details>\s*<summary>([\s\S]*?)<\/summary>[ \t]*\r?\n?/gm,
    (_m, s) => `::: fold ${s.trim()}\n`,
  )
  out = out.replace(/^[ \t]*<details>[ \t]*\r?\n?[ \t]*<summary>([\s\S]*?)<\/summary>[ \t]*\r?\n?/gm,
    (_m, s) => `::: fold ${s.trim()}\n`)
  out = out.replace(/^[ \t]*<summary>([\s\S]*?)<\/summary>[ \t]*\r?\n?/gm, (_m, s) => `::: fold ${s.trim()}\n`)
  out = out.replace(/^[ \t]*<\/details>[ \t]*\r?\n?/gm, ':::\n')

  // 3) wikilink → doc: 链接（含 [[a|b]] 与 [[a]]，容忍尾部反斜杠）
  out = out.replace(/\[\[([^\]|\\]+?)(?:\\?\|([^\]\\]+?))?\\?\]\]/g, (m, target, label) => {
    const key = target.trim()
    const id = MAP[key]
    const text = (label || key).trim()
    if (!id) return text
    return `[${text}](doc:${id})`
  })

  // 4) 收尾：去掉文末 Obsidian 的「相关：」双链行（改为 frontmatter related）
  out = out.replace(/\n*相关：[^\n]*(?:\n[^\n]*)?$/m, '\n')

  // 5) 压缩三行以上空行
  out = out.replace(/\n{4,}/g, '\n\n\n')
  return out.trim() + '\n'
}

function yamlList(arr) {
  return '[' + arr.map(s => s).join(', ') + ']'
}

if (!fs.existsSync(SRC)) {
  console.error(`源目录不存在：${SRC}`)
  process.exit(2)
}
fs.mkdirSync(OUT, { recursive: true })

let n = 0
for (const [file, order, title, subtitle, weight, minutes, tags] of SPEC) {
  const srcPath = path.join(SRC, file + '.md')
  if (!fs.existsSync(srcPath)) {
    console.error(`✗ 缺源文件 ${file}.md`)
    continue
  }
  const raw = fs.readFileSync(srcPath, 'utf8')
  const { fm, body } = splitFrontmatter(raw)
  const id = MAP[file]
  const body2 = convertBody(body)

  const related = []
  for (const m of body.matchAll(/\[\[([^\]|\\]+?)(?:\\?\|([^\]\\]+?))?\\?\]\]/g)) {
    const rid = MAP[m[1].trim()]
    if (rid && rid !== id && !related.includes(rid)) related.push(rid)
  }

  const sourceBits = []
  if (fm.source) sourceBits.push(fm.source)
  if (fm.teacher) sourceBits.push(`授课教师：${fm.teacher}`)
  if (fm.created) sourceBits.push(`整理于 ${fm.created}`)
  sourceBits.push(`原始文件：${file}.md`)

  const out = `---
id: ${id}
track: crash
order: ${order}
title: ${title}
subtitle: ${subtitle}
chapter: 备考资料
exam_weight: ${weight}
est_minutes: ${minutes}
tags: ${yamlList(tags)}
figures: []
related: ${yamlList(related.slice(0, 8))}
source: ${sourceBits.join('；')}
---

${body2}`
  fs.writeFileSync(path.join(OUT, id + '.md'), out, 'utf8')
  console.log(`✓ ${id}.md  ← ${file}.md  (${out.length} B, related ${related.length})`)
  n++
}
console.log(`\n导入 ${n} 篇到 content/crash/`)
