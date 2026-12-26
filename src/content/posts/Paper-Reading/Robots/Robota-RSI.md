---
id: robota-rsi-reading
slug: robota-rsi-reading
title: "Robota-RSI 论文笔记"
description: "机器人已经会检测接触，为什么还要专门学习什么时候松手？用插香薰棒的例子看 Robota-RSI 如何在模型权重不变的情况下，通过预训练、巩固和后训练积累并复用操作经验。"
type: paper
topics: [robotics]
tags: [机器人操作, 具身智能, 机器人智能体, 技能复用, 后训练]
visibility: published
author: Goongmly
date: "2026-12-21"
paper:
  comparison:
    task: "保持模型权重固定，让机器人积累并复用操作经验。"
    method: "通过预训练、巩固和后训练，把反复使用的操作步骤整合为可调用的工具。"
    datasets: "RoboDojo、RoboWild、LIBERO-Long。"
    metrics: "平均任务进度、完整成功率、模型调用费用和耗时。"
    findings: "在 RoboWild 新任务的 40 次复测中，从巩固框架起步成功 6 次，从零开始成功 1 次。"
    limitations: "换到 LIBERO 单臂平台时仍需适配器、平台配置和参数调整。"
  title: "Robota-RSI: Toward Unified Harness Pre-Training, Consolidation, and Post-Training for Robot-Use Agents"
  authors: ["Yunze Liu", "Jing Wang", "Jin Cao", "Haonan Ge", "Wenkun He", "Zhuoyang Zhang", "Dantong Niu", "Yunong Liu", "Boyi Li", "Zhen Dong", "Yuke Zhu", 'Linxi "Jim" Fan', "Song Han", "Han Cai"]
  venue: "arXiv 预印本"
  year: 2026
  paperUrl: "https://arxiv.org/pdf/2612.13193v1"
  arxivUrl: "https://arxiv.org/abs/2612.13193v1"
  codeUrl: "https://github.com/robota-ai/robota"
  analysisUrl: "https://alidocs.dingtalk.com/i/nodes/qnYMoO1rWxNv9LRXfeBzEA5PJ47Z3je9?utm_scene=person_space"
---

## 介绍

机械臂夹着一根香薰棒往瓶子里插。控制器让夹爪继续往下走，夹爪却几乎没动。这时该松手吗？

如果香薰棒抵在瓶口，还得重新对准。如果已经碰到瓶底，就该松手了。**怎样检测接触**，很多任务都用得上。**检测到接触后怎么办**，要看具体任务。

Robota-RSI 想解决的问题是，机器人做完一项任务后，怎样把有用的经验留下来，让下一项任务也能用上？作者让一个编码智能体读执行记录，修改操作指令和工具代码，再用改过的版本继续试跑。这个循环就是论文所说的递归自我改进（RSI）。整个过程中，模型权重始终不变。

