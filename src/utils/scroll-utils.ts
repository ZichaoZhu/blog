const floatingControls = document.querySelector(".floating-controls-container");
const backToTop = document.getElementById("back-to-top-btn");
const readingBar = document.getElementById("reading-progress");
let previous = 0;

export function scrollFunction(): void {
	const top = window.scrollY;
	const height = document.documentElement.scrollHeight - window.innerHeight;
	if (previous !== top)
		floatingControls?.classList.toggle(
			"scrolling-up",
			top < previous && top > 0,
		);
	previous = top;
	backToTop?.classList.toggle("hide", top < 400);
	if (readingBar) {
		const progress = height > 0 ? Math.min(1, Math.max(0, top / height)) : 0;
		readingBar.style.transform = `scaleX(${progress})`;
	}
}

export function initScroll(): void {
	let pending = false;
	const refresh = () => {
		if (pending) return;
		pending = true;
		requestAnimationFrame(() => {
			pending = false;
			scrollFunction();
		});
	};
	window.addEventListener("scroll", refresh, { passive: true });
	window.addEventListener("resize", refresh);
	new ResizeObserver(refresh).observe(document.body);
	scrollFunction();
}
