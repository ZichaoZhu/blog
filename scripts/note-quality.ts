import { createMarkdownProcessor } from "@astrojs/markdown-remark";
import { fromHtml } from "hast-util-from-html";
import type { Root } from "mdast";
import remarkMath from "remark-math";
import { visit } from "unist-util-visit";
import { parseTyporaImage } from "../src/plugins/remark-local-images";
import { isGeneratedImageCaption } from "../src/utils/image-caption";
import { isPublicNote, type NoteRecord } from "../src/utils/note-model";
import { calendarDay } from "../src/utils/site-stats";

const messages = {
	missingDate: "发布日期缺失，核实后再补，未知可留空",
	futureDate: "日期晚于上海今天，请核实",
	dateOrder: "更新日早于发布日，请核实",
	description: "摘要缺失或仍为占位，请补写",
	truncated: "摘要疑似截断，请检查结尾",
	emptySection: "小节为空，请补写或移除标题",
	placeholder: "正文含待补提示，请核实",
	generatedAlt: "图注是自动文件名，请改为图片说明",
	missingAlt: "图片没有说明，请为有信息的图片补充 alt",
};
type Kind = keyof typeof messages;
export type NoteWarning = { sourcePath: string; line: number; kind: Kind };
const placeholder = /待补(?:充)?|待完善|待填写|待整理|\b(?:TODO|TBD)\b/i;

function inspectBody(tree: Root, warn: (kind: Kind, line: number) => void) {
	const blocks = tree.children.filter(
		(node) =>
			node.type !== "definition" &&
			node.type !== "thematicBreak" &&
			!(node.type === "html" && node.value.startsWith("<!--")),
	);
	for (const [i, node] of blocks.entries()) {
		if (node.type !== "heading" || node.depth === 1 || !node.position) continue;
		const next = blocks[i + 1];
		if (!next || (next.type === "heading" && next.depth <= node.depth))
			warn("emptySection", node.position.start.line);
	}
	function checkAlt(alt: string, line: number) {
		if (!alt.trim()) warn("missingAlt", line);
		else if (isGeneratedImageCaption(alt)) warn("generatedAlt", line);
	}
	visit(tree, (node) => {
		if (!node.position) return;
		const line = node.position.start.line;
		if (node.type === "image" || node.type === "imageReference")
			checkAlt(node.alt ?? "", line);
		if (node.type === "paragraph") {
			const image = parseTyporaImage(node);
			if (image) checkAlt(image.alt ?? "", line);
		}
		if (node.type === "html" && /<img\b/i.test(node.value)) {
			const fragment = fromHtml(node.value, { fragment: true });
			visit(fragment, "element", (element) => {
				if (element.tagName === "img" && element.position)
					checkAlt(
						String(element.properties.alt ?? ""),
						line + element.position.start.line - 1,
					);
			});
		}
		if (node.type === "text" && placeholder.test(node.value))
			warn("placeholder", line);
	});
}

/** Input is already validated by noteDataSchema. Never infer or rewrite metadata. */
export async function checkNoteQuality(
	note: NoteRecord,
	raw: string,
	body: string,
	today: string = calendarDay(new Date()),
): Promise<NoteWarning[]> {
	if (!isPublicNote(note)) return [];
	const warnings: NoteWarning[] = [];
	const frontmatter = raw.slice(0, raw.length - body.length).split("\n");
	const warn = (kind: Kind, field: string) => {
		const line =
			frontmatter.findIndex((text) => text.startsWith(`${field}:`)) + 1;
		warnings.push({ sourcePath: note.entryId, kind, line: line || 1 });
	};
	const { date, updatedAt, description } = note.data;
	if (!date) warn("missingDate", "date");
	else if (date > today) warn("futureDate", "date");
	if (updatedAt && updatedAt > today) warn("futureDate", "updatedAt");
	if (date && updatedAt && updatedAt < date) warn("dateOrder", "updatedAt");
	const summary = description.trim();
	if (!summary || placeholder.test(summary)) warn("description", "description");
	// The original importer clipped auto-generated descriptions at 150 characters.
	else if (
		/(?:\.{3}|…)$/.test(summary) ||
		(summary.length === 150 && /[\p{L}\p{N}]$/u.test(summary))
	)
		warn("truncated", "description");

	const parser = await createMarkdownProcessor({
		smartypants: false,
		syntaxHighlight: false,
		remarkPlugins: [
			remarkMath,
			() => (tree: Root) => {
				inspectBody(tree, (kind, line) => {
					warnings.push({
						sourcePath: note.entryId,
						kind,
						line: frontmatter.length - 1 + line,
					});
				});
				// This isolated pass only needs source positions, not a second HTML render.
				tree.children = [];
			},
		],
	});
	await parser.render(body);
	return warnings;
}

export function formatNoteWarnings(
	warnings: NoteWarning[],
	details: boolean,
): string {
	const lines = [`公开笔记复核（不阻止发布）共 ${warnings.length} 项`];
	for (const [kind, message] of Object.entries(messages)) {
		const matching = warnings.filter((w) => w.kind === kind);
		if (!matching.length) continue;
		lines.push(`${message}（${matching.length} 项）`);
		if (!details) continue;
		for (const [path, group] of Map.groupBy(matching, (w) => w.sourcePath))
			lines.push(`  ${path}:${group.map((w) => w.line).join(", ")}`);
	}
	if (!details && warnings.length)
		lines.push("运行 pnpm check:notes 查看文件和行号。");
	return lines.join("\n");
}
