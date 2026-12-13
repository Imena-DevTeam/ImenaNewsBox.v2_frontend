"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { markUpdatesSeen } from "@/app/actions/notifications";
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

/**
 * The reader's family updates, loaded once by the member layout and shared
 * by the bell (in two headers) and the footer, so all three agree.
 */
export function UpdatesProvider({
  updates,
  children,
}: {
  updates: FamilyUpdates | null;
  children: ReactNode;
}) {
  const [unread, setUnread] = useState(updates?.unread ?? 0);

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
