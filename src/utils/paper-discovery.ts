import type { NoteData, NoteRecord } from "./note-model";
import { isPublicNote } from "./note-model";
import { paperIdentifier, uniqueTags } from "./search-utils";

interface Direction {
	id: string;
	label: string;
	tags: string[];
	// Older notes may predate these tags. Only include explicitly reviewed titles.
	also?: string[];
}

export const directions: Direction[] = [
	{
		id: "vla",
		label: "视觉语言动作模型 · VLA",
		tags: ["VLA", "视觉语言动作模型"],
	},
	{
		id: "robot-agents",
		label: "机器人智能体",
		tags: [
			"编程智能体",
			"机器人智能体",
			"代码生成",
			"可变自动化",
			"GaP",
			"Robot-Use Agents",
		],
		also: [
			"enpire-reading",
			"fast-rua-reading",
			"pear-reading",
			"self-shot-reading",
			"neso-reading",
		],
	},
	{
		id: "world-models",
		label: "世界模型",
		tags: ["世界模型", "世界动作模型"],
		also: ["dreamwaq-reading", "manigaussianpp-reading"],
	},
	{
		id: "reward-learning",
		label: "奖励学习",
		tags: ["奖励学习", "奖励模型", "奖励塑形", "过程奖励"],
		also: ["neso-reading", "amp-reading", "multi-amp-reading"],
	},
	{
		id: "sim-to-real",
		label: "仿真与迁移",
		tags: ["Sim-to-Real", "Real2Sim", "机器人仿真", "仿真", "域随机化"],
		also: [
			"pear-reading",
			"imitating-animals-reading",
			"agentic-data-curation-reading",
			"fast-rua-reading",
		],
	},
	{
		id: "locomotion",
		label: "运动控制与模仿",
		tags: ["四足机器人", "角色动画", "机器人跑酷", "模仿学习"],
	},
];

export function paperDirections(
	data: Pick<NoteData, "type" | "topics" | "tags" | "slug">,
): Direction[] {
	if (data.type !== "paper" || !data.topics.includes("robotics")) return [];
	const tags = uniqueTags(data.tags);
	return directions.filter(
		(item) =>
			item.tags.some((tag) => tags.includes(tag)) ||
			item.also?.includes(data.slug),
	);
}

// Order follows each overview's reading route, independent of upload dates.
const series = [
	["pi-overview", "pi0-reading", "pi05-reading", "pistar06-reading"],
	[
		"gap-overview",
		"gap-reading",
		"robosimstudio-reading",
		"vabar-reading",
		"agentic-robotics-reading",
	],
	["amp-reading", "multi-amp-reading"],
	["manigaussian-reading", "manigaussianpp-reading"],
	["deepmimic-reading", "imitating-animals-reading"],
];

export function relatedPapers(
	current: NoteData,
	notes: readonly NoteRecord[],
): { data: NoteData; reason: string }[] {
	const candidates = notes.filter(
		(n) =>
			isPublicNote(n) &&
			n.data.type === "paper" &&
			n.data.slug !== current.slug,
	);
	const route = series.find((items) => items.includes(current.slug));
	const index = route?.indexOf(current.slug) ?? -1;
	const tags = uniqueTags(current.tags).filter((tag) => tag !== "论文阅读");
	const subjects = paperDirections(current);
	return candidates
		.flatMap(({ data }) => {
			const previous = data.slug === route?.[index - 1];
			const next = data.slug === route?.[index + 1];
			const shared = uniqueTags(data.tags).filter((tag) => tags.includes(tag));
			const related = paperDirections(data).filter((item) =>
				subjects.includes(item),
			);
			const topic = current.topics.find(
				(id) => id !== "robotics" && data.topics.includes(id),
			);
			const score =
				(previous ? 100 : next ? 99 : 0) +
				(previous || next
					? 0
					: shared.length * 2 + related.length * 3 + Number(!!topic));
			if (!score) return [];
			const reason = previous
				? "系列上一篇"
				: next
					? "系列下一篇"
					: (related[0]?.label ??
						(shared.length ? "#" + shared[0] : "同一主题"));
			return [{ data, reason, score }];
		})
		.sort((a, b) => b.score - a.score || a.data.slug.localeCompare(b.data.slug))
		.slice(0, 3);
}

export function paperAnalysisUrl(
	data: NoteData,
	body: string,
): string | undefined {
	// Earlier posts linked the tree directly in Markdown, sometimes as a local attachment.
	return (
		data.paper?.analysisUrl ||
		body.match(
			/\[[^\]\n]*解析树[^\]\n]*\]\((\/paper-notes\/[\w-]+\/analysis-tree\.md|https:\/\/alidocs\.dingtalk\.com\/i\/nodes\/[^\s)]+)\)/,
		)?.[1]
	);
}

export function noteFilters(data: NoteData, hasTree: boolean): string[] {
	const filters = [
		"type:" + data.type,
		...data.topics.map((id) => "topic:" + id),
		...uniqueTags(data.tags).map((tag) => "tag:" + tag),
		"category:" + (data.category?.trim() || "未分类"),
	];
	if (data.course) filters.push("course:" + data.course.id);
	if (data.type === "paper") {
		const { paper } = data;
		if (paper?.readingStatus) filters.push("status:" + paper.readingStatus);
		filters.push("tree:" + (hasTree ? "yes" : "no"));
		for (const item of paperDirections(data))
			filters.push("direction:" + item.id);
		if (paper?.year) filters.push("year:" + paper.year);
		if (paper?.venue) filters.push("venue:" + paper.venue);
		for (const link of [paper?.arxivUrl, paper?.doiUrl, paper?.paperUrl]) {
			const id = link && paperIdentifier(link);
			if (id) filters.push("identifier:" + id);
		}
	}
	return [...new Set(filters)];
}
