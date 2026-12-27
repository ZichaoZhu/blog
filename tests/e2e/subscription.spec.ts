import { expect, test } from "@playwright/test";

for (const format of ["rss", "atom"]) {
	test(`${format} copies once per click and restores its label after rapid clicks and navigation`, async ({
		page,
	}) => {
		const writes: string[] = [];
		await page.exposeFunction("recordCopy", (url: string) => {
			writes.push(url);
			if (writes.length === 3) throw new Error("Clipboard access denied");
		});
		await page.addInitScript(() => {
			Object.defineProperty(navigator, "clipboard", {
				value: {
					writeText: (
						window as Window & { recordCopy: (url: string) => Promise<void> }
					).recordCopy,
				},
			});
		});
		await page.clock.install();
		await page.goto(`/${format}/`);
		await page.waitForFunction(() => !!window.swup?.hooks);
		const button = page.locator(`#copy-${format}-btn`);
		const label = await button.innerText();
		const copied = new RegExp(format, "i");
		const url = (await page.locator("main code").first().innerText()).trim();
		expect(new URL(url).pathname).toBe(`/${format}.xml`);
		const posts = page.locator("main .post-card-title");
		await expect(posts).toHaveCount(6);

		await button.click();
		await expect(button).toHaveText(copied);
		await button.click();
		await expect.poll(() => writes.length).toBe(2);
		await page.clock.fastForward(2100);
		await expect(button).toHaveText(label);

		await button.click();
		await expect(button).toContainText("复制失败");
		await posts.first().click();
		await expect(page).toHaveURL(/\/notes\//);
		await expect(page.locator(".note-body")).toBeVisible();
		await page.waitForFunction(() => window.swup?.navigating !== true);
		await page.goBack();
		await expect(button).toHaveText(label);
		await button.click();
		await expect(button).toHaveText(copied);
		await page.clock.fastForward(2100);
		await expect(button).toHaveText(label);
		expect(writes).toEqual([url, url, url, url]);
	});
}
