import { expect, test } from "@playwright/test";
import { glossary } from "../../src/data/glossary";

const note = "/notes/deep-learning-computer-vision-lec8/";
const selector = '.note-body [data-concept="transformer"]';

test("the glossary intersects topic, initial and bilingual name filters and links to notes", async ({
	page,
}) => {
	await page.goto("/glossary/");
	const glossaryPage = page.locator("concept-dictionary");
	const entries = glossaryPage.locator("article:visible");
	await expect(entries).toHaveCount(glossary.length);
	expect(
		await entries.evaluateAll((rows) =>
			rows.every((row) => row.querySelector('a[href^="/notes/"]')),
		),
	).toBe(true);
	const search = glossaryPage.getByRole("searchbox");
	await search.fill("vLa");
	await expect(entries).toHaveCount(1);
	await expect(entries).toContainText("视觉语言动作模型");
	await search.fill("");
	await glossaryPage
		.getByRole("combobox")
		.selectOption("reinforcement-learning");
	await glossaryPage.getByRole("button", { name: "B", exact: true }).click();
	await expect(entries).toHaveCount(1);
	await expect(entries).toContainText("贝尔曼方程");
	await expect(entries.locator("math")).toBeVisible();
	await search.fill("机器");
	await expect(glossaryPage.getByRole("status")).toContainText("没有符合条件");
	await glossaryPage.getByRole("button", { name: "清除筛选" }).click();
	await expect(entries).toHaveCount(glossary.length);
	await search.fill("Transformer");
	await entries.locator(`a[href="${note}"]`).click();
	await expect(page.locator(selector)).toHaveAttribute("role", "button");
});

test("a first occurrence supports hover, keyboard, dismissal and deep-link navigation", async ({
	page,
}) => {
	await page.goto(note);
	await page.waitForFunction(() => !!window.swup);
	await page.evaluate(() => window.scrollTo({ top: 180, behavior: "instant" }));
	const term = page.locator(selector);
	await expect(term).toHaveCount(1);
	await expect(
		page.locator(".note-body :is(a,h1,h2,h3,code,.katex) [data-concept]"),
	).toHaveCount(0);
	const popup = page.getByRole("dialog", { name: "概念解释" });
	await term.hover();
	await expect(popup).toBeVisible();
	await expect(popup).toContainText("Transformer 架构");
	await page.keyboard.press("Escape");
	await expect(popup).toBeHidden();
	await term.focus();
	await expect(popup).toBeVisible();
	await term.press("Enter");
	await expect(
		popup.getByRole("button", { name: "关闭概念解释" }),
	).toBeFocused();
	await page.keyboard.press("Escape");
	await expect(term).toBeFocused();
	await term.press("Space");
	await popup.getByRole("link", { name: "查看词条" }).click();
	await expect(page).toHaveURL(/\/glossary\/#transformer$/);
	await expect(page.locator("article#transformer")).toBeInViewport();
	await page.goBack();
	await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(180);
	await expect(term).toBeInViewport();
	await term.click();
	await expect(popup).toBeVisible();
	await term.click();
	await expect(popup).toBeHidden();
	await page.keyboard.press("Tab");
	const distantTerm = page.locator('.note-body [data-concept="cross-entropy"]');
	await distantTerm.focus();
	await expect(distantTerm).toBeInViewport();
	await expect(popup).toContainText("交叉熵");
	await expect(popup).toBeInViewport();
});

test("a scroll queued before opening a definition doesn't dismiss it, but a new scroll does", async ({
	page,
}) => {
	await page.goto(note);
	const term = page.locator(selector);
	await expect(term).toHaveAttribute("role", "button");
	const popup = page.getByRole("dialog", { name: "概念解释" });
	// Jump and click in one frame, before the browser delivers that scroll event.
	await term.evaluate(
		(el) =>
			new Promise<void>((resolve) => {
				window.addEventListener("scroll", () => resolve(), { once: true });
				window.scrollTo({ top: 120, behavior: "instant" });
				(el as HTMLElement).click();
			}),
	);
	await expect(popup).toBeVisible();
	await page.evaluate(() => window.scrollBy({ top: 40, behavior: "instant" }));
	await expect(popup).toBeHidden();
});

test("annotations and in-page search still span the first term after reload", async ({
	page,
}) => {
	await page.goto(note);
	const term = page.locator(selector);
	const text = await term.evaluate((el) => {
		const paragraph = el.closest("p");
		if (!paragraph) throw new Error("missing prose");
		paragraph.scrollIntoView({ block: "center", behavior: "instant" });
		const range = new Range();
		range.selectNodeContents(paragraph);
		const selection = window.getSelection();
		selection?.removeAllRanges();
		selection?.addRange(range);
		return range.toString();
	});
	const tools = page.locator("reading-tools");
	await tools
		.locator(".reader-selection")
		.getByRole("button", { name: "划线", exact: true })
		.click();
	await expect(tools.locator("[data-notes]")).toContainText("1");
	await page.reload();
	await expect
		.poll(() =>
			page.evaluate(() =>
				CSS.highlights.get("reader-marks")?.values().next().value?.toString(),
			),
		)
		.toBe(text);
	await tools.locator("[data-find]").click();
	const find = tools.locator(".reader-find");
	const query = "原语；Transformer 是处处";
	await find.getByRole("searchbox").fill(query);
	await expect(find.locator("span")).toHaveText("1/1");
	expect(
		await page.evaluate(() =>
			CSS.highlights.get("reader-found")?.values().next().value?.toString(),
		),
	).toBe(query);
});

test.describe("small touch screen", () => {
	test.use({ hasTouch: true, viewport: { width: 320, height: 740 } });
	test("tap opens an explanation within the viewport and the close button returns to the note", async ({
		page,
	}) => {
		await page.goto(note);
		const term = page.locator(selector);
		await term.tap();
		const popup = page.getByRole("dialog", { name: "概念解释" });
		await expect(popup).toBeVisible();
		expect(
			await popup.evaluate((el) => {
				const rect = el.getBoundingClientRect();
				return (
					rect.left >= 0 &&
					rect.top >= 0 &&
					rect.right <= innerWidth &&
					rect.bottom <= innerHeight
				);
			}),
		).toBe(true);
		await popup.getByRole("button", { name: "关闭概念解释" }).tap();
		await expect(popup).toBeHidden();
		await expect(term).toHaveAttribute("aria-expanded", "false");
	});
});
