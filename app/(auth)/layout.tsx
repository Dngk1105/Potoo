import * as React from "react";
import { OutdoorSky } from "@/core/fx";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8 sm:px-6 sm:py-12">
      <OutdoorSky />
      {children}
    </main>
  );
}
