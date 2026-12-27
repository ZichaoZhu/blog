import type { LIGHT_DARK_MODE } from "../types/config";
import type { ExpressiveCodeConfig } from "../types/expressiveCodeConfig";

// Both functions run inline before first paint. Keep them free of module references.
export function readTheme(defaultMode: LIGHT_DARK_MODE): LIGHT_DARK_MODE {
	if (typeof localStorage === "undefined") return defaultMode;
	const mode = localStorage.getItem("theme");
	return mode === "light" || mode === "dark" || mode === "system"
		? mode
		: defaultMode;
}

export function applyTheme(
	mode: LIGHT_DARK_MODE,
	colors: Pick<ExpressiveCodeConfig, "lightTheme" | "darkTheme">,
	systemDark?: boolean,
): boolean {
	const dark =
		mode === "dark" ||
		(mode === "system" &&
			(systemDark ??
				window.matchMedia("(prefers-color-scheme: dark)").matches));
	const root = document.documentElement;
	const changed = root.classList.contains("dark") !== dark;
	if (changed) root.classList.toggle("dark", dark);
	const codeTheme = dark ? colors.darkTheme : colors.lightTheme;
	if (root.dataset.theme !== codeTheme) root.dataset.theme = codeTheme;
	return changed;
}

// Only source code is inlined. Astro escapes the theme names as data attributes.
export function themeBootScript(): string {
	return `(${applyTheme})((${readTheme})(document.currentScript.dataset.defaultMode), document.currentScript.dataset)`;
}
