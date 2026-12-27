// biome-ignore lint/suspicious/noShadowRestrictedNames: <toString from mdast-util-to-string>
import { toString } from "mdast-util-to-string";

/* Use the post's first paragraph as the excerpt */
export function remarkExcerpt() {
	return (tree, { data }) => {
		let excerpt = "";
		for (const node of tree.children) {
			if (node.type !== "paragraph") {
				continue;
			}
			excerpt = toString(node);
			break;
		}
		data.astro.frontmatter.excerpt = excerpt;
		// Preserve inline formula text that is absent from the full-text index.
		data.astro.frontmatter.passages = tree.children
			.filter((node) => node.type === "paragraph")
			.map((node) =>
				toString(node, { includeHtml: false, includeImageAlt: false }).trim(),
			)
			.filter(Boolean);
	};
}
