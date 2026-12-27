import { type ReaderMark, readList, validSlug } from "./reader-store";
import { saveEntry } from "./research-workspace";

export const cardsKey = "goongmly:review-cards:v1";
export type CardSource = {
	slug: string;
	anchor?: Pick<ReaderMark, "start" | "quote">;
};
export interface ReviewCard extends CardSource {
	id: string;
	front: string;
	back: string;
	createdAt: number;
	updatedAt: number;
	reviews: number;
	reviewedAt: number;
	dueAt: number;
	intervalDays: number;
}

function hasText(value: unknown): boolean {
	return typeof value === "string" && !!value.trim();
}
function natural(value: number): boolean {
	return Number.isSafeInteger(value) && value >= 0;
}
function timestamp(value: number): boolean {
	return natural(value) && Number.isFinite(new Date(value).getTime());
}

export function isReviewCard(value: unknown): value is ReviewCard {
	if (!value || typeof value !== "object") return false;
	const c = value as ReviewCard;
	return (
		validSlug(c.id) &&
		(c.slug === "" || validSlug(c.slug)) &&
		(c.anchor === undefined ||
			(!!c.slug &&
				!!c.anchor &&
				natural(c.anchor.start) &&
				hasText(c.anchor.quote))) &&
		hasText(c.front) &&
		hasText(c.back) &&
		timestamp(c.createdAt) &&
		timestamp(c.updatedAt) &&
		timestamp(c.reviewedAt) &&
		timestamp(c.dueAt) &&
		natural(c.reviews) &&
		natural(c.intervalDays) &&
		c.intervalDays <= 365
	);
}
export const readCards = (): ReviewCard[] | null =>
	readList(cardsKey, isReviewCard);

export function saveCard(
	previous: ReviewCard | undefined,
	next?: ReviewCard,
): Promise<ReviewCard[]> {
	return saveEntry(cardsKey, isReviewCard, previous, next);
}

export function writeCard(
	input: CardSource & Pick<ReviewCard, "front" | "back">,
	previous?: ReviewCard,
	now: number = Date.now(),
): ReviewCard {
	const { front, back, slug, anchor } = input;
	if (!front.trim() || !back.trim()) throw Error("请填写卡片正面和背面。");
	return {
		...(previous ?? {
			id: Array.from(crypto.getRandomValues(new Uint32Array(3))).join("-"),
			createdAt: now,
			dueAt: now,
			reviewedAt: 0,
			reviews: 0,
			intervalDays: 0,
		}),
		front: front.trim(),
		back: back.trim(),
		slug,
		anchor,
		updatedAt: now,
	};
}

export const grades = ["忘记了", "困难", "记得", "非常简单"] as const;
export type Grade = (typeof grades)[number];

export function interval(days: number, grade: Grade): number {
	switch (grade) {
		case "忘记了":
			return 0;
		case "困难":
			return Math.min(365, Math.max(1, Math.ceil(days * 1.2)));
		case "记得":
			return Math.min(365, Math.max(2, days * 2));
		case "非常简单":
			return Math.min(365, Math.max(4, days * 3));
	}
}

// Keep daily reminders at the same local hour across daylight-saving changes.
export function gradeCard(
	card: ReviewCard,
	grade: Grade,
	now: number = Date.now(),
): ReviewCard {
	const days = interval(card.intervalDays, grade);
	const due = new Date(now);
	if (days) due.setDate(due.getDate() + days);
	else due.setTime(now + 10 * 60 * 1000);
	return {
		...card,
		intervalDays: days,
		dueAt: due.getTime(),
		reviewedAt: now,
		reviews: card.reviews + 1,
		updatedAt: now,
	};
}

export function sourceUrl(card: ReviewCard): string {
	return `/notes/${card.slug}/${card.anchor ? `#review-${card.id}` : ""}`;
}
