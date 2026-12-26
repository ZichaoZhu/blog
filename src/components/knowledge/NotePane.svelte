<script lang="ts">
import { tick } from "svelte";
import type { ReadingChoice } from "../../utils/reader-pairs";

export let label: string;
export let notes: ReadingChoice[];
export let note: ReadingChoice | undefined;
export let other: ReadingChoice | undefined;
export let choose: (row: ReadingChoice) => void;
export let expanded: boolean;
export let expand: () => void;
export let replacing = false;
let query = "";
let field: HTMLInputElement;
let change: HTMLButtonElement;
$: picking = !note || replacing;
$: terms = query.toLocaleLowerCase().trim().split(/\s+/);
$: matches = picking
	? notes.filter((row) => {
			if (row === other) return false;
			const text = (
				row.label +
				" " +
				row.title +
				" " +
				row.slug
			).toLocaleLowerCase();
			return terms.every((term) => text.includes(term));
		})
	: [];

async function toggle() {
	replacing = !replacing;
	query = "";
	await tick();
	(replacing ? field : change).focus();
}

async function open(row: ReadingChoice) {
	choose(row);
	replacing = false;
	query = "";
	await tick();
	change.focus({ preventScroll: true });
}
</script>

<section aria-label={label}>
 <header>
  <span>{label}</span>
  {#if note}
   <a href={"/notes/" + note.slug + "/"} target="_blank" rel="noopener noreferrer"
     title={"单独打开 · " + note.title}>{note.title}</a>
   <button type="button" class="btn-plain" bind:this={change} on:click={toggle}
     aria-label={(replacing ? "取消更换" : "更换") + label}>{replacing ? "取消" : "更换"}</button>
  {:else}
   <strong>选择笔记</strong>
  {/if}
  <button type="button" class="btn-plain expand" on:click={expand} aria-pressed={expanded}
    aria-label={expanded ? "恢复对照" : "放大" + label}>{expanded ? "恢复对照" : "放大"}</button>
 </header>
 {#if picking}
  <div class="picker">
   <input type="search" aria-label={"搜索" + label} bind:this={field} bind:value={query}
    placeholder="搜索标题、课程或笔记类型" on:keydown={event=>{if(event.key==="Escape"&&replacing&&!query)toggle()}}/>
   <ul>
    {#each matches as row (row.slug)}
     <li><button type="button" on:click={()=>open(row)}>
      <small>{row.label}</small><span>{row.title}</span>
     </button></li>
    {:else}
     <li role="status">没有匹配的其他公开笔记，换个关键词试试。</li>
    {/each}
   </ul>
  </div>
 {/if}
 {#if note}
  {#key note.slug}
   <iframe title={label + " · " + note.title} data-note-frame hidden={picking}
     src={"/notes/" + note.slug + "/"}></iframe>
  {/key}
 {/if}
</section>

<style>
 section,.picker {display:flex;flex-direction:column;min-width:0;min-height:0}
 section {border-radius:14px;border:1px solid var(--line);background:var(--paper);overflow:hidden}
 header {display:flex;align-items:center;gap:6px;padding:4px 10px 4px 16px;background:var(--pale);border-bottom:1px solid var(--line)}
 header span,small {font-size:.8125rem;color:var(--muted)}
 header a,header strong {flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:650;color:var(--ink)}
 header a:hover {color:var(--blue);text-decoration:underline}
 header button {color:var(--blue);padding:0 8px;border-radius:8px;font-size:.875rem;min-height:36px}
 header button:hover,li button:hover,li button:focus-visible {color:var(--blue);background:var(--soft)}
 .picker,iframe {flex:1;min-height:0;width:100%;border:0}
 input {background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:9px 12px;margin:14px 16px 8px;font-size:1rem}
 input::placeholder {color:var(--muted)}
 ul {padding:4px 10px 14px;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}
 li + li {border-top:1px solid var(--line)}
 li button {width:100%;display:grid;gap:2px;text-align:left;border-radius:10px;padding:9px 12px;color:var(--ink);overflow-wrap:anywhere}
 li[role=status] {color:var(--muted);padding:12px}
 @media(max-width:850px){
  header {padding:0 6px 0 12px;gap:3px;font-size:.875rem}
  header button {padding-inline:6px;min-height:42px}
  input {margin:10px 12px 4px}
 }
</style>
