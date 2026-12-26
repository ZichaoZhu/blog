<script lang="ts">
import { onMount } from "svelte";
import {
	compareExperiments,
	kdTestSize,
	type LabData,
	parseLabCsv,
} from "../../utils/lab-data";
import { replaceViewUrl } from "../../utils/view-history";
import ExperimentPlot from "./ExperimentPlot.svelte";
import ImageWipe from "./ImageWipe.svelte";

export let data: LabData;
export let noteUrl: string | undefined;
export let example: { src: string; width: number; height: number };
const views = { kd: "蒸馏实验", csv: "本机 CSV", images: "图像对照" };
type View = keyof typeof views;
let view: View = "kd";
let openedImages = false;
let baseline = 0;
let local: LabData | undefined;
let fileName = "";
let error = "";
let reading = false;
let input: HTMLInputElement;
$: results = compareExperiments(data, baseline);

function select(next: View) {
	view = next;
	if (next === "images") openedImages = true;
	const url = new URL(location.href);
	if (next === "kd") url.searchParams.delete("view");
	else url.searchParams.set("view", next);
	replaceViewUrl(url);
}
onMount(() => {
	const from = new URLSearchParams(location.search).get("view");
	if (from === "csv" || from === "images") select(from);
});
function clearCsv() {
	local = undefined;
	error = "";
	fileName = "";
}
async function openCsv() {
	const file = input.files?.[0];
	if (!file) return;
	input.value = "";
	error = "";
	reading = true;
	try {
		if (file.size > 2 * 1024 * 1024)
			throw Error("文件超过 2 MB，请先缩减训练日志。");
		const next = parseLabCsv(await file.text());
		fileName = file.name;
		local = next;
	} catch (e) {
		error =
			e instanceof DOMException
				? "读取文件失败，请重新选择。"
				: (e as Error).message;
	} finally {
		reading = false;
	}
}
</script>

