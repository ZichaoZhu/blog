<script lang="ts">
import type { LabData } from "../../utils/lab-data";

export let data: LabData;
export let seeds = false;
const colors = [
	"var(--blue)",
	"var(--warm)",
	"var(--pink)",
	"var(--teal)",
	"#3575b7",
	"#968224",
	"#9971bd",
	"#c45842",
];
const patterns = ["", "7 4", "3 3", "9 4 2 4"];
const { steps, series } = data;
let shown = series.map(() => true);
let active = 0;
let width = 580;
const height = 200;
const format = (n: number) =>
	seeds ? `${n.toFixed(2)}%` : Number(n.toPrecision(6)).toString();
const short = (n: number) => Number(n.toPrecision(4)).toString();
const left = seeds ? 64 : 72;
$: span = Math.max(80, width - left - 18);
$: visible = series.filter((_, i) => shown[i]);
$: floor = Math.min(...visible.map((s) => Math.min(...s.values)));
$: ceiling = Math.max(...visible.map((s) => Math.max(...s.values)));
$: ticks =
	ceiling === floor
		? [floor]
		: [0, 0.25, 0.5, 0.75, 1].map((t) => floor + (ceiling - floor) * t);
$: project = (value: number) =>
	floor === ceiling
		? height / 2
		: height * ((ceiling - value) / (ceiling - floor));
$: position = (index: number) =>
	left +
	span * ((steps[index] - steps[0]) / (steps[steps.length - 1] - steps[0]));
// The random seeds are independent trials. Separate overlapping dots; do not join them as a training trajectory.
$: offset = (index: number) =>
	seeds ? (index - 1.5) * Math.min(7, span / (steps.length - 1) / 5) : 0;
$: paths = seeds
	? []
	: series.map((s) =>
			s.values
				.map((v, i) => `${position(i).toFixed(2)},${project(v).toFixed(2)}`)
				.join(" "),
		);

function inspect(e: PointerEvent) {
	const x =
		e.clientX - (e.currentTarget as HTMLElement).getBoundingClientRect().left;
	if (x < left - 15 || x > left + span + 15) return;
	let low = 0;
	let high = steps.length - 1;
	while (high - low > 1) {
		const mid = Math.floor((low + high) / 2);
		if (position(mid) < x) low = mid;
		else high = mid;
	}
	active = x - position(low) < position(high) - x ? low : high;
}
</script>
<div class="plot" bind:clientWidth={width}>
 <div class="labels" class:seeds role="group" aria-label="显示的指标">
  {#each series as line,i}
   <button class="btn-plain" aria-pressed={shown[i]} disabled={shown[i]&&visible.length===1} on:click={()=>shown[i]=!shown[i]} type="button">
    <span style:background={shown[i]?colors[i]:"var(--line)"}></span>{line.label}
   </button>
  {/each}
 </div>
 <div role="group" aria-label="图表读数" on:pointermove={inspect} on:pointerdown={inspect}>
  <svg width="100%" height={height+60} role="img" aria-label={seeds?"各次初始化下的测试准确率":"各组指标随横轴变化的曲线"}>
   <g transform="translate(0 18)">
    {#each ticks as v}
     <line x1={seeds?left-14:left} y1={project(v)} x2={seeds?left+span+14:left+span} y2={project(v)} stroke="var(--line)"/>
     <text x={seeds?left-20:left-8} y={project(v)+4} text-anchor="end">{seeds?v.toFixed(1)+"%":short(v)}</text>
    {/each}
    <line x1={position(active)} x2={position(active)} y1="-6" y2={height+6} stroke="var(--muted)" stroke-dasharray="3 3"/>
    {#each series as line,i}
     {#if shown[i]}
      {#if seeds}
       {#each line.values as value,j}
        <circle fill={colors[i]} cx={position(j)+offset(i)} cy={project(value)} r="2.9"/>
       {/each}
      {:else}
       <polyline points={paths[i]} stroke={colors[i]} stroke-width="2" stroke-linejoin="round" stroke-dasharray={patterns[i%4]} fill="none"/>
      {/if}
      <circle fill={colors[i]} stroke="var(--surface)" stroke-width="1.25" cx={position(active)+offset(i)} cy={project(line.values[active])} r="4.5"/>
     {/if}
    {/each}
    {#if seeds}
     {#each steps as step,j}<text x={position(j)} y={height+26} text-anchor="middle">{step}</text>{/each}
    {:else}
     <text x={left} y={height+26}>{short(steps[0])}</text>
     <text x={left+span} y={height+26} text-anchor="end">{short(steps[steps.length-1])}</text>
    {/if}
   </g>
  </svg>
 </div>
 <label>
  <b>{data.axis} {steps[active]}</b>
  <input type="range" min="0" max={steps.length-1} bind:value={active} aria-label="查看测量点" aria-valuetext={data.axis+" "+steps[active]}/>
  <span>{active+1} / {steps.length}</span>
 </label>
 <dl aria-live="polite">
  {#each series as line,i}
   {#if shown[i]}
    <div><dt><span style:background={colors[i]}></span>{line.label}</dt><dd>{format(line.values[active])}</dd></div>
   {/if}
  {/each}
 </dl>
</div>
<style>
 .plot{--teal:#197970;min-width:0;display:grid;gap:9px;grid-template-columns:minmax(0,1fr);font-variant-numeric:tabular-nums}
 :global(.dark) .plot{--teal:#51c7b3}
 .labels{display:flex;flex-wrap:wrap;gap:6px}
 @media(max-width:480px){.seeds{display:grid;grid-template-columns:1fr 1fr}}
 button.btn-plain{font-size:.85rem;gap:6px;border-radius:9px;padding:7px 10px;min-height:38px;line-height:1.5;overflow-wrap:anywhere;white-space:normal;color:var(--muted);text-decoration:line-through}
 button[aria-pressed=true]{color:var(--ink);background:var(--pale);text-decoration:none}
 button:not(:disabled):hover{background:var(--soft);color:var(--blue)}
 button:not(:disabled):active{box-shadow:inset 0 0 0 2px var(--ocean)}
 dt span,button span{display:inline-block;flex:none;width:9px;height:9px;border-radius:50%}
 dt span{margin-right:6px}
 svg{display:block;cursor:crosshair;touch-action:pan-y}
 text{fill:var(--muted);font-size:12px}
 label{display:flex;align-items:center;flex-wrap:wrap;gap:12px;font-size:.875rem}
 input{height:30px;accent-color:var(--blue);min-width:0;flex:1 1 105px}
 dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,116px),1fr));gap:12px;padding:15px 16px;border-radius:12px;background:var(--pale)}
 dt{font-size:.83rem;color:var(--sub)}
 dd{font-size:1rem;font-weight:650;margin:1px 0 0;color:var(--ink)}
</style>
