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

/** `initial` and `save` are read once: give the component a `key` to edit another strip. */
export function useStripEditor(
  initial: StripDoc,
  save: (doc: StripDoc) => Promise<boolean>,
): StripEditor {
  const [versions, setVersions] = React.useState<readonly StripDoc[]>([initial]);
  const [status, setStatus] = React.useState<SaveStatus>("saved");
  const [autosave] = React.useState(() => createAutosave(save, setStatus));
  const doc = versions.at(-1)!;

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
    edit: (edit) => show([...versions, applyEdit(doc, edit)]),
    undo: versions.length > 1 ? () => show(versions.slice(0, -1)) : null,
    retrySave: autosave.flush,
  };
}
