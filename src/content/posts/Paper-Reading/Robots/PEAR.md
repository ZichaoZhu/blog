---
id: pear-reading
slug: pear-reading
title: "PEAR 论文笔记"
description: "梳理 PEAR 如何用仿真强化学习训练机器人使用智能体，以及多轮视觉上下文给实际执行带来的限制。"
type: paper
topics: [robotics, reinforcement-learning]
tags: [机器人操作, 强化学习, 后训练, 上下文管理]
visibility: published
author: Goongmly
date: "2026-11-24"
paper:
  comparison:
    task: "让视觉语言模型通过多轮交互直接操控机械臂。"
    method: "模型逐轮给出位姿增量和夹爪指令。用整回合成败做组内强化学习，逐步引入长程与双臂任务。"
    datasets: "LIBERO、LIBERO-Pro、RoboDojo 和双臂 YAM 真机。"
    metrics: "任务成功率、上下文耗尽导致的失败回合数。"
    findings: "LIBERO 的 2,000 回合中，成功率从 1.6% 提高到 74.4%。加入 RoboDojo 训练的最终模型在真机上成功 18/30 次。"
    limitations: "完整 RoboDojo 测试中，540 个回合有 370 个耗尽 256k 上下文。真机只覆盖一个本体和两类任务。"
  title: "Training Reasoning Models in Simulation to Natively Use Real Robots"
  authors: ["Jiaming Tang", "Zhuoyang Zhang", "Junxian Guo", "Fangzhou Zhao", "Yilong Zhao", "Zekai Li", "Xingyang Li", "Yuyang Zhao", "Song Bian", "Zhijian Liu", "Song Han"]
  venue: "arXiv 预印本"
  year: 2026
  paperUrl: "https://arxiv.org/html/2611.18562v2"
  arxivUrl: "https://arxiv.org/abs/2611.18562v2"
  codeUrl: "https://github.com/mit-han-lab/pear"
  analysisUrl: "https://alidocs.dingtalk.com/i/nodes/qnYMoO1rWxNv9LRXfRQL6xpaJ47Z3je9?utm_scene=person_space"
---

## 介绍

