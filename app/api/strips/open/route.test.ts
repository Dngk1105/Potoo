import { expect, it } from "vitest";
import { POST } from "./route";

it("stays closed", async () => {
  const response = POST();
  expect(response.status).toBe(403);
  expect((await response.json()).error.code).toBe("SHARING_DISABLED");
});
