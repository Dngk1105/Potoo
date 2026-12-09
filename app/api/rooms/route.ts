import { randomInt } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withRouteAuth } from "../route-auth";
import { error, jsonObject } from "./shared";

const createRoom = z.strictObject({
  name: z.string().trim().max(60).optional(),
  settings: z
    .strictObject({
      approveJoins: z.boolean(),
      maxSessions: z.number().int().min(1).max(20).nullable(),
      countdownSeconds: z.union([z.literal(3), z.literal(5), z.literal(10)]),
    })
    .optional(),
});

export async function POST(request: NextRequest) {
  return withRouteAuth(request, async ({ user, createAdminClient }) => {
    const body = createRoom.safeParse(await jsonObject(request));
    if (!body.success) return error(400, "INVALID_REQUEST", "Invalid request");
    const { name, settings } = body.data;
    const admin = createAdminClient();
    for (let attempt = 0; attempt < 32; attempt++) {
      const pin = randomInt(1_000_000).toString().padStart(6, "0");
      const { data, error: dbError } = await admin.rpc("k405_create_room", {
        p_actor: user.id,
        p_pin: pin,
        ...(name !== undefined && { p_name: name }),
        ...(settings && { p_settings: settings }),
      });
      if (!dbError && typeof data === "string")
        return NextResponse.json({ roomId: data, pin }, { status: 201 });
      if (dbError?.code !== "23505")
        return error(503, "SERVICE_UNAVAILABLE", "Service unavailable");
    }
    return error(503, "SERVICE_UNAVAILABLE", "Service unavailable");
  });
}
