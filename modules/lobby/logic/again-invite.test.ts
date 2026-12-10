import { expect, test } from "vitest";
import { againInviteText, againRequesters, lobbyWaitingFor } from "./again-invite";

const members = [
  { userId: "a", name: "An" },
  { userId: "b", name: "Binh" },
  { userId: "c", name: "Chi" },
];

test("finds other members in the booth who pressed Chụp tiếp (G13)", () => {
  const presence = {
    a: { place: "booth", readyVersion: 2 },
    b: { place: "booth", readyVersion: 2 },
    c: { place: "lobby", readyVersion: null },
  } as const;
  const list = againRequesters(members, presence, 2, "c");
  expect(list.map((m) => m.name)).toEqual(["An", "Binh"]);
  expect(againInviteText(list.map((m) => m.name))).toBe("An, Binh muốn chụp tiếp. Vào cùng?");
});

test("counts booth 'Chụp tiếp' as READY when the host starts from the lobby (G14)", () => {
  const online = new Set(["a", "b"]);
  const presence = {
    a: { place: "lobby", readyVersion: 2 },
    b: { place: "booth", readyVersion: 2 },
  } as const;
  expect(lobbyWaitingFor(members.slice(0, 2), online, presence, 2)).toEqual([]);
});
