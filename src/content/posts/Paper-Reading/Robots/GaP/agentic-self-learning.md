---
id: agentic-robotics-reading
slug: agentic-robotics-reading
title: "agentic-self-learning 自学习论文笔记"
description: "这篇研究比较了模型、技能、反馈和课程。我最想复现的是让策略在同一回合中按需切换 RGB-D 与仿真真值。"
type: paper
topics: [robotics]
tags: [机器人操作, 自学习, GaP, 课程学习]
visibility: published
author: Goongmly
date: "2026-11-23"
paper:
  comparison:
    task: "比较技能、反馈粒度与训练课程怎样影响机器人策略的自我改进。"
    method: "编码智能体读取执行反馈，反复修改参数、脚本和策略图，并比较不同的感知课程。"
    datasets: "VABAR 的 5 个接触任务。课程实验还用到 MimicGen 的 4 个多阶段任务。"
    metrics: "留出布局上的按对象成功率。"
    findings: "挂扳手时，按技能反馈的成功率为 90%，按回合反馈为 7%。装针筒时两种反馈的优劣反过来。"
    limitations: "先学仿真真值再切换到 RGB-D 的收益依任务而变。"
  title: "A Controlled Study of Models, Skills, Feedback, and Curriculum in Agentic Robotics"
  authors: ["Kaiyuan Chen", "Xinyue Zhu", "Shuangyu Xie", "Uksang Yoo", "Thi Thu Phuong Luong", "Marcus Gualtieri", "Christian Juette", "Liu Ren", "Spencer Huang", "Ken Goldberg"]
  venue: "arXiv 预印本"
  year: 2026
  paperUrl: "https://arxiv.org/html/2611.09030v1"
  arxivUrl: "https://arxiv.org/abs/2611.09030v1"
  codeUrl: "https://github.com/graph-robots/agentic-self-learning"
  analysisUrl: "https://alidocs.dingtalk.com/i/nodes/YMyQA2dXW7Ln4PQESdMXQXx9VzlwrZgb?utm_scene=person_space"
---

## 介绍

