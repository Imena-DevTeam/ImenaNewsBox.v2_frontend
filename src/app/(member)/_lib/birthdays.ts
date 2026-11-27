import { cache } from "react";
import {
  celebrantFrom,
  celebrantsFrom,
  upcomingFrom,
  type Celebrant,
  type UpcomingCelebrant,
} from "@/features/birthdays/data";
import { wishFromRead } from "@/features/birthdays/wire";
import { FAMILY_REGISTER, branchName } from "@/features/members/data";
import { personFromPublic } from "@/features/members/wire";
import { apiAuth } from "@/lib/api-auth";
import { authMode } from "@/lib/auth-mode";
import { wishesService } from "@/services/wishes.service";
import type { MyWishes, Wish } from "@/types/wish";
import { loadMyAccount } from "./my-account";
import { loadPeople } from "./people";

/**
 * Birthdays and wishes, composed at the route layer because they join the
 * directory and the birthdays feature. **Server-only.**
 */

/** The first page of each list. A year of birthdays is a few dozen wishes. */
const WISHES_PAGE = 50;

/** Whose birthday is their own: the signed-in account, or in fixture mode
    the sample register's row the session stands for. */
async function selfId(): Promise<string | null> {
  return (await loadMyAccount())?.id ?? null;
}

/**
 * Every birthday the directory can place, for the page's months. Null when
 * the backend cannot be asked, so the page says so rather than showing an
 * empty year.
 */
export const loadCelebrants = cache(async (): Promise<Celebrant[] | null> => {
  try {
    return celebrantsFrom(await loadPeople(), branchName);
  } catch {
    return null;
  }
});

/**
 * Today and the next thirty days, soonest first, and whether the signed-in
 * person has wished each one (`GET /wishes/upcoming-birthdays`). Null when
 * the backend cannot be asked.
 */
export const loadUpcoming = cache(
  async (): Promise<UpcomingCelebrant[] | null> => {
    const mode = authMode();
    if (mode === "off") return [];
    const self = await selfId();

    if (mode === "fixture") {
      const celebrants = await loadCelebrants();
      return celebrants ? upcomingFrom(celebrants, new Date(), self) : null;
    }

    try {
      const items = await wishesService.upcomingBirthdays(await apiAuth());
      return items.flatMap((item) => {
        const person = personFromPublic(item.member);
        /* The date it falls on this time, which for a 29 February birthday
           is the 28th in most years. */
        const [, month, day] = item.falls_on.split("-").map(Number);
        const celebrant = celebrantFrom(
          { ...person, birthday: { month: month!, day: day! } },
          branchName,
        );
        if (!celebrant) return [];
        return [
          {
            ...celebrant,
            daysUntil: item.days_until,
            wished: item.wished,
            self: person.id === self,
          },
        ];
      });
    } catch {
      return null;
    }
  },
);

function sampleWishes(self: string | null): Wish[] {
  const me = FAMILY_REGISTER.find((row) => row.id === self);
  if (!me) return [];
  const senders = FAMILY_REGISTER.filter(
    (row) => row.id !== self && row.status === "active",
  ).slice(0, 2);
  const messages = [
    "Isabukuru nziza! May this year bring you joy and peace.",
    "Happy birthday from all of us. We are proud of you.",
  ];
  return senders.map((sender, index) => ({
    id: `sample-wish-${index + 1}`,
    from: { id: sender.id, name: sender.fullName, photo: sender.photo },
    to: { id: me.id, name: me.fullName, photo: me.photo },
    year: new Date().getUTCFullYear(),
    message: messages[index]!,
    sentAt: new Date(Date.UTC(2026, 0, 10 - index)).toISOString(),
    edited: false,
  }));
}

/**
 * The wishes the signed-in person received and sent, newest first. Null
 * when the backend cannot be asked.
 */
export const loadMyWishes = cache(async (): Promise<MyWishes | null> => {
  const mode = authMode();
  if (mode === "off") return null;
  if (mode === "fixture") {
    const received = sampleWishes(await selfId());
    return {
      received,
      receivedTotal: received.length,
      sent: [],
      sentTotal: 0,
    };
  }

  try {
    const auth = await apiAuth();
    const query = { page: 1, limit: WISHES_PAGE };
    const [received, sent] = await Promise.all([
      wishesService.received(query, auth),
      wishesService.sent(query, auth),
    ]);
    return {
      received: received.items.map(wishFromRead),
      receivedTotal: received.total,
      sent: sent.items.map(wishFromRead),
      sentTotal: sent.total,
    };
  } catch {
    return null;
  }
});
