import { expect, type Page, test } from "@playwright/test";

const paper = "/notes/rua-arena-reading/";

async function selectText(page: Page) {
	return page
		.locator(".note-body p")
		.filter({ hasText: "RUA-Arena" })
		.first()
		.evaluate((el) => {
			el.scrollIntoView({ block: "center", behavior: "instant" });
			const text = document
				.createTreeWalker(el, NodeFilter.SHOW_TEXT)
				.nextNode();
			if (!text) throw new Error("Expected a paragraph with text");
			const range = new Range();
			range.setStart(text, 0);
			range.setEnd(text, 9);
			const selected = window.getSelection();
			selected?.removeAllRanges();
			selected?.addRange(range);
			const rect = range.getClientRects()[0];
			return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
		});
}

test("selection cancel and Escape return to reading without saving a draft", async ({
	page,
}) => {
	await page.goto(paper);
	const tools = page.locator("reading-tools");
	await expect(tools).toBeVisible();
	const popup = tools.locator(".reader-selection");
	const dialog = tools.getByRole("dialog");
	for (const useEscape of [false, true]) {
		await selectText(page);
		await expect(popup).toBeVisible();
		if (useEscape) await page.keyboard.press("Escape");
		else await popup.getByRole("button", { name: "取消", exact: true }).click();
		await expect(popup).toBeHidden();
		expect(await page.evaluate(() => getSelection()?.toString())).toBe("");
		await selectText(page);
		await popup.getByRole("button", { name: "写批注" }).click();
		await dialog.getByLabel("私人批注").fill("未保存的草稿");
		if (useEscape) await page.keyboard.press("Escape");
		else
			await dialog.getByRole("button", { name: "取消", exact: true }).click();
		await expect(dialog).toBeHidden();
		await expect(popup).toBeHidden();
		await expect(tools.locator("[data-notes]")).toHaveText("批注");
	}
});

test.describe("touch annotation controls", () => {
	test.use({ hasTouch: true, viewport: { width: 320, height: 740 } });
	test("tap a highlight to remove a note independently, reselect to undo the line", async ({
		page,
	}) => {
		await page.goto(paper);
		const tools = page.locator("reading-tools");
		await expect(tools).toBeVisible();
		const popup = tools.locator(".reader-selection");
		const dialog = tools.getByRole("dialog");
		const { x, y } = await selectText(page);
		await popup.getByRole("button", { name: "划线", exact: true }).tap();
		await expect(tools.locator("[data-notes]")).toContainText("1");
		await page.touchscreen.tap(x, y);
		await expect(popup.getByRole("button", { name: "取消划线" })).toBeVisible();
		await popup.getByRole("button", { name: "写批注" }).tap();
		await dialog.getByLabel("私人批注").fill("需要保留的内容");
		await dialog.getByRole("button", { name: "保存" }).tap();
		await expect(dialog).toBeHidden();
		await page.touchscreen.tap(x, y);
		await expect(popup.getByRole("button", { name: "编辑批注" })).toBeVisible();
		expect(
			await popup.evaluate((el) => el.getBoundingClientRect().right),
		).toBeLessThanOrEqual(320);
		page.once("dialog", (d) => d.dismiss());
		await popup.getByRole("button", { name: "删除整条" }).tap();
		await popup.getByRole("button", { name: "编辑批注" }).tap();
		await expect(dialog.getByLabel("私人批注")).toHaveValue("需要保留的内容");
		await dialog.getByRole("button", { name: "取消", exact: true }).tap();
		await page.touchscreen.tap(x, y);
		page.once("dialog", (d) => d.accept());
		await popup.getByRole("button", { name: "取消批注" }).tap();
		// Wait for the cross-tab write to complete before destroying the page.
		await expect(popup).toBeHidden();
		await page.reload();
		await expect(tools.locator("[data-notes]")).toContainText("1");
		await selectText(page);
		await expect(popup.getByRole("button", { name: "写批注" })).toBeVisible();
		await popup.getByRole("button", { name: "取消划线" }).tap();
		await expect(tools.locator("[data-notes]")).toHaveText("批注");
		expect(await page.evaluate(() => CSS.highlights.has("reader-marks"))).toBe(
			false,
		);
	});
});

