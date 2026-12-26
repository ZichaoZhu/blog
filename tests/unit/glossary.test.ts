import assert from "node:assert/strict";
import { test } from "node:test";
import { fromHtml } from "hast-util-from-html";
import { renderToString } from "katex";
import { visit } from "unist-util-visit";
import { VFile } from "vfile";
import { topics } from "../../src/data/catalog";
import { conceptNames, glossary } from "../../src/data/glossary";
import { rehypeGlossary } from "../../src/plugins/rehype-glossary";

test("each glossary entry has a stable target, unique names, a topic and valid formulas", () => {
	const words = new Set<string>();
	const ids = new Set<string>();
	for (const concept of glossary) {
		assert.match(concept.id, /^[a-z][a-z0-9-]+$/);
		assert(!ids.has(concept.id));
		ids.add(concept.id);
		assert(topics.some((t) => t.id === concept.topic));
		assert(concept.notes.length);
		for (const name of conceptNames(concept)) {
			const key = name.toLowerCase();
			assert(key && !words.has(key), name);
			words.add(key);
		}
		if (concept.formula)
			assert.match(
				renderToString(concept.formula, { output: "mathml" }),
				/<math /,
			);
	}
});

function annotate(markup: string) {
	const root = fromHtml(markup, { fragment: true });
	const text = () => {
		let result = "";
		visit(root, "text", (node) => {
			result += node.value;
		});
		return result;
	};
	const before = text();
	const frontmatter: Record<string, unknown> = {};
	const file = new VFile({ data: { astro: { frontmatter } } });
	rehypeGlossary()(root, file);
	assert.equal(text(), before);
	const marked: string[] = [];
	visit(root, "element", (node) => {
		if (!node.properties["data-concept"]) return;
		const child = node.children[0];
		assert(child.type === "text");
		marked.push(child.value);
	});
	return { marked, ids: frontmatter.glossaryIds };
}

test("hints keep exact text offsets and ignore headings, links, code, captions and math", () => {
	assert.deepEqual(
		annotate(`
  <section><h2>Transformer 架构</h2>
  <p><a href="#">VLA</a><code>RL</code><span class="katex"><math><mi>CNN</mi></math></span></p>
  <pre><code>正则化</code></pre><figure><figcaption>知识蒸馏</figcaption></figure>
  <p>研究 <strong>transformer</strong> 架构与 Transformer。<em>强化学习</em>（RL）。</p>
  <ul><li>视觉语言动作模型与 VLA 的例子</li></ul></section>`),
		{
			marked: ["transformer", "强化学习", "视觉语言动作模型"],
			ids: ["transformer", "reinforcement-learning", "vision-language-action"],
		},
	);
});

test("matches whole abbreviations and the longest alias in each note independently", () => {
	const markup =
		"<p>RL-VLM-F、VLA2、_RL、CNNs，训练VLA。Transformer 架构，Transformer。</p>";
	const expected = {
		marked: ["VLA", "Transformer 架构"],
		ids: ["vision-language-action", "transformer"],
	};
	assert.deepEqual(annotate(markup), expected);
	assert.deepEqual(annotate(markup), expected);
});
