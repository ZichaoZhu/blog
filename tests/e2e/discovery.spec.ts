import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
	await page.addInitScript(() =>
		localStorage.setItem("firefly-effects", "off"),
	);
});

test("submitted queries survive opening an article, back and forward", async ({
	page,
}) => {
	await page.goto("/search/");
	await page.getByLabel("关键词").fill("Bellman");
	await page.getByRole("button", { name: "搜索", exact: true }).click();
	const result = page.locator("[data-search-result] a").first();
	await expect(result).toBeVisible();
	const article = await result.getAttribute("href");
	await result.click();
	await expect(page.locator(".article-position")).toBeVisible();
	await page.goBack();
	await expect(page).toHaveURL("/search/?q=Bellman");
	await expect(page.getByLabel("关键词")).toHaveValue("Bellman");
	await expect(result).toBeFocused();
	await page.goForward();
	await expect(page).toHaveURL(article!);
	await expect(page.locator(".article-position")).toBeVisible();
});

test("back link restores the expanded list, focus and reading position", async ({
	page,
}) => {
	await page.goto("/search/?type=paper");
	const links = page.locator("[data-search-result] a");
	await expect(links).toHaveCount(20);
	await page.getByRole("button", { name: "加载更多" }).click();
	const link = links.nth(20);
	await link.focus();
	const top = await page.evaluate(() => scrollY);
	await page.keyboard.press("Enter");
	await page.getByRole("link", { name: "返回筛选结果" }).click();
	await expect(page).toHaveURL("/search/?type=paper");
	await expect(link).toBeFocused();
	await expect(link).toBeInViewport();
	await expect
		.poll(async () => Math.abs((await page.evaluate(() => scrollY)) - top))
		.toBeLessThan(15);
});

test("tag links, legacy archives and reload all show the original exact tag", async ({
	page,
}) => {
	await page.goto("/notes/fast-rua-reading/");
	await expect(page.getByRole("link", { name: "主题：强化学习", exact: true })).toBeVisible();
	await expect(page.getByRole("link", { name: "标签：强化学习", exact: true })).toHaveCount(0);
	await page.getByRole("link", { name: "标签：后训练", exact: true }).click();
	const check = async () => {
		await expect(page.getByLabel("标签", { exact: true })).toHaveValue(
			"后训练",
		);
		await expect(page.getByRole("status")).toContainText("找到");
		const matching = await page.evaluate(async () => {
			const r = await window.pagefind.search(null, {
				filters: { tag: "后训练" },
			});
			return Promise.all(
				r.results.map(async (item) => (await item.data()).url),
			);
		});
		expect(matching).toContain("/notes/fast-rua-reading/");
		await expect(page.getByRole("status")).toContainText(
			String(matching.length),
		);
	};
	await check();
	await page.reload();
	await check();
	await page.goto("/archive/?tag=后训练");
	await check();
	await page.goto("/search/?tag=具身智能");
	await expect(
		page.locator('[data-search-result] a[href="/notes/rua-arena-reading/"]'),
	).toBeVisible();
});

test("paper metadata, exact identifiers, facets and reset work together", async ({
	page,
}) => {
	for (const [q, slug] of [
		[
			"Training Reasoning Models in Simulation to Natively Use Real Robots",
			"pear",
		],
		["Jianyu", "fast-rua"],
		["2612.12448", "kinex"],
		["https://arxiv.org/abs/2612.12448v1", "kinex"],
		["10.1109/ICRA48891.2023.10160591", "cap"],
	]) {
		await page.goto("/search/?q=" + encodeURIComponent(q));
		await expect(
			page.locator(
				'[data-search-result] a[href="/notes/' + slug + '-reading/"]',
			),
		).toBeVisible();
		if (["kinex", "cap"].includes(slug))
			await expect(page.locator("[data-search-result]")).toHaveCount(1);
	}
	await page.goto("/papers/topics/robotics/");
	await page.getByRole("link", { name: /视觉语言动作模型 · VLA/ }).click();
	await expect(page.getByLabel("研究方向", { exact: true })).toHaveValue("vla");
	await page.getByLabel("论文年份", { exact: true }).selectOption("2025");
	await page.getByLabel("会议或来源", { exact: true }).selectOption("RSS");
	await page.getByLabel("论文解析树", { exact: true }).selectOption("yes");
	await page.getByRole("button", { name: "搜索", exact: true }).click();
	await expect(page).toHaveURL(/year=2025&venue=RSS&tree=yes/);
	await expect(
		page.locator('[data-search-result] a[href="/notes/pi0-reading/"]'),
	).toBeVisible();
	await page.reload();
	await expect(page.getByLabel("研究方向", { exact: true })).toHaveValue("vla");
	await page.getByRole("button", { name: "重置" }).click();
	await expect(page).toHaveURL("/search/");
	await expect(page.getByRole("status")).toContainText("输入关键词");
});

test("quick search distinguishes empty input, an unavailable index and actual search results", async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/");
	await page.locator("#search-switch[data-search-ready]").click();
	await expect(page.locator("#search-panel")).toContainText("输入关键词");
	await page.locator("#search-input").fill("Bellman");
	await page.keyboard.press("Enter");
	await expect(page).toHaveURL("/search/?q=Bellman");
	await expect(page.locator("[data-search-result]").first()).toBeVisible();
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto("/");
	const moduleRequests: string[] = [];
	const modulePath = "**/pagefind/pagefind.js*";
	await page.route(modulePath, (route) => {
		moduleRequests.push(route.request().method());
		return route.fulfill({ status: 503 });
	});
	await page.locator("#search-switch[data-search-ready]").click();
	const input = page.locator("#search-input");
	await input.fill("Bellman");
	await expect(page.locator("#search-panel")).toContainText("搜索暂不可用");
	await expect(page.locator('#search-panel a[href="/search/?q=Bellman"]')).toBeVisible();
	await input.fill("");
	await expect(page.locator('#search-panel a[href="/search/"]')).toBeVisible();
	expect(moduleRequests).toEqual(["GET"]);
	await page.unroute(modulePath);
	await input.fill("2612.12448");
	await expect(
		page.locator('#search-panel a[href="/notes/kinex-reading/"]'),
	).toBeVisible();
	await input.press("Enter");
	await expect(page).toHaveURL("/search/?q=2612.12448");
});

test("paper authors expand on mobile and series reading stays public", async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/notes/fast-rua-reading/");
	const authors = page.locator(".paper-details details");
	await expect(authors.locator("p")).toBeHidden();
	await authors.locator("summary").click();
	await expect(authors.locator("p")).toContainText("Jianyu");
	await expect(
		page.locator(
			'.paper-details a[href="/paper-notes/fast-rua/analysis-tree.md"]',
		),
	).toBeVisible();
	await page.goto("/notes/pi0-reading/");
	const related = page.getByRole("navigation", { name: "相关论文" });
	await expect(
		related.getByRole("link", { name: /系列下一篇/ }),
	).toHaveAttribute("href", "/notes/pi05-reading/");
	await expect(related.locator('a[href="/notes/pi0-reading/"]')).toHaveCount(0);
});
