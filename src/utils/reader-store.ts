/** Only public identifiers and position data go into the shared reading shelf. */
export interface ReadingRecord {
	slug: string;
	progress: number;
	lastRead: number;
	bookmarkedAt: number;
}
export interface ReaderMark {
	start: number;
	quote: string;
	note: string;
	/** Existing entries have an implicit highlight. A note can also stand alone. */
	highlighted?: boolean;
}
export const READING_CHANGE = "goongmly:reading-change";
const shelf = "goongmly:reading:v1";
export const marksKey = (slug: string) => `goongmly:annotations:v1:${slug}`;
const isNatural = (x: unknown): x is number =>
	typeof x === "number" && Number.isSafeInteger(x) && x >= 0;
function isRecord(x: unknown): x is ReadingRecord {
	if (!x || typeof x !== "object") return false;
	const r = x as Partial<ReadingRecord>;
	return (
		typeof r.slug === "string" &&
		!!r.slug &&
		isNatural(r.progress) &&
		r.progress <= 100 &&
		isNatural(r.lastRead) &&
		isNatural(r.bookmarkedAt)
	);
}
function isMark(x: unknown): x is ReaderMark {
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
function readList<T>(key: string, valid: (x: unknown) => x is T): T[] | null {
	try {
		const data: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
		return Array.isArray(data) && data.every(valid) ? data : null;
	} catch {
		return null;
	}
}
function saveList(key: string, items: ReadingRecord[] | ReaderMark[]): boolean {
	try {
		if (items.length) localStorage.setItem(key, JSON.stringify(items));
		else localStorage.removeItem(key);
		return true;
	} catch {
		return false;
	}
}
export const readReadingRecords = (): ReadingRecord[] =>
	readList(shelf, isRecord) ?? [];
export const readMarks = (slug: string): ReaderMark[] | null =>
	readList(marksKey(slug), isMark);
export const saveMarks = (slug: string, marks: ReaderMark[]): boolean =>
	saveList(marksKey(slug), marks);
function update(slug: string, fields: Partial<ReadingRecord>): boolean {
	const items = readList(shelf, isRecord);
	if (!items) return false;
	let record = items.find((r) => r.slug === slug);
	if (!record) {
		record = { slug, progress: 0, lastRead: 0, bookmarkedAt: 0 };
		items.push(record);
	}
	Object.assign(record, fields);
	if (!saveList(shelf, items)) return false;
	window.dispatchEvent(new Event(READING_CHANGE));
	return true;
}
export const setBookmarked = (slug: string, active: boolean): boolean =>
	update(slug, { bookmarkedAt: active ? Date.now() : 0 });
export const rememberReading = (slug: string, progress?: number): boolean =>
	update(slug, {
		lastRead: Date.now(),
		...(progress === undefined ? {} : { progress }),
	});
