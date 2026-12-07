# 检测技术与仪表 · 学习站

《检测技术与仪表》（自动化专业本科）全栈学习站。三条轨道：**知识体系**讲透原理、**课程速成**对齐最后一课录音划定的考试范围、**拓展深入**把课程概念接到现代传感与软测量。

纯静态站点（Vite + React），内容是 `content/` 下的 Markdown + SVG，可直接发到 GitHub Pages；个人学习记录存在浏览器本地，可选同步到你自己的私有仓库或自建服务。

---

## 快速开始

```bash
npm install
npm run dev          # 先跑内容管线，再起开发服务器 http://127.0.0.1:5173
npm run build        # 产出 dist/，可直接静态托管
npm run preview      # 本地预览构建结果
```

内容改动后必须重跑内容管线（`npm run dev` / `npm run build` 会自动跑）。

---

## 目录结构

```
content/
  system/    知识体系轨（九章系统讲义，八段结构）
  crash/     课程速成轨（备考资料原文改造，判据/模板/真题/题源）
  deep/      拓展深入轨（六段结构，每篇标明接课程哪一章）
  figures/   SVG 原理图（内联渲染，跟随主题配色）
  _规范.md   写作与图规范（改内容前先读）
scripts/
  build-content.mjs   内容管线：frontmatter 校验 → catalog / 正文 chunk / 图 / 全文索引 / 图谱 / 题库
  import-crash.mjs    把「期末复习」资料转成 crash 轨（可重跑）
  check-figures.mjs   SVG 规范体检（viewBox/颜色变量/线宽/越界）
  render-figures.mjs  SVG → PNG（浅色 + 深色），用于目检坐标
  shot.mjs            零依赖 CDP 截图，验证页面
server/
  sync-server.mjs     可选的自建同步服务（本地 JSON 存储）
src/
  generated/          内容管线产物，勿手改
  lib/                存储、同步、检索、slug
  components/         布局、Markdown 渲染、检索弹层
  pages/              首页 / 文档 / 检索 / 图谱 / 刷题 / 计算器 / 我的 / 设置
  widgets/            交互式计算器
```

---

## 三条轨道

| 轨道 | 目录 | 读者 | 目标 |
|---|---|---|---|
| 知识体系 | `content/system/` | 想真正学懂的人 | 讲清物理原理、公式怎么来、为什么这样设计、工程怎么落地 |
| 课程速成 | `content/crash/` | 考前 1–3 天 | 按录音考纲划范围，只留判据与操作链 |
| 拓展深入 | `content/deep/` | 已有基础、往工程/科研走 | 把课程概念接到现代传感、信号链、不确定度与软测量 |

三轨不是同一内容的三个难度，是三种目的。

---

## 内容管线

`scripts/build-content.mjs` 做六件事：

1. **frontmatter 校验**：`id` / `track` / `order` / `title` / `subtitle` / `exam_weight` / `est_minutes` / `tags` / `source` 必填；`figures` / `related` / 正文里的 `fig:` `doc:` 引用必须能解析到真实文件。
2. **图 id 归一**：正文与 frontmatter 允许省略 `fig-` 前缀，统一成文件名写法。
3. **catalog.js**：全站元数据（含由标题树生成的目录锚点），首屏即用。
4. **docs/<id>.js**：每篇正文一个独立 chunk，按需 `import()`。
5. **figures.js / search.js / quiz.js**：图、纯文本全文索引、自动抽取的题卡，全部懒加载。
6. **graph.js**：文档 ↔ 标签 ↔ 关联的三类节点与边。

常用命令：

```bash
node scripts/build-content.mjs            # 严格模式，引用缺失直接失败
node scripts/build-content.mjs --draft    # 内容还在增量写作时，引用缺失只提示
node scripts/build-content.mjs --check    # 只校验不生成
node scripts/check-figures.mjs [id ...]   # 图体检
node scripts/render-figures.mjs [id ...]  # 图 → .figcheck/<id>.light.png / .dark.png
```

