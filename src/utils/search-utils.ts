/** Match whole identifiers only. A year or part of a sentence remains a text query. */
export function paperIdentifier(value: string): string | undefined {
	const input = value.trim().toLowerCase();
	const arxiv = input.match(
		/^(?:arxiv:\s*|https?:\/\/(?:www\.)?arxiv\.org\/(?:abs|pdf|html)\/)?(\d{4}\.\d{4,5})(?:v\d+)?(?:\.pdf)?(?:[?#].*)?$/,
	);
	if (arxiv) return arxiv[1];
	return input.match(
		/^(?:doi:\s*|https?:\/\/(?:dx\.)?doi\.org\/)?(10\.\d{4,9}\/[^\s?#]+)(?:[?#].*)?$/,
	)?.[1];
}

export async function searchPublicNotes(
	keyword: string,
	filters: Record<string, string> = {},
	ready: Window["__pagefindLoading"] = window.__loadPagefind?.(),
): ReturnType<Window["pagefind"]["search"]> {
	const pagefind = await ready;
	if (!pagefind) throw new Error("搜索索引尚不可用");
	const id = paperIdentifier(keyword);
	return pagefind.search(id ? null : keyword.trim() || null, {
		filters: id ? { ...filters, identifier: id } : filters,
	});
}

export function uniqueTags(tags: readonly string[] = []): string[] {
	return [...new Set(tags.map((tag) => tag.trim()).filter(Boolean))];
}
