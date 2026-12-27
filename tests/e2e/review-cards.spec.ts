import { readFile } from "node:fs/promises";
import { expect, type FrameLocator, type Page, test } from "@playwright/test";
import { cardsKey, type ReviewCard } from "../../src/utils/review-cards";

const paper = "/notes/rua-arena-reading/";
async function select(page: Page | FrameLocator) {
	await expect(page.locator("reading-tools")).toBeVisible();
	return page
		.locator(".note-body p")
		.filter({ hasText: "RUA-Arena" })
		.first()
		.evaluate((el) => {
			el.scrollIntoView({ block: "center", behavior: "instant" });
			const text = document
				.createTreeWalker(el, NodeFilter.SHOW_TEXT)
				.nextNode();
			if (!text) throw Error("Expected paper text");
			const range = new Range();
			range.setStart(text, 0);
			range.setEnd(text, 9);
			getSelection()?.removeAllRanges();
			getSelection()?.addRange(range);
			return range.toString();
		});
}
const records = (page: Page): Promise<ReviewCard[]> =>
	page.evaluate(
		(key) => JSON.parse(localStorage.getItem(key) ?? "[]"),
		cardsKey,
	);

test("make a card from a highlight and return to the original quote after rewriting the answer", async ({
	page,
}) => {
	await page.goto(paper);
	const quote = await select(page);
	await page.getByRole("button", { name: "划线", exact: true }).click();
	await expect(page.locator("[data-notes]")).toContainText("1");
	await select(page);
	await page.getByRole("button", { name: "制作卡片" }).click();
	const editor = page.getByRole("dialog", { name: "制作卡片" });
	await expect(editor.getByLabel(/背面/)).toHaveValue(quote);
	await editor.getByLabel(/正面/).fill("这个任务如何评测？");
	await editor.getByLabel(/背面/).fill("自己的答案");
	await editor.getByRole("button", { name: "保存卡片" }).click();
	await editor.getByRole("link", { name: /去复习/ }).click();
	await expect(
		page.getByRole("heading", { name: "这个任务如何评测？" }),
	).toBeVisible();
	await expect(page.getByText("自己的答案", { exact: true })).toHaveCount(0);
	await page.getByRole("button", { name: "显示答案" }).click();
	await expect(page.getByText("自己的答案", { exact: true })).toBeVisible();
	const link = page.getByRole("link", { name: /查看原文/ });
	await expect(link).toHaveAttribute(
		"href",
		/^\/notes\/rua-arena-reading\/#review-[0-9-]+$/,
	);
	await link.click();
	await expect
		.poll(() => page.evaluate(() => getSelection()?.toString()))
		.toBe(quote);
	await expect(page.locator("[data-notes]")).toContainText("1");
	await expect(page.getByRole("button", { name: "取消划线" })).toBeVisible();
});

test("dual reading keeps the selected article and does not write an annotation", async ({
	page,
}) => {
	await page.goto("/compare/?left=rua-arena-reading&right=narcissus-reading");
	const frame = page.frameLocator("iframe[data-note-frame]").first();
	await select(frame);
	await frame.getByRole("button", { name: "制作卡片" }).click();
	await frame.getByLabel(/正面/).fill("这是什么？");
	await frame.getByRole("button", { name: "保存卡片" }).click();
	await frame.getByRole("button", { name: "继续阅读", exact: true }).click();
	await expect(frame.getByRole("dialog")).toBeHidden();
	await expect(frame.locator("[data-notes]")).toHaveText("批注");
	expect((await records(page))[0].slug).toBe("rua-arena-reading");
});

