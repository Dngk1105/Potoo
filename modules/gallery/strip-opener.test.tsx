import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { StripOpener } from "./strip-thumbnail";

describe("StripOpener", () => {
  test("does not put a button inside a button when the thumbnail has its own", () => {
    const html = renderToStaticMarkup(
      <StripOpener label="Xem strip" onOpen={() => undefined}>
        <button type="button">Thử lại</button>
      </StripOpener>,
    );
    expect(html).toContain("Thử lại");
    expect(html).toContain('aria-label="Xem strip"');
    // A button that is opened and not yet closed when the next one starts is nested.
    expect(html.split("<button").length - 1).toBe(html.split("</button>").length - 1);
    expect(html).not.toMatch(/<button(?:(?!<\/button>)[\s\S])*<button/);
  });
});
