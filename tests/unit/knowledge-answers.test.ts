import assert from "node:assert/strict";
import test from "node:test";
import {
	type Evidence,
	parsePoints,
	passageFor,
	rankSources,
} from "../../src/utils/knowledge-answers";
import type { NoteSummary } from "../../src/utils/note-model";

const source: Evidence = {
	title: "测试笔记",
	slug: "test",
	url: "/notes/test/",
	passage: "研究目标\n实际方法\n局限",
	reviewText: "来自原文的答案",
	lead: "实际方法",
};
test("an explicit question and its answer outrank a later paragraph repeating the title words", () => {
	const passage = passageFor(
		[
			"温度怎样改变软标签？对原始分数做变换。",
			"温度过高时，分布会趋近均匀。",
			"真实标签和温度也出现在蒸馏损失中。",
		],
		"知识蒸馏",
		["知识", "蒸馏", "温度", "标签"],
	);
	assert.match(passage, /趋近均匀/);
	assert.doesNotMatch(passage, /损失/);
});
test("AI selections cannot add titles, body text or links, skip sources or cite a missing passage", () => {
	const sources = [source, { ...source, lead: undefined }];
	assert.deepEqual(
		parsePoints(
			{ S1: { selected: [3], text: "伪造事实" }, S2: { selected: [2, 2] } },
			sources,
			"answer",
		),
		[
			{ source: 1, text: "实际方法\n局限" },
			{ source: 2, text: "实际方法" },
		],
	);
	assert.throws(() =>
		parsePoints({ S1: { selected: [1] } }, sources, "answer"),
	);
	for (const selected of [[0], [4], [1.5], ["1"], [], null])
		assert.throws(() => parsePoints({ S1: { selected } }, [source], "answer"));
	assert.deepEqual(
		parsePoints(
			{ S1: { question: "原理是什么？", text: "伪造答案" } },
			[source],
			"quiz",
		),
		[{ source: 1, question: "原理是什么？", text: source.reviewText }],
	);
});
test("full text is always joined to the public catalog, and a missing topic returns no sources", () => {
	const note: NoteSummary = {
		id: "test",
		title: source.title,
		slug: "test",
		url: source.url,
		description: "一些介绍",
		type: "course",
		topics: [],
	};
	const hit = {
		url: note.url,
		content: "在这里解释测试。梯度下降会调整参数。",
		meta: { title: source.title },
		excerpt: "在这里解释测试。",
	};
	const result = rankSources(
		"梯度下降",
		"answer",
		[note],
		[],
		[hit, { ...hit, url: "/notes/hidden/" }],
	);
	assert.deepEqual(
		result.map((s) => s.slug),
		["test"],
	);
	assert.match(
		passageFor([hit.content], note.title, ["梯度", "下降"]),
		/梯度下降/,
	);
	assert.equal(rankSources("超导量子纠错", "answer", [note], []).length, 0);
	assert.equal(rankSources("梯度下降", "papers", [note], [], [hit]).length, 0);
});
