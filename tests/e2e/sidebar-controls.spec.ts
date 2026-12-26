import { expect, type Locator, test } from "@playwright/test";

async function width(target: Locator) {
	return target.evaluate((el) => el.getBoundingClientRect().width);
}

test("the library returns both rail widths to the content independently, even across visits", async ({
	page,
}) => {
	await page.goto("/papers/?view=library");
	const left = page.locator('[data-rail="left"]');
	const right = page.locator('[data-rail="right"]');
	const content = page.locator("#content-column");
	const library = page.locator("table.library");
	await expect(library).toBeVisible();
	const initial = await width(content);
	await expect(left).toHaveAccessibleName("收起左侧栏");
	await left.focus();
	await page.keyboard.press("Enter");
	await expect(page.locator("#left-sidebar-dynamic")).toBeHidden();
	await expect(left).toHaveAttribute("aria-expanded", "false");
	await expect(right).toHaveAttribute("aria-expanded", "true");
	await expect(page.locator("#right-sidebar-dynamic")).toBeVisible();
	expect(await width(content)).toBeGreaterThan(initial + 210);
	await right.click();
	await expect(page.locator("#right-sidebar-dynamic")).toBeHidden();
	expect(await width(content)).toBeGreaterThan(initial + 450);
	expect(await width(library)).toBeGreaterThan(initial + 400);
	await page.locator('#navbar .nav-links a[href="/courses/"]').click();
	await expect(page.locator("main h1")).toHaveText("课程");
	await expect(left).toHaveAccessibleName("展开左侧栏");
	await expect(right).toHaveAccessibleName("展开右侧栏");
	await left.click();
	await page.reload();
	await expect(left).toHaveAttribute("aria-expanded", "true");
	await expect(right).toHaveAttribute("aria-expanded", "false");
	await expect(page.locator("#left-sidebar-dynamic")).toBeVisible();
	expect(await width(content)).toBeGreaterThan(initial + 240);
	await right.click();
	expect(await width(content)).toBe(initial);
});

test("the article rail stays accessible while scrolling and the text expands in place", async ({
	page,
}) => {
	await page.goto("/notes/rua-arena-reading/");
	const button = page.locator("[data-rail=reader]");
	const text = page.locator(".note-body");
	const initial = await width(text);
	await page.evaluate(() =>
		window.scrollTo({ top: 2300, behavior: "instant" }),
	);
	await expect(button).toBeInViewport();
	const anchor = await page.evaluate(() => {
		const first = Array.from(
			document.querySelectorAll(
				".note-reader .custom-md :is(h2,h3,p,figure,.horizontal-scroll-container,.katex-display)",
			),
		).find((el) => el.getBoundingClientRect().bottom > 100);
		if (!first) throw new Error("No reading anchor");
		first.setAttribute("data-test-anchor", "true");
		return first.getBoundingClientRect().top;
	});
	await button.click();
	expect(
		Math.abs(
			(await page
				.locator("[data-test-anchor]")
				.evaluate((el) => el.getBoundingClientRect().top)) - anchor,
		),
	).toBeLessThan(8);
	await expect(page.locator(".reading-rail")).toBeHidden();
	await expect(page.locator(".inline-toc summary")).toBeVisible();
	expect(await width(text)).toBeGreaterThan(initial + 240);
	await page.reload();
	await expect(button).toHaveAccessibleName("展开右侧栏");
	await page.locator("[data-reading-open]").click();
	await expect(page.locator("#reading-settings-dialog")).toBeVisible();
	await page.keyboard.press("Escape");
	await button.click();
	await expect(page.locator(".reading-rail")).toBeVisible();
	expect(await width(text)).toBe(initial);
});

test("controls only appear beside real side columns and never in place of mobile navigation", async ({
	page,
}) => {
	await page.goto("/courses/");
	const controls = page.locator("button[data-rail]:visible");
	await page.locator("[data-rail=left]").click();
	await page.locator("[data-rail=right]").click();
	for (const w of [1280, 1024, 768, 390]) {
		await page.setViewportSize({ width: w, height: 800 });
		await expect(controls).toHaveCount(w >= 1024 ? 1 : 0);
		await expect(page.locator("#right-sidebar-dynamic")).toBeVisible();
		if (w < 1024)
			await expect(
				page.locator(".knowledge-context-inline>summary"),
			).toBeVisible();
		expect(
			await page.evaluate(() => document.documentElement.scrollWidth),
		).toBeLessThanOrEqual(w);
	}
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto("/");
	await expect(controls).toHaveCount(1);
	const recent = page.locator(".home-recent");
	const initial = await width(recent);
	await controls.click();
	await expect(page.locator(".home-secondary")).toBeHidden();
	expect(await width(recent)).toBeGreaterThan(initial + 250);
	await page.setViewportSize({ width: 390, height: 844 });
	await expect(controls).toHaveCount(0);
	await expect(page.locator(".home-entries")).toBeVisible();
	await expect(page.locator(".home-secondary")).toBeVisible();
	await page.goto("/notes/rua-arena-reading/");
	await expect(controls).toHaveCount(0);
	await expect(page.locator(".inline-toc summary")).toBeVisible();
});
