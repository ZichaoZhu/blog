---
id: robosimstudio-reading
slug: robosimstudio-reading
title: "RoboSimStudio 论文笔记"
description: "以双臂擦拭为例，梳理 RoboSimStudio 怎样从真实视频搭建可试演的仿真，以及真机失败怎样暴露仿真里的假设。"
type: paper
topics: [robotics]
tags: [机器人操作, Real2Sim, 物理仿真, GaP]
visibility: published
author: Goongmly
date: "2026-12-03"
paper:
  comparison:
    task: "用真实视频构建可试演的机器人操作仿真，并依靠真机回放修正场景假设。"
    method: "编程智能体建模，GaP 跨布局与材料参数调试策略，再根据真机失败视频修改约束。"
    datasets: "18 个接触操作场景的演示，以及双臂擦拭任务的 30 种布局。"
    metrics: "建模耗时、仿真擦拭面积占比。"
    findings: "仿真反馈迭代 14 轮后，擦拭面积占比从 0% 提高到 100%。真机回放揭示了固定支架假设的问题。"
    limitations: "仿真到真机只试了擦拭任务，仿真与实物的一致性主要靠定性观察。"
  title: "RoboSimStudio: An Interactive Toolkit for Human and Agent Rapid Real2Sim of Robot Manipulation Tasks"
  authors: ["Kaiyuan Chen", "Shuangyu Xie", "Uksang Yoo", "Xinyue Zhu", "Cael Magner", "Alvin Zhu", "Daehwa Kim", "Eric Heiden", "Erwin Coumans", "Miles Macklin", "Spencer Huang", "Ken Goldberg"]
  venue: "arXiv 预印本 · CoRL 2026 Late-Breaking Results"
  year: 2026
  paperUrl: "https://arxiv.org/html/2610.18835v2"
  arxivUrl: "https://arxiv.org/abs/2610.18835v2"
  codeUrl: "https://github.com/robosimstudio/robosimstudio"
  analysisUrl: "https://alidocs.dingtalk.com/i/nodes/Qnp9zOoBVBL6OwrMSl1g6O7381DK0g6l?utm_scene=person_space"
---

## 介绍

RoboSimStudio 由 Kaiyuan Chen、Shuangyu Xie、Uksang Yoo（共同一作）等人提出，作者来自加州大学伯克利分校和 NVIDIA。论文于 2026 年 10 月 13 日首次公开（UTC），在 CoRL 2026 Late-Breaking Results 展示。这篇笔记基于 10 月 14 日修订的 v2。[arXiv 版本记录](https://arxiv.org/abs/2610.18835) · [项目主页](https://robosimstudio.github.io/) · [BAIR 会议日程](https://bair.berkeley.edu/blog/2026/11/09/bair-at-corl-2026/)

让机器人在仿真里练擦拭，场景看起来像只是第一步。海绵压下去变形多少、会不会带着支架移动，都会改变策略在真机上的表现。RoboSimStudio 研究的是，怎样把这些建模选择做成可编辑、可试验的设置，让人或编程智能体把一个真实任务做成可供机器人练习的仿真。[论文 §1](https://arxiv.org/html/2610.18835v2#S1)

## 论文内容

### 核心方法

1. **让不同物体用适合的物理模型。** RoboSimStudio 基于 Newton 搭建场景，可组合内部求解器和外部物理引擎。例如在擦拭场景中，用 MuJoCo-Warp 处理机械臂与刚体，用 SuperDex 的有限元模型描述海绵变形。两个引擎交换位姿、接触力和力矩，使海绵与刚体能相互作用。求解器、接触模型和材料参数都能编辑。[论文 §3、§4.3](https://arxiv.org/html/2610.18835v2#S3)
2. **让人和智能体都能根据执行结果改场景。** 人可以在 Viser 界面里看场景并调整参数，也能用 Gello 遥操作装置感受仿真里的接触。编程智能体接收带空间关系和时间顺序的执行反馈，检查物体状态、接触和动作结果，再修改场景配置或物理参数并试跑。[论文 §3、§4.2](https://arxiv.org/html/2610.18835v2#S4.SS2)
3. **把仿真和策略的两次修改接起来。** 先用真实观察搭出场景，再让 GaP 在不同布局和材料参数下根据失败改策略。部署后，真机回放也能用于发现仿真里的错误假设。擦拭实验中，一次回放就指出支架在仿真里应该允许移动。[论文 §4.3](https://arxiv.org/html/2610.18835v2#S4.SS3)

![RoboSimStudio 的双臂擦拭流程，从手机视频、仿真建模和 GaP 试演到真机失败后的场景修订](./assets/robosimstudio_fig07_real2sim2real.png)

图 7。机器人一条手臂扶住长条，另一条手臂用海绵擦除标记。图中右下展示反馈怎样返回仿真：支架在真机上被推移，修改物理约束后，仿真也能出现支架移动和长条倾倒。[论文原图，CC BY 4.0](https://arxiv.org/pdf/2610.18835v2#page=8)

### 实验结果

- **人辅助的仿真构建。** 论文展示了 18 个接触较多的操作场景，覆盖刚体、关节机构、线缆、布料和软体。可视化用来看运动与形变是否合理，力反馈遥操作用于感受接触。这些是工具能力的演示。[论文 §4.1–4.2](https://arxiv.org/html/2610.18835v2#S4)
- **从手机视频搭到可执行的仿真。** 两个编程智能体分别从未提供 CAD 和标定相机的手机视频搭出多物理仿真，约各用一小时，其中一个在 56 分钟内做出并验证了一次模拟擦拭。作者改变海绵刚度，并生成 30 种空间布局。使用仿真反馈迭代 14 轮后，GaP 报告的仿真擦拭面积比例由 0% 提高到 100%。随后，改好的策略在真机上完成了擦拭。[论文 §4.3](https://arxiv.org/html/2610.18835v2#S4.SS3)
- **真机失败暴露仿真假设。** 一次真机执行把支架推偏，海绵随即失去接触。智能体拿到失败视频和描述后，将支架的固定约束改成可移动的刚体。修订后的仿真能出现类似的位移和倾倒。该案例报告的是场景修订后在仿真中复现失效现象。[论文 §4.3、图 7](https://arxiv.org/html/2610.18835v2#S4.SS3)

论文的 sim-to-real 试验覆盖一项擦拭任务，仿真与真机的吻合主要靠定性观察。作者把跨任务量化仿真准确性、接触力、物体轨迹、建模时间和真机成功率留给后续工作。[论文 §5](https://arxiv.org/html/2610.18835v2#S5)
