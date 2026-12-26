import assert from "node:assert/strict";
import { test } from "node:test";
import { courses, topics } from "../../src/data/catalog";
import { learningPaths } from "../../src/data/learning-paths";
import { buildKnowledgeIndex } from "../../src/utils/knowledge-model";
import { learningMap } from "../../src/utils/learning-map";
import { makePost } from "../fixtures/knowledge";

test("citation links are unique and public, and cannot create partial reading paths", () => {
	const course = learningPaths[0].steps[0][0];
	const index = buildKnowledgeIndex(
		{
			projects: [],
			posts: [
				{
					...makePost(course),
					links: [course, "b", "b", "missing", "secret", "draft"],
				},
				makePost("b"),
				makePost("secret", { visibility: "unlisted" }),
				makePost("draft", { visibility: "draft" }),
			],
		},
		{ courses, topics },
	);
	const { nodes, paths } = learningMap(index);
	assert.deepEqual(
		[...nodes.get(course)!.outgoing].map((n) => n.slug),
		["b"],
	);
	assert.deepEqual(
		[...nodes.get("b")!.incoming].map((n) => n.slug),
		[course],
	);
	assert.equal(nodes.size, 2);
	assert.equal(paths.length, 0);
});
test("every recommended route is named and has multiple distinct steps", () => {
	assert.equal(
		new Set(learningPaths.map((p) => p.id)).size,
		learningPaths.length,
	);
	for (const path of learningPaths) {
		assert.ok(path.title && path.description && path.steps.length > 1);
		assert.equal(
			new Set(path.steps.map(([slug]) => slug)).size,
			path.steps.length,
		);
		assert.ok(path.steps.every(([slug, reason]) => slug && reason));
	}
});
