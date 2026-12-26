import { expect, test } from "@playwright/test";

test("music stays one paused-by-default instance across ten navigations", async ({
	page,
}) => {
	await page.route("**/*.mp4", (r) => r.abort());
	await page.goto("/");
	await expect(page.locator("audio")).toHaveCount(1);
	expect(
		await page.locator("audio").evaluate((a: HTMLAudioElement) => a.paused),
	).toBe(true);
	await expect
		.poll(() =>
			page.locator("audio").evaluate((a: HTMLAudioElement) => a.volume),
		)
		.toBeCloseTo(0.25);
	await page.locator("#music-player-switch").click();
	await page.locator("#music-nav-panel .btn-play").click();
	await expect
		.poll(() =>
			page.locator("audio").evaluate((a: HTMLAudioElement) => a.paused),
		)
		.toBe(false);
	await expect
		.poll(() =>
			page.locator("audio").evaluate((a: HTMLAudioElement) => a.currentTime),
		)
		.toBeGreaterThan(0);
	const started = await page
		.locator("audio")
		.evaluate((a: HTMLAudioElement) => {
			(window as unknown as { __testAudio: HTMLAudioElement }).__testAudio = a;
			return a.currentTime;
		});
	await page.getByRole("button", { name: "暂停动态效果", exact: true }).click();
	expect(
		await page.locator("audio").evaluate((a: HTMLAudioElement) => a.paused),
	).toBe(false);
	for (let i = 0; i < 10; i++) {
		const target = i % 2 ? "/papers/" : "/courses/";
		await page.locator(`#navbar a[href="${target}"]`).first().click();
		await expect(page.locator("h1")).toHaveText(i % 2 ? "论文阅读" : "课程");
		await expect(page.locator("h1")).toBeVisible();
		expect(
			await page
				.locator("audio")
				.evaluate(
					(a: HTMLAudioElement) =>
						!a.paused &&
						a ===
							(window as unknown as { __testAudio: HTMLAudioElement })
								.__testAudio,
				),
		).toBe(true);
		await expect(page.locator("audio")).toHaveCount(1);
	}
	await expect
		.poll(() =>
			page.locator("audio").evaluate((a: HTMLAudioElement) => a.currentTime),
		)
		.toBeGreaterThan(started);
	await page.reload();
	expect(
		await page.locator("audio").evaluate((a: HTMLAudioElement) => a.paused),
	).toBe(true);
});
for (const mode of ["reduced", "save-data", "saved-off"])
	test(`${mode} prevents automatic video request`, async ({ page }) => {
		await page.clock.install();
		if (mode === "reduced")
			await page.emulateMedia({ reducedMotion: "reduce" });
		if (mode === "save-data")
			await page.addInitScript(() =>
				Object.defineProperty(navigator, "connection", {
					value: { saveData: true },
					configurable: true,
				}),
			);
		if (mode === "saved-off")
			await page.addInitScript(() =>
				localStorage.setItem("firefly-effects", "off"),
			);
		const videos: string[] = [];
		page.on("request", (r) => {
			if (r.url().endsWith(".mp4")) videos.push(r.url());
		});
		await page.goto("/");
		await page.waitForTimeout(350);
		await page.clock.fastForward(5000);
		expect(videos).toEqual([]);
		await expect(page.locator("h1")).toBeVisible();
	});
