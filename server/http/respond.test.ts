import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { jsonObject } from "./respond";

function request(body: string, contentType = "application/json") {
  return new NextRequest("http://localhost/api/test", {
    method: "POST",
    headers: { "content-type": contentType },
    body,
  });
}

describe("jsonObject", () => {
  it("accepts JSON within its byte limit", async () => {
    expect(await jsonObject(request('{"a":1}'), 7)).toEqual({ a: 1 });
  });

  it("rejects oversized JSON without trusting content length", async () => {
    expect(await jsonObject(request('{"a":1}'), 6)).toBeNull();
  });

  it("rejects invalid JSON, arrays and non-JSON content types", async () => {
    expect(await jsonObject(request("{"), 100)).toBeNull();
    expect(await jsonObject(request("[]"), 100)).toBeNull();
    expect(await jsonObject(request("{}", "text/plain"), 100)).toBeNull();
  });
});
