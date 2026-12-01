import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import { THEME_INIT_SCRIPT, ThemeProvider, Toaster, ToastProvider } from "@/core/ui";
import { AuthShell } from "./auth-shell";
import "./globals.css";

const montserrat = Montserrat({
  subsets: ["latin", "vietnamese"],
  variable: "--font-montserrat",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Phô tô bút",
  description:
    "Photobooth online cho nhóm bạn: tạo room, chụp cùng countdown, chỉnh strip và chia sẻ.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" suppressHydrationWarning className={montserrat.variable}>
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
