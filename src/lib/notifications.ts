import { ROUTES } from "@/constants/routes";
import type { NotificationRead, NotificationsRead } from "@/types/wire";

export type NotificationKind =
  "post" | "resource" | "album" | "wish" | "birthday";

/** One update in the drawer, already worded. */
export interface FamilyNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  detail: string;
  /** ISO date-time; shown as "2 hours ago". */
  at: string;
  href: string;
  /** New since the reader last opened the drawer. */
  unread: boolean;
}

/** The drawer's two lists, and how many are new. */
export interface FamilyUpdates {
  /** What happened in the last 30 days, newest first. */
  items: FamilyNotification[];
  /** The coming week's birthdays: coming, not new, so never unread. */
  upcoming: FamilyNotification[];
  unread: number;
  /** Sample updates, in fixture mode, which say so. */
  sample: boolean;
}

/** HOPE, LIGHT and WIHOGORA, as the pages write them. */
function branch(name: string): string {
  return name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
}

const DAY_MONTH = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  timeZone: "UTC",
});

function worded(item: NotificationRead): FamilyNotification {
  const base = {
    id: `${item.kind}-${item.id}`,
    at: item.at,
    unread: item.unread,
  };
  switch (item.kind) {
    case "post":
      return {
        ...base,
        kind: "post",
        title: `New story: ${item.title ?? "Untitled story"}`,
        detail: item.actor ? `By ${item.actor}` : "On the family blog",
        href: item.slug ? `${ROUTES.BLOGS}/${item.slug}` : ROUTES.BLOGS,
      };
    case "resource":
      return {
        ...base,
        kind: "resource",
        title: `New document: ${item.title ?? "Untitled"}`,
        detail: "In the family's documents",
        href: ROUTES.RESOURCES,
      };
    case "album":
      return {
        ...base,
        kind: "album",
        title: `New album: ${item.title ?? "Untitled"}`,
        detail: "In the gallery",
        href: item.slug ? `${ROUTES.GALLERY}/${item.slug}` : ROUTES.GALLERY,
      };
    case "wish":
      return {
        ...base,
        kind: "wish",
        title: `${item.actor ?? "Somebody"} wished you a happy birthday`,
        detail: "Read it with your wishes",
        href: `${ROUTES.BIRTHDAYS}#received`,
      };
  }
}

function when(days: number): string {
  if (days === 0) return "is today";
  if (days === 1) return "is tomorrow";
  return `is in ${days} days`;
}

/** The backend's answer, worded for the drawer. */
export function updatesFromRead(read: NotificationsRead): FamilyUpdates {
  return {
    items: read.items.map(worded),
    upcoming: read.birthdays.map((birthday) => ({
      id: `birthday-${birthday.member.id}`,
      kind: "birthday",
      title: `${birthday.member.display_name}'s birthday ${when(birthday.days_until)}`,
      detail: `${branch(birthday.member.sub_family.name)} family · ${DAY_MONTH.format(new Date(`${birthday.falls_on}T12:00:00Z`))}${birthday.wished ? " · You wished them" : ""}`,
      at: `${birthday.falls_on}T00:00:00Z`,
      href: ROUTES.BIRTHDAYS,
      unread: false,
    })),
    unread: read.unread,
    sample: false,
  };
}

/** Sample updates for fixture mode, pointing at pages that really exist. */
export function sampleUpdates(): FamilyUpdates {
  const items: FamilyNotification[] = [
    {
      id: "sample-album",
      kind: "album",
      title: "New album: Fete memories",
      detail: "In the gallery",
      at: "2026-10-27T08:10:00+02:00",
      href: `${ROUTES.GALLERY}/fete-memories`,
      unread: true,
    },
    {
      id: "sample-post",
      kind: "post",
      title: "New story: The handover",
      detail: "On the family blog",
      at: "2026-10-24T12:30:00+02:00",
      href: `${ROUTES.BLOGS}/the-handover-when-the-elders-passed-the-torch`,
      unread: true,
    },
  ];
  return {
    items,
    upcoming: [
      {
        id: "sample-birthday",
        kind: "birthday",
        title: "Bigwi's birthday is in 3 days",
        detail: "Light family · March 29",
        at: "2026-03-29T00:00:00Z",
        href: ROUTES.BIRTHDAYS,
        unread: false,
      },
    ],
    unread: items.length,
    sample: true,
  };
}

/** "just now", "3 hours ago", "2 days ago" — relative to `now`. */
export function timeAgo(iso: string, now: number = Date.now()): string {
  const minutes = Math.max(0, Math.round((now - Date.parse(iso)) / 60000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}
