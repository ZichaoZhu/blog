import { expect, test } from "@playwright/test";

const audio = Buffer.alloc(44 + 8000 * 2 * 60);
audio.write("RIFF", 0);
audio.writeUInt32LE(audio.length - 8, 4);
audio.write("WAVEfmt ", 8);
audio.writeUInt32LE(16, 16);
audio.writeUInt16LE(1, 20);
audio.writeUInt16LE(1, 22);
audio.writeUInt32LE(8000, 24);
audio.writeUInt32LE(16000, 28);
audio.writeUInt16LE(2, 32);
audio.writeUInt16LE(16, 34);
audio.write("data", 36);
audio.writeUInt32LE(audio.length - 44, 40);
test("context, lectures and TOC follow soft navigation without restarting music", async ({
	page,
}) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.route("**/*.mp4", (r) => r.abort());
	await page.route("**/*.mp3", (r) =>
		r.fulfill({ body: audio, contentType: "audio/wav" }),
	);
	await page.goto("/papers/");
	const stats = page.locator("[data-site-stats]");
	await expect(page.locator("#topic-nav-sidebar")).toContainText("论文主题");
	await expect(stats).toHaveCount(1);
	const count = await stats.locator('[data-stat-id="articles"]').innerText();
	await page.locator("#music-player-switch").click();
	await page.locator("#music-nav-panel .btn-play").click();
	const player = page.locator("audio");
	await expect
		.poll(() => player.evaluate((a: HTMLAudioElement) => a.paused))
		.toBe(false);
	const audioInstance = await player.elementHandle();
	const start = await player.evaluate((a: HTMLAudioElement) => a.currentTime);
	await page
		.locator('main .topic-groups a[href="/papers/topics/robotics/"]')
		.click();
	await expect(
		page.locator('#topic-nav-sidebar [aria-current="page"]'),
	).toHaveText(/机器人/);
	await page.locator("main .post-card-title").first().click();
	await expect(
		page.locator('.article-topics-list a[href="/topics/robotics/"]'),
	).toBeVisible();
	await expect(page.locator("#sidebar-toc-content a")).not.toHaveCount(0);
	await expect(stats).toHaveCount(0);
	for (let i = 0; i < 10; i++) {
		const target = i % 2 ? "/courses/" : "/research/";
		await page.locator(`#navbar .nav-links a[href="${target}"]`).click();
		await expect(page.locator("h1")).toHaveText(i % 2 ? "课程" : "研究");
		await expect(stats).toHaveCount(1);
		await expect(stats.locator('[data-stat-id="articles"]')).toHaveText(count);
	}
	await page
		.locator('main .topic-groups a[href="/courses/operating-systems/"]')
		.click();
	await page.locator("main .post-card-title").first().click();
	await page.locator(".knowledge-context-inline > summary").click();
	await page.locator(".inline-course-nav > summary").click();
	await expect(
		page.locator('.inline-course-nav [aria-current="page"]'),
	).toHaveText(/Lec0/);
	await expect(page.locator("#sidebar-toc-content a")).not.toHaveCount(0);
	await expect(stats).toHaveCount(0);
	expect(
		await player.evaluate(
			(a: HTMLAudioElement, initial) => a === initial && !a.paused,
			audioInstance,
		),
	).toBe(true);
	expect(
		await player.evaluate((a: HTMLAudioElement) => a.currentTime),
	).toBeGreaterThan(start);
	for (const id of [
		"swup-container",
		"left-sidebar-dynamic",
		"right-sidebar-dynamic",
		"sidebar-toc",
		"banner-overlay-container",
		"banner-dim-container",
	])
		await expect(page.locator(`#${id}`)).toHaveCount(1);
	expect(
		await page.evaluate(() => {
			const ids = [...document.querySelectorAll("[id]")].map((e) => e.id);
			return ids.length === new Set(ids).size;
		}),
	).toBe(true);
	await page.goBack();
	await expect(page.locator("h1")).toHaveText("操作系统");
	await page.reload();
	await expect(
		page.locator('#topic-nav-sidebar [aria-current="page"]'),
	).toHaveText(/操作系统/);
	await expect(stats).toHaveCount(1);
});
test("collections keep their stats and articles prioritize the TOC at all six widths", async ({
	page,
}) => {
	await page.addInitScript(() =>
		localStorage.setItem("firefly-effects", "off"),
	);
	const stats = page.locator("[data-site-stats]");
	for (const width of [320, 390, 768, 1024, 1280, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		await page.goto("/courses/operating-systems/");
		await expect(stats).toHaveCount(1);
		await expect(stats).toBeVisible();
		expect(
			await page.evaluate(
				() => document.documentElement.scrollWidth <= innerWidth + 1,
			),
			String(width),
		).toBe(true);
		if (width < 1024) {
			await expect(page.locator("#left-sidebar-dynamic")).toBeHidden();
			await page.locator(".knowledge-context-inline>summary").click();
			await expect(page.locator("#topic-nav-inline")).toBeVisible();
		} else {
			await expect(page.locator("#topic-nav-sidebar")).toBeVisible();
			await expect(page.locator(".knowledge-context-inline")).toBeHidden();
		}
		const main = await page
			.locator("#content-column")
			.evaluate((el) => el.getBoundingClientRect().toJSON());
		const statsBox = await stats.evaluate((el) =>
			el.getBoundingClientRect().toJSON(),
		);
		if (width < 1360)
			expect(statsBox.top).toBeGreaterThanOrEqual(main.bottom - 1);
		else expect(statsBox.left).toBeGreaterThan(main.right);
		await page.goto("/notes/operating-systems-lec0/");
		await expect(stats).toHaveCount(0);
		expect(
			await page.evaluate(
				() => document.documentElement.scrollWidth <= innerWidth + 1,
			),
			String(width),
		).toBe(true);
		await page.locator(".knowledge-context-inline>summary").click();
		await expect(page.locator("#topic-nav-inline")).toBeVisible();
		if (width <= 960) {
			await expect(page.locator("#sidebar-toc")).toBeHidden();
			await page.locator(".inline-toc > summary").click();
			await expect(page.locator(".inline-toc a").first()).toBeVisible();
		} else {
			await expect(page.locator(".inline-toc")).toBeHidden();
			await expect(page.locator("#sidebar-toc")).toBeVisible();
			const article = await page
				.locator("article.reading-article")
				.evaluate((el) => el.getBoundingClientRect().toJSON());
			expect(
				await page
					.locator("#sidebar-toc")
					.evaluate((el) => el.getBoundingClientRect().left),
			).toBeGreaterThan(article.right);
		}
	}
});
test("lecture links show each title once and support keyboard navigation", async ({
	page,
}) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto("/courses/compiler-principles/");
	await page
		.locator('main .knowledge-list a[href="/notes/compiler-principles-lec1/"]')
		.click();
	const openLectures = async () => {
		await page.locator(".knowledge-context-inline>summary").click();
		await page.locator(".inline-course-nav>summary").click();
	};
	await openLectures();
	const nav = page.locator(".inline-course-nav .course-nav");
	const current = nav.locator('ol a[aria-current="page"]');
	await expect(current).toHaveCount(1);
	expect((await current.innerText()).match(/Lec\s*1/g)).toHaveLength(1);
	const destination = "/notes/compiler-principles-lec2/";
	const next = nav.locator(`ol a[href="${destination}"]`);
	await page.waitForFunction(() => window.swup?.navigating !== true);
	await next.focus();
	expect(
		await next.evaluate((el) =>
			Number.parseFloat(getComputedStyle(el).outlineWidth),
		),
	).toBeGreaterThan(0);
	await page.keyboard.press("Enter");
	await expect(page).toHaveURL(destination);
	await expect(page.locator("article h1")).toHaveText(/Lec2/);
	await openLectures();
	await expect(current).toHaveAttribute("href", destination);
	expect(
		await nav
			.locator("ol a")
			.evaluateAll((links) =>
				links.every((el) => el.scrollWidth <= el.clientWidth + 1),
			),
	).toBe(true);
});

