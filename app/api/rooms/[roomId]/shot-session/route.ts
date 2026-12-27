import type { NextRequest } from "next/server";
import { startShotRoute } from "@/server/start-shot";

export function PUT(request: NextRequest, context: { params: Promise<{ roomId: string }> }) {
  return startShotRoute("select", request, context);
}
