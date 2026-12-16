"use client";

import { Images } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { Button } from "@/core/ui";
import { fetchOwnStrips, type ListedStrip } from "@/modules/strip";
import { stripAlt } from "../logic/when";
import { StripDialog } from "./strip-dialog";
import { StripOpener, StripThumbnail } from "./strip-thumbnail";

/**
 * Home page strip row. Renders nothing for a visitor who is not signed in (the API says 401),
 * so the home page needs no sign-in check of its own.
 */
export function RecentStrips({ limit = 6 }: { limit?: number }) {
  const [strips, setStrips] = React.useState<ListedStrip[] | null>(null);
  const [open, setOpen] = React.useState<ListedStrip | null>(null);
  React.useEffect(() => {
    const controller = new AbortController();
    fetchOwnStrips({ limit }, controller.signal)
      .then((list) => setStrips(list.filter(({ saved }) => saved)))
      .catch(() => setStrips(null));
    return () => controller.abort();
  }, [limit]);

  if (!strips) return null;
  return (
    <>
      <Row strips={strips} onOpen={setOpen} />
      {open ? (
        <OpenStrip
          strip={open}
          onClose={() => setOpen(null)}
          onDeleted={() => {
            setStrips((all) => all?.filter(({ id }) => id !== open.id) ?? null);
            setOpen(null);
          }}
        />
      ) : null}
    </>
  );
}

type OpenStripProps = { strip: ListedStrip; onClose: () => void; onDeleted: () => void };

/** Only while one is open: that is when the router is needed. */
function OpenStrip({ strip, onClose, onDeleted }: OpenStripProps) {
  const router = useRouter();
  return (
    <StripDialog
      strip={strip}
      onSave={null}
      busy={false}
      onEdit={() => router.push(`/studio?stripId=${strip.id}`)}
      onClose={onClose}
      onDeleted={onDeleted}
    />
  );
}

function Row({
  strips,
  onOpen: setOpen,
}: {
  strips: readonly ListedStrip[];
  onOpen: (strip: ListedStrip) => void;
}) {
  const t = useTranslations("gallery.recentStripsRow");
  return (
    <section
      aria-label={t("sectionLabel")}
      data-slot="home-recent-strips"
      className="flex flex-col gap-4"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold">{t("heading")}</h2>
        <Button asChild variant="outline" size="sm" data-slot="home-gallery-link">
          <Link href="/gallery">
            <Images className="size-4" aria-hidden="true" />
            <span>{t("galleryLink")}</span>
          </Link>
        </Button>
      </div>
      {strips.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {strips.map((strip) => (
            <li key={strip.id}>
              <StripOpener
                label={t("open", {
                  alt: stripAlt(strip.createdAt, strip.doc?.members?.length ?? 1),
                })}
                onOpen={() => setOpen(strip)}
              >
                <StripThumbnail strip={strip} />
              </StripOpener>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
