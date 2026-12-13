import type { Metadata } from "next";
import { PenLine } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { ROUTES } from "@/constants/routes";
import { StudioTabs } from "@/features/studio/components/StudioTabs";
import { PostsArchive } from "@/features/studio/components/PostsArchive";
import { loadPosts } from "@/app/(member)/_lib/posts";

export const metadata: Metadata = {
  title: "Manage Posts",
  description: "Every post on the family blog, and the drafts on this device.",
};

export default async function StudioPostsPage() {
  const posts = await loadPosts();
  const subtitle =
    posts === null
      ? "The family blog could not be reached"
      : `${posts.length} post${posts.length === 1 ? "" : "s"} on the family blog`;

  return (
    <div className="section-enter min-w-0 pb-12">
      {/* The bar sits between the title and the line under it, so the
          subtitle reads as a caption to the page rather than to the rule. */}
      <PageHeader title="POSTS" />
      <span aria-hidden className="accent-bar bg-brand mt-3" />
      <p className="text-body-sm text-muted mt-2">{subtitle}</p>

      <div className="mt-5 flex justify-end">
        <ButtonLink variant="brand" size="sm" href={ROUTES.STUDIO_POST_NEW}>
          <PenLine aria-hidden className="size-4" />
          Write a post
        </ButtonLink>
      </div>

      <div className="mt-6">
        <StudioTabs />
      </div>

      <div className="mt-6">
        <PostsArchive posts={posts} />
      </div>
    </div>
  );
}
