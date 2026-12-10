"use client";

import * as React from "react";
import Link from "next/link";
import { Images } from "lucide-react";
import { Button } from "@/core/ui";
import { fetchStrips, type ListedStrip } from "@/modules/strip";
import { StripThumbnail } from "./strip-thumbnail";

/**
 * Home page strip row. Renders nothing for a visitor who is not signed in (the API says 401),
 * so the home page needs no sign-in check of its own.
 */
export function RecentStrips({ limit = 6 }: { limit?: number }) {
  const [strips, setStrips] = React.useState<ListedStrip[] | null>(null);
  React.useEffect(() => {
    const controller = new AbortController();
    fetchStrips(undefined, controller.signal)
      .then((list) => setStrips(list.filter(({ saved }) => saved).slice(0, limit)))
      .catch(() => setStrips(null));
    return () => controller.abort();
  }, [limit]);

  if (!strips) return null;
  return (
    <section
      aria-label="Strip gần đây"
      data-slot="home-recent-strips"
      className="flex flex-col gap-4"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold">Strip gần đây</h2>
        <Button asChild variant="outline" size="sm" data-slot="home-gallery-link">
          <Link href="/gallery">
            <Images className="size-4" aria-hidden="true" />
            <span>Thư viện ảnh</span>
          </Link>
        </Button>
      </div>
      {strips.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Chưa có strip nào. Chụp xong và bấm Lưu, strip sẽ hiện ở đây.
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {strips.map((strip) => (
            <li key={strip.id}>
              <StripThumbnail strip={strip} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
