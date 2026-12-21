import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";
import { getDevModuleMeta, isDevModuleId } from "../_lib/dev-modules";

const CanvasSandbox = dynamic(() =>
  import("../_components/canvas-sandbox").then((m) => m.CanvasSandbox),
);
const FilterSandbox = dynamic(() =>
  import("../_components/filter-sandbox").then((m) => m.FilterSandbox),
);
const UiSandbox = dynamic(() => import("../_components/ui-sandbox").then((m) => m.UiSandbox));
const VisionSandbox = dynamic(() =>
  import("../_components/vision-sandbox").then((m) => m.VisionSandbox),
);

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
