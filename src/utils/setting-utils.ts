import { DEFAULT_THEME, SYSTEM_MODE } from "@constants/constants";
import type { LIGHT_DARK_MODE } from "@/types/config";
import { expressiveCodeConfig, siteConfig } from "../config";
import { applyTheme, readTheme } from "./theme";

export function getStoredTheme(): LIGHT_DARK_MODE {
	return readTheme(siteConfig.themeColor.defaultMode ?? DEFAULT_THEME);
}

let stopSystemTheme: (() => void) | undefined;

function syncTheme(mode: LIGHT_DARK_MODE): void {
	stopSystemTheme?.();
	stopSystemTheme = undefined;
	if (mode !== SYSTEM_MODE) {
		applyTheme(mode, expressiveCodeConfig);
		return;
	}

	// Each matchMedia call returns a new object. Unsubscribe from this exact one.
	const query = window.matchMedia("(prefers-color-scheme: dark)");
	const update = ({ matches }: MediaQueryListEvent | MediaQueryList) => {
		if (applyTheme(mode, expressiveCodeConfig, matches)) {
			window.dispatchEvent(new CustomEvent("theme-change"));
		}
	};
	update(query);
	if (query.addEventListener) {
		query.addEventListener("change", update);
		stopSystemTheme = () => query.removeEventListener("change", update);
	} else {
		query.addListener(update);
		stopSystemTheme = () => query.removeListener(update);
	}
}

export function setTheme(mode: LIGHT_DARK_MODE): void {
	if (typeof localStorage === "undefined") return;
	localStorage.setItem("theme", mode);
	syncTheme(mode);
}

export function initThemeListener(): void {
	if (typeof window !== "undefined") syncTheme(getStoredTheme());
}
