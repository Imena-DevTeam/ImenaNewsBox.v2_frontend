"use server";

import { loadUpdates } from "@/app/(member)/_lib/notifications";
import { apiAuth } from "@/lib/api-auth";
import { authMode } from "@/lib/auth-mode";
import type { FamilyUpdates } from "@/lib/notifications";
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

/** The reader's updates, asked again: the bell's way of staying current
    while the member layout, which loaded them first, stays on the page. */
export type UpdatesOutcome =
  { ok: true; updates: FamilyUpdates | null } | { ok: false; message: string };

export async function refreshUpdates(): Promise<UpdatesOutcome> {
  return { ok: true, updates: await loadUpdates() };
}
