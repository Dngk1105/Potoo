import * as React from "react";
import type { Metadata } from "next";
import { Card, CardContent, CardHeader } from "@/core/ui";
import { LoginForm } from "../_components/login-form";

export const metadata: Metadata = {
  title: "Đăng nhập · Phô tô bút",
  description: "Đăng nhập vào Phô tô bút bằng email hoặc Google.",
};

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
