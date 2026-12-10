import type { NextRequest } from "next/server";
import { error as fail, uuid, withRouteAuth } from "@/server/http";
import { listStrips } from "@/server/strips";

/**
 * GET /api/strips?roomId=...  strips of a room, newest first.
 * GET /api/strips             the caller's own strips: not saved yet (`saved: false`), then saved.
 * Extra: `stripId` keeps one strip; `size=full` signs full-size shots instead of thumbnails.
 */
export async function GET(request: NextRequest) {
  return withRouteAuth(request, async ({ user, createAdminClient }) => {
    const params = request.nextUrl.searchParams;
    const roomId = params.get("roomId");
    const only = params.get("stripId");
    if ((roomId !== null && !uuid(roomId)) || (only !== null && !uuid(only)))
      return fail(400, "INVALID_REQUEST", "Invalid request");
    const full = params.get("size") === "full";
    const strips = await listStrips(createAdminClient(), user.id, { roomId, only, full });
    return strips instanceof Response ? strips : Response.json({ strips });
  });
}
