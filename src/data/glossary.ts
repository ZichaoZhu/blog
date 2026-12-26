export interface Concept {
	id: string;
	name: string;
	english: string;
	short?: string;
	aliases?: string[];
	topic: string;
	meaning: string;
	formula?: string;
	notes: string[];
}

// Shorthand below expands to existing course slugs. The public index decides
// which of these links are available in a particular build.
const vision = (n: number) => `deep-learning-computer-vision-lec${n}`;
const ml = (n: number) => `machine-learning-lec${n}`;
const basics = "reinforcement-learning-lec1-basic-concepts";
const bellman = "reinforcement-learning-lec2-bellman-equation";

export const glossary: Concept[] = [
	{
		id: "reinforcement-learning",
		name: "强化学习",
		english: "Reinforcement Learning",
		short: "RL",
		topic: "reinforcement-learning",
		meaning:
			"智能体尝试动作，观察环境给出的奖励和新状态，逐步学会让长期累积奖励更高的策略。",
		notes: [basics, "rl-vlm-f-reading"],
	},
	{
		id: "markov-decision-process",
		name: "马尔可夫决策过程",
		english: "Markov Decision Process",
		short: "MDP",
		topic: "reinforcement-learning",
		meaning:
			"用状态、动作、转移与奖励描述连续决策。给定当前状态和动作后，下一状态和奖励的分布不再依赖更早的历史。",
		notes: [basics, bellman],
	},
	{
		id: "discounted-return",
		name: "折扣回报",
		english: "Discounted Return",
		topic: "reinforcement-learning",
		meaning:
			"把现在起每一步的奖励加起来，越晚拿到的奖励乘上的折扣次数越多。γ 越接近 1，未来奖励所占的权重越大。",
		formula: "G_t=R_{t+1}+\\gamma G_{t+1}",
		notes: [basics, bellman],
	},
	{
		id: "bellman-equation",
		name: "贝尔曼方程",
		english: "Bellman Equation",
		aliases: ["Bellman 方程", "Bellman方程", "贝尔曼公式", "贝尔曼表达式"],
		topic: "reinforcement-learning",
		meaning:
			"固定策略后，一个状态的价值等于下一步奖励与折扣后下一状态价值之和的期望。",
		formula:
			"V^\\pi(s)=\\mathbb{E}_\\pi[R_{t+1}+\\gamma V^\\pi(S_{t+1})\\mid S_t=s]",
		notes: [bellman, "reinforcement-learning-lec3-bellman-optimality"],
	},
	{
		id: "value-iteration",
		name: "价值迭代",
		english: "Value Iteration",
		aliases: ["值迭代"],
		topic: "reinforcement-learning",
		meaning:
			"给每个状态尝试所有可选动作，用其中最高的预期回报更新状态价值。反复更新后可根据价值选择动作。",
		notes: ["reinforcement-learning-lec4-value-and-policy-iteration"],
	},
	{
		id: "potential-based-reward-shaping",
		name: "基于势函数的奖励塑形",
		english: "Potential-Based Reward Shaping",
		short: "PBRS",
		aliases: ["势函数奖励塑形"],
		topic: "reinforcement-learning",
		meaning:
			"给原奖励加上一项折扣势差，提供过程反馈。比如用抽屉动作前后的势值算进展，避免停在半路反复赚取同一个高分。",
		formula: "F(s,s')=\\gamma\\Phi(s')-\\Phi(s)",
		notes: ["vlm-pbrs-reading", "rl-vlm-f-reading"],
	},
	{
		id: "reward-model",
		name: "奖励模型",
		english: "Reward Model",
		topic: "reinforcement-learning",
		meaning:
			"给状态、动作或整段行为打分的模型。例如，先学习两张图中哪一张更接近目标，再用单张图的得分指导策略训练。",
		notes: ["rl-vlm-f-reading", "vlm-pbrs-reading"],
	},
	{
		id: "imitation-learning",
		name: "模仿学习",
		english: "Imitation Learning",
		topic: "robotics",
		meaning:
			"从专家示范学习行为。比如把动捕中的步态当作参考，训练机器人在物理约束下学会类似的走法。",
		notes: ["deepmimic-reading", "amp-reading"],
	},
	{
		id: "vision-language-action",
		name: "视觉语言动作模型",
		english: "Vision-Language-Action Model",
		short: "VLA",
		aliases: ["视觉—语言—动作模型", "视觉-语言-动作模型"],
		topic: "robotics",
		meaning:
			"让机器人结合视觉观测和语言任务预测动作。例如根据桌面图像和「把衣服叠好」的指令规划接下来一段抓取动作。",
		notes: ["pi0-reading", "pi05-reading"],
	},
	{
		id: "action-expert",
		name: "动作专家",
		english: "Action Expert",
		topic: "robotics",
		meaning:
			"专门预测机器人动作的网络模块。在 π₀ 中，它通过注意力机制读取视觉语言模型提供的图像和指令信息，并结合机器人当前状态生成动作。",
		notes: ["pi0-reading", "pi05-reading"],
	},
	{
		id: "action-chunk",
		name: "动作块",
		english: "Action Chunk",
		aliases: ["Action Chunking"],
		topic: "robotics",
		meaning:
			"机器人一次预测的多步动作序列。比如 π₀ 一次预测接下来 50 步的动作，先执行其中一段，再根据新观测重新预测。",
		notes: ["pi0-reading", "pi05-reading"],
	},
	{
		id: "world-model",
		name: "世界模型",
		english: "World Model",
		topic: "robotics",
		meaning:
			"对环境如何变化建立预测。例如给定场景和机械臂的动作，估计物体接下来会移动到哪里。",
		notes: ["manigaussian-reading", "manigaussianpp-reading"],
	},
	{
		id: "flow-matching",
		name: "流匹配",
		english: "Flow Matching",
		topic: "robotics",
		meaning:
			"在噪声和目标样本间构造连续路径，学习每个位置该沿什么方向移动。π₀ 用它从噪声生成一段连续动作。",
		notes: ["pi0-reading", vision(14)],
	},
	{
		id: "vision-language-model",
		name: "视觉语言模型",
		english: "Vision-Language Model",
		short: "VLM",
		aliases: ["视觉-语言模型", "视觉—语言模型"],
		topic: "computer-vision",
		meaning:
			"把图像信息和自然语言联系起来的模型。给两幅画面和一句任务描述，它可以判断哪幅画面更接近目标。",
		notes: [vision(16), "rl-vlm-f-reading"],
	},
	{
		id: "transformer",
		name: "Transformer 架构",
		english: "Transformer",
		topic: "computer-vision",
		meaning:
			"将词或图像块表示成向量，通过注意力让不同位置交换信息，再用前馈网络逐个更新表示。",
		notes: [vision(8), vision(16)],
	},
	{
		id: "self-attention",
		name: "自注意力",
		english: "Self-Attention",
		aliases: ["Self Attention"],
		topic: "computer-vision",
		meaning:
			"用同一组输入生成查询、键和值。每个位置用自己的查询与所有键计算匹配度，把对应的值加权汇总。",
		formula: "\\operatorname{softmax}(QK^\\top/\\sqrt{d_k})V",
		notes: [vision(8)],
	},
	{
		id: "convolutional-neural-network",
		name: "卷积神经网络",
		english: "Convolutional Neural Network",
		short: "CNN",
		topic: "computer-vision",
		meaning:
			"让同一组卷积核在图像不同位置提取局部特征，再逐层组合，识别更大的形状和物体。",
		notes: [vision(5), vision(6)],
	},
	{
		id: "diffusion-model",
		name: "扩散模型",
		english: "Diffusion Model",
		aliases: ["Diffusion Models"],
		topic: "computer-vision",
		meaning:
			"训练时给数据逐步加噪，学习如何反向去噪。生成时从随机噪声出发，逐步得到符合条件的样本。",
		notes: [vision(14), vision(13)],
	},
	{
		id: "gaussian-splatting",
		name: "三维高斯泼溅",
		english: "3D Gaussian Splatting",
		short: "3DGS",
		aliases: ["3D 高斯泼溅", "三维高斯溅射"],
		topic: "computer-vision",
		meaning:
			"用带有位置、尺度、方向、颜色和透明度的高斯分布表示场景。把它们投影到相机平面并混合，就能渲染新视角。",
		notes: ["manigaussian-reading", "manigaussianpp-reading"],
	},
	{
		id: "knowledge-distillation",
		name: "知识蒸馏",
		english: "Knowledge Distillation",
		short: "KD",
		topic: "machine-learning",
		meaning:
			"把教师模型的输出分布或内部表示作为额外的学习信号，让学生模型也能学到不同类别之间的相似关系。",
		notes: ["knowledge-distillation"],
	},
	{
		id: "softmax",
		name: "归一化指数函数",
		english: "Softmax",
		topic: "machine-learning",
		meaning:
			"先对每个分数取指数，再除以所有指数值的总和，得到概率分布。温度 T 越高，各类概率通常越接近。",
		formula: "p_i=\\frac{e^{z_i/T}}{\\sum_j e^{z_j/T}}",
		notes: ["knowledge-distillation", vision(2)],
	},
	{
		id: "cross-entropy",
		name: "交叉熵",
		english: "Cross Entropy",
		aliases: ["Cross-Entropy"],
		topic: "machine-learning",
		meaning:
			"衡量模型的预测分布与目标分布之间的差异。只有一个正确类别时，模型给该类别的概率越低，损失越高。",
		formula: "H(p,q)=-\\sum_i p_i\\log q_i",
		notes: [vision(2), "knowledge-distillation"],
	},
	{
		id: "gradient-descent",
		name: "梯度下降",
		english: "Gradient Descent",
		topic: "machine-learning",
		meaning:
			"计算损失对模型参数的梯度，沿反方向更新参数。学习率 η 控制每次更新的幅度。",
		formula: "\\theta\\leftarrow\\theta-\\eta\\nabla_\\theta L",
		notes: [vision(3), vision(4)],
	},
	{
		id: "regularization",
		name: "正则化",
		english: "Regularization",
		topic: "machine-learning",
		meaning:
			"为模型增加约束或偏好，降低过拟合风险。比如在目标函数中加入权重平方和，限制权重过大。",
		notes: [ml(8), vision(3)],
	},
	{
		id: "maximum-likelihood",
		name: "最大似然估计",
		english: "Maximum Likelihood Estimation",
		short: "MLE",
		topic: "machine-learning",
		meaning:
			"假设一个数据分布，在这个分布的参数中，找出让已观测数据的似然最大的那一组。",
		notes: [ml(5), ml(6)],
	},
	{
		id: "gaussian-mixture",
		name: "高斯混合模型",
		english: "Gaussian Mixture Model",
		short: "GMM",
		topic: "machine-learning",
		meaning:
			"用多个高斯分布的加权和刻画数据。例如把不同身高人群各自的分布合在一起，描述整个群体的身高分布。",
		notes: [ml(6), ml(7)],
	},
	{
		id: "virtual-memory",
		name: "虚拟内存",
		english: "Virtual Memory",
		aliases: ["虚拟存储器"],
		topic: "operating-systems",
		meaning:
			"给每个进程独立的地址空间，再把虚拟地址映射到物理内存。进程用到某一页时，系统才需要保证该页驻留。",
		notes: ["operating-systems-lec9", "operating-systems-lec8"],
	},
	{
		id: "page-fault",
		name: "缺页异常",
		english: "Page Fault",
		aliases: ["缺页中断", "缺页错误"],
		topic: "operating-systems",
		meaning:
			"访问的虚拟页未正确映射或权限不满足时，处理器把控制权交给操作系统。系统可能调入页面，也可能拒绝访问。",
		notes: ["operating-systems-lec9"],
	},
	{
		id: "deadlock",
		name: "死锁",
		english: "Deadlock",
		topic: "operating-systems",
		meaning:
			"多个执行者各自持有对方需要的资源，彼此等待，谁也无法继续。常见例子是两个线程按相反顺序申请两把锁。",
		notes: ["operating-systems-lec7", "operating-systems-lec6"],
	},
	{
		id: "finite-automaton",
		name: "确定有限自动机",
		english: "Deterministic Finite Automaton",
		short: "DFA",
		aliases: ["确定性有限自动机"],
		topic: "compilers",
		meaning:
			"从一个初始状态出发，每读入一个字符就沿唯一对应的边前进。输入读完时是否处于接受状态，决定是否匹配。",
		notes: ["compiler-principles-lec2"],
	},
	{
		id: "abstract-syntax-tree",
		name: "抽象语法树",
		english: "Abstract Syntax Tree",
		short: "AST",
		topic: "compilers",
		meaning:
			"把程序的语义结构组织成树。例如加法节点下面挂两个操作数，无需保留改变运算顺序的括号本身。",
		notes: ["compiler-principles-lec4", "compiler-principles-lec5"],
	},
	{
		id: "liveness-analysis",
		name: "活跃变量分析",
		english: "Liveness Analysis",
		aliases: ["活性分析"],
		topic: "compilers",
		meaning:
			"沿控制流反向寻找以后仍可能读取其当前值的变量，帮助编译器判断哪些变量能安全地共用寄存器。",
		notes: ["compiler-principles-lec10", "compiler-principles-lec11"],
	},
];

export function conceptNames(c: Concept): string[] {
	return [
		c.name,
		c.english,
		...(c.short ? [c.short] : []),
		...(c.aliases ?? []),
	];
}
