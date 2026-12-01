import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import {
  AppShell,
  Badge,
  Button,
  CAMERA_ERROR_COPY,
  CAMERA_GUIDE_PLATFORMS,
  CameraPermissionGuide,
  detectCameraGuidePlatform,
  EmptyState,
  mapMediaErrorToReason,
  OfflineBanner,
  readNavigatorOnline,
  subscribeNetworkStatus,
  ThemeProvider,
  type CameraPermissionErrorReason,
} from "./index";

describe("EmptyState", () => {
  test("renders icon, badge, display title, description, and action slot", () => {
    const html = renderToStaticMarkup(
      <EmptyState
        icon={<span data-testid="empty-icon">I</span>}
        badge={<Badge variant="outline">Gallery trống</Badge>}
        title="Chưa có strip nào"
        description="Tạo room cùng bạn bè để lưu strip đầu tiên."
        action={<Button variant="pill">Tạo room</Button>}
      />,
    );

    expect(html).toContain('data-slot="empty-state"');
    expect(html).toContain('data-tone="default"');
    expect(html).toContain('data-slot="empty-state-icon"');
    expect(html).toContain('data-slot="empty-state-badge"');
    expect(html).toContain('data-slot="empty-state-title"');
    expect(html).toContain("font-display");
    expect(html).toContain("Chưa có strip nào");
    expect(html).toContain("Tạo room cùng bạn bè để lưu strip đầu tiên.");
    expect(html).toContain('data-slot="empty-state-action"');
    expect(html).toContain("min-h-11");
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  test("supports destructive tone, compact density, and h1 heading level", () => {
    const html = renderToStaticMarkup(
      <EmptyState
        headingAs="h1"
        tone="destructive"
        compact
        title="Lỗi kết nối"
        description="Không thể tải danh sách room."
      />,
    );

    expect(html).toContain('data-tone="destructive"');
    expect(html).toContain("<h1");
    expect(html).toContain("border-destructive/30");
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});

describe("OfflineBanner and network status helpers", () => {
  test("readNavigatorOnline reads boolean navigator.onLine safely with true fallback", () => {
    expect(readNavigatorOnline({ onLine: false })).toBe(false);
    expect(readNavigatorOnline({ onLine: true })).toBe(true);
    expect(readNavigatorOnline({})).toBe(true);
    expect(readNavigatorOnline(undefined)).toBe(true);
  });

  test("subscribeNetworkStatus attaches and removes online and offline listeners", () => {
    const listeners = new Map<string, Set<() => void>>();
    const fakeWindow = {
      addEventListener: vi.fn((type: "online" | "offline", fn: () => void) => {
        const bucket = listeners.get(type) ?? new Set<() => void>();
        bucket.add(fn);
        listeners.set(type, bucket);
      }),
      removeEventListener: vi.fn((type: "online" | "offline", fn: () => void) => {
        listeners.get(type)?.delete(fn);
      }),
    };

    const onChange = vi.fn();
    const unsubscribe = subscribeNetworkStatus(onChange, fakeWindow);

    expect(fakeWindow.addEventListener).toHaveBeenCalledWith("online", onChange);
    expect(fakeWindow.addEventListener).toHaveBeenCalledWith("offline", onChange);

    listeners.get("offline")?.forEach((fn) => fn());
    listeners.get("online")?.forEach((fn) => fn());
    expect(onChange).toHaveBeenCalledTimes(2);

    unsubscribe();
    expect(fakeWindow.removeEventListener).toHaveBeenCalledWith("online", onChange);
    expect(fakeWindow.removeEventListener).toHaveBeenCalledWith("offline", onChange);
  });

  test("hides banner when online and renders aria-live polite banner when forced visible", () => {
    const onlineHtml = renderToStaticMarkup(<OfflineBanner />);
    expect(onlineHtml).toContain('data-slot="offline-banner-region"');
    expect(onlineHtml).toContain('aria-live="polite"');
    expect(onlineHtml).not.toContain('data-slot="offline-banner"');

    const offlineHtml = renderToStaticMarkup(
      <OfflineBanner forceVisible onRetry={() => {}} retryLabel="Thử kết nối lại" />,
    );
    expect(offlineHtml).toContain('aria-live="polite"');
    expect(offlineHtml).toContain('data-slot="offline-banner"');
    expect(offlineHtml).toContain('role="status"');
    expect(offlineHtml).toContain("Mất kết nối mạng");
    expect(offlineHtml).toContain('data-slot="offline-banner-retry"');
    expect(offlineHtml).toContain("Thử kết nối lại");
    expect(offlineHtml).toContain("min-h-11");
    expect(offlineHtml).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  test("integrates OfflineBanner live region inside AppShell unless hidden", () => {
    const defaultShellHtml = renderToStaticMarkup(
      <ThemeProvider>
        <AppShell activePath="/">
          <main>Nội dung</main>
        </AppShell>
      </ThemeProvider>,
    );
    expect(defaultShellHtml).toContain('data-slot="offline-banner-region"');
    expect(defaultShellHtml).toContain('aria-live="polite"');

    const hiddenShellHtml = renderToStaticMarkup(
      <ThemeProvider>
        <AppShell activePath="/" hideOfflineBanner>
          <main>Nội dung</main>
        </AppShell>
      </ThemeProvider>,
    );
    expect(hiddenShellHtml).not.toContain('data-slot="offline-banner-region"');
  });
});

describe("CameraPermissionGuide and helpers", () => {
  test("maps standard getUserMedia DOMException names into error reasons", () => {
    expect(mapMediaErrorToReason({ name: "NotAllowedError" })).toBe("denied");
    expect(mapMediaErrorToReason({ name: "PermissionDeniedError" })).toBe("denied");
    expect(mapMediaErrorToReason({ name: "NotFoundError" })).toBe("not-found");
    expect(mapMediaErrorToReason({ name: "OverconstrainedError" })).toBe("not-found");
    expect(mapMediaErrorToReason({ name: "NotReadableError" })).toBe("in-use");
    expect(mapMediaErrorToReason({ name: "TrackStartError" })).toBe("in-use");
    expect(mapMediaErrorToReason(new Error("generic"))).toBe("unknown");
    expect(mapMediaErrorToReason(null)).toBe("unknown");
  });

  test("detects default browser platform from User-Agent strings", () => {
    expect(
      detectCameraGuidePlatform(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1",
      ),
    ).toBe("safari-ios");
    expect(
      detectCameraGuidePlatform(
        "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36",
      ),
    ).toBe("chrome-android");
    expect(
      detectCameraGuidePlatform(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15",
      ),
    ).toBe("safari-macos");
    expect(
      detectCameraGuidePlatform(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36",
      ),
    ).toBe("chrome-desktop");
    expect(detectCameraGuidePlatform(null)).toBe("chrome-desktop");
  });

  test("renders guidance for all error reasons, Chrome/Safari tabs, and retry CTA", () => {
    const reasons: CameraPermissionErrorReason[] = ["denied", "not-found", "in-use", "unknown"];

    expect(CAMERA_GUIDE_PLATFORMS.map((platform) => platform.id)).toEqual([
      "chrome-desktop",
      "chrome-android",
      "safari-ios",
      "safari-macos",
    ]);

    for (const reason of reasons) {
      const html = renderToStaticMarkup(
        <CameraPermissionGuide
          errorReason={reason}
          onRetry={() => {}}
          secondaryAction={<Button variant="outline">Bỏ qua</Button>}
        />,
      );

      expect(html).toContain('data-slot="camera-permission-guide"');
      expect(html).toContain(`data-error-reason="${reason}"`);
      expect(html).toContain(CAMERA_ERROR_COPY[reason].title);
      expect(html).toContain(CAMERA_ERROR_COPY[reason].badge);
      expect(html).toContain('data-slot="camera-guide-tab-chrome-desktop"');
      expect(html).toContain('data-slot="camera-guide-tab-chrome-android"');
      expect(html).toContain('data-slot="camera-guide-tab-safari-ios"');
      expect(html).toContain('data-slot="camera-guide-tab-safari-macos"');
      expect(html).toContain('data-slot="camera-permission-retry"');
      expect(html).toContain("Thử lại quyền camera");
      expect(html).toContain("min-h-11");
      expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    }
  });

  test("renders retrying disabled state and supports Safari iOS default tab", () => {
    const html = renderToStaticMarkup(
      <CameraPermissionGuide
        errorReason="denied"
        defaultPlatform="safari-ios"
        isRetrying
        onRetry={() => {}}
      />,
    );

    expect(html).toContain("Đang kiểm tra quyền…");
    expect(html).toContain("disabled");
    expect(html).toContain("Safari (iPhone / iPad)");
    expect(html).toContain("Cài đặt trang web");
  });
});
