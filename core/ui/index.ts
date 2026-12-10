// Shared design system primitives and helpers for Phô tô bút.
export { cn } from "./utils";

export { Button, buttonVariants, type ButtonProps } from "./button";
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
export {
  DEFAULT_STEP_BAR_ITEMS,
  resolveActiveStepIndex,
  StepBar,
  type StepBarItem,
  type StepBarProps,
} from "./step-bar";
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
  DEFAULT_APP_SHELL_NAV_ITEMS,
  DEFAULT_CAPTURE_LOCK_NOTICE,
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
  type NetworkNavigatorLike,
  type NetworkWindowLike,
  type OfflineBannerProps,
} from "./offline-banner";
export {
  CAMERA_ERROR_COPY,
  CAMERA_GUIDE_PLATFORMS,
  CameraPermissionGuide,
  detectCameraGuidePlatform,
  mapMediaErrorToReason,
  type CameraGuidePlatform,
  type CameraGuidePlatformSpec,
  type CameraPermissionErrorReason,
  type CameraPermissionGuideProps,
} from "./camera-permission-guide";
