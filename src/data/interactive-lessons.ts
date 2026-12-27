export const lessons = [
	{
		slug: "knowledge-distillation",
		anchor: "软标签比硬标签多提供了什么",
		kind: "temperature",
		title: "温度怎样改变软标签？",
		description: "从猫、狗和汽车的示例出发，拖动温度 T，观察 softmax 概率。",
	},
	{
		slug: "reinforcement-learning-lec4-value-and-policy-iteration",
		anchor: "value-iteration-algorithm",
		kind: "grid",
		title: "奖励能传多远？",
		description: "在九宫格中逐轮更新价值，看看哪一步能影响起点。",
	},
	{
		slug: "deep-learning-computer-vision-lec3",
		anchor: "梯度下降与-sgd",
		kind: "gradient",
		title: "学习率越大，收敛越快吗？",
		description: "沿抛物线做梯度下降，对比靠近最低点、来回振荡和发散。",
	},
	{
		slug: "deep-learning-computer-vision-lec5",
		anchor: "卷积层",
		kind: "convolution",
		title: "卷积核怎样找到边缘？",
		description: "选择输出位置，查看对应的输入窗口和滤波器计算结果。",
	},
	{
		slug: "deep-learning-computer-vision-lec8",
		anchor: "通用算子attention-layer",
		kind: "attention",
		title: "注意力如何分配权重？",
		description: "改变查询向量，看三个键的权重和加权输出如何变化。",
	},
	{
		slug: "japanese-lec1-gojuon",
		anchor: "五十音图以及元音",
		kind: "kana",
		title: "五十音认读练习",
		description: "用 46 个基础假名练习罗马音，随时切换平假名和片假名。",
	},
] as const;

export type Lesson = (typeof lessons)[number];
