import { z } from "astro/zod";
import { type NoteData, noteSlugPattern } from "../utils/note-model";
import { readingStatuses } from "../utils/paper-library";
import { stages } from "../utils/research";
export interface ProjectData {
	title: string;
	published?: Date;
	updated?: Date;
	draft: boolean;
	order?: number;
	description: string;
	image: string;
	tags: string[];
	topics: string[];
	link: { label: string; icon: string; value: string }[];
	status: string;
	lang: string;
}
export const projectDataSchema: z.ZodType<ProjectData> = z.object({
	title: z.string(),
	published: z.date().optional(),
	updated: z.date().optional(),
	draft: z.boolean().default(false),
	order: z.number().optional(),
	description: z.string().default(""),
	image: z.string().default(""),
	tags: z.array(z.string()).default([]),
	topics: z.array(z.string()).default([]),
	link: z
		.array(
			z.object({
				label: z.string(),
				icon: z.string().default(""),
				value: z.string(),
			}),
		)
		.default([]),
	status: z.string().default(""),
	lang: z.string().default(""),
});
export interface PostData extends NoteData {
	published?: Date;
	updated?: Date;
	draft: boolean;
	image: string;
	tags: string[];
	category: string | null;
	lang: string;
	pinned: boolean;
	sourceLink: string;
	licenseName: string;
	licenseUrl: string;
	comment: boolean;
	password: string;
	passwordHint: string;
	series: string;
	seriesOrder?: number;
	prevTitle: string;
	prevSlug: string;
	nextTitle: string;
	nextSlug: string;
}
const day = z
	.string()
	.refine(
		(value) =>
			/^\d{4}-\d{2}-\d{2}$/.test(value) &&
			!Number.isNaN(Date.parse(value)) &&
			new Date(value).toISOString().slice(0, 10) === value,
		"Invalid calendar date",
	);
export const noteDataSchema: z.ZodType<PostData> = z
	.object({
		id: z.string().min(1),
		slug: z.string().regex(noteSlugPattern),
		title: z.string().min(1),
		description: z.string().default(""),
		contentKind: z.enum(["note", "collection"]).default("note"),
		type: z
			.enum(["course", "paper", "log", "idea", "experiment", "note"])
			.default("note"),
		topics: z.array(z.string()).default([]),
		visibility: z.enum(["published", "unlisted", "draft"]).default("published"),
		author: z.string().default("Goongmly"),
		date: day.optional(),
		updatedAt: day.optional(),
		research: z
			.object({
				kind: z.enum(["log", "review", "guide"]).optional(),
				stage: z
					.enum(Object.keys(stages) as (keyof typeof stages)[])
					.optional(),
				question: z.string().trim().min(1).optional(),
				hypothesis: z.string().trim().min(1).optional(),
				experiment: z.string().trim().min(1).optional(),
				nextStep: z.string().trim().min(1).optional(),
				conclusion: z.string().trim().min(1).optional(),
				dataset: z.string().trim().min(1).optional(),
				metrics: z.string().trim().min(1).optional(),
				commit: z.string().trim().min(1).optional(),
			})
			.optional(),
		course: z
			.object({
				id: z.string(),
				order: z.number().int().nonnegative().optional(),
			})
			.optional(),
		paper: z
			.object({
				evolution: z
					.union([
						z.strictObject({ series: z.string().trim().min(1) }),
						z.strictObject({
							from: z.string().regex(noteSlugPattern),
							inherited: z.string().trim().min(1),
							change: z.string().trim().min(1),
						}),
					])
					.optional(),
				readingStatus: z.enum(readingStatuses).optional(),
				comparison: z
					.object({
						task: z.string().trim().min(1).optional(),
						method: z.string().trim().min(1).optional(),
						datasets: z.string().trim().min(1).optional(),
						metrics: z.string().trim().min(1).optional(),
						findings: z.string().trim().min(1).optional(),
						limitations: z.string().trim().min(1).optional(),
					})
					.optional(),
				title: z.string().optional(),
				authors: z.array(z.string()).optional(),
				year: z.number().int().optional(),
				venue: z.string().optional(),
				paperUrl: z.url().optional(),
				arxivUrl: z.url().optional(),
				doiUrl: z.url().optional(),
				codeUrl: z.url().optional(),
				analysisUrl: z
					.url({ protocol: /^https?$/ })
					.or(z.literal(""))
					.nullish()
					.transform((value) => value || undefined),
			})
			.optional(),
		image: z.string().default(""),
		tags: z.array(z.string()).default([]),
		category: z.string().nullable().default(""),
		lang: z.string().default(""),
		pinned: z.boolean().default(false),
		sourceLink: z.string().default(""),
		licenseName: z.string().default(""),
		licenseUrl: z.string().default(""),
		comment: z.boolean().default(false),
		password: z.string().default(""),
		passwordHint: z.string().default(""),
	})
	.transform((d) => ({
		...d,
		published: d.date ? new Date(d.date + "T00:00:00Z") : undefined,
		updated: d.updatedAt ? new Date(d.updatedAt + "T00:00:00Z") : undefined,
		draft: d.visibility === "draft",
		series: d.course?.id ?? "",
		seriesOrder: d.course?.order,
		prevTitle: "",
		prevSlug: "",
		nextTitle: "",
		nextSlug: "",
	}));
