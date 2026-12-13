import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import { GoogleSignIn } from "./GoogleSignIn";

const replace = vi.fn();
let params = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => params,
}));

/* Google's script, loaded at once or not at all. */
let scriptFails = false;
vi.mock("next/script", async () => {
  const { useEffect } = await import("react");
  return {
    default: function Script({
      onReady,
      onError,
    }: {
      onReady?: () => void;
      onError?: () => void;
    }) {
      useEffect(() => {
        if (scriptFails) onError?.();
        else onReady?.();
      }, [onReady, onError]);
      return null;
    },
  };
});

const signInWithGoogle = vi.fn();
vi.mock("@/app/actions/session", () => ({
  signInWithGoogle: (credential: string, password?: string) =>
    signInWithGoogle(credential, password),
}));

/* Google's button: what it was asked to draw, and a way to answer as
   Google does once somebody has chosen an account. */
let answer: (credential: string) => void = () => {};
const renderButton = vi.fn();
beforeEach(() => {
  scriptFails = false;
  params = new URLSearchParams();
  replace.mockClear();
  renderButton.mockClear();
  signInWithGoogle.mockReset();
  signInWithGoogle.mockResolvedValue({ ok: true, role: "member" });
  window.google = {
    accounts: {
      id: {
        initialize: (config) => {
          answer = (credential) => config.callback({ credential });
        },
        renderButton,
      },
    },
  };
});
afterEach(() => {
  delete window.google;
});

const TOKEN = "header.payload.signature";

describe("GoogleSignIn", () => {
  it("offers the design's button, disabled, with no client ID", () => {
    render(<GoogleSignIn clientId={null} />);
    expect(
      screen.getByRole("button", { name: "Continue with Google" }),
    ).toBeDisabled();
    expect(
      screen.getByText(/Google sign-in is not connected yet/),
    ).toBeInTheDocument();
    expect(renderButton).not.toHaveBeenCalled();
  });

  it("says so when Google's script cannot load", () => {
    scriptFails = true;
    render(<GoogleSignIn clientId="client-1" />);
    expect(screen.getByText(/could not load/)).toBeInTheDocument();
  });

  it("has Google draw its own button, as the design's outline one", () => {
    render(<GoogleSignIn clientId="client-1" />);
    expect(renderButton).toHaveBeenCalledWith(
      expect.any(HTMLElement),
      expect.objectContaining({ theme: "outline", text: "continue_with" }),
    );
  });

  it("signs a member in with Google's token and carries on", async () => {
    params = new URLSearchParams({ next: "/gallery" });
    render(<GoogleSignIn clientId="client-1" />);
    await act(async () => {
      answer(TOKEN);
    });

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/gallery"));
    expect(signInWithGoogle).toHaveBeenCalledWith(TOKEN, undefined);
  });

  it("never carries on to another site", async () => {
    params = new URLSearchParams({ next: "/\t/evil.example" });
    render(<GoogleSignIn clientId="client-1" />);
    await act(async () => {
      answer(TOKEN);
    });
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/dashboard"));
  });

  it("asks an administrator for their password first", async () => {
    const missing = vi.fn();
    render(
      <GoogleSignIn
        clientId="client-1"
        password={() => ""}
        onPasswordMissing={missing}
      />,
    );
    await act(async () => {
      answer(TOKEN);
    });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter your password first",
    );
    expect(missing).toHaveBeenCalled();
    expect(signInWithGoogle).not.toHaveBeenCalled();
  });

  it("sends an administrator's password with the token", async () => {
    render(<GoogleSignIn clientId="client-1" password={() => "s3cret"} />);
    await act(async () => {
      answer(TOKEN);
    });
    await waitFor(() =>
      expect(signInWithGoogle).toHaveBeenCalledWith(TOKEN, "s3cret"),
    );
  });

  it("shows the refusal, and stays", async () => {
    signInWithGoogle.mockResolvedValue({
      ok: false,
      message: "No one in the family uses that Google account's address.",
    });
    render(<GoogleSignIn clientId="client-1" />);
    await act(async () => {
      answer(TOKEN);
    });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No one in the family uses",
    );
    expect(replace).not.toHaveBeenCalled();
  });
});
