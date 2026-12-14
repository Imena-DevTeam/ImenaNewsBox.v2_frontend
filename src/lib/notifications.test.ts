import { describe, expect, it } from "vitest";
import type { NotificationsRead } from "@/types/wire";
import { timeAgo, updatesFromRead } from "./notifications";

const member = {
  id: "u-2",
  family_name: "BIGWI",
  display_name: "Bigwi",
  photo_url: null,
  sub_family: { id: 2, name: "LIGHT" },
  promotion: null,
  birthday: { month: 3, day: 29 },
  bio: null,
};

const read: NotificationsRead = {
  items: [
    {
      kind: "post",
      id: "p-1",
      at: "2026-12-13T09:00:00Z",
      unread: true,
      title: "The reunion",
      slug: "the-reunion",
      actor: "Amata",
    },
    {
      kind: "resource",
      id: "r-1",
      at: "2026-12-12T09:00:00Z",
      unread: true,
      title: "Minutes",
      slug: null,
      actor: null,
    },
    {
      kind: "album",
      id: "a-1",
      at: "2026-12-11T09:00:00Z",
      unread: false,
      title: "Fete",
      slug: "fete",
      actor: null,
    },
    {
      kind: "wish",
      id: "w-1",
      at: "2026-12-10T09:00:00Z",
      unread: false,
      title: null,
      slug: null,
      actor: "Rwema Jean",
    },
  ],
  unread: 2,
  seen_at: "2026-12-11T12:00:00Z",
  birthdays: [{ member, falls_on: "2027-03-29", days_until: 1, wished: true }],
};

describe("updatesFromRead", () => {
  it("words each kind of update and links it to where it happened", () => {
    const { items } = updatesFromRead(read);

    expect(items.map(({ title, href }) => [title, href])).toEqual([
      ["New story: The reunion", "/blogs/the-reunion"],
      ["New document: Minutes", "/resources"],
      ["New album: Fete", "/gallery/fete"],
      ["Rwema Jean wished you a happy birthday", "/birthdays#received"],
    ]);
    expect(items[0]!.detail).toBe("By Amata");
    expect(items.map((item) => item.unread)).toEqual([
      true,
      true,
      false,
      false,
    ]);
  });

  it("keeps the coming birthdays apart, never unread", () => {
    const [birthday] = updatesFromRead(read).upcoming;
    expect(birthday).toMatchObject({
      kind: "birthday",
      title: "Bigwi's birthday is tomorrow",
      detail: "Light family · March 29 · You wished them",
      unread: false,
    });
  });

  it("takes the count of new ones from the backend", () => {
    expect(updatesFromRead(read).unread).toBe(2);
    expect(updatesFromRead(read).sample).toBe(false);
  });
});

const NOW = Date.parse("2026-10-27T10:00:00+02:00");

describe("timeAgo", () => {
  it("reads naturally at each scale", () => {
    expect(timeAgo("2026-10-27T10:00:00+02:00", NOW)).toBe("just now");
    expect(timeAgo("2026-10-27T09:59:00+02:00", NOW)).toBe("1 minute ago");
    expect(timeAgo("2026-10-27T07:00:00+02:00", NOW)).toBe("3 hours ago");
    expect(timeAgo("2026-10-25T10:00:00+02:00", NOW)).toBe("2 days ago");
  });

  it("never says a future update happened in the past", () => {
    expect(timeAgo("2026-10-28T10:00:00+02:00", NOW)).toBe("just now");
  });
});
