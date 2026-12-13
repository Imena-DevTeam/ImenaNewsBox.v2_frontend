import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ToastProvider } from "@/components/ui/Toaster";
import type { FamilyDocument } from "../types";
import { ResourcesBrowser } from "./ResourcesBrowser";

const doc = (changes: Partial<FamilyDocument>): FamilyDocument => ({
  id: "res-1",
  title: "The charter",
  description: "",
  category: "documents",
  featured: false,
  fileName: "charter.pdf",
  fileSize: 2_400_000,
  uploadedBy: "Ngabe",
  publishedAt: "2026-10-01T09:00:00Z",
  ...changes,
});

const shelf = [
  doc({ id: "a", title: "Older guide", category: "guides" }),
  doc({
    id: "b",
    title: "Newer document",
    publishedAt: "2026-11-01T09:00:00Z",
  }),
  doc({
    id: "c",
    title: "The featured one",
    featured: true,
    publishedAt: "2025-01-01T09:00:00Z",
  }),
];

const titles = () =>
  screen.queryAllByRole("heading", { level: 3 }).map((h) => h.textContent);

const show = (documents: FamilyDocument[] | null) =>
  render(<ResourcesBrowser documents={documents} />, {
    wrapper: ToastProvider,
  });

describe("ResourcesBrowser", () => {
  it("lists featured documents first, then the newest", () => {
    show(shelf);
    expect(titles()).toEqual([
      "The featured one",
      "Newer document",
      "Older guide",
    ]);
  });

  it("filters by the backend's categories, under the page's own words", () => {
    show(shelf);
    fireEvent.click(screen.getByRole("button", { name: "Guides" }));
    expect(titles()).toEqual(["Older guide"]);
    fireEvent.click(screen.getByRole("button", { name: "Family Resources" }));
    expect(titles()).toEqual([]);
    expect(
      screen.getByText('There are no documents in "Family Resources"'),
    ).toBeTruthy();
  });

  it("opens and downloads through this site", () => {
    show([doc({})]);
    expect(
      screen.getByRole("link", { name: "Open" }).getAttribute("href"),
    ).toBe("/resources/res-1/file");
    const download = screen.getByRole("link", { name: "Download" });
    expect(download.getAttribute("href")).toBe(
      "/resources/res-1/file?download=1",
    );
    expect(download.getAttribute("download")).toBe("charter.pdf");

    fireEvent.click(screen.getByRole("button", { name: "View PDF" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog.querySelector("iframe")?.getAttribute("src")).toBe(
      "/resources/res-1/file",
    );
    expect(
      within(dialog).getByText(/Documents · 2\.3 MB · October 2026/),
    ).toBeTruthy();
  });

  it("says when the archive could not be reached, not that it is empty", () => {
    show(null);
    expect(screen.getByRole("status").textContent).toMatch(
      /could not be reached/,
    );
    show([]);
    expect(screen.getByText("No documents have been shared yet.")).toBeTruthy();
  });
});
