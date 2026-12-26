import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
	await page.addInitScript(() =>
		localStorage.setItem("firefly-effects", "off"),
	);
});

test("manual paper filters and comparison survive Back, Forward and the article link", async ({
	page,
}) => {
	await page.goto("/papers/");
	await page.waitForFunction(() => !!window.swup);
	await page.getByRole("button", { name: "论文库", exact: true }).click();
	const query = page.getByLabel("查找论文");
	const status = page.getByLabel("作者阅读状态");
	const sort = page.getByRole("combobox", { name: "排序", exact: true });
	await status.selectOption("tree");
	await sort.selectOption("oldest");
	for (const title of ["RUA-Arena", "Narcissus"]) {
		await query.fill(title);
		await page.locator(".library input").check();
	}
	const source = page.url();
	const link = page.locator('.library a[href="/notes/narcissus-reading/"]');
	const back = page.getByRole("link", { name: "返回论文库" });
	await link.scrollIntoViewIfNeeded();
	await link.focus();
	const top = await page.evaluate(() => scrollY);
	await page.keyboard.press("Enter");
	await expect(back).toBeVisible();
	await expect(back).toHaveJSProperty("href", source);
	const check = async () => {
		await expect(page).toHaveURL(source);
		await expect(link).toBeFocused();
		await expect(link).toBeInViewport();
		await expect(query).toHaveValue("Narcissus");
		await expect(status).toHaveValue("tree");
		await expect(sort).toHaveValue("oldest");
		await expect(page.locator("#paper-comparison h2")).toContainText("2/3");
		await expect
			.poll(async () => Math.abs((await page.evaluate(() => scrollY)) - top))
			.toBeLessThan(15);
	};
	await page.goBack();
	await check();
	await page.goForward();
	await back.click();
	await check();
});

test("the paper library can return to an entry on its second page", async ({
	page,
}) => {
	await page.goto("/papers/");
	await page.waitForFunction(() => !!window.swup);
	await page.getByRole("button", { name: "论文库", exact: true }).click();
	await page.getByRole("button", { name: "下一页" }).click();
	const link = page.locator(".library a").nth(5);
	const href = await link.evaluate((a: HTMLAnchorElement) => a.href);
	await link.click();
	await page.getByRole("link", { name: "返回论文库" }).click();
	await expect(page).toHaveURL(/page=2/);
	await expect(link).toBeFocused();
	await expect(link).toHaveJSProperty("href", href);
});

test("a shared comparison restores its horizontal position after opening a paper on mobile", async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto(
		"/papers/?view=library&compare=rua-arena-reading%2Cnarcissus-reading",
	);
	await page.waitForFunction(() => !!window.swup);
	const table = page.locator("#paper-comparison .scroll");
	const link = table.locator('a[href="/notes/narcissus-reading/"]');
	await link.scrollIntoViewIfNeeded();
	const left = await table.evaluate((el) => el.scrollLeft);
	expect(left).toBeGreaterThan(0);
	await link.click();
	const back = page.getByRole("link", { name: "返回论文库" });
	await expect(back).toBeVisible();
	await page.reload();
	await back.click();
	await expect(link).toBeFocused();
	await expect(link).toBeInViewport();
	await expect(table).toHaveJSProperty("scrollLeft", left);
});

test("returning from one or more heading fragments goes straight to the search result", async ({
	page,
}) => {
	const search = "/search/?q=Bellman&type=course";
	const path = "/notes/reinforcement-learning-lec3-bellman-optimality/";
	await page.goto(search);
	await page.waitForFunction(() => !!window.swup);
	const result = page.locator(`.search-result[href="${path}"]`);
	for (const steps of [0, 1, 2]) {
		await result.click();
		const back = page.getByRole("link", { name: "返回筛选结果" });
		await expect(back).toHaveAttribute("href", search);
		for (let i = 0; i < steps; i++) {
			const heading = page.locator(".reading-rail a[href^='#']").nth(i + 1);
			const href = await heading.getAttribute("href");
			await heading.click();
			await expect(page).toHaveURL(path + href);
		}
		await back.click();
		await expect(page).toHaveURL(search);
		await expect(result).toBeFocused();
		await expect(result).toBeInViewport();
	}
	await page.goto(path);
	await expect(page.locator(".article-position .back-link")).toHaveAttribute(
		"href",
		"/courses/reinforcement-learning/",
	);
});

test("expanded search pages restore the original row after article heading navigation", async ({
	page,
}) => {
	await page.goto("/search/?type=paper");
	await page.waitForFunction(() => !!window.swup);
	const links = page.locator(".search-result");
	await expect(links).toHaveCount(20);
	await page.getByRole("button", { name: "加载更多" }).click();
	const link = links.nth(20);
	await link.scrollIntoViewIfNeeded();
	await link.focus();
	const top = await page.evaluate(() => scrollY);
	await page.keyboard.press("Enter");
	await page.locator('.reading-rail a[href^="#"]').first().click();
	await page.getByRole("link", { name: "返回筛选结果" }).click();
	await expect(link).toBeFocused();
	await expect
		.poll(async () => Math.abs((await page.evaluate(() => scrollY)) - top))
		.toBeLessThan(15);
});

test("the graph restores its selected center on browser and article returns", async ({
	page,
}) => {
	await page.goto("/paths/");
	await page.waitForFunction(() => !!window.swup);
	const select = page.locator("citation-map select");
	const center = page.locator("citation-map .graph:visible a.center");
	await select.selectOption("rl-vlm-f-reading");
	const source = page.url();
	const back = page.getByRole("link", { name: "返回引用图谱" });
	await center.click();
	await expect(back).toBeVisible();
	await page.goBack();
	await expect(page).toHaveURL(source);
	await expect(select).toHaveValue("rl-vlm-f-reading");
	await expect(center).toBeFocused();
	await page.goForward();
	await back.click();
	await expect(page).toHaveURL(source);
	await expect(select).toHaveValue("rl-vlm-f-reading");
	await expect(center).toBeFocused();
	await expect(center).toBeInViewport();
	await page.reload();
	await expect(select).toHaveValue("rl-vlm-f-reading");
	await expect(center).toBeInViewport();
});

test("every visible graph node links back to itself from the article footer", async ({
	page,
}) => {
	await page.goto("/paths/");
	const slugs = await page
		.locator("citation-map select option")
		.evaluateAll((options: HTMLOptionElement[]) => options.map((o) => o.value));
	expect(slugs).toContain("gap-overview");
	const missing = await page.evaluate(async (ids) => {
		const missing = [];
		for (const id of ids) {
			const response = await fetch(`/notes/${id}/`);
			const doc = new DOMParser().parseFromString(
				await response.text(),
				"text/html",
			);
			if (
				!response.ok ||
				!doc.querySelector(`.learn-more a[href="/paths/?note=${id}#map"]`)
			)
				missing.push(id);
		}
		return missing;
	}, slugs);
	expect(missing).toEqual([]);
	await page.goto("/notes/gap-overview/");
	await page.getByRole("link", { name: /查看本文引用图谱/ }).click();
	await expect(page.locator("citation-map select")).toHaveValue("gap-overview");
});
