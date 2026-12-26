---
id: pi05-reading
slug: pi05-reading
title: "π0.5 论文笔记"
description: "梳理 π0.5 的多来源数据、两阶段训练和高低层推断，以及它在陌生家庭中的表现。"
type: paper
topics: [robotics]
tags: [VLA, π 系列, 泛化]
visibility: published
author: Goongmly
paper:
  evolution:
    from: "pi0-reading"
    inherited: "用视觉、语言和动作共同训练通用的操作策略。"
    change: "加入多种家庭场景和子任务标注，让模型既选择下一步子任务，也能在陌生房间执行动作。"
  comparison:
    task: "在陌生家庭中完成整理床铺、收餐具等已学家务。"
    method: "先联合学习离散动作和文本，再加入连续动作专家。同一模型选择子任务并预测动作。"
    datasets: "家庭与跨机器人示范、网页图文、子任务标注。在搭建的房间和 3 个陌生家庭评测。"
    metrics: "4 项家务的平均任务进度。"
    findings: "4 项任务均优于 π0 和 π0-FAST+Flow。移除跨机器人或多环境数据会降低表现。"
    limitations: "陌生把手、遮挡等仍会导致失败。训练数据也有变化，难以把收益归因于单项结构。"
  title: "π0.5: a Vision-Language-Action Model with Open-World Generalization"
  venue: CoRL
  year: 2025
  authors: ["Kevin Black", "Noah Brown", "James Darpinian", "Karan Dhabalia", "Danny Driess", "Adnan Esmail", "Michael Robert Equi", "Chelsea Finn", "Niccolo Fusai", "Manuel Y. Galliker", "Dibya Ghosh", "Lachy Groom", "Karol Hausman", "Brian Ichter", "Szymon Jakubczak", "Tim Jones", "Liyiming Ke", "Devin LeBlanc", "Sergey Levine", "Adrian Li-Bell", "Mohith Mothukuri", "Suraj Nair", "Karl Pertsch", "Allen Z. Ren", "Lucy Xiaoyang Shi", "Laura Smith", "Jost Tobias Springenberg", "Kyle Stachowicz", "James Tanner", "Quan Vuong", "Homer Walke", "Anna Walling", "Haohuan Wang", "Lili Yu", "Ury Zhilinsky"]
  paperUrl: "https://proceedings.mlr.press/v305/black25a.html"
  arxivUrl: "https://arxiv.org/abs/2504.16054"
  analysisUrl: "https://alidocs.dingtalk.com/i/nodes/gvNG4YZ7Jnn6ZmkKsoReGjRrJ2LD0oRE?utm_scene=person_space"
---

## 介绍

[π0.5](https://www.pi.website/blog/pi05) 是 Physical Intelligence 在 π0 基础上提出的通用机器人操作模型，作者包括 Kevin Black、Noah Brown、James Darpinian 等。论文于 2025 年 4 月 22 日首次公开，发表于 [CoRL 2025](https://proceedings.mlr.press/v305/black25a.html)。

它延续了 VLA（视觉—语言—动作模型）的框架，重点研究机器人能否在训练时没见过的家庭中完成收餐具、收纳衣物、整理床铺等任务。输入仍是相机图像、语言指令和机器人状态，但模型会先选择当前要做的子任务，再生成执行动作。

![π0.5 的两阶段训练与高低层推断](./assets/pi05_fig03_overview.png)

## 论文内容

### 核心方法

- 数据混合：把家庭移动机器人示范、其他机器人的操作数据、网页图文数据和语义子任务标注放在一起训练。机器人示范提供操作经验，网页数据补充物体语义，子任务标注则教模型根据观测选择下一步要做什么。
- 两阶段训练：从预训练的视觉语言模型 PaliGemma 出发，先用 FAST 将动作压缩成离散 token，与文本等任务共同训练；后训练时加入基于 flow matching（流匹配）的连续动作专家，同时保留文本和离散动作学习。这样既能利用离散动作训练的效率，也能在执行时直接生成连续动作块。
- 高低层推断：同一个模型先把“整理卧室”转成“捡起枕头”等语言子任务，再根据子任务生成未来 50 个时间步的动作。机器人执行其中一段后重新观察，继续决策。后训练还加入了人用语言指挥已有低层策略的示范，让子任务选择更贴近机器人的实际执行能力。

### 实验结果

受控实验在训练时未见过的、搭建的厨房和卧室中进行，使用真实机器人完成餐具入水槽、物品放抽屉、衣物入篮和整理床铺四项任务。论文还在三个未见过的真实家庭中进行了评测。

![移除不同数据来源后的任务表现](./assets/pi05_fig10_data_ablation.png)

论文图 10：纵轴是四项任务的平均任务进度，横轴是完整模型和移除部分数据的版本。WD 指网页视觉语言数据，CE 指实验室跨机器人操作数据，ME 指多环境中的非移动机器人数据。

移除 CE 或 ME 都会明显降低表现，同时移除两者下降更多，说明其他机器人的经验能帮助目标机器人适应新环境。移除 WD 在这组实验中的差异不显著，但其他实验显示，网页数据对未见物体类别的指令跟随和高层子任务选择有帮助。

论文图 12 中，π0.5 在四项任务上都优于 π0 和 π0-FAST+Flow。不过，π0.5 还额外使用了高层监督和网页数据，这个比较体现的是整套训练配方的效果，难以单独归因于某一项结构设计。

这些结果主要支持已学任务在陌生环境中的迁移。任务进度允许部分完成得分，不能直接当作完整任务成功率；遮挡、陌生把手和难以打开的柜门仍会导致失败。[论文正文 §IV–VI](https://arxiv.org/pdf/2504.16054v1)
