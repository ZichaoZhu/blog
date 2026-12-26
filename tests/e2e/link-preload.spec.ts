import { expect, type Page, test } from "@playwright/test";

async function open(page: Page, path = "/") {
	await page.addInitScript(() =>
		localStorage.setItem("firefly-effects", "off"),
	);
	await page.goto(path);
	await page.waitForFunction(() => !!window.swup?.hooks);
}

const hub = (page: Page, path: string) =>
	page.locator(`#navbar .nav-links a[href="${path}"]`);

test("a deliberate hover preloads a single hub and clicking reuses the in-flight request", async ({
	page,
}) => {
	let resume!: () => void;
	const gate = new Promise<void>((resolve) => {
		resume = resolve;
	});
	let requests = 0;
	await page.route("**/papers/", async (route) => {
		requests++;
		await gate;
		await route.continue();
	});
	await open(page);
	const papers = hub(page, "/papers/");
	await papers.hover();
	await expect.poll(() => requests).toBe(1);
	await expect(page).toHaveURL("/");
	await papers.click();
	await expect(page).toHaveURL("/papers/");
	resume();
	await expect(page.locator("main h1")).toHaveText("论文阅读");
	expect(requests).toBe(1);
});

test("keyboard intent on the next lecture reuses the completed response after a soft visit", async ({
	page,
}) => {
	await open(page, "/courses/operating-systems/");
	await page
		.locator('a.post-card-title[href="/notes/operating-systems-lec0/"]')
		.click();
	const next = page.locator(".article-neighbor-next");
	await expect(next).toBeVisible();
	await page.waitForFunction(() => window.swup?.navigating !== true);
	const path = await next.evaluate((a: HTMLAnchorElement) => a.pathname);
	let requests = 0;
	page.on("request", (request) => {
		if (new URL(request.url()).pathname === path) requests++;
	});
	const loaded = page.waitForResponse(
		(response) => new URL(response.url()).pathname === path,
	);
	// Switch to keyboard modality before focusing an off-screen lecture link.
	await page.keyboard.press("Tab");
	await next.focus();
	// Scrolling the focused link into view moves other links under a stationary mouse.
	await hub(page, "/papers/").evaluate((link) => {
		for (const type of ["pointerenter", "pointerleave"])
			link.dispatchEvent(new PointerEvent(type, { pointerType: "mouse" }));
	});
	await (await loaded).finished();
	expect(requests).toBe(1);
	await page.keyboard.press("Enter");
	await expect(page).toHaveURL(path);
	await expect(page.locator("main h1")).toContainText("Lec1");
	expect(requests).toBe(1);
});

test("quick hover, ignored links and slow or metered networks never start a preload", async ({
	page,
}) => {
	await open(page);
	const calls: string[] = [];
	page.on("request", (req) => {
		if (req.headers()["x-requested-with"] === "swup") calls.push(req.url());
	});
	await hub(page, "/papers/").evaluate((link) => {
		link.dispatchEvent(
			new PointerEvent("pointerenter", { pointerType: "mouse" }),
		);
		link.dispatchEvent(
			new PointerEvent("pointerleave", { pointerType: "mouse" }),
		);
	});
	await page.waitForTimeout(230);
	const courses = hub(page, "/courses/");
	for (const connection of [{ saveData: true }, { effectiveType: "3g" }]) {
		await page.evaluate((value) => {
			Object.defineProperty(navigator, "connection", {
				configurable: true,
				value,
			});
		}, connection);
		await courses.hover();
		await page.waitForTimeout(230);
		await page.mouse.move(1, 1);
	}
	await page.evaluate(() => {
		Reflect.deleteProperty(navigator, "connection");
	});
	// Real article URLs with attributes or suffixes that rule out ordinary navigation.
	await page.evaluate(async () => {
		for (const attrs of [
			{ href: "/notes/example/", "data-no-swup": "" },
			{ href: "/notes/example/#fragment" },
			{ href: "/papers/?direction=vision" },
			{ href: "/courses/", download: "" },
			{ href: "/papers/", target: "_blank" },
		]) {
			const a = document.createElement("a");
			for (const [name, value] of Object.entries(attrs))
				a.setAttribute(name, value);
			document.body.append(a);
			a.dispatchEvent(
				new PointerEvent("pointerenter", { pointerType: "mouse" }),
			);
			await new Promise((resolve) => setTimeout(resolve, 210));
			a.remove();
		}
	});
	expect(calls).toEqual([]);
});

test("a failed preload leaves ordinary navigation available", async ({
	page,
}) => {
	let requests = 0;
	await page.route("**/courses/", (route) => {
		if (++requests === 1)
			return route.fulfill({
				status: 503,
				contentType: "text/html",
				body: "unavailable",
			});
		return route.continue();
	});
	await open(page);
	const courses = hub(page, "/courses/");
	await courses.hover();
	await expect.poll(() => requests).toBe(1);
	await courses.click();
	await expect(page.locator("main h1")).toHaveText("课程");
	expect(requests).toBe(2);
});
