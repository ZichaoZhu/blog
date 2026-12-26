import { expect, test } from "@playwright/test";

test("page and share titles distinguish identical subjects and lectures without renaming headings", async ({
	page,
}) => {
	for (const [path, heading, suffix] of [
		["/", "Goongmly Research Notes", ""],
		["/topics/robotics/", "机器人", ""],
		["/papers/topics/robotics/", "机器人", " · 论文主题"],
		["/research/topics/robotics/", "机器人", " · 研究主题"],
		["/courses/compiler-principles/", "编译原理", " · 课程"],
		["/notes/compiler-principles-lec1/", "Lec1: Introduction", " · 编译原理"],
		["/notes/operating-systems-lec1/", "Lec1: Introduction", " · 操作系统"],
	]) {
		await page.goto(path, { waitUntil: "domcontentloaded" });
		const title =
			path === "/" ? heading : heading + suffix + " - Goongmly Research Notes";
		await expect(page.locator("h1")).toHaveText(heading);
		await expect(page).toHaveTitle(title);
		await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
			"content",
			title,
		);
		await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute(
			"content",
			title,
		);
		const image = await page
			.locator('meta[property="og:image"]')
			.getAttribute("content");
		expect(new URL(image!).pathname).toBe("/avatars/MyGirl.webp");
		await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
			"content",
			image!,
		);
	}
	const avatar = await page.request.get("/avatars/MyGirl.webp");
	expect(avatar.ok()).toBeTruthy();
	expect(avatar.headers()["content-type"]).toContain("image/");
});

test("RSS build date uses a valid GMT date", async ({ request }) => {
	const rss = await (await request.get("/rss.xml")).text();
	const value = rss.match(/<lastBuildDate>([^<]+)<\/lastBuildDate>/)?.[1];
	expect(value).toMatch(/ GMT$/);
	expect(new Date(value!).toUTCString()).toBe(value);
});
