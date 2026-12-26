import { scheduleContentOverflowEnhancements } from "@/utils/content-overflow-utils";
import { initializeFloatingPanels } from "@/utils/floating-panel-utils";
import { initIconLoader } from "@/utils/icon-loader";
import { setupLinkPreload } from "@/utils/navigation-utils";
import { scrollFunction } from "@/utils/scroll-utils";
import { pathsEqual, url } from "@/utils/url-utils";

/**
 * 进度条：WAAPI 驱动 transform/opacity（合成线程动画）。
 * 替代原 width 关键帧 + `void offsetWidth` 强制回流方案——后者在大型文章 DOM 上
 * 会触发整棵布局树同步重排，正是切页卡顿来源之一。
 */
function startProgressBar(): void {
	if (document.documentElement.dataset.fireflyEffects === "off") return;
	const bar = document.getElementById("progress-bar");
	if (!bar) return;
	bar.getAnimations().forEach((a) => {
		a.cancel();
	});
	bar.animate(
		[
			{ transform: "scaleX(0)", opacity: 1 },
			{ transform: "scaleX(0.95)", opacity: 1 },
		],
		{
			duration: 8000,
			easing: "cubic-bezier(0.1, 0.05, 0.1, 1)",
			fill: "forwards",
		},
	);
}

function finishProgressBar(): void {
	const bar = document.getElementById("progress-bar");
	if (!bar) return;
	bar.getAnimations().forEach((a) => {
		a.cancel();
	});
	bar.animate(
		[
			{ transform: "scaleX(1)", opacity: 1 },
			{ transform: "scaleX(1)", opacity: 0 },
		],
		{ duration: 500, easing: "ease-out", fill: "forwards" },
	);
}

// Keep the real href for new tabs. A normal click restores the saved result list.
function updateSearchReturn(visit?: {
	from: { url: string };
	history: { popstate: boolean };
}): void {
	const back = document.querySelector<HTMLAnchorElement>(
		".article-position .back-link",
	);
	const label = back?.querySelector("span");
	if (!back || !label) return;
	if (
		visit &&
		!visit.history.popstate &&
		visit.from.url.startsWith("/search/?")
	) {
		history.replaceState({ ...history.state, fromSearch: visit.from.url }, "");
	}
	const from = history.state?.fromSearch;
	if (typeof from !== "string" || !from.startsWith("/search/?")) return;
	back.href = from;
	label.textContent = "返回筛选结果";
	back.setAttribute("aria-label", label.textContent);
	back.addEventListener("click", (event) => {
		if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
			return;
		event.preventDefault();
		history.back();
	});
}

/** The header, background player and audio survive a visit. Read the new
 * section from the replaced main element, including on back/forward. */
function registerSwupHooks(): void {
	setupLinkPreload(window.swup);
	updateSearchReturn();
	window.swup.hooks.on("visit:start", () => {
		startProgressBar();
		for (const panel of document.querySelectorAll(
			"#navbar [data-floating-panel]",
		)) {
			panel.classList.add("float-panel-closed");
		}
	});
	window.swup.hooks.on("content:replace", () => {
		document.body.classList.toggle(
			"is-home",
			document.getElementById("swup-container")?.dataset.layout === "home",
		);
		initializeFloatingPanels();
		scheduleContentOverflowEnhancements();
		initIconLoader();
	});
	window.swup.hooks.on("page:view", updateSearchReturn);
	window.swup.hooks.on("page:view", () => {
		document.body.classList.toggle(
			"is-home",
			pathsEqual(location.pathname, url("/")),
		);
		window.dispatchEvent(new Event("firefly:page-view"));
		scrollFunction();
	});
	window.swup.hooks.on("visit:end", finishProgressBar);
}

/** 注册 Swup 钩子（swup 就绪时立即执行，否则等待 swup:enable 事件） */
export function setupSwupTransitions(): void {
	if (window?.swup?.hooks) {
		registerSwupHooks();
	} else {
		document.addEventListener("swup:enable", registerSwupHooks);
	}
}
