import {
	isMark,
	isRecord,
	markId,
	marksPrefix,
	type ReaderMark,
	type ReadingRecord,
	readMarks,
	readShelf,
	sameMark,
	saveShelf,
	validSlug,
	withReadingLock,
	writeMarks,
} from "./reader-store";

interface ArticleMarks {
	slug: string;
	marks: ReaderMark[];
}
export interface ReaderArchive {
	format: "goongmly-reading";
	version: 1;
	reading: ReadingRecord[];
	articles: ArticleMarks[];
}

export function readArchive(): ReaderArchive {
	const reading = readShelf();
	if (!reading) throw Error("无法读取阅读记录，请检查浏览器的存储权限和数据。");
	const articles: ArticleMarks[] = [];
	for (let i = 0; i < localStorage.length; i++) {
		const key = localStorage.key(i);
		if (!key?.startsWith(marksPrefix)) continue;
		const slug = key.slice(marksPrefix.length);
		if (!validSlug(slug)) throw Error("本机存在无法识别的文章标识。");
		const marks = readMarks(slug);
		if (!marks) throw Error(`无法读取 ${slug} 的批注，已停止操作。`);
		if (marks.length) articles.push({ slug, marks });
	}
	return {
		format: "goongmly-reading",
		version: 1,
		reading,
		articles: articles.sort((a, b) => a.slug.localeCompare(b.slug)),
	};
}

function invalid(): never {
	throw Error(
		"无法导入。请选择「我的阅读」导出的第 1 版 JSON 备份，检查记录是否完整或重复。",
	);
}

export function parseArchive(text: string): ReaderArchive {
	let data: Partial<ReaderArchive>;
	try {
		data = JSON.parse(text);
	} catch {
		return invalid();
	}
	if (
		data?.format !== "goongmly-reading" ||
		data.version !== 1 ||
		!Array.isArray(data.reading) ||
		!Array.isArray(data.articles)
	)
		return invalid();
	const reading = data.reading.map((row) => {
		if (!isRecord(row)) return invalid();
		const { slug, lastRead, bookmarkedAt, progress, folder } = row;
		return {
			slug,
			lastRead,
			bookmarkedAt,
			progress,
			...(folder && bookmarkedAt ? { folder } : {}),
		};
	});
	if (new Set(reading.map((r) => r.slug)).size !== reading.length)
		return invalid();
	const articles = data.articles.map((item) => {
		if (!validSlug(item?.slug) || !Array.isArray(item.marks)) return invalid();
		const marks = item.marks.map((m) => {
			if (!isMark(m) || !m.quote.trim()) return invalid();
			const { start, quote, note, highlighted } = m;
			return {
				start,
				quote,
				note,
				...(highlighted === false ? { highlighted: false } : {}),
			};
		});
		if (new Set(marks.map(markId)).size !== marks.length) return invalid();
		return { slug: item.slug, marks };
	});
	if (new Set(articles.map((a) => a.slug)).size !== articles.length)
		return invalid();
	return { format: data.format, version: data.version, reading, articles };
}

interface ImportPlan {
	changed: ArticleMarks[];
	reading: ReadingRecord[];
	added: number;
	duplicates: number;
	conflicts: number;
	bookmarks: number;
	history: number;
}
export function planImport(
	local: ReaderArchive,
	file: ReaderArchive,
): ImportPlan {
	const existing = new Map(local.articles.map((a) => [a.slug, a.marks]));
	const changed: ArticleMarks[] = [];
	let added = 0;
	let duplicates = 0;
	let conflicts = 0;
	let bookmarks = 0;
	let history = 0;
	for (const { slug, marks } of file.articles) {
		const byId = new Map(existing.get(slug)?.map((m) => [markId(m), m]));
		const size = byId.size;
		for (const mark of marks) {
			const previous = byId.get(markId(mark));
			if (!previous) {
				byId.set(markId(mark), mark);
				added++;
			} else if (sameMark(previous, mark)) duplicates++;
			else conflicts++;
		}
		if (byId.size > size)
			changed.push({
				slug,
				marks: [...byId.values()].sort((a, b) => a.start - b.start),
			});
	}
	const shelf = new Map(local.reading.map((r) => [r.slug, { ...r }]));
	for (const record of file.reading) {
		const previous = shelf.get(record.slug);
		if (!previous) {
			shelf.set(record.slug, record);
			if (record.lastRead) history++;
			if (record.bookmarkedAt) bookmarks++;
		} else {
			if (!previous.bookmarkedAt && record.bookmarkedAt) {
				previous.bookmarkedAt = record.bookmarkedAt;
				previous.folder = record.folder;
				bookmarks++;
			}
			if (!previous.lastRead && record.lastRead) {
				previous.lastRead = record.lastRead;
				previous.progress = record.progress;
				history++;
			}
		}
	}
	return {
		changed,
		reading: [...shelf.values()],
		added,
		duplicates,
		conflicts,
		bookmarks,
		history,
	};
}
export function importArchive(
	local: ReaderArchive,
	file: ReaderArchive,
): Promise<void> {
	return withReadingLock(() => {
		const fresh = readArchive();
		if (JSON.stringify(local) !== JSON.stringify(fresh))
			throw Error("本机记录已更改，请重新选择文件并核对导入预览。");
		const plan = planImport(fresh, file);
		const error =
			"保存未完成，请检查可用空间。已经合并的内容会保留，重新导入会跳过重复项。";
		for (const { slug, marks } of plan.changed)
			if (!writeMarks(slug, marks)) throw Error(error);
		if ((plan.history || plan.bookmarks) && !saveShelf(plan.reading))
			throw Error(error);
	});
}

// Keep exported quotes and notes literal, even if they contain Markdown or HTML.
export function escapeMarkdown(text: string): string {
	return text
		.replace(/\r\n?/g, "\n")
		.replace(/[\\`*_{}[\]()<>!#+|~&$]/g, "\\$&")
		.replace(/^-+/gm, "\\$&");
}
export function exportMarkdown(
	data: ReaderArchive,
	titles: Map<string, string>,
	origin: string,
): string {
	const lines = ["# 我的划线与批注", ""];
	for (const { slug, marks } of data.articles) {
		const title = escapeMarkdown(titles.get(slug) ?? slug);
		lines.push(`## [${title}](${new URL(`/notes/${slug}/`, origin).href})`, "");
		for (const m of marks) {
			lines.push(
				...escapeMarkdown(m.quote)
					.split("\n")
					.map((line) => `> ${line}`),
				"",
			);
			if (m.note)
				lines.push(
					`**批注**　${escapeMarkdown(m.note).replace(/\n/g, "  \n")}`,
					"",
				);
		}
	}
	return lines.join("\n");
}
