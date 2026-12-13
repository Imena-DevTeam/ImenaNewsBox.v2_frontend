import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { sampleUpdates, type FamilyUpdates } from "@/lib/notifications";
import { NotificationBell } from "./NotificationBell";
import { UpdatesProvider } from "./Updates";

const markUpdatesSeen = vi.fn(async () => ({ ok: true }));
const refreshUpdates = vi.fn();
vi.mock("@/app/actions/notifications", () => ({
  markUpdatesSeen: () => markUpdatesSeen(),
  refreshUpdates: () => refreshUpdates(),
}));

afterEach(() => {
  markUpdatesSeen.mockClear();
  refreshUpdates.mockReset();
  vi.restoreAllMocks();
});

function show(updates: FamilyUpdates | null = sampleUpdates()) {
  render(
    <UpdatesProvider updates={updates}>
      <NotificationBell />
    </UpdatesProvider>,
  );
}

const bell = () => screen.getByRole("button", { name: /^Family updates/ });

describe("NotificationBell", () => {
  it("counts the new updates on the bell", () => {
    show();
    expect(
      screen.getByRole("button", { name: "Family updates, 2 unread" }),
    ).toBeInTheDocument();
  });

  it("marks everything read when opened, and shows which were new this once", () => {
    show();

    fireEvent.click(bell());

    expect(markUpdatesSeen).toHaveBeenCalledTimes(1);
    expect(bell()).toHaveAccessibleName("Family updates, all read");
    expect(screen.getAllByText("New")).toHaveLength(2);
  });

  it("does not tell the server again when nothing is new", () => {
    show({ ...sampleUpdates(), unread: 0 });
    fireEvent.click(bell());
    expect(markUpdatesSeen).not.toHaveBeenCalled();
    expect(screen.queryByText("New")).toBeNull();
  });

  it("lists the coming birthdays apart, and every update as a link", () => {
    const updates = sampleUpdates();
    show(updates);
    fireEvent.click(bell());

    const coming = within(screen.getByRole("region", { name: "Coming up" }));
    expect(coming.getByRole("link", { name: /birthday/ })).toHaveAttribute(
      "href",
      "/birthdays",
    );
    for (const item of updates.items) {
      expect(
        screen.getByRole("link", { name: new RegExp(item.title) }),
      ).toHaveAttribute("href", item.href);
    }
    expect(screen.getByText(/Sample updates/)).toBeInTheDocument();
  });

  it("says when the updates could not be loaded", () => {
    show(null);
    fireEvent.click(bell());
    expect(screen.getByText(/could not be loaded/)).toBeInTheDocument();
  });
});

describe("the updates, kept current", () => {
  const backToTheTab = async () => {
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
  };

  it("asks again when the reader comes back after a while, not straight away", async () => {
    const start = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(start);
    refreshUpdates.mockResolvedValue({
      ok: true,
      updates: { ...sampleUpdates(), unread: 5 },
    });
    show({ ...sampleUpdates(), unread: 0 });

    clock.mockReturnValue(start + 60_000);
    await backToTheTab();
    expect(refreshUpdates).not.toHaveBeenCalled();

    clock.mockReturnValue(start + 6 * 60_000);
    await backToTheTab();
    expect(refreshUpdates).toHaveBeenCalledTimes(1);
    expect(bell()).toHaveAccessibleName("Family updates, 5 unread");
  });
});
