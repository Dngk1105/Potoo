"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Camera, Eye, EyeOff, Loader2, MailCheck, UserPlus } from "lucide-react";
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
import { submitEmailSignUp } from "../_lib/auth-actions";
import {
  registerSchema,
  sanitizeAuthNextPath,
  type RegisterFormValues,
} from "../_lib/auth-validation";

export interface RegisterFormViewProps {
  nextPath?: string;
  initialConfirmationEmail?: string | null;
  authPort?: AuthPort | null;
  onNavigate?: (path: string) => void;
}

export function RegisterFormView({
  nextPath = "/",
  initialConfirmationEmail = null,
  authPort,
  onNavigate,
}: RegisterFormViewProps) {
  const { toast } = useToast();
  const [showPassword, setShowPassword] = React.useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false);
  const [confirmationEmail, setConfirmationEmail] = React.useState<string | null>(
    initialConfirmationEmail,
  );

  const safeNext = sanitizeAuthNextPath(nextPath, "/");
  const loginHref = safeNext !== "/" ? `/login?next=${encodeURIComponent(safeNext)}` : "/login";

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    mode: "onTouched",
    defaultValues: {
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const resolveAuthPort = React.useCallback(
    () => (authPort !== undefined ? authPort : getBrowserAuthPort()),
    [authPort],
  );

  const onSubmit = handleSubmit(async (values) => {
    const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost";
    const outcome = await submitEmailSignUp(resolveAuthPort(), values, origin, safeNext);

    if (!outcome.ok) {
      toast({
        title: "Đăng ký thất bại",
        description: outcome.message,
        variant: "destructive",
      });
      return;
    }

    if (outcome.status === "confirmation-required") {
      setConfirmationEmail(outcome.email);
      toast({
        title: "Kiểm tra hộp thư của bạn",
        description: `Liên kết xác nhận đã được gửi tới ${outcome.email}.`,
        variant: "accent",
      });
      return;
    }

    toast({
      title: "Đăng ký thành công",
      description: "Tài khoản đã sẵn sàng. Đang chuyển vào ứng dụng...",
      variant: "accent",
    });
    onNavigate?.(outcome.destination);
  });

  if (confirmationEmail) {
    return (
      <Card variant="elevated" className="w-full" data-slot="register-confirmation-card">
        <CardHeader className="space-y-3 pb-4">
          <div className="inline-flex size-12 items-center justify-center rounded-xl bg-accent text-accent-foreground">
            <MailCheck className="size-6" aria-hidden="true" />
          </div>
          <CardTitle className="font-display text-2xl tracking-tight">
            Kiểm tra email để xác nhận
          </CardTitle>
          <CardDescription>
            Phô tô bút đã gửi liên kết kích hoạt tới{" "}
            <span className="font-medium text-foreground">{confirmationEmail}</span>. Mở email và
            bấm vào liên kết để hoàn tất đăng ký.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-3">
          <p className="rounded-lg border border-border bg-muted/60 p-3 text-sm text-muted-foreground">
            Nếu chưa thấy email sau vài phút, kiểm tra thư mục Spam hoặc Quảng cáo trước khi thử
            đăng ký lại.
          </p>
          <Button asChild variant="pill" size="lg" className="w-full">
            <Link href={loginHref}>Quay lại trang đăng nhập</Link>
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            onClick={() => {
              setConfirmationEmail(null);
              reset();
            }}
          >
            Dùng email khác
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card variant="elevated" className="w-full" data-slot="register-card">
      <CardHeader className="space-y-2 pb-4">
        <Badge variant="secondary" className="w-fit gap-1.5">
          <Camera className="size-3.5" aria-hidden="true" />
          <span>Phô tô bút</span>
        </Badge>
        <CardTitle className="font-display text-2xl tracking-tight">Tạo tài khoản</CardTitle>
        <CardDescription>
          Đăng ký bằng email để tạo room, chỉnh strip trong studio và lưu gallery riêng.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={onSubmit} noValidate className="space-y-4" data-slot="register-form">
          <div className="space-y-1.5">
            <label htmlFor="register-email" className="block text-sm font-medium text-foreground">
              Email
            </label>
            <Input
              id="register-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="ban@example.com"
              disabled={isSubmitting}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "register-email-error" : undefined}
              {...register("email")}
            />
            {errors.email ? (
              <p id="register-email-error" role="alert" className="text-sm text-destructive">
                {errors.email.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="register-password"
              className="block text-sm font-medium text-foreground"
            >
              Mật khẩu
            </label>
            <div className="relative">
              <Input
                id="register-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Tối thiểu 6 ký tự"
                disabled={isSubmitting}
                className="pr-12"
                aria-invalid={Boolean(errors.password)}
                aria-describedby={
                  errors.password ? "register-password-error" : "register-password-hint"
                }
                {...register("password")}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={isSubmitting}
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
              <p id="register-password-error" role="alert" className="text-sm text-destructive">
                {errors.password.message}
              </p>
            ) : (
              <p id="register-password-hint" className="text-xs text-muted-foreground">
                Mật khẩu cần tối thiểu 6 ký tự.
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="register-confirm-password"
              className="block text-sm font-medium text-foreground"
            >
              Xác nhận mật khẩu
            </label>
            <div className="relative">
              <Input
                id="register-confirm-password"
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Nhập lại mật khẩu"
                disabled={isSubmitting}
                className="pr-12"
                aria-invalid={Boolean(errors.confirmPassword)}
                aria-describedby={
                  errors.confirmPassword ? "register-confirm-password-error" : undefined
                }
                {...register("confirmPassword")}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={isSubmitting}
                aria-label={showConfirmPassword ? "Ẩn mật khẩu xác nhận" : "Hiện mật khẩu xác nhận"}
                aria-pressed={showConfirmPassword}
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                className="absolute top-0 right-0 size-11 text-muted-foreground hover:text-foreground"
              >
                {showConfirmPassword ? (
                  <EyeOff className="size-4" aria-hidden="true" />
                ) : (
                  <Eye className="size-4" aria-hidden="true" />
                )}
              </Button>
            </div>
            {errors.confirmPassword ? (
              <p
                id="register-confirm-password-error"
                role="alert"
                className="text-sm text-destructive"
              >
                {errors.confirmPassword.message}
              </p>
            ) : null}
          </div>

          <Button
            type="submit"
            variant="pill"
            size="lg"
            className="w-full"
            disabled={isSubmitting}
            iconBadge={
              isSubmitting ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <UserPlus className="size-4" aria-hidden="true" />
              )
            }
          >
            {isSubmitting ? "Đang tạo tài khoản..." : "Đăng ký"}
          </Button>
        </form>
      </CardContent>

      <CardFooter className="flex-wrap justify-center border-t border-border pt-4 text-sm text-muted-foreground">
        <span>Đã có tài khoản?</span>
        <Link
          href={loginHref}
          data-slot="login-page-link"
          className="inline-flex min-h-11 items-center rounded-md px-2 font-medium text-primary underline-offset-4 transition-colors hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:min-h-9"
        >
          Đăng nhập
        </Link>
      </CardFooter>
    </Card>
  );
}

export function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeAuthNextPath(searchParams.get("next"), "/");

  const handleNavigate = React.useCallback(
    (destination: string) => {
      router.push(destination);
      router.refresh();
    },
    [router],
  );

  return <RegisterFormView nextPath={nextPath} onNavigate={handleNavigate} />;
}
