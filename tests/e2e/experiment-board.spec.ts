import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
	await page.goto("/research/lab/");
	await page.locator("astro-island:not([ssr]) .lab").waitFor();
});

test("published runs have paired ablations, keyboard inspection, a public note and downloads", async ({
	page,
}) => {
	const lab = page.locator(".lab");
	const table = lab.getByRole("table", { name: "蒸馏准确率与基线差值" });
	const full = table.getByRole("row", { name: /完整蒸馏/ });
	await expect(full).toContainText("94.92%");
	await expect(full).toContainText("-0.89");
	await expect(full).toContainText("0 / 2 / 8");
	await lab
		.getByRole("combobox", { name: /对比基线/ })
		.selectOption({ label: "打乱其余项" });
	await expect(full).toContainText("+0.06");
	await expect(full).toContainText("4 / 5 / 1");
	const slider = lab.getByRole("slider", { name: "查看测量点" });
	await slider.press("End");
	await expect(slider).toHaveAttribute("aria-valuetext", "种子 9");
	await expect(lab.locator(".plot dl")).toContainText("96.67%");
	const legend = lab.getByRole("button", { name: "完整蒸馏" });
	await legend.click();
	await expect(legend).toHaveAttribute("aria-pressed", "false");
	await expect(lab.locator(".plot dl")).not.toContainText("完整蒸馏");
	await lab.locator("summary").click();
	await expect(lab.locator("code")).toContainText("python3 kd_digits.py");
	await expect(lab.getByRole("link", { name: /阅读实验笔记/ })).toHaveAttribute(
		"href",
		"/notes/knowledge-distillation/",
	);
	for (const ext of ["csv", "py"]) {
		const link = lab.locator(`a[download][href$='.${ext}']`);
		const saved = page.waitForEvent("download");
		await link.click();
		expect((await saved).suggestedFilename()).toBe(`kd_digits.${ext}`);
	}
});

test("local CSV on a phone stays local, toggles series and preserves the last valid file on error", async ({
	page,
}) => {
	await page.setViewportSize({ width: 360, height: 780 });
	const lab = page.locator(".lab");
	const sent: string[] = [];
	page.on("request", (req) => {
		if (req.postData() || req.url().includes("private-test"))
			sent.push(req.url());
	});
	await lab.getByRole("button", { name: "本机 CSV" }).click();
	const file = lab.getByLabel("本机 CSV 文件");
	const choose = (text: string) =>
		file.setInputFiles({
			name: "private-test.csv",
			mimeType: "text/csv",
			buffer: Buffer.from(text),
		});
	await choose("epoch,loss,val_loss\n1,0.4,0.5\n2,0.3,0.4\n7,.15,.19");
	await expect(lab.locator("polyline")).toHaveCount(2);
	await lab.getByRole("slider", { name: "查看测量点" }).press("End");
	await expect(lab.locator(".plot dl")).toContainText("0.19");
	await lab.getByRole("button", { name: "val_loss" }).click();
	await expect(lab.locator("polyline")).toHaveCount(1);
	await expect(
		lab.getByRole("button", { name: "loss", exact: true }),
	).toBeDisabled();
	await choose("epoch,loss\n1,foo\n2,3");
	await expect(lab.getByRole("alert")).toContainText("第 2 行");
	await expect(lab.locator(".plot dl")).toContainText("0.15");
	await choose("epoch,train\n1,0.45\n2,0.40");
	await expect(lab.getByRole("alert")).toHaveCount(0);
	await expect(lab.locator(".plot dl")).toContainText("0.45");
	expect(
		await page.evaluate(() => document.documentElement.scrollWidth),
	).toBeLessThanOrEqual(360);
	await lab.getByRole("button", { name: "清除数据" }).click();
	await expect(lab.locator("polyline")).toHaveCount(0);
	expect(sent).toEqual([]);
});

test("image wipe uses a real demo, supports local replacement and resets cleanly", async ({
	page,
}) => {
	const lab = page.locator(".lab");
	await lab.getByRole("button", { name: "图像对照" }).click();
	const slider = lab.getByRole("slider", { name: "图像分隔线" });
	await slider.press("ArrowRight");
	await expect(slider).toHaveValue("51");
	await slider.scrollIntoViewIfNeeded();
	const box = await slider.boundingBox();
	if (!box) throw Error("The comparison slider is not visible.");
	await page.mouse.move(box.x + box.width * 0.51, box.y + box.height / 2);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width * 0.25, box.y + box.height / 2, {
		steps: 6,
	});
	await page.mouse.up();
	expect(Number(await slider.inputValue())).toBeLessThan(30);
	const left = lab.locator(".left img");
	const expected = await left.getAttribute("src");
	if (!expected) throw Error("The photo is missing.");
	await expect(left).toHaveJSProperty("complete", true);
	expect(
		await left.evaluate((el) => (el as HTMLImageElement).naturalWidth),
	).toBeGreaterThan(0);
	const file = lab.getByLabel("左图文件");
	await file.setInputFiles(
		"src/content/posts/Reaserch_Note/knowledge-distillation-assets/candidate-dog.jpg",
	);
	await expect(left).toHaveAttribute("src", /^blob:/);
	await lab.getByRole("button", { name: "交换左右" }).click();
	await expect(left).toHaveClass(/blurred/);
	await file.setInputFiles({
		name: "broken.png",
		mimeType: "image/png",
		buffer: Buffer.from("bad"),
	});
	await expect(lab.getByRole("alert")).toContainText("无法读取");
	await lab.getByRole("button", { name: "恢复示例" }).click();
	await expect(left).toHaveAttribute("src", expected);
	await expect(slider).toHaveValue("50");
	await expect(lab.getByRole("alert")).toHaveCount(0);
});
