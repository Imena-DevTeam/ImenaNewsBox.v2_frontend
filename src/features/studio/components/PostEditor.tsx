"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, PenLine, Trash2 } from "lucide-react";
import {
  deletePost,
  publishPost,
  savePost,
  type PostField,
} from "@/app/actions/posts";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toaster";
import { ROUTES } from "@/constants/routes";
import { formatPostDate } from "@/features/blogs/data";
import { cn } from "@/lib/cn";
import type { PostCover } from "@/types/post";
import {
  draftHref,
  newDraftId,
  removeDraft,
  saveDraft,
  type PostDraft,
} from "../drafts";
import { fromMarkup } from "../markup";
import {
  COVER_TYPES,
  coverProblem,
  POST_LIMITS,
  postSchema,
  type PostValues,
} from "../schemas";
import { reading } from "../writing";
import { PostPreview } from "./PostPreview";
import { UploadDropzone } from "./UploadDropzone";
import { reach } from "@/lib/reach";

/** A published post, opened for correction. */
export interface EditablePost {
  /** Sanity's id, which the post is written by. */
  id: string;
  slug: string;
  title: string;
  category: string;
  summary: string;
  /** The editor's words, from the post's blocks (`toMarkup`). */
  body: string;
  /** YYYY-MM-DD, the day it is dated. */
  date: string;
  cover: PostCover | null;
  /** What the body holds that this editor cannot keep (`bodyLosses`).
      When there is any, the words are corrected in Sanity Studio. */
  bodyLosses?: string[];
}

type Said = { ok: boolean; text: string } | null;

const FIELDS: (keyof PostValues)[] = [
  "title",
  "category",
  "summary",
  "body",
  "date",
];

const LIST = new Intl.ListFormat("en-US", { type: "conjunction" });

const field =
  "rounded-field bg-surface border-field-border text-text transition-fast w-full border px-4";

/**
 * Write a post, carry on with a draft, or correct a published one.
 *
 * The page is a writing surface, not a form: the title and the words take
 * the width, and the administration (the cover, the category, the summary,
 * the ways of leaving) sits in a sticky rail beside them.
 *
 * **A draft stays on this device**, words only, until it is published; the
 * backend holds published posts and nothing else. Publishing sends the cover
 * and then the post, and removes the draft from here. A published post is
 * corrected in place: only what changed is sent, so a post written in Sanity
 * Studio keeps everything that was not touched.
 *
 * The words are plain text with a few marks (`markup.ts`). **Preview** sets
 * them in the reading face, as the blog will.
 *
 * Enter in a field never publishes: every action is a button of its own,
 * because publishing reaches the whole family.
 */
