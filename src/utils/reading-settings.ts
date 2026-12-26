import "./article-outline";

// The header dialog survives Swup navigation. The article rail does not.
const root = document.documentElement;
const dialog = document.querySelector(
	"#reading-settings-dialog",
) as HTMLDialogElement;
const small = window.matchMedia("(max-width: 724px)");
const collapsed = new Set(root.dataset.collapsed?.split(" ").filter(Boolean));

function size(): number {
	return Number(getComputedStyle(root).getPropertyValue("--size"));
}

function sync(): void {
	for (const button of document.querySelectorAll<HTMLButtonElement>(
		"button[data-rail]",
	)) {
		const expanded = !collapsed.has(button.dataset.rail as string);
		const action = (expanded ? "收起" : "展开") + button.dataset.label;
		button.setAttribute("aria-expanded", String(expanded));
		button.setAttribute("aria-label", action);
		const hint = button.querySelector("span");
		if (hint) hint.textContent = action + " · " + button.dataset.hint;
	}
	const { md, font } = root.dataset as { md: string; font: string };
	const px = size();
	for (const panel of document.querySelectorAll<HTMLElement>(
		".reading-settings",
	)) {
		for (const theme of panel.querySelectorAll<HTMLButtonElement>(
			"[data-theme-id]",
		)) {
			theme.setAttribute("aria-pressed", String(theme.dataset.themeId === md));
		}
		const button = (selector: string) =>
			panel.querySelector(selector) as HTMLButtonElement;
		const choice = button("[aria-pressed=true]");
		const select = panel.querySelector(
			"[data-reading-font]",
		) as HTMLSelectElement;
		select.value = font;
		const face = font === "auto" ? choice.dataset.defaultFont : font;
		const name = Array.from(select.options).find(
			(option) => option.value === face,
		)?.text;
		const status = panel.querySelector(".reading-current") as HTMLElement;
		status.textContent = [choice.title, name].join("　·　");
		const output = panel.querySelector("output") as HTMLOutputElement;
		output.value = [px, "px"].join(" ");
		button("[data-setting=minus]").disabled = px === 15;
		button("[data-setting=plus]").disabled = px === 21;
		button("[data-setting=reset]").disabled =
			md === "bloom" &&
			font === "auto" &&
			!root.style.getPropertyValue("--size");
		for (const example of panel.querySelectorAll<HTMLAnchorElement>(
			"[data-example]",
		)) {
			if (example.pathname === location.pathname)
				example.setAttribute("aria-current", "page");
			else example.removeAttribute("aria-current");
		}
	}
}

// Ordinary inline math can break between KaTeX bases. Only a single
// unbreakable base wider than its paragraph needs its own scroll region.
function fitMath() {
	const body = document.querySelector(".note-body");
	if (!body) return;
	const inline = Array.from(
		body.querySelectorAll<HTMLElement>(":not(.katex-display) > .katex"),
	);
	const wide = inline.map((el) => {
		const block = el.closest("li,p,td,blockquote") ?? body;
		const available = block.clientWidth - 3;
		return Array.from(
			el.querySelectorAll<HTMLElement>(":scope > .katex-html > .base"),
		).some((base) => base.offsetWidth > available);
	});
	inline.forEach((el, i) => {
		el.classList.toggle("wide-math", wide[i]);
	});
	for (const area of body.querySelectorAll<HTMLElement>(
		".katex-display,.wide-math,.horizontal-scroll-container",
	)) {
		if (area.scrollWidth > area.clientWidth) area.tabIndex = 0;
		else area.removeAttribute("tabindex");
	}
}

const observer = new ResizeObserver(fitMath);
function pageReady() {
	dialog.close();
	sync();
	observer.disconnect();
	const body = document.querySelector(".note-body");
	if (body) observer.observe(body);
}

function changeReading(change: () => void): void {
	// Keep the visible paragraph or list entry anchored during reflow.
	const top =
		document.querySelector("#navbar")?.getBoundingClientRect().bottom ?? 0;
	const anchor =
		scrollY > 180
			? Array.from(
					document.querySelectorAll(
						".note-reader .custom-md :is(h2,h3,p,figure,.horizontal-scroll-container,.katex-display), .note-row, .knowledge-shell :is(.topic-group, .paper-view tr, research-board li, .route li)",
					),
				).find((el) => el.getBoundingClientRect().bottom > top + 32)
			: undefined;
	const before = anchor?.getBoundingClientRect().top;
	change();
	sync();
	fitMath();
	if (anchor && before !== undefined) {
		const adjust = () =>
			window.scrollBy({
				top: anchor.getBoundingClientRect().top - before,
				behavior: "instant",
			});
		adjust();
		const position = scrollY;
		document.fonts.ready.then(() => {
			if (anchor.isConnected && scrollY === position) adjust();
		});
	}
	try {
		localStorage.setItem(
			"goongmly-reading",
			JSON.stringify({
				theme: root.dataset.md,
				font: root.dataset.font,
				size: Number(root.style.getPropertyValue("--size")),
				collapsed: [...collapsed],
			}),
		);
	} catch {
		// Browsers that block storage still support changes on the current page.
	}
}

document.addEventListener("click", (event) => {
	if (!(event.target instanceof Element)) return;
	const control = event.target.closest<HTMLElement>(
		"[data-setting],[data-reading-open],.reading-settings a,button[data-rail]",
	);
	if (!control) return;
	if (control.hasAttribute("data-reading-open")) {
		dialog.showModal();
		dialog.scrollTop = 0;
		return;
	}
	if (control.matches("a,[data-setting=close]")) {
		dialog.close();
		return;
	}
	changeReading(() => {
		const rail = control.dataset.rail;
		if (rail) {
			if (collapsed.has(rail)) collapsed.delete(rail);
			else collapsed.add(rail);
			root.dataset.collapsed = [...collapsed].join(" ");
			return;
		}
		switch (control.dataset.setting) {
			case "theme":
				root.dataset.md = control.dataset.themeId;
				break;
			case "minus":
			case "plus":
				root.style.setProperty(
					"--size",
					String(size() + (control.dataset.setting === "plus" ? 1 : -1)),
				);
				break;
			case "reset":
				root.dataset.md = "bloom";
				root.dataset.font = "auto";
				root.style.removeProperty("--size");
				break;
		}
	});
});
document.addEventListener("change", (event) => {
	const select = event.target;
	if (
		select instanceof HTMLSelectElement &&
		select.hasAttribute("data-reading-font")
	)
		changeReading(() => {
			root.dataset.font = select.value;
		});
});
dialog.addEventListener("click", (event) => {
	if (event.target !== dialog) return;
	const rect = dialog.getBoundingClientRect();
	if (
		event.clientX < rect.left ||
		event.clientX > rect.right ||
		event.clientY < rect.top ||
		event.clientY > rect.bottom
	)
		dialog.close();
});
small.addEventListener("change", sync);
window.addEventListener("firefly:page-view", pageReady);
pageReady();
root.setAttribute("data-reading-ready", "");
