"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  createAlbum,
  finishAlbumChanges,
  openAlbum,
  updateAlbum,
} from "@/app/actions/albums";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toaster";
import { ROUTES } from "@/constants/routes";
import { reach } from "@/lib/reach";
import { TextField } from "@/components/ui/TextField";
import { cn } from "@/lib/cn";
import { albumSchema, type AlbumValues } from "../schemas";
import { describeFailures, uploadPhotos } from "../uploadPhotos";
import { UploadDropzone } from "./UploadDropzone";

const DESCRIPTION_MAX = 300;

/**
 * Create an album.
 *
 * The photographs are the album, so they take the width and the details sit
 * in a rail beside them — the same shape as the post editor, for the same
 * reason. The rail is sticky, so Create stays reachable while forty
 * thumbnails scroll past.
 *
 * Creating is the album first, then each photograph on its own (so no
 * request is bigger than one photograph), then the chosen cover. One that
 * fails does not stop the rest: the page says which and why, and the album
 * is kept, so the rest can be added from the albums page.
 */
export function AlbumForm() {
  const router = useRouter();
  const toast = useToast();
  const [files, setFiles] = useState<File[]>([]);
  const [cover, setCover] = useState(0);
  const [progress, setProgress] = useState("");
  /* What happened, when it was not all of it. */
  const [outcome, setOutcome] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<AlbumValues>({
    resolver: zodResolver(albumSchema),
    defaultValues: { title: "", place: "", takenOn: "", description: "" },
  });

  const description = useWatch({ control, name: "description" }) ?? "";
  const over = description.length > DESCRIPTION_MAX;

  /* Chosen photographs live only in this tab until they are sent, so
     closing it loses the choosing as well as the typing. */
  useEffect(() => {
    if (!isDirty && files.length === 0) return;
    if (done) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty, files.length, done]);

  const onSubmit = handleSubmit(async (values) => {
    setOutcome(null);
    setProgress("Creating the album…");
    const created = await reach(
      createAlbum({ ...values, description: values.description ?? "" }),
    );
    if (!created.ok) {
      setProgress("");
      setError("root", { message: created.message });
      return;
    }
    if (!created.album) {
      /* Fixture mode: nothing was stored, so there is nothing to add to. */
      setProgress("");
      setOutcome(created.message ?? "Nothing was stored.");
      return;
    }
    const album = created.album;

    const report = await uploadPhotos(album.id, files, (sent, total) =>
      setProgress(
        sent < total ? `Adding photograph ${sent + 1} of ${total}…` : "",
      ),
    );

    /* The cover, when it is not the first photograph that went in. */
    const coverAmongAdded = report.addedAt.indexOf(cover);
    if (coverAmongAdded > 0) {
      setProgress("Choosing the cover…");
      const fresh = await reach(openAlbum(album.slug));
      const coverId =
        fresh.ok && fresh.album
          ? fresh.album.photos[coverAmongAdded]?.id
          : undefined;
      if (coverId) await reach(updateAlbum(album.id, { coverId }));
    }
    if (report.added > 0) await reach(finishAlbumChanges(album.slug));
    setProgress("");
    setDone(true);

    if (report.failed.length === 0) {
      toast({
        message: `${album.title} is in the gallery, with ${report.added} photograph${report.added === 1 ? "" : "s"}.`,
      });
      router.push(ROUTES.STUDIO_ALBUMS);
      return;
    }
    setOutcome(
      `${album.title} was created with ${report.added} photograph${report.added === 1 ? "" : "s"}. ${describeFailures(report.failed)} Add them from the albums page.`,
    );
  });

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="grid grid-cols-1 items-start gap-10 lg:grid-cols-3"
    >
      {/* The photographs. */}
      <div className="min-w-0 lg:col-span-2">
        <p className="text-body-sm text-member-ink mb-2 block font-medium">
          Photographs
        </p>
        <UploadDropzone onFilesChange={setFiles} onCoverChange={setCover} />
      </div>

      {/* The details, beside them rather than above them. */}
      <aside className="flex flex-col gap-6 lg:sticky lg:top-6">
        <div className="border-member-border bg-member-panel flex flex-col gap-3 rounded-md border p-5">
          <Button variant="brand" type="submit" disabled={isSubmitting || done}>
            {isSubmitting ? "Creating…" : "Create album"}
          </Button>

          {progress ? (
            <p role="status" className="text-body-sm text-muted">
              {progress}
            </p>
          ) : errors.root?.message ? (
            <p role="alert" className="text-body-sm text-danger">
              {errors.root.message}
            </p>
          ) : outcome ? (
            <p role="status" className="text-body-sm text-member-ink">
              {outcome}
            </p>
          ) : (
            <p className="text-caption text-muted">
              The album appears in the gallery once it has a photograph.
            </p>
          )}
        </div>

        <TextField
          autoComplete="off"
          label="Album title"
          placeholder="Fête memories, 2026"
          error={errors.title?.message}
          {...register("title")}
        />

        <TextField
          autoComplete="off"
          label="Where"
          placeholder="Kigali"
          error={errors.place?.message}
          {...register("place")}
        />

        <TextField
          autoComplete="off"
          label="When"
          type="date"
          error={errors.takenOn?.message}
          {...register("takenOn")}
        />

        <div>
          <TextField
            autoComplete="off"
            label="Description (optional)"
            placeholder="One line about the day"
            error={errors.description?.message}
            {...register("description")}
          />
          {/* The schema's own cap, visible before it is hit rather than
              reported after. */}
          <p
            className={cn(
              "text-caption mt-1.5 text-right tabular-nums",
              over ? "text-danger font-semibold" : "text-muted",
            )}
          >
            {description.length}/{DESCRIPTION_MAX}
          </p>
        </div>
      </aside>
    </form>
  );
}