test("failed video preserves poster and content, mobile controls work by keyboard", async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.route("**/*.mp4", (r) => r.abort());
	await page.goto("/");
	const videoRequest = page.waitForRequest("**/*.mp4");
	await page.locator("#bg-player-toggle").click();
	await videoRequest;
	await expect(page.locator("#bg-player-toggle")).toHaveAttribute(
		"aria-label",
		"播放背景视频",
	);
	await expect(page.locator("#bg-player-overlay")).toHaveCSS("opacity", "0");
	await expect(
		page.locator("#banner-images-container img").first(),
	).toBeVisible();
	await expect(page.locator("h1")).toBeVisible();
	await page.locator("#nav-menu-switch").press("Enter");
	await page.getByRole("button", { name: "暂停动态效果", exact: true }).focus();
	await page.keyboard.press("Enter");
	await expect(
		page.getByRole("button", { name: "启用动态效果", exact: true }),
	).toBeFocused();
	await expect(page.locator("#bg-player-toggle")).toBeHidden();
	await page.locator("#mobile-music-switch").press("Enter");
	await expect(page.locator("#music-nav-panel")).toBeVisible();
	await expect(page.locator("#music-nav-panel button:focus")).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(
		page.locator("#navbar :is(#mobile-music-switch,#nav-menu-switch):focus"),
	).toHaveCount(1);
	await expect(page.locator("#music-nav-panel")).toHaveAttribute("inert", "");
});
test("desktop waits for a continuous visible homepage visit before downloading video", async ({
	page,
}) => {
	await page.clock.install();
	let requests = 0;
	await page.route("**/*.mp4", (route) => {
		requests++;
		return route.fulfill({
			path: "tests/fixtures/media/background.mp4",
			contentType: "video/mp4",
		});
	});
	const video = page.locator("#bg-player-video");
	await page.goto("/");
	await expect(page.locator("#bg-player-toggle")).toBeVisible();
	await page.clock.fastForward(2500);
	await expect(video).not.toHaveAttribute("src");

	const hide = async (hidden: boolean) =>
		page.evaluate((hidden) => {
			Object.defineProperty(document, "hidden", {
				configurable: true,
				value: hidden,
			});
			document.dispatchEvent(new Event("visibilitychange"));
		}, hidden);
	await hide(true);
	await page.clock.fastForward(5000);
	await hide(false);
	await page.clock.fastForward(2500);
	await expect(video).not.toHaveAttribute("src");

	await page.locator('#navbar .nav-links a[href="/courses/"]').click();
	await expect(page.locator("h1")).toHaveText("课程");
	await page.clock.fastForward(5000);
	await page.locator("#navbar .navbar-brand").click();
	await expect(page.locator("#home-recent")).toBeVisible();
	await page.clock.fastForward(2500);
	await expect(video).not.toHaveAttribute("src");
	expect(requests).toBe(0);
	await page.clock.fastForward(4000);
	await expect(page.locator("#bg-player-overlay")).toHaveCSS("opacity", "1", {
		timeout: 7500,
	});
	expect(requests).toBe(1);
});

test("desktop play skips the delay and a manual pause cancels autoplay", async ({
	page,
}) => {
	await page.clock.install();
	await page.route("**/*.mp4", (route) =>
		route.fulfill({
			path: "tests/fixtures/media/background.mp4",
			contentType: "video/mp4",
		}),
	);
	await page.goto("/");
	const toggle = page.locator("#bg-player-toggle");
	const overlay = page.locator("#bg-player-overlay");
	await toggle.click();
	await expect(overlay).toHaveCSS("opacity", "1", { timeout: 2500 });
	await toggle.click();
	await page.clock.fastForward(5000);
	await expect(overlay).toHaveCSS("opacity", "0");
	await expect(toggle).toHaveAttribute("aria-label", "播放背景视频");
});

test("video is muted and pauses in the background, then resumes", async ({
	page,
}) => {
	await page.route("**/*.mp4", (route) =>
		route.fulfill({
			path: "tests/fixtures/media/background.mp4",
			contentType: "video/mp4",
		}),
	);
	await page.goto("/");
	await expect
		.poll(
			() =>
				page
					.locator("#bg-player-video")
					.evaluate((v: HTMLVideoElement) => v.paused),
			{ timeout: 7500 },
		)
		.toBe(false);
	expect(
		await page
			.locator("#bg-player-video")
			.evaluate((v: HTMLVideoElement) => v.muted && v.loop && v.playsInline),
	).toBe(true);
	await page.evaluate(() => {
		Object.defineProperty(document, "hidden", {
			configurable: true,
			value: true,
		});
		document.dispatchEvent(new Event("visibilitychange"));
	});
	expect(
		await page
			.locator("#bg-player-video")
			.evaluate((v: HTMLVideoElement) => v.paused),
	).toBe(true);
	await expect(page.locator("#canvas_sakura")).toHaveCount(0);
	await page.evaluate(() => {
		Object.defineProperty(document, "hidden", {
			configurable: true,
			value: false,
		});
		document.dispatchEvent(new Event("visibilitychange"));
	});
	await expect
		.poll(() =>
			page
				.locator("#bg-player-video")
				.evaluate((v: HTMLVideoElement) => v.paused),
		)
		.toBe(false);
	await expect(
		page.locator("#banner-images-container #canvas_sakura"),
	).toHaveCount(1);
});
test("failed music stops, remains stopped across navigation and retries only on user action", async ({
	page,
}) => {
	let requests = 0;
	await page.route("**/*.mp3", (route) => {
		requests++;
		return route.abort();
	});
	await page.route("**/*.mp4", (route) => route.abort());
	await page.goto("/");
	await page.locator("#music-player-switch").click();
	await page.locator("#music-nav-panel .btn-play").click();
	await expect
		.poll(() => page.evaluate(() => window.__fireflyMusic?.getState().error))
		.toBeTruthy();
	await page.waitForTimeout(4500);
	expect(requests).toBe(1);
	expect(
		await page.locator("audio").evaluate((a: HTMLAudioElement) => a.paused),
	).toBe(true);
	await page.locator('#navbar a[href="/courses/"]').first().click();
	await expect(page.locator("h1")).toHaveText("课程");
	await page.waitForTimeout(2300);
	expect(requests).toBe(1);
	await page.locator("#music-player-switch").click();
	await page.locator("#music-nav-panel .btn-play").click();
	await expect.poll(() => requests).toBe(2);
	await page.waitForTimeout(2300);
	expect(requests).toBe(2);
});

