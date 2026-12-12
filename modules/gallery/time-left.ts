import { translate } from "@/core/i18n/translate";

/** "còn 5 giờ" or "còn 40 phút"; null when there is no deadline or it has passed. */
export function timeLeft(expiresAt: string | null, now = Date.now()): string | null {
  if (!expiresAt) return null;
  const ms = new Date(expiresAt).getTime() - now;
  if (ms <= 0) return null;
  const minutes = Math.ceil(ms / 60_000);
  return minutes >= 60
    ? translate("gallery.when.hoursLeft", { count: Math.ceil(minutes / 60) })
    : translate("gallery.when.minutesLeft", { count: minutes });
}

/** Under an hour before the strip is deleted: the badge turns red. */
export function isUrgent(expiresAt: string | null, now = Date.now()): boolean {
  if (!expiresAt) return false;
  const ms = new Date(expiresAt).getTime() - now;
  return ms > 0 && ms < 3_600_000;
}
