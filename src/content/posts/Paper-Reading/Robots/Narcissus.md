---
id: narcissus-reading
slug: narcissus-reading
title: "Narcissus 论文笔记"
description: "两套方案在仿真里都能摆好 35 张麻将牌，换到真机却连第一张都没摆好。Narcissus 怎样用真机记录修正仿真，再让机器人从失败中改进动作？"
type: paper
topics: [robotics]
tags: [机器人操作, 具身智能, 机器人仿真, 数字孪生, Sim-to-Real]
visibility: published
author: Goongmly
date: "2026-12-22"
paper:
  comparison:
    task: "让双臂机器人把麻将牌摆成指定图案，并把仿真中练好的动作迁移到真机。"
    method: "用视频搭建数字孪生，根据失败记录修改控制规则，再用真机回放校准仿真。"
    datasets: "120 张牌的仿真任务、双臂 YAM 的猫脸校准任务及 5 个新图案。"
    metrics: "最终摆对的目标格数，允许机器人自行纠错。"
    findings: "仿真中摆对的牌从 51 增至 120 张。真机连续完成 5 个新图案，共 99/99 个目标格。"
    limitations: "连续换图案只验证了 1 台 YAM，不能单独分离校准与自动恢复的作用。"
  readingStatus: tree
  title: "Narcissus: Any-Video, Any-Robot Real-to-Sim for Sim-to-Real Agent Evolution"
  authors: ["Jin Cao", "Wenkun He", "Shixun Huang", "Haonan Ge", "Yunze Liu", "Jing Wang", "Yunong Liu", "Peter Yichen Chen", "Zhen Dong", "Yuke Zhu", 'Linxi "Jim" Fan', "Song Han", "Han Cai"]
  venue: "arXiv 预印本"
  year: 2026
  paperUrl: "https://arxiv.org/pdf/2612.26114v1"
  arxivUrl: "https://arxiv.org/abs/2612.26114v1"
  codeUrl: "https://github.com/robota-ai/robota"
  analysisUrl: "https://alidocs.dingtalk.com/i/nodes/N7dx2rn0Jbg6vdGzHl9PP3QG8MGjLRb3?utm_scene=person_space"
---

## 介绍

