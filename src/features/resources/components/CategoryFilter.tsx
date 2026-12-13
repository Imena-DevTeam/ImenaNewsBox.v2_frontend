"use client";

import type { ResourceCategory } from "@/types/wire";
import { CATEGORY_LABEL, RESOURCE_CATEGORIES } from "../categories";

/** Which category is showing: one of the backend's, or every one. */
export type CategoryChoice = ResourceCategory | "all";

interface CategoryFilterProps {
  activeCategory: CategoryChoice;
  onSelectCategory: (category: CategoryChoice) => void;
}

const CHOICES: { value: CategoryChoice; label: string }[] = [
  { value: "all", label: "All" },
  ...RESOURCE_CATEGORIES.map((value) => ({
    value,
    label: CATEGORY_LABEL[value],
  })),
];

export function CategoryFilter({
  activeCategory,
  onSelectCategory,
}: CategoryFilterProps) {
  return (
    <div className="space-y-4">
      {/* Categories pill, on its own line */}
      <div className="bg-brand inline-flex min-h-10 items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold text-white shadow-xs">
        <span>Categories</span>
        <span aria-hidden="true">&rarr;</span>
      </div>

      {/* Filter pills row */}
      <div className="flex flex-wrap items-center gap-2.5">
        {CHOICES.map(({ value, label }) => {
          const isActive = activeCategory === value;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={isActive}
              onClick={() => onSelectCategory(value)}
              className={`focus-visible:outline-brand min-h-9 cursor-pointer rounded-full px-4 py-1.5 text-sm font-semibold transition-colors duration-150 ${
                isActive
                  ? "bg-brand text-white shadow-xs"
                  : "bg-brand/10 text-brand hover:bg-brand/15"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
