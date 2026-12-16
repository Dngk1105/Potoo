import type { NextRequest } from "next/server";
import { startShotRoute } from "@/server/start-shot";

export function POST(request: NextRequest, context: { params: Promise<{ roomId: string }> }) {
  return startShotRoute("verify", request, context);
}
