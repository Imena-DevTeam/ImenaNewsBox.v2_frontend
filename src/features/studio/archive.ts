import { formatDate } from "@/lib/dates";

/**
 * The day of an entry, as the two pieces the card sets on its own lines:
 * "31" over "MAY". Takes a date or the backend's date and time.
 *
 * UTC, and en-US like formatPostDate, so an entry never shifts a day
 * depending on where it is read.
 */
export function entryDay(iso: string): { day: string; month: string } {
  const day = iso.slice(0, 10);
  return {
    day: formatDate(day, "day"),
    month: formatDate(day, "monthShort"),
  };
}
