"use client";

import { useMemo, useState } from "react";
import { EmptyTestimonial } from "@/components/ui/EmptyTestimonial";
import { CATEGORY_LABEL } from "../categories";
import type { FamilyDocument } from "../types";
import { inReadingOrder } from "../wire";
import { CategoryFilter, type CategoryChoice } from "./CategoryFilter";
import { PdfViewerModal } from "./PdfViewerModal";
import { ResourceCard } from "./ResourceCard";

/**
 * The register of family documents: a category filter, then every document in
 * it as a card, featured ones first. The design keeps it plain — no search,
 * no view toggle, no spotlight — so the browser does too.
 *
 * `documents` is null when the backend could not be asked, which is not the
 * same as an empty archive.
 */
export function ResourcesBrowser({
  documents,
}: {
  documents: FamilyDocument[] | null;
}) {
  const [activeCategory, setActiveCategory] = useState<CategoryChoice>("all");
  const [selected, setSelected] = useState<FamilyDocument | null>(null);

  const shown = useMemo(() => {
    const ordered = inReadingOrder(documents ?? []);
    return activeCategory === "all"
      ? ordered
      : ordered.filter((item) => item.category === activeCategory);
  }, [documents, activeCategory]);

  if (documents === null) {
    return (
      <p role="status" className="text-body text-muted mt-10 text-center">
        The family archive could not be reached. Try again in a moment.
      </p>
    );
  }

  return (
    <div className="mt-8 space-y-8 md:mt-10 md:space-y-10">
      <CategoryFilter
        activeCategory={activeCategory}
        onSelectCategory={setActiveCategory}
      />

      {shown.length > 0 ? (
        <div className="grid grid-cols-1 gap-6 sm:gap-8 md:grid-cols-2">
          {shown.map((resource) => (
            <ResourceCard
              key={resource.id}
              resource={resource}
              onView={setSelected}
            />
          ))}
        </div>
      ) : activeCategory === "all" ? (
        <p className="text-body text-muted py-4 text-center">
          No documents have been shared yet.
        </p>
      ) : (
        <div className="w-full py-4">
          <EmptyTestimonial
            titlePrefix="Family"
            titleHighlight="Resources"
            message={`There are no documents in "${CATEGORY_LABEL[activeCategory]}"`}
            subMessage="Check another category, or show them all."
            actionLabel="Show All Resources"
            actionIcon="reset"
            onAction={() => setActiveCategory("all")}
          />
        </div>
      )}

      <PdfViewerModal resource={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
