---
id: kinex-reading
slug: kinex-reading
title: "Kinex 论文笔记"
description: "从双臂机器人搬瓶子看 Kinex 如何让智能体自己决定何时再看一眼，并把练习经验写成独立程序或可复用的技能库。"
type: paper
topics: [robotics]
tags: [机器人操作, 编程智能体, ROS 2, 自我改进]
visibility: published
author: Goongmly
date: "2026-12-15"
paper:
  comparison:
    task: "减少双臂操作中等待模型决策的时间，并复用练习经验。"
    method: "智能体自主选择重新观测的时机，将练习结果存成独立程序或可复用技能。"
    datasets: "RoboDojo 42 项双臂任务、RoboCasa 50 项目标任务和 I2RT YAM 真机。"
    metrics: "任务成功率、每回合耗时、API 费用。"
    findings: "在 RoboDojo 上，相比 uni-robot-agent，平均每回合耗时从 22.1 分钟降至 6.6 分钟，成功率从 73.81% 升至 77.38%。"
    limitations: "对照框架的运动规划方式也有变化，不能把全部收益归给减少观测次数。"
  title: "Kinex: One Self-Improving Agent for Every Robot"
  authors: ["Chenxiao Gao", "Rushi Qiang", "Haitong Ma", "Yizhou Zhao", "Huijie Tang", "Yuyang Zhang", "Lening Li", "Na Li", "Bo Dai"]
  venue: "arXiv 预印本（技术报告）"
  year: 2026
  paperUrl: "https://arxiv.org/pdf/2612.12448v1"
  arxivUrl: "https://arxiv.org/abs/2612.12448v1"
  codeUrl: "https://github.com/stacx-lab/kinex"
  analysisUrl: "https://alidocs.dingtalk.com/i/nodes/QG53mjyd80Lr6bQESKZb9vBG86zbX04v?utm_scene=person_space"
---

## 介绍

