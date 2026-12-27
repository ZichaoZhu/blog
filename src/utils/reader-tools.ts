import { part } from "./reader-dom";
import { attachFind } from "./reader-find";
import { attachAnnotations } from "./reader-marks";
import { attachPdf } from "./reader-pdf";
import {
	readReadingRecords,
	rememberReading,
	setBookmarked,
} from "./reader-store";

function trackReading(
	root: HTMLElement,
	article: HTMLElement,
	slug: string,
	signal: AbortSignal,
	error: (message: string) => void,
) {
	const bookmark = part(root, "button[data-bookmark]");
	const resume = part<HTMLButtonElement>(root, "[data-resume]");
	const getRecord = () =>
		readReadingRecords().find((record) => record.slug === slug);
	const saved = getRecord()?.progress ?? 0;
	const unavailable = () =>
		error("无法保存阅读记录，请检查浏览器的站点存储权限和空间。");
	const renderBookmark = () => {
		const active = !!getRecord()?.bookmarkedAt;
		bookmark.setAttribute("aria-pressed", String(active));
		part(bookmark, "span").textContent = active ? "已收藏" : "收藏";
	};
	renderBookmark();
	bookmark.addEventListener(
		"click",
		async () => {
			if (!(await setBookmarked(slug, !getRecord()?.bookmarkedAt)))
				return unavailable();
			renderBookmark();
		},
		{ signal },
	);
	window.addEventListener("storage", renderBookmark, { signal });
	const length = () =>
		Math.max(
			1,
			article.getBoundingClientRect().bottom +
				window.scrollY -
				window.innerHeight,
		);
	function restore() {
		window.scrollTo({ top: (length() * saved) / 100, behavior: "instant" });
		resume.hidden = true;
	}
	if (saved) {
		resume.hidden = false;
		part(resume, "span").textContent = `${saved}%`;
		resume.addEventListener("click", restore, { signal });
		if (location.hash === "#continue") {
			requestAnimationFrame(() => {
				if (signal.aborted || location.hash !== "#continue") return;
				history.replaceState(
					history.state,
					"",
					location.pathname + location.search,
				);
				restore();
			});
		}
	}
	// Opening the page at the top must not erase a previously saved position.
	const record = (progress?: number) => {
		void rememberReading(slug, progress).then((ok) => {
			if (!ok) unavailable();
		});
	};
	record();
	let locatedAt: number | undefined;
	let timer = 0;
	let pending: number | undefined;
	let last = saved;
	function flush() {
		clearTimeout(timer);
		timer = 0;
		if (!pending || pending === last) return;
		last = pending;
		record(pending);
	}
	window.addEventListener(
		"scroll",
		() => {
			if (window.scrollY === locatedAt) return;
			locatedAt = undefined;
			if (window.scrollY <= 0) return;
			pending = Math.min(100, Math.round((window.scrollY / length()) * 100));
			if (!timer) timer = window.setTimeout(flush, 400);
		},
		{ signal, passive: true },
	);
	window.addEventListener("pagehide", flush, { signal });
	signal.addEventListener("abort", flush, { once: true });
	// Inspecting an annotation should leave the last reading position intact.
	return () => {
		locatedAt = window.scrollY;
	};
}

// Reuse the article's own index and reading tools, without a second site shell.
// Keep fragment jumps local; following a note must not replace one half of a saved pair.
function compactArticle(
	root: HTMLElement,
	article: HTMLElement,
	signal: AbortSignal,
) {
	document.documentElement.dataset.noteFrame = "";
	const toc = article.querySelector<HTMLDetailsElement>(".inline-toc");
	if (toc) part(root, ".reader-actions").prepend(toc);
	document.addEventListener(
		"click",
		(event) => {
			if (!(event.target instanceof Element)) return;
			if (toc && !toc.contains(event.target)) toc.open = false;
			const link = event.target.closest<HTMLAnchorElement>("a[href]");
			if (!link) return;
			link.dataset.noSwup = "";
			if (link.getAttribute("href")?.startsWith("#")) {
				if (link.dataset.headingId) {
					event.preventDefault();
					document
						.getElementById(link.dataset.headingId)
						?.scrollIntoView({ behavior: "instant" });
				}
				return;
			}
			link.target = "_blank";
			link.rel = "noopener noreferrer";
		},
		{ capture: true, signal },
	);
}

class ReadingTools extends HTMLElement {
	private controller?: AbortController;
	connectedCallback() {
		const article = this.closest("article");
		const slug = this.dataset.slug;
		const title = this.dataset.title;
		if (!article || !slug || !title) return;
		const body = part<HTMLElement>(article, ".note-body");

		const controller = new AbortController();
		this.controller = controller;
		const { signal } = controller;
		const error = (message: string) => {
			part(this, ".reader-error").textContent = message;
		};
		const preserveProgress = trackReading(this, article, slug, signal, error);
		if (window.frameElement?.hasAttribute("data-note-frame"))
			compactArticle(this, article, signal);
		else attachPdf(this, signal, error);
		attachAnnotations(this, body, slug, title, signal, preserveProgress);
		attachFind(this, body, signal);
		this.querySelector("[data-print]")?.addEventListener(
			"click",
			() => window.print(),
			{ signal },
		);
		this.hidden = false;
	}
	disconnectedCallback() {
		this.controller?.abort();
	}
}

if (!customElements.get("reading-tools"))
	customElements.define("reading-tools", ReadingTools);
