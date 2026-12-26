import assert from "node:assert/strict";
import { test } from "node:test";
import {
	type EffectsInput,
	resolveEffectsState,
	shouldPlayBackground,
} from "../../src/utils/effects-state";

const input: EffectsInput = {
	savedChoice: null,
	reducedMotion: false,
	saveData: false,
	visible: true,
};

test("saved choices, system settings, data saver and background independently lower effects", () => {
	const off = { enabled: false, allowVideoPreload: false };
	const manual = { enabled: true, allowVideoPreload: false };
	assert.deepEqual(resolveEffectsState(input), {
		enabled: true,
		allowVideoPreload: true,
	});
	assert.deepEqual(resolveEffectsState({ ...input, savedChoice: "off" }), off);
	assert.deepEqual(resolveEffectsState({ ...input, reducedMotion: true }), off);
	assert.deepEqual(resolveEffectsState({ ...input, saveData: true }), manual);
	assert.deepEqual(
		resolveEffectsState({ ...input, savedChoice: "on", reducedMotion: true }),
		manual,
	);
	assert.deepEqual(
		resolveEffectsState({ ...input, savedChoice: "on", visible: false }),
		off,
	);
});

test("only a ready desktop homepage can start background video automatically", () => {
	const state = resolveEffectsState(input);
	assert.equal(shouldPlayBackground(state, "auto", true, true, true), true);
	assert.equal(shouldPlayBackground(state, "auto", false, true, true), false);
	assert.equal(shouldPlayBackground(state, "auto", true, false, true), false);
	assert.equal(shouldPlayBackground(state, "auto", true, true, false), false);
	assert.equal(shouldPlayBackground(state, "pause", true, true, true), false);
	const saver = resolveEffectsState({ ...input, saveData: true });
	assert.equal(shouldPlayBackground(saver, "auto", true, true, true), false);
	assert.equal(shouldPlayBackground(saver, "play", false, true, false), true);
	assert.equal(shouldPlayBackground(state, "play", false, false, true), false);
	assert.equal(shouldPlayBackground(state, "play", true, false, true), false);
	assert.equal(shouldPlayBackground(state, "play", true, true, false), true);
	const hidden = resolveEffectsState({ ...input, visible: false });
	assert.equal(shouldPlayBackground(hidden, "play", true, true, true), false);
});
