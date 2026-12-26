---
id: vlac-reading
slug: vlac-reading
title: "VLAC 论文笔记"
description: "夹爪抓了个空，机械臂为什么还会去放碗？从这个例子看 VLAC 如何比较两帧画面给动作打分，用强化学习改进真机操作，以及什么时候还需要人帮忙。"
type: paper
topics: [robotics, reinforcement-learning]
tags: [机器人操作, 视觉语言动作模型, 强化学习, 过程奖励]
visibility: published
author: Goongmly
date: "2026-12-18"
paper:
  comparison:
    task: "从画面判断操作进度，为真机强化学习提供奖励。"
    method: "按示范视频帧的时间顺序训练进度评估器，用两帧的进度变化指导策略。"
    datasets: "人类和机器人操作视频、拿放碗等真机任务。"
    metrics: "任务成功率。"
    findings: "8B 模型在五项任务的平均成功率为 75%，去掉进度预训练后为 16%。"
    limitations: "何时停止重试、重置和补充示范仍由人决定。"
  readingStatus: tree
  title: "A Vision-Language-Action-Critic Model for Robotic Real-World Reinforcement Learning"
  authors: ["Shaopeng Zhai", "Qi Zhang", "Tianyi Zhang", "Fuxian Huang", "Haoran Zhang", "Ming Zhou", "Shengzhe Zhang", "Litao Liu", "Sixu Lin", "Jiangmiao Pang"]
  venue: "arXiv 预印本"
  year: 2025
  paperUrl: "https://arxiv.org/pdf/2509.15937v1"
  arxivUrl: "https://arxiv.org/abs/2509.15937v1"
  codeUrl: "https://github.com/InternRobotics/VLAC"
  analysisUrl: "https://alidocs.dingtalk.com/i/nodes/G1DKw2zgV2G2lbQET3m3MXEeJB5r9YAn?utm_scene=person_space"
---

## 介绍

