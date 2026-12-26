import { readFileSync } from "node:fs";
import {
	type ExpressiveCodeLine,
	type ExpressiveCodePlugin,
	InlineStyleAnnotation,
	isInlineStyleAnnotation,
} from "astro-expressive-code";
import type { Element, Root } from "hast";
import { h, s } from "hastscript";
import { SKIP, visit } from "unist-util-visit";

const example = "/mcp-demo/library.py";
const first = 23;
const last = 36;
const marker = `source="${example}:${first}-${last}"`;

// Only this explicitly linked attachment is embedded. Markdown never supplies
// a filesystem path. Both blocks go through the normal Expressive Code pipeline.
export function rehypeMcpSample(): (tree: Root) => void {
	return (tree) => {
		visit(tree, "element", (pre, index, parent) => {
			if (pre.tagName !== "pre" || !parent || index === undefined) return;
			const code = pre.children[0];
			if (
				code?.type !== "element" ||
				!code.data ||
				!("meta" in code.data) ||
				code.data.meta !== marker
			)
				return;

			const lines = readFileSync(`public${example}`, "utf8").split(/\r?\n/);
			if (
				!lines[first - 1]?.startsWith("def library(") ||
				!lines[last - 1]?.includes("return Stock(")
			) {
				throw new Error(`请核对 MCP 示例的节选范围 ${marker}`);
			}
			const source = lines.slice(first - 1, last).join("\n");
			const range = `第 ${first}–${last} 行`;
			const modes = h(
				"div.code-modes",
				{
					role: "group",
					ariaLabel: "示例内容",
					dataPagefindIgnore: "all",
				},
				[
					h(
						"button",
						{ type: "button", dataLang: "text", ariaPressed: "true" },
						"调用摘要",
					),
					h(
						"button",
						{
							type: "button",
							dataLang: "python",
							ariaPressed: "false",
							title: `library.py ${range}`,
						},
						"Python 片段",
					),
				],
			);
			const python = h("div.python-example", { dataPagefindIgnore: "all" }, [
				h(
					"pre",
					h(
						"code.language-python",
						{ metastring: `startLineNumber=${first}` },
						source,
					),
				),
				h("div.code-origin", [
					"节选自随文示例 ",
					h(
						"a",
						{ href: example, target: "_blank", rel: "noreferrer" },
						"library.py ↗",
					),
					` · ${range}`,
				]),
			]);
			parent.children[index] = h("div.mcp-sample", { dataView: "text" }, [
				modes,
				pre,
				python,
			]);
			return SKIP;
		});
	};
}

// Shiki's One Dark Pro token colours identify the lexical roles. Keep a
// single set of tokens in the HTML for all three themes and both colour modes.
const syntaxRoles: Record<string, string> = {
	"#abb2bf": "plain",
	"#ffffff": "plain",
	"#c678dd": "keyword",
	"#61afef": "function",
	"#d19a66": "number",
	"#e5c07b": "number",
	"#56b6c2": "operator",
	"#98c379": "string",
	"#e06c75": "param",
	"#7f848e": "comment",
	"#5c6370": "comment",
	"#f44747": "keyword",
	"#be5046": "keyword",
};

function markMessage(line: ExpressiveCodeLine) {
	const parts =
		/^(请求|响应|参数|方法|工具|结果)?( +)([\w/]+)(?:( = )(.+))?$/du.exec(
			line.text,
		);
	if (!parts) return;
	function mark(index: number, role: string) {
		const range = parts?.indices?.[index];
		if (!range) return;
		line.addAnnotation(
			new InlineStyleAnnotation({
				color: `var(--${role})`,
				bold: role === "keyword",
				inlineRange: { columnStart: range[0], columnEnd: range[1] },
				renderPhase: "later",
			}),
		);
	}
	mark(1, "keyword");
	mark(3, parts[4] ? "param" : "function");
	mark(4, "operator");
	mark(5, /^\d+$/.test(parts[5]) ? "number" : "string");
}

function icon(path: string) {
	return s(
		"svg",
		{
			viewBox: "0 0 24 24",
			width: 17,
			height: 17,
			fill: "none",
			stroke: "currentColor",
			strokeWidth: 1.8,
			strokeLinecap: "round",
			strokeLinejoin: "round",
			ariaHidden: "true",
		},
		s("path", { d: path }),
	);
}

function toolbar(figure: Element, title: string) {
	const children = figure.children.filter(
		(n): n is Element => n.type === "element",
	);
	const header = children.find((n) => n.tagName === "figcaption");
	const pre = children.find((n) => n.tagName === "pre");
	const copy = children.find(
		(n) => n.tagName === "div" && n.properties.className?.includes("copy"),
	);
	if (!header || !pre) return;
	const wrap = h(
		"button.code-wrap",
		{
			type: "button",
			ariaLabel: "自动换行",
			ariaPressed: "true",
			title: "关闭自动换行",
		},
		[
			icon("M3 5h18M3 11h13a4 4 0 0 1 0 8h-5m3-3-3 3 3 3M3 17h3"),
			h("span", "换行"),
		],
	);
	// Preserve the native button, original code payload, feedback and copy handler.
	const button = copy?.children.find(
		(n) => n.type === "element" && n.tagName === "button",
	);
	if (copy && button?.type === "element") {
		figure.children.splice(figure.children.indexOf(copy), 1);
		Object.assign(button.properties, {
			title: "复制当前内容",
			ariaLabel: "复制当前内容",
			type: "button",
			dataCopied: "已复制",
		});
		button.children = [icon("M9 9h12v12H9zM5 15H3V3h12v2"), h("span", "复制")];
	}
	pre.properties.tabIndex = 0;
	pre.properties.ariaLabel = title;
	header.properties = { className: ["codebar"], dataPagefindIgnore: "all" };
	header.children = [
		h("div.code-title", [icon("m7 7-5 5 5 5m10-10 5 5-5 5m-3-13-4 16"), title]),
		h("div.code-actions", copy ? [wrap, copy] : [wrap]),
	];
}

const labels: Record<string, string> = {
	python: "Python",
	text: "纯文本",
	plaintext: "纯文本",
	tiger: "Tiger",
	yacc: "Yacc",
	java: "Java",
	ml: "ML",
	markdown: "Markdown",
	pascal: "Pascal",
	sml: "SML",
	cmd: "CMD",
	cpp: "C++",
	c: "C",
	js: "JavaScript",
	javascript: "JavaScript",
	ts: "TypeScript",
	typescript: "TypeScript",
};

export const readingCode: ExpressiveCodePlugin = {
	name: "Reading code",
	hooks: {
		postprocessAnnotations({ codeBlock }) {
			for (const line of codeBlock.getLines()) {
				for (const token of line.getAnnotations()) {
					if (!isInlineStyleAnnotation(token) || !token.color) continue;
					const role = syntaxRoles[token.color.toLowerCase()];
					if (!role) continue;
					token.color = `var(--${role})`;
					if (role === "keyword") token.bold = true;
				}
				if (codeBlock.language === "text" && codeBlock.meta === marker)
					markMessage(line);
			}
		},
		postprocessRenderedBlock({ codeBlock, renderData }) {
			const language = codeBlock.language;
			const title =
				codeBlock.meta === marker
					? "调用摘要"
					: codeBlock.props.title || labels[language] || language || "代码";
			toolbar(renderData.blockAst, title);
		},
	},
};
