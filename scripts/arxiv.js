import { z } from "astro/zod";
import { XMLParser } from "fast-xml-parser";
import { paperIdentifier } from "../src/utils/search-utils.ts";

export function arxivId(input) {
	const raw = input.trim().toLowerCase();
	const id = paperIdentifier(raw);
	if (!id || id.includes("/") || !/^(0[1-9]|1[0-2])$/.test(id.slice(2, 4)))
		throw new Error("--arxiv 需要 arXiv 编号或 arxiv.org 的论文链接");
	// Search uses a version-independent identifier. A requested edition must stay pinned.
	const version = raw.split(/[?#]/, 1)[0].match(/v(\d+)(?:\.pdf)?$/)?.[1];
	if (version && !/^[1-9]\d*$/.test(version))
		throw new Error("arXiv 版本号无效");
	return version ? `${id}v${version}` : id;
}

const text = z
	.string()
	.trim()
	.min(1)
	.transform((s) => s.replace(/\s+/g, " "));
const entrySchema = z.object({
	id: z.string(),
	title: text,
	summary: text,
	published: z.iso.datetime({ offset: true }),
	author: z.array(z.object({ name: text })).min(1),
});
const parser = new XMLParser({
	removeNSPrefix: true,
	parseTagValue: false,
	isArray: (tag) => tag === "author",
});

export async function fetchPaper(id, request = fetch) {
	const url = new URL("https://export.arxiv.org/api/query");
	url.searchParams.set("id_list", id);
	const response = await request(url, {
		signal: AbortSignal.timeout(15000),
		redirect: "error",
		headers: { Accept: "application/atom+xml" },
	});
	if (!response.ok) throw new Error(`arXiv 请求失败 (HTTP ${response.status})`);
	const xml = await response.text();
	if (/<!DOCTYPE/i.test(xml)) throw new Error("arXiv 返回了非预期的 XML");
	const feed = parser.parse(xml, true).feed;
	if (!feed?.entry) throw new Error(`arXiv 未返回论文 ${id}`);
	const result = entrySchema.safeParse(feed.entry);
	if (!result.success) throw new Error("arXiv 返回的论文元数据不完整");
	const entry = result.data;
	const returnedId = arxivId(entry.id);
	if ((id.includes("v") ? returnedId : paperIdentifier(returnedId)) !== id)
		throw new Error(`arXiv 返回的论文编号与 ${id} 不一致`);
	return {
		description: entry.summary,
		paper: {
			readingStatus: "queued",
			title: entry.title,
			authors: entry.author.map((a) => a.name),
			year: Number(entry.published.slice(0, 4)),
			venue: "arXiv 预印本",
			arxivUrl: `https://arxiv.org/abs/${returnedId}`,
			paperUrl: `https://arxiv.org/pdf/${returnedId}`,
		},
	};
}