让机械臂把碗放到盘子上。夹爪抓了个空，机械臂却接着去做放碗的动作。作者发现，去掉任务进度预训练后，机器人有时就会这样照着顺序往下做。[论文第 4.5 节](https://arxiv.org/pdf/2509.15937v1#page=15)

VLAC（Vision-Language-Action-Critic）根据任务指令比较前后两张图，给这一步的进展打分。前进得正分，倒退得负分。机器人练习时，每走一步都能得到反馈，换个任务也不必重新手写一套打分规则。

上海人工智能实验室的 Shaopeng Zhai、Qi Zhang、Tianyi Zhang 等 10 位作者于 2025 年 9 月 19 日在 [arXiv](https://arxiv.org/abs/2509.15937v1) 首次公开这项工作。VLAC 的研究成果后来以 [A Generalist Pair-wise Progress Critic Model for Vision-Language-Action Robots](https://proceedings.mlr.press/v306/zhang26if.html) 为题发表于 ICML 2026。两版的署名有变化，这篇笔记的作者信息、图表和数据均沿用 arXiv 首版。

## 论文内容

### 核心方法

#### 没人逐帧打分，模型怎么学会判断进度？

作者从顺利完成任务的视频里抽两帧，用时间顺序给进度打标签。比如从第一帧到视频结束还剩 10 秒，第二帧比第一帧晚 2 秒，这段进展就标作 20%。把两帧倒过来放，模型就能学到什么叫倒退。画面几乎没变化时，进度变化记为零。这样一来，即使人类操作视频里没有机械臂的动作指令，也能用来训练评估器。[第 3.1.1 节](https://arxiv.org/pdf/2509.15937v1#page=6)

![VLAC 从拿放碗的视频中抽取图像对，学习进度变化，并用预测的进度奖励训练机器人](./assets/vlac_fig02_progress.png)

[图 2](https://arxiv.org/pdf/2509.15937v1#page=5) 左下角画出了正序和倒序的图像对。这种标注依赖一个假设，即在连贯、高效的示范里，越往后通常越接近目标。但看右上角，最终成功的轨迹中间也有一次倒退。仅凭某一步得了负分，还不能断定这次尝试应该中断。

#### 强化学习到底在训练谁？

VLAC 用同一种模型架构学习选动作和评进度。真机实验把这两件事分给了不同大小的模型。[图 3](https://arxiv.org/pdf/2509.15937v1#page=10) · [真机配置](https://arxiv.org/pdf/2509.15937v1#page=11)

| 分工 | 回答的问题 | 在拿放碗时做什么 |
|:---|:---|:---|
| 2B 动作策略 | 下一步怎么动？ | 根据指令、画面和机械臂位置，决定夹爪往哪移、转多少、是否闭合 |
| 8B 进度评估器 | 刚才有进展吗？任务完成了吗？ | 比较两帧给出进度奖励，另看当前帧判断碗是否已放好 |
| 价值头 | 从现在开始，预计还能拿到多少奖励？ | 估计从当前状态继续操作的未来累计回报 |

比如夹爪先退一点，换个角度再抓。单看后退这一步，分数可能很低。训练时，广义优势估计（GAE）结合后续奖励和价值头的预测，估算这次动作比预期好多少。近端策略优化（PPO）据此调整 **2B 动作策略**，让机器人在类似情况下更常做出效果好的动作。[第 3.2.2 节](https://arxiv.org/pdf/2509.15937v1#page=9)

#### 碗一放到角落就抓空，怎么练？

真机训练要节省两种时间。第一种是等模型算出下一步的时间。机械臂还在动时，系统就把新画面发给空闲的模型副本。训练时，作者按推理耗时调整画面与动作的时间对应关系，让上一段动作结束时，下一条指令尽量刚好送到。[第 3.2.1 节](https://arxiv.org/pdf/2509.15937v1#page=9)

第二种是反复试，却始终没试出正确抓法的时间。作者比较了三种让人帮忙的方式。[第 3.2.3 节](https://arxiv.org/pdf/2509.15937v1#page=10)

- **回放已有示范**。训练中定期取出人之前演示过的动作，让策略再模仿一遍。
- **重置后探索**。人把碗和机械臂摆回容易抓空的位置，让机器人从这里自己试。
- **人工引导探索**。如果摆回去还是抓不到，人就针对这个位置演示一次，把新示范加入训练数据。

### 实验结果

**学过判断进度，抓碗会更准吗？** 作者单独测试了 8B 模型生成动作的能力。去掉进度预训练后，拿放碗的成功率为 0%，完整模型为 85%。看全部五项任务，平均成功率分别为 16% 和 75%。这组实验测的是 8B 模型本身，下面的真机强化学习才用 2B 模型选动作。[表 2](https://arxiv.org/pdf/2509.15937v1#page=15)

![四项真机任务中，基础 PPO 和三种人工干预方式的成功率随训练回合数变化](./assets/vlac_fig06_real_world_rl.png)

[图 6](https://arxiv.org/pdf/2509.15937v1#page=16) 横轴是训练回合数，纵轴是成功率，每个点测 10 次。看第二幅拿放碗，绿线代表回放已有示范，比橙线代表的人工引导更早达到 10 次全成功。换到最右边的舀米任务，绿线最后只成功了 7 次，蓝线的基础 PPO 却成功了 10 次。

下面按 [表 3](https://arxiv.org/pdf/2509.15937v1#page=15) 逐项列出最终评估中每 10 次的成功次数。各组都用 VLAC 提供奖励，区别在于训练时人怎么介入。

| 任务 | 基础 PPO | 重置后探索 | 人工引导探索 | 回放已有示范 |
|:---|---:|---:|---:|---:|
| 清扫桌面 | 9 | 10 | 10 | 10 |
| 拿放碗 | 8 | 9 | 10 | 10 |
| 展开垫子 | 8 | 9 | 9 | 10 |
| 舀米并转移 | 10 | 8 | 10 | 7 |

表 3 的「重置后探索」一列合计成功 36 次，按 40 次试验算是 90%，原表平均栏写的是 95%。

回到抓空的例子，VLAC 能给出进度反馈，但机器人连续抓空几次后该停、从哪个位置重新练、何时需要补一段示范，实验中仍由人判断。作者也把这点列为方法的局限。[讨论与局限](https://arxiv.org/pdf/2509.15937v1#page=17)

## 思考和讨论

1. 这篇论文的重点是“判断进度”。核心逻辑是“先通过监督学习训练一个会判断任务进度的老师，再利用这个老师提供的奖励，通过强化学习训练一个更会操控机器人的学生。”
