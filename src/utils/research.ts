import type { NoteData } from "./note-model";

const kinds = {
	review: "文献调研",
	guide: "技术实践",
	log: "研究日志",
	idea: "研究想法",
	experiment: "实验记录",
} as const;
export const stages = {
	planned: "计划中",
	investigating: "调研中",
	running: "进行中",
	completed: "已完成",
	paused: "已暂停",
} as const;
export function researchLabel({ type, research }: NoteData): string {
	return kinds[
		type === "idea" || type === "experiment" ? type : (research?.kind ?? "log")
	];
}

export function researchFields(data: NoteData): [string, string][] {
	const meta = data.research;
	const fields: [string, string | undefined][] = [
		["记录类型", researchLabel(data)],
		["阶段", meta?.stage && stages[meta.stage]],
		["研究问题", meta?.question],
		["数据集", meta?.dataset],
		["评估指标", meta?.metrics],
		["代码版本", meta?.commit],
	];
	return fields.filter((pair): pair is [string, string] => !!pair[1]);
}
