<script lang="ts">
import { onMount, tick } from "svelte";
import { saveEntry } from "../../features/reading/entry-store";
import { protectEdits } from "../../features/reading/protect-edits";
import { downloadText } from "../../utils/download-text";
import { readArchive } from "../../utils/reader-archive";
import {
	localQuestions,
	type Question,
	type Source,
} from "../../utils/research-workspace";
import {
	activity,
	type Draft,
	type Excerpt,
	isDraft,
	localDrafts,
	reportsKey,
	shiftDay,
	today,
	toPlainText,
	weeklyMarkdown,
	weekOf,
} from "../../utils/weekly-report";
import CopyText from "./CopyText.svelte";
import SourcePicker from "./SourcePicker.svelte";
export let sources: Source[];
let week: ReturnType<typeof weekOf> | undefined;
const latest = sources[0]?.updatedAt ?? sources[0]?.date;
let picked: string[] = [];
let marks: Excerpt[] = [];
let questions: Question[] = [];
let chosenMarks: Excerpt[] = [];
let chosenQuestions: Question[] = [];
let current: Draft | undefined;
let drafts: Draft[] = [];
let editor: HTMLTextAreaElement;
let body = "";
let error = "";
let localError = "";
let questionsError = false;
let notice = "";
let busy = false;
let ready = false;
let showPicker = false;
let includeDetails = true;
$: dirty = body !== (current?.text ?? "");
$: recent = week
	? sources.filter((s) => week && activity(s, week) !== "补充")
	: [];
