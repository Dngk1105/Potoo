"use client";

import { Camera, Download, Images, Lock, Pencil, Save } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  EmptyState,
  staggerIn,
  useToast,
} from "@/core/ui";
import { RoomHeader } from "@/modules/room";
import {
  canvasToPng,
  downloadBlob,
  drawStrip,
  fetchStrip,
  fetchOwnStrips,
  fetchRoomStrips,
  saveStrip,
  type ListedStrip,
} from "@/modules/strip";
import { timeLeft, ttlTier, type TtlTier } from "../logic/time-left";
import { StripDialog } from "./strip-dialog";
import { sourceOf, StripOpener, StripThumbnail } from "./strip-thumbnail";

const TTL_BADGE = { ok: "outline", warn: "stamp", urgent: "urgent" } as const satisfies Record<
  TtlTier,
  string
>;
import { byDay, stripAlt } from "../logic/when";

type CardsProps = {
  roomId?: string;
  onSaved: (id: string) => void;
  onDeleted: (id: string) => void;
};

function StripCard({ strip, roomId, onSaved, onDeleted }: CardsProps & { strip: ListedStrip }) {
  const t = useTranslations("gallery.stripCard");
  const [open, setOpen] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();
  const [busy, setBusy] = React.useState<"save" | "edit" | "png" | null>(null);
  // Only the unsaved strips of an ended room carry a deadline.
  const left = strip.saved ? null : timeLeft(strip.expiresAt);
  const tier = ttlTier(strip.expiresAt);

  const save = async () => {
    setBusy("save");
    try {
      await saveStrip(strip.id);
      onSaved(strip.id);
      toast({ title: t("savedTitle"), description: t("savedDescription") });
    } catch {
      toast({
        title: t("saveFailedTitle"),
        description: t("retryLater"),
        variant: "destructive",
      });
    } finally {
      setBusy(null);
    }
  };

  /** Edits happen on one's own copy, so a strip that is not saved yet gets saved first. */
  const edit = async () => {
    setBusy("edit");
    try {
      const id = await saveStrip(strip.id);
      onSaved(strip.id);
      const base = roomId ? `/room/${roomId}` : "";
      router.push(`${base}/studio?stripId=${id}`);
    } catch {
      toast({
        title: t("studioFailedTitle"),
        description: t("retryLater"),
        variant: "destructive",
      });
    } finally {
      setBusy(null);
    }
  };

  const download = async () => {
    setBusy("png");
    try {
      // The list only loads thumbnails; the PNG needs the full-size shots.
      const full = await fetchStrip(strip.id, { roomId });
      if (!full) throw new Error("Strip is not available");
      const canvas = await drawStrip(full.doc, sourceOf(full), {
        background: "#ffffff",
        complete: true,
      });
      downloadBlob(await canvasToPng(canvas), `photobooth-${strip.id.slice(0, 8)}.png`);
    } catch {
      toast({
        title: t("downloadFailedTitle"),
        description: t("retryLater"),
        variant: "destructive",
      });
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card
      data-slot="gallery-strip-card"
      data-strip-id={strip.id}
      data-tilt
      className="flex flex-col nth-[3n+1]:bg-accent nth-[3n+2]:bg-mint-soft nth-[3n]:bg-mango-soft"
    >
      <CardContent className="flex flex-1 flex-col items-center justify-center gap-3 p-3">
        {strip.mine ? (
          <StripOpener
            dataSlot="gallery-open"
            label={t("open", { alt: stripAlt(strip.createdAt, strip.doc?.members?.length ?? 1) })}
            onOpen={() => setOpen(true)}
          >
            <StripThumbnail strip={strip} />
          </StripOpener>
        ) : (
          <div className="flex aspect-3/5 w-full flex-col items-center justify-center gap-2 rounded-md border border-dashed text-sm text-muted-foreground">
            <Lock className="size-5" aria-hidden="true" />
            <span>{t("hidden")}</span>
          </div>
        )}
        <div className="flex flex-wrap justify-center gap-1.5">
          {strip.saved && roomId ? <Badge variant="secondary">{t("savedBadge")}</Badge> : null}
          {left ? (
            <Badge
              data-tier={tier}
              data-slot="stamp"
              variant={TTL_BADGE[tier]}
              className="rounded-[10px]"
            >
              {t("expiring", { left })}
            </Badge>
          ) : null}
        </div>
      </CardContent>
      {strip.mine ? (
        <CardFooter className="flex flex-wrap gap-1.5 px-3 pb-3">
          {!strip.saved ? (
            <Button
              type="button"
              size="sm"
              variant="mint"
              className="w-full px-2"
              disabled={busy !== null}
              onClick={save}
              data-slot="gallery-save-button"
            >
              <Save className="size-4" aria-hidden="true" />
              <span>{t("save")}</span>
            </Button>
          ) : null}
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="flex-1 px-2"
            disabled={busy !== null}
            onClick={edit}
            data-slot="gallery-edit-button"
          >
            <Pencil className="hidden size-4 sm:block" aria-hidden="true" />
            <span>{t("edit")}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="flex-1 px-2"
            disabled={busy !== null}
            onClick={download}
            data-slot="gallery-download-button"
          >
            <Download className="hidden size-4 sm:block" aria-hidden="true" />
            <span>{t("download")}</span>
          </Button>
        </CardFooter>
      ) : null}
      {open ? (
        <StripDialog
          strip={strip}
          roomId={roomId}
          onSave={strip.saved ? null : () => void save()}
          busy={busy !== null}
          onEdit={() => void edit()}
          onClose={() => setOpen(false)}
          onDeleted={() => onDeleted(strip.id)}
        />
      ) : null}
    </Card>
  );
}

type State =
  { status: "loading" } | { status: "error" } | { status: "ready"; strips: ListedStrip[] };

/** Saved strips at a time. */
const PAGE = 24;

const loadFirst = (roomId: string | undefined, signal: AbortSignal) =>
  roomId ? fetchRoomStrips(roomId, signal) : fetchOwnStrips({ limit: PAGE }, signal);

const savedOf = (strips: readonly ListedStrip[]) => strips.filter(({ saved }) => saved);

function useStrips(roomId?: string) {
  const [state, setState] = React.useState<State>({ status: "loading" });
  const [tries, setTries] = React.useState(0);
  /** Whether there are older ones. */
  const [hasMore, setHasMore] = React.useState(false);
  React.useEffect(() => {
    const controller = new AbortController();
    loadFirst(roomId, controller.signal)
      .then((strips) => {
        setState({ status: "ready", strips });
        setHasMore(!roomId && savedOf(strips).length === PAGE);
      })
      .catch((error: unknown) => {
        if ((error as Error).name !== "AbortError") setState({ status: "error" });
      });
    return () => controller.abort();
  }, [roomId, tries]);

  const change = (next: (strips: ListedStrip[]) => ListedStrip[]) =>
    setState((prev) =>
      prev.status === "ready" ? { status: "ready", strips: next(prev.strips) } : prev,
    );

  async function loadMore(): Promise<boolean> {
    if (state.status !== "ready") return false;
    // One just saved carries the date of the group's strip and may be older than the rest.
    const last = savedOf(state.strips)
      .filter(({ kind }) => kind === "personal")
      .at(-1);
    if (!last) return false;
    try {
      const older = await fetchOwnStrips({ limit: PAGE, before: last.createdAt });
      change((strips) => [...strips, ...older]);
      setHasMore(older.length === PAGE);
      return true;
    } catch {
      return false;
    }
  }

  return {
    state,
    hasMore,
    loadMore,
    markSaved: (id: string) =>
      change((strips) => strips.map((s) => (s.id === id ? { ...s, saved: true } : s))),
    remove: (id: string) => change((strips) => strips.filter((s) => s.id !== id)),
    retry() {
      setState({ status: "loading" });
      setTries((count) => count + 1);
    },
  };
}

function StripCards({
  label,
  strips,
  ...actions
}: CardsProps & { label: string; strips: readonly ListedStrip[] }) {
  const grid = React.useRef<HTMLElement>(null);
  // Cards come in one after another when the grid first shows.
  React.useEffect(() => staggerIn(grid.current), []);
  return (
    <section
      ref={grid}
      aria-label={label}
      data-slot="gallery-grid"
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 2xl:grid-cols-6"
    >
      {strips.map((strip) => (
        <StripCard key={strip.id} strip={strip} {...actions} />
      ))}
    </section>
  );
}

/** The caller's strips. Those not saved yet come first: they go away some time. */
function OwnStrips({ strips, ...actions }: CardsProps & { strips: readonly ListedStrip[] }) {
  const t = useTranslations("gallery.ownStrips");
  const unsaved = strips.filter(({ saved }) => !saved);
  return (
    <>
      {unsaved.length > 0 ? (
        <div data-slot="gallery-unsaved" className="flex flex-col gap-3">
          <div>
            <h2 className="font-display text-xl">{t("unsavedHeading")}</h2>
            <p className="text-sm text-muted-foreground">
              {t("unsavedNote", { count: unsaved.length })}
            </p>
          </div>
          {unsaved.length > 1 ? <SaveAll strips={unsaved} onSaved={actions.onSaved} /> : null}
          <StripCards label={t("unsavedLabel")} strips={unsaved} {...actions} />
        </div>
      ) : null}
      {byDay(savedOf(strips)).map(({ day, items }) => (
        <div key={day} className="flex flex-col gap-3">
          <h2 className="font-display text-xl">{day}</h2>
          <StripCards label={t("dayGroupLabel", { day })} strips={items} {...actions} />
        </div>
      ))}
    </>
  );
}

function SaveAll({
  strips,
  onSaved,
}: {
  strips: readonly ListedStrip[];
  onSaved: (id: string) => void;
}) {
  const t = useTranslations("gallery.saveAll");
  const [busy, setBusy] = React.useState(false);
  const { toast } = useToast();
  async function saveAll() {
    setBusy(true);
    let failed = 0;
    for (const { id } of strips) {
      try {
        await saveStrip(id);
        onSaved(id);
      } catch {
        failed++;
      }
    }
    setBusy(false);
    if (failed > 0)
      toast({
        title: t("failed", { failed }),
        variant: "destructive",
      });
    else toast({ title: t("done") });
  }
  return (
    <Button
      type="button"
      variant="mint"
      className="self-start"
      data-slot="gallery-save-all"
      disabled={busy}
      onClick={() => void saveAll()}
    >
      <Save className="size-4" aria-hidden="true" />
      {busy ? t("saving") : t("saveAll")}
    </Button>
  );
}

function MoreButton({ onLoad }: { onLoad: () => Promise<boolean> }) {
  const t = useTranslations("gallery.moreButton");
  const [busy, setBusy] = React.useState(false);
  const { toast } = useToast();
  async function load() {
    setBusy(true);
    if (!(await onLoad())) toast({ title: t("failed"), variant: "destructive" });
    setBusy(false);
  }
  return (
    <Button
      type="button"
      variant="outline"
      className="self-center"
      data-slot="gallery-more"
      disabled={busy}
      onClick={() => void load()}
    >
      {busy ? t("loading") : t("label")}
    </Button>
  );
}

function CardsLoading() {
  const t = useTranslations("gallery.cardsLoading");
  return (
    <div
      role="status"
      aria-label={t("label")}
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 2xl:grid-cols-6"
    >
      {[0, 1, 2, 3].map((index) => (
        <div
          key={index}
          className="aspect-3/5 animate-pulse rounded-xl bg-muted motion-reduce:animate-none"
        />
      ))}
    </div>
  );
}

function Grid({ roomId, empty }: { roomId?: string; empty: React.ReactNode }) {
  const t = useTranslations("gallery.grid");
  const { state, hasMore, loadMore, markSaved, remove, retry } = useStrips(roomId);
  if (state.status === "loading") return <CardsLoading />;
  if (state.status === "error")
    return (
      <EmptyState
        title={t("errorTitle")}
        description={t("errorDescription")}
        action={
          <Button type="button" variant="mint" onClick={retry}>
            {t("retry")}
          </Button>
        }
      />
    );
  if (state.strips.length === 0) return empty;
  const cards = { strips: state.strips, roomId, onSaved: markSaved, onDeleted: remove };
  if (roomId) return <StripCards label={t("listLabel")} {...cards} />;
  return (
    <>
      <OwnStrips {...cards} />
      {hasMore ? <MoreButton onLoad={loadMore} /> : null}
    </>
  );
}

/** Gallery of one room. `app/room/[id]/(call)/gallery/page.tsx` mounts it with the room id. */
export function RoomGallery({ roomId }: { roomId: string }) {
  const t = useTranslations("gallery.roomGallery");
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 pt-3 pb-5 sm:px-6 sm:pt-5">
      <RoomHeader place="gallery" />
      <h1 className="font-display text-2xl sm:text-4xl">{t("heading")}</h1>
      <Grid
        roomId={roomId}
        empty={
          <EmptyState
            icon={<Images className="size-6" aria-hidden="true" />}
            title={t("emptyTitle")}
            description={t("emptyDescription")}
          />
        }
      />
    </main>
  );
}

/** The signed-in user's strips. */
export function PersonalGallery() {
  const t = useTranslations("gallery.personalGallery");
  return (
    <main
      data-slot="gallery-page"
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10"
    >
      <header className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-3xl sm:text-5xl">{t("heading")}</h1>
        <Button asChild>
          <Link href="/room/new">
            <Camera className="size-4" aria-hidden="true" />
            <span>{t("newStrip")}</span>
          </Link>
        </Button>
      </header>
      <Grid
        empty={
          <EmptyState
            icon={<Images className="size-6" aria-hidden="true" />}
            title={t("emptyTitle")}
            description={t("emptyDescription")}
          />
        }
      />
    </main>
  );
}
