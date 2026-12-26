import { part } from "./reader-dom";

interface Hit {
	range: Range;
	tex?: string;
}

// Search the rendered text once per query. Use original LaTeX rather than
// searching both copies (MathML and HTML) that KaTeX creates for one formula.
function matches(body: HTMLElement, query: string) {
	const hits: Hit[] = [];
	if (!query) return hits;
	const tree = document.createTreeWalker(
		body,
		NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
		{
			acceptNode(node) {
				if (node instanceof Element) {
					if (node.matches(".katex")) return NodeFilter.FILTER_ACCEPT;
					if (
						node.matches(
							"[hidden],button,script,style,.sr-only,[aria-hidden=true],.katex-mathml",
						)
					)
						return NodeFilter.FILTER_REJECT;
					return NodeFilter.FILTER_SKIP;
				}
				return node.nodeValue?.trim()
					? NodeFilter.FILTER_ACCEPT
					: NodeFilter.FILTER_REJECT;
			},
		},
	);
	const needle = query.toLowerCase();
	let node = tree.nextNode();
	while (node) {
		if (node instanceof Element) {
			const tex = node.querySelector("annotation")?.textContent;
			if (tex?.toLowerCase().includes(needle)) {
				const range = new Range();
				range.selectNodeContents(node);
				hits.push({ range, tex });
			}
		} else {
			const text = node.nodeValue ?? "";
			const lower = text.toLowerCase();
			for (
				let i = lower.indexOf(needle);
				i >= 0;
				i = lower.indexOf(needle, i + needle.length)
			) {
				if (i + needle.length > text.length) break;
				const range = new Range();
				range.setStart(node, i);
				range.setEnd(node, i + needle.length);
				hits.push({ range });
			}
		}
		node = tree.nextNode();
	}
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
	let hits: Hit[] = [];
	let active = 0;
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
		const rect = hit.range.getBoundingClientRect();
		window.scrollBy({
			top: rect.top - innerHeight * 0.52,
			behavior: "instant",
		});
	}
	function toggle(open: boolean) {
		box.hidden = !open;
		trigger.setAttribute("aria-expanded", String(open));
		hits = [];
		input.value = "";
		jump(0);
		if (open) input.focus();
		else trigger.focus({ preventScroll: true });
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
		() => CSS.highlights?.delete("reader-found"),
		{ once: true },
	);
}
