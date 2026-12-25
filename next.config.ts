import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { securityHeaders } from "./security-headers";

const nextConfig: NextConfig = {
  headers: async () => [
    {
      source: "/:path*",
      headers: securityHeaders({
        supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
        livekitUrl: process.env.NEXT_PUBLIC_LIVEKIT_URL,
        dev: process.env.NODE_ENV === "development",
      }),
    },
    {
      // The version is in the path (core/vision).
      source: "/vision/:path*",
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    },
  ],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

const withNextIntl = createNextIntlPlugin("./core/i18n/request.ts");

export default withNextIntl(nextConfig);
