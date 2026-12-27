import assert from "node:assert/strict";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { expressiveCodeConfig } from "../../src/config";
import { setTheme } from "../../src/utils/setting-utils";
import { themeBootScript } from "../../src/utils/theme";

function documentRoot() {
	return {
		classList: {
			dark: false,
			contains(name: string) {
				assert.equal(name, "dark");
				return this.dark;
			},
			toggle(name: string, on: boolean) {
				assert.equal(name, "dark");
				this.dark = on;
			},
		},
		dataset: { theme: "" },
	};
}

test("the standalone prepaint script resolves saved, default and system themes", () => {
	for (const [stored, defaultMode, systemDark, dark] of [
		["light", "dark", true, false],
		["dark", "light", false, true],
		["system", "dark", false, false],
		[null, "system", true, true],
		[null, "dark", false, true],
		["invalid", "light", true, false],
	] as const) {
		const root = documentRoot();
		const dataset = { defaultMode, darkTheme: "night", lightTheme: "day" };
		runInNewContext(themeBootScript(), {
			document: { documentElement: root, currentScript: { dataset } },
			localStorage: { getItem: () => stored },
			window: { matchMedia: () => ({ matches: systemDark }) },
		});
		assert.equal(root.classList.dark, dark);
		assert.equal(root.dataset.theme, dark ? "night" : "day");
	}
});

test("switching away from system mode detaches the original media query", (t) => {
	const queries: EventTarget[] = [];
	const root = documentRoot();
	const globals = {
		document: { documentElement: root },
		localStorage: { setItem() {} },
		window: Object.assign(new EventTarget(), {
			matchMedia() {
				// Browsers return a distinct MediaQueryList on every call.
				const list = Object.assign(new EventTarget(), { matches: false });
				queries.push(list);
				return list;
			},
		}),
	};
	for (const [key, value] of Object.entries(globals)) {
		const original = Object.getOwnPropertyDescriptor(globalThis, key);
		Object.defineProperty(globalThis, key, { value, configurable: true });
		t.after(() => {
			if (original) Object.defineProperty(globalThis, key, original);
			else Reflect.deleteProperty(globalThis, key);
		});
	}
	const systemDarkens = () => {
		for (const query of queries) {
			query.dispatchEvent(
				Object.assign(new Event("change"), { matches: true }),
			);
		}
	};
	setTheme("system");
	systemDarkens();
	assert.equal(root.classList.dark, true);
	assert.equal(root.dataset.theme, expressiveCodeConfig.darkTheme);
	setTheme("light");
	systemDarkens();
	assert.equal(root.classList.dark, false);
	assert.equal(root.dataset.theme, expressiveCodeConfig.lightTheme);
});
