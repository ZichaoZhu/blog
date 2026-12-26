<script lang="ts">
import { onMount } from "svelte";
import { exportMarkdown, type ReaderArchive } from "../../utils/reader-archive";
import {
	includesPair,
	type NotePair,
	pairsKey,
	type ReadingChoice,
	readPairs,
	savePair,
} from "../../utils/reader-pairs";
import { attachReaderSplit } from "../../utils/reader-split";
import { readMarks } from "../../utils/reader-store";
import { replaceViewUrl } from "../../utils/view-history";
import CopyText from "./CopyText.svelte";
import NotePane from "./NotePane.svelte";

export let notes: ReadingChoice[];
const index = new Map(notes.map((row) => [row.slug, row]));
const sides = ["第一篇", "第二篇"];
const keys = ["left", "right"];
let selection: (ReadingChoice | undefined)[] = [undefined, undefined];
let pairs: NotePair[] = [];
let warning = "";
let storageError = "";
let expanded = -1;
let replacing = [false, false];
let size = 50;
let compact = false;
let panels: HTMLDivElement;
let separator: HTMLDivElement;
let savedDialog: HTMLDialogElement;
let excerptDialog: HTMLDialogElement;
let markdown = "";
let ready = false;
$: pair =
	selection[0] && selection[1]
		? ([selection[0].slug, selection[1].slug] as NotePair)
		: undefined;
$: saved = !!pair && includesPair(pairs, pair);

function update(items: NotePair[] | null) {
	storageError = items
		? ""
		: "无法读取或保存组合，请检查浏览器的站点数据和存储权限。";
	if (items) pairs = items.filter(([a, b]) => index.has(a) && index.has(b));
}

function setSelection(rows: (ReadingChoice | undefined)[]) {
	selection = rows;
	warning = "";
	const url = new URL(location.href);
	keys.forEach((key, i) => {
		const row = rows[i];
		if (row) url.searchParams.set(key, row.slug);
		else url.searchParams.delete(key);
	});
	replaceViewUrl(url);
}

function choose(i: number, row: ReadingChoice) {
	setSelection(selection.map((current, n) => (i === n ? row : current)));
	if (!selection[1 - i]) expanded = -1;
}

function load([a, b]: NotePair) {
	replacing = [false, false];
	expanded = -1;
	setSelection([index.get(a), index.get(b)]);
	savedDialog.close();
}

function excerpts() {
	const articles: ReaderArchive["articles"] = [];
	for (const note of selection) {
		if (!note) continue;
		const marks = readMarks(note.slug);
		if (!marks) {
			warning = "无法读取本机批注，请检查浏览器的站点数据和存储权限。";
			return;
		}
		if (marks.length) articles.push({ slug: note.slug, marks });
	}
	markdown = articles.length
		? exportMarkdown(
				{ format: "goongmly-reading", version: 1, reading: [], articles },
				new Map(notes.map((note) => [note.slug, note.title])),
				location.origin,
			)
		: "";
	excerptDialog.showModal();
}

// The site heading owns preferences. Mirror the applied values, including
// session-only changes when browser storage is unavailable, without writing them.
function syncAppearance() {
	const root = document.documentElement;
	for (const frame of panels.querySelectorAll<HTMLIFrameElement>(
		"iframe[data-note-frame]",
	)) {
		const target = frame.contentDocument?.documentElement;
		if (!target) continue;
		target.classList.toggle("dark", root.classList.contains("dark"));
		for (const key of ["md", "font", "theme"])
			target.dataset[key] = root.dataset[key];
		target.style.setProperty("--size", root.style.getPropertyValue("--size"));
	}
}

onMount(() => {
	const url = new URL(location.href);
	const chosen = keys.map((key) => index.get(url.searchParams.get(key) ?? ""));
	if (chosen[0] === chosen[1]) chosen[1] = undefined;
	setSelection(chosen);
	if (keys.some((key, i) => url.searchParams.has(key) && !chosen[i]))
		warning = "链接中的笔记不可用或重复，请重新选择。";
	update(readPairs());
	const controller = new AbortController();
	const { signal } = controller;
	window.addEventListener(
		"storage",
		(event) => {
			if (event.key === pairsKey || event.key === null) update(readPairs());
		},
		{ signal },
	);
	const preferences = new MutationObserver(syncAppearance);
	preferences.observe(document.documentElement, {
		attributeFilter: ["class", "style", "data-md", "data-font", "data-theme"],
	});
	panels.addEventListener("load", syncAppearance, { capture: true, signal });
	const media = matchMedia("(max-width: 850px)");
	compact = media.matches;
	media.addEventListener("change", () => (compact = media.matches), { signal });
	attachReaderSplit(
		separator,
		panels,
		media,
		(value) => (size = Math.max(30, Math.min(70, Math.round(value)))),
		() => panels.getBoundingClientRect(),
		signal,
	);
	ready = true;
	return () => {
		controller.abort();
		preferences.disconnect();
	};
});
</script>

