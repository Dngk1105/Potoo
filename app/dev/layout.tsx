import * as React from "react";
import { connection } from "next/server";
import { DevNav } from "./_components/dev-nav";
import { assertDevSandboxEnabled } from "./_lib/dev-guard";

// Allow blocking at request time so the production environment guard returns a true HTTP 404.
export const instant = false;

export default async function DevLayout({ children }: LayoutProps<"/dev">) {
  await connection();
  assertDevSandboxEnabled();

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <React.Suspense
        fallback={
          <div className="h-24 w-full animate-pulse rounded-xl border border-border bg-muted" />
        }
      >
        <DevNav />
      </React.Suspense>
      <div className="flex flex-1 flex-col gap-6">{children}</div>
    </div>
  );
}
