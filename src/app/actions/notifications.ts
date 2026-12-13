"use server";

import { apiAuth } from "@/lib/api-auth";
import { authMode } from "@/lib/auth-mode";
import { notificationsService } from "@/services/notifications.service";

/**
 * The reader opened their updates: everything so far is read
 * (`POST /notifications/seen`). It changes nothing anybody else sees, so
 * no page is revalidated; the next page load asks again.
 */
export type SeenOutcome = { ok: true } | { ok: false; message: string };

export async function markUpdatesSeen(): Promise<SeenOutcome> {
  const mode = authMode();
  if (mode !== "backend") return { ok: true };
  try {
    await notificationsService.seen(await apiAuth());
    return { ok: true };
  } catch {
    return {
      ok: false,
      message: "We could not reach the server. Try again in a moment.",
    };
  }
}
