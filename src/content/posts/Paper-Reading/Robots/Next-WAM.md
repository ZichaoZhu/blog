---
id: next-wam-reading
slug: next-wam-reading
title: "Next-WAM 论文笔记"
description: "从可乐补货和注意力掩码理解 Next-WAM 如何更新子任务、用未来画面辅助训练，并在执行时直接生成动作。"
type: paper
topics: [robotics]
tags: [机器人操作, 世界动作模型, 多模态推理]
visibility: published
author: Goongmly
date: "2026-12-09"
paper:
  comparison:
    task: "让机器人按指令更新子任务，完成条件抓取与定量补货。"
    method: "理解、生成和动作专家联合训练，用未来画面提供监督。执行时直接预测动作，可跳过图像生成。"
    datasets: "LIBERO、LIBERO-Plus 和真机条件抓取、补货任务。"
    metrics: "仿真平均成功率与真机任务成功率。"
    findings: "LIBERO 平均成功率 98.4%，取消未来图像损失后为 96.4%。同一检查点在 LIBERO-Plus 上达到 72.5%。"
    limitations: "真机实验缺少对 Next-WAM 自身文本模块做开关对照的结果。"
  title: "Next-WAM: Any-to-any World Action Model for Robotic Manipulation"
  authors: ["Dongming Wu", "Xilin He", "Yijia Fan", "Hangjian Ye", "Jiaxu Wang", "Ryan Ji", "Shuo Jiang", "Runwei Guan", "Peiwen Sun", "Fei Zhou", "Chuang Yu", "Mingxing Wen", "Xiangyu Yue"]
  venue: "arXiv 预印本"
  year: 2026
  paperUrl: "https://arxiv.org/pdf/2612.05971v1"
  arxivUrl: "https://arxiv.org/abs/2612.05971v1"
---

## 介绍

Next-WAM 由 Dongming Wu、Xilin He、Yijia Fan 等 13 位作者提出，作者来自香港中文大学 MMLab、InnoHK 旗下的 CPII、复旦大学、NovaXBot、香港科技大学（广州）和中新国际联合研究院。本文阅读的是 2026 年 12 月 3 日提交的 arXiv v1 预印本，正式发表情况尚未核实。[arXiv 版本记录](https://arxiv.org/abs/2612.05971v1) · [论文首页](https://arxiv.org/pdf/2612.05971v1#page=1)

给机器人一句「把托盘补到 5 罐可乐」，它既要会抓取，还得根据托盘里的数量判断现在该拿第几罐、什么时候停。论文把这一步判断写成可更新的子任务文本，并让模型在训练时学习预测场景变化。执行时，机器人可以保持这句子任务，直接根据新观测生成下一段动作。[论文引言](https://arxiv.org/pdf/2612.05971v1#page=2)

## 论文内容

### 论文解析树

[查看完整的 Next-WAM 论文解析树](https://alidocs.dingtalk.com/i/nodes/mExel2BLV5LaqbQeS7004NooWgk9rpMq?utm_scene=person_space)

### 核心方法

1. **先判断当前该做哪一步。** 理解专家结合任务指令和视觉观测。在带文本推理的设置中，策略选择 Reason 时更新子任务，选择 Act 时沿用已保存的子任务生成动作。比如托盘里已有 3 罐时生成「抓第 4 罐」，完成后再根据新观测改成「抓第 5 罐」。[论文 §3.3](https://arxiv.org/pdf/2612.05971v1#page=5) · [附录 B](https://arxiv.org/pdf/2612.05971v1#page=12)
2. **训练时让同一个子任务指导两项预测。** 理解、生成和动作三个专家各有一套参数，通过带掩码的联合注意力交换信息。以「抓第 4 罐」为例，生成专家学习预测接下来的画面，动作专家学习机械臂具体怎么动。两个任务都能用到子任务和当前场景的信息，未来画面的预测误差也能帮助塑造这些表征。[论文 §3.2–3.3](https://arxiv.org/pdf/2612.05971v1#page=4) · [附录 B](https://arxiv.org/pdf/2612.05971v1#page=12)
3. **每执行一小段动作，就重新观察。** 掩码把未来图像对动作分支的连接屏蔽掉。执行时动作分支用当前画面、任务上下文和机器人自身状态生成连续动作，可以跳过未来画面生成。在 LIBERO 的默认设置中，策略预测 32 步，先执行 10 步，再用新观测重新规划。[论文 §3.3](https://arxiv.org/pdf/2612.05971v1#page=5) · [附录 D](https://arxiv.org/pdf/2612.05971v1#page=12)

![图 3　Next-WAM 三个专家的联合注意力掩码](./assets/next_wam_fig03_attention.png)

图 3 的行表示谁发起查询，列表示能读谁。左上角指令词元只能读当前位置及之前的词元。最下面的动作行 A 可以读子任务 R 和当前图像 Z，未来图像 F₁、F₂ 对应的两列是灰格。[论文原图，CC BY 4.0](https://arxiv.org/pdf/2612.05971v1#page=5)

### 实验结果

- **标准仿真与扰动迁移。** 从预训练的 Lance-3B 出发，直接在原始 LIBERO 示范上训练，省去额外的具身预训练。LIBERO 四组任务的平均成功率为 98.4%，Fast-WAM 为 97.6%。同一个检查点直接测 LIBERO-Plus，总体成功率为 72.5%，Fast-WAM 为 51.5%。[实验设置](https://arxiv.org/pdf/2612.05971v1#page=5) · [表 2–3](https://arxiv.org/pdf/2612.05971v1#page=6)
- **未来图像监督有没有用。** 把未来图像损失权重设为 0，LIBERO 平均成功率从 98.4% 降到 96.4%。测试另一种先生成未来图像表征、再据此预测动作的变体，成功率为 97.3%。在这组对照里，未来图像监督对训练有帮助，执行时直接预测动作的得分更高。[表 5](https://arxiv.org/pdf/2612.05971v1#page=7)
- **真机上的条件抓取与补货。** 条件抓取按照桌上有无橙子或梨来选茄子或蘑菇。补货要求达到指定罐数后停下。每种设置试 10 次，Next-WAM 两类任务的汇总成功率分别为 70% 和 63%，带文本输出的 π₀.₅ 分别为 65% 和 53%。对照里直接测的是 π₀.₅ 开启文本输出前后的变化，Next-WAM 的文本模块还缺同模型的开关对照。[图 4 与真机结果](https://arxiv.org/pdf/2612.05971v1#page=7)

![图 5　条件抓取和可乐补货的真机执行过程及子任务文本](./assets/next_wam_fig05_rollouts.png)

图 5 的下排从托盘里已有 3 罐开始。两个黄色文本框分别标出模型什么时候将子任务切换为「抓第 4 罐」和「抓第 5 罐」。[论文原图，CC BY 4.0](https://arxiv.org/pdf/2612.05971v1#page=8)

## 思考和讨论

1. 作者认为一般的WAM没有关注“直接表达指令约束、子任务决策或采取某个动作的语义理由”，也就是“语义”
2. Next-WAM 在需要文本推理的任务上表现更好，而基线方法往往难以处理这类任务