import assert from "node:assert/strict";
import { test } from "node:test";
import { h } from "hastscript";
import rehypeFigure from "../../src/plugins/rehype-figure.mjs";
import rehypeImageReferrerPolicy from "../../src/plugins/rehype-image-referrerpolicy.mjs";
import { shouldAddNoReferrer } from "../../src/utils/image-utils";

const cdn = "https://i.hdslb.com/x.jpg";
function applyPlugins(properties: Record<string, string>, linked = false) {
	const img = h("img", { src: cdn });
	Object.assign(img.properties, properties);
	const parent = linked ? h("a", { href: "/paper/" }, [img]) : h("p", [img]);
	const tree = h("div", [parent]);
	rehypeFigure()(tree);
	rehypeImageReferrerPolicy({ domains: ["*.hdslb.com"] })(tree);
	return { parent, img: img.properties };
}

test("preserves explicit image policies, including empty and lowercase attributes", () => {
	for (const prop of ["referrerPolicy", "referrerpolicy"]) {
		for (const value of ["origin", ""]) {
			assert.deepEqual(applyPlugins({ [prop]: value }).img, {
				src: cdn,
				[prop]: value,
			});
		}
	}
});
test("figures, linked images and diagrams use the same host rule as covers", () => {
	for (const [src, expected] of [
		[cdn, true],
		["https://not-hdslb.com/x", false],
		["https://i.hdslb.com.other.test/x", false],
		["https://hdslb.com", false],
		["https://[", false],
		["/assets/a.png", false],
	] as const) {
		assert.equal(shouldAddNoReferrer(src), expected);
		const { parent, img } = applyPlugins({ src }, true);
		assert.equal(parent.properties.href, "/paper/");
		assert.deepEqual(
			img,
			expected ? { src, referrerPolicy: "no-referrer" } : { src },
		);
	}
	const diagram = applyPlugins({ className: "plantuml-image" });
	assert.equal(diagram.parent.tagName, "p");
	assert.equal(diagram.img.referrerPolicy, "no-referrer");
	const local = applyPlugins({
		src: "/small.png",
		"data-original-url": "/full.png",
	});
	assert.equal(local.parent.tagName, "figure");
	const link = local.parent.children[0];
	assert.ok(link.type === "element");
	assert.equal(link.properties.href, "/full.png");
	assert.equal(link.properties.dataNoSwup, "");
});
