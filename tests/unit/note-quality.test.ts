import assert from "node:assert/strict";
import { test } from "node:test";
import {
	checkNoteQuality,
	formatNoteWarnings,
} from "../../scripts/note-quality";
import { makeNote } from "../fixtures/notes";

test("quality checks report original source lines for headings, placeholders and all supported image forms", async () => {
	const body = [
		"## 父章节",
		"### 子小节",
		"![实物对照](good.png)",
		"",
		"![image-20260118150402291](example.png)",
		"",
		"![NotebookLM Mind Map (2)](./assets/NotebookLM Mind Map (2).png)",
		"",
		"![](empty.png)",
		"",
		"<div>",
		'<img src="missing.png">',
		"</div>",
		"",
		"解析树已整理，分享链接待补。",
		"",
		"## 待讨论",
		"<!-- unpublished answer -->",
		"## 思考",
	].join("\r\n");
	const raw = '---\r\ndate: "2026-12-01"\r\n---\r\n' + body;
	const warnings = await checkNoteQuality(
		makeNote({ date: "2026-12-01" }),
		raw,
		body,
		"2026-12-01",
	);
	assert.deepEqual(
		warnings.sort((a, b) => a.line - b.line).map((w) => [w.kind, w.line]),
		[
			["generatedAlt", 8],
			["generatedAlt", 10],
			["missingAlt", 12],
			["missingAlt", 15],
			["placeholder", 18],
			["emptySection", 20],
			["emptySection", 22],
		],
	);
	assert.match(formatNoteWarnings(warnings, true), /test:8, 10/);
	assert.doesNotMatch(formatNoteWarnings(warnings, false), /test:/);
});

test("quality checks ignore code, math, subheadings with content and unpublished text", async () => {
	const body =
		"## 方法\n### 计算\n```md\n## 标题\n![](a.png) TODO\n```\n\n$$\nTODO\n$$\n";
	assert.deepEqual(
		await checkNoteQuality(
			makeNote({ date: "2026-01-01" }),
			body,
			body,
			"2026-12-01",
		),
		[],
	);
	for (const note of [
		makeNote({ visibility: "draft" }),
		makeNote({ visibility: "unlisted" }),
		makeNote({ contentKind: "collection" }),
		makeNote({}, false),
	])
		assert.deepEqual(await checkNoteQuality(note, "## 空白", "## 空白"), []);
});

test("calendar and summary checks never invent a publication date or change the text", async () => {
	const body = "正文";
	const note = makeNote({
		date: "2026-12-10",
		updatedAt: "2026-12-09",
		description: "字".repeat(150),
	});
	const raw =
		'---\ndate: "2026-12-10"\nupdatedAt: "2026-12-09"\ndescription: ' +
		note.data.description +
		"\n---\n" +
		body;
	const warnings = await checkNoteQuality(note, raw, body, "2026-12-08");
	assert.deepEqual(
		warnings.map((w) => [w.kind, w.line]),
		[
			["futureDate", 2],
			["futureDate", 3],
			["dateOrder", 3],
			["truncated", 4],
		],
	);
	assert.equal(note.data.description, "字".repeat(150));
	const incomplete = makeNote({ description: "待补充" });
	assert.deepEqual(
		(await checkNoteQuality(incomplete, body, body)).map((w) => w.kind),
		["missingDate", "description"],
	);
	assert.equal(incomplete.data.date, undefined);
});
