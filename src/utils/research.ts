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
	running: "进行中",
	completed: "已完成",
	paused: "已暂停",
} as const;
export function researchLabel({ type, research }: NoteData): string {
	return kinds[
		type === "idea" || type === "experiment" ? type : (research?.kind ?? "log")
	];
}
