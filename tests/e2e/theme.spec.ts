import { expect, type Page, test } from "@playwright/test";

const article = "/notes/reinforcement-learning-lec1-basic-concepts/";

async function expectPalette(page: Page, dark = false) {
	const colors = await page.evaluate(() => {
		const style = getComputedStyle(document.documentElement);
		return {
			page: style.backgroundColor,
			text: getComputedStyle(document.body).color,
			link: getComputedStyle(
				document.querySelector('.nav-links a[aria-current="page"]') as Element,
			).color,
			progress: getComputedStyle(
				document.querySelector("#reading-progress") as Element,
			).backgroundColor,
			marker: getComputedStyle(
				document.querySelector(".note-body li") as Element,
				"::marker",
			).color,
			violet: style.getPropertyValue("--blue").trim(),
			pink: style.getPropertyValue("--accent").trim(),
		};
	});
	const violet = dark ? "rgb(209, 180, 255)" : "rgb(113, 70, 178)";
	const pink = dark ? "rgb(250, 149, 187)" : "rgb(244, 134, 180)";
	expect(colors.violet).toBe(dark ? "#d1b4ff" : "#7146b2");
	expect(colors.pink).toBe(dark ? "#fa95bb" : "#f486b4");
	expect(colors.page).toBe(dark ? "rgb(32, 28, 37)" : "rgb(255, 254, 254)");
	expect(colors.text).toBe(dark ? "rgb(247, 243, 251)" : "rgb(40, 38, 49)");
	expect(colors.link).toBe(violet);
	expect(colors.marker).toBe(violet);
	expect(colors.progress).toBe(pink);
}

for (const mode of ["light", "dark"]) {
	test(`violet navigation and pink reading progress in ${mode} mode`, async ({
		page,
	}) => {
		await page.addInitScript(
			(value) => localStorage.setItem("theme", value),
			mode,
		);
		await page.goto(article);
		await expectPalette(page, mode === "dark");
	});
}
test("disabled color picker cannot restore a saved green palette", async ({
	page,
}) => {
	await page.addInitScript(() => localStorage.setItem("hue", "165"));
	await page.goto(article);
	await expectPalette(page);
});

test("violet reading palette is available without JavaScript", async ({
	browser,
}) => {
	const context = await browser.newContext({ javaScriptEnabled: false });
	try {
		const page = await context.newPage();
		await page.goto(article);
		await expectPalette(page);
	} finally {
		await context.close();
	}
});

test("system theme tracks the OS until a manual choice, including after navigation", async ({
	page,
}) => {
	await page.emulateMedia({ colorScheme: "dark" });
	await page.addInitScript(() => localStorage.setItem("theme", "system"));
	await page.goto(article);
	const root = page.locator("html");
	await expect(root).toHaveClass(/\bdark\b/);
	const codeDark = await root.getAttribute("data-theme");
	await page.waitForFunction(
		() =>
			!document
				.querySelector("#scheme-switch")
				?.closest("astro-island")
				?.hasAttribute("ssr"),
	);
	await page.emulateMedia({ colorScheme: "light" });
	await expect(root).not.toHaveClass(/\bdark\b/);
	const codeLight = await root.getAttribute("data-theme");
	expect(codeLight).not.toBe(codeDark);
	await page.locator("#scheme-switch").click();
	await page.getByRole("menuitem", { name: "亮色" }).click();
	await page.emulateMedia({ colorScheme: "dark" });
	// Let the media query change reach any stale listeners before navigation.
	await page.evaluate(
		() =>
			new Promise<void>((resolve) =>
				requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
			),
	);
	await expect(root).not.toHaveClass(/\bdark\b/);
	await page.locator('#navbar .nav-links a[href="/courses/"]').click();
	await expect(page.locator("main h1")).toHaveText("课程");
	await expect(root).not.toHaveClass(/\bdark\b/);
	expect(await root.getAttribute("data-theme")).toBe(codeLight);
	await expect(page.locator("#theme-mode-panel .current-theme-btn")).toHaveText(
		"亮色",
	);
});
