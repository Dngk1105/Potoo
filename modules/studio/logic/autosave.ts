export type SaveStatus = "saved" | "waiting" | "saving" | "failed";

export type Autosave<T> = {
  /** Save this version soon. A newer one replaces it. */
  push(value: T): void;
  /** Save what is waiting now: on leaving the page, or after a failure. */
  flush(): void;
};

/** Saves a little after the last change, one save at a time, always ending with the newest. */
export function createAutosave<T>(
  save: (value: T) => Promise<boolean>,
  onStatus: (status: SaveStatus) => void,
  waitMs = 400,
): Autosave<T> {
  let waiting: { value: T } | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let saving = false;

  async function run(): Promise<void> {
    clearTimeout(timer);
    if (saving || !waiting) return;
    const { value } = waiting;
    waiting = null;
    saving = true;
    onStatus("saving");
    const ok = await save(value).catch(() => false);
    saving = false;
    if (waiting) return run();
    if (!ok) waiting = { value };
    onStatus(ok ? "saved" : "failed");
  }

  return {
    push(value) {
      waiting = { value };
      onStatus("waiting");
      clearTimeout(timer);
      timer = setTimeout(() => void run(), waitMs);
    },
    flush: () => void run(),
  };
}