让双臂机器人用 35 张麻将牌摆出一张猫脸，每张牌都要绿面朝上。RoboSimStudio 和 Real2Worlds2Real 两套方案在各自的仿真环境里都摆完了。换到同一台真机上，各试了三次，连第一张牌都没摆好。[表 4](https://arxiv.org/pdf/2612.26114v1#page=11)

问题出在哪儿？拿第二套方案来说，作者在仿真里用简化的外壳形状判断机械臂会不会撞到东西。仿真里能通过的地方，真机一启动就撞上了围挡的拐角。**仿真漏掉了这次碰撞，机器人练习时又怎么知道要绕开它？** [图 6](https://arxiv.org/pdf/2612.26114v1#page=11)

Narcissus 想让机器人在电脑里就能遇到真机上会碰到的麻烦。它先根据视频搭出一套能运行的虚拟工位，也就是数字孪生。机器人在里面反复练习，改好动作后再上真机。真机和仿真表现不一致的地方，又用来修正这个虚拟工位。

论文由 NVIDIA 的 Jin Cao、Wenkun He、Shixun Huang 等 13 位作者完成。作者于 2026 年 12 月 16 日提交 [arXiv 预印本 v1](https://arxiv.org/abs/2612.26114v1)，团队于 12 月 17 日[正式公开项目](https://github.com/robota-ai/robota#whats-new)。[项目主页与真机演示](https://jin-cao-tma.github.io/narcissus/)

## 论文内容

### 核心方法

**换一套设备，怎么搭出对应的仿真环境？** 作者给会写代码的智能体准备了操作手册、建模工具和一组自动检查。智能体把机械臂上已知长度的部件当作尺子，从普通视频里推算桌面的位置、相机的角度和物体的大小，再检查物体能否放稳、夹起、松开。比如抓牌时，夹爪要靠摩擦力把牌提起来。要是程序直接把牌粘在夹爪上，夹不稳的问题就看不出来了。[论文第 2 节](https://arxiv.org/pdf/2612.26114v1#page=4)

![图 2　上方是重建和检查工位的五个步骤，下方左侧是快速物理仿真，右侧是离线渲染。](./assets/narcissus_fig02_workflow.png)

[图 2](https://arxiv.org/pdf/2612.26114v1#page=4) 下方的两条路线共用同一个场景和同一段动作记录。左边用 MuJoCo 快速试动作，抓空了可以退回出错前，同时试几种改法。右边把存下来的动作重新渲染，对着实拍视频检查反光、阴影和运动模糊。这样每次试抓都不用等写实画面算完。[表 1](https://arxiv.org/pdf/2612.26114v1#page=5)

**一次失败，到底该改哪里？** 可以分两种情况看。

1. **同样的指令，真机和仿真做出来不一样，就先校准仿真。** 真机把一张牌移动了 11 厘米。把同一串指令交给虚拟机械臂，它却抓了个空，牌还在原地。作者用真机记录重新校准机械臂模型，再回放一次，仿真里的牌落在了距目标 4.1 毫米的地方。[表 3](https://arxiv.org/pdf/2612.26114v1#page=9)
2. **仿真能复现问题，就在里面改动作。** 比如夹爪合得太快会把牌弹走，控制程序就让夹爪慢慢合拢。牌翻倒了，机器人可以自己把它扶正再抓。仿真和真机共用这套程序，模型权重保持不变。[表 2](https://arxiv.org/pdf/2612.26114v1#page=6) · [自动恢复与真机校准](https://arxiv.org/pdf/2612.26114v1#page=7)

### 实验结果

**在仿真里，改动作能多摆对几张牌？** 用 120 张牌拼 NVIDIA 的眼睛标志时，最初的程序只摆对了 51 张。智能体看过失败记录后，加了一条规则，要求机械臂移动前先检查沿途有没有障碍物。摆对的牌一下子多了 41 张，达到 92 张。接下来，智能体又改了结束条件，教两只手臂互相让路、轻推边缘的牌来对齐，最后再检查整幅图案。加完这五条规则，机器人摆对了全部 120 张。[图 5a](https://arxiv.org/pdf/2612.26114v1#page=10)

**到了真机上，换个图案还要重新调吗？** 作者先用猫脸图案校准双臂机器人 YAM，随后固定仿真环境、控制程序、安全检查和自动恢复流程。从一桌散牌重新开始，机器人在一次复测中摆对了猫脸的全部 35 个位置。接着只换目标图案，让它在同一张桌上连续拼出五个没练过的新图案。[实验设置](https://arxiv.org/pdf/2612.26114v1#page=8)

![图 7　左上角是校准时用过的猫脸，其余五幅是机器人在同一张桌上依次拼出的新图案。](./assets/narcissus_fig07_transfer.png)

[图 7](https://arxiv.org/pdf/2612.26114v1#page=12) 里，左上角的猫脸用来校准，另外五幅才是新图案。这五幅图案合计 **99 个目标格，最后每格都放对了牌，绿面朝上**。中途没有触发安全停机，也没人帮忙重摆。这里的 99/99 看的是每幅图案完成时的桌面，机器人抓偏后自己纠正也算完成。

开头那两套方案没有用这台真机的记录做校准，也没有同样的自动恢复流程，所以这组对比只能说明整套方案的效果。论文还展示了 24 种机器人平台的仿真重建，但从仿真练习到真机连续换图案，作者只在这一台 YAM 上做了验证。[表 4](https://arxiv.org/pdf/2612.26114v1#page=11) · [实验范围](https://arxiv.org/pdf/2612.26114v1#page=7)
