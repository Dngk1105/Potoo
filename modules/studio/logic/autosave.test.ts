import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAutosave } from "./autosave";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("createAutosave", () => {
  it("saves once, with the newest value", async () => {
    const save = vi.fn(async () => true);
    const status = vi.fn();
    const autosave = createAutosave<string>(save, status);
    autosave.push("a");
    autosave.push("b");
    await vi.runAllTimersAsync();
    expect(save.mock.calls).toEqual([["b"]]);
    expect(status).toHaveBeenLastCalledWith("saved");
  });

  it("saves again what changed during a save", async () => {
    const answers: ((ok: boolean) => void)[] = [];
    const save = vi.fn(() => new Promise<boolean>((resolve) => answers.push(resolve)));
    const autosave = createAutosave<string>(save, () => {});
    autosave.push("a");
    await vi.runAllTimersAsync();
    autosave.push("b");
    await vi.runAllTimersAsync();
    expect(save).toHaveBeenCalledTimes(1);
    answers[0]!(true);
    await vi.runAllTimersAsync();
    expect(save).toHaveBeenLastCalledWith("b");
  });

  it("keeps a failed version to try again", async () => {
    const save = vi.fn(async () => true).mockRejectedValueOnce(new Error("offline"));
    const status = vi.fn();
    const autosave = createAutosave<string>(save, status);
    autosave.push("a");
    autosave.flush();
    await vi.runAllTimersAsync();
    expect(status).toHaveBeenLastCalledWith("failed");
    autosave.flush();
    await vi.runAllTimersAsync();
    expect(save).toHaveBeenLastCalledWith("a");
    expect(status).toHaveBeenLastCalledWith("saved");
  });
});
