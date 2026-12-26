import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import { marksKey, shelf } from "../../src/utils/reader-store";

const slug = "rua-arena-reading";
const article = `/notes/${slug}/`;
const key = marksKey(slug);
const first = { start: 2, quote: "RUA-Arena", note: "初版" };
const second = { start: 13, quote: "评测机器人", note: "待验证" };
const book = {
	slug,
	progress: 83,
	lastRead: 1,
	bookmarkedAt: 2,
	folder: "待复查",
};
async function seed(page: Page, marks = [first]) {
	await page.goto("/");
	await page.evaluate(
		({ shelf, key, book, marks }) => {
			localStorage.setItem(key, JSON.stringify(marks));
			localStorage.setItem(shelf, JSON.stringify([book]));
		},
		{ shelf, key, book, marks },
	);
}
const getMarks = (page: Page) =>
	page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "[]"), key);
const getProgress = (page: Page) =>
	page.evaluate(
		(k) => JSON.parse(localStorage.getItem(k) ?? "[]")[0]?.progress,
		shelf,
	);
const dialog = (page: Page) => page.locator(".reader-notes");
async function edit(page: Page, note: string, index = 0) {
	await page.locator("[data-notes]").click();
	await dialog(page).locator("[data-edit]").nth(index).click();
	await dialog(page).getByLabel("私人批注").fill(note);
}
const submit = (page: Page) =>
	dialog(page).locator("button[type=submit]").click();

test("a stale editor keeps the draft and asks before overwriting or restoring", async ({
	page,
	context,
}) => {
	await seed(page);
	const other = await context.newPage();
	await Promise.all([page.goto(article), other.goto(article)]);
	await edit(page, "甲的想法");
	await edit(other, "乙的想法");
	await submit(page);
	await expect(dialog(page)).toBeHidden();
	await submit(other);
	const conflict = dialog(other).getByRole("alert");
	await expect(conflict).toContainText("甲的想法");
	await expect(dialog(other).getByLabel("私人批注")).toHaveValue("乙的想法");
	await conflict.getByRole("button", { name: "保留另一页的更改" }).click();
	await expect(dialog(other).locator("[data-marks]")).toContainText("甲的想法");
	await edit(page, "甲的第二次修改");
	other.once("dialog", (d) => d.accept());
	await dialog(other).locator("[data-delete]").click();
	await expect.poll(() => getMarks(page)).toEqual([]);
	await submit(page);
	await expect(dialog(page).getByRole("alert")).toContainText("已删除");
	expect(await getMarks(other)).toEqual([]);
	await dialog(page).getByRole("button", { name: "使用我的版本" }).click();
	await expect
		.poll(() => getMarks(other))
		.toEqual([{ ...first, note: "甲的第二次修改" }]);
});

test("simultaneous saves keep unrelated annotations and detect a shared edit", async ({
	page,
	context,
}) => {
	await seed(page, [first, second]);
	const other = await context.newPage();
	await Promise.all([page.goto(article), other.goto(article)]);
	await edit(page, "新甲");
	await edit(other, "新乙", 1);
	await Promise.all([submit(page), submit(other)]);
	await expect
		.poll(() => getMarks(page))
		.toEqual([
			{ ...first, note: "新甲" },
			{ ...second, note: "新乙" },
		]);
	await edit(page, "替换甲");
	await edit(other, "替换乙");
	await Promise.all([submit(page), submit(other)]);
	await expect
		.poll(
			async () =>
				Number(await dialog(page).getByRole("alert").isVisible()) +
				Number(await dialog(other).getByRole("alert").isVisible()),
		)
		.toBe(1);
	const marks = await getMarks(page);
	expect(marks[0].note).toMatch(/^替换[甲乙]$/);
	expect(marks[1].note).toBe("新乙");
});

