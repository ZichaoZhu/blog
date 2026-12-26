---
id: fast-rua-reading
slug: fast-rua-reading
title: "Fast-RUA 论文笔记"
description: "机器人抓一只碗，要花多久决定下一步？从三维测量、简短的专家示范和仿真强化学习，看 Fast-RUA 如何缩短真机等待时间，也让训练更快。"
type: paper
topics: [robotics, reinforcement-learning]
tags: [机器人操作, 视觉语言模型, 后训练, 强化学习]
visibility: published
author: Goongmly
date: "2026-12-15"
paper:
  comparison:
    task: "缩短机器人每步推理时间，降低仿真强化学习成本。"
    method: "用三维工具处理几何计算，先用简短示范微调 Qwen3.8-27B，再做仿真强化学习。"
    datasets: "LIBERO、RoboLab-120、5 项真机任务各 10 次试验。"
    metrics: "单轮推理延迟、强化学习阶段 GPU 小时数、任务成功率。"
    findings: "单轮推理约 1 秒，强化学习约用 650 GPU 小时。真机成功率从带工具基础模型的 18% 升至 70%。"
    limitations: "计算成本未计入示范采集与微调。真机版额外用过相同配置的仿真示范。"
  title: "Fast-RUA: Post-Training a Real-Time Robot-Use Agent"
  authors: ["Yanjiang Guo", "Haodong Yan", "Zhide Zhong", "Tun Ban", "Jingyue Gao", "Xiang Ji", "Chenxin Liu", "Yichen Liu", "Qingzhou Lu", "Yibo Ma", "Chengming Shi", "Qingyuan Yang", "Puzhen Yuan", "Shunkai Zhou", "Xiang Zhu", "Haoang Li", "Jianyu Chen"]
  venue: "arXiv 预印本"
  year: 2026
  paperUrl: "https://arxiv.org/pdf/2612.06021v3"
  arxivUrl: "https://arxiv.org/abs/2612.06021v3"
  codeUrl: "https://github.com/roboterax/Fast-RUA"
---

## 介绍

