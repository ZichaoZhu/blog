---
id: cap-reading
slug: cap-reading
title: "CaP 论文笔记"
description: "用叠积木和移动红积木的例子，解释 CaP 怎样把一句话变成可以看现场、做判断的机器人程序。"
type: paper
topics: [robotics]
tags: [机器人操作, 代码生成, 语言模型]
visibility: published
author: Goongmly
paper:
  comparison:
    task: "把自然语言指令变成能根据现场情况执行的机器人程序。"
    method: "用提示分层生成代码，递归补全未定义函数，调用感知与控制接口。"
    datasets: "RoboCodeGen 的 37 道题、HumanEval 和桌面摆积木仿真。"
    metrics: "编程题通过率、机器人任务成功率。"
    findings: "分层生成让 Codex 在 RoboCodeGen 上的通过率从 81% 升到 95%。未见指令和属性的多步任务成功率为 80%。"
    limitations: "能力受感知和现有接口约束，机械臂绘图等真机示例仅做定性展示。"
  title: "Code as Policies: Language Model Programs for Embodied Control"
  authors: ["Jacky Liang", "Wenlong Huang", "Fei Xia", "Peng Xu", "Karol Hausman", "Brian Ichter", "Pete Florence", "Andy Zeng"]
  venue: ICRA
  year: 2023
  paperUrl: "https://arxiv.org/pdf/2209.07753v4"
  arxivUrl: "https://arxiv.org/abs/2209.07753"
  doiUrl: "https://doi.org/10.1109/ICRA48891.2023.10160591"
  codeUrl: "https://github.com/google-research/google-research/tree/master/code_as_policies"
---

## 介绍

CaP 由 Jacky Liang、Wenlong Huang 等人提出，作者来自 Google 的机器人团队。论文于 2022 年 9 月 16 日首次公开，发表于 ICRA 2023。这篇笔记基于 2023 年 5 月 25 日修订的 arXiv v4。 [arXiv 版本记录](https://arxiv.org/abs/2209.07753) · [会议论文](https://ieeexplore.ieee.org/document/10160591) · [项目主页](https://code-as-policies.github.io/)

「把苹果放到橙子上」和「看到橙子就放下苹果」听起来很像。前一句说的是放在哪里，后一句说的是什么时候放。CaP（Code as Policies，代码即策略）让语言模型把这类要求写进 Python 程序。程序运行时可以读取感知结果、判断条件，再调用机器人已有的动作接口。 [正文第 1 页](https://arxiv.org/pdf/2209.07753v4#page=1)

## 论文内容

### 论文解析树

解析树已整理，分享链接待补。

### 核心方法

1. 先写主流程。提示里给模型几组「指令和对应代码」，再告诉它有哪些接口可用。收到「把积木叠到空碗上」后，模型写出找空碗、找积木、按顺序叠放的程序。这段由语言模型生成、交给系统运行的代码叫 LMP（语言模型程序）。 [正文第 3 页](https://arxiv.org/pdf/2209.07753v4#page=3)
2. 再补没写的函数。主程序可以先调用 `stack_objs_in_order`，把叠放细节留给下一轮代码生成。系统发现这个函数还没有定义，就让专门的 LMP 补上函数体，逐块调用现成的抓放接口。新函数里如果又调用了一个缺失的函数，系统就用同样的办法继续补。这就是这里说的递归。 [正文第 3–4 页](https://arxiv.org/pdf/2209.07753v4#page=3)
3. 程序运行时可以重新看现场。比如「只要红积木在最左边，就把它往右移」。程序每移一次就调用 `parse_obj`，重新查哪块积木在最左边。如果查到的是蓝积木，循环就停。 [正文第 4 页](https://arxiv.org/pdf/2209.07753v4#page=4)

![CaP 根据叠积木指令生成策略代码，代码调用感知和控制接口并引用辅助函数](./assets/cap_fig01_overview.png)

图 1。先看左边的策略代码怎样找空碗，再看下方的辅助函数怎样把逐块叠放写成循环。 [论文原图，第 1 页](https://arxiv.org/pdf/2209.07753v4#page=1)

### 实验结果

- 拆开写代码有帮助。RoboCodeGen 用单元测试给 37 道机器人编程题判分。把平铺生成换成分层生成后，Codex davinci 的通过率从 81% 升到 95%。在通用编程基准 HumanEval 上，每题采样一个答案时，通过率从 34.9% 升到 39.8%。 [表 I 和表 II，第 5 页](https://arxiv.org/pdf/2209.07753v4#page=5)
- 遇到没见过的多步任务时，CaP 表现更好。桌面仿真让机器人按指令摆放积木，每项任务试 50 次。指令和属性都没见过时，CaP、自然语言规划器和 CLIPort 的多步任务成功率分别为 80%、64% 和 0%。在指令和属性都见过的空间几何任务中，CLIPort 为 97.33%，CaP 为 89.30%。 [表 III，第 6 页](https://arxiv.org/pdf/2209.07753v4#page=6)

作者也演示了机械臂绘图、桌面抓放和厨房移动操作。这三项是定性演示。实际能完成什么，还取决于机器人能看见什么、已有接口能做什么。 [正文第 5–6 页](https://arxiv.org/pdf/2209.07753v4#page=5)

## 思考和讨论

1. 方法的核心是通过提示进行分层代码生成，即递归定义尚未定义的函数。后续应该详细看“分层代码生成”和“递归定义”
