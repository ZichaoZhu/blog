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
