import { expect, type Page, test } from "@playwright/test";

const pair = "/compare/?left=rua-arena-reading&right=narcissus-reading";
function pane(page: Page, side: number) {
	return page.frameLocator("iframe[data-note-frame]").nth(side);
}

test("read two notes without nesting the site, keep separate positions and use the article's annotations", async ({
	page,
}) => {
	await page.goto("/notes/rua-arena-reading/");
	await page.getByRole("link", { name: "双文对照" }).click();
	await expect(page).toHaveURL(/\/compare\/\?left=rua-arena-reading$/);
	await page.getByRole("searchbox", { name: "搜索第二篇" }).fill("Narcissus");
	await page.getByRole("button", { name: /Narcissus/ }).click();
	await expect(page).toHaveURL(pair);
	const first = pane(page, 0);
	const second = pane(page, 1);
	for (const frame of [first, second]) {
		await expect(
			frame.locator("html[data-note-frame] reading-tools"),
		).toBeVisible();
		await expect(frame.locator("#navbar")).toBeHidden();
		await expect(frame.locator("audio")).toHaveCount(0);
		await expect(frame.locator("[data-open-compare]")).toBeHidden();
		await expect(frame.locator("[data-open-pdf]")).toBeHidden();
		await expect(frame.locator(".inline-toc summary")).toBeVisible();
	}
	const bar = page.getByRole("separator", { name: "调整两篇笔记的大小" });
	await bar.press("ArrowRight");
	await expect(bar).toHaveAttribute("aria-valuenow", "52");
	const box = await bar.boundingBox();
	if (!box) throw Error("Missing separator");
	await page.mouse.move(box.x + box.width / 2, box.y + 50);
	await page.mouse.down();
	await page.mouse.move(box.x - 160, box.y + 50);
	await page.mouse.up();
	expect(Number(await bar.getAttribute("aria-valuenow"))).toBeLessThan(50);

	await second.locator(".inline-toc summary").click();
	await second.locator(".inline-toc a").last().click();
	const scroll = () => second.locator("body").evaluate(() => scrollY);
	await expect.poll(scroll).toBeGreaterThan(120);
	expect(await first.locator("body").evaluate(() => scrollY)).toBe(0);
	await expect(second.locator(".inline-toc summary")).toBeInViewport();

	await first
		.locator(".note-body p")
		.filter({ hasText: "RUA-Arena" })
		.first()
		.evaluate((el) => {
			el.scrollIntoView({ block: "center", behavior: "instant" });
			const node = document
				.createTreeWalker(el, NodeFilter.SHOW_TEXT)
				.nextNode();
			if (!node) throw Error("Missing paper text");
			const range = document.createRange();
			range.setStart(node, 0);
			range.setEnd(node, 9);
			getSelection()?.removeAllRanges();
			getSelection()?.addRange(range);
		});
	await first.getByRole("button", { name: "写批注" }).click();
	await first.getByLabel("私人批注").fill("仅这篇的私人摘录");
	await first.getByRole("button", { name: "保存", exact: true }).click();
	await expect(first.locator(".reader-notes")).toBeHidden();
	await page.getByRole("button", { name: "两篇摘录" }).click();
	await expect(page.getByLabel("本机划线与批注")).toContainText(
		/仅这篇的私人摘录/,
	);
	await page
		.getByRole("dialog", { name: "两篇摘录" })
		.getByText("关闭")
		.click();
	await expect(page).toHaveURL(pair);
	const before = await scroll();
	await page.getByRole("button", { name: "更换第一篇" }).click();
	await page
		.getByRole("searchbox", { name: "搜索第一篇" })
		.fill("compiler-principles-lec1");
	await page
		.locator(".picker li button")
		.filter({ hasText: "Lec1: Introduction" })
		.click();
	await expect(page).toHaveURL(
		/left=compiler-principles-lec1&right=narcissus-reading/,
	);
	await expect(first.locator(".note-body")).toBeVisible();
	expect(await scroll()).toBe(before);
	await page.goto("/notes/rua-arena-reading/");
	await page.locator("[data-notes]").click();
	await expect(page.getByRole("dialog", { name: "划线与批注" })).toContainText(
		"仅这篇的私人摘录",
	);
});

