"use client";

import { Button } from "@/components/ui/Button";
import "@/styles/globals.css";

/**
 * The last boundary: what the root layout itself throws. It replaces that
 * layout, so it brings its own document, and it reloads the page rather
 * than asking the router, which belongs to the layout that failed.
 */
export default function GlobalError({
  error,
}: {
  error: Error & { digest?: string };
}) {
  return (
    <html lang="en">
      <body className="bg-surface text-text min-h-dvh antialiased">
        <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
          <h1 className="text-h2-m text-member-ink">
            We could not load this page
          </h1>
          <p className="text-body text-muted mt-4">
            Try again, and if it keeps happening, tell whoever looks after the
            site.
          </p>
          {error.digest ? (
            <p className="text-caption text-muted mt-3">
              Reference: {error.digest}
            </p>
          ) : null}
          <Button
            variant="brand"
            onClick={() => window.location.reload()}
            className="mt-8"
          >
            Try again
          </Button>
        </main>
      </body>
    </html>
  );
}
