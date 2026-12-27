import { h } from "hastscript";
import { visit } from "unist-util-visit";
import { isGeneratedImageCaption } from "../utils/image-caption.ts";
import { shouldAddNoReferrer } from "../utils/image-utils.ts";

/** Keep image properties intact for Astro's responsive image renderer. */
export default function rehypeFigure() {
	return (tree) => {
		visit(tree, "element", (node, index, parent) => {
			if (node.tagName !== "img" || !parent || typeof index !== "number")
				return;
			if (String(node.properties?.className ?? "").includes("plantuml-image"))
				return;
			if (node.properties.src && shouldAddNoReferrer(node.properties.src)) {
				node.properties.referrerpolicy = "no-referrer";
			}
			if (isGeneratedImageCaption(node.properties.alt ?? ""))
				node.properties.alt = "";
			if (parent.tagName === "a") {
				// Retain the author's link and name it only if the image was its sole label.
				if (
					!node.properties.alt &&
					parent.children.length === 1 &&
					!parent.properties.ariaLabelledBy
				)
					parent.properties.ariaLabel ??=
						parent.properties.title || "打开图片链接";
				return;
			}
			const original = node.properties["data-original-url"];
			const picture = original
				? h(
						"a",
						{
							href: original,
							"data-fancybox": "article",
							// Let Fancybox or the browser open the file without a Swup page visit.
							"data-no-swup": "",
							ariaLabel: node.properties.alt ? undefined : "查看原图",
						},
						[node],
					)
				: node;
			// A block figure inside a paragraph causes the browser to clone empty links.
			if (parent.tagName === "p" && parent.children.length === 1) {
				parent.tagName = "figure";
				parent.children = [picture];
				if (node.properties.alt)
					parent.children.push(h("figcaption", String(node.properties.alt)));
			} else if (original) {
				parent.children[index] = picture;
			}
		});
	};
}
