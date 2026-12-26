import { readList, saveList, validSlug, withReadingLock } from "./reader-store";

export interface ReadingChoice {
	slug: string;
	title: string;
	label: string;
}
export type NotePair = [string, string];
export const pairsKey = "goongmly:reading-pairs:v1";
export const readPairs = (): NotePair[] | null =>
	readList(
		pairsKey,
		(pair): pair is NotePair =>
			Array.isArray(pair) &&
			pair.length === 2 &&
			pair.every(validSlug) &&
			pair[0] !== pair[1],
	);

export function includesPair(
	pairs: NotePair[],
	[first, second]: NotePair,
): boolean {
	return pairs.some(([a, b]) => a === first && b === second);
}

export function savePair(
	pair: NotePair,
	selected: boolean,
): Promise<NotePair[] | null> {
	return withReadingLock(() => {
		const pairs = readPairs();
		if (!pairs) return null;
		const others = pairs.filter(([a, b]) => a !== pair[0] || b !== pair[1]);
		if (selected) others.unshift(pair);
		return saveList(pairsKey, others) ? others : null;
	});
}