<div class="lab">
 <div class="tools">
  <div class="switch" role="group" aria-label="实验视图">
   {#each Object.entries(views) as [id,label]}
    <button type="button" class="btn-plain" aria-pressed={view===id} on:click={()=>select(id as View)}>{label}</button>
   {/each}
  </div>
  {#if view==="kd" && noteUrl}<a class="btn-plain" href="/research/questions/?from=knowledge-distillation">跟进问题 ›</a>{/if}
 </div>
 {#if view==="kd"}
  <section aria-label="知识蒸馏对照实验">
   <div class="heading">
    <h2>手写数字识别 · 知识蒸馏</h2>
    {#if noteUrl}<a class="btn-plain" href={noteUrl}>阅读实验笔记 ›</a>{/if}
   </div>
   <p>同一个随机种子下，四组学生从相同参数开始训练。每一列点表示一次实验中各组在 {kdTestSize} 张测试图上的准确率。点击图例可隐藏或显示对应组。</p>
   <ExperimentPlot {data} seeds/>
   <div class="heading">
    <h3>消融对照</h3>
    <label>对比基线
     <select bind:value={baseline}>
      {#each data.series as line,i}<option value={i}>{line.label}</option>{/each}
     </select>
    </label>
   </div>
   <!-- svelte-ignore a11y_no_noninteractive_tabindex (the overflow table can be scrolled with a keyboard) -->
   <div class="scroll" role="region" aria-label="消融对照，可横向滚动" tabindex="0">
    <table aria-label="蒸馏准确率与基线差值">
     <thead><tr><th scope="col">监督方式</th><th scope="col">准确率</th><th scope="col">差值</th><th scope="col">标准差</th><th scope="col">胜/平/负</th></tr></thead>
     <tbody>
      {#each results as result,i}
       <tr class:baseline={i===baseline}>
        <th scope="row">{data.series[i].label}</th>
        <td>{result.mean.toFixed(2)}%</td>
        <td>{i===baseline?"基线":(result.delta>0?"+":"")+result.delta.toFixed(2)}</td>
        <td>{result.sd.toFixed(2)}</td>
        <td>{i===baseline?"—":result.wins+" / "+result.ties+" / "+(data.steps.length-result.wins-result.ties)}</td>
       </tr>
      {/each}
     </tbody>
    </table>
   </div>
   <p class="hint">准确率取 {data.steps.length} 次实验的均值，差值和样本标准差以百分点计。胜、平、负按相同种子的答对张数与基线逐次比较。</p>
   <details>
    <summary>实验设置与复现方法</summary>
    <dl>
     <dt>数据集</dt><dd>scikit-learn Digits，分层抽取 1,437 张训练图和 {kdTestSize} 张测试图。数据划分种子为 17。</dd>
     <dt>网络</dt><dd>教师 17,226 个参数，训练 150 轮。学生 1,210 个参数，训练 100 轮。Adam 学习率 0.01。</dd>
     <dt>蒸馏</dt><dd>温度 T = 2，权重 α = 0.5。均分组和打乱组都保留教师最高概率及其类别，只改动其余九项。</dd>
     <dt>环境</dt><dd>Python 3、PyTorch、NumPy、scikit-learn，单线程 CPU。程序把实际环境版本打印到标准错误流。</dd>
    </dl>
    <code>python3 kd_digits.py &gt; my_digits.csv</code>
   </details>
   <div class="links">
    <a class="btn-plain" href="/kd-demo/kd_digits.csv" download data-no-swup>下载结果 CSV ↓</a>
    <a class="btn-plain" href="/kd-demo/kd_digits.py" download data-no-swup>下载训练代码 ↓</a>
   </div>
  </section>
 {:else if view==="csv"}
  <section aria-label="本机训练曲线">
   <h2>多组训练曲线</h2>
   <p>第一列为递增的训练步数或轮次，之后为 1 至 8 列同单位的数值。可将多组训练损失或验证指标放在同一张图中比较。</p>
   <div class="links">
    <input type="file" bind:this={input} accept=".csv,text/csv" hidden aria-label="本机 CSV 文件" on:change={openCsv} />
    <button class="btn-plain choose" type="button" on:click={()=>input.click()} disabled={reading}>{reading?"正在读取…":local?"更换 CSV":"选择 CSV"}</button>
    {#if local}<button class="btn-plain" type="button" disabled={reading} on:click={clearCsv}>清除数据</button>{/if}
    <a class="btn-plain" href="/kd-demo/kd_digits.csv" data-no-swup download>下载示例 CSV ↓</a>
   </div>
   {#if error}<p role="alert">{error}{local?" 仍显示上次成功读取的文件。":""}</p>{/if}
   {#if local}
    <h3>{fileName}</h3>
    <p>{local.axis} · {local.steps.length} 次测量 · {local.series.length} 组数据</p>
    {#if local.axis==="seed"}<p class="hint">横轴为随机种子。连线只方便对比，不代表训练趋势。</p>{/if}
    {#key local}<ExperimentPlot data={local}/>{/key}
   {/if}
   <p class="hint">UTF-8 编码，英文逗号分列，首行为唯一列名。至少 2 行数据，最多 20,000 行，文件上限 2 MB。离开此页后数据会清除。</p>
  </section>
 {/if}
 {#if openedImages}
  <section hidden={view!=="images"} aria-label="图像对照">
   <h2>图像对照</h2>
   <ImageWipe {example} />
  </section>
 {/if}
</div>
<style>
 .lab,section:not([hidden]){display:grid;min-width:0;grid-template-columns:minmax(0,1fr);gap:14px}
 .lab{font-size:.925rem;color:var(--sub);line-height:1.75;overflow-wrap:anywhere;contain:inline-size}
 .tools,.heading,.switch,.links,label{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
 .tools,.heading{justify-content:space-between}
 .switch{padding:4px;border-radius:12px;background:var(--pale);gap:2px}
 .lab :global(.btn-plain),summary{display:inline-flex;align-items:center;color:var(--blue);font-size:.875rem;font-weight:550;padding:7px 10px;min-height:40px;border-radius:9px;transition:background-color var(--ease);cursor:pointer;white-space:normal}
 .switch .btn-plain{color:var(--sub)}
 .lab :global(.btn-plain:not(:disabled):is(:hover,:focus-visible)),.switch button[aria-pressed=true],.choose,summary:hover{background:var(--soft);color:var(--blue)}
 .lab :global(.btn-plain:not(:disabled):active){box-shadow:inset 0 0 0 2px var(--ocean)}
 .lab :global(.btn-plain:disabled){cursor:default}
 .lab :global(a){color:var(--blue)}
 h2,h3{color:var(--ink);font-size:1.15rem;font-weight:660}
 h3{font-size:1.025rem}
 .hint{font-size:.845rem;color:var(--muted)}
 .heading:has(label){margin-top:8px}
 label{font-size:.875rem}
 select{font:inherit;background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:10px;padding:6px 12px;min-height:42px}
 .scroll{overflow:auto;max-width:100%;overscroll-behavior-x:contain}
 table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums;color:var(--ink);font-size:.875rem;text-align:right;white-space:nowrap}
 th,td{padding:10px 10px;border-bottom:1px solid var(--line)}
 th{font-weight:600}
 tr th:first-child{position:sticky;left:0;text-align:left;background:var(--paper)}
 thead th,tr.baseline,tr.baseline th:first-child,thead tr th:first-child{background:var(--pale);color:var(--sub)}
 tr.baseline,tr.baseline th:first-child{background:var(--soft);color:var(--blue)}
 details{padding-block:6px;border-block:1px solid var(--line);min-width:0}
 summary{display:list-item;list-style-position:inside;width:fit-content}
 dl{display:grid;grid-template-columns:auto 1fr;gap:12px 16px;padding:12px 8px;font-size:.875rem}
 dt{color:var(--ink);font-weight:600}
 dd{margin:0}
 code{font: .85rem/1.7 var(--mono);display:block;color:var(--ink);background:var(--pale);padding:12px;border-radius:10px;margin-bottom:8px;white-space:pre-wrap}
 [role=alert]{color:var(--pink)}
 @media(max-width:520px){
  .lab :global(.btn-plain){font-size:.82rem;padding:6px 8px}
  .tools{gap:0}
  .links{gap:3px}
  .heading{gap:2px}
  table{font-size:.81rem}
  th,td{padding:10px 4px}
 }
</style>
