import { useSyncExternalStore } from "react";
import { ROUTES } from "@/constants/routes";

/**
 * Posts not published yet, kept on this device.
 *
 * The backend holds published posts only (CLAUDE.md §23), so a draft lives
 * in this browser until it is published, and then it is removed from here.
 * Its words are kept; its cover photograph is not, because a photograph is
 * too large for the browser's storage and is chosen when publishing.
 */
export interface PostDraft {
  id: string;
  title: string;
  category: string;
  summary: string;
  /** The editor's words, marks and all. */
  body: string;
  /** YYYY-MM-DD, or empty for the day it is published. */
  date: string;
  /** ISO, when it was last saved. */
  savedAt: string;
}

export const DRAFTS_KEY = "imena:post-drafts";

const listeners = new Set<() => void>();

/* Where the drafts live when localStorage refuses them, so they last for
   the visit at least. */
let memory: string | null = null;

/* useSyncExternalStore needs the same array back while nothing changed. */
let cachedRaw: string | null | undefined;
let cachedDrafts: PostDraft[] = [];

function readRaw(): string | null {
  try {
    return localStorage.getItem(DRAFTS_KEY) ?? memory;
  } catch {
    return memory;
  }
}

function isDraft(value: unknown): value is PostDraft {
  if (typeof value !== "object" || value === null) return false;
  const draft = value as Record<string, unknown>;
  return [
    "id",
    "title",
    "category",
    "summary",
    "body",
    "date",
    "savedAt",
  ].every((field) => typeof draft[field] === "string");
}

/** Every draft on this device, the most recently saved first. */
export function readDrafts(): PostDraft[] {
  const raw = readRaw();
  if (raw === cachedRaw) return cachedDrafts;
  cachedRaw = raw;
  let parsed: unknown = [];
  try {
    parsed = raw ? JSON.parse(raw) : [];
  } catch {
    parsed = [];
  }
  cachedDrafts = (Array.isArray(parsed) ? parsed : [])
    .filter(isDraft)
    .sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  return cachedDrafts;
}

function write(drafts: PostDraft[]) {
  const raw = JSON.stringify(drafts);
  try {
    localStorage.setItem(DRAFTS_KEY, raw);
    memory = null;
  } catch {
    memory = raw;
  }
  listeners.forEach((notify) => notify());
}

/** Saves a draft, replacing the one with the same id. */
export function saveDraft(draft: PostDraft) {
  write([draft, ...readDrafts().filter((one) => one.id !== draft.id)]);
}

export function removeDraft(id: string) {
  write(readDrafts().filter((one) => one.id !== id));
}

/** Where a draft is opened: the new-post page, naming it. */
export function draftHref(id: string): string {
  return `${ROUTES.STUDIO_POST_NEW}?draft=${encodeURIComponent(id)}`;
}

export function newDraftId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const onStorage = (event: StorageEvent) => {
    if (event.key === DRAFTS_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/**
 * The drafts on this device, live, and shared with other tabs. `null` on
 * the server and in the first render, which cannot know them yet.
 */
export function useDrafts(): PostDraft[] | null {
  return useSyncExternalStore(subscribe, readDrafts, () => null);
}
