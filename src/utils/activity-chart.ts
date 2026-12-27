import { getArchiveDate } from "./archive-model";
import { shiftDay, today } from "./calendar-day";
import { firstDay, type Visit } from "./daily-reading";
import type { KnowledgeItem } from "./knowledge-model";
import type { ReadingRecord } from "./reader-store";

export const metrics = {
	posts: ["文章发布", "篇", "按公开文章的发布日期统计，未注明日期的不计入。"],
	words: [
		"新增笔记字数",
		"字",
		"按笔记首次发布日期归入当前全文字数，不含项目与未注明日期的笔记。",
	],
	papers: [
		"论文阅读",
		"篇",
		"以有发布日期的公开论文笔记篇数计，不代表实际阅读次数。",
	],
	logs: [
		"科研日志",
		"篇",
		"只统计有发布日期的研究日志，不含调研、实践、想法和实验。",
	],
	reading: [
		"个人阅读",
		"篇次",
		"仅本机可见。按本地日期统计公开笔记，同一天同一篇只算一次。旧记录仅保留已知的最后阅读日。",
	],
} as const;
export type Metric = keyof typeof metrics;
export type ActivitySource = {
	title: string;
	url: string;
	date?: string;
	words: number;
	type: string;
};
export function activitySources(items: KnowledgeItem[]): ActivitySource[] {
	return items.map((item) => {
		const record = item.kind === "post" ? item.post : item.project;
		const type = item.kind === "post" ? item.post.data.type : "project";
		return {
			title: record.data.title,
			url: item.url,
			date: getArchiveDate(item),
			words: record.words,
			type:
				item.kind === "post" && type === "log"
					? (item.post.data.research?.kind ?? "log")
					: type,
		};
	});
}

export function readingDays(visits: Visit[], shelf: ReadingRecord[]): Visit[] {
	return visits.concat(
		shelf.flatMap(({ slug, lastRead }) =>
			lastRead ? [{ date: today(new Date(lastRead)), slugs: [slug] }] : [],
		),
	);
}
type Day = {
	date: string;
	entries: ActivitySource[];
	count: number;
};

export function activityYear(
	items: ActivitySource[],
	metric: Metric,
	end: string,
	visits: Visit[] = [],
): Day[] {
	const start = firstDay(end);
	const days = new Map<string, Day>();
	for (let i = 0; i < 365; i++) {
		const date = shiftDay(start, i);
		days.set(date, { date, count: 0, entries: [] });
	}
	if (metric === "reading") {
		const byUrl = new Map(items.map((item) => [item.url, item]));
		for (const { date, slugs } of visits) {
			const day = days.get(date);
			if (!day) continue;
			for (const slug of slugs) {
				const item = byUrl.get(`/notes/${slug}/`);
				if (item && !day.entries.includes(item)) day.entries.push(item);
			}
			day.count = day.entries.length;
		}
	} else {
		for (const item of items) {
			const day = item.date && days.get(item.date);
			if (
				!day ||
				(metric === "papers" && item.type !== "paper") ||
				(metric === "logs" && item.type !== "log") ||
				(metric === "words" && item.type === "project")
			)
				continue;
			day.entries.push(item);
			day.count += metric === "words" ? item.words : 1;
		}
	}
	return Array.from(days.values());
}
