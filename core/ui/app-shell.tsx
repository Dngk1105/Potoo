"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  Camera,
  ChevronDown,
  Home,
  Images,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Menu,
  Shield,
  SlidersHorizontal,
  User,
  X,
} from "lucide-react";
import { Button } from "./button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./dropdown-menu";
import { OfflineBanner } from "./offline-banner";
import { ThemeToggle } from "./theme";
import { cn } from "./utils";

export type AppShellNavIcon = "home" | "room" | "gallery" | "studio";

export interface AppShellNavItem {
  href: string;
  label: string;
  icon?: AppShellNavIcon;
}

export interface AppShellUser {
  name: string;
  email?: string | null;
  avatarUrl?: string | null;
}

export interface RoomNavigationLockConfig {
  readonly locked: boolean;
  readonly roomId?: string | null;
  readonly roomCode?: string | null;
  readonly reason?: string;
  readonly onLeaveRoom?: () => void | Promise<void>;
  readonly isLeaving?: boolean;
}

export interface RoomNavigationLockContextValue {
  readonly lockConfig: RoomNavigationLockConfig | null;
  readonly setLockConfig: (config: RoomNavigationLockConfig | null) => void;
  readonly resetLockConfig: () => void;
}

export const DEFAULT_CAPTURE_LOCK_NOTICE =
  "Đang trong phòng chụp. Rời hoặc kết thúc phòng để mở Thư viện ảnh và Chỉnh ảnh.";

const LOCKED_APP_HREFS = new Set<string>(["/gallery", "/studio"]);

const NOOP_LOCK_CONTEXT: RoomNavigationLockContextValue = {
  lockConfig: null,
  setLockConfig: () => {},
  resetLockConfig: () => {},
};

export const RoomNavigationLockContext =
  React.createContext<RoomNavigationLockContextValue>(NOOP_LOCK_CONTEXT);

export function useRoomNavigationLock(): RoomNavigationLockContextValue {
  return React.useContext(RoomNavigationLockContext);
}

/**
 * Helper mounted by server-rendered error states on `/room/[id]/lobby` so AppShell
 * immediately unlocks navigation when no active capture flow is running.
 */
export function RoomNavigationUnlock(): null {
  const { setLockConfig, resetLockConfig } = useRoomNavigationLock();
  React.useEffect(() => {
    setLockConfig({ locked: false });
    return () => {
      resetLockConfig();
    };
  }, [resetLockConfig, setLockConfig]);
  return null;
}

/** Detect whether the current pathname is inside an active room capture flow (`/room/[id]/lobby`). */
export function isActiveRoomCapturePath(pathname: string | null | undefined): boolean {
  if (!pathname) {
    return false;
  }
  return /^\/room\/[^/]+\/lobby(?:\/|$)/.test(pathname);
}

export interface AppShellProps {
  children: React.ReactNode;
  user?: AppShellUser | null;
  navItems?: readonly AppShellNavItem[];
  onSignOut?: () => void | Promise<void>;
  // Optional path override for unit tests or static previews outside Next router context.
  activePath?: string | null;
  // Optional explicit capture lock override for unit tests or static previews.
  captureLocked?: boolean;
  lockNotice?: string;
  onLeaveRoom?: () => void | Promise<void>;
  isLeavingRoom?: boolean;
  hideFooter?: boolean;
  hideOfflineBanner?: boolean;
  className?: string;
}

export const DEFAULT_APP_SHELL_NAV_ITEMS: readonly AppShellNavItem[] = [
  { href: "/room", label: "Chụp ảnh", icon: "room" },
  { href: "/gallery", label: "Thư viện ảnh", icon: "gallery" },
  { href: "/studio", label: "Chỉnh ảnh", icon: "studio" },
];

