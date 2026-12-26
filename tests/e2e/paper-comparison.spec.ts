import { expect, test } from "@playwright/test";

test("compare only recorded material and retain partial selections when filtering", async ({
	page,
}) => {
	await page.route("**/api/paper-library.json", async (route) => {
		const response = await route.fetch();
		const rows = await response.json();
		const partial = rows.find(
			(r: { slug: string }) => r.slug === "rua-arena-reading",
		);
		partial.paper.comparison = { task: "评测机器人" };
		await route.fulfill({ response, json: rows });
	});
	await page.goto("/papers/?view=library&q=2612.37516");
	const library = page.getByRole("table", { name: "论文库", exact: true });
	const filter = page.getByRole("button", { name: "仅看对比资料齐全" });
	await expect(library).toContainText("对比 1/6");
	await library.getByRole("checkbox").first().check();
	await filter.click();
	await expect(library).toBeHidden();
	for (const title of ["Narcissus", "RL-VLM-F"]) {
		await page.getByLabel("查找论文").fill(title);
		const row = library.getByRole("row").filter({ hasText: title });
		await expect(row).toContainText("对比 6/6");
		await row.getByRole("checkbox").check();
	}
	await expect(page).toHaveURL(/detail=full/);
	await page.reload();
	await expect(filter).toHaveAttribute("aria-pressed", "true");
	const table = page.getByRole("table", { name: "论文对比表", exact: true });
	await expect(table.getByRole("columnheader")).toHaveCount(4);
	await expect(table).toContainText("作者仅看解析树");
	await expect(table).toContainText("评测机器人");
	await expect(table.getByText("笔记未记录")).toHaveCount(5);
	await page.getByRole("button", { name: "重置筛选" }).click();
	await expect(filter).toHaveAttribute("aria-pressed", "false");
	await expect(page).not.toHaveURL(/detail=full/);
	await expect(table).toBeVisible();
});
