import { part } from "./reader-dom";
import {
	commitMark,
	marksKey,
	type ReaderMark,
	readMarks,
} from "./reader-store";

// Use a text offset plus the original quote. If a revision moved the quote,
// only relocate it when the match is unique. Never mutate the article DOM.
function findRange(
	body: HTMLElement,
	text: string,
	mark: Pick<ReaderMark, "start" | "quote">,
): Range | null {
	let { start, quote } = mark;
	if (!text.startsWith(quote, start)) {
		start = text.indexOf(quote);
		if (start < 0 || text.lastIndexOf(quote) !== start) return null;
	}
	const end = start + quote.length;
	const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
	const range = new Range();
	let n = walker.nextNode();
	let offset = 0;
	while (n) {
		const next = offset + (n.nodeValue?.length ?? 0);
		if (offset <= start && start < next) range.setStart(n, start - offset);
		if (end <= next) {
			range.setEnd(n, end - offset);
			return range;
		}
		offset = next;
		n = walker.nextNode();
	}
	return null;
}

export function attachAnnotations(
	root: HTMLElement,
	body: HTMLElement,
	slug: string,
	title: string,
	signal: AbortSignal,
	preserveProgress: () => void,
): void {
	const dialog = part(root, "dialog");
	const popup = part<HTMLElement>(root, ".reader-selection");
	const annotate = part(popup, "[data-annotate]");
	const notes = part<HTMLButtonElement>(root, "[data-notes]");
	const list = part<HTMLElement>(dialog, "[data-marks]");
	const template = part(dialog, "template");
	const form = part(dialog, "form");
	const field = part(form, "textarea");
	const message = part(dialog, ".reader-error");
	const unavailable = "无法读写此浏览器的批注，请检查站点存储权限和空间。";
	let marks = readMarks(slug);
	let ranges: Array<Range | null> = [];
	let selection: { range: Range; mark: ReaderMark } | null = null;
	const conflict = part<HTMLElement>(form, ".mark-conflict");
	const submit = part<HTMLButtonElement>(form, "button[type=submit]");
	let editing: { value: ReaderMark; original: ReaderMark | null } | null = null;
	let fromList = false;

	function paint() {
		const count = marks?.length ?? 0;
		part(notes, "span").textContent = count ? String(count) : "";
		const text = count ? body.textContent : "";
		ranges = marks?.map((mark) => findRange(body, text, mark)) ?? [];
		if (CSS.highlights && typeof Highlight !== "undefined") {
			const visible = ranges.filter(
				(r, i): r is Range => !!r && marks?.[i].highlighted !== false,
			);
			if (visible.length)
				CSS.highlights.set("reader-marks", new Highlight(...visible));
			else CSS.highlights.delete("reader-marks");
		}
	}
	function hideSelection() {
		selection = null;
		popup.hidden = true;
	}
	function dismissSelection() {
		hideSelection();
		window.getSelection()?.removeAllRanges();
	}
	function openDialog() {
		if (selection) dismissSelection();
		if (!dialog.open) dialog.showModal();
	}
	function edit(mark: ReaderMark) {
		fromList = dialog.open;
		editing = { value: mark, original: marks?.includes(mark) ? mark : null };
		conflict.hidden = true;
		submit.textContent = "保存";
		part(form, "blockquote").textContent = mark.quote;
		field.value = mark.note;
		list.hidden = true;
		form.hidden = false;
		message.textContent = "";
		openDialog();
		field.focus();
	}
	function cancelEdit() {
		if (fromList) displayList();
		else dialog.close();
	}
	async function applyChange(
		original: ReaderMark | null,
		next: ReaderMark | null,
	) {
		const editor = editing;
		submit.disabled = true;
		field.readOnly = true;
		const result = await commitMark(slug, original, next);
		submit.disabled = false;
		field.readOnly = false;
		if (signal.aborted) return;
		if (result.state === "error") {
			openDialog();
			message.textContent = unavailable;
			return;
		}
		marks = result.marks;
		paint();
		if (selection) dismissSelection();
		if (editor !== editing) return;
		if (result.state === "conflict") {
			if (editor) {
				const latest = result.current;
				editor.original = latest;
				conflict.hidden = false;
				part(conflict, "p").textContent = latest
					? (latest.highlighted === false ? "已取消划线" : "已划线") +
						" · " +
						(latest.note || "没有文字批注")
					: "另一页已删除这条记录。使用你的版本会恢复它。";
				submit.textContent = "使用我的版本";
				field.focus();
			} else {
				displayList();
				message.textContent =
					"这条记录在另一页有更改，已载入最新内容，请重新选择。";
			}
			return;
		}
		if (editor) dialog.close();
		else if (dialog.open) displayList();
	}
	function remove(mark: ReaderMark, keepLine = false) {
		if (!marks) return;
		if (mark.note) {
			const prompt = keepLine
				? "删除这条批注，保留划线？"
				: mark.highlighted === false
					? "删除这条批注？"
					: "删除这条划线和批注？";
			if (!window.confirm(prompt)) return;
		}
		void applyChange(mark, keepLine ? { ...mark, note: "" } : null);
	}
	// The toolbar and the list operate on the same stored mark. Removing the
	// last visible part removes the record, never an unrelated annotation.
	function markActions(
		container: HTMLElement,
		mark: ReaderMark,
		stored: boolean,
	) {
		const line = part(container, "[data-highlight]");
		const clear = part(container, "[data-clear-note]");
		const erase = part(container, "[data-delete]");
		const highlighted = mark.highlighted !== false;
		line.textContent = !stored ? "划线" : highlighted ? "取消划线" : "恢复划线";
		line.onclick = () => {
			if (!stored) return void applyChange(null, mark);
			if (!mark.note) return remove(mark);
			void applyChange(mark, { ...mark, highlighted: !highlighted });
		};
		clear.hidden = !mark.note;
		clear.title = highlighted ? "删除批注，保留划线" : "删除批注";
		clear.onclick = () => remove(mark, highlighted);
		erase.hidden = !mark.note || !highlighted;
		erase.onclick = () => remove(mark);
	}
	function selectRange(range: Range) {
		const selected = window.getSelection();
		selected?.removeAllRanges();
		selected?.addRange(range);
	}
	function locate(range: Range) {
		dialog.close();
		(range.startContainer.parentElement as HTMLElement)?.scrollIntoView({
			block: "center",
			behavior: "instant",
		});
		selectRange(range);
		preserveProgress();
	}
	function displayList() {
		editing = null;
		form.hidden = true;
		list.hidden = false;
		message.textContent = marks ? "" : unavailable;
		list.replaceChildren();
		if (marks?.length === 0)
			list.textContent =
				"在正文中选中文字，即可划线或写批注。选中后也可按 Alt + M 写批注。";
		marks?.forEach((mark, index) => {
			const item = part(template.content, "section").cloneNode(
				true,
			) as HTMLElement;
			part(item, "blockquote").textContent = mark.quote;
			part(item, "p").textContent = mark.note;
			const go = part<HTMLButtonElement>(item, "[data-locate]");
			const range = ranges[index];
			if (range) go.onclick = () => locate(range);
			else {
				go.disabled = true;
				go.textContent = "原文已变动";
			}
			part<HTMLButtonElement>(item, "[data-edit]").onclick = () => edit(mark);
			markActions(item, mark, true);
			list.append(item);
		});
		openDialog();
	}
	function showSelection(range: Range) {
		const prefix = new Range();
		prefix.selectNodeContents(body);
		prefix.setEnd(range.startContainer, range.startOffset);
		const start = prefix.toString().length;
		const quote = range.toString();
		// A quote may have moved after a revision. Use its resolved position too.
		const stored = marks?.find(
			(m, i) =>
				m.quote === quote &&
				(m.start === start ||
					ranges[i]?.compareBoundaryPoints(Range.START_TO_START, range) === 0),
		);
		selection = { range, mark: stored ?? { start, quote, note: "" } };
		markActions(popup, selection.mark, !!stored);
		annotate.textContent = stored?.note ? "编辑批注" : "写批注";
		position();
	}
	function position() {
		if (!selection) return;
		const rect = selection.range.getBoundingClientRect();
		popup.hidden = rect.bottom <= 0 || rect.top >= innerHeight;
		if (popup.hidden) return;
		const x = rect.left + (rect.width - popup.offsetWidth) / 2;
		const y = rect.top - popup.offsetHeight - 8;
		popup.style.left = `${Math.max(8, Math.min(innerWidth - popup.offsetWidth - 8, x))}px`;
		popup.style.top =
			(y > 8
				? y
				: Math.min(innerHeight - popup.offsetHeight - 8, rect.bottom + 8)) +
			"px";
	}
	// CSS highlights don't create DOM elements. Hit-test the rendered lines only,
	// so a click in the empty space at the end of a paragraph does nothing.
	body.addEventListener(
		"click",
		(e) => {
			if (
				!window.getSelection()?.isCollapsed ||
				!(e.target instanceof Element) ||
				e.target.closest("a, button, input, textarea, .katex")
			)
				return;
			const hit = ranges.find(
				(range, i) =>
					marks?.[i].highlighted !== false &&
					range &&
					[...range.getClientRects()].some(
						(r) =>
							e.clientX >= r.left &&
							e.clientX <= r.right &&
							e.clientY >= r.top &&
							e.clientY <= r.bottom,
					),
			);
			if (hit) selectRange(hit);
		},
		{ signal },
	);
	document.addEventListener(
		"selectionchange",
		() => {
			if (dialog.open || popup.contains(document.activeElement)) return;
			const s = window.getSelection();
			if (
				!s?.rangeCount ||
				s.isCollapsed ||
				!body.contains(s.anchorNode) ||
				!body.contains(s.focusNode) ||
				!s.toString().trim()
			)
				return hideSelection();
			showSelection(s.getRangeAt(0).cloneRange());
		},
		{ signal },
	);
	popup.addEventListener("mousedown", (e) => e.preventDefault(), { signal });
	annotate.addEventListener(
		"click",
		() => {
			if (selection) edit(selection.mark);
		},
		{ signal },
	);
	const makeCard = part<HTMLButtonElement>(popup, "[data-make-card]");
	makeCard.addEventListener(
		"click",
		async () => {
			if (!selection) return;
			const { start, quote } = selection.mark;
			dismissSelection();
			// Keep the editor and its styles off the initial article load.
			const [{ mount, unmount }, { default: Editor }] = await Promise.all([
				import("svelte"),
				import("../components/knowledge/ReviewCardEditor.svelte"),
			]);
			if (signal.aborted) return;
			function close() {
				signal.removeEventListener("abort", close);
				void unmount(editor);
			}
			const editor = mount(Editor, {
				target: root,
				props: {
					source: { slug, anchor: { start, quote } },
					titles: new Map([[slug, title]]),
					onClose: close,
				},
			});
			signal.addEventListener("abort", close, { once: true });
		},
		{ signal },
	);
	part(popup, "[data-dismiss-selection]").addEventListener(
		"click",
		dismissSelection,
		{ signal },
	);
	notes.addEventListener("click", displayList, { signal });
	dialog.addEventListener(
		"close",
		() => {
			editing = null;
		},
		{ signal },
	);
	part(form, "[data-use-current]").addEventListener("click", displayList, {
		signal,
	});
	form.addEventListener(
		"submit",
		(e) => {
			e.preventDefault();
			if (!editing) return;
			const note = field.value.trim();
			const { value, original } = editing;
			if (
				original?.note &&
				!note &&
				!window.confirm(
					value.highlighted === false
						? "删除这条批注？"
						: "删除批注，保留划线？",
				)
			)
				return;
			const next =
				!note && value.highlighted === false ? null : { ...value, note };
			if (original || next) void applyChange(original, next);
			else dialog.close();
		},
		{ signal },
	);
	form
		.querySelector("[data-cancel]")
		?.addEventListener("click", cancelEdit, { signal });
	dialog.addEventListener(
		"cancel",
		(e) => {
			if (!form.hidden) {
				e.preventDefault();
				cancelEdit();
			}
		},
		{ signal },
	);
	dialog
		.querySelector("[data-close]")
		?.addEventListener("click", () => dialog.close(), { signal });
	window.addEventListener(
		"keydown",
		(e) => {
			if (!selection) return;
			if (e.key === "Escape") {
				e.preventDefault();
				e.stopPropagation();
				dismissSelection();
			}
			if (e.altKey && e.code === "KeyM") {
				e.preventDefault();
				edit(selection.mark);
			}
		},
		{ signal, capture: true },
	);
	window.addEventListener("scroll", position, { signal, passive: true });
	window.addEventListener("resize", position, { signal });
	window.addEventListener(
		"storage",
		(e) => {
			if (e.key === marksKey(slug) || e.key === null) {
				if (selection) dismissSelection();
				marks = readMarks(slug);
				paint();
				if (dialog.open && !editing) displayList();
			}
		},
		{ signal },
	);
	signal.addEventListener(
		"abort",
		() => CSS.highlights?.delete("reader-marks"),
		{ once: true },
	);
	paint();
	// Only offsets or a random card id travel in the fragment. Never private text.
	const cardTarget = location.hash.match(/^#review-([a-z0-9-]+)$/);
	if (cardTarget) {
		void import("./review-cards").then(({ readCards }) => {
			if (signal.aborted) return;
			const card = readCards()?.find(
				(c) => c.id === cardTarget[1] && c.slug === slug,
			);
			const range =
				card?.anchor && findRange(body, body.textContent, card.anchor);
			if (range) locate(range);
			else
				part(root, ".reader-error").textContent =
					"找不到这张卡片的原句，卡片或原文可能已变动。";
		});
	}
	const target = location.hash.match(/^#annotation-(\d+)-(\d+)$/);
	if (target) {
		requestAnimationFrame(() => {
			if (signal.aborted) return;
			const matches =
				marks?.filter(
					(m) =>
						m.start === Number(target[1]) &&
						m.quote.length === Number(target[2]),
				) ?? [];
			const range =
				matches.length === 1 && marks
					? ranges[marks.indexOf(matches[0])]
					: null;
			if (range) locate(range);
			else {
				displayList();
				if (marks)
					message.textContent =
						matches.length > 1
							? "此处有多条记录，请在列表中选择原句。"
							: "这条记录已删除或原文已变动，无法定位。";
			}
		});
	}
}
