"use client";

import { useId, useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FileText } from "lucide-react";
import {
  saveDocument,
  uploadDocument,
  type ResourceField,
  type ResourceOutcome,
} from "@/app/actions/resources";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { cn } from "@/lib/cn";
import { CATEGORY_LABEL, RESOURCE_CATEGORIES } from "../categories";
import {
  documentProblem,
  RESOURCE_LIMITS,
  resourceSchema,
  type ResourceValues,
} from "../schemas";
import type { FamilyDocument } from "../types";
import { formatFileSize } from "../wire";
import { reach } from "@/lib/reach";

const FIELD =
  "rounded-field bg-surface border-field-border text-text transition-fast w-full border px-4";

/**
 * A document's PDF and details: a new one, or a correction to `document`.
 *
 * The form waits for the backend's answer, so a refusal (a file that is not
 * a PDF, a title too long) is shown beside what caused it. A correction
 * sends only what changed, and the PDF only when another one is chosen.
 */
export function DocumentForm({
  document,
  onDone,
  onCancel,
}: {
  document?: FamilyDocument;
  /** After the backend has kept it: the stored document, or null in
      fixture mode, with what to tell the writer. */
  onDone: (document: FamilyDocument | null, message: string) => void;
  onCancel?: () => void;
}) {
  const id = useId();
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [refusal, setRefusal] = useState<string | null>(null);
  /* Bumped to empty the file input after a refused file. */
  const [slot, setSlot] = useState(0);
  const [pending, startTransition] = useTransition();

  const initial: ResourceValues = {
    title: document?.title ?? "",
    category: document?.category ?? "documents",
    description: document?.description ?? "",
    featured: document?.featured ?? false,
  };
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm<ResourceValues>({
    resolver: zodResolver(resourceSchema),
    defaultValues: initial,
  });
  const description = useWatch({ control, name: "description" });

  const choose = (picked: File | undefined) => {
    setRefusal(null);
    if (!picked) return;
    const problem = documentProblem(picked);
    if (problem) {
      setFile(null);
      setFileError(problem);
      setSlot((was) => was + 1);
      return;
    }
    setFile(picked);
    setFileError(null);
  };

  const answer = (outcome: ResourceOutcome) => {
    if (outcome.ok) {
      onDone(outcome.document, outcome.message);
      return;
    }
    setRefusal(outcome.message);
    for (const [field, message] of Object.entries(outcome.fields ?? {})) {
      if (field === "file") setFileError(message);
      else setError(field as Exclude<ResourceField, "file">, { message });
    }
  };

  const submit = handleSubmit((values) => {
    setRefusal(null);
    if (!document && !file) {
      setFileError("Choose the PDF to upload.");
      return;
    }
    const form = new FormData();
    if (file) form.append("file", file, file.name);
    for (const name of ["title", "category", "description"] as const) {
      if (!document || values[name] !== initial[name]) {
        form.append(name, values[name]);
      }
    }
    if (!document || values.featured !== initial.featured) {
      form.append("featured", String(values.featured));
    }
    startTransition(async () => {
      answer(
        document
          ? await reach(saveDocument(document.id, form))
          : await reach(uploadDocument(form)),
      );
    });
  });

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <div>
        <p className="text-body-sm mb-2 block font-medium">
          {document ? "The PDF" : "The PDF, up to 4 MB"}
        </p>
        <label
          htmlFor={`${id}-file`}
          className={cn(
            "rounded-field border-field-border hover:border-brand bg-member-panel flex cursor-pointer items-center gap-3 border border-dashed p-4",
            fileError && "border-danger",
          )}
        >
          <span className="bg-member-tint text-brand grid size-10 shrink-0 place-items-center rounded-md">
            <FileText aria-hidden className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="text-body-sm text-member-ink block truncate font-medium">
              {file ? file.name : document ? document.fileName : "Choose a PDF"}
            </span>
            <span className="text-caption text-muted block">
              {file
                ? formatFileSize(file.size)
                : document
                  ? `${formatFileSize(document.fileSize)}. Choose another PDF to replace it, up to 4 MB.`
                  : "Larger files cannot be sent from this site."}
            </span>
          </span>
        </label>
        <input
          key={slot}
          id={`${id}-file`}
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only"
          aria-invalid={fileError ? true : undefined}
          aria-describedby={fileError ? `${id}-file-error` : undefined}
          onChange={(event) => choose(event.target.files?.[0])}
        />
        {fileError ? (
          <p
            id={`${id}-file-error`}
            role="alert"
            className="text-danger text-body-sm mt-1.5"
          >
            {fileError}
          </p>
        ) : null}
      </div>

      <TextField
        label="Title"
        autoComplete="off"
        error={errors.title?.message}
        {...register("title")}
      />

      <div>
        <label
          htmlFor={`${id}-category`}
          className="text-body-sm mb-2 block font-medium"
        >
          Category
        </label>
        <select
          id={`${id}-category`}
          className={cn(FIELD, "h-12")}
          {...register("category")}
        >
          {RESOURCE_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {CATEGORY_LABEL[category]}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label
          htmlFor={`${id}-description`}
          className="text-body-sm mb-2 block font-medium"
        >
          Description (optional)
        </label>
        <textarea
          id={`${id}-description`}
          rows={3}
          autoComplete="off"
          aria-invalid={errors.description ? true : undefined}
          aria-describedby={`${id}-description-count`}
          className={cn(
            FIELD,
            "resize-none py-3 leading-relaxed",
            errors.description && "border-danger",
          )}
          {...register("description")}
        />
        <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-2">
          {errors.description ? (
            <p role="alert" className="text-danger text-body-sm">
              {errors.description.message}
            </p>
          ) : (
            <span />
          )}
          <p
            id={`${id}-description-count`}
            className="text-caption text-muted tabular-nums"
          >
            {description.length}/{RESOURCE_LIMITS.description}
          </p>
        </div>
      </div>

      <label className="text-body-sm flex items-center gap-3">
        <input
          type="checkbox"
          className="accent-brand size-5"
          {...register("featured")}
        />
        Featured: shown first on the Resources page
      </label>

      {refusal ? (
        <p role="alert" className="text-danger text-body-sm">
          {refusal}
        </p>
      ) : null}

      <div className="flex flex-wrap justify-end gap-3">
        {onCancel ? (
          <Button variant="ghost" onClick={onCancel} disabled={pending}>
            Cancel
          </Button>
        ) : null}
        <Button type="submit" disabled={pending}>
          {pending
            ? document
              ? "Saving…"
              : "Uploading…"
            : document
              ? "Save changes"
              : "Upload the document"}
        </Button>
      </div>
    </form>
  );
}
