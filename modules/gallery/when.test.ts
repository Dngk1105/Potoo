import { expect, test } from "vitest";
import { byDay, dayLabel } from "./when";

const now = new Date(2026, 11, 11, 10);
const at = (...parts: [number, number, number, number]) => new Date(...parts).toISOString();

test("days are named by how long ago they were", () => {
  expect(dayLabel(at(2026, 11, 11, 0), now)).toBe("Hôm nay");
  expect(dayLabel(at(2026, 11, 10, 23), now)).toBe("Hôm qua");
  expect(dayLabel(at(2026, 10, 3, 9), now)).toBe("3 tháng 11");
  expect(dayLabel(at(2025, 11, 31, 9), now)).toBe("31 tháng 12, 2025");
});

test("strips of one day go together, newest day first", () => {
  const strips = [at(2026, 11, 11, 9), at(2026, 11, 11, 8), at(2026, 11, 10, 8)].map(
    (createdAt) => ({ createdAt }),
  );
  expect(byDay(strips, now).map(({ day, items }) => [day, items.length])).toEqual([
    ["Hôm nay", 2],
    ["Hôm qua", 1],
  ]);
});