export function PostEditor({
  post,
  draft,
  categories,
}: {
  post?: EditablePost;
  draft?: PostDraft;
  /** The categories posts already use, offered while typing one. */
  categories: string[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [preview, setPreview] = useState(false);
  const [said, setSaid] = useState<Said>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const [draftId, setDraftId] = useState(draft?.id ?? null);
  const [savedAt, setSavedAt] = useState(draft?.savedAt ?? null);

  /* A chosen file, held as an object URL so the preview can show it. A
     published post's own cover stands in until it is replaced. */
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [coverError, setCoverError] = useState<string | null>(null);
  /* Bumped to empty the cover slot: after a refused file, so it does not
     look chosen, and after a save, which used the one it held. */
  const [slot, setSlot] = useState(0);

  /* What the body holds that writing it back would lose. */
  const bodyLocked = (post?.bodyLosses ?? []).length > 0;

  const source = post ?? draft;
  const {
    register,
    handleSubmit,
    control,
    getValues,
    reset,
    setError,
    trigger,
    formState: { errors, isDirty, dirtyFields },
  } = useForm<PostValues>({
    resolver: zodResolver(postSchema),
    defaultValues: {
      title: source?.title ?? "",
      category: source?.category ?? "",
      summary: source?.summary ?? "",
      body: source?.body ?? "",
      date: source?.date ?? "",
    },
  });

  const title = useWatch({ control, name: "title" }) ?? "";
  const category = useWatch({ control, name: "category" }) ?? "";
  const summary = useWatch({ control, name: "summary" }) ?? "";
  const body = useWatch({ control, name: "body" }) ?? "";
  const blocks = useMemo(() => fromMarkup(body), [body]);
  const counted = reading(blocks);
  const over = summary.length > POST_LIMITS.summary;

  const cover = coverUrl ? { src: coverUrl, alt: "" } : (post?.cover ?? null);
  const hasCover = cover !== null;
  const unsaved = isDirty || coverFile !== null;

  const standing = post
    ? post.date
      ? `Published, dated ${formatPostDate(post.date)}`
      : "Published"
    : draftId && savedAt
      ? `Draft on this device, saved ${formatPostDate(savedAt)}`
      : "Not saved yet";

  /* An object URL holds the file until it is let go: when it is replaced,
     and when the editor goes. */
  useEffect(() => {
    if (!coverUrl) return;
    return () => URL.revokeObjectURL(coverUrl);
  }, [coverUrl]);

  /* Closing the tab loses what was not saved. The browser has its own
     wording. */
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  const pickCover = (files: File[]) => {
    const file = files[0] ?? null;
    const problem = file ? coverProblem(file) : null;
    setCoverError(problem);
    const kept = problem ? null : file;
    setCoverFile(kept);
    setCoverUrl(kept ? URL.createObjectURL(kept) : null);
    if (problem) setSlot((was) => was + 1);
  };

  /** Puts the server's objections on the fields they are about. */
  const refused = (
    message: string,
    fields?: Partial<Record<PostField, string>>,
  ) => {
    for (const [name, text] of Object.entries(fields ?? {})) {
      if (name === "cover") setCoverError(text);
      else setError(name as keyof PostValues, { message: text });
    }
    setSaid({ ok: false, text: message });
  };

  const formOf = (values: PostValues, names: (keyof PostValues)[]) => {
    const form = new FormData();
    for (const name of names) form.append(name, values[name]);
    if (coverFile) form.append("cover", coverFile);
    return form;
  };

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setSaid(null);
    try {
      await work();
    } finally {
      setBusy(false);
    }
  };

  const publish = handleSubmit(
    (values) =>
      run(async () => {
        if (!coverFile) {
          setCoverError("Choose a cover photograph before publishing.");
          setSaid({ ok: false, text: "A post needs a cover photograph." });
          return;
        }
        const outcome = await reach(publishPost(formOf(values, FIELDS)));
        if (!outcome.ok) return refused(outcome.message, outcome.fields);
        /* No slug: the sample blog stored nothing, so the draft stays. */
        if (!outcome.slug) {
          setSaid({ ok: true, text: outcome.message });
          return;
        }
        const slug = outcome.slug;
        if (draftId) removeDraft(draftId);
        reset(values);
        setCoverFile(null);
        setCoverUrl(null);
        toast({
          message: outcome.message,
          action: {
            label: "Read it",
            run: () => router.push(`${ROUTES.BLOGS}/${slug}`),
          },
        });
        router.replace(`${ROUTES.STUDIO_POSTS}/${slug}/edit`);
      }),
    () => {
      if (!hasCover) {
        setCoverError("Choose a cover photograph before publishing.");
      }
    },
  );

  /* Only what changed is checked, as only what changed is sent: a post
     written in Sanity Studio may lack a category or a summary, and that
     must not stop a typo in its title being mended. */
  const saveChanges = () =>
    run(async () => {
      if (!post) return;
      const changed = FIELDS.filter((name) => dirtyFields[name]);
      if (changed.length === 0 && !coverFile) {
        setSaid({ ok: true, text: "Nothing has changed." });
        return;
      }
      if (changed.length > 0 && !(await trigger(changed))) return;
      const values = getValues();
      const outcome = await reach(savePost(post.id, formOf(values, changed)));
      if (!outcome.ok) return refused(outcome.message, outcome.fields);
      reset(values);
      setCoverFile(null);
      setCoverUrl(null);
      setSlot((was) => was + 1);
      setSaid({ ok: true, text: outcome.message });
      router.refresh();
    });

  /* A draft may be unfinished, so it is not checked: it only has to hold
     something. */
  const keepDraft = () => {
    const values = getValues();
    if (FIELDS.every((name) => !values[name].trim())) {
      setSaid({ ok: false, text: "Write something first." });
      return;
    }
    const id = draftId ?? newDraftId();
    const at = new Date().toISOString();
    const kept = saveDraft({ id, ...values, savedAt: at });
    reset(values);
    setSavedAt(at);
    if (!draftId) {
      setDraftId(id);
      /* The address names the draft, so a reload opens it again. Replaced
         in place: navigating would drop the chosen photograph. */
      window.history.replaceState(null, "", draftHref(id));
    }
    if (kept === "visit") {
      setSaid({
        ok: false,
        text: "This browser's storage is full, so the draft is only kept until this page is closed. Publish it, or delete older drafts.",
      });
      return;
    }
    setSaid({
      ok: true,
      text: coverFile
        ? "Saved on this device. The photograph is not kept with a draft: choose it again when you publish."
        : "Saved on this device.",
    });
  };

  const discardDraft = () => {
    if (!draftId) return;
    const kept = getValues();
    const id = draftId;
    removeDraft(id);
    toast({
      message: `“${kept.title.trim() || "Untitled"}” was removed from this device.`,
      action: {
        label: "Undo",
        run: () =>
          saveDraft({
            id,
            ...kept,
            savedAt: savedAt ?? new Date().toISOString(),
          }),
      },
    });
    router.replace(ROUTES.STUDIO_POSTS);
  };

  const remove = () =>
    run(async () => {
      if (!post) return;
      setConfirming(false);
      const outcome = await reach(deletePost(post.id));
      if (!outcome.ok) return refused(outcome.message);
      reset(getValues());
      toast({ message: `“${post.title}” was deleted.` });
      router.replace(ROUTES.STUDIO_POSTS);
    });

  return (
    <form
      noValidate
      onSubmit={(event) => event.preventDefault()}
      className="grid grid-cols-1 items-start gap-10 lg:grid-cols-3"
    >
      {/* Keyed on which face is showing, so the entrance runs on every swap.
          The reading face rises; the writing face only fades, because a
          textarea sliding under the cursor is unpleasant to write in. */}
      <div
        key={preview ? "reading" : "writing"}
        className={cn(
          "flex min-w-0 flex-col gap-6 lg:col-span-2",
          preview ? "preview-enter" : "writing-enter",
        )}
      >
        {preview ? (
          <PostPreview
            title={title}
            category={category}
            summary={summary}
            blocks={blocks}
            cover={cover}
          />
        ) : (
          <>
            <div>
              <label htmlFor="post-title" className="sr-only">
                Title
              </label>
              {/* Set as a title rather than as a field: the top of the page
                  should look like the post being written. */}
              <input
                autoComplete="off"
                id="post-title"
                placeholder="A heart-warming family reunion"
                aria-invalid={errors.title ? true : undefined}
                aria-describedby={errors.title ? "post-title-error" : undefined}
                className={cn(
                  "text-h2-m text-member-ink placeholder:text-field-placeholder",
                  "transition-fast w-full border-b bg-transparent pb-3",
                  "focus-visible:border-brand focus-visible:outline-none",
                  errors.title ? "border-danger" : "border-member-border",
                )}
                {...register("title")}
              />
              {errors.title ? (
                <p
                  id="post-title-error"
                  role="alert"
                  className="text-danger text-body-sm mt-2"
                >
                  {errors.title.message}
                </p>
              ) : null}
            </div>

            <div>
              {bodyLocked ? (
                <p
                  id="post-body-locked"
                  className="border-member-border bg-member-panel text-body-sm text-member-ink mb-4 rounded-md border p-4"
                >
                  This post was written in Sanity Studio with{" "}
                  {LIST.format(post?.bodyLosses ?? [])}, which this editor
                  cannot keep. Correct its words in Sanity Studio. The title,
                  cover, category, summary and date can be changed here.
                </p>
              ) : null}
              <label htmlFor="post-body" className="sr-only">
                The post
              </label>
              <textarea
                autoComplete="off"
                id="post-body"
                readOnly={bodyLocked}
                placeholder="Leave a blank line between paragraphs."
                aria-invalid={errors.body ? true : undefined}
                aria-describedby={
                  bodyLocked
                    ? "post-body-locked"
                    : errors.body
                      ? "post-body-error"
                      : "post-body-hint"
                }
                className={cn(
                  "text-body text-member-ink placeholder:text-field-placeholder",
                  "field-sizing-content min-h-96 w-full resize-none bg-transparent leading-relaxed",
                  "focus-visible:outline-none",
                )}
                {...register("body")}
              />

              <div className="border-member-border mt-3 flex flex-wrap items-center justify-between gap-3 border-t pt-3">
                {errors.body ? (
                  <p
                    id="post-body-error"
                    role="alert"
                    className="text-caption text-danger"
                  >
                    {errors.body.message}
                  </p>
                ) : (
                  <p id="post-body-hint" className="text-caption text-muted">
                    A blank line starts a new paragraph.
                  </p>
                )}

                <p
                  role="status"
                  aria-live="polite"
                  className="text-caption text-muted"
                >
                  {counted.words === 0 ? (
                    "Nothing written yet"
                  ) : (
                    <>
                      {counted.words} words, {counted.paragraphs} paragraph
                      {counted.paragraphs === 1 ? "" : "s"},{" "}
                      {/* Keyed on the minute, so the figure dips and comes
                          back when it crosses one. */}
                      <span key={counted.minutes} className="tick inline-block">
                        {counted.minutes} min read
                      </span>
                    </>
                  )}
                </p>
              </div>

              <details className="text-caption text-muted mt-3">
                <summary className="hover:text-member-ink transition-fast w-fit cursor-pointer font-medium">
                  Formatting
                </summary>
                <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                  <dt className="font-mono">## Title</dt>
                  <dd>a heading</dd>
                  <dt className="font-mono">&gt; Words</dt>
                  <dd>a quotation</dd>
                  <dt className="font-mono">- Item, 1. Item</dt>
                  <dd>a list; two spaces in for a list inside it</dd>
                  <dt className="font-mono">**bold** *italic*</dt>
                  <dd>bold and italic</dd>
                  <dt className="font-mono">__under__ ~~struck~~</dt>
                  <dd>underlined and struck through</dd>
                  <dt className="font-mono">[words](www.example.org)</dt>
                  <dd>a link</dd>
                </dl>
              </details>
            </div>
          </>
        )}
      </div>

      <aside className="flex flex-col gap-6 lg:sticky lg:top-6">
        <div className="border-member-border bg-member-panel flex flex-col gap-3 rounded-md border p-5">
          <p
            key={standing}
            role="status"
            aria-live="polite"
            className="text-caption text-muted tick"
          >
            {standing}
          </p>

          {/* Keyed on whether a cover is held, so the button pulses once
              the moment one arrives. It stays enabled without one: the
              refusal names the one thing missing, which a disabled button
              cannot. */}
          {post ? (
            <Button variant="brand" disabled={busy} onClick={saveChanges}>
              {busy ? "Saving…" : "Save changes"}
            </Button>
          ) : (
            <>
              <Button
                key={hasCover ? "ready" : "waiting"}
                variant="brand"
                disabled={busy}
                aria-describedby={hasCover ? undefined : "post-cover-needed"}
                onClick={publish}
                className={hasCover ? "ready-pulse" : undefined}
              >
                {busy ? "Publishing…" : "Publish"}
              </Button>
              <Button variant="outline" disabled={busy} onClick={keepDraft}>
                Save as draft
              </Button>
            </>
          )}

          <Button
            variant="outline"
            aria-pressed={preview}
            onClick={() => setPreview((was) => !was)}
          >
            {preview ? (
              <>
                <PenLine aria-hidden className="size-4" />
                Back to writing
              </>
            ) : (
              <>
                <Eye aria-hidden className="size-4" />
                Preview
              </>
            )}
          </Button>

          <div role="status" aria-live="polite">
            {said ? (
              <p
                className={cn(
                  "text-body-sm",
                  said.ok ? "text-member-ink" : "text-danger font-medium",
                )}
              >
                {said.text}
              </p>
            ) : (
              <p className="text-caption text-muted">
                {post
                  ? "Corrections reach the family blog as soon as they are saved."
                  : "A draft is kept on this device. Publishing puts it on the family blog."}
              </p>
            )}
          </div>
        </div>

        <div>
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-body-sm text-member-ink block font-medium">
              Cover photograph
            </p>
            {hasCover ? null : (
              <span
                id="post-cover-needed"
                className="text-caption text-muted font-medium"
              >
                Needed before publishing
              </span>
            )}
          </div>
          <UploadDropzone
            key={slot}
            id="post-cover"
            max={1}
            coverChoice={false}
            accept={COVER_TYPES.join(",")}
            formats="JPEG, PNG or WebP, up to 4 MB"
            prompt={
              hasCover ? "Replace the cover" : "Choose a cover, or drop it here"
            }
            onFilesChange={pickCover}
          />
          {coverError ? (
            <p role="alert" className="text-caption text-danger mt-2">
              {coverError}
            </p>
          ) : post?.cover && !coverFile ? (
            <p className="text-caption text-muted mt-2">
              Keeping the photograph this post already has.
            </p>
          ) : !post ? (
            <p className="text-caption text-muted mt-2">
              A draft keeps its words, not its photograph.
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="post-category"
            className="text-body-sm text-member-ink mb-2 block font-medium"
          >
            Category
          </label>
          <input
            id="post-category"
            list="post-categories"
            autoComplete="off"
            placeholder="Family gatherings"
            aria-invalid={errors.category ? true : undefined}
            aria-describedby={
              errors.category ? "post-category-error" : undefined
            }
            className={cn(field, "h-12")}
            {...register("category")}
          />
          <datalist id="post-categories">
            {categories.map((option) => (
              <option key={option} value={option} />
            ))}
          </datalist>
          {errors.category ? (
            <p
              id="post-category-error"
              role="alert"
              className="text-caption text-danger mt-2"
            >
              {errors.category.message}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="post-summary"
            className="text-body-sm text-member-ink mb-2 block font-medium"
          >
            Summary
          </label>
          <textarea
            autoComplete="off"
            id="post-summary"
            rows={3}
            placeholder="A sentence or two for the card and the top of the story"
            aria-invalid={errors.summary ? true : undefined}
            aria-describedby="post-summary-count"
            className={cn(field, "resize-none py-3 leading-relaxed")}
            {...register("summary")}
          />
          <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
            {errors.summary ? (
              <p role="alert" className="text-caption text-danger">
                {errors.summary.message}
              </p>
            ) : (
              <span />
            )}
            <p
              id="post-summary-count"
              className={cn(
                "text-caption tabular-nums",
                over ? "text-danger font-semibold" : "text-muted",
              )}
            >
              {summary.length}/{POST_LIMITS.summary}
            </p>
          </div>
        </div>

        <div>
          <label
            htmlFor="post-date"
            className="text-body-sm text-member-ink mb-2 block font-medium"
          >
            Date{post ? "" : " (optional)"}
          </label>
          <input
            autoComplete="off"
            id="post-date"
            type="date"
            aria-invalid={errors.date ? true : undefined}
            aria-describedby="post-date-hint"
            className={cn(field, "h-12")}
            {...register("date")}
          />
          <p id="post-date-hint" className="text-caption text-muted mt-2">
            {errors.date?.message ??
              (post
                ? "The day the story is dated on the blog."
                : "Empty dates it the day it is published. A story written up late can carry the day it happened.")}
          </p>
        </div>

        {post ? (
          <Button
            variant="outline"
            disabled={busy}
            className="border-danger text-danger"
            onClick={() => setConfirming(true)}
          >
            <Trash2 aria-hidden className="size-4" />
            Delete this post
          </Button>
        ) : draftId ? (
          <Button
            variant="outline"
            disabled={busy}
            className="border-danger text-danger"
            onClick={discardDraft}
          >
            <Trash2 aria-hidden className="size-4" />
            Delete this draft
          </Button>
        ) : null}
      </aside>

      {post ? (
        <ConfirmDialog
          open={confirming}
          destructive
          title="Delete this post?"
          description={
            <>
              &ldquo;{post.title}&rdquo; will be taken off the family blog for
              everybody. This cannot be undone.
            </>
          }
          confirmLabel="Delete it"
          onConfirm={remove}
          onCancel={() => setConfirming(false)}
        />
      ) : null}
    </form>
  );
}
