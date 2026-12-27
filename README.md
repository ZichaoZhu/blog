# Goongmly Research Notes

个人科研知识主页，采用 Astro 静态构建、Markdown Content Collections、Svelte 交互和 Pagefind 搜索。基于真实 [Firefly](https://github.com/CuteLeaf/Firefly/tree/6d82554bfe1cb3d4b43adb0969dad1d43ac6dee3) 模板 6.16.8，锁定提交 `6d82554bfe1cb3d4b43adb0969dad1d43ac6dee3`；保留上游 MIT 许可与致谢。

迁移在 `feat/astro-firefly` 分支实施，原 Next 工作区保留。内容与验收证据见 [ACCEPTANCE](docs/migration/ACCEPTANCE.md)，专题与统计验收见 [TOPIC-HUBS-ACCEPTANCE](docs/migration/TOPIC-HUBS-ACCEPTANCE.md)，现行发布和回退见 [联合发布手册](docs/paper-trees/SETUP.md)。正式站点为 [blog.blessingworld.cn](https://blog.blessingworld.cn)，沿用 Vercel 的 `zichaozhus-projects/blog` 项目；本地预览使用已替换的个人媒体。

## 运行与检查

使用 Node **22.23.0** 和 pnpm **11.22.0**。只有 `pnpm-lock.yaml`；首次 checkout 需要 Git LFS 取得真实图片，CI 设置了 `lfs: true`。

```bash
pnpm install --frozen-lockfile
pnpm dev                       # 开发预览，不含生产 Pagefind 索引
pnpm test
pnpm lint:check                 # 只读；主动格式化使用 pnpm format
pnpm check
pnpm type-check
pnpm check:studio
pnpm build:studio
pnpm check:notes                # 列出公开笔记中需人工复核的文件与行号，无需先构建
pnpm build                     # 默认 preview，全站 noindex
pnpm verify:site                # 当前内容、渲染与本地链接检查
pnpm audit:migration            # 单独核对不可变的迁移快照
pnpm exec playwright install chromium
pnpm test:e2e
pnpm test:authoring             # 隔离副本中验证合集隐私与真实项目图片/发现范围
pnpm test:paper-trees           # 本地模拟身份、草稿与发布，需要 4322–4324 端口
pnpm preview --host 127.0.0.1 --port 4321
```

Astro 7 的 preview 会启动后台服务；可用 `pnpm preview stop` 停止。搜索验收必须使用 build 后的 preview。CI 验证相同步骤，**不会自动发布**。

需要验收同步时，构建后用 `pnpm preview:study` 启动回环预览。默认端口 4330，可通过 `BLOG_PREVIEW_PORT` 指定其它端口。每个端口对应独立的浏览器存储空间。测试同步服务只在内存里保存数据。

## 维护入口

- [内容模型](src/utils/note-model.ts) 区分公开、直链和草稿。[目录索引](src/utils/knowledge-index.ts) 先校验，再读取正文统计。课程、专题和归档使用 [同一套分页规则](src/utils/knowledge-model.ts)。
- [阅读工作区](src/features/reading/) 处理本地记录写入和未保存表单。各功能保留自己的业务规则。更改个人数据前先查 [存储键和读写](src/utils/reader-store.ts) 与 [同步范围](src/utils/study-sync.ts)。
- [主题](src/utils/theme.ts) 同时用于首屏和手动切换。[图片预览](src/components/features/FancyboxManager.astro) 负责绑定和释放事件。改动后应在同一标签页重复访问文章并验证后退。
- [测试副本](scripts/copy-test-workspace.ts) 统一排除私有配置和生成目录。压测与写作测试的夹具只写入临时目录。重构前后对照与回退点见 [验收报告](docs/REFACTOR_REPORT.md)。

## 写作

正文保存在 `src/content/posts/`，可以继续使用 Typora 和嵌套文件夹。文件夹影响编辑组织；地址由 frontmatter 的显式 `slug` 决定，改标题或移动文件不会改 URL。

```bash
pnpm new-post "进程调度" --slug process-scheduling --type course --course operating-systems --order 14 --topics operating-systems
pnpm new-post "论文阅读" --slug paper-reading-name --type paper --topics 3d-vision
pnpm new-post "实验日志" --slug experiment-log-name --type log --topics robotics
pnpm new-post --arxiv 1706.03762 --topics machine-learning
pnpm new-post "比较两种奖励设计" --slug reward-comparison --type experiment --topics robotics --question "模型能更快学会开门吗？" --dataset Meta-World --metrics "折扣回报"
pnpm new-post "关于奖励设计的猜想" --slug reward-idea --type idea --topics robotics
```

迁移快照及其 hash 保留为历史证据，日常 CI 按当前内容验证。旧笔记可正常更新正文、日期、可见性和移动目录；修改 slug 是地址变更，需要显式更新兼容映射。`audit:migration` 在已修改原文后失败表示与迁移时的内容不同，不阻止日常 CI。

默认生成 draft，不会公开。`--visibility published` 公开，`unlisted` 可凭地址访问但不进入公开列表、搜索、订阅和 sitemap；它不是访问控制，勿用于秘密内容。`--id` 可另设稳定标识，省略时等于 slug。重复 ID/slug、未知分类和重复课程讲次会报错。

发文前运行 `pnpm check:notes`。输出路径相对于 `src/content/posts/`，冒号后的数字是 Markdown 源文件行号。按提示检查缺失日期、未来日期（按上海时间）、更新日早于发布日、空小节、占位文字、疑似截断的摘要和缺少有效说明的图片。日期无法核实时保持空缺。为有信息的图片填写描述，纯装饰图片可以保留空 alt。`pnpm verify:site` 会自动打印各类提醒的数量。提醒不会改动原文或阻止发布，格式错误和损坏的链接仍按原规则报错。

```yaml
---
id: process-scheduling
slug: process-scheduling
title: 进程调度
description: 调度策略与权衡
type: course
topics: [operating-systems]
visibility: draft
course: { id: operating-systems, order: 14 }
# date: "2026-10-03"       # 只填真实日期，未知时省略
# updatedAt: "2026-10-04"  # 不使用文件 mtime 代替真实日期
---
```

类型为 `course / paper / log / idea / experiment / note`；课程和主题在 [catalog.ts](src/data/catalog.ts) 维护。课程讲次允许 0，按数字排序，只连接同课程上下篇。合集简介使用 `contentKind: collection`，不冒充文章。空正文不计入公开笔记。未知日期保持未知，RSS/Atom 只收录有真实日期的公开文章。

编译原理的《课程介绍与评分》作为普通课程文章，与各讲平级；文件仍为 `Compiler_Principle/index.md`，使用 `contentKind: note` 和 `course.order: 0` 排在 Lec1 前面。它进入文章、讲次导航、搜索、统计和订阅，旧内容链接已指向独立文章页。

2026-10-06 更新课程笔记：编译原理修订 Lec5、Lec10，并补入 Lec11、Lec12、Lec14、Lec15；Deep Learning for Computer Vision 导入 Lec2–Lec16；Machine Learning 导入 Lec1–Lec8。缺失讲次不补写、不重新编号。新增 27 篇没有真实发布日期，进入“日期未记录”归档，仍可通过课程、主题和全文搜索发现。编译原理复用已有图片，DL4CV 仅复制正文引用的 60 张图片；ML 的本地课件／详细笔记入口没有公开导入，正文保留。原有 zhuzichao 作者字段统一改为 Goongmly，历史迁移快照和旧作者地址的兼容映射保留。

论文可添加 `paper: { title, authors, year, venue, paperUrl, arxivUrl, doiUrl, codeUrl, analysisUrl }`；只填已核实信息。研究日志、想法和实验使用各自类型；项目尚无公开条目，保留真实空状态。

论文解析树在钉钉、Xmind 等外部工具中维护。在文章 YAML Front Matter 的现有 `paper` 对象中添加可选字段即可：

```yaml
paper:
  analysisUrl: "" # 之后填写解析树的 HTTP/HTTPS 分享链接
```

填写后，文章“论文资料”区显示“查看论文解析树 ↗”，复用现有按钮交互并在新标签页打开；旧文正文中以“解析树”命名的钉钉及站内 Markdown 树链接也可识别。没有可用链接时隐藏按钮。已有论文资料字段继续保留在同一个 `paper` 对象中。外部链接的查看与编辑权限在对应平台设置。

文章标题和简介下方的元信息按固定顺序展示，顺序不受 YAML 字段书写位置影响：第一行是作者、发布日期、更新日期、记录类型；第二行是课程及讲次、主题、标签；第三行是正文计算的字数、预计阅读时长。未填写的可选字段省略，未知发布日期显示“日期未记录”；ID、slug、visibility 等管理字段不展示。同一名称只显示一次，依次优先保留课程、主题、标签。论文专属资料继续放在独立资料区。

### 论文、研究与笔记关联

`--arxiv` 支持新式编号、版本号和 arxiv.org 上的论文链接。它在本机写作时读取 arXiv 的标题、摘要、作者、首发年份和原文链接，默认用不带版本号的编号生成固定地址，保留请求的论文版本。导入后先核对作者和来源，将摘要改写为自己的阅读简介，再按需填写笔记日期。下载失败会报错，已有目录不会被覆盖。上线后的阅读页面不依赖此 API。

论文库收录有 `paper` 信息的独立论文，系列导读留在分类中。可搜索作者、标题、方向、年份、arXiv、DOI 和对比资料，勾选两到三篇并分享当前视图。每篇的「对比 6/6」表示笔记已记录全部六项，可选择「仅看对比资料齐全」。资料缺失时保留空项，阅读状态单独标注。复制的 BibTeX 是按已有信息生成的 `@misc`，正式引用前请对照出版方条目。

在已有的 `paper` 对象里按需增加以下字段。阅读状态可以省略，取值为 `queued` 待读、`tree` 仅看解析树、`read` 已读原文、`studied` 精读、`reproduced` 已复现。对比表按任务、方法、数据集、评估指标、主要发现、局限的顺序展示，缺项标注「笔记未记录」。

```yaml
paper:
  readingStatus: tree
  comparison:
    task: 让机器人从图像偏好中学习任务奖励。
    method: 用图像对的偏好训练单张图的打分模型。
    datasets: 7 项仿真任务
    metrics: 成功率和每回合累计回报
    findings: 7 项任务上均优于直接评分。
    limitations: 未验证真实相机画面下的表现。
```

研究文章沿用 `log`、`idea`、`experiment`。调研与技术实践在 `log` 中分别设置 `research.kind` 为 `review`、`guide`。可选的 `research.stage` 支持 `planned`、`investigating`、`running`、`completed`、`paused`。未完成的 `research.question` 会出现在研究页的待验证问题中。实验的 `dataset`、`metrics` 和 `commit` 也放在 `research` 下，只写适合公开的信息。实验模板包含假设、基线、复现条件、结果、失败分析和后续计划。

正文可写 `[[rl-vlm-f-reading|RL-VLM-F]]`，推荐使用固定 slug。也可使用普通 Markdown 链接 `[RL-VLM-F](/notes/rl-vlm-f-reading/)`。公开笔记之间的正文链接会自动生成反向引用和 [引用图谱](src/pages/paths/index.astro)。Wiki 链接找不到唯一的公开笔记时，构建会提示核对目标。学习路线按 [learning-paths.ts](src/data/learning-paths.ts) 中的顺序展示，步骤缺失的路线不会显示。

首页的「最近阅读」和「收藏」使用本浏览器的站点存储。选中文字可划线或写批注，点「取消」或按 Esc 放弃本次操作。点击已有高亮可以取消划线、编辑或移除批注。取消划线会保留文字批注，之后可从文章顶部的「批注」列表恢复划线。删除文字批注或整条记录需要确认。收藏、进度和批注默认只在当前浏览器里保存。跨设备同步需由作者手动确认。清除站点数据会移除本机记录。

首页的两份个人列表各显示最近 10 篇。从「我的阅读」或文章批注窗口进入 `/reading/`，可以翻页、按标题找回旧文、管理收藏分类，也可以检索原句和批注并跳回正文。两个标签页修改同一条批注时，后保存的页面会保留输入，提示选择要留下的版本。

进入「我的阅读」里的「导出与恢复」，使用 Markdown 整理划线与批注，使用 JSON 备份和迁移划线、批注、收藏、分类与阅读进度。文件为明文，请妥善保存。换设备或换域名时，在原浏览器下载 JSON，在目标浏览器选择文件，核对预览后再确认合并。重复标记会跳过，同一句的不同批注保留本机版本，已有的进度和收藏分类也会保留。预览期间记录有变动时，请重新选择文件。

文内搜索支持跨加粗、链接的连续原句与 LaTeX。点击公式可查看源码并复制。PDF 对照在当前浏览器打开读者选中的本地文件，关闭对照后释放文件，站点不上传 PDF。

## 学习与科研工具

首页的「学习与科研工具」汇总十二个入口，也可以从「我的阅读」「论文」「研究」进入相关工具。

| 工具 | 怎么用 |
| --- | --- |
| 双文对照 `/compare/` | 从文章工具栏带入第一篇，搜索第二篇。两边可独立滚动、定位目录、划线和批注，拖动分隔条或用方向键调节比例。手机上改为上下排列。复制对照页网址只会带上公开笔记标识。 |
| 概念词典 `/glossary/` | 可按中英文名、缩写或领域查找。正文首次匹配的术语会带点状下划线，悬停、键盘聚焦或轻触查看解释。维护 [glossary.ts](src/data/glossary.ts) 的中英文名、别名、简释、公式和关联笔记。 |
| 科研周报 `/research/weekly/` | 周一到周日为一周。按 `date` 和 `updatedAt` 收集新增和更新，同周只记一次。可选附上笔记中已写好的论文发现、实验指标和结论。其他笔记可以补选。批注没有时间戳，需要逐条勾选。生成后可编辑、保存、复制或下载 Markdown。重新生成会替换编辑框里的内容。 |
| 研究问题 `/research/questions/` | 公开问题取自笔记的 `research.question`。可跟进到本机，或从论文末尾新建问题，关联其他论文、课程和实验。公开稿的修改仍需编辑 Markdown。 |
| 论文演进 `/papers/evolution/` | 按笔记作者指定的关系阅读，可跳转原文、论文库对比和双文对照。年份、方法与局限沿用论文元数据。 |
| 实验看板 `/research/lab/` | 用 [蒸馏结果](public/kd-demo/kd_digits.csv) 比较各组的表现，可下载 [训练代码](public/kd-demo/kd_digits.py)。本机 CSV 第一列是严格递增的步数或轮次，后续 1–8 列为数值指标，需有表头，支持 2–20,000 行数据，最大 2 MB。图像对照示例用同一张照片和模糊效果演示滑块。切换为自己的两张图即可对照实验结果。 |
| 交互笔记 `/interactive/` | 在知识蒸馏、价值迭代、梯度下降、卷积、注意力与五十音章节动手练习。示例绑定在 [interactive-lessons.ts](src/data/interactive-lessons.ts)，修改章节标题时同步核对锚点。 |
| 间隔复习 `/review/` | 单篇或双文选中文字后制卡，也能独立新建卡片。四档自评首次分别安排在 10 分钟、1 天、2 天、4 天后，最长 365 天。支持撤销评分、回到原句及导出 Markdown。 |
| 学习热力图 `/archive/#activity` | 按天查看近 365 天的文章、字数、论文、日志和个人阅读。字数按首次发布日期计入当前全文，论文按笔记发布日期统计，缺失日期的文章不计入。个人阅读按本地日期和文章去重，旧数据只能还原已知的最后阅读日。 |
| 科研收件箱 `/research/inbox/` | 收录 arXiv 编号、链接、资料、想法和实验。可关联已有笔记和解析树，推进进度或归档。不会改写原笔记。 |
| 知识问答 `/ask/` | 输入问题后点击「查找依据」，复用 Pagefind、词典与论文对比字段。可选择本机模型整理摘录、出题、转为卡片或导出带链接的 Markdown。 |
| 跨设备同步 `/sync/` | 逐项比较收藏及分类、阅读进度、划线与批注、复习卡片。只有点击「确认同步」后才合并。 |

**本机数据**按浏览器和站点来源隔离。对照组合、私人研究问题和周报草稿单独保存在浏览器中，现有阅读 JSON 备份不含这三项。换设备、换域名或清除站点数据前，保留对照网址，分别导出问题和周报。CSV 和图片只在当前页面读取，不上传。分享周报前请检查选入的批注、研究问题和链接，预览环境生成的链接指向预览站点。

### 本地试用和数据边界

运行 `pnpm build` 和 `pnpm preview:study`，打开 [本机预览](http://127.0.0.1:4330/)。在普通窗口保存一张卡片，进入「跨设备同步」预览并确认，再在无痕窗口重复同步。两个窗口共享进程内的临时库，重启服务后库会清空，浏览器记录仍保留。普通 `pnpm preview` 只提供静态页面。

- 问答只检索公开笔记。不开模型也能核对来源。点击「用本机 AI 生成」时，浏览器把问题和匹配的公开材料提交到本机 `http://127.0.0.1:11434/api/chat`，需要 Ollama 已运行、允许此站点来源且已安装 `deepseek-r1:8b`。模型挑选段落或生成复习题，事实和卡片答案取自原文、词典及结构化字段。选摘仍需人工核对。对话不会自动保存。
- 私人同步沿用 [Studio 的 GitHub 作者登录与私有数据仓库](docs/paper-trees/SETUP.md)。发布流程和同步共用[正式域名配置](src/config/production-sites.ts)。请从 `https://blog.blessingworld.cn/sync/` 登录，Studio 只接受这个博客来源。预览模式不访问正式 Studio。读取或写入前，服务端均检查作者会话与仓库私有状态。论文解析树的编辑入口仍单独控制。
- 确认同步后，作者数据存为私人仓库里的 `reading/owner.json`，每份最多 1 MiB。Git 历史会保留过去的内容，仓库有权限的成员可读。服务端检查写入来源、会话令牌和版本号。本机保留上次同步的副本，用来识别后续删除。两端分别修改的字段会合并，阅读进度优先取最近一次，两端冲突的批注或卡片需要手选。预览期间任一端变化时重新预览。
- 现有阅读 JSON 备份不包含复习卡片、收件箱和每日阅读明细。收件箱、每日阅读明细、研究问题、周报和本机 PDF 均不进入同步库。

### 添加一个公开问题

在现有研究笔记的 YAML 中补充所需字段。进展依次可选 `planned`（想法）、`investigating`（调研中）、`running`（实验中）、`completed`（已解决）、`paused`（已搁置）。背景取自文章的 `description`，关联笔记取自正文里的站内笔记链接。没有结论时可省略 `conclusion`。

```yaml
research:
  question: 教师模型过于自信，会影响蒸馏的效果吗？
  stage: investigating
  hypothesis: 其余类别分到的概率可能太小。
  experiment: 比较相同随机种子下的硬标签、蒸馏和打乱组。
  nextStep: 固定其他条件后比较不同温度。
```

### 把两篇论文连起来

把以下两段分别合并到两篇笔记现有的 `paper` 对象中。从第二篇开始，`from` 填前一篇的 `slug`。关系由作者明确指定，两个节点都公开后才显示。系列内出现环时构建会报错。

```yaml
# π0 所在的笔记
paper:
  evolution:
    series: π 系列 · 从模仿示范到积累经验
```

```yaml
# π0.5 所在的笔记
paper:
  evolution:
    from: pi0-reading
    inherited: 用视觉、语言和动作共同训练通用的操作策略。
    change: 加入多种家庭场景和子任务标注。
```

## 图片、渲染与搜索

图片继续和 Markdown 放在一起，例如 `![示意](./assets/图 + 1.png)`。构建时安全解析原路径并生成响应式图片；保留原始字节和原图查看链接，支持中文、空格、加号与百分号路径，拒绝越界。Typora 高亮/上下标、zoom 图片、数学公式、代码和 Mermaid 通过构建时插件兼容；原文不做批量改写。

旧 `/blog/...`、筛选查询、标题锚点和 `/api/images/...` 在静态预览提供兼容访问。旧地址映射见 [legacy-routes.json](src/data/legacy-routes.json) 和 [LINK_REPORT](docs/migration/LINK_REPORT.md)。正式 HTTP 301/308 规则需选定托管平台后生成和验证；静态兼容页不是 HTTP 重定向。

Pagefind 索引包含公开且非空的文章和项目正文，每份正文只有一个地址。`/search/` 支持关键词、类型（含项目）、主题、课程与精确标签筛选。返回时恢复已加载条数、滚动位置和焦点。详见[论文检索与方向维护](docs/paper-search.md)。分页每页 25 条，搜索每批 20 条。打开快速搜索时开始预热 Pagefind，完整搜索先显示前 5 条再补全当前批。无 JS 时仍可阅读、按课程/主题和分页导航；全文搜索需要 JS。检索的实际多语言限制见验收报告。

## 专题与统计

主导航为首页、Courses、Papers、Research、Projects、归档。课程专题按 `course.id` 分组并按讲次阅读；论文、研究和项目按受控 `topics` 分组。Research 的日志、想法、实验入口继续保留。主题卡展示简介和真实数量，点整行进入专题内主题页；多主题记录可以出现在多个组，全站文章、字数只统计一次。

`/archive/` 按真实发布日期倒序展示全部公开文章及项目，不受置顶、讲次或更新时间影响；同日记录按稳定标识排序。年份目录链接到 `/archive/<年份>/`，缺失发布日期的记录放在最后的 `/archive/undated/`，不根据文件时间推测。全部归档和年份视图共用每页 25 篇的静态分页，越界页和不存在的年份为 404，无 JS 也可访问。归档时间线整行可点击，复用目录交互；右栏复用站点统计。时间线展示文章的真实标签。旧 `/archive/?category=...` 仍兼容原有专题，`/archive/?tag=...` 进入同一标签的精确搜索。

`/notes/` 和 `/notes/page/2/` 保留为旧总览，原 `/notes/<slug>/` 正文地址保持有效。`type: note` 仍可通过搜索和全站主题发现。不要根据文件夹或标题猜测分类；新主题先加到 `src/data/catalog.ts`，删除主题前应迁移引用，否则构建会指出源文件。零篇课程仍可访问；无主题论文、研究或项目进入“未设置主题”。未知集合和越界分页为 404，各分页保留自身 canonical。

项目放在 `src/content/projects/`；`draft: false` 且正文非空才进入发现、搜索、统计和 sitemap，例如：

```yaml
---
title: 项目名称
published: 2026-10-03
updated: 2026-10-04
topics: [robotics, 3d-vision]
tags: [实验]
draft: false
---
```

站点统计由构建时共享索引生成，包含公开文章及公开项目；介绍、draft、unlisted 和空正文均不计入。分类是实际使用的受控主题去重，标签去除首尾空白后去重；总字数使用正文的 `reading-time` 算法（中文按字符、英文按词）。最后活动取真实发布／更新日期最大值，缺失日期不推测，未来日期显示“日期待核实”。

运行时长读取 `siteConfig.siteStartDate`（当前 `2025-01-01`），按 `Asia/Shanghai` 自然日计算，建站当天为第 0 天。无 JS 显示构建时的真实统计与日期；有 JS 每分钟及恢复可见时更新时间，内容变化仍需重新构建。开发模式不缓存共享索引，公开／草稿、正文和主题修改会更新预览。

专题页在 1024px 以下使用标题下方的折叠导航。1024–1359px 显示左侧导航，统计移到正文底部。1360px 起显示左右两栏。宽屏可用栏外的小箭头分别收起或展开两栏，中间区域随之调整。首页和文章页在 960px 以上也可收起各自的右栏。文章页收起右栏后，文章目录仍可从标题上方打开，阅读设置可从顶栏打开。开关状态跟随本机阅读偏好保存。

在网络合适时，鼠标停留在站内栏目或文章链接约 150 毫秒，或通过键盘聚焦链接，可提前读取一个目标页面的 HTML。省流量模式和慢速网络跳过预取。

## 风格与媒体

默认优先使用本机字体，英文保留 Avenir Next，中文使用本机的 Noto 黑体、苹方或微软雅黑。阅读设置保留樱花、书页、手册三种主题和 15–21 px 字号。选择「Noto 黑体」时，正文按需加载本地托管的 Noto Sans SC 字形。代码与公式保留专用字体。

返回入口复用 `BackLink` 的“<”形图标；普通操作复用 `btn-plain` / `btn-regular`，卡片复用 `TopicGroups` / `topic-group`，侧栏和移动端目录复用 `toc-item sidebar-nav-item`。这些样式共用悬浮、按下和键盘焦点状态，`knowledge-action` 只负责布局。专题、主题、分类和辅助页使用 `KnowledgeLayout`；订阅页文章列表继续复用 `NoteList`。导航箭头使用内联 SVG，避免与持久导航及 Swup 替换区域中的同名图标引用冲突。

`src/config/` 配置 Firefly 导航、侧栏、主题、首页背景视频、音乐、樱花和波浪。手机首页先显示竖版静图，点播放才加载视频。桌面首页在首屏加载完成且横幅连续可见 4 秒后自动播放，点击播放可跳过等待。切换页面时取消倒计时并释放视频。导航上的动效按钮保存用户选择；减少动态和省流量偏好默认阻止背景视频，后台标签暂停装饰。音乐失败后停止，点击播放可重试；音乐需用户点击播放，单实例跨 Swup 切页保持状态，刷新后不自动播放。后续替换 `backgroundWallpaper.ts` 的背景视频或 `musicConfig.ts` 的音频时，应重新测量媒体传输体积。主页人物头像使用共享 WebP 小图，原 PNG 保留。

主题色由 `siteConfig.ts → themeColor.hue` 控制，目前为 OKLCH 蓝色 `250`。强调色、页面背景、目录和按钮共享这套变量。配色在服务器输出，无 JS 也生效；颜色选择器关闭时使用网站配置，浏览器里保存的旧颜色不覆盖它。开启颜色选择器后仍可使用访客保存的配色。

当前启用素材

| 元素 | 当前内容与文件 | 替换时提供 |
| --- | --- | --- |
| 背景视频 | 上杉绘梨衣动态壁纸，`public/assets/videos/erii-background-560bf14e-720p.mp4`，1280×720，30 fps，约 4.29 MB，静音循环。4K 原片与 1080p 版本保留 | 一个 MP4，推荐 H.264、横屏、10–30 秒可循环片段，目标 3–5 MB，配一张静态封面 |
| 桌面静态横幅 | 晴天海边书屋；`src/assets/images/DesktopWallpaper/seaside-bookshop-desktop.jpg`，3840×2160 | 一张横向 JPG / PNG / WebP / AVIF，建议 1920×1080 或更大 |
| 手机静态横幅 | 晴天海边书屋竖图；`src/assets/images/MobileWallpaper/seaside-bookshop-mobile.jpg`，1216×2160 | 一张竖向 JPG / PNG / WebP / AVIF，建议 1080×1920；可选，未提供时可裁切桌面图 |
| 导航／个人资料头像 | 粉发角色 `public/avatars/MyGirl.png`；构建生成 350×348 的 `MyGirl.webp` | 一个正方形头像，建议至少 512×512；PNG 优先，其他常见格式也可适配 |
| 音乐 | 《使一颗心免于哀伤》哼唱片段，配置艺人为知更鸟 / HOYO-MiX / Chevy；`public/assets/music/使一颗心免于哀伤-哼唱.mp3`，39 秒，0.94 MB | 一个或多个 MP3，以及每首的曲名、作者；可提供自己的配乐／录音 |
| 音乐封面／歌词 | 知更鸟专辑插画 `public/assets/music/cover/109951169585655912.webp`，512×512；当前无歌词 | 每首一张方形 JPG / PNG / WebP 封面，可选；带时间戳的 `.lrc` 歌词文件可选 |
| 飘落樱花 | Canvas / Worker 绘制，10 片；贴图 `public/assets/images/effects/sakura.png` | 若替换花瓣形状，提供一张透明背景 PNG；数量、速度只需指定参数 |
| 浏览器图标 | `public/favicon/firefly-32.png` | 一张方形 logo，建议 PNG 512×512 或 SVG |

背景图／视频在 `backgroundWallpaper.ts` 配置；新背景图建议另取文件名，放入 `src/assets/images/`，视频放入 `public/assets/videos/`。静态封面复用 `WallpaperSection.astro` 已按设备选择的横幅图片。三份新素材分别来自 `【哲风壁纸】上杉绘梨衣-动漫角色.mp4`、`【哲风壁纸】书屋-大海-晴天-电脑.jpg`、`【哲风壁纸】书屋-大海-晴天-手机.jpg`，原始字节保留，页面静态背景由 Astro 自动优化。头像在 `profileConfig.ts` 与 `siteConfig.ts → navbar.logo` 配置，原始图处理在 `scripts/optimize-avatar.ts`。音乐及封面在 `musicConfig.ts → local.playlist` 配置，歌词显示默认关闭。

波浪和打字机是程序效果，不需要额外媒体文件。Spine 流萤看板娘、Live2D 当前均未启用；如果需要替换并启用，提供完整模型资源文件夹或 ZIP（模型描述、骨骼／模型数据、贴图、动作等），然后按资源实际格式适配。仅替换当前背景动效时，提供 MP4 即可。

## 构建与模板升级

构建保留实际使用的头像优化、LQIP、Astro、未启用看板娘资源裁剪、内联脚本压缩与 Pagefind。当前无 GitHub 指令卡片、VNDB 页面或自定义字体子集，默认流程省略其任务；启用后分别运行 `pnpm github-cards`、`node --import tsx scripts/generate-vndb-covers.ts`、`node --import tsx scripts/subset-fonts.ts`，再将必要步骤加回 build。OG 图片生成关闭。

升级 Firefly 时另建分支对比锁定上游，重点核对内容 schema/公开判定、课程导航、搜索摘要与筛选、Markdown 插件顺序、SEO/旧链接和 Swup 媒体生命周期。保留本站适配，而不复制新示例内容或全量覆盖 config。升级 Node/Astro/pnpm 时同时更新锁文件、CI 和验收记录，再运行全部检查及 500 篇临时压力构建：

```bash
node --import tsx scripts/benchmark-content.ts --count 500 --output-dir /tmp/firefly-scale-new
```

压力数据只写入新的临时目录，绝不进入真实内容目录。实测结果代表本机与当时语料，不能承诺部署后的 CDN 性能。

## 发布

默认 `pnpm build` 生成 `dist/` 静态预览，全站 noindex。本地核对正式 SEO 时使用 `PUBLIC_SITE_MODE=production PUBLIC_SITE_ORIGIN=https://blog.blessingworld.cn pnpm build`；缺少有效 HTTPS origin 时直接失败。

`vercel.json` 指定 Astro、`dist/` 和锁文件安装，并按 `VERCEL_ENV` 区分生产与预览 SEO。配置由 `node scripts/generate-vercel-config.mjs` 从 `src/data/legacy-routes.json` 生成，覆盖旧文章（含末尾斜杠）与图片的 HTTP 308；更新迁移映射后重新生成并提交，单元测试会检查规则是否齐全。使用静态配置保证 Git 部署在构建前读取完整路由。Node 版本限定在已验证的 22 系列。

正式更新须按 [博客与 Studio 联合发布手册](docs/paper-trees/SETUP.md) 操作。仅在已获发布授权、允许分支的目标提交已推送并通过检查后，登记一次代码发布任务。保存任务 ID，核对两站部署 ID、版本回执和成功记录。若状态未知，先按该任务对账，避免重复发布。

全站回退也通过同一个流程，选用同时保留博客和 Studio 两份部署的成功代码任务。回退会改变公开笔记和资源，操作前先核对新增内容。早期的[迁移发布记录](docs/migration/DEPLOYMENT.md)和[单站回退记录](docs/migration/ROLLBACK.md)仅供查阅历史。私有凭据、`.paper-trees/` 和 `.vercel/` 不进入源码仓库。
