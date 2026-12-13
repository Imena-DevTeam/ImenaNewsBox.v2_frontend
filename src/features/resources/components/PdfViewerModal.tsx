"use client";

import { Download, ExternalLink, FileText, X } from "lucide-react";
import { buttonClasses } from "@/components/ui/Button";
import { useModalDialog } from "@/components/ui/useModalDialog";
import { cn } from "@/lib/cn";
import { CATEGORY_LABEL } from "../categories";
import type { FamilyDocument } from "../types";
import { fileHref, formatFileSize } from "../wire";

const PUBLISHED = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/**
 * Reading a document without leaving the archive.
 *
 * The file itself is shown, in the browser's own PDF reader, which already
 * pages, zooms, searches and prints. The viewer adds only what it lacks: the
 * title and details, Download, and a way out to a full tab. It used to draw
 * two invented pages of "certified" text in place of the file, which showed
 * the reader something the document does not say.
 *
 * The file is this site's copy (`/resources/<id>/file`), which the Next
 * server streams from the backend with the reader's token.
 *
 * A native <dialog>, like the others in this codebase: Escape, focus trapped
 * inside, the page behind inert, and focus back on the card that opened it.
 */
export function PdfViewerModal({
  resource,
  onClose,
}: {
  resource: FamilyDocument | null;
  onClose: () => void;
}) {
  const dialog = useModalDialog(resource !== null);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      aria-labelledby="pdf-viewer-title"
      className="bg-surface open:animate-dialog-pop backdrop:bg-member-ink/60 m-auto h-dvh max-h-dvh w-full max-w-none overflow-hidden p-0 shadow-2xl motion-reduce:animate-none sm:h-[min(90dvh,60rem)] sm:w-[min(64rem,calc(100vw-2rem))] sm:rounded-lg"
    >
      {resource ? (
        <div className="flex h-full flex-col">
          <header className="border-member-border flex shrink-0 items-center gap-3 border-b px-4 py-3 sm:px-6">
            <span className="bg-member-tint text-brand grid size-10 shrink-0 place-items-center rounded-md">
              <FileText aria-hidden className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h2
                id="pdf-viewer-title"
                className="text-body text-member-ink truncate font-semibold"
              >
                {resource.title}
              </h2>
              <p className="text-caption text-muted truncate">
                {CATEGORY_LABEL[resource.category]} ·{" "}
                {formatFileSize(resource.fileSize)} ·{" "}
                {PUBLISHED.format(new Date(resource.publishedAt))}
              </p>
            </div>
            <a
              href={fileHref(resource.id, true)}
              download={resource.fileName}
              className={cn(
                buttonClasses({ variant: "outline", size: "sm" }),
                "hidden sm:inline-flex",
              )}
            >
              <Download aria-hidden className="size-4" />
              Download
            </a>
            <a
              href={fileHref(resource.id)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open in a new tab"
              className="text-member-ink hover:bg-member-tint grid size-10 shrink-0 place-items-center rounded-full"
            >
              <ExternalLink aria-hidden className="size-5" />
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="text-member-ink hover:bg-member-tint grid size-10 shrink-0 place-items-center rounded-full"
            >
              <X aria-hidden className="size-5" />
            </button>
          </header>

          <iframe
            key={resource.id}
            src={fileHref(resource.id)}
            title={`${resource.title}, the document`}
            className="bg-member-field min-h-0 w-full flex-1"
          />

          {/* Phones open PDFs outside the page, so the two actions that work
              everywhere are kept in reach of the thumb. */}
          <footer className="border-member-border flex shrink-0 gap-3 border-t p-3 sm:hidden">
            <a
              href={fileHref(resource.id, true)}
              download={resource.fileName}
              className={cn(buttonClasses(), "flex-1")}
            >
              <Download aria-hidden className="size-4" />
              Download
            </a>
          </footer>
        </div>
      ) : null}
    </dialog>
  );
}
