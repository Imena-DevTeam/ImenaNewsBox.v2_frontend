import type { ResourceCategory } from "@/types/wire";

/** The backend's fixed list, in the page's order. */
export const RESOURCE_CATEGORIES = [
  "documents",
  "guides",
  "family_resources",
  "educational_materials",
] as const satisfies readonly ResourceCategory[];

/** The words the page uses for each. */
export const CATEGORY_LABEL: Record<ResourceCategory, string> = {
  documents: "Documents",
  guides: "Guides",
  family_resources: "Family Resources",
  educational_materials: "Educational Materials",
};

export function isResourceCategory(value: unknown): value is ResourceCategory {
  return (RESOURCE_CATEGORIES as readonly unknown[]).includes(value);
}