论文来自 NVIDIA，Yunze Liu、Jing Wang、Jin Cao 和 Haonan Ge 为共同第一作者，Han Cai 为通讯作者。团队于 2026 年 12 月 8 日[首次公开这项工作](https://github.com/robota-ai/robota#whats-new)。这篇笔记依据同日提交的 [arXiv 预印本 v1](https://arxiv.org/abs/2612.13193v1) 整理。[项目主页](https://robota-ai.github.io/robota-rsi/)

## 论文内容

### 核心方法

**模型权重没变，经验存在哪儿？** 作者把机器人的执行框架（Harness）写成 $H=(P,\mathcal{L})$。其中 $P$ 是给模型看的策略说明，指导它选什么工具、按什么顺序调用、怎样判断结果。$\mathcal{L}$ 是可执行代码库，包含工具和由工具组合而成的技能。每次任务结束，交互历史会清空，改过的指令和代码会保留下来。[论文 §2.1](https://arxiv.org/pdf/2612.13193v1#page=4)

![图 2　上排是模型训练的三个阶段，下排是执行框架从多任务共享、技能巩固到逐任务适应的过程。](./assets/robota_rsi_fig02_harness.png)

[图 2](https://arxiv.org/pdf/2612.13193v1#page=4) 的虚线把模型训练和执行框架的三个阶段连了起来。沿着中间一排看，左边多个任务共用一套框架，右边才分出各个新任务自己的策略。

1. **预训练（Pre-training）要留下哪些经验？** 编码智能体把同一布局下的两份执行记录放在一起。一份来自当前共享框架，另一份来自此前针对单项任务优化过、表现更好的版本。它找出做法上的差异，修改共享策略和工具代码。先测修改过的操作，再跑整套任务，看看改好一项有没有改坏另一项。[图 3](https://arxiv.org/pdf/2612.13193v1#page=5)
2. **巩固（Consolidation）能省去哪些重复工作？** 比如把杯子放到盘子上，模型原来要写一段程序，串起定位、抓取、放置和检查。巩固后只需调用 `carry(cup, plate)`。工具会先检查哪只手既够得着杯子又够得着盘子，放偏了还能重抓。作者筛选改动时，要求源任务的平均成功率不低于预训练版本，再尽量降低每回合的模型调用费用。[式（1）和（2）](https://arxiv.org/pdf/2612.13193v1#page=5) · [图 6 的搬运过程](https://arxiv.org/pdf/2612.13193v1#page=7)
3. **后训练（Post-training）还要学什么？** 每个新任务都从巩固后的 Robota-Harness 出发，技能库保持不变。编码智能体只改各自的策略，调整技能的选择、调用顺序和检查方式。一个任务学到的特殊用法不会覆盖其他任务的策略。[论文 §2.5](https://arxiv.org/pdf/2612.13193v1#page=8)

![图 11　从检测接触的 advance 操作，到带回退的技能，再到把香薰棒插入瓶中。](./assets/robota_rsi_fig11_insertion.png)

回到开头的香薰棒。[图 11](https://arxiv.org/pdf/2612.13193v1#page=14) 左边的 `advance` 已经会根据指令和实际位移的差距判断接触。巩固时，作者把小步前进、检测接触、停下并回退封装成一个技能。到了右边，后训练只调整策略。它要学会检查有没有夹稳、换下一根棒时怎样重新定位，以及**在第一次触底时松手**。[案例原文](https://arxiv.org/pdf/2612.13193v1#page=13)

### 实验结果

**原来的任务做得更好了吗？** 作者从 RoboDojo 选了 27 项任务，加上 7 个随机变体，每种配置测 10 次。在这 340 个开发回合中，Opus 5.5 无框架时的成功率为 9.1%，共享预训练后为 38.5%，巩固后为 49.4%。这批布局在开发时就用过。[测试设置](https://arxiv.org/pdf/2612.13193v1#page=8)

**模型做的决定更多，为什么反而更省钱？** 只看巩固前后都成功的 101 个布局，模型平均每回合决策从 6.35 次增加到 17.99 次，但每次输出从约 2,840 个词元缩短到 325 个。输入增多使总词元数上升，但单价更高的输出少了很多。最终估算模型费用下降了 45.5%，平均耗时从 10.12 分钟降到 6.81 分钟。[表 1、表 2](https://arxiv.org/pdf/2612.13193v1#page=10)

**同样多的试错机会，带着旧技能学新任务能好多少？** 在 RoboWild 的 10 项新任务上，每组每项任务都更新 30 次策略，选出开发阶段平均进度最高的版本，在同一场景独立复测 4 次。完整成功记 1 分，没做完时按新满足的评分条件占比计算进度。[实验设置](https://arxiv.org/pdf/2612.13193v1#page=9) · [评分方式](https://arxiv.org/pdf/2612.13193v1#page=21)

| 后训练从哪里开始 | 平均任务进度 | 完整成功次数 | 成功率 |
|:---|---:|---:|---:|
| 从零开始 | 0.293 | 1/40 | 2.5% |
| 预训练后的框架 | 0.392 | 2/40 | 5.0% |
| 巩固后的 Robota-Harness | 0.488 | 6/40 | 15.0% |

读[表 3](https://arxiv.org/pdf/2612.13193v1#page=11) 时要分清 0.488 和 15%。前者衡量平均完成度，后者才是整项任务做成的比例。比如插香薰棒，机器人要把四根棒都插进瓶子里。巩固组在 4 次复测里做成了 2 次，另两组各 4 次都没做成。这个对比能看出起点的差别，无法单独算出接触检测或回退各贡献了多少。[逐任务结果](https://arxiv.org/pdf/2612.13193v1#page=21)

**换模型和换机械臂分别要改什么？** 把 Opus 学到的框架原样交给 [PEAR](/notes/pear-reading/)，RoboDojo 成功率从无框架时的 2.1% 提高到 24.4%。换到 LIBERO 的单臂机器人时，作者增加了适配器和平台配置，还在开发场景调过工具参数。在 LIBERO-Long 的 50 个未见初始状态上，Opus 的成功率从 56% 提高到 80%。[表 4、表 5](https://arxiv.org/pdf/2612.13193v1#page=15)

## 思考和讨论

1. 论文优化的对象是 Harness。更准确地说，是 Library（工具和技能库）以及策略（怎么组合技能）。
2. 论文借用了模型训练的概念，将优化分成了三个阶段。这三个阶段或许可以作为我们之后的一个范式。
   1. Pre-training，学习更多通用能力，提高任务成功率。
   2. Consolidation，保留已有能力，降低执行成本。
   3. Post-training，利用已有能力，提高新任务的表现。
3. 在 Consolidation 阶段，我们的目标是在保证平均成功率不低于预训练框架的情况下，尽可能降低执行成本。
4. Robota-RSI 将工具分成了五类，分别是感知和几何工具、规划工具、操作工具、验证工具、局部恢复工具。
5. Robota-RSI 有四种工具组合方式，分别是顺序组合、可行性引导的选择、反馈驱动的纠正、可暂停并继续的协同。
