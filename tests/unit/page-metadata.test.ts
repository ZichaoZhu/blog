import assert from "node:assert/strict";
import { test } from "node:test";
import { courses, topics } from "../../src/data/catalog";
import {
	buildKnowledgeIndex,
	getSidebarContext,
} from "../../src/utils/knowledge-model";
import { getPageMetadata } from "../../src/utils/site-config-utils";
import { makePost } from "../fixtures/knowledge";

const site = {
	title: "Goongmly Research Notes",
	subtitle: "课程与论文",
	description: "全站简介",
};
const index = buildKnowledgeIndex(
	{
		posts: [
			makePost("a", { type: "paper", topics: ["robotics"] }),
			makePost("b", { type: "log", topics: ["robotics"] }),
			makePost("c", {
				type: "paper",
				topics: ["robotics"],
				visibility: "draft",
			}),
			makePost("d", {
				type: "course",
				course: { id: "operating-systems", order: 1 },
			}),
		],
		projects: [],
	},
	{ courses, topics },
);

function metadata(path: string, title: string) {
	return getPageMetadata(
		{
			title,
			description: "介绍",
			sidebarContext: getSidebarContext(index, path),
		},
		site,
	);
}

test("site title appears once and lecture context stays out of article summaries", () => {
	assert.equal(metadata("/", site.title).pageTitle, site.title);
	assert.deepEqual(metadata("/notes/d/", "Lec1"), {
		pageTitle: "Lec1 · 操作系统 - Goongmly Research Notes",
		pageDescription: "介绍",
	});
	assert.deepEqual(metadata("/archive/", "归档"), {
		pageTitle: "归档 - Goongmly Research Notes",
		pageDescription: "介绍",
	});
});

test("topic title and description use the current hub and only its public record count", () => {
	const all = metadata("/topics/robotics/", "机器人");
	const papers = metadata("/papers/topics/robotics/", "机器人");
	const research = metadata("/research/topics/robotics/", "机器人");
	for (const key of ["pageTitle", "pageDescription"] as const)
		assert.equal(new Set([all[key], papers[key], research[key]]).size, 3);
	assert.equal(
		papers.pageDescription,
		"论文主题「机器人」共 1 篇公开记录。介绍",
	);
	assert.equal(
		metadata("/papers/topics/robotics/page/2/", "机器人 · 第 2 页").pageTitle,
		"机器人 · 第 2 页 · 论文主题 - Goongmly Research Notes",
	);
});
