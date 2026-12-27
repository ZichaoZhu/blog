<script lang="ts">
import { onMount, tick } from "svelte";
import { downloadText } from "../../utils/download-text";
import { escapeMarkdown } from "../../utils/reader-archive";
import {
	cardsKey,
	type Grade,
	gradeCard,
	grades,
	interval,
	type ReviewCard,
	readCards,
	saveCard,
	sourceUrl,
} from "../../utils/review-cards";
import ReviewCardEditor from "./ReviewCardEditor.svelte";

export let sources: { slug: string; title: string }[];
const titles = new Map(sources.map((s) => [s.slug, s.title]));
const format = new Intl.DateTimeFormat("zh-CN", {
	dateStyle: "medium",
	timeStyle: "short",
});
const batch = 20;
let cards: ReviewCard[] = [];
let ready = false;
let library = false;
let busy = false;
let timer: number;
let now = 0;
let query = "";
let limit = batch;
let message = "";
let error = "";
let editing: { previous?: ReviewCard } | undefined;
let undo: { before: ReviewCard; after: ReviewCard } | undefined;
let answer = false;
let question: HTMLElement;
let solution: HTMLElement;

$: due = cards.filter((c) => c.dueAt <= now);
$: current = due[0];
$: results = cards.filter((c) =>
	[c.front, c.back, titles.get(c.slug)]
		.join(" ")
		.toLowerCase()
		.includes(query.trim().toLowerCase()),
);

function updateTime() {
	now = Date.now();
	clearTimeout(timer);
	const next = cards.find((c) => c.dueAt > now);
	if (next)
		timer = window.setTimeout(
			updateTime,
			Math.min(next.dueAt - now, 86_400_000),
		);
}
function refresh(items = readCards()) {
	ready = !!items;
	error = items ? "" : "无法读取本机卡片，请检查浏览器的存储权限和数据。";
	message = "";
	undo = undefined;
	answer = false;
	cards = (items ?? []).sort((a, b) => a.dueAt - b.dueAt);
	updateTime();
}
onMount(() => {
	refresh();
	return () => clearTimeout(timer);
});
function edit(previous?: ReviewCard) {
	editing = { previous };
}
function saved(items: ReviewCard[]) {
	editing = undefined;
	refresh(items);
	message = "卡片已保存。";
}
async function reveal() {
	answer = true;
	await tick();
	solution.focus();
}
async function change(before: ReviewCard, after?: ReviewCard) {
	busy = true;
	try {
		refresh(await saveCard(before, after));
		return true;
	} catch (e) {
		error = (e as Error).message;
		return false;
	} finally {
		busy = false;
	}
}
async function rate(before: ReviewCard, grade: Grade) {
	const after = gradeCard(before, grade);
	if (await change(before, after)) {
		message = `下次复习 · ${format.format(after.dueAt)}`;
		undo = { before, after };
		await tick();
		question?.focus();
	}
}
async function rollback() {
	if (undo && (await change(undo.after, undo.before)))
		message = "已撤销上次评分。";
}
async function remove(card: ReviewCard) {
	if (
		confirm("删除这张卡片及复习记录？原笔记和批注会保留。") &&
		(await change(card))
	)
		message = "卡片已删除。";
}
function download() {
	const lines = ["# 我的知识卡片", ""];
	cards.forEach((c, i) => {
		lines.push(
			`## 卡片 ${i + 1}`,
			"",
			`**正面**　${escapeMarkdown(c.front)}`,
			"",
			`**背面**　${escapeMarkdown(c.back)}`,
			"",
		);
		if (titles.has(c.slug))
			lines.push(
				"[原文 · " +
					escapeMarkdown(titles.get(c.slug) ?? c.slug) +
					"](" +
					location.origin +
					"/notes/" +
					c.slug +
					"/)",
				"",
			);
		lines.push(
			`已复习 ${c.reviews} 次 · 下次复习 ${format.format(c.dueAt)}`,
			"",
		);
	});
	downloadText(lines.join("\n"), "我的知识卡片.md");
}
</script>

