"use client";

import { useTranslations } from "next-intl";
import * as React from "react";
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
import {
  createLiveCutter,
  type FindFace,
  type LiveCut,
  type StagePerson,
} from "../vision/live-cut";
import { cutPlace } from "../vision/segment";
import { createReadout } from "./readout";

export type GroupStagePerson = Omit<StagePerson, "needsFace"> & {
  filter: StripFilter | null;
  accessories: StripAccessory[];
};

export type GroupStageProps = {
  doc: StripDoc;
  slotIndex: number;
  people: readonly GroupStagePerson[];
  findFace: FindFace;
  /** People whose shoulders do not fit in their picture, when that changes. */
  onTooClose?: (userIds: readonly string[]) => void;
  /** Kept up to date with where the face of each person is drawn. */
  spots?: React.RefObject<Map<string, { x: number; y: number }>>;
  className?: string;
};

/** On the longer side. */
const PIXELS = 960;
/** At most 20 pictures a second. */
const EVERY_MS = 50;
/** On a device too slow to wait for the masks; its camera pictures come at 20 a second at best. */
const EVERY_SLOW_MS = 66;
/** A slow device rests this share of the time it worked, so that a phone does not get hot. */
const REST = 0.5;
/** The first round includes downloading the models: never rest that long. */
const MAX_REST_MS = 250;
/** Nobody sees the stage: only look now and then whether that changed. */
const HIDDEN_MS = 250;
/** How often to look where someone is, and where their face is when they wear something. */
const MEASURE_MS = 400;
const FOLLOW_MS = 120;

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

/** Whether any of the element is on screen; always, where the browser cannot tell. */
function watchVisible(element: Element | null) {
  let onScreen = true;
  const observer =
    element && typeof IntersectionObserver === "function"
      ? new IntersectionObserver((entries) => {
          onScreen = entries.at(-1)?.isIntersecting ?? true;
        })
      : null;
  if (element) observer?.observe(element);
  return { isVisible: () => onScreen && !document.hidden, stop: () => observer?.disconnect() };
}

const asked = (person: GroupStagePerson, needsFace: boolean): StagePerson => ({
  ...person,
  needsFace,
});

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
    const cutter = createLiveCutter((picture) => latest().findFace(picture));
    const seen = watchVisible(canvas.current);
    /** Where everyone is now; `fromWorker` says in which of the two pictures. */
    const measured = new Map<string, { face: FaceBox; fromWorker: boolean; at: number }>();
    /** Where the face was last seen, for what they wear. */
    const followed = new Map<string, { face: FaceBox | null; at: number }>();
    const readout = createReadout();
    let draws = 0;
    let drawnAt = -Infinity;
    let drawn: Pick<GroupStageProps, "doc" | "people"> | null = null;
    /** Something changed since the last picture. */
    let pending = false;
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
    function measure(userId: string, face: FaceBox | null, fromWorker = false) {
      followed.set(userId, { face, at: performance.now() });
      pending = true;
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

    async function cutOne(person: GroupStagePerson): Promise<boolean> {
      const { userId } = person;
      const now = performance.now();
      const every = person.accessories.length > 0 ? FOLLOW_MS : MEASURE_MS;
      const needsFace = now - (followed.get(userId)?.at ?? -Infinity) >= every;
      const cut = await cutter.cut(asked(person, needsFace)).catch(() => null);
      if (stopped || cut === "same") return false;
      if (!cut) return cuts.delete(userId);
      if (cut.face) {
        followed.set(userId, { face: followed.get(userId)?.face ?? null, at: now });
        void cut.face.then((face) => {
          if (!stopped) measure(userId, face, cut.fromWorker);
        });
      }
      cuts.set(userId, cut);
      return true;
    }
    async function cutEveryone() {
      cutter.startRound(latest().people.map((person) => asked(person, false)));
      for (const person of latest().people) {
        const changed = await cutOne(person);
        if (stopped) return;
        // Whoever is ready shows at once instead of waiting for the slowest.
        if (changed && !cutter.figures().free && performance.now() - drawnAt >= EVERY_MS) draw();
        else pending ||= changed;
      }
      // Moving someone or another scene shows even when no camera has a new picture.
      const now = latest();
      if (pending || drawn?.doc !== now.doc || drawn.people !== now.people) draw();
      tellTooClose();
    }
    function draw() {
      const now = latest();
      drawnAt = performance.now();
      draws += 1;
      pending = false;
      drawn = now;
      const solo = soloSlot(now.doc, now.slotIndex, (userId) => {
        const person = now.people.find((one) => one.userId === userId);
        const cut = cuts.get(userId);
        return {
          filter: person?.filter ?? null,
          accessories: person?.accessories ?? [],
          anchor: anchorOf(person, cut),
          face: followed.get(userId)?.face ?? null,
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
      canvas.current.dataset.cutPlace = cutPlace();
    }
    async function loop() {
      if (!seen.isVisible()) {
        timer = setTimeout(() => void loop(), HIDDEN_MS);
        return;
      }
      const start = performance.now();
      await cutEveryone();
      if (stopped) return;
      const spent = performance.now() - start;
      const figures = cutter.figures();
      const videos = latest().people.map(({ video }) => video);
      readout?.show({ ...figures, draws, place: cutPlace(), videos });
      timer = setTimeout(
        () => void loop(),
        Math.max(
          (figures.free ? EVERY_SLOW_MS : EVERY_MS) - spent,
          Math.min(spent * REST, MAX_REST_MS),
        ),
      );
    }
    // The scene shows while the models download.
    draw();
    void loop();
    return () => {
      stopped = true;
      clearTimeout(timer);
      seen.stop();
      cutter.close();
      readout?.close();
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
