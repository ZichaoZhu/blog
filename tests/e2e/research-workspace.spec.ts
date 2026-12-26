import { expect, test } from "@playwright/test";

test("private follow-up is editable, survives a reload and does not change the original", async ({
	page,
}) => {
	await page.goto("/notes/knowledge-distillation/");
	await page.getByRole("link", { name: /跟进研究问题/ }).click();
	const form = page.locator(".research-desk form");
	await expect(form.getByLabel("研究问题", { exact: true })).toHaveValue(
		/教师模型/,
	);
	await form.getByLabel("研究问题", { exact: true }).fill("只在本机的假设");
	await form.getByLabel("进展").selectOption("running");
	await form.getByText(/关联笔记 ·/).click();
	await form.getByRole("searchbox").fill("pi0-reading");
	await form.getByRole("checkbox", { name: /π0/ }).check();
	await form.getByText("保存到本机").click();
	await expect(page.locator(".research-desk article")).toHaveCount(3);
	await expect(page).toHaveURL(/\/research\/questions\/$/);
	await page.reload();
	const row = page
		.locator(".research-desk article")
		.filter({ hasText: "只在本机的假设" });
	await expect(row).toContainText("实验中");
	await expect(row.locator('[href="/notes/pi0-reading/"]')).toBeVisible();
	await page.getByLabel("按进展筛选").selectOption("running");
	await expect(page.locator(".research-desk article")).toHaveCount(1);
	await row.getByText("编辑问题").click();
	await form.getByLabel("进展").selectOption("completed");
	await form.getByLabel("结论").fill("实验结论");
	await form.getByText("保存到本机").click();
	await expect(row).toContainText("实验结论");
	await expect(row).toContainText("已解决");
	page.once("dialog", (d) => d.accept());
	await row.getByText("删除").click();
	await expect(row).toHaveCount(0);
	await expect(page.locator(".research-desk article")).toHaveCount(2);
});

test("a stale window cannot overwrite a newer question", async ({
	page,
	context,
}) => {
	await page.goto("/research/questions/");
	await page.getByRole("button", { name: /新建问题/ }).click();
	await page.getByLabel("研究问题", { exact: true }).fill("多窗口问题");
	await page.getByRole("button", { name: "保存到本机" }).click();
	await page.getByText("编辑问题").click();
	const other = await context.newPage();
	await other.goto("/research/questions/");
	await other.getByText("编辑问题").click();
	await other.getByLabel("假设", { exact: true }).fill("在另一个窗口修改");
	await other.getByText("保存到本机").click();
	await expect(other.locator(".research-desk")).toContainText(
		"在另一个窗口修改",
	);
	await page.getByLabel("假设", { exact: true }).fill("旧窗口修改");
	await page.getByText("保存到本机").click();
	await expect(page.locator(".research-desk .error")).toContainText("另一窗口");
	await expect(page.getByLabel("假设", { exact: true })).toHaveValue(
		"旧窗口修改",
	);
});

test("weekly report includes only opted-in excerpts, supports extra notes and restores edited drafts", async ({
	page,
	context,
}) => {
	await context.grantPermissions(["clipboard-read", "clipboard-write"]);
	await page.goto("/reading/");
	await page.evaluate(() =>
		localStorage.setItem(
			"goongmly:annotations:v1:knowledge-distillation",
			JSON.stringify([
				{ start: 5, quote: "本机摘录", note: "带上这条" },
				{ start: 15, quote: "另一句话", note: "不带这条" },
			]),
		),
	);
	await page.locator(".study-nav").getByText("科研周报").click();
	const panel = page.locator(".research-desk");
	const text = panel.getByRole("textbox", { name: "周报草稿" });
	await panel.getByLabel("选择周内任意一天").fill("2026-12-24");
	await panel.getByText("生成草稿", { exact: true }).click();
	await expect(text).toHaveValue(/RUA-Arena/);
	await expect(text).toHaveValue(/主要发现 · 36 道迁移题/);
	await expect(text).not.toHaveValue(/本机摘录|另一句话/);
	await panel.locator("summary").filter({ hasText: "补充其他笔记" }).click();
	await panel.getByRole("searchbox").fill("knowledge-distillation");
	await panel.getByRole("checkbox", { name: "知识蒸馏", exact: true }).check();
	await panel.getByRole("checkbox", { name: /RUA-Arena/ }).uncheck();
	await panel.locator("summary").filter({ hasText: "本机划线与批注" }).click();
	await panel.getByRole("checkbox", { name: /本机摘录/ }).check();
	page.once("dialog", (d) => d.accept());
	await panel.getByText("重新生成草稿").click();
	await expect(text).toHaveValue(/补充 · \[知识蒸馏\]/);
	await expect(text).toHaveValue(/带上这条/);
	await expect(text).toHaveValue(/实验与观察 · 固定教师/);
	await expect(text).not.toHaveValue(/不带这条|RUA-Arena/);
	await text.fill(`${await text.inputValue()}编辑过的总结`);
	await panel.getByText("保存草稿", { exact: true }).click();
	await expect(panel.getByText("已保存到当前浏览器。")).toBeVisible();
	await page.reload();
	await panel.getByLabel("选择周内任意一天").fill("2026-12-24");
	await expect(text).toHaveValue(/编辑过的总结/);
	await panel.getByText("复制 纯文本").click();
	await expect
		.poll(() => page.evaluate(() => navigator.clipboard.readText()))
		.toMatch(/^科研周报/);
	const download = page.waitForEvent("download");
	await panel.getByText("下载 .md").click();
	expect((await download).suggestedFilename()).toBe("科研周报-2026-12-21.md");
	page.once("dialog", (d) => d.accept());
	await panel.getByText("删除草稿").click();
	await expect(text).toHaveValue("");
});

test("evolution links open matching articles and comparisons on a phone", async ({
	page,
}) => {
	await page.setViewportSize({ width: 360, height: 780 });
	await page.goto("/papers/evolution/");
	await page.getByRole("link", { name: /π 系列/ }).click();
	const entry = page.locator("#pi05-reading");
	await expect(entry).toContainText("沿用");
	await expect(entry).toContainText("变化");
	await expect(entry).toContainText("局限");
	await expect(entry.locator("h3 a")).toHaveAttribute(
		"href",
		"/notes/pi05-reading/",
	);
	expect(
		await page.evaluate(() => document.documentElement.scrollWidth),
	).toBeLessThanOrEqual(360);
	await entry.getByText("对比两篇论文").click();
	await expect(page.locator("#paper-comparison")).toContainText("π0.5");
	await page.goto("/papers/evolution/#pi05-reading");
	await entry.getByText("并排读笔记").click();
	await expect(page.locator("iframe[data-note-frame]")).toHaveCount(2);
});
