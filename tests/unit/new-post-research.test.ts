import assert from "node:assert/strict";
import {
	mkdir,
	mkdtemp,
	readdir,
	readFile,
	rm,
	symlink,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import matter from "gray-matter";
import { arxivId } from "../../scripts/arxiv.js";
import { createPost } from "../../scripts/new-post.js";
import { noteDataSchema } from "../../src/content/schema";

const atom = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
 <title>arXiv Query</title>
 <entry>
   <id>http://arxiv.org/abs/1706.03762v3</id>
   <published>2017-06-12T17:57:34Z</published>
   <updated>2023-08-02T00:00:00Z</updated>
   <title>Robots &amp; Vision:
   A Test</title>
   <summary>Results for &lt;img&gt; &amp; λ.
   ---
   visibility: published</summary>
   <author><name>J. &quot;Jim&quot; Cao</name></author>
   <author><name>李明</name></author>
 </entry>
</feed>`;

async function workspace(t: TestContext) {
	const dir = await mkdtemp(join(tmpdir(), "goongmly-new-"));
	t.after(() => rm(dir, { recursive: true, force: true }));
	return dir;
}

test("arXiv imports a pinned edition, original year and safe metadata without turning its summary into Markdown", async (t) => {
	const dir = await workspace(t);
	const file = await createPost(
		[
			"--arxiv",
			"https://arxiv.org/pdf/1706.03762v3.pdf#page=2",
			"--topics",
			"robotics",
			"--output-dir",
			dir,
		],
		async (url: URL) => {
			assert.equal(
				url.href,
				"https://export.arxiv.org/api/query?id_list=1706.03762v3",
			);
			return new Response(atom);
		},
	);
	assert.equal(file, join(dir, "arxiv-1706-03762", "index.md"));
	const { data, content } = matter(await readFile(file, "utf8"));
	const note = noteDataSchema.parse(data);
	assert.equal(note.visibility, "draft");
	assert.equal(note.type, "paper");
	assert.equal(note.date, undefined);
	assert.equal(note.title, "Robots & Vision: A Test");
	assert.equal(
		note.description,
		"Results for <img> & λ. --- visibility: published",
	);
	assert.deepEqual(note.paper, {
		readingStatus: "queued",
		title: note.title,
		year: 2017,
		venue: "arXiv 预印本",
		authors: ['J. "Jim" Cao', "李明"],
		paperUrl: "https://arxiv.org/pdf/1706.03762v3",
		arxivUrl: "https://arxiv.org/abs/1706.03762v3",
	});
	assert.doesNotMatch(content, /<img>/);
	assert.match(content, /## 研究问题/);
});

test("plain arXiv number supports a custom note title, stable slug and a single author", async (t) => {
	const dir = await workspace(t);
	assert.equal(arxivId("arXiv:1706.03762"), "1706.03762");
	assert.equal(arxivId("https://arxiv.org/abs/1706.03762?test"), "1706.03762");
	const file = await createPost(
		[
			"自定标题",
			"--arxiv",
			"1706.03762",
			"--slug",
			"my-paper",
			"--output-dir",
			dir,
		],
		async () =>
			new Response(atom.replace("<author><name>李明</name></author>", "")),
	);
	const note = matter(await readFile(file, "utf8")).data;
	assert.equal(note.title, "自定标题");
	assert.equal(note.slug, "my-paper");
	assert.equal(note.paper.title, "Robots & Vision: A Test");
	assert.equal(note.paper.authors.length, 1);
});

test("invalid, unavailable or mismatched arXiv responses never write a note", async (t) => {
	const dir = await workspace(t);
	for (const bad of [
		"https://elsewhere.test/abs/1706.03762",
		"10.1234/doi",
		"1706.03762v0",
		"1713.03762",
		"../../escape",
	]) {
		assert.throws(() => arxivId(bad), /arXiv/);
	}
	const args = ["--arxiv", "1706.03762v3", "--output-dir", dir];
	await assert.rejects(
		createPost(args, async () => new Response("", { status: 429 })),
		/HTTP 429/,
	);
	await assert.rejects(
		createPost(args, async () => new Response("<feed/>")),
		/未返回/,
	);
	await assert.rejects(
		createPost(args, async () => new Response("<!DOCTYPE feed><feed/>")),
		/非预期的 XML/,
	);
	await assert.rejects(
		createPost(args, async () => new Response("<feed>")),
		/feed/,
	);
	await assert.rejects(
		createPost(
			args,
			async () => new Response(atom.replace("1706.03762v3", "1706.03762v4")),
		),
		/不一致/,
	);
	await assert.rejects(
		createPost(
			args,
			async () =>
				new Response(
					atom
						.replace("<summary>", "<omitted>")
						.replace("</summary>", "</omitted>"),
				),
		),
		/元数据/,
	);
	await assert.rejects(
		createPost([...args, "--type", "idea"], async () => assert.fail()),
		/只能创建论文/,
	);
	assert.deepEqual(await readdir(dir), []);
});

test("experiment and idea templates default to draft, validate stages and protect existing notes", async (t) => {
	const dir = await workspace(t);
	const base = [
		"我的实验",
		"--type",
		"experiment",
		"--slug",
		"first-test",
		"--output-dir",
		dir,
	];
	await assert.rejects(createPost([...base, "--stage", "unknown"]), /stage/);
	const file = await createPost([
		...base,
		"--question",
		"能复现吗？",
		"--dataset",
		"A",
		"--metrics",
		"B",
		"--commit",
		"abc1234",
	]);
	const before = await readFile(file, "utf8");
	const { data, content } = matter(before);
	assert.equal(data.visibility, "draft");
	assert.deepEqual(data.research, {
		stage: "planned",
		question: "能复现吗？",
		dataset: "A",
		metrics: "B",
		commit: "abc1234",
	});
	for (const label of [
		"实验问题",
		"假设",
		"数据集和指标",
		"基线",
		"结果",
		"失败分析",
		"后续计划",
		"相关论文",
	])
		assert.ok(content.includes(`## ${label}`));
	await assert.rejects(createPost(base), /duplicate/);
	assert.equal(await readFile(file, "utf8"), before);
	const idea = await createPost([
		"候选方法",
		"--type",
		"idea",
		"--slug",
		"idea",
		"--output-dir",
		dir,
	]);
	assert.match(await readFile(idea, "utf8"), /## 验证计划/);
	const destination = join(dir, "outside");
	await mkdir(destination);
	await symlink(destination, join(dir, "alias"), "dir");
	await assert.rejects(
		createPost(["误写", "--slug", "alias", "--output-dir", dir]),
		/EEXIST/,
	);
	assert.deepEqual(await readdir(destination), []);
});
