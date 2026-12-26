<script lang="ts">
import { onMount } from "svelte";
import type { NoteSummary } from "../../utils/note-model";
import {
	exportMarkdown,
	importArchive,
	parseArchive,
	planImport,
	type ReaderArchive,
	readArchive,
} from "../../utils/reader-archive";
import {
	commitMark,
	type ReaderMark,
	setBookmarked,
	setFolder,
} from "../../utils/reader-store";
import { replaceViewUrl } from "../../utils/view-history";

const views = { marks: "划线与批注", saved: "收藏", recent: "最近阅读" };
type View = keyof typeof views;
const perPage = 10;
let view: View = "marks";
let query = "";
let folder = "";
let kind = "";
let notice = "";
let error = "";
let page = 1;
let data: ReaderArchive | undefined;
let catalog = new Map<string, string>();
let loading = true;
let editing = "";
let name = "";
let picker: HTMLInputElement;
let preview:
	| {
			before: ReaderArchive;
			file: ReaderArchive;
			plan: ReturnType<typeof planImport>;
	  }
	| undefined;
let busy = false;
let summary: HTMLParagraphElement;

function refresh() {
	try {
		data = readArchive();
		error = "";
	} catch (e) {
		error = (e as Error).message;
		data = undefined;
	}
}

onMount(() => {
	const from = new URLSearchParams(location.search).get("view");
	if (from === "saved" || from === "recent") view = from;
	refresh();
	const controller = new AbortController();
	window.addEventListener("storage", refresh, { signal: controller.signal });
	void (async () => {
		try {
			const response = await fetch("/api/allPostMeta.json", {
				signal: controller.signal,
			});
			if (!response.ok) throw Error();
			const rows: NoteSummary[] = await response.json();
			catalog = new Map(rows.map((row) => [row.slug, row.title]));
		} catch {
			if (!controller.signal.aborted)
				notice = "未能获取公开文章列表。仍可用文章标识查看和备份本机记录。";
		} finally {
			loading = false;
		}
	})();
	return () => controller.abort();
});

function changeView(next: View) {
	view = next;
	page = 1;
	query = "";
	kind = "";
	folder = "";
	editing = "";
	notice = "";
	const url = new URL(location.href);
	if (view === "marks") url.searchParams.delete("view");
	else url.searchParams.set("view", view);
	replaceViewUrl(url);
}
function go(n: number) {
	page = n;
	summary.focus({ preventScroll: true });
	summary.scrollIntoView({ block: "center", behavior: "instant" });
}
function reportWrite(done: boolean) {
	if (!done) {
		error = "无法保存，请检查浏览器存储权限和空间。";
		return;
	}
	editing = "";
	refresh();
}
async function group(slug: string) {
	reportWrite(await setFolder(slug, name));
	folder = "";
}
async function erase(slug: string, mark: ReaderMark) {
	if (
		!window.confirm(mark.note ? "删除这条记录及其文字批注？" : "取消这条划线？")
	)
		return;
	const result = await commitMark(slug, mark, null);
	reportWrite(result.state !== "error");
	if (result.state === "conflict")
		notice = "另一页修改了这条记录，已取消删除并刷新列表。";
}

