<script lang="ts">
import type { Source } from "../../utils/research-workspace";
export let sources: Source[];
export let selected: string[];
export let label = "";
export let prefix: ((s: Source) => string) | undefined = undefined;
let search = "";
$: matches = sources.filter((s) =>
	`${s.title} ${s.slug}`.toLowerCase().includes(search.trim().toLowerCase()),
);
</script>
<div>
 {#if label}<label>{label}<input type="search" placeholder="按标题或标识搜索笔记" bind:value={search}/></label>{/if}
 <div class="list">
 {#each matches as source (source.slug)}
  <label class="choice"><input type="checkbox" checked={selected.includes(source.slug)}
   on:change={e=>selected=e.currentTarget.checked?[...selected,source.slug]:selected.filter(s=>s!==source.slug)}/>
   {#if prefix}<span class="tag" style="flex:none">{prefix(source)}</span>{/if}
   <span>{source.title}</span>
  </label>
 {:else}<p class="hint">没有匹配的笔记。</p>{/each}
 </div>
</div>
