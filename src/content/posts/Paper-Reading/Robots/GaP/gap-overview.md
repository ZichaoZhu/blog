---
id: gap-overview
slug: gap-overview
title: "GaP 系列研究路线图"
description: "串联 GaP、RoboSimStudio、VABAR 和自学习受控研究，梳理从写策略、搭仿真、做评测到诊断失败的递进。"
type: paper
topics: [robotics]
tags: [GaP, 机器人操作, 可变自动化, 自学习]
visibility: published
author: Goongmly
date: "2026-12-03"
---

## 从写出策略到判断该改哪里

GaP 系列围绕同一个场景展开。机器人在固定工位反复做同一类工作，但物体的形状、摆放或接触条件每次会变。作者把它叫作可变自动化（Variational Automation，VA）。研究从“能不能写出一套适应这些变化的程序”开始，进一步追问仿真从哪里来、怎样公平比较策略，以及什么样的失败反馈能让智能体改对代码。[GaP §3–4](https://arxiv.org/html/2607.05369v3#S3) · [AUTOLab 研究路线](https://berkeleyautomation.github.io/agentic-robotics/)

## 研究路线图

图里“论文明确”对应论文直接记录的方法、任务或后续方向，“工程复用”来自公开实现，虚线是据论文作出的事后梳理。RSS 指 RoboSimStudio。箭头描述研究和实现的关系，实际运行流程可以从 RSS 搭建仿真开始，再让 GaP 在里面试跑策略。[AUTOLab 研究路线](https://berkeleyautomation.github.io/agentic-robotics/)

```mermaid
%%{init: {"flowchart": {"nodeSpacing": 28, "rankSpacing": 32, "curve": "linear"}}}%%
flowchart TB
    G["GaP<br/>待解 · 任务仿真从哪里来？<br/>可靠性与节拍能否达标？"]
    R["RoboSimStudio<br/>待解 · 能否跨任务量化<br/>仿真与真机的差距？"]
    V["VABAR<br/>待解 · 用同样的技能，<br/>为何 agent 写的图仍落后？"]
    C["Controlled Study<br/>待解 · 仿真中的改图收益<br/>能在真机复现吗？"]
    T["真机自学习 · 开放问题<br/>如何用真实失败反馈改图？<br/>真机复测能否确认改进？"]

    G -->|"论文明确承接<br/>RSS 用 GaP 迭代策略"| R
    G -->|"论文明确承接<br/>继承 VA 与技能库"| V
    R -->|"工程复用<br/>Newton 版依托 RSS"| V
    R -->|"论文明确承接<br/>沿用 RSS 任务文档"| C
    V -->|"论文明确承接<br/>用 5 类任务做实验"| C
    C -->|"论文明确的后续方向<br/>真机迁移与真实反馈"| T

    subgraph A["应用分支"]
        P["Push-T<br/>待解 · 仿真推法<br/>能否在真机成立？"]
        F["Flip Anything<br/>待解 · 真机能否稳住<br/>更多未见物体的翻面？"]
        P ~~~ F
    end
    G -.->|"事后梳理<br/>同路线的推动案例"| P
    G -->|"论文明确承接<br/>应用 GaP 与 RSS"| F
```

## 四篇主线各留下了什么

### GaP 把策略变成可以修改的程序

在已知工位和物体变化范围内，GaP 把感知、抓取、规划和控制技能接成一张可执行图。智能体能沿着节点的执行记录排查失败，修改节点、连接或参数，再用一批场景检查改动。部署时由解释器运行改好的图。初版用 Isaac 做内部仿真，v3 明确写到用 RoboSimStudio 实例化仿真。任务的几何和变化范围仍要先给定，可靠性和节拍也还有提升空间。把“给定任务仿真”提出来问“怎么从现实搭出任务仿真”，是这条路线里第一处研究问题的推进。[GaP v1 §4.2](https://arxiv.org/html/2607.05369v1#S4.SS2) · [GaP v3 §4.2、§6](https://arxiv.org/html/2607.05369v3#S4.SS2) · [GaP 论文笔记](/notes/gap-reading/)

### RoboSimStudio 让仿真也能被修正

智能体从手机视频搭好擦拭仿真后，GaP 可以在里面试跑和改策略。真机擦拭时推歪了支架，失败视频暴露出一个原先的建模假设：仿真里的支架被固定住了。修正后，仿真能复现支架移动和倾倒。论文在一项任务上演示了这条流程，并把跨任务量化接触力、物体轨迹和真机成功率留给后续研究。VABAR 代码库确实复用了 RSS，借它运行 Newton 版任务。VABAR 衡量的是策略表现，仿真与真机的物理吻合度仍是 RSS 留下的问题。[RoboSimStudio §4.3、§5](https://arxiv.org/html/2610.18835v2#S4.SS3) · [VABAR 代码库](https://github.com/BerkeleyAutomation/VABAR) · [RoboSimStudio 论文笔记](/notes/robosimstudio-reading/)

### VABAR 把失败变成可以比较的现象

VABAR 沿用 VA 问题设定和 GaP 的技能库，给六类任务设定可重复的变化范围、难度和成功判据。Newton 评测里，人工图和自主 GaP 共用感知、技能、规划与执行模块，人工图在报告的各个任务和难度组合中仍更可靠。执行记录可以指出失败出在感知、抓取还是运动。下一步就是追问：给 agent 同一份任务和相近的能力，什么样的反馈会让它选对技能、设对参数，或者重写有问题的动作？[VABAR §III、§VI–VIII](https://arxiv.org/html/2611.06881v1) · [VABAR 论文笔记](/notes/vabar-reading/)

### Controlled Study 把失败反馈变成实验变量

论文对应的仓库叫 agentic-self-learning。它沿用 GaP 的策略图，取用 VABAR 的五类任务，分别考察模型、技能、反馈和课程。挂扳手时，世界坐标与物体坐标描述的是同一个场景。在留出测试中，改用能直接读出相对位置的物体坐标，成功率从 25% 升到 63%。再标出圆环等功能部位后是 90%。这组结果把“提供反馈是否有效”缩小到“怎样表达这一次失败，智能体才知道该改哪一步”。主实验主要使用较简单的仿真任务，真机迁移和利用真实失败继续改进仍是后续问题。[Controlled Study §3–5，表 3](https://arxiv.org/html/2611.09030v1#S5.SS3) · [附录 A](https://arxiv.org/html/2611.09030v1#A1) · [§6](https://arxiv.org/html/2611.09030v1#S6) · [自学习论文笔记](/notes/agentic-robotics-reading/)

## 两篇应用案例

- **Push-T** 从推一个 T 形块扩展到推 A–Z。编程智能体用难例调整程序，最终换用模型预测控制，并移植到两种机械臂的三维仿真。它提供了同一研究思路的案例，AUTOLab 还展示过把多字母规划接进 GaP 图。论文把真实感知误差、接触和标定偏差留作迁移问题。[Push-T §4、§6](https://arxiv.org/html/2608.18227v1) · [AUTOLab 案例页](https://berkeleyautomation.github.io/agentic-robotics/)
- **Flip Anything** 直接用 GaP 和 RoboSimStudio。策略从只会双臂交接，逐步发展出移位、立起再推倒和指尖推动等分支。95.0% 是 24 种物体上的最佳仿真调参成绩。真机实验只测了三种未见物体，每种三次，更广的未见物体泛化仍待验证。[Flip Anything §2–3](https://arxiv.org/html/2611.11941v1) · [项目评测说明](https://berkeleyautomation.github.io/flipanything/#results)

## 真机下一步要回答什么

**同一次真机失败，先改策略图、改反馈的表达，还是修仿真？** 擦拭时支架移动，说明策略试跑所依赖的物理条件有偏差。挂扳手时，坐标齐全却很难看出圆环和夹爪的相对关系，说明反馈可能需要换一种表达。这是把几篇工作放在一起后得出的开放问题。对应的检验是，在真实失败上找对原因，并用独立的真机复测确认修改是否让表现更稳。[RoboSimStudio §4.3](https://arxiv.org/html/2610.18835v2#S4.SS3) · [Controlled Study §5.3、§6](https://arxiv.org/html/2611.09030v1#S6)
