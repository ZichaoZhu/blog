<script lang="ts">
import { onMount, tick } from "svelte";
import { newEntryId, saveEntry } from "../../features/reading/entry-store";
import { protectEdits } from "../../features/reading/protect-edits";
import { downloadText } from "../../utils/download-text";
import { escapeMarkdown } from "../../utils/reader-archive";
import {
	blankQuestion,
	fields,
	isQuestion,
	localQuestions,
	type Question,
	questionStages,
	questionsKey,
	type Source,
} from "../../utils/research-workspace";
import { replaceViewUrl } from "../../utils/view-history";
import SourcePicker from "./SourcePicker.svelte";
export let sources: Source[];
export let questions: Question[];
const titles = new Map(sources.map((s) => [s.slug, s.title]));
const keys = Object.keys(fields) as (keyof typeof fields)[];
let mine: Question[] = [];
let ready = false;
let query = "";
let status = "";
let message = "";
let error = "";
let source: Question | undefined;
let draft: Question | undefined;
let titleInput: HTMLInputElement;
let busy = false;
let localOnly = false;
let initial = "";
let picking = false;
function refresh() {
	const items = localQuestions();
	ready = !!items;
	if (items) mine = items;
	else error = "无法读取本机问题。请检查浏览器的存储权限和数据。";
}
onMount(() => {
	refresh();
	const slug = new URLSearchParams(location.search).get("from");
	if (ready && slug && titles.has(slug)) {
		const url = new URL(location.href);
		url.searchParams.delete("from");
		replaceViewUrl(url);
		edit(
			questions.find((q) => q.id === slug) ?? {
				...blankQuestion(),
				related: [slug],
			},
			false,
		);
	}
	return protectEdits(() => !!draft && JSON.stringify(draft) !== initial);
});
$: rows = [...mine, ...(localOnly ? [] : questions)].filter(
	(q) =>
		(!status || q.stage === status) &&
		[q.title, ...keys.map((k) => q[k]), ...q.related.map((s) => titles.get(s))]
			.join(" ")
			.toLowerCase()
			.includes(query.trim().toLowerCase()),
);
async function edit(item: Question, personal: boolean) {
	message = error = "";
	source = personal ? item : undefined;
	draft = { ...item, related: [...item.related] };
	initial = JSON.stringify(draft);
	picking = false;
	await tick();
	titleInput.focus();
}
async function commit(previous: Question | undefined, next?: Question) {
	busy = true;
	message = error = "";
	try {
		mine = await saveEntry(questionsKey, isQuestion, previous, next);
		message = next ? "已保存到本机。" : "已删除本机问题。";
		draft = undefined;
		status = query = "";
	} catch (e) {
		error = (e as Error).message;
	} finally {
		busy = false;
	}
}
function save() {
	if (!draft) return;
	if (!draft.title.trim()) {
		titleInput.focus();
		error = "请先写下研究问题。";
		return;
	}
	const id = source?.id ?? newEntryId();
	commit(source, { ...draft, title: draft.title.trim(), id });
}
function exportQuestions() {
	const lines = ["# 我的研究问题", ""];
	for (const q of mine) {
		lines.push(
			`## ${escapeMarkdown(q.title)}`,
			"",
			questionStages[q.stage],
			"",
		);
		for (const key of keys)
			if (q[key])
				lines.push(`**${fields[key]}**　${escapeMarkdown(q[key])}`, "");
		for (const slug of q.related)
			if (titles.has(slug))
				lines.push(
					"- [" +
						escapeMarkdown(titles.get(slug) ?? slug) +
						"](" +
						location.origin +
						"/notes/" +
						slug +
						"/)",
				);
		lines.push("");
	}
	downloadText(lines.join("\n"), "我的研究问题.md");
}
</script>
<svelte:window on:storage={e=>{if(e.key===questionsKey||!e.key)refresh()}}/>
{#if draft}
 <form class="stack panel" on:submit|preventDefault={save}>
  <div class="row"><h2>{source?"编辑本机问题":"新建本机问题"}</h2><button type="button" on:click={()=>draft=undefined} disabled={busy}>取消</button></div>
  <label>研究问题<input type="text" required bind:this={titleInput} bind:value={draft.title} placeholder="你想验证什么？"/></label>
  <label>进展 <select bind:value={draft.stage}>{#each Object.entries(questionStages) as [key,label]}<option value={key}>{label}</option>{/each}</select></label>
  {#each keys as key}
   <label>{fields[key]}<textarea rows="2" bind:value={draft[key]}></textarea></label>
  {/each}
  <details bind:open={picking}>
   <summary>关联笔记 · 已选 {draft.related.length} 篇</summary>
   {#if picking}<SourcePicker {sources} bind:selected={draft.related} label="关联论文、实验或其他笔记"/>{/if}
  </details>
  <div class="actions"><button class="primary" type="submit" disabled={busy||!ready}>保存到本机</button>
   <button type="button" disabled={busy} on:click={()=>draft=undefined}>取消</button>
  </div>
 </form>
{:else}
 <div class="stack">
  <div class="row">
   <div class="actions"><button type="button" aria-pressed={!localOnly} on:click={()=>localOnly=false}>全部问题 {mine.length+questions.length}</button>
    <button type="button" aria-pressed={localOnly} on:click={()=>localOnly=true}>我的问题 {mine.length}</button>
   </div>
   <div class="actions">
    {#if mine.length}<button type="button" on:click={exportQuestions}>导出我的问题</button>{/if}
    <button type="button" class="primary" disabled={!ready||busy} on:click={()=>edit(blankQuestion(),false)}>＋ 新建问题</button>
   </div>
  </div>
  <div class="filters">
   <input type="search" bind:value={query} aria-label="搜索研究问题" placeholder="搜索问题、假设或关联笔记"/>
   <select aria-label="按进展筛选" bind:value={status}>
    <option value="">全部进展</option>
    {#each Object.entries(questionStages) as [key,label]}<option value={key}>{label}</option>{/each}
   </select>
  </div>
 </div>
{/if}
<p role="status" class="notice" class:error={!!error}>{error||message}</p>
{#if !draft}
 {#each rows as row}
  {@const personal=mine.includes(row)}
  <article>
   <div class="actions"><span class="tag" data-stage={row.stage}>{questionStages[row.stage]}</span><small>{personal?"仅本机":"公开笔记"}</small></div>
   <h3>{row.title}</h3>
   <dl>
    {#each keys as key}{#if row[key]}<dt>{fields[key]}</dt><dd>{row[key]}</dd>{/if}{/each}
    {#if row.related.length}<dt>关联笔记</dt><dd class="links">{#each row.related as slug}
     {#if titles.has(slug)}<a href={"/notes/"+slug+"/"}>{titles.get(slug)} ↗</a>{:else}<small>{slug}（未公开）</small>{/if}
    {/each}</dd>{/if}
   </dl>
   <div class="actions">
    <button class="track" type="button" disabled={!ready||busy} on:click={()=>edit(row,personal)}>{personal?"编辑问题":"在本机跟进"}</button>
    {#if row.related.includes("knowledge-distillation")}<a class="link" href="/research/lab/">查看实验看板 →</a>{/if}
    {#if personal}<button type="button" class="danger" disabled={busy} on:click={()=>{if(confirm("确定删除本机问题「"+row.title+"」？"))commit(row)}}>删除</button>{/if}
   </div>
  </article>
 {:else}<p class="hint panel">{localOnly&&!mine.length?"还没有本机问题。可以新建一个，或从公开笔记中选一个跟进。":"没有符合条件的问题。"}</p>{/each}
{/if}
<style>
 .filters{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:9px}
 form label{font-size:.89rem;color:var(--sub);font-weight:570}
 form :is(input,textarea){font-weight:400;margin-top:5px}
 article{border-top:1px solid var(--line);padding:20px 0;margin-top:14px}
 article h3{margin:9px 0}
 .track{background:var(--pale)}
 .tag[data-stage=running],.tag[data-stage=investigating]{color:var(--warm);background:var(--honey)}
 .tag[data-stage=completed]{color:var(--pink);background:var(--blush)}
 dl{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:7px 18px;margin:12px 0 16px;font-size:.92rem}
 dt{font-weight:560;color:var(--muted)}
 dd{white-space:pre-line;color:var(--sub);margin:0}
 .links{display:flex;flex-wrap:wrap;gap:4px 14px}
 .links a{color:var(--blue)}
 .links a:hover{text-decoration:underline}
 .notice:not(:empty){margin:10px 0}
 @container desk (width < 390px){dl{grid-template-columns:1fr;gap:3px}dt{margin-top:5px;font-size:.84rem}}
</style>
