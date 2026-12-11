import * as React from "react";
import { describe, expect, test } from "vitest";
import { renderWithIntl, tr } from "@/core/i18n/test-utils";
import {
  FolderTabs,
  FolderTabsContent,
  FolderTabsList,
  FolderTabsTrigger,
  resolveActiveStepIndex,
  StepBar,
} from "./index";

describe("FolderTabs", () => {
  test("renders flat minimal monochrome tabs with >=44px targets and semantic tokens", () => {
    const html = renderWithIntl(
      <FolderTabs defaultValue="strips">
        <FolderTabsList aria-label="Danh mục lưu trữ">
          <FolderTabsTrigger value="strips" icon={<span>S</span>}>
            Strip gần đây
          </FolderTabsTrigger>
          <FolderTabsTrigger value="frames">Khung ảnh</FolderTabsTrigger>
          <FolderTabsTrigger value="notes">Ghi chú</FolderTabsTrigger>
        </FolderTabsList>
        <FolderTabsContent value="strips" ruled>
          <p>Danh sách strip của nhóm.</p>
        </FolderTabsContent>
        <FolderTabsContent value="frames">
          <p>Bộ sưu tập frame.</p>
        </FolderTabsContent>
        <FolderTabsContent value="notes">
          <p>Ghi chú buổi chụp.</p>
        </FolderTabsContent>
      </FolderTabs>,
    );

    expect(html).toContain('data-slot="folder-tabs"');
    expect(html).toContain('data-surface="folder"');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tab"');
    expect(html).toContain("min-h-11 min-w-11");
    expect(html).toContain("border-border");
    expect(html).toContain("bg-secondary");
    expect(html).toContain("bg-card");
    expect(html).toContain('data-ruled="true"');
    expect(html).not.toContain("paper-ruled");
    expect(html).toContain("Danh sách strip của nhóm.");
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  test("supports paper surface variant using background semantic tokens", () => {
    const html = renderWithIntl(
      <FolderTabs defaultValue="overview" surface="paper">
        <FolderTabsList>
          <FolderTabsTrigger value="overview">Tổng quan</FolderTabsTrigger>
        </FolderTabsList>
        <FolderTabsContent value="overview">Nội dung lưu trữ</FolderTabsContent>
      </FolderTabs>,
    );

    expect(html).toContain('data-surface="paper"');
    expect(html).toContain("bg-background");
    expect(html).toContain("Tổng quan");
    expect(html).toContain("Nội dung lưu trữ");
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});

const STEPS = [
  { id: "frame", number: "01", label: "Frame" },
  { id: "capture", number: "02", label: "Capture" },
  { id: "download", number: "03", label: "Download" },
];

describe("StepBar", () => {
  test("resolveActiveStepIndex handles 1-based numbers, step ids, numbers, and clamping", () => {
    expect(STEPS).toHaveLength(3);
    expect(resolveActiveStepIndex(STEPS, 1)).toBe(0);
    expect(resolveActiveStepIndex(STEPS, 2)).toBe(1);
    expect(resolveActiveStepIndex(STEPS, 3)).toBe(2);
    expect(resolveActiveStepIndex(STEPS, 99)).toBe(2);
    expect(resolveActiveStepIndex(STEPS, 0)).toBe(0);
    expect(resolveActiveStepIndex(STEPS, "capture")).toBe(1);
    expect(resolveActiveStepIndex(STEPS, "03")).toBe(2);
    expect(resolveActiveStepIndex(STEPS, "unknown")).toBe(0);
    expect(resolveActiveStepIndex([], 1)).toBe(-1);
  });

  test("renders 3 default steps, active highlight, back link, and room code copy slot", () => {
    const html = renderWithIntl(<StepBar currentStep={2} roomCode="POTOO-88" />);

    expect(html).toContain('data-slot="step-bar"');
    expect(html).toContain('href="/"');
    expect(html).toContain(tr("shell.ui.stepBar.back"));
    expect(html).toContain("01");
    expect(html).toContain(tr("shell.ui.stepBar.stepFrame"));
    expect(html).toContain("02");
    expect(html).toContain(tr("shell.ui.stepBar.stepCapture"));
    expect(html).toContain("03");
    expect(html).toContain(tr("shell.ui.stepBar.stepDownload"));
    expect(html).toContain("bg-primary");
    expect(html).toContain("text-primary-foreground");
    expect(html).toContain('data-step-id="frame" data-state="completed" data-locked="false"');
    expect(html).toContain(
      'data-step-id="capture" data-state="active" data-locked="false" aria-current="step"',
    );
    expect(html).toContain('data-step-id="download" data-state="upcoming" data-locked="false"');
    expect(html).toContain('data-slot="step-bar-room-code"');
    expect(html).toContain(tr("shell.ui.stepBar.roomCode"));
    expect(html).toContain("POTOO-88");
    expect(html).toContain('data-slot="step-bar-copy-button"');
    expect(html).toContain(tr("shell.ui.stepBar.copy"));
    expect(html).toContain("min-h-11");
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  test("supports interactive steps, hidden back button, and custom rightSlot", () => {
    const html = renderWithIntl(
      <StepBar
        currentStep="download"
        hideBack
        onStepSelect={() => {}}
        rightSlot={<span data-slot="custom-badge">Ready</span>}
      />,
    );

    expect(html).not.toContain('data-slot="step-bar-back"');
    expect(html).toContain(
      'data-step-id="download" data-state="active" data-locked="false" aria-current="step"',
    );
    expect(html).toContain("<button");
    expect(html).toContain('data-slot="custom-badge"');
    expect(html).not.toContain('data-slot="step-bar-room-code"');
  });

  test("disables completed steps in oneWay mode and supports sticky destructive Rời phòng button", () => {
    const html = renderWithIntl(
      <StepBar
        oneWay
        sticky
        currentStep="capture"
        backLabel="Rời phòng"
        backVariant="destructive"
        onBack={() => {}}
        onStepSelect={() => {}}
        roomCode="482 910"
      />,
    );

    expect(html).toContain('data-one-way="true"');
    expect(html).toContain("sticky top-0");
    expect(html).toContain('data-slot="step-bar-back-button"');
    expect(html).toContain("Rời phòng");
    expect(html).toContain('data-step-id="frame" data-state="completed" data-locked="true"');
    expect(html).toContain('disabled="" aria-disabled="true"');
    expect(html).toContain(
      'data-step-id="capture" data-state="active" data-locked="false" aria-current="step"',
    );
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});
