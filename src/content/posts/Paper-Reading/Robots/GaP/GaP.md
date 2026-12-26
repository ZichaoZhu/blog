---
id: gap-reading
slug: gap-reading
title: "GaP 论文笔记"
description: "以做爆米花为例，梳理 GaP 如何组合机器人技能、用仿真排查失败并改进执行图。"
type: paper
topics: [robotics]
tags: [机器人操作, 可变自动化, 自学习]
visibility: published
author: Goongmly
date: "2026-11-21"
paper:
  comparison:
    task: "在已知工作站内，用可重复执行的机器人程序应对物体位置与朝向的变化。"
    method: "把感知、抓取和规划技能连接成执行图，在仿真中改图并用新场景验证改动。"
    datasets: "8 个基准任务，仿真和真机各 4 个。"
    metrics: "成功率、每小时执行周期数。"
    findings: "爆米花任务的仿真成功率从 33% 增至 94%，改进后的图在真机成功 18/20 次。"
    limitations: "以准静态抓放为主，缺少可用技能时必须中止构图。"
  title: "GaP: A Graph-as-Policy Multi-Agent Self-Learning Harness For Variational Automation (VA) Tasks"
  venue: CoRL
  year: 2026
  authors: ["Kaiyuan Chen", "Shuangyu Xie", "Letian Fu", "Justin Yu", "William Pacini", "Sandeep Bajamahal", "Hudson Kim", "Jaimyn Drake", "Daehwa Kim", "Haoru Xue", "Jonathan Francis", "Christian Juette", "Peter Schaldenbrand", "Muhammet Yunus Seker", "Ruwan Wickramarachchi", "Uksang Yoo", "Guanzhi Wang", "Adithyavairavan Murali", "Balakumar Sundaralingam", "S. Shankar Sastry", "Yuke Zhu", "Linxi \"Jim\" Fan", "Spencer Huang", "Ken Goldberg"]
  paperUrl: "https://arxiv.org/html/2607.05369v3"
  arxivUrl: "https://arxiv.org/abs/2607.05369v3"
  codeUrl: "https://github.com/graph-robots/graph-as-policy"
  analysisUrl: "https://alidocs.dingtalk.com/i/nodes/QG53mjyd80Lr6bQESzdXEedp86zbX04v?iframeQuery=utm_source%3Dportal%26utm_medium%3DPortal_Home_MixFolders&rnd=0.6391728377010198"
---

## 介绍

