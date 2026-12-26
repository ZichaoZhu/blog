<script lang="ts">
import { onMount } from "svelte";
export let text: string;
export let label: string;

let last = "";
let state: "loading" | "ready" | "done" | "manual" = "loading";

$: if (text && (state === "manual" || state === "done") && text !== last)
	state = "ready";
onMount(() => {
	state = "ready";
});

async function copy() {
	last = text;
	try {
		await navigator.clipboard.writeText(text);
		state = "done";
	} catch {
		// Clipboard permission may be denied. Keep the same text available to select.
		state = "manual";
	}
}
</script>

<button class="btn-plain" type="button" disabled={state==="loading"} on:click={copy} aria-live="polite">
 {state==="done"?"已复制":"复制"} {label}
</button>
{#if state==="manual"}
 <label>浏览器未允许复制，请手动复制 {label}
 <textarea readonly rows="6" value={text} on:focus={event=>event.currentTarget.select()}></textarea></label>
{/if}
<style>
 button {color:var(--blue);border-radius:8px;padding:5px 8px;font-size:.8125rem;min-height:38px;white-space:nowrap;justify-self:start;}
 button:hover{background:var(--soft)}
 label {display:block;color:var(--sub);font-size:.8125rem;max-width:100%}
 textarea {display:block;font-family:var(--mono);background:var(--surface);border:1px solid var(--line);width:100%;padding:.5rem}
</style>
