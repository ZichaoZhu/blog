import { expect, type Page, test } from "@playwright/test";
import { marksKey, shelf } from "../../src/utils/reader-store";
import { cardsKey, writeCard } from "../../src/utils/review-cards";
import { emptyStudy } from "../../src/utils/study-sync";

test("public answers cite the two papers, render formulas and avoid sending private notes", async ({
	page,
}) => {
	await page.setViewportSize({ width: 350, height: 780 });
	let sent = "";
	await page.route("http://127.0.0.1:11434/api/chat", (route) => {
		sent = route.request().postData() ?? "";
		return route.fulfill({
			json: {
				message: {
					content: JSON.stringify({
						S1: { question: "升温对软标签有什么影响？" },
					}),
				},
			},
		});
	});
	await page.goto("/ask/");
	await page.evaluate(() =>
		localStorage.setItem("goongmly:research-inbox:v1", "private-entry"),
	);
	const desk = page.locator(".research-desk");
	await desk.getByText("视觉奖励", { exact: true }).click();
	await desk.getByText("查找依据").click();
	const links = desk.locator("article .ref");
	await expect(links).toHaveCount(2);
	await expect(links.first()).toHaveAttribute(
		"href",
		"/notes/rl-vlm-f-reading/",
	);
	await expect(links.last()).toHaveAttribute(
		"href",
		"/notes/vlm-pbrs-reading/",
	);
	await expect(desk.getByText("对照前两篇", { exact: false })).toHaveAttribute(
		"href",
		/left=rl-vlm-f-reading&right=vlm-pbrs-reading/,
	);
	await desk.getByText("贝尔曼方程", { exact: true }).click();
	await desk.getByText("查找依据").click();
	await expect(desk.locator("math").first()).toBeVisible();
	expect(
		await page.evaluate(
			() => document.documentElement.scrollWidth <= innerWidth,
		),
	).toBe(true);
	expect(sent).toBe("");
	await desk.getByText("知识蒸馏", { exact: true }).click();
	await desk.getByText("用本机 AI 生成").click();
	await desk.getByText("制作复习卡片").first().click();
	expect(sent).not.toContain("private-entry");
	expect(sent).toContain("温度");
	const dialog = page.getByRole("dialog", { name: "制作卡片" });
	await expect(dialog.getByLabel("背面 · 答案")).toHaveValue(/温度过高时/);
	await dialog.getByText("保存卡片").click();
	await expect(dialog.getByText("卡片已加入复习")).toBeVisible();
});

test("two isolated readers preview, reject stale revisions and resolve changed annotations explicitly", async ({
	browser,
	baseURL,
}) => {
	const a = await browser.newPage({ baseURL });
	const b = await browser.newPage({
		baseURL,
		viewport: { width: 320, height: 800 },
	});
	let data = emptyStudy();
	let revision = 1;
	const slug = "knowledge-distillation";
	const key = marksKey(slug);
	const libraryId = "e2e";
	const sync = async (page: Page) => {
		await page.goto("/sync/");
		await page.getByRole("button", { name: "预览同步" }).click();
		await expect(page.getByRole("heading", { name: "同步预览" })).toBeVisible();
	};
	const confirm = (page: Page) =>
		page.getByRole("button", { name: "确认同步" });
	const mark = async (page: Page, note: string) =>
		page.evaluate(
			([key, note]) =>
				localStorage.setItem(
					key,
					JSON.stringify([{ start: 0, quote: "软标签", note }]),
				),
			[key, note],
		);
	for (const page of [a, b]) {
		await page.route("**/api/study/", async (route) => {
			const req = route.request();
			if (req.method() === "GET")
				return route.fulfill({
					json: {
						id: libraryId,
						revision: String(revision),
						csrfToken: "e2e",
						data,
					},
				});
			const body = req.postDataJSON();
			if (body.revision !== String(revision))
				return route.fulfill({ status: 409, json: {} });
			data = body.data;
			revision++;
			return route.fulfill({ json: { saved: true } });
		});
	}
	const card = writeCard({ slug, front: "温度", back: "概率" });
	await a.goto("/sync/");
	await mark(a, "初始");
	await a.evaluate(
		({ shelf, cardsKey, slug, card }) => {
			localStorage.setItem(
				shelf,
				JSON.stringify([{ slug, bookmarkedAt: 5, progress: 38, lastRead: 12 }]),
			);
			localStorage.setItem(cardsKey, JSON.stringify([card]));
			localStorage.setItem("goongmly:research-inbox:v1", "private-inbox");
		},
		{ shelf, cardsKey, slug, card },
	);
	await sync(a);
	await sync(b);
	await expect(a.locator("fieldset")).toHaveCount(4);
	await confirm(a).click();
	await expect(a.getByText(/同步完成/)).toBeVisible();
	await confirm(b).click();
	await expect(b.getByText(/同步库已变化/)).toBeVisible();
	await sync(b);
	await expect(b.locator("fieldset")).toHaveCount(4);
	expect(
		await b.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
	).toBe(true);
	await confirm(b).click();
	await expect(b.getByText(/同步完成/)).toBeVisible();
	const state = await b.evaluate(() => JSON.stringify(localStorage));
	expect(state).toContain(card.id);
	expect(state).not.toContain("private-inbox");
	await mark(a, "第一台");
	await mark(b, "第二台");
	await sync(a);
	await confirm(a).click();
	await expect(a.getByText(/同步完成/)).toBeVisible();
	await sync(b);
	await expect(confirm(b)).toBeDisabled();
	await b.getByRole("button", { name: /第一台/ }).click();
	await confirm(b).click();
	await expect(b.getByText(/同步完成/)).toBeVisible();
	expect(await b.evaluate((key) => localStorage.getItem(key), key)).toContain(
		"第一台",
	);
	await a.close();
	await b.close();
});
