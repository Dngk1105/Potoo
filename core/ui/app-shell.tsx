"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  Camera,
  ChevronDown,
  Home,
  Images,
  LogIn,
  LogOut,
  Menu,
  Shield,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as React from "react";
import { FxToggle } from "@/core/fx/fx-toggle";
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

const NOOP_LOCK_CONTEXT: RoomNavigationLockContextValue = {
  lockConfig: null,
  setLockConfig: () => {},
  resetLockConfig: () => {},
};

// The capture lock is public API for the ui-shell package (docs/modules/ui-shell/README.md),
// kept for screens that lock navigation during a capture; @public keeps knip from removing it.

/** @public */
export const RoomNavigationLockContext =
  React.createContext<RoomNavigationLockContextValue>(NOOP_LOCK_CONTEXT);

/** @public */
export function useRoomNavigationLock(): RoomNavigationLockContextValue {
  return React.useContext(RoomNavigationLockContext);
}

/**
 * Helper mounted by server-rendered error states on `/room/[id]/lobby` so AppShell
 * immediately unlocks navigation when no active capture flow is running.
 * @public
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

/**
 * Whether the page belongs to a call (`/room/[id]/lobby`, `/booth`, `/gallery`, `/studio`). The
 * app's own links lead out of the call, so such pages do not show them.
 */
export function isActiveRoomCapturePath(pathname: string | null | undefined): boolean {
  if (!pathname) {
    return false;
  }
  return /^\/room\/[^/]+\/(?:lobby|booth|gallery|studio)(?:\/|$)/.test(pathname);
}

