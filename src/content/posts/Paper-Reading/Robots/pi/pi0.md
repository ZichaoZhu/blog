---
id: pi0-reading
slug: pi0-reading
title: "π0 论文笔记"
description: "阅读 π0 如何用流匹配生成连续动作，以及多机器人、多任务预训练如何帮助新任务适配。"
type: paper
topics: [robotics]
tags: [VLA, π 系列, 流匹配]
visibility: published
author: Goongmly
paper:
  evolution:
    series: "π 系列 · 从模仿示范到积累经验"
  comparison:
    task: "让一个视觉语言动作模型适配叠衣、收餐桌等多种操作。"
    method: "在 PaliGemma 上加入动作专家，用流匹配生成连续动作块，先跨机器人预训练再按任务微调。"
    datasets: "约 1 万小时自采示范、公开数据和目标任务示范。"
    metrics: "平均任务进度，允许部分完成得分。"
    findings: "目标任务示范为 1、5、10 小时时，机器人预训练均提高平均任务进度。"
    limitations: "收益随任务而变，部分微波炉任务设置没有改善。"
  title: "π0: A Vision-Language-Action Flow Model for General Robot Control"
  venue: RSS
  year: 2025
  authors: ["Kevin Black", "Noah Brown", "Danny Driess", "Adnan Esmail", "Michael Robert Equi", "Chelsea Finn", "Niccolo Fusai", "Lachy Groom", "Karol Hausman", "Brian Ichter", "Szymon Jakubczak", "Tim Jones", "Liyiming Ke", "Sergey Levine", "Adrian Li-Bell", "Mohith Mothukuri", "Suraj Nair", "Karl Pertsch", "Lucy Xiaoyang Shi", "Laura Smith", "James Tanner", "Quan Vuong", "Anna Walling", "Haohuan Wang", "Ury Zhilinsky"]
  arxivUrl: "https://arxiv.org/abs/2410.24164"
  doiUrl: "https://doi.org/10.15607/RSS.2025.XXI.010"
  paperUrl: "https://www.roboticsproceedings.org/rss21/p010.html"
  analysisUrl: "https://alidocs.dingtalk.com/i/nodes/QG53mjyd80Lr6bQESzE4Dlwv86zbX04v?utm_scene=person_space"
---

## 介绍

[π0](https://www.pi.website/blog/pi0) 是 Physical Intelligence 提出的通用机器人操作模型，作者包括 Kevin Black、Noah Brown、Danny Driess 等。论文于 2024 年 10 月 31 日首次公开，发表于 [RSS 2025](https://www.roboticsproceedings.org/rss21/p010.html)。

它是一个 VLA（视觉—语言—动作模型）：根据相机图像、语言指令和机器人当前状态，预测接下来一段时间的连续动作。目标是让一个基础模型积累多种机器人的操作经验，再用于叠衣、收餐桌、装袋等具体任务。

![π0 的整体框架与训练流程](./assets/image-20261118160155927.png)

## 论文内容

### 核心方法

- 模型结构：以预训练的 PaliGemma 为视觉语言骨干，加入处理机器人状态和动作的 action expert（动作专家）。两者通过 Transformer 的注意力机制交互，把图像和指令中的信息用于动作预测。
- 训练方式：先用多机器人、多任务示范进行机器人预训练，自采数据约 1 万小时，并混入公开数据；再用目标任务的高质量示范微调，提高该任务的执行熟练度。这里的机器人预训练，发生在已有视觉语言预训练的基础上。
- 动作生成：用 flow matching（流匹配）从随机噪声逐步生成连续动作块。每个动作块包含未来 50 个时间步的动作，推断时用 10 次迭代生成。机器人执行其中一段后重新观察，再预测下一段。

### 实验结果

论文评估了预训练后直接执行、语言指令跟随、新任务适配和复杂多阶段操作。下面这组实验主要看机器人预训练对新任务学习的帮助。

![不同目标任务数据量下的微调结果](./assets/pi0_fig11_finetuning.png)

论文图 11：横轴是目标任务示范的小时数，纵轴是平均任务进度。蓝色实线经过机器人预训练，蓝色虚线去掉了这一阶段，但仍保留视觉语言预训练的起点。

在 1、5、10 小时三档数据下，经过机器人预训练的模型平均表现都更好，说明已有操作经验能帮助新任务学习。收益随任务变化，例如抽屉任务在数据充足时两者接近，微波炉任务的部分设置中也没有收益。图中的任务进度允许部分完成得分，不能直接当作整段任务的成功率。
