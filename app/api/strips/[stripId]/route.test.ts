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
vi.mock("../../route-auth", () => ({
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
  it("updates a shared strip through the membership-checked RPC", async () => {
    mocks.lookup.mockResolvedValue({ data: { kind: "shared", created_by: "other" }, error: null });
    mocks.rpc.mockResolvedValue({
      data: { code: "OK", stripId: id, canvasJson: { version: 1 }, exportPath: `strips/${id}.png` },
      error: null,
    });
    const response = await PATCH(req({ exported: true }), context);
    expect(response.status).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith("k406_update_shared_strip", {
      p_actor: "user",
      p_strip: id,
      p_canvas: null,
      p_export_path: `strips/${id}.png`,
    });
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("rejects a shared strip edit by a non-member", async () => {
    mocks.lookup.mockResolvedValue({ data: { kind: "shared", created_by: "user" }, error: null });
    mocks.rpc.mockResolvedValue({ data: { code: "FORBIDDEN" }, error: null });
    expect((await PATCH(req({ canvasJson: { version: 2 } }), context)).status).toBe(403);
  });
  it("requires a present standard export before updating", async () => {
    mocks.info.mockResolvedValue({ error: { statusCode: "404" } });
    expect((await PATCH(req({ exported: true }), context)).status).toBe(409);
    expect(mocks.update).not.toHaveBeenCalled();
  });
});