test("bookmarks survive soft navigation and progress is restored only on request", async ({
	page,
}) => {
	await page.goto("/courses/japanese/");
	const first = "/notes/japanese-lec1-gojuon/";
	await page.locator(`main a[href="${first}"]:visible`).first().click();
	const bookmark = page.locator("reading-tools [data-bookmark]");
	await expect(bookmark).toHaveAttribute("aria-pressed", "false");
	await bookmark.click();
	await expect(bookmark).toHaveAttribute("aria-pressed", "true");
	await page.getByRole("link", { name: /下一讲/ }).click();
	await expect(bookmark).toHaveAttribute("aria-pressed", "false");
	await page.goto(first);
	await expect(bookmark).toHaveAttribute("aria-pressed", "true");
	await page.goto(paper);
	await expect(bookmark).toBeVisible();
	await page.evaluate(() =>
		window.scrollTo({ top: 1800, behavior: "instant" }),
	);
	await expect
		.poll(() =>
			page.evaluate(
				() =>
					JSON.parse(localStorage.getItem("goongmly:reading:v1") ?? "[]").find(
						(item: { slug: string }) => item.slug === "rua-arena-reading",
					)?.progress,
			),
		)
		.toBeGreaterThan(0);
	await page.goto(first);
	await page.goto(paper);
	const resume = page.getByRole("button", { name: /继续阅读/ });
	await expect(resume).toBeVisible();
	await resume.click();
	await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(500);
	await page.goto(first);
	await page.goto(`${paper}#continue`);
	await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(500);
	await expect(resume).toBeHidden();
});

test("selection highlights and notes stay local, editable and separate for each article", async ({
	page,
}) => {
	await page.goto(paper);
	const tools = page.locator("reading-tools");
	await expect(tools).toBeVisible();
	const paragraph = page
		.locator(".note-body p")
		.filter({ hasText: "RUA-Arena" })
		.first();
	const quote = await paragraph.evaluate((el) => {
		el.scrollIntoView({ block: "center" });
		const range = new Range();
		range.selectNodeContents(el);
		const selection = getSelection();
		selection?.removeAllRanges();
		selection?.addRange(range);
		return range.toString();
	});
	await tools.getByRole("button", { name: "写批注" }).click();
	const dialog = tools.getByRole("dialog");
	await expect(dialog.locator("form blockquote")).toHaveText(quote);
	await dialog.getByLabel("私人批注").fill("我的 <b>批注</b>");
	await dialog.getByRole("button", { name: "保存" }).click();
	await expect(dialog).toBeHidden();
	await page.reload();
	await expect(tools.locator("[data-notes]")).toContainText("1");
	await expect
		.poll(() => page.evaluate(() => CSS.highlights.get("reader-marks")?.size))
		.toBe(1);
	await tools.locator("[data-notes]").click();
	await expect(dialog.locator("section p")).toHaveText("我的 <b>批注</b>");
	await dialog.getByRole("button", { name: "取消划线" }).click();
	await expect(dialog.getByRole("button", { name: "恢复划线" })).toBeVisible();
	expect(await page.evaluate(() => CSS.highlights.has("reader-marks"))).toBe(
		false,
	);
	await page.reload();
	await tools.locator("[data-notes]").click();
	await expect(dialog.locator("section p")).toHaveText("我的 <b>批注</b>");
	await dialog.getByRole("button", { name: "恢复划线" }).click();
	await expect(dialog.getByRole("button", { name: "取消划线" })).toBeVisible();
	expect(
		await page.evaluate(() => CSS.highlights.get("reader-marks")?.size),
	).toBe(1);
	await dialog.getByRole("button", { name: "编辑" }).click();
	await dialog.getByLabel("私人批注").fill("不保存");
	await dialog.getByRole("button", { name: "取消", exact: true }).click();
	await expect(dialog.locator("section p")).toHaveText("我的 <b>批注</b>");
	await dialog.getByRole("button", { name: "编辑" }).click();
	await dialog.getByLabel("私人批注").fill("更新");
	await dialog.getByRole("button", { name: "保存" }).click();
	await expect(dialog).toBeHidden();
	await page.goto("/notes/mcp/");
	await expect(tools.locator("[data-notes]")).toHaveText("批注");
	await page.goto(paper);
	await tools.locator("[data-notes]").click();
	await expect(dialog.locator("section p")).toHaveText("更新");
	page.once("dialog", (dlg) => dlg.accept());
	await dialog.getByRole("button", { name: "删除" }).click();
	await expect(dialog.locator("section")).toHaveCount(0);
	await page.keyboard.press("Escape");
	await expect(dialog).toBeHidden();
	expect(await page.evaluate(() => CSS.highlights.has("reader-marks"))).toBe(
		false,
	);
});

