// Sharing is closed until everyone in a strip can agree to it (proposals/ux-flow.md, section 6).
export function POST() {
  return Response.json(
    { error: { code: "SHARING_DISABLED", message: "Sharing is not available" } },
    { status: 403, headers: { "Cache-Control": "no-store" } },
  );
}
