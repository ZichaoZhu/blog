import { expect, type Page, test } from "@playwright/test";

const article = "/notes/mcp/";
const image = (page: Page) =>
	page.locator('.note-body a[data-fancybox="article"] img').first();

async function openArticle(page: Page) {
	const problems: string[] = [];
	page.on("console", (message) => {
		if (message.text().includes("[swup]")) problems.push(message.text());
	});
	page.on("pageerror", (error) => problems.push(error.message));
	await page.goto(article);
	await page.waitForFunction(() => !!window.swup?.hooks);
	await image(page).scrollIntoViewIfNeeded();
	return problems;
}

test("an article image opens in place and Back restores the same reading position", async ({
	page,
}) => {
	const problems = await openArticle(page);
	const picture = image(page);
	const position = await page.evaluate(() => scrollY);
	const overlay = page.locator(".fancybox__container");
	await picture.click();
	await expect(overlay).toBeVisible();
	await expect(page).toHaveURL(/\/notes\/mcp\/#article-1$/);
	await page.goBack();
	await expect(overlay).toHaveCount(0);
	await expect(page).toHaveURL(article);
	await expect(picture).toBeInViewport();
	await expect
		.poll(() => page.evaluate(() => scrollY))
		.toBeCloseTo(position, 0);
	expect(problems).toEqual([]);
});

test("without the lightbox Swup leaves the original image and Back to the browser", async ({
	page,
}) => {
	await page.route("**/_astro/FancyboxManager.*.js", (route) => route.abort());
	const problems = await openArticle(page);
	const picture = image(page);
	const original = await picture.getAttribute("data-original-url");
	expect(original).toMatch(/^\/images\/original\//);
	const response = page.waitForResponse(
		(r) =>
			r.request().isNavigationRequest() &&
			new URL(r.url()).pathname === original,
	);
	await picture.click();
	expect((await response).headers()["content-type"]).toContain("image/png");
	await expect(page).toHaveURL((url) => url.pathname === original);
	await page.goBack();
	await expect(page).toHaveURL(article);
	await expect(picture).toBeInViewport();
	expect(problems).toEqual([]);
});
