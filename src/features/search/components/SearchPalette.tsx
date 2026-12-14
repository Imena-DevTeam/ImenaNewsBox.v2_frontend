"use client";

import { useState } from "react";
import { loadSearchCommands } from "@/app/actions/search";
import { CommandPalette, type Command } from "@/components/ui/CommandPalette";
import { reach } from "@/lib/reach";

/**
 * The search palette, with the pages from the start and the family's
 * people, stories and albums asked for the first time it is opened. They
 * used to be read on every page load, for a palette most visits never open.
 * If asking fails, the pages are still there and the next opening asks again.
 */
export function SearchPalette({ pages }: { pages: Command[] }) {
  const [content, setContent] = useState<Command[] | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchContent = async () => {
    if (content !== null || loading) return;
    setLoading(true);
    const outcome = await reach(loadSearchCommands());
    setLoading(false);
    if (outcome.ok) setContent(outcome.commands);
  };

  return (
    <CommandPalette
      commands={content ? [...pages, ...content] : pages}
      loading={loading}
      onOpen={() => void fetchContent()}
    />
  );
}
