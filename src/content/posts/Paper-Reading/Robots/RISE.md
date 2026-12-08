---
id: rise-reading
slug: rise-reading
title: "RISE 论文笔记"
description: "用一次积木抓取梳理 RISE 如何在世界模型里试动作、估计优势并更新机器人策略。"
type: paper
topics: [robotics, reinforcement-learning]
tags: [机器人操作, 世界模型, 强化学习, VLA]
visibility: published
author: Goongmly
date: "2026-11-25"
paper:
  title: "RISE: Self-Improving Robot Policy with Compositional World Model"
  authors: ["Jiazhi Yang", "Kunyang Lin", "Jinwei Li", "Wencong Zhang", "Tianwei Lin", "Longyan Wu", "Zhizhong Su", "Hao Zhao", "Ya-Qin Zhang", "Li Chen", "Ping Luo", "Xiangyu Yue", "Hongyang Li"]
  venue: "RSS"
  year: 2026
  paperUrl: "https://www.roboticsproceedings.org/rss22/p012.html"
  arxivUrl: "https://arxiv.org/abs/2602.11075v2"
  doiUrl: "https://doi.org/10.15607/RSS.2026.XXII.012"
  codeUrl: "https://github.com/OpenDriveLab/RISE"
---

## 介绍

RISE 由 Jiazhi Yang、Kunyang Lin、Jinwei Li、Wencong Zhang（共同一作）等人提出，作者来自香港中文大学、Kinetix AI、香港大学、上海创智学院、地平线和清华大学。预印本于北京时间 2026 年 2 月 12 日首次提交，论文发表于 RSS 2026。这篇笔记基于 4 月 28 日修订的 arXiv v2。[arXiv](https://arxiv.org/abs/2602.11075v2) · [会议论文页](https://www.roboticsproceedings.org/rss22/p012.html) · [项目主页](https://opendrivelab.com/RISE/)

机器人用示范学会基本操作后，能不能少做真机试错，还把任务做得更稳？RISE 让当前策略去世界模型里试动作，用预测结果更新策略，再到真机上检验。论文用移动传送带上的积木分拣、背包装填和精细的双臂合盒来测试这个思路。[论文图 1–2](https://arxiv.org/html/2602.11075v2)

## 论文内容

### 论文解析树

[查看完整的 RISE 论文解析树](/paper-notes/rise/analysis-tree.md)

### 核心方法

1. **先用真机记录预热。** 数据包括专家示范、人工纠正和已有策略自己跑出的成败轨迹。专家示范和人工纠正直接标为最高优势档，已有策略的动作则根据实拍画面打分。这样策略先学会一套基本动作，也学会按优势档位出动作。[论文 §III-B](https://arxiv.org/pdf/2602.11075v2#page=5)
2. **在世界模型里试动作。** 假设策略提出「夹住积木再抬起」。动力学模型预测接下来几帧会看到什么，价值模型给这些画面打分。未来几帧的平均价值减去起始画面的价值，就是这段动作的优势。价值模型先从成功示范学习任务进度，再加入时序差分（TD）学习，让回合末尾的成败也能影响前面画面的评分。[论文式（2）](https://arxiv.org/pdf/2602.11075v2#page=3) · [价值模型训练](https://arxiv.org/pdf/2602.11075v2#page=5)
3. **拿新经验更新策略。** 采样时输入最高优势档，引导策略提出更有希望的动作。训练时用世界模型实际评出的档位作为条件，把想象经验和真实经验混在一起训练。更新后的策略继续生成新的推演样本。[论文 §III-C、图 5](https://arxiv.org/pdf/2602.11075v2#page=5)

![图 4　组合式世界模型的训练和打分流程](./assets/rise_fig04_world_model.png)

图 4。虚线上方训练两个模型，下方给候选动作打分。左边的蓝色模型预测画面怎么变，右边的绿色模型判断任务推进了多少。[论文原图](https://arxiv.org/pdf/2602.11075v2#page=4)

下次回看时，先顺着图 4 和图 5 走一遍「提出动作、预测后果、打分、更新策略」。再看式（2）怎么算优势、式（6）怎么用成败训练价值模型，最后回到式（3）和式（4），看作者为什么用高优势引导采样。[图 5 与式（6）](https://arxiv.org/pdf/2602.11075v2#page=5) · [式（2）至（4）](https://arxiv.org/pdf/2602.11075v2#page=3)

### 实验结果

每个真机评测条件做 20 次自主试验。表 I 的成功率统计整项任务完成的比例。[论文表 I](https://arxiv.org/pdf/2602.11075v2#page=6) · [附录 §X-A](https://arxiv.org/pdf/2602.11075v2#page=15)

| 真机任务 | RISE 成功率 | 成功率最高的基线 |
| --- | ---: | ---: |
| 动态积木分拣 | 85% | RECAP 50% |
| 背包装填 | 85% | DAgger 50% |
| 合盒 | 95% | RECAP 60% |

RISE 在三项任务上均比各自成功率最高的基线高 35 个百分点。摘要所写的背包任务提升 45 个百分点，对照的是成功率为 40% 的 RECAP。[论文表 I](https://arxiv.org/pdf/2602.11075v2#page=6)

分拣消融中，仅用离线数据的成功率为 35%，加入在线生成的动作后为 40%，再加入模型预测的新状态后为 70%。这组比较说明，在已经加入新动作的条件下，新状态也提供了有用的训练经验。方法仍需真机轨迹训练世界模型和预热策略，遇到少见场景时，生成模型也可能预测失准。[论文表 III](https://arxiv.org/pdf/2602.11075v2#page=7) · [局限与未来工作](https://arxiv.org/pdf/2602.11075v2#page=8)

## 思考和讨论

1. 离线RL和在线RL（RISE使用的是在线RL）：
   - **离线 RL** 用一份事先收集好的数据训练。比如用机器人过去分拣积木的成功和失败记录，学哪些动作更好。训练期间数据集是固定的。
   - **在线 RL** 边尝试边更新。当前策略选一个动作，环境给出结果，策略用新经验更新，再用更新后的策略继续尝试。
2. Despite the improved visual realism by integrating high-capacity generative models [87, 26, 99], how to improve controllability over various actions remains an open problem [55].（大容量生成模型提高了视觉真实感 [87, 26, 99]，但如何加强不同动作下的可控性仍是一个开放问题 [55]）
   1. 大容量生成模型：**参数规模较大、能根据当前画面和动作生成未来视频的模型**
   2. 视觉真实感：**生成视频看起来有多像实拍**，RISE使用PSNR、SSIM、LPIPS、FVD四个指标来衡量
   3. 加强不同动作下的可控性：**从同一画面出发，换一个输入动作，生成视频就应呈现这个动作对应的后果**。RISE 用**光流端点误差 EPE**间接衡量这一点，也就是比较生成视频和实拍视频里的像素运动。
3. **TD Learning（时序差分学习）**：
   1. **用下一步的信息，修正对当前状态的估计**
   2. 每看到一次状态变化，就比较两个数：
      - **原来的估计**：当前状态的价值 $V(s_t)$。
      - **更新的目标**：这一步实际拿到的奖励，加上下一状态的折扣价值，即 $r_t+\gamma V(s_{t+1})$。$\gamma$ 是折扣因子，决定下一步的估计占多少分量。
   3. **新目标减去原估计，就是 TD 误差。** 差值为正，就把当前估值往上调。差值为负，就往下调。
4. 奖励 $r_t$、价值函数 $V$、估值、**优势**：
   1. 奖励 $r_t$：**这一步实际拿到的分数**
   2. 估值：**对接下来还能拿多少分的预测**
   3. **价值函数 $V$：做这个预测的函数**
   4. **优势是给动作打的相对分数**

5. RECAP 为离线数据和策略采样数据均标注优势。我们在早期实验中发现，两类数据都按估计优势标注的结果，比只对策略采样数据打分更差。因此，我们只对策略采样数据使用学得的优势，专家和人工纠正数据直接设置为最优优势，记作 $$\mathbb{1}$$
   1. 什么是「离线数据」和「策略采样数据」：
      1. 「离线数据」主要指**专家示范和人工纠正**的数据
      2. 「策略采样数据」指**让机器人按已有策略自己做，再录下整段过程**
   2. 优势怎么标注：
      1. 已有策略录下来的轨迹，取出一段动作和它对应的**实拍画面**。用价值模型给起始帧和后续帧打分，然后算**后续帧的平均价值减去起始价值**。这个差值就是该动作块的优势，再把它归入相应的档位。专家示范和人工纠正直接标为最高档，记作 $$\mathbb{1}$$
   3. 为什么把人为动作直接标为最高档：**作者在早期实验中发现，这样训练的效果更好。** 一个直观的理解是，人工纠正提供了希望策略模仿的动作，而价值模型看的是短时间内的进展。
