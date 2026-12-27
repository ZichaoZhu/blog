import {
	emptyStudy,
	parseStudy,
	type StudyData,
} from "../../../src/utils/study-sync";
import { ApiError, authCookie, requireAuthor } from "./auth";
import type { AuthorConfig } from "./config";
import type { GitHubTreeStore } from "./github-store";
import { privateResponse, requestJson } from "./http";

const file = "reading/owner.json";
export interface StudyLibrary {
	id: string;
	load(): Promise<{ revision: string; data: StudyData }>;
	save(revision: string, data: StudyData): Promise<void>;
}

function githubLibrary(
	store: GitHubTreeStore,
	config: AuthorConfig,
): StudyLibrary {
	return {
		id: [config.ownerUserId, config.dataRepo, config.dataBranch].join(":"),
		async load() {
			await store.assertPrivate();
			const head = await store.getHead();
			const row = await store.getFile(file, head.sha);
			return {
				revision: head.sha,
				data: row ? parseStudy(row.value) : emptyStudy(),
			};
		},
		async save(revision, data) {
			await store.assertPrivate();
			const head = await store.getHead();
			if (revision !== head.sha) throw new ApiError(409, "VERSION_CONFLICT");
			await store.commitFiles(head, { [file]: JSON.stringify(data) });
		},
	};
}

export async function readingRequest(
	request: Request,
	library: StudyLibrary,
	csrfToken: string,
): Promise<Response> {
	if (request.method === "GET")
		return privateResponse({
			id: library.id,
			csrfToken,
			...(await library.load()),
		});
	if (request.method !== "PUT") throw new ApiError(405, "METHOD_NOT_ALLOWED");
	const body = await requestJson(request);
	if (
		body.id !== library.id ||
		typeof body.revision !== "string" ||
		!body.revision
	)
		throw new ApiError(400, "INVALID_REQUEST");
	let data: StudyData;
	try {
		data = parseStudy(body.data);
	} catch {
		throw new ApiError(400, "INVALID_DATA");
	}
	if (Buffer.byteLength(JSON.stringify(data)) > 1024 * 1024)
		throw new ApiError(413, "REQUEST_TOO_LARGE");
	await library.save(body.revision, data);
	return privateResponse({ saved: true });
}

export async function studyApi(
	request: Request,
	config: AuthorConfig,
	store: GitHubTreeStore,
): Promise<Response> {
	const origin = config.studyBlogOrigin;
	if (!origin || request.headers.get("origin") !== origin)
		return privateResponse({ error: "ORIGIN_REJECTED" }, 403);
	let response: Response;
	try {
		if (request.method === "OPTIONS")
			response = new Response(null, { status: 204 });
		else {
			const session = requireAuthor(
				request,
				config,
				request.method !== "GET",
				origin,
			);
			response =
				request.method === "DELETE"
					? privateResponse({ authenticated: false }, 200, {
							"set-cookie": authCookie(config, "session", "", 0),
						})
					: await readingRequest(
							request,
							githubLibrary(store, config),
							session.csrfToken,
						);
		}
	} catch (error) {
		response =
			error instanceof ApiError
				? privateResponse({ error: error.code }, error.status)
				: privateResponse({ error: "STUDY_UNAVAILABLE" }, 502);
	}
	response.headers.set("access-control-allow-origin", origin);
	response.headers.set("access-control-allow-credentials", "true");
	response.headers.set("access-control-allow-methods", "GET, PUT, DELETE");
	response.headers.set(
		"access-control-allow-headers",
		"Content-Type, X-CSRF-Token",
	);
	response.headers.set("vary", "Origin");
	return response;
}
