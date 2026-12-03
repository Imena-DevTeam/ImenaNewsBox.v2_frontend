"use client";

import dynamic from "next/dynamic";
import { PostEditor } from "./PostEditor";
import { EditorBodySkeleton } from "./StudioSkeleton";

/* A draft lives in this browser, which the server cannot see. */
const OpenDraft = dynamic(() => import("./OpenDraft"), {
  ssr: false,
  loading: () => <EditorBodySkeleton />,
});

/** A blank page, or the draft the address names. */
export function NewPost({
  draftId,
  categories,
}: {
  draftId: string | null;
  categories: string[];
}) {
  return draftId ? (
    <OpenDraft key={draftId} draftId={draftId} categories={categories} />
  ) : (
    <PostEditor categories={categories} />
  );
}
