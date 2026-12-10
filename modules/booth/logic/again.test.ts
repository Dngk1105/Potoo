import { expect, test } from "vitest";
import { canShootAgain, waitingForAgain } from "./again";

const members = [
  { userId: "a", name: "An" },
  { userId: "b", name: "Binh" },
  { userId: "c", name: "Chi" },
];
const online = new Set(["a", "b", "c"]);

test("the booth's 'again' and the lobby's READY both count; anything else or offline waits", () => {
  const presence = {
    a: { place: "booth", readyVersion: 2 },
    b: { place: "lobby", readyVersion: 2 },
    c: { place: "booth", readyVersion: null },
  } as const;
  expect(waitingForAgain(members, online, presence, 2).map(({ userId }) => userId)).toEqual(["c"]);
  expect(waitingForAgain(members, new Set(["a"]), presence, 2)).toHaveLength(2);
  expect(waitingForAgain(members, online, presence, 3)).toHaveLength(3);
});

test("a limit of sessions stops another one", () => {
  expect(canShootAgain(5, null)).toBe(true);
  expect(canShootAgain(1, 2)).toBe(true);
  expect(canShootAgain(2, 2)).toBe(false);
});
