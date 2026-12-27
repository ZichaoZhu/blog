import { cp, symlink } from "node:fs/promises";
import { basename, join } from "node:path";

const excluded = new Set([
	".git",
	".worktrees",
	".superpowers",
	".paper-trees",
	".vercel",
	".agents",
	".codex",
	".next",
	".generated",
	"node_modules",
	"dist",
	"test-results",
	"playwright-report",
]);

/** cp tests each directory before descending, including nested workspaces. */
export async function copyTestWorkspace(
	source: string,
	dest: string,
	suite: "authoring" | "benchmark" | "paper-trees",
): Promise<void> {
	const astro = join(source, ".astro");
	await cp(source, dest, {
		recursive: true,
		filter(path) {
			if (path === source) return true;
			const name = basename(path);
			if (name === ".astro") return path === astro && suite !== "paper-trees";
			if (suite === "authoring" && path === join(astro, "cache")) return false;
			if (name.startsWith(".env")) return name === ".env.example";
			return !excluded.has(name);
		},
	});
	// The Studio adapter needs a physical install to trace deployed files.
	if (suite !== "paper-trees")
		await symlink(
			join(source, "node_modules"),
			join(dest, "node_modules"),
			"dir",
		);
}
