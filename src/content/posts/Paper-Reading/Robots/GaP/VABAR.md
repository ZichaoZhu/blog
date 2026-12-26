---
id: vabar-reading
slug: vabar-reading
title: "VABAR 论文笔记"
description: "梳理 VABAR 如何用六类操作任务评估机器人在预期变化下的可靠性，以及如何用仿真记录定位失败。"
type: paper
topics: [robotics]
tags: [机器人操作, 可变自动化, 智能体, 评测基准]
visibility: published
author: Goongmly
date: "2026-12-01"
paper:
  comparison:
    task: "评估预期场景变化下机器人操作的可靠性并定位失败原因。"
    method: "按任务设定难度，在仿真中比较人工 GaP 图、自主 GaP 和 Claude Code，分析失败记录。"
    datasets: "Newton 与 Isaac Lab Arena，涉及 6 类操作、12 个任务与难度组合。"
    metrics: "按物体或整次任务统计成功率，统计成功试次周期时间中位数。"
    findings: "Newton 上自主 GaP 有 11 个条件优于 Claude Code，全部 12 个条件都低于人工 GaP 图。"
    limitations: "仅有仿真结果，框架与技能库的独立贡献未测量，跨实现的实例数也不同。"
  title: "VABAR: A Variational Automation Benchmark for Agentic Robotics"
  authors: ["Shuangyu Xie", "Kaiyuan Chen", "Uksang Yoo", "Xinyue Zhu", "Meadow Shen", "Jaimyn Drake", "Eugen Solowjow", "Lionel Gulich", "Alexander Millane", "Rafael Cathomen", "Tuur Stuyck", "Sangeeta Subramanian", "Yichao Pan", "Bruce McGowan", "Michael Benedict", "Linxi Fan", "Yuke Zhu", "Spencer Huang", "Ken Goldberg"]
  venue: "arXiv 预印本"
  year: 2026
  paperUrl: "https://arxiv.org/pdf/2611.06881v1"
  arxivUrl: "https://arxiv.org/abs/2611.06881v1"
  codeUrl: "https://github.com/BerkeleyAutomation/VABAR"
---

## 介绍

