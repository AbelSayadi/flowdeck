import { describe, expect, it } from "vitest";
import {
  addLocalDays,
  formatLocalDate,
  formatLocalDateFromIso,
  isDailyTriggerDue,
} from "@/lib/date";

describe("local date helpers", () => {
  it("formats local calendar dates without UTC day shift", () => {
    const lateNight = new Date(2026, 10, 26, 23, 58, 0); // local 23:58
    const earlyMorning = new Date(2026, 10, 27, 0, 2, 0); // local 00:02
    expect(formatLocalDate(lateNight)).toBe("2026-11-26");
    expect(formatLocalDate(earlyMorning)).toBe("2026-11-27");
    expect(formatLocalDate(addLocalDays(lateNight, 1))).toBe("2026-11-27");
  });

  it("allows a daily trigger that fired before local midnight to fire again the next local day", () => {
    const beforeMidnight = new Date(2026, 10, 26, 23, 59, 0);
    const afterMidnight = new Date(2026, 10, 27, 0, 0, 0);

    // Fired at 23:59 local time on Nov 26 (stored as UTC ISO instant)
    const lastFiredIso = beforeMidnight.toISOString();
    expect(formatLocalDateFromIso(lastFiredIso)).toBe("2026-11-26");

    // Must not fire again on Nov 26 at 23:59
    expect(isDailyTriggerDue("23:59", lastFiredIso, beforeMidnight)).toBe(false);

    // Must be eligible on Nov 27 at 00:00
    expect(isDailyTriggerDue("00:00", lastFiredIso, afterMidnight)).toBe(true);
  });

  it("does not fire when local HH:MM does not match", () => {
    const noon = new Date(2026, 10, 26, 12, 0, 0);
    expect(isDailyTriggerDue("09:00", null, noon)).toBe(false);
    expect(isDailyTriggerDue("12:00", null, noon)).toBe(true);
  });
});
