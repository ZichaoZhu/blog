<script lang="ts">
import { onDestroy } from "svelte";

export let example: { src: string; width: number; height: number };
const initial = [
	{ ...example, name: "橘猫原图", alt: "侧躺的橘猫", blur: false },
	{ ...example, name: "均匀模糊", alt: "均匀模糊后的同一张照片", blur: true },
];
let photos = initial.slice();
const inputs: HTMLInputElement[] = [];
let split = 50;
let error = "";
let busy = false;
let destroyed = false;
$: demo = photos.some((p) => p.src === example.src);
$: sameRatio =
	photos[0].width * photos[1].height === photos[1].width * photos[0].height;
function release(url: string) {
	if (url.startsWith("blob:")) URL.revokeObjectURL(url);
}
onDestroy(() => {
	destroyed = true;
	for (const photo of photos) release(photo.src);
});
function reset() {
	for (const photo of photos) release(photo.src);
	photos = initial.slice();
	error = "";
	split = 50;
}
async function pick(input: HTMLInputElement, i: number) {
	const file = input.files?.[0];
	if (!file) return;
	input.value = "";
	if (
		!["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type)
	) {
		error = "请选择 PNG、JPG、WebP 或 AVIF 图片。";
		return;
	}
	busy = true;
	const src = URL.createObjectURL(file);
	const image = new Image();
	image.src = src;
	try {
		await image.decode();
		if (destroyed) {
			release(src);
			return;
		}
		release(photos[i].src);
		photos[i] = {
			src,
			width: image.naturalWidth,
			height: image.naturalHeight,
			name: file.name,
			alt: file.name,
			blur: false,
		};
		error = "";
	} catch {
		release(src);
		error = "无法读取这张图片，请检查文件内容。";
	} finally {
		busy = false;
	}
}
</script>

<div class="compare">
 <div class="files">
  {#each photos as photo,i}
   <div>
    <input hidden bind:this={inputs[i]} type="file" aria-label={i?"右图文件":"左图文件"} accept="image/jpeg,image/png,image/webp,image/avif" on:change={e=>pick(e.currentTarget,i)} />
    <button class="btn-plain" type="button" disabled={busy} on:click={()=>inputs[i].click()}>{i?"选择右图":"选择左图"}</button>
    <p>{photo.name} · {photo.width} × {photo.height}</p>
   </div>
  {/each}
 </div>
 {#if error}<p role="alert">{error}</p>{/if}
 {#if !sameRatio}<p role="status">图片比例不同，已等比缩放并居中。要逐像素对照，请使用尺寸相同的图片。</p>{/if}
 <div class="stage" style:aspect-ratio={photos[0].width+"/"+photos[0].height} style:--split={split+"%"}>
  {#each photos as photo,i}
   <div class="layer" class:left={i===0}>
    <img src={photo.src} alt={photo.alt} class:blurred={photo.blur} draggable="false"/>
   </div>
  {/each}
  <span aria-hidden="true"></span>
  <input type="range" aria-label="图像分隔线" aria-valuetext={"左图 "+split+"%，右图 "+(100-split)+"%"} min="0" max="100" bind:value={split}/>
 </div>
 <div class="actions">
  <span>左图 {split}%</span>
  <button class="btn-plain" type="button" disabled={busy} on:click={()=>photos=photos.slice().reverse()}>交换左右</button>
  <button class="btn-plain" type="button" disabled={busy} on:click={reset}>恢复示例</button>
 </div>
 <p>在图片上拖动，或聚焦后使用左右方向键。图片只在当前页面打开，离开后释放。</p>
 {#if demo}
  <p>示例来自<a href="https://commons.wikimedia.org/wiki/File:Orange_tabby_cat_closeup.jpg" target="_blank" rel="noopener noreferrer">橘猫照片（CC0）</a>。{#if photos.some(photo=>photo.blur)}浏览器为其中一侧添加 4 像素的均匀模糊，仅演示细节变化。{/if}</p>
 {/if}
</div>
<style>
 .compare{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}
 .files{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
 p{color:var(--sub);font-size:.875rem}
 [role=alert]{color:var(--pink)}
 .stage{position:relative;width:100%;min-height:140px;max-height:62vh;overflow:hidden;border-radius:12px;background:var(--pale)}
 .stage:focus-within{outline:3px solid var(--focus);outline-offset:3px}
 img,.layer,.stage input{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
 .layer{background:var(--pale)}
 .left{clip-path:inset(0 calc(100% - var(--split)) 0 0);z-index:1}
 .blurred{filter:blur(4px)}
 .stage span{position:absolute;z-index:2;top:0;bottom:0;left:var(--split);width:2px;background:#fff;box-shadow:0 0 2px #0009;transform:translateX(-50%)}
 .stage span:after{content:"↔";position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:34px;height:34px;background:white;color:#5b3d9b;font-size:19px;border-radius:50%;display:grid;place-content:center}
 .stage input{z-index:3;opacity:0;cursor:ew-resize;touch-action:pan-y}
 .actions{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
 .actions span{margin-right:auto;font-variant-numeric:tabular-nums}
 .files button{background:var(--soft)}
 .files p{margin-top:6px;font-size:.82rem}
</style>
