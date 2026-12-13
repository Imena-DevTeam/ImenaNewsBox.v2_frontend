"use client";

import { useState } from "react";
import { PenLine } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ROUTES } from "@/constants/routes";
import { readDrafts } from "../drafts";
import { PostEditor } from "./PostEditor";

/**
 * A draft from this device, opened in the editor.
 *
 * Only ever rendered in the browser (`NewPost` loads it without a server
 * render), so the draft is read once, as it mounts. Read once on purpose:
 * publishing removes the draft from the device, and the editor must stay
 * on screen while it moves on to the published post.
 */
export default function OpenDraft({
  draftId,
  categories,
}: {
  draftId: string;
  categories: string[];
}) {
  const [draft] = useState(() =>
    readDrafts().find((one) => one.id === draftId),
  );

  if (!draft) {
    return (
      <div className="border-member-border bg-member-panel rounded-md border">
        <EmptyState
          title="That draft is not on this device."
          description="Drafts are kept in the browser they were written in, until they are published."
          action={
            <ButtonLink variant="brand" size="md" href={ROUTES.STUDIO_POST_NEW}>
              <PenLine aria-hidden className="size-4" />
              Start a new post
            </ButtonLink>
          }
        />
      </div>
    );
  }

  return <PostEditor draft={draft} categories={categories} />;
}
