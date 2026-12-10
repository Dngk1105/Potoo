import type { Metadata } from "next";
import { Be_Vietnam_Pro, Paytone_One } from "next/font/google";
import { THEME_INIT_SCRIPT, ThemeProvider, Toaster, ToastProvider } from "@/core/ui";
import { AuthShell } from "./auth-shell";
import "./globals.css";

const body = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
  display: "swap",
});

const heading = Paytone_One({
  subsets: ["latin", "vietnamese"],
  weight: "400",
  variable: "--font-heading",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Phô tô bút",
  description:
    "Photobooth online cho nhóm bạn: tạo room, chụp cùng countdown, chỉnh strip và gửi nhau.",
  openGraph: { siteName: "Phô tô bút", locale: "vi_VN", type: "website" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" suppressHydrationWarning className={`${body.variable} ${heading.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <ThemeProvider>
          <ToastProvider>
            <AuthShell>{children}</AuthShell>
            <Toaster />
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
