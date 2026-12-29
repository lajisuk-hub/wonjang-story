// 완성 그림 한 장 → 밑그림 선(l), 펜이 긋는 순서(T), 칠하는 순서(B), 색 칠할 곳(C)
// 원본 방법: 해오라기/wonjang-mentor-reel 의 story/lines.py · final.py(tmap) · reel_draw.py(brushmap)
export const W = 1080, H = 1920;
const hw = W / 2, hh = H / 2;

function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// 상자 흐리기(가로·세로), n번
function box(src, w, h, r, n = 2) {
  let a = src, b = new Float32Array(w * h); const k = 1 / (2 * r + 1);
  for (let p = 0; p < n; p++) {
    for (let y = 0; y < h; y++) { const o = y * w; let s = a[o] * (r + 1); for (let x = 0; x < r; x++) s += a[o + Math.min(x, w - 1)]; for (let x = 0; x < w; x++) { s += a[o + Math.min(x + r, w - 1)] - (x ? a[o + Math.max(x - r - 1, 0)] : a[o]); b[o + x] = s * k; } }
    const c = p ? a : new Float32Array(w * h);
    const s = new Float32Array(w);
    for (let x = 0; x < w; x++) s[x] = b[x] * (r + 1);
    for (let y = 0; y < r; y++) for (let x = 0, o = Math.min(y, h - 1) * w; x < w; x++) s[x] += b[o + x];
    for (let y = 0; y < h; y++) { const i = Math.min(y + r, h - 1) * w, j = (y ? Math.max(y - r - 1, 0) : 0) * w, o = y * w; for (let x = 0; x < w; x++) { s[x] += b[i + x] - b[j + x]; c[o + x] = s[x] * k; } }
    a = c;
  }
  return a;
}
// 넓히기(최댓값)/좁히기(최솟값), 정사각 창
function morph(src, w, h, r, max) {
  const t = new Float32Array(w * h), o = new Float32Array(w * h);
  const pick = max ? (a, b) => (a > b ? a : b) : (a, b) => (a < b ? a : b);
  for (let y = 0; y < h; y++) for (let x = 0, q = y * w; x < w; x++) { let v = src[q + x]; for (let k = Math.max(0, x - r), e = Math.min(w - 1, x + r); k <= e; k++) v = pick(v, src[q + k]); t[q + x] = v; }
  for (let y = 0; y < h; y++) { const a = Math.max(0, y - r), e = Math.min(h - 1, y + r), q = y * w; for (let x = 0; x < w; x++) { let v = t[q + x]; for (let k = a; k <= e; k++) v = pick(v, t[k * w + x]); o[q + x] = v; } }
  return o;
}
function shrink(src, w, h, f) {
  const a = w / f, b = h / f, o = new Float32Array(a * b);
  for (let y = 0; y < b; y++) for (let x = 0; x < a; x++) { let s = 0; for (let j = 0; j < f; j++) for (let i = 0; i < f; i++) s += src[(y * f + j) * w + x * f + i]; o[y * a + x] = s / (f * f); }
  return o;
}
function grow(src, w, h, f) {
  const a = w * f, b = h * f, o = new Float32Array(a * b);
  for (let y = 0; y < b; y++) { const v = Math.max(0, (y + 0.5) / f - 0.5), y0 = v | 0, y1 = Math.min(h - 1, y0 + 1), fy = v - y0; for (let x = 0; x < a; x++) { const u = Math.max(0, (x + 0.5) / f - 0.5), x0 = u | 0, x1 = Math.min(w - 1, x0 + 1), fx = u - x0; o[y * a + x] = (src[y0 * w + x0] * (1 - fx) + src[y0 * w + x1] * fx) * (1 - fy) + (src[y1 * w + x0] * (1 - fx) + src[y1 * w + x1] * fx) * fy; } }
  return o;
}
// 선을 한 점 굵기 뼈대로 (Zhang-Suen)
function thinLines(m, w, h) {
  let pts = []; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { if (m[y * w + x]) pts.push(y * w + x); }
  for (let x = 0; x < w; x++) m[x] = m[(h - 1) * w + x] = 0; for (let y = 0; y < h; y++) m[y * w] = m[y * w + w - 1] = 0;
  const N = [-w, -w + 1, 1, w + 1, w, w - 1, -1, -w - 1];
  for (let it = 0, ch = true; ch && it < 40; it++) {
    ch = false;
    for (let s = 0; s < 2; s++) {
      const kill = [];
      for (const i of pts) {
        let b = 0, a = 0; for (let k = 0; k < 8; k++) { const v = m[i + N[k]]; b += v; if (!v && m[i + N[(k + 1) % 8]]) a++; }
        if (a !== 1 || b < 2 || b > 6) continue;
        const p2 = m[i - w], p4 = m[i + 1], p6 = m[i + w], p8 = m[i - 1];
        if (s ? !(p2 && p4 && p8) && !(p2 && p6 && p8) : !(p2 && p4 && p6) && !(p4 && p6 && p8)) kill.push(i);
      }
      for (const i of kill) m[i] = 0;
      if (kill.length) { ch = true; pts = pts.filter((i) => m[i]); }
    }
  }
  return pts;
}
// 뼈대를 따라가며 획으로 나누기
function strokes(m, w, h, pts) {
  const NB = [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]], out = [];
  const nb = (i) => { let c = 0; for (const [y, x] of NB) c += m[i + y * w + x]; return c; };
  for (const st of [...pts.filter((i) => nb(i) === 1), ...pts]) {
    if (!m[st]) continue;
    let y = (st / w) | 0, x = st % w, dy = 0, dx = 0; m[st] = 0; const p = [st];
    for (;;) {
      let best = -9, by = 0, bx = 0;
      for (const [ny, nx] of NB) if (m[(y + ny) * w + x + nx]) { const s = ny * dy + nx * dx; if (s > best) { best = s; by = ny; bx = nx; } }
      if (best > -9) { y += by; x += bx; dy = 0.75 * dy + by; dx = 0.75 * dx + bx; }
      else {
        const n = Math.hypot(dy, dx); if (n < 0.5) break; let hit = null;
        for (let r = 2; r < 8 && !hit; r++) for (const s of [0, -1, 1, -2, 2]) { const yy = Math.round(y + (dy * r - dx * s) / n), xx = Math.round(x + (dx * r + dy * s) / n); if (yy > 0 && yy < h - 1 && xx > 0 && xx < w - 1 && m[yy * w + xx]) { hit = [yy, xx]; break; } }
        if (!hit) break; [y, x] = hit;
      }
      m[y * w + x] = 0; p.push(y * w + x);
    }
    if (p.length > 2) out.push(p);
  }
  return out;
}
// 가운데 인물 쪽을 먼저, 가까운 획으로 이어 가며 긋는 순서
function order(l) {
  const w = hw, h = hh, sm = shrink(l, W, H, 2), m = new Uint8Array(w * h);
  for (let i = 0; i < m.length; i++) m[i] = sm[i] > 0.24 ? 1 : 0;
  const all = strokes(m, w, h, thinLines(m, w, h)), T = new Float32Array(w * h).fill(-1), groups = [[], []];
  for (const p of all) { let c = 0; for (const i of p) { const y = (i / w | 0) / h, x = (i % w) / w; if (x > 0.12 && x < 0.88 && y > 0.1 && y < 0.8) c++; } groups[c > p.length * 0.8 ? 0 : 1].push(p); }
  const G = [[0, 0.62, 3], [0.35, 1, 5]];
  groups.forEach((ps, gi) => {
    const [t0, t1, pens] = G[gi], seq = []; let py = h * 0.24, px = w * 0.5;
    for (const bucket of [ps.filter((p) => p.length >= 45), ps.filter((p) => p.length < 45)]) {
      const e = bucket.map((q) => [q[0] / w | 0, q[0] % w, q[q.length - 1] / w | 0, q[q.length - 1] % w]), live = bucket.map((_, i) => i);
      while (live.length) {
        let bd = 1e9, bi = 0, rev = false;
        for (let k = 0; k < live.length; k++) { const a = e[live[k]], d0 = Math.abs(a[0] - py) + Math.abs(a[1] - px), d1 = Math.abs(a[2] - py) + Math.abs(a[3] - px); if (d0 < bd) { bd = d0; bi = k; rev = false; } if (d1 < bd) { bd = d1; bi = k; rev = true; } }
        const id = live[bi]; live[bi] = live[live.length - 1]; live.pop();
        const q = rev ? bucket[id].slice().reverse() : bucket[id]; seq.push(q); const z = q[q.length - 1]; py = z / w | 0; px = z % w;
      }
    }
    const tot = seq.reduce((s, q) => s + q.length + 6, 0), part = tot / pens; let s = 0;
    for (const q of seq) { for (let k = 0; k < q.length; k++) T[q[k]] = t0 + Math.min(1, ((s % part) + k) / part) * (t1 - t0); s += q.length + 6; }
  });
  // 선 둘레는 가장 가까운 획의 때를 따른다
  let q = []; for (let i = 0; i < T.length; i++) if (T[i] >= 0) q.push(i);
  if (!q.length) { T.fill(0.5); return T; }
  while (q.length) { const n = []; for (const i of q) { const x = i % w; for (const j of [i - w, i + w, x ? i - 1 : -1, x < w - 1 ? i + 1 : -1]) if (j >= 0 && j < T.length && T[j] < 0) { T[j] = T[i]; n.push(j); } } q = n; }
  return T;
}
// 붓이 비스듬히 왔다 갔다 칠하는 순서 (그림과 상관없이 같아서 한 번만 만든다)
let BR = null;
function brush() {
  if (BR) return BR;
  const r = mulberry(7), gs = () => { let s = 0; for (let i = 0; i < 6; i++) s += r(); return (s - 3) * 1.41; };
  const ns = (c, a) => { const w = Math.ceil(W / c) + 2, h = Math.ceil(H / c) + 2, g = new Float32Array(w * h).map(gs); return (x, y) => { const u = x / c, v = y / c, x0 = u | 0, y0 = v | 0; let fx = u - x0, fy = v - y0; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const i = y0 * w + x0; return ((g[i] * (1 - fx) + g[i + 1] * fx) * (1 - fy) + (g[i + w] * (1 - fx) + g[i + w + 1] * fx) * fy) * a; }; };
  const n1 = ns(90, 9), n2 = ns(14, 2.5), st = new Float32Array(1400).map(gs), q = (-35 * Math.PI) / 180, co = Math.cos(q), si = Math.sin(q), bw = 95;
  const vmin = -20, vmax = -W * si + H * co + 20, umin = H * si, umax = W * co, n = Math.floor((vmax - vmin) / bw) + 1;
  BR = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x * co + y * si, v = -x * si + y * co + n1(x, y) + n2(x, y), k = Math.max(0, (v - vmin) / bw), b = Math.floor(k); let f = (u - umin) / (umax - umin); if (b % 2) f = 1 - f;
    const s = st[Math.max(0, Math.min(1399, ((v + 200) / 2.2) | 0))];
    BR[y * W + x] = Math.max(0, Math.min(255, ((b + (f + s * 0.045) * 1.5) / (n + 0.6)) * 255));
  }
  return BR;
}

