import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { siteConfig } from "../../src/config/siteConfig";
import { makeNote } from "../fixtures/notes";

test("optional sharing images use public note slugs, never source paths", async (t) => {
	const entries = [
		makeNote({ id: "public", slug: "public-slug" }),
		makeNote({ id: "hidden", slug: "hidden", visibility: "unlisted" }),
		makeNote({ id: "draft", slug: "draft", visibility: "draft" }),
		makeNote({ id: "intro", slug: "intro", contentKind: "collection" }),
		makeNote({ id: "empty", slug: "empty" }, false),
	].map(({ data, hasBody }) => ({
		id: `folder/${data.id}.md`,
		data: { ...data, draft: data.visibility === "draft" },
		body: hasBody ? "Body" : "  ",
	}));
	// Replace only Astro's virtual collection in this test process.
	const source = `export const getCollection = async () => ${JSON.stringify(entries)}`;
	const hook = registerHooks({
		resolve(specifier, context, next) {
			if (specifier !== "astro:content") return next(specifier, context);
			return {
				shortCircuit: true,
				url: `data:text/javascript,${encodeURIComponent(source)}`,
			};
		},
	});
	t.after(() => hook.deregister());
	const route = await import("../../src/pages/og/[...slug].ts");
	const original = siteConfig.post.generateOgImages;
	t.after(() => {
		siteConfig.post.generateOgImages = original;
	});
	siteConfig.post.generateOgImages = false;
	assert.deepEqual(await route.getStaticPaths(), []);
	siteConfig.post.generateOgImages = true;
	const paths = await route.getStaticPaths();
	assert.deepEqual(paths.map((path) => path.params.slug), ["public-slug.png"]);
	const response = await route.GET(paths[0]);
	assert.equal(response.status, 200);
	assert.equal(response.headers.get("content-type"), "image/png");
	const bytes = new Uint8Array(await response.arrayBuffer());
	assert.deepEqual([...bytes.slice(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
});
