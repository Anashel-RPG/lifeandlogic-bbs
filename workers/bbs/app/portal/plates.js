// follows: edge
// The room of the projector: its plates, rendered once and kept as light in 8 bits, and the geometry of its gate.
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
export const fract = (x) => x - Math.floor(x);
export const warn = (m) => { try { console.warn("projector: " + m); } catch (_) {} };

// ── geometry: the projective map from the unit square to four corners, and back ──
export function homography(c) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = c;
  const sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
  const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, den = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / den, h = (dx1 * sy - sx * dy1) / den;
  return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1];
}
export function invert(m) {
  const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C;
  return [A, -(b * i - c * h), b * f - c * e, B, a * i - c * g, -(a * f - c * d), C, -(a * h - b * g), a * e - b * d].map((x) => x / det);
}
export const applyH = (H, s, t) => { const w = H[6] * s + H[7] * t + H[8]; return [(H[0] * s + H[1] * t + H[2]) / w, (H[3] * s + H[4] * t + H[5]) / w]; };
export const colMajor = (m) => new Float32Array([m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]);
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// ── loading a background ──
const loadImg = (src) => new Promise((ok, no) => {
  const i = new Image(); i.crossOrigin = "anonymous"; i.decoding = "async";
  i.onload = () => { if (i.decode) i.decode().then(() => ok(i), () => ok(i)); else ok(i); };      // decoded here, not at its first use
  i.onerror = () => no(new Error("projector: cannot load " + src)); i.src = src;
});
function normalise(raw, dir) {
  const fileOf = (p) => (p == null ? null : typeof p === "string" ? { file: p } : p);
  const g = raw.gate || raw.screen || {};                    // the probe set calls it "screen"
  if (!g.corners || g.corners.length !== 4) throw new Error("projector: plates.json has no gate corners");
  if (!(raw.width > 0 && raw.height > 0)) throw new Error("projector: plates.json has no size");
  const corners = g.corners.map((c) => [+c[0], +c[1]]);
  const enc = raw.encoding || {}, pl = raw.plates || {};
  if (enc.kind && enc.kind !== "log2") warn("unknown plate encoding " + enc.kind + ", read as log2");
  const est = ((dist(corners[0], corners[1]) + dist(corners[3], corners[2])) / (dist(corners[0], corners[3]) + dist(corners[1], corners[2])));
  return {
    id: raw.id || dir.replace(/\/$/, "").split("/").pop(), dir,
    width: +raw.width, height: +raw.height,
    enc: { min: enc.min != null ? +enc.min : -12, range: enc.range != null ? +enc.range : 15 },
    gate: { corners, aspect: +g.aspect || est, frame: (g.frame && g.frame.length === 4 ? g.frame.map(Number) : [0, 0, 1, 1]), flat: !!g.flat,
            hotspot: typeof g.hotspot === "boolean" ? g.hotspot : null, softEdge: typeof g.softEdge === "boolean" ? g.softEdge : null },
    screenRect: raw.screenRect && raw.screenRect.length === 4 ? raw.screenRect.map(Number) : null,
    plates: { amb: fileOf(pl.amb), direct: fileOf(pl.direct), leak: fileOf(pl.leak), rest: fileOf(pl.rest), tiles: fileOf(pl.tiles) },
    lut: (raw.view && raw.view.lut) || "agx_lut.png",
    loops: (raw.loops || []).filter((l) => l && l.file && l.w > 0 && l.h > 0).map((l) => ({
      id: l.id || l.file, file: l.file, x: +l.x || 0, y: +l.y || 0, w: +l.w, h: +l.h, fps: +l.fps || 24, frames: +l.frames || 0,
      feather: l.feather != null ? +l.feather : l.soft != null ? +l.soft : 12, encoding: l.encoding || "log2-amb+leak" })),
    lens: raw.lens && raw.lens.x != null ? { x: +raw.lens.x, y: +raw.lens.y } : null,
    // a sheet of paper hangs where the gate was (rp_scene.py --print): the room's own light falls on the print too.
    // k: the grey the sheet had in the amb plate over the white it had under the lamp.
    paper: raw.paper ? { k: (+raw.paper.amb_albedo || 0.5) / (+raw.paper.white_albedo || 0.85) } : null,
    fadeRight: raw.fadeRight && raw.fadeRight.to > raw.fadeRight.from ? { from: +raw.fadeRight.from, to: +raw.fadeRight.to } : null,
    dark: raw.dark || null,
  };
}
// What the white gate already holds on the wall: a hot centre? a soft edge? Measured once on the direct plate, so the
// shader adds only what is missing (plates.json may also say it: gate.hotspot, gate.softEdge).
function analyse(P, img) {
  const out = { measured: false, cornerRatio: 1, edgeWidth: 0, hotBaked: false, softBaked: false, white: [0.8, 0.8, 0.8] };
  try {
    const w = img.naturalWidth, h = img.naturalHeight;
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, w, h).data, sx = w / P.width, sy = h / P.height;
    const dec = (v) => (v < 1 ? 0 : Math.pow(2, (v / 255) * P.enc.range + P.enc.min));
    const H = homography(P.gate.corners);
    const at = (u, v) => {
      const p = applyH(H, u, v), xi = clamp(Math.floor(p[0] * sx), 0, w - 1), yi = clamp(Math.floor(p[1] * sy), 0, h - 1), o = (yi * w + xi) * 4;
      return [dec(d[o]), dec(d[o + 1]), dec(d[o + 2])];
    };
    const lum = (c3) => 0.2126 * c3[0] + 0.7152 * c3[1] + 0.0722 * c3[2];
    const patch = (u, v, r) => { const s = [0, 0, 0]; let n = 0; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const q = at(u + i * r / 3, v + j * r / 3); s[0] += q[0];
      s[1] += q[1]; s[2] += q[2]; n++; } return s.map((x) => x / n); };
    const centre = patch(0.5, 0.5, 0.06);
    if (!(lum(centre) > 1e-5)) return out;
    const cor = [[0.1, 0.1], [0.9, 0.1], [0.9, 0.9], [0.1, 0.9]].map(([u, v]) => lum(patch(u, v, 0.03)));
    out.cornerRatio = cor.reduce((a, b) => a + b, 0) / 4 / lum(centre);
    // the width over which the light goes from 10 % to 90 % across each edge, as a fraction of the gate's width
    const cross = (f, k) => {
      const inner = (lum(f(0.07)) + lum(f(0.08)) + lum(f(0.09))) / 3; let a = null, b = null;
      for (let t = -0.05; t <= 0.09; t += 0.0004) { const l = lum(f(t)); if (a === null && l >= 0.1 * inner) a = t; if (b === null && l >= 0.9 * inner) { b = t; break; } }
      return a === null || b === null ? 0 : (b - a) * k;
    };
    const ws = [cross((t) => at(t, 0.5), 1), cross((t) => at(1 - t, 0.5), 1), cross((t) => at(0.5, t), 1 / P.gate.aspect), cross((t) => at(0.5, 1 - t), 1 / P.gate.aspect)].sort((a, b) => a - b);
    out.edgeWidth = (ws[1] + ws[2]) / 2;
    out.white = centre; out.measured = true;
    // an edge only two or three plate pixels wide is a hard edge the renderer smoothed, not the aperture's own softness
    const gatePx = (dist(P.gate.corners[0], P.gate.corners[1]) + dist(P.gate.corners[3], P.gate.corners[2])) / 2 * sx;
    out.hotBaked = out.cornerRatio < 0.9; out.softBaked = out.edgeWidth >= Math.max(0.004, 3.2 / gatePx);
  } catch (e) { warn("the direct plate could not be measured (" + e.message + ")"); }
  return out;
}

