import { describe, expect, it } from "vitest";
import { DOCUMENT_MAX_BYTES, documentProblem, resourceSchema } from "./schemas";

const pdf = (bytes: number, name = "a.pdf", type = "application/pdf") =>
  new File([new Uint8Array(bytes)], name, { type });

describe("a document's file", () => {
  it("takes a PDF up to 4 MB, the most a Vercel request carries", () => {
    expect(DOCUMENT_MAX_BYTES).toBe(4 * 1024 * 1024);
    expect(documentProblem(pdf(DOCUMENT_MAX_BYTES))).toBeNull();
    expect(documentProblem(pdf(DOCUMENT_MAX_BYTES + 1))).toBe(
      "That PDF is over 4 MB.",
    );
  });

  it("refuses what is not a PDF, and an empty file", () => {
    expect(documentProblem(pdf(10, "notes.docx", "application/msword"))).toBe(
      "Choose a PDF.",
    );
    expect(documentProblem(pdf(0))).toBe("That PDF is empty.");
  });

  it("goes by the name when the browser gives no type", () => {
    expect(documentProblem(pdf(10, "Charter.PDF", ""))).toBeNull();
  });
});

describe("a document's details", () => {
  const details = {
    title: "The charter",
    category: "guides",
    description: "",
    featured: false,
  };

  it("takes a title, a category, and no description", () => {
    expect(resourceSchema.safeParse(details).success).toBe(true);
  });

  it("names what is wrong", () => {
    const parsed = resourceSchema.safeParse({
      ...details,
      title: "  ",
      category: "recipes",
      description: "x".repeat(2001),
    });
    expect(parsed.success).toBe(false);
    const messages = Object.fromEntries(
      (parsed.error?.issues ?? []).map((issue) => [
        issue.path[0],
        issue.message,
      ]),
    );
    expect(messages).toEqual({
      title: "The document needs a title",
      category: "Choose a category",
      description: "Keep the description under 2000 characters",
    });
  });
});
