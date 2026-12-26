---
id: enpire-reading
slug: enpire-reading
title: "ENPIRE 论文笔记"
description: "以插针为例，梳理编程智能体如何在真机上反复试验、改进机器人策略，以及并行工位带来的提速和成本。"
type: paper
topics: [robotics, reinforcement-learning]
tags: [机器人操作, 智能体, 自主研究, 强化学习]
visibility: published
author: Goongmly
date: "2026-11-26"
paper:
  comparison:
    task: "在真机上自动迭代机器人策略，缩短达到目标表现的时间。"
    method: "先建立安全约束、重置与验证接口，再由编程智能体在多工位并行试验和复用改动。"
    datasets: "Push-T、真机插针、GPU 插装与 RoboCasa365 仿真。"
    metrics: "实际耗时、归一化得分、允许重试的成功率。"
    findings: "从 1 个工位扩至 8 个，Push-T 达到 1.0 分所需时间从约 5 小时缩至约 2 小时。"
    limitations: "并行增加 token 消耗，单机利用率下降。成功率包含最多 8 次重试。"
  title: "ENPIRE: Agentic Robot Policy Self-Improvement in the Real World"
  authors: ['Wenli Xiao', 'Jia Xie', 'Tonghe Zhang', 'Haotian Lin', 'Letian "Max" Fu', 'Haoru Xue', 'Jalen Lu', 'Yi Yang', 'Cunxi Dai', 'Zi Wang', 'Jimmy Wu', 'Guanzhi Wang', 'S. Shankar Sastry', 'Ken Goldberg', 'Linxi "Jim" Fan', 'Yuke Zhu', 'Guanya Shi']
  venue: CoRL
  year: 2026
  paperUrl: "https://arxiv.org/html/2606.19980v2"
  arxivUrl: "https://arxiv.org/abs/2606.19980v2"
  codeUrl: "https://github.com/NVlabs/ENPIRE"
  analysisUrl: "https://alidocs.dingtalk.com/i/nodes/oP0MALyR8kZ6B3MYTDG5vv6mJ3bzYmDO?utm_scene=person_space"
---

## 介绍