test("undated imported courses stay searchable and lecture navigation skips missing numbers", async ({
	page,
}) => {
	await page.route("**/*.mp4", (r) => r.abort());
	await page.goto("/courses/machine-learning/");
	await expect(page.locator("main h1")).toHaveText("Machine Learning");
	const titles = page.locator("main .post-card-title");
	await expect(titles.first()).toHaveText("Lec1: 机器学习导论");
	await titles.first().click();
	const meta = page.getByRole("region", { name: "文章信息", exact: true });
	await expect(meta.locator('[data-meta-field="author"]')).toContainText(
		"Goongmly",
	);
	await expect(meta.locator('[data-meta-field="date"]')).toContainText(
		"日期未记录",
	);
	await expect(meta.locator('[data-meta-field="date"] time')).toHaveCount(0);
	await expect(
		page
			.getByRole("navigation", { name: "上下讲", exact: true })
			.getByRole("link", { name: /下一讲/ }),
	).toHaveAttribute("href", "/notes/machine-learning-lec2/");
	await page.goto("/search/?q=Lasso&type=course&course=machine-learning");
	await expect(
		page.locator(
			'[data-search-result] a[href="/notes/machine-learning-lec8/"]',
		),
	).toBeVisible();
	await page.goto("/notes/compiler-principles-lec12/");
	await expect(
		page
			.getByRole("navigation", { name: "上下讲", exact: true })
			.getByRole("link", { name: /下一讲/ }),
	).toHaveAttribute("href", "/notes/compiler-principles-lec14/");
	await expect(meta.locator('[data-meta-field="author"]')).toContainText(
		"Goongmly",
	);
	await page.goto("/courses/deep-learning-computer-vision/");
	await expect(titles.first()).toHaveText("Lec2: 图像分类与线性分类器");
	await titles.first().click();
	await page
		.getByRole("navigation", { name: "上下讲", exact: true })
		.getByRole("link", { name: /下一讲/ })
		.click();
	await expect(page).toHaveURL("/notes/deep-learning-computer-vision-lec3/");
	await expect(page.locator("article img[data-source-asset]")).toHaveCount(3);
	await page.setViewportSize({ width: 390, height: 900 });
	await page.reload();
	expect(
		await page.evaluate(
			() => document.documentElement.scrollWidth <= innerWidth + 1,
		),
	).toBe(true);
});
