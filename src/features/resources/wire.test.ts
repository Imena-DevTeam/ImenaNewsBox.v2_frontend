import { describe, expect, it } from "vitest";
import type { ResourceRead } from "@/types/wire";
import type { FamilyDocument } from "./types";
import {
  documentFromRead,
  fileHref,
  formatFileSize,
  inReadingOrder,
} from "./wire";

const read = (changes: Partial<ResourceRead> = {}): ResourceRead => ({
  id: "res-1",
  title: "The charter",
  description: null,
  category: "family_resources",
  featured: false,
  file_name: "charter.pdf",
  file_size: 2_400_000,
  uploaded_by: { id: "u-1", display_name: "Ngabe" },
  created_at: "2026-10-01T09:00:00Z",
  updated_at: "2026-10-01T09:00:00Z",
  ...changes,
});

const doc = (changes: Partial<FamilyDocument>): FamilyDocument => ({
  ...documentFromRead(read()),
  ...changes,
});

describe("the family's documents, from the wire", () => {
  it("reads a document, with no description as empty", () => {
    expect(documentFromRead(read())).toEqual({
      id: "res-1",
      title: "The charter",
      description: "",
      category: "family_resources",
      featured: false,
      fileName: "charter.pdf",
      fileSize: 2_400_000,
      uploadedBy: "Ngabe",
      publishedAt: "2026-10-01T09:00:00Z",
    });
  });

  it("reads the file from this site, never the backend", () => {
    expect(fileHref("res 1")).toBe("/resources/res%201/file");
    expect(fileHref("res-1", true)).toBe("/resources/res-1/file?download=1");
  });

  it("says a size the way a reader says it", () => {
    expect(formatFileSize(2_516_582)).toBe("2.4 MB");
    expect(formatFileSize(830 * 1024)).toBe("830 KB");
    expect(formatFileSize(10)).toBe("1 KB");
  });

  it("puts featured documents first, then the newest", () => {
    const order = inReadingOrder([
      doc({ id: "old", publishedAt: "2026-01-01T00:00:00Z" }),
      doc({ id: "new", publishedAt: "2026-11-01T00:00:00Z" }),
      doc({ id: "kept", featured: true, publishedAt: "2025-01-01T00:00:00Z" }),
    ]).map((one) => one.id);
    expect(order).toEqual(["kept", "new", "old"]);
  });
});
