import { afterEach, expect, test, vi } from "vitest";
import { readAdapterConfig } from "./index";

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