ENPIRE 由 Wenli Xiao、Jia Xie、Tonghe Zhang、Haotian Lin（共同一作）等人提出，作者来自 NVIDIA、卡内基梅隆大学和加州大学伯克利分校。预印本于 2026 年 6 月 18 日首次公开，项目主页注明论文已被 CoRL 2026 接收。这篇笔记基于 arXiv v2。[arXiv 版本记录](https://arxiv.org/abs/2606.19980) · [项目主页](https://research.nvidia.com/labs/gear/enpire/)

让编程智能体在真机上改进策略，每次试错都得先把场景摆好，再执行动作、判断结果。以插针为例，上一轮失败可能把针留在孔沿，下一轮得先把针和夹爪恢复到适合试验的状态。工位多了，又要决定各自试什么、如何共享结果。ENPIRE 把这些工作组织成可自动重复的试验流程，让智能体根据真机反馈继续修改策略。[论文 §1](https://arxiv.org/pdf/2606.19980v2#page=3)

## 论文内容

### 核心方法

1. **先搭好试验环境（EN）。** 编程智能体根据人工反馈完善安全限制、自动重置和成败验证。插针任务可以直接重置到针已在孔口上方、即将开始对准的状态，把试验集中在最难的一段。在 GPU 插装的多智能体设置中，重置时还可以随机改变物体的空间配置。环境搭好后，策略改进阶段沿用同一套接口和判定规则。[论文 §2.1](https://arxiv.org/pdf/2606.19980v2#page=4) · [§3.3](https://arxiv.org/pdf/2606.19980v2#page=7)
2. **改策略，再上真机试（PI、R）。** 编程智能体可以改启发式动作规则，也可以调整行为克隆或强化学习的训练方案。执行端通过 `reset()` 重置环境并取得初始观测，再用 `step(action)` 执行策略给出的动作。每轮试验记录奖励、轨迹和录像，由环境单独判断任务是否成功。用同一套规则跑不同方案，智能体可以根据结果继续排查失败。[论文 §2.2](https://arxiv.org/pdf/2606.19980v2#page=5) · [公开实现的环境接口](https://github.com/NVlabs/ENPIRE/blob/99ee90acf65b5b18957c8382ad580db999528be3/enpire/env/forge/interface.py#L12-L50)
3. **根据结果保留改动（E）。** 多工位并行时，每个工位的智能体可以测试不同假设，通过 Git 查看和复用其他分支中有效的改动。作者还让智能体把插针试验中积累的训练经验写进 GPU 插装任务的提示词，并报告了较高的成功率。这是一个跨任务复用经验的例子。[论文 §2.2](https://arxiv.org/pdf/2606.19980v2#page=6) · [§3.4](https://arxiv.org/pdf/2606.19980v2#page=8)

![图 2　ENPIRE 的环境搭建、策略改进与真机任务](./assets/enpire_fig02_overview.png)

图 2。上半部分展示如何搭建环境和改进策略。中间的插针曲线以研究实际耗时为横轴、团队平均最佳成功率为纵轴，标出了几次有效的训练改动。[论文原图，CC BY 4.0](https://arxiv.org/pdf/2606.19980v2#page=2)

### 实验结果

- **成功率怎么算。** 摘要报告部分真机任务的成功率达到 99%。一次试运行最多允许 8 次重试，后续动作可以根据此前失败后的观测调整。第一次完成和重试后完成均记为该轮成功，因此这个指标同时考察动作精度和失败后恢复的能力。[摘要](https://arxiv.org/pdf/2606.19980v2#page=1) · [论文 §3](https://arxiv.org/pdf/2606.19980v2#page=6)
- **仿真和真机的差距。** 三个编程智能体都通过启发式方法解出了仿真 Push-T，其中两个没能解出真机版本。真机上的接触摩擦、机器人动力学和物体运动更易波动。作者随后让智能体尝试启发式方法与基于梯度的学习，插针实验中试过行为克隆、不同形式的强化学习和两者的组合。[论文 §3.1–3.2](https://arxiv.org/pdf/2606.19980v2#page=7)
- **并行工位能提速多少。** 工位从 1 个增至 8 个时，Push-T 达到 1.0 归一化得分的时间从约 5 小时降到约 2 小时。§3.3 报告插针接近满成功率所需的时间从超过 1.5 小时降到约 40 分钟。[论文 §3.3](https://arxiv.org/pdf/2606.19980v2#page=7)
- **程序化工具如何帮到 VLA。** 在 RoboCasa365 中，编程智能体先用检测和运动规划让夹爪到物体上方悬停，再交给 GR00T VLA 抓取。作者报告这一做法提高了 GR00T 的成功率。图 6 比较了整套 ENPIRE 流程、端到端 GR00T 和零样本 CaP-X，ENPIRE 的总体成绩最高。[论文 §3.5、图 6](https://arxiv.org/pdf/2606.19980v2#page=8)

![图 3　Push-T 和插针的真机评测与机群扩展实验](./assets/enpire_fig03_benchmark.png)

图 3。横轴是研究实际耗时。上排是 Push-T 的归一化得分，下排是插针成功率。左列比较不同编程智能体，中列比较 1、4、8 个工位。[论文原图，CC BY 4.0](https://arxiv.org/pdf/2606.19980v2#page=4)

## 思考和讨论

7. 局限性比较明显的地方
   1. 工位增多后，单台机器人的利用率下降，GPU 活跃时间的占比上升，两者仍有闲置。可以考虑优化调度流程，减少机器人等智能体读日志、改代码的时间。[论文 §4、图 7](https://arxiv.org/pdf/2606.19980v2#page=8)
   2. 多机器人提高了迭代速度，也加大了 token 消耗，属于用更多 token 开销换时间。[论文 §4](https://arxiv.org/pdf/2606.19980v2#page=9)
8. 我觉得这篇论文解决的问题很扎实。它直接在真实环境中训练和评测策略，省去了把仿真策略迁到真机这一步。