Kinex 由佐治亚理工学院和哈佛大学的 Chenxiao Gao、Rushi Qiang、Haitong Ma、Yizhou Zhao 等 9 位作者提出。论文于 2026 年 12 月 8 日在 arXiv 首次公开，项目主页将其列为技术报告。这篇笔记基于 v1 预印本。[arXiv 版本记录](https://arxiv.org/abs/2612.12448v1) · [项目主页](https://kinex-agent.org/)

双臂机器人刚把瓶子从一只手交给另一只手，接下来要把它放进箱子。搬到一半时，有必要把相机画面发给大模型，再问一次「下一步怎么走」吗？

这取决于下一次判断需要什么信息。如果瓶子已经抓稳，机器人可以连续完成抬起、搬运和放低，等到松手前再确认瓶子是否对准箱口。Kinex 让编程智能体自己决定一次执行多少步、何时再看一眼，还能把练习中验证过的做法留给下次使用。[论文引言](https://arxiv.org/pdf/2612.12448v1#page=2) · [搬瓶案例](https://arxiv.org/pdf/2612.12448v1#page=13)

## 论文内容

### 核心方法

1. **把设备、执行和技能分开。** 设备层用 ROS 2 让相机、夹爪、机械臂等模块相互通信。执行层提供一个 `exec` 工具，智能体写一段 Python 就能读取图像、计算目标位置、让两条机械臂同时运动，再用 `finish` 把选定的画面和结果交回模型。技能层用 `SKILL.md` 记录工具适合什么时候用、失败了怎么办。智能体先看简介，需要时再读完整指南。[设备层与执行层](https://arxiv.org/pdf/2612.12448v1#page=4) · [技能层](https://arxiv.org/pdf/2612.12448v1#page=5) · [代码示例](https://arxiv.org/pdf/2612.12448v1#page=6)
2. **让仿真和真机对时间、位置有一致的理解。** 仿真可以在模型思考时暂停，真机所在的世界却一直在变化。Kinex 用 `world.wait(0.2)` 表示等环境向前走 0.2 秒。腕部相机拍到瓶子后，即使手臂又移动了，程序也能查到拍照那一刻的相机位姿，用它计算瓶子的位置。[图 6](https://arxiv.org/pdf/2612.12448v1#page=7) · [附录 A.2](https://arxiv.org/pdf/2612.12448v1#page=24)
3. **把练习经验写回代码和指南。** 多个智能体在不同仿真场景中并行试做，独立评测器判定成败。另一个智能体对照执行记录和图像，找出反复出错的地方，修改程序或技能库，再换个起点验证。这个过程中，模型权重保持不变。[论文第 4 节](https://arxiv.org/pdf/2612.12448v1#page=8) · [练习与回测](https://arxiv.org/pdf/2612.12448v1#page=26)

![图 7　同一任务在不同场景下练出独立程序，多项任务共同练出工具和技能库](./assets/kinex_fig07_practice.png)

图 7 可以沿着两行看，重点是最后由谁决定下一步。[论文原图](https://arxiv.org/pdf/2612.12448v1#page=8)

- **上排，代码即策略（Code-as-Policy）。** 反复练习把蓝色物体放进托盘。发现光线暗时容易抓空，就把「检查是否抓住，没抓住就重试」写进程序。部署时程序自己读传感器、判断和重试，全程无需调用大语言模型。
- **下排，代码即技能（Code-as-Skill）。** 从堆积木、套碗、挂杯子等不同任务中提炼共用的抓取、抬升函数及使用说明。遇到新任务，模型仍要看现场情况，抓稳了就抬起，滑落了就重新抓。

### 实验结果

![图 12　同一搬瓶布局下，四次受步数限制的移动调用与一次连续执行的对比](./assets/kinex_fig12_transfer.png)

图 12 展示了两次都成功的搬运。上排的 `uni-robot-agent` 每次移动最多执行 24 步，搬运期间分四次把图像交回模型。下排的 Kinex 基础版用一次 `exec` 连续执行 46 步，直到松手前才再次请求图像。[论文原图](https://arxiv.org/pdf/2612.12448v1#page=14)

- **少问几次模型，能省多少？** 在 RoboDojo 的 42 项双臂任务、84 个回合中，两套框架都只看 RGB 图像，使用最高推理强度的 GPT-6.2 Astra。`uni-robot-agent` 平均每回合用时 22.1 分钟，API 费用 5.31 美元，成功率 73.81%。Kinex 基础版分别为 6.6 分钟、1.11 美元和 77.38%。两者的运动规划方式也不同，不能把全部差距都归给观测次数。[表 1](https://arxiv.org/pdf/2612.12448v1#page=10) · [耗时对比](https://arxiv.org/pdf/2612.12448v1#page=13) · [接口差异](https://arxiv.org/pdf/2612.12448v1#page=30)
- **换个模型，经验还管用吗？** Claude Opus 5.5 在 RoboCasa 上练习 10 轮，再把技能库交给没有练习记忆的 GPT-6.2 Astra。与空库相比，50 项目标任务、100 个回合的成功率从 41% 升到 82%。其中 16 项是练习时没见过的组合任务，82% 是整个目标集的成绩。[图 8](https://arxiv.org/pdf/2612.12448v1#page=11) · [图 11](https://arxiv.org/pdf/2612.12448v1#page=13) · [任务划分](https://arxiv.org/pdf/2612.12448v1#page=27)
- **独立程序在真机上快在哪里？** 在 I2RT YAM 双臂机器人上，交互式基础版和仿真练出的独立程序都完成了叠碗、立瓶各三种布局。改用独立程序后，叠碗平均总耗时从 217.0 秒降至 69.3 秒，立瓶从 396.0 秒降至 122.6 秒。单看叠碗，机械臂实际运动时间反而从 42.6 秒增至 69.3 秒。省下来的主要是等待模型做决定的时间。[真机迁移](https://arxiv.org/pdf/2612.12448v1#page=14) · [表 2](https://arxiv.org/pdf/2612.12448v1#page=15)
