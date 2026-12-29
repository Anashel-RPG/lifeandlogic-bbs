// follows: edge
/* The light of the projector: a baked dark room, lit again in WebGL 1 by whatever is in the gate.
     out = view( room * amb + lamp * ( leak + flick * ( direct * gate(uv) + the mean of each tile * bounce ) + dust ) )
   setFilm(canvas, { live })  live: false = filmChanged() says when the canvas changed.
   set({ lamp, room, focus, weave, flicker, dust, run })  each from 0 to 1.
   render(t)  one frame, with the time that requestAnimationFrame gives. destroy({ lose })  everything is released. */
import { applyH, clamp, colMajor, dist, fract, homography, invert, mix, sstep, warn } from './plates.js';
import { FS_DOWN, FS_DUST, FS_GATE, FS_M12, FS_M64, fsMain, VS_DUST, VS_QUAD } from './shaders.js';

const DUST_N = 320;
// Plays a video until its first frame is decoded, so it opens with no wait.
function prime(v) {
  return new Promise((ok) => {
    const fin = (how) => { clearTimeout(t); v.removeEventListener("playing", on); v.removeEventListener("error", on); ok(how); };
    const on = (e) => fin(e.type);
    const t = setTimeout(() => fin("timeout"), 6000);
    v.addEventListener("playing", on); v.addEventListener("error", on);
    const p = v.play(); if (p && p.catch) p.catch((err) => fin("refused: " + err.name));
  });
}

