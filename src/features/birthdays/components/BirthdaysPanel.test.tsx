import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ToastProvider } from "@/components/ui/Toaster";
import type { UpcomingCelebrant } from "../data";
import { BirthdaysPanel } from "./BirthdaysPanel";

/* The burst is canvas work jsdom cannot do; the flow only needs it called. */
vi.mock("canvas-confetti", () => ({ default: vi.fn() }));

const actions = vi.hoisted(() => ({ sendWish: vi.fn() }));
vi.mock("@/app/actions/wishes", () => actions);

beforeAll(() => {
  window.matchMedia ??= (() => ({ matches: true })) as never;
});

beforeEach(() => {
  actions.sendWish.mockReset();
});

const person = (
  id: string,
  name: string,
  branch: string,
  daysUntil: number,
  extra: Partial<UpcomingCelebrant> = {},
): UpcomingCelebrant => ({
  id,
  name,
  branch,
  month: 2,
  day: 28,
  photo: "",
  daysUntil,
  wished: false,
  self: false,
  ...extra,
});

const upcoming = [
  person("m-07", "Bigwi Claire", "Light", 0),
  person("m-08", "Muheto Eric", "Wihogora", 3),
  person("m-09", "Keza Marie", "Hope", 12),
];

function show(list: UpcomingCelebrant[] | null = upcoming) {
  return render(
    <ToastProvider>
      <BirthdaysPanel upcoming={list} />
    </ToastProvider>,
  );
}

