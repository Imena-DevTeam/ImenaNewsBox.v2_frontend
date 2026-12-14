import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { openSearch, type Command } from "@/components/ui/CommandPalette";
import { SearchPalette } from "./SearchPalette";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const loadSearchCommands = vi.fn();
vi.mock("@/app/actions/search", () => ({
  loadSearchCommands: () => loadSearchCommands(),
}));

afterEach(() => loadSearchCommands.mockReset());

const PAGES: Command[] = [
  { id: "page-gallery", label: "Gallery", group: "Pages", href: "/gallery" },
];
const PERSON: Command = {
  id: "person-u1",
  label: "Rwema Jean",
  group: "People",
  href: "/people/u1",
};

function type(text: string) {
  fireEvent.change(screen.getByRole("combobox"), { target: { value: text } });
}

async function open() {
  await act(async () => openSearch());
}

describe("SearchPalette", () => {
  it("asks for the family's people, stories and albums only when first opened", async () => {
    loadSearchCommands.mockResolvedValue({ ok: true, commands: [PERSON] });
    render(<SearchPalette pages={PAGES} />);
    expect(loadSearchCommands).not.toHaveBeenCalled();

    await open();
    type("Rwema");

    expect(await screen.findByText("Rwema Jean")).toBeInTheDocument();
    expect(loadSearchCommands).toHaveBeenCalledTimes(1);
  });

  it("does not ask again once it has them", async () => {
    loadSearchCommands.mockResolvedValue({ ok: true, commands: [PERSON] });
    render(<SearchPalette pages={PAGES} />);

    await open();
    await screen.findByRole("option", { name: /Gallery/ });
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    await open();

    expect(loadSearchCommands).toHaveBeenCalledTimes(1);
  });

  it("still offers the pages when the family could not be asked, and asks again next time", async () => {
    loadSearchCommands
      .mockResolvedValueOnce({
        ok: false,
        message: "Log in to search the family.",
      })
      .mockResolvedValueOnce({ ok: true, commands: [PERSON] });
    render(<SearchPalette pages={PAGES} />);

    await open();
    type("Gall");
    expect(await screen.findByText("Gallery")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    await open();
    expect(loadSearchCommands).toHaveBeenCalledTimes(2);
  });
});
