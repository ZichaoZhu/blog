import assert from "node:assert/strict";
import { test } from "node:test";
import {
	activitySources,
	activityYear,
	type Metric,
	readingDays,
} from "../../src/utils/activity-chart";
import {
	isVisit,
	recordVisit,
	type Visit,
} from "../../src/utils/daily-reading";
import type { KnowledgeItem } from "../../src/utils/knowledge-model";
import {
	blankEntry,
	isEntry,
	nextStep,
	prepareEntry,
	selectEntries,
	steps,
} from "../../src/utils/research-inbox";
import { makePost, makeProject } from "../fixtures/knowledge";

const end = "2024-03-01";
const post = (p: ReturnType<typeof makePost>): KnowledgeItem => ({
	kind: "post",
	key: p.data.slug,
	post: p,
	url: `/notes/${p.data.slug}/`,
});
const sources = activitySources([
	post(makePost("a", { date: end, type: "paper" }, true, 23)),
	post(makePost("b", { date: "2024-02-29", type: "log" }, true, 15)),
	post(
		makePost(
			"c",
			{ date: end, type: "log", research: { kind: "guide" } },
			true,
			10,
		),
	),
	post(makePost("d", { date: undefined, updatedAt: end, type: "paper" })),
	post(makePost("e", { date: "2023-03-02", type: "paper" })),
	post(makePost("f", { date: "2024-03-02", type: "paper" })),
	{
		kind: "project",
		key: "g",
		url: "/projects/g/",
		project: makeProject("g", { published: new Date(end) }),
	},
]);
test("year uses publication dates only, includes leap day, distinguishes logs and current note words", () => {
	const counts = (metric: Metric): number =>
		activityYear(sources, metric, end).reduce((n, d) => n + d.count, 0);
	const days = activityYear(sources, "posts", end);
	assert.equal(days.length, 365);
	assert.equal(days[0].date, "2023-03-03");
	assert.equal(days[363].date, "2024-02-29");
	assert.equal(days[364].count, 3);
	assert.equal(counts("posts"), 4);
	assert.equal(counts("papers"), 1);
	assert.equal(counts("logs"), 1);
	assert.equal(counts("words"), 48);
});

test("journal skips progress writes, retains known prior visits and prunes obsolete dates", () => {
	const ts = (date: string): number => new Date(`${date}T12:00:00`).getTime();
	let visits: Visit[] = [{ date: "2022-12-15", slugs: ["a"] }];
	let reads = 0;
	const record = (previous: number): void =>
		recordVisit(
			"a",
			previous,
			ts(end),
			() => {
				reads++;
				return visits;
			},
			(next) => {
				visits = next;
				return true;
			},
		);
	record(ts("2024-02-29"));
	record(ts(end) - 3000);
	assert.equal(reads, 1);
	assert.deepEqual(visits, [
		{ date: "2024-02-29", slugs: ["a"] },
		{ date: end, slugs: ["a"] },
	]);
	assert.ok(visits.every(isVisit));
	assert.ok(!isVisit({ date: "2023-02-29", slugs: ["a"] }));
	assert.ok(!isVisit({ date: end, slugs: ["../"] }));
	const all = readingDays(
		visits,
		["a", "d", "missing"].map((slug) => ({
			slug,
			progress: 1,
			lastRead: ts(end),
			bookmarkedAt: 0,
		})),
	);
	const days = activityYear(sources, "reading", end, all);
	assert.equal(days[363].count, 1);
	assert.equal(days[364].count, 2);
	recordVisit(
		"a",
		0,
		ts(end),
		() => null,
		() => assert.fail("corrupt history was overwritten"),
	);
});

test("inbox accepts quick arXiv captures, keeps versions and detects equivalent archived identifiers", () => {
	const record = prepareEntry(
		{ ...blankEntry(), url: "arXiv:1706.03762v1" },
		[],
	);
	assert.equal(record.url, "https://arxiv.org/abs/1706.03762v1");
	assert.equal(record.title, "arXiv 1706.03762");
	assert.ok(isEntry(record));
	assert.throws(
		() =>
			prepareEntry(
				{ ...blankEntry(), url: "https://arxiv.org/pdf/1706.03762v3.pdf" },
				[{ ...record, archived: true }],
			),
		/归档/,
	);
	assert.equal(
		prepareEntry({ ...record, title: "Attention" }, [record]).title,
		"Attention",
	);
	assert.equal(nextStep(record), "queued");
	assert.deepEqual(steps("paper"), [
		"discovered",
		"queued",
		"tree",
		"read",
		"studied",
		"noted",
		"reproduced",
	]);
	assert.equal(nextStep({ ...record, stage: "reproduced" }), undefined);
	assert.equal(
		selectEntries(
			[record],
			false,
			"paper",
			"https://arxiv.org/pdf/1706.03762.pdf",
			new Map(),
		).length,
		1,
	);
	assert.throws(() => prepareEntry(blankEntry(), []), /标题/);
	for (const url of [
		"javascript:alert(1)",
		"data:text/html,test",
		"https://name:pw@example.com",
		"/test",
	]) {
		assert.throws(() => prepareEntry({ ...blankEntry(), url }, []), /链接/);
		assert.ok(!isEntry({ ...record, url }));
	}
	assert.ok(!isEntry({ ...record, kind: "__proto__" }));
	assert.ok(!isEntry({ ...record, related: ["bad/slug"] }));
});
test("inbox filters ideas by notes, labels and linked titles", () => {
	const idea = prepareEntry(
		{
			...blankEntry(),
			title: "新假设",
			kind: "idea",
			stage: "pending",
			note: "对照组",
			related: ["a"],
		},
		[],
	);
	const names = new Map([["a", "Attention"]]);
	assert.ok(isEntry(idea));
	assert.ok(!isEntry({ ...idea, stage: "tree" }));
	assert.equal(
		selectEntries([idea], false, "idea", "对照组 待处理 attention", names)
			.length,
		1,
	);
	assert.equal(selectEntries([idea], false, "material", "", names).length, 0);
	assert.equal(selectEntries([idea], true, "", "", names).length, 0);
});
