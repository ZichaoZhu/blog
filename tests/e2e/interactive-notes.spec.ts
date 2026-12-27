import { expect, test } from "@playwright/test";
import { lessons } from "../../src/data/interactive-lessons";
import { hiragana, katakana, romaji } from "../../src/data/kana";

const [temperature, grid, gradient, convolution, attention, kana] = lessons;
const url = (lesson: (typeof lessons)[number]) =>
	`/notes/${lesson.slug}/#${lesson.anchor}`;
const panel = ".note-body [data-lesson]";

test("the index deep-links into the chapter; slider changes do not move annotation offsets", async ({
	page,
}) => {
	await page.goto("/interactive/");
	await expect(page.locator(".lessons a")).toHaveCount(lessons.length);
	await page.waitForFunction(() => !!window.swup);
	await page.getByRole("link", { name: new RegExp(temperature.title) }).click();
	const demo = page.locator(panel);
	await expect(demo).toBeInViewport();
	const body = page.locator(".note-body");
	const before = await body.textContent();
	expect(before).not.toContain(await demo.getByRole("status").innerText());
	const slider = demo.getByRole("slider", { name: "温度 T" });
	await expect(slider).toHaveValue("1");
	const distribution = demo.locator(".bar b");
	await expect(distribution).toHaveText(["80.00%", "19.00%", "1.00%"]);
	await slider.press("Home");
	await expect(slider).toHaveValue("0.5");
	await expect(distribution).toHaveText(["94.65%", "5.34%", "0.01%"]);
	await slider.press("End");
	await expect(slider).toHaveValue("10");
	await expect(distribution).toHaveText(["39.82%", "34.49%", "25.69%"]);
	expect(await body.textContent()).toBe(before);
	await demo.getByRole("button", { name: "重置" }).click();
	await expect(slider).toHaveValue("1");
	await page.goBack();
	await expect(page.locator(".lessons")).toBeVisible();
	await page.getByRole("link", { name: new RegExp(attention.title) }).click();
	await demo.getByRole("slider").press("End");
	await expect(demo.getByRole("status")).toContainText("3.888");
	await expect(page.locator("[data-lesson-jump]")).toBeVisible();
	await page.emulateMedia({ media: "print" });
	await expect(page.locator("[data-lesson-jump]")).toBeHidden();
	await expect(demo).toBeHidden();
});

test("step controls, kernel position and kana round are usable on small screens", async ({
	page,
}) => {
	await page.setViewportSize({ width: 320, height: 850 });
	await page.addInitScript(() => localStorage.setItem("theme", "dark"));
	const demo = page.locator(panel);
	const next = demo.locator("[data-next]");
	const status = demo.getByRole("status");
	for (const lesson of [grid, gradient, convolution, kana]) {
		await page.goto(url(lesson));
		await expect(demo).toBeVisible();
		if (lesson === grid) {
			for (let i = 0; i < 4; i++) await next.click();
			await expect(next).toBeDisabled();
			await expect(status).toContainText("0.729");
			await demo.locator("[data-back]").click();
			await expect(status).toContainText("0.000");
		}
		if (lesson === gradient) {
			await next.click();
			await expect(status).toContainText("x = 1.500");
			await demo.getByRole("slider").press("End");
			await expect(status).toContainText("发散");
		}
		if (lesson === convolution) {
			await demo.getByRole("button", { name: "水平边缘" }).click();
			await demo.locator(".result button").last().click();
			await expect(status).toContainText("= -3");
			await expect(demo.locator(".pixels .selected")).toHaveCount(9);
		}
		if (lesson === kana) {
			const symbol = demo.locator(".kana");
			const i = hiragana.indexOf(await symbol.innerText());
			await demo.getByRole("button", { name: "片假名" }).click();
			await expect(symbol).toHaveText(katakana[i]);
			await expect(status).toContainText(katakana[i]);
			await demo.getByRole("button", { name: romaji[i], exact: true }).click();
			await expect(status).toContainText("答对了");
			await next.click();
			await expect(symbol).not.toHaveText(katakana[i]);
		}
		expect(
			await demo.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
		).toBe(true);
	}
});

test("ordinary notes skip the widget and no-JS links still target the original prose", async ({
	page,
	browser,
}) => {
	await page.goto("/notes/japanese-lec2-pitch-accent/");
	await expect(page.locator("note-experiment,[data-lesson-jump]")).toHaveCount(
		0,
	);
	expect(
		await page.evaluate(() => Boolean(customElements.get("note-experiment"))),
	).toBe(false);
	const plain = await browser.newPage({ javaScriptEnabled: false });
	await plain.goto("/interactive/");
	await plain.locator(".lessons a").first().click();
	await expect(plain.locator(`#${temperature.anchor}`)).toBeInViewport();
	await expect(plain.locator(".note-body")).toContainText("温度怎样改变软标签");
	await expect(plain.locator("[data-lesson-jump]")).toBeHidden();
	await expect(plain.locator(panel)).toHaveCount(0);
	await plain.close();
});
