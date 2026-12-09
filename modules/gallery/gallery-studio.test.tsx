import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, test } from "vitest";
import { ToastProvider } from "@/core/ui";
import { StudioEditorView } from "@/modules/studio";
import {
  GalleryView,
  createPersonalStripDraft,
  deletePersonalStripDraft,
  getPersonalStripDraft,
  listPersonalStripDrafts,
  resetPersonalStripDraftStore,
  updatePersonalStripCanvas,
} from "./index";

afterEach(() => {
  resetPersonalStripDraftStore();
});

describe("PersonalStripDraft store, GalleryView, and StudioEditorView", () => {
  test("creates, reads, updates canvas_json, and deletes personal strip drafts", () => {
    const created = createPersonalStripDraft({
      id: "draft-1",
      title: "Phiên 1 · 4 ảnh",
      roomId: "12345678-1234-4234-8234-123456789abc",
      roomCode: "482 910",
      framePresetId: "slots-4",
      frameLabel: "4 ảnh",
      slotCount: 4,
      shots: [
        {
          id: "shot-1",
          round: 1,
          slotIndex: 0,
          capturedAt: "12:00:01",
          dataUrl: null,
          effectId: "original",
        },
      ],
      ownerId: "user-1",
    });

    expect(created.canvasJson.version).toBe(1);
    expect(listPersonalStripDrafts("user-1")).toHaveLength(1);
    expect(getPersonalStripDraft("draft-1")?.title).toBe("Phiên 1 · 4 ảnh");

    const updated = updatePersonalStripCanvas("draft-1", {
      ...created.canvasJson,
      frameTone: "dark",
      filter: "bw",
      caption: "Hội bạn thân",
      stickers: [{ id: "stk-1", label: "BESTIES", xPercent: 30, yPercent: 25 }],
    });
    expect(updated?.canvasJson.frameTone).toBe("dark");
    expect(updated?.canvasJson.filter).toBe("bw");
    expect(updated?.canvasJson.stickers).toHaveLength(1);

    expect(deletePersonalStripDraft("draft-1")).toBe(true);
    expect(deletePersonalStripDraft("draft-1")).toBe(false);
    expect(listPersonalStripDrafts()).toHaveLength(0);
  });

  test("renders GalleryView empty state and populated draft cards without hardcoded hex colors", () => {
    const emptyHtml = renderToStaticMarkup(
      <ToastProvider>
        <GalleryView initialDrafts={[]} />
      </ToastProvider>,
    );
    expect(emptyHtml).toContain('data-slot="gallery-page"');
    expect(emptyHtml).toContain("Chưa có strip nào được lưu");
    expect(emptyHtml).toContain('href="/room"');
    expect(emptyHtml).not.toMatch(/#[0-9a-fA-F]{3,8}/);

    const draft = createPersonalStripDraft({
      id: "draft-gallery-1",
      title: "Strip kỷ niệm 6 ảnh",
      framePresetId: "slots-6",
      frameLabel: "6 ảnh",
      slotCount: 6,
      shots: [],
    });

    const populatedHtml = renderToStaticMarkup(
      <ToastProvider>
        <GalleryView initialDrafts={[draft]} />
      </ToastProvider>,
    );
    expect(populatedHtml).toContain('data-slot="gallery-strip-card"');
    expect(populatedHtml).toContain("Strip kỷ niệm 6 ảnh");
    expect(populatedHtml).toContain('href="/studio?stripId=draft-gallery-1"');
    expect(populatedHtml).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  test("renders StudioEditorView with personal frame/filter/sticker controls and two output buttons", () => {
    const emptyHtml = renderToStaticMarkup(
      <ToastProvider>
        <StudioEditorView initialDrafts={[]} />
      </ToastProvider>,
    );
    expect(emptyHtml).toContain('data-slot="studio-page"');
    expect(emptyHtml).toContain("Chưa có bản nháp nào để chỉnh sửa");

    const draft = createPersonalStripDraft({
      id: "draft-studio-1",
      title: "Phiên 2 · 4 ảnh",
      roomCode: "112 233",
      framePresetId: "slots-4",
      frameLabel: "4 ảnh",
      slotCount: 4,
      shots: [],
    });

    const editorHtml = renderToStaticMarkup(
      <ToastProvider>
        <StudioEditorView initialDrafts={[draft]} initialStripId={draft.id} />
      </ToastProvider>,
    );

    expect(editorHtml).toContain('data-slot="studio-page"');
    expect(editorHtml).toContain("Chỉnh ảnh cá nhân");
    expect(editorHtml).toContain('data-slot="studio-frame-tone-option"');
    expect(editorHtml).toContain('data-slot="studio-filter-option"');
    expect(editorHtml).toContain('data-slot="studio-add-sticker-button"');
    expect(editorHtml).toContain('data-slot="studio-save-draft-button"');
    expect(editorHtml).toContain("Lưu để sửa");
    expect(editorHtml).toContain('data-slot="studio-export-button"');
    expect(editorHtml).toContain("Xuất ảnh");
    expect(editorHtml).toContain("bg-strip-light-surface");
    expect(editorHtml).not.toMatch(/#[0-9a-fA-F]{3,8}/);

    // Dark frame tone uses fixed strip dark tokens (never theme-inverted bg-primary).
    const darkDraft = updatePersonalStripCanvas(draft.id, {
      ...draft.canvasJson,
      frameTone: "dark",
    })!;
    const darkEditorHtml = renderToStaticMarkup(
      <ToastProvider>
        <StudioEditorView initialDrafts={[darkDraft]} initialStripId={darkDraft.id} />
      </ToastProvider>,
    );
    expect(darkEditorHtml).toContain("bg-strip-dark-surface");
    expect(darkEditorHtml).toContain("text-strip-dark-ink");

    // SSR render without initialDrafts stays empty deterministically to avoid hydration mismatch.
    const ssrGalleryHtml = renderToStaticMarkup(
      <ToastProvider>
        <GalleryView />
      </ToastProvider>,
    );
    expect(ssrGalleryHtml).toContain("Chưa có strip nào được lưu");
  });
});
