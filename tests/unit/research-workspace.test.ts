import assert from "node:assert/strict";
import { test } from "node:test";
import { courses, topics } from "../../src/data/catalog";
import { buildKnowledgeIndex } from "../../src/utils/knowledge-model";
import { learningMap } from "../../src/utils/learning-map";
import {
	blankQuestion,
	isQuestion,
	researchCatalog,
	type Source,
} from "../../src/utils/research-workspace";
import {
	activity,
	isDraft,
	toPlainText,
	weeklyMarkdown,
	weekOf,
} from "../../src/utils/weekly-report";
import { makePost } from "../fixtures/knowledge";

test("week activity uses local calendar dates, publication wins over updates, no guessed dates", () => {
	const span = weekOf("2027-01-03");
	assert.deepEqual(span, { start: "2026-12-28", end: "2027-01-03" });
	assert.equal(weekOf("2027-01-04").start, "2027-01-04");
	assert.equal(weekOf("2024-02-29").end, "2024-03-03");
	const item: Source = { slug: "p", type: "paper", title: "[π] (A)" };
	assert.equal(activity(item, span), "补充");
	assert.equal(
		activity({ ...item, date: "2026-12-27", updatedAt: span.end }, span),
		"更新",
	);
	const publish = { ...item, date: span.start, updatedAt: span.end };
	assert.equal(activity(publish, span), "新增");
	const draft = weeklyMarkdown(span, [publish], [], [], "https://test.example");
	assert.doesNotMatch(draft, /批注|研究问题/);
	assert.equal(draft.match(/\/notes\/p\//g)?.length, 1);
	assert.match(
		toPlainText(draft),
		/\[π\] \(A\) \(https:\/\/test.example\/notes\/p\/\)/,
	);
	const report = weeklyMarkdown(
		span,
		[],
		[{ article: item, mark: { quote: "quote\nline", note: "<b>", start: 0 } }],
		[{ ...blankQuestion(), title: "想法", nextStep: "复核结果" }],
		"https://test.example",
	);
	assert.match(report, /> quote\n> line/);
	assert.ok(report.includes("\\<b\\>"));
	assert.match(report, /下周计划\n\n- 复核结果$/);
});

test("storage records require known stages, valid related slugs and Monday draft keys", () => {
	const q = { ...blankQuestion(), id: "a", title: "问题" };
	assert.ok(isQuestion(q));
	assert.ok(!isQuestion({ ...q, stage: "__proto__" }));
	assert.ok(!isQuestion({ ...q, related: ["../path"] }));
	assert.ok(isDraft({ id: "2026-12-28", text: "ok" }));
	assert.ok(!isDraft({ id: "2026-12-29", text: "ok" }));
	assert.ok(!isDraft({ id: "2026-13-42", text: "ok" }));
});
test("question sources never include empty notes or private citations", () => {
	const index = buildKnowledgeIndex(
		{
			projects: [],
			posts: [
				{
					...makePost("public", {
						type: "idea",
						research: { question: "公开问题", stage: "investigating" },
					}),
					links: ["draft", "empty", "hidden", "extra", "extra"],
				},
				makePost("draft", {
					visibility: "draft",
					research: { question: "未发表" },
				}),
				makePost("hidden", { visibility: "unlisted" }),
				makePost("empty", {}, false),
				makePost("extra"),
			],
		},
		{ courses, topics },
	);
	const { sources, questions } = researchCatalog(index);
	assert.equal(sources.length, 2);
	assert.equal(questions.length, 1);
	assert.equal(questions[0].stage, "investigating");
	assert.deepEqual(questions[0].related, ["public", "extra"]);
});

function paper(id: string, from?: string, hidden = false) {
	const evolution = from
		? { from, inherited: "基线", change: "方法" }
		: { series: "相邻研究" };
	return makePost(id, {
		type: "paper",
		visibility: hidden ? "unlisted" : "published",
		paper: { evolution },
	});
}
test("evolution follows authored relations even out of order, skips private chains and rejects loops", () => {
	const map = (posts: ReturnType<typeof makePost>[]) =>
		learningMap(
			buildKnowledgeIndex({ projects: [], posts }, { courses, topics }),
		);
	const { series } = map([
		paper("a", "b"),
		paper("b", "c"),
		paper("c"),
		paper("d", "e"),
		paper("e", "c", true),
	]);
	assert.equal(series.length, 1);
	assert.deepEqual(
		series[0].steps.map((n) => n.slug),
		["c", "b", "a"],
	);
	assert.throws(() => map([paper("a", "b"), paper("b", "a")]), /循环/);
});

test("weekly details are opt-out, use recorded results and never silently add local notes", () => {
	const index = buildKnowledgeIndex(
		{
			projects: [],
			posts: [
				makePost("paper-a", {
					type: "paper",
					paper: { comparison: { findings: "公开发现" } },
				}),
				makePost("exp", {
					type: "experiment",
					research: {
						dataset: "数据集一",
						metrics: "成功率",
						stage: "running",
						conclusion: "实验观察",
					},
				}),
				makePost("secret", {
					type: "experiment",
					visibility: "draft",
					research: { conclusion: "不可见" },
				}),
			],
		},
		{ courses, topics },
	);
	const { sources } = researchCatalog(index, "weekly");
	const render = (details: boolean) =>
		weeklyMarkdown(
			weekOf("2026-12-28"),
			sources,
			[],
			[],
			"https://test.example",
			details,
		);
	const full = render(true);
	assert.match(full, /公开发现/);
	assert.match(full, /评估指标 · 成功率/);
	assert.match(full, /阶段 · 进行中/);
	assert.match(full, /结论 · 实验观察/);
	assert.doesNotMatch(full, /不可见|secret/);
	assert.doesNotMatch(render(false), /公开发现|数据集一|成功率|实验观察/);
});
