import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { ShotImage } from "./shot-image";

describe("ShotImage accessories (G7)", () => {
  test("renders app-relative accessories and ignores external URLs", () => {
    const html = renderToStaticMarkup(
      <svg>
        <ShotImage
          clipId="slot-0"
          href="https://signed.test/shot.jpg"
          image={{
            kind: "image",
            clip: { x: 0, y: 0, width: 400, height: 600, radius: 0 },
            src: { userId: "a", round: 1 },
            x: 0,
            y: 0,
            width: 400,
            height: 600,
            mirrored: false,
            cutOut: false,
            filter: null,
            face: { x: 0.5, y: 0.4, width: 0.3, height: 0.3, rotation: 0, aspect: 1 },
            accessories: [
              { id: "ok", asset: "/effects/hat.svg", x: 0, y: -0.6, scale: 1, rotation: 0 },
              {
                id: "evil-http",
                asset: "https://attacker.example/track.svg",
                x: 0,
                y: 0,
                scale: 1,
                rotation: 0,
              },
              {
                id: "evil-proto",
                asset: "//attacker.example/proto.svg",
                x: 0,
                y: 0,
                scale: 1,
                rotation: 0,
              },
            ],
          }}
        />
      </svg>,
    );
    expect(html).toContain('href="/effects/hat.svg"');
    expect(html).not.toContain("attacker.example");
  });
});
