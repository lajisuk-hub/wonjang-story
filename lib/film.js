// 영상 한 장면을 그리는 곳. 미리보기와 저장이 같은 함수를 쓴다.
import { W, H, makeMaps } from './maps';
export { W, H };
export const FPS = 30, DUR = 6.4, ENDDUR = 6.5, XF = 0.4;
const DRAW = 4.6, INK = '34,29,26';
const VS = `#version 300 es
in vec2 p; out vec2 o; void main(){ o=vec2((p.x+1.)*540.,(1.-p.y)*960.); gl_Position=vec4(p,0,1); }`;
const FS = `#version 300 es
precision highp float; in vec2 o; out vec4 c;
uniform sampler2D F,A,M,N; uniform vec3 pap; uniform vec2 cy; uniform float t,z,up,alpha,blank;
const vec3 TONE=vec3(247.,234.,210.)/255.;
float e(float a,float b){ return clamp((t-a)/(b-a),0.,1.); }
void main(){
  vec3 P=TONE*(1.+(texture(N,o/256.).r-.5)*.03);
  if(blank>.5){ c=vec4(P,alpha); return; }
  vec2 s=vec2((o.x-(1.-z)*600.)/z,(o.y+up-(1.-z)*900.)/z), u=s/vec2(1080.,1920.), d=1.2/vec2(1080.,1920.);
  vec4 a=texture(A,u), m=texture(M,u); float l=a.r, B=a.g, T=m.r, C=smoothstep(.3,.7,m.g);
  vec3 f0=texture(F,u).rgb, bl=(texture(F,u+vec2(d.x,0)).rgb+texture(F,u-vec2(d.x,0)).rgb+texture(F,u+vec2(0,d.y)).rgb+texture(F,u-vec2(0,d.y)).rgb)*.25;
  vec3 f=clamp(TONE*(f0+(f0-bl)*.6)/pap,0.,1.);
  float k=${(DRAW / 8.9).toFixed(5)};
  vec3 pen=P*(1.-min(l*.8,.5)*vec3(.92,.96,1.));
  vec3 im=mix(P,pen,clamp((e(.2*k,3.7*k)*1.03-T)/.02,0.,1.));
  im=mix(im,min(im,P*(1.-l)),clamp((e(3.3*k,4.9*k)*1.08-T)/.06,0.,1.));
  im=mix(im,f,clamp((e(4.5*k,8.2*k)*1.02-B)/.008,0.,1.)*(1.-C));
  im=mix(im,f,clamp((e(8.*k,8.9*k)*1.3-clamp((cy.y-s.y)/(cy.y-cy.x),0.,1.))/.015,0.,1.)*C);
  c=vec4(im,alpha);
}`;

