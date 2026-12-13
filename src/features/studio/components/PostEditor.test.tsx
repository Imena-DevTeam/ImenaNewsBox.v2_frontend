import { ToastProvider } from "@/components/ui/Toaster";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { DRAFTS_KEY, readDrafts, removeDraft, type PostDraft } from "../drafts";
import type { EditablePost } from "./PostEditor";

/* The server actions are the backend's door; here each test says what the
   backend answered. */
const actions = vi.hoisted(() => ({
  publishPost: vi.fn(),
  savePost: vi.fn(),
  deletePost: vi.fn(),
}));
vi.mock("@/app/actions/posts", () => actions);

const router = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const { PostEditor } = await import("./PostEditor");

const published: EditablePost = {
  id: "sanity-1",
  slug: "the-long-table",
  title: "The long table",
  category: "Gatherings",
  summary: "Everybody came.",
  body: "## Arriving\n\nThe first car came at noon.\n\n- food\n- songs",
  date: "2026-11-20",
  cover: { src: "https://cdn.sanity.io/images/p/d/a.jpg", alt: "" },
};

beforeEach(() => {
  localStorage.clear();
  URL.createObjectURL = vi.fn(() => "blob:cover");
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  for (const action of Object.values(actions)) action.mockReset();
  for (const call of Object.values(router)) call.mockReset();
});

const show = (props: Partial<Parameters<typeof PostEditor>[0]> = {}) =>
  render(<PostEditor categories={["Gatherings", "Visits"]} {...props} />, {
    wrapper: ToastProvider,
  });

const write = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const fillNewPost = () => {
  write("Title", "The long table");
  write("The post", "First paragraph.\n\nSecond **paragraph**.");
  write("Summary", "One line for the card.");
  write("Category", "Gatherings");
};

const chooseCover = (type = "image/jpeg") =>
  fireEvent.change(document.getElementById("post-cover")!, {
    target: { files: [new File(["x"], "cover.jpg", { type })] },
  });

const sentForm = (mock: ReturnType<typeof vi.fn>, index = 0) =>
  mock.mock.calls[0]![index] as FormData;

describe("PostEditor, writing", () => {
  it("counts the words, paragraphs and reading time, leaving the marks out", () => {
    show();
    expect(screen.getByText("Nothing written yet")).toBeInTheDocument();

    write("The post", "## one two\n\nthree **four** five");
    expect(screen.getByText(/5 words, 2 paragraphs,/)).toBeInTheDocument();
    expect(screen.getByText("1 min read")).toBeInTheDocument();
  });

  it("offers the categories the blog already uses", () => {
    show();
    const options = document.querySelectorAll("#post-categories option");
    expect([...options].map((one) => one.getAttribute("value"))).toEqual([
      "Gatherings",
      "Visits",
    ]);
  });

  it("previews the words as the blog will draw them", () => {
    show({ post: published });
    fireEvent.click(screen.getByRole("button", { name: "Preview" }));

    /* The writer's ## is the story's second level: the title is the h1. */
    expect(
      screen.getByRole("heading", { level: 3, name: "Arriving" }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(
      ["food", "songs"],
    );
  });
});

describe("PostEditor, a new post", () => {
  it("will not publish without a cover photograph, and sends nothing", async () => {
    show();
    fillNewPost();

    fireEvent.click(screen.getByRole("button", { name: "Publish" }));

    expect(
      await screen.findByText("Choose a cover photograph before publishing."),
    ).toBeInTheDocument();
    expect(actions.publishPost).not.toHaveBeenCalled();
  });

  it("refuses a photograph the blog cannot take, where it was chosen", () => {
    show();
    chooseCover("image/heic");
    expect(
      screen.getByText("Use a JPEG, PNG or WebP photograph."),
    ).toBeInTheDocument();
  });

  it("empties the cover slot after refusing a photograph, so it does not look chosen", () => {
    show();
    chooseCover("image/heic");
    expect(document.querySelectorAll("li img")).toHaveLength(0);
    expect(screen.getByText("Needed before publishing")).toBeInTheDocument();
  });

  it("never publishes on Enter", () => {
    show();
    fillNewPost();
    chooseCover();
    fireEvent.submit(screen.getByLabelText("Title").closest("form")!);
    expect(actions.publishPost).not.toHaveBeenCalled();
  });

  it("publishes the words and the cover, then opens the published post", async () => {
    actions.publishPost.mockResolvedValue({
      ok: true,
      message: "“The long table” is on the family blog.",
      slug: "the-long-table",
    });
    show();
    fillNewPost();
    chooseCover();

    fireEvent.click(screen.getByRole("button", { name: "Publish" }));

    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith(
        "/studio/posts/the-long-table/edit",
      ),
    );
    const form = sentForm(actions.publishPost);
    expect(form.get("title")).toBe("The long table");
    expect(form.get("body")).toBe("First paragraph.\n\nSecond **paragraph**.");
    expect(form.get("cover")).toBeInstanceOf(File);
    expect(
      await screen.findByText("“The long table” is on the family blog."),
    ).toBeInTheDocument();
  });

  it("puts the backend's objection on the field it is about", async () => {
    actions.publishPost.mockResolvedValue({
      ok: false,
      message: "Some of the post could not be used.",
      fields: { title: "Another post already has a title like this one." },
    });
    show();
    fillNewPost();
    chooseCover();

    fireEvent.click(screen.getByRole("button", { name: "Publish" }));

    expect(
      await screen.findByText(
        "Another post already has a title like this one.",
      ),
    ).toBeInTheDocument();
    expect(router.replace).not.toHaveBeenCalled();
  });
});

describe("PostEditor, drafts on this device", () => {
  it("keeps an unfinished draft here, words only, and names it in the address", () => {
    const replaceState = vi.spyOn(window.history, "replaceState");
    show();
    write("Title", "Half a story");

    fireEvent.click(screen.getByRole("button", { name: "Save as draft" }));

    const [draft] = readDrafts();
    expect(draft).toMatchObject({ title: "Half a story", body: "" });
    expect(replaceState).toHaveBeenLastCalledWith(
      null,
      "",
      `/studio/posts/new?draft=${draft!.id}`,
    );
    expect(screen.getByText("Saved on this device.")).toBeInTheDocument();
    expect(actions.publishPost).not.toHaveBeenCalled();
    replaceState.mockRestore();
  });

  it("says so when the browser's storage is full, and keeps the draft for the visit", () => {
    const setItem = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new DOMException("full", "QuotaExceededError");
      });
    localStorage.clear();
    show();
    write("Title", "Too much to keep");

    fireEvent.click(screen.getByRole("button", { name: "Save as draft" }));

    expect(screen.getByText(/storage is full/)).toBeInTheDocument();
    expect(screen.queryByText("Saved on this device.")).not.toBeInTheDocument();
    const [kept] = readDrafts();
    expect(kept).toMatchObject({ title: "Too much to keep" });

    setItem.mockRestore();
    removeDraft(kept!.id);
  });

  it("will not keep an empty draft", () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: "Save as draft" }));
    expect(screen.getByText("Write something first.")).toBeInTheDocument();
    expect(localStorage.getItem(DRAFTS_KEY)).toBeNull();
  });

  const draft: PostDraft = {
    id: "d1",
    title: "The walk",
    category: "Visits",
    summary: "We walked.",
    body: "All of us.",
    date: "",
    savedAt: "2026-12-01T10:00:00Z",
  };

  it("removes the draft once it is published", async () => {
    localStorage.setItem(DRAFTS_KEY, JSON.stringify([draft]));
    actions.publishPost.mockResolvedValue({
      ok: true,
      message: "Published.",
      slug: "the-walk",
    });
    show({ draft });
    expect(
      screen.getByText("Draft on this device, saved December 1, 2026"),
    ).toBeInTheDocument();
    chooseCover();

    fireEvent.click(screen.getByRole("button", { name: "Publish" }));

    await waitFor(() => expect(readDrafts()).toEqual([]));
  });

  it("keeps the draft when the sample blog stored nothing", async () => {
    localStorage.setItem(DRAFTS_KEY, JSON.stringify([draft]));
    actions.publishPost.mockResolvedValue({
      ok: true,
      message: "This is a sample post, so nothing was stored.",
      slug: null,
    });
    show({ draft });
    chooseCover();

    fireEvent.click(screen.getByRole("button", { name: "Publish" }));

    expect(
      await screen.findByText("This is a sample post, so nothing was stored."),
    ).toBeInTheDocument();
    expect(readDrafts()).toHaveLength(1);
  });
});

