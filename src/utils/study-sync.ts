import {
	parseArchive,
	type ReaderArchive,
	readArchive,
} from "./reader-archive";
import {
	markId,
	marksKey,
	READING_CHANGE,
	type ReaderMark,
	type ReadingRecord,
	saveList,
	shelf,
	withReadingLock,
} from "./reader-store";
import {
	cardsKey,
	isReviewCard,
	type ReviewCard,
	readCards,
} from "./review-cards";

export interface StudyData {
	archive: ReaderArchive;
	cards: ReviewCard[];
}
export function emptyStudy(): StudyData {
	return {
		archive: {
			format: "goongmly-reading",
			version: 1,
			reading: [],
			articles: [],
		},
		cards: [],
	};
}

// The same boundary is used for the device, the server and private storage.
// Copy only the synchronised fields, including inside nested objects.
export function parseStudy(input: unknown): StudyData {
	const data = input as Partial<StudyData> | null;
	if (
		!Array.isArray(data?.cards) ||
		!data.cards.every(isReviewCard) ||
		new Set(data.cards.map((c) => c.id)).size !== data.cards.length
	)
		throw Error("复习卡片缺失、重复或格式有误。");
	const cards = data.cards.map(
		({
			id,
			slug,
			front,
			back,
			createdAt,
			updatedAt,
			reviews,
			reviewedAt,
			dueAt,
			intervalDays,
			anchor,
		}) => ({
			id,
			slug,
			front,
			back,
			createdAt,
			updatedAt,
			reviews,
			reviewedAt,
			dueAt,
			intervalDays,
			...(anchor
				? { anchor: { start: anchor.start, quote: anchor.quote } }
				: {}),
		}),
	);
	return { archive: parseArchive(JSON.stringify(data.archive)), cards };
}
export function localStudy(): StudyData {
	return parseStudy({ archive: readArchive(), cards: readCards() });
}

type Entry =
	| {
			kind: "收藏";
			data: Pick<ReadingRecord, "slug" | "folder" | "bookmarkedAt">;
	  }
	| {
			kind: "进度";
			data: Pick<ReadingRecord, "slug" | "progress" | "lastRead">;
	  }
	| { kind: "批注"; data: ReaderMark & { slug: string } }
	| { kind: "卡片"; data: ReviewCard };
type Side = "local" | "remote";
export interface Difference {
	key: string;
	kind: Entry["kind"];
	local?: Entry;
	remote?: Entry;
	take?: Side;
}
function entries({ archive, cards }: StudyData): Map<string, Entry> {
	const rows = new Map<string, Entry>();
	for (const {
		slug,
		lastRead,
		progress,
		bookmarkedAt,
		folder,
	} of archive.reading) {
		if (bookmarkedAt)
			rows.set("b:" + slug, {
				kind: "收藏",
				data: { slug, bookmarkedAt, folder },
			});
		if (lastRead)
			rows.set("p:" + slug, {
				kind: "进度",
				data: { slug, lastRead, progress },
			});
	}
	for (const { slug, marks } of archive.articles)
		for (const mark of marks)
			rows.set("m:" + slug + ":" + markId(mark), {
				kind: "批注",
				data: { slug, ...mark },
			});
	for (const card of cards)
		rows.set("c:" + card.id, { kind: "卡片", data: card });
	return rows;
}
function equal(a: unknown, b: unknown): boolean {
	return JSON.stringify(a) === JSON.stringify(b);
}
export function differences(
	base: StudyData,
	local: StudyData,
	remote: StudyData,
): Difference[] {
	const previous = entries(base);
	const here = entries(local);
	const there = entries(remote);
	const rows: Difference[] = [];
	for (const [key, { kind }] of new Map([...here, ...there])) {
		const a = here.get(key);
		const b = there.get(key);
		const old = previous.get(key);
		if (equal(a, b)) continue;
		let take: Side | undefined;
		if (equal(a, old)) take = "remote";
		else if (equal(b, old)) take = "local";
		else if (
			a?.kind === "进度" &&
			b?.kind === "进度" &&
			a.data.lastRead !== b.data.lastRead
		)
			take = a.data.lastRead > b.data.lastRead ? "local" : "remote";
		rows.push({ key, kind, local: a, remote: b, take });
	}
	return rows;
}
export function describeEntry(entry?: Entry): string {
	if (!entry) return "无记录（删除）";
	const { slug } = entry.data;
	switch (entry.kind) {
		case "收藏":
			return slug + " · " + (entry.data.folder || "未分组");
		case "进度":
			return slug + " · " + entry.data.progress + "%";
		case "批注":
			return (
				slug +
				" · " +
				(entry.data.highlighted === false ? "仅批注" : "划线") +
				"「" +
				entry.data.quote +
				"」 " +
				entry.data.note
			);
		case "卡片":
			return (
				entry.data.front +
				" → " +
				entry.data.back +
				" · 已复习 " +
				entry.data.reviews +
				" 次，" +
				new Date(entry.data.dueAt).toLocaleString("zh-CN") +
				" 到期"
			);
	}
}

