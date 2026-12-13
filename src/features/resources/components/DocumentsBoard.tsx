"use client";

import { useState, useTransition } from "react";
import { FileText } from "lucide-react";
import { deleteDocument } from "@/app/actions/resources";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toaster";
import { useModalDialog } from "@/components/ui/useModalDialog";
import { CATEGORY_LABEL } from "../categories";
import type { FamilyDocument } from "../types";
import { fileHref, formatFileSize, inReadingOrder } from "../wire";
import { DocumentForm } from "./DocumentForm";
import { reach } from "@/lib/reach";

/* In UTC, like every date here: the server renders in UTC and a phone in
   Kigali reads UTC+2, so a document published late in the evening showed
   a different day on each, and the page failed to hydrate. */
const PUBLISHED = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/**
 * The studio's list of the family's documents: each one opens, is
 * corrected in a dialog, or is deleted after a confirmation, because a
 * deleted document and its file cannot be brought back.
 *
 * The list is the server's: a save or a delete revalidates the page, so
 * what shows is what the backend holds. A sample document deleted in
 * fixture mode is only taken off this copy.
 */
export function DocumentsBoard({
  documents,
}: {
  documents: FamilyDocument[] | null;
}) {
  const toast = useToast();
  const [editing, setEditing] = useState<FamilyDocument | null>(null);
  const [deleting, setDeleting] = useState<FamilyDocument | null>(null);
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const [pending, startTransition] = useTransition();
  const dialog = useModalDialog(editing !== null);

  if (documents === null) {
    return (
      <p role="status" className="text-body text-muted">
        The family archive could not be reached. Try again in a moment.
      </p>
    );
  }

  const shown = inReadingOrder(documents).filter((one) => !gone.has(one.id));

  const remove = (document: FamilyDocument) => {
    setDeleting(null);
    startTransition(async () => {
      const outcome = await reach(deleteDocument(document.id));
      if (outcome.ok) setGone((was) => new Set(was).add(document.id));
      toast({ message: outcome.message });
    });
  };

  return (
    <>
      {shown.length === 0 ? (
        <p className="text-body text-muted">
          No documents have been shared yet.
        </p>
      ) : (
        <ul className="divide-member-border border-member-border bg-surface divide-y rounded-lg border">
          {shown.map((document) => (
            <li
              key={document.id}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:p-5"
            >
              <span className="bg-member-tint text-brand hidden size-10 shrink-0 place-items-center rounded-md sm:grid">
                <FileText aria-hidden className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <a
                  href={fileHref(document.id)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-body text-member-ink hover:text-brand font-semibold"
                >
                  {document.title}
                </a>
                <p className="text-caption text-muted mt-1">
                  {[
                    CATEGORY_LABEL[document.category],
                    document.featured ? "Featured" : null,
                    formatFileSize(document.fileSize),
                    PUBLISHED.format(new Date(document.publishedAt)),
                    document.uploadedBy,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setEditing(document)}
                >
                  Edit<span className="sr-only"> {document.title}</span>
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  disabled={pending}
                  onClick={() => setDeleting(document)}
                >
                  Delete<span className="sr-only"> {document.title}</span>
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <dialog
        ref={dialog}
        onClose={() => setEditing(null)}
        onCancel={() => setEditing(null)}
        aria-labelledby="document-dialog-title"
        className="bg-surface open:animate-dialog-pop backdrop:bg-member-ink/50 m-auto w-[min(36rem,calc(100vw-2rem))] rounded-lg p-0 shadow-xl motion-reduce:animate-none"
      >
        {editing ? (
          <div className="p-6">
            <h2
              id="document-dialog-title"
              className="text-h4 text-member-ink mb-5 font-semibold"
            >
              {editing.title}
            </h2>
            {/* Keyed, so another document rebuilds the fields. */}
            <DocumentForm
              key={editing.id}
              document={editing}
              onCancel={() => setEditing(null)}
              onDone={(_saved, message) => {
                setEditing(null);
                toast({ message });
              }}
            />
          </div>
        ) : null}
      </dialog>

      <ConfirmDialog
        open={deleting !== null}
        destructive
        title="Delete this document?"
        description={
          <>
            “{deleting?.title}” and its PDF leave the family archive for
            everybody. This cannot be undone.
          </>
        }
        confirmLabel="Delete the document"
        onConfirm={() => deleting && remove(deleting)}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}
