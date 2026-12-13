import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/Toaster";
import type { BlogComment } from "../comments";
import { ArticleComments } from "./ArticleComments";
import { ArticleReactions, type Reader } from "./ArticleReactions";

vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: ({ alt }: { alt: string }) => <img alt={alt} />,
}));

const actions = vi.hoisted(() => ({
  setLike: vi.fn(),
  addComment: vi.fn(),
  editComment: vi.fn(),
  deleteComment: vi.fn(),
}));
vi.mock("@/app/actions/reactions", () => actions);

afterEach(() => {
  for (const action of Object.values(actions)) action.mockReset();
});

const comment = (changes: Partial<BlogComment> = {}): BlogComment => ({
  id: "c-1",
  authorId: "someone",
  author: "Muheto",
  subfamily: "Wihogora",
  postedAt: "2026-05-02T09:00:00Z",
  edited: false,
  body: "What an afternoon.",
  ...changes,
});

function show(
  comments: BlogComment[],
  reader: Reader = { id: "me", moderates: false },
  unavailable = false,
) {
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <ToastProvider>
        <ArticleReactions
          postId="post-1"
          slug="the-reunion"
          likes={0}
          liked={false}
          comments={comments}
          reader={reader}
        >
          {children}
        </ArticleReactions>
      </ToastProvider>
    );
  }
  render(<ArticleComments unavailable={unavailable} />, { wrapper: Wrapper });
}

function type(text: string) {
  fireEvent.change(screen.getByLabelText(/add a comment/i), {
    target: { value: text },
  });
  fireEvent.click(screen.getByRole("button", { name: "Post comment" }));
}

describe("ArticleComments", () => {
  it("lists the story's comments and counts them", () => {
    show([comment(), comment({ id: "c-2", body: "And the music." })]);
    expect(
      screen.getByRole("heading", { name: "Comments (2)" }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  it("posts a comment through the server and counts it", async () => {
    actions.addComment.mockResolvedValue({
      ok: true,
      comment: comment({ id: "c-9", authorId: "me", body: "What a day." }),
    });
    show([]);

    type("What a day.");

    expect(await screen.findByText("What a day.")).toBeInTheDocument();
    expect(actions.addComment).toHaveBeenCalledWith(
      "post-1",
      "the-reunion",
      "What a day.",
    );
    expect(
      screen.getByRole("heading", { name: "Comments (1)" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/add a comment/i)).toHaveValue("");
  });

  it("keeps what was typed and says why when the server refuses", async () => {
    actions.addComment.mockResolvedValue({
      ok: false,
      message: "This story is no longer on the blog.",
    });
    show([]);

    type("Still here?");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This story is no longer on the blog.",
    );
    expect(screen.getByLabelText(/add a comment/i)).toHaveValue("Still here?");
  });

  it("says when the server could not be reached at all", async () => {
    actions.addComment.mockRejectedValue(new TypeError("Failed to fetch"));
    show([]);

    type("Hello");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That did not go through",
    );
  });

  it("refuses an empty comment before asking anybody", () => {
    show([]);
    type("   ");
    expect(screen.getByText("Write a few words first")).toBeInTheDocument();
    expect(actions.addComment).not.toHaveBeenCalled();
  });

  it("lets a reader edit their own comment, and only theirs", async () => {
    actions.editComment.mockResolvedValue({
      ok: true,
      comment: comment({ authorId: "me", body: "Mended.", edited: true }),
    });
    show([comment({ authorId: "me" }), comment({ id: "c-2" })]);

    const edits = screen.getAllByRole("button", { name: "Edit" });
    expect(edits).toHaveLength(1);
    fireEvent.click(edits[0]!);
    fireEvent.change(screen.getByLabelText("Your comment"), {
      target: { value: "Mended." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(screen.getByText("Mended.")).toBeInTheDocument(),
    );
    expect(screen.getByText(/edited/)).toBeInTheDocument();
    expect(actions.editComment).toHaveBeenCalledWith(
      "c-1",
      "the-reunion",
      "Mended.",
    );
  });

  it("offers a reader to delete only their own comment", () => {
    show([comment({ authorId: "me" }), comment({ id: "c-2" })]);
    expect(screen.getAllByRole("button", { name: "Delete" })).toHaveLength(1);
  });

  it("offers whoever looks after the blog to delete any comment", () => {
    show([comment(), comment({ id: "c-2" })], { id: "me", moderates: true });
    expect(screen.getAllByRole("button", { name: "Delete" })).toHaveLength(2);
  });

  it("asks before deleting, then takes the comment away", async () => {
    actions.deleteComment.mockResolvedValue({ ok: true });
    show([comment({ authorId: "me" })]);

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(actions.deleteComment).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Delete the comment" }));

    await waitFor(() =>
      expect(screen.queryByText("What an afternoon.")).toBeNull(),
    );
    expect(actions.deleteComment).toHaveBeenCalledWith("c-1", "the-reunion");
  });

  it("says when the comments could not be loaded", () => {
    show([], undefined, true);
    expect(
      screen.getByText(/comments could not be loaded/i),
    ).toBeInTheDocument();
  });
});
