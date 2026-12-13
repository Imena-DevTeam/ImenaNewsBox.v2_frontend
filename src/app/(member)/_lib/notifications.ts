import { cache } from "react";
import { apiAuth } from "@/lib/api-auth";
import { authMode } from "@/lib/auth-mode";
import {
  sampleUpdates,
  updatesFromRead,
  type FamilyUpdates,
} from "@/lib/notifications";
import { notificationsService } from "@/services/notifications.service";

/**
 * What is new for the person reading (`GET /notifications`). **Server-only.**
 *
 * The member layout asks for it on every page, so it never throws: null
 * when the backend cannot be asked, and the bell simply has nothing new.
 * A failure here must not become every page's error.
 */
export const loadUpdates = cache(async (): Promise<FamilyUpdates | null> => {
  const mode = authMode();
  if (mode === "fixture") return sampleUpdates();
  if (mode === "off") return null;
  try {
    return updatesFromRead(await notificationsService.list(await apiAuth()));
  } catch {
    return null;
  }
});