GaP 由 Kaiyuan Chen、Shuangyu Xie（共同一作）等人提出，作者来自加州大学伯克利分校、Bosch 和 NVIDIA。论文于 2026 年 7 月 6 日首次公开，入选 CoRL 2026 Spotlight。这篇笔记基于 11 月 4 日更新的 v3。[arXiv](https://arxiv.org/abs/2607.05369v3) · [项目主页](https://graph-robots.github.io/gap/)

论文研究的是可变自动化（Variational Automation，VA）。以做爆米花为例，机械臂、相机和炉灶所在的工作站已知，每次开工时锅的位置和朝向可能不同。GaP 要生成一张能重复执行的图，让机器人根据当前观测调整动作，并在预先描述的场景分布上兼顾成功率和执行速度。[论文 §3](https://arxiv.org/html/2607.05369v3#S3)

## 论文内容

### 核心方法

1. **把技能接成图。** 协调智能体按任务拆分子任务，技能智能体从模块化开放机器人技能库（MORSL）选取感知、抓取和运动规划等原语，生成子图，再由协调智能体拼成执行图。节点声明输入输出类型，数据边传递点云、抓取位姿等结果，控制边根据成功或失败等条件选择下一步。部署时，解释器根据实时观测执行这张图，生成图的智能体退出执行环路。[论文 §3–4](https://arxiv.org/html/2607.05369v3#S4)
2. **在仿真中试演。** 信念空间描述这个工作站可能出现的初始状态及其概率，例如锅的位置和朝向如何变化。每轮从中抽取一批场景，并行运行当前版本的图。仿真器记录各节点执行前后的物体与机器人状态以及接触信息，供智能体定位失败原因。[论文 §4.2](https://arxiv.org/html/2607.05369v3#S4.SS2)
3. **根据失败修改图。** 在爆米花任务中，接触反馈显示夹爪没碰到锅。GaP 换上混合抓取技能，将 GraspGen 从点云生成的候选与基于有向包围盒（OBB）采样的几何候选放到一起，用 GraspGen 的判别器打分。之后又改感知提示词，让检测器定位锅柄，并调整放置偏移，让锅落在炉圈上。[论文 §5.5](https://arxiv.org/html/2607.05369v3#S5.SS5) · [附录 D](https://arxiv.org/html/2607.05369v3#A4)

![GaP 从任务规范生成执行图，在仿真中改进后交给解释器运行](./assets/gap_fig01_overview.png)

图 1。左侧生成和改进图，右侧在工作站运行图。图中的同一套接口可以接入运动规划等显式程序，也可以接入 GraspGen 等学习模型。[论文原图，CC BY 4.0](https://arxiv.org/html/2607.05369v3#S1.F1)

论文 §4.2 列出的前四项是改输入、重接边、重写内联 Python 和替换技能。第五项是静态类型检查和仿真验证。系统用 100 个新场景检查候选改动，成功率或单次执行耗时变差就拒绝更新。这套接口规定了智能体能怎样修改图，内联脚本仍允许表达新的局部逻辑。论文没有单独比较不同的编辑权限，因此很难判断这些约束挡住了哪些有效改法。[论文 §4.2、§5.6](https://arxiv.org/html/2607.05369v3#S4.SS2)

代码可以从图生成和运行两端看起。[多智能体生成](https://github.com/graph-robots/graph-as-policy/blob/e572392cce48475d1ca4ba0f564d306e437a69cc/gap/agent/multi_agent.py#L188) · [图执行器](https://github.com/graph-robots/graph-as-policy/blob/e572392cce48475d1ca4ba0f564d306e437a69cc/gap/runtime/execute.py)

#### 术语随记

1. interpretable robot programming with the open-world adaptability of model-free policies
   * **可解释的机器人编程**指把任务流程写清楚。在 GaP 里，感知、抓取、运动规划等步骤是图上的节点。人可以沿着图查看每一步用了什么输入、结果传给谁、失败后走哪个分支。可解释性主要体现在任务流程上，节点内部仍然可以调用神经网络。[论文 §3–4](https://arxiv.org/html/2607.05369v3#S3)
   * **无模型策略**里的“模型”通常指描述“执行某个动作后，机器人和环境会怎样变化”的显式模型。无模型策略可以直接用训练好的神经网络，把当前观测映射为动作或操作候选。“开放世界适应性”说的是这种方法有机会把学到的能力用到训练时没见过的物体或摆放方式上，实际能适应多大变化要看评测
2. Structured Priors&Empirical Distributions：
   * Structured Priors（结构化先验）是先制定规则，在规则上均匀采样
   * Empirical Distributions（经验分布）是根据实际数据，从数据中估计采样



### 实验结果

论文评估了 8 个基准任务，仿真和真实机器人各 4 个。文中的几组结果回答了不同的问题。[论文 §5.1](https://arxiv.org/html/2607.05369v3#S5.SS1)

- **对摆放变化的适应性。** 在杂货订单履约的混合扰动下，GaP 的仿真成功率为 97%，π0.5 和 MolmoAct2 均为 20%。回到原始 LIBERO 条件，三者分别为 95%、96% 和 97%。这组差距随评测分布而变。[表 1](https://arxiv.org/html/2607.05369v3#S5.T1)
- **自学习后的成功率。** 做爆米花的仿真任务成功率从 33% 升到 94%，优化后的图在真实机器人上成功 18/20 次。抓取方式、感知提示词和放置参数先后都改过，整体提升反映的是多轮修改的结果。[论文 §5.5](https://arxiv.org/html/2607.05369v3#S5.SS5)
- **自学习后的吞吐量。** 杂货订单履约在仿真中从每小时 49.7 个执行周期增加到 124.1 个，前后的成功率均为 97%。[表 3](https://arxiv.org/html/2607.05369v3#S5.T3)

![爆米花仿真中的锅具位姿变化与十轮试演的上炉成功率](./assets/gap_fig02_popcorn.png)

图 2。左图示意采样的锅具位姿变化，右图的横轴是试演轮次，纵轴是把锅放到炉圈上的成功率，从第 1 轮的约 30% 升到第 10 轮的 94%。[论文原图，CC BY 4.0](https://arxiv.org/html/2607.05369v3#S5.F2)

作者指出，当前的可靠性和执行速度距离工业要求仍有差距。评测主要是准静态抓放，只有 USB-C 插接使用力觉反馈。[论文 §6](https://arxiv.org/html/2607.05369v3#S6)

## 思考和讨论

### 优点

1. 将任务拆分的思路很好。这样可以降低各个子任务的实现难度，也方便复用原子技能。
2. Variational Automation 的研究目标有新意。它把范围限定在已知工作站内，问题更可控，也涵盖了分拣、装袋等实际需求。
3. RoboSimStudio 仿真器很好。

### 缺点

1. 自学习预先规定了四类改图操作，编辑方式有点固定。[论文 §4.2](https://arxiv.org/html/2607.05369v3#S4.SS2)
2. 实验覆盖的任务类型偏少。8 个基准覆盖 5 类任务，主要是准静态抓放。[论文 §5.1](https://arxiv.org/html/2607.05369v3#S5.SS1) · [§6](https://arxiv.org/html/2607.05369v3#S6)
3. 编写任务逻辑时，GaP 比 CaP 更受约束，因为生成的逻辑要符合技能接口和图结构。
4. 如果某一步找不到可用的技能，GaP 的提示词要求报告能力缺口并中止构图。怎么补齐这项能力，仍是个问题。[论文附录 F](https://arxiv.org/html/2607.05369v3#A6)
