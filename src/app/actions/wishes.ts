"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ROUTES } from "@/constants/routes";
import { wishMessageSchema } from "@/features/birthdays/schemas";
import { wishFromRead } from "@/features/birthdays/wire";
import { apiAuth } from "@/lib/api-auth";
import { authMode } from "@/lib/auth-mode";
import { wishesService } from "@/services/wishes.service";
import { ApiError } from "@/types/api";
import type { Wish } from "@/types/wish";

/**
 * Birthday wishes: send one, change its words, take it back.
 *
 * Public endpoints, like every server action, and every rule is the
 * backend's: one wish per person per birthday, only for a birthday today or
 * in the next thirty days, never to yourself, and only the sender may change
 * one. The page hides what it knows will be refused; this is not where any
 * of it is enforced.
 *
 * `wish` is the wish as the backend now holds it. Fixture mode stores
 * nothing and answers `null`.
 */
export type WishOutcome =
  | { ok: true; message: string; wish: Wish | null }
  | {
      ok: false;
      message: string;
      /** They were already wished for this birthday, from another tab or
          device: the page can show it as sent. */
      alreadyWished?: boolean;
    };

const OFF = "Birthday wishes are not connected on this site yet.";
const UNREACHABLE = "We could not reach the server. Try again in a moment.";
const SAMPLE = "This is the sample register, so nothing was stored or sent.";
const GONE = "That wish is no longer there.";

const idSchema = z.string().trim().min(1).max(64);

function refused(error: unknown): WishOutcome {
  if (!(error instanceof ApiError) || error.status === 0) {
    return { ok: false, message: UNREACHABLE };
  }
  if (error.code === "wish_already_sent") {
    return { ok: false, message: error.message, alreadyWished: true };
  }
  if (error.code === "wish_not_found") return { ok: false, message: GONE };
  const first = error.fields ? Object.values(error.fields)[0] : undefined;
  return { ok: false, message: first ?? error.message };
}

function changed() {
  revalidatePath(ROUTES.BIRTHDAYS);
  revalidatePath(ROUTES.DASHBOARD);
}

type Parsed = { id: string; message: string } | { error: string } | null;

/** Null for an id that cannot be one; the message's own refusal for words
    that cannot be sent. */
function parse(id: string, message = ""): Parsed {
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return null;
  const parsedMessage = wishMessageSchema.safeParse(message);
  if (!parsedMessage.success) {
    return { error: parsedMessage.error.issues[0]!.message };
  }
  return { id: parsedId.data, message: parsedMessage.data };
}

/** Wishes somebody a happy birthday, for their next one. */
export async function sendWish(
  recipientId: string,
  message: string,
): Promise<WishOutcome> {
  const input = parse(recipientId, message);
  if (!input) return { ok: false, message: "That person cannot be found." };
  if ("error" in input) return { ok: false, message: input.error };

  const mode = authMode();
  if (mode === "off") return { ok: false, message: OFF };
  if (mode === "fixture") {
    return {
      ok: true,
      wish: null,
      message: `Your wish was written. ${SAMPLE}`,
    };
  }

  try {
    const wish = wishFromRead(
      await wishesService.send(input.id, input.message, await apiAuth()),
    );
    changed();
    return {
      ok: true,
      wish,
      message: `Your wish was sent to ${wish.to.name}.`,
    };
  } catch (error) {
    return refused(error);
  }
}

/** Changes the words of a wish you sent. */
export async function updateWish(
  wishId: string,
  message: string,
): Promise<WishOutcome> {
  const input = parse(wishId, message);
  if (!input) return { ok: false, message: GONE };
  if ("error" in input) return { ok: false, message: input.error };

  const mode = authMode();
  if (mode === "off") return { ok: false, message: OFF };
  if (mode === "fixture") {
    return {
      ok: true,
      wish: null,
      message: `Your wish was changed. ${SAMPLE}`,
    };
  }

  try {
    const wish = wishFromRead(
      await wishesService.update(input.id, input.message, await apiAuth()),
    );
    changed();
    return { ok: true, wish, message: "Your wish was changed." };
  } catch (error) {
    return refused(error);
  }
}

/** Takes back a wish you sent. */
export async function deleteWish(wishId: string): Promise<WishOutcome> {
  const parsedId = idSchema.safeParse(wishId);
  if (!parsedId.success) return { ok: false, message: GONE };
  const input = { id: parsedId.data };

  const mode = authMode();
  if (mode === "off") return { ok: false, message: OFF };
  if (mode === "fixture") {
    return {
      ok: true,
      wish: null,
      message: `Your wish was taken back. ${SAMPLE}`,
    };
  }

  try {
    await wishesService.remove(input.id, await apiAuth());
    changed();
    return { ok: true, wish: null, message: "Your wish was taken back." };
  } catch (error) {
    if (error instanceof ApiError && error.code === "wish_not_found") {
      changed();
      return { ok: true, wish: null, message: "Your wish was taken back." };
    }
    return refused(error);
  }
}