test("mobile grading, undo, passive review, edit, export and delete", async ({
	page,
}) => {
	await page.setViewportSize({ width: 350, height: 740 });
	await page.emulateMedia({ colorScheme: "dark" });
	await page.goto("/review/");
	const create = page.getByRole("button", { name: /新建卡片/ });
	await create.click();
	await page.getByLabel(/正面/).fill("未保存");
	await page.keyboard.press("Escape");
	expect(await records(page)).toHaveLength(0);
	await create.click();
	await page.getByLabel(/正面/).fill("我的问题");
	await page.getByLabel(/背面/).fill("我的答案");
	await page.getByRole("button", { name: "保存卡片" }).click();
	const reveal = page.getByRole("button", { name: "显示答案" });
	await reveal.click();
	await page.getByRole("button", { name: /忘记了/ }).click();
	await expect(
		page.getByRole("heading", { name: "到期卡片已复习完" }),
	).toBeVisible();
	const [first] = await records(page);
	expect(first.dueAt - first.reviewedAt).toBe(600000);
	await page.getByRole("button", { name: "撤销评分" }).click();
	await reveal.click();
	await page.getByRole("button", { name: /记得/ }).click();
	await expect(page.getByRole("button", { name: "待复习 0" })).toBeVisible();
	const [graded] = await records(page);
	expect(graded.reviews).toBe(1);
	expect(graded.intervalDays).toBe(2);
	await page.reload();
	await page.getByRole("button", { name: "全部卡片 1" }).click();
	await page.locator("summary").filter({ hasText: "我的问题" }).click();
	await expect(page.getByText("我的答案", { exact: true })).toBeVisible();
	await page.getByRole("button", { name: "编辑卡片" }).click();
	await page.getByLabel(/背面/).fill("补充内容");
	await page.getByLabel("原文出处").selectOption("rua-arena-reading");
	await page.getByRole("button", { name: "保存卡片" }).click();
	await expect(page.getByText("补充内容", { exact: true })).toBeVisible();
	expect((await records(page))[0].dueAt).toBe(graded.dueAt);
	expect(
		await page.evaluate(() => document.documentElement.scrollWidth),
	).toBeLessThanOrEqual(350);
	const downloading = page.waitForEvent("download");
	await page.getByRole("button", { name: /导出 Markdown/ }).click();
	const text = await readFile(await (await downloading).path(), "utf8");
	expect(text).toContain("补充内容");
	expect(text).toContain(paper);
	page.once("dialog", (dialog) => dialog.accept());
	await page.getByRole("button", { name: "删除卡片" }).click();
	await expect(page.getByRole("button", { name: "全部卡片 0" })).toBeVisible();
	expect(await records(page)).toHaveLength(0);
});

test("malformed storage is not silently overwritten", async ({ page }) => {
	await page.addInitScript(
		(key) => localStorage.setItem(key, "[{}]"),
		cardsKey,
	);
	await page.goto("/review/");
	await expect(page.getByText(/无法读取本机卡片/)).toBeVisible();
	await expect(page.getByRole("button", { name: /新建卡片/ })).toBeDisabled();
	expect(await records(page)).toEqual([{}]);
});

test("a review in another tab cannot be overwritten by a stale editor", async ({
	page,
	context,
}) => {
	await page.goto("/review/");
	await page.getByRole("button", { name: /新建卡片/ }).click();
	await page.getByLabel(/正面/).fill("旧问题");
	await page.getByLabel(/背面/).fill("原答案");
	await page.getByRole("button", { name: "保存卡片" }).click();
	await page.getByRole("button", { name: "编辑卡片" }).click();
	await page.getByLabel(/背面/).fill("未保存的编辑");
	const other = await context.newPage();
	await other.goto("/review/");
	await other.getByRole("button", { name: "显示答案" }).click();
	await other.getByRole("button", { name: /非常简单/ }).click();
	await expect(other.getByRole("button", { name: "待复习 0" })).toBeVisible();
	await page.getByRole("button", { name: "保存卡片" }).click();
	await expect(page.getByRole("alert")).toContainText("另一窗口");
	await expect(page.getByLabel(/背面/)).toHaveValue("未保存的编辑");
	expect((await records(page))[0]).toMatchObject({
		back: "原答案",
		reviews: 1,
		intervalDays: 4,
	});
});