test("PDF comparison validates the file and switches the divider axis on phones", async ({
	page,
}) => {
	await page.goto(paper);
	const tools = page.locator("reading-tools");
	await expect(tools).toBeVisible();
	const file = tools.locator('input[type="file"]');
	await file.setInputFiles({
		name: "not-a.pdf",
		mimeType: "application/pdf",
		buffer: Buffer.from("bad"),
	});
	await expect(tools.getByRole("status")).toContainText("不是 PDF");
	const pdf = await page.pdf();
	await file.setInputFiles({
		name: "local.pdf",
		mimeType: "application/pdf",
		buffer: pdf,
	});
	const panel = tools.getByRole("complementary", { name: "本地 PDF 对照" });
	await expect(panel.locator("iframe")).toHaveAttribute("src", /^blob:/);
	await expect(panel.getByRole("link", { name: "打开原文" })).toHaveAttribute(
		"href",
		/^https:/,
	);
	const divider = panel.getByRole("separator");
	await divider.press("ArrowRight");
	await expect(divider).toHaveAttribute("aria-valuenow", "50");
	await page.setViewportSize({ width: 390, height: 844 });
	await expect(divider).toHaveAttribute("aria-orientation", "horizontal");
	await divider.press("ArrowUp");
	await expect(divider).toHaveAttribute("aria-valuenow", "48");
	expect(
		await page.evaluate(
			() => document.documentElement.scrollWidth <= innerWidth,
		),
	).toBe(true);
	await page.keyboard.press("Escape");
	await expect(panel).toBeHidden();
	await expect(page.locator("html")).not.toHaveClass(/reader-split/);
	await expect(tools.locator("[data-open-pdf]")).toBeFocused();
});

test("local find navigates matches and exposes the original TeX for copying", async ({
	page,
	context,
}) => {
	await page.goto("/notes/reinforcement-learning-lec1-basic-concepts/");
	const tools = page.locator("reading-tools");
	await tools.getByRole("button", { name: "文内查找" }).click();
	const search = tools.getByRole("search");
	const input = search.getByRole("searchbox");
	await input.fill("bound");
	await expect(search.locator("span").first()).toHaveText(/^1\/[1-9]/);
	await input.fill("r_{bound} =-1");
	await expect(search.getByLabel("LaTeX 源码")).toHaveValue("r_{bound} =-1");
	await context.grantPermissions(["clipboard-write", "clipboard-read"]);
	await search.getByRole("button", { name: "复制 LaTeX" }).click();
	await expect(search.getByRole("button", { name: "已复制" })).toBeVisible();
	expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
		"r_{bound} =-1",
	);
	await page.keyboard.press("Escape");
	await expect(search).toBeHidden();
	expect(await page.evaluate(() => CSS.highlights.has("reader-found"))).toBe(
		false,
	);
});
