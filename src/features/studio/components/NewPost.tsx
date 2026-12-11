"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { PostEditor } from "./PostEditor";
import { EditorBodySkeleton } from "./StudioSkeleton";

/* A draft lives in this browser, which the server cannot see. */
const OpenDraft = dynamic(() => import("./OpenDraft"), {
  ssr: false,
  loading: () => <EditorBodySkeleton />,
});

/**
 * A blank page, or the draft the address names.
 *
 * Saving a new post as a draft writes `?draft=<id>` into the address in
 * place, so the blank editor stays mounted with its photograph. Arriving at
 * the bare address again (from a link, say) must then start a new page
 * rather than carry on with that draft, so the blank editor is remounted
 * whenever the address loses its draft.
 */
export function NewPost({
  draftId,
  categories,
}: {
  draftId: string | null;
  categories: string[];
}) {
  const named = useSearchParams().get("draft");
  const [seen, setSeen] = useState(named);
  const [page, setPage] = useState(0);
  /* Adjusted while rendering, as React advises for state that follows a
     value: no effect, and no frame with the old draft on screen. */
  if (named !== seen) {
    setSeen(named);
    if (named === null) setPage((was) => was + 1);
  }

  return draftId ? (
    <OpenDraft key={draftId} draftId={draftId} categories={categories} />
  ) : (
    <PostEditor key={page} categories={categories} />
  );
}
