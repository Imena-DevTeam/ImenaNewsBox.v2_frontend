"use client";

import { useEffect } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useOnline } from "@/hooks/useOnline";
import { useRetry } from "@/hooks/useRetry";

/**
 * What fails in a section's own layout lands here.
 *
 * An `error.tsx` catches what its segment's pages throw, never what the
 * layout beside it throws. The member layout asks the backend who is
 * signed in before any page renders, so a backend that is down or slow
 * failed there, went past `(member)/error.tsx`, and reached Next's bare
 * default page with no way to try again. This is one level up, inside the
 * root layout, so it keeps the site's type and colours. There is no rail
 * or footer: the layout that draws them is the part that failed.
 */
export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const retry = useRetry(reset);
  const online = useOnline();

  /* Back online, try again by itself, as the member pages do. */
  useEffect(() => {
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [retry]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      {online ? (
        <>
          <p className="text-caption text-heading font-semibold tracking-widest uppercase">
            Something went wrong
          </p>
          <h1 className="text-h2-m md:text-h2 text-member-ink mt-4">
            We could not load this page
          </h1>
          <p className="text-body text-muted mt-4">
            The family record is still there. Try again, and if it keeps
            happening, tell whoever looks after the site.
          </p>
          {error.digest ? (
            <p className="text-caption text-muted mt-3">
              Reference: {error.digest}
            </p>
          ) : null}
          <Button variant="brand" onClick={retry} className="mt-8">
            <RefreshCw aria-hidden className="size-4" />
            Try again
          </Button>
        </>
      ) : (
        <>
          <h1 className="text-h2-m md:text-h2 text-member-ink">
            You&rsquo;re offline
          </h1>
          <p className="text-body text-muted mt-4">
            This page will load by itself as soon as the connection is back.
          </p>
        </>
      )}
    </main>
  );
}
