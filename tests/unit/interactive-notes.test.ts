import assert from "node:assert/strict";
import { test } from "node:test";
import { lessons } from "../../src/data/interactive-lessons";
import { hiragana, katakana, romaji } from "../../src/data/kana";
import {
	attention,
	convolve,
	descent,
	filters,
	patch,
	softened,
	softmax,
	teacher,
	values,
} from "../../src/utils/lesson-math";

test("every interactive chapter has a distinct note and example", () => {
	assert.equal(new Set(lessons.map((l) => l.slug)).size, lessons.length);
	assert.equal(new Set(lessons.map((l) => l.kind)).size, lessons.length);
});

test("temperature 1 reproduces the note and increasing temperature softens the same distribution", () => {
	softened(1).forEach((p, i) => {
		assert(Math.abs(p - teacher[i]) < 1e-12);
	});
	let previous = 1;
	for (let i = 5; i <= 100; i++) {
		const [cat, dog, car] = softened(i / 10);
		assert(Math.abs(cat + dog + car - 1) < 1e-12);
		assert(cat > dog && dog > car && car > 0);
		assert(cat < previous);
		previous = cat;
	}
	assert.deepEqual(softmax([1000, 1000], 0.5), [0.5, 0.5]);
});

test("scaled dot product follows the key direction and scalar values", () => {
	const central = attention(0);
	assert.equal(central.weights[0], central.weights[2]);
	assert(central.weights[1] > central.weights[0]);
	assert(Math.abs(central.output - 2 - central.weights[2]) < 1e-12);
	assert(attention(-3).output < 1.1);
	assert(attention(3).output > 3.8);
});

test("the goal reward propagates a single legal grid step per iteration", () => {
	assert.deepEqual(values(0.5, 1), [0, 0, 0, 0, 0, 1, 0, 1, 0]);
	assert.equal(values(0.5, 3)[0], 0);
	assert.deepEqual(values(0.5, 4), [0.125, 0.25, 0.5, 0.25, 0, 1, 0.5, 1, 0]);
	assert.deepEqual(values(0.9, 4), values(0.9, 5));
});

test("one-dimensional descent covers convergence, oscillation and divergence", () => {
	assert.deepEqual(descent(0.5, 2), [3, 1.5, 0.75]);
	assert.deepEqual(descent(1, 2), [3, 0, 0]);
	assert.deepEqual(descent(2, 2), [3, -3, 3]);
	assert(descent(2.2, 2)[2] > 3);
});

test("the kernel slides over a 5x5 image without padding", () => {
	assert.deepEqual(patch(8), [12, 13, 14, 17, 18, 19, 22, 23, 24]);
	assert.deepEqual(convolve(filters[0].weights), [2, 2, 0, 3, 3, 0, 2, 2, 0]);
	assert.deepEqual(
		convolve(filters[1].weights),
		[1, 2, 3, 0, 0, 0, -1, -2, -3],
	);
});

test("the quiz maps all 46 basic kana to distinct answers", () => {
	for (const group of [hiragana, katakana, romaji]) {
		assert.equal(group.length, 46);
		assert.equal(new Set([...group]).size, 46);
	}
	assert.equal(romaji[hiragana.indexOf("し")], "shi");
	assert.equal(romaji[katakana.indexOf("ツ")], "tsu");
});
