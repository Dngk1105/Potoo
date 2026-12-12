import * as React from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Card, CardContent, CardHeader } from "@/core/ui";
import { LoginForm } from "../_components/login-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("shell.metadata.login");
  return {
    title: t("title"),
    description: t("description"),
    // What a chat shows for an invite link: its crawler is sent here to sign in.
    openGraph: { title: t("shareTitle"), description: t("shareDescription") },
  };
}

function LoginFallback() {
  return (
    <Card variant="elevated" className="w-full animate-pulse">
      <CardHeader className="space-y-3">
        <div className="h-5 w-24 rounded-full bg-muted" />
        <div className="h-7 w-40 rounded-md bg-muted" />
        <div className="h-4 w-full rounded-md bg-muted" />
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="h-12 w-full rounded-lg bg-muted" />
        <div className="h-11 w-full rounded-md bg-muted" />
        <div className="h-11 w-full rounded-md bg-muted" />
        <div className="h-12 w-full rounded-full bg-muted" />
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <React.Suspense fallback={<LoginFallback />}>
      <LoginForm />
    </React.Suspense>
  );
}
