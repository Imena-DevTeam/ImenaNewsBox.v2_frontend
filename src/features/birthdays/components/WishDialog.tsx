"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, Heart, PartyPopper, X } from "lucide-react";
import { sendWish } from "@/app/actions/wishes";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toaster";
import { cn } from "@/lib/cn";
import { WISH_MAX_LENGTH } from "../schemas";
import { reach } from "@/lib/reach";

/** The family's own palette, read from the tokens so the burst matches. */
const CONFETTI_TOKENS = [
  "--color-brand",
  "--color-member-active",
  "--color-member-heart",
  "--color-celebration-gold",
  "--color-surface",
];

function confettiColours(): string[] {
  const style = getComputedStyle(document.documentElement);
  return CONFETTI_TOKENS.map((token) =>
    style.getPropertyValue(token).trim(),
  ).filter(Boolean);
}

export interface WishTarget {
  id: string;
  name: string;
  subfamily: string;
}

const presets = (target: WishTarget) => [
  `Isabukuru nziza, ${target.name}! May this year bring you joy and peace.`,
  `Happy birthday from all of us in the ${target.subfamily} family!`,
  `Another year of laughter and light — we are proud of you, ${target.name}.`,
  `May God bless you with many more years among us. Isabukuru nziza!`,
];

/**
 * Sending a birthday wish without leaving the page: pick one of the
 * family's prepared wishes or write your own, then send — and the page
 * answers with a burst of confetti in the family's colours.
 *
 * The wish goes to the backend (`POST /wishes`), which allows one per
 * person per birthday. A refusal is shown in its own words; one that says
 * they were already wished still counts as sent, so the page can mark it.
 * Closing the dialog does not stop a wish on its way, so its answer is a
 * toast instead, and never shows in a dialog opened for somebody else.
 * Confetti is skipped for anyone who asked for reduced motion.
 */
