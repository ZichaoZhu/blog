import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import matter from "gray-matter";
import { noteDataSchema } from "../src/content/schema.ts";
import { courses, topics } from "../src/data/catalog.ts";
import { assertCatalog } from "../src/utils/note-model.ts";
import { arxivId, fetchPaper } from "./arxiv.js";

const usage = `pnpm new-post "标题" --slug stable-name [--type note|paper|course|experiment|idea|log]
pnpm new-post --arxiv 1706.03762 [--slug attention] [--topics robotics]
通用选项  --id id --topics a,b --visibility draft|unlisted|published --date YYYY-MM-DD --output-dir path
课程笔记  --course id --order 0
研究笔记  --stage planned|investigating|running|completed|paused --question 问题 --dataset 数据集 --metrics 指标 --commit 版本`;

const headings = {
	paper: ["研究问题", "核心方法", "实验与结果", "局限与思考", "相关论文"],
	experiment: [
		"实验问题",
		"假设",
		"数据集和指标",
		"基线",
		"实验设置与复现",
		"结果",
		"失败分析",
		"后续计划",
		"相关论文",
	],
	idea: ["研究问题", "动机与假设", "拟议方法", "验证计划", "相关论文"],
	log: ["今日进展", "问题与观察", "下一步"],
};
const researchKeys = ["stage", "question", "dataset", "metrics", "commit"];
const stringOptions = [
	"slug",
	"id",
	"type",
	"topics",
	"visibility",
	"date",
	"output-dir",
	"course",
	"order",
	"arxiv",
	...researchKeys,
];

async function scan(dir, existing) {
	let entries;
	try {
		entries = await readdir(dir, { withFileTypes: true });
	} catch (e) {
		if (e.code === "ENOENT") return;
		throw e;
	}
	for (const e of entries) {
		const path = join(dir, e.name);
		if (e.isDirectory()) await scan(path, existing);
		else if (/\.mdx?$/.test(path)) {
			const raw = await readFile(path, "utf8");
			existing.push({
				entryId: path,
				data: noteDataSchema.parse(matter(raw).data),
				hasBody: true,
			});
		}
	}
}
export async function createPost(args, request = fetch) {
	const { values: opts, positionals } = parseArgs({
		args,
		allowPositionals: true,
		options: Object.fromEntries(
			stringOptions.map((k) => [k, { type: "string" }]),
		),
	});
	const id = opts.arxiv === undefined ? undefined : arxivId(opts.arxiv);
	if (positionals.length > 1 || (!id && !positionals[0]))
		throw new Error(usage);
	const type = opts.type ?? (id ? "paper" : "note");
	if (id && type !== "paper") throw new Error("--arxiv 只能创建论文笔记");
	const slug =
		opts.slug ?? (id && `arxiv-${id.split("v")[0].replace(".", "-")}`);
	if (!slug)
		throw new Error("--slug is required; titles never determine addresses");
	if (type === "course" && !opts.course)
		throw new Error("Course notes require --course");
	const research = ["experiment", "idea", "log"].includes(type);
	if (!research && researchKeys.some((k) => k in opts))
		throw new Error("研究字段只能用于 experiment、idea 或 log");

	const root = resolve(opts["output-dir"] ?? "src/content/posts");
	const existing = [];
	await scan(root, existing);
	const metadata = id && (await fetchPaper(id, request));
	const data = noteDataSchema.parse({
		id: opts.id ?? slug,
		slug,
		title: positionals[0] ?? metadata.paper.title,
		type,
		topics: (opts.topics ?? "").split(",").filter(Boolean),
		visibility: opts.visibility ?? "draft",
		date: opts.date,
		course: opts.course
			? {
					id: opts.course,
					order: opts.order !== undefined ? Number(opts.order) : undefined,
				}
			: undefined,
		research: research
			? {
					stage: opts.stage ?? (type === "log" ? undefined : "planned"),
					question: opts.question,
					dataset: opts.dataset,
					metrics: opts.metrics,
					commit: opts.commit,
				}
			: undefined,
		...metadata,
	});
	assertCatalog([...existing, { entryId: slug, data, hasBody: true }], {
		courses,
		topics,
	});
	const {
		published,
		updated,
		draft,
		series,
		seriesOrder,
		prevTitle,
		prevSlug,
		nextTitle,
		nextSlug,
		...frontmatter
	} = data;
	const folder = join(root, slug);
	const file = join(folder, "index.md");
	const body =
		headings[type]?.map((h) => `## ${h}`).join("\n\n") ?? "正文从这里开始。";
	await mkdir(root, { recursive: true });
	await mkdir(folder);
	await writeFile(
		file,
		"---\n" +
			Object.entries(frontmatter)
				.filter(([, v]) => v !== undefined)
				.map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
				.join("\n") +
			"\n---\n\n" +
			body +
			"\n",
		{ flag: "wx" },
	);
	return file;
}

if (import.meta.main) {
	const args = process.argv.slice(2);
	if (!args.length || args.includes("--help")) {
		console.log(usage);
		if (!args.length) process.exitCode = 1;
	} else {
		console.log(`Created ${await createPost(args)}`);
	}
}
