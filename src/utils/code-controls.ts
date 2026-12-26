// Delegate once so that Swup page changes and restored articles work too.
export function initCodeControls(): void {
	document.documentElement.classList.add("code-controls");
	document.addEventListener("click", (event) => {
		if (!(event.target instanceof Element)) return;
		const button = event.target.closest("button");
		if (!button) return;
		if (button.matches(".code-wrap")) {
			const pre = button.closest("figure")?.querySelector("pre");
			if (!pre) return;
			const wrap = pre.classList.toggle("wrap");
			button.setAttribute("aria-pressed", String(wrap));
			button.title = wrap ? "关闭自动换行" : "开启自动换行";
		} else if (button.matches(".code-modes button")) {
			const example = button.closest<HTMLElement>(".mcp-sample");
			if (!example) return;
			example.dataset.view = button.dataset.lang;
			for (const choice of example.querySelectorAll(".code-modes button")) {
				choice.setAttribute("aria-pressed", String(choice === button));
			}
		}
	});
}
