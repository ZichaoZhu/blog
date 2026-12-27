<script lang="ts">
import { onMount, tick } from "svelte";
import { saveEntry } from "../../features/reading/entry-store";
import { protectEdits } from "../../features/reading/protect-edits";
import {
	blankEntry,
	type InboxEntry,
	inboxKey,
	inboxKinds,
	isEntry,
	localInbox,
	nextStep,
	prepareEntry,
	selectEntries,
	stageLabels,
	steps,
} from "../../utils/research-inbox";
import type { Source } from "../../utils/research-workspace";
import { paperIdentifier } from "../../utils/search-utils";
import SourcePicker from "./SourcePicker.svelte";

export let sources: Source[];
export let papers: { slug: string; identifiers: string[]; tree?: string }[];
const titles = new Map(sources.map((source) => [source.slug, source.title]));
const byId = new Map(
	papers.flatMap((paper) =>
		paper.identifiers.map((id) => [id, paper] as const),
	),
);
const trees = new Map(papers.map(({ slug, tree }) => [slug, tree]));
let draft = blankEntry();
let before: InboxEntry | undefined;
let initial = JSON.stringify(draft);
let rows: InboxEntry[] = [];
let ready = false;
let busy = false;
let picking = false;
let query = "";
let kind = "";
let archived = false;
let error = "";
let message = "";
let first: HTMLInputElement;
$: dirty = JSON.stringify(draft) !== initial;
$: visible = selectEntries(rows, archived, kind, query, titles);
$: match = byId.get(paperIdentifier(draft.url) ?? "");
$: pending = rows.filter((item) => !item.archived).length;
function refresh(): void {
	const result = localInbox();
	ready = !!result;
	if (result) rows = result;
	else error = "无法读取本机收件箱，请检查浏览器的存储权限和数据。";
}
onMount(() => {
	refresh();
	return protectEdits(() => dirty);
});
function reset(item?: InboxEntry): void {
	before = item;
	draft = item ? { ...item, related: [...item.related] } : blankEntry();
	initial = JSON.stringify(draft);
	picking = false;
}
async function edit(item: InboxEntry): Promise<void> {
	if (dirty && !confirm("放弃当前尚未保存的修改？")) return;
	error = message = "";
	reset(item);
	await tick();
	first.focus();
}
async function commit(
	previous?: InboxEntry,
	next?: InboxEntry,
	form = false,
): Promise<void> {
	busy = true;
	error = message = "";
	try {
		const matchedTitle = match && titles.get(match.slug);
		rows = await saveEntry(
			inboxKey,
			isEntry,
			previous,
			next,
			form
				? (item, latest) => prepareEntry(item, latest, matchedTitle)
				: undefined,
		);
		if (form) {
			reset();
			query = kind = "";
			archived = !!next?.archived;
		}
		message = !next
			? "已删除本机记录。"
			: previous && previous.archived !== next.archived
				? next.archived
					? "已移入归档。"
					: "已移回收件箱。"
				: "已保存到本机。";
	} catch (e) {
		error = (e as Error).message;
	} finally {
		busy = false;
	}
}
</script>

