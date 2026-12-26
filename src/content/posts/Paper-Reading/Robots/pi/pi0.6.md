---
id: pistar06-reading
slug: pistar06-reading
title: "π*0.6 论文笔记"
description: "梳理 RECAP 如何利用自主执行与人工纠正的数据训练 π*0.6，并分析成功率与吞吐量的变化。"
type: paper
topics: [robotics, reinforcement-learning]
tags: [VLA, π 系列, RECAP]
visibility: published
author: Goongmly
paper:
  evolution:
    from: "pi05-reading"
    inherited: "延续按子任务生成连续动作的方式。"
    change: "RECAP 纳入成功、失败和人工接管记录，让模型利用真实执行经验提升效率。"
  comparison:
    task: "用真实执行经验提升折衣、做咖啡和纸盒组装的效率与稳定性。"
    method: "RECAP 用任务成败和耗时估计动作优势，再用优势标签引导动作生成。"
    datasets: "人类示范、机器人自主执行的成功与失败记录、人工接管纠正记录。"
    metrics: "人工评定的成功率、每小时成功次数。"
    findings: "每小时叠好纽扣衬衫的次数约从 4 增至 8，做好双份浓缩咖啡的次数约从 15 增至 29。"
    limitations: "纸盒组装的吞吐量第一轮下降，第二轮才回升。每次尝试仍需人工判断成败。"
  title: "π*0.6: a VLA That Learns From Experience"
  venue: RSS
  year: 2026
  authors: ["Ali Amin", "Raichelle Aniceto", "Ashwin Balakrishna", "Kevin Black", "Ken Conley", "Grace B. Connors", "James Darpinian", "Karan Dhabalia", "Jared Di Carlo", "Danny Driess", "Michael Robert Equi", "Adnan Esmail", "Yunhao Fang", "Chelsea Finn", "Catherine Glossop", "Thomas Godden", "Ivan Goryachev", "Lachy Groom", "Hunter Hancock", "Karol Hausman", "Gashon Hussein", "Brian Ichter", "Szymon Jakubczak", "Rowan Jen", "Tim Jones", "Benjamin Katz", "Liyiming Ke", "Chandra Kuchi", "Marinda Lamb", "Devin Leblanc", "Sergey Levine", "Adrian Li-Bell", "Yao Lu", "Vishnu Mano", "Mohith Mothukuri", "Suraj Nair", "Karl Pertsch", "Allen Z. Ren", "Charvi Sharma", "Lucy Xiaoyang Shi", "Laura Smith", "Jost Tobias Springenberg", "Kyle Stachowicz", "Will Stoeckle", "Alexander Swerdlow", "James Tanner", "Marcel Torne", "Quan Vuong", "Anna Walling", "Haohuan Wang", "Blake Williams", "Sukwon Yoo", "Lili Yu", "Ury Zhilinsky", "Zhiyuan Zhou"]
  doiUrl: "https://doi.org/10.15607/RSS.2026.XXII.087"
  paperUrl: "https://www.roboticsproceedings.org/rss22/p087.html"
  arxivUrl: "https://arxiv.org/abs/2511.14759"
  analysisUrl: "https://alidocs.dingtalk.com/i/nodes/Qnp9zOoBVBL6OwrMSlrlevZr81DK0g6l?utm_scene=person_space"
---

## 介绍

π\*0.6 是 Physical Intelligence 用强化学习训练的视觉—语言—动作模型，作者包括 Ali Amin、Raichelle Aniceto、Ashwin Balakrishna 等。论文于 2025 年 11 月 18 日提交至 arXiv，后收录于 RSS 2026。[arXiv](https://arxiv.org/abs/2511.14759) · [正式论文集](https://www.roboticsproceedings.org/rss22/p087.html)

π0.5 关注机器人能否在陌生家庭里做家务。这篇论文关注的是，机器人已经会做一项任务之后，能否用实际执行的记录把它做得更快、更稳。作者提出 RECAP，把人类示范、机器人的自主尝试和人工纠正都用于训练。[项目介绍](https://www.pi.website/blog/pistar06)

![RECAP 的训练流程和数据来源](./assets/pistar06_fig01_recap.png)

## 论文内容

### 核心方法

- 先在已有的多任务数据上做离线强化学习预训练，再用目标任务的人类示范微调。接着部署模型收集成功和失败的尝试，遇到明显错误时也可以由人接管纠正。每次尝试结束后，由人标注任务是否成功。
- 用每一步的耗时惩罚和任务失败的额外惩罚训练价值模型，让它根据当前观测估计后续的回报。把一段动作实际获得的奖励加上动作结束后的预期回报，再减去执行前的预期回报。这个差值叫「优势」，用来判断这段动作的效果比原先预期好多少。
- 把优势转成正、负标签，作为 VLA 生成动作的额外条件。训练时保留两类记录，执行时给模型正标签，让它倾向于生成评价较高的动作。每轮先收集一批记录，再用累计的数据离线更新价值模型和 VLA，然后重新部署。[论文 §IV–V](https://arxiv.org/pdf/2511.14759v2)

### 实验结果

论文评估了折衣、制作双份浓缩咖啡和纸盒组装，分别报告成功率和吞吐量。成功率是被人工判定为成功的尝试占比。吞吐量是每小时成功完成的次数，同时受执行速度和成功率影响。

![不同训练阶段下每小时成功完成的任务次数](./assets/pistar06_fig07_throughput.png)

图 7 中，加入实际执行数据并用 RECAP 训练后，折叠纽扣衬衫的吞吐量从每小时约 4 次提高到约 8 次，制作双份浓缩咖啡从约 15 次提高到约 29 次。比较的起点是已经用目标任务示范微调过的模型。多样衣物折叠的这组定量结果以较难的纽扣衬衫为测试对象。[论文 §VI-C，图 7](https://arxiv.org/pdf/2511.14759v2)

普通折衣在示范微调后成功率已经很高，继续训练主要提高了速度。纸盒组装的吞吐量则在第一轮下降，第二轮才回升。[论文 §VI-C，图 8–10](https://arxiv.org/pdf/2511.14759v2)
