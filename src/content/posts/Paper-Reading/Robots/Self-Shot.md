---
id: self-shot-reading
slug: self-shot-reading
title: "Self-Shot 论文笔记"
description: "机器人第一次没能排出最大的数，却有四次抓放做对了。Self-Shot 怎样从失败的操作中挑出有用的片段，给下一次尝试当示范？"
type: paper
topics: [robotics]
tags: [机器人操作, 上下文学习, 视觉语言模型, 经验复用]
visibility: published
author: Goongmly
date: "2026-12-17"
paper:
  comparison:
    task: "让机器人从自己先前的尝试中学习，包括失败回合。"
    method: "切分并筛选操作片段，组合成下一次尝试的示范。"
    datasets: "RoboDojo 的 42 项任务和 Franka Panda 的三项积木操作。"
    metrics: "平均进度分、真机成功率。"
    findings: "真机 60 次试验中，零样本成功 16 次，自示范成功 23 次。"
    limitations: "片段切分依赖人工规则，真机样本也较少。"
  title: "Self-Shot In-Context Learning for Robot-Use Agents"
  authors: ["Qihao Zhao", "Zeyang Guan", "Yangyu Huang", "Yalun Dai", "Lingao Xiao", "Rui Gong", "Haozhe Du", "Xuehui Yu", "Hao Li", "Yunqi Cao", "Luming Zhan", "Ye Lu", "Haowen Bai", "Scarlett Li", "Kim-Hui Yap"]
  venue: "arXiv 预印本"
  year: 2026
  paperUrl: "https://arxiv.org/pdf/2612.20074v1"
  arxivUrl: "https://arxiv.org/abs/2612.20074v1"
  codeUrl: "https://github.com/ai-nuts/self-shot-code"
  analysisUrl: "https://alidocs.dingtalk.com/i/nodes/Qnp9zOoBVBL6OwrMS61Lj5R581DK0g6l?utm_scene=person_space"
---

## 介绍

让机器人把桌上的数字牌排成最大的数。假设它把 9 放到了第一格，把 4 放到了第二格，最后却没能完成整项任务。下次换一组数字，还能用上这次的经验吗？

