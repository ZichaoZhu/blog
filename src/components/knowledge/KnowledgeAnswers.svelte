<script lang="ts">
import { onDestroy, onMount } from "svelte";
import { downloadText } from "../../utils/download-text";
import {
	type Evidence,
	findEvidence,
	generatePoints,
	type Mode,
	modes,
	type Point,
} from "../../utils/knowledge-answers";
import { escapeMarkdown } from "../../utils/reader-archive";
import CopyText from "./CopyText.svelte";
import ReviewCardEditor from "./ReviewCardEditor.svelte";

export let formulas: Record<string, string>;
const examples: { label: string; question: string; mode: Mode }[] = [
	{
		label: "视觉奖励",
		question:
			"我之前读过哪些使用视觉语言模型构建奖励函数的论文？它们有什么区别？",
		mode: "answer",
	},
	{
		label: "贝尔曼方程",
		question: "如何理解贝尔曼方程中的折扣项？",
		mode: "formula",
	},
	{
		label: "知识蒸馏",
		question: "知识蒸馏中温度怎样影响软标签？",
		mode: "quiz",
	},
];
let input = "";
let mode: Mode = "answer";
let sources: Evidence[] = [];
let points: Point[] = [];
let title = "";
let intent: Mode = "answer";
let busy = "";
let error = "";
let fullText = true;
let draft: { slug: string; front: string; back: string } | undefined;
let controller: AbortController | undefined;
let field: HTMLTextAreaElement;
let ready = false;
onMount(() => {
	ready = true;
});
onDestroy(() => controller?.abort());

function example(item: (typeof examples)[number]) {
	input = item.question;
	mode = item.mode;
	field.focus();
}
function markdown(heading: string, items: Evidence[], result: Point[]) {
	if (!heading) return "";
	const lines = ["# " + escapeMarkdown(heading), ""];
	for (const p of result) {
		lines.push(
			"### " + escapeMarkdown(p.question || items[p.source - 1].title),
			"",
		);
		lines.push(escapeMarkdown(p.text) + " [" + p.source + "]", "");
	}
	lines.push("## 公开依据", "");
	items.forEach((item, i) => {
		lines.push(
			"### [" +
				(i + 1) +
				"] [" +
				escapeMarkdown(item.title) +
				"](" +
				new URL(item.url, location.origin).href +
				")",
			"",
			escapeMarkdown(item.passage),
			"",
		);
		if (item.formula) lines.push("$$" + item.formula + "$$", "");
	});
	return lines.join("\n");
}
$: text = markdown(title, sources, points);
function stop() {
	controller?.abort();
	controller = undefined;
	busy = "";
}
async function ask(ai: boolean) {
	const query = input.trim();
	if (!query || busy) return;
	const current = new AbortController();
	controller = current;
	const { signal } = current;
	title = "";
	error = "";
	sources = [];
	points = [];
	busy = "正在检索公开笔记…";
	try {
		intent = mode;
		const result = await findEvidence(query, intent);
		if (signal.aborted) return;
		title = query;
		sources = result.sources;
		fullText = result.fullText;
		if (!sources.length || !ai) return;
		busy = "本机模型正在整理引用，首次加载可能需要一分钟。";
		const timer = setTimeout(() => current.abort(), 120000);
		try {
			const answer = await generatePoints(query, intent, sources, signal);
			if (!signal.aborted) points = answer;
		} finally {
			clearTimeout(timer);
		}
	} catch (e) {
		if (controller !== current) return;
		if (signal.aborted) error = "本机生成超时，仍可查看下方依据。";
		else if (e instanceof TypeError)
			error = sources.length
				? "无法连接本机 Ollama，请检查服务和网站访问权限。仍可阅读下方依据。"
				: "无法连接公开笔记索引，请刷新重试。";
		else if (e instanceof SyntaxError)
			error = "模型的回答不完整，请重新生成或直接核对原文。";
		else error = String((e as Error).message);
	} finally {
		if (controller === current) stop();
	}
}
</script>

