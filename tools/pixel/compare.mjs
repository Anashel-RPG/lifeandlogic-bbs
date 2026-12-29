// follows: simple, proof
// Two pictures and the list of the differences that we explain. No tolerance: a pixel is the same, or it is different.

/** The explained places never hide a scene: they cover 35 % of it at most. A scene can have its own figure, 50 % at most, on a line of reasons.json with `most` and `why`. */
export const MOST = 0.35, HIGHEST = 0.5;
export const mostOf = (reasons, scene) => reasons.find((r) => r.most !== undefined && r.scene === scene)?.most ?? MOST;

/**
 * What a listed place is. act: a button, a command, a choice or a link that the model does not have, or one that cannot act here. field: a line, a column or a value of the real board, where the
 * model has an invented one. name: a word, or a drawing, that names something. not ours: a picture of the model that we may not publish, and that was drawn again.
 * first frame: the film shows its own first picture, where the model has a prepared one. Nothing else explains a pixel.
 */
export const KINDS = ['act', 'field', 'name', 'not ours', 'first frame'];
/** The scene whose window was drawn again after the model, with its day and its reason. It is compared with its own picture, <folder>/redrawn/<scene>-<look>.png, that a person looked at. */
export const redrawnOf = (reasons, scene) => reasons.find((r) => r.redrawn !== undefined && r.scene === scene) ?? null;
/** The lines of reasons.json that speak of one scene in one look. `*` names all of them. */
export const reasonsFor = (reasons, scene, look) => reasons.filter((r) => r.most === undefined && r.redrawn === undefined && ['*', scene].includes(r.scene) && ['*', look].includes(r.look));

/** What is wrong in the list itself. An explanation with no rectangle, no reason or a rectangle outside the picture explains nothing. */
export function faultsOf(reasons, scenes, looks, [width, height]) {
  return reasons.flatMap((r, i) => {
    const [x, y, w, h] = Array.isArray(r.rect) ? r.rect : [], at = `line ${i + 1}`;
    if (r.redrawn !== undefined) return [
      !scenes.includes(r.scene) && `${at}: a window drawn again names one scene`,
      !/^\d{4}-\d\d-\d\d$/.test(r.redrawn) && `${at}: a window drawn again has its day`,
      !(typeof r.why === 'string' && r.why.trim().length > 14) && `${at}: no reason for the new drawing`,
      (r.rect !== undefined || reasons.some((o) => o !== r && o.scene === r.scene)) && `${at}: its own picture is whole, so nothing else explains a difference`,
    ].filter(Boolean);
    if (r.most !== undefined) return [
      !scenes.includes(r.scene) && `${at}: a figure names one scene`,
      !(r.most > MOST && r.most <= HIGHEST) && `${at}: a figure is between ${MOST} and ${HIGHEST}`,
      !(typeof r.why === 'string' && r.why.trim().length > 14) && `${at}: no reason for the figure`,
      r.rect !== undefined && `${at}: a figure has no rectangle`,
    ].filter(Boolean);
    return [
      !['*', ...scenes].includes(r.scene) && `${at}: no scene « ${r.scene} »`,
      !['*', ...looks].includes(r.look) && `${at}: no look « ${r.look} »`,
      ![x, y, w, h].every(Number.isInteger) || w < 1 || h < 1 || x < 0 || y < 0 || x + w > width || y + h > height ? `${at}: the rectangle is not in the picture` : false,
      !(typeof r.reason === 'string' && r.reason.trim().length > 9) && `${at}: no reason`,
      !KINDS.includes(r.kind) && `${at}: « ${r.kind} » is no kind of difference: ${KINDS.join(', ')}`,
    ].filter(Boolean);
  });
}

/**
 * `different`: all the pixels that differ. `outside`: those that no rectangle explains. `covered`: the share of the picture under the rectangles.
 * `idle`: the rectangles that explain nothing any more. `box`: where the unexplained pixels are. `picture`: the old one in grey, red for a fault, blue for an explained pixel.
 */
export function compare(before, after, rects = []) {
  const { width, height } = before;
  if (after.width !== width || after.height !== height) throw new Error(`${width} × ${height} against ${after.width} × ${after.height}`);
  const a = before.data, b = after.data, data = new Uint8Array(a.length), used = rects.map(() => 0);
  let different = 0, outside = 0, under = 0, box = null;
  for (let y = 0, i = 0; y < height; y++) for (let x = 0; x < width; x++, i += 4) {
    const same = a[i] === b[i] && a[i + 1] === b[i + 1] && a[i + 2] === b[i + 2] && a[i + 3] === b[i + 3];
    let why = false;
    for (let n = 0; n < rects.length; n++) { const [l, t, w, h] = rects[n]; if (x >= l && x < l + w && y >= t && y < t + h) { why = true; if (!same) used[n]++; } }
    if (why) under++;
    const grey = 170 + Math.round((a[i] + a[i + 1] + a[i + 2]) / 9);
    let ink = why ? [grey - 30, grey - 10, 255] : [grey, grey, grey];
    if (!same) {
      different++; ink = why ? [30, 60, 220] : [225, 0, 0];
      if (!why) { outside++; box = box ? [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)] : [x, y, x, y]; }
    }
    data[i] = ink[0]; data[i + 1] = ink[1]; data[i + 2] = ink[2]; data[i + 3] = 255;
  }
  return { different, outside, covered: under / (width * height), idle: rects.filter((_, n) => !used[n]), box, picture: { width, height, data } };
}
