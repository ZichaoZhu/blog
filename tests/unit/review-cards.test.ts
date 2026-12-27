import assert from "node:assert/strict";
import { test } from "node:test";
import {
	gradeCard,
	grades,
	interval,
	isReviewCard,
	sourceUrl,
	writeCard,
} from "../../src/utils/review-cards";

const now = new Date(2026, 2, 7, 15, 30).getTime();
const source = {
	slug: "paper-a",
	anchor: { start: 0, quote: "private excerpt" },
	front: " Which?  ",
	back: " Answer. ",
};

test("new questions are due immediately; source links expose only the id", () => {
	const card = writeCard(source, undefined, now);
	assert.ok(isReviewCard(card));
	assert.equal(card.front, "Which?");
	assert.equal(card.back, "Answer.");
	assert.equal(card.dueAt, now);
	assert.equal(card.reviews, 0);
	assert.equal(sourceUrl(card), `/notes/paper-a/#review-${card.id}`);
	assert.throws(() => writeCard({ ...source, front: "  " }), /正面/);
	assert.throws(() => writeCard({ ...source, back: "\n " }), /背面/);
});

test("grading uses local calendar days, grows the intervals, and restarts a missed card after ten minutes", () => {
	const card = writeCard(source, undefined, now);
	assert.deepEqual(
		grades.map((g) => interval(0, g)),
		[0, 1, 2, 4],
	);
	assert.deepEqual(
		grades.map((g) => interval(5, g)),
		[0, 6, 10, 15],
	);
	assert.deepEqual(
		grades.map((g) => interval(365, g)),
		[0, 365, 365, 365],
	);
	const first = gradeCard(card, "记得", now);
	assert.equal(first.dueAt, new Date(2026, 2, 9, 15, 30).getTime());
	assert.equal(first.reviewedAt, now);
	assert.equal(card.reviews, 0);
	const next = gradeCard(first, "非常简单", first.dueAt);
	assert.equal(next.dueAt, new Date(2026, 2, 15, 15, 30).getTime());
	const missed = gradeCard(next, "忘记了", next.dueAt);
	assert.equal(missed.dueAt - next.dueAt, 600_000);
	assert.equal(missed.reviews, 3);
	assert.equal(gradeCard(missed, "记得", missed.dueAt).intervalDays, 2);
});

test("edits retain schedule and identity; unlinked cards need no article", () => {
	const old = gradeCard(writeCard(source, undefined, now), "困难", now);
	const changed = writeCard(
		{ slug: "paper-b", front: "How?", back: "A" },
		old,
		now + 1,
	);
	assert.equal(changed.id, old.id);
	assert.equal(changed.reviews, old.reviews);
	assert.equal(changed.dueAt, old.dueAt);
	assert.equal(changed.createdAt, old.createdAt);
	assert.equal(changed.updatedAt, now + 1);
	assert.equal(changed.anchor, undefined);
	assert.equal(sourceUrl(changed), "/notes/paper-b/");
	assert.ok(isReviewCard(writeCard({ slug: "", front: "Q", back: "A" })));
});

test("reject malformed local, backup or sync card input", () => {
	const card = writeCard(source);
	for (const bad of [
		{ slug: "../a" },
		{ slug: "" },
		{ id: "" },
		{ front: " " },
		{ back: 1 },
		{ anchor: null },
		{ anchor: { start: -1, quote: "A" } },
		{ anchor: { start: 0, quote: "" } },
		{ dueAt: 9e15 },
		{ createdAt: 0.1 },
		{ reviews: -1 },
		{ intervalDays: "2" },
	])
		assert.equal(isReviewCard({ ...card, ...bad }), false);
});
