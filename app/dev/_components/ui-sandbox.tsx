"use client";

import * as React from "react";
import {
  Bell,
  Camera,
  Check,
  ChevronDown,
  Download,
  Heart,
  ImageOff,
  Layers,
  LogOut,
  Settings,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  WifiOff,
} from "lucide-react";
import {
  Badge,
  Button,
  CameraPermissionGuide,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
  EmptyState,
  FolderTabs,
  FolderTabsContent,
  FolderTabsList,
  FolderTabsTrigger,
  Input,
  OfflineBanner,
  StepBar,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  ThemeToggle,
  Toast,
  useToast,
  type CameraPermissionErrorReason,
} from "@/core/ui";

const SEMANTIC_TOKENS = [
  { name: "background", swatchClass: "bg-background text-foreground border-border" },
  { name: "card", swatchClass: "bg-card text-card-foreground border-border" },
  { name: "primary", swatchClass: "bg-primary text-primary-foreground border-transparent" },
  { name: "secondary", swatchClass: "bg-secondary text-secondary-foreground border-transparent" },
  { name: "muted", swatchClass: "bg-muted text-muted-foreground border-border" },
  { name: "accent", swatchClass: "bg-accent text-accent-foreground border-transparent" },
  {
    name: "destructive",
    swatchClass: "bg-destructive text-destructive-foreground border-transparent",
  },
] as const;

const CAMERA_ERROR_REASONS: readonly {
  value: CameraPermissionErrorReason;
  label: string;
}[] = [
  { value: "denied", label: "denied (Bị chặn)" },
  { value: "not-found", label: "not-found (Thiếu thiết bị)" },
  { value: "in-use", label: "in-use (Đang bận)" },
  { value: "unknown", label: "unknown (Khác)" },
];