### 题库是自动抽的

`quiz.js` 里的题卡全部从站内文档抽取，题面与答案是原文，不改写：

- `crs-02-fill` 的 `| 问 | 答 | 级 |` 表格 → 填空卡
- `crs-03-short` 的 `### A1 …` 小节 → 必背简答卡
- `crs-21-last` 的必背数字表 → 数字卡
- `system` / `deep` 轨的 `::: check` 块 → 章节自检卡

改这些源文档，题库自动跟着变。

---

## 写作约定（详见 `content/_规范.md`）

- **结构化图表优先，禁用生活化类比。**
- 落脚点是「判据 → 操作」的可执行链，不是可记忆的结论。
- 数字类结论必须可复核：给算式与代入过程，不留手算孤值。
- 图一律用语义变量（`var(--fig-ink)` 等），不写死颜色，深浅色主题自动跟随。
- 公式里的裸中文由渲染层统一包成 `\text{}`；`Ω ℃ ± × ≈ ≤ ≥ ∝ →` 等 KaTeX 不认的符号也在渲染层换算，内容里照常写。

容器语法：

```markdown
::: note 标题      ::: warn 标题      ::: check 自检
::: formula 名称   ::: fold 答案
```

---

## 功能

- **文档阅读**：目录锚点、上下篇、阅读进度自动保存、掌握度四档、整篇收藏、整篇笔记、**选中文字收藏摘录**。
- **全文检索**：`Ctrl/⌘ K` 唤起；跨标题/小标题/正文，多词 AND（空格分隔）。
- **知识关联**：三轨路线图（知识体系 / 课程速成 / 拓展深入），纵向是学习顺序，连线是跨轨关联；悬停看关联、点标签看覆盖范围。
- **刷题自测**：Leitner 盒间隔重复（答对进一盒、答错退一盒，≥3 盒算已掌握），支持按题组/状态筛选与错题重练。
- **计算器**：精度定级与选表、压力表量程、差压液位迁移与量程调整、节流开方换算、热电偶冷端修正、转子密度修正与改量程、误差综合。每个都给出「输入 → 判据 → 结果 → 步骤」。
- **学习设置**：深浅色主题、跨设备同步、JSON 导入导出备份。

---

## 同步后端（可选）

学习记录默认只存在当前浏览器（localStorage 单键整包）。要跨设备，两条路任选：

**① GitHub 私有仓库（无服务器）**
在「学习设置」填你的私有仓库名 + 细粒度 PAT（只勾该仓库的 `Contents: Read and write`）。记录写成仓库里的 `progress.json`，用 Contents API 读写。

**② 自建同步服务**
```bash
node server/sync-server.mjs --port 8787 --token 你的令牌
```
然后在「学习设置」填 `http://127.0.0.1:8787`。

两条路都是「整包 JSON + 逐实体按 `updatedAt` 合并」，冲突不覆盖、只提示。令牌只存在浏览器本地，导出的备份不含令牌。

---

## 部署到 GitHub Pages

构建产物是纯静态文件，`base` 已设为相对路径，仓库名任意：

```bash
npm run build        # 产出 dist/
# 把 dist/ 推到 gh-pages 分支，或用 GitHub Actions 上传 dist 作为 Pages 产物
```

仓库里附了 `.github/workflows/deploy.yml`，推上去即可自动发布；不用就删掉。

---

## 数据来源与可信度

- 讲义九份共 768 页 + 最后一课录音 66 分钟，均在考试范围内。
- `crash` 轨保留了原始资料的「溯源表」（原件 MD5 指纹），可复核转录是否与原件一致。
- `system` / `deep` 轨中超出讲义的外部标准内容（IEC 60584、ISO 5167、GUM、IEC 61508 等）均在正文标注来源；示例数据明确标「示例数据」。