VABAR 由 Shuangyu Xie、Kaiyuan Chen 等人提出，作者来自加州大学伯克利分校、NVIDIA 和西门子。arXiv v1 于 2026 年 11 月 4 日提交（UTC），代码仓库的引用信息将 ICRA 2027 标为审稿中。[arXiv 版本记录](https://arxiv.org/abs/2611.06881) · [项目主页](https://berkeleyautomation.github.io/vabar-website/) · [仓库引用信息](https://github.com/BerkeleyAutomation/VABAR#citation)

机器人每天做的是同一份工作，但每次遇到的情况会有变化。可变自动化（Variational Automation，VA）把作业目标和工作空间固定下来，允许物体、布局、任务参数和执行条件在预定范围内变化。VABAR 要测的是，面对这些预期变化，机器人还能多可靠地完成这份工作。基准覆盖工具分类、工具悬挂、齿轮啮合、注射器投放、电缆插接和电缆布线六类任务。[论文 §I–II](https://arxiv.org/pdf/2611.06881v1#page=2) · [图 1](https://arxiv.org/pdf/2611.06881v1#page=1)

## 论文内容

### 论文解析树

[查看完整的 VABAR 论文解析树](/paper-notes/vabar/analysis-tree.md)

### 核心方法

1. 先规定作业目标和允许的变化，再按难度生成实例。以 USB‑C 插接为例，两级的目标都是把连接器完全插入。1 级的端口固定且可见，连接器只有轻微偏差。2 级改变端口位姿，连接器的偏差也更大。发布版为六类任务各设两级难度，在 Newton／RoboSimStudio 的清单中每个任务—难度组合有 30 个冻结实例。[论文 §III‑B](https://arxiv.org/pdf/2611.06881v1#page=3) · [表 I](https://arxiv.org/pdf/2611.06881v1#page=5) · [发布版实例清单](https://github.com/BerkeleyAutomation/VABAR/blob/cc9e2d37a9088eba93c8a75e0da857563737b930/benchmark/vabar_v1.json)
2. 用相同的任务目标和成功判据比较策略。VABAR 提供单臂 Franka、双臂 YAM 和 33 项技能。在 GaP 基线里，人工或编程智能体把感知、抓取、运动规划和验证等技能接成执行图。不同的策略也可以用生成代码、学习模型或混合方案，只要能在对应的评测工位上执行并接受相同的结果判定。[论文 §II‑C](https://arxiv.org/pdf/2611.06881v1#page=3) · [图 4](https://arxiv.org/pdf/2611.06881v1#page=6)
3. 记录失败发生在哪里。仿真把观测、状态估计、动作、物理状态、接触和验证结果串起来。一次投放失败时，终局判据能告诉我们有几支注射器入盒。再查看接触与物体位置，就有机会判断注射器是卡在盖口，还是在更早的步骤出了问题。[论文 §III‑C](https://arxiv.org/pdf/2611.06881v1#page=4) · [图 5](https://arxiv.org/pdf/2611.06881v1#page=7)

![图 2　VABAR 的任务定义、两级实例生成和策略评估](./assets/vabar_fig02_framework.png)

图 2。左侧定义初始状态、目标、资产和机器人。右上展示物体、排列和位置如何变化，右下展示生成实例后在哪里运行策略。[论文原图](https://arxiv.org/pdf/2611.06881v1#page=4) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

### 实验结果

论文在 Newton 上比较人工 GaP 图、自主 GaP 和 Claude Code，并在 Isaac Lab Arena（ILA）上另跑人工图。按论文协议，独立的物体操作按物体计成功率，状态相互依赖的操作按整次任务计。表 II 的周期时间是成功试次的仿真时间中位数。[论文 §VII‑B–C](https://arxiv.org/pdf/2611.06881v1#page=6)

- 在 Newton 上，自主 GaP 在 12 个任务—难度条件中有 11 个成功率高于使用同一底层模型的 Claude Code，但 12 个都低于人工 GaP 图。以齿轮啮合为例，自主 GaP 在两级上分别为 70.0% 和 60.0%，Claude Code 均为 0%，人工图分别为 100.0% 和 90.0%。这组对照体现的是框架与技能库组合后的效果，两者各自的贡献未单独测量。[表 II](https://arxiv.org/pdf/2611.06881v1#page=6) · [论文 §VIII(a)](https://arxiv.org/pdf/2611.06881v1#page=7)
- 难度提高后，自主 GaP 的布线成功率从 36.7% 降到 13.3%，成功试次的周期时间中位数从 50.8 秒增至 120.3 秒。不同任务的失败原因也不同。2 级插接的失败有 96.0% 归于运动，2 级注射器投放的失败有 57.9% 归于感知。这两个比例以各条件下的失败试次为分母，表 III 未明确标注 GaP 的具体配置。[表 II](https://arxiv.org/pdf/2611.06881v1#page=6) · [表 III](https://arxiv.org/pdf/2611.06881v1#page=7)

![图 5　注射器投放的两个卡滞回合，红线标出横跨盒盖的注射器](./assets/vabar_fig05_jam.png)

图 5。t01 和 t29 分别投放了 7/8 和 6/8 支。两例都有一支注射器卡在盒盖，盒内其他注射器的排列不同。这个例子说明，前几次投放会改变后续插入时遇到的空间和接触条件。[论文原图](https://arxiv.org/pdf/2611.06881v1#page=7) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

论文结果来自仿真。跨实现比较时，论文把每个条件的实例数概述为 30，仓库补充说明人工 GaP／ILA 使用了独立的 40 个实例。复跑齿轮啮合时也要核对口径，论文将整任务作为评估单位，仓库的重跑成本表另列了按装入齿轮计的比例。[论文 §VII‑B–C](https://arxiv.org/pdf/2611.06881v1#page=6) · [仓库样本数说明](https://github.com/BerkeleyAutomation/VABAR/blob/cc9e2d37a9088eba93c8a75e0da857563737b930/docs/benchmark.md#results) · [仓库重跑口径](https://github.com/BerkeleyAutomation/VABAR/blob/cc9e2d37a9088eba93c8a75e0da857563737b930/docs/benchmark.md#what-a-cell-costs)
