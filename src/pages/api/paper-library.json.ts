import { getSortedPosts } from "../../utils/content-utils";
import { paperAnalysisUrl, paperDirections } from "../../utils/paper-discovery";
import type { LibraryEntry } from "../../utils/paper-library";

export async function GET(): Promise<Response> {
	const rows: LibraryEntry[] = [];
	for (const { data, body } of await getSortedPosts()) {
		if (data.type !== "paper" || !data.paper) continue;
		const { slug, title, description, tags, date, paper } = data;
		const { evolution: _evolution, ...details } = paper;
		rows.push({
			slug,
			title,
			description,
			tags,
			date,
			directions: paperDirections(data).map((d) => d.label),
			paper: { ...details, analysisUrl: paperAnalysisUrl(data, body ?? "") },
		});
	}
	return Response.json(rows);
}
