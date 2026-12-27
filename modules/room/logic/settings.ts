/** `rooms.settings`, chosen when the room is created (app/api/rooms/route.ts checks it). */
export type RoomSettings = {
  /** The host lets every newcomer in by hand. */
  approveJoins: boolean;
  /** Finished sessions allowed in the room; null means no limit. */
  maxSessions: number | null;
  countdownSeconds: CountdownSeconds;
};
export type CountdownSeconds = 3 | 5 | 10;

export const COUNTDOWN_OPTIONS: readonly CountdownSeconds[] = [3, 5, 10];
export const MAX_SESSIONS_OPTIONS: readonly (number | null)[] = [null, 1, 2, 3, 5];
export const DEFAULT_SETTINGS: RoomSettings = {
  approveJoins: true,
  maxSessions: null,
  countdownSeconds: 3,
};

/** Rooms made by the old screens have other keys or none, so anything unexpected is the default. */
export function parseSettings(value: unknown): RoomSettings {
  const raw = (value ?? {}) as Record<string, unknown>;
  return {
    // Rooms that stored a value keep it; only a missing or malformed one gets the default.
    approveJoins:
      typeof raw.approveJoins === "boolean" ? raw.approveJoins : DEFAULT_SETTINGS.approveJoins,
    maxSessions:
      Number.isInteger(raw.maxSessions) && Number(raw.maxSessions) > 0
        ? Number(raw.maxSessions)
        : DEFAULT_SETTINGS.maxSessions,
    countdownSeconds:
      COUNTDOWN_OPTIONS.find((seconds) => seconds === raw.countdownSeconds) ??
      DEFAULT_SETTINGS.countdownSeconds,
  };
}