<svelte:window on:storage={(e)=>{if(!e.key || e.key===inboxKey) refresh();}}/>
<form class="panel" on:submit|preventDefault={() => commit(before, draft, true)}>
 <fieldset class="stack" disabled={!ready || busy}>
  <div class="row">
   <h2>{before ? "编辑记录" : "快速收录"}</h2>
   <div class="actions">
    <label>类别
     <select bind:value={draft.kind} on:change={(e) => draft.stage=steps(e.currentTarget.value as InboxEntry["kind"])[0]}>
      {#each Object.entries(inboxKinds) as [key,label]}<option value={key}>{label}</option>{/each}
     </select>
    </label>
    <label>进度
     <select bind:value={draft.stage}>
      {#each steps(draft.kind) as stage}<option value={stage}>{stageLabels[stage]}</option>{/each}
     </select>
    </label>
   </div>
  </div>
  <label>来源链接<input type="text" placeholder="粘贴 arXiv 链接、编号、DOI 或其他网址" bind:this={first} bind:value={draft.url}/></label>
  {#if match && !draft.related.includes(match.slug)}
   {@const slug = match.slug}
   <div class="row">
    <span>站内已有《{titles.get(slug)}》</span>
    <button type="button" on:click={() => draft.related = [...draft.related,slug]}>关联这篇笔记</button>
   </div>
  {/if}
  <label>标题或想法<input type="text" placeholder={match ? titles.get(match.slug) : "有链接时可留空"} bind:value={draft.title}/></label>
  <details bind:open={picking}>
   <summary>备注与关联笔记 · 已选 {draft.related.length} 篇</summary>
   <div class="stack">
    <label>备注<textarea rows="2" bind:value={draft.note} placeholder="为什么值得读？下一步想验证什么？"></textarea></label>
    {#if picking}<SourcePicker {sources} bind:selected={draft.related} label="关联笔记"/>{/if}
   </div>
  </details>
  <div class="actions">
   <button type="submit" class="primary">{before ? "保存修改" : "加入收件箱"}</button>
   {#if before || dirty}<button type="button" on:click={() => {reset(); error = message = "";}}>取消</button>{/if}
  </div>
 </fieldset>
</form>
{#if error}<p class="error" role="alert">{error}</p>{/if}
<p role="status" class="notice">{message}</p>
<div class="stack">
 <div class="row">
  <div class="actions">
   <button type="button" aria-pressed={!archived} on:click={() => archived=false}>收件箱 · {pending}</button>
   <button type="button" aria-pressed={archived} on:click={() => archived=true}>归档 · {rows.length-pending}</button>
  </div>
  <select aria-label="筛选类别" bind:value={kind}>
   <option value="">全部类别</option>
   {#each Object.entries(inboxKinds) as [key,label]}<option value={key}>{label}</option>{/each}
  </select>
 </div>
 <input type="search" aria-label="搜索收件箱" placeholder="搜索标题、网址、进度、备注或关联笔记" bind:value={query}/>
 {#each visible as row (row.id)}
  {@const next = nextStep(row)}
  <article class="stack" aria-label={row.title}>
   <div class="actions"><span class="tag">{inboxKinds[row.kind]}</span><span class="hint">{stageLabels[row.stage]}</span></div>
   <h3>{row.title}</h3>
   {#if row.note}<p>{row.note}</p>{/if}
   {#if row.url || row.related.length}
    <div class="actions">
     {#if row.url}<a class="link" href={row.url} target="_blank" rel="noopener noreferrer" data-no-swup>打开来源 ↗</a>{/if}
     {#each row.related as slug}
      {@const tree = trees.get(slug)}
      {#if titles.has(slug)}
       <a class="link" href={"/notes/" + slug + "/"}>{titles.get(slug)}</a>
       {#if tree}<a class="link" href={tree} target="_blank" rel="noopener noreferrer" data-no-swup>解析树 ↗</a>{/if}
      {:else}<small>原笔记已不可用 · {slug}</small>{/if}
     {/each}
    </div>
   {/if}
   <div class="actions">
    {#if !archived && next}
     <button type="button" class="advance" disabled={busy || before?.id===row.id} on:click={() => commit(row,{...row,stage:next})}>推进至{stageLabels[next]} →</button>
    {/if}
    <button type="button" disabled={busy} on:click={() => edit(row)}>编辑</button>
    <button type="button" disabled={busy || before?.id===row.id} on:click={() => commit(row,{...row,archived:!archived})}>{archived ? "移回收件箱" : "移入归档"}</button>
    <button type="button" class="danger" disabled={busy || before?.id===row.id} on:click={() => {if(confirm("删除本机记录《"+row.title+"》？此操作无法撤销。")) commit(row);}}>删除</button>
   </div>
  </article>
 {:else}
  {#if ready}
   <p class="hint">{query || kind ? "没有匹配的记录。" : archived ? "还没有归档记录。" : "收件箱是空的。粘贴论文链接或记下一条想法开始吧。"}</p>
  {/if}
 {/each}
</div>
<style>
fieldset{border:none;min-width:0;padding:0;margin:0}
article{padding:15px 0 0;border-top:1px solid var(--line)}
article.stack{gap:6px}
article p{white-space:pre-wrap}
.advance{background:var(--soft)}
button.advance:is(:hover,:focus-visible){background:var(--blue);color:var(--paper)}
.notice:not(:empty),.error{margin:8px 0}
</style>