test("download, preview, cancel, restore and reimport local data without overwriting", async ({
	page,
}) => {
	await seed(page);
	await page.goto(article);
	await page.locator("[data-notes]").click();
	await dialog(page).locator(".manage-marks").click();
	const list = page.locator(".shelf");
	await expect(list.locator("li")).toContainText("初版");
	await list.locator("summary").click();
	async function download(name: string) {
		const [dl] = await Promise.all([
			page.waitForEvent("download"),
			list.getByRole("button", { name }).click(),
		]);
		return readFile(await dl.path());
	}
	const markdown = (await download("导出 Markdown")).toString();
	expect(markdown).toContain("> RUA-Arena");
	expect(markdown).toContain(article);
	expect(markdown).toContain("初版");
	const backup = await download("下载 JSON 备份");
	expect(JSON.parse(backup.toString()).reading[0]).toMatchObject({
		folder: book.folder,
		progress: 83,
	});
	await page.evaluate(
		({ key, shelf }) => {
			localStorage.removeItem(key);
			localStorage.removeItem(shelf);
		},
		{ key, shelf },
	);
	await page.reload();
	await expect(list.locator(".summary")).toContainText("在文章里");
	if (
		!(await list.locator("details").evaluate((el) => el.hasAttribute("open")))
	)
		await list.locator("summary").click();
	const load = (buffer: Buffer) =>
		list.getByLabel("选择阅读备份").setInputFiles({
			name: "test.json",
			mimeType: "application/json",
			buffer,
		});
	await load(Buffer.from("bad"));
	await expect(list.getByRole("alert")).toContainText("无法导入");
	await load(backup);
	await expect(list.locator(".preview")).toContainText(
		"新增 1 条划线或批注、1 个收藏和 1 条阅读记录",
	);
	expect(await getMarks(page)).toEqual([]);
	await list.getByText("取消导入").click();
	expect(await getMarks(page)).toEqual([]);
	await load(backup);
	await list.getByText("确认合并").click();
	await expect(list.locator("li")).toContainText("初版");
	expect(await getProgress(page)).toBe(83);
	await load(backup);
	await expect(list.locator(".preview")).toContainText("跳过 1 条重复标记");
	await expect(list.getByText("确认合并")).toBeDisabled();
	await list.getByText("取消导入").click();
	await list.getByLabel("检索我的阅读").fill("初版");
	await expect(list.locator("li")).toHaveCount(1);
	await list.getByLabel("筛选批注类型").selectOption("line");
	await expect(list.locator("li")).toHaveCount(0);
	await list.getByLabel("筛选批注类型").selectOption("note");
	await list.locator("li a").click();
	await expect(page).toHaveURL(/#annotation-2-9$/);
	const open = page.locator(".reader-selection [data-annotate]");
	await expect(open).toHaveText("编辑批注");
	// Wait through the reader's debounced progress write.
	await page.waitForTimeout(550);
	expect(await getProgress(page)).toBe(83);
	await open.click();
	await expect(dialog(page).getByLabel("私人批注")).toHaveValue("初版");
	await dialog(page).locator("[data-cancel]").click();
	await page.evaluate(() => scrollTo({ top: 1400, behavior: "instant" }));
	await expect.poll(() => getProgress(page)).not.toBe(83);
});

test("a stale import preview cannot undo a change made in another tab", async ({
	page,
	context,
}) => {
	await seed(page);
	const other = await context.newPage();
	await other.goto(article);
	await expect(other.locator("[data-bookmark]")).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	await page.goto("/reading/");
	const list = page.locator(".shelf");
	await expect(list.locator("li")).toHaveCount(1);
	await list.locator("summary").click();
	const incoming = {
		format: "goongmly-reading",
		version: 1,
		articles: [{ slug, marks: [second] }],
		reading: [book],
	};
	await list.getByLabel("选择阅读备份").setInputFiles({
		name: "test.json",
		mimeType: "application/json",
		buffer: Buffer.from(JSON.stringify(incoming)),
	});
	await expect(list.locator(".preview")).toBeVisible();
	await other.locator("[data-bookmark]").click();
	await expect(other.locator("[data-bookmark]")).toHaveAttribute(
		"aria-pressed",
		"false",
	);
	await list.getByText("确认合并").click();
	await expect(list.getByRole("alert")).toContainText("本机记录已更改");
	expect(await getMarks(page)).toEqual([first]);
	await expect(other.locator("[data-bookmark]")).toHaveAttribute(
		"aria-pressed",
		"false",
	);
});

test("ambiguous positions never open the wrong annotation after a revision", async ({
	page,
}) => {
	const obsolete = { ...first, quote: "RUA-Other", note: "旧版原句" };
	await seed(page, [obsolete, first]);
	await page.goto("/reading/");
	const list = page.locator(".shelf");
	await list
		.locator("li")
		.filter({ hasText: "初版" })
		.getByRole("link")
		.click();
	await expect(dialog(page)).toBeVisible();
	await expect(dialog(page).getByRole("status")).toContainText(
		"此处有多条记录",
	);
	await expect(dialog(page).locator("section")).toHaveCount(2);
	await expect(
		dialog(page).locator("section").first().locator("[data-locate]"),
	).toBeDisabled();
	await dialog(page).locator("section").last().locator("[data-locate]").click();
	await expect
		.poll(() => page.evaluate(() => getSelection()?.toString()))
		.toBe(first.quote);
});

test("a quota error keeps the unsaved text and original mark intact", async ({
	page,
}) => {
	await seed(page);
	await page.goto(article);
	await edit(page, "本次不能丢失的输入");
	await page.evaluate((key) => {
		const setItem = Storage.prototype.setItem;
		Storage.prototype.setItem = function (k, v) {
			if (k === key) throw new DOMException("quota", "QuotaExceededError");
			setItem.call(this, k, v);
		};
	}, key);
	await submit(page);
	await expect(dialog(page).getByRole("status")).toContainText(
		"存储权限和空间",
	);
	await expect(dialog(page).getByLabel("私人批注")).toHaveValue(
		"本次不能丢失的输入",
	);
	expect(await getMarks(page)).toEqual([first]);
});