export function create(o) {
  o = o || {};
  const canvas = o.canvas, bg = o.background;
  if (!canvas || !bg || !bg.json) throw new Error("projector.create needs { canvas, background }");
  const P = bg.json, info = bg.info || {};
  const attrs = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "high-performance", preserveDrawingBuffer: !!o.preserveDrawingBuffer };
  const gl = canvas.getContext("webgl", attrs) || canvas.getContext("experimental-webgl", attrs);
  if (!gl) throw new Error("projector: WebGL unavailable");

  const st = {
    lamp: 0, room: 1, focus: 1, weave: 0, flicker: 0, dust: 0, run: 0,
    grain: 0, chroma: 0, halation: 0.5, veil: 0.004, edge: 1, hotspot: 1, glow: 0.3, haze: 0.5, noise: 1, dither: 1, opacity: 1, tint: [1, 1, 1],
    lgrain: 1,                                                   // the grain in the light itself, 0..1 (a page of text on a print's wall wants little of it)
  };
  const S = {                                                    // the machine's own clocks and what it holds
    dead: false, lost: false, time: 0, last: null, phase: 0, shut: 0, frameSeen: -1,
    film: null, live: true, filmDirty: false, filmKind: null, filmW: 0, filmH: 0, vfc: 0, videoFresh: false,
    gateDirty: true, lastGate: "", fit: { k: 1, ox: 0, oy: 0 }, sizeDirty: true, frames: 0, ms: 0, seen: [0, 0, 1], frozen: null,
    loop: null, anchor: o.anchor || [0, 1], maxDpr: o.maxDpr || 2, maxPixels: o.maxPixels || 7.5e6,
  };
  const H = homography(P.gate.corners), Hi = invert(H);          
  // how wide the beam is where it meets the wall, against its length, as the camera sees it (for the haze that drifts in it)
  S.beamW = 0.3;
  if (P.lens) { const gc0 = applyH(H, 0.5, 0.5), gx = gc0[0] - P.lens.x, gy = gc0[1] - P.lens.y, l2 = gx * gx + gy * gy || 1;
    S.beamW = Math.max(0.05, ...P.gate.corners.map((c) => Math.abs((c[0] - P.lens.x) * gy - (c[1] - P.lens.y) * gx) / l2)); }
  let G = null;                                                  // every WebGL object, rebuilt after a lost context

  // ── WebGL plumbing ──
  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error("projector shader: " + gl.getShaderInfoLog(s));
      gl.attachShader(p, s); gl.deleteShader(s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error("projector link: " + gl.getProgramInfoLog(p));
    p.uni = {}; p.att = {};
    return p;
  }
  const U = (p, n) => (n in p.uni ? p.uni[n] : (p.uni[n] = gl.getUniformLocation(p, n)));
  const AT = (p, n) => (n in p.att ? p.att[n] : (p.att[n] = gl.getAttribLocation(p, n)));
  function texParams(filter) {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  function plateTex(img) {                                       // the plates are numbers, not pictures: no colour conversion, no premultiply
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    if (img) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0]));
    texParams(gl.LINEAR);
    return t;
  }
  function target(w, h, filter) {
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, Math.max(1, w), Math.max(1, h), 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    texParams(filter || gl.LINEAR);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { tex, fb, w: Math.max(1, w), h: Math.max(1, h) };
  }
  const dropTarget = (t) => { if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); } };
  function bind(p, name, unit, tex) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(U(p, name), unit); }
  function quad(p, tgt) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, tgt ? tgt.fb : null);
    gl.viewport(0, 0, tgt ? tgt.w : canvas.width, tgt ? tgt.h : canvas.height);
    gl.bindBuffer(gl.ARRAY_BUFFER, G.quad);
    const ap = AT(p, "p"); gl.enableVertexAttribArray(ap); gl.vertexAttribPointer(ap, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.disableVertexAttribArray(ap);
  }

  function initGL() {
    const units = gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS);
    const tl = P.plates.tiles, grid = bg.images.tiles && (!tl.cols || tl.cols === 4) && (!tl.rows || tl.rows === 3);     // the shader knows a 4 × 3 sheet
    if (bg.images.tiles && !grid) warn("tiles are not a 4 x 3 sheet: the rest plate is used instead");
    if (bg.loops.length > 1) warn("only the first loop of plates.json is played");
    const def = { leak: !!bg.images.leak, loop: bg.loops.length > 0, loop3: bg.loops.length > 0 && /direct/.test(bg.loops[0].encoding || ""), bounce: grid ? 2 : bg.images.rest ? 1 : 0,
      dust: !!P.lens };
    let need = 5 + (def.leak ? 1 : 0) + (def.loop ? 1 : 0) + (def.bounce ? 1 : 0) + (def.dust ? 1 : 0);
    if (need > units && def.dust) { def.dust = false; need--; warn("too few texture units for dust"); }
    G = { def, quad: gl.createBuffer(), dustBuf: null,
          pDown: program(VS_QUAD, FS_DOWN), pGate: program(VS_QUAD, FS_GATE), pM64: program(VS_QUAD, FS_M64), pM12: program(VS_QUAD, FS_M12),
          pMain: program(VS_QUAD, fsMain(def)), pDust: def.dust ? program(VS_DUST, FS_DUST) : null,
          amb: plateTex(bg.images.amb), direct: plateTex(bg.images.direct), lut: plateTex(bg.images.lut),
          leak: def.leak ? plateTex(bg.images.leak) : null, bounce: def.bounce ? plateTex(def.bounce === 2 ? bg.images.tiles : bg.images.rest) : null,
          loopT: def.loop ? plateTex(null) : null, film: plateTex(null),
          m64: target(64, 48, gl.NEAREST), m12: target(4, 3, gl.LINEAR), gate: null, l1: null, l2: null, l3: null, dust: null };
    gl.bindBuffer(gl.ARRAY_BUFFER, G.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
    if (def.dust) {                                              // every mote is eight random numbers; the vertex shader does the rest
      let s = 0x9e3779b9 >>> 0; const rnd = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      const d = new Float32Array(DUST_N * 8); for (let i = 0; i < d.length; i++) d[i] = rnd();
      G.dustBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, G.dustBuf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    }
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0);
    S.filmW = S.filmH = 0; S.filmDirty = true; S.gateDirty = true; S.sizeDirty = true; S.loopFresh = false;
  }
  // The film's own targets follow the source's size.
  function filmTargets(w, h) {
    if (G.gate && G.gate.w === w && G.gate.h === h) return;
    [G.gate, G.l1, G.l2, G.l3].forEach(dropTarget);
    G.gate = target(w, h); G.l1 = target(Math.ceil(w / 2), Math.ceil(h / 2)); G.l2 = target(Math.ceil(w / 4), Math.ceil(h / 4)); G.l3 = target(Math.ceil(w / 8), Math.ceil(h / 8));
    S.gateDirty = true;
  }

  // ── the canvas: device pixels, and where the plate falls in it ──
  function size() {
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    S.seen = [cw, ch, window.devicePixelRatio || 1];
    if (cw > 0 && ch > 0) {
      let dpr = Math.min(window.devicePixelRatio || 1, S.maxDpr);
      if (cw * ch * dpr * dpr > S.maxPixels) dpr = Math.sqrt(S.maxPixels / (cw * ch));
      const w = Math.max(1, Math.round(cw * dpr)), h = Math.max(1, Math.round(ch * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    }
    const k = Math.max(canvas.width / P.width, canvas.height / P.height);       // cover, held to the left and bottom edges
    S.fit = { k, ox: (canvas.width - P.width * k) * S.anchor[0], oy: (canvas.height - P.height * k) * S.anchor[1] };
    if (G && G.def.dust) {
      const dw = Math.max(2, Math.round(canvas.width / 2)), dh = Math.max(2, Math.round(canvas.height / 2));
      if (!G.dust || G.dust.w !== dw || G.dust.h !== dh) { dropTarget(G.dust); G.dust = target(dw, dh); }
    }
    S.sizeDirty = false;
  }
  const onResize = () => { S.sizeDirty = true; };
  let ro = null;
  if (typeof ResizeObserver !== "undefined") { ro = new ResizeObserver(onResize); ro.observe(canvas); }
  window.addEventListener("resize", onResize);

  // ── the reel loop ──
  function startLoop() {
    const l = bg.loops[0]; if (!l) return;
    const v = document.createElement("video");
    v.muted = true; v.loop = true; v.playsInline = true; v.preload = "auto"; v.src = l.url;
    const L = S.loop = { def: l, v, ready: false, rate: -1, vfc: 0, edge: [l.x > 0.5 ? 1 : 0, l.y > 0.5 ? 1 : 0, l.x + l.w < P.width - 0.5 ? 1 : 0, l.y + l.h < P.height - 0.5 ? 1 : 0] };
    const upload = () => {
      if (S.dead || S.lost || !G || !G.loopT || v.readyState < 2) return;
      gl.bindTexture(gl.TEXTURE_2D, G.loopT); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v); L.ready = true; } catch (e) { L.ready = false; }
    };
    L.upload = upload;
    if ("requestVideoFrameCallback" in v) { const onFrame = () => { if (S.dead || S.loop !== L) return; L.vfc = v.requestVideoFrameCallback(onFrame); upload(); };
      L.vfc = v.requestVideoFrameCallback(onFrame); }
    else L.poll = true;
    prime(v).then((how) => { if (S.dead || S.loop !== L) return; if (how !== "playing" && how !== "refused: AbortError") warn("reel loop: " + how); upload(); if (st.run < 0.07) v.pause(); else rate(); });
  }
  function rate() {                                             // "run" is the loop's playback rate: the reels spin up and down
    const L = S.loop; if (!L) return;
    const r = clamp(st.run, 0, 1), v = L.v;
    if (r < 0.07) { if (!v.paused) v.pause(); L.rate = 0; return; }
    if (Math.abs(r - L.rate) > 0.015 || v.paused) {
      try { v.playbackRate = clamp(r, 0.0625, 4); } catch (_) {}
      L.rate = r;
      if (v.paused) { const p = v.play(); if (p && p.catch) p.catch(() => {}); }
    }
  }

  // ── the film ──
  function setFilm(src, opt) {
    if (S.film && S.vfc && S.film.cancelVideoFrameCallback) { try { S.film.cancelVideoFrameCallback(S.vfc); } catch (_) {} }
    S.vfc = 0; S.film = src || null; S.live = !(opt && opt.live === false);
    S.filmKind = !src ? null : (typeof HTMLVideoElement !== "undefined" && src instanceof HTMLVideoElement) ? "video" : "canvas";
    S.filmDirty = true; S.gateDirty = true; S.videoFresh = true;
    if (S.filmKind === "video" && "requestVideoFrameCallback" in src) {
      const v = src, onFrame = () => { if (S.dead || S.film !== v) return; S.vfc = v.requestVideoFrameCallback(onFrame); S.videoFresh = true; };
      S.vfc = v.requestVideoFrameCallback(onFrame);
    }
    return api;
  }
  function uploadFilm() {
    const src = S.film;
    const w = S.filmKind === "video" ? src.videoWidth : src.width, h = S.filmKind === "video" ? src.videoHeight : src.height;
    if (!(w > 0 && h > 0) || (S.filmKind === "video" && src.readyState < 2)) return false;
    gl.bindTexture(gl.TEXTURE_2D, G.film);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); } catch (e) { warn("the film cannot be read (" + e.message + ")"); S.film = null; return false; }
    S.filmW = w; S.filmH = h; filmTargets(w, h);
    // half, quarter and eighth copies in linear light
    gl.useProgram(G.pDown);
    const chain = [[G.film, w, h, 1, G.l1], [G.l1.tex, G.l1.w, G.l1.h, 0, G.l2], [G.l2.tex, G.l2.w, G.l2.h, 0, G.l3]];
    for (const [tex, sw, sh, srgb, dst] of chain) { bind(G.pDown, "t", 0, tex); gl.uniform2f(U(G.pDown, "texel"), 1 / sw, 1 / sh); gl.uniform1f(U(G.pDown, "srgb"), srgb); quad(G.pDown, dst); }
    return true;
  }
  // The gate's own size when nothing is in it: enough texels for its edge on this canvas.
  function emptyGateSize() { const g = gateSizePx(); const h = clamp(Math.round(g.height / 2), 180, 720); return [Math.round(h * P.gate.aspect), h]; }

  function gatePass(frame) {
    const p = G.pGate; gl.useProgram(p);
    const has = !!S.film, ready = has && S.filmW > 0;         // a film that is not decoded yet is black, not white light
    const gh = G.gate.h, gw = G.gate.w;
    const blurR = Math.pow(1 - clamp(st.focus, 0, 1), 1.6) * 0.045;                // radius, as a fraction of the gate's height
    const rpx = blurR * gh, lod = clamp(Math.log2(Math.max(rpx, 0.001) / 2.2), 0, 3), la = Math.floor(lod), lb = Math.min(la + 1, 3);
    const lv = [G.film, G.l1 && G.l1.tex, G.l2 && G.l2.tex, G.l3 && G.l3.tex];
    bind(p, "film", 0, G.film); bind(p, "la", 1, ready ? lv[la] : G.film); bind(p, "lb", 2, ready ? lv[lb] : G.film); bind(p, "l3", 3, ready ? G.l3.tex : G.film);
    // weave: the frame never lands twice on the same place (a new offset each film frame) and the strip wanders sideways
    const r1 = fract(Math.sin(frame * 12.9898) * 43758.5453) - 0.5, r2 = fract(Math.sin(frame * 78.233) * 12345.6789) - 0.5, r3 = fract(Math.sin(frame * 3.7) * 9631.7);
    const jy = st.weave * (r1 * 0.0032 + (r3 > 0.93 ? r2 * 0.006 : 0));
    const jx = st.weave * (Math.sin(S.time * 2.1) * 0.0007 + Math.sin(S.time * 0.63 + 1.3) * 0.0009 + r2 * 0.0006);
    gl.uniform2f(U(p, "jit"), has ? jx : 0, has ? jy : 0); gl.uniform2f(U(p, "fsize"), gw, gh);
    gl.uniform1f(U(p, "aspect"), P.gate.aspect); gl.uniform1f(U(p, "blur"), blurR); gl.uniform1f(U(p, "lmix"), lod - la);
    gl.uniform1f(U(p, "encA"), la === 0 || !ready ? 1 : 0); gl.uniform1f(U(p, "encB"), ready ? 0 : 1); gl.uniform1f(U(p, "hasFilm"), has ? 1 : 0);
    gl.uniform1f(U(p, "veil"), st.veil); gl.uniform1f(U(p, "grain"), st.grain); gl.uniform1f(U(p, "chroma"), st.chroma);
    gl.uniform3f(U(p, "seed"), r1 * 900 + 450, r2 * 900 + 450, frame % 4096); gl.uniform1f(U(p, "halo"), st.halation); gl.uniform1f(U(p, "gpx"), Math.max(1, gh / 720));
    // what the plate lacks: a soft edge about 0.9 % of the width wide with corners rounded at 4 %, and corners near 60 % of the centre
    const ownEdge = info.softBaked ? 0 : st.edge, ownHot = info.hotBaked ? 0 : st.hotspot * clamp(1 - 0.74 / Math.max(info.cornerRatio || 1, 0.74), 0, 0.3);
    gl.uniform1f(U(p, "edgeW"), ownEdge * 0.009 * P.gate.aspect); gl.uniform1f(U(p, "corner"), 0.04 * P.gate.aspect); gl.uniform1f(U(p, "hot"), ownHot);
    quad(p, G.gate);
    gl.useProgram(G.pM64); bind(G.pM64, "t", 0, G.gate.tex); quad(G.pM64, G.m64);
    gl.useProgram(G.pM12); bind(G.pM12, "t", 0, G.m64.tex); quad(G.pM12, G.m12);
  }

  function dustPass(amount) {
    const p = G.pDust, t = G.dust; gl.useProgram(p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, t.w, t.h); gl.clear(gl.COLOR_BUFFER_BIT);
    if (amount <= 0.001) return;
    bind(p, "means", 0, G.m12.tex);
    gl.uniform1f(U(p, "time"), S.time); gl.uniform1f(U(p, "amount"), amount); gl.uniform1f(U(p, "scale"), t.h / 540);
    gl.uniform2f(U(p, "lens"), P.lens.x, P.lens.y); gl.uniform2f(U(p, "scr"), canvas.width, canvas.height);
    gl.uniformMatrix3fv(U(p, "H"), false, colMajor(H)); gl.uniform3f(U(p, "fit"), S.fit.ox, S.fit.oy, S.fit.k);
    gl.bindBuffer(gl.ARRAY_BUFFER, G.dustBuf);
    const aa = AT(p, "a"), ab = AT(p, "b");
    gl.enableVertexAttribArray(aa); gl.vertexAttribPointer(aa, 4, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(ab); gl.vertexAttribPointer(ab, 4, gl.FLOAT, false, 32, 16);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.drawArrays(gl.POINTS, 0, DUST_N);
    gl.disable(gl.BLEND); gl.disableVertexAttribArray(aa); gl.disableVertexAttribArray(ab);
  }

  // ── one frame ──
  function render(t) {
    if (S.dead) return;
    const t0 = performance.now();
    // t may be requestAnimationFrame's milliseconds or the caller's seconds: only its steps matter
    let dt = 1 / 60;
    if (typeof t === "number" && S.last !== null) { const d = t - S.last; dt = d > 1.5 ? d / 1000 : d; }
    if (typeof t === "number") S.last = t;
    if (S.frozen != null) { dt = 0; }
    dt = clamp(dt, 0, 0.1);
    S.time += dt;
    const run = clamp(st.run, 0, 1);
    S.phase += 24 * run * dt;                                    // film frames
    const frame = S.frozen != null ? S.frozen : Math.floor(S.phase);
    // the shutter cuts the beam 48 times a second at full speed. What one display frame gathers of it beats a little
    // against the display; while the motor runs up the cuts are slow enough to see
    const f = 48 * run, p0 = S.shut, p1 = p0 + f * dt; S.shut = p1 % 4096;
    let open = 1;
    if (f > 0.01 && p1 > p0) { const F = (x) => Math.floor(x) * 0.5 + Math.min(x - Math.floor(x), 0.5); open = (F(p1) - F(p0)) / (p1 - p0) / 0.5; }
    const depth = st.flicker * (0.1 + 0.16 * sstep(0, 3, f) * (1 - sstep(16, 44, f)));
    const slow = 1 + st.flicker * 0.024 * (Math.sin(S.time * 19.1) * 0.5 + Math.sin(S.time * 7.3 + 1.7) * 0.6 + Math.sin(S.time * 2.9 + 0.4));
    const flick = Math.max(0, (1 + (open - 1) * depth) * slow);
    rate();
    if (S.lost || !G) return;
    if (S.sizeDirty || (S.frames % 30 === 0 && (canvas.clientWidth !== S.seen[0] || canvas.clientHeight !== S.seen[1] || (window.devicePixelRatio || 1) !== S.seen[2]))) { size(); S.gateDirty = true; }
    if (S.loop && S.loop.poll && !S.loop.v.paused) S.loop.upload();

    // the film, when it changed
    if (S.film) {
      const fresh = S.filmKind === "video" ? (S.videoFresh || !("requestVideoFrameCallback" in S.film)) : (S.live || S.filmDirty);
      if (fresh) { if (uploadFilm()) { S.gateDirty = true; S.videoFresh = false; } }
    } else if (S.filmDirty || !G.gate) { const [w, h] = emptyGateSize(); S.filmW = S.filmH = 0; filmTargets(w, h); S.gateDirty = true; }
    S.filmDirty = false;
    if (!G.gate) { const [w, h] = emptyGateSize(); filmTargets(w, h); }
    const key = [frame, st.focus, st.weave, st.grain, st.chroma, st.halation, st.veil, st.edge, st.hotspot, st.weave > 0 ? Math.round(S.time * 30) : 0].join("|");
    if (S.gateDirty || key !== S.lastGate) { gatePass(frame); S.lastGate = key; S.gateDirty = false; }

    const lamp = clamp(st.lamp, 0, 1), room = clamp(st.room, 0, 1);
    // a filament is orange before it is white, on the way up and on the way down
    const warm = Math.pow(lamp, 2.2), lc = [lamp * st.tint[0], lamp * mix(0.42, 1, warm) * st.tint[1], lamp * mix(0.14, 1, warm) * st.tint[2]];
    const dustOn = G.def.dust && G.dust && st.dust > 0.001 && lamp > 0.001;
    if (G.def.dust && G.dust) dustPass(dustOn ? clamp(st.dust, 0, 1) : 0);

    const p = G.pMain; gl.useProgram(p);
    bind(p, "amb", 0, G.amb); bind(p, "direct", 1, G.direct); bind(p, "lut", 2, G.lut); bind(p, "gate", 3, G.gate.tex); bind(p, "means", 4, G.m12.tex);
    let u = 5;
    if (G.def.leak) bind(p, "leak", u++, G.leak);
    if (G.def.bounce) bind(p, "bounce", u++, G.bounce);
    if (G.def.loop) {
      const L = S.loop, l = L ? L.def : bg.loops[0];
      bind(p, "loopT", u++, G.loopT);
      gl.uniform4f(U(p, "loopR"), l.x, l.y, l.w, l.h); gl.uniform4f(U(p, "loopE"), ...(L ? L.edge : [1, 1, 1, 1]));
      gl.uniform2f(U(p, "loopP"), L && L.ready ? sstep(0.02, 0.6, lamp) : 0, l.feather); gl.uniform1f(U(p, "loopV"), 0);
    }
    if (G.def.dust) { bind(p, "dustT", u++, G.dust.tex); gl.uniform1f(U(p, "dustK"), dustOn ? 1.3 : 0); }
    gl.uniform1f(U(p, "speckK"), bg.raw && bg.raw.world && st.dust > 0.001 && lamp > 0.001 ? clamp(st.dust, 0, 1) : 0);
    if (P.paper) { const c_ = P.gate.corners; gl.uniform2f(U(p, "uvpx"), 1 / Math.max(1, (dist(c_[0], c_[1]) + dist(c_[3], c_[2])) / 2 * S.fit.k), 1 / Math.max(1, (dist(c_[0], c_[3]) + dist(c_[1],
      c_[2])) / 2 * S.fit.k)); }
    gl.uniform1f(U(p, "paperA"), P.paper ? P.paper.k : 0); gl.uniform1f(U(p, "lgrain"), clamp(st.lgrain, 0, 1));
    gl.uniform2f(U(p, "scr"), canvas.width, canvas.height); gl.uniform2f(U(p, "img"), P.width, P.height);
    gl.uniform2f(U(p, "enc"), P.enc.range, P.enc.min);
    gl.uniform2f(U(p, "fade"), P.fadeRight ? P.fadeRight.from : 2, P.fadeRight ? P.fadeRight.to : 3);
    gl.uniform3f(U(p, "fit"), S.fit.ox, S.fit.oy, S.fit.k);
    gl.uniform3f(U(p, "lampC"), lc[0], lc[1], lc[2]); gl.uniform3f(U(p, "beamC"), lc[0] * flick, lc[1] * flick, lc[2] * flick);
    const wh = info.white || [0.8, 0.8, 0.8]; gl.uniform3f(U(p, "white"), wh[0], wh[1], wh[2]);
    gl.uniformMatrix3fv(U(p, "hinv"), false, colMajor(Hi));
    gl.uniform1f(U(p, "solid"), bg.raw && bg.raw.world ? 1 : 0); gl.uniform1f(U(p, "wallA"), 1);
    gl.uniform1f(U(p, "room"), room); gl.uniform1f(U(p, "cover"), clamp(st.opacity, 0, 1) * sstep(0, 0.3, Math.max(room, lamp)));
    gl.uniform1f(U(p, "gaspect"), P.gate.aspect); gl.uniform1f(U(p, "glow"), st.glow * 0.06);
    const gc = applyH(H, 0.5, 0.5);
    gl.uniform1f(U(p, "haze"), P.lens && G.def.bounce ? st.haze : 0); gl.uniform1f(U(p, "time"), S.time % 3600);
    gl.uniform4f(U(p, "beamG"), P.lens ? P.lens.x : 0, P.lens ? P.lens.y : 0, P.lens ? gc[0] - P.lens.x : 1, P.lens ? gc[1] - P.lens.y : 0);
    gl.uniform1f(U(p, "beamW"), S.beamW);
    gl.uniform1f(U(p, "noiseA"), st.noise * 0.011 + st.dither / 255); gl.uniform1f(U(p, "seed"), (S.frozen != null ? frame : S.frames) % 977);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    quad(p, null);
    S.frames++; S.ms = S.ms * 0.95 + (performance.now() - t0) * 0.05;
  }

  // ── where things are, for whoever lays DOM over the room ──
  const toCss = (x, y, r) => [r.left + (S.fit.ox + x * S.fit.k) * (r.width / canvas.width), r.top + (S.fit.oy + y * S.fit.k) * (r.height / canvas.height)];
  function gateQuadCss() { if (S.sizeDirty) size(); const r = canvas.getBoundingClientRect(); return P.gate.corners.map((c) => toCss(c[0], c[1], r)); }
  function gateRectCss() {
    if (S.sizeDirty) size();
    const r = canvas.getBoundingClientRect();
    let x0, y0, x1, y1;
    if (P.screenRect) { [x0, y0] = P.screenRect; x1 = x0 + P.screenRect[2]; y1 = y0 + P.screenRect[3]; }
    else { const xs = P.gate.corners.map((c) => c[0]), ys = P.gate.corners.map((c) => c[1]); x0 = Math.min(...xs); x1 = Math.max(...xs); y0 = Math.min(...ys); y1 = Math.max(...ys); }
    const a = toCss(x0, y0, r), b = toCss(x1, y1, r);
    return { left: a[0], top: a[1], width: b[0] - a[0], height: b[1] - a[1] };
  }
  function gateSizePx() {
    if (S.sizeDirty) size();
    const c = P.gate.corners, k = S.fit.k;
    return { width: Math.max(dist(c[0], c[1]), dist(c[3], c[2])) * k, height: Math.max(dist(c[0], c[3]), dist(c[1], c[2])) * k };
  }

  // ── lost and found ──
  const onLost = (e) => { e.preventDefault(); S.lost = true; G = null; };
  const onRestored = () => { if (S.dead) return; try { initGL(); S.lost = false; S.videoFresh = true; if (S.loop) S.loop.ready = false; if (S.loop && S.loop.upload) S.loop.upload(); } catch (e) {
    warn("context not restored: " + e.message); } };
  canvas.addEventListener("webglcontextlost", onLost, false);
  canvas.addEventListener("webglcontextrestored", onRestored, false);

  function set(v) {
    if (!v) return api;
    for (const k of Object.keys(v)) {
      if (k === "tint") { if (v.tint && v.tint.length === 3) st.tint = v.tint.map(Number); }
      else if (k in st && typeof v[k] === "number" && isFinite(v[k])) st[k] = clamp(v[k], 0, 1);
    }
    return api;
  }
  function destroy(opt) {
    if (S.dead) return;
    S.dead = true;
    canvas.removeEventListener("webglcontextlost", onLost, false); canvas.removeEventListener("webglcontextrestored", onRestored, false);
    window.removeEventListener("resize", onResize); if (ro) ro.disconnect();
    if (S.film && S.vfc && S.film.cancelVideoFrameCallback) { try { S.film.cancelVideoFrameCallback(S.vfc); } catch (_) {} }
    S.film = null;
    if (S.loop) { const v = S.loop.v; try { if (S.loop.vfc && v.cancelVideoFrameCallback) v.cancelVideoFrameCallback(S.loop.vfc); v.pause(); v.removeAttribute("src"); v.load();
      } catch (_) {} S.loop = null; }
    if (G && !gl.isContextLost()) {
      try {
        [G.pDown, G.pGate, G.pM64, G.pM12, G.pMain, G.pDust].forEach((p) => p && gl.deleteProgram(p));
        [G.amb, G.direct, G.lut, G.leak, G.bounce, G.loopT, G.film].forEach((t) => t && gl.deleteTexture(t));
        [G.m64, G.m12, G.gate, G.l1, G.l2, G.l3, G.dust].forEach(dropTarget);
        gl.deleteBuffer(G.quad); if (G.dustBuf) gl.deleteBuffer(G.dustBuf);
      } catch (_) {}
    }
    G = null;
    bg.release();
    if (opt && opt.lose) { const x = gl.getExtension("WEBGL_lose_context"); if (x) try { x.loseContext(); } catch (_) {} }
  }

  const api = {
    setFilm, set, render, destroy, gateRectCss, gateQuadCss, gateSizePx,
    filmChanged() { S.filmDirty = true; return api; },
    frame() { return S.frozen != null ? S.frozen : Math.floor(S.phase); },
    get() { return Object.assign({}, st, { tint: st.tint.slice() }); },
    background: bg, canvas,
  };

  initGL();
  size();
  startLoop();
  return api;
}
