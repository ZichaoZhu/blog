import { expect, type Page, test } from "@playwright/test";

const article = "/notes/mcp/";
const image = (page: Page) =>
	page.locator('.note-body a[data-fancybox="article"] img').first();

function listenForProblems(page: Page) {
	const problems: string[] = [];
	page.on("console", (message) => {
		if (message.text().includes("[swup]")) problems.push(message.text());
	});
	page.on("pageerror", (error) => problems.push(error.message));
	return problems;
}

async function openArticle(page: Page) {
	const problems = listenForProblems(page);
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
	await waitForLightbox(page);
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

test("revisiting an article preserves the lightbox history entry on every visit", async ({
	page,
}) => {
	const problems = listenForProblems(page);
	await page.goto("/research/logs/");
	const ready = () =>
		page.waitForFunction(() => !!window.swup?.hooks && !window.swup.navigating);
	const link = page.locator('.post-card-title[href="/notes/mcp/"]');
	await ready();
	for (let i = 0; i < 3; i++) {
		await link.click();
		const pic = image(page);
		await expect(pic).toBeVisible();
		await ready();
		await pic.scrollIntoViewIfNeeded();
		await waitForLightbox(page);
		const position = await page.evaluate(() => scrollY);
		await pic.click();
		await expect(page.locator(".fancybox__container")).toBeVisible();
		await expect(page).toHaveURL(/#article-1$/);
		await page.goBack();
		await expect(page.locator(".fancybox__container")).toHaveCount(0);
		await expect
			.poll(() => page.evaluate(() => scrollY))
			.toBeCloseTo(position, 0);
		await page.goBack();
		await expect(link).toBeVisible();
		await ready();
	}
	expect(problems).toEqual([]);
});

async function waitForLightbox(page: Page) {
	await page.waitForFunction(() =>
		Array.from(document.styleSheets).some((s) => s.href?.includes("fancybox")),
	);
}

test("an image in an author's link goes to the authored destination", async ({
	page,
}) => {
	await openArticle(page);
	await waitForLightbox(page);
	await page
		.locator('.note-body a[data-fancybox="article"]')
		.first()
		.evaluate((link: HTMLAnchorElement) => {
			link.id = "author-link";
			link.setAttribute("data-no-swup", "");
			link.removeAttribute("data-fancybox");
			link.href = "/courses/";
		});
	await page.locator("#author-link img").click();
	await expect(page).toHaveURL("/courses/");
	await expect(page.locator(".fancybox__container")).toHaveCount(0);
});
