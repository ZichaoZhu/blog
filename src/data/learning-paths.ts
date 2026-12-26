export interface LearningPath {
	id: string;
	title: string;
	description: string;
	steps: [slug: string, reason: string][];
}

export const learningPaths: LearningPath[] = [
	{
		id: "rewards",
		title: "机器人怎样知道自己做对了？",
		description:
			"从奖励和回报出发，对比从图像偏好中学习奖励与用势函数提供反馈。",
		steps: [
			[
				"reinforcement-learning-lec1-basic-concepts",
				"先用方格世界理解状态、动作和奖励。",
			],
			[
				"reinforcement-learning-lec2-bellman-equation",
				"把一步的奖励和后续的回报联系起来。",
			],
			["rl-vlm-f-reading", "比较两张图，怎样学出给单张图打分的奖励模型？"],
			["vlm-pbrs-reading", "同样是拉抽屉，怎样避免停在半路反复得分？"],
		],
	},
	{
		id: "motion",
		title: "从模仿动作到切换运动风格",
		description: "对比参考动作、判别器和多风格控制在运动学习里的作用。",
		steps: [
			[
				"reinforcement-learning-lec1-basic-concepts",
				"从策略的定义出发，想想怎样描述一个好动作。",
			],
			["deepmimic-reading", "用参考动作指导仿真角色完成技能。"],
			["amp-reading", "用判别器衡量动作是否自然。"],
			["multi-amp-reading", "让一个策略根据指令切换多种运动风格。"],
		],
	},
	{
		id: "geometry",
		title: "从图像到三维几何",
		description: "把三维视觉课上的几何概念带到论文和数据集验证中。",
		steps: [
			["deep-learning-computer-vision-lec15", "回顾三维结构的表示方式。"],
			["infinidepth-reading", "看深度估计如何恢复细节。"],
			["research-log-2026-07-07", "回到法线估计，哪些数据集假设还需要验证？"],
		],
	},
	{
		id: "distillation",
		title: "小模型怎样向大模型学习？",
		description: "从分类分数、概率和模型评价，读到知识蒸馏中的实验对照。",
		steps: [
			["deep-learning-computer-vision-lec2", "理解分类器怎样给不同类别打分。"],
			["machine-learning-lec3", "区分训练结果和泛化表现，确定比较标准。"],
			["knowledge-distillation", "用十组对照实验理解软标签能传递什么。"],
		],
	},
	{
		id: "vla",
		title: "从多模态模型到机器人操作",
		description: "沿着 π 系列阅读，从理解视觉和语言到根据经验改进行动。",
		steps: [
			["deep-learning-computer-vision-lec16", "回顾视觉与语言的联合建模。"],
			["pi-overview", "先看 π 系列的演进和阅读顺序。"],
			["pi0-reading", "理解如何从观测和指令生成动作。"],
			["pi05-reading", "关注陌生环境中的泛化。"],
			["pistar06-reading", "追踪真实执行经验怎样参与学习。"],
		],
	},
];