export function isNavHrefActive(pathname: string | null | undefined, href: string): boolean {
  if (!pathname) {
    return false;
  }
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function getUserInitials(name: string, email?: string | null): string {
  const cleaned = name.trim();
  if (cleaned.length > 0) {
    const parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return cleaned.slice(0, 2).toUpperCase();
  }
  const emailTrimmed = email?.trim();
  if (emailTrimmed && emailTrimmed.length > 0) {
    return emailTrimmed[0].toUpperCase();
  }
  return "U";
}

function NavIcon({ icon }: { icon?: AppShellNavIcon }) {
  switch (icon) {
    case "home":
      return <Home className="size-4 shrink-0" aria-hidden="true" />;
    case "room":
      return <Camera className="size-4 shrink-0" aria-hidden="true" />;
    case "gallery":
      return <Images className="size-4 shrink-0" aria-hidden="true" />;
    case "studio":
      return <SlidersHorizontal className="size-4 shrink-0" aria-hidden="true" />;
    default:
      return null;
  }
}

function isHrefLockedDuringCapture(href: string): boolean {
  return LOCKED_APP_HREFS.has(href);
}

function NavLinkList({
  navItems,
  activePath,
  variant,
  captureLocked,
  lockNotice,
  onNavigate,
}: {
  navItems: readonly AppShellNavItem[];
  activePath: string | null;
  variant: "desktop" | "drawer";
  captureLocked: boolean;
  lockNotice: string;
  onNavigate?: () => void;
}) {
  return (
    <>
      {navItems.map((item) => {
        const active = isNavHrefActive(activePath, item.href);
        const locked = captureLocked && isHrefLockedDuringCapture(item.href);

        if (locked) {
          return (
            <button
              key={item.href}
              type="button"
              disabled
              aria-disabled="true"
              data-slot="app-shell-nav-locked"
              data-locked-target={item.href}
              title={lockNotice}
              className={cn(
                "inline-flex cursor-not-allowed items-center gap-2 rounded-lg text-sm font-medium text-muted-foreground/60 opacity-65 outline-none",
                variant === "desktop"
                  ? "min-h-11 px-3.5 sm:min-h-9"
                  : "min-h-11 w-full justify-between px-3.5 py-2.5 text-base",
              )}
            >
              <span className="inline-flex items-center gap-2">
                <NavIcon icon={item.icon} />
                <span>{item.label}</span>
              </span>
              <Lock className="size-3.5 shrink-0" aria-hidden="true" />
            </button>
          );
        }

        if (captureLocked && active) {
          return (
            <span
              key={item.href}
              aria-current="page"
              data-active="true"
              data-slot="app-shell-nav-active-locked"
              title={lockNotice}
              className={cn(
                "inline-flex items-center gap-2 rounded-lg bg-secondary text-sm font-semibold text-foreground",
                variant === "desktop"
                  ? "min-h-11 px-3.5 sm:min-h-9"
                  : "min-h-11 w-full justify-start px-3.5 py-2.5 text-base",
              )}
            >
              <NavIcon icon={item.icon} />
              <span>{item.label}</span>
            </span>
          );
        }

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            data-active={active ? "true" : "false"}
            onClick={onNavigate}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              variant === "desktop"
                ? "min-h-11 px-3.5 sm:min-h-9"
                : "min-h-11 w-full justify-start px-3.5 py-2.5 text-base",
              active
                ? "bg-secondary font-semibold text-foreground"
                : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground",
            )}
          >
            <NavIcon icon={item.icon} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </>
  );
}

function LeaveRoomActionButton({
  onLeaveRoom,
  isLeaving,
  className,
}: {
  onLeaveRoom?: () => void | Promise<void>;
  isLeaving?: boolean;
  className?: string;
}) {
  if (onLeaveRoom) {
    return (
      <Button
        type="button"
        variant="destructive"
        size="sm"
        disabled={isLeaving}
        data-slot="app-shell-leave-room-button"
        onClick={() => {
          void onLeaveRoom();
        }}
        className={cn("gap-1.5", className)}
      >
        {isLeaving ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <LogOut className="size-4" aria-hidden="true" />
        )}
        <span>{isLeaving ? "Đang rời phòng…" : "Rời phòng"}</span>
      </Button>
    );
  }

  return (
    <Button
      asChild
      variant="destructive"
      size="sm"
      data-slot="app-shell-leave-room-button"
      className={cn("gap-1.5", className)}
    >
      <Link href="/room">
        <LogOut className="size-4" aria-hidden="true" />
        <span>Rời phòng</span>
      </Link>
    </Button>
  );
}

// Isolated pathname reader so Suspense protects layouts under Next.js cacheComponents.
function RouterPathnameSync({ onPathChange }: { onPathChange: (pathname: string | null) => void }) {
  const pathname = usePathname();
  React.useEffect(() => {
    onPathChange(pathname);
  }, [onPathChange, pathname]);
  return null;
}

function RouterNavLinks({
  navItems,
  variant,
  captureLocked,
  lockOverridden,
  lockNotice,
  onNavigate,
}: {
  navItems: readonly AppShellNavItem[];
  variant: "desktop" | "drawer";
  captureLocked: boolean;
  lockOverridden: boolean;
  lockNotice: string;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const effectiveLocked = lockOverridden
    ? captureLocked
    : captureLocked || isActiveRoomCapturePath(pathname);
  return (
    <NavLinkList
      navItems={navItems}
      activePath={pathname}
      variant={variant}
      captureLocked={effectiveLocked}
      lockNotice={lockNotice}
      onNavigate={onNavigate}
    />
  );
}

function ShellNavLinks({
  navItems,
  activePath,
  variant,
  captureLocked,
  lockOverridden,
  lockNotice,
  onNavigate,
}: {
  navItems: readonly AppShellNavItem[];
  activePath?: string | null;
  variant: "desktop" | "drawer";
  captureLocked: boolean;
  lockOverridden: boolean;
  lockNotice: string;
  onNavigate?: () => void;
}) {
  if (activePath !== undefined) {
    return (
      <NavLinkList
        navItems={navItems}
        activePath={activePath}
        variant={variant}
        captureLocked={captureLocked}
        lockNotice={lockNotice}
        onNavigate={onNavigate}
      />
    );
  }

  return (
    <React.Suspense
      fallback={
        <NavLinkList
          navItems={navItems}
          activePath={null}
          variant={variant}
          captureLocked={captureLocked}
          lockNotice={lockNotice}
          onNavigate={onNavigate}
        />
      }
    >
      <RouterNavLinks
        navItems={navItems}
        variant={variant}
        captureLocked={captureLocked}
        lockOverridden={lockOverridden}
        lockNotice={lockNotice}
        onNavigate={onNavigate}
      />
    </React.Suspense>
  );
}

function UserAvatarBadge({ user }: { user: AppShellUser }) {
  const initials = getUserInitials(user.name, user.email);

  return (
    <span
      data-slot="user-avatar"
      className="relative inline-flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-secondary font-display text-xs font-semibold text-secondary-foreground"
    >
      {user.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={user.avatarUrl} alt={user.name} className="size-full object-cover" />
      ) : (
        <span aria-hidden="true">{initials}</span>
      )}
    </span>
  );
}

function UserProfileMenu({
  user,
  onSignOut,
  captureLocked = false,
}: {
  user?: AppShellUser | null;
  onSignOut?: () => void | Promise<void>;
  captureLocked?: boolean;
}) {
  if (!user) {
    return (
      <Button asChild variant="default" size="sm" className="px-3.5 sm:px-4">
        <Link href="/login" data-slot="login-link">
          <LogIn className="size-4" aria-hidden="true" />
          <span>Đăng nhập</span>
        </Link>
      </Button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          data-slot="user-menu-trigger"
          variant="ghost"
          aria-label={`Menu tài khoản ${user.name}`}
          className="min-h-11 min-w-11 gap-2 rounded-full px-1.5 sm:min-h-10 sm:pr-3"
        >
          <UserAvatarBadge user={user} />
          <span className="hidden max-w-28 truncate text-sm font-medium text-foreground sm:inline-block">
            {user.name}
          </span>
          <ChevronDown
            className="hidden size-4 text-muted-foreground sm:block"
            aria-hidden="true"
          />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="flex flex-col gap-0.5 py-2">
          <span className="truncate font-display text-sm font-semibold text-foreground">
            {user.name}
          </span>
          {user.email ? (
            <span className="truncate text-xs font-normal text-muted-foreground">{user.email}</span>
          ) : null}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/account">
            <User className="size-4" aria-hidden="true" />
            <span>Tài khoản</span>
          </Link>
        </DropdownMenuItem>
        {captureLocked ? (
          <DropdownMenuItem disabled>
            <Lock className="size-4" aria-hidden="true" />
            <span>Thư viện ảnh (đang khóa)</span>
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem asChild>
            <Link href="/gallery">
              <Images className="size-4" aria-hidden="true" />
              <span>Thư viện ảnh</span>
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onSelect={() => {
            void onSignOut?.();
          }}
        >
          <LogOut className="size-4" aria-hidden="true" />
          <span>Đăng xuất</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function AppShell({
  children,
  user = null,
  navItems = DEFAULT_APP_SHELL_NAV_ITEMS,
  onSignOut,
  activePath,
  captureLocked,
  lockNotice,
  onLeaveRoom,
  isLeavingRoom = false,
  hideFooter = false,
  hideOfflineBanner = false,
  className,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [routerPathname, setRouterPathname] = React.useState<string | null>(null);
  const [lockConfig, setLockConfig] = React.useState<RoomNavigationLockConfig | null>(null);

  const resetLockConfig = React.useCallback(() => {
    setLockConfig(null);
  }, []);

  const contextValue = React.useMemo<RoomNavigationLockContextValue>(
    () => ({
      lockConfig,
      setLockConfig,
      resetLockConfig,
    }),
    [lockConfig, resetLockConfig],
  );

  const closeMobileMenu = React.useCallback(() => {
    setMobileMenuOpen(false);
  }, []);

  const resolvedPath = activePath !== undefined ? activePath : routerPathname;
  const pathIsCaptureFlow = isActiveRoomCapturePath(resolvedPath);
  const isLockOverridden = captureLocked !== undefined || lockConfig !== null;
  const isCaptureLocked =
    captureLocked !== undefined
      ? captureLocked
      : lockConfig !== null
        ? lockConfig.locked
        : pathIsCaptureFlow;
  const effectiveLockNotice = lockNotice ?? lockConfig?.reason ?? DEFAULT_CAPTURE_LOCK_NOTICE;
  const effectiveLeaveRoom = onLeaveRoom ?? lockConfig?.onLeaveRoom;
  const effectiveLeavingRoom = isLeavingRoom || Boolean(lockConfig?.isLeaving);

  return (
    <RoomNavigationLockContext.Provider value={contextValue}>
      {activePath === undefined ? (
        <React.Suspense fallback={null}>
          <RouterPathnameSync onPathChange={setRouterPathname} />
        </React.Suspense>
      ) : null}

      <div
        data-slot="app-shell"
        data-capture-locked={isCaptureLocked ? "true" : "false"}
        className={cn(
          "flex min-h-screen flex-col overflow-x-clip bg-background text-foreground",
          className,
        )}
      >
        <header
          data-slot="app-shell-header"
          className="sticky top-0 z-40 w-full border-b border-border bg-background"
        >
          <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-2 px-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
              <DialogPrimitive.Root open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
                <DialogPrimitive.Trigger asChild>
                  <Button
                    data-slot="mobile-nav-trigger"
                    variant="ghost"
                    size="icon"
                    aria-label="Mở menu điều hướng"
                    className="min-h-11 min-w-11 md:hidden"
                  >
                    <Menu className="size-5" aria-hidden="true" />
                  </Button>
                </DialogPrimitive.Trigger>

                <DialogPrimitive.Portal>
                  <DialogPrimitive.Overlay
                    data-slot="mobile-nav-overlay"
                    className="fixed inset-0 z-50 bg-foreground/40 backdrop-blur-xs md:hidden"
                  />
                  <DialogPrimitive.Content
                    data-slot="mobile-nav-drawer"
                    className="fixed inset-y-0 left-0 z-50 flex w-[min(85vw,20rem)] flex-col border-r border-border bg-background text-foreground outline-none md:hidden"
                  >
                    <div className="flex h-16 items-center justify-between border-b border-border px-4">
                      {isCaptureLocked ? (
                        <div className="inline-flex min-h-11 items-center gap-2 rounded-lg">
                          <span className="inline-flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
                            <Camera className="size-4" aria-hidden="true" />
                          </span>
                          <DialogPrimitive.Title className="font-display text-lg font-bold tracking-tight text-foreground">
                            Phô tô bút
                          </DialogPrimitive.Title>
                        </div>
                      ) : (
                        <Link
                          href="/"
                          onClick={closeMobileMenu}
                          className="inline-flex min-h-11 items-center gap-2 rounded-lg focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                        >
                          <span className="inline-flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
                            <Camera className="size-4" aria-hidden="true" />
                          </span>
                          <DialogPrimitive.Title className="font-display text-lg font-bold tracking-tight text-foreground">
                            Phô tô bút
                          </DialogPrimitive.Title>
                        </Link>
                      )}
                      <DialogPrimitive.Description className="sr-only">
                        Menu điều hướng chính của Phô tô bút.
                      </DialogPrimitive.Description>
                      <DialogPrimitive.Close asChild>
                        <Button
                          data-slot="mobile-nav-close"
                          variant="ghost"
                          size="icon"
                          aria-label="Đóng menu điều hướng"
                          className="min-h-11 min-w-11"
                        >
                          <X className="size-5" aria-hidden="true" />
                        </Button>
                      </DialogPrimitive.Close>
                    </div>

                    <nav
                      aria-label="Điều hướng di động"
                      className="flex flex-1 flex-col gap-1 overflow-y-auto p-3"
                    >
                      <ShellNavLinks
                        navItems={navItems}
                        activePath={activePath}
                        variant="drawer"
                        captureLocked={isCaptureLocked}
                        lockOverridden={isLockOverridden}
                        lockNotice={effectiveLockNotice}
                        onNavigate={closeMobileMenu}
                      />

                      {isCaptureLocked ? (
                        <div className="mt-3 space-y-2 rounded-lg border border-border bg-secondary p-3 text-xs text-muted-foreground">
                          <p className="flex items-start gap-1.5 text-foreground">
                            <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                            <span>{effectiveLockNotice}</span>
                          </p>
                          <LeaveRoomActionButton
                            onLeaveRoom={
                              effectiveLeaveRoom
                                ? () => {
                                    closeMobileMenu();
                                    return effectiveLeaveRoom();
                                  }
                                : undefined
                            }
                            isLeaving={effectiveLeavingRoom}
                            className="w-full"
                          />
                        </div>
                      ) : null}
                    </nav>

                    <div className="space-y-2 border-t border-border p-3">
                      <ThemeToggle showLabel className="w-full" />

                      {user ? (
                        <div className="space-y-1.5 rounded-xl border border-border bg-background/70 p-3">
                          <div className="flex items-center gap-2.5">
                            <UserAvatarBadge user={user} />
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-display text-sm font-semibold text-foreground">
                                {user.name}
                              </p>
                              {user.email ? (
                                <p className="truncate text-xs text-muted-foreground">
                                  {user.email}
                                </p>
                              ) : null}
                            </div>
                          </div>
                          <div className="flex flex-col gap-1 pt-1">
                            <Link
                              href="/account"
                              onClick={closeMobileMenu}
                              className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                            >
                              <User className="size-4" aria-hidden="true" />
                              <span>Tài khoản</span>
                            </Link>
                            <Button
                              variant="ghost"
                              className="w-full justify-start text-destructive hover:bg-destructive/10 hover:text-destructive"
                              onClick={() => {
                                closeMobileMenu();
                                void onSignOut?.();
                              }}
                            >
                              <LogOut className="size-4" aria-hidden="true" />
                              <span>Đăng xuất</span>
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <Button asChild variant="default" className="w-full">
                          <Link href="/login" onClick={closeMobileMenu}>
                            <LogIn className="size-4" aria-hidden="true" />
                            <span>Đăng nhập</span>
                          </Link>
                        </Button>
                      )}

                      <Link
                        href="/privacy"
                        onClick={closeMobileMenu}
                        className="inline-flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                      >
                        <Shield className="size-4" aria-hidden="true" />
                        <span>Quyền riêng tư</span>
                      </Link>
                    </div>
                  </DialogPrimitive.Content>
                </DialogPrimitive.Portal>
              </DialogPrimitive.Root>

              {isCaptureLocked ? (
                <span
                  data-slot="app-shell-brand"
                  title={effectiveLockNotice}
                  className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-1 text-foreground"
                >
                  <span className="hidden size-8 items-center justify-center rounded-md bg-primary text-primary-foreground sm:inline-flex">
                    <Camera className="size-4" aria-hidden="true" />
                  </span>
                  <span className="font-display text-lg font-bold tracking-tight">Phô tô bút</span>
                </span>
              ) : (
                <Link
                  href="/"
                  data-slot="app-shell-brand"
                  className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-1 text-foreground transition-opacity hover:opacity-85 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <span className="hidden size-8 items-center justify-center rounded-md bg-primary text-primary-foreground sm:inline-flex">
                    <Camera className="size-4" aria-hidden="true" />
                  </span>
                  <span className="font-display text-lg font-bold tracking-tight">Phô tô bút</span>
                </Link>
              )}
            </div>

            <nav
              data-slot="app-shell-nav"
              aria-label="Điều hướng chính"
              className="hidden items-center gap-1 md:flex"
            >
              <ShellNavLinks
                navItems={navItems}
                activePath={activePath}
                variant="desktop"
                captureLocked={isCaptureLocked}
                lockOverridden={isLockOverridden}
                lockNotice={effectiveLockNotice}
              />
            </nav>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              {isCaptureLocked ? (
                <LeaveRoomActionButton
                  onLeaveRoom={effectiveLeaveRoom}
                  isLeaving={effectiveLeavingRoom}
                />
              ) : null}
              <ThemeToggle />
              <UserProfileMenu user={user} onSignOut={onSignOut} captureLocked={isCaptureLocked} />
            </div>
          </div>

          {isCaptureLocked ? (
            <div
              role="status"
              data-slot="app-shell-lock-notice"
              className="border-t border-border bg-secondary px-3 py-1.5 text-center text-xs text-secondary-foreground sm:px-6"
            >
              <span className="inline-flex items-center justify-center gap-1.5">
                <Lock className="size-3.5 shrink-0" aria-hidden="true" />
                <span>{effectiveLockNotice}</span>
              </span>
            </div>
          ) : null}
        </header>

        {!hideOfflineBanner ? <OfflineBanner /> : null}

        <div data-slot="app-shell-content" className="flex flex-1 flex-col">
          {children}
        </div>

        {!hideFooter ? (
          <footer data-slot="app-shell-footer" className="border-t border-border bg-background">
            <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-display font-semibold text-foreground">Phô tô bút</span>
                <span>Photobooth online cho nhóm bạn.</span>
              </div>

              <nav aria-label="Liên kết cuối trang" className="flex flex-wrap items-center gap-1">
                {isCaptureLocked ? (
                  <>
                    <span
                      aria-current="page"
                      title={effectiveLockNotice}
                      className="inline-flex min-h-11 items-center rounded-md px-2.5 font-medium text-foreground sm:min-h-9"
                    >
                      Chụp ảnh
                    </span>
                    <span
                      aria-disabled="true"
                      title={effectiveLockNotice}
                      className="inline-flex min-h-11 cursor-not-allowed items-center gap-1 rounded-md px-2.5 text-muted-foreground/50 sm:min-h-9"
                    >
                      <Lock className="size-3" aria-hidden="true" />
                      <span>Thư viện ảnh</span>
                    </span>
                    <span
                      aria-disabled="true"
                      title={effectiveLockNotice}
                      className="inline-flex min-h-11 cursor-not-allowed items-center gap-1 rounded-md px-2.5 text-muted-foreground/50 sm:min-h-9"
                    >
                      <Lock className="size-3" aria-hidden="true" />
                      <span>Chỉnh ảnh</span>
                    </span>
                  </>
                ) : (
                  <>
                    <Link
                      href="/room"
                      className="inline-flex min-h-11 items-center rounded-md px-2.5 text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:min-h-9"
                    >
                      Chụp ảnh
                    </Link>
                    <Link
                      href="/gallery"
                      className="inline-flex min-h-11 items-center rounded-md px-2.5 text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:min-h-9"
                    >
                      Thư viện ảnh
                    </Link>
                    <Link
                      href="/studio"
                      className="inline-flex min-h-11 items-center rounded-md px-2.5 text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:min-h-9"
                    >
                      Chỉnh ảnh
                    </Link>
                  </>
                )}
                <Link
                  href="/privacy"
                  className="inline-flex min-h-11 items-center rounded-md px-2.5 text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:min-h-9"
                >
                  Quyền riêng tư
                </Link>
              </nav>
            </div>
          </footer>
        ) : null}
      </div>
    </RoomNavigationLockContext.Provider>
  );
}

export { AppShell };
