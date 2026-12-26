import type { KnowledgeIndex } from "./knowledge-model";
import type { NoteData, NoteSummary } from "./note-model";
import { readList, saveList, validSlug, withReadingLock } from "./reader-store";
import { researchFields, type stages } from "./research";

export type Source = Pick<
	NoteSummary,
	"slug" | "title" | "date" | "updatedAt" | "type"
> & { details?: string[] };
function reportDetails(data: NoteData): string[] {
	if (data.type === "paper") {
		const findings = data.paper?.comparison?.findings;
		return findings ? [`主要发现 · ${findings}`] : [];
	}
	const meta = data.research;
	if (!meta) return [];
	const details = researchFields(data).map(
		([label, value]) => `${label} · ${value}`,
	);
	if (meta.experiment) details.push(`实验与观察 · ${meta.experiment}`);
	if (meta.conclusion) details.push(`结论 · ${meta.conclusion}`);
	return details;
}
export const questionStages: Record<keyof typeof stages, string> = {
	planned: "想法",
	investigating: "调研中",
	running: "实验中",
	completed: "已解决",
	paused: "已搁置",
};
export const fields = {
	background: "背景",
	hypothesis: "假设",
	experiment: "实验与观察",
	conclusion: "结论",
	nextStep: "下一步",
};
export interface Question extends Record<keyof typeof fields, string> {
	id: string;
	title: string;
	stage: keyof typeof questionStages;
	related: string[];
}
export function blankQuestion(): Question {
	return {
		id: "",
		title: "",
		stage: "planned",
		related: [],
		background: "",
		hypothesis: "",
		experiment: "",
		conclusion: "",
		nextStep: "",
	};
}
export function researchCatalog(
	index: KnowledgeIndex,
	view: "weekly" | "questions" = "questions",
): {
	sources: Source[];
	questions: Question[];
} {
	const sources: Source[] = [];
	const questions: Question[] = [];
	const slugs = new Set(
		index.publicItems.flatMap((item) =>
			item.kind === "post" ? [item.post.data.slug] : [],
		),
	);
	for (const item of index.publicItems) {
		if (item.kind !== "post") continue;
		const { slug, title, date, updatedAt, type, research, description } =
			item.post.data;
		const source: Source = { slug, title, date, updatedAt, type };
		sources.push(source);
		if (view === "weekly") {
			const details = reportDetails(item.post.data);
			if (details.length) source.details = details;
			continue;
		}
		if (!research?.question) continue;
		questions.push({
			id: slug,
			title: research.question,
			stage: research.stage ?? "planned",
			background: description,
			hypothesis: research.hypothesis ?? "",
			experiment: research.experiment ?? "",
			conclusion: research.conclusion ?? "",
			nextStep: research.nextStep ?? "",
			related: [
				...new Set([
					slug,
					...(item.post.links ?? []).filter((link) => slugs.has(link)),
				]),
			],
		});
	}
	sources.sort((a, b) =>
		(b.updatedAt ?? b.date ?? "").localeCompare(a.updatedAt ?? a.date ?? ""),
	);
	return { sources, questions };
}

export const questionsKey = "goongmly:questions:v1";
export function isQuestion(value: unknown): value is Question {
	if (!value || typeof value !== "object") return false;
	const q = value as Question;
	return (
		validSlug(q.id) &&
		typeof q.title === "string" &&
		!!q.title.trim() &&
		typeof q.stage === "string" &&
		Object.hasOwn(questionStages, q.stage) &&
		Array.isArray(q.related) &&
		q.related.every(validSlug) &&
		Object.keys(fields).every(
			(key) => typeof q[key as keyof typeof fields] === "string",
		)
	);
}
export const localQuestions = (): Question[] | null =>
	readList(questionsKey, isQuestion);
export async function saveEntry<T extends { id: string }>(
	key: string,
	valid: (x: unknown) => x is T,
	before: T | undefined,
	next: T | undefined,
): Promise<T[]> {
	return withReadingLock(() => {
		const rows = readList(key, valid);
		if (!rows) throw Error("无法读取本机数据，已停止保存。");
		const id = before?.id ?? next?.id;
		if (
			JSON.stringify(rows.find((row) => row.id === id)) !==
			JSON.stringify(before)
		)
			throw Error("这条记录已在另一窗口变更，请先复制当前内容，再刷新核对。");
		const result = rows.filter((row) => row.id !== id);
		if (next) result.unshift(next);
		if (!saveList(key, result))
			throw Error("保存失败，请检查浏览器存储权限和剩余空间。");
		return result;
	});
}

// The site replaces page content in place, so an internal link may never fire beforeunload.
export function protectEdits(changed: () => boolean): () => void {
	function leaving(e: BeforeUnloadEvent) {
		if (changed()) e.preventDefault();
	}
	function follow(e: MouseEvent) {
		if (
			e.defaultPrevented ||
			e.button !== 0 ||
			e.metaKey ||
			e.ctrlKey ||
			e.altKey ||
			e.shiftKey ||
			!changed()
		)
			return;
		const a = e.target instanceof Element ? e.target.closest("a[href]") : null;
		if (
			!(a instanceof HTMLAnchorElement) ||
			a.download ||
			a.target === "_blank" ||
			a.origin !== location.origin ||
			a.pathname + a.search === location.pathname + location.search
		)
			return;
		if (!confirm("还有未保存的修改。放弃修改并离开？")) {
			e.preventDefault();
			e.stopImmediatePropagation();
		}
	}
	window.addEventListener("beforeunload", leaving);
	window.addEventListener("click", follow, true);
	return () => {
		window.removeEventListener("beforeunload", leaving);
		window.removeEventListener("click", follow, true);
	};
}
