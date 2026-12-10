"use client";

import * as React from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Button, EmptyState } from "@/core/ui";
import { useRoom } from "../state/room-provider";

/** Shows the room's pages only to people still in it. */
export function CallGate({ children }: { children: React.ReactNode }) {
  const { status, info } = useRoom();
  if (status !== "gone" && info.status !== "ended") return children;
  const ended = info.status === "ended";
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-4 py-12">
      <EmptyState
        headingAs="h1"
        icon={<ShieldAlert className="size-6" aria-hidden="true" />}
        title={ended ? "Room đã kết thúc" : "Bạn không còn trong room"}
        description={
          ended
            ? "Strip chưa lưu còn giữ 24 giờ trong gallery của bạn."
            : "Bạn đã rời, mất kết nối quá lâu hoặc bị mời ra khỏi room."
        }
        action={
          <div className="flex flex-wrap justify-center gap-2">
            {ended ? null : (
              <Button asChild variant="outline">
                {/* A full load: the call starts over once the person is back in. */}
                <a href={`/room/${info.id}`}>Vào lại room này</a>
              </Button>
            )}
            <Button asChild>
              <Link href="/room/new">Vào room khác</Link>
            </Button>
          </div>
        }
      />
    </main>
  );
}
