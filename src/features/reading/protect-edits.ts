// The site replaces page content in place, so an internal link may never fire beforeunload.
export function protectEdits(changed: () => boolean): () => void {
	function leaving(e: BeforeUnloadEvent) {
		if (changed()) e.preventDefault();
	}
	function follow(e: MouseEvent) {
		if (
			e.defaultPrevented ||
			e.button !== 0 ||
			e.metaKey ||
			e.ctrlKey ||
			e.altKey ||
			e.shiftKey ||
			!changed()
		)
			return;
		const a = e.target instanceof Element ? e.target.closest("a[href]") : null;
		if (
			!(a instanceof HTMLAnchorElement) ||
			a.download ||
			a.target === "_blank" ||
			a.origin !== location.origin ||
			a.pathname + a.search === location.pathname + location.search
		)
			return;
		if (!confirm("还有未保存的修改。放弃修改并离开？")) {
			e.preventDefault();
			e.stopImmediatePropagation();
		}
	}
	window.addEventListener("beforeunload", leaving);
	window.addEventListener("click", follow, true);
	return () => {
		window.removeEventListener("beforeunload", leaving);
		window.removeEventListener("click", follow, true);
	};
}
