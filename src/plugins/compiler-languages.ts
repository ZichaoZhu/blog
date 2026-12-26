import type { PluginShikiOptions } from "astro-expressive-code";

// 只做课程示例的词法着色，保留围栏语言名和讲义中的注释习惯。
const mlComment = { name: "comment.block", begin: "\\(\\*", end: "\\*\\)" };
const cComment = { name: "comment.block", begin: "/\\*", end: "\\*/" };
const escapeSequence = { name: "constant.character.escape", match: "\\\\." };
const basicPatterns = [
	{
		name: "string.quoted.double",
		begin: '"',
		end: '"',
		patterns: [escapeSequence],
	},
	{ name: "constant.numeric", match: "\\b[0-9]+\\b" },
	{ name: "entity.name.function", match: "\\b[a-zA-Z_]\\w*(?=\\s*\\()" },
	{ name: "keyword.operator", match: "[:=+*/<>|&-]+" },
];

export const compilerLanguages: PluginShikiOptions = {
	langAlias: { ml: "sml" },
	langs: [
		{
			name: "tiger",
			scopeName: "source.tiger",
			patterns: [
				cComment,
				mlComment,
				{ name: "comment.line", match: "--.*$" },
				{
					name: "keyword.control",
					match:
						"\\b(array|break|do|else|end|for|function|if|in|let|of|then|to|type|var|while)\\b",
				},
				{ name: "storage.type", match: "\\b(int|string)\\b" },
				{ name: "constant.language", match: "\\bnil\\b" },
				{ name: "variable.other", match: "\\b[a-zA-Z_]\\w*(?=\\s*:)" },
				...basicPatterns,
			],
		},
		{
			name: "sml",
			scopeName: "source.sml",
			patterns: [
				mlComment,
				{
					name: "keyword.control",
					match:
						"\\b(and|case|datatype|else|end|fn|fun|if|in|let|local|of|open|rec|sig|signature|struct|structure|then|type|val|where|with)\\b",
				},
				{ name: "entity.name.type", match: "\\b[A-Z]\\w*\\b" },
				...basicPatterns,
			],
		},
		{
			name: "yacc",
			scopeName: "source.yacc",
			embeddedLangsLazy: ["c"],
			patterns: [
				cComment,
				{ name: "keyword.control", match: "%(?:%|[a-zA-Z_-]+)" },
				{ name: "entity.name.function", match: "\\b\\w+(?=\\s*:)" },
				{ name: "constant.language", match: "\\b[A-Z][A-Z_0-9]*\\b" },
				{
					name: "string.quoted.single",
					begin: "'",
					end: "'",
					patterns: [escapeSequence],
				},
				{
					begin: "%?\\{",
					end: "%?\\}",
					patterns: [
						{ name: "variable.other", match: "\\$(?:\\$|[0-9]+)" },
						{ include: "source.c" },
					],
				},
				...basicPatterns,
			],
		},
	],
};
