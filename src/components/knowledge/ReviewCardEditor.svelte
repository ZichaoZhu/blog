<script lang="ts">
import { onMount, tick } from "svelte";
import "../../styles/research-desk.css";
import { protectEdits } from "../../features/reading/protect-edits";
import {
	type CardSource,
	type ReviewCard,
	saveCard,
	writeCard,
} from "../../utils/review-cards";

export let previous: ReviewCard | undefined = undefined;
export let draft: Pick<ReviewCard, "front" | "back"> | undefined = undefined;
export let source: CardSource = previous ?? { slug: "" };
export let titles: Map<string, string>;
export let onClose: () => void;
export let onSave: ((cards: ReviewCard[]) => void) | undefined = undefined;
let dialog: HTMLDialogElement;
let first: HTMLTextAreaElement;
let resume: HTMLButtonElement;
let front = previous?.front ?? draft?.front ?? "";
let back = previous?.back ?? draft?.back ?? source.anchor?.quote ?? "";
let slug = source.slug;
let busy = false;
let saved = false;
let error = "";
onMount(() => {
	dialog.showModal();
	first.focus();
	const initial = [front, back, slug];
	return protectEdits(
		() =>
			!saved && [front, back, slug].some((value, i) => value !== initial[i]),
	);
});
function close() {
	if (busy) return;
	dialog.close();
	onClose();
}
async function submit() {
	error = "";
	busy = true;
	try {
		const anchor = slug === source.slug ? source.anchor : undefined;
		const card = writeCard({ front, back, slug, anchor }, previous);
		const cards = await saveCard(previous, card);
		saved = true;
		if (onSave) {
			dialog.close();
			onSave(cards);
		} else {
			await tick();
			resume.focus();
		}
	} catch (e) {
		error = (e as Error).message;
	} finally {
		busy = false;
	}
}
</script>

<dialog bind:this={dialog} class="research-desk" aria-label={previous?"编辑卡片":"制作卡片"} on:cancel|preventDefault={close}>
 {#if saved}
  <div class="stack">
   <h2 role="status">卡片已加入复习</h2>
   <div class="actions">
    <button type="button" class="primary" on:click={close} bind:this={resume}>继续阅读</button>
    <a class="link" href="/review/">去复习 →</a>
   </div>
  </div>
 {:else}
  <form class="stack" on:submit|preventDefault={submit}>
   <h2>{previous?"编辑卡片":"制作卡片"}</h2>
   <label>正面 · 问题<textarea rows="2" required bind:this={first} bind:value={front} readonly={busy} placeholder="想考考自己的问题"></textarea></label>
   <label>背面 · 答案<textarea rows="5" required bind:value={back} readonly={busy} placeholder="写下答案或记忆提示"></textarea></label>
   {#if onSave}
    <label>原文出处<select bind:value={slug} disabled={busy}>
     <option value="">不关联笔记</option>
     {#if source.slug&&!titles.has(source.slug)}<option value={source.slug}>{source.slug}（未公开）</option>{/if}
     {#each titles as [value,title]}<option {value}>{title}</option>{/each}
    </select></label>
    {#if source.anchor&&slug!==source.slug}<p class="hint">更改出处后，原选句的定位也会移除。</p>{/if}
   {:else}
    <p class="hint">原文出处 · {titles.get(slug)}{#if source.anchor}<br/>修改答案不会影响原文定位。{/if}</p>
   {/if}
   {#if error}<p role="alert" class="error">{error}</p>{/if}
   <div class="row">
    <button type="button" disabled={busy} on:click={close}>取消</button>
    <button type="submit" disabled={busy} class="primary">保存卡片</button>
   </div>
  </form>
 {/if}
</dialog>

<style>
 dialog{position:fixed;inset:0;width:min(540px,100% - 28px);max-height:88dvh;margin:auto;padding:clamp(16px,4vw,24px);background:var(--surface);border:1px solid var(--line);border-radius:16px;overscroll-behavior:contain}
 dialog::backdrop{background-color:#20162d70}
 label{font-weight:570;font-size:.89rem;color:var(--sub)}
 label :is(textarea,select){display:block;margin-top:5px;width:100%;font-weight:400}
</style>
