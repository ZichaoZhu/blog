import { escapeMarkdown } from "./reader-archive";
import { type ReaderMark, readList } from "./reader-store";
import {
	type Question,
	questionStages,
	type Source,
} from "./research-workspace";

export function today(date: Date = new Date()): string {
	return [
		date.getFullYear(),
		String(date.getMonth() + 1).padStart(2, "0"),
		String(date.getDate()).padStart(2, "0"),
	].join("-");
}
// Calendar dates in front matter have no time zone. Shift whole days, even across DST.
export function shiftDay(day: string, days: number): string {
	const dt = new Date(`${day}T00:00:00Z`);
	dt.setUTCDate(dt.getUTCDate() + days);
	return dt.toISOString().slice(0, 10);
}
export function weekOf(date: string): Week {
	const offset = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
	const start = shiftDay(date, -offset);
	return { start, end: shiftDay(start, 6) };
}
type Week = { start: string; end: string };
export function activity(
	item: Source,
	{ start, end }: Week,
): "新增" | "更新" | "补充" {
	const inWeek = (d?: string) => d && d >= start && d <= end;
	return inWeek(item.date) ? "新增" : inWeek(item.updatedAt) ? "更新" : "补充";
}
export type Excerpt = { article: Source; mark: ReaderMark };
export function weeklyMarkdown(
	week: Week,
	sources: Source[],
	excerpts: Excerpt[],
	questions: Question[],
	origin: string,
	includeDetails = true,
): string {
	const link = (s: Source) =>
		`[${escapeMarkdown(s.title)}](${origin}/notes/${s.slug}/)`;
	const lines = [`# 科研周报 · ${week.start} 至 ${week.end}`, ""];
	const labels = {
		paper: "论文阅读",
		experiment: "实验记录",
		log: "研究日志",
		idea: "研究想法",
		course: "课程学习",
		note: "其他笔记",
	};
	for (const [type, label] of Object.entries(labels)) {
		const items = sources.filter((s) => s.type === type);
		if (!items.length) continue;
		lines.push(`## ${label}`, "");
		for (const item of items) {
			lines.push(`- ${activity(item, week)} · ${link(item)}`);
			if (includeDetails)
				for (const detail of item.details ?? [])
					lines.push(`  - ${escapeMarkdown(detail)}`);
		}
		lines.push("");
	}
	if (excerpts.length) {
		lines.push("## 划线与批注", "");
		for (const { article, mark } of excerpts) {
			lines.push(
				link(article),
				"",
				...escapeMarkdown(mark.quote)
					.split("\n")
					.map((line) => `> ${line}`),
				"",
			);
			if (mark.note) lines.push(`批注 · ${escapeMarkdown(mark.note)}`, "");
		}
	}
	if (questions.length) {
		lines.push("## 研究问题", "");
		for (const q of questions) {
			lines.push(`- ${questionStages[q.stage]} · ${escapeMarkdown(q.title)}`);
			for (const field of [q.experiment, q.conclusion])
				if (field) lines.push(`  - ${escapeMarkdown(field)}`);
		}
		lines.push("");
	}
	lines.push("## 本周总结", "", "- ", "", "## 下周计划", "");
	const plans = questions.filter((q) => q.nextStep);
	lines.push(
		...(plans.length
			? plans.map((q) => `- ${escapeMarkdown(q.nextStep)}`)
			: ["- "]),
	);
	return lines.join("\n");
}
export function toPlainText(md: string): string {
	return md
		.replace(/^#{1,6} |^> /gm, "")
		.replace(/\[((?:\\.|[^\]\\])+)\]\((https?:\/\/[^)]+)\)/g, "$1 ($2)")
		.replace(/\\([^\w\s])/g, "$1");
}
export const reportsKey = "goongmly:weekly:v1";
export type Draft = { id: string; text: string };
export function isDraft(x: unknown): x is Draft {
	if (!x || typeof x !== "object") return false;
	const item = x as Draft;
	return (
		typeof item.id === "string" &&
		/^\d{4}-\d\d-\d\d$/.test(item.id) &&
		Number.isFinite(Date.parse(item.id)) &&
		weekOf(item.id).start === item.id &&
		typeof item.text === "string"
	);
}
export const localDrafts = (): Draft[] | null => readList(reportsKey, isDraft);
