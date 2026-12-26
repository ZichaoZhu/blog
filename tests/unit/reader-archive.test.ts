import assert from "node:assert/strict";
import test from "node:test";
import {
	exportMarkdown,
	parseArchive,
	planImport,
	type ReaderArchive,
} from "../../src/utils/reader-archive";

const row = {
	slug: "rl",
	progress: 43,
	lastRead: 1,
	bookmarkedAt: 10,
	folder: "待复现",
};
const first = { start: 12, quote: "hello", note: "保留我" };
const local: ReaderArchive = {
	format: "goongmly-reading",
	version: 1,
	reading: [row],
	articles: [{ slug: "rl", marks: [first] }],
};

test("reading backup accepts original highlights but rejects ambiguous or unsafe input", () => {
	assert.deepEqual(parseArchive(JSON.stringify(local)), local);
	const invalid = [
		null,
		{},
		{ ...local, version: 2 },
		{ ...local, reading: [row, row] },
		{ ...local, reading: [{ ...row, progress: 120 }] },
		{ ...local, articles: [{ slug: "../not-a-post", marks: [first] }] },
		{ ...local, articles: [{ slug: "rl", marks: [first, first] }] },
		{
			...local,
			articles: [
				{ slug: "rl", marks: [{ ...first, note: "", highlighted: false }] },
			],
		},
	];
	for (const item of invalid)
		assert.throws(() => parseArchive(JSON.stringify(item)), /无法导入/);
	assert.throws(() => parseArchive("!"), /无法导入/);
});

test("merging does not overwrite marks, positions or folders, and is repeatable", () => {
	const file: ReaderArchive = {
		...local,
		reading: [
			{ ...row, progress: 85, folder: "other" },
			{ ...row, slug: "new" },
		],
		articles: [
			{
				slug: "rl",
				marks: [
					{ ...first, note: "冲突" },
					{ ...first, start: 3 },
				],
			},
		],
	};
	const next = planImport(local, file);
	assert.equal(next.added, 1);
	assert.equal(next.conflicts, 1);
	assert.equal(next.bookmarks, 1);
	assert.deepEqual(next.reading[0], row);
	assert.deepEqual(next.changed[0].marks, [{ ...first, start: 3 }, first]);
	const repeat = planImport(
		{ ...local, reading: next.reading, articles: next.changed },
		file,
	);
	assert.equal(repeat.added + repeat.history + repeat.bookmarks, 0);
	assert.equal(repeat.duplicates, 1);
	assert.equal(repeat.conflicts, 1);
});

test("Markdown includes article link, quoted lines, and literal user input", () => {
	const output = exportMarkdown(
		{
			...local,
			articles: [
				{
					slug: "rl",
					marks: [{ ...first, quote: "a\nb", note: "<b>文字</b>" }],
				},
			],
		},
		new Map([["rl", "强化学习"]]),
		"https://example.org",
	);
	assert.ok(output.includes("[强化学习](https://example.org/notes/rl/)"));
	assert.ok(output.includes("> a\n> b"));
	assert.ok(!output.includes("<b>"));
	assert.ok(output.includes("文字"));
});
