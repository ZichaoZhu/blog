<script lang="ts">
import { onMount } from "svelte";
import { productionSites } from "../../config/production-sites";
import {
	applyStudy,
	type Difference,
	describeEntry,
	differences,
	localStudy,
	mergeStudy,
	parseStudy,
	readBase,
	type StudyData,
} from "../../utils/study-sync";

export let studio: string | null;
export let preview: boolean;
let sandbox = false;
let alternate = false;
let busy = false;
let error = "";
let message = "";
let csrf = "";
let plan:
	| {
			base: StudyData;
			local: StudyData;
			id: string;
			key: string;
			revision: string;
	  }
	| undefined;
let rows: Difference[] = [];
let device: StudyData | undefined;
$: pending = rows.filter((r) => !r.take).length;
$: changes = rows.filter((r) => r.take === "remote").length;
$: removals = rows.filter((r) => r.take && !r[r.take]).length;
onMount(() => {
	sandbox = preview && location.hostname === "127.0.0.1";
	alternate = !!studio && location.origin !== productionSites.blog;
	try {
		device = localStudy();
	} catch (e) {
		error = String(e);
	}
});
async function request(method: string, body?: unknown) {
	const resp = await fetch((studio ?? "") + "/api/study/", {
		method,
		credentials: "include",
		cache: "no-store",
		redirect: "error",
		headers:
			method === "GET"
				? {}
				: { "X-CSRF-Token": csrf, "Content-Type": "application/json" },
		body: body ? JSON.stringify(body) : undefined,
	});
	if (resp.status === 401) throw Error("请先使用作者 GitHub 账号登录。");
	if (resp.status === 409) throw Error("同步库已变化，请重新预览。");
	if (resp.status === 413)
		throw Error("数据超过同步库 1 MB 限制，请先备份并整理记录。");
	if (resp.status === 403)
		throw Error("连接被拒绝，请检查登录状态、博客域名和私有仓库配置。");
	if (
		!resp.ok ||
		!resp.headers.get("content-type")?.includes("application/json")
	)
		throw Error(
			sandbox
				? "请先使用 pnpm preview:study 启动本机测试库。"
				: "无法读取私人同步库，请稍后重试。",
		);
	return resp.json();
}
async function run(task: () => Promise<void>) {
	busy = true;
	error = "";
	message = "";
	try {
		await task();
	} catch (e) {
		error = e instanceof Error ? e.message : "同步未完成。";
	} finally {
		busy = false;
	}
}
function cancel() {
	plan = undefined;
	rows = [];
}
function check() {
	return run(async () => {
		cancel();
		const { id, revision, data, csrfToken } = await request("GET");
		if (![id, revision, csrfToken].every((v) => typeof v === "string" && v))
			throw Error("同步库响应无效。");
		const remote = parseStudy(data);
		csrf = csrfToken;
		const key = "goongmly:sync:v1:" + (studio ?? "loopback") + ":" + id;
		const base = readBase(key);
		const local = localStudy();
		device = local;
		rows = differences(base, local, remote).sort(
			(a, b) => Number(!!a.take) - Number(!!b.take),
		);
		plan = { base, local, key, id, revision };
	});
}
function apply() {
	return run(async () => {
		if (!plan) return;
		const { id, key, local, base, revision } = plan;
		const data = mergeStudy(local, rows);
		await applyStudy(key, base, local, data, async () => {
			if (rows.some((row) => row.take === "local"))
				await request("PUT", { id, revision, data });
			else {
				const fresh = await request("GET");
				if (fresh.id !== id || fresh.revision !== revision)
					throw Error("同步库已变化，请重新预览。");
			}
		});
		device = data;
		message = rows.length
			? "同步完成。请在另一台设备上预览并确认同步。"
			: "两端一致，已记录同步基准。";
		cancel();
	});
}
function logout() {
	return run(async () => {
		await request("DELETE");
		csrf = "";
		cancel();
		message = "已退出作者账号。本机记录仍然保留。";
	});
}
</script>

