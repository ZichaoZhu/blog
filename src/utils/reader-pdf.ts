import { part } from "./reader-dom";
/** Render only the selected local file. Remote papers remain ordinary links. */
export function attachPdf(
	root: HTMLElement,
	signal: AbortSignal,
	error: (message: string) => void,
): void {
	const panel = part<HTMLElement>(root, ".reader-pdf");
	const open = part<HTMLButtonElement>(root, "[data-open-pdf]");
	const close = part<HTMLButtonElement>(root, "[data-close-pdf]");
	const input = part<HTMLInputElement>(root, "input[type=file]");
	const link = part<HTMLAnchorElement>(panel, "[data-pdf-link]");
	const frame = part(panel, "iframe");
	const separator = part<HTMLElement>(panel, "[role=separator]");
	const compact = matchMedia("(max-width: 850px)");
	const page = document.documentElement;
	let size = 48;
	let url = "";
	let choice = 0;
	function resize(value: number) {
		size = Math.min(65, Math.max(30, Math.round(value)));
		separator.setAttribute("aria-valuenow", String(size));
		separator.setAttribute(
			"aria-orientation",
			compact.matches ? "horizontal" : "vertical",
		);
		page.style.setProperty("--reader-split", String(size));
	}
	function stop() {
		if (!url) return;
		page.classList.remove("reader-split");
		page.style.removeProperty("--reader-split");
		panel.hidden = true;
		frame.removeAttribute("src");
		link.removeAttribute("href");
		URL.revokeObjectURL(url);
		url = "";
	}
	function dismiss() {
		choice++;
		stop();
		open.focus({ preventScroll: true });
	}
	open.addEventListener("click", () => input.click(), { signal });
	input.addEventListener(
		"change",
		async () => {
			const file = input.files?.[0];
			if (!file) return;
			const current = ++choice;
			input.value = "";
			let signature: string;
			try {
				signature = await file.slice(0, 5).text();
			} catch {
				error("无法读取文件，请重新选择本地 PDF。");
				return;
			}
			if (signal.aborted || current !== choice) return;
			if (signature !== "%PDF-") return error("所选文件不是 PDF，请重新选择。");
			stop();
			error("");
			url = URL.createObjectURL(file.slice(0, file.size, "application/pdf"));
			frame.src = url;
			link.href = url;
			part(panel, "strong").textContent = file.name;
			resize(size);
			page.classList.add("reader-split");
			panel.hidden = false;
			close.focus({ preventScroll: true });
		},
		{ signal },
	);
	close.addEventListener("click", dismiss, { signal });
	signal.addEventListener("abort", stop, { once: true });
	compact.addEventListener(
		"change",
		() => {
			if (url) resize(size);
		},
		{ signal },
	);
	document.addEventListener(
		"keydown",
		(e) => {
			if (url && e.key === "Escape" && !document.querySelector("dialog[open]"))
				dismiss();
		},
		{ signal },
	);
	separator.addEventListener(
		"keydown",
		(e) => {
			const inc = compact.matches ? "ArrowDown" : "ArrowRight";
			const dec = compact.matches ? "ArrowUp" : "ArrowLeft";
			if (e.key === inc) resize(size + 2);
			else if (e.key === dec) resize(size - 2);
			else if (e.key === "Home") resize(30);
			else if (e.key === "End") resize(65);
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
			const top = panel.getBoundingClientRect().top;
			resize(
				100 *
					(compact.matches
						? (e.clientY - top) / (innerHeight - top)
						: e.clientX / innerWidth),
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