test("open a pair from the library and restore or remove a saved combination", async ({
	page,
}) => {
	await page.goto(
		"/papers/?view=library&compare=rua-arena-reading%2Cnarcissus-reading",
	);
	await page
		.locator("#paper-comparison")
		.getByRole("link", { name: "双文对照" })
		.click();
	await expect(page).toHaveURL(pair);
	await page.getByRole("button", { name: "保存组合" }).click();
	await expect(page.getByRole("button", { name: "取消保存" })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	await page.goto("/compare/");
	await page.getByRole("button", { name: "本机组合 1" }).click();
	await page.getByRole("button", { name: /RUA-Arena.*Narcissus/ }).click();
	await expect(page).toHaveURL(pair);
	await expect(pane(page, 1).locator("reading-tools")).toBeVisible();
	await page.getByRole("button", { name: "更换第一篇" }).click();
	await page.getByRole("button", { name: "本机组合 1" }).click();
	await page.getByRole("button", { name: /RUA-Arena.*Narcissus/ }).click();
	await expect(page.locator("iframe[data-note-frame]:visible")).toHaveCount(2);
	await page.getByRole("button", { name: "取消保存" }).click();
	await expect(page.getByRole("button", { name: "本机组合 0" })).toBeVisible();
});

test("only published notes can load from URLs and saved pairs", async ({
	page,
}) => {
	await page.addInitScript(() =>
		localStorage.setItem(
			"goongmly:reading-pairs:v1",
			JSON.stringify([["rua-arena-reading", "private-slug"]]),
		),
	);
	await page.goto(
		"/compare/?left=https%3A%2F%2Fexample.org&right=private-slug",
	);
	await expect(page.getByText(/不可用或重复/)).toBeVisible();
	await expect(page.locator("iframe[data-note-frame]")).toHaveCount(0);
	await expect(page.getByRole("button", { name: "本机组合 0" })).toBeVisible();
	await expect(page.getByRole("button", { name: "保存组合" })).toBeDisabled();
	await page.goto("/compare/?left=rua-arena-reading&right=rua-arena-reading");
	await expect(page.getByText(/不可用或重复/)).toBeVisible();
	await expect(page.locator("iframe[data-note-frame]")).toHaveCount(1);
	await expect(page).toHaveURL(/\?left=rua-arena-reading$/);
});

test("small screens stack both panes and allow focusing either one", async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto(pair);
	const bar = page.getByRole("separator", { name: "调整两篇笔记的大小" });
	await expect(bar).toHaveAttribute("aria-orientation", "horizontal");
	await bar.press("ArrowDown");
	await expect(bar).toHaveAttribute("aria-valuenow", "52");
	await expect(pane(page, 1).locator(".inline-toc summary")).toBeInViewport();
	expect(
		await page.evaluate(() => document.documentElement.scrollWidth),
	).toBeLessThanOrEqual(390);
	await page.getByRole("button", { name: "放大第二篇" }).click();
	await expect(bar).toBeHidden();
	await expect(page.locator("iframe[data-note-frame]").first()).toBeHidden();
	await page.getByRole("button", { name: "恢复对照" }).click();
	await expect(bar).toBeVisible();
	await expect(pane(page, 0).locator(".inline-toc summary")).toBeInViewport();
});

test("the shared theme applies to both readers and glossary links leave the pair open", async ({
	page,
}) => {
	const url =
		"/compare/?left=deep-learning-computer-vision-lec8&right=knowledge-distillation";
	await page.goto(url);
	await expect(pane(page, 1).locator("reading-tools")).toBeVisible();
	await page.locator("[data-reading-open]").click();
	const settings = page.locator("#reading-settings-dialog");
	await settings.locator("[data-theme-id=leaf]").click();
	await settings.locator("[data-setting=plus]").click();
	await settings.getByRole("button", { name: "关闭阅读设置" }).click();
	for (const frame of [pane(page, 0), pane(page, 1)]) {
		await expect(frame.locator("html")).toHaveAttribute("data-md", "leaf");
		await expect(frame.locator("html")).toHaveCSS("--size", "19");
	}
	const first = pane(page, 0);
	await first.locator('.note-body [data-concept="transformer"]').click();
	const popup = first.getByRole("dialog", { name: "概念解释" });
	await expect(popup).toBeVisible();
	const opened = page.context().waitForEvent("page");
	await popup.getByRole("link", { name: /查看词条/ }).click();
	const glossary = await opened;
	await expect(glossary).toHaveURL(/\/glossary\/#transformer/);
	await glossary.close();
	await expect(first.locator(".note-body")).toBeVisible();
	await expect(page).toHaveURL(url);
});
