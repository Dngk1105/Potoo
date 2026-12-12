import type { Metadata } from "next";
import { Be_Vietnam_Pro, Montserrat, Paytone_One } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { ThemeProvider, Toaster, ToastProvider } from "@/core/ui";
import { AuthShell } from "./auth-shell";
import { ThemeInitScript } from "./theme-init-script";
import "./globals.css";

const montserrat = Montserrat({
  subsets: ["latin", "vietnamese"],
  variable: "--font-montserrat",
  display: "swap",
});

// Not used by the interface: strips draw text in these (studio fonts, the caption).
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
    <html
      lang="vi"
      suppressHydrationWarning
      className={`${montserrat.variable} ${body.variable} ${heading.variable}`}
    >
      <head>
        <ThemeInitScript />
      </head>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <NextIntlClientProvider>
          <ThemeProvider>
            <ToastProvider>
              <AuthShell>{children}</AuthShell>
              <Toaster />
            </ToastProvider>
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
