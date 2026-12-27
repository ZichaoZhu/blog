// Explicit loopback-only acceptance environment. Nothing from this process is built into dist.
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { Readable } from "node:stream";
import { preview } from "astro";
import { emptyStudy } from "../src/utils/study-sync";
import { ApiError } from "../studio/src/server/auth";
import { privateResponse } from "../studio/src/server/http";
import { readingRequest, type StudyLibrary } from "../studio/src/server/study";

const port = Number(process.env.BLOG_PREVIEW_PORT || 4330);
const host = "127.0.0.1";
const origin = "http://" + host + ":" + port;
const token = randomUUID();
let current = { revision: randomUUID(), data: emptyStudy() };
const library: StudyLibrary = {
	id: "preview-" + randomUUID(),
	async load() {
		return current;
	},
	async save(revision, data) {
		if (revision !== current.revision)
			throw new ApiError(409, "VERSION_CONFLICT");
		current = { revision: randomUUID(), data };
	},
};
const service = createServer(async (req, res) => {
	let response: Response;
	try {
		if (
			req.url !== "/api/study/" ||
			req.headers.host !== host + ":" + port ||
			req.headers["sec-fetch-site"] !== "same-origin" ||
			(req.method !== "GET" &&
				(req.headers.origin !== origin ||
					req.headers["x-csrf-token"] !== token))
		)
			throw new ApiError(403, "ORIGIN_REJECTED");
		const request = new Request(origin + req.url, {
			method: req.method,
			headers: { "content-type": req.headers["content-type"] ?? "" },
			...(req.method === "PUT"
				? {
						body: Readable.toWeb(req) as ReadableStream<Uint8Array>,
						duplex: "half",
					}
				: {}),
		});
		response = await readingRequest(request, library, token);
	} catch (e) {
		response =
			e instanceof ApiError
				? privateResponse({ error: e.code }, e.status)
				: privateResponse({ error: "PREVIEW_ERROR" }, 500);
	}
	res.writeHead(response.status, Object.fromEntries(response.headers));
	res.end(await response.text());
});
service.listen(0, host, async () => {
	const address = service.address();
	if (!address || typeof address === "string")
		throw Error("无法初始化本机预览。");
	try {
		const server = await preview({
			server: { host, port },
			vite: {
				preview: {
					strictPort: true,
					proxy: {
						"^/api/study/$": {
							target: "http://" + host + ":" + address.port,
							changeOrigin: false,
						},
					},
				},
			},
		});
		await server.closed();
	} finally {
		service.close();
	}
});
