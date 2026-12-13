"use client";

import { startTransition } from "react";
import { useRouter } from "next/navigation";

/**
 * "Try again" for an error boundary.
 *
 * `reset()` on its own only renders the failed part again from what the
 * browser already has. When the failure was on the server (the backend
 * down, or slow past its timeout, which is most of them here), that is the
 * same failure again, so the button did nothing. Refreshing asks the server
 * for the page again, and the reset inside the same transition shows the
 * answer once it arrives.
 */
export function useRetry(reset: () => void): () => void {
  const router = useRouter();
  return () =>
    startTransition(() => {
      router.refresh();
      reset();
    });
}
