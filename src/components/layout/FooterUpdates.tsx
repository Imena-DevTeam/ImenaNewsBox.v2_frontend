"use client";

import { OPEN_UPDATES_EVENT } from "@/components/layout/NotificationBell";
import { useUpdates } from "./Updates";

/** Opens the updates drawer, and says how many are new, as the bell does. */
export function FooterUpdates({ className }: { className?: string }) {
  const { unread } = useUpdates();

  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_UPDATES_EVENT))}
      className={className}
    >
      Family updates
      {unread > 0 ? (
        <span className="bg-brand text-surface text-caption ml-2 inline-block min-w-5 rounded-full px-1.5 py-0.5 text-center tabular-nums">
          {unread}
          <span className="sr-only"> new</span>
        </span>
      ) : null}
    </button>
  );
}
