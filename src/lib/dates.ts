/**
 * Every date the site shows, in one place: en-US ("March 14, 2026"), and
 * always read in UTC. The server renders in UTC and a phone in Kigali is
 * UTC+2, so a date read in the device's own zone can land on a different
 * day on each, and the page then fails to hydrate. Dates are stored ISO;
 * a date with no time ("2026-03-14") is that day, whatever the zone.
 */

const STYLES = {
  /** March 14, 2026 */
  long: { day: "numeric", month: "long", year: "numeric" },
  /** Mar 14, 2026 */
  short: { day: "numeric", month: "short", year: "numeric" },
  /** March 2026 */
  monthYear: { month: "long", year: "numeric" },
  /** March 14 */
  dayMonth: { month: "long", day: "numeric" },
  /** 14 */
  day: { day: "numeric" },
  /** Mar */
  monthShort: { month: "short" },
  /** March 14, 2026 at 9:30 AM */
  dateTime: { dateStyle: "long", timeStyle: "short" },
} satisfies Record<string, Intl.DateTimeFormatOptions>;

export type DateStyle = keyof typeof STYLES;

const FORMATS = Object.fromEntries(
  Object.entries(STYLES).map(([style, options]) => [
    style,
    new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }),
  ]),
) as Record<DateStyle, Intl.DateTimeFormat>;

const DAY_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** A stored date as the page shows it; "" for an empty or unreadable one. */
export function formatDate(
  value: string | Date,
  style: DateStyle = "long",
): string {
  if (value === "") return "";
  const at =
    value instanceof Date
      ? value
      : new Date(DAY_ONLY.test(value) ? `${value}T00:00:00Z` : value);
  return Number.isNaN(at.getTime()) ? "" : FORMATS[style].format(at);
}
