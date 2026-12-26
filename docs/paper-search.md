# 论文检索与方向维护

进入「论文 → 机器人」可按研究方向浏览。点击方向后，可再按论文年份、会议或来源、是否附有解析树缩小范围。搜索页将条件保存在网址中，可以复制链接。每批显示 20 篇，打开笔记后点「返回筛选结果」会回到原先那一条。

## 写新文章

继续使用既有的 `type: paper` 和 `topics`。机器人论文保留 `robotics` 主题，用具体的 `tags` 描述内容。比如一篇研究 VLA 过程奖励的笔记可以填写

```yaml
type: paper
topics: [robotics]
tags: [VLA, 过程奖励]
```

在 `paper` 下填已确认的字段即可。

| 字段 | 如何使用 |
| --- | --- |
| `title`、`authors` | 论文原题和作者列表均可检索。超过三位作者时可点击展开 |
| `year`、`venue` | 论文年份和来源筛选。没有填的文章仍能被关键词找到，不会用笔记发布日期猜测论文年份 |
| `arxivUrl`、`doiUrl`、`paperUrl` | 支持完整链接或独立的现代 arXiv 编号、DOI 精确查询。arXiv 版本号可省略 |
| `analysisUrl` | 填可供读者打开的解析树链接。已有正文钉钉链接、站内解析树附件及公开快照也会纳入筛选，待补提示不算链接 |

例如 `/search/?type=paper&topic=robotics&direction=vla&tree=yes` 查找附有解析树的机器人 VLA 笔记。标签和主题分别查询，`/search/?tag=强化学习` 与 `/topics/reinforcement-learning/` 的结果可以不同。

## 维护方向与系列

[paper-discovery.ts](../src/utils/paper-discovery.ts) 中的 `directions` 定义了方向名称、地址参数和匹配标签。一个方向内匹配任一标签即可，一篇论文可属于多个方向。各方向的数量会重叠。暂未归入方向的笔记仍显示在主题列表。

- 新增方向时先查现有标签。旧文没有对应标签且已读过原文时，可将 slug 放进该方向的 `also`。
- 在 `series` 中按阅读顺序维护系列 slug。上一篇与下一篇优先显示，剩余位置按共同方向、标签和细分主题推荐。只选公开、有正文的论文。
- 运行 `pnpm check:notes` 检查元数据和配图说明。完整搜索需在 `pnpm build` 后使用 `pnpm preview` 检查。回归测试为 `pnpm exec playwright test discovery.spec.ts search.spec.ts`。
