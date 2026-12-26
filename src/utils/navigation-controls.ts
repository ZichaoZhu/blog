import { readEffectsState } from "./effects-state";

// Navigation and its media controls live outside the Swup containers.
export function initNavigationControls(): void {
	const menu = document.querySelector<HTMLDetailsElement>("#nav-menu-panel")!;
	const menuSwitch = document.getElementById("nav-menu-switch")!;
	function closeMenu() {
		menu.open = false;
	}
	document.addEventListener("click", (e) => {
		if (
			e.target instanceof Element &&
			(!menu.contains(e.target) || e.target.closest("a"))
		)
			closeMenu();
	});
	document.addEventListener("keydown", (e) => {
		if (e.key === "Escape" && menu.open) {
			closeMenu();
			menuSwitch.focus();
		}
	});
	menu.addEventListener("focusout", (e) => {
		if (e.relatedTarget instanceof Node && !menu.contains(e.relatedTarget))
			closeMenu();
	});
	window.matchMedia("(max-width:960px)").addEventListener("change", closeMenu);
	window.addEventListener("firefly:page-view", () => {
		closeMenu();
		const section = document.getElementById("swup-container")?.dataset.section;
		for (const link of document.querySelectorAll<HTMLElement>(
			"[data-section-link]",
		)) {
			if (link.dataset.sectionLink === section)
				link.setAttribute("aria-current", "page");
			else link.removeAttribute("aria-current");
		}
	});
	for (const trigger of document.querySelectorAll<HTMLButtonElement>(
		"#music-player-switch, #mobile-music-switch, #scheme-switch",
	)) {
		trigger.addEventListener("click", () => {
			const panel = document.getElementById(
				trigger.getAttribute("aria-controls")!,
			)!;
			panel.classList.toggle("float-panel-closed");
			if (trigger.id === "mobile-music-switch") {
				closeMenu();
				queueMicrotask(() =>
					panel.querySelector<HTMLButtonElement>(".btn-play")?.focus(),
				);
			}
		});
	}
	const buttons = document.querySelectorAll<HTMLButtonElement>(
		"[data-effects-toggle]",
	);
	function sync(): void {
		const state = readEffectsState();
		document.documentElement.dataset.fireflyEffects = state.enabled
			? "on"
			: "off";
		const label = state.enabled ? "暂停动态" : "启用动态";
		for (const button of buttons) {
			button.setAttribute("aria-label", label + "效果");
			button.setAttribute("aria-pressed", String(!state.enabled));
			button.title = label;
			button.querySelector("span")!.textContent = label;
		}
		window.dispatchEvent(
			new CustomEvent("firefly:effects-change", { detail: state }),
		);
	}
	for (const button of buttons)
		button.addEventListener("click", () => {
			localStorage.setItem(
				"firefly-effects",
				readEffectsState().enabled ? "off" : "on",
			);
			sync();
		});
	matchMedia("(prefers-reduced-motion: reduce)").addEventListener(
		"change",
		sync,
	);
	document.addEventListener("visibilitychange", sync);
	window.addEventListener("storage", sync);
	sync();
}
