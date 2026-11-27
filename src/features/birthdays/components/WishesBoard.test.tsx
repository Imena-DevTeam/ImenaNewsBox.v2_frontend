import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { ToastProvider } from "@/components/ui/Toaster";
import type { MyWishes, Wish } from "@/types/wish";
import { WishesBoard } from "./WishesBoard";

const actions = vi.hoisted(() => ({
  updateWish: vi.fn(),
  deleteWish: vi.fn(),
}));
vi.mock("@/app/actions/wishes", () => actions);

beforeEach(() => {
  actions.updateWish.mockReset();
  actions.deleteWish.mockReset();
});

const me = { id: "me", name: "Aganze Rubagumya", photo: "" };
const keza = { id: "m-09", name: "Keza Marie", photo: "" };
const eric = { id: "m-08", name: "Muheto Eric", photo: "" };

const wish = (id: string, from: Wish["from"], to: Wish["to"]): Wish => ({
  id,
  from,
  to,
  year: 2026,
  message: `Wish ${id}`,
  sentAt: "2026-03-28T08:00:00Z",
  edited: false,
});

const wishes: MyWishes = {
  received: [wish("r1", keza, me)],
  receivedTotal: 1,
  sent: [wish("s1", me, eric)],
  sentTotal: 3,
};

function show(given: MyWishes | null = wishes) {
  return render(
    <ToastProvider>
      <WishesBoard wishes={given} />
    </ToastProvider>,
  );
}

const section = (name: string) => screen.getByRole("region", { name });

describe("WishesBoard", () => {
  it("lists what you received and what you sent, and says when there is more", () => {
    show();
    const received = section("Wishes for you");
    expect(within(received).getByText("Wish r1")).toBeInTheDocument();
    expect(
      within(received).getByRole("link", { name: "Keza Marie" }),
    ).toHaveAttribute("href", "/people/m-09");
    expect(within(received).queryByRole("button")).toBeNull();

    const sent = section("Wishes you sent");
    expect(within(sent).getByText("Wish s1")).toBeInTheDocument();
    expect(within(sent).getByText("The newest 1 of 3")).toBeInTheDocument();
  });

  it("changes a sent wish's words in place", async () => {
    actions.updateWish.mockResolvedValue({
      ok: true,
      wish: null,
      message: "Your wish was changed.",
    });
    show();

    fireEvent.click(
      screen.getByRole("button", { name: "Edit your wish to Muheto Eric" }),
    );
    fireEvent.change(screen.getByLabelText("Your wish to Muheto Eric"), {
      target: { value: "Happy birthday, Eric" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(screen.getByText("Happy birthday, Eric")).toBeInTheDocument(),
    );
    expect(actions.updateWish).toHaveBeenCalledWith(
      "s1",
      "Happy birthday, Eric",
    );
    expect(screen.getByText(/edited/)).toBeInTheDocument();
  });

  it("keeps the editor open with the refusal when a change is refused", async () => {
    actions.updateWish.mockResolvedValue({
      ok: false,
      message: "That wish is no longer there.",
    });
    show();
    fireEvent.click(
      screen.getByRole("button", { name: "Edit your wish to Muheto Eric" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That wish is no longer there.",
    );
    expect(screen.getByLabelText("Your wish to Muheto Eric")).toBeVisible();
  });

  it("takes a wish back after asking", async () => {
    actions.deleteWish.mockResolvedValue({
      ok: true,
      wish: null,
      message: "Your wish was taken back.",
    });
    show();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Take back your wish to Muheto Eric",
      }),
    );
    expect(actions.deleteWish).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Take it back" }));

    await waitFor(() => expect(screen.queryByText("Wish s1")).toBeNull());
    expect(actions.deleteWish).toHaveBeenCalledWith("s1");
  });

  it("says so when there are none, and when they could not be loaded", () => {
    const { unmount } = show({
      received: [],
      receivedTotal: 0,
      sent: [],
      sentTotal: 0,
    });
    expect(screen.getByText(/nobody has sent you a wish yet/i)).toBeVisible();
    expect(screen.getByText(/you have not sent a wish yet/i)).toBeVisible();
    unmount();

    show(null);
    expect(screen.getByRole("status")).toHaveTextContent(
      /could not be loaded/i,
    );
  });
});
