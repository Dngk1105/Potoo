"use client";

import * as React from "react";
import { cn } from "@/core/ui";
import {
  buildRenderPlan,
  loadImage,
  paint,
  soloSlot,
  type FaceBox,
  type Picture,
  type StripAccessory,
  type StripDoc,
  type StripFilter,
} from "@/modules/strip";
import { letterboxFace } from "../logic/processed";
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
  className?: string;
};

/** On the longer side. */
const PIXELS = 960;
/** At most 20 pictures a second; a slow device rests as long as it works, up to a point. */
const EVERY_MS = 50;
/** The first round includes downloading the models: never rest that long. */
const MAX_REST_MS = 250;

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
export function GroupStage({ doc, slotIndex, people, findFace, className }: GroupStageProps) {
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const box = doc.frame.slots[slotIndex];
  const latest = React.useEffectEvent(() => ({ doc, slotIndex, people, findFace }));

  React.useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const cuts = new Map<string, LiveCut>();
    /** Of people who have not pressed READY yet: measured once, for now. */
    const measured = new Map<string, FaceBox>();
    const asset = createAssets(() => {
      if (!stopped) draw();
    });
    const anchorOf = (person: GroupStagePerson) =>
      person.anchor ?? measured.get(person.userId) ?? null;

    async function cutEveryone() {
      for (const person of latest().people) {
        const anchor = anchorOf(person);
        const needsFace = anchor === null || person.accessories.length > 0;
        const cut = await cutLive({ ...person, anchor, needsFace }, latest().findFace).catch(
          () => null,
        );
        if (stopped) return;
        if (cut?.face && !anchor) measured.set(person.userId, cut.face);
        if (cut) cuts.set(person.userId, cut);
        else cuts.delete(person.userId);
      }
    }
    function draw() {
      const now = latest();
      const solo = soloSlot(now.doc, now.slotIndex, (userId) => {
        const person = now.people.find((one) => one.userId === userId);
        const cut = cuts.get(userId);
        const rawAnchor = person ? anchorOf(person) : null;
        return {
          filter: person?.filter ?? null,
          accessories: person?.accessories ?? [],
          anchor: rawAnchor && cut?.fromWorker ? letterboxFace(rawAnchor) : rawAnchor,
          face: cut?.face ?? null,
        };
      });
      if (!solo || !canvas.current) return;
      drawStage(canvas.current, solo, cuts, asset);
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
      aria-label="Cả nhóm trong cảnh"
      width={Math.round(box.width * scale)}
      height={Math.round(box.height * scale)}
      className={cn("rounded-lg border border-border bg-strip-muted-surface", className)}
    />
  );
}
