import { part } from "./reader-dom";

class GlossaryHints extends HTMLElement {
	private lifetime?: AbortController;
	connectedCallback() {
		const article = this.closest("article");
		if (!article) return;
		const body = part(article, ".note-body");
		const popup = part(this, "aside");
		const dismiss = part(popup, "button");
		const content = part(popup, "[data-definition]");
		const templates = new Map(
			Array.from(this.querySelectorAll("template"), (el) => [
				el.dataset.term,
				el.content,
			]),
		);
		this.lifetime = new AbortController();
		const { signal } = this.lifetime;
		let active: HTMLElement | undefined;
		let openedAtY = 0;
		let pinned = false;
		let timer = 0;
		let returning = false;
		const clear = () => window.clearTimeout(timer);
		function hide(restore = false) {
			clear();
			popup.hidden = true;
			active?.setAttribute("aria-expanded", "false");
			if (restore) {
				returning = true;
				active?.focus({ preventScroll: true });
				returning = false;
			}
			active = undefined;
			pinned = false;
		}
		function show(trigger: HTMLElement) {
			clear();
			if (!window.getSelection()?.isCollapsed) return;
			if (active === trigger) return;
			hide();
			const template = templates.get(trigger.dataset.concept);
			if (!template) return;
			active = trigger;
			openedAtY = window.scrollY;
			content.replaceChildren(template.cloneNode(true));
			trigger.setAttribute("aria-expanded", "true");
			popup.hidden = false;
			const rect = trigger.getBoundingClientRect();
			const bottom = innerHeight - 12;
			const top =
				(document.querySelector("#navbar")?.getBoundingClientRect().bottom ??
					0) + 10;
			const above = rect.top - top - 8;
			const below = bottom - rect.bottom - 8;
			popup.style.maxHeight = `${Math.max(108, above, below)}px`;
			const x = rect.left + (rect.width - popup.offsetWidth) / 2;
			const y =
				below >= popup.offsetHeight || below >= above
					? rect.bottom + 8
					: rect.top - popup.offsetHeight - 8;
			popup.style.left = `${Math.max(12, Math.min(x, innerWidth - popup.offsetWidth - 12))}px`;
			popup.style.top = `${Math.max(8, Math.min(y, bottom - popup.offsetHeight))}px`;
			popup.scrollTop = 0;
		}
		function leave() {
			clear();
			if (!pinned && !popup.contains(document.activeElement))
				timer = window.setTimeout(() => hide(), 200);
		}
		for (const term of body.querySelectorAll<HTMLElement>("[data-concept]")) {
			term.tabIndex = 0;
			term.setAttribute("role", "button");
			term.setAttribute("aria-haspopup", "dialog");
			term.setAttribute("aria-expanded", "false");
			term.setAttribute("aria-controls", popup.id);
			term.addEventListener(
				"pointerenter",
				(event) => {
					if (event.pointerType !== "mouse" || event.buttons || pinned) return;
					clear();
					timer = window.setTimeout(() => show(term), 160);
				},
				{ signal },
			);
			term.addEventListener("pointerleave", leave, { signal });
			term.addEventListener(
				"focus",
				() => {
					if (returning || !term.matches(":focus-visible")) return;
					// Finish keyboard scrolling before positioning the fixed dialog.
					term.scrollIntoView({ block: "nearest", behavior: "instant" });
					requestAnimationFrame(() => {
						if (!signal.aborted && term.matches(":focus-visible")) show(term);
					});
				},
				{ signal },
			);
			term.addEventListener(
				"click",
				() => {
					if (pinned && active === term) hide();
					else {
						show(term);
						pinned = active === term;
					}
				},
				{ signal },
			);
			term.addEventListener(
				"keydown",
				(event) => {
					if (event.key === "Enter" || event.key === " ") {
						event.preventDefault();
						show(term);
						if (active === term) {
							pinned = true;
							dismiss.focus({ preventScroll: true });
						}
					}
				},
				{ signal },
			);
		}
		popup.addEventListener("pointerenter", clear, { signal });
		popup.addEventListener("pointerleave", leave, { signal });
		dismiss.addEventListener("click", () => hide(true), { signal });
		dismiss.addEventListener(
			"keydown",
			(event) => {
				if (event.key === "Tab" && event.shiftKey) {
					event.preventDefault();
					hide(true);
				}
			},
			{ signal },
		);
		function outside(event: Event) {
			if (
				active &&
				event.target instanceof Node &&
				!active.contains(event.target) &&
				!popup.contains(event.target)
			)
				hide();
		}
		document.addEventListener("pointerdown", outside, { signal });
		document.addEventListener("focusin", outside, { signal });
		document.addEventListener(
			"keydown",
			(event) => {
				if (active && event.key === "Escape") {
					event.preventDefault();
					hide(popup.contains(document.activeElement));
				}
			},
			{ signal },
		);
		document.addEventListener(
			"selectionchange",
			() => {
				const selection = window.getSelection();
				if (
					selection &&
					!selection.isCollapsed &&
					body.contains(selection.anchorNode)
				)
					hide();
			},
			{ signal },
		);
		window.addEventListener(
			"scroll",
			() => {
				// A scroll from before the click can be dispatched after the popup opens.
				if (active && window.scrollY !== openedAtY) hide();
			},
			{ passive: true, signal },
		);
		window.addEventListener("resize", () => hide(), { signal });
		signal.addEventListener("abort", () => hide(), { once: true });
	}
	disconnectedCallback() {
		this.lifetime?.abort();
	}
}

if (!customElements.get("glossary-hints"))
	customElements.define("glossary-hints", GlossaryHints);
