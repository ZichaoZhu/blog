import { isVisit, recordVisit, visitsKey } from "./daily-reading";
import { noteSlugPattern } from "./note-model";

/** Keep annotations separate from the small list used on the home page. */
export interface ReadingRecord {
	slug: string;
	progress: number;
	lastRead: number;
	bookmarkedAt: number;
	folder?: string;
}
export interface ReaderMark {
	start: number;
	quote: string;
	note: string;
	/** Existing entries have an implicit highlight. A note can also stand alone. */
	highlighted?: boolean;
}
export const READING_CHANGE = "goongmly:reading-change";
export const shelf = "goongmly:reading:v1";
export const marksPrefix = "goongmly:annotations:v1:";
export const marksKey = (slug: string): string => marksPrefix + slug;
export const validSlug = (value: unknown): value is string =>
	typeof value === "string" && noteSlugPattern.test(value);
export const isNatural = (x: unknown): x is number =>
	typeof x === "number" && Number.isSafeInteger(x) && x >= 0;
export function isRecord(x: unknown): x is ReadingRecord {
	if (!x || typeof x !== "object") return false;
	const r = x as Partial<ReadingRecord>;
	return (
		validSlug(r.slug) &&
		(r.folder === undefined ||
			(typeof r.folder === "string" &&
				!!r.folder.trim() &&
				r.folder.length <= 40)) &&
		isNatural(r.progress) &&
		r.progress <= 100 &&
		isNatural(r.lastRead) &&
		isNatural(r.bookmarkedAt)
	);
}
export function isMark(x: unknown): x is ReaderMark {
	if (!x || typeof x !== "object") return false;
	const m = x as Partial<ReaderMark>;
	return (
		isNatural(m.start) &&
		typeof m.quote === "string" &&
		!!m.quote &&
		typeof m.note === "string" &&
		(m.highlighted === undefined || typeof m.highlighted === "boolean") &&
		(m.highlighted !== false || !!m.note)
	);
}
export function readList<T>(
	key: string,
	valid: (x: unknown) => x is T,
): T[] | null {
	try {
		const data: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
		return Array.isArray(data) && data.every(valid) ? data : null;
	} catch {
		return null;
	}
}
export function saveList<T>(key: string, items: T[]): boolean {
	try {
		if (items.length) localStorage.setItem(key, JSON.stringify(items));
		else localStorage.removeItem(key);
		return true;
	} catch {
		return false;
	}
}
export const readShelf = (): ReadingRecord[] | null =>
	readList(shelf, isRecord);
export const readReadingRecords = (): ReadingRecord[] => readShelf() ?? [];
export const readMarks = (slug: string): ReaderMark[] | null =>
	readList(marksKey(slug), isMark);
export const writeMarks = (slug: string, marks: ReaderMark[]): boolean =>
	saveList(marksKey(slug), marks);
export function saveShelf(items: ReadingRecord[]): boolean {
	if (!saveList(shelf, items)) return false;
	window.dispatchEvent(new Event(READING_CHANGE));
	return true;
}
async function update(
	slug: string,
	fields: Partial<ReadingRecord>,
): Promise<boolean> {
	return withReadingLock(() => {
		const items = readShelf();
		if (!items) return false;
		let record = items.find((r) => r.slug === slug);
		if (!record) {
			record = { slug, progress: 0, lastRead: 0, bookmarkedAt: 0 };
			items.push(record);
		}
		const previous = record.lastRead;
		Object.assign(record, fields);
		if (!saveShelf(items)) return false;
		if (fields.lastRead)
			recordVisit(
				slug,
				previous,
				fields.lastRead,
				() => readList(visitsKey, isVisit),
				(days) => saveList(visitsKey, days),
			);
		return true;
	}).catch(() => false);
}
export const setFolder = (slug: string, name: string): Promise<boolean> =>
	update(slug, { folder: name.trim() || undefined });
export const setBookmarked = (
	slug: string,
	active: boolean,
): Promise<boolean> =>
	update(
		slug,
		active
			? { bookmarkedAt: Date.now() }
			: { bookmarkedAt: 0, folder: undefined },
	);
export const rememberReading = (
	slug: string,
	progress?: number,
): Promise<boolean> =>
	update(slug, {
		lastRead: Date.now(),
		...(progress === undefined ? {} : { progress }),
	});

// Imports and edits share a lock. Compare the specific mark inside the lock,
// not a stale copy of the whole article captured when the dialog was opened.
export async function withReadingLock<T>(change: () => T): Promise<T> {
	// Plain HTTP LAN previews do not expose Web Locks.
	return navigator.locks
		? navigator.locks.request("goongmly:annotations", change)
		: change();
}
export const markId = (m: ReaderMark): string => `${m.start}:${m.quote}`;
export function sameMark(a: ReaderMark | null, b: ReaderMark | null): boolean {
	if (!a || !b) return a === b;
	return (
		markId(a) === markId(b) &&
		a.note === b.note &&
		(a.highlighted !== false) === (b.highlighted !== false)
	);
}
type MarkResult =
	| { state: "error" }
	| { state: "saved"; marks: ReaderMark[] }
	| { state: "conflict"; marks: ReaderMark[]; current: ReaderMark | null };

export async function commitMark(
	slug: string,
	original: ReaderMark | null,
	next: ReaderMark | null,
): Promise<MarkResult> {
	return withReadingLock<MarkResult>(() => {
		const marks = readMarks(slug);
		if (!marks) return { state: "error" };
		const target = original ?? next;
		if (!target) return { state: "error" };
		const id = markId(target);
		const index = marks.findIndex((m) => markId(m) === id);
		const current = marks[index] ?? null;
		if (sameMark(current, next)) return { state: "saved", marks };
		if (!sameMark(current, original))
			return { state: "conflict", marks, current };
		if (index >= 0) marks.splice(index, 1);
		if (next) marks.push(next);
		marks.sort((a, b) => a.start - b.start);
		return writeMarks(slug, marks)
			? { state: "saved", marks }
			: { state: "error" };
	}).catch(() => ({ state: "error" as const }));
}
