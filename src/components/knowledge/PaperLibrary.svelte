<script lang="ts">
import { onMount, tick } from "svelte";
import {
	comparisonCount,
	comparisonFields,
	comparisonLabels,
	type LibraryEntry,
	type LibrarySort,
	paperBibTeX,
	readingLabel,
	readingStatuses,
	selectPapers,
} from "../../utils/paper-library";
import { replaceViewUrl, restoreListLink } from "../../utils/view-history";
import CopyText from "./CopyText.svelte";

const sortLabels: Record<LibrarySort, string> = {
	date: "笔记日期 · 最新",
	year: "论文年份 · 从新到旧",
	oldest: "论文年份 · 从旧到新",
	title: "标题 · A–Z",
};
const fieldTotal = comparisonFields.length;
const limit = 3;
const pageSize = 20;
let ready = false;
let library = false;
let all: LibraryEntry[] = [];
let phase: "idle" | "loading" | "loaded" | "error" = "idle";
let query = "";
let status = "";
let completeOnly = false;
let sort: LibrarySort = "date";
let chosen: string[] = [];
let page = 1;
let copied = "" as "" | "ok" | "manual";
let shareUrl = "";

function save() {
	const url = new URL(location.href);
	for (const key of [
		"view",
		"q",
		"status",
		"sort",
		"compare",
		"page",
		"detail",
	])
		url.searchParams.delete(key);
	if (library) {
		url.searchParams.set("view", "library");
		if (query.trim()) url.searchParams.set("q", query.trim());
		if (status) url.searchParams.set("status", status);
		if (sort !== "date") url.searchParams.set("sort", sort);
		if (completeOnly) url.searchParams.set("detail", "full");
		if (chosen.length) url.searchParams.set("compare", chosen.join(","));
		if (page > 1) url.searchParams.set("page", String(page));
	}
	replaceViewUrl(url);
	shareUrl = url.href;
	copied = "";
}
async function share() {
	try {
		await navigator.clipboard.writeText(shareUrl);
		copied = "ok";
	} catch {
		copied = "manual";
	}
}
async function load() {
	if (phase === "loaded" || phase === "loading") return;
	phase = "loading";
	try {
		const response = await fetch("/api/paper-library.json");
		if (!response.ok) throw new Error(String(response.status));
		all = await response.json();
		const slugs = new Set(all.map((row) => row.slug));
		chosen = chosen.filter((slug) => slugs.has(slug)).slice(0, limit);
		const count = selectPapers(all, query, status, sort, completeOnly).length;
		page = Math.min(page, Math.max(1, Math.ceil(count / pageSize)));
		phase = "loaded";
		// Swup changes the URL before replacing this island. A late response must
		// not append library filters to a different page.
		if (library && ready && location.pathname === "/papers/") {
			save();
			await tick();
			restoreListLink();
		}
	} catch {
		phase = "error";
	}
}
function switchView(value: boolean) {
	library = value;
	save();
	if (library) void load();
}
function reset() {
	query = "";
	status = "";
	completeOnly = false;
	sort = "date";
	page = 1;
	save();
}
function toggle(slug: string) {
	chosen = chosen.includes(slug)
		? chosen.filter((s) => s !== slug)
		: [...chosen, slug];
	save();
}
function go(to: number) {
	page = to;
	save();
	document.getElementById("library-summary")?.focus();
}
onMount(() => {
	const params = new URLSearchParams(location.search);
	ready = true;
	if (params.get("view") === "library") {
		library = true;
		query = params.get("q") ?? "";
		completeOnly = params.get("detail") === "full";
		const filter = params.get("status");
		status =
			filter === "unknown"
				? "unknown"
				: (readingStatuses.find((key) => key === filter) ?? "");
		const order = params.get("sort");
		if (order === "year" || order === "oldest" || order === "title")
			sort = order;
		const target = Number(params.get("page"));
		if (Number.isSafeInteger(target) && target > 0) page = target;
		chosen = [...new Set(params.get("compare")?.split(",") ?? [])];
		void load();
	}
	return () => {
		ready = false;
	};
});

$: filtered = selectPapers(all, query, status, sort, completeOnly);
$: shown = filtered.slice((page - 1) * pageSize, page * pageSize);
$: selected = chosen.flatMap((slug) =>
	all.filter((note) => note.slug === slug),
);
</script>

