import assert from "node:assert/strict";
import test from "node:test";
import { writeCard } from "../../src/utils/review-cards";
import {
	differences,
	emptyStudy,
	mergeStudy,
	parseStudy,
} from "../../src/utils/study-sync";
import { handleApi } from "../../studio/src/server/api";
import {
	authCookie,
	newSession,
	signSession,
} from "../../studio/src/server/auth";
import { GitHubTreeStore } from "../../studio/src/server/github-store";

const slug = "intro";
const study = () => {
	const data = emptyStudy();
	data.archive.reading = [
		{ slug, progress: 23, lastRead: 12, bookmarkedAt: 8, folder: "原分类" },
	];
	data.archive.articles = [
		{ slug, marks: [{ start: 3, quote: "例子", note: "最初的批注" }] },
	];
	data.cards = [writeCard({ slug, front: "问题", back: "答案" }, undefined, 1)];
	return data;
};

test("merge independent fields, preserve both devices' additions and propagate deletions", () => {
	const base = study();
	const local = structuredClone(base);
	const remote = structuredClone(base);
	local.archive.reading[0].folder = "新分类";
	local.archive.reading[0].progress = 50;
	local.archive.reading[0].lastRead = 25;
	local.archive.articles = [];
	remote.archive.reading[0].progress = 11;
	remote.archive.reading[0].lastRead = 30;
	remote.cards.push(writeCard({ slug: "", front: "问题2", back: "答案2" }));
	const next = mergeStudy(local, differences(base, local, remote));
	assert.deepEqual(next.archive.reading, [
		{ slug, progress: 11, lastRead: 30, bookmarkedAt: 8, folder: "新分类" },
	]);
	assert.deepEqual(next.cards, remote.cards);
	assert.deepEqual(next.archive.articles, []);
	assert.equal(differences(next, next, next).length, 0);
});
test("simultaneous annotation edits and card edit vs deletion require explicit resolution", () => {
	const base = study();
	const local = structuredClone(base);
	const remote = structuredClone(base);
	local.archive.articles[0].marks[0].note = "本机";
	remote.archive.articles[0].marks[0].note = "远端";
	remote.cards = [];
	local.cards[0].reviews++;
	const rows = differences(base, local, remote);
	assert.equal(rows.filter((r) => !r.take).length, 2);
	assert.throws(() => mergeStudy(local, rows), /冲突/);
	for (const row of rows) row.take = row.kind === "卡片" ? "local" : "remote";
	const resolved = mergeStudy(local, rows);
	assert.deepEqual(resolved.archive, remote.archive);
	assert.deepEqual(resolved.cards, local.cards);
});
test("reject malformed, duplicated or incomplete sync input and drop unselected attributes", () => {
	const data = study();
	assert.throws(() =>
		parseStudy({ ...data, cards: [...data.cards, ...data.cards] }),
	);
	assert.throws(() =>
		parseStudy({ ...data, cards: [{ ...data.cards[0], dueAt: -1 }] }),
	);
	assert.throws(() => parseStudy({ ...data, archive: {} }));
	const secret = "private-inbox-content";
	const extra = {
		...data,
		inbox: secret,
		cards: [{ ...data.cards[0], other: secret }],
	};
	assert.ok(!JSON.stringify(parseStudy(extra)).includes(secret));
});

