---
id: neso-reading
slug: neso-reading
title: "Neso 论文笔记"
description: "同样没把碗放到盘子上，抓空和抓住后滑落应该得一样的分吗？看 Neso 如何给中间步骤打分，何时让机器人再试一次，何时结束训练回合。"
type: paper
topics: [robotics, reinforcement-learning]
tags: [机器人操作, 视觉语言模型, 强化学习, 后训练]
visibility: published
author: Goongmly
date: "2026-12-18"
paper:
  comparison:
    task: "在成功轨迹很少时，从机器人操作的中间进展学习。"
    method: "用仿真状态计算阶段进度和净变化，长期停滞时提前结束回合，并把大模型的成功经验蒸馏给小模型。"
    datasets: "LIBERO-Spatial、LIBERO-PRO、RoboDojo 双臂拾取与 OpenARM 真机任务。"
    metrics: "各任务成功率。"
    findings: "LIBERO-Spatial 上 Neso-4B 与 27B 分别达到 71.6% 和 70.6%，RoboDojo 上则为 8.7% 和 60.0%。"
    limitations: "进度评分规则由人设计，真机仅报告 27B 的结果，40 次尝试成功 12 次。"
  readingStatus: tree
  title: "Neso: Unlocking Robot-Use Capability in LLMs Efficiently via Reinforcement Learning"
  authors: ["Kehan Li", "Kun Xiang", "Zesen Cheng", "Pengchong Qiao", "Minghao Zhu", "Bohan Hou", "Xin Li", "Minghua Zeng", "Siteng Huang", "Yaxi Zhao", "Xu Wang", "Siheng Li", "Chengju Liu", "Jianfei Yang", "Deli Zhao", "Mingxiu Chen"]
  venue: "arXiv 预印本"
  year: 2026
  paperUrl: "https://arxiv.org/pdf/2612.02557v1"
  arxivUrl: "https://arxiv.org/abs/2612.02557v1"
  codeUrl: "https://github.com/molinx-ai/Neso"
  analysisUrl: "https://alidocs.dingtalk.com/i/nodes/r1R7q3QmWeN6gxKmfaRK2GOzVxkXOEP2?utm_scene=person_space"
---

## 介绍

让机械臂从同一个位置出发，试八次把黑碗放到盘子上。有一次连碗都没碰到，有一次已经把碗举起来了，可八次都没把碗放好。如果只看最后的成败，八次全得零分。模型怎么知道下次该多试试哪种做法？

