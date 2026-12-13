"use client";

import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { PersonAvatar } from "@/components/ui/PersonAvatar";
import { useSignedIn } from "@/components/layout/SignedIn";
import { useToast } from "@/components/ui/Toaster";
import { cn } from "@/lib/cn";
import { commentSchema, type BlogComment } from "../comments";
import { formatPostDate } from "../data";
import { useArticleReactions } from "./ArticleReactions";

const FIELD =
  "border-field-border bg-surface text-body-sm text-text placeholder:text-field-placeholder rounded-field block w-full resize-y border p-3";

/** The first problem with what was typed, or null when it can be sent. */
function check(body: string): string | null {
  const parsed = commentSchema.safeParse({ body });
  return parsed.success
    ? null
    : (parsed.error.issues[0]?.message ?? "Check the comment");
}

/** The conversation under a story, oldest first, and a way to join it. */
export function ArticleComments({
  unavailable = false,
}: {
  /** The comments could not be loaded with the story. */
  unavailable?: boolean;
}) {
  const person = useSignedIn();
  const { comments, add, remove, mayEdit, mayRemove } = useArticleReactions();
  const toast = useToast();
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [removing, setRemoving] = useState<BlogComment | null>(null);
  const fieldId = useId();

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const problem = check(body);
    if (problem) {
      setError(problem);
      return;
    }
    setSending(true);
    const refused = await add(body);
    setSending(false);
    if (refused) {
      setError(refused);
      return;
    }
    setBody("");
    setError("");
  };

  const confirmRemove = async () => {
    const comment = removing;
    setRemoving(null);
    if (!comment) return;
    const refused = await remove(comment.id);
    toast({ message: refused ?? "Comment deleted." });
  };

  return (
    <section
      id="comments"
      aria-labelledby="comments-title"
      className="border-member-border mt-10 scroll-mt-24 border-t pt-8"
    >
      <h2 id="comments-title" className="text-h4-m md:text-h4 text-member-ink">
        Comments ({comments.length})
      </h2>

      {comments.length === 0 ? (
        <p className="text-body-sm text-muted mt-4">
          {unavailable
            ? "The comments could not be loaded. Try again in a moment."
            : "No comments yet. Be the first to add one."}
        </p>
      ) : (
        <ol className="mt-6 space-y-4">
          {comments.map((comment) => (
            <li
              key={comment.id}
              className="border-member-border bg-member-panel rounded-md border p-4"
            >
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <PersonAvatar
                  name={comment.author}
                  photo={comment.photo}
                  sizes="1.75rem"
                  className="size-7"
                />
                <span className="text-body-sm text-member-ink font-semibold">
                  {comment.author}
                </span>
                {comment.subfamily ? (
                  <span className="text-caption text-muted">
                    {comment.subfamily}
                  </span>
                ) : null}
                <span className="text-caption text-muted ml-auto">
                  <time dateTime={comment.postedAt}>
                    {formatPostDate(comment.postedAt)}
                  </time>
                  {comment.edited ? " · edited" : null}
                </span>
              </div>

              {editing === comment.id ? (
                <EditComment
                  comment={comment}
                  onDone={() => setEditing(null)}
                />
              ) : (
                <>
                  <p className="text-body-sm text-text mt-2 whitespace-pre-line">
                    {comment.body}
                  </p>
                  {mayEdit(comment) || mayRemove(comment) ? (
                    <div className="mt-2 flex gap-4">
                      {mayEdit(comment) ? (
                        <button
                          type="button"
                          onClick={() => setEditing(comment.id)}
                          className="text-caption text-muted hover:text-brand underline-offset-2 hover:underline"
                        >
                          Edit
                        </button>
                      ) : null}
                      {mayRemove(comment) ? (
                        <button
                          type="button"
                          onClick={() => setRemoving(comment)}
                          className="text-caption text-muted hover:text-danger underline-offset-2 hover:underline"
                        >
                          Delete
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </>
              )}
            </li>
          ))}
        </ol>
      )}

      <form onSubmit={submit} noValidate className="mt-8">
        <label
          htmlFor={fieldId}
          className="text-body-sm text-member-ink font-semibold"
        >
          Add a comment as {person.name}
        </label>
        <textarea
          autoComplete="off"
          id={fieldId}
          value={body}
          onChange={(event) => {
            setBody(event.target.value);
            if (error) setError("");
          }}
          rows={4}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${fieldId}-error` : undefined}
          className={cn(FIELD, "mt-2", error && "border-danger")}
          placeholder="Share a memory or a kind word"
        />
        {error ? (
          <p
            id={`${fieldId}-error`}
            role="alert"
            className="text-caption text-danger mt-2"
          >
            {error}
          </p>
        ) : null}
        <div className="mt-3 flex justify-end">
          <Button type="submit" variant="primary" disabled={sending}>
            {sending ? "Posting…" : "Post comment"}
          </Button>
        </div>
      </form>

      <ConfirmDialog
        open={removing !== null}
        destructive
        title="Delete this comment?"
        description={
          removing && mayEdit(removing)
            ? "Your comment leaves the story for everybody. This cannot be undone."
            : `${removing?.author ?? "Their"}’s comment leaves the story for everybody. This cannot be undone.`
        }
        confirmLabel="Delete the comment"
        onConfirm={() => void confirmRemove()}
        onCancel={() => setRemoving(null)}
      />
    </section>
  );
}

/** Your own comment, its words open for changing. */
function EditComment({
  comment,
  onDone,
}: {
  comment: BlogComment;
  onDone: () => void;
}) {
  const { edit } = useArticleReactions();
  const [body, setBody] = useState(comment.body);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const fieldId = useId();

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const problem = check(body);
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    const refused = await edit(comment.id, body);
    setSaving(false);
    if (refused) {
      setError(refused);
      return;
    }
    onDone();
  };

  return (
    <form onSubmit={save} noValidate className="mt-2">
      <label htmlFor={fieldId} className="sr-only">
        Your comment
      </label>
      <textarea
        autoComplete="off"
        id={fieldId}
        value={body}
        onChange={(event) => {
          setBody(event.target.value);
          if (error) setError("");
        }}
        rows={3}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${fieldId}-error` : undefined}
        className={cn(FIELD, error && "border-danger")}
      />
      {error ? (
        <p
          id={`${fieldId}-error`}
          role="alert"
          className="text-caption text-danger mt-2"
        >
          {error}
        </p>
      ) : null}
      <div className="mt-2 flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" size="sm" disabled={saving}>
          {saving ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}
