"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Camera, Eye, EyeOff, Loader2, LogIn } from "lucide-react";
import { useForm } from "react-hook-form";
import type { AuthPort } from "@/core/contracts";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Input,
  useToast,
} from "@/core/ui";
import { getBrowserAuthPort } from "@/app/auth-port";
import { startGoogleSignIn, submitEmailSignIn } from "../_lib/auth-actions";
import { loginSchema, sanitizeAuthNextPath, type LoginFormValues } from "../_lib/auth-validation";

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 shrink-0" fill="currentColor">
      <path d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.47-1.74 4.31-5.27 4.31-3.17 0-5.76-2.63-5.76-5.87s2.59-5.87 5.76-5.87c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.12 14.7 3.2 12.17 3.2 7.21 3.2 3.2 7.21 3.2 12.52s4.01 9.32 8.97 9.32c5.18 0 8.61-3.64 8.61-8.77 0-.59-.07-1.04-.15-1.97Z" />
    </svg>
  );
}

export interface LoginFormViewProps {
  nextPath?: string;
  authCallbackError?: boolean;
  authPort?: AuthPort | null;
  onNavigate?: (path: string) => void;
  onRedirect?: (url: string) => void;
}

export function LoginFormView({
  nextPath = "/",
  authCallbackError = false,
  authPort,
  onNavigate,
  onRedirect,
}: LoginFormViewProps) {
  const { toast } = useToast();
  const [showPassword, setShowPassword] = React.useState(false);
  const [isGooglePending, setIsGooglePending] = React.useState(false);

  const safeNext = sanitizeAuthNextPath(nextPath, "/");
  const registerHref =
    safeNext !== "/" ? `/register?next=${encodeURIComponent(safeNext)}` : "/register";

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    mode: "onTouched",
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const isBusy = isSubmitting || isGooglePending;

  const resolveAuthPort = React.useCallback(
    () => (authPort !== undefined ? authPort : getBrowserAuthPort()),
    [authPort],
  );

  const onSubmit = handleSubmit(async (values) => {
    const outcome = await submitEmailSignIn(resolveAuthPort(), values, safeNext);
    if (!outcome.ok) {
      toast({
        title: "Đăng nhập thất bại",
        description: outcome.message,
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Đăng nhập thành công",
      description: "Chào mừng bạn quay lại Phô tô bút.",
      variant: "accent",
    });
    onNavigate?.(outcome.destination);
  });

  const handleGoogleSignIn = async () => {
    setIsGooglePending(true);
    try {
      const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost";
      const outcome = await startGoogleSignIn(resolveAuthPort(), origin, safeNext);
      if (!outcome.ok) {
        toast({
          title: "Đăng nhập Google thất bại",
          description: outcome.message,
          variant: "destructive",
        });
        return;
      }

      if (outcome.status === "redirect") {
        if (onRedirect) {
          onRedirect(outcome.url);
        } else if (typeof window !== "undefined") {
          window.location.assign(outcome.url);
        }
        return;
      }

      onNavigate?.(outcome.destination);
    } finally {
      setIsGooglePending(false);
    }
  };

  return (
    <Card variant="elevated" className="w-full" data-slot="login-card">
      <CardHeader className="space-y-2 pb-4">
        <div className="flex items-center justify-between gap-2">
          <Badge variant="secondary" className="gap-1.5">
            <Camera className="size-3.5" aria-hidden="true" />
            <span>Phô tô bút</span>
          </Badge>
          {safeNext !== "/" ? <Badge variant="outline">Yêu cầu đăng nhập</Badge> : null}
        </div>
        <CardTitle className="font-display text-2xl tracking-tight">Đăng nhập</CardTitle>
        <CardDescription>
          Vào room cùng nhóm bạn, chụp theo countdown và lưu strip vào gallery.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        {authCallbackError ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>Phiên xác thực không hoàn tất. Vui lòng thử đăng nhập lại.</span>
          </div>
        ) : null}

        <Button
          type="button"
          variant="outline"
          size="lg"
          className="w-full"
          disabled={isBusy}
          data-slot="google-signin-button"
          onClick={() => {
            void handleGoogleSignIn();
          }}
        >
          {isGooglePending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <GoogleMark />
          )}
          <span>Đăng nhập với Google</span>
        </Button>

        <div className="relative flex items-center py-1" aria-hidden="true">
          <div className="flex-1 border-t border-border" />
          <span className="px-3 text-xs font-medium tracking-wide text-muted-foreground uppercase">
            hoặc dùng email
          </span>
          <div className="flex-1 border-t border-border" />
        </div>

        <form onSubmit={onSubmit} noValidate className="space-y-4" data-slot="login-form">
          <div className="space-y-1.5">
            <label htmlFor="login-email" className="block text-sm font-medium text-foreground">
              Email
            </label>
            <Input
              id="login-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="ban@example.com"
              disabled={isBusy}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "login-email-error" : undefined}
              {...register("email")}
            />
            {errors.email ? (
              <p id="login-email-error" role="alert" className="text-sm text-destructive">
                {errors.email.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="login-password" className="block text-sm font-medium text-foreground">
              Mật khẩu
            </label>
            <div className="relative">
              <Input
                id="login-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Nhập mật khẩu"
                disabled={isBusy}
                className="pr-12"
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? "login-password-error" : undefined}
                {...register("password")}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={isBusy}
                aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute top-0 right-0 size-11 text-muted-foreground hover:text-foreground"
              >
                {showPassword ? (
                  <EyeOff className="size-4" aria-hidden="true" />
                ) : (
                  <Eye className="size-4" aria-hidden="true" />
                )}
              </Button>
            </div>
            {errors.password ? (
              <p id="login-password-error" role="alert" className="text-sm text-destructive">
                {errors.password.message}
              </p>
            ) : null}
          </div>

          <Button
            type="submit"
            variant="pill"
            size="lg"
            className="w-full"
            disabled={isBusy}
            iconBadge={
              isSubmitting ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <LogIn className="size-4" aria-hidden="true" />
              )
            }
          >
            {isSubmitting ? "Đang đăng nhập..." : "Đăng nhập"}
          </Button>
        </form>
      </CardContent>

      <CardFooter className="flex-wrap justify-center border-t border-border pt-4 text-sm text-muted-foreground">
        <span>Chưa có tài khoản?</span>
        <Link
          href={registerHref}
          data-slot="register-link"
          className="inline-flex min-h-11 items-center rounded-md px-2 font-medium text-primary underline-offset-4 transition-colors hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:min-h-9"
        >
          Đăng ký ngay
        </Link>
      </CardFooter>
    </Card>
  );
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeAuthNextPath(searchParams.get("next"), "/");
  const authCallbackError = searchParams.get("auth") === "error";

  const handleNavigate = React.useCallback(
    (destination: string) => {
      router.push(destination);
      router.refresh();
    },
    [router],
  );

  return (
    <LoginFormView
      nextPath={nextPath}
      authCallbackError={authCallbackError}
      onNavigate={handleNavigate}
    />
  );
}
