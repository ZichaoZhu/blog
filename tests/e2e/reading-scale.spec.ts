import { expect, test } from "@playwright/test";
import { shelf } from "../../src/utils/reader-store";

test("500 recent and saved notes stay accessible beyond the home page", async ({
	page,
	context,
	baseURL,
}) => {
	const catalog = Array.from({ length: 500 }, (_, i) => ({
		slug: `note-${i + 1}`,
		title: `学习笔记 ${String(i + 1).padStart(3, "0")}`,
	}));
	await context.route("**/api/allPostMeta.json", (route) =>
		route.fulfill({ json: catalog }),
	);
	// Opposite dates expose accidental reuse of the other tab's sort order.
	const records = catalog.map(({ slug }, i) => ({
		slug,
		progress: 42,
		lastRead: i + 1,
		bookmarkedAt: catalog.length - i,
	}));
	await context.addInitScript(
		({ key, origin, values }) => {
			if (location.origin === origin && !localStorage.getItem(key))
				localStorage.setItem(key, JSON.stringify(values));
		},
		{ key: shelf, origin: baseURL, values: records },
	);

	const home = page.locator("home-reading");
	const preview = home
		.getByRole("region", { name: "本机阅读记录" })
		.getByRole("link");
	const list = page.locator(".shelf");
	const titles = list.getByRole("link");
	const search = list.getByLabel("检索我的阅读");
	const folders = list.getByLabel("筛选收藏分类");
	for (const recent of [true, false]) {
		await page.goto("/");
		await home
			.getByRole("button", { name: recent ? "最近阅读" : "收藏", exact: true })
			.click();
		await expect(preview).toHaveCount(10);
		await expect(preview.first()).toHaveText(
			recent ? "学习笔记 500" : "学习笔记 001",
		);
		await expect(preview.last()).toHaveText(
			recent ? "学习笔记 491" : "学习笔记 010",
		);
		await home
			.getByRole("link", { name: recent ? /查看全部阅读记录/ : /查看全部收藏/ })
			.click();
		await expect(page).toHaveURL(
			recent ? "/reading/?view=recent" : "/reading/?view=saved",
		);
		await expect(list).toContainText("共 500 条 · 第 1 / 50 页");
		await expect(titles).toHaveCount(10);
		await list.getByRole("button", { name: "下一页" }).click();
		await expect(list).toContainText("共 500 条 · 第 2 / 50 页");
		await expect(titles.first()).toHaveText(
			recent ? "学习笔记 490" : "学习笔记 011",
		);
		await search.fill("学习笔记 257");
		await expect(list).toContainText("共 1 条 · 第 1 / 1 页");
		await expect(titles).toHaveAttribute("href", "/notes/note-257/#continue");
	}

	await list.getByRole("button", { name: "设置分类" }).click();
	await list.getByLabel("收藏分类名称").fill("待复习");
	await list.getByRole("button", { name: "保存分类" }).click();
	await expect(
		list.getByRole("button", { name: "分类 · 待复习" }),
	).toBeVisible();
	await page.reload();
	await folders.selectOption({ label: "待复习" });
	await expect(titles).toHaveText(["学习笔记 257"]);
	await list.getByRole("button", { name: "取消收藏" }).click();
	// The browser grants the write lock asynchronously. Verify completion before
	// reloading, then check persistence independently on the new page.
	await expect(list.getByRole("group", { name: "选择阅读记录" })).toContainText(
		"收藏499",
	);
	await page.reload();
	await expect(list).toContainText("共 499 条 · 第 1 / 50 页");
	await search.fill("学习笔记 257");
	await expect(list).toContainText("没有匹配的记录");
	await list.getByRole("button", { name: /最近阅读/ }).click();
	await expect(list).toContainText("共 500 条 · 第 1 / 50 页");
	await search.fill("学习笔记 257");
	await expect(titles).toHaveAttribute("href", "/notes/note-257/#continue");
});

test("a long bookmark category fits a narrow screen, including its filter", async ({
	page,
}) => {
	await page.setViewportSize({ width: 320, height: 740 });
	await page.goto("/");
	const folder = "复现前需要核对的论文".repeat(4);
	await page.evaluate(
		({ key, folder }) => {
			localStorage.setItem(
				key,
				JSON.stringify([
					{
						slug: "rua-arena-reading",
						progress: 80,
						lastRead: 1,
						bookmarkedAt: 2,
						folder,
					},
				]),
			);
		},
		{ key: shelf, folder },
	);
	await page.goto("/reading/?view=saved");
	const list = page.locator(".shelf");
	const current = list.getByRole("button", { name: `分类 · ${folder}` });
	await expect(current).toBeVisible();
	await list.getByLabel("筛选收藏分类").selectOption(folder);
	const width = () => page.evaluate(() => document.documentElement.scrollWidth);
	expect(await width()).toBe(320);
	await current.click();
	await expect(list.getByLabel("收藏分类名称")).toHaveValue(folder);
	expect(await width()).toBe(320);
});