机械臂已经合上夹爪了，下一步可以把碗提起来吗？还得先确认夹爪抓住了碗。在 PEAR 的高推理强度设置下，一轮回复约需 14.6 秒。假如一个任务要交互 10 轮，光等模型回复就要两分多钟。[图 5 的单轮耗时](https://arxiv.org/pdf/2612.06021v3#page=6) · [抓碗示例](https://arxiv.org/pdf/2612.06021v3#page=8)

能不能让模型少说几句？在 [PEAR](/notes/pear-reading/) 上，直接调低推理强度，LIBERO 成功率从 74.4% 掉到了 21.9%。Fast-RUA 的作者去看前沿模型在操作时究竟写了些什么。他们发现，模型常常临时写代码，根据相机参数和几何关系推算物体的位置。于是他们把这部分计算交给专用工具，再教本地运行的视觉语言模型 Qwen3.8-27B 用简短的计划和代码决定下一步。[论文引言](https://arxiv.org/pdf/2612.06021v3#page=2)

Fast-RUA 由 RobotEra 团队的 Yanjiang Guo 牵头，核心贡献者还有 Haodong Yan 和 Zhide Zhong。作者来自清华大学、香港科技大学（广州）、北京大学、上海交通大学和星动纪元。论文于 2026 年 12 月 3 日首次提交至 arXiv，这篇笔记读的是 12 月 9 日的 v3 预印本。[版本记录](https://arxiv.org/abs/2612.06021v3) · [作者贡献](https://arxiv.org/pdf/2612.06021v3#page=9) · [项目主页](https://roboterax.github.io/Fast-RUA/)

## 论文内容

### 论文解析树

[查看完整的 Fast-RUA 论文解析树](/paper-notes/fast-rua/analysis-tree.md)

### 核心方法

1. **把三维测量交给工具。** 拿抓碗来说，模型用 `robot.find` 找出碗在画面中的区域，用 `robot.measure` 估计碗的中心和尺寸。它根据测量结果选抓取点，检查机械臂能否够到，合上夹爪，确认抓稳才提起。一次任务共用一个 Python 会话，上一轮测到的位置可以存进变量，靠近后再测一次。模型每轮都能看到新的画面和执行反馈。[论文 §3.1](https://arxiv.org/pdf/2612.06021v3#page=4) · [抓取过程](https://arxiv.org/pdf/2612.06021v3#page=8)
2. **用监督微调（SFT）教模型简短地调用工具。** GPT-6 Astra 在 RoboDojo、LIBERO-PRO、RoboTwin 2.0 和 RoboCasa 中用同一套工具做示范。作者筛出 2,793 条成功轨迹，拆成 33,932 个决策步骤，让 Qwen 学习每一步该怎么回复。机器人样本的思考块留空，模型仍会写出简短计划和可执行代码。为了保留读图推理能力，每次更新还混入等量的视觉问答（VQA）样本，学习原始 Qwen 开启思考模式后给出的推理过程和答案。两类样本分别算平均损失，各占一半权重。[论文 §3.2](https://arxiv.org/pdf/2612.06021v3#page=4) · [数据采集与训练](https://arxiv.org/pdf/2612.06021v3#page=5)
3. **让模型从同一个起点试八次。** 进入 LIBERO 的在线强化学习（RL）阶段后，模型自己选工具。每次任务结束，成功记 1，失败记 0。作者用组相对策略优化（GRPO）比较这八次尝试，只用既有成功又有失败的组更新模型。成功的尝试得到正的优势值，失败的得到负值。一次尝试里，模型写出的计划和代码都用同一个值。相机画面和工具反馈供模型参考，掩码把这些位置的优势值置为 0。[论文 §3.3，式（3）](https://arxiv.org/pdf/2612.06021v3#page=5)

![Fast-RUA 在仿真中学习用积木补全算式，在真机上用笔写出答案](./assets/fast_rua_fig03_method.png)

图 3 左侧，机器人要用积木补全「9 − 2 = 7」。第 1 轮，教师模型测量数字 7 和空位的位置。第 3 轮，机械臂靠近后，教师模型又把变量 `seven` 交给测量工具来修正抓取位置。右侧换成白板和记号笔，机器人需要找到等号，确定落笔位置，写下答案 4。[论文原图](https://arxiv.org/pdf/2612.06021v3#page=4)

### 实验结果

**提前学会短回复，和训练时惩罚长回复，效果一样吗？** 两种做法都能把单轮推理时间压到约 1 秒，但训练时的差别很大。下表比较论文在 LIBERO 上报告的三种配置，GPU 小时只统计强化学习阶段。[图 5](https://arxiv.org/pdf/2612.06021v3#page=6) · [消融实验](https://arxiv.org/pdf/2612.06021v3#page=8)

| 训练方式 | 平均每条回复的词元数 | 收敛所需更新次数 | 约用 GPU 小时 |
|:---|---:|---:|---:|
| 配备工具后直接做 RL | 4,574 | 50 | 3,200 |
| 直接做 RL，回复超过 400 个词元后扣分 | 164 | 80 | 1,700 |
| Fast-RUA，先用简短示范做 SFT，再做 RL | 106 | 30 | 650 |

![LIBERO 训练成功率、回复长度、GPU 小时和单轮推理延迟的对比](./assets/fast_rua_fig05_efficiency.png)

图 5 中，浅蓝线和橙线的回复都很短。再看左边的训练曲线，橙线一开始就能完成约七成任务，30 次更新后达到 88.76% 的训练成功率。短回复让每次试做花的时间更少，先做 SFT 还让模型有了更好的起点。文中所说的约 1/30，是把 650 个 GPU 小时和原始 PEAR 的约 20,000 个 GPU 小时相比，未计入采集示范和 SFT 的开销。[论文 §4.2](https://arxiv.org/pdf/2612.06021v3#page=6)

- **换到没见过的仿真环境。** 在 RoboLab-120 上，带工具的基础模型成功率为 20.0%。两个后训练模型在相同的 120 个任务上配对测试，每个任务使用相同的两个随机种子。只做 SFT 时成功率为 42.1%，接着在 LIBERO 上做 RL 后为 50.8%，提高了 8.7 个百分点。[图 4 与测试设置](https://arxiv.org/pdf/2612.06021v3#page=6)
- **原来的读图能力保住了吗？** 作者另测了一个联合训练后的 SFT 模型。与基础模型相比，MMMU 准确率提高 0.08 个百分点，RealWorldQA 和 ERQA 分别下降 2.27 和 4.25 个百分点。论文没有给出去掉 VQA 的对照，无法单独算出联合训练保住了多少能力。[表 1 与评测说明](https://arxiv.org/pdf/2612.06021v3#page=8)
- **换到真实机械臂。** 五项任务各试 10 次，使用相同工具的基础模型成功 9 次，Fast-RUA 成功 35 次，成功率从 18% 提高到 70%。真机版没用真机训练数据，但在 SFT 时额外看过与实机配置相同的 RoboLab 仿真示范。白板解题和汉诺塔是另外两项演示，不计入这 50 次试验。[图 6](https://arxiv.org/pdf/2612.06021v3#page=7) · [表 2 与真机设置](https://arxiv.org/pdf/2612.06021v3#page=8)

论文里的「实时」指从提交当前观测到收到完整工具调用，用时不到 1 秒。把三个圆盘逐个夹起、对准细柱再放下，机器人完成七步汉诺塔仍用了约 3 分半钟。[延迟定义](https://arxiv.org/pdf/2612.06021v3#page=6) · [汉诺塔演示](https://arxiv.org/pdf/2612.06021v3#page=9)

## 思考和讨论

1. 首先，我们观察到，前沿模型往往要进行大量空间推理和计算，涉及相机内参、外参和几何关系等。这明显是从实验中观察得到的缺陷。一般读论文最多只能获得“大模型推理时间过长”的信息，这么具体的原因肯定是要做过相关实验并进行统计才可以得出的。
2. 接下来，我们对完成 SFT 的模型进行强化学习。工具框架和 SFT 为强化学习提供了良好的起点，简洁推理则显著加快了轨迹采样，使强化学习消耗的 GPU 小时数降至 PEAR 的约 1/30。这个很精彩，先使用SFT不仅做到了让模型的输出更简洁与快，更是加快了后续RL的训练速度。
3. SFT 能高效地教会模型结构化行为，却有死记硬背和遗忘的风险，在线强化学习则能改善分布外泛化能力（Chu 等，2025、Shenfeld 等，2026）。优势互补
