import assert from "node:assert/strict";
import { test } from "node:test";
import { saveEntry } from "../../src/features/reading/entry-store";
import {
	blankEntry,
	inboxKey,
	isEntry,
	prepareEntry,
} from "../../src/utils/research-inbox";

// Run the queued write only after another tab has changed the stored list.
test("entry writes check duplicates and stale edits against the locked list, leaving failures untouched", async (t) => {
	let stored: string | null = null;
	let release!: () => void;
	const lock = new Promise<void>((resolve) => {
		release = resolve;
	});
	const storage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
	const locks = Object.getOwnPropertyDescriptor(navigator, "locks");
	t.after(() => {
		if (storage) Object.defineProperty(globalThis, "localStorage", storage);
		else Reflect.deleteProperty(globalThis, "localStorage");
		if (locks) Object.defineProperty(navigator, "locks", locks);
		else Reflect.deleteProperty(navigator, "locks");
	});
	Object.defineProperty(globalThis, "localStorage", {
		configurable: true,
		value: {
			getItem: () => stored,
			setItem: (_: string, data: string) => {
				stored = data;
			},
			removeItem: () => {
				stored = null;
			},
		},
	});
	Object.defineProperty(navigator, "locks", {
		configurable: true,
		value: { request: (_: string, change: () => unknown) => lock.then(change) },
	});

	const draft = { ...blankEntry(), url: "https://example.org" };
	const pending = saveEntry(inboxKey, isEntry, undefined, draft, prepareEntry);
	const other = prepareEntry(
		{ ...draft, archived: true, title: "From another tab" },
		[],
	);
	stored = JSON.stringify([other]);
	release();
	await assert.rejects(pending, /归档中收录《From another tab》/);
	assert.equal(stored, JSON.stringify([other]));

	const edited = { ...other, title: "Edited" };
	await saveEntry(inboxKey, isEntry, other, edited, prepareEntry);
	await assert.rejects(
		saveEntry(inboxKey, isEntry, other, undefined),
		/另一窗口/,
	);
	assert.equal(stored, JSON.stringify([edited]));
	await saveEntry(inboxKey, isEntry, edited, undefined);
	assert.equal(stored, null);

	stored = "[{}]";
	await assert.rejects(
		saveEntry(inboxKey, isEntry, undefined, draft, prepareEntry),
		/无法读取/,
	);
	assert.equal(stored, "[{}]");
});