Self-Shot 把机器人做对的几次抓放挑出来，连同当时的画面和实际发出的动作指令，编成一份给自己看的示范。这样，机器人在第一次完整做对之前，就已经有例子可以参考了。[论文引言](https://arxiv.org/pdf/2612.20074v1#page=1) · [排数字的例子](https://arxiv.org/pdf/2612.20074v1#page=12)

论文由 Qihao Zhao、Zeyang Guan、Yangyu Huang 等 15 位作者完成，作者来自南洋理工大学、微软研究院、新加坡国立大学和浙江大学。首版于 2026 年 12 月 12 日提交至 arXiv。这篇笔记读的是 v1 预印本，尚未查到正式录用信息。[arXiv 版本记录](https://arxiv.org/abs/2612.20074v1) · [项目主页](https://ai-nuts.github.io/self-shot/)

## 论文内容

### 核心方法

机器人刚才抓空了，可以对照刚发出的动作和新画面，调整下一次抓取的位置。这靠的是**当前回合的记忆**。换一组数字，新的回合就开始了。要让机器人还能参考上次摆正数字牌的动作，Self-Shot 会把这段操作编进**下一回合的示范**。

[RoboICL](https://arxiv.org/abs/2609.34261) 把任务指令、当前回合的记忆和可选的示范一起交给模型，由模型写出接下来的一组动作指令。零样本时示范栏留空，单样本时放一份专家示范。Self-Shot 沿用它的控制器，第一回合也留空，之后用机器人自己的操作记录填这一栏。模型权重始终不变，复盘时也拿不到环境的奖励、成功标签或仿真器内部状态。[论文第 3.1 节](https://arxiv.org/pdf/2612.20074v1#page=4) · [实现设置](https://arxiv.org/pdf/2612.20074v1#page=7)

![图 2　Self-Shot 用当前示范执行任务，再经过切分、判定、组合和修订，为下一回合准备示范](./assets/self_shot_fig02_method.png)

图 2 中间的 Judge 做了两次判断。上面看一次抓放有没有做对，下面看整件事有没有做完。即使 9 和 4 都放对了位置，只要数字牌的朝向还看不清，模型就不会把整个回合判为成功。[论文原图](https://arxiv.org/pdf/2612.20074v1#page=5)

1. **Slice，找出一次次抓放。** 从夹爪闭合到下一次张开算一次交互。先根据夹指间距和机械手高度筛出可能夹住了物体的片段。这一步只用传感器记录，无须调用大模型。[第 3.2 节](https://arxiv.org/pdf/2612.20074v1#page=5)
2. **Judge，检查这一步做成了什么。** 同一个模型对照夹爪闭合前和松开撤手后的画面，判断这次交互是否完成了任务中的一步。它再根据指令和任务文档逐项核对最终画面。只要有一项要求无法确认，这一回合就算未完成。[第 3.3 节](https://arxiv.org/pdf/2612.20074v1#page=6)
3. **Compose，选出下次要看的例子。** 如果有几次都做完了，就看哪次最早做完最后一步，保留那次的有效片段和收尾动作。只有局部成功时，可以从不同回合选取做对的片段，标明各自的来源。模型参考这些例子，再根据眼前的布局决定怎么动。如果连一步都没做对，就挑出夹持次数最多的回合，展示其中的夹持动作，并标明这些尝试还没成功。[第 3.4 节](https://arxiv.org/pdf/2612.20074v1#page=6)
4. **Revise，决定何时换掉示范。** 完整示范优先。两份都不完整时，优先保留做对步骤更多的那份。按论文的定义，如果新回合没做完，做对的交互又比示范展示的少，就记一次未达标。连续三次未达标后，系统排除当前示范的来源回合，再用余下的记录重选。[第 3.5 节](https://arxiv.org/pdf/2612.20074v1#page=6)

**两个回合都只做对了一部分，怎么拼？** 按论文的规则，第一次做对的交互和第一次比，第二次和第二次比，各取控制步数更少的片段。问题是，如果机器人换了摆牌顺序，两次的「第二步」放的可能是不同的牌。公开代码则先选一个做对步骤最多的回合作为基准，有相同的步骤标识时，才考虑用其他回合的片段替换。[论文式（3）](https://arxiv.org/pdf/2612.20074v1#page=6) · [公开实现 compose](https://github.com/ai-nuts/self-shot-code/blob/main/src/selfshot/method.py#L584-L650)

![图 4　排出最大的数。第一回合失败后留下四次有效交互，第二和第四回合先后提供了完整示范](./assets/self_shot_fig04_episodes.png)

图 4 记录了一次预实验。第 1 回合虽然失败，模型仍选出了 4 次做对的交互。第 2 回合首次全部完成，最后一次有效交互结束在第 390 步。第 4 回合参考第 2 回合的示范，到第 285 步就做完了最后一次有效交互，于是下一回合改用第 4 回合的示范。[论文原图](https://arxiv.org/pdf/2612.20074v1#page=12)

### 实验结果

**自己摸索，能接近看过专家示范的机器人吗？** 在 RoboDojo 上，同一项任务会换不同的起始摆法。每种摆法只试一个回合，最开始还没有示范的回合也算分。下表用 GPT-6.2 Astra（medium），比较各项任务等权平均后的进度分。满分 100，做完一部分也能得分。开放类任务没有专家示范，所以全部 42 项没有统一的单样本成绩。[评测设置](https://arxiv.org/pdf/2612.20074v1#page=7) · [表 2](https://arxiv.org/pdf/2612.20074v1#page=8)

| 任务范围 | RoboICL 零样本 | Self-Shot 自示范 | RoboICL 单样本 |
|:---|---:|---:|---:|
| 全部 42 项 | 40.91 | 53.82 | — |
| 有专家示范的 34 项 | 36.04 | 51.00 | 56.44 |
| 其中，记忆类 6 项 | 44.42 | 71.79 | 70.83 |
| 其中，精细操作类 8 项 | 25.81 | 34.50 | 57.88 |

和零样本相比，Self-Shot 在 31 项任务上提高，7 项持平，4 项下降。记忆类的均分已经略高于单样本，精细操作仍差得远。比如搭塔，机器人很少能独自搭完，自己的记录里也就很难找到最后几步该怎么做。Self-Shot 在这项上拿到 10.50 分，给一份专家示范的 RoboICL 能拿到 73.00 分。[逐项结果](https://arxiv.org/pdf/2612.20074v1#page=8) · [作者分析](https://arxiv.org/pdf/2612.20074v1#page=10)

**保留哪些经验最有用？** 作者换用 GPT-6 Astra（xhigh），在 9 项任务上做消融实验。每项任务都用相同的 10 个布局，顺序也相同。不保留过往经验得 49.9 分，只写文字总结得 53.8 分，保留表现最好的整个回合得 57.9 分，完整的 Self-Shot 得 65.6 分。后两组相差 7.7 分，但切分和筛选方式也随之改变。单凭这组对照，还算不出失败回合中的片段贡献了多少分。[消融设计](https://arxiv.org/pdf/2612.20074v1#page=11) · [表 6](https://arxiv.org/pdf/2612.20074v1#page=12)

**真机上多做对了几次？** Franka Panda 机械臂要把四块积木摆成方阵、堆起来或按语言指令分类。每项任务 20 个布局，由人重置场景并记录成败。两种方法各试 60 次，零样本成功 16 次，Self-Shot 成功 23 次，成功率从 26.7% 提高到 38.3%。每项任务只多成功两三次，样本量还不足以精确估计提升幅度。[表 7](https://arxiv.org/pdf/2612.20074v1#page=13)

## 思考和讨论

1. Self-Shot 的 Slice 模块依赖人工设计的、针对特定运动模式的启发式规则（Heuristic Rules），其对复杂操作任务的泛化能力受到限制。看完之后，发现不止是 Slice 模块，许多模块都使用了 Heuristic Rules，过度 target-specific 了。太烂了。
2. “让控制机器人的模型在没有专家示范、奖励或环境成功标签的条件下，从自己反复操作同一任务的经验中获益。”也就是“经验从哪里提取以及怎么提取”这个选题很好。
3. Slice、Judge、Compose、Revise 这四个阶段可以参考。
