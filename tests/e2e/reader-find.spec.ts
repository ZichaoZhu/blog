import { expect, type Page, test } from "@playwright/test";

const paper = "/notes/rua-arena-reading/";

test("article search spans inline markup but stops at paragraphs and table cells", async ({
	page,
}) => {
	await page.goto(paper);
	await page.locator("[data-find]").click();
	const box = page.locator(".reader-find");
	const input = box.getByRole("searchbox");
	for (const q of [
		"改指令只换说法",
		"图 3 第一行",
		"所有任务都在 NVIDIA Isaac Sim 中完成",
	]) {
		await input.fill(q);
		await expect(box.locator("span")).toHaveText("1/1");
		expect(
			await page.evaluate(() =>
				CSS.highlights.get("reader-found")?.values().next().value?.toString(),
			),
		).toBe(q);
	}
	for (const q of ["操作能力单臂任务", "？执行框架", "？ 执行框架"]) {
		await input.fill(q);
		await expect(box.locator("span")).toHaveText("0/0");
	}
	await input.fill("改指令");
	await input.press("Enter");
	await expect(box.locator("span")).toHaveText("2/2");
	await input.press("Shift+Enter");
	await expect(box.locator("span")).toHaveText("1/2");
	await input.press("Escape");
	await expect(page.locator("[data-find]")).toBeFocused();
});

async function expectVisibleMatch(page: Page) {
	await expect
		.poll(() =>
			page.evaluate(() => {
				const hit = CSS.highlights.get("reader-found")?.values().next().value;
				if (!(hit instanceof Range)) return false;
				const rect = hit.getBoundingClientRect();
				const toolbar = document
					.querySelector(".reader-find")
					?.getBoundingClientRect();
				if (!toolbar) return false;
				const center = (toolbar.bottom + window.innerHeight) / 2;
				return (
					rect.top > toolbar.bottom &&
					rect.bottom < window.innerHeight &&
					Math.abs((rect.top + rect.bottom) / 2 - center) < 3
				);
			}),
		)
		.toBe(true);
}

test("PDF comparison keeps the current hit in the reading pane when the split or orientation changes", async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto(paper);
	const tools = page.locator("reading-tools");
	await expect(tools).toBeVisible();
	await tools.locator("input[type=file]").setInputFiles({
		name: "paper.pdf",
		mimeType: "application/pdf",
		buffer: await page.pdf(),
	});
	const divider = tools.getByRole("separator");
	await expect(divider).toHaveAttribute("aria-valuenow", "48");
	await tools.locator("[data-find]").click();
	const input = tools.getByRole("searchbox");
	await input.fill("NVIDIA Isaac Sim");
	await expectVisibleMatch(page);
	await divider.press("End");
	await expect(divider).toHaveAttribute("aria-valuenow", "65");
	await expectVisibleMatch(page);
	await input.fill("主榜上");
	await input.press("Enter");
	await expectVisibleMatch(page);
	await input.press("Shift+Enter");
	await expectVisibleMatch(page);
	await divider.press("Home");
	await expect(divider).toHaveAttribute("aria-valuenow", "30");
	await expectVisibleMatch(page);
	await divider.hover();
	await page.mouse.down();
	await page.mouse.move(195, 650, { steps: 5 });
	await page.mouse.up();
	await expect(divider).toHaveAttribute("aria-valuenow", "65");
	await expectVisibleMatch(page);
	await page.setViewportSize({ width: 844, height: 390 });
	await expectVisibleMatch(page);
	await tools.locator("[data-close-pdf]").click();
	await expectVisibleMatch(page);
});

test("a formula is one hit and stays below its TeX controls in a short viewport", async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 400 });
	await page.goto("/notes/reinforcement-learning-lec1-basic-concepts/");
	await page.locator("[data-find]").click();
	const box = page.locator(".reader-find");
	await box.getByRole("searchbox").fill("r_{bound} =-1");
	await expect(box.locator("span")).toHaveText("1/1");
	await expect(box.getByLabel("LaTeX 源码")).toHaveValue("r_{bound} =-1");
	await expectVisibleMatch(page);
});
