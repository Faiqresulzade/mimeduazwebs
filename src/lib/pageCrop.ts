import type { ExamImportArea } from '../types';

/** 0–1000 vahidlə: AI-ın göstərdiyi qutu ən çox bu qədər genişləndirilir ki, cədvəlin kənarı kəsilməsin. */
const PAD = 6;
const REACH = 45;
/** Kəsilmiş şəklin uzun tərəfi və ağ kənarı, piksel. */
const MAX_SIDE = 1500;
const MARGIN = 14;

const toJpeg = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Şəkil hazırlanmadı.'))), 'image/jpeg', 0.9),
  );

function whiteCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Şəkil hazırlanmadı.');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  return { canvas, context };
}

export const asImageFile = (blob: Blob, name: string) => new File([blob], name, { type: blob.type || 'image/jpeg' });

/** Səhifədən düzbucaqlı kəsir (0–1000). `refine` — kənarlar yazının və xəttin üstündən boş yerə çəkilir. */
export async function cropPage(page: Blob, area: Omit<ExamImportArea, 'page'>, refine: boolean): Promise<Blob> {
  const bitmap = await createImageBitmap(page);
  try {
    const sx = bitmap.width / 1000;
    const sy = bitmap.height / 1000;
    let box = {
      left: Math.round(area.x0 * sx),
      top: Math.round(area.y0 * sy),
      right: Math.round(area.x1 * sx),
      bottom: Math.round(area.y1 * sy),
    };
    if (refine) box = refineBox(bitmap, box, sx, sy);

    const width = Math.max(1, box.right - box.left);
    const height = Math.max(1, box.bottom - box.top);
    const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
    const margin = refine ? MARGIN : 0;
    const { canvas, context } = whiteCanvas(width * scale + margin * 2, height * scale + margin * 2);
    context.drawImage(bitmap, box.left, box.top, width, height, margin, margin, width * scale, height * scale);
    return await toJpeg(canvas);
  } finally {
    bitmap.close();
  }
}

type Box = { left: number; top: number; right: number; bottom: number };

function refineBox(bitmap: ImageBitmap, box: Box, sx: number, sy: number): Box {
  const reachX = Math.round(REACH * sx);
  const reachY = Math.round(REACH * sy);
  const wide: Box = {
    left: Math.max(0, box.left - reachX),
    top: Math.max(0, box.top - reachY),
    right: Math.min(bitmap.width, box.right + reachX),
    bottom: Math.min(bitmap.height, box.bottom + reachY),
  };
  const width = wide.right - wide.left;
  const height = wide.bottom - wide.top;
  const { context } = whiteCanvas(width, height);
  context.drawImage(bitmap, wide.left, wide.top, width, height, 0, 0, width, height);
  const { data } = context.getImageData(0, 0, width, height);

  const light = new Uint8Array(width * height);
  const histogram = new Uint32Array(256);
  for (let i = 0; i < light.length; i += 1) {
    const value = (data[i * 4] * 3 + data[i * 4 + 1] * 6 + data[i * 4 + 2]) / 10;
    light[i] = value;
    histogram[light[i]] += 1;
  }
  // Kağızın rəngi ən çox rast gələn açıq tondur; ondan xeyli tünd olan — yazı və xətt.
  let paper = 255;
  for (let tone = 255; tone >= 100; tone -= 1) if (histogram[tone] > histogram[paper]) paper = tone;
  const ink = paper * 0.72;

  const inside: Box = {
    left: box.left - wide.left,
    top: box.top - wide.top,
    right: box.right - wide.left - 1,
    bottom: box.bottom - wide.top - 1,
  };
  const rowBlank = (y: number) => {
    let count = 0;
    for (let x = inside.left; x <= inside.right; x += 1) if (light[y * width + x] < ink) count += 1;
    return count <= 1;
  };
  const columnBlank = (x: number) => {
    let count = 0;
    for (let y = inside.top; y <= inside.bottom; y += 1) if (light[y * width + x] < ink) count += 1;
    return count <= 1;
  };
  /** Kənar yazının üstünə düşübsə çölə, boşdursa məzmuna qədər içəri sürüşür. */
  const settle = (at: number, out: -1 | 1, limit: number, stop: number, blank: (n: number) => boolean, pad: number) => {
    if (!blank(at)) {
      for (let n = at; out < 0 ? n >= limit : n <= limit; n += out) if (blank(n)) return n;
      return Math.min(Math.max(at + out * pad, Math.min(limit, stop)), Math.max(limit, stop));
    }
    for (let n = at; n !== stop; n -= out) if (!blank(n)) return n + out;
    return at;
  };
  inside.top = settle(inside.top, -1, 0, inside.bottom, rowBlank, Math.round(PAD * sy));
  inside.bottom = settle(inside.bottom, 1, height - 1, inside.top, rowBlank, Math.round(PAD * sy));
  inside.left = settle(inside.left, -1, 0, inside.right, columnBlank, Math.round(PAD * sx));
  inside.right = settle(inside.right, 1, width - 1, inside.left, columnBlank, Math.round(PAD * sx));

  return {
    left: wide.left + inside.left,
    top: wide.top + inside.top,
    right: wide.left + inside.right + 1,
    bottom: wide.top + inside.bottom + 1,
  };
}

/** Bir sualın cədvəli və şəkli varsa, alt-alta bir şəkil olur. */
export async function stackImages(blobs: Blob[]): Promise<Blob> {
  if (blobs.length === 1) return blobs[0];
  const bitmaps = await Promise.all(blobs.map((blob) => createImageBitmap(blob)));
  try {
    const gap = 16;
    const width = Math.max(...bitmaps.map((item) => item.width));
    const height = bitmaps.reduce((sum, item) => sum + item.height, gap * (bitmaps.length - 1));
    const { canvas, context } = whiteCanvas(width, height);
    let y = 0;
    for (const item of bitmaps) {
      context.drawImage(item, 0, y);
      y += item.height + gap;
    }
    return await toJpeg(canvas);
  } finally {
    bitmaps.forEach((item) => item.close());
  }
}
