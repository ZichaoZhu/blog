---
id: aspire-reading
slug: aspire-reading
title: "ASPIRE 论文笔记"
description: "从收音机抓取和真机解魔方两个例子，梳理 ASPIRE 如何调试机器人程序，并把有效修复积累成可复用的技能。"
type: paper
topics: [robotics]
tags: [机器人操作, 编程智能体, 持续学习, 技能库]
visibility: published
author: Goongmly
date: "2026-11-27"
paper:
  comparison:
    task: "让机器人从执行失败中学会调试程序，并跨任务复用修复经验。"
    method: "从原语日志定位故障，用演化搜索试跑候选程序，通过验证的修复才写入技能库。"
    datasets: "LIBERO-90、LIBERO-Pro、双臂 YAM 真机任务与解魔方实验。"
    metrics: "宏平均成功率、调试 token 消耗、每次转面耗时。"
    findings: "LIBERO-Pro Long 上，使用完整技能库的成功率为 30.5%，空库为 4.7%。"
    limitations: "跨机器人形态的真机技能迁移只测了 3 个任务，真机上仍需调试。"
  title: "ASPIRE: Agentic /Skills Discovery for Robotics"
  authors: ["Runyu Lu", "Yubo Wu", "Ethan Kou", "Haotian Lin", "Letian Fu", "Wenli Xiao", "Ajay Mandlekar", "Yinzhen Xu", "Guanya Shi", "Ken Goldberg", "Ang Chen", "Mosharaf Chowdhury", "Jan Kautz", "Yuke Zhu", 'Linxi "Jim" Fan', "Guanzhi Wang"]
  venue: "CoRL 2026 Workshop on Agentic Robotics"
  year: 2026
  paperUrl: "https://arxiv.org/html/2607.00272v2"
  arxivUrl: "https://arxiv.org/abs/2607.00272v2"
  codeUrl: "https://github.com/NVlabs/ASPIRE"
  analysisUrl: "https://alidocs.dingtalk.com/i/nodes/QG53mjyd80Lr6bQESzZAljR286zbX04v?utm_scene=person_space"
---

## 介绍

