import assert from "node:assert/strict";
import test from "node:test";
import type { NoteData, NoteRecord } from "../../src/utils/note-model";
import {
	noteFilters,
	paperAnalysisUrl,
	paperDirections,
	relatedPapers,
} from "../../src/utils/paper-discovery";
import { paperIdentifier } from "../../src/utils/search-utils";

function paper(slug: string, data: Partial<NoteData> = {}): NoteRecord {
	return {
		entryId: slug,
		hasBody: true,
		data: {
			id: slug,
			slug,
			title: slug,
			description: "",
			author: "Goongmly",
			type: "paper",
			contentKind: "note",
			visibility: "published",
			topics: ["robotics"],
			tags: ["VLA"],
			...data,
		},
	};
}

test("arXiv versions and DOI links match complete identifiers, not unrelated numeric text", () => {
	for (const query of [
		"2612.12448",
		"arXiv:2612.12448v2",
		"https://arxiv.org/pdf/2612.12448v1.pdf?download=1",
	])
		assert.equal(paperIdentifier(query), "2612.12448");
	assert.equal(paperIdentifier("DOI: 10.1109/ICRA.123"), "10.1109/icra.123");
	assert.equal(
		paperIdentifier("https://doi.org/10.1109/ICRA.123"),
		"10.1109/icra.123",
	);
	for (const term of [
		"2026",
		"2026.12.08",
		"see 2612.12448",
		"https://other.org/abs/2612.12448",
	])
		assert.equal(paperIdentifier(term), undefined);
});

test("tags, scholarly metadata and public trees are independent of the topic and writing date", () => {
	const data = paper("example", {
		date: "2026-01-01",
		tags: [" VLA ", "VLA", " ", "C++", "过程奖励"],
		paper: {
			year: 2024,
			arxivUrl: "https://arxiv.org/abs/2401.00001v1",
			venue: "RSS",
		},
	}).data;
	const filters = noteFilters(data, false);
	assert.deepEqual(
		filters.filter((item) => item.startsWith("tag:")),
		["tag:VLA", "tag:C++", "tag:过程奖励"],
	);
	assert.deepEqual(
		paperDirections(data).map((d) => d.id),
		["vla", "reward-learning"],
	);
	for (const key of [
		"tree:no",
		"year:2024",
		"venue:RSS",
		"identifier:2401.00001",
		"direction:vla",
		"topic:robotics",
	])
		assert.ok(filters.includes(key));
	assert.ok(!filters.includes("year:2026"));
	assert.equal(paperAnalysisUrl(data, "### 论文解析树\n链接待补。"), undefined);
	for (const url of [
		"/paper-notes/rax/analysis-tree.md",
		"https://alidocs.dingtalk.com/i/nodes/abcd?utm_scene=test",
	])
		assert.equal(
			paperAnalysisUrl(data, "[查看完整的论文解析树](" + url + ")"),
			url,
		);
});

test("public series neighbors come first and related reading cannot expose drafts, unlisted or empty notes", () => {
	const current = paper("pi0-reading");
	const others = [
		paper("pi05-reading"),
		paper("pi-overview"),
		paper("one"),
		paper("two"),
		current,
		paper("private", { visibility: "unlisted" }),
		paper("draft", { visibility: "draft" }),
		{ ...paper("empty"), hasBody: false },
		paper("other", { type: "log" }),
	];
	const results = relatedPapers(current.data, others);
	assert.deepEqual(
		results.map((r) => r.data.slug),
		["pi-overview", "pi05-reading", "one"],
	);
	assert.deepEqual(
		results.slice(0, 2).map((r) => r.reason),
		["系列上一篇", "系列下一篇"],
	);
	assert.equal(relatedPapers(current.data, others.slice(4)).length, 0);
});