export function WishDialog({
  target,
  onClose,
  onSent,
}: {
  target: WishTarget | null;
  onClose: () => void;
  onSent: (target: WishTarget) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [choice, setChoice] = useState<number | "own" | null>(null);
  const [own, setOwn] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const groupName = useId();
  const toast = useToast();
  /* Which opening of the dialog this is, so an answer knows whether the
     one it was asked from is still on screen. */
  const opening = useRef(0);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    opening.current += 1;
    if (target && !element.open) {
      setChoice(null);
      setOwn("");
      setSent(null);
      setRefused(null);
      setSending(false);
      element.showModal();
    }
    if (!target && element.open) element.close();
  }, [target]);

  if (!target) return <dialog ref={dialog} className="hidden" />;

  const options = presets(target);
  const message =
    choice === "own"
      ? own.trim()
      : choice === null
        ? ""
        : (options[choice] ?? "");

  const send = async () => {
    if (!message || sending) return;
    setSending(true);
    setRefused(null);
    const asked = opening.current;
    const outcome = await reach(sendWish(target.id, message));
    if (opening.current !== asked) {
      if (outcome.ok || outcome.alreadyWished) onSent(target);
      toast({
        message: outcome.ok
          ? outcome.message
          : `Your wish to ${target.name}: ${outcome.message}`,
      });
      return;
    }
    setSending(false);
    if (!outcome.ok) {
      setRefused(outcome.message);
      if (outcome.alreadyWished) onSent(target);
      return;
    }
    onSent(target);
    setSent(outcome.message);

    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      /* Fetched when the first wish is sent, not with the page: most visits
         to the birthdays page send nothing. */
      const { default: confetti } = await import("canvas-confetti");
      const burst = (x: number, angle: number) =>
        confetti({
          particleCount: 90,
          spread: 70,
          angle,
          startVelocity: 55,
          origin: { x, y: 0.7 },
          colors: confettiColours(),
          zIndex: 2147483647,
        });
      burst(0.2, 60);
      burst(0.8, 120);
    }
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby="wish-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) dialog.current?.close();
      }}
      className={cn(
        "m-auto w-[min(100vw-2rem,32rem)] max-w-none rounded-lg bg-transparent p-0",
        "backdrop:bg-member-ink/40 backdrop:backdrop-blur-sm",
        "open:animate-dialog-pop motion-reduce:animate-none",
      )}
    >
      <div className="bg-surface overflow-hidden rounded-lg shadow-2xl">
        <header className="bg-member-night text-surface relative px-6 pt-6 pb-5">
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            aria-label="Close"
            className="hover:bg-surface/15 focus-visible:outline-surface absolute top-4 right-4 grid size-10 place-items-center rounded-full"
          >
            <X aria-hidden className="size-5" />
          </button>
          <PartyPopper aria-hidden className="text-celebration-gold size-8" />
          <h2 id="wish-title" className="text-h3-m mt-3">
            {sent
              ? `Wish sent to ${target.name}`
              : `Send ${target.name} a wish`}
          </h2>
          <p className="text-body-sm text-surface/75 mt-1">
            {target.subfamily} family
          </p>
        </header>

        {sent ? (
          <div className="px-6 py-6">
            <p className="bg-member-tint text-member-ink text-body-sm rounded-lg p-4 italic">
              &ldquo;{message}&rdquo;
            </p>
            <p className="text-body-sm text-muted mt-4 flex gap-2">
              <Check
                aria-hidden
                className="text-brand mt-0.5 size-4 shrink-0"
              />
              <span role="status">{sent}</span>
            </p>
            <Button
              variant="brand"
              className="mt-6 w-full"
              onClick={() => dialog.current?.close()}
            >
              Done
            </Button>
          </div>
        ) : (
          <form
            className="px-6 py-6"
            onSubmit={(event) => {
              event.preventDefault();
              void send();
            }}
          >
            <fieldset>
              <legend className="text-body-sm text-member-ink font-semibold">
                Choose a family wish
              </legend>
              <div className="mt-3 space-y-2">
                {options.map((text, optionIndex) => (
                  <label
                    key={text}
                    className={cn(
                      "flex cursor-pointer gap-3 rounded-lg border p-3.5 transition-colors",
                      choice === optionIndex
                        ? "border-brand bg-member-tint"
                        : "border-member-border hover:bg-member-panel",
                    )}
                  >
                    <input
                      type="radio"
                      name={groupName}
                      checked={choice === optionIndex}
                      onChange={() => setChoice(optionIndex)}
                      className="accent-brand mt-1"
                    />
                    <span className="text-body-sm text-member-ink">{text}</span>
                  </label>
                ))}

                <label
                  className={cn(
                    "flex cursor-pointer gap-3 rounded-lg border p-3.5 transition-colors",
                    choice === "own"
                      ? "border-brand bg-member-tint"
                      : "border-member-border hover:bg-member-panel",
                  )}
                >
                  <input
                    type="radio"
                    name={groupName}
                    checked={choice === "own"}
                    onChange={() => setChoice("own")}
                    className="accent-brand mt-1"
                  />
                  <span className="text-body-sm text-member-ink">
                    Write your own
                  </span>
                </label>
              </div>
            </fieldset>

            {choice === "own" ? (
              <div className="mt-3">
                <label htmlFor="own-wish" className="sr-only">
                  Your message to {target.name}
                </label>
                <textarea
                  autoComplete="off"
                  id="own-wish"
                  autoFocus
                  rows={3}
                  maxLength={WISH_MAX_LENGTH}
                  value={own}
                  onChange={(event) => setOwn(event.target.value)}
                  placeholder={`Write something for ${target.name}…`}
                  className="border-member-border text-body-sm focus-visible:outline-brand w-full resize-none rounded-lg border p-3.5"
                />
                <p className="text-caption-sm text-muted mt-1 text-right tabular-nums">
                  {own.length} / {WISH_MAX_LENGTH}
                </p>
              </div>
            ) : null}

            {refused ? (
              <p role="alert" className="text-body-sm text-danger mt-4">
                {refused}
              </p>
            ) : null}

            <Button
              type="submit"
              variant="brand"
              className="mt-6 w-full"
              disabled={!message || sending}
            >
              <Heart aria-hidden className="size-4" />
              {sending ? "Sending…" : "Send wish"}
            </Button>
          </form>
        )}
      </div>
    </dialog>
  );
}