作者来自加州大学伯克利分校、Bosch 和 NVIDIA，Kaiyuan Chen 和 Xinyue Zhu 是共同一作。我读的是 2026 年 11 月 6 日首次公开的 arXiv v1 预印本。[论文](https://arxiv.org/abs/2611.09030v1) · [项目主页](https://graph-robots.github.io/agentic-self-learning/)

编码智能体能写程序控制机器人。如果程序跑起来却没把任务做成，智能体能不能从物理交互中找出该改哪一步？比如扳手没挂上，看起来是夹爪最后没够到挂钩，问题却可能出在更早的扳手环定位上。作者沿用 GaP 的策略图框架，在仿真中分别考察模型、技能先验、反馈结构和学习课程的影响。[论文 §1–4](https://arxiv.org/html/2611.09030v1#S1)

## 论文内容

### 核心方法

1. **写策略。** 编码智能体根据任务指令、可用工具和技能库，写出一张可执行的 GaP 图。节点调用工具或脚本，边规定结果传到哪里、下一步走哪个分支。比如定位得到的扳手环位姿会传给运动规划节点。
2. **跑仿真。** 把策略放到训练布局里跑，实验框架根据实际执行结果评分，再把状态、物体关系和执行记录整理成反馈。时间上可以按回合、运动或策略技能报告，空间上可以用世界坐标、物体坐标或功能部件描述同一场景。
3. **改代码。** 下一轮编码智能体读训练反馈和修改历史，再调参数、重写脚本或重接策略图。主实验通常在验证集上选策略，然后报告它在未见布局上的成功率。[论文 §3](https://arxiv.org/html/2611.09030v1#S3) · [附录 C](https://arxiv.org/pdf/2611.09030v1#page=22)

![编码智能体生成、试演和修改策略的闭环](./assets/agentic_robotics_fig02_overview.png)

图 2。图中央是写策略、跑仿真、收反馈和改代码的过程。上方的模型、技能、反馈和课程是实验分别调整的四个因素。[原图，CC BY 4.0](https://arxiv.org/pdf/2611.09030v1#page=2)

### 实验结果

主实验选了 VABAR 中五个涉及较多物理接触的任务，主要指标是留出布局上的按对象成功率。课程实验用了其中三个 VABAR 任务，以及 MimicGen 的四个多阶段任务及其 D1 布局。MimicGen 最初用于从少量人类示范生成模仿学习数据。[本文 §4、附录 J](https://arxiv.org/pdf/2611.09030v1#page=4) · [MimicGen](https://arxiv.org/abs/2310.17596)

- **初始成绩相同，改进幅度可以差很多。** Opus 5 xhigh 和 Sonnet 5 的零样本总体成功率都是 45%，两轮反馈后分别达到 74% 和 46%。作者把初始策略的代码逐行和技能库比对，发现各模型复用和扩展同一套技能的方式有差异（图 5）。[表 1、图 5](https://arxiv.org/pdf/2611.09030v1#page=5)
- **按策略步骤记反馈，有时比把日志记得更密更有用。** 挂扳手的对照实验从同一初始策略开始，按回合、按运动、按技能反馈的留出成功率分别为 7%、45% 和 90%。按技能的报告能看到早期感知步骤返回了什么。装针筒时，从终态就能看到针筒横在盒口。这个任务按回合反馈的成功率是 90%，按技能是 50%。空间反馈也做了对照。用世界坐标、用物体坐标、再加上功能部件标注，三种条件下的总体成功率分别是 30%、40% 和 52%。[表 2、图 6](https://arxiv.org/pdf/2611.09030v1#page=6) · [表 3](https://arxiv.org/pdf/2611.09030v1#page=7)
- **先用特权几何，效果要看任务。** 课程组先用仿真真值学习，再把策略改成只用 RGB-D，继续学习。对照组全程用 RGB-D。按最后三轮的平均留出成功率看，Threading 是 86% 对 2%，Kitchen 是 33% 对 62%。Threading 的结果表明，特权阶段可能学到换成视觉还能用的操作流程。Kitchen 的失败案例里，策略一直沿用抓住窄凸片的办法，这个抓法太依赖定位精度。[表 4](https://arxiv.org/pdf/2611.09030v1#page=8) · [附录 J.2](https://arxiv.org/pdf/2611.09030v1#page=49)

![特权到感知课程与仅感知对照的成功率和阶段奖励](./assets/agentic_robotics_fig10_curriculum.png)

图 10。每列是一个任务，上排是留出成功率，下排是阶段奖励。虚线标着课程组切到 RGB-D 的时点，往后看，各任务的走势不一样。[原图，CC BY 4.0](https://arxiv.org/pdf/2611.09030v1#page=9)

## 思考和讨论

1. Across these studies, we find that self-learning is limited less by the availability of useful information than by the agent’s ability to turn the information into effective policy updates. More execution feedback is not necessarily more useful: feedback is most effective when aligned with semantically meaningful policy decisions rather than reported at the finest temporal resolution（在这些实验中，自学习更多受限于智能体能否把信息转化为有效的策略更新。执行反馈量增加未必有益。反馈与具有实际语义的策略决策对齐时最有效）：“自进化”的重点在于“反馈的对齐”而不是“反馈的数量”，符合“质大于量”的思想。
2. Our results further suggest that progress in agentic robot self-learning comes from the better structures of skills, feedback, and state representations and the learned physical reasoning ability from the underlying models（智能体机器人自学习的进展有赖于更合理的技能与反馈结构、更合适的状态表示，以及底层模型习得的物理推理能力）
3. **Automatic curriculum（自动课程）**：系统根据学习进度，决定智能体下一步练什么。[Voyager](https://github.com/MineDojo/Voyager)工作有提到过这个概念。
4. VABAR 是 UC Berkeley 等团队提出的 benchmark，任务在 RoboSimStudio 上运行，用到 Newton 物理引擎。我们可以尝试接入。
5. 技能先验的不同形式会影响 AR 系统，比如仅工具、技能文档（技能可调用）和技能源码，值得关注。
6. 按有明确语义的策略技能来报告反馈，可能比一味提高时间分辨率更有用。
7. 论文用的是 privileged-to-perception curriculum（the agent first learns with privileged simulation states with exact simulator geometry and is then transferred to non-privileged simulation states such as RGB-D perception），前半段用仿真真值，后半段用 RGB-D 感知。这不一定让策略更好。有些任务切到 RGB-D 后还沿用前半段学到的结构，后半段改动不大。
   1. 这种现象在 GaP 里出现了，换成 CaP 呢？
   2. 如果把两个阶段的顺序反过来呢？或者让机器人策略在同一个仿真回合里自己决定什么时候用特权信息、什么时候用 RGB-D，会不会效果更好，甚至解决上面的问题？后续复现时想做实验看看。
