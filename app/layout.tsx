import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Nunito, Nunito_Sans } from "next/font/google";
import { FxProvider } from "@/core/fx";
import { ClickBurst, PointerFx, ThemeProvider, Toaster, ToastProvider } from "@/core/ui";
import { AuthShell } from "./auth-shell";
import { PerformanceVitals } from "./performance-vitals";
import { ThemeInitScript } from "./theme-init-script";
import "./globals.css";

const body = Nunito_Sans({
  subsets: ["latin", "vietnamese"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-body",
  display: "swap",
});

const heading = Nunito({
  subsets: ["latin", "vietnamese"],
  weight: ["700", "800", "900"],
  variable: "--font-heading",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("shell.metadata.layout");
  return {
    title: t("title"),
    description: t("description"),
    openGraph: { siteName: t("title"), locale: "vi_VN", type: "website" },
  };
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" suppressHydrationWarning className={`${body.variable} ${heading.variable}`}>
      <head>
        <ThemeInitScript />
      </head>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <PerformanceVitals />
        <NextIntlClientProvider>
          <ThemeProvider>
            <ToastProvider>
              <FxProvider>
                <AuthShell>{children}</AuthShell>
              </FxProvider>
              <Toaster />
              <ClickBurst />
              <PointerFx />
            </ToastProvider>
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
