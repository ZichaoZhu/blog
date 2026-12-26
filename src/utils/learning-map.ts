import { type LearningPath, learningPaths } from "../data/learning-paths";
import type { KnowledgeIndex } from "./knowledge-model";
import { type NoteData, toSummary } from "./note-model";

interface Node {
	title: string;
	slug: string;
	url: string;
	paper?: NoteData["paper"];
	incoming: Set<Node>;
	outgoing: Set<Node>;
}
export function hasCitations(note: Node): boolean {
	return note.incoming.size + note.outgoing.size > 0;
}
interface LearningMap {
	nodes: Map<string, Node>;
	series: { title: string; root: Node; steps: Node[] }[];
	paths: (Omit<LearningPath, "steps"> & {
		steps: { note: Node; reason: string }[];
	})[];
}

// These links are authored comparisons, independent of citations and publication years.
function paperSeries(nodes: Map<string, Node>): LearningMap["series"] {
	type Series = LearningMap["series"][number];
	const groups: Series[] = [];
	const members = new Map<Node, Series | undefined>();
	const active = new Set<Node>();
	function visit(note: Node): Series | undefined {
		const edge = note.paper?.evolution;
		if (!edge) return;
		if (members.has(note)) return members.get(note);
		if (active.has(note)) throw new Error(`论文演进关系循环：${note.slug}`);
		let group: Series | undefined;
		if ("series" in edge) {
			group = { title: edge.series, root: note, steps: [] };
			groups.push(group);
		} else {
			// Do not guess a connection when a predecessor is private or withdrawn.
			const previous = nodes.get(edge.from);
			active.add(note);
			if (previous) group = visit(previous);
			active.delete(note);
		}
		members.set(note, group);
		group?.steps.push(note);
		return group;
	}
	for (const note of nodes.values()) visit(note);
	return groups
		.filter((g) => g.steps.length > 1)
		.sort(
			(a, b) =>
				(b.steps.at(-1)?.paper?.year ?? 0) - (a.steps.at(-1)?.paper?.year ?? 0),
		);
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
			paper: post.data.type === "paper" ? post.data.paper : undefined,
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
	return { paths, nodes, series: paperSeries(nodes) };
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
