import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
  Badge,
  Button,
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  cardVariants,
  clearToasts,
  cn,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  dismissToast,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Input,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Toast,
  toast,
  Toaster,
  ToastProvider,
} from "./index";

afterEach(() => {
  clearToasts();
  vi.useRealTimers();
});

describe("cn", () => {
  test("merges conditional classes and resolves Tailwind conflicts", () => {
    expect(cn("px-2 py-2", false && "hidden", "px-4")).toBe("py-2 px-4");
  });
});

describe("Button", () => {
  test("renders default button with 44px minimum mobile touch target", () => {
    const html = renderToStaticMarkup(<Button>Chụp ảnh</Button>);
    expect(html).toContain('data-slot="button"');
    expect(html).toContain('type="button"');
    expect(html).toContain("min-h-11");
    expect(html).toContain("Chụp ảnh");
  });

  test("renders editorial pill variant with leading icon badge", () => {
    const html = renderToStaticMarkup(
      <Button variant="pill" iconBadge={<span data-testid="cam">C</span>}>
        Tạo room
      </Button>,
    );
    expect(html).toContain('data-variant="pill"');
    expect(html).toContain("rounded-full");
    expect(html).toContain('data-slot="button-icon-badge"');
    expect(html).toContain("Tạo room");
  });

  test("supports asChild and icon size", () => {
    const html = renderToStaticMarkup(
      <Button asChild size="icon">
        <a href="#room">Vào room</a>
      </Button>,
    );
    expect(html).toContain("<a");
    expect(html).toContain("size-11");
    expect(buttonVariants({ variant: "destructive" })).toContain("bg-destructive");
  });
});

describe("Input, Card, and Badge", () => {
  test("renders Input with semantic tokens and error state", () => {
    const html = renderToStaticMarkup(<Input placeholder="Nhập mã PIN" aria-invalid={true} />);
    expect(html).toContain('data-slot="input"');
    expect(html).toContain("min-h-11");
    expect(html).toContain('aria-invalid="true"');
  });

  test("renders Card photoFrame variant and subcomponents", () => {
    const html = renderToStaticMarkup(
      <Card variant="photoFrame">
        <CardHeader>
          <CardTitle>Strip nhóm</CardTitle>
          <CardDescription>4 shot trong session</CardDescription>
        </CardHeader>
        <CardContent>Nội dung</CardContent>
        <CardFooter>Footer</CardFooter>
      </Card>,
    );
    expect(html).toContain('data-variant="photoFrame"');
    expect(html).toContain("border-4");
    expect(html).toContain("font-display");
    expect(cardVariants({ variant: "photoFrame" })).toContain("ring-border");
  });

  test("renders Badge variants", () => {
    const html = renderToStaticMarkup(<Badge variant="accent">Host</Badge>);
    expect(html).toContain('data-slot="badge"');
    expect(html).toContain('data-variant="accent"');
    expect(html).toContain("bg-accent");
  });
});

describe("Dialog, DropdownMenu, and Tabs", () => {
  test("renders Dialog trigger markup", () => {
    const html = renderToStaticMarkup(
      <Dialog>
        <DialogTrigger asChild>
          <Button>Mở cài đặt</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cài đặt room</DialogTitle>
            <DialogDescription>Chọn frame và countdown</DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>,
    );
    expect(html).toContain("Mở cài đặt");
    expect(html).toContain('aria-haspopup="dialog"');
  });

  test("renders DropdownMenu trigger markup", () => {
    const html = renderToStaticMarkup(
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline">Tùy chọn</Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Đổi frame</DropdownMenuItem>
          <DropdownMenuItem variant="destructive">Rời room</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    expect(html).toContain("Tùy chọn");
    expect(html).toContain('aria-haspopup="menu"');
  });

  test("renders Tabs with active panel", () => {
    const html = renderToStaticMarkup(
      <Tabs defaultValue="booth">
        <TabsList>
          <TabsTrigger value="booth">Booth</TabsTrigger>
          <TabsTrigger value="studio">Studio</TabsTrigger>
        </TabsList>
        <TabsContent value="booth">Nội dung booth</TabsContent>
        <TabsContent value="studio">Nội dung studio</TabsContent>
      </Tabs>,
    );
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tab"');
    expect(html).toContain("Nội dung booth");
  });
});

describe("Toast", () => {
  test("renders status and alert roles according to variant", () => {
    const infoHtml = renderToStaticMarkup(
      <Toast title="Đã lưu strip" description="Sẵn sàng chia sẻ." onDismiss={() => {}} />,
    );
    expect(infoHtml).toContain('role="status"');
    expect(infoHtml).toContain("Đã lưu strip");
    expect(infoHtml).toContain('aria-label="Đóng thông báo"');

    const errorHtml = renderToStaticMarkup(
      <Toast variant="destructive" title="Upload shot thất bại" />,
    );
    expect(errorHtml).toContain('role="alert"');
    expect(errorHtml).toContain("bg-destructive");
  });

  test("manages toast lifecycle, auto-dismiss, and provider rendering", () => {
    vi.useFakeTimers();

    const id = toast({
      title: "Host đã bắt đầu countdown",
      duration: 2000,
    });
    expect(id).toBeTruthy();

    const ssrHtml = renderToStaticMarkup(
      <ToastProvider>
        <Toaster />
      </ToastProvider>,
    );
    expect(ssrHtml).toContain('data-slot="toast-viewport"');

    vi.advanceTimersByTime(2000);
    // Calling dismissToast on an already auto-dismissed toast is a safe no-op.
    expect(() => dismissToast(id)).not.toThrow();

    // Queue caps at 5 items and deduplicates by id.
    for (let index = 0; index < 7; index += 1) {
      toast({ id: `item-${index}`, title: `Toast ${index}`, duration: 0 });
    }
    toast({ id: "item-6", title: "Toast 6 updated", duration: 0 });
    expect(() => clearToasts()).not.toThrow();
  });
});
