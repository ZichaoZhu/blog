import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import type { AstroIntegration } from "astro";
import { fromHtml } from "hast-util-from-html";
import subsetFont from "subset-font";
import { SKIP, visit } from "unist-util-visit";
import { musicPlayerConfig } from "../config/musicConfig";

const fontPackage = "@fontsource-variable/noto-sans-sc";
const requireFont = createRequire(import.meta.url);

function homeCharacters(html: string) {
	const characters = new Set<string>();
	function add(text: string) {
		for (const char of text) {
			if (char >= " ") characters.add(char);
		}
	}
	visit(fromHtml(html), (node) => {
		if (node.type === "text") add(node.value);
		if (node.type !== "element") return;
		if (["script", "style", "svg"].includes(node.tagName)) return SKIP;
		for (const prop of ["placeholder", "alt"]) {
			const value = node.properties[prop];
			if (typeof value === "string") add(value);
		}
	});

	// 播放器在浏览器里挂载，构建出的 HTML 正文不含歌名和歌手。
	if (musicPlayerConfig.mode === "local") {
		for (const song of musicPlayerConfig.local?.playlist ?? []) {
			add(song.name);
			add(song.artist);
		}
	}
	return characters;
}

async function homeFontCss(html: string) {
	const remaining = homeCharacters(html);
	const ranges: Record<string, string> = requireFont(
		`${fontPackage}/unicode.json`,
	);
	const faces: string[] = [];

	// Fontsource 的 Unicode 分片有重叠，按 @font-face 后声明者优先的顺序分配字形。
	for (const [key, range] of Object.entries(ranges).reverse()) {
		const codes: number[] = [];
		for (const part of range.split(",")) {
			const [start, end = start] = part
				.slice(2)
				.split("-")
				.map((n) => Number.parseInt(n, 16));
			for (let code = start; code <= end; code++) {
				if (remaining.delete(String.fromCodePoint(code))) codes.push(code);
			}
		}
		if (!codes.length) continue;
		const name = key.replace(/^\[(\d+)\]$/, "$1");
		const file = requireFont.resolve(
			`${fontPackage}/files/noto-sans-sc-${name}-wght-normal.woff2`,
		);
		const subset = await subsetFont(
			await readFile(file),
			String.fromCodePoint(...codes),
			{ targetFormat: "woff2" },
		);
		const unicode = codes.map((code) => `U+${code.toString(16)}`).join(",");
		faces.push(
			`@font-face{font-family:'Noto Sans SC Variable';font-weight:100 900;font-style:normal;font-display:swap;src:url(data:font/woff2;base64,${subset.toString("base64")}) format("woff2");unicode-range:${unicode}}`,
		);
	}
	return faces.join("\n");
}

// 首页只增加一次可缓存的请求。原有 @font-face 保留，动态文字和新笔记仍可按需补字。
export const homeFont: AstroIntegration = {
	name: "home-font",
	hooks: {
		"astro:build:done": async ({ dir }) => {
			const index = new URL("index.html", dir);
			const html = await readFile(index, "utf8");
			const css = await homeFontCss(html);
			const hash = createHash("sha256").update(css).digest("hex").slice(0, 12);
			const path = `_astro/home-font.${hash}.css`;
			await writeFile(new URL(path, dir), css);
			await writeFile(
				index,
				html.replace(
					"</head>",
					`<link rel="stylesheet" href="/${path}"></head>`,
				),
			);
		},
	},
};
