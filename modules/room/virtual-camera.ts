import type { ParticipantRole } from "@/core/contracts";

export const VIRTUAL_CAMERA_DEFAULT_WIDTH = 640;
export const VIRTUAL_CAMERA_DEFAULT_HEIGHT = 360;
export const VIRTUAL_CAMERA_DEFAULT_FPS = 15;

export interface VirtualCameraOptions {
  readonly identity: string;
  readonly role?: ParticipantRole;
  readonly width?: number;
  readonly height?: number;
  readonly fps?: number;
}

export interface VirtualCameraHandle {
  readonly stream: MediaStream;
  readonly stop: () => void;
}

/**
 * Virtual canvas camera is allowed only outside production builds (development/test)
 * so production users always see CameraPermissionGuide when real camera access fails.
 */
export function canUseVirtualTestCamera(
  nodeEnv: string | undefined = process.env.NODE_ENV,
): boolean {
  return nodeEnv !== "production";
}

/** Deterministic 0..359 hue derived from participant identity so each test tab looks distinct. */
export function hashIdentityToHue(identity: string): number {
  let hash = 0;
  for (let index = 0; index < identity.length; index += 1) {
    hash = (hash * 31 + identity.charCodeAt(index)) % 360;
  }
  return Math.abs(hash);
}

function formatLiveClock(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  const tenths = Math.floor(date.getMilliseconds() / 100);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${tenths}`;
}

function truncateIdentity(identity: string, maxLength = 24): string {
  const trimmed = identity.trim() || "guest";
  return trimmed.length > maxLength ? `${trimmed.slice(0, maxLength - 1)}…` : trimmed;
}

/**
 * Create a live canvas-backed MediaStream (default 15fps) for multi-tab LiveKit testing on a single device.
 * Renders a distinct background per identity, role label, live clock, and gentle motion so WebRTC sends real keyframes.
 */
export function createVirtualCameraStream(options: VirtualCameraOptions): VirtualCameraHandle {
  if (typeof document === "undefined" || typeof window === "undefined") {
    throw new Error("Camera giả lập cần môi trường trình duyệt.");
  }

  const width = options.width ?? VIRTUAL_CAMERA_DEFAULT_WIDTH;
  const height = options.height ?? VIRTUAL_CAMERA_DEFAULT_HEIGHT;
  const fps = Math.max(1, Math.min(30, options.fps ?? VIRTUAL_CAMERA_DEFAULT_FPS));
  const canvas = document.createElement("canvas");
  if (typeof canvas.captureStream !== "function") {
    throw new Error("Trình duyệt không hỗ trợ canvas.captureStream().");
  }

  const context = canvas.getContext("2d", { alpha: false });
  if (!context) {
    throw new Error("Không khởi tạo được Canvas 2D cho camera giả lập.");
  }

  canvas.width = width;
  canvas.height = height;

  const hue = hashIdentityToHue(options.identity);
  const accentHue = (hue + 48) % 360;
  const displayName = truncateIdentity(options.identity);
  const roleLabel = options.role === "host" ? "HOST · TEST CAM" : "MEMBER · TEST CAM";

  let frameIndex = 0;
  const drawFrame = () => {
    frameIndex += 1;
    const phase = (frameIndex / fps) * Math.PI * 0.65;

    // Subtle dark tinted studio background unique to this participant.
    const gradient = context.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, `hsl(${hue}, 34%, 18%)`);
    gradient.addColorStop(1, `hsl(${accentHue}, 30%, 11%)`);
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, height);

    // Subtle animated orbit ring so WebRTC encoders continuously emit live video frames.
    const orbitX = width * 0.5 + Math.cos(phase) * (width * 0.24);
    const orbitY = height * 0.5 + Math.sin(phase * 1.3) * (height * 0.2);
    context.save();
    context.beginPath();
    context.arc(orbitX, orbitY, 54, 0, Math.PI * 2);
    context.fillStyle = `hsla(${accentHue}, 65%, 60%, 0.16)`;
    context.fill();
    context.lineWidth = 2;
    context.strokeStyle = `hsla(${hue}, 70%, 72%, 0.45)`;
    context.stroke();
    context.restore();

    // Framing guide border.
    context.strokeStyle = `hsla(${hue}, 35%, 85%, 0.25)`;
    context.lineWidth = 2;
    context.strokeRect(18, 18, width - 36, height - 36);

    // Role pill.
    context.fillStyle = `hsla(${hue}, 40%, 96%, 0.14)`;
    context.fillRect(32, 32, 210, 30);
    context.fillStyle = `hsl(${hue}, 25%, 94%)`;
    context.font = "600 13px sans-serif";
    context.textAlign = "left";
    context.textBaseline = "middle";
    context.fillText(roleLabel, 44, 47);

    // Center identity label.
    context.fillStyle = `hsl(0, 0%, 98%)`;
    context.font = "700 32px sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(displayName, width / 2, height / 2 - 14);

    // Live clock & frame indicator.
    context.fillStyle = `hsla(0, 0%, 92%, 0.85)`;
    context.font = "600 18px monospace";
    context.fillText(`${formatLiveClock()}  ·  #${frameIndex}`, width / 2, height / 2 + 28);

    // Animated pulse bar at bottom.
    const barMax = width - 80;
    const barProgress = ((Math.sin(phase * 1.5) + 1) / 2) * barMax;
    context.fillStyle = `hsla(0, 0%, 100%, 0.14)`;
    context.fillRect(40, height - 42, barMax, 6);
    context.fillStyle = `hsl(${accentHue}, 75%, 68%)`;
    context.fillRect(40, height - 42, Math.max(24, barProgress), 6);
  };

  drawFrame();

  const stream = canvas.captureStream(fps);
  const [videoTrack] = stream.getVideoTracks();
  if (!videoTrack || videoTrack.readyState !== "live") {
    for (const track of stream.getTracks()) {
      track.stop();
    }
    canvas.width = 0;
    canvas.height = 0;
    throw new Error("Không tạo được video track live từ canvas.captureStream().");
  }

  let released = false;
  let timerId: number | null = null;

  const releaseCanvas = () => {
    if (released) return;
    released = true;
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
    if (typeof videoTrack.removeEventListener === "function") {
      videoTrack.removeEventListener("ended", releaseCanvas);
    }
    canvas.width = 0;
    canvas.height = 0;
  };

  if (typeof videoTrack.addEventListener === "function") {
    videoTrack.addEventListener("ended", releaseCanvas);
  }

  timerId = window.setInterval(
    () => {
      if (videoTrack.readyState === "ended") {
        releaseCanvas();
        return;
      }
      drawFrame();
    },
    Math.max(16, Math.round(1000 / fps)),
  );

  return {
    stream,
    stop: () => {
      releaseCanvas();
      for (const track of stream.getTracks()) {
        if (track.readyState !== "ended") {
          track.stop();
        }
      }
    },
  };
}
