import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CanvasSandbox } from "../_components/canvas-sandbox";
import { FilterSandbox } from "../_components/filter-sandbox";
import { VisionSandbox } from "../_components/vision-sandbox";
import { UiSandbox } from "../_components/ui-sandbox";
import { getDevModuleMeta, isDevModuleId } from "../_lib/dev-modules";

// Inherit request-time evaluation from app/dev/layout.tsx so production always returns 404.
export const instant = false;

export async function generateMetadata({ params }: PageProps<"/dev/[module]">): Promise<Metadata> {
  const { module: moduleName } = await params;
  if (!isDevModuleId(moduleName)) {
    return { title: "Dev Sandbox · Phô tô bút" };
  }
  const meta = getDevModuleMeta(moduleName);
  return {
    title: `${meta.title} · Dev Sandbox`,
    description: meta.description,
  };
}

export default async function DevModulePage({ params }: PageProps<"/dev/[module]">) {
  const { module: moduleName } = await params;
  if (!isDevModuleId(moduleName)) {
    notFound();
  }

  switch (moduleName) {
    case "ui":
      return <UiSandbox />;
    case "canvas":
      return <CanvasSandbox />;
    case "filter":
      return <FilterSandbox />;
    case "vision":
      return <VisionSandbox />;
  }
}
