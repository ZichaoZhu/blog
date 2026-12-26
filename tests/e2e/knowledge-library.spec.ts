import { expect, test } from "@playwright/test";

test("home filters keep personal records on this browser", async ({ page }) => {
	await page.goto("/");
	const home = page.locator("home-reading");
	await home.getByRole("button", { name: "研究", exact: true }).click();
	const first = home.locator('.post-card-title[href="/notes/mcp/"]');
	await expect(first).toBeVisible();
	await first.click();
	await page.locator("reading-tools [data-bookmark]").click();
	await page.goto("/");
	await home.getByRole("button", { name: "收藏", exact: true }).click();
	await expect(home.locator(".personal a")).toHaveText("MCP");
	await home.getByRole("button", { name: "取消收藏 MCP" }).click();
	await expect(home.locator(".personal a")).toHaveCount(0);
	await home.getByRole("button", { name: "最近阅读" }).click();
	await expect(home.locator(".personal a")).toHaveText("MCP");
	await home.getByRole("button", { name: "全部", exact: true }).click();
	await expect(home.locator(".post-card-title")).toHaveCount(8);
});
test("authored reading routes and real linked notes are navigable independently", async ({
	page,
}) => {
	await page.goto("/paths/");
	await expect(page.locator("main .route")).toHaveCount(5);
	await page.locator("citation-map select").selectOption("rl-vlm-f-reading");
	const current = page.locator("citation-map .graph:visible");
	await expect(current.locator(".center")).toHaveAttribute(
		"href",
		"/notes/rl-vlm-f-reading/",
	);
	await current.locator('[href="/notes/vlm-pbrs-reading/"]').click();
	const link = page.locator('.note-body a[href="/notes/rl-vlm-f-reading/"]');
	await expect(link.first()).toBeVisible();
	await link.first().click();
	await expect(page.locator(".learn-more")).toContainText("引用了本文");
	await expect(
		page.locator('.learn-more a[href="/paths/#rewards"]'),
	).toBeVisible();
	await page.getByRole("link", { name: /查看本文引用图谱/ }).click();
	await expect(page.locator("citation-map select")).toHaveValue(
		"rl-vlm-f-reading",
	);
});
test("first in-site visit activates the citation map and research filters", async ({
	page,
}) => {
	await page.goto("/notes/rl-vlm-f-reading/");
	await page.waitForFunction(() => Boolean(window.swup));
	await page.getByRole("link", { name: /查看本文引用图谱/ }).click();
	const select = page.locator("citation-map select");
	await expect(select).toBeVisible();
	await expect(select).toHaveValue("rl-vlm-f-reading");
	await page.locator('#navbar .nav-links a[href="/research/"]').click();
	await page.getByRole("button", { name: "文献调研" }).click();
	await expect(page.locator("research-board li:visible")).toHaveCount(1);
});
test("full navigation back restores the applied query rather than an unsent edit", async ({
	page,
}) => {
	await page.goto("/search/?q=Bellman&type=course");
	await expect(page.locator("[data-search-result]").first()).toBeVisible();
	const keyword = page.getByLabel("关键词");
	await keyword.fill("abandoned-edit");
	await page.goto("/search/?type=paper");
	await page.goBack();
	await expect(page.locator("[data-search-result]").first()).toBeVisible();
	await expect(keyword).toHaveValue("Bellman");
});
test("research filters, study metadata and reading status work on narrow screens", async ({
	page,
}) => {
	await page.setViewportSize({ width: 360, height: 780 });
	await page.goto("/research/");
	await page.getByRole("button", { name: "文献调研" }).click();
	await expect(page.locator("research-board li:visible")).toHaveCount(1);
	await page.locator("research-board li:visible a").click();
	await expect(page.locator('dl[aria-label="研究信息"]')).toContainText(
		"文献调研",
	);
	await page.goto("/search/?type=paper&status=tree");
	await expect(page.locator("[data-search-result]")).toHaveCount(6);
	expect(
		await page.evaluate(() => document.documentElement.scrollWidth),
	).toBeLessThanOrEqual(360);
});
test("the reading routes also work without script", async ({
	browser,
	baseURL,
}) => {
	const page = await browser.newPage({ javaScriptEnabled: false, baseURL });
	await page.goto("/paths/");
	await expect(page.locator("#rewards ol li")).toHaveCount(4);
	await page.locator("#rewards li a").last().click();
	await expect(page.locator("h1")).toContainText("VLM-PBRS");
	await page.close();
});
