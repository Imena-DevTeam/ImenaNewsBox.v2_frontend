"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Calendar, Check, Heart, Send } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { PersonAvatar } from "@/components/ui/PersonAvatar";
import { ROUTES } from "@/constants/routes";
import { cn } from "@/lib/cn";
import {
  shortMonth,
  todayAndNext,
  whenLabel,
  type UpcomingCelebrant,
} from "../data";
import { WishDialog, type WishTarget } from "./WishDialog";

/* Each branch keeps the colour it has everywhere else on the site. */
const BRANCH_CHIP: Record<string, string> = {
  wihogora: "bg-wihogora-tint text-wihogora-ink",
  light: "bg-light-tint text-light-ink",
  hope: "bg-hope-tint text-hope-ink",
};

function branchChip(branch: string) {
  return BRANCH_CHIP[branch.toLowerCase()] ?? "bg-member-tint text-member-ink";
}

/** One date, drawn the same way for today and for the days to come. */
export function DateTile({
  month,
  day,
  strong = false,
}: {
  month: number;
  day: number;
  strong?: boolean;
}) {
  return (
    <span
      className={cn(
        "flex w-12 shrink-0 flex-col items-center rounded-md py-1.5",
        strong ? "bg-brand text-surface" : "bg-member-tint text-member-ink",
      )}
    >
      <span className="text-caption-sm uppercase">{shortMonth(month)}</span>
      <span className="text-body leading-none font-bold">{day}</span>
    </span>
  );
}

/**
 * Who has been wished: the backend's answer, plus whoever was wished from
 * this page since that answer arrived.
 *
 * A mark lasts only as long as the list it was made on. The next list is
 * newer and already counts the wish, so it decides alone: otherwise somebody
 * whose wish was taken back would stay marked until the page was reloaded.
 * Fixture mode stores nothing and sends no new list, so there marks stay.
 */
export function useWished(upcoming: UpcomingCelebrant[] | null) {
  const [marks, setMarks] = useState<{
    list: UpcomingCelebrant[] | null;
    ids: ReadonlySet<string>;
  }>({ list: upcoming, ids: new Set() });

  const wished = (person: UpcomingCelebrant) =>
    person.wished || (marks.list === upcoming && marks.ids.has(person.id));
  const markWished = (id: string) =>
    setMarks((was) => ({
      list: upcoming,
      ids: new Set(was.list === upcoming ? was.ids : []).add(id),
    }));
  return { wished, markWished };
}

/**
 * The heart beside a name: a button while a wish can be sent, a filled mark
 * once it has been, and nothing on your own birthday.
 */
