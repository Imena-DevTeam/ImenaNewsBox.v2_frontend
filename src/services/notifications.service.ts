import type { ApiAuth } from "@/lib/api-auth";
import { api } from "@/lib/api-client";
import type { NotificationsRead } from "@/types/wire";
import { ENDPOINTS } from "./endpoints";

/**
 * What is new in the family for the person reading: worked out by the
 * backend from the last 30 days, never stored. Reading changes nothing;
 * `seen` marks everything so far as read.
 */
export const notificationsService = {
  list: (auth: ApiAuth) =>
    api.get<NotificationsRead>(ENDPOINTS.notifications.list, auth),

  seen: (auth: ApiAuth) =>
    api.post<void>(ENDPOINTS.notifications.seen, undefined, auth),
};