function download(format: "md" | "json") {
	refresh();
	if (!data) return;
	const json = format === "json";
	const body = json
		? JSON.stringify(data, null, 2)
		: exportMarkdown(data, catalog, location.origin);
	const blob = new Blob([body], {
		type: json ? "application/json" : "text/markdown;charset=utf-8",
	});
	const link = document.createElement("a");
	link.href = URL.createObjectURL(blob);
	link.download =
		(json ? "Goongmly-阅读备份-" : "Goongmly-批注-") +
		new Date().toISOString().slice(0, 10) +
		"." +
		format;
	link.click();
	setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
async function chooseFile() {
	const file = picker.files?.[0];
	if (!file) return;
	picker.value = "";
	preview = undefined;
	busy = true;
	error = "";
	notice = "";
	try {
		const incoming = parseArchive(await file.text());
		const before = readArchive();
		preview = { before, file: incoming, plan: planImport(before, incoming) };
	} catch (e) {
		error = (e as Error).message;
	} finally {
		busy = false;
	}
}
async function confirmImport() {
	if (!preview) return;
	busy = true;
	const { before, file, plan } = preview;
	try {
		await importArchive(before, file);
		changeView("marks");
		refresh();
		notice =
			"导入完成。新增 " +
			plan.added +
			" 条划线或批注、" +
			plan.bookmarks +
			" 个收藏和 " +
			plan.history +
			" 条阅读记录。";
	} catch (e) {
		refresh();
		error = (e as Error).message;
	} finally {
		preview = undefined;
		busy = false;
	}
}

$: marks = (data?.articles ?? []).flatMap(({ slug, marks }) =>
	marks.map((mark) => ({ slug, mark })),
);
$: recent = (data?.reading ?? [])
	.filter((r) => r.lastRead)
	.sort((a, b) => b.lastRead - a.lastRead);
$: saved = (data?.reading ?? [])
	.filter((r) => r.bookmarkedAt)
	.sort((a, b) => b.bookmarkedAt - a.bookmarkedAt);
$: groups = [
	...new Set(saved.map((r) => r.folder).filter((v): v is string => !!v)),
].sort();
$: totals = { marks: marks.length, saved: saved.length, recent: recent.length };
$: needle = query.trim().toLowerCase();
$: visibleMarks = marks.filter(
	({ slug, mark }) =>
		(!kind || (kind === "note" ? !!mark.note : !mark.note)) &&
		[catalog.get(slug) ?? slug, mark.note, mark.quote].some((t) =>
			t.toLowerCase().includes(needle),
		),
);
$: records = (view === "saved" ? saved : recent).filter(
	(r) =>
		(!folder || (r.folder ?? "") === folder || (folder === " " && !r.folder)) &&
		(catalog.get(r.slug) ?? r.slug).toLowerCase().includes(needle),
);
$: count = view === "marks" ? visibleMarks.length : records.length;
$: pages = Math.max(1, Math.ceil(count / perPage));
$: current = Math.min(page, pages);
$: start = (current - 1) * perPage;
</script>
<div class="shelf">
 <div class="tabs" role="group" aria-label="选择阅读记录">
  {#each Object.entries(views) as [key,label]}
   <button type="button" aria-pressed={view===key} on:click={()=>changeView(key as View)}>{label}<span>{totals[key as View]}</span></button>
  {/each}
 </div>
 <details class="backup">
  <summary>导出与恢复</summary>
  <p>Markdown 适合整理全部划线和批注。JSON 备份还包括收藏、分类和阅读进度。两种文件均为明文，请妥善保存。</p>
  <div class="tools">
   <button type="button" disabled={!marks.length} on:click={()=>download("md")}>导出 Markdown</button>
   <button type="button" disabled={!data} on:click={()=>download("json")}>下载 JSON 备份</button>
   <button type="button" disabled={busy} on:click={()=>picker.click()}>导入 JSON</button>
   <input type="file" bind:this={picker} hidden accept=".json,application/json" aria-label="选择阅读备份" on:change={chooseFile}/>
  </div>
  {#if preview}
   {@const plan=preview.plan}
   <div class="preview" role="group" aria-label="导入预览">
    <strong>导入预览</strong>
    <p>新增 {plan.added} 条划线或批注、{plan.bookmarks} 个收藏和 {plan.history} 条阅读记录。</p>
    <p>跳过 {plan.duplicates} 条重复标记和 {plan.conflicts} 条冲突标记。保留本机现有的批注、分类和进度。</p>
    <div class="tools">
     <button class="primary" type="button" disabled={busy||!(plan.added+plan.bookmarks+plan.history)} on:click={confirmImport}>确认合并</button>
     <button type="button" disabled={busy} on:click={()=>preview=undefined}>取消导入</button>
    </div>
   </div>
  {/if}
 </details>
 {#if notice}<p role="status">{notice}</p>{/if}
 {#if error}<p role="alert">{error}</p>{/if}
 <div class="filters">
  <input type="search" bind:value={query} on:input={()=>page=1} aria-label="检索我的阅读" placeholder={view==="marks"?"搜标题、原句或批注":"查找文章标题"}/>
  {#if view==="saved"}
   <select aria-label="筛选收藏分类" bind:value={folder} on:change={()=>page=1}>
    <option value="">全部分类</option><option value=" ">未分类</option>
    {#each groups as group}<option value={group}>{group}</option>{/each}
   </select>
  {:else if view==="marks"}
   <select aria-label="筛选批注类型" bind:value={kind} on:change={()=>page=1}>
    <option value="">全部标记</option><option value="note">有文字批注</option><option value="line">仅划线</option>
   </select>
  {/if}
 </div>
 <p class="summary" bind:this={summary} tabindex="-1" role="status">
  {#if loading}正在读取…{:else if count}共 {count} 条 · 第 {current} / {pages} 页
  {:else if query||kind||folder}没有匹配的记录，请调整搜索条件。
  {:else if view==="marks"}在文章里选中文字，点击「划线」或「写批注」，就会显示在这里。
  {:else if view==="saved"}点击文章顶部的「收藏」，就能在这里分组整理。
  {:else}读过的文章会出现在这里。{/if}
 </p>
 {#if !loading && data}
  <ol>
   {#if view==="marks"}
    {#each visibleMarks.slice(start,start+perPage) as {slug,mark}}
     <li>
      <div class="heading">
       <strong>{catalog.get(slug)??slug}</strong>
       <span>{mark.note?(mark.highlighted===false?"仅批注":"划线与批注"):"仅划线"}</span>
      </div>
      <blockquote>{mark.quote}</blockquote>
      {#if mark.note}<p class="memo">{mark.note}</p>{/if}
      <div class="tools">
       {#if catalog.has(slug)}
        <a data-no-swup href={"/notes/"+slug+"/#annotation-"+mark.start+"-"+mark.quote.length}>定位原文与编辑 →</a>
       {:else}<span>未找到公开文章</span>{/if}
       <button type="button" class="remove" on:click={()=>erase(slug,mark)}>删除记录</button>
      </div>
     </li>
    {/each}
   {:else}
    {#each records.slice(start,start+perPage) as row (row.slug)}
     <li>
      <div class="heading">
       {#if catalog.has(row.slug)}
        <a href={"/notes/"+row.slug+"/"+(row.progress>0&&row.progress<100?"#continue":"")}>{catalog.get(row.slug)}</a>
       {:else}<strong>{row.slug} · 未找到公开文章</strong>{/if}
       <span>{row.progress===100?"已读完":row.progress+"%"}</span>
      </div>
      {#if view==="saved"}
       {#if editing===row.slug}
        <form class="tools" on:submit|preventDefault={()=>group(row.slug)}>
         <input list="folder-list" aria-label="收藏分类名称" bind:value={name} maxlength="40" placeholder="输入或选择分类，留空移除"/>
         <datalist id="folder-list">{#each groups as label}<option value={label}></option>{/each}</datalist>
         <button class="primary" type="submit">保存分类</button><button type="button" on:click={()=>editing=""}>取消</button>
        </form>
       {:else}
        <div class="tools">
         <button type="button" on:click={()=>{name=row.folder??"";editing=row.slug}}>{row.folder?"分类 · "+row.folder:"设置分类"}</button>
         <button type="button" class="remove" on:click={async()=>reportWrite(await setBookmarked(row.slug,false))}>取消收藏</button>
        </div>
       {/if}
      {/if}
     </li>
    {/each}
   {/if}
  </ol>
 {/if}
 {#if pages>1}
  <nav class="pagination" aria-label="阅读记录分页">
   <button type="button" disabled={current===1} on:click={()=>go(current-1)}>上一页</button>
   <span>{current} / {pages}</span>
   <button type="button" disabled={current===pages} on:click={()=>go(current+1)}>下一页</button>
  </nav>
 {/if}
</div>

<style>
 /* A native select sizes itself to the longest folder. Keep the surrounding
    page grid sized to its column even when that name is wider than the phone. */
 .shelf{contain:inline-size;min-width:0;color:var(--ink);line-height:1.7;overflow-wrap:anywhere}
 .tabs,.filters,.tools,.heading,.pagination{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
 .tabs{gap:4px;padding-bottom:12px;border-bottom:1px solid var(--line)}
 button,a,summary{font:550 .9rem/1.55 var(--sans);color:var(--blue);border-radius:9px;padding:9px 12px;cursor:pointer;min-height:40px;transition:background-color var(--ease)}
 button:not(:disabled):is(:hover,:focus-visible),a:is(:hover,:focus-visible),summary:hover,button[aria-pressed=true]{background:var(--soft)}
 button:not(:disabled):active,a:active{box-shadow:inset 0 0 0 2px var(--ocean)}
 button:disabled{cursor:default;opacity:.55}
 .tabs span{margin-left:6px;font-variant-numeric:tabular-nums;font-size:.82rem}
 .tabs button:not([aria-pressed=true]){color:var(--sub)}
 .backup{margin:12px 0 16px}
 summary{width:fit-content;margin-left:-10px}
 .backup p,.summary,.tools span,.heading span,.pagination span{font-size:.875rem;color:var(--muted)}
 .backup p{margin:5px 0 12px}
 .backup .tools button{border:1px solid var(--line)}
 .preview{background:var(--pale);padding:16px;border-radius:12px;margin-top:12px}
 button.primary{background:var(--blue);color:var(--paper)}
 button.primary:not(:disabled):hover{background:var(--heading)}
 .filters{gap:10px}
 input:not([hidden]),select{min-width:0;max-width:100%;font-size:1rem;padding:9px 12px;border:1px solid var(--line);border-radius:10px;background:var(--surface);color:var(--ink);min-height:44px}
 input:not([hidden]){flex:1 1 190px}
 select{flex:0 1 auto}
 .summary{margin:14px 0}
 li{padding:18px 0;border-top:1px solid var(--line)}
 .heading{justify-content:space-between;flex-wrap:nowrap;gap:12px}
 .heading span{flex-shrink:0}
 .heading a,strong{font-weight:660;font-size:1.05rem;color:var(--ink)}
 .heading a{margin-left:-8px;padding:6px 8px}
 blockquote,.memo{white-space:pre-wrap;margin:12px 0}
 blockquote{background:var(--pale);border-left:3px solid var(--ocean);padding:10px 14px;color:var(--sub);max-height:14rem;overflow:auto}
 .memo{line-height:1.88}
 .remove,[role=alert]{color:var(--pink)}
 .remove{margin-left:auto}
 .pagination{justify-content:center;border-top:1px solid var(--line);padding-top:16px}
 .tools button{max-width:100%;white-space:normal}
 @media(max-width:600px){
  .tabs{gap:0}
  .tabs button{padding:8px 6px;font-size:.8125rem}
  .tabs span{margin-left:3px}
  .heading{align-items:flex-start}
  .tools button,.tools a{font-size:.84rem;padding:10px 8px}
 }
</style>
