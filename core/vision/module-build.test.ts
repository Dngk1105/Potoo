import { describe, expect, it } from "vitest";
import { needsModuleBuild } from ".";

describe("needsModuleBuild", () => {
  it("is the plain build on the page", () => {
    expect(needsModuleBuild({})).toBe(false);
  });
  it("is the plain build in a classic worker, which is what Turbopack starts", () => {
    expect(needsModuleBuild({ importScripts: () => {} })).toBe(false);
  });
  it("is the module build in a module worker, where importScripts throws", () => {
    const importScripts = () => {
      throw new TypeError("Module scripts don't support importScripts().");
    };
    expect(needsModuleBuild({ importScripts })).toBe(true);
  });
});
