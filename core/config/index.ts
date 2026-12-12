import "server-only";

type AdapterMode = "real" | "mock";

export type AdapterConfig = Readonly<{
  media: AdapterMode;
}>;

function readMode(name: string, value: string | undefined): AdapterMode {
  if (value === undefined) return "real";
  if (value === "real" || value === "mock") return value;
  throw new Error(`Invalid ${name}. Expected "real" or "mock".`);
}

/** Read on the server and pass the resulting config to client consumers. */
export function readAdapterConfig(): AdapterConfig {
  return {
    media: readMode("MEDIA_ADAPTER", process.env.MEDIA_ADAPTER),
  };
}

/** How many rooms may be open at once; more people wait in line. Null: no limit. */
export function readRoomCapacity(): number | null {
  const value = process.env.ROOM_CAPACITY;
  if (!value) return null;
  if (!/^\d{1,4}$/.test(value)) throw new Error("Invalid ROOM_CAPACITY. Expected a whole number.");
  return Number(value);
}

/** Where people ask to have their data deleted (the privacy page). Null until the team has one. */
export function readContactEmail(): string | null {
  return process.env.CONTACT_EMAIL?.trim() || null;
}