export function makeFilm() {
  const glc = document.createElement('canvas'); glc.width = W; glc.height = H;
  const gl = glc.getContext('webgl2', { alpha: false, preserveDrawingBuffer: true, antialias: false });
  if (!gl) throw new Error('이 휴대폰(브라우저)에서는 영상을 만들 수 없어요. 크롬이나 사파리를 최신으로 바꿔 주세요.');
  const sh = (k, s) => { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {}; for (const n of ['F', 'A', 'M', 'N', 'pap', 'cy', 't', 'z', 'up', 'alpha', 'blank']) U[n] = gl.getUniformLocation(pr, n);
  gl.uniform1i(U.F, 0); gl.uniform1i(U.A, 1); gl.uniform1i(U.M, 2); gl.uniform1i(U.N, 3);
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  const tex = (w, h, data, filter, wrap) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return x; };
  const g = new Uint8Array(256 * 256 * 4); for (let i = 0; i < 65536; i++) { g[i * 4] = 127 + (Math.random() + Math.random() - 1) * 90; g[i * 4 + 3] = 255; }
  const grain = tex(256, 256, g, gl.LINEAR, gl.REPEAT);

  const scenes = [];   // {tex, pap, up, cy}
  const film = {
    scenes,
    // 그림 한 장을 준비한다 (1~2초)
    load(i, img) {
      const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true });
      const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, s = Math.max(W / iw, H / ih); x.imageSmoothingQuality = 'high';
      x.drawImage(img, (W - iw * s) / 2, (H - ih * s) / 2, iw * s, ih * s);
      const px = x.getImageData(0, 0, W, H).data, m = makeMaps(px);
      if (scenes[i]) scenes[i].tex.forEach((q) => gl.deleteTexture(q));
      scenes[i] = { tex: [tex(W, H, new Uint8Array(px.buffer), gl.LINEAR, gl.MIRRORED_REPEAT), tex(W, H, m.a1, gl.LINEAR, gl.MIRRORED_REPEAT), tex(W / 2, H / 2, m.a2, gl.NEAREST, gl.MIRRORED_REPEAT)], pap: m.pap.map((v) => v / 255), up: m.up, cy: m.cy };
    },
    total: (lines) => lines.length * DUR + ENDDUR,
    // ctx 에 t초의 화면을 그린다. lines = 장면마다 이야기, name = 어린이집 이름, slogan = 2027년 슬로건
    draw(ctx, t, lines, { name, slogan }) {
      const n = lines.length, j = Math.min(n, Math.floor(t / DUR + 1e-6)), u = t - j * DUR;
      pass(j, u, 1);
      if (j && u < XF) pass(j - 1, DUR, 1 - u / XF);
      ctx.drawImage(glc, 0, 0, W, H);
      ctx.save(); ctx.textBaseline = 'top'; ctx.textAlign = 'left';
      for (let k = 0; k < n; k++) {
        const s = k * DUR + 0.9, e = (k + 1) * DUR; if (t < s || t >= e + XF) continue;
        const ls = twoLines(ctx, lines[k]), tot = ls.reduce((m, l) => m + [...l].length, 0); const sz = fit(ctx, ls, 56); let left = Math.floor(((t - s) / 2.2) * tot) + 1; const a = 1 - Math.min(1, Math.max(0, (t - e) / XF));
        ls.forEach((l, q) => { put(ctx, l, 1482 + q * 78, sz, left, a); left -= [...l].length; });
      }
      if (j >= n) {
        // 끝 화면: 어린이집 이름 → 내년 이야기(슬로건) → 2027년도 기대해주세요
        if (u >= 0.5) put(ctx, name, 690, 112, Math.floor((u - 0.5) / 0.07) + 1, 1);
        if (u > 1.3) { ctx.fillStyle = 'rgb(243,115,10)'; ctx.beginPath(); ctx.roundRect(330, 852, Math.max(12, 420 * Math.min(1, (u - 1.3) / 0.5)), 12, 6); ctx.fill(); }
        const ls = slogan ? twoLines(ctx, slogan) : []; let left = Math.floor((u - 1.9) / 0.065) + 1;
        if (u >= 1.9) ls.forEach((l, q) => { put(ctx, l, 945 + q * 84, fit(ctx, ls, 60), left, 1); left -= [...l].length; });
        if (u >= 4.1) put(ctx, '2027년도 기대해주세요', 945 + ls.length * 84 + 70, 72, Math.floor((u - 4.1) / 0.06) + 1, 1);
      }
      ctx.restore();
    },
    free() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
  function pass(k, u, alpha) {
    const s = scenes[k]; gl.viewport(0, 0, W, H); gl.uniform1f(U.alpha, alpha); gl.uniform1f(U.blank, s ? 0 : 1);
    const T = s ? [...s.tex, grain] : [grain, grain, grain, grain]; T.forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); });
    if (s) { const q = Math.min(1, Math.max(0, (u - DRAW * 0.73) / (DUR + 1 - DRAW * 0.73))); gl.uniform1f(U.t, u); gl.uniform1f(U.z, 1.02 + 0.03 * q * q * (3 - 2 * q)); gl.uniform1f(U.up, s.up); gl.uniform3fv(U.pap, s.pap); gl.uniform2fv(U.cy, s.cy); }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return film;
}
const font = (z) => `${z}px GowunB, serif`;
function put(ctx, l, y, z, n, a) {
  ctx.font = font(z); while (ctx.measureText(l).width > W - 110 && z > 24) { z -= 2; ctx.font = font(z); }
  ctx.fillStyle = `rgba(${INK},${a})`; ctx.fillText([...l].slice(0, Math.max(0, n)).join(''), (W - ctx.measureText(l).width) / 2, y);
}
// 두 줄이 같은 크기가 되게
function fit(ctx, ls, z) { ctx.font = font(z); while (ls.some((l) => ctx.measureText(l).width > W - 110) && z > 24) { z -= 2; ctx.font = font(z); } return z; }
// 두 줄로 보기 좋게 나누기 (낱말 사이에서만)
function twoLines(ctx, s) {
  s = s.trim().replace(/\s+/g, ' '); ctx.font = font(56); const w = s.split(' ');
  if (w.length < 2 || ctx.measureText(s).width < 620) return [s];
  let best = [s], bd = 1e9; for (let i = 1; i < w.length; i++) { const a = w.slice(0, i).join(' '), b = w.slice(i).join(' '), d = Math.max(ctx.measureText(a).width, ctx.measureText(b).width) - (/[,.]$/.test(a) ? 90 : 0); if (d < bd) { bd = d; best = [a, b]; } }
  return best;
}

export async function canSave() { try { const { canEncodeVideo } = await import('mediabunny'); return typeof VideoEncoder !== 'undefined' && (await canEncodeVideo('avc', { width: W, height: H })); } catch { return false; } }
export async function saveFilm(film, lines, end, onProgress) {
  const { Output, Mp4OutputFormat, BufferTarget, CanvasSource } = await import('mediabunny');
  const c = document.createElement('canvas'); c.width = W; c.height = H; const ctx = c.getContext('2d', { alpha: false });
  const target = new BufferTarget(), out = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target }), src = new CanvasSource(c, { codec: 'avc', bitrate: 12_000_000, keyFrameInterval: 2 });
  out.addVideoTrack(src, { frameRate: FPS }); await out.start();
  const n = Math.round(film.total(lines) * FPS);
  // 장면이 바뀐 직후에는 화면을 통째로 새로 저장해 압축 얼룩(옅은 분홍기)이 남지 않게 한다
  const keys = new Set(); for (let k = 1; k <= lines.length; k++) for (const d of [0, XF / 2, XF, XF + 0.2]) keys.add(Math.round((k * DUR + d) * FPS));
  for (let f = 0; f < n; f++) { film.draw(ctx, f / FPS, lines, end); await src.add(f / FPS, 1 / FPS, keys.has(f) ? { keyFrame: true } : undefined); if (f % 10 === 0) { onProgress(f / n); await new Promise((r) => setTimeout(r)); } }
  await out.finalize(); onProgress(1);
  return new Blob([target.buffer], { type: 'video/mp4' });
}
