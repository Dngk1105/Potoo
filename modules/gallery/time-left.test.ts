import { describe, expect, it } from "vitest";
import { isUrgent, timeLeft } from "./time-left";

describe("timeLeft", () => {
  const now = Date.parse("2026-12-10T10:00:00Z");
  it("is null with no deadline or after it", () => {
    expect(timeLeft(null, now)).toBeNull();
    expect(timeLeft("2026-12-10T09:00:00Z", now)).toBeNull();
  });
  it("counts minutes under an hour, hours above", () => {
    expect(timeLeft("2026-12-10T10:40:00Z", now)).toBe("còn 40 phút");
    expect(timeLeft("2026-12-11T09:30:00Z", now)).toBe("còn 24 giờ");
  });
});

describe("isUrgent", () => {
  const now = Date.parse("2026-12-10T10:00:00Z");
  it("is true only in the last hour before the deadline", () => {
    expect(isUrgent("2026-12-10T10:40:00Z", now)).toBe(true);
    expect(isUrgent("2026-12-10T11:00:00Z", now)).toBe(false);
    expect(isUrgent("2026-12-10T09:00:00Z", now)).toBe(false);
    expect(isUrgent(null, now)).toBe(false);
  });
});
