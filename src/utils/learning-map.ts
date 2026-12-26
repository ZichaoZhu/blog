import { type LearningPath, learningPaths } from "../data/learning-paths";
import type { KnowledgeIndex } from "./knowledge-model";
import { toSummary } from "./note-model";

interface Node {
	title: string;
	slug: string;
	url: string;
	incoming: Set<Node>;
	outgoing: Set<Node>;
}
export function hasCitations(note: Node): boolean {
	return note.incoming.size + note.outgoing.size > 0;
}
interface LearningMap {
	nodes: Map<string, Node>;
	paths: (Omit<LearningPath, "steps"> & {
		steps: { note: Node; reason: string }[];
	})[];
}
function compile(index: KnowledgeIndex): LearningMap {
	const nodes = new Map<string, Node>();
	const posts = index.publicItems.flatMap((item) =>
		item.kind === "post" ? [item.post] : [],
	);
	for (const post of posts) {
		const { slug, url, title } = toSummary(post);
		nodes.set(slug, {
			slug,
			url,
			title,
			incoming: new Set(),
			outgoing: new Set(),
		});
	}
	for (const post of posts) {
		const from = nodes.get(post.data.slug);
		for (const key of post.links ?? []) {
			const to = nodes.get(key);
			if (from && to && from !== to) {
				from.outgoing.add(to);
				to.incoming.add(from);
			}
		}
	}
	const paths = learningPaths.flatMap((path) => {
		const steps = path.steps.flatMap(([slug, reason]) => {
			const note = nodes.get(slug);
			return note ? [{ note, reason }] : [];
		});
		// Do not silently join two unrelated steps if an author retracts one.
		return steps.length === path.steps.length ? [{ ...path, steps }] : [];
	});
	return { paths, nodes };
}
const cache = new WeakMap<KnowledgeIndex, LearningMap>();
export function learningMap(index: KnowledgeIndex): LearningMap {
	let result = cache.get(index);
	if (!result) {
		result = compile(index);
		cache.set(index, result);
	}
	return result;
}
