"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/core/ui";
import {
  buildRenderPlan,
  loadImage,
  paint,
  soloSlot,
  standsAt,
  type FaceBox,
  type Picture,
  type StripAccessory,
  type StripDoc,
  type StripFilter,
} from "@/modules/strip";
import { letterboxFace } from "../logic/processed";
import { isTooClose, steadyFace } from "../logic/steady-face";
import { cutLive, type LiveCut, type StagePerson } from "../vision/live-cut";

export type GroupStagePerson = Omit<StagePerson, "needsFace"> & {
  filter: StripFilter | null;
  accessories: StripAccessory[];
};

export type GroupStageProps = {
  doc: StripDoc;
  slotIndex: number;
  people: readonly GroupStagePerson[];
  findFace: (picture: HTMLCanvasElement) => Promise<FaceBox | null>;
  /** People whose shoulders do not fit in their picture, when that changes. */
  onTooClose?: (userIds: readonly string[]) => void;
  /** Kept up to date with where the face of each person is drawn. */
  spots?: React.RefObject<Map<string, { x: number; y: number }>>;
  className?: string;
};

/** On the longer side. */
const PIXELS = 960;
/** At most 20 pictures a second; a slow device rests as long as it works, up to a point. */
const EVERY_MS = 50;
/** The first round includes downloading the models: never rest that long. */
const MAX_REST_MS = 250;
/** How often to look where someone is. */
const MEASURE_MS = 400;

/** Pictures of the theme; null the first time, until they are here. */
function createAssets(onLoaded: () => void) {
  const loaded = new Map<string, Picture | null>();
  return (path: string): Picture | null => {
    if (!loaded.has(path)) {
      loaded.set(path, null);
      if (path.startsWith("/")) {
        void loadImage(path).then((image) => {
          loaded.set(path, image);
          onLoaded();
        });
      }
    }
    return loaded.get(path) ?? null;
  };
}

function drawStage(
  canvas: HTMLCanvasElement,
  doc: StripDoc,
  cuts: ReadonlyMap<string, LiveCut>,
  asset: (path: string) => Picture | null,
) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const { width, height, commands } = buildRenderPlan(doc);
  const ratio = canvas.width / width;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  paint(context, commands, {
    shot: ({ src }) => cuts.get(src.userId)?.canvas ?? null,
    asset,
  });
}

/** One slot of a "shared" strip, live: everyone cut out of their video, standing in the scene. */
export function GroupStage({
  doc,
  slotIndex,
  people,
  findFace,
  onTooClose,
  spots,
  className,
}: GroupStageProps) {
  const t = useTranslations("studio.groupSlot.groupStage");
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const box = doc.frame.slots[slotIndex];
  const latest = React.useEffectEvent(() => ({
    doc,
    slotIndex,
    people,
    findFace,
    onTooClose,
    spots,
  }));

  React.useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const cuts = new Map<string, LiveCut>();
    /** Where everyone is now; `fromWorker` says in which of the two pictures. */
    const measured = new Map<string, { face: FaceBox; fromWorker: boolean; at: number }>();
    let tooClose = "";
    const asset = createAssets(() => {
      if (!stopped) draw();
    });
    /** The face to size and place a person by, in the picture that `cut` shows. */
    function anchorOf(person: GroupStagePerson | undefined, cut: LiveCut | undefined) {
      if (!person) return null;
      const fromWorker = cut?.fromWorker ?? false;
      const now = measured.get(person.userId);
      if (now && now.fromWorker === fromWorker) return now.face;
      return person.anchor && fromWorker ? letterboxFace(person.anchor) : person.anchor;
    }
    function measure(userId: string, { face, fromWorker = false }: LiveCut) {
      if (!face) return;
      const before = measured.get(userId);
      const same = before?.fromWorker === fromWorker ? before.face : undefined;
      measured.set(userId, { face: steadyFace(same, face), fromWorker, at: performance.now() });
    }
    function tellTooClose() {
      const ids = [...measured].filter(([, { face }]) => isTooClose(face)).map(([id]) => id);
      if (ids.join() === tooClose) return;
      tooClose = ids.join();
      latest().onTooClose?.(ids);
    }

    async function cutEveryone() {
      for (const person of latest().people) {
        const { userId } = person;
        const age = performance.now() - (measured.get(userId)?.at ?? -MEASURE_MS);
        const needsFace = age >= MEASURE_MS || person.accessories.length > 0;
        const cut = await cutLive({ ...person, needsFace }, latest().findFace).catch(() => null);
        if (stopped) return;
        if (cut) {
          measure(userId, cut);
          cuts.set(userId, cut);
        } else cuts.delete(userId);
      }
      tellTooClose();
    }
    function draw() {
      const now = latest();
      const solo = soloSlot(now.doc, now.slotIndex, (userId) => {
        const person = now.people.find((one) => one.userId === userId);
        const cut = cuts.get(userId);
        return {
          filter: person?.filter ?? null,
          accessories: person?.accessories ?? [],
          anchor: anchorOf(person, cut),
          face: cut?.face ?? null,
        };
      });
      if (!solo || !canvas.current) return;
      drawStage(canvas.current, solo, cuts, asset);
      now.spots?.current.clear();
      for (const { shot, placement, anchor } of solo.slots[0]!.layers)
        if (shot)
          now.spots?.current.set(shot.userId, standsAt(solo.frame.slots[0]!, placement, anchor));
      const worked = [...cuts].filter(([, cut]) => cut.fromWorker).map(([userId]) => userId);
      canvas.current.dataset.fromWorker = worked.join(" ");
    }
    async function loop() {
      const start = performance.now();
      await cutEveryone();
      if (stopped) return;
      draw();
      const spent = performance.now() - start;
      timer = setTimeout(
        () => void loop(),
        Math.max(EVERY_MS - spent, Math.min(spent, MAX_REST_MS)),
      );
    }
    // The scene shows while the models download.
    draw();
    void loop();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, []);

  if (!box) return null;
  const scale = PIXELS / Math.max(box.width, box.height);
  return (
    <canvas
      ref={canvas}
      data-slot="group-stage"
      role="img"
      aria-label={t("stageLabel")}
      width={Math.round(box.width * scale)}
      height={Math.round(box.height * scale)}
      className={cn("rounded-lg border border-border bg-strip-muted-surface", className)}
    />
  );
}