ASPIRE 由 Runyu Lu、Yubo Wu、Ethan Kou、Haotian Lin（共同一作）等人提出，作者来自 NVIDIA、密歇根大学、伊利诺伊大学厄巴纳–香槟分校、加州大学伯克利分校和卡内基梅隆大学。arXiv v1 于 2026 年 6 月 30 日提交。这篇笔记基于 10 月 20 日修订的 v2，论文入选 CoRL 2026 的 Agentic Robotics 工作坊。[arXiv 版本记录](https://arxiv.org/abs/2607.00272) · [工作坊接收名单](https://agentic-robotics-workshop.github.io/papers) · [项目主页](https://research.nvidia.com/labs/gear/aspire/)

编程智能体可以把感知、规划和控制接口组合成机器人程序。程序执行失败时，单看任务成败很难判断是哪一步出了问题。ASPIRE 想解决的是，智能体怎样根据执行记录找出故障、验证修复，再把这次学到的办法用到下一个任务上。[论文 §1](https://arxiv.org/html/2607.00272v2#S1)

## 论文内容

### 核心方法

1. **根据执行记录调试程序。** ASPIRE 采用代码即策略（CaP），让编程智能体写出可执行的机器人控制程序。执行引擎记录每次原语调用的输入、输出和关键帧。比如机器人已经找到了收音机，却一直靠近不了。智能体查看导航日志后发现，候选目标点落在桌子的避碰区内，于是改写程序，从其他方向接近，重新运行后完成了抓取。[论文 §2.1、图 2](https://arxiv.org/html/2607.00272v2#S2.SS1)
2. **把有效修复存成技能。** 技能条目记录故障特征、适用条件和修复办法，有时还附代码片段。独立的验证智能体根据提案复做源任务，协调器检查通过后才将可复用的条目入库。收音机案例留下的是「多角度接近」的方法，其他物体靠近障碍物时也可以尝试。[论文 §2.2](https://arxiv.org/html/2607.00272v2#S2.SS2)
3. **让不同的候选程序接受执行检验。** 一条修复思路反复失败时，演化搜索可以提出多份候选程序。每轮在调试种子上试跑，下一轮参考高分程序和尚未解决的故障。后续任务可以复用此前积累的技能。协调器也可在一轮任务结束后，用完整技能库重跑早期的低分任务。[论文 §2.3–2.4](https://arxiv.org/html/2607.00272v2#S2.SS3)

![ASPIRE 的机器人执行引擎、编程智能体、技能库和演化搜索总览](./assets/aspire_fig01_overview.png)

图 1。程序交给执行引擎试跑，智能体根据返回的多模态记录继续调试。经过验证的修复进入技能库，供后续任务检索。[论文原图，CC BY 4.0](https://arxiv.org/pdf/2607.00272v2#page=2)

### 实验结果

- **仿真中的任务成功率。** 在 LIBERO-Pro 的 Object、Goal、Spatial 三组任务上，ASPIRE 使用 Opus 4.6，位置扰动与任务扰动合计的宏平均成功率为 72.0%，CaP-Agent0 为 18.0%。ASPIRE 每个任务用同一份程序评测 50 个留出种子，CaP-Agent0 则为每个种子重新生成程序，并允许测试时重试。[论文 §3.3–3.4](https://arxiv.org/pdf/2607.00272v2#page=8) · [表 5](https://arxiv.org/pdf/2607.00272v2#page=25)
- **技能能否用到没见过的任务。** 把在 LIBERO-90 上学到的技能用于 LIBERO-Pro Long，直接评测生成的程序。空技能库的宏平均成功率为 4.7%，完整技能库为 30.5%，CaP-Agent0 为 3.8%。随着源任务增多，库里的技能数量和内容都在变。[论文 §3.5](https://arxiv.org/html/2607.00272v2#S3.SS5) · [表 8](https://arxiv.org/pdf/2607.00272v2#page=26)
- **从仿真迁到真机。** 作者把 Franka 仿真中得到的技能用于双臂 YAM 的三项任务。以拾取汽水罐为例，加入技能后，调试用的总 token 从 6194 万降到 658 万，最终程序的评测成功率从 13/20 升到 19/20。智能体仍在真机上根据反馈调试程序。[论文 §3.6](https://arxiv.org/html/2607.00272v2#S3.SS6) · [表 1](https://arxiv.org/pdf/2607.00272v2#page=11)
- **真机解魔方时学到了什么。** 在同一个会话里，GPT-6 Astra 把怎样稳住两层、对齐转轴和滑移后怎样恢复写成文字，供后续回合使用。三次尝试中，后两次完成复原。把失败尝试和恢复的耗时也算进去，每完成一次转面的平均耗时从首轮的 16 分 58 秒降到末轮的 3 分 05 秒。三轮的初始打乱状态不同，技能和会话上下文也同时积累。[论文 §3.7](https://arxiv.org/pdf/2607.00272v2#page=11) · [附录 D](https://arxiv.org/pdf/2607.00272v2#page=28)

![双臂机器人转动魔方一层的五步，以及三轮试验每次转面的耗时和 token 用量](./assets/aspire_fig06_cube.png)

图 6。左图是一次转面的动作顺序。右图按试验回合比较每完成一次转面的耗时和 token 用量。[论文原图，CC BY 4.0](https://arxiv.org/pdf/2607.00272v2#page=11)

## 思考和讨论

1. 基本设计
   1. CaP 的设计。
   2. 由三个部分组成。
      1. 闭环机器人执行。
      2. 持续扩充的技能库。
      3. 演化搜索。
2. 真机跨具身形态技能迁移只测试了三个任务，还很难据此判断它的泛用性。