/** `dir`: the address of the room's folder, with its plates.json. */
export async function load(dir, signal) {
  const res = await fetch(dir + "plates.json", { signal });
  if (!res.ok) throw new Error("projector: no plates (" + res.status + ")");
  const raw = await res.json(), P = normalise(raw, dir);
  if (!P.plates.amb || !P.plates.direct) throw new Error("projector: plates.json needs amb and direct");
  const opt = (p) => (p ? loadImg(dir + p.file).catch((e) => { warn(e.message); return null; }) : Promise.resolve(null));
  const [amb, direct, lut, leak, rest, tiles] = await Promise.all([
    loadImg(dir + P.plates.amb.file), loadImg(dir + P.plates.direct.file), loadImg(dir + P.lut), opt(P.plates.leak), opt(P.plates.rest), opt(P.plates.tiles)]);
  // the loops as blobs: a loop that is wholly in memory wraps without asking the network again
  const urls = [];
  const loops = await Promise.all(P.loops.map(async (l) => {
    try {
      const r = await fetch(dir + l.file, { signal });
      if (!r.ok) throw new Error(String(r.status));
      const u = URL.createObjectURL(await r.blob());
      urls.push(u);
      return Object.assign({}, l, { url: u });
    } catch (e) { warn("loop " + l.file + " not loaded (" + e.message + ")"); return null; }
  }));
  // a plate that says its own white is not read back: that read is a long task on a full-screen plate
  const said = Array.isArray(raw.white) && raw.white.length === 3;
  const info = said ? { measured: false, cornerRatio: 1, edgeWidth: 0, hotBaked: true, softBaked: true, white: raw.white.map(Number) } : analyse(P, direct);
  if (P.gate.hotspot !== null) info.hotBaked = P.gate.hotspot;
  if (P.gate.softEdge !== null) info.softBaked = P.gate.softEdge;
  return {
    id: P.id, dir, json: P, raw, images: { amb, direct, lut, leak, rest, tiles }, loops: loops.filter(Boolean), info,
    release() { for (const u of urls) URL.revokeObjectURL(u); urls.length = 0; },
  };
}
