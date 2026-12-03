"use client";

import Link from "next/link";
import { ArrowRight, PenLine } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { ROUTES } from "@/constants/routes";
import { formatPostDate } from "@/features/blogs/data";
import { draftHref, useDrafts } from "../drafts";

/**
 * The thing she came here to do: carry on with the newest draft on this
 * device, or start a new one when nothing is unfinished.
 *
 * Drafts live in this browser, so the band is drawn there; the server
 * shows its outline until then. **Carry on** is the only filled button on
 * the page.
 */
export function ResumeWriting() {
  const drafts = useDrafts();

  if (drafts === null) {
    return <Skeleton className="h-36 w-full rounded-md" />;
  }

  const [newest, ...rest] = drafts;

  if (!newest) {
    return (
      <div className="border-member-border bg-member-panel rounded-md border p-6">
        <p className="text-h4-m text-member-ink">Nothing is unfinished.</p>
        <p className="text-body-sm text-muted mt-2">
          No drafts are kept on this device.
        </p>
        <div className="mt-5">
          <ButtonLink variant="brand" size="md" href={ROUTES.STUDIO_POST_NEW}>
            <PenLine aria-hidden className="size-4" />
            Start something new
          </ButtonLink>
        </div>
      </div>
    );
  }

  const href = draftHref(newest.id);
  const details = [
    "Draft",
    newest.category.trim(),
    `saved ${formatPostDate(newest.savedAt)}`,
  ].filter(Boolean);

  return (
    <div className="border-member-border bg-member-panel overflow-hidden rounded-md border">
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:gap-5 sm:p-6">
        <div className="min-w-0 flex-1">
          <p className="text-caption text-muted tracking-widest uppercase">
            Where you left off
          </p>

          <Link href={href} className="focus-visible:outline-brand group">
            <span className="text-h4-m text-member-ink group-hover:text-brand transition-fast mt-2 block text-balance">
              {newest.title.trim() || "Untitled draft"}
            </span>
          </Link>

          <p className="text-body-sm text-muted mt-2">{details.join(" · ")}</p>
        </div>

        <ButtonLink
          variant="brand"
          size="md"
          href={href}
          className="shrink-0 self-start sm:self-auto"
        >
          Carry on
          <ArrowRight aria-hidden className="size-4" />
        </ButtonLink>
      </div>

      {rest.length > 0 ? (
        <p className="text-caption text-muted border-member-border border-t px-5 py-3 sm:px-6">
          {rest.length} other draft{rest.length === 1 ? "" : "s"} on this device
          ·{" "}
          <Link
            href={ROUTES.STUDIO_POSTS}
            className="text-brand hover:text-brand-hover font-semibold underline-offset-4 hover:underline"
          >
            see them
          </Link>
        </p>
      ) : null}
    </div>
  );
}

/** How many drafts are on this device, for the overview's counts. */
export function DraftCount({ className }: { className?: string }) {
  const drafts = useDrafts();
  return <span className={className}>{drafts?.length ?? 0}</span>;
}