<div class="workspace">
 <header>
  <h1>对照阅读</h1>
  <span class="hint">拖动分隔线调整大小，复制网址可分享两篇笔记。</span>
  <button type="button" class="btn-plain" aria-pressed={saved} disabled={!pair}
   on:click={()=>pair && savePair(pair,!saved).then(update)}>{saved?"取消保存":"保存组合"}</button>
  <button type="button" class="btn-plain" aria-haspopup="dialog" on:click={()=>savedDialog.showModal()}>本机组合 {pairs.length}</button>
  <button type="button" class="btn-plain" aria-haspopup="dialog" disabled={!pair} on:click={excerpts}>两篇摘录</button>
 </header>
 <p role="status">{storageError || warning}</p>
 <div class="panels" bind:this={panels} class:expanded={expanded!==-1} style:--share={size}>
  {#each sides as label,i}
   {#if i===1}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex (focusable separator for keyboard resizing) -->
    <div role="separator" aria-label="调整两篇笔记的大小" aria-orientation={compact ? "horizontal" : "vertical"}
     aria-valuenow={size} aria-valuemin="30" aria-valuemax="70" tabindex="0" bind:this={separator} hidden={expanded!==-1}
     title="拖动或使用方向键调整大小"></div>
   {/if}
   <div class="pane" hidden={expanded!==-1 && expanded!==i}>
    {#if ready}
     <NotePane {label} {notes} bind:replacing={replacing[i]} note={selection[i]} other={selection[1-i]} choose={row=>choose(i,row)}
      expanded={expanded===i} expand={()=>expanded=expanded===i?-1:i}/>
    {/if}
   </div>
  {/each}
 </div>
</div>

<dialog aria-label="本机组合" bind:this={savedDialog}>
 <header><h2>本机组合</h2><button type="button" class="btn-plain" on:click={()=>savedDialog.close()}>关闭</button></header>
 <p>组合只保存在当前浏览器。复制对照页网址也能在其他设备打开，不包含私人批注。</p>
 <p role="status">{storageError}</p>
 {#each pairs as item}
  <div class="pair">
   <button type="button" class="btn-plain titles" on:click={()=>load(item)}>
    <span>{index.get(item[0])?.title}</span>
    <span>{index.get(item[1])?.title}</span>
   </button>
   <button type="button" class="btn-plain" on:click={()=>savePair(item,false).then(update)}>移除</button>
  </div>
 {:else}
  <p>选好两篇笔记后，点「保存组合」即可在这里找回。</p>
 {/each}
</dialog>

<dialog aria-label="两篇摘录" bind:this={excerptDialog}>
 <header><h2>两篇摘录</h2><button type="button" class="btn-plain" on:click={()=>excerptDialog.close()}>关闭</button></header>
 {#if markdown}
  <CopyText text={markdown} label="Markdown"/>
  <pre role="region" aria-label="本机划线与批注">{markdown}</pre>
 {:else}
  <p>还没有摘录。选中正文后，点「划线」或「写批注」即可汇总到这里。</p>
 {/if}
</dialog>

<style>
 .workspace {height:calc(100dvh - var(--bar));min-height:400px;display:flex;flex-direction:column;padding-bottom:14px}
 header,.pair {display:flex;align-items:center;gap:6px}
 .workspace header {padding:10px 0;flex-wrap:wrap}
 h1,h2 {font-size:1.15rem;font-weight:680;margin-right:auto;white-space:nowrap}
 .hint {font-size:.8125rem;color:var(--muted);margin-right:12px}
 button {font-size:.875rem;color:var(--blue);padding:0 10px;min-height:40px;border-radius:9px}
 button:hover,button[aria-pressed=true] {background:var(--soft)}
 p[role=status]:not(:empty) {color:var(--pink);margin-bottom:8px}
 .panels {
  flex:1;min-height:0;display:grid;
  grid-template-columns:minmax(0,calc((100% - 20px) * var(--share) / 100)) 20px minmax(0,1fr);
  grid-template-rows:minmax(0,1fr)
 }
 .pane {display:grid;min-width:0;min-height:0;grid-template-rows:minmax(0,1fr)}
 [role=separator] {display:grid;place-items:center;cursor:col-resize;touch-action:none}
 [role=separator]::before {content:"";width:5px;height:68px;border-radius:8px;background:var(--line)}
 [role=separator]:is(:hover,:focus-visible,:active)::before {background:var(--ocean)}
 .panels:global(.dragging) :global(iframe) {pointer-events:none}
 dialog {position:fixed;inset:0;padding:18px 24px;margin:auto;border:1px solid var(--line);border-radius:16px;background:var(--surface);color:var(--ink);width:min(540px,100% - 24px);max-height:84dvh;overscroll-behavior:contain}
 dialog::backdrop {background-color:#20162d70}
 dialog p {margin:10px 0;color:var(--muted);font-size:.875rem}
 .pair {border-top:1px solid var(--line);padding:8px 0}
 .titles {flex:1;display:grid;justify-content:start;gap:4px;padding-block:6px;text-align:left;color:var(--ink);overflow-wrap:anywhere;white-space:normal}
 pre {white-space:pre-wrap;overflow-wrap:anywhere;margin-top:8px;display:block;width:100%;padding:10px;border:1px solid var(--line);border-radius:8px;font:.9rem/1.6 var(--mono);background:var(--paper)}
 @media(max-width:850px){
  .workspace {padding-bottom:8px}
  .workspace header {gap:1px;padding:4px 0}
  h1 {font-size:1rem}
  button {padding-inline:5px;font-size:.8125rem;min-height:42px}
  .hint {display:none}
  .panels {grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,calc((100% - 24px) * var(--share) / 100)) 24px minmax(0,1fr)}
  [role=separator] {cursor:row-resize}
  [role=separator]::before {width:68px;height:5px}
 }
 .panels.expanded {grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr)}
</style>
