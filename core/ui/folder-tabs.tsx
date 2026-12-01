"use client";

import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { cn } from "./utils";

export type FolderTabsSurface = "folder" | "paper";

const FolderTabsSurfaceContext = React.createContext<FolderTabsSurface>("folder");

export type FolderTabsProps = React.ComponentProps<typeof TabsPrimitive.Root> & {
  // Visual surface preserved for API compatibility across modules.
  surface?: FolderTabsSurface;
};

function FolderTabs({ className, surface = "folder", ...props }: FolderTabsProps) {
  return (
    <FolderTabsSurfaceContext.Provider value={surface}>
      <TabsPrimitive.Root
        data-slot="folder-tabs"
        data-surface={surface}
        className={cn("flex w-full flex-col gap-3", className)}
        {...props}
      />
    </FolderTabsSurfaceContext.Provider>
  );
}

export type FolderTabsListProps = React.ComponentProps<typeof TabsPrimitive.List>;

function FolderTabsList({ className, ...props }: FolderTabsListProps) {
  return (
    <TabsPrimitive.List
      data-slot="folder-tabs-list"
      className={cn(
        "flex w-full items-center gap-1 overflow-x-auto rounded-lg border border-border bg-secondary p-1",
        className,
      )}
      {...props}
    />
  );
}

export type FolderTabsTriggerProps = React.ComponentProps<typeof TabsPrimitive.Trigger> & {
  // Optional leading icon rendered inside the tab trigger.
  icon?: React.ReactNode;
};

function FolderTabsTrigger({ className, icon, children, ...props }: FolderTabsTriggerProps) {
  const surface = React.useContext(FolderTabsSurfaceContext);

  return (
    <TabsPrimitive.Trigger
      data-slot="folder-tabs-trigger"
      data-surface={surface}
      className={cn(
        // Flat minimal monochrome tab with >= 44px mobile touch target.
        "inline-flex min-h-11 min-w-11 flex-1 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md border border-transparent px-4 py-2 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors outline-none select-none sm:px-5",
        "hover:text-foreground",
        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        "disabled:pointer-events-none disabled:opacity-50",
        "data-[state=active]:border-border data-[state=active]:bg-background data-[state=active]:font-semibold data-[state=active]:text-foreground",
        className,
      )}
      {...props}
    >
      {icon ? (
        <span
          data-slot="folder-tabs-trigger-icon"
          aria-hidden="true"
          className="inline-flex shrink-0 items-center"
        >
          {icon}
        </span>
      ) : null}
      <span>{children}</span>
    </TabsPrimitive.Trigger>
  );
}

export type FolderTabsContentProps = React.ComponentProps<typeof TabsPrimitive.Content> & {
  // Kept for backwards compatibility; minimal monochrome panels stay flat without ruled lines.
  ruled?: boolean;
};

function FolderTabsContent({ className, ruled = false, ...props }: FolderTabsContentProps) {
  const surface = React.useContext(FolderTabsSurfaceContext);

  return (
    <TabsPrimitive.Content
      data-slot="folder-tabs-content"
      data-surface={surface}
      data-ruled={ruled ? "true" : "false"}
      className={cn(
        "rounded-lg border border-border p-5 outline-none sm:p-6",
        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        surface === "folder" ? "bg-card text-card-foreground" : "bg-background text-foreground",
        className,
      )}
      {...props}
    />
  );
}

export { FolderTabs, FolderTabsContent, FolderTabsList, FolderTabsTrigger };
