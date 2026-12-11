import { ToastProvider } from "@/components/ui/Toaster";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

vi.mock("@/app/actions/posts", () => ({
  publishPost: vi.fn(),
  savePost: vi.fn(),
  deletePost: vi.fn(),
}));

/* The address, as the router reports it. */
const address = vi.hoisted(() => ({ draft: null as string | null }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () =>
    new URLSearchParams(address.draft ? { draft: address.draft } : {}),
}));

const { NewPost } = await import("./NewPost");

describe("NewPost", () => {
  it("keeps the page when a first save names the draft, and starts a new one at the bare address", () => {
    const page = <NewPost draftId={null} categories={[]} />;
    const { rerender } = render(page, { wrapper: ToastProvider });
    const title = () => screen.getByLabelText("Title") as HTMLInputElement;

    fireEvent.change(title(), { target: { value: "Half a story" } });

    /* Saved: the address names the draft in place. */
    address.draft = "d1";
    rerender(<NewPost draftId={null} categories={[]} />);
    expect(title().value).toBe("Half a story");

    /* A link to the new-post page. */
    address.draft = null;
    rerender(<NewPost draftId={null} categories={[]} />);
    expect(title().value).toBe("");
  });
});
