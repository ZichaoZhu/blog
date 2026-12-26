import type { NoteData } from "./note-model";
import { paperIdentifier } from "./search-utils";

export const readingStatuses = [
	"queued",
	"tree",
	"read",
	"studied",
	"reproduced",
] as const;
export type ReadingStatus = (typeof readingStatuses)[number];
export const readingLabels: Record<ReadingStatus, string> = {
	queued: "待读",
	tree: "仅看解析树",
	read: "已读原文",
	studied: "已精读",
	reproduced: "已复现",
};
export function readingLabel(status?: ReadingStatus): string {
	return status ? readingLabels[status] : "未标注";
}

export const comparisonLabels = {
	task: "任务",
	method: "方法",
	datasets: "数据集",
	metrics: "评估指标",
	findings: "主要发现",
	limitations: "局限",
} as const;
export type ComparisonField = keyof typeof comparisonLabels;
export const comparisonFields = Object.keys(
	comparisonLabels,
) as ComparisonField[];
type Paper = NonNullable<NoteData["paper"]>;
export function comparisonCount(paper: Paper): number {
	return comparisonFields.filter((field) => paper.comparison?.[field]).length;
}
export interface LibraryEntry
	extends Pick<NoteData, "title" | "slug" | "description" | "date" | "tags"> {
	paper: Paper;
	directions: string[];
}

export type LibrarySort = "date" | "year" | "oldest" | "title";
export function selectPapers(
	rows: LibraryEntry[],
	query: string,
	status: string,
	sort: LibrarySort,
	completeOnly = false,
): LibraryEntry[] {
	const id = paperIdentifier(query);
	const terms = query.trim().toLowerCase().split(/\s+/);
	const list = rows.filter(
		({ title, description, tags, directions, paper: p }) => {
			if (status && status !== (p.readingStatus ?? "unknown")) return false;
			if (completeOnly && comparisonCount(p) < comparisonFields.length)
				return false;
			const links = [p.arxivUrl, p.doiUrl, p.paperUrl];
			if (id) return links.some((link) => link && paperIdentifier(link) === id);
			const search = [
				title,
				description,
				...(tags ?? []),
				...directions,
				p.title,
				p.venue,
				p.year,
				...(p.authors ?? []),
				...Object.values(p.comparison ?? {}),
				...links,
			]
				.join(" ")
				.toLowerCase();
			return terms.every((term) => search.includes(term));
		},
	);
	if (sort === "title")
		return list.sort((a, b) =>
			a.title.localeCompare(b.title, "zh-CN", { numeric: true }),
		);
	if (sort === "year")
		return list.sort((a, b) => (b.paper.year ?? 0) - (a.paper.year ?? 0));
	if (sort === "oldest")
		return list.sort(
			(a, b) =>
				(a.paper.year ?? Number.POSITIVE_INFINITY) -
				(b.paper.year ?? Number.POSITIVE_INFINITY),
		);
	return list.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
}

function tex(value: string): string {
	const special: Record<string, string> = {
		"\\": "\\textbackslash{}",
		"~": "\\textasciitilde{}",
		"^": "\\textasciicircum{}",
	};
	return value.replace(
		/[\\~^{}#$%&_]/g,
		(char) => special[char] ?? `\\${char}`,
	);
}

// Bibliographic data can describe a preprint or a published paper. Do not infer
// proceedings, page ranges or journal details that the note does not specify.
export function paperBibTeX(paper: Paper): string {
	if (!paper.title) return "";
	const url = paper.doiUrl || paper.arxivUrl || paper.paperUrl;
	const arxiv = paper.arxivUrl && paperIdentifier(paper.arxivUrl);
	const doi = paper.doiUrl && paperIdentifier(paper.doiUrl);
	const stem = (arxiv || doi || paper.title)
		.replace(/[^a-zA-Z0-9]/g, "")
		.slice(0, 40);
	const key = arxiv ? `arXiv${stem}` : `paper${stem}`;
	const entries: Record<string, string | undefined> = {
		title: `{${tex(paper.title)}}`,
		author: paper.authors?.map(tex).join(" and "),
		year: paper.year?.toString(),
		howpublished: paper.venue && tex(paper.venue),
		doi,
		eprint: arxiv,
		archivePrefix: arxiv ? "arXiv" : undefined,
		url,
	};
	const fields = Object.entries(entries).flatMap(([name, value]) =>
		value ? [`  ${name} = {${value}}`] : [],
	);
	return `@misc{${key},\n${fields.join(",\n")}\n}`;
}
