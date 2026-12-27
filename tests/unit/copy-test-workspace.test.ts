import assert from "node:assert/strict";
import {
	mkdir,
	mkdtemp,
	readdir,
	readFile,
	rm,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { copyTestWorkspace } from "../../scripts/copy-test-workspace";

for (const suite of ["authoring", "benchmark", "paper-trees"] as const) {
	test(`${suite} copies fixtures and the right cache without private files`, async (t) => {
		const dir = await mkdtemp(join(tmpdir(), "copy-fixture-"));
		t.after(() => rm(dir, { recursive: true, force: true }));
		const source = join(dir, "source");
		const dest = join(dir, "copy");
		const safe = [
			"src/content/posts/example.md",
			"tests/fixtures/test.json",
			".env.example",
			"studio/.env.example",
		];
		const privateFiles = [
			".env",
			".env.local",
			".env.example.bak",
			".paper-trees/setup/fixture",
			".vercel/project.json",
		];
		for (const path of [
			...safe,
			...privateFiles,
			...privateFiles.map((p) => "studio/" + p),
			".astro/types.d.ts",
			".astro/cache/image",
			"studio/node_modules/example",
			"node_modules/example",
		]) {
			await mkdir(dirname(join(source, path)), { recursive: true });
			await writeFile(join(source, path), path);
		}
		await copyTestWorkspace(source, dest, suite);
		const files = await readdir(dest, { recursive: true, withFileTypes: true });
		const expected = [...safe];
		if (suite !== "paper-trees") expected.push(".astro/types.d.ts");
		if (suite === "benchmark") expected.push(".astro/cache/image");
		const actual = await Promise.all(
			files
				.filter((f) => f.isFile())
				.map((f) => readFile(join(f.parentPath, f.name), "utf8")),
		);
		assert.deepEqual(actual.sort(), expected.sort());
		assert.equal(
			files.some((f) => f.isSymbolicLink() && f.name === "node_modules"),
			suite !== "paper-trees",
		);
	});
}