export function WishButton({
  person,
  wished,
  onWish,
}: {
  person: UpcomingCelebrant;
  wished: boolean;
  onWish: () => void;
}) {
  if (person.self) return null;
  if (wished) {
    return (
      <span className="grid size-10 shrink-0 place-items-center">
        <Heart
          aria-hidden
          className="fill-member-heart text-member-heart size-4"
        />
        <span className="sr-only">{` You wished ${person.name}`}</span>
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={onWish}
      aria-label={`Send a birthday wish to ${person.name}`}
      className="text-brand hover:bg-member-tint grid size-10 shrink-0 place-items-center rounded-full transition-colors"
    >
      <Heart aria-hidden className="size-4" />
    </button>
  );
}

/**
 * Today's birthday, drawn the same way on the dashboard and the birthdays
 * page: one wish per person per birthday, so somebody already wished shows
 * it instead of offering another, and your own birthday points at the
 * wishes you received.
 */
export function TodayAction({
  person,
  wished,
  onWish,
  className,
}: {
  person: UpcomingCelebrant;
  wished: boolean;
  onWish: () => void;
  className?: string;
}) {
  if (person.self) {
    return (
      <ButtonLink
        href={`${ROUTES.BIRTHDAYS}#received`}
        variant="outline"
        className={className}
      >
        Read your wishes
      </ButtonLink>
    );
  }
  if (wished) {
    return (
      <p
        className={cn(
          "text-body-sm text-muted flex items-center justify-center gap-2",
          className,
        )}
      >
        <Check aria-hidden className="text-brand size-4 shrink-0" />
        You wished {person.name} a happy birthday
      </p>
    );
  }
  return (
    <Button onClick={onWish} className={className}>
      <Send aria-hidden className="size-4" />
      Send a warm family wish
    </Button>
  );
}

/**
 * The celebration board of the dashboard: whoever's birthday it is today,
 * then the next few in the coming thirty days. Every name opens the
 * person's own page.
 */
export function BirthdaysPanel({
  upcoming,
  className,
}: {
  /** Null when the backend could not be asked. */
  upcoming: UpcomingCelebrant[] | null;
  className?: string;
}) {
  const [target, setTarget] = useState<WishTarget | null>(null);
  const { wished, markWished } = useWished(upcoming);
  const { today, next } = todayAndNext(upcoming ?? []);

  const wish = (person: UpcomingCelebrant) =>
    setTarget({ id: person.id, name: person.name, subfamily: person.branch });

  return (
    <aside
      aria-labelledby="family-birthdays"
      className={cn(
        "border-member-border bg-surface shadow-member rounded-lg border p-6",
        className,
      )}
    >
      <div className="flex items-center gap-3">
        <span className="bg-member-tint text-brand grid size-9 shrink-0 place-items-center rounded-md">
          <Calendar aria-hidden className="size-5" />
        </span>
        <h2
          id="family-birthdays"
          className="text-h4-m md:text-h4 text-member-ink"
        >
          Family birthdays
        </h2>
      </div>

      {upcoming === null ? (
        <p role="status" className="text-body-sm text-muted mt-6">
          The birthdays could not be loaded just now. Try again in a moment.
        </p>
      ) : (
        <>
          <section aria-label="Today's birthdays" className="mt-6 space-y-5">
            {today.length === 0 ? (
              <p className="text-body-sm text-muted">
                No birthdays today.
                {next.length > 0 ? " The next ones are below." : ""}
              </p>
            ) : (
              today.map((person) => (
                <div key={person.id}>
                  <div className="flex items-center gap-4">
                    <PersonAvatar
                      name={person.name}
                      photo={person.photo}
                      sizes="4.5rem"
                      className="text-h4 size-18 rounded-md"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-caption text-brand font-semibold">
                        {person.self ? "Your birthday" : "Birthday today"}
                      </p>
                      <Link
                        href={`${ROUTES.PEOPLE}/${person.id}`}
                        className="text-h4-m text-member-ink block truncate hover:underline"
                      >
                        {person.name}
                      </Link>
                      <p className="text-body-sm text-muted">
                        {person.branch} family
                      </p>
                    </div>
                    <DateTile month={person.month} day={person.day} strong />
                  </div>
                  <TodayAction
                    person={person}
                    wished={wished(person)}
                    onWish={() => wish(person)}
                    className="mt-4 w-full"
                  />
                </div>
              ))
            )}
          </section>

          <h3 className="text-ui text-member-ink border-member-border mt-6 border-t pt-6">
            Upcoming birthdays
          </h3>

          {next.length === 0 ? (
            <p className="text-body-sm text-muted mt-3">
              No birthdays in the next 30 days.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {next.map((person) => (
                <li
                  key={person.id}
                  className="border-member-border flex items-center gap-3 rounded-md border p-3"
                >
                  <DateTile month={person.month} day={person.day} />
                  <PersonAvatar
                    name={person.name}
                    photo={person.photo}
                    sizes="2.5rem"
                    className="text-caption size-10"
                  />
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`${ROUTES.PEOPLE}/${person.id}`}
                      className="text-body-sm text-member-ink block truncate font-semibold hover:underline"
                    >
                      {person.name}
                    </Link>
                    <p className="mt-0.5 flex flex-wrap items-center gap-2">
                      <span className="text-caption-sm text-muted">
                        {whenLabel(person.daysUntil)}
                      </span>
                      <span
                        className={cn(
                          "text-caption-sm rounded-pill px-2 py-0.5",
                          branchChip(person.branch),
                        )}
                      >
                        {person.branch}
                      </span>
                    </p>
                  </div>
                  <WishButton
                    person={person}
                    wished={wished(person)}
                    onWish={() => wish(person)}
                  />
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <Link
        href={ROUTES.BIRTHDAYS}
        className="text-body-sm text-brand hover:text-brand-hover mt-5 inline-flex items-center gap-1.5 font-semibold"
      >
        View all birthdays
        <ArrowRight aria-hidden className="size-4" />
      </Link>

      <WishDialog
        target={target}
        onClose={() => setTarget(null)}
        onSent={(sentTo) => markWished(sentTo.id)}
      />
    </aside>
  );
}