const origin = "https://blog.example.com";
const config = {
	appId: "1",
	clientId: "test",
	clientSecret: "test",
	privateKey: "test",
	installationId: "2",
	ownerUserId: "10",
	sessionSecret: "x".repeat(40),
	origin: "https://studio.example.com",
	dataRepo: "owner/notes",
	dataBranch: "main",
	blogRepo: "owner/blog",
	blogBranch: "main",
	studyBlogOrigin: origin,
};
test("only the configured blog with the author session can access a private library; the write is conditional", async () => {
	let revision = "a".repeat(40);
	let saved = "";
	const session = newSession(config);
	const cookie = authCookie(
		config,
		"session",
		signSession(session, config.sessionSecret),
		7200,
	).split(";")[0];
	const store = new GitHubTreeStore(config);
	store.assertPrivate = async () => {};
	store.getHead = async () => ({ sha: revision, treeSha: "b".repeat(40) });
	store.getFile = async () => null;
	store.commitFiles = async (head, files) => {
		assert.equal(head.sha, revision);
		assert.deepEqual(Object.keys(files), ["reading/owner.json"]);
		saved = files["reading/owner.json"];
		revision = "c".repeat(40);
		return { commitSha: revision };
	};
	const request = (
		method: string,
		headers: Record<string, string> = {},
		body?: unknown,
		path = "/api/study/",
	) =>
		handleApi(
			new Request(config.origin + path, {
				method,
				headers: {
					origin,
					cookie,
					"content-type": "application/json",
					...headers,
				},
				body: body && JSON.stringify(body),
			}),
			config,
			{ store },
		);
	assert.equal((await request("GET", { cookie: "" })).status, 401);
	const foreign = await request("GET", {
		origin: "https://another.example.com",
	});
	assert.equal(foreign.status, 403);
	assert.equal(foreign.headers.get("access-control-allow-origin"), null);
	const options = await request("OPTIONS", { cookie: "" });
	assert.equal(options.status, 204);
	assert.equal(options.headers.get("access-control-allow-origin"), origin);
	const result = await request("GET");
	assert.match(result.headers.get("cache-control")!, /no-store/);
	const payload = await result.json();
	const body = { revision: payload.revision, id: payload.id, data: study() };
	const headers = { "x-csrf-token": payload.csrfToken };
	assert.equal((await request("PUT", {}, body)).status, 403);
	assert.equal(
		(await request("PUT", headers, { ...body, data: {} })).status,
		400,
	);
	assert.equal(
		(await request("PUT", headers, { ...body, data: "a".repeat(1100000) }))
			.status,
		413,
	);
	assert.equal((await request("PUT", headers, body, "/api/draft")).status, 403);
	assert.equal((await request("PUT", headers, body)).status, 200);
	assert.deepEqual(JSON.parse(saved), JSON.parse(JSON.stringify(body.data)));
	assert.equal((await request("PUT", headers, body)).status, 409);
	const logout = await request("DELETE", headers);
	assert.match(logout.headers.get("set-cookie")!, /Max-Age=0/);
});
test("the GitHub repository privacy check fails closed", async () => {
	for (const value of [{ private: false }, {}]) {
		const store = new GitHubTreeStore(
			config,
			async () => Response.json(value),
			"local-test",
		);
		await assert.rejects(store.assertPrivate(), /PRIVATE_STORAGE_REQUIRED/);
	}
});
test("the Studio OAuth callback returns the signed-in owner to the configured sync page", async () => {
	const login = await handleApi(
		new Request(config.origin + "/api/auth/login?returnTo=/studio/reading/"),
		config,
	);
	const state = new URL(login.headers.get("location")!).searchParams.get(
		"state",
	);
	const cookie = login.headers.get("set-cookie")!.split(";")[0];
	const callback = await handleApi(
		new Request(
			config.origin + "/api/auth/callback?code=local&state=" + state,
			{ headers: { cookie } },
		),
		config,
		{
			fetchImpl: async (url) =>
				Response.json(
					String(url).endsWith("access_token")
						? { access_token: "local-test" }
						: { id: 10 },
				),
		},
	);
	assert.equal(callback.status, 302);
	assert.equal(callback.headers.get("location"), origin + "/sync/");
	assert.match(callback.headers.get("set-cookie")!, /HttpOnly/);
	const disabled = await handleApi(
		new Request(config.origin + "/api/study/", { headers: { origin } }),
		{ ...config, studyBlogOrigin: undefined },
	);
	assert.equal(disabled.status, 403);
});
