import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { isAnswer, nullable } from "@/server/db";
import { error, jsonObject, uuid, withRouteAuth } from "@/server/http";

const target = z.union([
  z.strictObject({ roomId: z.string().refine(uuid) }),
  z.strictObject({ pin: z.string().regex(/^\d{6}$/) }),
]);

/** What the prejoin screen shows. Joins nothing; a waiting person's request is kept alive. */
export async function POST(request: NextRequest) {
  return withRouteAuth(request, async ({ user, createAdminClient }) => {
    const body = target.safeParse(await jsonObject(request));
    if (!body.success) return error(400, "INVALID_REQUEST", "Invalid request");
    const { data, error: dbError } = await createAdminClient().rpc("k405_peek_room", {
      p_actor: user.id,
      p_room_id: nullable("roomId" in body.data ? body.data.roomId : null),
      p_pin: nullable("pin" in body.data ? body.data.pin : null),
    });
    if (dbError || !isAnswer(data)) return error(503, "SERVICE_UNAVAILABLE", "Service unavailable");
    const { code, ...room } = data;
    if (code === "NOT_FOUND") return error(404, "NOT_FOUND", "Not found");
    if (code === "RATE_LIMITED") return error(429, "RATE_LIMITED", "Too many wrong PINs");
    if (code !== "OK") return error(503, "SERVICE_UNAVAILABLE", "Service unavailable");
    return NextResponse.json(room);
  });
}
