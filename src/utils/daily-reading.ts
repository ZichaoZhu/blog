import { shiftDay, today } from "./calendar-day";
import { noteSlugPattern } from "./note-model";

export const visitsKey = "goongmly:reading-days:v1";
export const firstDay = (end: string): string => shiftDay(end, -364);
export type Visit = { date: string; slugs: string[] };

export function isVisit(value: unknown): value is Visit {
	if (!value || typeof value !== "object") return false;
	const { date, slugs } = value as Visit;
	return (
		typeof date === "string" &&
		/^\d{4}-\d{2}-\d{2}$/.test(date) &&
		Number.isFinite(Date.parse(date)) &&
		new Date(date).toISOString().slice(0, 10) === date &&
		Array.isArray(slugs) &&
		slugs.every(
			(slug) => typeof slug === "string" && noteSlugPattern.test(slug),
		)
	);
}

// The existing shelf already records the latest visit. Only touch the journal
// on the first visit of a day, keeping the old lastRead when upgrading.
export function recordVisit(
	slug: string,
	previous: number,
	current: number,
	load: () => Visit[] | null,
	save: (days: Visit[]) => boolean,
): void {
	const date = today(new Date(current));
	const prior = previous ? today(new Date(previous)) : "";
	if (prior === date) return;
	const days = load();
	if (!days) return;
	const start = firstDay(date);
	const recent = days.filter((day) => day.date >= start);
	for (const key of [prior, date]) {
		if (key < start || key > date) continue;
		const day = recent.find((entry) => entry.date === key);
		if (!day) recent.push({ date: key, slugs: [slug] });
		else if (!day.slugs.includes(slug)) day.slugs.push(slug);
	}
	save(recent);
}