export function UiSandbox() {
  const { toast, clear } = useToast();
  const [sampleInput, setSampleInput] = React.useState("POTOO-2026");
  const [autoUpload, setAutoUpload] = React.useState(true);
  const [mirrorPreview, setMirrorPreview] = React.useState(true);
  const [visibilityChoice, setVisibilityChoice] = React.useState("friends");
  const [lastMenuAction, setLastMenuAction] = React.useState("Chưa chọn hành động");
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [simulateOffline, setSimulateOffline] = React.useState(true);
  const [cameraReason, setCameraReason] = React.useState<CameraPermissionErrorReason>("denied");
  const [activeStep, setActiveStep] = React.useState<number>(2);

  return (
    <main data-slot="dev-ui-sandbox" className="flex flex-col gap-6">
      <section className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="accent">core/ui</Badge>
            <Badge variant="outline">Minimal Monochrome</Badge>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            UI Design System Showcase
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Duyệt trực tiếp toàn bộ component trong <code className="font-mono">core/ui/</code> ở cả
            light và dark mode. Mọi màu sắc đi qua semantic token, touch target tối thiểu 44×44 px
            trên mobile.
          </p>
        </div>
        <ThemeToggle showLabel />
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Semantic Tokens &amp; Typography</CardTitle>
          <CardDescription>
            Đổi light/dark để kiểm tra độ tương phản chữ và viền focus (
            <code className="font-mono">ring-ring</code>).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {SEMANTIC_TOKENS.map((token) => (
              <div
                key={token.name}
                className={`flex min-h-20 flex-col justify-between rounded-lg border p-3 ${token.swatchClass}`}
              >
                <span className="text-xs font-medium opacity-80">token</span>
                <span className="font-mono text-xs font-semibold">{token.name}</span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 rounded-lg border border-border bg-secondary p-4 sm:grid-cols-2">
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">font-display (Montserrat)</p>
              <p className="font-display text-2xl font-bold tracking-tight text-foreground">
                Phô tô bút - Countdown 3, 2, 1
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">font-sans (Montserrat)</p>
              <p className="text-sm leading-relaxed text-foreground">
                Host tạo room, member vào bằng link, QR hoặc PIN để chụp cùng countdown và chỉnh
                strip trong studio.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Button</CardTitle>
          <CardDescription>
            Đầy đủ 7 variant (<code className="font-mono">default</code>,{" "}
            <code className="font-mono">secondary</code>, <code className="font-mono">outline</code>
            , <code className="font-mono">ghost</code>,{" "}
            <code className="font-mono">destructive</code>, <code className="font-mono">link</code>,{" "}
            <code className="font-mono">pill</code>) và 4 kích thước.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Variants
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="default">Default</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="destructive">
                <Trash2 className="size-4" aria-hidden="true" />
                Destructive
              </Button>
              <Button variant="link">Link action</Button>
              <Button variant="pill" iconBadge={<Camera className="size-4" />}>
                Tạo room (Pill)
              </Button>
              <Button variant="pill">Pill không badge</Button>
              <Button disabled>Disabled</Button>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Sizes &amp; Icon Button
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Button size="sm" variant="outline">
                Size sm
              </Button>
              <Button size="default" variant="outline">
                Size default
              </Button>
              <Button size="lg" variant="outline">
                Size lg
              </Button>
              <Button size="icon" variant="secondary" aria-label="Cài đặt">
                <Settings className="size-4" aria-hidden="true" />
              </Button>
              <Button size="icon" variant="outline" aria-label="Chia sẻ">
                <Share2 className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Input</CardTitle>
            <CardDescription>
              Chiều cao tối thiểu 44 px trên mobile (<code className="font-mono">min-h-11</code>),
              hỗ trợ <code className="font-mono">aria-invalid</code> và{" "}
              <code className="font-mono">disabled</code>.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="dev-ui-input-default" className="text-sm font-medium text-foreground">
                Mã PIN room (Default)
              </label>
              <Input
                id="dev-ui-input-default"
                value={sampleInput}
                onChange={(event) => setSampleInput(event.target.value)}
                placeholder="Nhập mã PIN 6 ký tự"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="dev-ui-input-error" className="text-sm font-medium text-foreground">
                Trạng thái lỗi (aria-invalid)
              </label>
              <Input
                id="dev-ui-input-error"
                defaultValue="pin-sai"
                aria-invalid={true}
                aria-describedby="dev-ui-input-error-text"
              />
              <p id="dev-ui-input-error-text" role="alert" className="text-xs text-destructive">
                Mã PIN không hợp lệ. Vui lòng nhập đúng 6 ký tự.
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="dev-ui-input-disabled"
                className="text-sm font-medium text-muted-foreground"
              >
                Vô hiệu (Disabled)
              </label>
              <Input id="dev-ui-input-disabled" defaultValue="Room đã khóa bởi host" disabled />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Badge</CardTitle>
            <CardDescription>
              Đầy đủ 5 variant dùng cho role host/member, trạng thái READY, visibility và tag.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge variant="default">Default · Host</Badge>
              <Badge variant="secondary">Secondary · Member</Badge>
              <Badge variant="outline">Outline · 4 slots</Badge>
              <Badge variant="accent">
                <Check className="size-3" aria-hidden="true" />
                Accent · READY
              </Badge>
              <Badge variant="destructive">Destructive · Offline</Badge>
            </div>
            <div className="rounded-xl border border-border bg-muted/50 p-4 text-sm text-muted-foreground">
              Ví dụ gắn trong lobby: host dùng <Badge variant="default">Host</Badge>, thành viên sẵn
              sàng dùng <Badge variant="accent">READY</Badge>, quyền chia sẻ dùng{" "}
              <Badge variant="outline">friends</Badge>.
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Card Variants</CardTitle>
          <CardDescription>
            So sánh <code className="font-mono">default</code>,{" "}
            <code className="font-mono">elevated</code> và{" "}
            <code className="font-mono">photoFrame</code> (khung viền kiểu photobooth cho shot và
            strip).
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card variant="default">
            <CardHeader>
              <CardTitle>Default Card</CardTitle>
              <CardDescription>Bề mặt chuẩn cho panel cấu hình.</CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              Viền <code className="font-mono">border-border</code>, đổ bóng nhẹ{" "}
              <code className="font-mono">shadow-xs</code>.
            </CardContent>
          </Card>

          <Card variant="elevated">
            <CardHeader>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <CardTitle>Elevated Card</CardTitle>
                  <CardDescription>Thẻ nổi cho form và thẻ room.</CardDescription>
                </div>
                <CardAction>
                  <Badge variant="accent">Live</Badge>
                </CardAction>
              </div>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              Đổ bóng <code className="font-mono">shadow-md</code> tách lớp rõ trên nền{" "}
              <code className="font-mono">bg-background</code>.
            </CardContent>
            <CardFooter>
              <Button size="sm" variant="secondary">
                Xem chi tiết
              </Button>
            </CardFooter>
          </Card>

          <Card variant="photoFrame" data-slot="ui-photo-frame-demo">
            <div className="space-y-2 rounded-lg bg-secondary/70 p-3">
              <div className="flex aspect-video items-center justify-center rounded-md border border-border bg-muted text-xs font-medium text-muted-foreground">
                Shot #1 · Round 1
              </div>
              <div className="flex aspect-video items-center justify-center rounded-md border border-border bg-muted text-xs font-medium text-muted-foreground">
                Shot #2 · Round 2
              </div>
              <div className="flex items-center justify-between pt-1 text-xs text-muted-foreground">
                <span className="font-display font-semibold text-foreground">Phô tô bút</span>
                <span>photoFrame</span>
              </div>
            </div>
          </Card>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Dialog &amp; DropdownMenu</CardTitle>
            <CardDescription>
              Kiểm tra mở/đóng, phím <code className="font-mono">Esc</code>, focus trap và item có
              checkbox/radio/destructive.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="default" data-slot="ui-open-dialog">
                    <SlidersHorizontal className="size-4" aria-hidden="true" />
                    Mở Dialog mẫu
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Cài đặt session mẫu</DialogTitle>
                    <DialogDescription>
                      Host chọn số round và thời gian countdown trước khi bấm Start Shot.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-3 py-1 text-sm text-muted-foreground">
                    <div className="flex items-center justify-between rounded-lg border border-border bg-muted/50 px-3 py-2.5">
                      <span className="font-medium text-foreground">Frame hiện tại</span>
                      <Badge variant="secondary">Strip dọc 4 shot</Badge>
                    </div>
                    <div className="flex items-center justify-between rounded-lg border border-border bg-muted/50 px-3 py-2.5">
                      <span className="font-medium text-foreground">Countdown mặc định</span>
                      <Badge variant="outline">3 giây</Badge>
                    </div>
                  </div>
                  <DialogFooter>
                    <DialogClose asChild>
                      <Button variant="outline">Đóng</Button>
                    </DialogClose>
                    <Button
                      variant="pill"
                      onClick={() => {
                        setDialogOpen(false);
                        toast({
                          title: "Đã lưu cài đặt mẫu",
                          description: "Áp dụng cho session demo.",
                          variant: "accent",
                        });
                      }}
                    >
                      Xác nhận
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" data-slot="ui-open-dropdown">
                    Menu tùy chọn
                    <ChevronDown className="size-4" aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-60">
                  <DropdownMenuLabel>Thao tác strip</DropdownMenuLabel>
                  <DropdownMenuGroup>
                    <DropdownMenuItem onSelect={() => setLastMenuAction("Tải strip PNG")}>
                      <Download className="size-4" aria-hidden="true" />
                      Tải strip PNG
                      <DropdownMenuShortcut>Ctrl+S</DropdownMenuShortcut>
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => setLastMenuAction("Sao chép link chia sẻ")}>
                      <Share2 className="size-4" aria-hidden="true" />
                      Sao chép link chia sẻ
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel>Tùy chọn booth</DropdownMenuLabel>
                  <DropdownMenuCheckboxItem
                    checked={autoUpload}
                    onCheckedChange={(checked) => setAutoUpload(checked === true)}
                  >
                    Tự động upload shot
                  </DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem
                    checked={mirrorPreview}
                    onCheckedChange={(checked) => setMirrorPreview(checked === true)}
                  >
                    Lật gương camera
                  </DropdownMenuCheckboxItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel>Visibility</DropdownMenuLabel>
                  <DropdownMenuRadioGroup
                    value={visibilityChoice}
                    onValueChange={setVisibilityChoice}
                  >
                    <DropdownMenuRadioItem value="private">private</DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="friends">friends</DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="link">link</DropdownMenuRadioItem>
                  </DropdownMenuRadioGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    onSelect={() => setLastMenuAction("Rời room")}
                  >
                    <LogOut className="size-4" aria-hidden="true" />
                    Rời room
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="rounded-lg border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
              Trạng thái Dropdown: <strong className="text-foreground">{lastMenuAction}</strong> ·
              Visibility: <strong className="text-foreground">{visibilityChoice}</strong> · Auto
              upload: <strong className="text-foreground">{autoUpload ? "Bật" : "Tắt"}</strong>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Toast</CardTitle>
            <CardDescription>
              Bấm nút bên dưới để kích hoạt <code className="font-mono">useToast()</code> trên
              Toaster toàn cục ở 3 tone màu.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                variant="outline"
                size="sm"
                data-slot="ui-toast-default"
                onClick={() =>
                  toast({
                    title: "Đã sao chép link room",
                    description: "Gửi link cho bạn bè để cùng vào lobby.",
                    variant: "default",
                  })
                }
              >
                <Bell className="size-4" aria-hidden="true" />
                Toast Default
              </Button>
              <Button
                variant="secondary"
                size="sm"
                data-slot="ui-toast-accent"
                onClick={() =>
                  toast({
                    title: "Host đã bắt đầu countdown",
                    description: "Giữ nụ cười — shot round 1 chuẩn bị chụp.",
                    variant: "accent",
                  })
                }
              >
                <Sparkles className="size-4" aria-hidden="true" />
                Toast Accent
              </Button>
              <Button
                variant="destructive"
                size="sm"
                data-slot="ui-toast-destructive"
                onClick={() =>
                  toast({
                    title: "Upload shot thất bại",
                    description: "Đã xếp hàng chờ đồng bộ lại khi có mạng.",
                    variant: "destructive",
                  })
                }
              >
                Toast Destructive
              </Button>
              <Button variant="ghost" size="sm" onClick={() => clear()}>
                Xóa toast
              </Button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Xem trước tĩnh</p>
              <Toast
                variant="accent"
                title="Strip đã lưu vào gallery"
                description="Mọi owner đều có thể xem theo visibility đã chọn."
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>FolderTabs &amp; StepBar</CardTitle>
          <CardDescription>
            Nhóm tab phẳng tối giản (<code className="font-mono">FolderTabs</code>) và thanh tiến
            trình 3 bước kèm mã phòng (<code className="font-mono">StepBar</code>).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <StepBar
            currentStep={activeStep}
            onStepSelect={(_step, stepNumber) => setActiveStep(stepNumber)}
            roomCode="POTOO-88"
            onCopyRoomCode={(code) => {
              toast({
                title: `Đã sao chép mã phòng ${code}`,
                description: "Gửi mã này cho bạn bè để cùng vào phòng chụp.",
                variant: "accent",
              });
            }}
          />

          <FolderTabs defaultValue="solo">
            <FolderTabsList aria-label="Chế độ chụp mẫu">
              <FolderTabsTrigger value="solo">Chụp đơn</FolderTabsTrigger>
              <FolderTabsTrigger value="frames">Khung ảnh</FolderTabsTrigger>
              <FolderTabsTrigger value="notes">Cài đặt</FolderTabsTrigger>
            </FolderTabsList>
            <FolderTabsContent value="solo">
              <div className="space-y-2">
                <p className="font-display text-lg font-semibold text-foreground">Chụp đơn</p>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Tab đang chọn dùng nền <code className="font-mono">bg-background</code> kèm viền{" "}
                  <code className="font-mono">border-border</code>, hỗ trợ điều hướng phím mũi tên
                  và touch target tối thiểu 44 px.
                </p>
              </div>
            </FolderTabsContent>
            <FolderTabsContent value="frames">
              <p className="text-sm leading-relaxed text-muted-foreground">
                Chọn frame 2×2, strip dọc 4 shot hoặc 2 lớn trước khi bấm bắt đầu countdown.
              </p>
            </FolderTabsContent>
            <FolderTabsContent value="notes">
              <p className="text-sm leading-relaxed text-muted-foreground">
                Kiểm tra camera, micro và trạng thái READY trước khi vào booth.
              </p>
            </FolderTabsContent>
          </FolderTabs>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tabs</CardTitle>
          <CardDescription>Hỗ trợ điều hướng bàn phím bằng phím mũi tên trái/phải.</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="booth">
            <TabsList>
              <TabsTrigger value="lobby">Lobby</TabsTrigger>
              <TabsTrigger value="booth">Booth</TabsTrigger>
              <TabsTrigger value="studio">Studio</TabsTrigger>
            </TabsList>
            <TabsContent value="lobby">
              <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/40 p-4 text-sm text-foreground">
                <Heart className="size-4 text-primary" aria-hidden="true" />
                <span>
                  Màn lobby: kiểm tra camera, bật trạng thái <Badge variant="accent">READY</Badge>{" "}
                  và chờ host bắt đầu session.
                </span>
              </div>
            </TabsContent>
            <TabsContent value="booth">
              <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/40 p-4 text-sm text-foreground">
                <Camera className="size-4 text-primary" aria-hidden="true" />
                <span>
                  Màn booth: video call LiveKit, áp filter/accessory realtime và chạy countdown đồng
                  bộ cho từng round.
                </span>
              </div>
            </TabsContent>
            <TabsContent value="studio">
              <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/40 p-4 text-sm text-foreground">
                <Layers className="size-4 text-primary" aria-hidden="true" />
                <span>
                  Màn studio: ghép shot vào frame, thêm sticker/text và chỉnh chung live hoặc lưu
                  strip cá nhân.
                </span>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>EmptyState</CardTitle>
            <CardDescription>
              Dùng chung cho gallery trống, danh sách room trống và các trang 404 / 500.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <EmptyState
              compact
              tone="muted"
              icon={<ImageOff className="size-6" />}
              badge={<Badge variant="outline">Gallery trống</Badge>}
              title="Chưa có strip nào được lưu"
              description="Tạo room cùng nhóm bạn, chụp 4 shot và lưu strip đầu tiên vào gallery của bạn."
              action={
                <Button
                  variant="pill"
                  size="sm"
                  onClick={() =>
                    toast({
                      title: "Hành động từ EmptyState",
                      description: "Điều hướng tới sảnh tạo room.",
                      variant: "accent",
                    })
                  }
                >
                  <Camera className="size-4" aria-hidden="true" />
                  <span>Tạo room ngay</span>
                </Button>
              }
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <CardTitle>OfflineBanner</CardTitle>
                <CardDescription>
                  Tự lắng nghe <code className="font-mono">window</code>{" "}
                  <code className="font-mono">online</code>/
                  <code className="font-mono">offline</code> và tích hợp sẵn trong{" "}
                  <code className="font-mono">AppShell</code>.
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                data-slot="ui-toggle-offline-preview"
                onClick={() => setSimulateOffline((prev) => !prev)}
              >
                <WifiOff className="size-4" aria-hidden="true" />
                <span>{simulateOffline ? "Ẩn preview" : "Giả lập mất mạng"}</span>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="overflow-hidden rounded-xl border border-border bg-background">
              <OfflineBanner
                forceVisible={simulateOffline}
                onRetry={() =>
                  toast({
                    title: "Đang kiểm tra lại kết nối mạng",
                    description: "Hoạt động bình thường khi thiết bị trở lại trực tuyến.",
                  })
                }
              />
              <div className="p-4 text-xs text-muted-foreground">
                {simulateOffline
                  ? 'Đang xem trước trạng thái ngoại tuyến với aria-live="polite".'
                  : "Thiết bị đang trực tuyến — OfflineBanner tự ẩn."}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>CameraPermissionGuide</CardTitle>
          <CardDescription>
            Hướng dẫn cấp quyền camera và micro cho Chrome (desktop, Android) và Safari (iOS,
            macOS), tái sử dụng trong lobby và booth.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {CAMERA_ERROR_REASONS.map((reason) => (
              <Button
                key={reason.value}
                size="sm"
                variant={cameraReason === reason.value ? "default" : "outline"}
                data-slot={`ui-camera-reason-${reason.value}`}
                onClick={() => setCameraReason(reason.value)}
              >
                {reason.label}
              </Button>
            ))}
          </div>

          <CameraPermissionGuide
            errorReason={cameraReason}
            onRetry={() => {
              toast({
                title: "Đã kích hoạt thử lại quyền camera",
                description: `Trạng thái hiện tại: ${cameraReason}.`,
                variant: "accent",
              });
            }}
            secondaryAction={
              <Button
                variant="outline"
                onClick={() =>
                  toast({
                    title: "Tiếp tục ở chế độ chỉ xem",
                    description: "Bạn vẫn có thể vào lobby với camera tắt.",
                  })
                }
              >
                Vào lobby không bật cam
              </Button>
            }
          />
        </CardContent>
      </Card>
    </main>
  );
}
