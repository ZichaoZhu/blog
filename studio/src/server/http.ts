import { ApiError } from "./auth";

export async function requestJson(
	request: Request,
): Promise<Record<string, unknown>> {
	if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
		throw new ApiError(415, "JSON_REQUIRED");
	const limit = 1024 * 1024 + 4096;
	const reader = request.body?.getReader();
	if (!reader) throw new ApiError(400, "INVALID_REQUEST");
	const chunks: Uint8Array[] = [];
	let bytes = 0;
	try {
		while (true) {
			const { done, value } = await reader.read();
			if (done) break;
			bytes += value.byteLength;
			if (bytes > limit) {
				await reader.cancel();
				throw new ApiError(413, "REQUEST_TOO_LARGE");
			}
			chunks.push(value);
		}
	} finally {
		reader.releaseLock();
	}
	try {
		const value = JSON.parse(Buffer.concat(chunks).toString("utf8"));
		if (!value || typeof value !== "object" || Array.isArray(value))
			throw new Error();
		return value;
	} catch {
		throw new ApiError(400, "INVALID_REQUEST");
	}
}
export function privateResponse(
	body: unknown,
	status = 200,
	extra: HeadersInit = {},
): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: {
			"content-type": "application/json; charset=utf-8",
			"cache-control": "private, no-store",
			"x-robots-tag": "noindex, nofollow",
			...Object.fromEntries(new Headers(extra)),
		},
	});
}
