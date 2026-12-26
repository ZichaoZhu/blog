<script lang="ts">
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import { navigateToPage } from "@utils/navigation-utils";
import { onMount } from "svelte";
import Icon from "@/components/common/Icon.svelte";
import type { SearchResult } from "@/global";
import { FLOATING_PANEL_CLOSE_EVENT } from "@/utils/floating-panel-utils";
import { searchPublicNotes } from "@/utils/search-utils";
import { getSearchUrl } from "@/utils/url-utils";

let ready = false;
let input = "";
let result: SearchResult[] = [];
let isSearching = false;
let failed = false;
let debounceTimer: ReturnType<typeof setTimeout>;
let requestId = 0;
let warmup: Window["__pagefindLoading"];
$: keyword = input.trim();
$: resultsUrl = keyword ? getSearchUrl(keyword) : "/search/";

function cancelPendingSearch() {
	clearTimeout(debounceTimer);
	requestId++;
	isSearching = false;
}

function search(value: string) {
	cancelPendingSearch();
	failed = false;
	result = [];
	const query = value.trim();
	if (!query) return;
	const id = requestId;
	isSearching = true;
	debounceTimer = setTimeout(async () => {
		try {
			// Share the panel's first request, including its failure. A later input can retry.
			const ready = warmup;
			warmup = undefined;
			const response = await searchPublicNotes(query, {}, ready);
			if (id !== requestId) return;
			const items = await Promise.all(
				response.results.slice(0, 5).map((item) => item.data()),
			);
			if (id === requestId) result = items;
		} catch {
			if (id === requestId) failed = true;
		} finally {
			if (id === requestId) isSearching = false;
		}
	}, 150);
}

function togglePanel(event: MouseEvent) {
	if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
	event.preventDefault();
	const panel = document.getElementById("search-panel")!;
	if (!panel.classList.toggle("float-panel-closed")) {
		warmup = window.__loadPagefind?.();
		search(input);
		queueMicrotask(() => panel.querySelector("input")?.focus());
	}
}

function handleResultClick(event: MouseEvent | KeyboardEvent, url: string) {
	if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
	event.preventDefault();
	cancelPendingSearch();
	document.getElementById("search-panel")?.classList.add("float-panel-closed");
	input = "";
	result = [];
	navigateToPage(url);
}

function handleKey(event: KeyboardEvent) {
	if (event.key === "Enter" && !event.isComposing && keyword)
		handleResultClick(event, getSearchUrl(keyword));
}

onMount(() => {
	ready = true;
	const panel = document.getElementById("search-panel");
	panel?.addEventListener(FLOATING_PANEL_CLOSE_EVENT, cancelPendingSearch);
	return () => {
		panel?.removeEventListener(FLOATING_PANEL_CLOSE_EVENT, cancelPendingSearch);
		cancelPendingSearch();
	};
});
</script>

<!-- The native destination remains available even if the search island cannot hydrate. -->
<a data-no-swup href="/search/" on:click={togglePanel} aria-label="搜索" aria-controls={ready ? "search-panel" : undefined} aria-expanded={ready ? "false" : undefined} id="search-switch" class="nav-tool" data-search-ready={ready || undefined}>
    <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2"><circle cx="10" cy="10" r="7"/><path d="m15.5 15.5 5 5"/></svg>
</a>
<div id="search-panel" class="float-panel float-panel-closed search-panel p-3"
     data-floating-panel data-floating-panel-trigger="search-switch" inert aria-hidden="true">
    <input id="search-input" aria-label="快速搜索" placeholder={i18n(I18nKey.search)} bind:value={input}
           on:input={e => e instanceof InputEvent && e.isComposing ? cancelPendingSearch() : search(e.currentTarget.value)}
           on:compositionend={e => search(e.currentTarget.value)} on:keydown={handleKey} enterkeyhint="search"
           class="w-full text-base rounded-lg px-3 py-2 bg-(--pale) border border-(--line)">
    <!-- search results -->
    {#if !keyword}
        <p class="px-3 py-2 text-sm">输入关键词，按回车查看全部结果。</p>
    {:else if failed}
        <p class="px-3 py-2 text-sm">搜索暂不可用，请稍后重试。</p>
    {:else if isSearching}
        <div class="transition first-of-type:mt-2 xl:first-of-type:mt-0 block rounded-xl text-lg px-3 py-2 text-50">
            {i18n(I18nKey.searchLoading)}
        </div>
    {:else if result.length > 0}
        {#each result.slice(0, 5) as item}
            <a data-no-swup href={item.url}
               on:click={(e) => handleResultClick(e, item.url)}
               class="transition first-of-type:mt-2 xl:first-of-type:mt-0 group block
           rounded-xl text-lg px-3 py-2 hover:bg-(--btn-plain-bg-hover) active:bg-(--btn-plain-bg-active)">
                <div class="transition text-90 inline-flex font-bold group-hover:text-(--primary)">
                    {item.meta.title}
                    <Icon icon="fa7-solid:chevron-right"
                          class="transition text-[0.75rem] translate-x-1 my-auto text-(--primary)"></Icon>
                </div>
                {#if item.excerpt.includes('<mark>')}
                    <div class="transition text-sm text-50" style="display: flex; align-items: flex-start; margin-top: 0.1rem">
                        <div>
                            {@html item.excerpt}
                        </div>
                    </div>
                {/if}

                {#if item.content && item.content.includes('<mark>')}
                    <div class="transition text-sm text-30" style="display: flex; align-items: flex-start; margin-top: 0.1rem">
                        <span style="display: inline-block; background-color: var(--btn-plain-bg-active); color: var(--primary); padding: 0.1em 0.4em; border-radius: 5px; font-size: 0.75em; font-weight: 600; margin-right: 0.5em; shrink: 0;">
                            {i18n(I18nKey.searchContent)}
                        </span>
                        <div>
                            {@html item.content}
                        </div>
                    </div>
                {/if}
            </a>
        {/each}
    {:else}
        <div class="transition first-of-type:mt-2 xl:first-of-type:mt-0 block rounded-xl text-lg px-3 py-2 text-50">
            {i18n(I18nKey.searchNoResults)}
        </div>
    {/if}
            <a data-no-swup href={resultsUrl}
               on:click={(e) => handleResultClick(e, resultsUrl)}
               class="transition first-of-type:mt-2 xl:first-of-type:mt-0 group block rounded-xl text-lg px-3 py-2 hover:bg-(--btn-plain-bg-hover) active:bg-(--btn-plain-bg-active) text-(--btn-content) font-bold text-center">
                <span class="inline-flex items-center">
                    完整搜索与筛选
                    <Icon icon="fa7-solid:arrow-right" class="transition text-[0.75rem] ml-1"></Icon>
                </span>
            </a>
</div>

<style>


    .search-panel {
        max-height: calc(100vh - 100px);
        overflow-y: auto;
    }
</style>
