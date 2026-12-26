import type Swup from "@swup/astro/client/Swup";

// Swup reads state.url (without the fragment) on popstate. Keep it in sync
// with the actual query when a filter changes without a navigation.
function remember(state: object, url = new URL(location.href)) {
	history.replaceState(
		{ ...history.state, ...state, url: url.pathname + url.search },
		"",
		url,
	);
}

export function replaceViewUrl(url: URL): void {
	remember(url.search === location.search ? {} : { listLink: undefined }, url);
}

interface ListLink {
	area: string;
	note: string;
	top: number;
	left: number;
}

interface ReturnTarget {
	href: string;
	label: string;
	state: { listLink?: ListLink; searchView?: unknown };
}

export function focusListLink(link: HTMLAnchorElement, top: number): void {
	window.scrollTo({ top, behavior: "instant" });
	link.focus({ preventScroll: true });
	const bounds = link.getBoundingClientRect();
	if (bounds.bottom < 80 || bounds.top >= innerHeight)
		link.scrollIntoView({ block: "center", behavior: "instant" });
}

export function restoreListLink(): void {
	const row: ListLink | undefined = history.state?.listLink;
	if (!row) return;
	const link = Array.from(
		document.querySelectorAll<HTMLAnchorElement>(row.area),
	).find((a) => a.pathname === row.note);
	if (!link) return;
	requestAnimationFrame(() => {
		if (!link.isConnected) return;
		const scroller = link.closest(".scroll");
		if (scroller) scroller.scrollLeft = row.left;
		focusListLink(link, row.top);
	});
}

function sourceFor(link: Element, note: string): ReturnTarget | undefined {
	const href = location.pathname + location.search;
	if (link.matches(".search-result"))
		return {
			href,
			label: "返回筛选结果",
			state: { searchView: history.state?.searchView },
		};
	const area = [
		".library a",
		"#paper-comparison a",
		"citation-map .graph:not([hidden]) a",
	].find((selector) => link.matches(selector));
	if (!area) return;
	const graph = location.pathname === "/paths/";
	const listLink = {
		area,
		note,
		top: window.scrollY,
		left: link.closest(".scroll")?.scrollLeft ?? 0,
	};
	return {
		href: graph ? `${href}#map` : href,
		label: graph ? "返回引用图谱" : "返回论文库",
		state: { listLink },
	};
}

export function setupViewHistory(swup: Swup): void {
	// Native heading links can create several intervening history entries.
	// Keep the source on the real return link and navigate to its exact URL.
	const sources = new WeakMap<Element, ReturnTarget>();
	function bindReturn() {
		const source: ReturnTarget | undefined = history.state?.returnTarget;
		const back = document.querySelector<HTMLAnchorElement>(
			".article-position .back-link",
		);
		const label = back?.querySelector("span");
		if (!source || !back || !label) return;
		back.href = source.href;
		back.setAttribute("aria-label", source.label);
		label.textContent = source.label;
		sources.set(back, source);
	}
	bindReturn();
	swup.hooks.on("visit:start", (visit) => {
		const link = visit.trigger.el;
		if (visit.history.popstate || !link) return;
		const returning = sources.get(link);
		if (returning) {
			visit.meta.view = returning.state;
			return;
		}
		if (!visit.to.url.startsWith("/notes/")) return;
		const source = sourceFor(link, visit.to.url);
		if (!source) return;
		remember(source.state);
		visit.meta.view = { returnTarget: source };
	});
	// Make state available before the incoming page's Svelte islands hydrate.
	swup.hooks.before("content:replace", ({ meta }) => {
		if (meta.view) remember(meta.view);
	});
	swup.hooks.on("page:view", bindReturn);
	// Swup's accessibility plugin moves focus to the page before visit:end.
	// The graph is already present here. Async lists also restore after loading.
	swup.hooks.on("visit:end", restoreListLink);
}