<section aria-label="论文浏览" class="paper-view" data-pagefind-ignore>
 <div class="view-switch">
  {#if ready}
   <div class="switch" role="group" aria-label="浏览方式">
    <button class="btn-plain" type="button" aria-pressed={!library} on:click={()=>switchView(false)}>主题分类</button>
    <button class="btn-plain" type="button" aria-pressed={library} on:click={()=>switchView(true)}>论文库</button>
   </div>
  {/if}
  <a class="btn-plain knowledge-action" href="/search/?type=paper">搜索论文 · 按方向、年份、来源或解析树筛选</a>
 </div>
 <div hidden={library}><slot /></div>
 {#if library}
  {#if phase==="error"}
   <div role="alert">论文库加载失败。<button type="button" on:click={load}>重试</button></div>
  {:else if phase!=="loaded"}
   <p role="status">正在读取论文库…</p>
  {:else}
   <div class="filters">
    <label>查找论文<input type="search" placeholder="标题、作者、方向、arXiv 或 DOI" value={query} on:input={e=>{query=e.currentTarget.value; page=1;save()}} /></label>
    <label>作者阅读状态
     <select aria-label="作者阅读状态" value={status} on:change={e=>{status=e.currentTarget.value;page=1;save()}}>
      <option value="">全部状态</option>
      {#each readingStatuses as s}<option value={s}>{readingLabel(s)}</option>{/each}
      <option value="unknown">未标注</option>
     </select>
    </label>
    <label>排序
     <select aria-label="排序" value={sort} on:change={e=>{sort=e.currentTarget.value as LibrarySort;page=1;save()}}>
      {#each Object.entries(sortLabels) as [id,name]}<option value={id}>{name}</option>{/each}
     </select>
    </label>
   </div>
   <div class="tools">
    <p id="library-summary" tabindex="-1" role="status">{filtered.length} 篇论文 · 可勾选 2–3 篇对比</p>
    <button class="btn-plain full-toggle" type="button" aria-pressed={completeOnly} title={comparisonFields.map(f=>comparisonLabels[f]).join("、")} on:click={()=>{completeOnly=!completeOnly;page=1;save()}}>
     <span aria-hidden="true">{completeOnly ? "✓" : ""}</span>仅看对比资料齐全
    </button>
    <button type="button" class="btn-plain" on:click={reset}>重置筛选</button>
    <button type="button" class="btn-plain" on:click={share} aria-live="polite">{copied==="ok"?"已复制链接":"分享当前视图"}</button>
   </div>
   {#if copied==="manual"}<label>请手动复制链接<input readonly value={shareUrl} on:focus={e=>e.currentTarget.select()} /></label>{/if}
   {#if selected.length}
    <section aria-label="论文对比" class="compare" id="paper-comparison" tabindex="-1">
     <div class="tools">
      <h2>论文对比 · {selected.length}/{limit}</h2>
      {#each selected as row}
       <button type="button" class="btn-plain chip" aria-label={"移除 "+row.title} on:click={()=>toggle(row.slug)}>{row.title.replace(/\s*论文笔记$/,"")} ×</button>
      {/each}
      {#if selected.length===2}
       <a class="btn-plain" href={"/compare/?left="+selected[0].slug+"&right="+selected[1].slug}>双文对照</a>
      {/if}
      <button type="button" class="btn-plain" on:click={()=>{chosen=[];save()}}>清空</button>
     </div>
     {#if selected.length===1}
      <p>再勾选一篇即可比较，切换筛选会保留已选论文。</p>
     {:else}
      <small class="pan-hint" class:three={selected.length===3}>左右滑动查看各篇论文，左侧字段会保持可见。</small>
      <!-- svelte-ignore a11y_no_noninteractive_tabindex (horizontal scrolling requires keyboard access) -->
      <div class="scroll" role="region" aria-label="论文对比表，可横向滚动" tabindex="0">
       <table aria-label="论文对比表">
        <thead><tr><th scope="col">论文</th>{#each selected as row}<th scope="col"><a href={"/notes/"+row.slug+"/"}>{row.title}</a>{#if row.paper.readingStatus}<small>作者{readingLabel(row.paper.readingStatus)}</small>{/if}</th>{/each}</tr></thead>
        <tbody>
         <tr><th scope="row">来源</th>{#each selected as row}<td>{row.paper.venue??"—"} {row.paper.year??""}</td>{/each}</tr>
         <tr><th scope="row">方向</th>{#each selected as row}<td>{row.directions.join("、")||row.tags?.join("、")||"—"}</td>{/each}</tr>
         <tr><th scope="row">简介</th>{#each selected as row}<td>{row.description}</td>{/each}</tr>
         {#each comparisonFields as f}
          <tr><th scope="row">{comparisonLabels[f]}</th>{#each selected as row}<td>{#if row.paper.comparison?.[f]}{row.paper.comparison[f]}{:else}<span class="missing">笔记未记录</span>{/if}</td>{/each}</tr>
         {/each}
         <tr><th scope="row">资料</th>{#each selected as row}<td>
          {#if row.paper.paperUrl}<a href={row.paper.paperUrl} target="_blank" rel="noopener noreferrer">原文 ↗</a>{/if}
          {#if row.paper.codeUrl}<a href={row.paper.codeUrl} target="_blank" rel="noopener noreferrer">代码 ↗</a>{/if}
          {#if row.paper.analysisUrl}<a href={row.paper.analysisUrl} target="_blank" rel="noopener noreferrer">解析树 ↗</a>{/if}
         </td>{/each}</tr>
        </tbody>
       </table>
      </div>
     {/if}
    </section>
   {/if}
   {#if !shown.length}
    <p>没有匹配的论文。请调整关键词或筛选条件，也可到主题分类查找系列导读。</p>
   {:else}
    {#if selected.length>1}
     <button type="button" class="jump" on:click={() => {
       const comparison = document.getElementById("paper-comparison");
       comparison?.focus({preventScroll:true});
       comparison?.scrollIntoView({block:"start"});
     }}>↑ 查看 {selected.length} 篇对比</button>
    {/if}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex (horizontal scrolling requires keyboard access) -->
    <div class="scroll" role="region" aria-label="论文库，可横向滚动" tabindex="0">
     <table class="library" aria-label="论文库">
      <thead><tr><th scope="col">对比</th><th scope="col">笔记 / 论文原题</th><th scope="col">年份 / 来源</th><th scope="col">作者阅读</th><th scope="col">引用</th></tr></thead>
      <tbody>
       {#each shown as row (row.slug)}
        {@const recorded = comparisonCount(row.paper)}
        <tr class:chosen={chosen.includes(row.slug)}>
         <td><label class="check"><input type="checkbox" aria-label={"对比 "+row.title} checked={chosen.includes(row.slug)} disabled={chosen.length===limit&&!chosen.includes(row.slug)} on:change={()=>toggle(row.slug)} /></label></td>
         <th scope="row"><a href={"/notes/"+row.slug+"/"}>{row.title}</a>
          <span class="coverage" class:complete={recorded===fieldTotal}>对比 {recorded}/{fieldTotal}</span>
          {#if row.paper.title}<small>{row.paper.title}</small>{/if}
         </th>
         <td>{row.paper.year??"—"} <small>{row.paper.venue??"—"}</small></td>
         <td>{readingLabel(row.paper.readingStatus)}</td>
         <td>{#if row.paper.title}<CopyText label="BibTeX" text={paperBibTeX(row.paper)}/>{:else}—{/if}</td>
        </tr>
       {/each}
      </tbody>
     </table>
    </div>
    {#if filtered.length>pageSize}
     <nav aria-label="论文库分页">
      <button type="button" class="btn-plain" disabled={page===1} on:click={()=>go(page-1)}>上一页</button>
      <span>{page} / {Math.ceil(filtered.length/pageSize)}</span>
      <button type="button" class="btn-plain" disabled={page*pageSize>=filtered.length} on:click={()=>go(page+1)}>下一页</button>
     </nav>
    {/if}
   {/if}
  {/if}
 {/if}
</section>
<style>
 .paper-view,.compare{display:grid;min-width:0;gap:14px;grid-template-columns:minmax(0,1fr);font-size:.9rem;color:var(--sub)}
 .view-switch,.tools,nav,.switch{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
 .view-switch{justify-content:space-between}
 .view-switch>a{padding:.55rem .5rem;white-space:normal;color:var(--blue);font-size:.875rem}
 .switch{border-radius:12px;padding:4px;gap:2px;background:var(--pale)}
 button{font-weight:550;min-height:40px;padding:5px 10px;border-radius:9px;color:var(--blue);transition:background var(--ease),box-shadow var(--ease)}
 button[aria-pressed=true],button:hover:not(:disabled){background:var(--soft);color:var(--blue)}
 button:active:not(:disabled){box-shadow:inset 0 0 0 2px var(--ocean)}
 button:disabled{opacity:.5}
 button.chip{border:1px solid var(--line);font-size:.8125rem;white-space:normal;overflow-wrap:anywhere}
 a{color:var(--blue);overflow-wrap:anywhere}
 a:hover{text-decoration:underline;text-underline-offset:3px}
 a+a{margin-left:.65rem}
 .filters{display:grid;grid-template-columns:minmax(0,1fr) 9rem 11.5rem;gap:10px}
 label{display:grid;gap:5px;min-width:0}
 select,input[type=search],input[readonly]{border:1px solid var(--line);color:var(--ink);background:var(--surface);border-radius:10px;min-height:44px;padding:0 .7rem;min-width:0;width:100%}
 .tools p{margin-right:auto}
 .full-toggle{display:inline-flex;gap:6px;align-items:center}
 .full-toggle span{display:grid;place-content:center;width:1em;height:1em;border:1px solid var(--ocean);border-radius:4px;font-size:.9rem}
 .full-toggle[aria-pressed=true] span{background:var(--blue);color:var(--paper);border-color:var(--blue)}
 .coverage{display:inline-block;font-size:.8125rem;font-weight:500;margin-left:6px;color:var(--muted);font-variant-numeric:tabular-nums}
 .coverage.complete{color:var(--blue)}
 .missing{color:var(--muted)}
 h2{font-size:1rem;font-weight:650;color:var(--ink)}
 .scroll{overflow:auto;max-width:100%;border-block:1px solid var(--line);overscroll-behavior-x:contain}
 table{width:100%;text-align:left;border-collapse:collapse;font-size:.875rem;line-height:1.6}
 th,td{padding:12px 8px;vertical-align:top;overflow-wrap:anywhere}
 tr+tr{border-top:1px solid var(--line)}
 th{font-weight:600;color:var(--ink)}
 thead{background:var(--pale)}
 .library{min-width:620px}
 .library th:first-child,.library td:first-child{width:56px;text-align:center}
 .library th:nth-child(2){width:48%}
 .library th:nth-child(4){width:105px}
 .library tbody a{font-size:.9625rem;color:var(--ink)}
 .library tbody a:hover{color:var(--blue)}
 .library tr.chosen{background:var(--soft)}
 .check{width:40px;height:40px;display:grid;place-items:center;cursor:pointer}
 input[type=checkbox]{width:18px;height:18px;accent-color:var(--blue)}
 small{display:block;margin-top:4px;font-size:.8125rem;font-weight:400;color:var(--muted)}
 .compare{scroll-margin-top:90px}
 .pan-hint{display:none}
 .jump{position:sticky;top:78px;z-index:2;justify-self:end;background:var(--paper);border:1px solid var(--ocean);box-shadow:0 3px 12px rgb(52 40 87 / .09)}
 .compare table :is(td,th:not(:first-child)){min-width:15rem}
 @media(max-width:1340px){.pan-hint.three{display:block}}
 .compare tr th:first-child{min-width:5rem;position:sticky;left:0;background:var(--pale)}
 nav{justify-content:center}
 :focus-visible{outline:2px solid var(--blue);outline-offset:2px}
 @media(max-width:750px){
  .jump{top:64px}
  .pan-hint{display:block}
  .compare .tools h2{width:100%}
  .compare .tools{gap:4px}
  .compare .tools button{padding:5px 8px}
  .filters{grid-template-columns:1fr 1fr}
  .filters label:first-child{grid-column:1/-1}
  .filters :is(input,select){font-size:1rem;padding-inline:.3rem}
  .tools p{width:100%}
  .compare table :is(td,th:not(:first-child)){min-width:12rem}
  .library{min-width:0;display:block}
  .library thead{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
  .library tbody{display:block}
  .library tr{display:grid;grid-template-columns:38px minmax(0,1fr) auto;align-items:center;padding:10px 0;gap:5px}
  .library th,.library td{padding:0}
  .library tr :is(th,td):nth-child(2){grid-column:2/-1;width:100%}
  .library tr td:first-child{width:38px}
  .library tr td:nth-child(3){grid-column:2/-1}
  .library td small{display:inline}
  .library tr td:nth-child(4){grid-column:2}
 }
</style>
