import { type CollectionEntry, render } from "astro:content";
import { getSortedPosts } from "../../../utils/content-utils";

export async function getStaticPaths(): Promise<
	{ params: { slug: string }; props: { post: CollectionEntry<"posts"> } }[]
> {
	return (await getSortedPosts()).map((post) => ({
		params: { slug: post.data.slug },
		props: { post },
	}));
}
export async function GET({
	props,
}: {
	props: { post: CollectionEntry<"posts"> };
}): Promise<Response> {
	const { remarkPluginFrontmatter } = await render(props.post);
	return Response.json(remarkPluginFrontmatter.passages);
}
