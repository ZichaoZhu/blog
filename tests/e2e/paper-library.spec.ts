import { expect, test } from "@playwright/test";

test("paper browsing stays light until library mode, keeps comparisons across filters and restores URLs", async ({
	page,
}) => {
	let requests = 0;
	page.on("request", (req) => {
		if (req.url().endsWith("/api/paper-library.json")) requests++;
	});
	await page.goto("/papers/");
	const library = page.getByRole("button", { name: "论文库", exact: true });
	await expect(library).toBeVisible();
	await expect(page.locator(".topic-groups")).toBeVisible();
	expect(requests).toBe(0);
	await library.click();
	const rows = page.locator(".library tbody tr");
	await expect(rows.first()).toBeVisible();
	const input = page.getByRole("searchbox", { name: "查找论文" });
	await page.getByLabel("作者阅读状态").selectOption("tree");
	await expect(rows).toHaveCount(6);
	await page.getByRole("combobox", { name: "排序", exact: true }).selectOption("oldest");
	await input.fill("RUA-Arena");
	await expect(rows).toHaveCount(1);
	await rows.getByRole("checkbox").check();
	await input.fill("Narcissus");
	await rows.getByRole("checkbox").check();
	await expect(page.getByRole("table", { name: "论文对比表" })).toBeVisible();
	await expect(page).toHaveURL(/compare=rua-arena-reading%2Cnarcissus-reading/);
	await page.reload();
	const compare = page.getByRole("table", { name: "论文对比表" });
	await expect(compare).toContainText("RUA-Arena");
	await expect(compare).toContainText("Narcissus");
	await expect(input).toHaveValue("Narcissus");
	await expect(page.getByLabel("作者阅读状态")).toHaveValue("tree");
	await expect(page.getByRole("combobox", { name: "排序", exact: true })).toHaveValue("oldest");
	await page.getByRole("button", { name: "重置筛选" }).click();
	await input.fill("1804.02717v2");
	await expect(rows).toHaveCount(1);
	await expect(rows).toContainText("DeepMimic");
	await rows.getByRole("checkbox").check();
	await input.fill("AMP");
	await expect(rows.getByRole("checkbox").first()).toBeDisabled();
	await page.getByRole("button", { name: "主题分类" }).click();
	await expect(page.locator(".topic-groups")).toBeVisible();
	await expect(page).toHaveURL("/papers/");
});
test("library comparison fits a phone and copies a paper citation", async ({
	page,
}) => {
	await page.setViewportSize({ width: 360, height: 820 });
	await page.addInitScript(() =>
		Object.defineProperty(navigator, "clipboard", {
			value: {
				writeText: async (value: string) =>
					sessionStorage.setItem("copied", value),
			},
		}),
	);
	await page.goto(
		"/papers/?view=library&q=1804.02717&compare=rl-vlm-f-reading,vlm-pbrs-reading",
	);
	await expect(page.getByRole("table", { name: "论文对比表" })).toBeVisible();
	await expect(page.getByRole("rowheader", { name: "局限" })).toBeVisible();
	expect(
		await page.evaluate(
			() => document.documentElement.scrollWidth <= innerWidth,
		),
	).toBe(true);
	await page
		.locator(".library")
		.getByRole("button", { name: "复制 BibTeX" })
		.click();
	await expect
		.poll(() => page.evaluate(() => sessionStorage.getItem("copied")))
		.toContain("1804.02717");
	await page.locator(".library a").first().click();
	await expect(page.locator("main h1")).toContainText("DeepMimic");
	await page.locator(".paper-details summary").click();
	const copy = page
		.locator(".paper-details")
		.getByRole("button", { name: "复制 BibTeX" });
	await copy.click();
	await expect(page.locator(".paper-details")).toContainText("已复制 BibTeX");
});
