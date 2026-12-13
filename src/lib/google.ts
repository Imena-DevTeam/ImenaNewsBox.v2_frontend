import { authMode } from "@/lib/auth-mode";
import { serverEnv } from "@/lib/env";

/**
 * The Google client ID the login pages hand to Google's button, or null when
 * the button should not be offered.
 *
 * Read on the server and passed down as a prop, so it is one variable with
 * the backend's name rather than a second `NEXT_PUBLIC_` copy. It is not a
 * secret: Google's button needs it in the page. Only with a backend, which
 * is what checks Google's tokens; fixture mode has nobody to.
 */
export function googleClientId(): string | null {
  if (authMode() !== "backend") return null;
  return serverEnv().GOOGLE_CLIENT_ID ?? null;
}
