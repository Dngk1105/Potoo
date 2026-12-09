"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Camera, Loader2 } from "lucide-react";
import type { AuthPort } from "@/core/contracts";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  useToast,
} from "@/core/ui";
import { getBrowserAuthPort } from "@/app/auth-port";
import { startGoogleSignIn, submitEmailSignIn } from "../_lib/auth-actions";
import { sanitizeAuthNextPath } from "../_lib/auth-validation";
import { SAMPLE_ACCOUNTS, SAMPLE_LOGIN_ENABLED } from "../_lib/sample-accounts";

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
  const [isGooglePending, setIsGooglePending] = React.useState(false);
  const [pendingSample, setPendingSample] = React.useState<string | null>(null);

  const safeNext = sanitizeAuthNextPath(nextPath, "/");
  const isBusy = isGooglePending || pendingSample !== null;

  const resolveAuthPort = React.useCallback(
    () => (authPort !== undefined ? authPort : getBrowserAuthPort()),
    [authPort],
  );

  const handleSampleSignIn = async (account: (typeof SAMPLE_ACCOUNTS)[number]) => {
    setPendingSample(account.email);
    try {
      const outcome = await submitEmailSignIn(
        resolveAuthPort(),
        { email: account.email, password: account.password },
        safeNext,
      );
      if (!outcome.ok) {
        toast({
          title: "Đăng nhập thất bại",
          description: outcome.message,
          variant: "destructive",
        });
        return;
      }
      onNavigate?.(outcome.destination);
    } finally {
      setPendingSample(null);
    }
  };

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

        {SAMPLE_LOGIN_ENABLED ? (
          <div className="space-y-2" data-slot="sample-accounts">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Tài khoản mẫu (chỉ máy dev)
            </p>
            <div className="grid grid-cols-2 gap-2">
              {SAMPLE_ACCOUNTS.map((account) => (
                <Button
                  key={account.email}
                  type="button"
                  variant="outline"
                  disabled={isBusy}
                  data-slot="sample-signin-button"
                  onClick={() => {
                    void handleSampleSignIn(account);
                  }}
                >
                  {pendingSample === account.email ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  ) : null}
                  <span>{account.label}</span>
                </Button>
              ))}
            </div>
          </div>
        ) : null}
      </CardContent>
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
