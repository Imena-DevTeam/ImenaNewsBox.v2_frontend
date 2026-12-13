import type { ResourceCategory } from "@/types/wire";

export type { ResourceCategory };

/** A family document, as the pages show it. */
export interface FamilyDocument {
  id: string;
  title: string;
  /** Empty when it has none. */
  description: string;
  category: ResourceCategory;
  /** The page's spotlight: featured documents come first. */
  featured: boolean;
  /** The name it downloads under; always ends in .pdf. */
  fileName: string;
  /** In bytes. */
  fileSize: number;
  /** Who uploaded it, or null when the account is gone. */
  uploadedBy: string | null;
  /** ISO, when it was published. */
  publishedAt: string;
}
