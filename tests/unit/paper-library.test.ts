import assert from "node:assert/strict";
import test from "node:test";
import { noteDataSchema } from "../../src/content/schema";
import {
	comparisonCount,
	comparisonFields,
	type LibraryEntry,
	paperBibTeX,
	readingLabel,
	selectPapers,
} from "../../src/utils/paper-library";

const rows: LibraryEntry[] = [
	{
		title: "DeepMimic",
		slug: "deepmimic",
		date: "2026-02-01",
		description: "",
		tags: ["模仿学习"],
		directions: ["运动控制"],
		paper: {
			title: "DeepMimic: Example",
			year: 2018,
			authors: ["A B", "C D"],
			venue: "TOG",
			arxivUrl: "https://arxiv.org/abs/1804.02717v1",
			comparison: { task: "平衡" },
			readingStatus: "tree",
		},
	},
	{
		title: "AMP",
		slug: "amp",
		date: "2025-01-01",
		description: "",
		directions: [],
		paper: { year: 2022, doiUrl: "https://doi.org/10.1234/AMP" },
	},
	{
		title: "待归档",
		slug: "older",
		description: "",
		directions: [],
		paper: {},
	},
];
test("comparison coverage counts only recorded fields independently of author status", () => {
	const complete: LibraryEntry = {
		...rows[1],
		paper: {
			comparison: Object.fromEntries(comparisonFields.map((key) => [key, key])),
		},
	};
	assert.equal(comparisonCount(rows[2].paper), 0);
	assert.equal(comparisonCount(rows[0].paper), 1);
	assert.equal(comparisonCount(complete.paper), 6);
	assert.deepEqual(selectPapers([...rows, complete], "", "", "date", true), [
		complete,
	]);
	assert.deepEqual(
		selectPapers([...rows, complete], "", "tree", "date", true),
		[],
	);
});
test("library filters use author status independently of paper links or missing metadata", () => {
	assert.equal(readingLabel(), "未标注");
	assert.deepEqual(selectPapers(rows, "", "tree", "year"), [rows[0]]);
	assert.deepEqual(selectPapers(rows, "", "unknown", "oldest"), rows.slice(1));
	for (const q of [
		"arXiv:1804.02717v3",
		"https://arxiv.org/pdf/1804.02717",
		"运动控制 TOG",
		"平衡",
		"模仿学习 Example",
	])
		assert.deepEqual(selectPapers(rows, q, "", "date"), [rows[0]]);
	assert.deepEqual(selectPapers(rows, "DOI: 10.1234/AMP", "", "date"), [
		rows[1],
	]);
	assert.deepEqual(
		selectPapers(rows, "", "", "year").map((r) => r.slug),
		["amp", "deepmimic", "older"],
	);
	assert.deepEqual(
		selectPapers(rows, "", "", "date").map((r) => r.slug),
		["deepmimic", "amp", "older"],
	);
	assert.deepEqual(
		selectPapers(rows, "", "", "oldest").map((r) => r.slug),
		["deepmimic", "amp", "older"],
	);
});
test("BibTeX uses paper data, keeps capitalization and escapes reserved characters", () => {
	const bib = paperBibTeX({ ...rows[0].paper, title: "A&B #1: 50%_test" });
	assert.ok(bib.includes("title = {{A\\&B \\#1: 50\\%\\_test}}"));
	assert.ok(bib.includes("author = {A B and C D}"));
	assert.ok(bib.includes("eprint = {1804.02717}"));
	assert.ok(bib.includes("year = {2018}"));
	assert.doesNotMatch(bib, /2026|Goongmly|undefined|doi =/);
	assert.equal(paperBibTeX({}), "");
});
test("invalid paper status and blank comparisons are rejected at front matter parsing", () => {
	const base = { id: "abc", slug: "abc", title: "Test", type: "paper" };
	assert.ok(
		noteDataSchema.safeParse({
			...base,
			paper: { readingStatus: "read", comparison: { task: "定位" } },
		}).success,
	);
	for (const paper of [
		{ readingStatus: "raw" },
		{ comparison: { task: "  " } },
	])
		assert.equal(noteDataSchema.safeParse({ ...base, paper }).success, false);
});
