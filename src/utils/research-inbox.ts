import { newEntryId } from "../features/reading/entry-store";
import {
	type ReadingStatus,
	readingLabels,
	readingStatuses,
} from "./paper-library";
import { readList, validSlug } from "./reader-store";
import { paperIdentifier } from "./search-utils";

export const inboxKey = "goongmly:research-inbox:v1";
export const inboxKinds = {
	paper: "待读论文",
	material: "待整理资料",
	idea: "待验证想法",
	experiment: "待复现实验",
};
export type Kind = keyof typeof inboxKinds;
type Stage =
	| ReadingStatus
	| "discovered"
	| "noted"
	| "pending"
	| "working"
	| "done";
export const stageLabels: Record<Stage, string> = {
	discovered: "已发现",
	...readingLabels,
	noted: "已完成笔记",
	pending: "待处理",
	working: "进行中",
	done: "已完成",
};
const paperSteps: Stage[] = [
	"discovered",
	...readingStatuses.flatMap((status): (ReadingStatus | "noted")[] =>
		status === "reproduced" ? ["noted", status] : [status],
	),
];
const otherSteps: Stage[] = ["pending", "working", "done"];
export const steps = (kind: Kind): Stage[] =>
	kind === "paper" ? paperSteps : otherSteps;
export const nextStep = (row: InboxEntry): Stage | undefined => {
	const stages = steps(row.kind);
	return stages[stages.indexOf(row.stage) + 1];
};
export type InboxEntry = {
	id: string;
	kind: Kind;
	stage: Stage;
	url: string;
	title: string;
	note: string;
	related: string[];
	archived: boolean;
};
export const blankEntry = (): InboxEntry => ({
	id: "",
	kind: "paper",
	stage: "discovered",
	url: "",
	title: "",
	note: "",
	related: [],
	archived: false,
});

function webLink(value: string): boolean {
	if (!/^https?:\/\/[^\s]+$/i.test(value) || !URL.canParse(value)) return false;
	const url = new URL(value);
	return !url.username && !url.password;
}
export function isEntry(value: unknown): value is InboxEntry {
	if (!value || typeof value !== "object") return false;
	const row = value as InboxEntry;
	return (
		validSlug(row.id) &&
		typeof row.kind === "string" &&
		Object.hasOwn(inboxKinds, row.kind) &&
		steps(row.kind).includes(row.stage) &&
		typeof row.url === "string" &&
		(!row.url || webLink(row.url)) &&
		typeof row.title === "string" &&
		!!row.title.trim() &&
		typeof row.note === "string" &&
		typeof row.archived === "boolean" &&
		Array.isArray(row.related) &&
		row.related.every(validSlug)
	);
}
export const localInbox = (): InboxEntry[] | null =>
	readList(inboxKey, isEntry);

export function prepareEntry(
	draft: InboxEntry,
	rows: InboxEntry[],
	matchedTitle?: string,
): InboxEntry {
	const raw = draft.url.trim();
	const id = paperIdentifier(raw);
	const arxiv = id && !id.includes("/");
	let url = raw;
	if (raw && !webLink(raw)) {
		if (!id) throw Error("请填写 http 或 https 链接、arXiv 编号或 DOI。");
		url = arxiv
			? "https://arxiv.org/abs/" +
				raw
					.replace(/^arxiv:\s*/i, "")
					.split(/[?#]/)[0]
					.replace(/\.pdf$/i, "")
			: `https://doi.org/${id}`;
	}
	if (url) {
		url = new URL(url).href;
		const duplicate = rows.find(
			(row) =>
				row.id !== draft.id &&
				(row.url === url || (id && paperIdentifier(row.url) === id)),
		);
		if (duplicate)
			throw Error(
				"已在" +
					(duplicate.archived ? "归档" : "收件箱") +
					"中收录《" +
					duplicate.title +
					"》。",
			);
	}
	const title =
		draft.title.trim() ||
		matchedTitle ||
		(id ? (arxiv ? "arXiv " : "DOI ") + id : url);
	if (!title) throw Error("请填写标题或来源链接。");
	return {
		...draft,
		id: draft.id || newEntryId(),
		url,
		title,
		note: draft.note.trim(),
	};
}

export function selectEntries(
	rows: InboxEntry[],
	archived: boolean,
	kind: string,
	query: string,
	titles: Map<string, string>,
): InboxEntry[] {
	const id = paperIdentifier(query);
	const terms = query.toLowerCase().trim().split(/\s+/);
	return rows.filter((row) => {
		if (row.archived !== archived || (kind && row.kind !== kind)) return false;
		if (id && paperIdentifier(row.url) === id) return true;
		const text = [
			row.title,
			row.url,
			row.note,
			stageLabels[row.stage],
			...row.related.map((s) => titles.get(s)),
		]
			.join(" ")
			.toLowerCase();
		return terms.every((term) => text.includes(term));
	});
}
