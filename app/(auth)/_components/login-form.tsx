"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import type { AuthPort } from "@/core/contracts";
import {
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
import {
  hiddenSampleAccount,
  SAMPLE_ACCOUNTS,
  SAMPLE_LOGIN_ENABLED,
  type SampleAccount,
} from "../_lib/sample-accounts";

/** The four-color Google "G", as the sign-in button needs it. */
function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="size-5 shrink-0">
      <path
        className="fill-google-red"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        className="fill-google-blue"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        className="fill-google-yellow"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        className="fill-google-green"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

export interface LoginFormViewProps {
  nextPath?: string;
  /** A hidden sample account to offer as well (e2e workers). */
  extraSample?: SampleAccount | null;
  authCallbackError?: boolean;
  authPort?: AuthPort | null;
  onNavigate?: (path: string) => void;
  onRedirect?: (url: string) => void;
}

export function LoginFormView({
  nextPath = "/",
  extraSample = null,
  authCallbackError = false,
  authPort,
  onNavigate,
  onRedirect,
}: LoginFormViewProps) {
  const t = useTranslations("shell.login");
  const { toast } = useToast();
  const [isGooglePending, setIsGooglePending] = React.useState(false);
  const [pendingSample, setPendingSample] = React.useState<string | null>(null);

  const safeNext = sanitizeAuthNextPath(nextPath, "/");
  // The address of a room: what an invite link opens.
  const invited = /^\/room\/[0-9a-f-]{36}/i.test(safeNext);
  const isBusy = isGooglePending || pendingSample !== null;

  const resolveAuthPort = React.useCallback(
    () => (authPort !== undefined ? authPort : getBrowserAuthPort()),
    [authPort],
  );

  const handleSampleSignIn = async (account: SampleAccount) => {
    setPendingSample(account.email);
    try {
      const outcome = await submitEmailSignIn(
        resolveAuthPort(),
        { email: account.email, password: account.password },
        safeNext,
      );
      if (!outcome.ok) {
        toast({
          title: t("sampleFailTitle"),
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
          title: t("googleFailTitle"),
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
        <CardTitle as="h1" className="text-2xl">
          {invited ? t("invitedTitle") : t("title")}
        </CardTitle>
        <CardDescription>{invited ? t("invitedDescription") : t("description")}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        {authCallbackError ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{t("callbackError")}</span>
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
          <span>{t("googleButton")}</span>
        </Button>

        {SAMPLE_LOGIN_ENABLED ? (
          <div className="space-y-2" data-slot="sample-accounts">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {t("sampleAccounts")}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {[...SAMPLE_ACCOUNTS, ...(extraSample ? [extraSample] : [])].map((account) => (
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
      extraSample={SAMPLE_LOGIN_ENABLED ? hiddenSampleAccount(searchParams.get("sample")) : null}
      authCallbackError={authCallbackError}
      onNavigate={handleNavigate}
    />
  );
}