test("mobile starts with one still image and recent notes in view, then plays on demand", async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const requests: string[] = [];
	page.on("request", (request) => requests.push(request.url()));
	await page.route("**/*.mp4", (route) =>
		route.fulfill({
			path: "tests/fixtures/media/background.mp4",
			contentType: "video/mp4",
		}),
	);
	await page.goto("/");
	await expect(page.locator("#banner-images-container img")).toBeVisible();
	await expect(page.locator("#home-recent")).toBeInViewport();
	await expect(page.locator("body")).toHaveClass(/is-home/);
	await expect
		.poll(() =>
			page
				.locator("#wallpaper-wrapper")
				.evaluate((el) => el.getBoundingClientRect().height),
		)
		.toBeLessThan(360);
	await expect(
		page.locator(".knowledge-list .post-card-title").first(),
	).toBeInViewport();
	await expect(page.locator("main .knowledge-context-inline")).toHaveCount(0);
	await expect(page.locator("#bg-player-video")).not.toHaveAttribute("poster");
	await expect(page.locator("#bg-player-video")).not.toHaveAttribute("src");
	expect(
		requests.filter((url) => /seaside-bookshop-desktop|\.mp4$/.test(url)),
	).toEqual([]);

	const sceneRatio = () =>
		page.locator("#banner-images-container").evaluate((element) => {
			const { width, height } = element.getBoundingClientRect();
			return width / height;
		});
	const stillRatio = await sceneRatio();
	expect(stillRatio).toBeGreaterThan(3);
	const toggle = page.locator("#bg-player-toggle");
	await toggle.click();
	await expect(page.locator("#bg-player-video")).toHaveAttribute(
		"src",
		/720p\.mp4$/,
	);
	await expect(page.locator("#bg-player-overlay")).toHaveCSS("opacity", "1");
	expect(await sceneRatio()).toBeCloseTo(16 / 9);
	await toggle.click();
	await expect(page.locator("#bg-player-overlay")).toHaveCSS("opacity", "0");
	expect(await sceneRatio()).toBeCloseTo(stillRatio);
});

test("a mobile inner page skips hidden wallpapers until soft navigation home", async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const media: string[] = [];
	page.on("request", (request) => {
		if (/seaside-bookshop|\.mp4$/.test(request.url()))
			media.push(request.url());
	});
	await page.goto("/courses/");
	expect(media).toEqual([]);
	await page.locator("#navbar .navbar-brand").click();
	await expect(page.locator("#home-recent")).toBeInViewport();
	await expect(page.locator("body")).toHaveClass(/is-home/);
	await expect
		.poll(() =>
			page
				.locator("#wallpaper-wrapper")
				.evaluate((el) => el.getBoundingClientRect().height),
		)
		.toBeLessThan(360);
	await expect(page.locator("#banner-images-container img")).toBeVisible();
	await expect(page.locator("#bg-player-video")).not.toHaveAttribute("src");
});