<form class="stack" on:submit|preventDefault={()=>ask(false)}>
 <div role="group" aria-label="整理方式" class="actions modes">
  {#each Object.entries(modes) as [key,label]}
   <button type="button" disabled={!ready||!!busy} aria-pressed={mode===key} on:click={()=>mode=key as Mode}>{label}</button>
  {/each}
 </div>
 <textarea aria-label="你的问题" rows="3" maxlength="400" bind:this={field} bind:value={input} disabled={!!busy} placeholder="输入一个概念、公式或想比较的论文…" required></textarea>
 <div class="actions examples">
  <small>试一试</small>
  {#each examples as item}
   <button disabled={!ready||!!busy} type="button" on:click={()=>example(item)}>{item.label}</button>
  {/each}
 </div>
 <div class="actions">
  <button class="primary" disabled={!!busy||!input.trim()}>查找依据</button>
  <button type="button" class="model" disabled={!!busy||!input.trim()} on:click={()=>ask(true)}>用本机 AI 生成</button>
  {#if busy}<button type="button" on:click={stop}>停止</button>{/if}
 </div>
 <p class="hint">检索在浏览器内完成。仅点击生成时，问题与下方公开片段会交给本机 Ollama（deepseek-r1:8b）。不会读取私人批注或保存对话。</p>
</form>
<div role="status" class="notice" class:error={!!error}>{busy||error}</div>
{#if title}
 <section class="stack results">
  <h2>{title}</h2>
  {#if !fullText}<p class="hint">全文索引暂不可用，本次只检索了标题、摘要、词典和论文对比信息。</p>{/if}
  {#if !sources.length}
   <p>没有找到足够的公开依据。试试用更具体的术语或论文名提问。</p>
  {:else}
   {#if points.length}
    <div class="panel stack">
     <div class="row"><h3>{modes[intent]}</h3><small>{intent==="quiz"?"本机 AI 出题 · 原文作答":"本机 AI 选摘 · 可逐条核对"}</small></div>
     {#each points as p}
      {@const source=sources[p.source-1]}
      <div>
       <strong>{p.question||source.title}</strong>
       {#if p.question}<p class="hint">参考答案取自《{source.title}》</p>{/if}
       <p>{p.text} <a class="ref" href={source.url} title={source.title} aria-label={"出处 "+p.source+" "+source.title}>[{p.source}]</a></p>
       {#if p.question}<button type="button" on:click={()=>draft={front:p.question??"",back:p.text,slug:source.slug}}>制作复习卡片</button>{/if}
      </div>
     {/each}
    </div>
   {/if}
   <div class="row">
    <h3>公开依据 · {sources.length} 篇</h3>
    {#if sources.length>1}
     <a class="link" href={"/compare/?left="+sources[0].slug+"&right="+sources[1].slug}>对照前两篇 →</a>
    {/if}
   </div>
   {#each sources as s,i}
    <article>
     <div class="row">
      <a class="ref" href={s.url}>[{i+1}] {s.title} ↗</a>
      {#if s.status}<span class="tag">{s.status}</span>{/if}
     </div>
     {#if s.formula&&s.concept&&formulas[s.concept]}
      <!-- Only KaTeX output from the project's static glossary, never generated text. -->
      <div class="formula">{@html formulas[s.concept]}</div>
     {/if}
     <p>{s.passage}</p>
     {#if s.concept}<a class="link" href={"/glossary/#"+s.concept}>查看概念词条</a>{/if}
    </article>
   {/each}
   <div class="actions">
    <CopyText {text} label="Markdown"/>
    <button type="button" on:click={()=>downloadText(text,"知识问答.md")}>下载 Markdown</button>
   </div>
  {/if}
 </section>
{/if}
{#if draft}
 <ReviewCardEditor {draft} source={{slug:draft.slug}} titles={new Map(sources.map(s=>[s.slug,s.title]))} onClose={()=>draft=undefined}/>
{/if}
<style>
 .modes{gap:4px}
 .model{border:1px solid var(--line)}
 .examples{margin:-6px 0 0}
 .examples button{font-size:.84rem;font-weight:500}
 .notice:not(:empty){margin-top:14px}
 .results{margin-top:20px;border-top:1px solid var(--line);padding-top:16px}
 .results .panel{margin:0}
 .results .panel p{white-space:pre-line}
 .ref{color:var(--blue);font-weight:630}
 .ref:hover{text-decoration:underline}
 article{padding-block:10px 14px;border-bottom:1px solid var(--line)}
 article p{color:var(--sub);font-size:.92rem;line-height:1.85;white-space:pre-line;margin-top:7px}
 .formula{color:var(--ink);font-size:1.12rem;overflow-x:auto;padding:12px;background:var(--pale);margin:12px 0;border-radius:10px}
 .formula :global(math){math-style:normal}
</style>
