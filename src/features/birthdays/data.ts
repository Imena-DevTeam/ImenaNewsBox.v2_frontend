/**
 * Birthdays, built from the people the route hands in.
 *
 * This feature does not import the register or the directory itself (a
 * feature never imports another); the route hands it people and it works
 * out who celebrates when. Only the day and the month are used: a
 * relative's age is theirs to share, and the backend never sends the year.
 */

export interface Celebrant {
  /** The person's id, so a name can open their own page. */
  id: string;
  name: string;
  /** The branch's display name: Wihogora, Light, Hope. */
  branch: string;
  /** 0 for January. */
  month: number;
  day: number;
  /** A portrait's address, or empty. */
  photo: string;
}

/** A birthday today or in the next thirty days: the only ones a wish can be
    sent for. */
export interface UpcomingCelebrant extends Celebrant {
  /** 0 on the day itself. */
  daysUntil: number;
  /** Whether the signed-in person has wished them for this birthday. */
  wished: boolean;
  /** The signed-in person's own birthday, which they cannot wish. */
  self: boolean;
}

/** The shape the route hands in: `PublicPerson`, as far as birthdays care. */
export interface BirthdayPerson {
  id: string;
  fullName: string;
  branch: string;
  /** Month 1–12 and day, or null. */
  birthday: { month: number; day: number } | null;
  photo: string;
}

/** The backend's window for wishing, and for "upcoming". */
export const WISH_WINDOW_DAYS = 30;

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function shortMonth(month: number): string {
  return MONTH_NAMES[month]!.slice(0, 3);
}

export function celebrantFrom(
  person: BirthdayPerson,
  branchName: (slug: string) => string,
): Celebrant | null {
  if (!person.birthday) return null;
  return {
    id: person.id,
    name: person.fullName,
    branch: branchName(person.branch),
    month: person.birthday.month - 1,
    day: person.birthday.day,
    photo: person.photo,
  };
}

/** Everybody the birthdays page can place, in calendar order. */
export function celebrantsFrom(
  people: BirthdayPerson[],
  branchName: (slug: string) => string,
): Celebrant[] {
  return people
    .map((person) => celebrantFrom(person, branchName))
    .filter((one): one is Celebrant => one !== null)
    .sort((a, b) => a.month - b.month || a.day - b.day);
}

/** Days from `now` until this birthday next comes round; 0 is today. UTC,
    as the backend counts. */
export function daysUntil(celebrant: Celebrant, now: Date): number {
  const year = now.getUTCFullYear();
  const today = Date.UTC(year, now.getUTCMonth(), now.getUTCDate());
  let next = Date.UTC(year, celebrant.month, celebrant.day);
  if (next < today) next = Date.UTC(year + 1, celebrant.month, celebrant.day);
  return Math.round((next - today) / 86_400_000);
}

/**
 * The next thirty days, soonest first, worked out here. Only the sample
 * register needs it: with a backend, `/wishes/upcoming-birthdays` answers,
 * and says who has been wished.
 */
export function upcomingFrom(
  celebrants: Celebrant[],
  now: Date,
  selfId: string | null,
): UpcomingCelebrant[] {
  return celebrants
    .map((one) => ({
      ...one,
      daysUntil: daysUntil(one, now),
      wished: false,
      self: one.id === selfId,
    }))
    .filter((one) => one.daysUntil <= WISH_WINDOW_DAYS)
    .sort((a, b) => a.daysUntil - b.daysUntil || a.name.localeCompare(b.name));
}

/** Who celebrates today, and the next few after them. */
export function todayAndNext(
  upcoming: UpcomingCelebrant[],
  count = 3,
): { today: UpcomingCelebrant[]; next: UpcomingCelebrant[] } {
  return {
    today: upcoming.filter((one) => one.daysUntil === 0),
    next: upcoming.filter((one) => one.daysUntil > 0).slice(0, count),
  };
}

/** "In 3 days", "Tomorrow", "Today". */
export function whenLabel(daysUntil: number): string {
  if (daysUntil === 0) return "Today";
  if (daysUntil === 1) return "Tomorrow";
  return `In ${daysUntil} days`;
}

const WISH_DATE = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

/** "Jan 10, 2026": when a wish was sent. */
export function formatWishDate(iso: string): string {
  return WISH_DATE.format(new Date(iso));
}
