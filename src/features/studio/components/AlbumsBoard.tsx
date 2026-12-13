"use client";

import { useDeferredValue, useMemo, useState, type CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { FolderPlus, Images, MapPin, Search, Trash2 } from "lucide-react";
import {
  deleteAlbum,
  finishAlbumChanges,
  openAlbum,
  removeAlbumPhoto,
  updateAlbum,
  type AlbumChanges,
} from "@/app/actions/albums";
import { ButtonLink } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toaster";
import { EmptyState } from "@/components/ui/EmptyState";
import { CONTROL, Picker } from "@/components/ui/Picker";
import { ROUTES } from "@/constants/routes";
import type { Album } from "@/features/gallery/data";
import { cn } from "@/lib/cn";
import { reach } from "@/lib/reach";
import { withViewTransition } from "@/lib/viewTransition";
import type { AlbumValues } from "../schemas";
import { describeFailures, uploadPhotos } from "../uploadPhotos";
import { AlbumPanel, type PhotoChanges } from "./AlbumPanel";

type Order = "newest" | "oldest" | "title";

/** Cards past this one arrive together. */
const STAGGER_CAP = 8;

/** Stored ISO, read US-ordered, the way every other date on the site is. */
function readDate(iso: string): string {
  if (!iso) return "";
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** What the form changed, in the action's names; empty when nothing did. */
function detailChanges(was: Album, values: AlbumValues): AlbumChanges {
  const changes: AlbumChanges = {};
  if (values.title.trim() !== was.title) changes.title = values.title;
  if (values.place.trim() !== was.location) changes.place = values.place;
  if (values.takenOn !== was.takenOn) changes.takenOn = values.takenOn;
  if ((values.description ?? "").trim() !== was.event) {
    changes.description = values.description ?? "";
  }
  return changes;
}

/**
 * The gallery's albums, and the work on them.
 *
 * A grid rather than a table, because every row's most useful column is
 * the photograph, and a photograph does not fit in a cell. An album with no
 * photographs is marked: the members' gallery leaves it out until it has
 * one.
 *
 * The list carries each album's cover and count, not its photographs, so
 * **Edit** asks for the album first, then opens it. Saving is a few steps
 * (the details, the photographs taken out, the ones added one at a time,
 * the cover), each its own request; the toast says what went in and what
 * did not. Deleting asks first, because nothing brings an album back.
 *
 * The cover of the album being opened carries into the panel where the
 * browser supports it: on this page the cover is the only thing that tells
 * two albums apart at a glance.
 */
export function AlbumsBoard({
  albums,
  opened,
}: {
  albums: Album[];
  /** An album a link came here to open, with its photographs: the
      attention queue sends one. */
  opened?: Album | null;
}) {
  const [shelf, setShelf] = useState(albums);
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState<Order>("newest");
  const [emptyOnly, setEmptyOnly] = useState(false);
  /* An album a link came to open arrives with its photographs. */
  const [editing, setEditing] = useState<Album | null>(opened ?? null);
  const [opening, setOpening] = useState<string | null>(null);
  const [progress, setProgress] = useState("");
  const [deleting, setDeleting] = useState<Album | null>(null);
  const toast = useToast();

  /* The cover that travels into the panel. It is held for the frame before
     the panel opens, because a view transition needs the shared name in the
     old state and in the new one, and never in both at once. */
  const [morphing, setMorphing] = useState<string | null>(null);

  const edit = async (album: Album) => {
    if (opening) return;
    setOpening(album.slug);
    const outcome = await reach(openAlbum(album.slug));
    setOpening(null);
    if (!outcome.ok || !outcome.album) {
      toast({
        message: outcome.ok
          ? "That album could not be opened."
          : outcome.message,
      });
      return;
    }
    const full = outcome.album;
    setMorphing(album.slug);
    withViewTransition(() => {
      setEditing(full);
      setMorphing(null);
    });
  };

  /* The search rebuilds every card, each with a photograph in it. The
     keystroke lands first and the grid catches up. */
  const typed = useDeferredValue(query);

  const shown = useMemo(() => {
    const needle = typed.trim().toLowerCase();

    const kept = shelf.filter((album) => {
      if (emptyOnly && album.photoCount > 0) return false;
      if (!needle) return true;
      return (
        album.title.toLowerCase().includes(needle) ||
        album.location.toLowerCase().includes(needle)
      );
    });

    return [...kept].sort((a, b) => {
      if (order === "title") return a.title.localeCompare(b.title);
      const run = a.date.localeCompare(b.date);
      return order === "newest" ? -run : run;
    });
  }, [shelf, typed, order, emptyOnly]);

  /* Cards replay their arrival when the grid becomes a different grid, and
     sit still when one album in it was renamed. */
  const listing = `${typed}|${order}|${emptyOnly}`;

  const save = async (values: AlbumValues, photos: PhotoChanges) => {
    if (!editing) return;
    const was = editing;
    const said: string[] = [];
    let sample = "";

    const changes = detailChanges(was, values);
    if (Object.keys(changes).length > 0) {
      setProgress("Saving the details…");
      const outcome = await reach(updateAlbum(was.id, changes));
      if (!outcome.ok) {
        toast({ message: outcome.message });
        return;
      }
      if (outcome.message) sample = outcome.message;
    }

    const kept = new Set(photos.kept.map((photo) => photo.id));
    const gone = was.photos.filter((photo) => !kept.has(photo.id));
    for (const [index, photo] of gone.entries()) {
      setProgress(`Taking out photograph ${index + 1} of ${gone.length}…`);
      const outcome = await reach(removeAlbumPhoto(was.id, photo.id));
      if (!outcome.ok) said.push(outcome.message);
    }

    const report = await uploadPhotos(was.id, photos.added, (done, total) =>
      setProgress(
        done < total ? `Adding photograph ${done + 1} of ${total}…` : "",
      ),
    );

    const coverId = photos.kept[photos.coverAt]?.id ?? null;
    if (coverId !== was.coverId && (coverId !== null || gone.length === 0)) {
      setProgress("Choosing the cover…");
      const outcome = await reach(updateAlbum(was.id, { coverId }));
      if (!outcome.ok) said.push(outcome.message);
    }
    setProgress("");
    if (gone.length > 0 || photos.added.length > 0) {
      await reach(finishAlbumChanges(was.slug));
    }
    if (was.sample)
      sample = "This is the sample gallery, so nothing was stored.";

    const fresh = await reach(openAlbum(was.slug));
    if (fresh.ok && fresh.album && !sample) {
      const album = fresh.album;
      setShelf((all) => all.map((one) => (one.id === album.id ? album : one)));
    }

    const added =
      report.added > 0
        ? `${report.added} photograph${report.added === 1 ? "" : "s"} added. `
        : "";
    toast({
      message:
        sample ||
        [
          `${values.title} is saved. ${added}`.trim(),
          describeFailures(report.failed),
          ...said,
        ]
          .filter(Boolean)
          .join(" "),
    });
    setEditing(null);
  };

  const remove = async (album: Album) => {
    setDeleting(null);
    const outcome = await reach(deleteAlbum(album.id));
    if (!outcome.ok) {
      toast({ message: outcome.message });
      return;
    }
    setShelf((all) => all.filter((one) => one.id !== album.id));
    toast({ message: `${album.title} was deleted, with its photographs.` });
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-56 flex-1">
          <label htmlFor="albums-search" className="sr-only">
            Search albums
          </label>
          <div className="relative">
            <Search
              aria-hidden
              className="text-muted pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2"
            />
            <input
              autoComplete="off"
              id="albums-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by title or place"
              className={cn(CONTROL, "w-full pl-11")}
            />
          </div>
        </div>

        <Picker
          id="albums-order"
          label="Order albums"
          value={order}
          onChange={(next) => setOrder(next as Order)}
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="title">Title A–Z</option>
        </Picker>

        <label className="text-body-sm text-muted hover:text-member-ink transition-fast flex h-11 cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={emptyOnly}
            onChange={() => setEmptyOnly((was) => !was)}
            className="accent-brand size-4"
          />
          With no photographs
        </label>

        <ButtonLink variant="brand" size="sm" href={ROUTES.STUDIO_ALBUM_NEW}>
          <FolderPlus aria-hidden className="size-4" />
          Create an album
        </ButtonLink>
      </div>

      <p role="status" aria-live="polite" className="text-body-sm text-muted">
        {shown.length} of {shelf.length} albums
      </p>

      {shown.length === 0 ? (
        <div className="border-member-border bg-member-panel rounded-md border">
          <EmptyState
            title="No albums match that."
            description="Try a different title or place, or clear the filters."
          />
        </div>
      ) : (
        <ul
          key={listing}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {shown.map((album, index) => (
            <li
              key={album.slug}
              style={{ "--i": Math.min(index, STAGGER_CAP) } as CSSProperties}
              className="border-member-border bg-surface transition-fast hover:border-brand tile-in flex flex-col overflow-hidden rounded-md border"
            >
              <Link
                href={`${ROUTES.GALLERY}/${album.slug}`}
                className="focus-visible:outline-brand group relative block"
              >
                {album.image ? (
                  <Image
                    src={album.image}
                    alt={album.alt}
                    width={480}
                    height={300}
                    style={
                      album.slug === morphing
                        ? ({
                            viewTransitionName: "album-open",
                          } as CSSProperties)
                        : undefined
                    }
                    className="h-40 w-full object-cover"
                  />
                ) : (
                  <span className="bg-member-panel text-muted flex h-40 w-full items-center justify-center">
                    <Images aria-hidden className="size-8" />
                  </span>
                )}
                <span className="sr-only">Open {album.title}</span>
              </Link>

              <div className="flex flex-1 flex-col p-4">
                <h3 className="text-h4-m text-member-ink text-balance">
                  {album.title}
                </h3>

                <p className="text-body-sm text-muted mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5">
                  <span className="flex items-center gap-1.5">
                    <Images aria-hidden className="size-4" />
                    {album.photoCount}
                    <span className="sr-only"> photographs</span>
                  </span>
                  {album.location ? (
                    <span className="flex items-center gap-1.5">
                      <MapPin aria-hidden className="size-4" />
                      {album.location}
                    </span>
                  ) : null}
                  {album.takenOn ? (
                    <span className="tabular-nums">
                      {readDate(album.takenOn)}
                    </span>
                  ) : null}
                  {album.photoCount === 0 ? (
                    <span className="text-caption bg-member-tint text-brand rounded-full px-2.5 py-1 font-semibold">
                      No photographs
                    </span>
                  ) : null}
                </p>

                <div className="mt-4 flex items-center gap-1 pt-1">
                  <button
                    type="button"
                    onClick={() => void edit(album)}
                    disabled={opening !== null}
                    aria-busy={opening === album.slug}
                    className="text-body-sm text-brand focus-visible:outline-brand hover:bg-member-tint rounded-pill h-10 px-3 font-semibold disabled:opacity-60"
                  >
                    {opening === album.slug ? "Opening…" : "Edit"}
                    <span className="sr-only">{` ${album.title}`}</span>
                  </button>
                  <Link
                    href={`${ROUTES.GALLERY}/${album.slug}`}
                    className="text-body-sm text-muted hover:text-brand focus-visible:outline-brand rounded-pill px-3 py-2"
                  >
                    Open
                  </Link>
                  <button
                    type="button"
                    onClick={() => setDeleting(album)}
                    aria-label={`Delete ${album.title}`}
                    className="text-muted hover:text-danger focus-visible:outline-brand transition-fast ml-auto flex size-10 items-center justify-center rounded-full"
                  >
                    <Trash2 aria-hidden className="size-4" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <AlbumPanel
        open={editing !== null}
        album={editing}
        progress={progress}
        onSave={save}
        onClose={() => setEditing(null)}
      />

      <ConfirmDialog
        open={deleting !== null}
        destructive
        title="Delete this album?"
        description={
          <>
            “{deleting?.title}” and every photograph in it leave the gallery for
            everybody. This cannot be undone.
          </>
        }
        confirmLabel="Delete the album"
        onConfirm={() => deleting && void remove(deleting)}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
