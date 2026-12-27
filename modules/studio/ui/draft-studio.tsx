"use client";

import type * as React from "react";
import { useTranslations } from "next-intl";
import type { StripDoc, StripViewProps } from "@/modules/strip";
import { useStripEditor } from "../state/use-strip-editor";
import { StripEditor } from "./strip-editor";

export type DraftStudioProps = {
  doc: StripDoc;
  /** True when saved. */
  save: (doc: StripDoc) => Promise<boolean>;
  actions: React.ReactNode;
} & Pick<StripViewProps, "slotLabel" | "slotTone" | "assetUrl">;

/** Decorate the strip that is about to be taken. */
export function DraftStudio({ doc, save, ...view }: DraftStudioProps) {
  const t = useTranslations("studio.studio.draftStudio");
  const editor = useStripEditor(doc, save);
  return <StripEditor editor={editor} title={t("title")} {...view} />;
}
