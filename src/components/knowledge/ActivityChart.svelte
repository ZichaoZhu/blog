<script lang="ts">
import { onMount, tick } from "svelte";
import {
	type ActivitySource,
	activityYear,
	type Metric,
	metrics,
	readingDays,
} from "../../utils/activity-chart";
import { today } from "../../utils/calendar-day";
import { isVisit, type Visit, visitsKey } from "../../utils/daily-reading";
import { readList, readShelf, shelf } from "../../utils/reader-store";

export let items: ActivitySource[];
const keys = Object.keys(metrics) as Metric[];
const end = today();
let metric: Metric = "posts";
let visits: Visit[] = [];
let chosen = "";
let error = false;
let rail: HTMLDivElement;
let hovered = "";
$: days = activityYear(items, metric, end, visits);
$: offset = (new Date(days[0].date).getUTCDay() + 6) % 7;
$: total = days.reduce((n, day) => n + day.count, 0);
$: max = Math.max(...days.map((day) => day.count));
$: current =
	days.find((day) => day.date === chosen) ??
	days.findLast((day) => day.count) ??
	days[364];
$: unit = metrics[metric][1];
const format = (n: number): string => n.toLocaleString("zh-CN");
const level = (n: number, peak: number): number =>
	n ? Math.ceil(4 * Math.sqrt(n / peak)) : 0;

function readVisits(): void {
	const known = readList(visitsKey, isVisit);
	const latest = readShelf();
	error = !known || !latest;
	if (known && latest) visits = readingDays(known, latest);
}
function select(next: Metric): void {
	metric = next;
	hovered = "";
	if (next === "reading") readVisits();
	else error = false;
	reveal();
}
async function reveal(): Promise<void> {
	await tick();
	const cell = rail?.querySelector("button[aria-pressed=true]");
	if (!cell) return;
	const bounds = rail.getBoundingClientRect();
	const rect = cell.getBoundingClientRect();
	if (rect.x < bounds.x || rect.right > bounds.right)
		rail.scrollLeft += rect.x - bounds.x - bounds.width / 2;
}
function move(e: KeyboardEvent, index: number): void {
	const targets: Record<string, number> = {
		ArrowLeft: index - 7,
		ArrowRight: index + 7,
		ArrowUp: index - 1,
		ArrowDown: index + 1,
		Home: 0,
		End: days.length - 1,
	};
	if (!Object.hasOwn(targets, e.key)) return;
	e.preventDefault();
	const target = days[targets[e.key]];
	if (!target) return;
	chosen = target.date;
	hovered = "";
	rail
		.querySelector<HTMLButtonElement>(`button[data-date="${chosen}"]`)
		?.focus();
}
onMount(() => {
	reveal();
	function changed(e: StorageEvent): void {
		if (
			metric === "reading" &&
			(!e.key || e.key === visitsKey || e.key === shelf)
		)
			readVisits();
	}
	window.addEventListener("storage", changed);
	return () => window.removeEventListener("storage", changed);
});
</script>

