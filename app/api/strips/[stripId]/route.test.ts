import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  info: vi.fn(),
  update: vi.fn(),
  lookup: vi.fn(),
  result: vi.fn(),
  rpc: vi.fn(),
}));
vi.mock("@/server/http/route-auth", () => ({
  withRouteAuth: (_req: NextRequest, fn: (context: unknown) => Promise<Response>) =>
    fn({
      user: { id: "user" },
      createAdminClient: () => ({
        from: mocks.from,
        rpc: mocks.rpc,
        storage: { from: () => ({ info: mocks.info }) },
      }),
    }),
}));
import { PATCH } from "./route";
const id = "12345678-1234-1234-1234-123456789abc";
const context = { params: Promise.resolve({ stripId: id }) };
const req = (body: unknown) =>
  new NextRequest("https://example.test", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
beforeEach(() => {
  vi.clearAllMocks();
  mocks.lookup.mockResolvedValue({ data: { kind: "personal", created_by: "user" }, error: null });
  mocks.result.mockResolvedValue({
    data: { id, canvas_json: { version: 1 }, export_path: null },
    error: null,
  });
  mocks.info.mockResolvedValue({ data: {}, error: null });
  const chain = { eq: vi.fn(), select: vi.fn(), maybeSingle: mocks.result };
  chain.eq.mockReturnValue(chain);
  chain.select.mockReturnValue(chain);
  mocks.update.mockReturnValue(chain);
  mocks.from.mockReturnValue({
    select: () => ({ eq: () => ({ maybeSingle: mocks.lookup }) }),
    update: mocks.update,
  });
});
describe("edit strip", () => {
  it("updates a personal strip belonging to the authenticated creator", async () => {
    const response = await PATCH(req({ canvasJson: { version: 1 } }), context);
    expect(response.status).toBe(200);
    expect(mocks.update).toHaveBeenCalledWith({ canvas_json: { version: 1 } });
  });
  it("rejects other creators", async () => {
    mocks.lookup.mockResolvedValue({
      data: { kind: "personal", created_by: "other" },
      error: null,
    });
    expect((await PATCH(req({ exported: true }), context)).status).toBe(403);
    expect(mocks.info).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("rejects editing a shared strip before touching storage", async () => {
    mocks.lookup.mockResolvedValue({ data: { kind: "shared", created_by: "user" }, error: null });
    expect((await PATCH(req({ exported: true }), context)).status).toBe(403);
    expect(mocks.info).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("rejects a shared strip canvas edit", async () => {
    mocks.lookup.mockResolvedValue({ data: { kind: "shared", created_by: "other" }, error: null });
    expect((await PATCH(req({ canvasJson: { version: 2 } }), context)).status).toBe(403);
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("requires a present standard export before updating", async () => {
    mocks.info.mockResolvedValue({ error: { statusCode: "404" } });
    expect((await PATCH(req({ exported: true }), context)).status).toBe(409);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("rejects strips with absurd frame dimensions or non-numeric numbers (G28)", async () => {
    expect(
      (
        await PATCH(
          req({ canvasJson: { version: 1, frame: { width: 1, height: 1_000_000, slots: [] } } }),
          context,
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await PATCH(
          req({ canvasJson: { version: 1, frame: { width: null, height: 900, slots: [] } } }),
          context,
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await PATCH(
          req({
            canvasJson: {
              version: 1,
              frame: { width: 600, height: 900, slots: [] },
              decor: [
                {
                  id: "d1",
                  kind: "text",
                  value: "hi",
                  font: "sans",
                  size: 999_999,
                  color: "#000",
                  x: 10,
                  y: 10,
                  rotation: 0,
                },
              ],
            },
          }),
          context,
        )
      ).status,
    ).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("rejects oversized canvasJson payloads (G28)", async () => {
    const huge = "x".repeat(300_000);
    const response = await PATCH(req({ canvasJson: { version: 1, padding: huge } }), context);
    expect(response.status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("accepts a normal saved strip payload (G28)", async () => {
    const doc = {
      version: 1,
      mode: "per-person",
      frame: {
        version: 1,
        width: 600,
        height: 900,
        overlay: "",
        slots: [{ x: 20, y: 20, width: 560, height: 420, radius: 12 }],
      },
      members: ["user"],
      rounds: 1,
      slots: [],
      decor: [
        {
          id: "t1",
          kind: "text",
          value: "ok",
          font: "sans",
          size: 32,
          color: "#111",
          x: 300,
          y: 800,
          rotation: 0,
        },
      ],
    };
    const response = await PATCH(req({ canvasJson: doc }), context);
    expect(response.status).toBe(200);
  });
});
