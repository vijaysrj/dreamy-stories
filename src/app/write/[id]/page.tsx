import { notFound } from "next/navigation";
import { getStoryById, listFacets } from "@/lib/stories";
import Editor from "./Editor";

export const dynamic = "force-dynamic";
export const metadata = { title: "Editing · VijaySRJ’s Stories", robots: { index: false } };
// Image generation runs inside this page's server actions and can take ~20 s.
export const maxDuration = 60;

export default async function EditStory({ params }: PageProps<"/write/[id]">) {
  const { id } = await params;
  const [story, facets] = await Promise.all([getStoryById(id), listFacets(false)]);
  if (!story) notFound();
  return <Editor story={story} knownTags={facets.tags} knownCollections={facets.collections} />;
}
