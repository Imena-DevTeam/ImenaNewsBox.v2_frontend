"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Bell,
  Cake,
  FileText,
  Heart,
  Images,
  ScrollText,
  X,
} from "lucide-react";
import {
  timeAgo,
  type FamilyNotification,
  type NotificationKind,
} from "@/lib/notifications";
import { cn } from "@/lib/cn";
import { useNow } from "@/hooks/useNow";
import { useUpdates } from "./Updates";

const KIND_ICON: Record<NotificationKind, typeof Bell> = {
  post: ScrollText,
  resource: FileText,
  album: Images,
  wish: Heart,
  birthday: Cake,
};

/** Dispatch this on window to open the drawer from anywhere on the page. */
export const OPEN_UPDATES_EVENT = "imena:open-updates";

/**
 * The bell, and the slide-over drawer of family updates it opens.
 *
 * The badge is how many updates are new since the reader last opened the
 * drawer, as the backend counts them. Opening it marks them all read
 * there; what was new stays marked for this opening, so the reader can see
 * which they were. A native <dialog> does the hard parts: focus moves in
 * and is trapped, Escape closes it, focus returns to the bell.
 */
export function NotificationBell() {
  const dialog = useRef<HTMLDialogElement>(null);
  const { updates, unread, markSeen } = useUpdates();
  /* What was new when the drawer was opened, kept for that opening. */
  const [fresh, setFresh] = useState(false);
  const now = useNow(60_000);

  const open = () => {
    setFresh(unread > 0);
    markSeen();
    dialog.current?.showModal();
  };
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  });

  /* Other parts of the page (the footer's link) open it too. */
  useEffect(() => {
    const listener = () => openRef.current();
    window.addEventListener(OPEN_UPDATES_EVENT, listener);
    return () => window.removeEventListener(OPEN_UPDATES_EVENT, listener);
  }, []);

  const items = updates?.items ?? [];
  const upcoming = updates?.upcoming ?? [];

  const row = (item: FamilyNotification) => {
    const Icon = KIND_ICON[item.kind];
    const isNew = fresh && item.unread;
    return (
      <li key={item.id}>
        <Link
          href={item.href}
          onClick={() => dialog.current?.close()}
          className={cn(
            "hover:border-member-border hover:bg-member-panel flex gap-4 rounded-lg border border-transparent p-4 transition-colors",
            isNew && "bg-member-tint/60",
          )}
        >
          <span className="bg-surface text-brand shadow-menu grid size-10 shrink-0 place-items-center rounded-full">
            <Icon aria-hidden className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="text-body-sm text-member-ink flex items-start justify-between gap-3 font-semibold">
              {item.title}
              {isNew ? (
                <span className="bg-brand mt-1.5 size-2 shrink-0 rounded-full">
                  <span className="sr-only">New</span>
                </span>
              ) : null}
            </span>
            <span className="text-caption text-muted mt-1 block font-normal">
              {item.detail}
            </span>
            {item.kind === "birthday" ? null : (
              <span className="text-caption-sm text-muted mt-2 block">
                {now === null ? " " : timeAgo(item.at, now)}
              </span>
            )}
          </span>
        </Link>
      </li>
    );
  };

  return (
    <>
      <button
        type="button"
        onClick={open}
        aria-haspopup="dialog"
        aria-label={
          unread
            ? `Family updates, ${unread} unread`
            : "Family updates, all read"
        }
        className="text-member-rail-ink hover:bg-member-tint focus-visible:outline-brand transition-fast relative grid size-11 place-items-center rounded-full"
      >
        <Bell aria-hidden className="size-6" strokeWidth={1.7} />
        {unread ? (
          <span
            aria-hidden
            className="bg-brand text-surface text-caption-sm ring-surface absolute top-1 right-1 grid min-w-4.5 place-items-center rounded-full px-1 leading-4.5 ring-2"
          >
            {unread}
          </span>
        ) : null}
      </button>

      <dialog
        ref={dialog}
        aria-labelledby="updates-title"
        onClick={(event) => {
          /* A click on the backdrop lands on the dialog itself. */
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
        className={cn(
          "m-0 ml-auto h-dvh max-h-dvh w-full max-w-md bg-transparent p-0",
          "backdrop:bg-member-ink/30 backdrop:backdrop-blur-sm",
          "open:animate-drawer-in motion-reduce:animate-none",
        )}
      >
        <div className="bg-surface/95 border-surface/60 flex h-full flex-col border-l shadow-2xl backdrop-blur-xl">
          <header className="border-member-border flex items-center justify-between gap-4 border-b px-6 py-5">
            <div>
              <h2 id="updates-title" className="text-h4 text-member-ink">
                Family updates
              </h2>
              <p className="text-caption text-muted mt-1">
                {fresh ? "New ones are marked" : "You are all caught up"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                autoFocus
                onClick={() => dialog.current?.close()}
                aria-label="Close family updates"
                className="text-member-ink hover:bg-member-tint grid size-10 place-items-center rounded-full"
              >
                <X aria-hidden className="size-5" />
              </button>
            </div>
          </header>

          <div className="flex-1 overflow-y-auto p-4">
            {updates === null ? (
              <p className="text-body-sm text-muted p-2 text-center">
                Updates could not be loaded. Try again in a moment.
              </p>
            ) : items.length === 0 && upcoming.length === 0 ? (
              <p className="text-body-sm text-muted p-2 text-center">
                Nothing new. New stories, albums, documents and wishes will show
                up here.
              </p>
            ) : null}

            {upcoming.length > 0 ? (
              <section aria-labelledby="updates-upcoming">
                <h3
                  id="updates-upcoming"
                  className="text-caption text-muted px-4 pt-1 pb-2 font-semibold"
                >
                  Coming up
                </h3>
                <ul className="space-y-2">{upcoming.map(row)}</ul>
              </section>
            ) : null}

            {items.length > 0 ? (
              <section
                aria-labelledby="updates-recent"
                className={cn(upcoming.length > 0 && "mt-4")}
              >
                <h3
                  id="updates-recent"
                  className="text-caption text-muted px-4 pt-1 pb-2 font-semibold"
                >
                  This month
                </h3>
                <ul className="space-y-2">{items.map(row)}</ul>
              </section>
            ) : null}
          </div>

          {updates?.sample ? (
            <p className="text-caption text-muted border-member-border border-t px-6 py-4 text-center">
              Sample updates, shown until the family service is connected.
            </p>
          ) : null}
        </div>
      </dialog>
    </>
  );
}
