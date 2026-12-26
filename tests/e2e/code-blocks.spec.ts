import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

function snippet(note: string) {
  const raw = readFileSync(
    `src/content/posts/Reaserch_Note/${note}.md`,
    "utf8",
  );
  return raw.split(/^~~~[^\n]*\n/m)[1].trimEnd();
}

test("MCP 切换、复制原文、局部换行和代码主题", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        async writeText(text: string) {
          document.body.dataset.copied = text;
        },
      },
    });
  });
  await page.goto("/notes/mcp/");
  const sample = page.locator(".mcp-sample");
  const copy = page.getByRole("button", { name: "复制当前内容" });
  const wrap = page.getByRole("button", { name: "自动换行" });
  const copied = page.locator("body");
  await expect(sample.locator("pre:visible")).toHaveAttribute(
    "data-language",
    "text",
  );
  await copy.click();
  await expect(copied).toHaveAttribute("data-copied", snippet("MCP"));
  await sample.getByRole("button", { name: "Python 片段" }).click();
  const python = sample.locator('pre[data-language="python"]');
  await expect(python.locator(".ln").first()).toHaveText("23");
  await expect(python.locator(".ln").last()).toHaveText("36");
  await expect(sample.locator(".code-origin a")).toHaveAttribute(
    "href",
    "/mcp-demo/library.py",
  );
  const original = readFileSync("public/mcp-demo/library.py", "utf8")
    .split(/\r?\n/)
    .slice(22, 36)
    .join("\n");
  await copy.click();
  await expect(copied).toHaveAttribute("data-copied", original);
  const overflow = () =>
    python.evaluate((pre) => pre.scrollWidth > pre.clientWidth + 1);
  await expect(wrap).toHaveAttribute("aria-pressed", "true");
  expect(await overflow()).toBe(false);
  await wrap.click();
  expect(await overflow()).toBe(true);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await wrap.click();
  expect(await overflow()).toBe(false);
  const themes = await python.evaluate((pre) => {
    const root = document.documentElement;
    const colors = new Set();
    for (const theme of ["bloom", "leaf", "lab"]) {
      root.dataset.md = theme;
      for (const night of [false, true]) {
        root.classList.toggle("dark", night);
        colors.add(getComputedStyle(pre).backgroundColor);
      }
    }
    return {
      count: colors.size,
      tokens: new Set(
        [...pre.querySelectorAll(".code span")].map(
          (span) => getComputedStyle(span).color,
        ),
      ).size,
    };
  });
  expect(themes.count).toBe(6);
  expect(themes.tokens).toBeGreaterThanOrEqual(6);
  await page.goto("/notes/knowledge-distillation/");
  await copy.click();
  await expect(copied).toHaveAttribute("data-copied", snippet("知识蒸馏"));
});

test("关闭 JavaScript 仍可查看完整附件节选和长代码", async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({ javaScriptEnabled: false, baseURL });
  await page.goto("/notes/mcp/");
  await expect(page.locator(".mcp-sample pre:visible")).toHaveCount(2);
  await expect(page.locator(".mcp-sample button:visible")).toHaveCount(0);
  await page.goto("/notes/operating-systems-lec3/");
  const content = page.locator(".ec-collapse__content").first();
  expect(
    await content.evaluate(
      (node) => node.scrollHeight <= node.clientHeight + 1,
    ),
  ).toBe(true);
  await page.close();
});

test("编译原理的 Yacc、Tiger 和 Standard ML 示例使用各自的语法高亮", async ({ page }) => {
  for (const [lecture, languages] of [[3, ["yacc"]], [5, ["tiger", "sml"]], [6, ["ml"]]] as const) {
    await page.goto("/notes/compiler-principles-lec" + lecture + "/");
    for (const language of languages) {
      const code = page.locator('pre[data-language="' + language + '"] .code');
      const colors = await code.evaluateAll(lines =>
        new Set(lines.flatMap(line => [getComputedStyle(line).color,
          ...Array.from(line.querySelectorAll("span"), token => getComputedStyle(token).color)])).size,
      );
      expect(colors, language).toBeGreaterThan(1);
    }
  }
});