[PEAR](/notes/pear-reading/) 用仿真任务的成败训练大模型操控机器人。Neso 的训练方法 Neso-RL 利用仿真器记录的接触、距离和高度，给没做完的尝试也打分。这个区别在训练初期尤其重要。还没学过机器人操作的 Qwen3.8-27B 在 LIBERO-Spatial 上的成功率只有 0.2%。[论文引言](https://arxiv.org/pdf/2612.02557v1#page=3) · [表 1](https://arxiv.org/pdf/2612.02557v1#page=10)

论文由 MolinX 团队的 Kehan Li、Kun Xiang、Zesen Cheng 等 16 位作者完成。作者于 2026 年 12 月 1 日将 v1 版技术报告提交至 arXiv。[版本记录](https://arxiv.org/abs/2612.02557v1) · [项目主页](https://molinx.com/research/neso/)

## 论文内容

### 核心方法

**谁来决定下一步怎么动？** 每一轮，模型看任务指令、相机画面、机械臂状态和之前的操作记录，自己决定要再看一眼、移动夹爪，还是合上夹爪。基于 Codex CLI 的交互框架（Harness）负责调用工具，把执行后的画面和状态交回模型。这样，模型可以直接指定夹爪往哪移、转多少度，无需把抓取交给另一个动作策略。[附录 B，机器人交互接口](https://arxiv.org/pdf/2612.02557v1#page=25)

![Neso 的五个训练阶段、树形课程，以及碗滑落后重新抓取时的进度变化](./assets/neso_fig03_training.png)

图 3 左下角展示了树形课程。作者把放碗任务拆成「抓起碗」和「把手里的碗放好」。每种初始摆法试八次，至少成功三次才算过关。两个子任务各有至少两种摆法过关后，完整任务才加入训练，子任务还会继续练一段时间。右下角是同一次尝试中进度的变化。[论文原图](https://arxiv.org/pdf/2612.02557v1#page=5) · [课程设计](https://arxiv.org/pdf/2612.02557v1#page=7) · [过关条件](https://arxiv.org/pdf/2612.02557v1#page=31)

#### 碗掉了，这一步怎么算分？

训练时，作者给接近、抓取、举起、放置分别分配 20%、20%、20%、40% 的权重。仿真器根据物理状态自动算分。比如判定举起时，要确认夹爪还抓着碗、碗升高超过规定的高度（通常为 5 厘米），并且已经离开支撑面。这些评分条件由人设计，同类任务可以复用。模型看不到评分用的仿真器内部状态。[附录 C.2](https://arxiv.org/pdf/2612.02557v1#page=30) · [任务规则](https://github.com/molinx-ai/Neso/blob/d0c7587bb7fcb87f35763e71c6cdf234fdb729c6/neso/environments/tasks/libero/common.py#L131-L162)

前两个训练阶段，每轮的即时奖励取进度变化量的一半。任务成功时，最后一轮再加 1 分。**从某一轮开始，把这一轮和之后的即时奖励一直加到回合结束，就得到这一轮的累计回报。** 中间的进度增减会互相抵消，所以式（2）和式（3）可以合写成

$$
G_t = \sum_{u=t}^{T} r_u = 0.5\,(p_T-p_{t-1})+z
$$

这里的 $p_{t-1}$ 是这一步开始前的进度，$p_T$ 是结束时的进度。成功时 $z=1$，失败时 $z=0$。整条轨迹另有一项效率奖励，成功且用时短才有加分，这一项不计入上面的逐轮回报。[论文式（1）至（4）](https://arxiv.org/pdf/2612.02557v1#page=6) · [表 9](https://arxiv.org/pdf/2612.02557v1#page=31)

拿图 3 右下角的数字算一遍。碗滑落时，进度从 45% 降到 20%，这一步得 −0.125 分。重新抓住后，进度回到 50%，得 0.15 分。假设回合到这里就结束，碗还没放好，那么从滑落那一步算起，累计回报仍有 0.025 分。两步合计只奖励了净增加的 5 个百分点。要是重新抓住后进度恰好回到 45%，这一掉一抓就得零分。

这也解释了为什么**累计回报为正，仍可能包含一次失误**。训练时，作者把同一组八条轨迹的所有决策轮次放在一起，对逐轮回报做标准化，再加上整条轨迹在组内的标准化得分。两项相加才决定训练时鼓励还是抑制这一轮的推理和工具调用。到了第三阶段，训练只用整条轨迹的相对得分，其中的进度项改取全程最高值。[逐轮优势](https://arxiv.org/pdf/2612.02557v1#page=6) · [训练阶段](https://arxiv.org/pdf/2612.02557v1#page=9)

#### 反复抓空，谁来决定停下来？

一次抓空之后，模型可以根据新画面和夹爪开度调整下一次抓取。论文图 12 里，Neso-27B 发现夹爪合到底却没拿起数字牌，第二次夹住后，又把牌提起来检查。工具返回的 `task_success=false` 只表示整个任务还没完成。即使刚才成功抓住了牌，只要还没摆好，这个值也可以是 `false`。[图 12](https://arxiv.org/pdf/2612.02557v1#page=35) · [工具返回值定义](https://github.com/molinx-ai/Neso/blob/d0c7587bb7fcb87f35763e71c6cdf234fdb729c6/neso/environments/mcp/schemas.py#L54-L73)

训练时，系统还要决定这次尝试值得继续多久。表 10 把两件容易混在一起的事分开了。[表 10](https://arxiv.org/pdf/2612.02557v1#page=31) · [第 2.3 节](https://arxiv.org/pdf/2612.02557v1#page=8)

- **历史太长，怎么继续？** 三个阶段的上下文窗口都是 65,536 个词元。第一阶段允许把旧记录压缩成摘要，机械臂留在原处继续操作。第二阶段起关闭压缩。
- **一直没有进展，还要继续吗？** 第二阶段起，连续 20 个决策轮次没能刷新历史最高进度，训练系统就结束这次尝试。比如最高到过 45%，后来一直在 20% 和 45% 之间反复，重新回到 45% 也不会让计数清零。

压缩历史能腾出空间，让机器人接着试。早停直接省下后面的仿真和推理开销。至于没有仿真器进度分时，模型自己能多可靠地决定何时放弃重试，论文没有单独测。

#### 4B 模型是怎么来的？

图 3 上方的前三个阶段从 Qwen3.8-27B 出发，靠仿真强化学习得到 Neso-27B。作者从训练过程中筛出约 1.8 万条成功轨迹，让 Qwen3.5-4B 学习大模型当时的推理和工具调用。完成监督微调后，小模型再到仿真里自己练习，得到可以独立运行的 Neso-4B。[第 2.4 节](https://arxiv.org/pdf/2612.02557v1#page=9) · [Neso-18K 数据集](https://huggingface.co/datasets/molinx-ai/Neso-18K)

### 实验结果

![图 8 对比相同训练算力下 Neso-27B、DAPO 和 GRPO 的训练成功率与累计有效轨迹数](./assets/neso_fig08_efficiency.png)

图 8 右图的深蓝线统计能给训练提供非零信号的轨迹，浅蓝线只统计完成任务的轨迹。训练早期，深蓝线就和浅蓝线拉开了距离。回到开头的八次尝试，即使全都失败，只要得分有差别，模型仍有机会学到东西。图中比较的是整套训练方法，无法单独算出进度奖励或早停各贡献了多少。[图 8 与训练效率分析](https://arxiv.org/pdf/2612.02557v1#page=15)

**4B 已经赶上 27B 了吗？** 下表比较任务成功率。前两列是单臂仿真，最后一列换成了训练时没见过的双臂机器人和仿真环境。[表 1](https://arxiv.org/pdf/2612.02557v1#page=10) · [表 2](https://arxiv.org/pdf/2612.02557v1#page=11)

| 模型 | LIBERO-Spatial | LIBERO-PRO 的 Spatial 子集 | RoboDojo 通用拾取 |
|:---|---:|---:|---:|
| Qwen3.5-4B | 0.0% | 0.0% | 0.0% |
| Neso-4B | 71.6% | 59.2% | 8.7% |
| Qwen3.8-27B | 0.2% | 0.2% | 26.7% |
| Neso-27B | 70.6% | 68.2% | 60.0% |

在熟悉的抓碗任务上，4B 还高出 1 个百分点。换到双臂拾取，两个模型就差了 51.3 个百分点。只看第一列，很容易高估小模型从大模型那里学到了多少迁移能力。

到了 OpenARM 真机上，作者让 Neso-27B 叠碗、举起红锅、把橙子放进已有橙子的碗里，以及在碗和笔筒之间选择合适的容器。每项试 10 次，分别成功 5、2、3、2 次，合计 12/40。论文没有报告 4B 在这组真机任务上的成绩。[表 3](https://arxiv.org/pdf/2612.02557v1#page=12)

## 思考和讨论

1. 这篇论文提出的三个困境比较有意思：外部动作策略限制执行、几乎没有成功样本、长时间停滞。其中，“长时间停滞”说的是“反复抓空的尝试占用模拟器和显存”，我感觉这个挺有意思的。但其实就是context、memory的管理？
