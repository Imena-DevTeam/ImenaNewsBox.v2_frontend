"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { markUpdatesSeen, refreshUpdates } from "@/app/actions/notifications";
import { reach } from "@/lib/reach";
import type { FamilyUpdates } from "@/lib/notifications";

interface UpdatesValue {
  /** Null when they could not be loaded. */
  updates: FamilyUpdates | null;
  unread: number;
  /** The drawer was opened: tell the server, and stop counting. */
  markSeen: () => void;
}

const EMPTY: UpdatesValue = { updates: null, unread: 0, markSeen: () => {} };
const UpdatesContext = createContext<UpdatesValue>(EMPTY);

/** How long the updates are taken as current before a return to the tab
    asks again. */
const FRESH_FOR_MS = 5 * 60 * 1000;

/**
 * The reader's family updates, loaded by the member layout and shared by
 * the bell (in two headers) and the footer, so all three agree.
 *
 * The layout stays on the page as the member moves around, so it would
 * never ask again. Coming back to the tab asks, at most every five minutes:
 * a wish that arrived while they were away shows without a reload.
 */
export function UpdatesProvider({
  updates: initial,
  children,
}: {
  updates: FamilyUpdates | null;
  children: ReactNode;
}) {
  const [updates, setUpdates] = useState(initial);
  const [unread, setUnread] = useState(initial?.unread ?? 0);
  const askedAt = useRef(0);

  useEffect(() => {
    askedAt.current = Date.now();
    const onVisible = async () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - askedAt.current < FRESH_FOR_MS) return;
      askedAt.current = Date.now();
      const outcome = await reach(refreshUpdates());
      if (outcome.ok && outcome.updates) {
        setUpdates(outcome.updates);
        setUnread(outcome.updates.unread);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  const markSeen = () => {
    if (unread === 0) return;
    setUnread(0);
    /* Read here at once; if the server did not hear it, the next page
       counts them again, which is the honest answer. */
    void reach(markUpdatesSeen());
  };

  return (
    <UpdatesContext.Provider value={{ updates, unread, markSeen }}>
      {children}
    </UpdatesContext.Provider>
  );
}

export function useUpdates(): UpdatesValue {
  return useContext(UpdatesContext);
}
