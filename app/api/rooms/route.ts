import { randomInt } from "node:crypto";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { Db, Json } from "@/core/db";
import { readRoomCapacity } from "@/core/config";
import { nullable } from "@/server/db";
import { liveRoomIds } from "@/server/livekit";
import { error, jsonObject, withRouteAuth } from "@/server/http";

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

type Created = { code: "OK"; roomId: string } | { code: "QUEUED"; position: number };
type CreateInput = { p_actor: string; p_pin: string; p_name?: string; p_settings?: Json };

/** Creates a room, or says how far the caller is in line when all places are taken. */
async function createOrQueue(admin: Db, input: CreateInput) {
  const capacity = readRoomCapacity();
  if (capacity === null) {
    const { data, error: dbError } = await admin.rpc("k405_create_room", input);
    const created = typeof data === "string" ? ({ code: "OK", roomId: data } as const) : null;
    return { data: created satisfies Created | null, dbError };
  }
  const { data, error: dbError } = await admin.rpc("k405_queue_room", {
    ...input,
    p_capacity: capacity,
    p_live: nullable(await liveRoomIds()),
  });
  return { data: data as Created | null, dbError };
}

/** 201 with the room, or 202 with the place in line: ask again every few seconds to keep it. */
export async function POST(request: NextRequest) {
  return withRouteAuth(request, async ({ user, createAdminClient }) => {
    const body = createRoom.safeParse(await jsonObject(request));
    if (!body.success) return error(400, "INVALID_REQUEST", "Invalid request");
    const { name, settings } = body.data;
    const admin = createAdminClient();
    for (let attempt = 0; attempt < 32; attempt++) {
      const pin = randomInt(1_000_000).toString().padStart(6, "0");
      const { data, dbError } = await createOrQueue(admin, {
        p_actor: user.id,
        p_pin: pin,
        ...(name !== undefined && { p_name: name }),
        ...(settings && { p_settings: settings }),
      });
      if (!dbError && data?.code === "OK")
        return NextResponse.json({ roomId: data.roomId, pin }, { status: 201 });
      if (!dbError && data?.code === "QUEUED")
        return NextResponse.json({ position: data.position }, { status: 202 });
      if (dbError?.code !== "23505")
        return error(503, "SERVICE_UNAVAILABLE", "Service unavailable");
    }
    return error(503, "SERVICE_UNAVAILABLE", "Service unavailable");
  });
}