<svelte:window on:storage={e=>{if(!e.key||e.key===cardsKey)refresh()}} on:focus={updateTime}/>
<div class="row">
 <div class="actions">
  <button type="button" aria-pressed={!library} on:click={()=>library=false}>待复习 {due.length}</button>
  <button type="button" aria-pressed={library} on:click={()=>{library=true;answer=false}}>全部卡片 {cards.length}</button>
 </div>
 <div class="actions">
  {#if cards.length}<button type="button" on:click={download}>导出 Markdown</button>{/if}
  <button type="button" class="primary" disabled={!ready||busy} on:click={()=>edit()}>＋ 新建卡片</button>
 </div>
</div>
<div class="actions">
 <p role="status" class="notice" class:error={!!error}>{error||message}</p>
 {#if undo}<button type="button" on:click={rollback} disabled={busy}>撤销评分</button>{/if}
</div>
{#if editing}
 <ReviewCardEditor {titles} previous={editing.previous} onSave={saved} onClose={()=>editing=undefined}/>
{/if}
{#if ready}
 {#if !cards.length}
  <section class="panel stack">
   <h2>从第一张卡片开始</h2>
   <p>从笔记中选中一句话，点击「制作卡片」。选中的内容会填入背面，你只需在正面写下问题。</p>
   <div class="actions"><a class="link" href="/courses/">浏览课程 →</a><a class="link" href="/papers/">浏览论文 →</a></div>
  </section>
 {:else if library}
  <input type="search" aria-label="搜索卡片" placeholder="搜索问题、答案或原文标题" bind:value={query} on:input={()=>limit=batch}/>
  <p class="hint">展开卡片可回看答案，不影响复习时间。</p>
  {#each results.slice(0,limit) as card (card.id)}
   <details>
    <summary>{card.front}</summary>
    <div class="stack">
     <p class="answer">{card.back}</p>
     <p class="hint">
      {#if card.reviews}已复习 {card.reviews} 次 · 上次 {format.format(card.reviewedAt)}<br/>{/if}
      {card.dueAt<=now?"待复习":"下次复习"} · {format.format(card.dueAt)}
     </p>
     <div class="row">
      {@render source(card)}
      <div class="actions">
       <button type="button" disabled={busy} on:click={()=>edit(card)}>编辑卡片</button>
       <button type="button" class="danger" disabled={busy} on:click={()=>remove(card)}>删除卡片</button>
      </div>
     </div>
    </div>
   </details>
  {:else}<p class="panel hint">没有匹配的卡片。</p>{/each}
  {#if results.length>limit}<button type="button" on:click={()=>limit+=batch}>显示更多卡片</button>{/if}
 {:else if current}
  <section class="panel stack">
   <div class="row">
    <span class="tag">{current.reviews?"第 "+(current.reviews+1)+" 次复习":"新卡片"}</span>
    <button type="button" disabled={busy} on:click={()=>edit(current)}>编辑卡片</button>
   </div>
   <h2 tabindex="-1" bind:this={question}>{current.front}</h2>
   {#if answer}
    <p class="answer" tabindex="-1" bind:this={solution}>{current.back}</p>
    {@render source(current)}
    <p class="hint">这次记得怎么样？选择后将安排下一次复习。</p>
    <div class="grades">
     {#each grades as grade}
      {@const days=interval(current.intervalDays,grade)}
      <button type="button" disabled={busy} on:click={()=>rate(current,grade)}>
       {grade}<small>{days ? days+" 天" : "10 分钟"}</small>
      </button>
     {/each}
    </div>
   {:else}
    <div class="actions"><button type="button" class="primary" on:click={reveal}>显示答案</button></div>
   {/if}
  </section>
 {:else}
  <div class="panel stack">
   <h2 tabindex="-1" bind:this={question}>到期卡片已复习完</h2>
   <p>下一张卡片将在 {format.format(cards[0].dueAt)} 到期。可以到「全部卡片」随时回看。</p>
  </div>
 {/if}
 <p class="hint">卡片保存在本机，清除数据前请先备份。</p>
{/if}
{#snippet source(card:ReviewCard)}
 {#if titles.has(card.slug)}
  <a class="source" data-no-swup href={sourceUrl(card)}>查看原文 · {titles.get(card.slug)} ↗</a>
 {:else if card.slug}<small>{card.slug}（未公开）</small>{/if}
{/snippet}

<style>
 h2,.answer,summary{white-space:pre-wrap}
 .answer{color:var(--sub);line-height:1.8;border-top:1px solid var(--line);padding-top:14px}
 .source{font-size:.88rem;color:var(--blue);padding-block:6px}
 .source:hover{text-decoration:underline}
 .grades{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
 .grades button{flex-direction:column;background:var(--surface);box-shadow:0 0 0 1px var(--line)}
 .grades button:first-child{color:var(--pink)}
 .grades button:nth-child(2){color:var(--warm)}
 input[type=search]{margin:16px 0 8px}
 .hint{margin-bottom:8px}
 .notice:not(:empty){margin:8px 0}
 @container desk (width < 440px){.grades{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style>
