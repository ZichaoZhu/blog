<script lang="ts">
import { onMount, tick } from "svelte";
import { courses, topics } from "../../data/catalog";
import type { SearchResult } from "../../global";
import { searchPublicNotes } from "../../utils/search-utils";

export let tags: string[];
export let categories: string[];
export let years: string[];
export let venues: string[];
export let directions: { id: string; label: string }[];
export let statuses: { id: string; label: string }[];

const firstScreen = 5;
const batch = 20;
let keyword = "";
let selection: Record<string, string> = {};
let loading = false;
let error = "";
let searched = false;
let total = 0;
let requested = batch;
let results: SearchResult[] = [];
let pending: Array<{ data: () => Promise<SearchResult> }> = [];
let requestId = 0;
let list: HTMLUListElement;

const options = (items: string[]) => items.map((id) => ({ id, label: id }));
const types = [
	["course", "课程"],
	["paper", "论文"],
	["log", "日志"],
	["idea", "想法"],
	["experiment", "实验"],
	["note", "笔记"],
	["project", "项目"],
].map(([id, label]) => ({ id, label }));
const fields = [
	{ key: "type", name: "类型", choices: types },
	{
		key: "topic",
		name: "主题",
		choices: topics.map((t) => ({ id: t.id, label: t.name })),
	},
	{ key: "tag", name: "标签", choices: options(tags) },
	{
		key: "course",
		name: "课程",
		choices: courses.map((c) => ({ id: c.id, label: c.title })),
	},
	{ key: "category", name: "分类", choices: options(categories) },
];
const paperFields = [
	{ key: "status", name: "阅读状态", choices: statuses },
	{ key: "direction", name: "研究方向", choices: directions },
	{ key: "year", name: "论文年份", choices: options(years) },
	{ key: "venue", name: "会议或来源", choices: options(venues) },
	{
		key: "tree",
		name: "论文解析树",
		choices: [
			{ id: "yes", label: "有解析树" },
			{ id: "no", label: "未附解析树" },
		],
	},
];
$: visible = fields
	.filter(({ key }) => {
		if (key === "course") return !selection.type || selection.type === "course";
		if (key === "category") return !!selection.category;
		return true;
	})
	.concat(selection.type === "paper" ? paperFields : []);

let ready = false;
let navigating = false;
let showFilters = false;
let wide = false;
$: chips = visible.flatMap((field) => {
	const value = selection[field.key];
	if (!value) return [];
	const label = field.choices.find((item) => item.id === value)?.label ?? value;
	return [{ key: field.key, name: field.name, label }];
});

function submit(reset = false, remove?: string) {
	const params = new URLSearchParams();
	if (!reset) {
		if (keyword.trim()) params.set("q", keyword.trim());
		for (const { key } of visible) {
			if (
				key === remove ||
				(remove === "type" && paperFields.some((field) => field.key === key))
			)
				continue;
			if (selection[key]) params.set(key, selection[key]);
		}
	}
	const target = "/search/" + (params.size ? "?" + params : "");
	// Swup owns page history. A null pushState entry would be skipped on Back.
	if (target === location.pathname + location.search) {
		restore();
		return;
	}
	requestId++;
	loading = true;
	// During a Swup visit the URL changes before the new form replaces this one.
	navigating = true;
	if (window.swup) window.swup.navigate(target, { animate: false });
	else location.assign(target);
}

function remember(index?: number) {
	history.replaceState(
		{
			...history.state,
			searchView: {
				count: Math.max(batch, results.length),
				index,
				top: window.scrollY,
			},
		},
		"",
	);
}

async function appendResults(id: number, end: number) {
	const next = await Promise.all(
		pending.slice(results.length, end).map((item) => item.data()),
	);
	if (id === requestId) results = [...results, ...next];
}

async function restore(retry = false) {
	const params = new URLSearchParams(location.search);
	keyword = params.get("q") ?? "";
	const filters: Record<string, string> = {};
	for (const { key } of [...fields, ...paperFields]) {
		const value = params.get(key);
		if (value) filters[key] = value;
	}
	if (paperFields.some(({ key }) => filters[key])) filters.type = "paper";
	if (filters.type && filters.type !== "course") delete filters.course;
	selection = filters;
	const id = ++requestId;
	error = "";
	results = [];
	pending = [];
	total = 0;
	searched = !!(keyword.trim() || Object.keys(selection).length);
	loading = searched;
	if (!searched) return;
	const saved = history.state?.searchView;
	if (!retry) requested = saved?.count || batch;
	try {
		// Pagefind caches a rejected fragment promise. Only an explicit retry
		// should reacquire the query and its handles from a clean instance.
		const response = await searchPublicNotes(
			keyword,
			filters,
			window.__loadPagefind?.(retry),
		);
		if (id !== requestId) return;
		pending = response.results;
		total = pending.length;
		// Start both batches in order. Keep the first five visible even if
		// a later fragment fails before the first batch finishes.
		if (!saved && total > firstScreen) {
			const visibleRows = appendResults(id, firstScreen);
			const rest = Promise.allSettled(
				pending.slice(firstScreen, requested).map((item) => item.data()),
			);
			await visibleRows;
			const remaining = await rest;
			if (id !== requestId) return;
			results = [
				...results,
				...remaining.map((item) => {
					if (item.status === "rejected") throw item.reason;
					return item.value;
				}),
			];
		} else await appendResults(id, requested);
		if (id !== requestId) return;
		if (saved?.index != null) {
			await tick();
			if (id !== requestId || !list.isConnected) return;
			const link = list.querySelectorAll("a")[saved.index];
			if (link) {
				window.scrollTo({ top: saved.top, behavior: "instant" });
				link.focus({ preventScroll: true });
				const bounds = link.getBoundingClientRect();
				if (bounds.bottom < 80 || bounds.top >= innerHeight)
					link.scrollIntoView({ block: "center", behavior: "instant" });
			}
		}
	} catch {
		if (id === requestId) error = "搜索暂不可用，请重试或从下方入口浏览。";
	} finally {
		if (id === requestId) loading = false;
	}
}