test("desktop video waits for the homepage image to load", async ({ page }) => {
	let release!: () => void;
	const pending = new Promise<void>((resolve) => {
		release = resolve;
	});
	await page.route("**/*seaside-bookshop-desktop*", async (route) => {
		await pending;
		await route.continue();
	});
	await page.route("**/*.mp4", (route) =>
		route.fulfill({
			path: "tests/fixtures/media/background.mp4",
			contentType: "video/mp4",
		}),
	);
	try {
		await page.goto("/", { waitUntil: "domcontentloaded" });
		await expect(page.locator("#home-recent")).toBeVisible();
		await expect(page.locator("#bg-player-video")).not.toHaveAttribute("src");
	} finally {
		release();
	}
	await expect(page.locator("#bg-player-video")).toHaveAttribute(
		"src",
		/720p\.mp4$/,
		{ timeout: 7500 },
	);
	await expect(page.locator("#bg-player-overlay")).toHaveCSS("opacity", "1");
	await page.locator("#bg-player-toggle").click();
	await expect(page.locator("#bg-player-overlay")).toHaveCSS("opacity", "0");
});

test("desktop never loads hidden media and respects a manual pause across soft navigation", async ({
	page,
}) => {
	const media: string[] = [];
	page.on("request", (request) => {
		if (/seaside-bookshop|\.mp4$/.test(request.url()))
			media.push(request.url());
	});
	await page.route("**/*.mp4", (route) =>
		route.fulfill({
			path: "tests/fixtures/media/background.mp4",
			contentType: "video/mp4",
		}),
	);
	await page.goto("/courses/");
	await expect(page.locator("#wallpaper-wrapper")).toBeHidden();
	expect(media).toEqual([]);
	const home = page.locator("#navbar .navbar-brand");
	const courses = page.locator('#navbar a[href="/courses/"]:visible').first();
	const video = page.locator("#bg-player-video");
	const toggle = page.locator("#bg-player-toggle");
	await home.click();
	await expect(page.locator("#bg-player-overlay")).toHaveCSS("opacity", "1", {
		timeout: 7500,
	});
	await toggle.click();
	await expect(page.locator("#bg-player-overlay")).toHaveCSS("opacity", "0");
	await courses.click();
	await expect(video).not.toHaveAttribute("src");
	await home.click();
	await page
		.locator("#banner-dim-container img")
		.evaluate((image: HTMLImageElement) => image.decode());
	await expect(toggle).toHaveAttribute("aria-label", "播放背景视频");
	await expect(video).not.toHaveAttribute("src");
	await toggle.click();
	await expect(page.locator("#bg-player-overlay")).toHaveCSS("opacity", "1");
	await courses.click();
	await expect(page.locator("#wallpaper-wrapper")).toBeHidden();
	await expect(video).not.toHaveAttribute("src");
	expect(await video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
	await expect(page.locator("#canvas_sakura")).toHaveCount(0);
});

test("without JavaScript the homepage keeps one poster, subject shortcuts and distinct reading links", async ({
	browser,
}) => {
	const context = await browser.newContext({ javaScriptEnabled: false });
	try {
		const page = await context.newPage();
		await page.goto("/");
		const recent = page.locator(".home-recent .post-card-title");
		await expect(recent).toHaveCount(8);
		const links = await page
			.locator(".home-recent .post-card-title,.featured a")
			.evaluateAll((nodes) => nodes.map((node) => node.getAttribute("href")));
		expect(new Set(links).size).toBe(links.length);
		for (const width of [1440, 1024, 768, 390, 320]) {
			await page.setViewportSize({ width, height: 844 });
			await expect(page.locator("#banner-images-container img")).toBeVisible();
			await expect(page.locator("#bg-player-toggle")).toBeHidden();
			await expect(page.locator("#bg-player-video")).not.toHaveAttribute("src");
			await expect(
				page
					.getByRole("navigation", { name: "关于与订阅" })
					.getByRole("link", { name: "GitHub" }),
			).toBeVisible();
			const shortcuts = page.getByRole("navigation", { name: "知识入口" });
			await expect(shortcuts.getByRole("link")).toHaveCount(4);
			if (width <= 960) await expect(shortcuts).toBeInViewport();
			await expect(recent.first()).toBeInViewport();
			expect(
				await page.evaluate(
					() => document.documentElement.scrollWidth <= innerWidth + 1,
				),
				String(width),
			).toBe(true);
		}
	} finally {
		await context.close();
	}
});
