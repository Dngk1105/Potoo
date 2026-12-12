"use client";

import * as React from "react";
import { applyEdit, type StripDoc, type StripEdit } from "@/modules/strip";
import { createAutosave, type SaveStatus } from "../logic/autosave";

export type StripEditor = {
  doc: StripDoc;
  status: SaveStatus;
  edit: (edit: StripEdit) => void;
  /** Null when there is nothing to undo. */
  undo: (() => void) | null;
  retrySave: () => void;
};

/** Letters typed this close together are undone together. */
const TYPING_MS = 1000;

/** The text being typed in, or null for any other edit. */
const typingIn = (edit: StripEdit): string | null =>
  edit.type === "update-decor" && "value" in edit.change ? edit.id : null;

/** `initial` and `save` are read once: give the component a `key` to edit another strip. */
export function useStripEditor(
  initial: StripDoc,
  save: (doc: StripDoc) => Promise<boolean>,
): StripEditor {
  const [versions, setVersions] = React.useState<readonly StripDoc[]>([initial]);
  const [status, setStatus] = React.useState<SaveStatus>("saved");
  const [autosave] = React.useState(() => createAutosave(save, setStatus));
  const doc = versions.at(-1)!;
  const typed = React.useRef<{ id: string; at: number } | null>(null);

  React.useEffect(() => {
    const flush = () => autosave.flush();
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [autosave]);

  function show(next: readonly StripDoc[]) {
    setVersions(next);
    autosave.push(next.at(-1)!);
  }

  return {
    doc,
    status,
    edit(edit) {
      const typing = typingIn(edit);
      const now = Date.now();
      const goesOn =
        typing !== null && typing === typed.current?.id && now - typed.current.at < TYPING_MS;
      typed.current = typing === null ? null : { id: typing, at: now };
      show([...(goesOn ? versions.slice(0, -1) : versions), applyEdit(doc, edit)]);
    },
    undo:
      versions.length > 1
        ? () => {
            typed.current = null;
            show(versions.slice(0, -1));
          }
        : null,
    retrySave: autosave.flush,
  };
}
