import { expect, test } from "@playwright/test";
import { visitsKey } from "../../src/utils/daily-reading";
import { shelf } from "../../src/utils/reader-store";
import { inboxKey } from "../../src/utils/research-inbox";

test("archive exposes 365 days, date selection, keyboard navigation and mobile sizing", async ({
	page,
}) => {
	await page.clock.setFixedTime(new Date("2026-12-10T12:00:00Z"));
	await page.goto("/archive/#activity");
	const chart = page.getByRole("region", { name: "学习热力图" });
	await expect(chart.locator("[data-date]")).toHaveCount(365);
	await chart.getByRole("button", { name: "论文阅读" }).click();
	await chart.locator('[data-date="2026-12-09"]').click();
	await expect(chart.getByRole("link", { name: /Next-WAM/ })).toHaveAttribute(
		"href",
		"/notes/next-wam-reading/",
	);
	await page.keyboard.press("ArrowUp");
	await expect(chart.getByLabel("查看日期")).toHaveValue("2026-12-08");
	await chart.getByLabel("查看日期").fill("2026-12-09");
	await expect(chart.getByRole("link", { name: /Next-WAM/ })).toBeVisible();
	await chart.getByRole("button", { name: "新增笔记字数" }).click();
	await expect(chart.locator("header")).toContainText("字");
	await chart.getByRole("button", { name: "科研日志" }).click();
	await expect(chart.locator("header")).toContainText("篇");
	for (const width of [320, 390, 768, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		expect(
			await chart.evaluate(
				(root) =>
					document.documentElement.scrollWidth <= innerWidth + 1 &&
					root.clientWidth <=
						(root.closest(".knowledge-layout-content")?.clientWidth ?? 0) + 1,
			),
			String(width),
		).toBeTruthy();
	}
});

test("reading on multiple days is retained and progress still saves with corrupt history", async ({
	page,
}) => {
	const path = "/notes/next-wam-reading/";
	const visit = async (day: string): Promise<void> => {
		await page.clock.setFixedTime(new Date(`${day}T12:00:00Z`));
		await page.goto(path);
		await expect
			.poll(() =>
				page.evaluate(
					(key) =>
						JSON.parse(localStorage.getItem(key) ?? "[]").at(0)?.lastRead,
					shelf,
				),
			)
			.toBe(Date.parse(`${day}T12:00:00Z`));
	};
	await visit("2026-12-10");
	await visit("2026-12-11");
	await page.goto("/archive/");
	const chart = page.getByRole("region", { name: "学习热力图" });
	await chart.getByRole("button", { name: "个人阅读" }).click();
	await expect(chart.locator("header strong")).toHaveText("2");
	await chart.locator('[data-date="2026-12-10"]').click();
	await expect(chart.getByRole("link", { name: /Next-WAM/ })).toHaveAttribute(
		"href",
		path,
	);
	await page.evaluate((key) => localStorage.setItem(key, "broken"), visitsKey);
	await visit("2026-12-12");
	await page.goto("/archive/");
	await chart.getByRole("button", { name: "个人阅读" }).click();
	await expect(chart.getByRole("alert")).toBeVisible();
	expect(
		await page.evaluate((key) => localStorage.getItem(key), visitsKey),
	).toBe("broken");
});

test("research inbox links papers and handles progress, search, archive and deletion locally", async ({
	page,
}) => {
	await page.goto("/research/inbox/");
	const desk = page.locator(".research-desk");
	await desk
		.getByLabel("来源链接")
		.fill("https://arxiv.org/pdf/2612.05971v1.pdf");
	await desk.getByRole("button", { name: "关联这篇笔记" }).click();
	await desk.getByRole("button", { name: "加入收件箱" }).click();
	const item = desk.getByRole("article", { name: /Next-WAM/ });
	await expect(item.getByRole("link", { name: /Next-WAM/ })).toHaveAttribute(
		"href",
		"/notes/next-wam-reading/",
	);
	await expect(item.getByRole("link", { name: /解析树/ })).toHaveAttribute(
		"href",
		/^https:\/\/alidocs\.dingtalk\.com\//,
	);
	await page.reload();
	await item.getByRole("button", { name: "推进至待读" }).click();
	await expect(
		item.getByRole("button", { name: "推进至仅看解析树" }),
	).toBeVisible();
	await item.getByRole("button", { name: "编辑" }).click();
	await desk.getByRole("combobox", { name: "进度" }).selectOption("noted");
	await desk.getByRole("button", { name: "保存修改" }).click();
	await item.getByRole("button", { name: "推进至已复现" }).click();
	await expect(item.locator(".hint")).toHaveText("已复现");
	await item.getByRole("button", { name: "移入归档" }).click();
	await expect(item).toHaveCount(0);
	await desk
		.getByRole("combobox", { name: "类别", exact: true })
		.selectOption("idea");
	await desk.getByLabel("标题或想法").fill("验证另一种对照组");
	await desk.getByRole("button", { name: "加入收件箱" }).click();
	await expect(desk.getByRole("article", { name: /对照组/ })).toBeVisible();
	await desk.getByLabel("搜索收件箱").fill("missing");
	await expect(desk.getByText("没有匹配的记录。")).toBeVisible();
	await desk.getByLabel("搜索收件箱").clear();
	await desk.getByRole("button", { name: /^归档/ }).click();
	await expect(item).toBeVisible();
	await page.setViewportSize({ width: 320, height: 780 });
	expect(
		await page.evaluate(
			() => document.documentElement.scrollWidth <= innerWidth + 1,
		),
	).toBeTruthy();
	page.once("dialog", (dialog) => dialog.accept());
	await item.getByRole("button", { name: "删除" }).click();
	await expect(item).toHaveCount(0);
	const entries = await page.evaluate(
		(key) => JSON.parse(localStorage.getItem(key) ?? "[]"),
		inboxKey,
	);
	expect(entries).toMatchObject([
		{ kind: "idea", stage: "pending", title: "验证另一种对照组" },
	]);
});

test("two inbox tabs cannot save equivalent arXiv links while queued for the same lock", async ({
	page,
	context,
}) => {
	const other = await context.newPage();
	await page.goto("/research/inbox/");
	await other.goto("/research/inbox/");
	await page.getByLabel("来源链接").fill("arXiv:1706.03762v1");
	const pdf = "https://arxiv.org/pdf/1706.03762v3.pdf";
	await other.getByLabel("来源链接").fill(pdf);

	// Both forms see an empty inbox. Hold the real writer lock until both saves queue.
	const lock = "goongmly:annotations";
	await page.evaluate(
		(name) =>
			new Promise<void>((ready) => {
				void navigator.locks.request(
					name,
					() =>
						new Promise<void>((release) => {
							window.addEventListener("release-inbox", () => release(), {
								once: true,
							});
							ready();
						}),
				);
			}),
		lock,
	);
	try {
		for (const [index, tab] of [page, other].entries()) {
			await tab.getByRole("button", { name: "加入收件箱" }).click();
			await expect
				.poll(() =>
					page.evaluate(
						async (name) =>
							(await navigator.locks.query()).pending?.filter(
								(l) => l.name === name,
							).length,
						lock,
					),
				)
				.toBe(index + 1);
		}
	} finally {
		await page.evaluate(() => window.dispatchEvent(new Event("release-inbox")));
	}
	await expect(
		other.locator(".research-desk").getByRole("alert"),
	).toContainText("已在收件箱中收录");
	await expect(other.getByLabel("来源链接")).toHaveValue(pdf);
	await expect(page.locator(".research-desk article")).toHaveCount(1);
	expect(
		await page.evaluate(
			(key) => JSON.parse(localStorage.getItem(key) ?? "[]"),
			inboxKey,
		),
	).toMatchObject([{ url: "https://arxiv.org/abs/1706.03762v1" }]);
	await other.close();
});
