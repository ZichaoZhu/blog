---
id: rax-reading
slug: rax-reading
title: "RAX 论文笔记"
description: "梳理 RAX 如何通过在线探索写出闭环机器人程序，以及探索预算对未见布局表现的影响。"
type: paper
topics: [robotics]
tags: [机器人操作, 编程智能体, 在线探索, 技能库]
visibility: published
author: Goongmly
date: "2026-11-28"
paper:
  comparison:
    task: "机器人如何适应同一任务下的新布局？"
    method: "让机器人在线试做，根据观察结果改写闭环程序。"
    datasets: "LIBERO、LIBERO-Pro、DexJoCo、HumanoidArena 等。"
    metrics: "成功率、推理耗时。"
    findings: "初始位置扰动且未针对扰动探索时，RAX 成功率为 76.0%，VPP2 为 42.3%。"
    limitations: "布局实验固定了任务和机器人，真机整理还需要操作员协助。"
  title: "Scaling Online Exploration for Robot Agents"
  authors: ["Runhan Huang", "Xiangcheng Zhang", "Haoyu Chen", "Yitong Li", "Yen-Jen Wang", "Bohan Lyu", "Haotian Ye", "Chuye Hong", "Yixuan Wang", "Chloe Su", "Haoyu Xiong", "Yangzhen Wu", "Enze Xie", "Travis Manderson", "Stefano Ermon", "Pieter Abbeel", "Antonio Torralba", "Dawn Song", "Weirui Ye", "Yilun Du"]
  venue: "arXiv 预印本"
  year: 2026
  paperUrl: "https://arxiv.org/pdf/2610.22496v1"
  arxivUrl: "https://arxiv.org/abs/2610.22496v1"
  codeUrl: "https://github.com/robot-agent-exploration/rax"
---

## 介绍

RAX 由 Runhan Huang、Xiangcheng Zhang（共同一作）等人提出，作者来自哈佛大学、NVIDIA、加州大学伯克利分校、麻省理工学院和斯坦福大学。arXiv v1 于 2026 年 10 月 15 日提交（UTC）。这篇笔记以该版预印本为底本。[arXiv 版本记录](https://arxiv.org/abs/2610.22496) · [项目主页](https://robot-agent-exploration.com/)

在 LIBERO 上成功率很高的机器人策略，遇到同一任务里的物体换位，仍可能大幅掉分。RAX 想知道，机器人能否靠自己试做任务、观察结果、改写程序，并随着探索回合增多，在未见布局上做得更好。[论文 §1](https://arxiv.org/pdf/2610.22496v1#page=5) · [表 6](https://arxiv.org/pdf/2610.22496v1#page=22)

## 论文内容

### 论文解析树

[查看完整的 RAX 论文解析树](/paper-notes/rax/analysis-tree.md)

### 核心方法

1. 在线试做并检查结果。给编程智能体任务说明、机器人接口和探索预算。智能体调用相机和控制工具，尝试动作、检查结果，再根据反馈改写程序。底层模型的权重保持固定。[论文 §3](https://arxiv.org/pdf/2610.22496v1#page=9)
2. 把验证过的做法写成闭环程序。以罐头入篮为例，Gemini 在图像里指认目标，程序用深度重新估计罐头位置和轴线，再规划抓取。抓取前，腕部相机复测罐顶。如果尺寸不符，程序会排除这个候选并重新查找目标。生成的程序负责按当前观测做任务判断，机器人后端负责执行底层动作。[论文 §3.3–4.1](https://arxiv.org/pdf/2610.22496v1#page=11) · [附录 D.1](https://arxiv.org/pdf/2610.22496v1#page=44)
3. 排练程序，并把可复用的技能入库。程序在新的探索场景中独立排练，排练计入预算。真机会话还保存技能代码、前置条件与执行证据。RB-Y1 整理实验中，操作员在指令里给出六个子任务的顺序，智能体选择移椅、叠杯和搬运等已有技能，并为把香蕉放进桶等缺口补写代码。[附录 C.2](https://arxiv.org/pdf/2610.22496v1#page=38) · [论文 §5.5.1](https://arxiv.org/pdf/2610.22496v1#page=29) · [附录 G.6](https://arxiv.org/pdf/2610.22496v1#page=76)

![RAX 编程智能体、记忆、感知控制工具与生成的机器人程序](./assets/rax_fig02_architecture.png)

图 2。智能体探索时通过工具读观测和发动作，生成的程序沿用这些接口。上方的技能库保存后续会话可以调用的程序。[论文原图，CC BY 4.0](https://arxiv.org/pdf/2610.22496v1#page=9)

### 实验结果

- 探索预算增大后，五组仿真基准的汇总指标从 4 回合时的约 25% 升到 128 回合时的约 79%。按附录 F 的口径，RAX 平均领先最强既有学习模型 37.4 个百分点。这个均值汇总了各基准的得分或成功率，DexJoCo 只计双臂任务，HumanoidArena 主实验使用三条遥操作示范。[图 1](https://arxiv.org/pdf/2610.22496v1#page=1) · [表 4](https://arxiv.org/pdf/2610.22496v1#page=20) · [附录 F](https://arxiv.org/pdf/2610.22496v1#page=58)
- 原始 LIBERO 上，RAX 的平均成功率是 98.5%，VPP2 是 98.8%。物体初始位置扰动后，RAX 在不增加扰动布局探索时为 76.0%，VPP2 为 42.3%。RAX 再用少量扰动布局回合做适应，达到 84.4%。这组实验测的是同一任务和本体上的布局变化。[表 6](https://arxiv.org/pdf/2610.22496v1#page=22) · [附录 C.7](https://arxiv.org/pdf/2610.22496v1#page=42)
- 空气炸锅任务中，智能体第一次成功的推理用时为 72.3 分钟，改由程序独立执行后为 18 秒。机器人实际执行分别用了 2.9 分钟和 2.5 分钟，节省的主要是等待决策的时间。[表 9](https://arxiv.org/pdf/2610.22496v1#page=25)
- RB-Y1 三轮都完成了六个整理步骤，第三轮用时 98 分钟。实验中操作员参与了场景重置、建议和故障后的重新使能。[附录 G.6](https://arxiv.org/pdf/2610.22496v1#page=76)

![RAX 在不同探索预算下的仿真结果、基线对照与真机推理耗时](./assets/rax_fig01_results.png)

图 1。中间一排从左到右比较不同探索预算、各基准对照和转为程序执行后的推理耗时。柱图使用整数标签，细分结果见各基准表格。[论文原图，CC BY 4.0](https://arxiv.org/pdf/2610.22496v1#page=1)

## 思考和讨论

1. 部分 VLA 和 WAM 在 LIBERO-Pro 的位置扰动下泛化较弱（Challenge 1）。[表 6](https://arxiv.org/pdf/2610.22496v1#page=22)
2. RAX 的核心原则是扩大探索规模。
