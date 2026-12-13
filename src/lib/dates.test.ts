import { describe, expect, it } from "vitest";
import { formatDate } from "./dates";

describe("formatDate", () => {
  it("reads every style en-US", () => {
    const at = "2026-03-14T09:30:00Z";
    expect(formatDate(at)).toBe("March 14, 2026");
    expect(formatDate(at, "short")).toBe("Mar 14, 2026");
    expect(formatDate(at, "monthYear")).toBe("March 2026");
    expect(formatDate(at, "dayMonth")).toBe("March 14");
    expect(formatDate(at, "day")).toBe("14");
    expect(formatDate(at, "monthShort")).toBe("Mar");
    expect(formatDate(at, "dateTime")).toBe("March 14, 2026 at 9:30 AM");
  });

  /* Kigali is UTC+2: read in the device's zone, this would be the 15th
     there and the 14th on the server, and the page would not hydrate. */
  it("reads a late-evening time on the day it is in UTC", () => {
    expect(formatDate("2026-03-14T23:30:00Z")).toBe("March 14, 2026");
  });

  it("takes a date with no time as that day", () => {
    expect(formatDate("2026-03-14", "short")).toBe("Mar 14, 2026");
  });

  it("says nothing for an empty or unreadable date", () => {
    expect(formatDate("")).toBe("");
    expect(formatDate("not a date")).toBe("");
  });
});
