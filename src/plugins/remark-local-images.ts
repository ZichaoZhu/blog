import { createHash } from "node:crypto";
import { existsSync, realpathSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, extname, relative, resolve } from "node:path";
import type { Element, Properties } from "hast";
import { fromHtml } from "hast-util-from-html";
import type {
	Image,
	Paragraph,
	PhrasingContent,
	Root,
	RootContent,
} from "mdast";
import { visit } from "unist-util-visit";
import type { VFile } from "vfile";

declare module "mdast" {
	interface Data {
		hName?: string;
		hProperties?: Properties;
	}
}
export function resolveLocalImage(
	src: string,
	sourceFile: string,
	contentRoot: string,
): string {
	let path = src.split(/[?#]/)[0];
	try {
		path = decodeURIComponent(path);
	} catch {
		/* Literal percent filenames remain valid. */
	}
	const root = realpathSync(contentRoot);
	const candidate = resolve(dirname(sourceFile), path);
	if (relative(resolve(contentRoot), candidate).startsWith(".."))
		throw new Error(`image outside content root: ${src}`);
	if (!existsSync(candidate))
		throw new Error(`missing image ${src} in ${sourceFile}`);
	const actual = realpathSync(candidate);
	if (relative(root, actual).startsWith(".."))
		throw new Error(`image symlink escapes content root: ${src}`);
	return candidate;
}
// Typora accepts standalone image destinations with unescaped spaces/parentheses.
// CommonMark leaves these as text. Share the same recognition with authoring checks.
export function parseTyporaImage(node: Paragraph): Image | undefined {
	if (node.children.length !== 1 || node.children[0].type !== "text") return;
	const match = /^!\[([^\]\n]*)\]\((.+)\)$/.exec(node.children[0].value.trim());
	if (
		!match ||
		/^(https?:|data:|\/\/)/i.test(match[2]) ||
		!/\.(png|jpe?g|webp|gif|avif|svg)$/i.test(match[2])
	)
		return;
	return { type: "image", url: match[2], alt: match[1] };
}
export function remarkLocalImages(options: {
	contentRoot: string;
	collectionRoots?: string[];
	originalsRoot?: string;
}): (tree: Root, file: VFile) => Promise<void> {
	return async (tree, file) => {
		const sourceFile = file.path;
		if (!sourceFile) throw new Error("Local images require source filepath");
		const contentRoot = [
			options.contentRoot,
			...(options.collectionRoots ?? []),
		].find((root) => !relative(resolve(root), sourceFile).startsWith(".."));
		if (!contentRoot)
			throw new Error(`Unsupported Markdown collection: ${sourceFile}`);

		visit(tree, "paragraph", (node) => {
			const image = parseTyporaImage(node);
			if (!image) return;
			resolveLocalImage(image.url, sourceFile, contentRoot);
			node.children = [image];
		});
		visit(tree, "html", (node, index, parent) => {
			if (!parent || typeof index !== "number" || !/<img\b/i.test(node.value))
				return;
			const parsed = fromHtml(node.value, { fragment: true });
			const parts: PhrasingContent[] = [];
			let end = 0;
			visit(parsed, "element", (element: Element) => {
				if (element.tagName !== "img") return;
				const start = element.position?.start.offset;
				const finish = element.position?.end.offset;
				if (start === undefined || finish === undefined) return;
				if (start > end)
					parts.push({ type: "html", value: node.value.slice(end, start) });
				const { src, ...props } = element.properties;
				parts.push({
					type: "image",
					url: String(src ?? ""),
					alt: String(props.alt ?? ""),
					data: { hProperties: props },
				});
				end = finish;
			});
			if (!parts.length) return;
			if (end < node.value.length)
				parts.push({ type: "html", value: node.value.slice(end) });
			const replacement =
				parent.type === "root"
					? [{ type: "paragraph", children: parts } as RootContent]
					: parts;
			(parent.children as (RootContent | PhrasingContent)[]).splice(
				index,
				1,
				...replacement,
			);
			return index + replacement.length;
		});
		const images: {
			node: Image;
			parent: { children: unknown[]; type: string };
			index: number;
		}[] = [];
		visit(tree, "image", (node, index, parent) => {
			if (parent && typeof index === "number")
				images.push({ node, parent, index });
		});
		for (const { node } of images) {
			if (/^(https?:|data:|\/\/)/i.test(node.url)) continue;
			const source = resolveLocalImage(node.url, sourceFile, contentRoot);
			const bytes = await readFile(source);
			const name =
				createHash("sha256").update(bytes).digest("hex") + extname(source);
			const original = `/images/original/${name}`;
			const target = resolve(
				options.originalsRoot ?? "public",
				"images/original",
				name,
			);
			await mkdir(dirname(target), { recursive: true });
			await writeFile(target, bytes);
			node.url = encodeURI(
				relative(dirname(sourceFile), source).replaceAll("\\", "/"),
			);
			node.data ??= {};
			node.data.hProperties = {
				...node.data.hProperties,
				"data-source-asset": relative(resolve(contentRoot), source).replaceAll(
					"\\",
					"/",
				),
				"data-original-url": original,
			};
		}
	};
}
