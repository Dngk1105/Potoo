"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FlaskConical,
  LayoutGrid,
  Palette,
  Radio,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { Badge, Button, cn, ThemeToggle } from "@/core/ui";
import { DEV_MODULE_CATALOG, type DevModuleId } from "../_lib/dev-modules";

const MODULE_ICONS: Record<DevModuleId, React.ComponentType<{ className?: string }>> = {
  ui: Palette,
  room: Radio,
  canvas: Sparkles,
  filter: SlidersHorizontal,
};

export function DevNav() {
  const pathname = usePathname();
  const isOverview = pathname === "/dev";

  return (
    <div
      data-slot="dev-sandbox-nav"
      className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="accent" className="gap-1.5">
            <FlaskConical className="size-3.5" aria-hidden="true" />
            Dev Sandbox
          </Badge>
          <Badge variant="outline">Mock · Không cần đăng nhập</Badge>
        </div>
        <ThemeToggle showLabel />
      </div>

      <nav aria-label="Điều hướng Dev Sandbox" className="flex flex-wrap items-center gap-2">
        <Button asChild size="sm" variant={isOverview ? "default" : "outline"}>
          <Link href="/dev" aria-current={isOverview ? "page" : undefined}>
            <LayoutGrid className="size-4" aria-hidden="true" />
            Tổng quan
          </Link>
        </Button>

        {DEV_MODULE_CATALOG.map((item) => {
          const Icon = MODULE_ICONS[item.id];
          const active = pathname === item.href;
          return (
            <Button
              key={item.id}
              asChild
              size="sm"
              variant={active ? "default" : "outline"}
              className={cn(active && "font-semibold")}
            >
              <Link href={item.href} aria-current={active ? "page" : undefined}>
                <Icon className="size-4" aria-hidden="true" />
                /dev/{item.id}
              </Link>
            </Button>
          );
        })}
      </nav>
    </div>
  );
}
