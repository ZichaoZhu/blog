import { existsSync } from "node:fs";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import matter from "gray-matter";
import { fromHtml } from "hast-util-from-html";
import sharp from "sharp";
import { visit } from "unist-util-visit";
import { noteDataSchema } from "../src/content/schema";
import { courses, topics } from "../src/data/catalog";
import { assertCatalog, isPublicNote } from "../src/utils/note-model";
import {
	type AssetRecord,
	bodyOf,
	type MigrationManifest,
	type MigrationRecord,
	sha256,
} from "./migration/convert";
import {
	checkNoteQuality,
	formatNoteWarnings,
	type NoteWarning,
} from "./note-quality";
import { resolveSiteRoot } from "./site-root";

async function walk(root: string): Promise<string[]> {
	if (!existsSync(root)) return [];
	const out: string[] = [];
	for (const e of await readdir(root, { withFileTypes: true })) {
		const p = resolve(root, e.name);
		if (e.isDirectory()) out.push(...(await walk(p)));
		else out.push(p);
	}
	return out;
}
function outputFile(root: string, url: string): string {
	const pathname = new URL(url, "https://verify.invalid").pathname;
	return resolve(root, "." + decodeURIComponent(pathname));
}
/** Live verification follows current content; the migration snapshot remains immutable. */
export async function readCurrentManifest(
	contentRoot: string,
	warnings?: NoteWarning[],
): Promise<MigrationManifest> {
	const records: MigrationRecord[] = [];
	const assets: AssetRecord[] = [];
	for (const path of await walk(contentRoot)) {
		const sourcePath = relative(contentRoot, path).replaceAll("\\", "/");
		if (/\.mdx?$/.test(path)) {
			const raw = await readFile(path, "utf8");
			const data = noteDataSchema.parse(matter(raw).data);
			const body = bodyOf(raw);
			const hasBody = !!body.trim();
			if (warnings)
				warnings.push(
					...(await checkNoteQuality(
						{ entryId: sourcePath, data, hasBody },
						raw,
						body,
					)),
				);
			const collectionPath = data.course
				? `/courses/${data.course.id}/`
				: {
						course: "/courses/",
						paper: "/papers/",
						log: "/research/",
						idea: "/research/ideas/",
						experiment: "/research/experiments/",
						note: "/notes/",
					}[data.type];
			records.push({
				...data,
				sourcePath,
				targetPath: sourcePath,
				hasBody,
				bodySha256: sha256(body),
				legacyPath: "",
				canonicalPath:
					data.contentKind === "note" ? `/notes/${data.slug}/` : collectionPath,
				anchorAliases: {},
			});
		} else if (/\.(png|jpe?g|gif|webp|avif|svg)$/i.test(path)) {
			const bytes = await readFile(path);
			const { width, height } = await sharp(bytes).metadata();
			assets.push({
				sourcePath,
				sha256: sha256(bytes),
				width: width ?? 0,
				height: height ?? 0,
				publishedVariants: [],
			});
		}
	}
	assertCatalog(
		records.map((r) => ({
			entryId: r.sourcePath,
			data: r,
			hasBody: r.hasBody,
		})),
		{ courses, topics },
	);
	return { version: 1, sourceHead: "current-content", records, assets };
}
export async function verifyMigration(
	manifest: MigrationManifest,
	targetRoot: string,
): Promise<{
	records: number;
	published: number;
	assets: number;
	errors: string[];
}> {
	const errors: string[] = [];
	const sources = new Set(manifest.records.map((r) => r.sourcePath));
	let published = 0;
	for (const r of manifest.records) {
		const where = r.sourcePath;
		const path = resolve(targetRoot, r.targetPath);
		if (!existsSync(path)) {
			errors.push(`${where}: missing migrated record`);
			continue;
		}
		const raw = await readFile(path, "utf8");
		const body = bodyOf(raw);
		const data = noteDataSchema.safeParse(matter(raw).data);
		if (sha256(body) !== r.bodySha256)
			errors.push(`${where}: body SHA256 differs`);
		if (!data.success) {
			errors.push(`${where}: invalid metadata ${data.error.message}`);
			continue;
		}
		for (const key of [
			"id",
			"slug",
			"visibility",
			"type",
			"contentKind",
			"date",
			"updatedAt",
			"course",
			"topics",
		] as const)
			if (JSON.stringify(data.data[key]) !== JSON.stringify(r[key]))
				errors.push(`${where}: ${key} differs from manifest`);
		if (
			isPublicNote({ entryId: where, data: data.data, hasBody: !!body.trim() })
		)
			published++;
	}
	for (const file of await walk(targetRoot))
		if (/\.mdx?$/.test(file)) {
			const origin = matter(await readFile(file, "utf8")).data.migrationSource;
			if (origin && !sources.has(origin))
				errors.push(`${origin}: missing source record in manifest`);
		}
	for (const asset of manifest.assets) {
		const path = resolve(targetRoot, asset.sourcePath);
		if (!existsSync(path)) errors.push(`${asset.sourcePath}: missing asset`);
		else if (sha256(await readFile(path)) !== asset.sha256)
			errors.push(`${asset.sourcePath}: asset SHA256 differs`);
	}
	return {
		records: manifest.records.length,
		published,
		assets: manifest.assets.length,
		errors,
	};
}
export async function verifyRenderedSite(
	siteRoot: string,
	manifest: MigrationManifest,
): Promise<{ errors: string[] }> {
	const errors: string[] = [];
	const assets = new Map(manifest.assets.map((a) => [a.sourcePath, a]));
	for (const a of manifest.assets) a.publishedVariants = [];
	for (const r of manifest.records) {
		if (
			!r.hasBody ||
			r.visibility === "draft" ||
			(r.contentKind === "collection" && r.visibility !== "published")
		)
			continue;
		const path = resolve(siteRoot, `.${r.canonicalPath}`, "index.html");
		if (!existsSync(path)) {
			errors.push(`${r.sourcePath}: missing article output`);
			continue;
		}
		const html = await readFile(path, "utf8");
		const tree = fromHtml(html);
		const ids = new Set<string>();
		const links: string[] = [];
		let h1 = 0;
		if (
			/mermaid-error|Syntax error in text|__ASTRO_IMAGE_|class="katex-error/.test(
				html,
			)
		)
			errors.push(`${r.sourcePath}: diagram/math/image render error`);
		visit(tree, "element", (node) => {
			const p = node.properties;
			if (p.id) ids.add(String(p.id));
			if (node.tagName === "h1") h1++;
			if (node.tagName === "a" && p.href) links.push(String(p.href));
			if (node.tagName !== "img") return;
			const source = p.dataSourceAsset ?? p["data-source-asset"];
			if (!source) return;
			const asset = assets.get(String(source));
			if (!asset) {
				errors.push(`${r.sourcePath}: unknown source image ${source}`);
				return;
			}
			if (!Number(p.width) || !Number(p.height) || !(p.srcSet ?? p.srcset))
				errors.push(`${r.sourcePath}: image lacks dimensions/srcset ${source}`);
			const variants = [{ url: String(p.src), width: Number(p.width) }];
			for (const v of String(p.srcSet ?? p.srcset ?? "").split(",")) {
				const [url, width] = v.trim().split(/\s+/);
				if (url && width)
					variants.push({ url, width: Number(width.replace(/w$/, "")) });
			}
			const original = String(
				p.dataOriginalUrl ?? p["data-original-url"] ?? "",
			);
			if (!original)
				errors.push(`${r.sourcePath}: image lacks original ${source}`);
			else variants.push({ url: original, width: asset.width });
			for (const v of variants) {
				const dest = outputFile(siteRoot, v.url);
				if (!existsSync(dest))
					errors.push(`${r.sourcePath}: missing image output ${v.url}`);
				if (
					!asset.publishedVariants.some(
						(a) => a.url === v.url && a.width === v.width,
					)
				)
					asset.publishedVariants.push(v);
			}
		});
		if (h1 !== 1) errors.push(`${r.sourcePath}: h1 count ${h1}`);
		for (const href of links) {
			if (
				/^(https?:|mailto:|data:|javascript:)/i.test(href) ||
				href === "/" ||
				href === ""
			)
				continue;
			const target = new URL(href, "https://verify.invalid" + r.canonicalPath);
			let fragment = "";
			try {
				fragment = decodeURIComponent(target.hash.slice(1));
			} catch {
				fragment = target.hash.slice(1);
			}
			if (target.pathname === r.canonicalPath && fragment && !ids.has(fragment))
				errors.push(`${r.sourcePath}: missing anchor ${fragment}`);
			if (target.pathname !== r.canonicalPath) {
				let pathname = target.pathname;
				try {
					pathname = decodeURIComponent(pathname);
				} catch {}
				const dest = resolve(siteRoot, "." + pathname);
				if (!existsSync(dest) && !existsSync(resolve(dest, "index.html")))
					errors.push(`${r.sourcePath}: broken local link ${href}`);
			}
		}
	}
	for (const a of manifest.assets)
		for (const v of a.publishedVariants)
			if (
				v.url.startsWith("/images/original/") &&
				existsSync(outputFile(siteRoot, v.url)) &&
				sha256(await readFile(outputFile(siteRoot, v.url))) !== a.sha256
			)
				errors.push(`${a.sourcePath}: published original hash differs`);
	return { errors };
}
/** Catch stale or foreign build data even when every expected article exists. */
export function verifyPublicNoteIndex(
	index: unknown,
	expected: string[],
): string[] {
	if (!Array.isArray(index)) return ["Invalid public article index"];
	const missing = new Set(expected);
	const errors: string[] = [];
	for (const entry of index) {
		if (typeof entry?.url !== "string")
			errors.push("Missing public article URL");
		else if (!missing.delete(entry.url))
			errors.push(`Unexpected or duplicate public article: ${entry.url}`);
	}
	for (const url of missing) errors.push(`Missing public article: ${url}`);
	return errors;
}
async function main(args: string[]): Promise<void> {
	const value = (key: string, fallback: string): string =>
		args.includes(key) ? args[args.indexOf(key) + 1] : fallback;
	const path = value("--manifest", "migration/manifest.json");
	const audit = args.includes("--audit-migration");
	const notesOnly = args.includes("--notes-only");
	const contentRoot = value("--content-root", "src/content/posts");
	const warnings: NoteWarning[] = [];
	const manifest: MigrationManifest = audit
		? JSON.parse(await readFile(path, "utf8"))
		: await readCurrentManifest(contentRoot, warnings);
	if (notesOnly) {
		console.log(formatNoteWarnings(warnings, true));
		return;
	}
	if (warnings.length) console.warn(formatNoteWarnings(warnings, false));
	const content = audit
		? await verifyMigration(manifest, contentRoot)
		: {
				records: manifest.records.length,
				published: manifest.records.filter((r) =>
					isPublicNote({ entryId: r.sourcePath, data: r, hasBody: r.hasBody }),
				).length,
				assets: manifest.assets.length,
				errors: [] as string[],
			};
	const root = value("--site-root", resolveSiteRoot());
	const rendered = await verifyRenderedSite(root, manifest);
	if (!audit) {
		const index = JSON.parse(
			await readFile(resolve(root, "api/allPostMeta.json"), "utf8"),
		);
		const urls = manifest.records.flatMap((r) =>
			isPublicNote({ entryId: r.sourcePath, data: r, hasBody: r.hasBody })
				? [r.canonicalPath]
				: [],
		);
		rendered.errors.push(...verifyPublicNoteIndex(index, urls));
	}
	if (args.includes("--update-variants") && !audit)
		throw new Error("Updating historical variants requires --audit-migration");
	if (args.includes("--update-variants"))
		await writeFile(path, JSON.stringify(manifest, null, 2) + "\n");
	console.log(
		JSON.stringify(
			{
				...content,
				renderedErrors: rendered.errors,
				referencedAssets: manifest.assets.filter(
					(a) => a.publishedVariants.length,
				).length,
			},
			null,
			2,
		),
	);
	if (content.errors.length || rendered.errors.length) process.exitCode = 1;
}
if (
	process.argv[1] &&
	import.meta.url === pathToFileURL(resolve(process.argv[1])).href
)
	await main(process.argv.slice(2));
