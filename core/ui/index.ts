// Shared design system primitives and helpers for Phô tô bút.
export { cn } from "./utils";

export { Button, buttonVariants, type ButtonProps } from "./button";
export { ClickBurst, spawnBurst, spawnCornerCannons } from "./click-burst";
export { PointerFx, staggerIn } from "./pointer-fx";
export { chipFeedback, tileGleam, tileTing } from "./item-fx";
export { Chip, type ChipProps } from "./chip";
export { ProgressPill, type ProgressPillProps } from "./progress-pill";
export { Input, type InputProps } from "./input";
export { Loading, type LoadingProps } from "./loading";
export {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  cardVariants,
  type CardProps,
} from "./card";
export { Badge, badgeVariants, type BadgeProps } from "./badge";
export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
  type DialogContentProps,
} from "./dialog";
export {
  clearToasts,
  dismissToast,
  Toast,
  toast,
  Toaster,
  ToastProvider,
  ToastViewport,
  toastVariants,
  useToast,
  type ToastContextValue,
  type ToastInput,
  type ToastItem,
  type ToastProps,
  type ToastVariant,
} from "./toast";
export {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
  type DropdownMenuItemProps,
} from "./dropdown-menu";
export { Tabs, TabsContent, TabsList, TabsTrigger } from "./tabs";
export {
  FolderTabs,
  FolderTabsContent,
  FolderTabsList,
  FolderTabsTrigger,
  type FolderTabsContentProps,
  type FolderTabsListProps,
  type FolderTabsProps,
  type FolderTabsSurface,
  type FolderTabsTriggerProps,
} from "./folder-tabs";
export { resolveActiveStepIndex, StepBar, type StepBarItem, type StepBarProps } from "./step-bar";
export {
  applyBoothThemeToDocument,
  BOOTH_THEMES,
  BOOTH_THEME_ASSET_ID,
  BOOTH_THEME_STORAGE_KEY,
  fireHomeIrisRipple,
  fireHomeShockwave,
  isBoothThemeKey,
  readStoredBoothTheme,
  setBoothTheme,
  useBoothTheme,
  type BoothThemeKey,
} from "./booth-theme";
export {
  applyThemeToDocument,
  readStoredTheme,
  resolveClientTheme,
  setTheme,
  THEME_INIT_SCRIPT,
  THEME_STORAGE_KEY,
  ThemeProvider,
  ThemeToggle,
  toggleTheme,
  useTheme,
  type Theme,
  type ThemeContextValue,
  type ThemeProviderProps,
  type ThemeToggleProps,
} from "./theme";
export {
  AppShell,
  RoomNavigationLockContext,
  RoomNavigationUnlock,
  getUserInitials,
  isActiveRoomCapturePath,
  isNavHrefActive,
  useRoomNavigationLock,
  type AppShellNavIcon,
  type AppShellNavItem,
  type AppShellProps,
  type AppShellUser,
  type RoomNavigationLockConfig,
  type RoomNavigationLockContextValue,
} from "./app-shell";
export { EmptyState, type EmptyStateProps, type EmptyStateTone } from "./empty-state";
export {
  OfflineBanner,
  readNavigatorOnline,
  subscribeNetworkStatus,
  useNetworkStatus,
  verifyOnlineReachable,
  type NetworkNavigatorLike,
  type NetworkWindowLike,
  type OfflineBannerProps,
} from "./offline-banner";
export {
  CameraPermissionGuide,
  detectCameraGuidePlatform,
  mapMediaErrorToReason,
  type CameraGuidePlatform,
  type CameraGuidePlatformSpec,
  type CameraPermissionErrorReason,
  type CameraPermissionGuideProps,
} from "./camera-permission-guide";
export { ShapeIcon, Viewfinder, type ViewfinderProps } from "./viewfinder";
export { SeatDots } from "./seat-dots";