<div class="stack">
 <div class="row"><h2>这台设备</h2><a class="link" href="/reading/">管理阅读与备份</a></div>
 {#if device}
  <div class="counts">
   {#each [["收藏",device.archive.reading.filter(r=>r.bookmarkedAt).length],["阅读进度",device.archive.reading.filter(r=>r.lastRead).length],["划线与批注",device.archive.articles.reduce((n,a)=>n+a.marks.length,0)],["复习卡片",device.cards.length]] as [name,count]}
    <div><strong>{count}</strong>{name}</div>
   {/each}
  </div>
 {/if}
 <section class="panel stack">
 {#if sandbox}
  <div class="row"><h2>本机测试库</h2><span class="tag">仅本次预览</span></div>
  <p>用普通窗口和无痕窗口模拟两台设备。测试库只在本机内存中运行，服务重启后清空，不连接 GitHub。</p>
 {:else if alternate}
  <h2>请从正式博客同步</h2>
  <p>不同域名的本机记录互相独立。请先在此处备份，再前往正式博客。</p>
  <a class="link" data-no-swup href={productionSites.blog+"/sync/"}>前往正式博客 →</a>
 {:else if studio}
  <h2>作者私人库</h2>
  <p>使用作者 GitHub 账号登录后，返回本页预览。确认同步时，修改会写入私人仓库，历史版本会保留在 Git 中。</p>
 {:else}
  <p>此站点尚未连接作者同步服务。可以在「我的阅读」导出备份。</p>
 {/if}
 {#if sandbox||(studio&&!alternate)}
  <p class="hint">不包含收件箱、研究问题、周报、热力图和问答。两端均有阅读进度时优先保留最近一次阅读的位置。</p>
  <div class="actions">
   {#if studio&&!csrf}<a class="link" data-no-swup href={studio+"/api/auth/login?returnTo=/studio/reading/"}>使用 GitHub 登录</a>{/if}
   <button class="primary" disabled={busy||!device} on:click={check}>{plan?"重新预览":"预览同步"}</button>
   {#if studio&&csrf}<button disabled={busy} on:click={logout}>退出账号</button>{/if}
  </div>
 {/if}
 </section>
 <div role="status" class:error={!!error} class="notice">{busy?"正在核对记录…":error||message}</div>
 {#if plan}
  <div class="row"><h2>同步预览</h2><span class="tag">{pending?pending+" 项待选择":"已核对"}</span></div>
  {#if rows.length}
   <p>将更新本机 {changes} 项，更新同步库 {rows.length-changes-pending} 项。可逐项改选保留的版本。</p>
   {#if removals}<p class="error">其中有 {removals} 项会删除记录，请核对后再确认。</p>{/if}
   <div class="diffs stack">
   {#each rows as row,i}
    <fieldset disabled={busy}><legend>{i+1} · {row.kind} {row.take?"":" · 两端有冲突"}</legend>
     <div class="versions">
      {#each ["local","remote"] as side}
       <button aria-pressed={row.take===side} on:click={()=>rows[i].take=side==="local"?"local":"remote"}>
        <b>{side==="local"?"本机":"同步库"} {row.take===side?"✓":""}</b>
        <span>{describeEntry(side==="local"?row.local:row.remote)}</span>
       </button>
      {/each}
     </div>
    </fieldset>
   {/each}
   </div>
  {:else}<p>两端一致。确认后将记录本次版本，供下次识别改动或删除。</p>{/if}
  <div class="actions">
   <button class="primary" disabled={busy||!!pending} on:click={apply}>确认同步</button>
   <button disabled={busy} on:click={cancel}>取消</button>
  </div>
 {/if}
</div>
<style>
 .counts,.versions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
 .counts{grid-template-columns:repeat(4,minmax(0,1fr));color:var(--sub);font-size:.86rem}
 .counts div{border-left:3px solid var(--line);padding-left:13px}
 strong{display:block;color:var(--blue);font-size:1.42rem;font-variant-numeric:tabular-nums}
 fieldset{min-width:0}
 .diffs{max-height:60dvh;overflow:auto;padding:4px;overscroll-behavior:contain}
 legend{font-weight:600;margin-bottom:6px}
 .versions button{display:block;text-align:left;color:var(--sub);border:1px solid var(--line);min-width:0;white-space:pre-wrap;overflow-wrap:anywhere}
 .versions button[aria-pressed=true]{border-color:var(--blue)}
 b{display:block;color:var(--blue);margin-bottom:6px}
 @container desk (width < 490px){.counts{grid-template-columns:repeat(2,minmax(0,1fr))}.versions{grid-template-columns:1fr}}
</style>
