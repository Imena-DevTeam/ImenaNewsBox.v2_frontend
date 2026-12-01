import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ToastProvider } from "@/components/ui/Toaster";
import type { UpcomingCelebrant } from "../data";
import { FamilyCelebrationsCalendar } from "./FamilyCelebrationsCalendar";

vi.mock("canvas-confetti", () => ({ default: vi.fn() }));

const actions = vi.hoisted(() => ({ sendWish: vi.fn() }));
vi.mock("@/app/actions/wishes", () => actions);

beforeEach(() => {
  actions.sendWish.mockReset();
  window.matchMedia ??= (() => ({ matches: true })) as never;
});

const eric = (wished: boolean): UpcomingCelebrant => ({
  id: "m-08",
  name: "Muheto Eric",
  branch: "Wihogora",
  month: 2,
  day: 28,
  photo: "",
  daysUntil: 3,
  wished,
  self: false,
});

const page = (wished: boolean) => (
  <ToastProvider>
    <FamilyCelebrationsCalendar
      celebrants={[eric(false)]}
      upcoming={[eric(wished)]}
      initialMonth={2}
    />
  </ToastProvider>
);

const heart = () =>
  screen.queryByRole("button", { name: "Send a birthday wish to Muheto Eric" });

describe("FamilyCelebrationsCalendar", () => {
  it("offers the heart again once a wish is taken back on the same page", async () => {
    actions.sendWish.mockResolvedValue({
      ok: true,
      wish: null,
      message: "Your wish was sent to Muheto Eric.",
    });
    const { rerender } = render(page(false));
    fireEvent.click(heart()!);
    fireEvent.click(screen.getAllByRole("radio")[0]!);
    fireEvent.click(screen.getByRole("button", { name: "Send wish" }));
    await waitFor(() => expect(heart()).toBeNull());

    rerender(page(true));
    expect(heart()).toBeNull();

    rerender(page(false));
    expect(heart()).toBeInTheDocument();
  });

  it("keeps a wish marked while the server has not answered again", async () => {
    actions.sendWish.mockResolvedValue({
      ok: false,
      alreadyWished: true,
      message: "You already wished this member a happy birthday this year.",
    });
    render(page(false));
    fireEvent.click(heart()!);
    fireEvent.click(screen.getAllByRole("radio")[0]!);
    fireEvent.click(screen.getByRole("button", { name: "Send wish" }));
    await screen.findByRole("alert");
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(screen.getByRole("button", { name: /^April/ }));
    fireEvent.click(screen.getByRole("button", { name: /^March/ }));
    expect(heart()).toBeNull();
  });
});
