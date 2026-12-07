import type { Prepared } from "./types";

export const MAX_SECONDS = 10;
const MAX_VIDEO = 40 * 1024 * 1024;
type Source = HTMLImageElement | HTMLVideoElement | HTMLCanvasElement;

/** Redraws at a smaller size. This also strips hidden data such as GPS location. */
export function toJpeg(src: Source, w: number, h: number, max: number, quality: number): Promise<Blob> {
  const scale = Math.min(1, max / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  canvas.getContext("2d")!.drawImage(src, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not read that photo."))), "image/jpeg", quality));
}

export function loadImage(url: string, cors = false): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (cors) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not open that photo."));
    img.src = url;
  });
}

export async function preparePhoto(src: Source, w: number, h: number, takenOn: string): Promise<Prepared> {
  const [media, thumb] = await Promise.all([toJpeg(src, w, h, 1600, 0.82), toJpeg(src, w, h, 480, 0.72)]);
  return { kind: "photo", media, thumb, takenOn };
}

async function posterFrame(url: string, checkLength: boolean): Promise<Blob> {
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  const wait = (event: string, ms: number) => new Promise<boolean>((resolve) => {
    v.addEventListener(event, () => resolve(true), { once: true });
    v.addEventListener("error", () => resolve(false), { once: true });
    setTimeout(() => resolve(false), ms);
  });
  const ready = wait("loadeddata", 8000);
  v.src = url;
  v.load();
  // iPhones only load video frames once playback starts.
  v.play().catch(() => {});
  const loaded = await ready;
  if (checkLength && !Number.isFinite(v.duration)) throw new Error("This phone can't read that video. Try recording it in the app.");
  if (checkLength && v.duration > MAX_SECONDS + 0.9) {
    throw new Error(`Videos can be up to ${MAX_SECONDS} seconds. Trim it in your photos app first.`);
  }
  v.pause();
  if (loaded && v.videoWidth) return toJpeg(v, v.videoWidth, v.videoHeight, 480, 0.72);
  const blank = document.createElement("canvas");
  blank.width = 384; blank.height = 480;
  const ctx = blank.getContext("2d")!;
  ctx.fillStyle = "#27305f";
  ctx.fillRect(0, 0, 384, 480);
  return toJpeg(blank, 384, 480, 480, 0.7);
}

export async function prepareVideo(media: Blob, takenOn: string, recorded: boolean): Promise<Prepared> {
  if (media.size > MAX_VIDEO) throw new Error("That video is over 40 MB. Record it in the app and it will fit.");
  const url = URL.createObjectURL(media);
  try {
    return { kind: "video", media, thumb: await posterFrame(url, !recorded), takenOn };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function prepareFile(file: File, takenOn: string): Promise<Prepared> {
  if (file.type.startsWith("video/")) {
    if (!["video/mp4", "video/quicktime", "video/webm"].includes(file.type)) throw new Error("That video type isn't supported.");
    return prepareVideo(file, takenOn, false);
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    return await preparePhoto(img, img.naturalWidth, img.naturalHeight, takenOn);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** The photo with the countdown drawn on, for saving or sharing outside the app. */
export async function burnCountdown(url: string, label: string, line: string): Promise<Blob> {
  // Inline files (the demo) must not use CORS; stored files must, or the canvas locks.
  const img = await loadImage(url, url.startsWith("http"));
  const c = document.createElement("canvas");
  c.width = img.naturalWidth; c.height = img.naturalHeight;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(img, 0, 0);
  const u = c.width / 100;
  const fade = ctx.createLinearGradient(0, c.height - u * 34, 0, c.height);
  fade.addColorStop(0, "rgba(10,14,36,0)");
  fade.addColorStop(1, "rgba(10,14,36,.8)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, c.height - u * 34, c.width, u * 34);
  const family = getComputedStyle(document.body).getPropertyValue("--font-display") || "sans-serif";
  ctx.fillStyle = "#fff";
  ctx.font = `700 ${u * 8}px ${family}`;
  ctx.fillText(label, u * 5, c.height - u * 10, u * 90);
  ctx.font = `500 ${u * 3.6}px ${family}`;
  ctx.fillText(line, u * 5, c.height - u * 4.5, u * 90);
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not save."))), "image/jpeg", 0.92));
}

/** Opens the phone's share sheet, or downloads on a computer. */
export async function saveFile(blob: Blob, name: string) {
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare?.({ files: [file] }) && matchMedia("(pointer: coarse)").matches) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      // The share sheet needs a very recent tap; fall through to a download.
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}