PEAR 由 Jiaming Tang、Zhuoyang Zhang、Junxian Guo（共同一作）等人提出，作者来自 MIT、加州大学伯克利分校、加州大学圣迭戈分校、NVIDIA 和 Inco AI。论文的 arXiv v1 提交于 2026 年 11 月 13 日。这篇笔记基于 11 月 20 日的 v2 预印本。[论文](https://arxiv.org/abs/2611.18562v2) · [项目主页](https://mit-han-lab.github.io/pear-blog/)

PEAR 是一套面向机器人智能体的后训练系统。作者从已有的 Qwen3.8-27B 推理模型出发，用仿真任务的成败更新模型权重，希望让同一个模型学会看相机画面、决定下一步动作，并在新任务和真机上继续使用这些能力。整个训练过程使用仿真，没有用人类操作示范。[论文 §1、§3](https://arxiv.org/html/2611.18562v2#S3)

## 论文内容

### 核心方法

1. **像使用电脑一样逐轮操作。** 电脑智能体先看截图，再输出点击或按键。PEAR 的模型则直接接收相机画面和机械臂状态，结合任务指令和先前交互，输出末端执行器的位姿增量及夹爪指令。系统提示词交代机器人、坐标系和动作 JSON 格式，逆运动学和底层控制器负责执行。动作结束后，新图像和新状态进入下一轮。同一个接口用于仿真和真机。[论文 §3.1、图 2](https://arxiv.org/pdf/2611.18562v2#page=3) · [仿真交互循环](https://github.com/mit-han-lab/pear/blob/fc504883a58c78e8e78bf12bbd0f548913292b1b/pear/agent_loop/agent_loop.py#L156-L172)
2. **用整回合的成败更新模型。** 对同一个任务、同一个初始状态采样多条轨迹，成功记 1，失败记 0。作者用组内奖励计算每条轨迹的优势，再给该回合生成的推理和动作 token 同一个训练权重。一组如果全败或全成，优势就是零。采样和更新并行时，生成轨迹的策略会落后一到两个版本，作者用得分中心化校正这部分偏差。[论文 §3.2，公式（1）和（2）](https://arxiv.org/pdf/2611.18562v2#page=5)
3. **从偶尔能成功的任务开始。** 先训练 LIBERO 的 Goal、Spatial 和 Object，让模型有机会从成功回合里学到操作能力。第 149 步加入 LIBERO-Long，最后在 RoboDojo 的双臂抓取和方块对齐任务上继续训练。前一阶段积累的能力可以迁移到后面的任务，使难任务也能产生可用的成功轨迹。[论文 §3.3、§4.3](https://arxiv.org/html/2611.18562v2#S4.SS3)

![计算机使用和机器人使用的单轮交互对比](./assets/pear_fig02_interaction.png)

图 2。上半部分由操作系统执行点击，下半部分由机械臂控制器执行位姿指令。两边都把每一轮加进当前任务的上下文。[论文原图](https://arxiv.org/pdf/2611.18562v2#page=3)

### 实验结果

机器人实验用完成任务的回合比例衡量成功率。LIBERO 上的成绩来自只在 LIBERO 训练的检查点，真机试验另外比较了加入 RoboDojo 训练后的最终模型。[论文 §4](https://arxiv.org/html/2611.18562v2#S4)

- **能不能学会仿真操作？** LIBERO 的 2,000 个评测回合中，成功率从基座模型的 1.6% 升至 74.4%。熟悉场景里的任务换掉之后，LIBERO-Pro 上的成功率为 57.4%，示范微调的 $\pi_{0.5}$ 为 0.75%。 $\pi_{0.5}$ 在原版 LIBERO 上更强，两者的相对表现取决于评测条件。[论文 §4.1–4.2](https://arxiv.org/pdf/2611.18562v2#page=6)
- **能不能迁移到长程任务？** LIBERO-Long 的基座成功率为 0.4%。在另外三个子集训练后、加入 Long 之前，成功率已达 39.0%，这是零样本迁移的结果。加入 Long 继续训练后才升到 53.2%。[论文 §4.3、图 5](https://arxiv.org/html/2611.18562v2#S4.SS3)
- **真机上能做成多少？** 在未参与训练的双臂 YAM 上，每个模型分别做 30 次试验，覆盖抓取和方块对齐。基座、LIBERO-only 和最终模型依次成功 0、7、18 次。最终模型已经在仿真中练过同类任务，这组结果衡量的是这些任务向新本体和真机的迁移。[论文 §4.4、附录 G](https://arxiv.org/html/2611.18562v2#A7)
- **通用能力保留了多少？** 基座与最终模型回答同一批数学、编程、视觉等题目。九项基准的均分变化为 −0.15 分，各项差值的配对 95% 区间均跨过零。这些题目上没有测出明确的升降。[论文图 8、表 6](https://arxiv.org/pdf/2611.18562v2#page=18)

![PEAR 在未见长程任务、新仿真机器人和新基准上的迁移结果](./assets/pear_fig05_transfer.png)

图 5。左图显示 LIBERO-Long 加入训练前后的差别，中图显示从 LIBERO 迁移到双臂 ARX，右图是 RoboLab-120 的零样本评测。左图的 53.2% 对应继续训练后的成绩。[论文原图](https://arxiv.org/pdf/2611.18562v2#page=6)

评测范围也很重要。训练只覆盖两个仿真环境，真机定量测试只用了一个本体和两类任务。跑完整 RoboDojo 时，最终模型有 370/540 个回合因为用完 256k 上下文而失败。两项练过的任务做得好，离能连续处理更长、更复杂的操作还有距离。[论文 §5、附录 E](https://arxiv.org/html/2611.18562v2#A5)

## 思考和讨论

1. 后训练引擎里的“后训练”，指在基础模型训练完成后，再训练它掌握特定能力。
2. 强化学习让模型通过尝试和结果反馈来学习。
   1. 任务太难时，策略可能一直做不成。在 PEAR 里，如果一组尝试都失败，每次奖励都是 0，组内优势也都是 0。这组数据提供不了训练信号，下一次尝试可能还是失败。[PEAR §3.2–3.3](https://arxiv.org/pdf/2611.18562v2#page=5)
3. “对应前沿模型学习计算机使用的方式”指作者借鉴了计算机使用智能体的交互和训练思路。比如，模型要保存一个文件，就先看截图，再决定点哪里。[PEAR 图 2](https://arxiv.org/pdf/2611.18562v2#page=3)
4. 机器人智能体（AR）的上下文管理可能和通用 Agent 有所不同。
   1. 已有工作
      1. RobotUse 按子目标切分任务。子 Agent 保留局部的详细交互，完成后把进度和结果交给主 Agent。感觉和 GaP 的任务分工挺像，不过我在 GaP 里没看到专门讨论上下文管理的部分。[RobotUse §5.3](https://arxiv.org/html/2610.04929v1) · [GaP §4](https://arxiv.org/html/2607.05369v3#S4)
      2. ORA 保留近期原图和执行结果，把旧图换成可重新打开的引用，对已完成的阶段做摘要。我觉得这就是在压缩历史。[ORA 的上下文管理](https://haoailab.com/blogs/ora/)
      3. uni-robot-agent 保留近期原图，把旧图批量换成文字占位符，超过预算后用类似 Codex 的方式压缩历史。我觉得这里用到了时间局部性，和缓存的思路有点像。[uni-robot-agent §2.5](https://arxiv.org/html/2611.01560v1)
      4. 2AM 让高层 Agent 保存历史，再把与当前子任务有关的信息转换成语言指令和空间提示，交给底层动作模型。我觉得这和第一项的上下文交接有点像。[2AM §4.2](https://arxiv.org/html/2609.11308v2)
   2. 和通用 Agent 有什么不同
      1. 任务进度
      2. 动作结果。“控制器到达目标位姿”和“夹爪抓住了杯子”是两个判断。
      3. 历史检索。通用 Agent 常按相关性检索，机器人还需要关注观测时间和动作顺序。两段经历可能拍的是同一张桌子，但物体状态和刚发生的动作不同。RoboMME-Interference 的一项仿真对照中，一种视觉记忆策略在加入 7 段无关经历后，成功率比只看相关经历时低约 26 个百分点。[RoboMME-Interference §5](https://arxiv.org/html/2606.22338v4#S5)
5. 我看完觉得这篇论文相当有意思。我看到不少工作通过 API 把大模型接到 harness 上来操作机器人，改的也主要是 harness。
   1. API 调用费用可能较高。
   2. 推理的等待时间可能较长。
   3. PEAR 提了一个新角度，我们可以直接训练上层模型本身。从这篇论文的实验看，RURL 在评测任务上有明显效果。[PEAR §4](https://arxiv.org/html/2611.18562v2#S4)
