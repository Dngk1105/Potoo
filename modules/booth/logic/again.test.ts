import { expect, test } from "vitest";
import { createDraft } from "@/modules/strip";
import { againStatusMessage, canShootAgain, prepareAgainDraft, waitingForAgain } from "./again";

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

test("shows 'Chờ host bắt đầu' when everyone is ready but host is in the lobby (G14)", () => {
  const presence = {
    a: { place: "lobby", readyVersion: 2 },
    b: { place: "booth", readyVersion: 2 },
  } as const;
  expect(againStatusMessage({ hostId: "a", presence, waiting: [] })).toBe("Chờ host bắt đầu");
  expect(
    againStatusMessage({
      hostId: "a",
      presence: { a: { place: "booth", readyVersion: 2 }, b: { place: "booth", readyVersion: 2 } },
      waiting: [],
    }),
  ).toBeNull();
  expect(againStatusMessage({ hostId: "a", presence, waiting: [members[2]!] })).toBe("Chờ Chi");
});

test("refits draft when member count changes on a compatible frame, or reports incompatible (G13)", () => {
  const frame6 = {
    version: 1 as const,
    width: 600,
    height: 1800,
    overlay: "",
    slots: Array.from({ length: 6 }, () => ({ x: 0, y: 0, width: 200, height: 300, radius: 0 })),
  };
  const draft2 = createDraft(frame6, ["a", "b"], "per-person");
  const refit = prepareAgainDraft(draft2, frame6, ["a", "b", "c"], "per-person");
  expect(refit.kind).toBe("refit");
  if (refit.kind === "refit") expect(refit.doc.members).toEqual(["a", "b", "c"]);

  const same = prepareAgainDraft(draft2, frame6, ["a", "b"], "per-person");
  expect(same.kind).toBe("same");

  const frame4 = { ...frame6, slots: frame6.slots.slice(0, 4) };
  const draft4 = createDraft(frame4, ["a", "b"], "per-person");
  expect(prepareAgainDraft(draft4, frame4, ["a", "b", "c"], "per-person")).toEqual({
    kind: "incompatible",
  });
});
