import type { Element, Root, Text } from "hast";
import type { VFile } from "vfile";
import { conceptNames, glossary } from "../data/glossary";

const terms = new Map(
	glossary.flatMap((term) =>
		conceptNames(term).map((word) => [word.toLowerCase(), term.id] as const),
	),
);
const expression = new RegExp(
	Array.from(terms.keys())
		.sort((a, b) => b.length - a.length)
		.map((word) => {
			const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
			return (
				(/^\w/.test(word) ? "(?<![\\w-])" : "") +
				escaped +
				(/\w$/.test(word) ? "(?![\\w-])" : "")
			);
		})
		.join("|"),
	"gi",
);

// Only plain prose and its inline emphasis. Do not split headings, math,
// anchors, code or image captions. Since spans contain just the matched text,
// offsets used by saved highlights stay the same without a runtime DOM rewrite.
const blocks = new Set([
	"section",
	"blockquote",
	"ul",
	"ol",
	"li",
	"p",
	"dl",
	"dd",
]);
const inline = new Set(["em", "strong", "mark", "del"]);
export function rehypeGlossary(): (tree: Root, file: VFile) => void {
	return (tree, file) => {
		const { frontmatter } = file.data.astro as {
			frontmatter: Record<string, unknown>;
		};
		const found = new Set<string>();
		function annotate(node: Text): Array<Text | Element> {
			const parts: Array<Text | Element> = [];
			let cursor = 0;
			for (const { index, 0: word } of node.value.matchAll(expression)) {
				const id = terms.get(word.toLowerCase());
				if (!id || found.has(id)) continue;
				if (cursor < index)
					parts.push({ type: "text", value: node.value.slice(cursor, index) });
				parts.push({
					type: "element",
					tagName: "span",
					properties: { "data-concept": id },
					children: [{ type: "text", value: word }],
				});
				cursor = index + word.length;
				found.add(id);
			}
			if (!parts.length) return [node];
			if (cursor < node.value.length)
				parts.push({ type: "text", value: node.value.slice(cursor) });
			return parts;
		}
		function walk(root: Root | Element, prose = false) {
			for (let i = 0; i < root.children.length; i++) {
				const node = root.children[i];
				if (node.type === "element") {
					if (blocks.has(node.tagName)) walk(node, true);
					else if (prose && inline.has(node.tagName)) walk(node, true);
				} else if (node.type === "text" && prose) {
					const parts = annotate(node);
					if (parts[0] !== node) root.children.splice(i, 1, ...parts);
					i += parts.length - 1;
				}
			}
		}
		walk(tree);
		frontmatter.glossaryIds = Array.from(found);
	};
}
