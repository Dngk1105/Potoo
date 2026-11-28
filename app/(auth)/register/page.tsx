import * as React from "react";
import type { Metadata } from "next";
import { Card, CardContent, CardHeader } from "@/core/ui";
import { RegisterForm } from "../_components/register-form";

export const metadata: Metadata = {
  title: "Đăng ký · Phô tô bút",
  description: "Tạo tài khoản Phô tô bút để chụp ảnh nhóm và lưu gallery.",
};

function RegisterFallback() {
  return (
    <Card variant="elevated" className="w-full animate-pulse">
      <CardHeader className="space-y-3">
        <div className="h-5 w-24 rounded-full bg-muted" />
        <div className="h-7 w-44 rounded-md bg-muted" />
        <div className="h-4 w-full rounded-md bg-muted" />
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="h-11 w-full rounded-md bg-muted" />
        <div className="h-11 w-full rounded-md bg-muted" />
        <div className="h-11 w-full rounded-md bg-muted" />
        <div className="h-12 w-full rounded-full bg-muted" />
      </CardContent>
    </Card>
  );
}

export default function RegisterPage() {
  return (
    <React.Suspense fallback={<RegisterFallback />}>
      <RegisterForm />
    </React.Suspense>
  );
}
