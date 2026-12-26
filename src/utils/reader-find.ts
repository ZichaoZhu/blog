import { part } from "./reader-dom";

interface Hit {
	range: Range;
	tex?: string;
}

// Inline formatting is transparent to readers. Keep the original text-node
// offsets so a single hit can start in a link and end outside it.
function matches(body: HTMLElement, query: string) {
	const hits: Hit[] = [];
	if (!query) return hits;
	const literal = new RegExp(
		query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
		"giu",
	);
	const spans: { node: Text; start: number }[] = [];
	let text = "";

	function flush() {
		if (!text) return;
		let i = 0;
		for (const { index, 0: match } of text.matchAll(literal)) {
			const end = index + match.length;
			const range = new Range();
			while (spans[i + 1]?.start <= index) i++;
			range.setStart(spans[i].node, index - spans[i].start);
			while (spans[i + 1]?.start < end) i++;
			range.setEnd(spans[i].node, end - spans[i].start);
			hits.push({ range });
		}
		spans.length = 0;
		text = "";
	}

	function visit(node: Node) {
		if (node instanceof Text) {
			if (node.length) {
				spans.push({ node, start: text.length });
				text += node.data;
			}
			return;
		}
		if (!(node instanceof Element)) return;
		if (
			node.matches("[hidden],button,script,style,.sr-only,[aria-hidden=true]")
		)
			return;
		// Treat each formula as one hit. Never traverse both KaTeX copies.
		if (node.matches(".katex")) {
			flush();
			const tex = node.querySelector("annotation")?.textContent;
			if (tex && tex.search(literal) >= 0) {
				const range = new Range();
				range.selectNodeContents(node);
				hits.push({ range, tex });
			}
			return;
		}
		const boundary = node.matches(
			"p,li,h1,h2,h3,h4,h5,h6,td,th,dt,dd,div,section,figure,figcaption,blockquote,summary,pre,.ec-line,br,hr,img",
		);
		if (boundary) flush();
		node.childNodes.forEach(visit);
		if (boundary) flush();
	}

	visit(body);
	return hits;
}

export function attachFind(
	root: HTMLElement,
	body: HTMLElement,
	signal: AbortSignal,
): void {
	const trigger = part(root, "[data-find]");
	const box = part(root, ".reader-find");
	const input = part(box, "input");
	const count = part(box, "span");
	const prev = part<HTMLButtonElement>(box, "[data-prev]");
	const next = part<HTMLButtonElement>(box, "[data-next]");
	const formula = part(box, "[data-latex]");
	const source = part(formula, "input");
	const copy = part(formula, "button");
	const pdf = part(root, ".reader-pdf");
	let hits: Hit[] = [];
	let active = 0;
	// The fixed find bar sits below the mobile PDF. Use its actual bottom
	// edge, including the optional TeX row, instead of the whole window.
	function centerHit() {
		const hit = hits[active];
		if (!hit) return;
		const viewport = window.visualViewport;
		const top = Math.max(
			box.getBoundingClientRect().bottom,
			viewport?.offsetTop ?? 0,
		);
		const bottom = viewport
			? viewport.offsetTop + viewport.height
			: innerHeight;
		const rect = hit.range.getBoundingClientRect();
		const gap = Math.max(0, (bottom - top - rect.height) / 2);
		window.scrollBy({ top: rect.top - top - gap, behavior: "instant" });
	}
	const observer = new ResizeObserver(centerHit);
	function resize() {
		if (box.hidden) return;
		const height = window.visualViewport?.height ?? innerHeight;
		document.documentElement.style.setProperty(
			"--find-viewport",
			`${height}px`,
		);
		centerHit();
	}
	function stopWatching() {
		observer.disconnect();
		document.documentElement.style.removeProperty("--find-viewport");
	}
	(window.visualViewport ?? window).addEventListener("resize", resize, {
		signal,
	});
	function showTex(tex?: string) {
		formula.hidden = !tex;
		source.value = tex ?? "";
		copy.textContent = "复制 LaTeX";
	}
	function jump(step: number) {
		const n = hits.length;
		prev.disabled = next.disabled = !n;
		active = n ? (active + step + n) % n : 0;
		count.textContent = input.value.trim()
			? [n ? active + 1 : 0, n].join("/")
			: "";
		const hit = hits[active];
		showTex(hit?.tex);
		CSS.highlights?.delete("reader-found");
		if (!hit) return;
		if (CSS.highlights)
			CSS.highlights.set("reader-found", new Highlight(hit.range));
		centerHit();
	}
	function toggle(open: boolean) {
		box.hidden = !open;
		trigger.setAttribute("aria-expanded", String(open));
		hits = [];
		input.value = "";
		jump(0);
		if (open) {
			resize();
			observer.observe(pdf);
			observer.observe(box);
			input.focus();
		} else {
			stopWatching();
			trigger.focus({ preventScroll: true });
		}
	}
	trigger.addEventListener("click", () => toggle(Boolean(box.hidden)), {
		signal,
	});
	part(box, "[data-close-find]").addEventListener(
		"click",
		() => toggle(false),
		{ signal },
	);
	prev.addEventListener("click", () => jump(-1), { signal });
	next.addEventListener("click", () => jump(1), { signal });
	function search() {
		hits = matches(body, input.value.trim());
		active = 0;
		jump(0);
	}
	input.addEventListener(
		"input",
		(e) => {
			if (!(e as InputEvent).isComposing) search();
		},
		{ signal },
	);
	box.addEventListener(
		"keydown",
		(e) => {
			if (e.isComposing) return;
			if (e.key === "Escape") {
				e.preventDefault();
				e.stopPropagation();
				toggle(false);
			} else if (e.key === "Enter" && e.target === input) {
				e.preventDefault();
				jump(e.shiftKey ? -1 : 1);
			}
		},
		{ signal },
	);
	body.addEventListener(
		"click",
		(e) => {
			if (
				!(e.target instanceof Element) ||
				e.target.closest("a") ||
				!getSelection()?.isCollapsed
			)
				return;
			const tex = e.target
				.closest(".katex")
				?.querySelector("annotation")?.textContent;
			if (!tex) return;
			toggle(true);
			showTex(tex);
			source.select();
		},
		{ signal },
	);
	copy.addEventListener(
		"click",
		async () => {
			const text = source.value;
			try {
				await navigator.clipboard.writeText(text);
				if (source.value === text) copy.textContent = "已复制";
			} catch {
				source.select();
				copy.textContent = "请手动复制";
			}
		},
		{ signal },
	);
	signal.addEventListener(
		"abort",
		() => {
			stopWatching();
			CSS.highlights?.delete("reader-found");
		},
		{ once: true },
	);
}
