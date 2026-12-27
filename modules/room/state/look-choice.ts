import type { PersonLook } from "@/core/contracts";

const KEY = "room-look";

/** Own filter and accessories, kept in this tab over a reload. */
export function readLookChoice(): PersonLook | undefined {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    return saved ? (saved as PersonLook) : undefined;
  } catch {
    return undefined;
  }
}

export function saveLookChoice(look: PersonLook) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(look));
  } catch {
    // Private browsing: the choice is lost on reload.
  }
}
