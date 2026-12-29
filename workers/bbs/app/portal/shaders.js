// follows: edge
// What the graphics card runs, in WebGL 1.
// ── shaders (WebGL 1) ──
export const VS_QUAD = `attribute vec2 p; varying vec2 uv; void main() { uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;
const GLSL_LIN = `vec3 lin(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }`;
const GLSL_HASH = `float h21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float h31(vec3 p3) { p3 = fract(p3 * 0.1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }`;
// Half-size copies of the film in linear light (stored as a square root): what the lens blur and the halation read.
export const FS_DOWN = `precision highp float; uniform sampler2D t; uniform vec2 texel; uniform float srgb; varying vec2 uv;
  ${GLSL_LIN}
  vec3 rd(vec2 q) { vec3 c = texture2D(t, q).rgb; return srgb > 0.5 ? lin(c) : c * c; }
  void main() { gl_FragColor = vec4(sqrt((rd(uv + texel * vec2(-1.0, -1.0)) + rd(uv + texel * vec2(1.0, -1.0)) + rd(uv + texel * vec2(-1.0, 1.0)) + rd(uv + texel * vec2(1.0, 1.0))) * 0.25), 1.0); }`;
// The light as it leaves the gate, in linear light stored as a square root. uv (0, 0) is the gate's top left.
export const FS_GATE = `precision highp float;
  uniform sampler2D film, la, lb, l3;
  uniform vec2 jit, fsize;
  uniform float aspect, blur, lmix, encA, encB, hasFilm, veil, grain, chroma, halo, edgeW, corner, hot, gpx;
  uniform vec3 seed;
  varying vec2 uv;
  ${GLSL_LIN}
  ${GLSL_HASH}
  vec3 rdA(vec2 q) { vec3 c = texture2D(la, q).rgb; return encA > 0.5 ? lin(c) : c * c; }
  vec3 rdB(vec2 q) { vec3 c = texture2D(lb, q).rgb; return encB > 0.5 ? lin(c) : c * c; }
  vec3 rd(vec2 q) { return mix(rdA(q), rdB(q), lmix); }
  vec3 sq3(vec2 q) { vec3 c = texture2D(l3, q).rgb; return c * c; }
  void main() {
    vec2 q = uv + jit;                                               // the film weaves, the aperture does not
    vec3 c = vec3(1.0);
    if (hasFilm > 0.5) {
      if (blur < 0.0003) c = lin(texture2D(film, q).rgb);
      else {                                                         // out of focus: a disc of nineteen taps on the copy whose texel suits the radius
        vec2 r = vec2(blur / aspect, blur);
        vec3 a = rd(q);
        for (int i = 0; i < 6; i++) { float t = float(i) * 1.0472 + 0.3; a += rd(q + vec2(cos(t), sin(t)) * r * 0.5); }
        for (int i = 0; i < 12; i++) { float t = float(i) * 0.5236; a += rd(q + vec2(cos(t), sin(t)) * r); }
        c = a / 19.0;
      }
      if (halo > 0.001) {                                            // halation: bright parts bleed a little into their surroundings
        vec2 e = 20.0 / fsize;
        vec3 g = sq3(q) * 2.0 + sq3(q + vec2(e.x, 0.0)) + sq3(q - vec2(e.x, 0.0)) + sq3(q + vec2(0.0, e.y)) + sq3(q - vec2(0.0, e.y))
               + 0.5 * (sq3(q + e * 1.5) + sq3(q - e * 1.5) + sq3(q + vec2(e.x, -e.y) * 1.5) + sq3(q + vec2(-e.x, e.y) * 1.5));
        float k = 0.09 * halo;
        c = c * (1.0 - k) + (g / 8.0) * k * mix(vec3(1.0), vec3(1.3, 0.72, 0.5), chroma);
      }
      if (grain > 0.001) {                                           // silver grain: a new field every film frame, strongest in the mid greys
        vec2 gp = q * fsize / gpx, gi = floor(gp);
        float n1 = h31(vec3(gi, seed.z)) + h31(vec3(gi, seed.z + 61.0)) - 1.0, n2 = vn(gp * 0.37 + seed.xy) - 0.5;
        vec3 n = vec3(n1 * 0.75 + n2 * 0.9);
        if (chroma > 0.001) n = mix(n, n * 0.6 + (vec3(h31(vec3(gi, seed.z + 113.0)), h31(vec3(gi, seed.z + 173.0)), h31(vec3(gi, seed.z + 229.0))) - 0.5) * 1.1, chroma);
        vec3 e = sqrt(max(c, 0.0));
        vec3 amp = grain * 1.6 * (0.03 + 0.105 * smoothstep(0.02, 0.45, e) * (1.0 - 0.7 * smoothstep(0.6, 1.0, e)));
        e = max(e + n * amp, 0.0); c = e * e;
      }
      c = veil + (1.0 - veil) * c;                                   // black film still passes a little light
    }
    float m = 1.0;
    if (edgeW > 0.0) {                                               // the aperture plate: rounded corners, an edge out of focus, lint
      vec2 pp = (uv - 0.5) * vec2(aspect, 1.0), b = vec2(aspect, 1.0) * 0.5 - corner, d = abs(pp) - b;
      float sd = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - corner;
      vec2 lp = uv * vec2(aspect, 1.0);
      sd += pow(vn(lp * 46.0), 7.0) * edgeW * 1.7 + (vn(lp * 190.0) - 0.5) * edgeW * 0.12;   // lint on the plate's edge, here and there
      m = 1.0 - smoothstep(-edgeW, edgeW * 0.12, sd);
    }
    vec2 hc = (uv * 2.0 - 1.0) * vec2(1.0, 1.0 / aspect);
    m *= max(1.0 - hot * dot(hc, hc), 0.0);                         // the lamp's hot centre
    gl_FragColor = vec4(sqrt(clamp(c * m, 0.0, 1.0)), 1.0);
  }`;
// The gate's light on a 64 × 48 grid, then its mean in each tile of the 4 × 3 grid the tile plates were rendered with.
export const FS_M64 = `precision highp float; uniform sampler2D t; varying vec2 uv;
  void main() { vec3 s = vec3(0.0);
    for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) { vec3 c = texture2D(t, uv + (vec2(float(i), float(j)) - 1.5) / vec2(256.0, 192.0)).rgb; s += c * c; }
    gl_FragColor = vec4(sqrt(s / 16.0), 1.0); }`;
export const FS_M12 = `precision highp float; uniform sampler2D t; varying vec2 uv;
  void main() { vec3 s = vec3(0.0); vec2 o = floor(uv * vec2(4.0, 3.0)) * 16.0;
    for (int j = 0; j < 16; j++) for (int i = 0; i < 16; i++) { vec3 c = texture2D(t, (o + vec2(float(i), float(j)) + 0.5) / vec2(64.0, 48.0)).rgb; s += c * c; }
    gl_FragColor = vec4(sqrt(s / 256.0), 1.0); }`;
// Dust in the beam: each mote hangs somewhere between the lens and the wall, drifts slowly across the beam's section
// and is lit by the film's colour at that point of the section. Near the lens it is far out of the camera's focus: a
// large soft disc. Near the wall it is a point.
export const VS_DUST = `attribute vec4 a, b;
  uniform float time, amount, scale; uniform vec2 lens, scr; uniform mat3 H; uniform vec3 fit;
  varying vec4 v;
  void main() {
    float s = mix(0.05, 0.93, pow(a.x, 0.8));                       // 0 at the lens, 1 on the wall, along the beam as the camera sees it
    float sp = 1.0 / (0.12 + s);                                    // near the lens the beam is narrow: the same drift crosses it sooner
    vec2 dr = ((a.zw - 0.5) * vec2(0.03, 0.018) + vec2(0.004, -0.005)) * sp;
    vec2 wob = vec2(sin(time * (0.21 + b.x * 0.3) + b.y * 6.283), cos(time * (0.17 + b.y * 0.25) + b.x * 6.283)) * 0.012 * sp;
    vec2 g = fract(vec2(a.y, b.z) + dr * time) * 1.5 - 0.25 + wob;  // its place in the beam's section, gate coordinates
    vec3 hp = H * vec3(g, 1.0);
    vec2 pp = mix(lens, hp.xy / hp.z, s), c = fit.xy + pp * fit.z;
    gl_Position = vec4(c.x / scr.x * 2.0 - 1.0, 1.0 - c.y / scr.y * 2.0, 0.0, 1.0);
    float near = pow(1.0 - s, 2.6), size = (1.15 + b.w * 0.7 + 10.0 * near) * scale;
    gl_PointSize = size;
    float inside = smoothstep(-0.015, 0.03, min(min(g.x, 1.0 - g.x), min(g.y, 1.0 - g.y)));
    float tw = 0.5 + 0.5 * sin(time * (0.9 + b.x * 2.6) + a.y * 40.0); tw = 0.35 + 0.65 * tw * tw;   // a mote tumbles and glints
    float keep = step(b.w, amount * 0.62);                          // fewer motes at a lower amount
    // the same light spread over a larger disc is dimmer: about one over its area
    float lum = keep * inside * tw * (0.3 + 0.7 * a.x) * 2.6 / (1.6 + size * size / (scale * scale));
    v = vec4(g, smoothstep(0.02, 0.35, near), lum);
  }`;
export const FS_DUST = `precision mediump float; uniform sampler2D means; varying vec4 v;
  void main() {
    vec2 d = gl_PointCoord * 2.0 - 1.0; float r = length(d);
    float sharp = exp(-r * r * 4.5), disc = smoothstep(1.0, 0.7, r) * (0.8 + 0.3 * r * r);
    vec3 f = texture2D(means, clamp(v.xy, 0.0, 1.0)).rgb; f *= f;
    gl_FragColor = vec4(sqrt(f * v.w * mix(sharp, disc, v.z)), 1.0);
  }`;
export function fsMain(def) {
  return `precision highp float;
  #define LEAK ${def.leak ? 1 : 0}
  #define LOOP ${def.loop ? 1 : 0}
  #define BOUNCE ${def.bounce}
  #define DUST ${def.dust ? 1 : 0}
  #define LOOP3 ${def.loop3 ? 1 : 0}
  uniform sampler2D amb, direct, lut, gate, means;
  #if LEAK
  uniform sampler2D leak;
  #endif
  #if BOUNCE > 0
  uniform sampler2D bounce;
  #endif
  #if LOOP
  uniform sampler2D loopT; uniform vec4 loopR, loopE; uniform vec2 loopP; uniform float loopV;
  #endif
  #if DUST
  uniform sampler2D dustT; uniform float dustK;
  #endif
  uniform vec2 scr, img, enc, fade; uniform vec3 fit, lampC, beamC, white; uniform mat3 hinv;
  uniform float room, cover, gaspect, glow, noiseA, seed, haze, time, beamW, solid, wallA, speckK, paperA, lgrain;
  uniform vec2 uvpx;
  uniform vec4 beamG;                                                              // the lens (plate pixels), and from it to the middle of the gate
  ${GLSL_HASH}
  vec3 dec(vec3 y) { return step(0.5 / 255.0, y) * exp2(y * enc.x + enc.y); }      // the plates: log2 in 8 bits
  vec3 agx(vec3 c) {                                                               // the scene's own view transform
    vec3 x = clamp((log2(max(c, vec3(0.000244))) + 12.0) / 15.0, 0.0, 1.0) * 31.0;
    float b0 = floor(x.b), b1 = min(b0 + 1.0, 31.0), y = (31.0 - x.g + 0.5) / 32.0;
    return mix(texture2D(lut, vec2((b0 * 32.0 + x.r + 0.5) / 1024.0, y)).rgb, texture2D(lut, vec2((b1 * 32.0 + x.r + 0.5) / 1024.0, y)).rgb, x.b - b0);
  }
  vec3 sq(vec3 c) { return c * c; }
  // Fine dust in the stray light of the room (layout 4: small bright specks over the dark under the picture, a few on
  // it): each hangs in its own cell of the plate, drifts a little, glints, and is gone after some seconds.
  float speckL(vec2 p, float cell, float r0, float r1, float prob, float life, float salt) {
    vec2 g = p / cell, id = floor(g), f = fract(g);
    float h = h21(id + salt);
    if (h > prob) return 0.0;
    float h2 = h21(id + salt + 31.7), h3 = h21(id + salt + 77.1), h4 = h21(id + salt + 113.3);
    float ph = fract(time / (life * (0.7 + 0.6 * h2)) + h3);
    vec2 pos = 0.24 + 0.52 * vec2(h2, h4) + ((vec2(h3, h4) - 0.5) * 0.3 + vec2(0.05, 0.035)) * (ph - 0.5);
    vec2 d = (f - pos) * cell; float r = mix(r0, r1, h2);
    float a = smoothstep(0.0, 0.18, ph) * (1.0 - smoothstep(0.78, 1.0, ph));
    float tw = 0.55 + 0.45 * sin(time * (1.3 + 2.9 * h4) + 6.283 * h3);
    return exp(-dot(d, d) / (r * r)) * a * tw * (0.35 + 0.65 * h4);
  }
  void main() {
    vec2 px = vec2(gl_FragCoord.x, scr.y - gl_FragCoord.y);                        // canvas pixels, y down
    vec2 ip = (px - fit.xy) / fit.z, q = ip / img;                                 // plate pixels, plate fractions
    if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) { gl_FragColor = vec4(0.0); return; }
    vec3 A = dec(texture2D(amb, q).rgb), D = dec(texture2D(direct, q).rgb);
    float mk = 1.0;                                                                 // what stands in front of the wall (the machine); 1 where nothing says otherwise
  #if LOOP
    if (loopV > 0.001) {                                                            // the camera coming in: the room's own light over the machine's matte, frame by frame
      vec2 iq = vec2(clamp(q.x, 0.001, 0.999), clamp(q.y, 0.003, 0.997) * 0.5);
      A = mix(A, dec(texture2D(loopT, iq).rgb), loopV);
      mk = mix(1.0, smoothstep(0.06, 0.94, texture2D(loopT, iq + vec2(0.0, 0.5)).g), loopV);
    }
  #endif
    vec3 base = room * A;
    float lk = 0.0; vec3 lr = vec3(0.0);
  #if LEAK
    vec3 K = dec(texture2D(leak, q).rgb);
    base += lampC * K;
  #else
    vec3 K = vec3(0.0);
  #endif
  #if LOOP
    vec2 lq = (ip - loopR.xy) / loopR.zw;
    if (loopP.x > 0.001 && lq.x > 0.0 && lq.x < 1.0 && lq.y > 0.0 && lq.y < 1.0) {  // the reels: the baked loop of amb + leak, brought to the present levels
      vec4 e4 = clamp(vec4(lq.x * loopR.z, lq.y * loopR.w, (1.0 - lq.x) * loopR.z, (1.0 - lq.y) * loopR.w) / max(loopP.y, 0.5), 0.0, 1.0);
      e4 = max(e4, 1.0 - loopE);                                                    // no feather on a side that is the plate's own edge
      float k = min(min(e4.x, e4.y), min(e4.z, e4.w)); k = k * k * (3.0 - 2.0 * k);
    #if LOOP3
      // three panels: leak, the gate's own light, the rest. Side by side for the reel patch, one under the other for the camera move.
      vec2 p0 = loopV > 0.5 ? vec2(lq.x, clamp(lq.y, 0.003, 0.997) / 3.0) : vec2(clamp(lq.x, 0.004, 0.996) / 3.0, lq.y);
      vec2 dp = loopV > 0.5 ? vec2(0.0, 1.0 / 3.0) : vec2(1.0 / 3.0, 0.0);
      vec3 L = dec(texture2D(loopT, p0).rgb);
      base = mix(base, L * (base + 1e-5) / (A + K + 1e-5), k * loopP.x);
      D = mix(D, dec(texture2D(loopT, p0 + dp).rgb), k * loopP.x);
      lk = k * loopP.x; lr = dec(texture2D(loopT, p0 + 2.0 * dp).rgb);
    #else
      vec3 L = dec(texture2D(loopT, lq).rgb);
      base = mix(base, L * (base + 1e-5) / (A + K + 1e-5), k * loopP.x);
    #endif
    }
  #endif
    vec3 h = hinv * vec3(ip, 1.0); vec2 uv = h.xy / h.z;                           // plate pixel to gate coordinates
    vec3 F = h.z > 0.0 ? sq(texture2D(gate, uv).rgb) : vec3(0.0);
    if (paperA > 0.0 && h.z > 0.0) {                                               // paper, not a projection: what the room's own light shows of the sheet is the print too
      vec2 e2 = min(uv, 1.0 - uv) / uvpx; float ins = clamp(min(e2.x, e2.y) + 0.5, 0.0, 1.0);
      base += room * A * (F / paperA - 1.0) * ins;
    }
    vec3 R = vec3(0.0);
  #if BOUNCE == 2
    for (int k = 0; k < 12; k++) {                                                 // twelve tiles, 4 across, 3 down, tile 0 top left
      vec2 o = vec2(mod(float(k), 4.0), floor(float(k) / 4.0));
      R += dec(texture2D(bounce, (o + clamp(q, 0.002, 0.998)) / vec2(4.0, 3.0)).rgb) * sq(texture2D(means, (o + 0.5) / vec2(4.0, 3.0)).rgb);
    }
  #elif BOUNCE == 1
    vec3 mall = vec3(0.0);
    for (int k = 0; k < 12; k++) { vec2 o = vec2(mod(float(k), 4.0), floor(float(k) / 4.0)); mall += sq(texture2D(means, (o + 0.5) / vec2(4.0, 3.0)).rgb); }
    R = dec(texture2D(bounce, q).rgb) * mall / 12.0;
  #endif
  #if LOOP3
    if (lk > 0.0) {
      vec3 mAll = vec3(0.0);
      for (int k2 = 0; k2 < 12; k2++) { vec2 o2 = vec2(mod(float(k2), 4.0), floor(float(k2) / 4.0)); mAll += sq(texture2D(means, (o2 + 0.5) / vec2(4.0, 3.0)).rgb); }
      R = mix(R, lr * mAll / 12.0, lk);
    }
  #endif
    if (haze > 0.0) {                                                              // the air in the beam is never still: its light drifts a little
      vec2 dl = ip - beamG.xy; float l2 = dot(beamG.zw, beamG.zw), al = dot(dl, beamG.zw) / l2, ac = (dl.x * beamG.w - dl.y * beamG.z) / l2;
      float across = ac / ((al + 0.04) * beamW);                                   // 1 at the beam's edge, whatever the plate
      float inb = smoothstep(0.0, 0.06, al) * (1.0 - smoothstep(0.85, 1.1, al)) * (1.0 - smoothstep(0.7, 1.2, abs(across)));
      vec2 sp = vec2(al * 5.0 - time * 0.035, across * 0.8 + time * 0.021);
      R *= 1.0 + haze * inb * ((vn(sp) - 0.5) * 0.5 + (vn(sp * 2.7 + 11.0) - 0.5) * 0.22);
    }
    vec3 beam = D * F + R;
    if (glow > 0.0 && h.z > 0.0) {                                                 // the camera's own glow around the lit picture
      vec2 gu = clamp(uv, 0.0, 1.0); float dO = length((uv - gu) * vec2(gaspect, 1.0));
      beam += white * sq(texture2D(means, gu).rgb) * glow * exp(-dO * dO * 55.0);
    }
  #if DUST
    beam += sq(texture2D(dustT, gl_FragCoord.xy / scr).rgb) * dustK * white;
  #endif
    if (speckK > 0.001) {
      float xb = q.x * (img.x / img.y) / 1.4;                                        // across the room's own 7 : 5, whatever the plate's width
      float sw = (1.0 - smoothstep(0.62, 0.98, xb)) * (0.35 + 0.65 * smoothstep(0.25, 0.85, q.y));
      if (paperA > 0.0) sw = clamp(dot(K, vec3(1.0)) / (dot(white, vec3(1.0)) * 0.045), 0.0, 1.0);   // a print's wall: dust shows in the lamp's pool alone
      beam += white * speckK * sw * (0.15 * speckL(ip, 118.0, 0.9, 1.6, 0.58, 7.0, 3.0) + 0.20 * speckL(ip, 263.0, 1.5, 2.7, 0.45, 9.0, 19.0) + 0.035 * speckL(ip, 710.0, 5.0, 9.5, 0.4, 12.0, 41.0));
    }
    vec3 c = agx(base + beamC * beam);
    c *= 1.0 + (h31(vec3(floor(px / 1.6), seed + 31.0)) - 0.5) * 0.24 * lgrain;                  // grain in the light itself: in the air and the glow as on the picture
    c += (h31(vec3(px, seed)) - 0.5) * noiseA;                                           // sensor noise and dither: the dark never bands, never freezes
    // a room laid over a page is light only (it adds onto the page's own ground). A world that fills the screen is opaque:
    // its machine first, over the page, then the wall behind it.
    float a = cover * (1.0 - smoothstep(fade.x, fade.y, q.x)) * mix(1.0, mix(mk, 1.0, wallA), solid);
    gl_FragColor = vec4(max(c, 0.0) * a, a * solid);                                     // light only: premultiplied with no alpha, it adds onto the dark ground behind
  }`;
}