describe("PostEditor, a published post", () => {
  it("sends only what changed", async () => {
    actions.savePost.mockResolvedValue({
      ok: true,
      message: "Your changes are on the family blog.",
      slug: "the-long-table",
    });
    show({ post: published });
    write("Summary", "Everybody came, and stayed.");

    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(actions.savePost).toHaveBeenCalled());
    expect(actions.savePost.mock.calls[0]![0]).toBe("sanity-1");
    const form = sentForm(actions.savePost, 1);
    expect([...form.keys()]).toEqual(["summary"]);
    expect(form.get("summary")).toBe("Everybody came, and stayed.");
    expect(
      await screen.findByText("Your changes are on the family blog."),
    ).toBeInTheDocument();
    expect(router.refresh).toHaveBeenCalled();
  });

  it("mends one field of a Studio post that lacks another", async () => {
    actions.savePost.mockResolvedValue({
      ok: true,
      message: "Your changes are on the family blog.",
      slug: "the-long-table",
    });
    show({ post: { ...published, category: "", summary: "" } });
    write("Title", "The longer table");

    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(actions.savePost).toHaveBeenCalled());
    expect([...sentForm(actions.savePost, 1).keys()]).toEqual(["title"]);
  });

  it("still checks the fields that changed", async () => {
    show({ post: published });
    write("Title", " ");

    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(actions.savePost).not.toHaveBeenCalled();
  });

  it("leaves alone a body it cannot keep whole, and says why", () => {
    show({ post: { ...published, bodyLosses: ["a picture", "a text style"] } });
    expect(screen.getByLabelText("The post")).toHaveAttribute("readonly");
    expect(
      screen.getByText(
        /written in Sanity Studio with a picture and a text style/,
      ),
    ).toBeInTheDocument();
  });

  it("has nothing to send when nothing changed", async () => {
    show({ post: published });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Nothing has changed.")).toBeInTheDocument();
    expect(actions.savePost).not.toHaveBeenCalled();
  });

  it("asks before deleting, then deletes by its Sanity id", async () => {
    actions.deletePost.mockResolvedValue({
      ok: true,
      message: "The post was deleted.",
      slug: null,
    });
    show({ post: published });

    fireEvent.click(screen.getByRole("button", { name: "Delete this post" }));
    expect(actions.deletePost).not.toHaveBeenCalled();
    const dialog = screen.getByRole("dialog", { name: "Delete this post?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete it" }));

    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith("/studio/posts"),
    );
    expect(actions.deletePost).toHaveBeenCalledWith("sanity-1");
  });

  it("offers no draft for a published post", () => {
    show({ post: published });
    expect(
      screen.queryByRole("button", { name: "Save as draft" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText("Published, dated November 20, 2026"),
    ).toBeInTheDocument();
  });
});
