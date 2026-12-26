import { expect, test } from "@playwright/test";
import { readCurrentManifest } from "../../scripts/verify-site";
import { isPublicNote } from "../../src/utils/note-model";

test("six statistics are real SSR values with actual activity date, even without JavaScript", async ({
	browser,
}) => {
	const manifest = await readCurrentManifest("src/content/posts");
	const posts = manifest.records.filter((r) =>
		isPublicNote({ entryId: r.sourcePath, data: r, hasBody: r.hasBody }),
	);
	const categories = new Set(posts.flatMap((r) => r.topics));
	const tags = new Set(
		posts.flatMap((r) =>
			(r.tags ?? []).map((tag) => tag.trim()).filter(Boolean),
		),
	);
	const latest = posts
		.flatMap((r) => [r.date, r.updatedAt])
		.filter(Boolean)
		.sort()
		.at(-1);
	if (!latest) throw new Error("Expected dated notes in the public manifest");
	const context = await browser.newContext({
		javaScriptEnabled: false,
		viewport: { width: 1440, height: 900 },
	});
	const page = await context.newPage();
	for (const path of ["/", "/papers/"]) {
		await page.goto(path);
		const stats = page.locator("[data-site-stats]");
		await expect(stats).toBeVisible();
		for (const [id, value] of [
			["articles", posts.length],
			["categories", categories.size],
			["tags", tags.size],
		] as const)
			await expect(stats.locator(`[data-stat-id="${id}"]`)).toHaveText(
				value.toLocaleString("en-US"),
			);
		expect(
			Number(
				(
					await stats.locator('[data-stat-id="words"]').textContent()
				)?.replaceAll(",", ""),
			),
		).toBeGreaterThan(7978);
		expect(
			Number(
				await stats.locator('[data-stat-id="running-days"]').textContent(),
			),
		).toBeGreaterThan(640);
		await expect(stats.locator("time")).toHaveAttribute(
			"datetime",
			`${latest}T00:00:00.000Z`,
		);
		await expect(stats).toContainText(latest);
	}
	await context.close();
});
test("client calendar is Shanghai in every browser timezone and advances across midnight", async ({
	browser,
}) => {
	for (const timezoneId of ["America/Los_Angeles", "Asia/Tokyo"]) {
		const context = await browser.newContext({
			timezoneId,
			viewport: { width: 1440, height: 900 },
		});
		const page = await context.newPage();
		await page.clock.install({ time: new Date("2026-10-03T15:59:59Z") });
		await page.goto("/papers/");
		await expect(page.locator('[data-stat-id="running-days"]')).toHaveText(
			"640",
		);
		await page.clock.fastForward(61000);
		await expect(page.locator('[data-stat-id="running-days"]')).toHaveText(
			"641",
		);
		await context.close();
	}
});
