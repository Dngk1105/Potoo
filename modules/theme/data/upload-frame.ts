import type { SupabaseClient } from "@supabase/supabase-js";
import type { FrameManifest } from "@/core/contracts";
import { findSlots } from "../logic/find-slots";

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_SIDE = 2400;
const MIN_SIDE = 200;
const MAX_SLOTS = 24;

/** The message is for the person who picked the file. */
export class FrameFileError extends Error {}

/** Redraws the picture: never too large, and without the hidden data a file can carry. */
async function readPicture(file: File) {
  if (file.type !== "image/png") throw new FrameFileError("Chỉ nhận ảnh PNG.");
  if (file.size > MAX_BYTES) throw new FrameFileError("Ảnh quá nặng, tối đa 10 MB.");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new FrameFileError("Không đọc được ảnh này.");
  });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new FrameFileError("Trình duyệt không xử lý được ảnh.");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  if (Math.min(canvas.width, canvas.height) < MIN_SIDE)
    throw new FrameFileError(`Ảnh quá nhỏ, mỗi cạnh ít nhất ${MIN_SIDE} điểm ảnh.`);
  return { canvas, pixels: context.getImageData(0, 0, canvas.width, canvas.height).data };
}

function toPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not export PNG"))),
      "image/png",
    );
  });
}

/** Adds a frame only the signed-in user may choose. Returns its id. */
export async function uploadFrame(client: SupabaseClient, file: File): Promise<string> {
  const { canvas, pixels } = await readPicture(file);
  const { width, height } = canvas;
  const slots = findSlots(pixels, width, height);
  if (!slots.length)
    throw new FrameFileError("Ảnh không có lỗ trong suốt nào. Mỗi lỗ là chỗ của một ảnh chụp.");
  if (slots.length > MAX_SLOTS)
    throw new FrameFileError(`Ảnh có ${slots.length} lỗ, tối đa là ${MAX_SLOTS}.`);

  const { data } = await client.auth.getSession();
  if (!data.session) throw new FrameFileError("Bạn cần đăng nhập lại.");
  const id = crypto.randomUUID();
  const path = `assets/${data.session.user.id}/${id}.png`;
  const stored = await client.storage
    .from("media")
    .upload(path, await toPng(canvas), { contentType: "image/png" });
  if (stored.error) throw stored.error;
  const manifest: FrameManifest = { version: 1, width, height, overlay: path, slots };
  const name =
    file.name
      .replace(/\.png$/i, "")
      .trim()
      .slice(0, 40) || "Frame của tôi";
  const { error } = await client.from("assets").insert({
    id,
    owner_id: data.session.user.id,
    kind: "frame",
    name,
    storage_path: path,
    visibility: "private",
    manifest,
  });
  if (error) throw error;
  return id;
}