/** Pages that render without header and footer (the visitor is in an in-app web view). */
export function isBareChromePath(pathname: string | null | undefined): boolean {
  if (!pathname) {
    return false;
  }
  return pathname === "/open-in-browser" || pathname.startsWith("/open-in-browser/");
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

function NavLinkList({
  navItems,
  activePath,
  variant,
  onNavigate,
}: {
  navItems: readonly AppShellNavItem[];
  activePath: string | null;
  variant: "desktop" | "drawer";
  onNavigate?: () => void;
}) {
  return (
    <>
      {navItems.map((item) => {
        const active = isNavHrefActive(activePath, item.href);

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

function RouterChromeGate({
  captureLocked,
  lockOverridden,
  children,
}: {
  captureLocked: boolean;
  lockOverridden: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const effectiveLocked = lockOverridden
    ? captureLocked
    : captureLocked || isActiveRoomCapturePath(pathname);
  if (effectiveLocked || isBareChromePath(pathname)) {
    return null;
  }
  return <>{children}</>;
}

function RouterNavLinks({
  navItems,
  variant,
  onNavigate,
}: {
  navItems: readonly AppShellNavItem[];
  variant: "desktop" | "drawer";
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  return (
    <NavLinkList
      navItems={navItems}
      activePath={pathname}
      variant={variant}
      onNavigate={onNavigate}
    />
  );
}

type UserMenuProps = {
  user?: AppShellUser | null;
  onSignOut?: () => void | Promise<void>;
};

// Isolated pathname readers (RouterNavLinks, RouterUserMenu, RouterChromeGate) so Suspense protects
// layouts under Next.js cacheComponents.
function RouterUserMenu(props: UserMenuProps) {
  const pathname = usePathname();
  return <UserProfileMenu {...props} hideSignIn={pathname === "/open-in-browser"} />;
}

function ShellUserMenu({ activePath, ...props }: UserMenuProps & { activePath?: string | null }) {
  if (activePath !== undefined) {
    return <UserProfileMenu {...props} hideSignIn={activePath === "/open-in-browser"} />;
  }
  return (
    <React.Suspense fallback={<UserProfileMenu {...props} />}>
      <RouterUserMenu {...props} />
    </React.Suspense>
  );
}

function ShellNavLinks({
  navItems,
  activePath,
  variant,
  onNavigate,
}: {
  navItems: readonly AppShellNavItem[];
  activePath?: string | null;
  variant: "desktop" | "drawer";
  onNavigate?: () => void;
}) {
  if (activePath !== undefined) {
    return (
      <NavLinkList
        navItems={navItems}
        activePath={activePath}
        variant={variant}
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
          onNavigate={onNavigate}
        />
      }
    >
      <RouterNavLinks navItems={navItems} variant={variant} onNavigate={onNavigate} />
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
        <img
          src={user.avatarUrl}
          alt={user.name}
          referrerPolicy="no-referrer"
          className="size-full object-cover"
        />
      ) : (
        <span aria-hidden="true">{initials}</span>
      )}
    </span>
  );
}

function UserProfileMenu({
  user,
  onSignOut,
  hideSignIn = false,
}: {
  user?: AppShellUser | null;
  onSignOut?: () => void | Promise<void>;
  /** On the page about opening the link in a real browser, signing in cannot work. */
  hideSignIn?: boolean;
}) {
  const t = useTranslations("shell.ui.appShell");
  if (!user && hideSignIn) return null;
  if (!user) {
    return (
      <Button asChild variant="default" size="sm" className="px-3.5 sm:px-4">
        <Link href="/login" data-slot="login-link">
          <LogIn className="size-4" aria-hidden="true" />
          <span>{t("login")}</span>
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
          aria-label={t("accountMenu", { name: user.name })}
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
          <Link href="/gallery">
            <Images className="size-4" aria-hidden="true" />
            <span>{t("gallery")}</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onSelect={() => {
            void onSignOut?.();
          }}
        >
          <LogOut className="size-4" aria-hidden="true" />
          <span>{t("logout")}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function AppShell({
  children,
  user = null,
  navItems: navItemsProp,
  onSignOut,
  activePath,
  captureLocked,
  hideFooter = false,
  hideOfflineBanner = false,
  className,
}: AppShellProps) {
  const t = useTranslations("shell.ui.appShell");
  const navItems: readonly AppShellNavItem[] = navItemsProp ?? [
    { href: "/room", label: t("room"), icon: "room" },
    { href: "/gallery", label: t("gallery"), icon: "gallery" },
    { href: "/studio", label: t("studio"), icon: "studio" },
  ];
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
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

  // Without activePath the router decides, and RouterChromeGate leaves the chrome out of the page.
  const pathIsCaptureFlow = isActiveRoomCapturePath(activePath);
  const isLockOverridden = captureLocked !== undefined || lockConfig !== null;
  const isCaptureLocked = captureLocked ?? lockConfig?.locked ?? pathIsCaptureFlow;
  // Asked of the router alone, the lock is only known to RouterChromeGate: say nothing then.
  const lockKnown = activePath !== undefined || isLockOverridden;
  const chromeState = isCaptureLocked ? "hidden" : "visible";

  const headerNode = (
    <header
      data-slot="app-shell-header"
      className="sticky top-0 z-40 w-full border-b-2 border-border-control bg-card"
    >
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-2 px-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
          <DialogPrimitive.Root open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <DialogPrimitive.Trigger asChild>
              <Button
                data-slot="mobile-nav-trigger"
                variant="ghost"
                size="icon"
                aria-label={t("openMenu")}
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
                  <Link
                    href="/"
                    onClick={closeMobileMenu}
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <span className="inline-flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
                      <Camera className="size-4" aria-hidden="true" />
                    </span>
                    <DialogPrimitive.Title className="font-display text-lg font-bold text-foreground">
                      {t("brand")}
                    </DialogPrimitive.Title>
                  </Link>
                  <DialogPrimitive.Description className="sr-only">
                    {t("drawerDescription")}
                  </DialogPrimitive.Description>
                  <DialogPrimitive.Close asChild>
                    <Button
                      data-slot="mobile-nav-close"
                      variant="ghost"
                      size="icon"
                      aria-label={t("closeMenu")}
                      className="min-h-11 min-w-11"
                    >
                      <X className="size-5" aria-hidden="true" />
                    </Button>
                  </DialogPrimitive.Close>
                </div>

                <nav
                  aria-label={t("mobileNav")}
                  className="flex flex-1 flex-col gap-1 overflow-y-auto p-3"
                >
                  <ShellNavLinks
                    navItems={navItems}
                    activePath={activePath}
                    variant="drawer"
                    onNavigate={closeMobileMenu}
                  />
                </nav>

                <div className="space-y-2 border-t border-border p-3">
                  <FxToggle showLabel className="w-full justify-start" />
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
                            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                          ) : null}
                        </div>
                      </div>
                      <div className="flex flex-col gap-1 pt-1">
                        <Button
                          variant="ghost"
                          className="w-full justify-start text-destructive hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => {
                            closeMobileMenu();
                            void onSignOut?.();
                          }}
                        >
                          <LogOut className="size-4" aria-hidden="true" />
                          <span>{t("logout")}</span>
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Button asChild variant="default" className="w-full">
                      <Link href="/login" onClick={closeMobileMenu}>
                        <LogIn className="size-4" aria-hidden="true" />
                        <span>{t("login")}</span>
                      </Link>
                    </Button>
                  )}

                  <Link
                    href="/privacy"
                    onClick={closeMobileMenu}
                    className="inline-flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <Shield className="size-4" aria-hidden="true" />
                    <span>{t("privacy")}</span>
                  </Link>
                </div>
              </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
          </DialogPrimitive.Root>

          <Link
            href="/"
            data-slot="app-shell-brand"
            className="group inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-1 text-foreground transition-opacity hover:opacity-85 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <span className="inline-flex size-9 animate-brand-idle items-center justify-center rounded-[10px] border-2 border-primary-deep bg-primary text-primary-foreground shadow-[0_3px_0_var(--primary-deep)] transition-transform group-hover:scale-114 group-hover:-rotate-10 motion-reduce:animate-none motion-reduce:group-hover:scale-100 motion-reduce:group-hover:rotate-0">
              <Camera className="size-4.5" aria-hidden="true" />
            </span>
            <span className="font-display text-lg font-black">
              {t.rich("brandRich", {
                accent: (chunks) => <span className="text-primary">{chunks}</span>,
              })}
            </span>
          </Link>
        </div>

        <nav
          data-slot="app-shell-nav"
          aria-label={t("mainNav")}
          className="hidden items-center gap-1 md:flex"
        >
          <ShellNavLinks navItems={navItems} activePath={activePath} variant="desktop" />
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* On a phone it sits in the menu drawer, so that it is not read as part of the brand. */}
          <FxToggle className="hidden sm:inline-flex" />
          <ThemeToggle />
          <ShellUserMenu user={user} onSignOut={onSignOut} activePath={activePath} />
        </div>
      </div>
    </header>
  );

  const footerNode = !hideFooter ? (
    <footer data-slot="app-shell-footer" className="border-t border-border bg-background">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-display font-semibold text-foreground">{t("brand")}</span>
          <span>{t("tagline")}</span>
        </div>

        <nav aria-label={t("footerNav")} className="flex flex-wrap items-center gap-1">
          <Link
            href="/room"
            className="inline-flex min-h-11 items-center rounded-md px-2.5 text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:min-h-9"
          >
            {t("room")}
          </Link>
          <Link
            href="/gallery"
            className="inline-flex min-h-11 items-center rounded-md px-2.5 text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:min-h-9"
          >
            {t("gallery")}
          </Link>
          <Link
            href="/studio"
            className="inline-flex min-h-11 items-center rounded-md px-2.5 text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:min-h-9"
          >
            {t("studio")}
          </Link>
          <Link
            href="/privacy"
            className="inline-flex min-h-11 items-center rounded-md px-2.5 text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:min-h-9"
          >
            {t("privacy")}
          </Link>
        </nav>
      </div>
    </footer>
  ) : null;

  const chrome = (node: React.ReactNode) => {
    const shown = isCaptureLocked || isBareChromePath(activePath) ? null : node;
    if (activePath !== undefined) return shown;
    return (
      <React.Suspense fallback={shown}>
        <RouterChromeGate captureLocked={isCaptureLocked} lockOverridden={isLockOverridden}>
          {node}
        </RouterChromeGate>
      </React.Suspense>
    );
  };

  return (
    <RoomNavigationLockContext.Provider value={contextValue}>
      <div
        data-slot="app-shell"
        data-capture-locked={lockKnown ? String(isCaptureLocked) : undefined}
        data-shell-chrome={lockKnown ? chromeState : undefined}
        className={cn(
          "flex min-h-screen flex-col overflow-x-clip bg-background text-foreground",
          className,
        )}
      >
        {chrome(headerNode)}

        {!hideOfflineBanner ? <OfflineBanner /> : null}

        <div data-slot="app-shell-content" className="flex flex-1 flex-col">
          {children}
        </div>

        {chrome(footerNode)}
      </div>
    </RoomNavigationLockContext.Provider>
  );
}

export { AppShell };