export function makeMaps(px) {
  const n = W * H, g = new Float32Array(n), sat = new Float32Array(n);
  // 종이색: 아래 빈 종이의 가운데값
  const pap = [0, 1, 2].map((c) => { const v = []; for (let y = 1700; y < 1880; y += 3) for (let x = 40; x < W - 40; x += 7) v.push(px[(y * W + x) * 4 + c]); v.sort((a, b) => a - b); return v[v.length >> 1] || 230; });
  for (let i = 0; i < n; i++) { const r = px[i * 4] / pap[0], a = px[i * 4 + 1] / pap[1], b = px[i * 4 + 2] / pap[2]; const mx = Math.max(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]), mn = Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]); sat[i] = mx - mn > 125 ? 1 : 0; g[i] = Math.min(1, sat[i] ? (mx / 255) * 1.05 : Math.min(r, a, b)); }
  const cl = morph(morph(g, W, H, 4, true), W, H, 4, false);
  // 새까맣게 칠한 곳(머리·옷)은 테두리와 밝은 결만 선으로
  const dk = new Float32Array(n); for (let i = 0; i < n; i++) dk[i] = g[i] < 0.45 ? 1 : 0;
  let d4 = box(shrink(dk, W, H, 4), W / 4, H / 4, 1, 3); for (let i = 0; i < d4.length; i++) d4[i] = d4[i] > 0.42 ? 1 : 0;
  d4 = box(morph(morph(d4, W / 4, H / 4, 3, false), W / 4, H / 4, 3, true), W / 4, H / 4, 1, 1);
  const fill = grow(d4, W / 4, H / 4, 4), hl = box(g, W, H, 1, 1), wide = box(hl, W, H, 8, 2), l = new Float32Array(n);
  let bot = 0;
  for (let y = 0; y < H; y++) { let s = 0; for (let x = 0; x < W; x++) {
    const i = y * W + x, f = Math.min(1, Math.max(0, (fill[i] - 0.3) / 0.4)), th = cl[i] - g[i], inn = Math.min(0.75, Math.max(0, (hl[i] - wide[i] - 0.1) * 2.2)), ed = Math.max(0, 1 - Math.abs(fill[i] - 0.5) / 0.13) * 0.75;
    l[i] = Math.min(1, Math.max(th * (1 - f) + inn * f, ed) * 1.1) * 0.88; if (g[i] < 0.6) s++; }
    if (y < 1720 && s > 14) bot = y; }
  const T = order(l), B = brush();
  // 색 칠할 곳: 작은 점은 빼고, 테두리까지 살짝 넓혀서
  const cs = shrink(sat, W, H, 2), cm = new Uint8Array(hw * hh); let y0 = H, y1 = 0;
  { const m = cs.map((v) => (v > 0.5 ? 1 : 0)), seen = new Uint8Array(m.length); for (let i = 0; i < m.length; i++) if (m[i] && !seen[i]) { const q = [i]; seen[i] = 1; for (let k = 0; k < q.length; k++) { const j = q[k], x = j % hw; for (const t of [j - hw, j + hw, x ? j - 1 : -1, x < hw - 1 ? j + 1 : -1]) if (t >= 0 && t < m.length && m[t] && !seen[t]) { seen[t] = 1; q.push(t); } } if (q.length > 60) for (const j of q) { cm[j] = 1; const y = (j / hw | 0) * 2; y0 = Math.min(y0, y); y1 = Math.max(y1, y); } } }
  const c2 = morph(morph(morph(Float32Array.from(cm), hw, hh, 3, true), hw, hh, 3, false), hw, hh, 2, true);
  const a1 = new Uint8Array(n * 4), a2 = new Uint8Array(hw * hh * 4);
  for (let i = 0; i < n; i++) { a1[i * 4] = l[i] * 255; a1[i * 4 + 1] = B[i]; a1[i * 4 + 3] = 255; }
  for (let i = 0; i < T.length; i++) { a2[i * 4] = Math.min(255, T[i] * 255); a2[i * 4 + 1] = c2[i] * 255; a2[i * 4 + 3] = 255; }
  // 그림 맨 아래가 자막에 닿지 않게 위로 올릴 만큼
  const up = Math.max(0, Math.min(190, Math.round(900 + (bot - 900) * 1.05 - 1440)));
  return { a1, a2, pap, up, cy: y1 > y0 ? [y0, y1 + 1] : [0, H] };
}
