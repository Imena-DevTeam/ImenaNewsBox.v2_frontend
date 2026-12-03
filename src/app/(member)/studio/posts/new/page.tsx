import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { categoriesOf } from "@/features/blogs/data";
import { NewPost } from "@/features/studio/components/NewPost";
import { StudioTabs } from "@/features/studio/components/StudioTabs";
import { loadPosts } from "@/app/(member)/_lib/posts";

export const metadata: Metadata = {
  title: "Write a Post",
  description: "Add a story to the family blog.",
};

/**
 * A new post, or a draft from this device: `?draft=<id>` names it. The
 * server cannot see the draft, so the page hands the id to the browser.
 */
export default async function StudioNewPostPage({
  searchParams,
}: {
  searchParams: Promise<{ draft?: string | string[] }>;
}) {
  const [{ draft }, posts] = await Promise.all([searchParams, loadPosts()]);
  const draftId = typeof draft === "string" && draft ? draft : null;

  return (
    <div className="section-enter min-w-0 pb-12">
      <PageHeader title="POSTS" />
      <span aria-hidden className="accent-bar bg-brand mt-3" />
      <p className="text-body-sm text-muted mt-2">
        {draftId ? "A draft on this device" : "Write a new one"}
      </p>

      <div className="mt-6">
        <StudioTabs />
      </div>

      {/* Full width, not a column: the words are the work, and the rail
          needs room beside them. */}
      <div className="mt-8">
        <NewPost draftId={draftId} categories={categoriesOf(posts ?? [])} />
      </div>
    </div>
  );
}
