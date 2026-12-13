import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { FolderPlus, PenLine } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { CountUp } from "@/components/ui/CountUp";
import { ROUTES } from "@/constants/routes";
import { ActivityList } from "@/features/admin/components/ActivityList";
import { AdminBoard } from "@/features/admin/components/AdminBoard";
import { AttentionQueue } from "@/features/admin/components/AttentionQueue";
import {
  DraftCount,
  ResumeWriting,
} from "@/features/studio/components/ResumeWriting";
import { StudioTabs } from "@/features/studio/components/StudioTabs";
import { recentlyPublished, studioAttention } from "@/features/studio/data";
import { requireViewer } from "@/lib/viewer";
import { loadAlbums } from "@/app/(member)/_lib/albums";
import { loadPosts } from "@/app/(member)/_lib/posts";

export const metadata: Metadata = {
  title: "Studio",
  description: "What is waiting to be written, and what has been published.",
};

export default async function StudioPage() {
  const [{ person }, posts, albums] = await Promise.all([
    requireViewer(),
    loadPosts(),
    loadAlbums(),
  ]);
  const waiting = studioAttention(albums ?? []);

  /* Fixed at render on the server and handed down, so the server and the
     client agree what "2 hours ago" means. */
  const now = new Date().toISOString();

  const figure = "text-h1-m text-member-ink font-bold";
  const counts: { label: string; value: ReactNode; href: string }[] = [
    /* Absent rather than zero when the blog cannot be asked. */
    ...(posts
      ? [
          {
            label: "Published",
            value: (
              <CountUp
                value={posts.length}
                durationMs={420}
                className={figure}
              />
            ),
            href: ROUTES.STUDIO_POSTS,
          },
        ]
      : []),
    {
      label: "Drafts here",
      value: <DraftCount className={figure} />,
      href: ROUTES.STUDIO_POSTS,
    },
    /* Absent rather than zero when the gallery cannot be asked. */
    ...(albums
      ? [
          {
            label: "Albums",
            value: (
              <CountUp
                value={albums.length}
                durationMs={420}
                className={figure}
              />
            ),
            href: ROUTES.STUDIO_ALBUMS,
          },
        ]
      : []),
  ];

  return (
    <div className="section-enter min-w-0 pb-12">
      <PageHeader title="STUDIO" />
      <span aria-hidden className="accent-bar bg-brand mt-3" />

      <div className="mt-6">
        <StudioTabs />
      </div>

      <p className="text-body-sm text-muted mt-6 text-pretty">
        Signed in as{" "}
        <span className="text-member-ink font-medium">{person.name}</span> ·{" "}
        {person.role}
      </p>

      {/* The page leads with the writing, not with a row of buttons: the
          first question a writer has is where they left off. */}
      <div className="mt-5">
        <ResumeWriting />
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <ButtonLink
          variant="outline"
          size="md"
          href={ROUTES.STUDIO_POST_NEW}
          className="border-brand text-brand hover:border-brand-hover"
        >
          <PenLine aria-hidden className="size-4" />
          Write a post
        </ButtonLink>
        <ButtonLink
          variant="outline"
          size="md"
          href={ROUTES.STUDIO_ALBUM_NEW}
          className="border-brand text-brand hover:border-brand-hover"
        >
          <FolderPlus aria-hidden className="size-4" />
          Create an album
        </ButtonLink>
      </div>

      <div className="mt-10 md:mt-14">
        <AdminBoard
          bands={[
            {
              id: "attention",
              heading: "Needs attention",
              note:
                waiting.length > 0 ? `${waiting.length} waiting` : undefined,
              body: (
                <AttentionQueue
                  items={waiting}
                  emptyTitle="Nothing is waiting."
                  emptyDescription="Every album has photographs in it."
                />
              ),
            },
            {
              id: "activity",
              heading: "Recently published",
              body: posts ? (
                <ActivityList entries={recentlyPublished(posts)} now={now} />
              ) : (
                <p role="alert" className="text-body-sm text-muted px-5 py-4">
                  The family blog could not be reached.
                </p>
              ),
            },
          ]}
        />
      </div>

      <section aria-labelledby="studio-counts" className="mt-10 md:mt-14">
        <h2 id="studio-counts" className="sr-only">
          The archive, in numbers
        </h2>
        <ul className="border-member-border divide-member-border bg-member-panel flex flex-col divide-y rounded-md border sm:flex-row sm:divide-x sm:divide-y-0">
          {counts.map((count) => (
            <li key={count.label} className="flex-1">
              <Link
                href={count.href}
                className="focus-visible:outline-brand hover:bg-member-tint transition-fast flex flex-col items-center gap-1 px-5 py-7"
              >
                {/* The figure climbs to itself once, when the strip is
                    scrolled to: read, not admired, so it is quick. */}
                {count.value}
                <span className="text-caption text-muted tracking-widest uppercase">
                  {count.label}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
