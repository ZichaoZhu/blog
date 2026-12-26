---
id: agentic-data-curation-reading
slug: agentic-data-curation-reading
title: "Agentic Data Curation 论文笔记"
description: "用咖啡胶囊的抓取举例，梳理编码智能体如何根据学生策略的失败改写仿真示范。"
type: paper
topics: [robotics]
tags: [机器人操作, 模仿学习, 数据整理, 编程智能体]
visibility: published
author: Goongmly
date: "2026-12-07"
paper:
  comparison:
    task: "缩小仿真教师程序与模仿它的学生策略之间的成功率差距。"
    method: "对齐师生轨迹，定位学生最先偏离的步骤，修改教师代码和示范后重新训练。"
    datasets: "11 项单任务、LIBERO-Long、RoboTwin 2.0，以及两项真机迁移测试。"
    metrics: "留出场景的平均任务成功率。"
    findings: "11 项单任务的学生平均成功率从 31.4% 升至 98.0%，接近初始教师的 99.1%。"
    limitations: "每项任务或套件只运行一次改进流程，尚未验证在新物体、新环境下的泛化。"
  title: "Agentic Data Curation: Coding Agents Can Train Policies to Privileged-Code Success Rates"
  authors: ["Xinyue Zhu", "Shuangyu Xie", "Kaiyuan Chen", "Uksang Yoo", "Yuke Zhu", "Linxi “Jim” Fan", "Spencer Huang", "Ken Goldberg"]
  venue: "arXiv 预印本"
  year: 2026
  paperUrl: "https://arxiv.org/pdf/2612.06252v1"
  arxivUrl: "https://arxiv.org/abs/2612.06252v1"
  codeUrl: "https://github.com/XinyueZhuXY/agentic-data-curation"
  analysisUrl: "https://alidocs.dingtalk.com/i/nodes/EpGBa2Lm8aDE4bA2TR2d2lb6JgN7R35y?utm_scene=person_space"
---

## 介绍

这篇论文由 Xinyue Zhu、Shuangyu Xie、Kaiyuan Chen 等八位作者提出，作者来自加州大学伯克利分校和 NVIDIA。arXiv v1 于 2026 年 12 月 3 日提交（UTC），这篇笔记以该版预印本为底本。 [arXiv 版本记录](https://arxiv.org/abs/2612.06252v1) · [项目主页](https://xinyuezhu.com/agentic-data-curation/)

教师程序能在仿真里稳定完成任务，用它的示范训练出的学生却可能在同一步反复失败。比如，教师可以用两种腕部朝向抓住同一个咖啡胶囊，学生看到近似的画面时却很难判断该学哪一种。论文研究的是如何让编码智能体从学生的失败反查示范，再修改生成示范的程序。 [论文 §1、§2.2](https://arxiv.org/pdf/2612.06252v1#page=2) · [图 4](https://arxiv.org/pdf/2612.06252v1#page=7)

## 论文内容

### 核心方法

1. **用 GaP 写教师并采集示范。** 教师是一个可执行的 Python 图程序，节点对应定位、抓取、插入等步骤。程序可以使用仿真真值来完成任务，采集时记录学生能获得的观测和相应动作。先用初始示范训练一个学生，后续沿用同一策略架构和训练算法。 [论文 §3.1–3.2](https://arxiv.org/html/2612.06252v1#S3.SS1)
2. **按教师的步骤定位学生的失败。** 工具把失败轨迹与教师示范按节点对齐，找出学生最先在哪一步偏离。咖啡任务中，初版程序按估计出的咖啡机朝向选择转动较少的腕部姿势。机器朝向略有变化时，手腕可能转向另一边。两种抓法分别占示范的 30% 和 70%，学生在较少见的抓法上更易失败。智能体于是统一了教师的抓取规则。 [论文图 4](https://arxiv.org/pdf/2612.06252v1#page=7) · [§5.2](https://arxiv.org/pdf/2612.06252v1#page=8) · [初版代码](https://github.com/XinyueZhuXY/agentic-data-curation/blob/main/privileged_code/mimicgen_coffee_act/initial/workflow/scripts/perceive_scene/locate_machine.py#L165-L177)
3. **改代码或数据，再训练学生验证。** 比如，给教师实际执行的动作加一点噪声，同时把教师原本打算执行的动作作为训练标签。这样就能采到偏离原轨迹后如何纠偏的示范。智能体也可以改示范的配比或训练长度，再在同一批开发场景上验证学生有没有进步。 [论文 §3.2–3.4](https://arxiv.org/html/2612.06252v1#S3.SS2)

![智能体数据整理总览，展示教师出示范、学生训练、失败分析和重新采集的闭环](../assets/agentic_data_curation_fig01_overview.png)

图 1。看中间的闭环，学生失败后，智能体回到教师图和示范去找原因。右侧比较了基准数据、初始教师数据和整理后数据训练出的学生表现。 [论文原图，CC BY 4.0](https://arxiv.org/pdf/2612.06252v1#page=1)

### 实验结果

- **单任务。** 11 项单任务各在 200 个留出场景上评估。论文报告学生平均成功率从初始教师数据的 31.4% 提高到 98.0%，接近初始教师的 99.1%。用于外部对照的均值为 34.5%，其中两项缺少公开示范的数字孪生任务按初始教师数据的结果计入。 [表 2](https://arxiv.org/pdf/2612.06252v1#page=6)
- **多任务。** 每个套件共用一个学生策略。LIBERO-Long 的 10 项任务用 SmolVLA，平均成功率从基准的 71.4% 提高到 93.6%。RoboTwin 2.0 的 5 项双臂任务用 π₀.₅，平均成功率从 47.6% 提高到 96.8%。 [表 3](https://arxiv.org/pdf/2612.06252v1#page=6)
- **真机迁移。** 插放盘子和胶带入抽屉都只在仿真数字孪生中训练，直接部署到真机后分别成功 20/20 和 19/20 次。胶带那次失败是因为它在真实夹爪里滑得比仿真中更深。 [表 4](https://arxiv.org/pdf/2612.06252v1#page=7)

这些结果衡量的是整套迭代的收益。教师代码、示范的内容和数量、训练配置都可能一起改变。每个任务或套件只做了一次改进运行，重复运行的稳定性还有待检验。 [论文 §4.1](https://arxiv.org/html/2612.06252v1#S4.SS1) · [§7](https://arxiv.org/html/2612.06252v1#S7)

## 思考和讨论

1. 这篇工作同样有 Kaiyuan Chen 参与，很高产，可以学习他们的思路。
2. 论文研究的对象是 Teacher–Student 框架。教师可以读取仿真真值等特权信息，学生使用部署时能获得的输入，例如 RGB 图像或机器人状态。
3. 教师只提供常规的成功轨迹时，学生一旦走偏，就可能进入示范里没出现过的状态。这里可以加扰动，补上怎样纠偏的示范。或许可以和 RoboRecast 联合。
4. 师生性能差距是特权代码（教师）和用其示范训练的策略（学生）之间的成功率之差。
5. 没有测试对新物体、新布局或新环境的泛化。 [论文 §7](https://arxiv.org/html/2612.06252v1#S7)