describe("BirthdaysPanel", () => {
  it("names today's celebrant and links to their page", () => {
    show();
    expect(screen.getByText("Birthday today")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Bigwi Claire" })).toHaveAttribute(
      "href",
      "/people/m-07",
    );
    expect(screen.getByText("Light family")).toBeInTheDocument();
  });

  it(
    "sends the wish to the backend, then shows it as sent",
    { timeout: 15_000 },
    async () => {
      actions.sendWish.mockResolvedValue({
        ok: true,
        wish: null,
        message: "Your wish was sent to Bigwi Claire.",
      });
      show();

      fireEvent.click(
        screen.getByRole("button", { name: /send a warm family wish/i }),
      );
      fireEvent.click(screen.getAllByRole("radio")[0]!);
      fireEvent.click(screen.getByRole("button", { name: /^send wish$/i }));

      await waitFor(() =>
        expect(screen.getByRole("status")).toHaveTextContent(
          "Your wish was sent to Bigwi Claire.",
        ),
      );
      expect(actions.sendWish).toHaveBeenCalledWith(
        "m-07",
        expect.stringContaining("Bigwi Claire"),
      );
      expect(
        screen.queryByRole("button", { name: /send a warm family wish/i }),
      ).toBeNull();
      expect(
        screen.getByText("You wished Bigwi Claire a happy birthday"),
      ).toBeInTheDocument();
    },
  );

  it("shows a refusal in the backend's words and offers no second wish", async () => {
    actions.sendWish.mockResolvedValue({
      ok: false,
      alreadyWished: true,
      message: "You already wished this member a happy birthday this year.",
    });
    show();

    fireEvent.click(
      screen.getByRole("button", { name: /send a warm family wish/i }),
    );
    fireEvent.click(screen.getAllByRole("radio")[1]!);
    fireEvent.click(screen.getByRole("button", { name: /^send wish$/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /already wished/i,
    );
    expect(
      screen.getByText("You wished Bigwi Claire a happy birthday"),
    ).toBeInTheDocument();
  });

  it("offers the wish again once the server says it was taken back", async () => {
    actions.sendWish.mockResolvedValue({
      ok: true,
      wish: null,
      message: "Your wish was sent to Bigwi Claire.",
    });
    const panel = (list: UpcomingCelebrant[]) => (
      <ToastProvider>
        <BirthdaysPanel upcoming={list} />
      </ToastProvider>
    );
    const fresh = (wished: boolean) => [
      person("m-07", "Bigwi Claire", "Light", 0, { wished }),
    ];
    const { rerender } = render(panel(fresh(false)));
    fireEvent.click(
      screen.getByRole("button", { name: /send a warm family wish/i }),
    );
    fireEvent.click(screen.getAllByRole("radio")[0]!);
    fireEvent.click(screen.getByRole("button", { name: /^send wish$/i }));
    await screen.findByText("You wished Bigwi Claire a happy birthday");

    rerender(panel(fresh(true)));
    expect(
      screen.getByText("You wished Bigwi Claire a happy birthday"),
    ).toBeInTheDocument();

    rerender(panel(fresh(false)));
    expect(
      screen.getByRole("button", { name: /send a warm family wish/i }),
    ).toBeInTheDocument();
  });

  describe("a dialog closed while its wish is still being sent", () => {
    /* Sends to Claire, closes before the answer, opens the dialog for Eric. */
    const sendThenMoveOn = () => {
      let answer!: (outcome: unknown) => void;
      actions.sendWish.mockReturnValueOnce(
        new Promise((resolve) => {
          answer = resolve;
        }),
      );
      show();
      fireEvent.click(
        screen.getByRole("button", { name: /send a warm family wish/i }),
      );
      fireEvent.click(screen.getAllByRole("radio")[0]!);
      fireEvent.click(screen.getByRole("button", { name: /^send wish$/i }));
      fireEvent.click(screen.getByRole("button", { name: "Close" }));
      fireEvent.click(
        screen.getByRole("button", {
          name: "Send a birthday wish to Muheto Eric",
        }),
      );
      return answer;
    };

    it("says it was sent to the right person, and leaves the new dialog alone", async () => {
      const answer = sendThenMoveOn();
      fireEvent.click(screen.getAllByRole("radio")[0]!);
      expect(screen.getByRole("button", { name: "Send wish" })).toBeEnabled();

      answer({
        ok: true,
        wish: null,
        message: "Your wish was sent to Bigwi Claire.",
      });

      expect(
        await screen.findByText("Your wish was sent to Bigwi Claire."),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("heading", { name: "Send Muheto Eric a wish" }),
      ).toBeInTheDocument();
      expect(
        screen.getByText("You wished Bigwi Claire a happy birthday"),
      ).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Send wish" })).toBeEnabled();
    });

    it("says when it failed, without blaming the new person", async () => {
      const answer = sendThenMoveOn();
      answer({ ok: false, message: "We could not reach the server." });

      expect(
        await screen.findByText(
          "Your wish to Bigwi Claire: We could not reach the server.",
        ),
      ).toBeInTheDocument();
      expect(screen.queryByRole("alert")).toBeNull();
      expect(
        screen.getByRole("button", { name: /send a warm family wish/i }),
      ).toBeInTheDocument();
    });
  });

  it("offers a wish for an upcoming birthday, with when and its branch", () => {
    show();
    expect(
      screen.getByRole("button", {
        name: "Send a birthday wish to Muheto Eric",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("In 3 days")).toBeInTheDocument();
    expect(screen.getByText("Hope")).toBeInTheDocument();
  });

  it("offers nothing for somebody already wished, or for yourself", () => {
    show([
      person("me", "Aganze Rubagumya", "Light", 0, { self: true }),
      person("m-08", "Muheto Eric", "Wihogora", 3, { wished: true }),
    ]);
    expect(screen.getByText("Your birthday")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Read your wishes" }),
    ).toHaveAttribute("href", "/birthdays#received");
    expect(screen.queryByRole("button", { name: /wish/i })).toBeNull();
    expect(screen.getByText("You wished Muheto Eric")).toBeInTheDocument();
  });

  it("says so when nobody's birthday is today", () => {
    show(upcoming.slice(1));
    expect(screen.getByText(/no birthdays today/i)).toBeInTheDocument();
  });

  it("says so when the birthdays could not be loaded", () => {
    show(null);
    expect(screen.getByRole("status")).toHaveTextContent(
      /could not be loaded/i,
    );
  });
});
