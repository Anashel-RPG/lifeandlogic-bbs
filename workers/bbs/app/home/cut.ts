// follows: simple, need
// The picture of a welcome leaves the device already cut: three wide for two high, from the middle, and no larger than a window needs. What the camera wrote in it stays behind.
export const WIDE = 1536, RATIO = 3 / 2;
export interface Cut { readonly x: number; readonly y: number; readonly wide: number; readonly high: number; readonly to: readonly [wide: number, high: number] }
/** The part of a picture that is kept, and the size that it leaves with. A small one is not made larger. */
export function cutOf(wide: number, high: number): Cut {
  const w = Math.min(wide, high * RATIO), h = w / RATIO, to = Math.max(1, Math.round(Math.min(WIDE, w)));
  return { x: (wide - w) / 2, y: (high - h) / 2, wide: w, high: h, to: [to, Math.max(1, Math.round(to / RATIO))] };
}
/** Throws when this browser cannot read the picture. */
export async function cutPicture(file: File): Promise<File> {
  const all = await createImageBitmap(file), { x, y, wide, high, to } = cutOf(all.width, all.height), canvas = document.createElement('canvas'), pen = canvas.getContext('2d');
  [canvas.width, canvas.height] = to;
  if (!pen) throw new Error('no canvas');
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(all, x, y, wide, high, 0, 0, ...to);
  all.close();
  const bytes = await new Promise<Blob | null>((ok) => { canvas.toBlob(ok, 'image/jpeg', .88); });
  if (!bytes) throw new Error('no picture');
  return new File([bytes], `${file.name.replace(/\.[^.]*$/, '').slice(0, 60) || 'welcome'}.jpg`, { type: 'image/jpeg' });
}
