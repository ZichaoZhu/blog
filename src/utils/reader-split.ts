/** PDF and note comparison share keyboard steps and pointer capture across frames. */
export function attachReaderSplit(
	separator: HTMLElement,
	panel: HTMLElement,
	compact: MediaQueryList,
	resize: (percent: number) => void,
	bounds: () => Pick<DOMRect, "left" | "top" | "width" | "height">,
	signal: AbortSignal,
): void {
	separator.addEventListener(
		"keydown",
		(e) => {
			const size = Number(separator.getAttribute("aria-valuenow"));
			const inc = compact.matches ? "ArrowDown" : "ArrowRight";
			const dec = compact.matches ? "ArrowUp" : "ArrowLeft";
			if (e.key === inc) resize(size + 2);
			else if (e.key === dec) resize(size - 2);
			else if (e.key === "Home")
				resize(Number(separator.getAttribute("aria-valuemin")));
			else if (e.key === "End")
				resize(Number(separator.getAttribute("aria-valuemax")));
			else return;
			e.preventDefault();
		},
		{ signal },
	);
	separator.addEventListener(
		"pointerdown",
		(e) => {
			if (e.button !== 0) return;
			separator.setPointerCapture(e.pointerId);
			panel.classList.add("dragging");
		},
		{ signal },
	);
	separator.addEventListener(
		"pointermove",
		(e) => {
			if (!separator.hasPointerCapture(e.pointerId)) return;
			const { top, left, height, width } = bounds();
			resize(
				100 *
					(compact.matches
						? (e.clientY - top) / height
						: (e.clientX - left) / width),
			);
		},
		{ signal },
	);
	separator.addEventListener(
		"lostpointercapture",
		() => panel.classList.remove("dragging"),
		{ signal },
	);
}