<section aria-label="学习热力图">
 <header>
  <h2>学习热力图</h2>
  {#if !error}<div>近 365 天 <strong>{format(total)}</strong> {unit}</div>{/if}
 </header>
 <div class="metrics" role="group" aria-label="活动统计维度">
  {#each keys as key}
   <button type="button" aria-pressed={metric === key} on:click={() => select(key)}>{metrics[key][0]}</button>
  {/each}
 </div>
 <p>{metrics[metric][2]}</p>
 {#if error}
  <p role="alert">无法读取本机阅读记录，请检查浏览器存储权限和数据。</p>
 {:else}
  <div class="chart">
   <div class="weekdays" aria-hidden="true"><span>一</span><span>三</span><span>五</span><span>日</span></div>
   <div class="rail" bind:this={rail}>
    <div class="months" aria-hidden="true">
     {#each days as day,i}
      {#if day.date.endsWith("-01") && i < 351}<span style:grid-column={1 + Math.floor((i + offset)/7)}>{Number(day.date.slice(5,7))}月</span>{/if}
     {/each}
    </div>
    <div role="group" aria-label="按方向键选择日期" class="cells">
     {#each days as day,i (day.date)}
      {@const text = day.date + " · " + format(day.count) + " " + unit}
      <button type="button" class="cell" style:grid-row={i === 0 ? offset + 1 : undefined} data-level={level(day.count,max)}
       aria-label={text} aria-pressed={current === day} data-date={day.date} tabindex={current === day ? 0 : -1}
       on:keydown={(e) => move(e,i)}
       on:mouseenter={() => hovered=text} on:mouseleave={() => hovered=""}
       on:click={() => chosen = day.date}></button>
     {/each}
    </div>
   </div>
  </div>
  <div class="legend">
   <span>{hovered || (days[0].date + " 至 " + end)}</span>
   <div aria-hidden="true">少 {#each [0,1,2,3,4] as rank}<i data-level={rank}></i>{/each} 多</div>
  </div>
  <div class="result">
   <div class="summary">
    <input type="date" aria-label="查看日期" min={days[0].date} max={end} value={current.date}
     on:change={(e) => { if(e.currentTarget.validity.valid && e.currentTarget.value){ chosen=e.currentTarget.value; reveal(); } else e.currentTarget.value=current.date; }}/>
    <span aria-live="polite">{current.count ? format(current.count) + " " + unit : "当天暂无记录"}</span>
   </div>
   {#if current.entries.length}
    <ul>
     {#each current.entries as item}
      <li><a href={item.url}>{item.title}{#if metric === "words"}<small>{format(item.words)} 字</small>{/if}</a></li>
     {/each}
    </ul>
   {/if}
  </div>
 {/if}
</section>

<style>
section{min-width:0;max-width:100%;border-bottom:1px solid var(--line);padding-bottom:18px;margin-bottom:8px;--grid:repeat(53,minmax(0,1fr));--gap:2px;color:var(--sub);font-size:.88rem}
header,.metrics,.legend,.legend div,.summary{display:flex;align-items:center;flex-wrap:wrap;gap:6px}
header,.legend{justify-content:space-between}
h2{font-size:1.17rem;color:var(--ink);font-weight:670}
strong{font-weight:680;color:var(--blue);font-size:1.12rem}
.metrics{margin:10px 0 6px;gap:3px}
.metrics button{min-height:40px;padding:7px 11px;border-radius:9px;transition:background var(--ease);font-weight:550}
.metrics button:is(:hover,:focus-visible,[aria-pressed=true]){color:var(--blue);background:var(--soft)}
.metrics button:active{box-shadow:inset 0 0 0 1px var(--ocean)}
p{line-height:1.6;color:var(--muted);font-size:.85rem}
.chart{display:flex;margin:9px 0 2px;gap:5px;font-size:.76rem}
.rail{overflow-x:auto;padding:3px;min-width:0;flex:1;scrollbar-width:thin}
.months,.cells{display:grid;grid-template-columns:var(--grid);gap:var(--gap);min-width:580px}
.months{height:22px;white-space:nowrap}
.weekdays{padding:25px 0 3px;display:grid;grid-template-rows:repeat(7,minmax(0,1fr));gap:var(--gap);align-items:center;line-height:1;contain:size;width:1em}
.weekdays span:nth-child(2){grid-row:3}
.weekdays span:nth-child(3){grid-row:5}
.weekdays span:last-child{grid-row:7}
.cells{grid-template-rows:repeat(7,auto);grid-auto-flow:column}
.cell,i{display:block;aspect-ratio:1;border-radius:3px;background:color-mix(in srgb,var(--ink) 8%,var(--paper));min-width:0}
[data-level="1"]{background:color-mix(in srgb,var(--blue) 28%,var(--paper))}
[data-level="2"]{background:color-mix(in srgb,var(--blue) 50%,var(--paper))}
[data-level="3"]{background:color-mix(in srgb,var(--blue) 74%,var(--paper))}
[data-level="4"]{background:var(--blue)}
.cell:is(:hover,[aria-pressed=true]){outline:2px solid var(--ink);outline-offset:1px}
:is(button,input,a):focus-visible{outline:2px solid var(--focus);outline-offset:2px}
.cell:focus-visible{outline-color:var(--pink)}
.legend{font-size:.79rem;color:var(--muted)}
.legend div{gap:4px}
i{width:11px}
.result{margin-top:12px;border-radius:10px;background:var(--pale);padding:8px 12px}
.summary{gap:10px}
input{min-height:36px;max-width:100%;min-width:0;background:var(--paper);border:1px solid var(--line);border-radius:8px;padding:4px 8px;color:var(--ink)}
ul{margin:5px 0 0;list-style:none;padding:0;max-height:11rem;overflow:auto}
a{padding:5px 8px;display:flex;justify-content:space-between;gap:8px;color:var(--blue);overflow-wrap:anywhere;border-radius:6px}
a:is(:focus-visible,:hover){background:var(--soft)}
small{flex:none;color:var(--muted)}
@media(max-width:680px){
 .chart{--gap:3px}
 .months,.cells{min-width:1000px}
}
</style>
