import { afterEach, expect, test, vi } from "vitest";
import { readAdapterConfig, readRoomCapacity } from "./index";

// Next.js supplies the server-only marker. Vitest runs these tests in Node.
vi.mock("server-only", () => ({}));

afterEach(() => vi.unstubAllEnvs());

test.each([
  [undefined, "real"],
  ["real", "real"],
  ["mock", "mock"],
])("reads media=%s", (media, expected) => {
  vi.stubEnv("MEDIA_ADAPTER", media);
  expect(readAdapterConfig()).toEqual({ media: expected });
});

test.each(["invalid-value", ""])("reports an invalid MEDIA_ADAPTER without echoing it", (value) => {
  vi.stubEnv("MEDIA_ADAPTER", value);
  expect(readAdapterConfig).toThrow('Invalid MEDIA_ADAPTER. Expected "real" or "mock".');
});

test.each([
  [undefined, null],
  ["", null],
  ["0", 0],
  ["15", 15],
])("reads capacity=%s", (value, expected) => {
  vi.stubEnv("ROOM_CAPACITY", value);
  expect(readRoomCapacity()).toBe(expected);
});

test.each(["-1", "1.5", "many"])("refuses capacity=%s", (value) => {
  vi.stubEnv("ROOM_CAPACITY", value);
  expect(readRoomCapacity).toThrow("Invalid ROOM_CAPACITY");
});
