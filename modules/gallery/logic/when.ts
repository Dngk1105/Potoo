import { translate } from "@/core/i18n/translate";

const dayOf = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

/** "Hôm nay", "Hôm qua", or the date. */
export function dayLabel(createdAt: string, now = new Date()): string {
  const day = dayOf(new Date(createdAt));
  const daysAgo = Math.round((dayOf(now).getTime() - day.getTime()) / 86_400_000);
  if (daysAgo === 0) return translate("gallery.when.today");
  if (daysAgo === 1) return translate("gallery.when.yesterday");
  const year = day.getFullYear() === now.getFullYear() ? "" : `, ${day.getFullYear()}`;
  return translate("gallery.when.date", { day: day.getDate(), month: day.getMonth() + 1, year });
}

/** Groups in the order they come. */
export function byDay<T extends { createdAt: string }>(
  items: readonly T[],
  now = new Date(),
): { day: string; items: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const day = dayLabel(item.createdAt, now);
    groups.set(day, [...(groups.get(day) ?? []), item]);
  }
  return [...groups].map(([day, all]) => ({ day, items: all }));
}

/** What a strip is, for someone who cannot see it. */
export function stripAlt(createdAt: string, people: number): string {
  const when = new Date(createdAt);
  const time = when.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
  return translate("gallery.when.stripAlt", {
    people,
    date: when.toLocaleDateString("vi-VN"),
    time,
  });
}