export function mergeStudy(local: StudyData, rows: Difference[]): StudyData {
	const merged = entries(local);
	for (const row of rows) {
		if (!row.take) throw Error("请逐项处理冲突。");
		const chosen = row[row.take];
		if (chosen) merged.set(row.key, chosen);
		else merged.delete(row.key);
	}
	const books = new Map<string, ReadingRecord>();
	const articles = new Map<string, ReaderMark[]>();
	const result = emptyStudy();
	for (const entry of merged.values()) {
		const { slug } = entry.data;
		if (entry.kind === "卡片") result.cards.push(entry.data);
		else if (entry.kind === "批注") {
			const { slug, ...mark } = entry.data;
			const list = articles.get(slug) ?? [];
			list.push(mark);
			articles.set(slug, list);
		} else {
			const record = books.get(slug) ?? {
				slug,
				progress: 0,
				lastRead: 0,
				bookmarkedAt: 0,
			};
			books.set(slug, { ...record, ...entry.data });
		}
	}
	result.archive.reading = [...books.values()];
	result.archive.articles = Array.from(articles, ([slug, marks]) => ({
		slug,
		marks: marks.sort((a, b) => a.start - b.start),
	}));
	return result;
}

export function readBase(key: string): StudyData {
	const raw = localStorage.getItem(key);
	return raw === null ? emptyStudy() : parseStudy(JSON.parse(raw));
}
function replaceDevice(next: StudyData, last: StudyData, key: string) {
	const changes = new Map<string, unknown[]>([
		[shelf, next.archive.reading],
		[cardsKey, next.cards],
	]);
	for (const { slug } of last.archive.articles) changes.set(marksKey(slug), []);
	for (const { slug, marks } of next.archive.articles)
		changes.set(marksKey(slug), marks);
	const before = new Map<string, string | null>();
	try {
		for (const [k, value] of changes) {
			before.set(k, localStorage.getItem(k));
			if (!saveList(k, value)) throw Error();
		}
		localStorage.setItem(key, JSON.stringify(next));
	} catch {
		for (const [k, value] of [...before].reverse()) {
			if (value === null) localStorage.removeItem(k);
			else localStorage.setItem(k, value);
		}
		throw Error("同步库已更新，本机保存失败。请检查可用空间，再重新预览。");
	}
	window.dispatchEvent(new Event(READING_CHANGE));
}
export async function applyStudy(
	key: string,
	base: StudyData,
	local: StudyData,
	next: StudyData,
	send: () => Promise<void>,
): Promise<void> {
	const check = () => {
		if (!equal(local, localStudy()) || !equal(base, readBase(key)))
			throw Error("本机数据已变化，请重新预览后再同步。");
	};
	await withReadingLock(check);
	await send();
	await withReadingLock(() => {
		check();
		replaceDevice(next, local, key);
	});
}
