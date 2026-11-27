import { describe, expect, it } from "vitest";
import {
  celebrantsFrom,
  daysUntil,
  formatWishDate,
  todayAndNext,
  upcomingFrom,
  whenLabel,
  type BirthdayPerson,
} from "./data";

const someone = (id: string, month: number, day: number): BirthdayPerson => ({
  id,
  fullName: `Person ${id}`,
  branch: "hope",
  birthday: { month, day },
  photo: "",
});

const people: BirthdayPerson[] = [
  someone("a", 3, 28),
  someone("b", 3, 30),
  someone("c", 12, 2),
  { ...someone("d", 1, 1), birthday: null },
  someone("e", 4, 20),
];
const celebrants = celebrantsFrom(people, (slug) => `Branch ${slug}`);
const march28 = new Date(Date.UTC(2026, 2, 28));

describe("birthdays from the directory", () => {
  it("leaves out people with no birthday, in calendar order", () => {
    expect(celebrants.map((c) => c.id)).toEqual(["a", "b", "e", "c"]);
    expect(celebrants[0]).toMatchObject({
      month: 2,
      day: 28,
      branch: "Branch hope",
    });
  });

  it("counts days to the next birthday, wrapping into next year", () => {
    const now = new Date(Date.UTC(2026, 11, 20));
    expect(daysUntil(celebrants[3]!, now)).toBe(347);
    expect(daysUntil(celebrants[0]!, march28)).toBe(0);
  });

  it("keeps the next thirty days, soonest first, and marks yourself", () => {
    const upcoming = upcomingFrom(celebrants, march28, "b");
    expect(upcoming.map((c) => [c.id, c.daysUntil, c.self])).toEqual([
      ["a", 0, false],
      ["b", 2, true],
      ["e", 23, false],
    ]);
    expect(upcoming.every((c) => !c.wished)).toBe(true);
  });

  it("splits today from the next ones", () => {
    const { today, next } = todayAndNext(
      upcomingFrom(celebrants, march28, null),
      1,
    );
    expect(today.map((c) => c.id)).toEqual(["a"]);
    expect(next.map((c) => c.id)).toEqual(["b"]);
  });

  it("says when, and when a wish was sent", () => {
    expect([0, 1, 5].map(whenLabel)).toEqual([
      "Today",
      "Tomorrow",
      "In 5 days",
    ]);
    expect(formatWishDate("2026-01-10T23:30:00Z")).toBe("Jan 10, 2026");
  });
});
