"use client";

import Link from "next/link";
import { useState } from "react";
import { deleteWish, updateWish } from "@/app/actions/wishes";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { PersonAvatar } from "@/components/ui/PersonAvatar";
import { useToast } from "@/components/ui/Toaster";
import { ROUTES } from "@/constants/routes";
import type { MyWishes, Wish } from "@/types/wish";
import { formatWishDate } from "../data";
import { WISH_MAX_LENGTH } from "../schemas";
import { reach } from "@/lib/reach";

/**
 * The signed-in person's wishes: the ones they received, then the ones they
 * sent, newest first. Only a wish you sent can be changed or taken back,
 * which is the backend's rule as well.
 */
export function WishesBoard({ wishes }: { wishes: MyWishes | null }) {
  const toast = useToast();
  /* What changed on this page since it was rendered: the server's lists
     catch up when the page revalidates, and fixture mode stores nothing. */
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [gone, setGone] = useState<ReadonlySet<string>>(() => new Set());
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Wish | null>(null);

  if (!wishes) {
    return (
      <section aria-labelledby="received" className="flex flex-col gap-4">
        <h2 id="received" className="text-h4-m md:text-h4 text-member-ink">
          Your wishes
        </h2>
        <p role="status" className="text-body-sm text-muted">
          Your wishes could not be loaded just now. Try again in a moment.
        </p>
      </section>
    );
  }

  const sent = wishes.sent.filter((one) => !gone.has(one.id));
  const sentTotal = wishes.sentTotal - (wishes.sent.length - sent.length);

  const save = async (wish: Wish) => {
    setBusy(true);
    setRefused(null);
    const outcome = await reach(updateWish(wish.id, draft));
    setBusy(false);
    if (!outcome.ok) {
      setRefused(outcome.message);
      return;
    }
    setEdits((was) => ({ ...was, [wish.id]: draft.trim() }));
    setEditing(null);
    toast({ message: outcome.message });
  };

  const remove = async (wish: Wish) => {
    setRemoving(null);
    const outcome = await reach(deleteWish(wish.id));
    toast({ message: outcome.message });
    if (outcome.ok) setGone((was) => new Set(was).add(wish.id));
  };

  return (
    <div className="flex flex-col gap-10">
      <WishList
        id="received"
        title="Wishes for you"
        total={wishes.receivedTotal}
        empty="Nobody has sent you a wish yet. They will be here when your birthday comes round."
      >
        {wishes.received.map((wish) => (
          <WishItem key={wish.id} wish={wish} person={wish.from} />
        ))}
      </WishList>

      <WishList
        id="sent"
        title="Wishes you sent"
        total={sentTotal}
        empty="You have not sent a wish yet. A heart appears beside anyone whose birthday is in the next 30 days."
      >
        {sent.map((wish) => {
          const edit = edits[wish.id];
          const shown =
            edit === undefined
              ? wish
              : { ...wish, message: edit, edited: true };
          const open = editing === wish.id;
          return (
            <WishItem key={wish.id} wish={shown} person={wish.to} sentTo>
              {open ? (
                <form
                  className="mt-3 flex flex-col gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void save(wish);
                  }}
                >
                  <label htmlFor={`edit-${wish.id}`} className="sr-only">
                    {`Your wish to ${wish.to.name}`}
                  </label>
                  <textarea
                    id={`edit-${wish.id}`}
                    autoComplete="off"
                    autoFocus
                    rows={3}
                    maxLength={WISH_MAX_LENGTH}
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    className="border-member-border text-body-sm focus-visible:outline-brand w-full resize-none rounded-md border p-3"
                  />
                  {refused ? (
                    <p role="alert" className="text-body-sm text-danger">
                      {refused}
                    </p>
                  ) : null}
                  <div className="flex gap-2">
                    <Button
                      type="submit"
                      size="sm"
                      disabled={busy || !draft.trim()}
                    >
                      {busy ? "Saving…" : "Save"}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      onClick={() => setEditing(null)}
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="mt-2 flex gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Edit your wish to ${wish.to.name}`}
                    onClick={() => {
                      setEditing(wish.id);
                      setDraft(shown.message);
                      setRefused(null);
                    }}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Take back your wish to ${wish.to.name}`}
                    onClick={() => setRemoving(wish)}
                  >
                    Take back
                  </Button>
                </div>
              )}
            </WishItem>
          );
        })}
      </WishList>

      <ConfirmDialog
        open={removing !== null}
        title="Take this wish back?"
        description={
          removing
            ? `${removing.to.name} will no longer see it. You can send another while their birthday is still to come.`
            : ""
        }
        confirmLabel="Take it back"
        destructive
        onConfirm={() => removing && void remove(removing)}
        onCancel={() => setRemoving(null)}
      />
    </div>
  );
}

function WishList({
  id,
  title,
  total,
  empty,
  children,
}: {
  id: string;
  title: string;
  total: number;
  empty: string;
  children: React.ReactNode[];
}) {
  return (
    <section aria-labelledby={id} className="flex scroll-mt-24 flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={id} className="text-h4-m md:text-h4 text-member-ink">
          {title}
        </h2>
        {total > children.length ? (
          <p className="text-body-sm text-muted">
            The newest {children.length} of {total}
          </p>
        ) : null}
      </div>
      {children.length === 0 ? (
        <p className="border-member-border bg-member-panel text-body-sm text-muted rounded-md border px-6 py-8 text-center">
          {empty}
        </p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">{children}</ul>
      )}
    </section>
  );
}

function WishItem({
  wish,
  person,
  sentTo = false,
  children,
}: {
  wish: Wish;
  /** Who is on the other end: the sender of a received wish, the
      recipient of a sent one. */
  person: Wish["from"];
  sentTo?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <li className="border-member-border bg-surface flex gap-3 rounded-md border p-4">
      <PersonAvatar
        name={person.name}
        photo={person.photo}
        sizes="2.5rem"
        className="text-caption size-10 shrink-0"
      />
      <div className="min-w-0 flex-1">
        <p className="text-body-sm text-muted">
          {sentTo ? "To " : null}
          <Link
            href={`${ROUTES.PEOPLE}/${person.id}`}
            className="text-member-ink font-semibold hover:underline"
          >
            {person.name}
          </Link>
          {` · ${formatWishDate(wish.sentAt)}`}
          {wish.edited ? " · edited" : null}
        </p>
        <p className="text-body text-member-ink mt-1 break-words whitespace-pre-line">
          {wish.message}
        </p>
        {children}
      </div>
    </li>
  );
}
