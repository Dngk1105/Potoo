import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import AppError from "./error";
import NotFound from "./not-found";
import { ErrorFallbackView, readSafeErrorDigest } from "./_components/error-view";

function findReactElementByDataSlot(
  node: React.ReactNode,
  slot: string,
): React.ReactElement<Record<string, unknown>> | null {
  if (!node || typeof node !== "object") {
    return null;
  }
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findReactElementByDataSlot(item, slot);
      if (found) {
        return found;
      }
    }
    return null;
  }
  if (!React.isValidElement(node)) {
    return null;
  }
  const props = node.props as Record<string, unknown>;
  if (props["data-slot"] === slot) {
    return node as React.ReactElement<Record<string, unknown>>;
  }
  for (const key of ["children", "action", "icon", "badge"]) {
    const found = findReactElementByDataSlot(props[key] as React.ReactNode, slot);
    if (found) {
      return found;
    }
  }
  return null;
}

describe("app/not-found.tsx", () => {
  test("renders friendly 404 page with links to home and /room using semantic tokens", () => {
    const html = renderToStaticMarkup(<NotFound />);

    expect(html).toContain('data-slot="not-found-page"');
    expect(html).toContain("404 · Không tìm thấy");
    expect(html).toContain("<h1");
    expect(html).toContain("font-display");
    expect(html).toContain("Không tìm thấy trang bạn cần");
    expect(html).toContain('href="/"');
    expect(html).toContain('href="/room"');
    expect(html).toContain("Về trang chủ");
    expect(html).toContain("Vào sảnh room");
    expect(html).toContain("min-h-11");
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});

describe("app/error.tsx", () => {
  test("renders 500 error boundary without leaking stack traces or secret messages", () => {
    const secretError = Object.assign(
      new Error("FATAL: SUPABASE_SERVICE_ROLE_KEY=super_secret_token postgres://admin:pass@db"),
      {
        digest: "NEXT_DIGEST_98765",
        stack: "Error: secret\n    at internalHandler (/srv/app/secret.ts:42:10)",
      },
    );

    const html = renderToStaticMarkup(<AppError error={secretError} reset={() => {}} />);

    expect(html).toContain('data-slot="error-page"');
    expect(html).toContain("500 · Lỗi hệ thống");
    expect(html).toContain("Đã xảy ra sự cố ngoài ý muốn");
    expect(html).toContain('data-slot="error-retry-button"');
    expect(html).toContain("Thử lại");
    expect(html).toContain('href="/"');
    expect(html).toContain("Về trang chủ");
    expect(html).toContain('data-slot="error-digest"');
    expect(html).toContain("NEXT_DIGEST_98765");
    expect(html).toContain("min-h-11");
    // Must never leak raw error message, stack trace, or secrets to the UI.
    expect(html).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
    expect(html).not.toContain("super_secret_token");
    expect(html).not.toContain("postgres://");
    expect(html).not.toContain("internalHandler");
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  test("readSafeErrorDigest accepts opaque digests and rejects unsafe or missing values", () => {
    expect(readSafeErrorDigest({ digest: "1234567890" })).toBe("1234567890");
    expect(readSafeErrorDigest({ digest: "err_abc-123" })).toBe("err_abc-123");
    expect(readSafeErrorDigest({ digest: "secret token with spaces" })).toBeNull();
    expect(readSafeErrorDigest({ digest: "a" })).toBeNull();
    expect(readSafeErrorDigest(new Error("no digest"))).toBeNull();
    expect(readSafeErrorDigest(null)).toBeNull();
  });

  test("invokes reset callback when retry button is clicked", () => {
    const reset = vi.fn();
    const element = ErrorFallbackView({ digest: null, onReset: reset });
    const retryButton = findReactElementByDataSlot(element, "error-retry-button");

    expect(retryButton).not.toBeNull();
    const onClick = retryButton?.props.onClick as (() => void) | undefined;
    expect(typeof onClick).toBe("function");
    onClick?.();
    expect(reset).toHaveBeenCalledOnce();
  });
});
