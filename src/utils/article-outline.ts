// Native fragment links and details still work without JavaScript.
class ArticleOutline extends HTMLElement {
	private frame = 0;
	private positions: { link: HTMLAnchorElement; heading: HTMLElement }[] = [];
	private observer = new ResizeObserver(() => this.schedule());
	private current?: HTMLAnchorElement;

	connectedCallback(): void {
		if (this.closest("details")) {
			this.addEventListener("click", this.collapse);
			return;
		}
		this.positions = Array.from(
			this.querySelectorAll<HTMLAnchorElement>("a"),
		).flatMap((link) => {
			const heading = document.getElementById(link.dataset.headingId as string);
			return heading ? [{ link, heading }] : [];
		});
		const article = document.querySelector(".reading-article");
		if (article) this.observer.observe(article);
		window.addEventListener("scroll", this.schedule, { passive: true });
		this.schedule();
	}

	disconnectedCallback(): void {
		this.removeEventListener("click", this.collapse);
		this.observer.disconnect();
		window.removeEventListener("scroll", this.schedule);
		cancelAnimationFrame(this.frame);
		this.frame = 0;
	}

	private collapse = (event: MouseEvent) => {
		const menu = this.closest("details");
		if (
			menu &&
			event.target instanceof Element &&
			event.target.closest("a") &&
			!event.ctrlKey &&
			!event.metaKey
		)
			menu.open = false;
	};

	private schedule = () => {
		if (this.frame) return;
		this.frame = requestAnimationFrame(() => {
			this.frame = 0;
			if (!this.clientHeight || !this.positions.length) return;
			const threshold =
				(document.querySelector("#navbar")?.getBoundingClientRect().bottom ??
					0) + 36;
			let active = this.positions[0].link;
			for (const { link, heading } of this.positions) {
				if (heading.getBoundingClientRect().top > threshold) break;
				active = link;
			}
			if (active === this.current) return;
			this.current?.removeAttribute("aria-current");
			active.setAttribute("aria-current", "location");
			this.current = active;
			const rect = active.getBoundingClientRect();
			const viewport = this.getBoundingClientRect();
			if (rect.bottom > viewport.bottom || rect.top < viewport.top)
				this.scrollTop += rect.top - viewport.top - this.clientHeight / 3;
		});
	};
}
customElements.define("article-outline", ArticleOutline);