async function more() {
	const id = requestId;
	loading = true;
	error = "";
	try {
		requested = results.length + batch;
		await appendResults(id, requested);
		if (id !== requestId) return;
		remember();
	} catch {
		if (id === requestId) error = "加载失败，请重试。";
	} finally {
		if (id === requestId) loading = false;
	}
}

onMount(() => {
	ready = true;
	const media = matchMedia("(min-width:725px)");
	const resize = () => {
		wide = media.matches;
	};
	resize();
	media.addEventListener("change", resize);
	restore();
	return () => {
		media.removeEventListener("change", resize);
		requestId++;
	};
});
</script>

<div class="search-view">
	<!-- Full-page Back can restore an unsent edit after hydration. The URL
	     owns both the applied filters and their visible form values. -->
	<form autocomplete="off" inert={navigating} on:submit|preventDefault={() => submit()} class="knowledge-form" aria-label="搜索公开记录">
		<div class="query">
  <label><span class="sr-only">关键词</span>
			<input name="q" disabled={!ready} type="search" bind:value={keyword} class="border rounded-lg p-3 w-full bg-transparent" placeholder={wide?"标题、作者、正文、arXiv 或 DOI":"搜索笔记"} />
		</label>
		<button type="submit" disabled={!ready} class="run-search">搜索</button>
   <button type="button" class="show-filters" aria-expanded={showFilters} aria-controls="search-filters" on:click={() => showFilters=!showFilters}>筛选</button>
  </div>
  <div class="filters" id="search-filters" hidden={!wide && !showFilters}>
			{#each visible as field (field.key)}
				<label class="grid gap-1">{field.name}
					<select aria-label={field.name} name={field.key} value={selection[field.key] ?? ""} on:change={e => selection = {...selection, [field.key]:e.currentTarget.value}} class="border rounded-lg p-2 bg-(--card-bg)">
						<option value="">全部{field.name}</option>
						{#if selection[field.key] && !field.choices.some(item => item.id === selection[field.key])}
							<option value={selection[field.key]}>{selection[field.key]}</option>
						{/if}
						{#each field.choices as item}<option value={item.id}>{item.label}</option>{/each}
					</select>
				</label>
			{/each}
		</div>
		{#if chips.length || keyword}
   <div class="chips">
    {#each chips as chip}
     <button type="button" on:click={()=>submit(false,chip.key)} aria-label={"移除"+chip.name+" "+chip.label}>{chip.label} <span aria-hidden="true">×</span></button>
    {/each}
    <button type="button" class="clear" on:click={() => submit(true)}>重置</button>
   </div>
  {/if}
 </form>
	<p role="status" aria-live="polite" class="search-status">{loading ? '正在搜索…' : error || (!searched ? '输入关键词，或选择筛选条件。' : total ? '找到 ' + total + ' 篇公开记录。' : '没有匹配的公开记录。')}</p>
 {#if error}
 <button type="button" class="btn-regular knowledge-action" on:click={() => restore(true)}>重试</button>
 {/if}
 <ul class="collection-list" bind:this={list}>
		{#each results as result, i}
			<li data-search-result>
				<a href={result.url} class="topic-group search-result" aria-label={result.meta.title} on:click={() => remember(i)}>
					<div><h2>{result.meta.title}</h2><p>{@html result.excerpt}</p></div>
					<span class="topic-arrow" aria-hidden="true">›</span>
				</a>
			</li>
		{/each}
	</ul>
	{#if !error && results.length && results.length < total}
		<button type="button" on:click={more} disabled={loading} class="btn-regular px-5 py-3 mt-5 rounded-lg">加载更多</button>
	{/if}
</div>

<style>
 .search-view,.knowledge-form {min-width:0}
 .knowledge-form {display:grid;gap:12px;}
 .query {display:flex;gap:8px;align-items:stretch}
 .query label {flex:1}
 .query input {font-size:1rem;background:var(--surface);padding:10px 12px;height:46px}
 .query button,.chips button{border-radius:9px;min-height:44px;padding-inline:16px;font-size:.875rem;font-weight:550}
 .run-search{background:var(--blue);color:var(--paper)}
 .run-search:hover{background:var(--pink)}
 .show-filters{display:none;color:var(--blue);background:var(--soft)}
 .filters {display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;}
 .filters label{font-size:.8125rem;color:var(--sub)}
 .filters select{font-size:.875rem;color:var(--ink);min-height:44px}
 .chips{display:flex;align-items:center;flex-wrap:wrap;gap:6px}
 .chips button{min-height:34px;padding:4px 10px;text-align:left;background:var(--soft);color:var(--blue);overflow-wrap:anywhere}
 .chips button.clear{background:transparent;margin-left:auto}
 .chips button:hover,.show-filters:hover{background:var(--lilac);color:var(--pink)}
 .search-status{color:var(--sub);font-size:.875rem;padding:12px 0;border-bottom:1px solid var(--line)}
 .search-result > div {min-width:0;overflow-wrap:anywhere}
 @media(max-width:724px) {
  .filters{grid-template-columns:repeat(2,minmax(0,1fr))}
  .show-filters{display:block}
  .query button{padding-inline:12px}
  .chips button{font-size:.8125rem}
 }
</style>