$: thisWeek = new Set(recent.map((s) => s.slug));
$: extras = sources.filter((s) => !thisWeek.has(s.slug));
$: allPicked = recent.every((s) => picked.includes(s.slug));
function toggleWeek() {
	picked = allPicked
		? picked.filter((slug) => !thisWeek.has(slug))
		: [...new Set([...picked, ...thisWeek])];
}
$: extraCount = extras.filter((s) => picked.includes(s.slug)).length;
function change(day: string) {
	if (!day || busy) return;
	const next = weekOf(day);
	if (week?.start === next.start) return;
	if (dirty && !confirm("草稿有未保存的修改。放弃这些修改并切换周次？")) return;
	week = next;
	const saved = localDrafts();
	ready = !!saved;
	drafts = saved ?? [];
	current = drafts.find((d) => d.id === next.start);
	body = current?.text ?? "";
	notice = error = "";
	picked = sources
		.filter((s) => activity(s, next) !== "补充")
		.map((s) => s.slug);
	chosenMarks = [];
	chosenQuestions = [];
	showPicker = false;
}
onMount(() => {
	change(today());
	const local = localQuestions();
	questionsError = !local;
	questions = local ?? [];
	const notes = new Map(sources.map((s) => [s.slug, s]));
	try {
		marks = readArchive().articles.flatMap(({ slug, marks }) => {
			const article = notes.get(slug);
			return article ? marks.map((mark) => ({ article, mark })) : [];
		});
	} catch (e) {
		localError = (e as Error).message;
	}
	return protectEdits(() => dirty);
});
async function generate() {
	if (!week || busy) return;
	if (
		body &&
		!confirm(
			"用所选材料重新生成草稿？当前编辑框的内容会被替换，已保存的版本要再次保存才会更新。",
		)
	)
		return;
	body = weeklyMarkdown(
		week,
		sources.filter((s) => picked.includes(s.slug)),
		chosenMarks,
		chosenQuestions,
		location.origin,
		includeDetails,
	);
	notice = error = "";
	await tick();
	editor.focus();
}
async function persist(remove = false) {
	if (!week || busy) return;
	if (
		remove &&
		!confirm("删除这周的本机草稿和当前修改？原始笔记、研究问题和批注会保留。")
	)
		return;
	busy = true;
	error = notice = "";
	const next = remove ? undefined : { id: week.start, text: body };
	try {
		drafts = await saveEntry(reportsKey, isDraft, current, next);
		current = next;
		if (remove) body = "";
		notice = remove ? "草稿已删除。" : "已保存到当前浏览器。";
	} catch (e) {
		error = (e as Error).message;
	} finally {
		busy = false;
	}
}
</script>
{#if week}
 {@const range=week}
 <div class="stack">
  <div class="row">
   <h2>{range.start} <span>至</span> {range.end}</h2>
   <div class="actions">
    <button type="button" aria-label="上一周" on:click={()=>change(shiftDay(range.start,-7))}>‹ 上周</button>
    <button type="button" on:click={()=>change(today())}>本周</button>
    <button type="button" aria-label="下一周" on:click={()=>change(shiftDay(range.start,7))}>下周 ›</button>
   </div>
  </div>
  <div class="actions">
   <input type="date" aria-label="选择周内任意一天" min="1000-01-01" max="9998-12-31" value={range.start} on:change={e=>{const input=e.currentTarget;if(input.validity.valid&&input.value)change(input.value);input.value=week?.start??""}}/>
   {#if latest}<button type="button" on:click={()=>change(latest)}>最近有更新的一周</button>{/if}
   {#if drafts.length}
    <select aria-label="打开本机草稿" on:change={e=>{change(e.currentTarget.value);e.currentTarget.value=""}}>
     <option value="">本机草稿 · {drafts.length}</option>
     {#each drafts as d}<option value={d.id}>{d.id} 起</option>{/each}
    </select>
   {/if}
  </div>
 </div>
 <section class="panel">
  <div class="row">
   <h3>本周笔记 · {recent.length}</h3>
   {#if recent.length}<button type="button" on:click={toggleWeek}>{allPicked?"取消全选":"全选本周"}</button>{/if}
  </div>
  {#if recent.length}
   <SourcePicker sources={recent} bind:selected={picked} prefix={s=>activity(s,range)}/>
  {:else}<p class="hint">本周暂无新增或更新。可补充其他笔记，或从空白周报开始。</p>{/if}
 </section>
 <details bind:open={showPicker}>
  <summary>补充其他笔记 <small>已选 {extraCount}</small></summary>
  {#if showPicker}<SourcePicker sources={extras} bind:selected={picked} label="从其他周选择笔记"/>{/if}
 </details>
 <details>
  <summary>本机划线与批注 <small>已选 {chosenMarks.length} / {marks.length}</small></summary>
  <p class="hint">批注没有记录时间。这里只列出公开笔记上的本机记录，勾选后才会写入新草稿。</p>
  {#if localError}<p class="error">{localError}</p>{/if}
  <div class="list">
   {#each marks as entry}
    <label class="choice"><input type="checkbox" bind:group={chosenMarks} value={entry}/>
     <span><small>{entry.article.title}</small><br/>{entry.mark.quote}{#if entry.mark.note}<br/><strong>{entry.mark.note}</strong>{/if}</span>
    </label>
   {/each}
  </div>
 </details>
 <details>
  <summary>本机研究问题 <small>已选 {chosenQuestions.length} / {questions.length}</small></summary>
  <p class="hint">勾选后会带入问题、进展、实验、结论和下一步。<a href="/research/questions/" class="link">管理问题 →</a></p>
  {#if questionsError}<p class="error">本机问题读取失败，请检查存储权限和数据。</p>{/if}
  <div class="list">{#each questions as q}<label class="choice"><input type="checkbox" bind:group={chosenQuestions} value={q}/>{q.title}</label>{/each}</div>
 </details>
 {#if sources.some(s=>s.details&&picked.includes(s.slug))}
  <label class="choice include"><input type="checkbox" bind:checked={includeDetails}/>附上公开笔记中的论文发现和实验信息</label>
 {/if}
 <div class="actions generate">
  <button type="button" class="primary" disabled={busy} on:click={generate}>{body?"重新生成草稿":"生成草稿"}</button>
  <span class="hint">已选 {picked.length} 篇笔记 · {chosenMarks.length+chosenQuestions.length} 条本机内容</span>
 </div>
 <section class="stack">
  <div class="row"><h3>周报草稿</h3><small>{dirty?"有未保存的修改":current?"已保存到本机":"Markdown"}</small></div>
  <textarea rows="13" aria-label="周报草稿" placeholder="生成后可以在这里编辑，也可以直接写下本周进展。" bind:this={editor} bind:value={body} on:input={()=>notice=""}></textarea>
  <div class="actions">
   <button type="button" class="primary" disabled={!ready||busy||!body.trim()||!dirty} on:click={()=>persist()}>保存草稿</button>
   {#if body.trim()}
    <CopyText label="Markdown" text={body}/>
    <CopyText label="纯文本" text={toPlainText(body)}/>
    <button type="button" on:click={()=>downloadText(body,"科研周报-"+range.start+".md")}>下载 .md</button>
   {/if}
   {#if current}<button type="button" class="danger" disabled={busy} on:click={()=>persist(true)}>删除草稿</button>{/if}
  </div>
  {#if !ready}<p class="error">本机草稿无法读取。可复制或下载当前内容。</p>{/if}
  <p role="status" class="notice" class:error={!!error}>{error||notice}</p>
 </section>
{:else}<p>正在读取本机草稿…</p>{/if}
<style>
 h2 span{color:var(--muted);font-size:.85rem;font-weight:520}
 .include{font-size:.9rem;margin-top:9px;color:var(--sub)}
 .generate{margin:12px 0 24px}
 summary small{margin-left:6px}
 .panel p{margin-top:7px}
 textarea{line-height:1.75;scroll-margin-top:calc(var(--bar) + 18px)}
 .choice strong{font-weight:540;color:var(--blue)}
 @container desk (width < 500px){.generate{display:grid;gap:8px;justify-items:start}}
</style>
