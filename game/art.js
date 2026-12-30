// 所有角色與場景都以程式重新繪製，沒有使用原作的圖檔
const INK = '#2a1512', TAU = Math.PI * 2;
const cv = document.getElementById('cv'), g = cv.getContext('2d', { alpha: false });
const SKINS = { red: ['#ff4a2a', '#d8200f', '#8a0f0c'], rose: ['#c97a86', '#9c4f5f', '#5e2937'], orange: ['#ffae33', '#ee8208', '#9a4a05'], blue: ['#3f74dc', '#17439f', '#0b2259'], coal: ['#7a7a80', '#4b4b52', '#232327'], white: ['#ffffff', '#cfd3da', '#7f8794'], jade: ['#3cc492', '#1f9168', '#0b4f3b'], violet: ['#a266e6', '#6b35b0', '#3a1768'], gold: ['#ffe45c', '#e8b818', '#8f6406'], lime: ['#bdea48', '#7fb81c', '#416608'], aqua: ['#6fe6f2', '#27adc9', '#0d5c74'], pink: ['#ff9ccb', '#ee5c9e', '#8f2458'], brown: ['#a8703f', '#754520', '#3f210c'], lilac: ['#dccbff', '#b397e6', '#6a4c9e'], onyx: ['#3d3d4e', '#1b1b24', '#66667f', '#30303f', '#d5d5ea'] }; // 亮面、底色、線條；墨黑的線條比底色亮，所以另外給遠側手腳的顏色和表情的線條
const SECS = { sand: '#f2c890', pink: '#efb3dc', yellow: '#ffd95c', sky: '#a9c8ee', ash: '#c4bdb0', wine: '#7a1a18', white: '#ffffff', orange: '#ff9a3c', mint: '#a6ecc4', lilac: '#c9b2f5', navy: '#27356e', coal: '#3b3b44' };
const HORNS = { bone: ['#5a5560', '#24202a'], gold: ['#ffe06a', '#b87a08'], flame: ['#ffb03a', '#d8380f'] };
const CLAWS = { bone: '#2c2830', iron: '#b9cbd8', gold: '#ffc928' };
const STONES = { teal: ['#1f6b68', '#0f3d40'], ochre: ['#8a6a22', '#4a3510'], mauve: ['#9a5588', '#56284c'], blue: ['#3a5ca8', '#1a2c5e'], moss: ['#5f7f28', '#2f4412'], clay: ['#b0603f', '#63301e'], ice: ['#7fb8d8', '#2f5f86'], lava: ['#7a2a1a', '#2c0d0a'], gold: ['#d9a52a', '#7a5208'] };
const BGS = { purple: '#3a2458', brown: '#3a2812', maroon: '#3d1218', navy: '#101f3f', forest: '#10301f', black: '#0c0c12', dusk: '#7a3350', aqua: '#0f4a56', plum: '#54204a' };
const hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const lerp = (a, b, t) => a + (b - a) * t;
const shapeC = (c, fill, path, line = INK, lw = 2) => { c.beginPath(); path(c); if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.lineWidth = lw; c.strokeStyle = line; c.lineJoin = c.lineCap = 'round'; c.stroke(); } };
const ell = (x, y, a, b, r = 0) => c => c.ellipse(x, y, a, b, r, 0, TAU);
const poly = (...p) => c => { c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); };
const vg = (c, y0, y1, ...cs) => { const q = c.createLinearGradient(0, y0, 0, y1); cs.forEach((k, i) => q.addColorStop(i / (cs.length - 1), k)); return q; };
const cache = new Map();
function sprite(key, w, h, fn, k = 2) { let s = cache.get(key); if (!s) { s = document.createElement('canvas'); s.width = Math.ceil(w * k); s.height = Math.ceil(h * k); const c = s.getContext('2d'); c.scale(k, k); fn(c); cache.set(key, s); } return s; }

/* ---------- 龍：骨架關節 + 沿骨架包皮 ---------- */
const skin = o => SKINS[o.look.skin] || SKINS.red, sec = o => SECS[o.look.sec] || SECS.sand;
// 肢體：兩端粗細不同的骨節
function limb(c, a, b, ra, rb, fill, line, lw = 1.8) { const t = Math.atan2(b[1] - a[1], b[0] - a[0]); shapeC(c, fill, c => { c.arc(a[0], a[1], ra, t + Math.PI / 2, t - Math.PI / 2); c.arc(b[0], b[1], rb, t - Math.PI / 2, t + Math.PI / 2); c.closePath(); }, line, lw); }
function ik(h, f, l1, l2, dir) { // 由髖（肩）與踝的位置反推膝（肘）
  const dx = f[0] - h[0], dy = f[1] - h[1], d = Math.min(l1 + l2 - .5, Math.max(Math.abs(l1 - l2) + 1, Math.hypot(dx, dy))), a = Math.atan2(dy, dx), q = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  return [[h[0] + Math.cos(a - q * dir) * l1, h[1] + Math.sin(a - q * dir) * l1], [h[0] + Math.cos(a) * d, h[1] + Math.sin(a) * d]];
}
// 腳掌款式：不同形狀的爪子與鞋子。踝在 (0,-3)，腳尖朝右，鞋底約 y=3；d 會把遠側的腳調暗
const shade = (h, q) => { const n = parseInt(h.slice(1), 16); return `rgb(${(n >> 16) * q | 0},${(n >> 8 & 255) * q | 0},${(n & 255) * q | 0})`; };
const heel = (c, cols, a = 5.8) => shapeC(c, cols[1], ell(0, -3, a, a * .8), cols[2], 1.2);
const talon = (c, x, y, l, h, w, f) => shapeC(c, f, c => { c.moveTo(x, y - w); c.quadraticCurveTo(x + l * .75, y - w - h, x + l, y + 3); c.quadraticCurveTo(x + l * .5, y - h * .35, x, y + w); c.closePath(); }, INK, .9);
// 有筒的鞋：鞋身跟著腳掌轉，鞋筒跟著腿骨轉，兩塊先一起描邊再填色，接縫才不會露出來。up 是腳踝往小腿的方向
const boot = (c, f, h, toe, up, cuff, w = 7) => {
  const a = up ? Math.atan2(up[0], -up[1]) : 0, L = up && h > 11 ? Math.max(9, Math.min(h + 3, Math.hypot(...up) + 2.5)) : h - 4, inS = q => { c.save(); c.translate(0, -4); c.rotate(a); q(); c.restore(); };
  const foot = () => { c.beginPath(); c.moveTo(-7.5, 2); c.quadraticCurveTo(-9, -8, -3, -10.5); c.quadraticCurveTo(3, -12, 7.5, -7); c.quadraticCurveTo(toe - 1, -7, toe, 2); c.closePath(); }, tube = () => { c.beginPath(); c.moveTo(-w + .4, 0); c.lineTo(-w, -L); c.lineTo(w, -L); c.lineTo(w - .4, 0); c.arc(0, 0, w - .4, 0, Math.PI); c.closePath(); };
  c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 2.8; foot(); c.stroke(); inS(() => { tube(); c.stroke(); }); c.fillStyle = f; foot(); c.fill(); inS(() => { tube(); c.fill(); if (cuff) cuff(L); });
};
const sole = (c, f, x0, x1, y = 1, h = 3) => shapeC(c, f, c => c.roundRect(x0, y, x1 - x0, h, 1.4), INK, 1);
const FOOT = {
  hook(c, k, d) { for (const [x, y] of [[8, -4], [10, -1.5], [8, 1]]) { limb(c, [1, -3], [x, y], 4.2, 3, k[1], k[2], 1.2); talon(c, x, y, 13, 7, 2.6, d('#3a3540')); } talon(c, -4, -2, -9, 4, 2, d('#3a3540')); heel(c, k); },
  saber(c, k, d) { for (const [x, y, a] of [[7, -5, -.22], [9, -2, 0], [7, 1, .1]]) { limb(c, [1, -3], [x, y], 4, 3, k[1], k[2], 1.2); c.save(); c.translate(x, y); c.rotate(a); shapeC(c, d('#dfe8f2'), c => { c.moveTo(0, -2.4); c.quadraticCurveTo(14, -5, 23, 1.5); c.quadraticCurveTo(12, 1.5, 0, 2); c.closePath(); }, INK, 1); c.strokeStyle = d('#8d9cb0'); c.lineWidth = .8; c.beginPath(); c.moveTo(2, 0); c.quadraticCurveTo(12, -1.5, 18, .4); c.stroke(); c.restore(); } heel(c, k); },
  bear(c, k, d) { shapeC(c, k[1], c => { c.moveTo(-9, 2); c.bezierCurveTo(-13, -13, 6, -14, 14, -8); c.quadraticCurveTo(20, -4, 18, 3); c.closePath(); }, k[2], 1.6); for (const [x, y] of [[8, -8], [13, -5.5], [16, -2], [15, 1.5]]) { shapeC(c, k[1], ell(x, y, 4, 3.4), k[2], 1); talon(c, x + 2, y, 6, 2, 1.7, d('#f1e6cc')); } },
  web(c, k, d) { shapeC(c, d('#ffb52e'), c => { c.moveTo(-4, -6); c.lineTo(20, -9); c.quadraticCurveTo(17, -5.5, 24, -3); c.quadraticCurveTo(19, -.5, 23, 3); c.quadraticCurveTo(8, 4, -6, 2.5); c.closePath(); }, INK, 1.3); c.strokeStyle = d('#c46a08'); c.lineWidth = 1.3; c.beginPath(); for (const [x, y] of [[18, -7.5], [21, -2.8], [20, 1.6]]) { c.moveTo(0, -2.5); c.lineTo(x, y); } c.stroke(); heel(c, k, 5); },
  crystal(c, k, d) { for (const [x, y, l] of [[6, -6, 13], [9, -2.5, 16], [6, .5, 12]]) { limb(c, [1, -3], [x, y], 4, 3, k[1], k[2], 1.2); shapeC(c, d('#8fe3ff'), poly(x, y - 3, x + l * .6, y - 3.4, x + l, y + 1, x + l * .55, y + 2.4, x, y + 2.4), '#1f5fa8', 1.1); shapeC(c, d('#e9fbff'), poly(x + 1, y - 2, x + l * .58, y - 2.4, x + l * .8, y - .3, x + 2, y - .4), INK, 0); } heel(c, k); },
  flip(c, k, d) { sole(c, d('#f4f6fa'), -9, 20, 1.6, 2.6); sole(c, d('#2458c8'), -9, 20, -.4, 2.4); for (const [x, y] of [[9, -3.4], [12, -2.2], [10, -.8]]) { limb(c, [2, -3], [x, y], 3.4, 2.7, k[1], k[2], 1); talon(c, x + 1, y, 5, 1, 1.5, d('#2c2830')); } heel(c, k); c.strokeStyle = INK; c.lineWidth = 4.4; const q = () => { c.beginPath(); c.moveTo(-3, 0); c.quadraticCurveTo(3, -9.5, 12, -2.5); c.stroke(); }; q(); c.strokeStyle = d('#2f6df0'); c.lineWidth = 2.6; q(); },
  jester(c, k, d, up) { shapeC(c, d('#8a3fd0'), c => { c.moveTo(-8, -6); c.quadraticCurveTo(-2, -11, 7, -8); c.quadraticCurveTo(19, -4, 25, -5); c.quadraticCurveTo(33, -8, 27, -16); c.quadraticCurveTo(38, -10, 32, -1); c.quadraticCurveTo(27, 4, 12, 3); c.lineTo(-8, 3); c.closePath(); }, INK, 1.4); c.save(); c.translate(0, -4); if (up) c.rotate(Math.atan2(up[0], -up[1])); shapeC(c, d('#ffd23a'), c => { c.moveTo(-7.5, 0); c.lineTo(-10, -9); c.lineTo(-4, -5.5); c.lineTo(0, -11.5); c.lineTo(4, -5.5); c.lineTo(10, -9); c.lineTo(7.5, 0); c.quadraticCurveTo(0, 3.5, -7.5, 0); c.closePath(); }, INK, 1.2); c.restore(); shapeC(c, d('#ffd23a'), ell(26, -17, 3.4, 3.4), INK, 1.1); },
  sneaker(c, k, d, up) { boot(c, d('#f3f5f9'), 11, 21, up, L => shapeC(c, d('#e2281a'), c => c.roundRect(-7.6, -L - 1.6, 15.2, 3.2, 1.6), INK, 1)); shapeC(c, d('#e2281a'), c => { c.moveTo(-6.5, -5); c.quadraticCurveTo(4, 1, 15, -4.6); c.quadraticCurveTo(5, -2.5, -4, -8); c.closePath(); }, INK, 0); sole(c, d('#e2281a'), -9, 22, 1, 3.2); c.strokeStyle = d('#5b6474'); c.lineWidth = 1.2; c.beginPath(); for (let i = 0; i < 3; i++) { c.moveTo(6 + i * 2.6, -7.6 + i * .7); c.lineTo(8.6 + i * 2.6, -4.8 + i * .5); } c.stroke(); },
  rain(c, k, d, up) { boot(c, d('#ffd21f'), 19, 20, up, L => { c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(-3.5, -L + 5); c.lineTo(-3.5, -2); c.stroke(); shapeC(c, d('#ffea7a'), c => c.roundRect(-8.5, -L - 2.4, 17, 4.6, 2), INK, 1.2); }); sole(c, d('#c98a08'), -8.5, 21, 1, 3); },
  cowboy(c, k, d, up) { boot(c, d('#9a5526'), 19, 22, up, L => shapeC(c, d('#c98544'), c => { c.moveTo(-8.4, -L - 3.5); c.quadraticCurveTo(0, -L + 2, 8.4, -L - 3.5); c.lineTo(7.4, -L + 5); c.quadraticCurveTo(0, -L + 10, -7.4, -L + 5); c.closePath(); }, INK, 1.2)); sole(c, d('#4a2510'), -1, 22, 1.4, 2); shapeC(c, d('#4a2510'), poly(-8, 1, -1, 1, -2, 4.6, -7, 4.6), INK, 1); shapeC(c, d('#ffd23a'), c => { for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, R = i % 2 ? 2 : 4.8; c.lineTo(-11 + Math.cos(a) * R, -2.5 + Math.sin(a) * R); } c.closePath(); }, INK, .9); },
  bunny(c, k, d) { for (const [x, a] of [[8, -.35], [13, .1]]) { c.save(); c.translate(x, -9); c.rotate(a); shapeC(c, d('#fff0f6'), ell(0, -7, 3, 8.4), '#a86a86', 1.2); shapeC(c, d('#ff9cc4'), ell(0, -6.5, 1.3, 5.6), INK, 0); c.restore(); } shapeC(c, d('#fff0f6'), c => { c.moveTo(-9, 3); c.bezierCurveTo(-13, -11, 3, -12, 10, -11); c.bezierCurveTo(22, -11, 24, 0, 20, 3.4); c.closePath(); }, '#a86a86', 1.4); c.fillStyle = INK; c.beginPath(); c.arc(13, -5, 1.4, 0, TAU); c.fill(); c.fillStyle = '#ff6aa4'; c.beginPath(); c.ellipse(20.5, -3, 2, 1.6, 0, 0, TAU); c.fill(); shapeC(c, d('#ffffff'), ell(-9.5, -4, 3.6, 3.6), '#a86a86', 1); },
  armor(c, k, d, up) { boot(c, d('#aab6c6'), 18, 18, up, L => { shapeC(c, d('#dfe7f0'), poly(-6.6, -L * .62, -15, -L * .62 - 5, -6.8, -L * .62 + 5), INK, 1.1); shapeC(c, d('#ffc928'), c => c.roundRect(-8.5, -L - 2, 17, 4.2, 1.5), INK, 1.1); }); for (let i = 0; i < 3; i++) shapeC(c, d(['#dfe7f0', '#c0cbd9', '#a5b2c4'][i]), c => { const x = 3 + i * 5; c.moveTo(x, -8 + i * 1.4); c.quadraticCurveTo(x + 8, -7 + i * 1.5, x + 8, 2); c.lineTo(x + 2, 2); c.closePath(); }, INK, 1.1); shapeC(c, d('#dfe7f0'), poly(17, -1, 28, 2.6, 16, 3), INK, 1.1); },
  roller(c, k, d, up) { boot(c, d('#ff5aa8'), 16, 19, up, L => shapeC(c, d('#ffffff'), c => c.roundRect(-8.5, -L - 2, 17, 4, 2), INK, 1.1)); sole(c, d('#5b6474'), -8, 19, .5, 2.4); for (const x of [-4, 3.6, 11.2, 17]) { shapeC(c, d('#39e0c8'), ell(x, 5, 3.4, 3.4), INK, 1.1); c.fillStyle = d('#ffffff'); c.beginPath(); c.arc(x, 5, 1.1, 0, TAU); c.fill(); } }
};
for (const k of ['jester', 'sneaker', 'rain', 'cowboy', 'bunny', 'armor', 'roller']) FOOT[k].shoe = true; // 整隻腳穿進去的，要蓋在腿上面
Object.assign(CLAWS, FOOT);
function paw(c, x, y, r, cols, claw, k = 1, ak) { // 腳掌：三趾，各有趾節與爪；或換成上面的款式
  c.save(); c.translate(x, y); c.rotate(r); c.scale(k, k);
  if (typeof claw === 'function') { c.scale(1.08, 1.08); const q = k * 1.08, ux = ak && (ak[0] - x) / q, uy = ak && (ak[1] - y) / q; claw(c, cols, cols[2] === INK ? h => shade(h, .6) : h => h, ak && [ux * Math.cos(r) + uy * Math.sin(r), uy * Math.cos(r) - ux * Math.sin(r) + 4]); c.restore(); return; }
  for (const [tx, ty] of [[8, -3.5], [11, -1.2], [9, 1.8]]) { limb(c, [2, -2.5], [tx, ty - 1.5], 3.6, 2.9, cols[1], cols[2], 1.2); shapeC(c, claw, c => { c.moveTo(tx, ty - 4); c.quadraticCurveTo(tx + 7, ty - 4, tx + 8.5, ty + 2); c.quadraticCurveTo(tx + 4, ty - .5, tx, ty + 1); c.closePath(); }, INK, .8); }
  shapeC(c, cols[1], ell(0, -3, 5.6, 4.4), cols[2], 1.2); c.restore();
}
function leg(c, hip, foot, lift, hind, cols, claw, k = 1) { // 大腿、小腿、蹠骨、腳掌四節
  const rel = Math.max(-1.3, Math.min(1.3, (foot[0] - hip[0]) / 48)), an = hind ? [foot[0] - 5 - rel * 12, foot[1] - 13] : [foot[0] - 2 - rel * 8, foot[1] - 11], [kn, ak] = ik(hip, an, hind ? 26 : 23, hind ? 25 : 22, hind ? 1 : -1), ft = [ak[0] + foot[0] - an[0], ak[1] + foot[1] - an[1]];
  limb(c, ak, ft, 4.6 * k, 4 * k, cols[1], cols[2]); if (!claw.shoe) paw(c, ft[0], ft[1], lift * .95, cols, claw, k * .95); limb(c, kn, ak, 7.4 * k, 4.6 * k, cols[1], cols[2]); if (claw.shoe) paw(c, ft[0], ft[1], lift * .95, cols, claw, k * .95, ak);
  const R = (hind ? 17.5 : 14) * k, r = (hind ? 9 : 8) * k, t = Math.atan2(kn[1] - hip[1], kn[0] - hip[0]); limb(c, hip, kn, R, r, cols[1], cols[1], 0);
  shapeC(c, null, c => { c.arc(hip[0], hip[1], R, t - 1.9, t - Math.PI / 2); c.arc(kn[0], kn[1], r, t - Math.PI / 2, t + Math.PI / 2); c.arc(hip[0], hip[1], R, t + Math.PI / 2, t + 1.9); }, cols[2], 1.8); // 大腿上緣不描邊，和身體連成一體
  c.strokeStyle = cols[2]; c.globalAlpha = .5; c.lineWidth = 1.3; c.beginPath(); c.arc(kn[0], kn[1], 4.5 * k, hind ? -1 : 2, hind ? 1.2 : 4.2); c.stroke(); c.globalAlpha = 1;
}
// 奔馳一輪九個關鍵姿勢：後腳蹬地 → 騰空拉長 → 前腳抓地 → 收腹，節奏對照原作影片（約 0.45 秒一輪）
// 後腳 x,y,抬腳｜前腳 x,y,抬腳｜身體仰角｜身體高度｜脊椎弓起(+)或拉直(-)
const RUN = [
  [-41, 38, 0, 9, 38, 0, -.2, 1, .75], [-59, 38, .1, -9, 36, .5, -.27, -1, .35], [-76, 37, .4, 0, 23, 1, -.27, -5, -.2],
  [-89, 31, .8, 24, 12, .95, -.19, -10, -.7], [-92, 23, 1, 50, 12, .5, -.05, -13, -1], [-80, 19, 1, 69, 25, .1, .08, -10, -.8],
  [-57, 21, .85, 65, 38, 0, .13, -4, -.1], [-28, 27, .5, 46, 38, 0, .07, 0, .7], [-20, 37, .1, 28, 38, 0, -.07, 2, 1]];
function runAt(p) { const u = ((p / TAU) % 1 + 1) % 1 * 9, i = Math.floor(u), t = u - i, A = RUN[(i + 8) % 9], B = RUN[i % 9], C = RUN[(i + 1) % 9], D = RUN[(i + 2) % 9]; return B.map((b, k) => .5 * (2 * b + (C[k] - A[k]) * t + (2 * A[k] - 5 * b + 4 * C[k] - D[k]) * t * t + (3 * b - A[k] - 3 * C[k] + D[k]) * t * t * t)); }
const dangle = (p, hind, side, bend) => [hind ? [-22 + side * 7 + Math.sin(p * .4 + side) * 2, 26 - side * 3] : [9 + side * 9, 25 + Math.sin(p * .4 + side * 2) * 3], hind ? .9 : .7 - bend * .3];
function spline(P, n = 5) { // P: [x, y, 半徑]，回傳平滑中線與法線
  const o = []; for (let i = 0; i < P.length - 1; i++) { const a = P[i - 1] || P[i], b = P[i], c = P[i + 1], d = P[i + 2] || c; for (let j = 0; j < n + (i === P.length - 2 ? 1 : 0); j++) { const t = j / n, f = k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t); o.push([f(0), f(1), Math.max(1, f(2))]); } }
  o.forEach((q, i) => { const a = o[i - 1] || q, b = o[i + 1] || q, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; q[3] = -(b[1] - a[1]) / l; q[4] = (b[0] - a[0]) / l; }); return o;
}
const off = (q, k) => [q[0] + q[3] * q[2] * k, q[1] + q[4] * q[2] * k];
function hide(c, P, cols, s, from) { // 沿骨架包上皮、背棘與腹甲；from 之前是尾巴
  const Q = spline(P), N = Q.length, f0 = from * 5;
  for (let i = 3; i < N - 3; i += 3) { const q = Q[i], t = off(q, -1), h = 5 + Math.min(8, q[2] * .5), dx = q[4], dy = -q[3]; shapeC(c, s, poly(t[0] + dx * 5, t[1] + dy * 5 + 2, t[0] - dx * 5, t[1] - dy * 5 + 2, t[0] - dx * 7 - q[3] * h, t[1] - dy * 7 - q[4] * h), cols[2], 1); }
  shapeC(c, vg(c, -48, 22, cols[0], cols[1], cols[1]), c => { Q.forEach(q => c.lineTo(...off(q, -1))); for (let i = N - 1; i >= 0; i--) c.lineTo(...off(Q[i], 1)); c.closePath(); }, cols[2]);
  c.save(); c.globalAlpha = .62; c.fillStyle = s; c.beginPath(); for (let i = f0; i < N; i++) c.lineTo(...off(Q[i], .93)); for (let i = N - 1; i >= f0; i--) c.lineTo(...off(Q[i], .93 - .5 * Math.min(1, (i - f0) / 8))); c.fill(); c.restore();
  c.strokeStyle = cols[2]; c.lineWidth = 1.2; c.globalAlpha = .5; c.beginPath(); for (let i = f0 + 3; i < N; i += 2) { c.moveTo(...off(Q[i], .93)); c.lineTo(...off(Q[i], .93 - .42 * Math.min(1, (i - f0) / 8))); } c.stroke();
  c.globalAlpha = .3; c.beginPath(); for (let i = 4; i < N - 2; i += 3) { c.moveTo(...off(Q[i], -.75)); c.quadraticCurveTo(...off(Q[Math.min(N - 1, i + 2)], -.25), ...off(Q[i], .2)); } c.stroke(); c.globalAlpha = 1;
}
function wing(c, a, b, cols, s2, k = 1) { // 肩、肘、腕加三根指骨；b 是比肩膀慢半拍的折疊角
  c.save(); c.rotate(a); c.scale(k, k); const E = [-13, -25], W = [E[0] + Math.cos(-2.45 + b * .7) * 32, E[1] + Math.sin(-2.45 + b * .7) * 32];
  const F = [[-2.75, 36], [-3.35, 39], [-3.95, 36]].map(([q, l], i) => { const r = q + b * (.95 + i * .12), m = [W[0] + Math.cos(r) * l * .5, W[1] + Math.sin(r) * l * .5], e = r - .28 + b * .3; return [m, [m[0] + Math.cos(e) * l * .5, m[1] + Math.sin(e) * l * .5]]; }), mid = (p, q, x, y) => [(p[0] + q[0]) / 2 + x, (p[1] + q[1]) / 2 + y];
  shapeC(c, s2, c => { c.moveTo(3, 2); c.lineTo(...E); c.lineTo(...W); c.lineTo(...F[0][0]); c.lineTo(...F[0][1]); c.quadraticCurveTo(...mid(F[0][1], F[1][1], 8, 1), ...F[1][1]); c.quadraticCurveTo(...mid(F[1][1], F[2][1], 8, -3), ...F[2][1]); c.quadraticCurveTo(...mid(F[2][1], [-10, 6], 2, -8), -10, 6); c.closePath(); }, cols[2], 1.6);
  c.strokeStyle = cols[2]; c.lineCap = c.lineJoin = 'round'; for (const [m, e] of F) { c.lineWidth = 2.4; c.beginPath(); c.moveTo(...W); c.lineTo(...m); c.lineTo(...e); c.stroke(); c.fillStyle = cols[1]; c.beginPath(); c.arc(m[0], m[1], 1.9, 0, TAU); c.fill(); }
  limb(c, E, W, 3.6, 2.6, cols[1], cols[2], 1.4); limb(c, [2, 0], E, 5.6, 3.8, cols[1], cols[2], 1.4); shapeC(c, '#f4ead2', poly(W[0] - 2, W[1] - 1, W[0] + 3, W[1] - 1, W[0] + 3, W[1] - 9), INK, .8); c.restore();
}
// 頭飾：角（可和帽子一起戴）
function tube(c, P, fill, line, ridge) { const Q = spline(P, 4), N = Q.length; shapeC(c, fill, c => { Q.forEach(q => c.lineTo(...off(q, -1))); for (let i = N - 1; i >= 0; i--) c.lineTo(...off(Q[i], 1)); c.closePath(); }, INK, 1.5); if (ridge) { c.strokeStyle = ridge; c.lineWidth = 1.3; c.beginPath(); for (let i = 2; i < N - 1; i += 2) { c.moveTo(...off(Q[i], -.8)); c.lineTo(...off(Q[i], .8)); } c.stroke(); } }
// 角根都埋在頭骨裡：遠側的角畫在頭後面，被頭頂輪廓蓋住；近側的角再加一圈皮膚隆起(socket)收邊
const root = (far, P) => far ? P : [[lerp(P[0][0], P[1][0], .5), lerp(P[0][1], P[1][1], .5), P[0][2] * .92], ...P.slice(1)]; // 近側角根縮進皮膚隆起裡，不露出切口
const HORN = {
  ram: (c, far) => { const P = [[0, -9, 6.6], [-6, -16.5, 7.4], [-15, -19.5, 7.8], [-25, -15, 7.6], [-30, -5, 7], [-27, 5.5, 6.2], [-18, 10.5, 5.2], [-9.5, 7, 4.2], [-8, -.5, 3.2], [-12.5, -5, 2.1], [-17, -3, .8]]; tube(c, root(far, P), far ? '#8a6a42' : vg(c, -28, 14, '#f0d6a2', '#a87c46'), INK, far ? '#6a4c28' : '#7a5426'); },
  demon: (c, far) => { if (far) tube(c, [[3, -8, 4], [2, -20, 3.2], [3, -28, 2.2], [8, -35, .8]], vg(c, -35, -14, '#ff5a2a', '#3a0c14'), INK); tube(c, root(far, [[-1, -8, 6.4], [-10, -17, 6.6], [-21, -29, 5.8], [-23, -43, 4.2], [-16, -54, 2.4], [-6, -60, .8]]), far ? '#2a0a10' : vg(c, -60, -10, '#ff5a2a', '#7a0f1c', '#1c0a12'), INK, far ? null : '#ff8a4a'); },
  bull: (c, far) => tube(c, root(far, [[-1, -8, 6.2], [-10, -15, 6.2], [-22, -20, 5.6], [-29, -30, 4.4], [-28, -41, 2.8], [-21, -49, .8]]), far ? '#8a8172' : vg(c, -50, -12, '#3a2c28', '#f4ead2', '#d9c49a'), INK),
  antler: (c, far) => { const k = far ? '#5e3c1c' : '#a5713a'; for (const P of [[[-13, -25, 2.8], [-4, -32, 2], [-2, -41, .8]], [[-20, -36, 2.4], [-32, -38, 1.8], [-39, -46, .8]], [[-22, -42, 2.2], [-13, -50, 1.6], [-14, -60, .8]]]) tube(c, P, k, INK); tube(c, root(far, [[-1, -8, 4.4], [-10, -19, 3.9], [-19, -35, 3.1], [-24, -50, 2.2], [-21, -63, .8]]), k, INK); },
  unicorn: (c, far) => { if (far) { c.translate(-9, 2); tube(c, [[13, -8, 5.4], [23, -27, 3.6], [35, -50, .7]], vg(c, -50, -14, '#fff', '#ffd6f4', '#b9a2ff'), INK, '#c86bff'); } },
  spikes: (c, far) => { // 蜥蜴的刺：從眉後沿著後腦排一排，中間長兩頭短，尖端都往後
    const S = [[4, -14.8, -1.95, 6.5], [-.8, -13.8, -2.12, 9], [-5.2, -11.7, -2.35, 11.5], [-9, -8.6, -2.55, 12.5], [-12, -4.8, -2.78, 12], [-14, -.4, -3, 9.5], [-14.6, 4, -3.2, 7]];
    for (const [x, y, a, h] of far ? S.slice(0, 5) : S) { const w = 1.7 + h * .13, X = Math.cos(a), Y = Math.sin(a), at = (u, v) => [x + X * u - Y * v, y + Y * u + X * v]; shapeC(c, far ? '#a9824e' : vg(c, y + Y * h, y, '#fff6dc', '#d9a860'), c => { c.moveTo(...at(-1, -w)); c.quadraticCurveTo(...at(h * .5, -w * .75), ...at(h, w * .5)); c.quadraticCurveTo(...at(h * .4, w * .9), ...at(-1, w)); c.closePath(); }, INK, 1.4); }
  }
};
const SOCKET = { ram: [-4.6, -13.5, 7.6, -.72], demon: [-4.5, -12, 7.2, -.78], bull: [-5, -11.8, 6.9, -.85], antler: [-5, -11.6, 6.4, -.7], bone: [-5.6, -12.2, 6.4, -.95] };
function socket(c, k, [x, y, w, a]) { // 皮膚沿著角根隆起
  const e = (p, q) => { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.ellipse(0, 3.2, w, 4.4, 0, p, q); c.restore(); };
  c.fillStyle = vg(c, -18, 10, k[0], k[1]); e(0, TAU); c.fill(); c.strokeStyle = k[2]; c.lineWidth = 1.7; c.lineCap = 'round'; e(Math.PI * 1.02, TAU * .99); c.stroke();
}
function horn(c, k, far, cols, z = 1) { // z 只有頭像會用：以角根為中心縮小，讓長角放得進框裡
  c.save(); if (far) c.translate(9, -2); if (z !== 1) { c.translate(0, -8); c.scale(z, z); c.translate(0, 8); }
  if (HORN[k]) HORN[k](c, far); else { const H = HORNS[k] || HORNS.bone; tube(c, root(far, [[0, -8, 5.8], [-9, -15.5, 5.6], [-20, -19, 4.4], [-30, -18.5, 2.8], [-39, -15, .7]]), far ? H[1] : vg(c, -26, -9, ...H), INK); }
  c.restore(); const S = SOCKET[k] || (HORN[k] ? null : SOCKET.bone); if (!far && S) socket(c, cols, S);
}
// 老鼠耳朵：側面看，耳面朝前，所以壓成窄橢圓，粉紅耳心偏前，後緣露出絨布的厚度。(x, y) 是耳根
function mouseEar(c, x, y, a, b, r, far) {
  const L = '#45454d', G = far ? ['#94949b', '#707078', '#5c5c64'] : ['#c9c9ce', '#98989f', '#7b7b83'], P = far ? ['#d879a4', '#b9587f'] : ['#ffa8d0', '#f56fae'];
  c.save(); c.translate(x, y); c.rotate(r); c.translate(0, -b * .9);
  shapeC(c, G[2], c => { c.ellipse(-a * .42, .4, a * .92, b * .97, 0, 0, TAU); }, L, 1.7); shapeC(c, vg(c, -b, b, G[0], G[1]), ell(0, 0, a, b), L, 1.5);
  shapeC(c, vg(c, -b * .6, b * .8, ...P), ell(a * .2, b * .08, a * .6, b * .68), far ? '#8f3f63' : '#c94a86', 1); if (!far) { c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.2; c.lineCap = 'round'; c.beginPath(); c.ellipse(0, 0, a * .84, b * .87, 0, Math.PI * 1.08, Math.PI * 1.45); c.stroke(); }
  c.restore();
}
function mouseBand(c) { // 髮箍左右向橫跨頭頂，側面只看到一條窄弧，從頭頂繞到眼睛後方
  c.lineCap = 'round'; for (const [k, w] of [['#45454d', 6], ['#a0a0a7', 3.4]]) { c.strokeStyle = k; c.lineWidth = w; c.beginPath(); c.moveTo(7, -16.6); c.bezierCurveTo(1, -17, -1.6, -8, -.6, 4); c.stroke(); } c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1; c.beginPath(); c.moveTo(4, -16); c.bezierCurveTo(1.4, -13, .2, -6, .4, 3); c.stroke();
}
// 哥布林戴的帽子：原點在頭頂，正面
const HAT = {
  crown: c => { shapeC(c, vg(c, -24, 2, '#ffe98a', '#e09a0c'), poly(-14, 2, -17, -19, -8, -10, 0, -25, 8, -10, 17, -19, 14, 2)); for (const [x, k] of [[-8, '#e2281a'], [0, '#2f8fe0'], [8, '#e2281a']]) shapeC(c, k, ell(x, -3, 2.6, 2.8), INK, 1); for (const [x, y] of [[-17, -20], [0, -26], [17, -20]]) shapeC(c, '#fff1a8', ell(x, y, 2.6, 2.6), INK, 1); },
  pirate: c => { shapeC(c, vg(c, -30, 3, '#3a3a46', '#14141c'), c => { c.moveTo(-28, 0); c.quadraticCurveTo(-24, -14, -12, -17); c.quadraticCurveTo(0, -36, 13, -17); c.quadraticCurveTo(26, -13, 29, 1); c.quadraticCurveTo(0, -8, -28, 0); }); c.strokeStyle = '#ffc928'; c.lineWidth = 2; c.beginPath(); c.moveTo(-25, -3); c.quadraticCurveTo(0, -11, 26, -2); c.stroke(); shapeC(c, '#fff', ell(0, -18, 5.5, 5), INK, 1); shapeC(c, '#fff', c => c.rect(-2.5, -14.5, 5, 3.4), INK, .8); c.fillStyle = INK; c.beginPath(); c.arc(-2, -18, 1.3, 0, TAU); c.arc(2, -18, 1.3, 0, TAU); c.fill(); },
  viking: c => { for (const x of [-1, 1]) { c.save(); c.scale(x, 1); tube(c, [[13, -8, 5], [23, -12, 4.4], [29, -24, 2.8], [26, -35, .8]], vg(c, -34, -6, '#fff8e4', '#c9a86a'), INK); c.restore(); } shapeC(c, vg(c, -24, 3, '#dfe6ee', '#75808e'), c => { c.moveTo(-17, 3); c.bezierCurveTo(-18, -30, 18, -30, 17, 3); c.closePath(); }); shapeC(c, '#b87a1c', c => c.rect(-18.5, -2, 37, 6), INK, 1.3); shapeC(c, '#b87a1c', c => c.rect(-2.5, -22, 5, 20), INK, 1.2); },
  cowboy: c => { shapeC(c, vg(c, -26, 2, '#c98544', '#7a451a'), c => { c.moveTo(-15, 0); c.quadraticCurveTo(-16, -26, -7, -25); c.quadraticCurveTo(0, -19, 7, -25); c.quadraticCurveTo(16, -26, 14, 0); c.closePath(); }); shapeC(c, '#9a5a26', c => { c.moveTo(-32, -8); c.quadraticCurveTo(-18, 3, 0, 1); c.quadraticCurveTo(18, 3, 33, -8); c.quadraticCurveTo(24, 9, 0, 8); c.quadraticCurveTo(-24, 9, -32, -8); }); c.fillStyle = '#d8301f'; c.fillRect(-14.5, -6, 28.5, 4); },
  chef: c => { shapeC(c, '#fff', c => { c.moveTo(-14, -10); c.bezierCurveTo(-32, -18, -22, -38, -10, -33); c.bezierCurveTo(-6, -46, 10, -45, 12, -33); c.bezierCurveTo(26, -37, 31, -16, 14, -10); c.closePath(); }, '#7d8494'); shapeC(c, vg(c, -13, 2, '#fff', '#d5dae4'), c => c.rect(-14, -13, 28, 15), '#7d8494'); c.strokeStyle = '#b5bccb'; c.lineWidth = 1.3; c.beginPath(); for (const x of [-7, 0, 7]) { c.moveTo(x, -14); c.lineTo(x * 1.2, -25); } c.stroke(); },
  santa: c => { shapeC(c, vg(c, -34, 0, '#ff5040', '#b81510'), c => { c.moveTo(-15, -1); c.quadraticCurveTo(-13, -32, -36, -24); c.quadraticCurveTo(-20, -46, 0, -34); c.quadraticCurveTo(14, -24, 15, -1); c.closePath(); }); shapeC(c, '#fff', ell(-36, -21, 6.5, 6.5), '#8890a8', 1.5); shapeC(c, '#fff', c => c.roundRect(-19, -5, 38, 9, 4.5), '#8890a8', 1.5); },
  party: c => { shapeC(c, '#ff5ab4', poly(-13, 1, -3, -38, 13, 1)); c.save(); c.beginPath(); poly(-13, 1, -3, -38, 13, 1)(c); c.clip(); c.lineWidth = 5; for (let i = 0; i < 4; i++) { c.strokeStyle = i % 2 ? '#ffe04a' : '#4ad0ff'; c.beginPath(); c.moveTo(-18, -4 - i * 11); c.lineTo(18, -12 - i * 11); c.stroke(); } c.restore(); shapeC(c, null, poly(-13, 1, -3, -38, 13, 1)); shapeC(c, '#ffe04a', ell(-3, -39, 5.5, 5.5)); },
};
// 龍戴的帽子：龍朝右，從側面略高處看，所以帽口和帽簷是橢圓，正面的圖案擠到右邊。原點在帽口中心
const hg = (c, x0, x1, ...cs) => { const q = c.createLinearGradient(x0, 0, x1, 0); cs.forEach((k, i) => q.addColorStop(i / (cs.length - 1), k)); return q; };
const hoop = (y0, r0, y1, r1, k = .3) => c => { c.ellipse(0, y0, r0, r0 * k, 0, 0, Math.PI); c.ellipse(0, y1, r1, r1 * k, 0, Math.PI, 0, true); c.closePath(); }; // 圓筒靠近觀眾那半圈，y0 是下緣
const SIDE = {
  crown: c => {
    const at = (a, r, h) => [Math.cos(a) * r, Math.sin(a) * r * .3 - h], ring = (from, n) => c => { for (let i = 0; i <= 12; i++) c.lineTo(...at(from + Math.PI * i / 12, 14.5, 0)); for (let i = n; i >= 0; i--) c.lineTo(...at(from + Math.PI * i / n, i % 2 ? 17.5 : 16, i % 2 ? 22 : 10)); c.closePath(); };
    shapeC(c, vg(c, -26, 0, '#c98a1a', '#8a5208'), ring(Math.PI, 6), INK, 1.5); shapeC(c, hg(c, -16, 16, '#c47c08', '#ffc928', '#fff0a0', '#e8a814'), ring(0, 6)); c.strokeStyle = 'rgba(138,82,8,.75)'; c.lineWidth = 1.3; c.beginPath(); c.ellipse(0, -2, 14.8, 4.4, 0, .12, Math.PI - .12); c.stroke();
    for (const [a, k, r] of [[.55, '#e2281a', 3], [1.5, '#2f8fe0', 3], [2.5, '#e2281a', 2.6]]) { const [x, y] = at(a, 15.2, 6.2); shapeC(c, k, ell(x, y, r * Math.max(.5, Math.sin(a)), r), INK, 1); }
    for (let i = 1; i < 6; i += 2) shapeC(c, '#fff1a8', ell(...at(Math.PI * i / 6, 17.5, 23.5), 2.6, 2.6), INK, 1);
  },
  wizard: c => {
    shapeC(c, hg(c, -28, 28, '#2f1884', '#5a34cc', '#7a50e8'), ell(0, 1, 28, 8)); c.strokeStyle = 'rgba(190,165,255,.45)'; c.lineWidth = 1.3; c.beginPath(); c.ellipse(0, .6, 25.4, 6.4, 0, .2, 2.6); c.stroke();
    shapeC(c, hg(c, -20, 14, '#351a92', '#6a3fdc', '#9a70ff', '#6a3fdc'), c => { c.moveTo(14.5, 0); c.ellipse(0, 0, 14.5, 4.6, 0, 0, Math.PI); c.quadraticCurveTo(-13, -24, -20, -37); c.quadraticCurveTo(-26, -47, -38, -45); c.quadraticCurveTo(-24, -59, -11, -47); c.quadraticCurveTo(4, -34, 14.5, 0); c.closePath(); });
    c.strokeStyle = 'rgba(30,12,90,.5)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-20, -37); c.quadraticCurveTo(-13, -34, -7, -39); c.stroke(); shapeC(c, hg(c, -14, 14, '#c98208', '#ffd84a', '#ffb81f'), hoop(0, 14.7, -7.5, 12.8), INK, 1.2); shapeC(c, '#fff1a8', c => c.rect(7.4, -5.2, 4.2, 6.6), INK, 1);
    c.fillStyle = '#ffe98a'; for (const [x, y, q, z] of [[4, -16, 4, .7], [-6, -25, 3.4, .95], [-11, -40, 2.6, .8]]) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - 1.7, r = i % 2 ? q * .45 : q; c.lineTo(x + Math.cos(a) * r * z, y + Math.sin(a) * r); } c.fill(); }
  },
  pirate: c => {
    shapeC(c, '#101017', c => { c.moveTo(-26, -5); c.quadraticCurveTo(-14, -25, 5, -23); c.quadraticCurveTo(20, -20, 30, -1); c.quadraticCurveTo(4, 4, -26, -5); c.closePath(); }, INK, 1.6); shapeC(c, hg(c, -14, 14, '#1a1a22', '#4a4a58', '#2a2a34'), c => { c.moveTo(-15, -4); c.bezierCurveTo(-14, -31, 13, -33, 16, -4); c.closePath(); }, INK, 1.5);
    shapeC(c, hg(c, -28, 30, '#15151d', '#3f3f4c', '#262630'), c => { c.moveTo(-28, -7); c.quadraticCurveTo(-22, 2, -10, 5); c.quadraticCurveTo(10, 9, 31, 0); c.quadraticCurveTo(24, -7, 19, -14); c.quadraticCurveTo(12, -21, 2, -17); c.quadraticCurveTo(-12, -9, -28, -7); c.closePath(); });
    c.strokeStyle = '#ffc928'; c.lineWidth = 2; c.beginPath(); c.moveTo(-26.5, -6); c.quadraticCurveTo(-12, -7.4, 2, -15.2); c.quadraticCurveTo(12, -19, 17.6, -12.6); c.quadraticCurveTo(23, -5.6, 28.6, -.6); c.stroke();
    c.save(); c.translate(11, -6.4); c.transform(.72, -.05, 0, 1, 0, 0); c.strokeStyle = '#fff'; c.lineWidth = 1.9; c.beginPath(); c.moveTo(-7.5, 1); c.lineTo(7.5, 7); c.moveTo(7.5, 1); c.lineTo(-7.5, 7); c.stroke(); shapeC(c, '#fff', ell(0, -1, 5.4, 5), INK, 1); shapeC(c, '#fff', c => c.rect(-2.4, 2.6, 4.8, 3), INK, .8); c.fillStyle = INK; c.beginPath(); c.arc(-1.4, -1, 1.35, 0, TAU); c.arc(2.6, -1, 1.35, 0, TAU); c.fill(); c.restore();
  },
  viking: c => { // 頭盔自己有角：遠側的在盔後面，近側的朝觀眾伸出來
    tube(c, [[4, -14, 4.6], [10, -20, 4.2], [14, -30, 2.6], [11, -39, .7]], vg(c, -40, -12, '#d8c49a', '#8f7444'), INK); shapeC(c, hg(c, -17, 17, '#6d7885', '#b4bec9', '#f2f6fa', '#a9b4c0'), c => { c.moveTo(17, 1); c.ellipse(0, 1, 17, 5.2, 0, 0, Math.PI); c.bezierCurveTo(-18, -31, 18, -31, 17, 1); c.closePath(); });
    c.save(); c.beginPath(); c.moveTo(17, 1); c.ellipse(0, 1, 17, 5.2, 0, 0, Math.PI); c.bezierCurveTo(-18, -31, 18, -31, 17, 1); c.clip(); for (const [k, w] of [[INK, 6.6], ['#c98a24', 4.2]]) { c.strokeStyle = k; c.lineWidth = w; c.beginPath(); c.moveTo(-17, -5); c.bezierCurveTo(-13, -27, 13, -28, 17, -5); c.stroke(); } c.restore();
    shapeC(c, hg(c, -18, 18, '#8a5a14', '#d99a30', '#f0c060', '#b87a1c'), hoop(4, 18, -2.4, 17.6), INK, 1.4); shapeC(c, '#d99a30', c => { c.moveTo(13, 3.4); c.lineTo(18, 1); c.lineTo(18.4, 10); c.lineTo(15.4, 11); c.closePath(); }, INK, 1.2); c.fillStyle = '#fff1a8'; for (const a of [.5, 1.05, 2.1, 2.65]) { c.beginPath(); c.arc(Math.cos(a) * 17.6, .8 + Math.sin(a) * 5.3, 1.1, 0, TAU); c.fill(); }
    tube(c, [[-1, -9, 6], [-9, -12, 5.6], [-17, -20, 4.2], [-19, -31, 2.4], [-15, -39, .7]], vg(c, -38, -6, '#fff8e4', '#c9a86a'), INK); shapeC(c, '#b87a1c', ell(-.6, -8.8, 3.6, 7, -.15), INK, 1.3);
  },
  cowboy: c => {
    shapeC(c, '#6b3a14', c => { c.moveTo(-32, 1); c.quadraticCurveTo(-18, -11, 2, -10); c.quadraticCurveTo(20, -10, 34, 2); c.quadraticCurveTo(0, 12, -32, 1); c.closePath(); }, INK, 1.7); shapeC(c, hg(c, -16, 16, '#8a4e1e', '#c98544', '#dc9c58', '#a8642c'), c => { c.moveTo(-15, 2); c.quadraticCurveTo(-17, -20, -11, -25); c.quadraticCurveTo(-4, -30, 2, -24); c.quadraticCurveTo(8, -25, 11, -19); c.quadraticCurveTo(15, -10, 15, 2); c.closePath(); });
    c.strokeStyle = 'rgba(80,38,10,.6)'; c.lineWidth = 1.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(2, -23); c.quadraticCurveTo(-2, -20, -7, -21); c.moveTo(7, -16); c.quadraticCurveTo(9, -12, 8, -8); c.stroke(); shapeC(c, hg(c, -15, 15, '#961a10', '#e0402c', '#c9281a'), hoop(-1, 15.4, -7, 15.2, .28), INK, 1);
    shapeC(c, hg(c, -34, 34, '#7a431a', '#b8743a', '#c98544', '#9a5a26'), c => { c.moveTo(-34, 2); c.quadraticCurveTo(-20, -2, -11, 1); c.quadraticCurveTo(0, 4, 12, 1); c.quadraticCurveTo(22, -2, 36, 3); c.quadraticCurveTo(22, 11, 1, 10.5); c.quadraticCurveTo(-20, 10.5, -34, 2); c.closePath(); }); c.strokeStyle = 'rgba(255,222,170,.5)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-26, 4.2); c.quadraticCurveTo(0, 11, 28, 4.8); c.stroke();
  },
  chef: c => {
    const E = '#7d8494'; shapeC(c, hg(c, -28, 24, '#c9cfdb', '#fff', '#fff', '#e6eaf1'), c => { c.moveTo(-13, -12); c.bezierCurveTo(-33, -14, -31, -37, -15, -35); c.bezierCurveTo(-12, -48, 7, -47, 10, -36); c.bezierCurveTo(25, -36, 25, -15, 13, -12); c.closePath(); }, E);
    c.strokeStyle = '#b5bccb'; c.lineWidth = 1.4; c.lineCap = 'round'; c.beginPath(); for (const [x, u, y] of [[-10, -19, -24], [-4, -8, -29], [4, 4, -29], [10, 13, -24]]) { c.moveTo(x, -13); c.quadraticCurveTo(x * 1.15, -19, u, y); } c.moveTo(-15, -35); c.quadraticCurveTo(-12, -32, -8, -33); c.moveTo(10, -36); c.quadraticCurveTo(8, -32, 4, -33); c.stroke(); shapeC(c, hg(c, -14, 14, '#c3cad7', '#fff', '#fff', '#dde2ea'), hoop(0, 14, -14, 13.6), E);
  },
  santa: c => {
    shapeC(c, hg(c, -34, 15, '#a01210', '#e8372a', '#ff6450', '#d42a1c'), c => { c.moveTo(15, -2); c.ellipse(0, -2, 15, 4.5, 0, 0, Math.PI); c.quadraticCurveTo(-16, -14, -23, -15); c.quadraticCurveTo(-31, -14, -34, -5); c.lineTo(-40, -8); c.quadraticCurveTo(-40, -30, -18, -34); c.quadraticCurveTo(9, -36, 15, -2); c.closePath(); });
    c.strokeStyle = 'rgba(110,8,8,.55)'; c.lineWidth = 1.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(-23, -15); c.quadraticCurveTo(-17, -22, -9, -23); c.moveTo(-17, -9); c.quadraticCurveTo(-10, -14, -4, -14); c.stroke(); shapeC(c, '#fff', ell(-37, -3, 6.6, 6.6), '#8890a8', 1.6);
    for (const [k, w] of [['#8890a8', 11], ['#fff', 8]]) { c.strokeStyle = k; c.lineWidth = w; c.beginPath(); c.ellipse(0, -1.5, 15.5, 5, 0, -.08, Math.PI + .08); c.stroke(); } c.strokeStyle = '#d3d8e4'; c.lineWidth = 1.8; c.beginPath(); c.ellipse(0, .2, 15, 5, 0, .9, Math.PI - .1); c.stroke();
  },
  party: c => {
    const cone = c => { c.moveTo(13.5, 0); c.ellipse(0, 0, 13.5, 4.4, 0, 0, Math.PI); c.lineTo(-4, -39); c.closePath(); }; shapeC(c, hg(c, -13, 13, '#d02a88', '#ff5ab4', '#ff94d0', '#ff5ab4'), cone); c.save(); c.beginPath(); cone(c); c.clip(); c.lineWidth = 4.6; [['#4ad0ff', -6], ['#ffe04a', -15], ['#4ad0ff', -23.5], ['#ffe04a', -31]].forEach(([k, y]) => { const u = -y / 39, r = 13.5 * (1 - u); c.strokeStyle = k; c.beginPath(); c.ellipse(-4 * u, y, r + 1, r * .34 + .6, -.1, 0, Math.PI); c.stroke(); });
    c.fillStyle = 'rgba(90,0,60,.2)'; c.beginPath(); c.moveTo(-14, 5); c.lineTo(-4, -39); c.lineTo(-6, 5); c.closePath(); c.fill(); c.restore(); shapeC(c, null, cone); c.strokeStyle = '#ffd6ec'; c.lineWidth = 1.6; c.beginPath(); c.ellipse(0, -1.4, 12.6, 4.1, 0, .15, Math.PI - .15); c.stroke(); shapeC(c, '#e8b81a', ell(-4.6, -39.4, 5.8, 5.6)); shapeC(c, '#ffe86a', ell(-3.6, -40.4, 3.8, 3.6), INK, 0);
  },
  afro: c => { // 蓬鬆假髮是一顆球：彩虹圈往臉的方向（右）擠，後腦那側比較寬
    const P = []; for (let i = 0; i < 12; i++) { const a = Math.PI * (.95 + i / 11 * 1.08); P.push([Math.cos(a) * 25 - 2, -9 + Math.sin(a) * 25]); } for (let i = 1; i < 6; i++) { const u = i / 6; P.push([23 - u * 50, -5 + Math.sin(u * Math.PI) * 5]); }
    const puff = (z, q, k, dx) => { c.fillStyle = k; const X = P.map(([x, y]) => [x * z * (1 - dx * .012) + dx, -8 + (y + 8) * z]); c.beginPath(); X.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); for (const [x, y] of X) { c.moveTo(x + q, y); c.arc(x, y, q, 0, TAU); } c.fill(); };
    puff(1, 7.4, '#7a120a', 0); ['#e8321c', '#ff9a1a', '#ffe02a', '#3fc43a', '#2f8fe8', '#9a4ae0'].forEach((k, i) => puff(1 - i * .165, 6 - i * .65, k, i * 1.7));
  },
  tophat: c => {
    shapeC(c, hg(c, -25, 25, '#0f0f16', '#2f2f3b', '#454554', '#24242e'), ell(0, 1, 25, 7.6)); c.strokeStyle = 'rgba(200,200,225,.4)'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(0, .6, 22.6, 6, 0, .15, 2.7); c.stroke();
    shapeC(c, hg(c, -16, 16, '#101017', '#34343f', '#6a6a7c', '#2c2c37', '#1c1c25'), c => { c.moveTo(13.4, 0); c.ellipse(0, 0, 13.4, 4.2, 0, 0, Math.PI); c.quadraticCurveTo(-12.6, -20, -16.4, -36); c.lineTo(16.4, -36); c.quadraticCurveTo(12.6, -20, 13.4, 0); c.closePath(); }); shapeC(c, hg(c, -14, 14, '#8a140c', '#e0402c', '#b8200f'), hoop(-.4, 13.4, -7.6, 13.1), INK, 1); shapeC(c, vg(c, -41, -31, '#3a3a47', '#565666'), ell(0, -36, 16.4, 4.8), INK, 1.7);
  },
  shower: c => { // 浴帽：蓬蓬的塑膠帽，下緣一圈鬆緊帶皺褶
    const dome = c => { c.moveTo(16, -2); c.bezierCurveTo(23, -14, 14, -28, 0, -28.5); c.bezierCurveTo(-18, -29, -27, -14, -17, -1); c.quadraticCurveTo(0, 5, 16, -2); c.closePath(); }; shapeC(c, hg(c, -23, 20, '#4fa9dc', '#8ddcfb', '#c4f1ff', '#7fd0f4'), dome);
    c.save(); c.beginPath(); dome(c); c.clip(); for (const [x, y, r, q] of [[8, -20, 3.3, .8], [-4, -24, 3.2, 1], [-15, -19, 3, .7], [2, -12, 3.6, 1], [-10, -9, 3.4, .9], [14, -9, 3, .6], [-20, -8, 2.6, .5]]) { c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x, y, r * q, r, 0, 0, TAU); c.fill(); } c.strokeStyle = 'rgba(20,90,150,.4)'; c.lineWidth = 1.3; c.lineCap = 'round'; c.beginPath(); for (const [x, u] of [[-13, -17], [-6, -8], [2, 2.5], [9, 12]]) { c.moveTo(x, 0); c.quadraticCurveTo(x * 1.1, -5, u, -8); } c.stroke(); c.restore();
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2.4; c.lineCap = 'round'; c.beginPath(); c.arc(-1, -11, 14.5, -1.15, -.5); c.stroke();
    const N = 9, e = i => { const a = Math.PI * (1.04 - i / N * 1.08); return [Math.cos(a) * 18, Math.sin(a) * 5.4 - 1]; }; shapeC(c, '#ffb3d9', c => { c.moveTo(-17, -4); for (let i = 0; i < N; i++) { const [x, y] = e(i), [X, Y] = e(i + 1); c.lineTo(x, y); c.quadraticCurveTo((x + X) / 2 - .6, (y + Y) / 2 + 5.4, X, Y); } c.lineTo(16.4, -4); c.quadraticCurveTo(0, 3.6, -17, -4); c.closePath(); }, INK, 1.4);
  },
  duck: c => { // 小黃鴨坐在頭頂，跟龍看同一個方向
    const body = c => { c.moveTo(-19, -14); c.quadraticCurveTo(-13, -11, -8, -12.5); c.quadraticCurveTo(2, -16, 10, -13); c.quadraticCurveTo(17, -8, 13, -1); c.quadraticCurveTo(8, 4.5, -2, 4.4); c.quadraticCurveTo(-17, 4, -19, -14); c.closePath(); };
    shapeC(c, vg(c, -14, 5, '#ffe85a', '#ffc81e', '#f0a010'), body); shapeC(c, vg(c, -36, -10, '#fff07a', '#ffd22e'), ell(5.5, -21.5, 10.6, 10.2)); c.fillStyle = '#ffd22e'; c.beginPath(); c.ellipse(4.5, -11.6, 7, 3, 0, 0, TAU); c.fill();
    shapeC(c, '#ff8a1e', c => { c.moveTo(13.6, -22.6); c.quadraticCurveTo(20, -25, 23.4, -21); c.quadraticCurveTo(21, -19.4, 22, -17.4); c.quadraticCurveTo(17, -15, 13, -17.4); c.closePath(); }, INK, 1.4); c.strokeStyle = INK; c.lineWidth = 1; c.beginPath(); c.moveTo(14.4, -19.8); c.quadraticCurveTo(18, -19, 22.4, -20.4); c.stroke();
    c.fillStyle = INK; c.beginPath(); c.ellipse(9.6, -24, 1.9, 2.5, 0, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(10.2, -25, .8, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,120,60,.5)'; c.beginPath(); c.ellipse(6.4, -18.6, 2.5, 1.5, 0, 0, TAU); c.fill();
    shapeC(c, '#ffb81e', c => { c.moveTo(4, -8); c.quadraticCurveTo(3, 1, -6, .6); c.quadraticCurveTo(-13, -.6, -14.6, -7); c.quadraticCurveTo(-9, -5, -7, -8.4); c.quadraticCurveTo(-1, -11.4, 4, -8); c.closePath(); }, INK, 1.4); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.arc(4.4, -22, 7.6, 3.6, 4.5); c.stroke();
  },
  mouse: c => mouseEar(c, 3, -15.5, 9.2, 12.8, -.1), // 近側耳朵；遠側耳朵和髮箍在 head 裡分層畫
  halo: c => { for (const [k, w] of [['rgba(255,240,170,.3)', 15], ['rgba(255,226,120,.45)', 10], ['#a86a08', 6.4], ['#ffd84a', 4.2], ['#fff6c8', 1.4]]) { c.strokeStyle = k; c.lineWidth = w; c.beginPath(); c.ellipse(0, 0, 20, 6, 0, 0, TAU); c.stroke(); } }, // 浮在頭上，不碰頭皮
};
// 每頂帽子的戴法：x、y、傾斜、大小（頭頂輪廓由後往前上斜，帽緣要壓進頭皮）
const WEAR = { crown: [-1, -16.2, -.26, .84], wizard: [-.5, -16.4, -.25, .84], pirate: [-1, -17, -.22, .84], viking: [-2.6, -15, -.26, .86], cowboy: [-1, -17.8, -.2, .82], chef: [-1.5, -15.2, -.27, .84], santa: [-1, -15.8, -.24, .86], party: [-2, -15.4, -.28, .84], tophat: [-1, -16.6, -.24, .82], afro: [-.5, -15, -.2, .72], shower: [-1.5, -13.6, -.26, .92], duck: [0, -18.6, -.14, .86], mouse: [0, 0, 0, 1], halo: [2, -46, -.14, 1] };
const wearHat = (c, k, f, t) => { const [x, y, a, z] = WEAR[k]; c.save(); c.translate(x, y); c.rotate(a); c.scale(z, z); f(c, t); c.restore(); };
// 頭的細節最多，同樣表情與張嘴程度只畫一次，之後直接貼圖
const heads = new Map();
function headFast(c, o) { const L = o.look, j = Math.round(Math.min(1.2, o.jaw || 0) * 6) / 6, key = [L.skin, L.horn, L.hat, o.mood, j, !!o.rage, !!o.magnet, !!o.sleep].join(); let s = heads.get(key); if (!s) { if (heads.size > 44) heads.clear(); s = document.createElement('canvas'); s.width = 330; s.height = 350; const q = s.getContext('2d'); q.scale(2.5, 2.5); q.translate(64, 98); head(q, { ...o, jaw: j }); heads.set(key, s); } c.drawImage(s, -64, -98, 132, 140); }
function head(c, o) {
  const k = skin(o), j = o.jaw || 0, hat = SIDE[o.look.hat], helm = o.look.hat === 'viking' || o.magnet;
  const mice = o.look.hat === 'mouse' && !o.magnet, solo = o.look.horn === 'unicorn'; if (mice && solo) mouseEar(c, 9.6, -14, 6.8, 10.8, .04, true); // 獨角獸角長在額頭正中，遠側耳朵要在它後面、往後讓開
  if (!helm) horn(c, o.look.horn, true, k, o.hz); if (mice && !solo) mouseEar(c, 14.5, -11.5, 6.8, 10.8, .12, true);
  c.save(); c.translate(0, 5); c.rotate(j * .55);
  shapeC(c, k[1], c => { c.moveTo(-8, 0); c.lineTo(37, 1); c.quadraticCurveTo(38, 7, 28, 8); c.quadraticCurveTo(8, 13, -8, 8); c.closePath(); }, k[2]);
  if (j > .15) { shapeC(c, '#5a0d12', poly(6, 0, 34, 1, 30, 4, 6, 5), INK, 0); for (const x of [17, 25, 33]) shapeC(c, '#fff', poly(x - 2.5, 2, x + 2.5, 2, x, -5), INK, .6); }
  c.restore();
  shapeC(c, vg(c, -18, 10, k[0], k[1]), c => { c.moveTo(-14, -6); c.quadraticCurveTo(-4, -17, 8, -16); c.quadraticCurveTo(17, -16, 21, -9); c.quadraticCurveTo(34, -9, 42, -4); c.quadraticCurveTo(46, 2, 41, 6); c.lineTo(12, 6); c.quadraticCurveTo(-2, 14, -16, 8); c.closePath(); }, k[2]);
  for (const x of [20, 27, 34, 39]) shapeC(c, '#fff', poly(x - 2.5, 5, x + 2.5, 5, x, 10.5), INK, .6);
  c.fillStyle = k[2]; c.beginPath(); c.ellipse(38, -3, 2.4, 1.4, .4, 0, TAU); c.fill(); c.lineWidth = 1.3; c.strokeStyle = k[2]; c.beginPath(); c.moveTo(24, -2); c.quadraticCurveTo(30, -5, 34, -2); c.stroke();
  const M = o.mood; if (M === 'joy') { // 開心：瞇成彎月的眼、腮紅
    c.fillStyle = 'rgba(255,90,120,.55)'; c.beginPath(); c.ellipse(5, .5, 5.4, 3.2, 0, 0, TAU); c.fill(); c.lineCap = 'round'; c.strokeStyle = k[4] || INK; c.lineWidth = 3; c.beginPath(); c.arc(12, -5, 5.6, Math.PI * 1.06, Math.PI * 1.94); c.stroke();
  } else if (M === 'hurt') { // 痛：眼睛緊閉成「＞」、飆淚、冒汗
    c.lineCap = c.lineJoin = 'round'; c.strokeStyle = k[4] || INK; c.lineWidth = 3; c.beginPath(); c.moveTo(7, -12.5); c.lineTo(16.5, -8); c.lineTo(7, -3.5); c.stroke(); const w = Math.sin((o.t || 0) * 18) * 1.5; for (const [x, y, q, a] of [[2, -1, 1, .9], [-5, -7 + w, .8, 1.25]]) { c.save(); c.translate(x, y); c.rotate(a); c.scale(q, q); shapeC(c, '#8fdcff', c => { c.moveTo(0, -5); c.quadraticCurveTo(5, 1, 0, 5); c.quadraticCurveTo(-5, 1, 0, -5); }, '#1f6fb0', 1.1); c.restore(); }
  } else if (M === 'fury') { // 噴火：壓低眉頭、眼睛瞇成銳利的斜角，豎瞳發亮
    const eye = c => { c.moveTo(4, -13.5); c.lineTo(19.5, -6.2); c.quadraticCurveTo(14, -1.8, 8, -3.4); c.quadraticCurveTo(4.2, -6, 4, -13.5); c.closePath(); }; shapeC(c, vg(c, -13, -2, '#ff8a12', '#ffe94a'), eye, INK, 1.7); c.save(); c.beginPath(); eye(c); c.clip(); c.fillStyle = '#3a0505'; c.beginPath(); c.ellipse(12, -6.4, 1.6, 4.4, -.15, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(9.6, -6.4, 1, 0, TAU); c.fill(); c.restore();
    c.strokeStyle = k[2]; c.lineWidth = 1.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(23, -7.5); c.lineTo(26, -4.5); c.moveTo(27, -8); c.lineTo(29.5, -5.2); c.moveTo(5, -1); c.quadraticCurveTo(9, 1.2, 14, .2); c.stroke();
  } else if (M === 'peek') { // 睡眼惺忪：眼皮只抬起一半
    shapeC(c, '#fff', ell(12, -8, 5.4, 4.8), INK, 1.2); c.fillStyle = INK; c.beginPath(); c.arc(13.6, -5.8, 2, 0, TAU); c.fill(); shapeC(c, k[1], c => { c.moveTo(5.6, -6.6); c.quadraticCurveTo(12, -8.4, 18.4, -6.8); c.quadraticCurveTo(18, -14.5, 12, -14.5); c.quadraticCurveTo(6, -14.5, 5.6, -6.6); c.closePath(); }, INK, 1.5);
  } else if (o.sleep) { c.lineWidth = 2.4; c.strokeStyle = k[4] || INK; c.beginPath(); c.arc(11, -8, 5, .3, 2.8); c.stroke(); }
  else { shapeC(c, o.rage ? '#ffec6a' : '#fff', ell(12, -8, 5.4, 4.8), INK, 1.2); c.fillStyle = INK; c.beginPath(); c.arc(14, -7.4, 2, 0, TAU); c.fill(); }
  if (M === 'fury') shapeC(c, k[1], c => { c.moveTo(-1, -19.5); c.lineTo(8, -20.5); c.lineTo(24, -9.5); c.lineTo(21.5, -4.6); c.lineTo(3, -13); c.closePath(); }, k[2], 1.5); else if (M === 'hurt') shapeC(c, k[1], poly(3, -13.5, 20, -15, 19, -18.5, 4, -17), k[2], 1.2); else if (M === 'joy') shapeC(c, k[1], c => { c.moveTo(3, -15); c.quadraticCurveTo(12, -20, 21, -14); c.lineTo(20, -17.5); c.quadraticCurveTo(12, -23.5, 4, -18.5); c.closePath(); }, k[2], 1.2); else shapeC(c, k[1], poly(2, -15, 21, -9.5, 20, -13, 7, -20), k[2], 1.2);
  // 前後順序：遠側角、頭、帽子、近側角。角的位置和形狀都不要為了帽子改；老鼠耳朵另外分層
  if (!helm && solo) horn(c, 'unicorn', false, k, o.hz); // 獨角獸角只有一根，算遠側角，在帽子後面
  if (hat && !mice && !o.magnet) { c.save(); if (o.look.hat === 'afro' && o.look.horn === 'ram') c.translate(4, -2.5); wearHat(c, o.look.hat, hat, o.t); c.restore(); }
  if (!helm && !solo) horn(c, o.look.horn, false, k, o.hz); if (mice) { if (o.look.horn !== 'ram') mouseBand(c); wearHat(c, 'mouse', hat); } // 羊卷角垂在臉側，髮箍會被它遮住，所以不畫
}
// 尾巴裝飾：原點在尾尖，-x 是尾巴往後的方向；需要垂下或飄起的先用 -r 轉回水平
const stream = (c, y0, len, w, t, f, k) => { const P = [], n = 9; for (let i = 0; i <= n; i++) { const u = i / n; P.push([-u * len, y0 * (1 + u * 1.4) + Math.sin(t * 9 - u * 6.5 + y0) * u * 8]); } shapeC(c, f, c => { P.forEach(([x, y], i) => i ? c.lineTo(x, y - w * (1 - i / n * .35)) : c.moveTo(x, y - w)); const [ex, ey] = P[n]; c.lineTo(ex + 6, ey); for (let i = n; i >= 0; i--) c.lineTo(P[i][0], P[i][1] + w * (1 - i / n * .35)); c.closePath(); }, k, 1.3); };
const TAIL = {
  ribbon: (c, t) => { stream(c, 5, 46, 3.2, t + .5, '#4ab4ff', '#1a5a9a'); stream(c, -5, 50, 3.2, t + 1.1, '#ffd23a', '#a8650a'); stream(c, 0, 58, 3.6, t, '#ff5a8a', '#9a1f4a'); shapeC(c, '#ff5a8a', c => c.roundRect(-4, -6.5, 8, 13, 3), '#9a1f4a', 1.5); },
  bow: (c, t, r) => { c.rotate(-r); const f = Math.sin(t * 6) * .16, y = Math.sin(t * 3) * 1.6; c.translate(-3, -4 + y); for (const [a, l] of [[2.5, 27], [2.95, 31]]) { c.save(); c.rotate(a + f - Math.PI); stream(c, 0, l, 3.6, t * .8 + a, '#ff7ab8', '#a02a68'); c.restore(); } for (const q of [-1, 1]) { c.save(); c.scale(q, 1); c.rotate(-.12 + f * q); shapeC(c, '#ff5aa6', c => { c.moveTo(1, 0); c.bezierCurveTo(8, -17, 24, -17, 23, -3); c.bezierCurveTo(25, 11, 9, 11, 1, 0); c.closePath(); }, '#a02a68', 1.7); shapeC(c, '#ffa6d0', c => { c.moveTo(5, -1); c.quadraticCurveTo(13, -9, 18, -4); c.quadraticCurveTo(13, -2, 5, -1); }, INK, 0); c.restore(); } shapeC(c, '#ff8ac2', c => c.roundRect(-4.5, -5.5, 9, 11, 4), '#a02a68', 1.6); },
  heart: (c, t) => { const z = 1 + Math.sin(t * 5) * .05; c.translate(-4, 0); c.rotate(Math.PI / 2); c.scale(z, z); shapeC(c, '#ff3b5c', c => { c.moveTo(0, -4); c.bezierCurveTo(-20, 2, -15, 23, 0, 13); c.bezierCurveTo(15, 23, 20, 2, 0, -4); c.closePath(); }, '#8a1030', 1.8); c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.ellipse(-7, 10, 2.4, 3.6, .5, 0, TAU); c.fill(); },
  bell: (c, t, r) => { shapeC(c, '#d8281a', c => c.roundRect(-4, -6, 7, 12, 3), '#7a0f0c', 1.4); c.rotate(-r + Math.sin(t * 8) * .28); shapeC(c, vg(c, 2, 24, '#ffe98a', '#d98f08'), c => { c.moveTo(-3, 4); c.bezierCurveTo(-13, 6, -9, 17, -13, 21); c.lineTo(9, 21); c.bezierCurveTo(5, 17, 9, 6, -1, 4); c.closePath(); }, '#8a5208', 1.7); shapeC(c, '#8a5208', ell(-2 + Math.sin(t * 8) * 3, 23, 3.4, 3), INK, 1); },
  balloon: (c, t, r) => { c.rotate(-r); for (const [x, y, k, e, p] of [[-24, -33, '#4ab4ff', '#1a5a9a', 1], [-6, -40, '#ff5a4a', '#8a1a10', 0]]) { const s = Math.sin(t * 2.4 + p) * 3; c.strokeStyle = '#f4f4f4'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(x * .3, y * .5, x + s, y + 13); c.stroke(); shapeC(c, k, poly(x + s - 3, y + 16, x + s + 3, y + 16, x + s, y + 11), e, 1); shapeC(c, k, ell(x + s, y, 10.5, 12.5), e, 1.6); c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.ellipse(x + s - 4, y - 5, 2.4, 3.8, .5, 0, TAU); c.fill(); } },
  fox: (c, t) => { c.rotate(Math.sin(t * 5) * .08); shapeC(c, '#f08a2a', c => { c.moveTo(9, -4); c.bezierCurveTo(-4, -20, -26, -19, -44, -2); c.bezierCurveTo(-28, 17, -6, 17, 9, 4); c.closePath(); }, '#8a3f08', 1.8); shapeC(c, '#fff6e8', c => { c.moveTo(-44, -2); c.quadraticCurveTo(-34, -12, -25, -14.6); c.lineTo(-27, -7); c.lineTo(-20, -4); c.lineTo(-26, 1); c.lineTo(-20, 7); c.lineTo(-25, 13); c.quadraticCurveTo(-35, 9, -44, -2); }, '#8a3f08', 1.2); },
  fin: (c, t) => { const f = Math.sin(t * 6) * 3; for (const q of [-1, 1]) { shapeC(c, vg(c, -24, 24, '#5fe0d8', '#2a8fc8', '#5fe0d8'), c => { c.moveTo(3, 0); c.bezierCurveTo(-8, q * 4, -14, q * 20, -36, q * 25 + f); c.bezierCurveTo(-30, q * 14, -26, q * 5, -17, 0); c.closePath(); }, '#125a78', 1.7); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-5, q * 2.5); c.quadraticCurveTo(-16, q * 9, -28, q * 19 + f); c.moveTo(-9, q * 1.6); c.quadraticCurveTo(-18, q * 5, -25, q * 10 + f * .5); c.stroke(); } },
  lamp: (c, t, r) => { c.rotate(-r); c.strokeStyle = '#5a3a22'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-8, -5, -10, 4); c.stroke(); c.translate(-10, 4); c.rotate(Math.sin(t * 4) * .22); c.fillStyle = 'rgba(255,180,70,.28)'; c.beginPath(); c.arc(0, 13, 23 + Math.sin(t * 7), 0, TAU); c.fill(); shapeC(c, vg(c, 4, 23, '#ff6a3a', '#d8281a'), ell(0, 13, 12, 10), '#7a0f0c', 1.6); c.strokeStyle = 'rgba(255,220,120,.8)'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(0, 13, 5, 10, 0, 0, TAU); c.stroke(); for (const y of [3, 23]) shapeC(c, '#ffc928', c => c.rect(-5, y - 1.6, 10, 3.2), '#8a5208', 1); c.strokeStyle = '#ffc928'; c.lineWidth = 1.5; c.beginPath(); for (const x of [-2.5, 0, 2.5]) { c.moveTo(x, 25); c.lineTo(x + Math.sin(t * 4 + x), 32); } c.stroke(); },
  scorpion: (c, t, r, o) => { // 前兩節用龍的膚色、粗細接著龍尾，整條是一個平緩的大弧度往後上方彎，尾針朝後上方，不往回勾
    const f = Math.sin(t * 3) * .018, k = skin(o), R = [4.2, 4.9, 5.4, 5.6, 5.5, 5.2, 4.8], D = [.05, .09, .13, .16, .18, .19, .19]; let x = 5, y = 0, a = Math.PI; const S = [];
    for (let i = 0; i < 7; i++) { S.push([x, y, a, R[i]]); a += D[i] + f; x += Math.cos(a) * (R[i] * 1.25); y += Math.sin(a) * (R[i] * 1.25); }
    const T = [x, y, a]; for (let i = 6; i >= 0; i--) { const [x, y, a, q] = S[i], own = i < 2; shapeC(c, own ? k[i ? 1 : 0] : ['#7a44a4', '#5a2a7a'][i % 2], ell(x, y, q * 1.12, q, a), own ? k[2] : '#2a0f3d', 1.5); if (!own) { c.fillStyle = 'rgba(255,255,255,.16)'; c.beginPath(); c.ellipse(x + Math.sin(a) * -q * .35, y + Math.cos(a) * q * .35, q * .6, q * .28, a, 0, TAU); c.fill(); } }
    c.translate(T[0], T[1]); c.rotate(T[2]); shapeC(c, '#8a50b8', ell(1, 0, 7.6, 6.2), '#2a0f3d', 1.6); shapeC(c, '#d8ff5a', c => { c.moveTo(6, -4.4); c.quadraticCurveTo(16, -3.6, 23, 4.5); c.quadraticCurveTo(14, 4, 6, 4.2); c.closePath(); }, '#4a6a08', 1.4); },
  star: (c, t, r) => { for (let i = 1; i < 6; i++) { const u = (t * 1.6 + i / 5) % 1; c.globalAlpha = 1 - u; c.fillStyle = ['#ffe04a', '#ff8ad0', '#7ad8ff'][i % 3]; c.save(); c.translate(-14 - u * 40, Math.sin(i * 2.3 + t * 3) * 11); c.beginPath(); for (let q = 0; q < 8; q++) { const R = q % 2 ? 1.5 : 5.5 - u * 2.5; c.lineTo(Math.cos(q * Math.PI / 4) * R, Math.sin(q * Math.PI / 4) * R); } c.fill(); c.restore(); } c.globalAlpha = 1; c.translate(-10, 0); c.rotate(-r + Math.sin(t * 3) * .25); shapeC(c, vg(c, -14, 14, '#fff08a', '#ffb81f'), c => { for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - 1.57, R = i % 2 ? 7 : 15; c.lineTo(Math.cos(a) * R, Math.sin(a) * R); } c.closePath(); }, '#9a5a08', 1.8); },
  gem: c => { for (const [a, l, k, m] of [[.75, 21, '#8fe3ff', '#3f9fd8'], [-.75, 21, '#d6a6ff', '#8a4fd0'], [.36, 27, '#ffb0e0', '#d04f9a'], [-.36, 27, '#8fe3ff', '#3f9fd8'], [0, 34, '#e9fbff', '#6fc0f0']]) { c.save(); c.rotate(a); shapeC(c, k, poly(3, -4.6, -l * .68, -5.4, -l, 0, -l * .68, 5.4, 3, 4.6), '#24406a', 1.4); shapeC(c, m, poly(3, 0, -l * .7, 0, -l, 0, -l * .68, 5.4, 3, 4.6), INK, 0); c.restore(); } },
  peacock: (c, t) => { const f = Math.sin(t * 4) * .03; for (let i = 0; i < 7; i++) { const a = (i - 3) * (.3 + f); c.save(); c.rotate(a); shapeC(c, i % 2 ? '#1f9a6a' : '#2fb87a', c => { c.moveTo(2, 0); c.quadraticCurveTo(-18, -5, -30, -9); c.bezierCurveTo(-46, -9, -46, 9, -30, 9); c.quadraticCurveTo(-18, 5, 2, 0); }, '#0b4f3b', 1.3); shapeC(c, '#ffc928', ell(-33, 0, 7, 6), INK, 0); shapeC(c, '#2f8fe0', ell(-34, 0, 5, 4.4), INK, 0); shapeC(c, '#1a2456', ell(-35, 0, 2.7, 2.6), INK, 0); c.restore(); } }
};
function tailTip(c, o, x, y, r) {
  c.save(); c.translate(x, y); c.rotate(r); const m = o.look.tail; if (TAIL[m]) { TAIL[m](c, o.wt ?? o.t, r, o); c.restore(); return; }
  if (m === 'mace') { for (let i = 0; i < 8; i++) { c.save(); c.rotate(i * TAU / 8); shapeC(c, '#e8e2d2', poly(-4, -7, 4, -7, 0, -16), INK, 1); c.restore(); } shapeC(c, '#8d99a8', ell(0, 0, 9, 9), INK, 1.5); }
  else if (m === 'flame') { c.rotate(-r); flame(c, -3, 0, 13, o.t, blaze(o.look.blaze, o.wt ?? o.t)); } // 顏色跟著火焰造型
  else shapeC(c, sec(o), poly(6, -3, -6, -11, -17, 1, -4, 7), skin(o)[2], 1.5);
  c.restore();
}
// 能力的造型：衝刺 JET、火焰 BLAZE（外圈、快熄時、火心、外緣光）、護盾 BOLT
const hue = (h, l = 58) => `hsl(${(h % 360 + 360) % 360 | 0} 95% ${l}%)`;
const BLAZE = { orange: ['#ff7a14', '#e8481a', '#ffd83a'], blue: ['#1f8bff', '#1a4fd0', '#c4f4ff'], black: ['#150c1e', '#2a1140', '#8b3dff', '#a56bff'], green: ['#25c04a', '#12803a', '#dcff6a'], pink: ['#ff5aa8', '#d02a80', '#ffe0f0'], white: ['#fff6d0', '#ffdf8a', '#ffffff', '#ffc93a'] };
const blaze = (k, t = 0) => k === 'rainbow' ? [hue(t * 420), hue(t * 420 + 40, 45), hue(t * 420 + 60, 78)] : BLAZE[k] || BLAZE.orange;
const BOLT = { purple: ['#c86bff', '#fff'], yellow: ['#ffd21a', '#fffbe0'], blue: ['#3aa8ff', '#eaffff'], red: ['#ff4a3a', '#ffe6da'], green: ['#4ae05a', '#f0ffe6'] };
const TRAIL = { rocket: ['#ffe04a', '#ff8a1a'], firework: ['#ff5a8a', '#ffe04a', '#5ad0ff', '#8aff7a'], double: ['#ffe04a', '#ff6a1a', '#b8b8c0'], broom: ['#c07aff', '#ffd86a'], cloud: ['#ffffff', '#ffe9a8'], plane: ['#ffffff', '#dfe6f0'], angel: ['#ffffff', '#fff3b8'], phoenix: ['#ffd23a', '#ff6a1a', '#ff2a1a'], cape: ['#e0203a', '#8a1034', '#4a1440'] };
const tubeJet = (c, a, b, nose, t) => { shapeC(c, vg(c, -8, 8, a, b), c => { c.moveTo(-26, -8); c.lineTo(14, -8); c.quadraticCurveTo(30, -6, 34, 0); c.quadraticCurveTo(30, 6, 14, 8); c.lineTo(-26, 8); c.closePath(); }); shapeC(c, nose, c => { c.moveTo(14, -8); c.quadraticCurveTo(30, -6, 34, 0); c.quadraticCurveTo(30, 6, 14, 8); c.closePath(); }); c.save(); c.rotate(-Math.PI / 2); flame(c, 0, -30, 11, t); c.restore(); };
const feathers = (c, a, n, len, cols, line) => { c.save(); c.rotate(a); for (let i = 0; i < n; i++) { const u = i / (n - 1), l = len * (1 - u * .5); c.save(); c.translate(-u * 5 - 2, -len * .52 * (1 - u)); c.rotate(-.35 - u * 1.05); shapeC(c, cols[i % cols.length], c => { c.moveTo(4, 4); c.bezierCurveTo(8, -l * .4, 3, -l * .85, -4, -l); c.bezierCurveTo(-11, -l * .7, -11, -l * .25, -5, 5); c.closePath(); }, line, 1.3); c.restore(); } shapeC(c, cols[0], c => { c.moveTo(7, 5); c.bezierCurveTo(13, -len * .3, 9, -len * .55, 0, -len * .66); c.bezierCurveTo(-7, -len * .5, -7, -len * .2, -7, 5); c.closePath(); }, line, 1.4); c.restore(); };
const JET = { // 原點在龍背中央，+x 是前方
  rocket: (c, t) => { tubeJet(c, '#e6e6ee', '#c4c4d0', '#e2321a', t); shapeC(c, '#e2321a', poly(-26, -8, -36, -16, -14, -8)); },
  double: (c, t) => { for (const [x, y, z] of [[-7, -13, .92], [3, 3, 1.02]]) { c.save(); c.translate(x, y); c.scale(z, z); tubeJet(c, '#7f9a4a', '#4a6128', '#ffb81f', t + x); for (const q of [-18, 6]) shapeC(c, '#3a3d46', c => c.rect(q, -9.5, 5, 19), INK, 1.2); c.restore(); } shapeC(c, '#7a4a22', c => c.roundRect(-9, -20, 6, 32, 2), INK, 1.3); },
  firework: (c, t) => { c.strokeStyle = '#8a5a2a'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(-58, 9); c.lineTo(8, 9); c.stroke(); c.save(); c.rotate(-Math.PI / 2); flame(c, 0, -29, 10, t); c.restore(); shapeC(c, '#ff4a7a', c => c.rect(-26, -10, 40, 20)); c.save(); c.beginPath(); c.rect(-25, -9, 38, 18); c.clip(); c.fillStyle = '#ffe04a'; for (let i = 0; i < 4; i++) { c.beginPath(); poly(-28 + i * 13, 10, -21 + i * 13, 10, -11 + i * 13, -10, -18 + i * 13, -10)(c); c.fill(); } c.restore(); shapeC(c, '#3f8fe8', poly(14, -14, 38, 0, 14, 14)); for (let i = 0; i < 6; i++) { const u = (t * 2.2 + i / 6) % 1, a = Math.PI + (hash(i) - .5) * 1.5; c.fillStyle = hue(i * 60 + 10, 65); c.globalAlpha = 1 - u; c.beginPath(); c.arc(-34 + Math.cos(a) * u * 36, Math.sin(a) * u * 30, 3, 0, TAU); c.fill(); } c.globalAlpha = 1; },
  broom: (c, t) => { shapeC(c, '#9a6230', c => c.roundRect(-22, -3, 74, 6, 3)); const w = Math.sin(t * 24) * 2; shapeC(c, '#e8b84a', c => { c.moveTo(-18, -6); c.bezierCurveTo(-32, -17, -48, -14, -62, -13 + w); c.lineTo(-56, -6); c.lineTo(-65, -2 + w); c.lineTo(-57, 3); c.lineTo(-63, 10 + w); c.bezierCurveTo(-46, 15, -32, 16, -18, 6); c.closePath(); }, '#6e4208', 1.8); c.strokeStyle = '#a8741a'; c.lineWidth = 1.3; c.beginPath(); for (const y of [-6, 0, 6]) { c.moveTo(-24, y * .7); c.lineTo(-52, y * 1.3); } c.stroke(); shapeC(c, '#8a3fd0', c => c.roundRect(-24, -8, 8, 16, 3)); c.fillStyle = '#ffe88a'; for (let i = 0; i < 4; i++) { const u = (t * 1.8 + i / 4) % 1, z = 4.5 * (1 - u); c.save(); c.translate(-62 - u * 26, Math.sin(i * 2 + t * 5) * 13); c.beginPath(); for (let q = 0; q < 8; q++) { const R = q % 2 ? z * .3 : z; c.lineTo(Math.cos(q * Math.PI / 4) * R, Math.sin(q * Math.PI / 4) * R); } c.fill(); c.restore(); } },
  cloud: (c, t) => { const b = Math.sin(t * 7) * 1.5; c.translate(8, 58 + b); const B = [[-52, 3, 11], [-34, -3, 16], [-10, -5, 18], [16, -4, 17], [38, 1, 13]]; const blob = (d, k) => { c.fillStyle = k; c.beginPath(); for (const [x, y, r] of B) { c.moveTo(x + r + d, y); c.arc(x, y, r + d, 0, TAU); } c.rect(-54, 0, 96, 14 + d); c.fill(); }; blob(2, '#a86a10'); blob(0, '#ffe08a'); c.fillStyle = '#fff6d8'; for (const [x, y, r] of B) { c.beginPath(); c.arc(x + 1, y - r * .3, r * .62, 0, TAU); c.fill(); } c.strokeStyle = '#d89a2a'; c.lineWidth = 2; c.lineCap = 'round'; for (const [x, y] of [[-24, 3], [6, 4], [30, 5]]) { c.beginPath(); c.arc(x, y, 6, -.4, 3.6); c.stroke(); } },
  plane: (c, t) => { c.translate(0, -5); shapeC(c, '#c8281a', poly(-34, -4, -46, -23, -32, -21, -20, -6)); shapeC(c, vg(c, -11, 11, '#ff5a3a', '#c8281a'), c => { c.moveTo(-42, -2); c.quadraticCurveTo(-14, -14, 18, -12); c.quadraticCurveTo(33, -11, 34, 0); c.quadraticCurveTo(33, 11, 16, 12); c.quadraticCurveTo(-16, 11, -42, 2); c.closePath(); }); shapeC(c, '#bfeaff', c => { c.moveTo(-6, -12.5); c.quadraticCurveTo(-2, -23, 8, -22); c.lineTo(13, -12); c.closePath(); }); shapeC(c, '#ffc928', c => c.rect(18, -12, 6, 24), INK, 1.3); shapeC(c, '#ffe8d0', c => { c.moveTo(12, 2); c.lineTo(-24, 22); c.lineTo(-36, 21); c.lineTo(-12, 1); c.closePath(); }); shapeC(c, '#c8281a', poly(-31, 0, -46, 8, -50, 6, -40, -1), INK, 1.4); c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.ellipse(38, 0, 3.6, 21, 0, 0, TAU); c.fill(); const q = Math.cos(t * 38) * 20; c.strokeStyle = '#4a2c14'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(38, -q); c.lineTo(38, q); c.stroke(); shapeC(c, '#ffc928', ell(37, 0, 4.4, 4.4), INK, 1.3); },
  angel: (c, t) => { const a = Math.sin(t * 9) * .22; c.translate(12, 8); c.save(); c.translate(9, -2); feathers(c, .12 + a, 7, 52, ['#d3dcf2', '#c2cde8'], '#8492b8'); c.restore(); feathers(c, -.22 + a, 8, 62, ['#ffffff', '#f1f5ff'], '#8492b8'); },
  phoenix: (c, t) => { const a = Math.sin(t * 10) * .24; c.translate(12, 8); c.save(); c.translate(9, -2); feathers(c, .12 + a, 7, 54, ['#d8381a', '#e8601a'], '#7a1206'); c.restore(); feathers(c, -.22 + a, 8, 64, ['#ffd23a', '#ff8a1a', '#ff4a1a'], '#9a2206'); c.rotate(-.22 + a); for (const [x, y, r] of [[-3, -46, 9], [-34, -52, 7], [-46, -30, 7]]) flame(c, x, y, r, t + x); },
  cape: (c, t) => { capeFar(c, t); capeNear(c, t); }
};
// 魔王披風：u 從領口 0 到下襬 1，v 從上緣 0 到下緣 1。分三層畫，才能包住身體：遠側內裡在身體後面，外層在身體前、近側翅膀後，立領在頭後面
const capeAt = (t, u, v, k = 0) => [38 - u * 142 + Math.sin(t * 13 - u * 5 + v * 2 + k) * u * 4, 3 - u * 24 + (v - .5) * (24 + Math.pow(u, .7) * 38) + Math.sin(t * 17 - u * 6.5 + v * 1.2 + k) * u * 10];
const HEM = [1, .84, .97, .8, 1.04, .86, .95, .78, .98], capeCut = (t, k) => c => { for (let i = 0; i <= 8; i++) c.lineTo(...capeAt(t, i / 9, 0, k)); HEM.forEach((u, i) => c.lineTo(...capeAt(t, u, i / 8, k))); for (let i = 8; i >= 0; i--) c.lineTo(...capeAt(t, i / 9, 1, k)); c.closePath(); };
function capeFar(c, t) {
  c.save(); c.translate(7, -9); shapeC(c, '#c4162e', capeCut(t, 1.1), INK, 2.2); shapeC(c, '#8a0d24', c => { for (let i = 1; i <= 8; i++) c.lineTo(...capeAt(t, i / 9, .16, 1.1)); for (let i = 8; i >= 1; i--) c.lineTo(...capeAt(t, i / 9, .34, 1.1)); c.closePath(); }, INK, 0); c.restore();
  shapeC(c, '#c4162e', c => { c.moveTo(54, 14); c.quadraticCurveTo(54, -16, 37, -41); c.quadraticCurveTo(32, -18, 24, 0); c.closePath(); }, INK, 2);
}
function capeNear(c, t) {
  const f = capeCut(t, 0); shapeC(c, null, f, INK, 6); shapeC(c, '#33203f', f, '#f0344a', 2.4);
  for (const [v, w, k] of [[.3, .13, '#553565'], [.62, .15, '#1f1229'], [.84, .09, '#553565']]) shapeC(c, k, c => { for (let i = 1; i <= 8; i++) c.lineTo(...capeAt(t, i / 9.6, v, 0)); for (let i = 8; i >= 1; i--) c.lineTo(...capeAt(t, i / 9.6, v + w * i / 8, 0)); c.closePath(); }, INK, 0);
  const n = c => { c.moveTo(45, 29); c.quadraticCurveTo(49, 4, 23, -37); c.quadraticCurveTo(19, -14, 17, 4); c.quadraticCurveTo(26, 22, 45, 29); c.closePath(); }; shapeC(c, null, n, INK, 5.5); shapeC(c, '#33203f', n, '#f0344a', 2.2);
  shapeC(c, '#ffc93a', ell(44, 27, 5, 5), INK, 1.6); shapeC(c, '#ff3048', ell(44, 27, 2.4, 2.4), INK, 0);
}
const jet = (c, k, t) => { c.save(); (JET[k] || JET.rocket)(c, t); c.restore(); };
function flame(c, x, y, r, t, p) { const f = Math.sin(t * 22 + x) * r * .15; c.fillStyle = p ? p[0] : '#ff6a12'; c.beginPath(); c.moveTo(x - r * .8, y); c.quadraticCurveTo(x - r, y - r, x + f, y - r * 1.9 - f); c.quadraticCurveTo(x + r, y - r, x + r * .8, y); c.quadraticCurveTo(x, y + r * .8, x - r * .8, y); if (p && p[3]) { c.strokeStyle = p[3]; c.lineWidth = r * .14; c.stroke(); } c.fill(); c.fillStyle = p ? p[2] : '#ffd83a'; c.beginPath(); c.ellipse(x, y - r * .25, r * .45, r * .65, 0, 0, TAU); c.fill(); }
function dragon(c, o) {
  const k = skin(o), s = sec(o), claw = CLAWS[o.look.claw] || CLAWS.bone, p = o.ph ?? o.t * 14, air = !!o.air, dk = [k[1], k[3] || k[2], INK], vy = i => (o.vh ? o.vh[Math.min(o.vh.length - 1, i)] || 0 : 0) / 1000, PI = Math.PI;
  const K = runAt(p), pit = air ? 0 : K[6], by = air ? 0 : K[7], f = air ? Math.sin(o.t * 5) * .25 - vy(2) * .5 : K[8], go = (q, a, l) => [q[0] + Math.cos(a) * l, q[1] + Math.sin(a) * l];
  const ch = [17 * Math.cos(pit) + 11 * Math.sin(pit) - f * 2, 17 * Math.sin(pit) - 11 * Math.cos(pit) + by];
  // 脊椎：胸 → 腰 → 骨盆 → 十節尾巴。奔跑時整條脊椎像彈簧一樣收縮再彈開，尾巴往後拉直
  const a1 = PI + .1 + pit + f * .2, loin = go(ch, a1, 26 - f * 2), a2 = a1 - .14 - f * .4, pel = go(loin, a2, 26 - f * 2), T = []; let q = pel, a = a2 + .08 + f * .16;
  for (let i = 0; i < 10; i++) { a += air ? Math.sin(o.t * 6 - i * .62 - .6) * (.05 + i * .013) + vy(i * 2 + 3) * .11 + (i < 3 ? -.035 : .035) : -runAt(p - .5 - i * .16)[6] * .09 + (i < 4 ? .02 : .012); q = go(q, a, i ? 8.6 : 13); T.push([...q, Math.max(1.6, 14.5 - i * 1.4)]); }
  // 三節脖子與頭：騰空時往前探，蹬地時抬起
  const n0 = air ? -.42 + vy(3) * .25 : -.36 + pit * .55, n1 = go(ch, n0, 22), n2 = go(n1, n0 - .2 + (air ? vy(5) * .3 : -f * .06), 16), n3 = go(n2, n0 + .04 + (o.jaw || 0) * .12, 13), hd = [n3[0] + 5, n3[1] + 1];
  const hipH = [pel[0] + 4, pel[1] + 4], sh = [ch[0] + 7, ch[1] + 5], L = (ph, hind, side, cols, kk) => { const h = hind ? hipH : sh; if (air) { const [d, lf] = dangle(p, hind, side, vy(2)); leg(c, [h[0] + side * 4, h[1]], [h[0] + d[0], h[1] + d[1]], lf, hind, cols, claw, kk); return; } const R = runAt(p + ph), j = hind ? 0 : 3; leg(c, [h[0] + side * 5, h[1]], [R[j] + side * 6, Math.min(38, R[j + 1])], Math.max(0, R[j + 2]), hind, cols, claw, kk); };
  const wa = o.flap || 0, wb = o.fold ?? .1, W = [ch[0] - 6, ch[1] - 19];
  c.save(); c.translate(W[0] + 6, W[1] + 2); wing(c, wa + .22, wb, [k[3] || k[2], k[3] || k[2], INK], s, .92); c.restore();
  L(-.42, true, 1, dk, .92); L(-.42, false, 1, dk, .9);
  const cape = o.rocket && o.look.jet === 'cape' && (fn => { c.save(); c.translate(loin[0] - 2, loin[1] - 25); c.rotate(a1 - PI); fn(c, o.t); c.restore(); }); if (cape) cape(capeFar);
  tailTip(c, o, T[9][0], T[9][1], a - PI);
  hide(c, [...T.slice().reverse(), [...pel, 20], [...loin, 17], [...ch, 25], [...n1, 17.5], [...n2, 13], [...n3, 11.5]], k, s, 9);
  L(0, true, 0, k, 1.02); L(0, false, 0, k, 1);
  if (cape) cape(capeNear); c.save(); c.translate(...W); wing(c, wa, wb, k, s); c.restore();
  if (o.rocket && !cape) { c.save(); c.translate(loin[0] - 2, loin[1] - 25); c.rotate(a1 - PI); jet(c, o.look.jet, o.t); c.restore(); }
  c.save(); c.translate(...hd); c.rotate((o.jaw || 0) * -.14 + (air ? vy(4) * -.12 : pit * .35)); headFast(c, o); if (o.rocket && o.look.jet === 'angel' && o.look.hat !== 'halo') { c.lineWidth = 6; c.strokeStyle = '#c98a10'; c.beginPath(); c.ellipse(3, -44 + Math.sin(o.t * 5), 17, 5, -.12, 0, TAU); c.stroke(); c.lineWidth = 3; c.strokeStyle = '#ffe98a'; c.stroke(); }
  if (o.magnet) { shapeC(c, '#ffd23a', c => { c.moveTo(-12, -8); c.quadraticCurveTo(-8, -26, 6, -25); c.quadraticCurveTo(19, -22, 19, -11); c.closePath(); }); c.translate(12, -33); c.rotate(.5); magnet(c, .5); }
  c.restore();
}
/* ---------- 龍的特效 ----------
   位置直接由時間算出來，不另外存粒子；圖都先畫成貼圖，一格只有十幾次貼圖，不會卡。q：0 畫在龍後面、1 畫在龍前面 */
const soft = (key, r, ...cs) => sprite('au' + key, r * 2, r * 2, c => { const q = c.createRadialGradient(r, r, 0, r, r, r); for (const [a, k] of cs) q.addColorStop(a, k); c.fillStyle = q; c.fillRect(0, 0, r * 2, r * 2); });
const emberDot = () => soft('em', 10, [0, '#fff0b0'], [.2, '#ff8a3a'], [.42, 'rgba(235,30,40,.8)'], [1, 'rgba(160,0,30,0)']);
const smokeDot = () => soft('sm', 24, [0, 'rgba(16,6,16,.8)'], [.5, 'rgba(38,8,24,.55)'], [.78, 'rgba(120,12,36,.22)'], [1, 'rgba(120,12,36,0)']);
const dustDot = i => soft('du' + i, 7, [0, '#ffffff'], [.35, `hsla(${i * 60},100%,82%,.9)`], [1, `hsla(${i * 60},100%,70%,0)`]);
const starDot = i => sprite('aust' + i, 26, 26, c => { c.translate(13, 13); const f = c => { for (let j = 0; j < 10; j++) { const a = j * Math.PI / 5 - Math.PI / 2, r = j % 2 ? 4.8 : 10; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); }; shapeC(c, `hsl(${i * 60 + 5} 100% 64%)`, f, '#fff', 2.6); c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.arc(-1.5, -2, 2.2, 0, TAU); c.fill(); });
const zapDot = i => sprite('auzp' + i, 64, 44, c => { // 一小段跳動的電弧
  const p = []; for (let j = 0; j <= 6; j++) p.push([7 + j * 8.3, 22 + (j % 6 ? (j % 2 ? -1 : 1) * (4 + hash(i * 9 + j) * 10) : 0)]); const m = p[2 + i % 3], up = i % 2 ? -1 : 1, b = [[m[0], m[1]], [m[0] + 7, m[1] + up * 6], [m[0] + 6, m[1] + up * 12]]; c.lineJoin = c.lineCap = 'round';
  for (const [w, k] of [[9, 'rgba(40,120,255,.28)'], [5, 'rgba(60,150,255,.75)'], [2, '#f2fdff']]) { c.lineWidth = w; c.strokeStyle = k; for (const l of [p, b]) { c.beginPath(); for (const q of l) c.lineTo(...q); c.stroke(); } } });
const sparkDot = () => soft('sk', 6, [0, '#ffffff'], [.4, 'rgba(120,205,255,.95)'], [1, 'rgba(40,120,255,0)']);
const bubbleDot = () => sprite('aubb', 44, 44, c => { c.translate(22, 22); const q = c.createRadialGradient(-4, -5, 3, 0, 0, 19); q.addColorStop(0, 'rgba(255,255,255,.12)'); q.addColorStop(.62, 'rgba(170,225,255,.2)'); q.addColorStop(1, 'rgba(120,200,255,.55)'); c.fillStyle = q; c.beginPath(); c.arc(0, 0, 18, 0, TAU); c.fill();
  c.lineWidth = 3.4; c.strokeStyle = 'rgba(50,110,190,.5)'; c.beginPath(); c.arc(0, 0, 18.4, 0, TAU); c.stroke(); c.lineCap = 'round'; c.lineWidth = 2; ['#ffb0e6', '#fff3a8', '#a8ffd8', '#a8e4ff', '#d0b8ff'].forEach((k, i) => { c.strokeStyle = k; c.beginPath(); c.arc(0, 0, 17.6, i * TAU / 5, (i + 1.02) * TAU / 5); c.stroke(); });
  c.strokeStyle = '#fff'; c.lineWidth = 3.4; c.beginPath(); c.arc(0, 0, 12, Math.PI * 1.08, Math.PI * 1.42); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(7, 8, 1.9, 0, TAU); c.fill(); });
const auraJobs = k => k === 'bubble' ? [bubbleDot] : k === 'ember' ? [emberDot, smokeDot] : k === 'stars' ? [0, 1, 2, 3, 4, 5].flatMap(i => [() => starDot(i), () => dustDot(i)]) : k === 'spark' ? [0, 1, 2, 3, 4].map(i => () => zapDot(i)).concat(sparkDot) : [];
const BODY = [[-96, -8], [-70, -14], [-44, -22], [-20, -26], [2, -30], [22, -26], [44, -34], [62, -40]]; // 沿著背脊的出發點
function aura(c, k, t, q) {
  if (!k || k === 'none') return; const put = (s, x, y, z, a, r = 0) => { if (a <= .02) return; const w = s.width / 2 * z, h = s.height / 2 * z; c.globalAlpha = Math.min(1, a); if (r) { c.save(); c.translate(x, y); c.rotate(r); c.drawImage(s, -w / 2, -h / 2, w, h); c.restore(); } else c.drawImage(s, x - w / 2, y - h / 2, w, h); };
  const each = (n, sec, seed, f) => { for (let i = q; i < n; i += 2) { const v = t / (sec * (.8 + hash(i + seed) * .4)) + hash(i + seed + 40), m = Math.floor(v), h = hash(i * 7 + m * 13 + seed), b = BODY[(h * 97 | 0) % 8]; f(v - m, b[0] + (hash(i + m * 5 + seed) - .5) * 22, b[1] + hash(i * 3 + m + seed) * 30, h, i); } };
  if (k === 'ember') {
    if (!q) for (let i = 0; i < 4; i++) { const v = t / 3 + i / 4, m = Math.floor(v), u = v - m, b = BODY[(i * 3 + m) % 8]; put(smokeDot(), b[0] - u * 44, b[1] - 4 - u * 58, .8 + u * 1.2, Math.min(1, Math.sin(u * Math.PI) * 1.25)); }
    each(12, 2.7, 3, (u, x, y, h, i) => put(emberDot(), x - u * 42 + Math.sin(u * 7 + i) * 7, y - 8 - u * 78, (1 + h * .95) * (1 - u * .4), Math.min(1, u * 6, (1 - u) * 3)));
  } else if (k === 'stars') {
    each(10, 2.7, 11, (u, x, y, h, i) => put(starDot(i % 6), x - 10 - u * 78, y - 16 + Math.sin(u * 5 + i) * 11 - u * (h - .3) * 60, (.8 + h * .7) * (1 - u * .35), Math.min(1, u * 6, (1 - u) * 3), i + u * 2.2));
    each(10, 2.3, 23, (u, x, y, h, i) => put(dustDot(i % 6), x - u * 90, y - 8 + Math.sin(u * 4 + i * 2) * 22, .9 + h * .9, Math.min(1, u * 6, (1 - u) * 2) * (.6 + .4 * Math.sin(t * 6 + i * 2))));
  } else if (k === 'spark') {
    each(4, 2.2, 31, (u, x, y, h, i) => { if (u < .3) put(zapDot((h * 50 | 0) % 5), x, y, .8 + h * .35, Math.sin(u / .3 * Math.PI) * 1.3, (h - .5) * 1.6); });
    each(4, 2, 47, (u, x, y, h, i) => put(sparkDot(), x - u * 26 + Math.sin(i) * 14 * u, y - u * 30, .6 + h * .7, Math.min(1, u * 8, (1 - u) * 2)));
  }
  else if (k === 'bubble') for (let i = q; i < 7; i += 2) { // 從嘴邊和脖子冒出來，沿著身體上方往後飄，最後脹大一下破掉
    const v = t / 4.6 + i / 7, m = Math.floor(v), u = v - m, h = hash(i * 7 + m * 13 + 61), e = u * (.75 + u * .25), pop = Math.max(0, (u - .93) / .07);
    put(bubbleDot(), 84 - h * 26 - e * (205 + h * 55), -44 + h * 22 - Math.sin(u * 2.2) * (22 + h * 26) + Math.sin(u * 9 + i * 2) * 5, (.2 + hash(i + m * 3 + 71) * .3) * Math.min(1, .35 + u * 5) * (1 + pop * .5), Math.min(1, u * 9) * (1 - pop));
  }
  c.globalAlpha = 1;
}
function lying(c, o, br = 0) { // 睡著或倒下，腳底在 y=0；尾巴與脖子沿同一副骨架彎曲。o.poke：被點到時的反應
  const k = skin(o), s = sec(o), claw = CLAWS[o.look.claw] || CLAWS.bone, p = o.poke, u = p ? p.u : 0, A = p ? Math.min(1, u * 7) * Math.min(1, (1 - u) * 2.8) : 0, E = A * A * (3 - 2 * A), sw = Math.sin(u * 30), big = p && p.n > 2 ? 1.5 : 1;
  const up = p ? E * (p.k === 1 ? 26 + sw * 11 : 7 + sw * 3) * (big > 1 ? 1.15 : 1) : 0, hd = p ? E * (p.k === 0 ? 11 : p.k === 1 ? 5 : 8) * big : 0, w = Math.sin(o.t * 6) * 3 - up; br += p ? E * (p.k === 2 ? 5 + sw * 1.5 : 2) : 0; const sx = p ? E * (p.k === 2 ? Math.sin(u * 22) * 2.4 : Math.sin(u * 26) * .7) : 0;
  c.save(); c.translate(0, -18);
  tailTip(c, o, -118, 2 + w, .35 + up * .018); limb(c, [30, 4], [52, 13], 8, 5, k[3] || k[2], INK); paw(c, 58, 18, 0, [k[1], k[3] || k[2], INK], claw, 1, [45, 8]);
  hide(c, [[-116, 3 + w, 2], [-104, 10 + w * .55, 4], [-90, 13 + Math.min(0, w * .2), 6], [-75, 12, 8.5], [-60, 6, 12], [-38 + sx, -3, 19], [-12 + sx, -8 - br, 20 + br * .4], [16 + sx, -6 - br, 21 + br * .5], [38 + sx * .5, 1 - hd * .25, 15], [54, 5 - hd * .6, 12], [68, 6 - hd, 11]], k, s, 4);
  limb(c, [-20, 11], [-2, 14], 6, 4.5, k[1], k[2]); paw(c, 4, 18, 0, k, claw, 1, [-10, 9]); limb(c, [-38 + sx, 2], [-16, 10], 15, 7, k[1], k[2]);
  const fx = p && p.k === 0 ? E * Math.max(0, sw) * 5 : 0; limb(c, [22 + sx * .5, 4], [10, 14], 10, 6, k[1], k[2]); limb(c, [10, 14], [30 + fx, 15 - fx * .6], 6, 4.5, k[1], k[2]); paw(c, 36 + fx, 18 - fx, 0, k, claw, 1, [22 + fx, 9 - fx]);
  c.save(); c.translate(6 + sx, -22 - br); wing(c, -.95 + (p ? E * (p.k === 1 ? .1 : .22 + sw * .16) : 0), -.35, k, s, .8); c.restore();
  c.translate(76, 3 + br * .4 - hd); c.rotate(-E * (p && p.k === 0 ? .13 : .07) * big + (p && p.k === 0 ? Math.sin(u * 34) * .045 * E : 0)); const open = p && u > .1 && u < .8; headFast(c, { ...o, mood: open ? (p.n > 2 ? 'glare' : 'peek') : o.mood, sleep: !(open && p.n > 2), jaw: p && p.k === 2 && open ? .17 : 0 });
  if (p) { for (let i = 0; i < 3; i++) { const q = u * 2.4 - .35 - i * .28; if (p.k !== 1 && q > 0 && q < 1) { c.globalAlpha = (1 - q) * .75; c.fillStyle = '#fff'; c.beginPath(); c.arc(46 + q * 30, -2 - q * 11 - i * 2, 3 + q * 7, 0, TAU); c.fill(); c.globalAlpha = 1; } }
    if (p.n > 2 && open) { c.save(); c.translate(30, -34); const z = 1 + Math.sin(u * 40) * .1; c.scale(z, z); c.strokeStyle = '#ff3b2a'; c.lineWidth = 3.2; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .3, d = [Math.cos(a), Math.sin(a)], n = [-d[1], d[0]]; c.moveTo(d[0] * 10 + n[0] * 3, d[1] * 10 + n[1] * 3); c.quadraticCurveTo(d[0] * 3 + n[0] * 3, d[1] * 3 + n[1] * 3, d[0] * 3 + n[0] * 10, d[1] * 3 + n[1] * 10); } c.stroke(); c.restore(); } }
  c.restore();
}
function magnet(c, s) { c.save(); c.scale(s, s); c.lineCap = 'butt'; const u = () => { c.beginPath(); c.moveTo(-12, -14); c.lineTo(-12, 2); c.arc(0, 2, 12, Math.PI, 0, true); c.lineTo(12, -14); }; u(); c.lineWidth = 15; c.strokeStyle = INK; c.stroke(); u(); c.lineWidth = 10; c.strokeStyle = '#e8321c'; c.stroke(); c.fillStyle = '#fff'; c.fillRect(-17, -14, 10, 7); c.fillRect(7, -14, 10, 7); c.restore(); }

/* ---------- 建材（先畫成貼圖） ---------- */
const MAT = { wood: ['#f7b04a', '#d9862a', '#8a4b12'], dark: ['#7d4a2c', '#5a301a', '#2e160b'], crate: ['#d8954a', '#a5642a', '#5e3412'], stone: ['#eceef4', '#b4b8c6', '#666a7a'], brick: ['#e8713f', '#bf4a20', '#6e240e'], roof: ['#7b7d88', '#4c4e59', '#26272f'], dome: ['#8d8f9b', '#565864', '#26272f'], spire: ['#7b7d88', '#4c4e59', '#26272f'], arch: ['#eceef4', '#b4b8c6', '#666a7a'], window: ['#eceef4', '#b4b8c6', '#666a7a'], tile: ['#eceef4', '#b4b8c6', '#666a7a'], cup: ['#eceef4', '#b4b8c6', '#666a7a'], quartl: ['#e2e5ec', '#a5aaba', '#666a7a'], quartr: ['#e2e5ec', '#a5aaba', '#666a7a'], slab: ['#a8462a', '#6e2413', '#36100a'] };
const BURNT = ['#4a3630', '#241815', '#0c0706'];
function blockSprite(mat, w, h, burnt) {
  return sprite(mat + w + 'x' + h + burnt, w + 6, h + 6, c => {
    const k = burnt ? BURNT : MAT[mat]; c.translate(3, 3); const f = vg(c, 0, h, k[0], k[1]);
    const rect = c => c.roundRect(0, 0, w, h, 2.5);
    if (mat === 'roof') { shapeC(c, f, poly(w * .5, 0, w, h - 5, w, h, 0, h, 0, h - 5), k[2], 2); shapeC(c, 'rgba(0,0,0,.22)', poly(w * .5, 0, w, h - 5, w * .55, h - 5), k[2], 0); c.strokeStyle = k[2]; c.lineWidth = 1.3; c.globalAlpha = .6; c.beginPath(); for (let i = 1; i < 4; i++) { const y = h * i / 4; c.moveTo(w * .5 - w * .46 * i / 4, y); c.lineTo(w * .5 + w * .46 * i / 4, y); } c.stroke(); return; }
    if (mat === 'spire') { shapeC(c, f, poly(w * .5, 0, w, h, 0, h), k[2], 2); shapeC(c, 'rgba(0,0,0,.25)', poly(w * .5, 0, w, h, w * .56, h), k[2], 0); return; }
    if (mat === 'dome') { shapeC(c, f, c => { c.moveTo(0, h); c.bezierCurveTo(0, -h * .33, w, -h * .33, w, h); c.closePath(); }, k[2], 2); c.fillStyle = 'rgba(255,255,255,.2)'; c.beginPath(); c.ellipse(w * .35, h * .45, w * .13, h * .2, .5, 0, TAU); c.fill(); return; }
    if (mat === 'arch') { shapeC(c, f, c => { c.moveTo(0, h); c.lineTo(0, 0); c.lineTo(w, 0); c.lineTo(w, h); c.lineTo(w * .82, h); c.bezierCurveTo(w * .8, h * .12, w * .2, h * .12, w * .18, h); c.closePath(); }, k[2], 2); return; }
    if (mat === 'cup') { shapeC(c, f, c => { c.moveTo(0, h); c.lineTo(0, 0); c.lineTo(w * .16, 0); c.bezierCurveTo(w * .2, h * .8, w * .8, h * .8, w * .84, 0); c.lineTo(w, 0); c.lineTo(w, h); c.closePath(); }, k[2], 2); return; }
    if (mat === 'quartl' || mat === 'quartr') { if (mat === 'quartr') { c.translate(w, 0); c.scale(-1, 1); } shapeC(c, f, c => { c.moveTo(w, 0); c.lineTo(w, h); c.lineTo(0, h); c.bezierCurveTo(0, h * .45, w * .45, 0, w, 0); c.closePath(); }, k[2], 2); return; }
    if (mat === 'tile') { shapeC(c, k[2], c => c.rect(0, 0, w, h), k[2], 2); const n = Math.max(1, Math.round(w / 16)), m = Math.max(1, Math.round(h / 16)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { c.fillStyle = (i * 7 + j * 3) % 4 ? k[0] : k[1]; c.beginPath(); c.roundRect(i * w / n + 1, j * h / m + 1, w / n - 2, h / m - 2, 2); c.fill(); } return; }
    if (mat === 'window') { shapeC(c, f, c => { c.rect(0, 0, w, h); c.moveTo(w * .28, h * .28); c.lineTo(w * .28, h * .72); c.lineTo(w * .72, h * .72); c.lineTo(w * .72, h * .28); c.closePath(); }, k[2], 2); return; }
    shapeC(c, f, rect, k[2], 2); c.save(); c.beginPath(); rect(c); c.clip(); c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(0, 0, w, 2.5); c.fillRect(0, 0, 2, h); c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(0, h - 3, w, 3); c.fillRect(w - 2.5, 0, 3, h);
    c.strokeStyle = k[2]; c.lineWidth = 1.2; c.globalAlpha = .45; c.beginPath();
    if (mat === 'wood' || mat === 'dark' || mat === 'slab') { const v = h > w, n = v ? w : h, l = v ? h : w; for (let i = 1; i < n / 5; i++) { const q = i * 5, a = hash(i + w) * l * .5, b = a + l * (.25 + hash(i + h) * .4); v ? (c.moveTo(q, a), c.quadraticCurveTo(q + 2, (a + b) / 2, q, b)) : (c.moveTo(a, q), c.quadraticCurveTo((a + b) / 2, q + 2, b, q)); } }
    if (mat === 'stone') for (let i = 0; i < w * h / 500; i++) { const x = hash(i + w) * w, y = hash(i + h + 9) * h; c.moveTo(x, y); c.lineTo(x + 5, y + 2); c.lineTo(x + 7, y + 6); }
    if (mat === 'brick') for (let i = 0; i < 5; i++) { const x = hash(i + w) * w, y = hash(i + 3) * h; c.moveTo(x, y); c.lineTo(x + 6, y); } c.stroke(); c.globalAlpha = 1;
    if (mat === 'crate') { c.fillStyle = k[2]; c.globalAlpha = .55; c.fillRect(6, 6, w - 12, h - 12); c.globalAlpha = 1; shapeC(c, k[0], poly(5, 11, 11, 5, w - 5, h - 11, w - 11, h - 5), k[2], 1.2); c.strokeStyle = k[2]; c.lineWidth = 1.4; c.strokeRect(6, 6, w - 12, h - 12); }
    c.restore();
  });
}
function barrel(c, x, y, t, r = 0, s = 1, side) {
  c.save(); c.translate(x, y); c.rotate(r + (side ? Math.PI / 2 : 0)); c.scale(s, s);
  c.drawImage(sprite('barrel', 48, 52, c => {
    c.translate(24, 26); const q = c.createLinearGradient(-18, 0, 18, 0); q.addColorStop(0, '#8a4f22'); q.addColorStop(.4, '#d08a45'); q.addColorStop(1, '#6b3612');
    shapeC(c, q, c => { c.moveTo(-13, -19); c.quadraticCurveTo(-21, 0, -13, 19); c.lineTo(13, 19); c.quadraticCurveTo(21, 0, 13, -19); c.closePath(); });
    c.lineWidth = 1.2; c.strokeStyle = '#5a2c0e'; c.beginPath(); for (const x of [-8, 0, 8]) { c.moveTo(x, -18); c.quadraticCurveTo(x * 1.4, 0, x, 18); } c.stroke();
    for (const y of [-12, 12]) shapeC(c, '#5c5a62', c => c.rect(-17, y - 2.5, 34, 5), INK, 1.2);
    c.fillStyle = '#e2231a'; c.beginPath(); c.arc(0, -1, 8, 0, TAU); c.fill(); shapeC(c, '#ffe9c0', poly(-6, -4, -1, -1, -5, 1), INK, 0); shapeC(c, '#ffe9c0', poly(6, -4, 1, -1, 5, 1), INK, 0); c.strokeStyle = '#ffe9c0'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-4, 5); c.lineTo(-1, 3.5); c.lineTo(1, 5); c.lineTo(4, 3.5); c.stroke();
  }), -24, -26, 48, 52);
  c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(4, -19); c.quadraticCurveTo(6, -26, 12, -25); c.stroke(); flame(c, 13, -25, 5 + Math.sin(t * 20 + x) * 1.2, t); c.restore();
}
function balloon(c, b, t) {
  const y = b.y + Math.sin(t * 2 + b.x) * 5; c.strokeStyle = '#e8e8e8'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(b.x, y - 14); c.lineTo(b.x, y - 40); c.stroke(); barrel(c, b.x, y, t, 0, .85, true);
  c.drawImage(sprite('balloon', 64, 74, c => { const q = c.createRadialGradient(22, 22, 3, 32, 32, 32); q.addColorStop(0, '#c8ffb0'); q.addColorStop(.25, '#3fae3a'); q.addColorStop(1, '#0c4f16'); shapeC(c, '#146b1e', poly(28, 66, 36, 66, 32, 60)); shapeC(c, q, ell(32, 32, 28, 30), '#083a0e', 2); }), b.x - 32, y - 104, 64, 74);
}

/* ---------- 哥布林 ---------- */
const GSKIN = { green: ['#5fae35', '#2c5a18'], blue: ['#4a9fd8', '#1c4f7a'], purple: ['#a668d8', '#57298a'], pink: ['#f08ab4', '#a13d6a'], gray: ['#9aa39a', '#4c554c'], orange: ['#f0953a', '#96500f'] };
const GFIT = { // 服裝：上衣、褲子、袖子顏色，d 畫身上的細節（身體約 x -7~8、y -25~-8）
  tunic: null,
  prison: { c: '#f4f4f0', leg: '#f4f4f0', d: c => { c.fillStyle = '#26262e'; for (const y of [-23, -18, -13]) c.fillRect(-8, y, 17, 2.6); } },
  suit: { c: '#2a3350', leg: '#2a3350', d: c => { c.translate(3.4, 0); shapeC(c, '#fff', poly(-6, -26, 2, -26, -3, -15), INK, .6); shapeC(c, '#e2281a', poly(-3.4, -24, -1, -24, -1.6, -15.5, -3, -14, -4, -15.5), INK, .5); } },
  ninja: { c: '#23232c', leg: '#23232c', d: c => { c.fillStyle = '#d8281a'; c.fillRect(-8, -15, 17, 3.4); c.strokeStyle = '#4c4c5a'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-7, -25); c.lineTo(3, -15); c.stroke(); } },
  beach: { c: '#ff8a3a', leg: '#3ab4e0', d: c => { for (const [x, y] of [[-4, -21], [3, -18], [-3, -13], [6, -23], [5, -11]]) { c.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(x + Math.cos(i * 1.257) * 1.7, y + Math.sin(i * 1.257) * 1.7, 1.2, 0, TAU); c.fill(); } c.fillStyle = '#ffe04a'; c.beginPath(); c.arc(x, y, 1, 0, TAU); c.fill(); } } },
  bones: { c: '#17171d', leg: '#17171d', d: c => { c.translate(2.6, 0); c.strokeStyle = '#f4f2e6'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-1.5, -24); c.lineTo(-1.5, -9); for (const y of [-21, -17.5, -14]) { c.moveTo(-6, y + 1); c.quadraticCurveTo(-1.5, y - 2, 4, y + 1); } c.stroke(); } },
  hero: { c: '#2f6fe0', leg: '#2f6fe0', cape: '#e2281a', d: c => { shapeC(c, '#ffd23a', poly(-6, -22, 3, -22, -1.5, -14.5), INK, .8); c.fillStyle = '#e2281a'; c.fillRect(-8, -11, 17, 3); } },
  knight: { c: '#c4cdd8', leg: '#8d99a8', d: c => { c.strokeStyle = '#5b6474'; c.lineWidth = 1; c.beginPath(); c.moveTo(-1.5, -25); c.lineTo(-1.5, -12); c.moveTo(-7, -17); c.lineTo(8, -17); c.stroke(); c.fillStyle = '#7a4a22'; c.fillRect(-8, -12.5, 17, 3); c.fillStyle = '#ffd23a'; c.fillRect(-3.5, -13, 4, 4); } }
};
const GEAR = { // 臉部配件，眼睛在 (-6,-31) 與 (2,-31)，臉朝左
  none: null,
  shades: c => { for (const x of [-6.4, 2.4]) shapeC(c, '#17171d', c => c.roundRect(x - 4, -34, 8, 6, 2), INK, 1); c.strokeStyle = INK; c.lineWidth = 1.6; c.beginPath(); c.moveTo(6, -32); c.lineTo(11, -33); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 1; c.beginPath(); c.moveTo(-8.5, -30); c.lineTo(-6, -32.8); c.moveTo(0, -30); c.lineTo(2.6, -32.8); c.stroke(); },
  beard: c => { shapeC(c, '#f4f2ea', c => { c.moveTo(-13, -26.5); c.quadraticCurveTo(-7, -30, -4, -26.5); c.quadraticCurveTo(1, -29, 8, -28); c.quadraticCurveTo(8, -18, -3, -12.5); c.quadraticCurveTo(-13, -19, -13, -26.5); c.closePath(); }, '#8a8678', 1.2); },
  patch: c => { c.strokeStyle = INK; c.lineWidth = 1.7; c.beginPath(); c.moveTo(-9, -36); c.lineTo(10, -27); c.stroke(); shapeC(c, '#17171d', ell(2, -31, 4.4, 4.2), INK, 1); },
  clown: c => { shapeC(c, '#e2281a', ell(-14.5, -27.5, 3.8, 3.8), '#7a0f0c', 1.1); c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.arc(-15.6, -28.8, 1.1, 0, TAU); c.fill(); c.fillStyle = '#ff8fb8'; c.beginPath(); c.ellipse(5, -26.5, 2.8, 2, 0, 0, TAU); c.fill(); },
  mustache: c => shapeC(c, '#3a2418', c => { c.moveTo(-10, -27); c.quadraticCurveTo(-13, -29.5, -19, -24); c.quadraticCurveTo(-21, -22, -20, -26); c.quadraticCurveTo(-13, -20, -9, -24.6); c.quadraticCurveTo(-4, -20.5, 2, -26); c.quadraticCurveTo(3, -22, .5, -24); c.quadraticCurveTo(-6, -29.5, -10, -27); c.closePath(); }, INK, .8)
};
const GARM = { // 手上拿的東西：握把在 x=-13，由下往上畫
  spear: c => { c.strokeStyle = '#7a4a22'; c.lineWidth = 2; c.beginPath(); c.moveTo(-13, -4); c.lineTo(-13, -42); c.stroke(); shapeC(c, '#d5dbe4', poly(-16, -41, -10, -41, -13, -50), INK, 1); },
  pan: c => { shapeC(c, '#7a4a22', c => c.rect(-14.4, -28, 2.8, 16), INK, .8); shapeC(c, '#3c3e48', ell(-13, -36, 8.4, 8.8), INK, 1.4); shapeC(c, '#5c5f6c', ell(-13, -36, 5.8, 6.2), INK, 0); },
  fork: c => { shapeC(c, '#dfe5ec', c => c.rect(-14.2, -36, 2.4, 30), INK, .9); shapeC(c, '#dfe5ec', c => { c.moveTo(-18, -50); c.lineTo(-18, -40); c.quadraticCurveTo(-13, -33, -8, -40); c.lineTo(-8, -50); c.lineTo(-10.4, -50); c.lineTo(-10.4, -41); c.lineTo(-11.8, -41); c.lineTo(-11.8, -50); c.lineTo(-14.2, -50); c.lineTo(-14.2, -41); c.lineTo(-15.6, -41); c.lineTo(-15.6, -50); c.closePath(); }, INK, .9); },
  mallet: c => { shapeC(c, '#ffd23a', c => c.rect(-14.2, -36, 2.6, 28), INK, .9); shapeC(c, '#e2281a', c => c.roundRect(-24, -48, 22, 13, 3), INK, 1.4); c.fillStyle = '#ffd23a'; c.fillRect(-23.3, -47.3, 3.6, 11.6); c.fillRect(-6.4, -47.3, 3.6, 11.6); },
  umbrella: c => { c.strokeStyle = '#5a3a22'; c.lineWidth = 2; c.beginPath(); c.moveTo(-13, -50); c.lineTo(-13, -8); c.quadraticCurveTo(-13, -4, -17, -5); c.stroke(); shapeC(c, '#ff5aa8', c => { c.moveTo(-31, -43); c.bezierCurveTo(-27, -62, 1, -62, 5, -43); c.quadraticCurveTo(-1, -48, -7, -43); c.quadraticCurveTo(-13, -48, -19, -43); c.quadraticCurveTo(-25, -48, -31, -43); c.closePath(); }, INK, 1.3); c.fillStyle = '#ffd6e8'; c.beginPath(); c.moveTo(-13, -57); c.quadraticCurveTo(-19, -53, -19, -44); c.quadraticCurveTo(-13, -48, -7, -44); c.quadraticCurveTo(-7, -53, -13, -57); c.fill(); },
  fish: c => { c.save(); c.translate(-13, -30); c.rotate(-.12); shapeC(c, '#6fb4dc', poly(-5, 17, 5, 17, 0, 8), INK, 1.1); shapeC(c, vg(c, -18, 12, '#8fd0f0', '#3f86b8'), ell(0, -4, 5.6, 14), INK, 1.3); shapeC(c, '#fff', ell(-1.6, -12, 1.9, 1.9), INK, .8); c.fillStyle = INK; c.beginPath(); c.arc(-1.6, -12, .8, 0, TAU); c.fill(); c.restore(); }
};
const GHAT = { // 專屬頭飾，原點在頭頂中央；其餘沿用龍的帽子
  pumpkin: c => { for (const [x, w] of [[-9, 9], [9, 9], [0, 10]]) shapeC(c, vg(c, -28, 0, '#ffa63a', '#d86408'), ell(x, -12, w, 13), '#7a3404', 1.6); shapeC(c, '#4a7a22', c => c.roundRect(-3, -31, 6, 8, 2), INK, 1.3); },
  frog: c => { shapeC(c, vg(c, -22, 2, '#8ed84a', '#4a9a22'), c => { c.moveTo(-19, 3); c.bezierCurveTo(-21, -24, 21, -24, 19, 3); c.closePath(); }, INK, 1.7); for (const x of [-10, 10]) { shapeC(c, '#8ed84a', ell(x, -19, 7, 7), INK, 1.6); shapeC(c, '#fff', ell(x, -20, 4, 4), INK, 1); c.fillStyle = INK; c.beginPath(); c.arc(x + 1, -20, 1.9, 0, TAU); c.fill(); } },
  bucket: c => { shapeC(c, vg(c, -30, 2, '#dfe6ee', '#8b96a4'), poly(-13, -29, 13, -29, 18, 2, -18, 2), INK, 1.7); c.strokeStyle = '#5b6474'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-15, -18); c.lineTo(15, -18); c.stroke(); c.strokeStyle = INK; c.lineWidth = 1.8; c.beginPath(); c.moveTo(-17, -3); c.quadraticCurveTo(0, 14, 17, -3); c.stroke(); }
};
const gwear = () => (typeof Save === 'undefined' ? {} : Save.d.wear);
function goblin(c, o, t, W = o.burnt ? {} : gwear()) { // 原點在腳底
  const run = o.run ?? Math.sin(t * 14 + o.s), GS = GSKIN[W.gskin] || GSKIN.green, F = GFIT[W.gfit], sk = o.burnt ? '#1c1412' : GS[0], dk = o.burnt ? '#1c1412' : F ? F.leg : GS[1], hat = o.burnt ? '#120c0a' : o.pack ? '#d0801f' : '#b5371c', cl = o.burnt ? '#120c0a' : F ? F.c : o.big ? '#1f7a2c' : '#6b4a2a';
  c.save(); c.translate(o.x, o.y); if (o.rot) { c.translate(0, -16); c.rotate(o.rot); c.translate(0, 16); } const s = o.big ? 1.75 : .86; c.scale(s, s);
  if (o.big) { barrel(c, 17, -36, t, .25, .8); c.strokeStyle = '#d8b27a'; c.lineWidth = 2; c.beginPath(); c.moveTo(4, -44); c.lineTo(30, -28); c.moveTo(6, -26); c.lineTo(30, -44); c.stroke(); }
  if (F?.cape) { const w = run * 2; shapeC(c, F.cape, c => { c.moveTo(0, -26); c.lineTo(8, -25); c.quadraticCurveTo(20, -16, 25 + w, -7 - w); c.quadraticCurveTo(15, -4, 5, -6); c.closePath(); }, INK, 1.4); }
  c.lineCap = 'round'; for (const q of [run, -run]) { c.strokeStyle = INK; c.lineWidth = 7; c.beginPath(); c.moveTo(0, -11); c.lineTo(q * 7, -3); c.stroke(); c.strokeStyle = o.big ? cl : dk; c.lineWidth = 4.5; c.stroke(); shapeC(c, o.burnt ? INK : '#8a5a2b', ell(q * 7 - 2, -2, 5, 3), INK, 1); }
  if (o.pack) shapeC(c, o.burnt ? INK : '#2f6fc4', c => c.roundRect(3, -26, 14, 17, 6), INK, 1.5);
  shapeC(c, cl, c => c.roundRect(-7, -25, 15, 17, 5), INK, 1.5); if (F) { c.save(); c.beginPath(); c.roundRect(-6.3, -24.3, 13.6, 15.6, 4.4); c.clip(); F.d(c); c.restore(); } else if (o.big) { c.fillStyle = '#e8dcc0'; c.fillRect(-7, -14, 15, 3); }
  c.strokeStyle = INK; c.lineWidth = 5.5; const up = o.st === 'fly' || o.st === 'fall'; c.beginPath(); c.moveTo(-3, -20); c.lineTo(-12, up ? -32 : -14 + run * 4); c.stroke(); c.strokeStyle = sk; c.lineWidth = 3.2; c.stroke();
  if (o.spear) (GARM[W.garm] || GARM.spear)(c);
  shapeC(c, sk, poly(5, -34, 22, -40, 8, -28), INK, 1.5); shapeC(c, sk, c => { c.moveTo(-9, -32); c.quadraticCurveTo(-18, -29, -17, -26); c.quadraticCurveTo(-10, -25, -8, -25); c.quadraticCurveTo(0, -18, 8, -26); c.quadraticCurveTo(12, -40, 0, -41); c.quadraticCurveTo(-8, -40, -9, -32); }, INK, 1.5);
  const H = GHAT[W.ghat] || HAT[W.ghat], cap = () => shapeC(c, hat, c => { c.moveTo(-12, -35); c.quadraticCurveTo(-6, -47, 6, -45); c.quadraticCurveTo(16, -46, 20, -38); c.quadraticCurveTo(12, -38, 10, -33); c.quadraticCurveTo(0, -38, -12, -35); }, INK, 1.5); if (!H && W.ghat !== 'bald') cap();
  if (!o.burnt) { shapeC(c, '#fff', ell(-6, -31, 3.2, 3.4), INK, 1); shapeC(c, '#fff', ell(2, -31, 3.4, 3.6), INK, 1); c.fillStyle = INK; const e = up ? 0 : 1; c.beginPath(); c.arc(-6 + e, -31, 1.3, 0, TAU); c.arc(2 + e, -31, 1.3, 0, TAU); c.fill(); GEAR[W.gear]?.(c); }
  if (H) c.drawImage(sprite('gh' + W.ghat, 58, 52, c => { c.translate(29, 41); c.rotate(.07); c.scale(-.56, .56); H(c, 0); }, 4), -29 + .8, -36 - 41 + .4, 58, 52); c.restore();
}

let gobKey = ''; const gobLook = () => { const W = gwear(); gobKey = [W.gskin, W.ghat, W.gfit, W.gear, W.garm].join(); };
let hatTop = {}; // 光環要浮在帽子上方：量一次目前帽子有多高
function nimbus(c, z, burnt) {
  const W = burnt ? {} : gwear(), H = GHAT[W.ghat] || HAT[W.ghat]; let y = -56; if (H) { const im = cache.get('gh' + W.ghat); if (hatTop[W.ghat] == null && im) { const a = im.getContext('2d').getImageData(0, 0, im.width, im.height).data; let i = 3; while (i < a.length && a[i] < 40) i += 4; hatTop[W.ghat] = (i >> 2) / im.width / 4 | 0; } y = Math.max(-79, Math.min(-52, -84 + (hatTop[W.ghat] || 0))); } else if (W.ghat === 'bald') y = -51;
  c.save(); c.scale(z, z); c.translate(1, y); c.rotate(-.08); for (const [k, w] of [['rgba(255,226,120,.45)', 8], ['#a86a08', 5], ['#ffd84a', 3.4], ['#fff6c8', 1.1]]) { c.strokeStyle = k; c.lineWidth = w; c.beginPath(); c.ellipse(0, 0, 13, 4.2, 0, 0, TAU); c.stroke(); } c.restore();
}
function gobFast(c, o, t) { // 場上的哥布林：每種造型每個跑步姿勢只畫一次，之後貼圖
  const up = o.st === 'fly' || o.st === 'fall', q = up ? 0 : Math.round(Math.sin(t * 14 + o.s) * 2), z = o.big ? 1.75 : .86, kind = (o.big ? 'B' : o.pack ? 'P' : o.spear ? 'S' : 'N') + (up ? 'u' : q) + (o.burnt ? 'x' : gobKey) + (holy ? 'h' : '');
  const im = sprite('gob' + kind, 92 * z, 94 * z, c => { c.translate(40 * z, 86 * z); goblin(c, { big: o.big, pack: o.pack, spear: o.spear, burnt: o.burnt, x: 0, y: 0, s: 0, run: q / 2, st: up ? 'fall' : 'run' }, .13); if (holy) nimbus(c, z, o.burnt); });
  if (o.rot) { c.save(); c.translate(o.x, o.y - 16); c.rotate(o.rot); c.drawImage(im, -40 * z, -86 * z + 16, 92 * z, 94 * z); c.restore(); } else c.drawImage(im, o.x - 40 * z, o.y - 86 * z, 92 * z, 94 * z);
}
const shardSprite = (f, e, j) => sprite('sh' + f + e + j, 20, 20, c => { c.translate(10, 10); shapeC(c, f, poly(-8, -8 * (.4 + j * .3), 8 * (.3 + j * .25), -8, 8, 5.6, -4, 8), e, 1.6); });
const glow = () => sprite('glow', 260, 220, c => { c.translate(130, 110); c.scale(1.18, 1); const q = c.createRadialGradient(0, 0, 10, 0, 0, 108); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.55, 'rgba(255,255,255,.6)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(-110, -110, 220, 220); }, 1);
// 寶石金幣的造型：以原點為中心、約 28 單位見方，q 是轉到正面的程度（0 側面、1 正面）。外圈一律描白邊，在各種背景前都看得到
const LOOT = {
  shell: (c, q) => { c.scale(.4 + q * .6, 1); const f = c => { c.moveTo(-3, 11); c.lineTo(-12.5, 0); for (let i = 0; i < 5; i++) { const a = Math.PI * (1.04 + i * .23), b = a + Math.PI * .23; c.quadraticCurveTo(Math.cos((a + b) / 2) * 15.5, 1 + Math.sin((a + b) / 2) * 15, Math.cos(b) * 12.4, 1 + Math.sin(b) * 11.6); } c.lineTo(3, 11); c.closePath(); };
    shapeC(c, null, f, '#fff', 5); shapeC(c, '#ff8a78', f, '#a02c3c', 1.8); c.strokeStyle = '#ffd9c8'; c.lineWidth = 1.8; c.lineCap = 'round'; for (const a of [-.95, -.48, 0, .48, .95]) { c.beginPath(); c.moveTo(Math.sin(a) * 3.5, 6.5); c.lineTo(Math.sin(a) * 9.6, 1 - Math.cos(a) * 8.4); c.stroke(); } shapeC(c, '#ffc2ac', c => c.roundRect(-5.5, 7.5, 11, 4.6, 2), '#a02c3c', 1.5); },
  cash: (c, q) => { c.rotate(-.22); c.scale(1, .5 + q * .5); const w = (1 - q) * 5 + 1.5, f = (x, y) => c => { c.moveTo(-x, -y); c.bezierCurveTo(-x / 3, -y - w, x / 3, -y + w, x, -y); c.lineTo(x, y); c.bezierCurveTo(x / 3, y + w, -x / 3, y - w, -x, y); c.closePath(); };
    shapeC(c, null, f(13, 8), '#fff', 5); shapeC(c, '#3fae58', f(13, 8), '#14592c', 1.8); shapeC(c, null, f(10.2, 5.4), '#c9f2c4', 1.2); shapeC(c, '#f3f7d2', ell(0, 0, 4.8, 5), '#14592c', 1.2); shapeC(c, '#2b8a45', poly(-2.8, 2.4, -2.9, -2, -1.2, -.2, 0, -2.8, 1.2, -.2, 2.9, -2, 2.8, 2.4), '#14592c', 0); },
  crystal: (c, q) => { c.scale(.42 + q * .58, 1); const S = [[-6.5, 4, -.42, 3.6, 8], [6.5, 4, .42, 3.6, 8.5], [0, 0, 0, 4.8, 13]], f = ([x, y, a, w, h], u = 0) => c => { const m = (X, Y) => [x + X * Math.cos(a) - Y * Math.sin(a), y + X * Math.sin(a) + Y * Math.cos(a)]; for (const [X, Y] of u ? [[w * .25, -h * .6], [w, -h * .55], [w, h * .8], [w * .25, h * .9]] : [[0, -h], [w, -h * .55], [w, h * .8], [0, h], [-w, h * .8], [-w, -h * .55]]) c.lineTo(...m(X, Y)); c.closePath(); };
    for (const s of S) shapeC(c, null, f(s), '#fff', 5); for (const s of S) { shapeC(c, '#5fe6ff', f(s), '#0d5c96', 1.7); shapeC(c, '#1fa3e0', f(s, 1), '#0d5c96', 0); } c.strokeStyle = '#fff'; c.lineWidth = 1.7; c.lineCap = 'round'; c.beginPath(); c.moveTo(-2.2, -5); c.lineTo(-2.2, 3); c.stroke(); },
  jewel: (c, q) => { c.scale(.4 + q * .6, 1); const f = poly(-7.5, -10, 7.5, -10, 13, -3, 0, 12, -13, -3);
    shapeC(c, null, f, '#fff', 5); shapeC(c, '#9a4dff', f, '#3f1290', 1.8); shapeC(c, '#d9b3ff', poly(-7, -9.2, 0, -9.2, -4.6, -3.4, -11.6, -3.4), '#3f1290', 0); shapeC(c, '#b97cff', poly(0, -9.2, 7, -9.2, 4.6, -3.4, -4.6, -3.4), '#3f1290', 0); shapeC(c, '#c795ff', poly(-4.6, -2.6, 4.6, -2.6, 0, 10), '#3f1290', 0); shapeC(c, '#6d22cf', poly(5.4, -2.6, 11.4, -2.6, 1.2, 9.6), '#3f1290', 0); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-5.2, -6.6, 2.4, 1.3, -.5, 0, TAU); c.fill(); }
};
const disc0 = (c, w, gem) => { shapeC(c, gem ? '#ff4fd0' : '#ffc21f', ell(0, 0, w, 10), gem ? '#8a0f6e' : '#a8650a', 1.8); if (w > 5) { c.strokeStyle = gem ? '#ffc4f2' : '#ffe98a'; c.lineWidth = 1.8; c.beginPath(); c.ellipse(0, 0, w * .62, 6.5, 0, 0, TAU); c.stroke(); } };
const coinSprite = (gem, n) => { const L = LOOT[gem], z = L ? 34 : 24; return sprite('co' + (L ? gem : !!gem) + n, z, z, c => { c.translate(z / 2, z / 2); if (L) L(c, n / 8); else disc0(c, n / 8 * 9 + 1.5, gem); }); }; // gem：false 是普通金幣，其他是寶石金幣的造型代號

/* ---------- 金幣、魔法卷軸、護盾、藥水 ---------- */
function coin(c, x, y, t, gem) { const z = LOOT[gem] ? 34 : 24; c.drawImage(coinSprite(gem || false, Math.round(Math.abs(Math.cos(t * 3 + x * .012)) * 8)), x - z / 2, y - z / 2, z, z); }
function scroll(c, x, y, t) { // 飛行的魔法卷軸
  c.save(); c.translate(x, y); const q = c.createRadialGradient(0, 0, 6, 0, 0, 44); q.addColorStop(0, 'rgba(210,120,255,.75)'); q.addColorStop(1, 'rgba(210,120,255,0)'); c.fillStyle = q; c.beginPath(); c.arc(0, 0, 44 + Math.sin(t * 6) * 3, 0, TAU); c.fill();
  c.rotate(Math.sin(t * 3) * .13 + .1); const fl = i => Math.sin(t * 7 + i) * 1.6;
  shapeC(c, vg(c, -22, 22, '#e2bd78', '#fff3cf', '#fff3cf', '#dcb068'), c => { c.moveTo(-15, -19); c.quadraticCurveTo(-13 + fl(0), 0, -15, 19); c.lineTo(15, 19); c.quadraticCurveTo(17 + fl(0), 0, 15, -19); c.closePath(); }, '#7a4d1a', 1.6);
  const gl = .65 + Math.sin(t * 8) * .35; c.lineCap = c.lineJoin = 'round'; for (const [w, col] of [[4.5, `rgba(214,110,255,${gl * .55})`], [1.8, '#7a1fc0']]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.arc(0, 0, 9.5, 0, TAU); for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + i * TAU * 3 / 8; i ? c.lineTo(Math.cos(a) * 9.5, Math.sin(a) * 9.5) : c.moveTo(Math.cos(a) * 9.5, Math.sin(a) * 9.5); } c.stroke(); }
  c.fillStyle = '#9a5a2a'; for (const yy of [-14, 13.5]) for (let i = -2; i < 3; i++) c.fillRect(i * 5 - 1.5, yy, 3, 1.4);
  for (const yy of [-21, 21]) { shapeC(c, vg(c, yy - 5, yy + 5, '#fff3cf', '#c99648'), c => c.roundRect(-18, yy - 5, 36, 10, 5), '#7a4d1a', 1.6); for (const sx of [-1, 1]) { shapeC(c, '#d8301f', c => c.roundRect(sx * 20 - 3, yy - 3.5, 6, 7, 2), INK, 1.2); shapeC(c, '#ffc928', ell(sx * 25, yy, 3.4, 3.4), '#8a5a08', 1.2); } }
  c.restore(); for (let i = 0; i < 3; i++) { const a = t * 2.6 + i * TAU / 3; c.fillStyle = i ? '#f3c4ff' : '#ffe98a'; c.beginPath(); c.arc(x + Math.cos(a) * 34, y + Math.sin(a) * 15, 2.6, 0, TAU); c.fill(); }
}
let ghostC; function ghost(c, a, px, f) { // 把 f 畫的東西染白 a 成（離屏畫布，Safari 也能用）
  const W = 420, H = 300, q = ghostC || (ghostC = document.createElement('canvas')), w = Math.ceil(W * px), h = Math.ceil(H * px); if (q.width !== w || q.height !== h) { q.width = w; q.height = h; }
  const x = q.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h); x.setTransform(px, 0, 0, px, w / 2, h / 2); f(x); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = a; x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; c.drawImage(q, -W / 2, -H / 2, W, H);
}
function halo(c, a, t) { // 復活的白光
  c.save(); c.globalAlpha = a; const q = c.createRadialGradient(0, 0, 10, 0, 0, 150); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(.45, 'rgba(255,250,225,.45)'); q.addColorStop(1, 'rgba(255,250,225,0)'); c.fillStyle = q; c.beginPath(); c.arc(0, 0, 150, 0, TAU); c.fill();
  c.rotate(t * .5); c.globalAlpha = a * .3; c.fillStyle = '#fff'; for (let i = 0; i < 10; i++) { c.rotate(TAU / 10); c.beginPath(); c.moveTo(0, 0); c.lineTo(-13, -165 - i % 2 * 30); c.lineTo(13, -165 - i % 2 * 30); c.fill(); } c.restore();
}
function shock(c, w) { // 龍吼聲波
  for (let i = 0; i < 4; i++) { const R = w.r - i * 46; if (R < 8) continue; c.globalAlpha = Math.max(0, 1 - w.r / w.max) * (.85 - i * .17); c.strokeStyle = i % 2 ? '#ffd23a' : '#fff'; c.lineWidth = 13 - i * 2.5; c.beginPath(); c.arc(w.x, w.y, R, -1.15, 1.15); c.stroke(); } c.globalAlpha = 1;
}
// 護盾照原版影片：一道新月形閃電繞著龍掃過去，從前方掃到後方、停一下、再掃回來；底下留一圈很淡的光表示護盾還在
function shield(c, t, k) {
  const rb = k === 'rainbow', B = rb ? [hue(t * 260, 62), '#fff'] : BOLT[k] || BOLT.purple, u = ((t % .84) + .84) % .84 / .42, v = (u % 1) / .84, n = Math.floor(t * 22); c.save(); c.translate(8, -10); c.lineCap = c.lineJoin = 'round';
  c.globalAlpha = .22; c.strokeStyle = B[0]; c.lineWidth = 3; c.beginPath(); c.ellipse(0, 0, 104, 80, 0, 0, TAU); c.stroke();
  if (v <= 1) { const p = Math.cos(v * Math.PI) * (u < 1 ? 1 : -1), flat = 1 - Math.abs(p), N = 14;
    const strand = (q, a, b, s) => { const P = []; for (let i = 0; i <= N; i++) { const f = lerp(a, b, i / N), e = i && i < N ? 1 : .3; P.push([Math.cos(f) * 104 * q + (hash(i * 7 + n * 13 + s) - .5) * (9 + flat * 26) * e, Math.sin(f) * 86 + (hash(i * 5 + n * 11 + s) - .5) * 9 * e]); } return P; };
    const S = [strand(p, -1.5, 1.5, 1), strand(p * .8 - (p > 0 ? .06 : -.06), -1.05, 1.1, 40)], m = S[0]; for (const i of [3, 7, 11]) { const [x, y] = m[i], d = hash(i + n) > .5 ? 1 : -1; S.push([[x, y], [x + d * 11, y - 7], [x + d * 17, y - 19 + hash(i * 3 + n) * 26]]); } // 主閃電、內側一股、幾根分岔
    for (const [w, a, col] of [[11, .22, B[0]], [4.6, .85, B[0]], [1.7, 1, B[1]]]) { c.globalAlpha = a; S.forEach((P, z) => { c.lineWidth = w * (z ? .6 : 1); if (rb && col !== B[1]) { for (let i = 1; i < P.length; i++) { c.strokeStyle = hue(i * 26 + z * 50 + t * 200, 62); c.beginPath(); c.moveTo(...P[i - 1]); c.lineTo(...P[i]); c.stroke(); } return; } c.strokeStyle = col; c.beginPath(); P.forEach(q => c.lineTo(...q)); c.stroke(); }); }
  } c.restore();
}
function ticket(c, x, y, t, tilt = 0, z = 1) { // 長翅膀的金色抽獎券
  c.save(); c.translate(x, y); c.rotate(tilt); c.scale(z, z); const w = Math.sin(t * 26) * .7;
  for (const q of [1, 0]) { c.save(); c.translate(q ? 3 : -5, -7); c.rotate(-.35 + w * (q ? .8 : 1)); shapeC(c, q ? '#d5def2' : '#fff', c => { c.moveTo(-5, 2); c.bezierCurveTo(-12, -12, -14, -22, -9, -29); c.bezierCurveTo(-3, -24, 0, -22, 2, -21); c.bezierCurveTo(4, -16, 6, -12, 5, 2); c.closePath(); }, '#8492b8', 1.4); c.restore(); }
  shapeC(c, vg(c, -11, 11, '#ffe98a', '#ffb81f'), c => { c.moveTo(-21, -11); c.lineTo(21, -11); c.lineTo(21, -4); c.arc(21, 0, 4, -Math.PI / 2, Math.PI / 2, true); c.lineTo(21, 11); c.lineTo(-21, 11); c.lineTo(-21, 4); c.arc(-21, 0, 4, Math.PI / 2, -Math.PI / 2, true); c.closePath(); }, '#8a5208', 1.8);
  c.strokeStyle = '#c9800f'; c.lineWidth = 1.1; c.setLineDash([2.4, 2]); c.beginPath(); c.moveTo(-11, -9); c.lineTo(-11, 9); c.moveTo(11, -9); c.lineTo(11, 9); c.stroke(); c.setLineDash([]);
  shapeC(c, '#e2321a', c => { for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - 1.57, R = i % 2 ? 3.2 : 7.4; c.lineTo(Math.cos(a) * R, .6 + Math.sin(a) * R); } c.closePath(); }, '#7a1206', 1.1); c.restore();
}
// 轉盤：每一格的大小就是實際機率。[獎品, 機率 %, 底色]
const WHEEL = [[50, 20, '#e2503a'], [200, 15, '#3f8fe8'], [100, 13.5, '#f0a22a'], [50, 20, '#5fae3a'], ['pot', 13, '#e86aa8'], [100, 13.5, '#2fa8a0'], [1000, 5, '#8a3fd0']];
function wheelArt(c, R, rot, t, look, hot) {
  c.save(); c.beginPath(); c.arc(0, 0, R * 1.13, 0, TAU); c.fillStyle = '#5c3a29'; c.fill(); c.lineWidth = R * .02; c.strokeStyle = INK; c.stroke(); c.beginPath(); c.arc(0, 0, R * 1.02, 0, TAU); c.fillStyle = '#ffc928'; c.fill();
  c.save(); c.rotate(rot - Math.PI / 2); let a = 0; for (const [i, [p, w, k]] of WHEEL.entries()) { const b = a + w / 100 * TAU, m = (a + b) / 2; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, a, b); c.closePath(); c.fillStyle = k; c.fill(); if (hot === i) { c.fillStyle = `rgba(255,255,255,${.28 + Math.sin(t * 12) * .2})`; c.fill(); } c.strokeStyle = '#fff3d0'; c.lineWidth = R * .014; c.stroke();
    c.save(); c.rotate(m); c.translate(R * .67, 0); if (p === 'pot') { c.rotate(Math.PI / 2); c.scale(R / 175, R / 175); c.translate(0, -4); potion(c); } else { c.save(); c.translate(R * .2, 0); c.scale(R / 200, R / 200); c.drawImage(coinSprite(false, 8), -17, -17, 34, 34); c.restore(); c.font = `${R * (p > 999 ? .15 : .17)}px "Lilita One",sans-serif`; c.textAlign = 'right'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = R * .04; c.strokeStyle = INK; c.strokeText(p, R * .095, R * .01); c.fillStyle = '#fff'; c.fillText(p, R * .095, R * .01); } c.restore(); a = b; } c.restore();
  for (let i = 0; i < 16; i++) { const q = i / 16 * TAU; c.beginPath(); c.arc(Math.cos(q) * R * 1.075, Math.sin(q) * R * 1.075, R * .026, 0, TAU); c.fillStyle = (i + Math.floor(t * 5)) % 2 ? '#fff6c0' : '#d98f08'; c.fill(); }
  shapeC(c, vg(c, -R * .25, R * .25, '#ffe98a', '#d98f08'), ell(0, 0, R * .25, R * .25), INK, R * .02); shapeC(c, '#3a2418', ell(0, 0, R * .2, R * .2), INK, 0); c.save(); c.scale(R / 235, R / 235); c.translate(-10, 8); headFast(c, { t: 0, jaw: 0, mood: hot >= 0 ? 'joy' : '', look }); c.restore();
  shapeC(c, '#e2321a', c => { c.moveTo(0, -R * .86); c.lineTo(-R * .085, -R * 1.17); c.quadraticCurveTo(0, -R * 1.24, R * .085, -R * 1.17); c.closePath(); }, INK, R * .02); c.restore();
}
function loot(c, k) { for (const [x, y, z, a] of [[-19, 7, 1.05, -.25], [19, 7, 1.05, .25], [0, -3, 1.45, 0]]) { c.save(); c.translate(x, y); c.rotate(a); c.scale(z, z); if (LOOT[k]) LOOT[k](c, 1); else disc0(c, 10.5, true); c.restore(); } } // 三個一組，商店和拾取特效用
function icon(c, k, t, gem) { // 卷軸開出的道具
  if (k === 'roar') { shapeC(c, '#ff9a1a', c => { for (let i = 0; i < 20; i++) { const a = i * Math.PI / 10 + .1, R = i % 2 ? 24 : 38; c.lineTo(Math.cos(a) * R, Math.sin(a) * R); } c.closePath(); }, '#fff', 2.5); shapeC(c, '#ffe45a', c => { for (let i = 0; i < 20; i++) { const a = i * Math.PI / 10 + .1, R = i % 2 ? 17 : 28; c.lineTo(Math.cos(a) * R, Math.sin(a) * R); } c.closePath(); }, INK, 0); c.save(); c.translate(-11, 0); c.scale(.92, .92); head(c, { t, jaw: 1.15, rage: 1, look: { skin: 'red', horn: 'bone' } }); c.restore(); return; }
  if (k === 'magnet') magnet(c, 1.1); else if (k === 'rocket') { c.save(); c.rotate(-.5); shapeC(c, '#d8d8e2', c => c.roundRect(-22, -9, 34, 18, 4)); shapeC(c, '#e2321a', poly(12, -9, 30, 0, 12, 9)); shapeC(c, '#e2321a', poly(-22, -9, -30, -18, -10, -9)); shapeC(c, '#e2321a', poly(-22, 9, -30, 18, -10, 9)); c.restore(); }
  else if (k === 'gem' && LOOT[gem]) loot(c, gem); else if (k === 'gem') { coin(c, -9, 0, 0, true); shapeC(c, '#ff4fd0', ell(9, 0, 13, 14), '#8a0f6e'); shapeC(c, null, ell(9, 0, 8, 9), '#ffc4f2'); } else if (k === 'fire') flame(c, 0, 8, 18, t); else { shapeC(c, '#a94de0', c => { c.moveTo(0, -20); c.quadraticCurveTo(10, -13, 18, -14); c.quadraticCurveTo(18, 12, 0, 22); c.quadraticCurveTo(-18, 12, -18, -14); c.quadraticCurveTo(-10, -13, 0, -20); }); shapeC(c, '#fff', poly(3, -12, -7, 3, 0, 3, -3, 14, 8, -2, 1, -2), INK, 1); }
}
function potion(c) { for (const s of [-1, 1]) { c.save(); c.scale(s, 1); shapeC(c, '#fff', c => { c.moveTo(16, 2); c.quadraticCurveTo(26, -26, 50, -26); c.quadraticCurveTo(46, -14, 42, -12); c.quadraticCurveTo(38, 0, 32, 0); c.quadraticCurveTo(26, 10, 16, 8); }, '#8890a8', 2); c.restore(); } shapeC(c, 'rgba(255,255,255,.75)', ell(0, 10, 27, 26), '#6b6f7c', 2.5); shapeC(c, '#ff3b2a', c => { c.arc(0, 10, 23, -.25, Math.PI + .25); c.closePath(); }, INK, 0); shapeC(c, '#e8e8ee', c => c.rect(-9, -26, 18, 13), '#6b6f7c', 2); shapeC(c, '#b9793a', c => c.roundRect(-11, -36, 22, 12, 4), INK, 2); shapeC(c, '#fff', c => { c.moveTo(0, 24); c.bezierCurveTo(-22, 6, -8, -6, 0, 5); c.bezierCurveTo(8, -6, 22, 6, 0, 24); }, INK, 0); }

// 成就徽章：圓底看稀有度（0 銅、1 銀、2 金、3 彩色），沒達成是灰底剪影，隱藏的只畫問號
// 排行榜頭像，以 110 單位見方來畫：副色外框、巢穴岩石底、龍頭（長角可以伸出框外）；帽子掛在左上角，龍爪在左下角，尾巴從右下角翹起來
function avatar(cv, L) {
  const c = cv.getContext('2d'), z = cv.width / 110, o = { look: { ...L, hat: 'none' }, t: .3, jaw: 0, hz: { demon: .8, antler: .76, bull: .9, ram: .88, bone: .9, gold: .9, flame: .9 }[L.horn] }, k = skin(o), s = sec(o), st = STONES[L.stone] || STONES.teal, box = c => c.roundRect(13, 17, 80, 80, 7); c.setTransform(z, 0, 0, z, 0, 0); c.clearRect(0, 0, 110, 110);
  c.save(); c.beginPath(); box(c); c.fillStyle = vg(c, 17, 97, ...st); c.fill(); c.clip();
  c.strokeStyle = st[1]; c.globalAlpha = .55; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); for (const [x, y, r] of [[72, 34, 17], [94, 60, 15], [30, 46, 14], [60, 90, 20]]) { c.moveTo(x + r, y); c.arc(x, y, r, 0, -Math.PI * .8, true); } c.stroke(); c.globalAlpha = 1;
  const pose = () => { c.translate(42, 58); c.scale(1.07, 1.07); }; pose(); hide(c, [[-54, 74, 26], [-38, 46, 23], [-22, 18, 17], [-5, 0, 11.5]], k, s, 0); c.restore();
  const rim = () => { for (const [q, w] of [[INK, 7.4], [s, 4.6]]) { c.strokeStyle = q; c.lineWidth = w; c.beginPath(); box(c); c.stroke(); } }; rim(); c.save(); pose(); head(c, o); c.restore();
  // 尾巴根從下框後面伸出來，尾端越過右框往上翹；會垂下來的裝飾翻到外側，太寬的縮小，才不會蓋住臉
  const m = L.tail, out = ['bell', 'lamp', 'balloon'].includes(m), q = { scorpion: .8, peacock: .7, fin: .78, bow: .85, balloon: .8 }[m] || 1, tip = () => { c.save(); if (m === 'bell') c.translate(10, -3); if (m === 'bow') c.translate(3, 0); if (m === 'peacock') c.translate(-4, 0); if (m === 'balloon' || m === 'lamp') c.translate(-4, 0); c.scale(out ? -q : q, q); if (m === 'scorpion') c.rotate(-.55); tailTip(c, o, 0, 0, Math.PI / 2); c.restore(); };
  c.save(); c.translate(96, 76); c.scale(.62, .62); if (!out) tip(); c.save(); c.beginPath(); c.rect(-90, -20, 130, 55); c.clip(); hide(c, [[0, -4, 2.6], [-1, 6, 4.6], [-10, 15, 6.6], [-26, 22, 9], [-42, 36, 12]], k, s, 9); c.restore(); if (out) tip(); c.restore();
  for (const [q, w] of [[INK, 7.4], [s, 4.6]]) { c.strokeStyle = q; c.lineWidth = w; c.lineCap = 'butt'; c.beginPath(); c.moveTo(24, 97); c.lineTo(82, 97); c.stroke(); }
  // 左下角的腳：只畫腳掌，不畫腿。爪子類放大、爪尖朝左下張開；鞋子類維持原本大小
  const F = CLAWS[L.claw] || CLAWS.bone, nail = { bone: 1.62, iron: 1.62, gold: 1.62, bear: 1.4, web: 1.36, hook: 1.4, saber: 1.12, crystal: 1.32 }[L.claw]; c.save();
  if (nail) { c.translate(L.claw === 'saber' ? 38 : 36, 87); c.rotate(-.34); c.scale(-nail, nail * 1.2); paw(c, 0, 2, 0, k, F); } else { c.translate(L.claw === 'jester' ? 30 : 27, L.claw === 'roller' ? 97 : 100); c.scale(L.claw === 'jester' ? -.74 : -.98, L.claw === 'jester' ? .74 : .98); paw(c, 0, 0, 0, k, F, 1, [-1.5, -17]); } c.restore();
  const h = SIDE[L.hat]; if (h) { c.save(); c.translate({ santa: 31, afro: 26, wizard: 33 }[L.hat] || 23, L.hat === 'halo' ? 20 : 27); c.rotate(-.3); c.scale(.64, .64); if (L.hat === 'mouse') { c.scale(1.15, 1.15); mouseEar(c, 13, -3, 6.8, 10.8, .3, true); for (const [q, w] of [['#45454d', 6], ['#a0a0a7', 3.4]]) { c.strokeStyle = q; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.ellipse(1, 9, 17, 14, 0, Math.PI * 1.02, TAU * .99); c.stroke(); } mouseEar(c, -8, -2, 9.2, 12.8, -.25); } else h(c, .3); c.restore(); }
}
const TIER = [['#ffd9b0', '#d08a4a', '#8a4a1c', '#5e2f10'], ['#ffffff', '#c3ccd8', '#8490a2', '#4f5968'], ['#fff6b8', '#ffc928', '#dd930a', '#8f5606'], ['#fff', '#fff', '#fff', '#5a3a8a']];
const BADGE = {
  far: c => { c.translate(18.5, 15); c.scale(.56, .56); wing(c, .05, 0, SKINS.red, SECS.sand); },
  gobs: c => { c.scale(1.02, 1.02); goblin(c, { x: -1, y: 28, s: 0, run: 0 }, 0, {}); },
  booms: c => barrel(c, -1, 3, 0, -.12, .92),
  safe: c => { c.save(); barrel(c, 7, 5, 0, .22, .66); c.restore(); const f = c => { c.moveTo(-8, -17); c.quadraticCurveTo(-1, -12, 6, -12.5); c.quadraticCurveTo(7, 8, -8, 18); c.quadraticCurveTo(-23, 8, -22, -12.5); c.quadraticCurveTo(-15, -12, -8, -17); c.closePath(); }; shapeC(c, null, f, '#fff', 5); shapeC(c, hg(c, -22, 6, '#2f7fe0', '#6fb8ff', '#3f8fe8'), f, INK, 1.8); c.strokeStyle = '#fff'; c.lineWidth = 3.6; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(-14.5, -.5); c.lineTo(-9.5, 5); c.lineTo(-1.5, -5.5); c.stroke(); },
  heaven: c => { const B = [[-13, 5, 9], [-4, -5, 11], [9, -2, 9], [15, 7, 7], [2, 7, 10]]; for (const [f, e] of [['#5b7fb0', 2], ['#fff', 0]]) { c.fillStyle = f; c.beginPath(); for (const [x, y, r] of B) { c.moveTo(x + r + e, y); c.arc(x, y, r + e, 0, TAU); } c.fill(); } c.fillStyle = '#cfe0f5'; c.beginPath(); c.ellipse(0, 12, 14, 3, 0, 0, TAU); c.fill(); },
  revs: c => { c.translate(0, 2); c.scale(.55, .55); potion(c); },
  gold: c => { for (const [x, y, z] of [[-11, 9, 1.05], [11, 9, 1.05], [0, -6, 1.3]]) { c.save(); c.translate(x, y); c.scale(z, z); disc0(c, 10.5, false); c.restore(); } },
  devil: c => { c.fillStyle = '#5a0a1c'; c.fillRect(-27, -27, 54, 54); for (const [x, y, z] of [[-19, 20, 15], [19, 20, 15], [0, 14, 20]]) flame(c, x, y, z, x * .1 + .3, ['#e0203a', '#8a1034', '#ff8a3a']); c.translate(-7, 13); c.scale(.6, .6); head(c, { t: 0, jaw: .5, rage: 1, mood: 'fury', look: { skin: 'onyx', sec: 'wine', horn: 'demon', hat: 'crown' } }); },
  unic: c => { c.save(); c.translate(-15, 13); c.scale(.42, .42); feathers(c, -.5, 7, 58, ['#ffffff', '#e3eaff'], '#8492b8'); c.restore(); c.translate(-8, 11); c.scale(.66, .66); head(c, { t: 0, jaw: 0, look: { skin: 'white', horn: 'unicorn', hat: 'none' } }); }
};
function medal(cv, k, tier, ok, veil) { // 以 66 單位見方來畫
  const c = cv.getContext('2d'), z = cv.width / 66, T = TIER[tier]; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.setTransform(z, 0, 0, z, cv.width / 2, cv.height / 2);
  const disc = (r, f) => { c.fillStyle = f; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); }, rad = (...s) => { const q = c.createRadialGradient(-8, -10, 2, 0, 0, 30); s.forEach((k, i) => q.addColorStop(i / (s.length - 1), k)); return q; };
  disc(32, veil ? '#7a6650' : T[3]);
  if (veil) { disc(29, '#8f7657'); disc(25, '#b39a7c'); c.fillStyle = '#f0e2cb'; c.font = '900 34px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', 0, 2); return; }
  if (tier === 3) { for (let i = 0; i < 60; i++) { c.fillStyle = `hsl(${i * 6} 95% ${ok ? 60 : 70}%)`; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 30, i * TAU / 60, (i + 1.3) * TAU / 60); c.fill(); } disc(26, rad('rgba(255,255,255,.95)', 'rgba(255,255,255,.55)', 'rgba(255,255,255,.05)')); }
  else { disc(30, T[2]); disc(26, ok ? rad(T[0], T[1], T[2]) : '#b8a084'); }
  if (ok) { c.save(); c.beginPath(); c.arc(0, 0, 26, 0, TAU); c.clip(); BADGE[k](c); c.restore(); return; }
  const s = document.createElement('canvas'), q = s.getContext('2d'); s.width = s.height = cv.width; q.setTransform(z, 0, 0, z, s.width / 2, s.width / 2); q.save(); q.beginPath(); q.arc(0, 0, 26, 0, TAU); q.clip(); BADGE[k](q); q.restore(); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#7d6348'; q.fillRect(0, 0, s.width, s.width); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(s, 0, 0);
}

/* ---------- 戶外場景 ---------- */
const SKY = {
  dawn: { a: '#ff7a1c', b: '#ffc04a', m: ['#f3cf96', '#c48a4a', '#8a5626'], f: ['#b98540', '#8a5c2a'], haze: '#a8788a', cl: ['#fff', '#f3d3cf'] },
  day: { a: '#2fa4f5', b: '#a6dcf8', m: ['#eaf6fc', '#a9cfe2', '#6f9fbb'], f: ['#6fb3cc', '#4a8fb0'], haze: '#5fa8e4', cl: ['#fff', '#cfe2f2'] },
  night: { a: '#3c2560', b: '#5a3d7e', m: ['#9c8bec', '#6552bb', '#3f3288'], f: ['#33466f', '#22315a'], haze: '#2c3f80', cl: ['#f3f0ff', '#b9b2e2'] } };
const skyNow = () => { const h = new Date().getHours(); return h >= 9 && h < 16 ? 'day' : h >= 5 && h < 19 ? 'dawn' : 'night'; };
const BIO = [{ g: ['#4c9a10', '#a6d82a', '#6fb514'], r: ['#7d7f86', '#4a4c52'], bush: '#2f8f5a' }, { g: ['#a89a10', '#eadb3a', '#c2ad18'], r: ['#8a6242', '#523722'], bush: '#7f8f20' }, { g: ['#8a9a8a', '#d5ded0', '#a5b2a2'], r: ['#5a6a58', '#333f33'], bush: '#7d8f80' }];
const BLEN = 21000;
function mountains(key) {
  return sprite('mt' + key, 1200, 230, c => {
    const k = SKY[key]; for (const row of [0, 1]) for (let i = 0; i < 9; i++) for (const off of [-1200, 0, 1200]) {
      const x = i * 134 + row * 60 + hash(i + row * 20) * 40 + off, H = (row ? 120 : 165) + hash(i + 4 + row * 9) * 55, W = 120 + hash(i + 7) * 40, y = 230; if (x < -200 || x > 1400) continue;
      const pt = [[-W, 0], [-W * .62, -H * .42], [-W * .42, -H * .5], [-W * .2, -H * .84], [0, -H], [W * .16, -H * .8], [W * .36, -H * .62], [W * .6, -H * .36], [W, 0]];
      shapeC(c, vg(c, y - H, y, k.m[0], k.m[1]), c => { pt.forEach(p => c.lineTo(x + p[0], y + p[1])); c.closePath(); }, k.m[2], 1.5);
      c.fillStyle = k.m[1]; c.globalAlpha = .75; c.beginPath(); for (const p of [[0, -H], [W * .16, -H * .8], [W * .36, -H * .62], [W * .6, -H * .36], [W, 0], [W * .3, 0], [W * .18, -H * .3], [W * .02, -H * .45], [W * .08, -H * .7]]) c.lineTo(x + p[0], y + p[1]); c.fill(); c.globalAlpha = 1;
      c.strokeStyle = k.m[2]; c.lineWidth = 1.4; c.globalAlpha = .6; c.beginPath(); for (let j = 0; j < 6; j++) { const q = (hash(i * 7 + j) - .5) * W * .9, h = H * (1 - Math.abs(q) / W * 1.15) * .85; c.moveTo(x + q, y - h); c.lineTo(x + q + 8 - hash(j) * 20, y - h * .72); c.lineTo(x + q - 6, y - h * .45); c.lineTo(x + q + 12, y - h * .2); } c.stroke(); c.globalAlpha = 1;
    }
  }, 1);
}
function forest(key) {
  return sprite('fo' + key, 1000, 150, c => {
    const k = SKY[key]; for (const row of [0, 1]) for (let i = 0; i < 20; i++) for (const off of [-1000, 0, 1000]) { const x = i * 50 + off + hash(i + row * 30) * 20, y = 45 + row * 22 + hash(i + 3 + row * 11) * 22, r = 30 + hash(i + 8) * 16; if (x < -60 || x > 1060) continue; c.fillStyle = k.f[row]; c.beginPath(); c.ellipse(x, y, r, r * .72, 0, 0, TAU); c.ellipse(x - r * .7, y + 9, r * .6, r * .45, 0, 0, TAU); c.ellipse(x + r * .7, y + 7, r * .6, r * .5, 0, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.07)'; c.beginPath(); c.ellipse(x - 4, y - r * .3, r * .7, r * .3, 0, 0, TAU); c.fill(); }
    c.fillStyle = vg(c, 80, 150, k.f[1], k.haze); c.fillRect(0, 88, 1000, 62);
  }, 1);
}
function groundTile(b) {
  return sprite('gr' + b, 300, 340, c => {
    const k = BIO[b]; c.fillStyle = vg(c, 0, 62, k.g[0], k.g[1], k.g[1], k.g[2]); c.fillRect(0, 0, 300, 62); c.fillStyle = k.g[0]; c.globalAlpha = .16; for (let i = 0; i < 26; i++) { c.beginPath(); c.ellipse(hash(i) * 300, 14 + hash(i + 40) * 40, 14 + hash(i + 5) * 14, 3, 0, 0, TAU); c.fill(); } c.globalAlpha = 1;
    c.fillStyle = vg(c, 56, 340, k.r[0], k.r[1], '#1f1a1c'); c.fillRect(0, 58, 300, 282);
    c.strokeStyle = k.r[1]; c.lineWidth = 2; for (let j = 0; j < 7; j++) for (let i = 0; i < 9; i++) { const w = 300 / 9, x = i * w + (j % 2) * w / 2, y = 64 + j * 38; c.globalAlpha = .75 - j * .09; c.beginPath(); c.moveTo(x + 4, y); c.lineTo(x + w * .5 + hash(i + j) * 6, y - 3); c.lineTo(x + w - 3, y + 5); c.lineTo(x + w - 5 + hash(i) * 3, y + 28); c.lineTo(x + w * .4, y + 33); c.lineTo(x + 2, y + 25); c.closePath(); c.stroke(); c.fillStyle = 'rgba(255,255,255,.08)'; c.fill(); } c.globalAlpha = 1;
    c.fillStyle = k.g[2]; c.beginPath(); c.moveTo(0, 52); for (let x = 0; x < 300; x += 6) { c.lineTo(x + 2, 60 + hash(x) * 9); c.lineTo(x + 6, 55); } c.lineTo(300, 50); c.fill();
  }, 1.5);
}
function bush(b, n) { // 草叢與石頭
  return sprite('bu' + b + n, 90, 50, c => { const k = BIO[b];
    if (n === 0) { shapeC(c, vg(c, 14, 48, '#a9a3b4', '#6b6577'), c => { c.moveTo(10, 48); c.quadraticCurveTo(12, 24, 32, 20); c.quadraticCurveTo(56, 12, 70, 32); c.quadraticCurveTo(82, 36, 80, 48); }, '#3d3946', 1.5); return; }
    if (b === 1) { for (let i = 0; i < 15; i++) { const a = -Math.PI * (.08 + i / 14 * .84); shapeC(c, i % 2 ? k.bush : '#5a6a14', c => { c.moveTo(41, 48); c.quadraticCurveTo(45 + Math.cos(a) * 22, 48 + Math.sin(a) * 34, 45 + Math.cos(a) * 42, 48 + Math.sin(a) * 40); c.quadraticCurveTo(45 + Math.cos(a) * 18, 48 + Math.sin(a) * 18, 49, 48); }, INK, 0); } return; }
    for (const [x, y, r] of [[20, 36, 15], [68, 37, 14], [44, 27, 20], [32, 40, 14], [56, 40, 14]]) { c.fillStyle = k.bush; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.14)'; c.beginPath(); c.arc(x - 3, y - 5, r * .6, 0, TAU); c.fill(); } c.clearRect(0, 49, 90, 1); });
}
function clouds(key) { return sprite('cl' + key, 600, 74, c => { const k = SKY[key]; for (const [col, dy, rs] of [[k.cl[1], 8, 1], [k.cl[0], 0, .92]]) { c.fillStyle = col; for (let i = 0; i < 26; i++) for (const o of [-600, 0, 600]) { c.beginPath(); c.ellipse(i * 23 + o + hash(i) * 10, 26 + dy + hash(i + 6) * 14, 27 * rs, (15 + hash(i + 2) * 9) * rs, 0, 0, TAU); c.fill(); } } }, 1.5); }
// 天堂彩蛋：雲海上的背景。holy 打開時，場上的哥布林都戴天使光環
let holy = false;
const puffs = (c, list, top, low, w) => { for (const off of [-w, 0, w]) for (const [x, y, r] of list) { if (x + off < -r * 1.2 || x + off > w + r * 1.2) continue; c.fillStyle = vg(c, y - r, y + r, top, low); c.beginPath(); c.arc(x + off, y, r, 0, TAU); c.fill(); } };
const heavenFar = () => sprite('hvF', 1200, 330, c => { // 遠方：高聳的積雲與金頂神殿
  const pile = (x, h, w, n, s, a, b) => { const L = []; for (let i = 0; i < n; i++) { const u = hash(i + s), v = hash(i * 3 + s + 7); L.push([x + (u - .5) * w * (1.1 - v * .75), 330 - v * h, 26 + hash(i + s + 13) * 26 * (1.15 - v * .5)]); } L.sort((p, q) => p[1] - q[1]); puffs(c, L, a, b, 1200); };
  pile(130, 210, 270, 34, 1, '#ffffff', '#cfe0fb'); pile(560, 150, 330, 30, 40, '#ffffff', '#d6e3fb'); pile(980, 235, 260, 36, 80, '#ffffff', '#cbdcf9');
  c.save(); c.translate(770, 262); c.fillStyle = vg(c, -90, 0, '#fffdf4', '#e6dcf0'); c.fillRect(-62, -8, 124, 12); for (let i = 0; i < 6; i++) { c.fillRect(-54 + i * 19.6, -62, 10, 56); c.fillStyle = 'rgba(170,150,205,.35)'; c.fillRect(-47 + i * 19.6, -62, 3, 56); c.fillStyle = vg(c, -90, 0, '#fffdf4', '#e6dcf0'); } c.fillRect(-60, -70, 120, 9); c.fillStyle = vg(c, -104, -70, '#ffe08a', '#e8ae3a'); poly(-68, -70, 0, -104, 68, -70)(c); c.beginPath(); poly(-68, -70, 0, -104, 68, -70)(c); c.fill(); c.restore();
  pile(770, 64, 320, 24, 120, '#ffffff', '#dfe8fc'); }, 1);
const heavenMid = () => sprite('hvM', 1000, 170, c => { const L = []; for (let i = 0; i < 40; i++) L.push([hash(i) * 1000, 62 + hash(i + 50) * 74, 30 + hash(i + 9) * 26]); L.sort((a, b) => a[1] - b[1]); puffs(c, L, '#fffaf0', '#f3d9e6', 1000); c.fillStyle = vg(c, 120, 170, 'rgba(243,217,230,0)', '#f0dcea'); c.fillRect(0, 120, 1000, 50); }, 1);
const heavenTop = () => sprite('hvT', 600, 74, c => { for (const [k, dy, rs] of [['#ffdf9e', 9, 1], ['#ffffff', 0, .93]]) { c.fillStyle = k; for (let i = 0; i < 26; i++) for (const o of [-600, 0, 600]) { c.beginPath(); c.ellipse(i * 23 + o + hash(i) * 10, 26 + dy + hash(i + 6) * 14, 27 * rs, (15 + hash(i + 2) * 9) * rs, 0, 0, TAU); c.fill(); } } }, 1.5);
const heavenFloor = () => sprite('hvG', 600, 360, c => { // 腳下的雲：上緣蓬鬆，往下漸漸變成淡藍色的雲海；踩踏面在 y = 30
  c.fillStyle = vg(c, 30, 360, '#ffffff', '#d5e4fb', '#a9c8f2'); c.fillRect(0, 34, 600, 326); const rows = [[250, 40, '#e3edfd', '#b4cff4'], [180, 38, '#edf3fe', '#c3d8f7'], [115, 34, '#f8fbff', '#d3e2fa'], [62, 28, '#ffffff', '#dfe9fc']];
  for (const [y, r, a, b] of rows) { const L = []; for (let i = 0; i < 15; i++) L.push([i * 40 + hash(i + y) * 22, y + hash(i + y + 5) * 16, r * (.8 + hash(i + y + 9) * .5)]); puffs(c, L, a, b, 600); }
  const T = []; for (let i = 0; i < 22; i++) T.push([i * 27.3 + hash(i + 3) * 9, 38 + hash(i + 31) * 7, 15 + hash(i + 61) * 7]); puffs(c, T, '#ffffff', '#f2f6ff', 600); c.strokeStyle = 'rgba(255,205,110,.55)'; c.lineWidth = 2; for (let i = 0; i < 9; i++) { const x = 40 + i * 66 + hash(i) * 20, y = 58 + hash(i + 8) * 26; c.beginPath(); c.arc(x, y, 13, Math.PI * 1.1, Math.PI * 1.75); c.stroke(); } }, 1.5);
const heavenTuft = n => sprite('hvB' + n, 90, 50, c => { if (n) { for (const [x, h] of [[24, 24], [44, 34], [63, 22]]) { c.strokeStyle = '#e0b860'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(x, 48); c.lineTo(x, 48 - h); c.stroke(); c.fillStyle = '#ffd45a'; c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 3.6 : 8.4, a = i * Math.PI / 5 - Math.PI / 2; c.lineTo(x + Math.cos(a) * r, 46 - h + Math.sin(a) * r); } c.fill(); } } puffs(c, [[18, 42, 13], [70, 42, 14], [45, 40, n ? 12 : 20], [32, 44, 12], [58, 44, 12]], '#ffffff', '#dfe8fb', 900); });
const heavenSun = () => sprite('hvS', 600, 600, c => { const q = c.createRadialGradient(300, 300, 8, 300, 300, 300); q.addColorStop(0, 'rgba(255,255,240,1)'); q.addColorStop(.16, 'rgba(255,248,205,.85)'); q.addColorStop(1, 'rgba(255,240,190,0)'); c.fillStyle = q; c.fillRect(0, 0, 600, 600); }, .5);
const heavenBow = () => sprite('hvR', 680, 340, c => { c.lineWidth = 9; c.globalAlpha = .38; ['#ff9aa8', '#ffc98a', '#fff0a0', '#b4ecb0', '#a8d4ff', '#d2b8ff'].forEach((k, i) => { c.strokeStyle = k; c.beginPath(); c.arc(340, 340, 330 - i * 9, Math.PI, TAU); c.stroke(); }); }, 1);
function heaven(c, W, top, bot, cam, ceil) {
  c.fillStyle = vg(c, Math.max(top, -ceil - 60), 0, '#7fbcff', '#cfe6ff', '#ffeecb'); c.fillRect(0, top, W, bot - top);
  c.drawImage(heavenSun(), W * .72 - 300, -Math.min(330, ceil * .66) - 300, 600, 600); c.drawImage(heavenBow(), W * .3 - 340, -300, 680, 340);
  const strip = (im, w, h, f, y) => { const o = ((cam * f) % w + w) % w; for (let x = -o; x < W; x += w) c.drawImage(im, x, y, w + .6, h); };
  strip(heavenFar(), 1200, 330, .06, -352); strip(heavenMid(), 1000, 170, .2, -166); strip(heavenTop(), 600, 74, .32, -ceil - 26);
  for (let i = Math.floor((cam * .8) / 170) - 1; i * 170 - cam * .8 < W + 90; i++) { const wx = i * 170 - cam * .8 + hash(i) * 90, s = .7 + hash(i + 3) * .5; c.drawImage(heavenTuft(hash(i + 11) > .5 ? 1 : 0), wx, -10 - 50 * s + 1, 90 * s, 50 * s); }
  strip(heavenFloor(), 600, 360, 1, -30); if (bot > 329) { c.fillStyle = '#a9c8f2'; c.fillRect(0, 329, W, bot - 329); }
}
const heavenJobs = () => [heavenSun, heavenBow, heavenFar, heavenMid, heavenTop, heavenFloor, () => heavenTuft(0), () => heavenTuft(1)];
function backdrop(c, W, top, bot, cam, key, ceil) {
  if (key === 'heaven') return heaven(c, W, top, bot, cam, ceil);
  const k = SKY[key]; c.fillStyle = vg(c, -ceil, 0, k.a, k.b); c.fillRect(0, top, W, bot - top); if (top < -ceil) { c.fillStyle = k.a; c.fillRect(0, top, W, -ceil - top + 1); }
  const strip = (im, w, h, f, y) => { const o = ((cam * f) % w + w) % w; for (let x = -o; x < W; x += w) c.drawImage(im, x, y, w + .6, h); };
  strip(mountains(key), 1200, 230, .08, -285); strip(forest(key), 1000, 150, .2, -180); c.fillStyle = vg(c, -34, 0, k.haze, k.haze); c.fillRect(0, -36, W, 20);
  strip(clouds(key), 600, 74, .32, -ceil - 26);
  for (let i = Math.floor((cam * .8) / 170) - 1; i * 170 - cam * .8 < W + 90; i++) { const wx = i * 170 - cam * .8 + hash(i) * 90, b = bioAt(cam + wx), s = .7 + hash(i + 3) * .5; c.drawImage(bush(b, hash(i + 11) > .62 ? 0 : 1), wx, -18 - 50 * s + 1, 90 * s, 50 * s); }
  for (let i = Math.floor(cam / 300) - 1; i * 300 - cam < W; i++) c.drawImage(groundTile(bioAt(i * 300 + 1)), i * 300 - cam, -20, 300.6, 340);
  if (bot > 318) { c.fillStyle = '#1f1a1c'; c.fillRect(0, 318, W, bot); }
  const n = Math.round(cam / BLEN); for (const q of [n, n + 1]) if (q > 0) { const x = Math.ceil(q * BLEN / 300) * 300 - cam; if (x > -40 && x < W + 40) { c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.moveTo(x, 4); c.lineTo(x, -74); c.stroke(); shapeC(c, '#e2281a', poly(x, -74, x + 40, -62, x, -48)); } }
}
const bioAt = x => Math.max(0, Math.floor(x / BLEN)) % 3;
function caveMouth(c, x) { shapeC(c, vg(c, -190, 20, '#a5642a', '#5a2f14'), c => { c.moveTo(x - 500, 20); c.lineTo(x - 500, -240); c.lineTo(x - 60, -200); c.lineTo(x - 20, -150); c.lineTo(x + 6, -120); c.lineTo(x + 22, -60); c.lineTo(x + 70, -10); c.lineTo(x + 96, 14); c.closePath(); }, '#3a1c0a', 3); shapeC(c, '#1a0b08', c => { c.moveTo(x - 500, 6); c.lineTo(x - 500, -130); c.quadraticCurveTo(x - 60, -150, x - 40, 6); c.closePath(); }, '#3a1c0a', 2); }

/* ---------- 巢穴 ---------- */
const DECO = {
  fern: (c, t) => { for (let i = 0; i < 11; i++) { const a = -Math.PI * (.1 + i / 10 * .8); shapeC(c, i % 2 ? '#3f8f2a' : '#256318', c => { c.moveTo(-3, 0); c.quadraticCurveTo(Math.cos(a) * 16, Math.sin(a) * 30, Math.cos(a) * 34, Math.sin(a) * 34); c.quadraticCurveTo(Math.cos(a) * 14, Math.sin(a) * 14, 3, 0); }, INK, .6); } },
  tulip: (c, t) => { for (let i = 0; i < 5; i++) { const x = i * 13 - 26, h = 30 + hash(i) * 12; c.strokeStyle = '#3f8f2a'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, -h); c.stroke(); shapeC(c, ['#ffc21f', '#ff5a2a', '#ff8a9a'][i % 3], c => { c.moveTo(x - 6, -h - 12); c.lineTo(x - 2, -h - 8); c.lineTo(x, -h - 14); c.lineTo(x + 2, -h - 8); c.lineTo(x + 6, -h - 12); c.quadraticCurveTo(x + 8, -h + 2, x, -h + 2); c.quadraticCurveTo(x - 8, -h + 2, x - 6, -h - 12); }, INK, 1); } },
  mushroom: c => { for (const [x, s] of [[-10, 1], [13, .7]]) { c.save(); c.translate(x, 0); c.scale(s, s); shapeC(c, '#f4e6d0', c => c.roundRect(-6, -18, 12, 18, 4)); shapeC(c, '#ea4326', c => { c.moveTo(-21, -14); c.bezierCurveTo(-18, -40, 18, -40, 21, -14); c.closePath(); }); c.fillStyle = '#fff'; for (const [a, b] of [[-9, -22], [3, -27], [11, -19]]) { c.beginPath(); c.arc(a, b, 3, 0, TAU); c.fill(); } c.restore(); } },
  crystal: c => crys(c, ['#d8ecff', '#7aa8f0', '#3a55b0']), ruby: c => crys(c, ['#ffb8a8', '#f0402c', '#8a1210']),
  campfire: (c, t) => { shapeC(c, '#6b3a1a', c => { c.moveTo(-22, 0); c.lineTo(18, -9); c.lineTo(20, -3); c.lineTo(-19, 5); c.closePath(); }); shapeC(c, '#7d4622', c => { c.moveTo(22, 0); c.lineTo(-18, -9); c.lineTo(-20, -3); c.lineTo(19, 5); c.closePath(); }); flame(c, 0, -8, 17, t); },
  torch: (c, t) => { shapeC(c, '#7a4a22', poly(-5, -50, 5, -50, 3, 0, -3, 0)); flame(c, 0, -52, 11, t); },
  chest: c => { shapeC(c, '#8a5a2b', c => c.rect(-26, -24, 52, 24)); shapeC(c, '#ffc21f', ell(0, -26, 22, 8), '#a8650a'); shapeC(c, '#a06a33', c => { c.moveTo(-28, -30); c.quadraticCurveTo(-26, -54, 0, -54); c.quadraticCurveTo(26, -54, 28, -30); c.closePath(); }); shapeC(c, '#ffc21f', c => c.rect(-5, -21, 10, 10)); },
  banner: c => { c.strokeStyle = '#5a3015'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -86); c.stroke(); shapeC(c, '#5fae35', poly(-18, -86, 18, -86, 18, -34, 0, -46, -18, -34)); shapeC(c, '#fff1d6', ell(0, -66, 9, 8)); c.fillStyle = INK; c.fillRect(-5, -69, 3, 4); c.fillRect(2, -69, 3, 4); },
  throne: c => { shapeC(c, '#b87a08', c => { c.moveTo(-24, 0); c.lineTo(-28, -74); c.lineTo(-14, -62); c.lineTo(0, -86); c.lineTo(14, -62); c.lineTo(28, -74); c.lineTo(24, 0); c.closePath(); }); shapeC(c, '#c9281a', c => c.roundRect(-15, -54, 30, 42, 6)); shapeC(c, '#d99208', c => c.rect(-28, -20, 56, 9)); },
  statue: c => { shapeC(c, '#6b7186', c => c.rect(-22, -10, 44, 10)); goblin(c, { x: 0, y: -10, s: 0, spear: true, st: 'run', run: .4 }, 0, {}); c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(138,146,166,.78)'; c.fillRect(-80, -120, 160, 160); c.globalCompositeOperation = 'source-over'; },
  daisy: c => { for (let i = 0; i < 6; i++) { const x = i * 11 - 27, y = -12 - hash(i + 2) * 16; c.strokeStyle = '#3f8f2a'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, y); c.stroke(); c.fillStyle = '#fff'; for (let q = 0; q < 6; q++) { c.beginPath(); c.arc(x + Math.cos(q * 1.05) * 4.6, y + Math.sin(q * 1.05) * 4.6, 3.1, 0, TAU); c.fill(); } shapeC(c, '#ffc21f', ell(x, y, 3, 3), '#a8650a', .8); } },
  cactus: c => { shapeC(c, '#c0602f', poly(-14, -16, 14, -16, 10, 0, -10, 0)); for (const [a, b, r] of [[[0, -16], [0, -50], 9], [[-6, -28], [-18, -30], 4.5], [[-18, -30], [-18, -44], 4.5], [[6, -34], [17, -36], 4.2], [[17, -36], [17, -52], 4.2]]) limb(c, a, b, r, r, '#4fa83a', '#1f5a18', 1.6); shapeC(c, '#ff6aa4', ell(0, -60, 6, 4.5), INK, 1); },
  glowcap: (c, t) => { const a = .5 + Math.sin(t * 2.2) * .2; for (const [x, z] of [[-16, .8], [0, 1.25], [17, .65]]) { c.save(); c.translate(x, 0); c.scale(z, z); c.fillStyle = `rgba(80,230,255,${a * .35})`; c.beginPath(); c.arc(0, -22, 22, 0, TAU); c.fill(); shapeC(c, '#d8f6ff', c => c.roundRect(-4, -18, 8, 18, 3), '#1f6f92', 1.3); shapeC(c, '#3fc8ea', c => { c.moveTo(-15, -15); c.bezierCurveTo(-13, -36, 13, -36, 15, -15); c.closePath(); }, '#125a78', 1.5); c.fillStyle = '#e4fbff'; for (const [p, q] of [[-6, -21], [3, -26], [8, -19]]) { c.beginPath(); c.arc(p, q, 2, 0, TAU); c.fill(); } c.restore(); } },
  pumpkin: (c, t) => { GHAT.pumpkin(c); const f = Math.sin(t * 9) * .12; c.fillStyle = `rgba(255,${200 + f * 200 | 0},60,1)`; for (const p of [poly(-9, -13, -3, -13, -6, -19), poly(3, -13, 9, -13, 6, -19), poly(-10, -9, -5, -7, 0, -9, 5, -7, 10, -9, 5, -3, -5, -3)]) { c.beginPath(); p(c); c.fill(); } },
  nest: c => { for (const [x, y, k] of [[-14, -14, '#7ad0a0'], [13, -14, '#f08a7a'], [0, -19, '#8fb0f4']]) { shapeC(c, k, ell(x, y, 11, 15, x * .015), INK, 1.6); c.fillStyle = 'rgba(255,255,255,.6)'; for (const [a, b] of [[-3, -5], [4, 1], [-2, 6]]) { c.beginPath(); c.arc(x + a, y + b, 1.9, 0, TAU); c.fill(); } } shapeC(c, '#b98a45', c => { c.moveTo(-34, -13); c.quadraticCurveTo(0, 0, 34, -13); c.quadraticCurveTo(28, 5, 0, 5); c.quadraticCurveTo(-28, 5, -34, -13); }, '#5e3e14', 2); c.strokeStyle = '#7a5520'; c.lineWidth = 1.6; c.beginPath(); for (let i = 0; i < 9; i++) { c.moveTo(-27 + i * 6, -7 + hash(i) * 4); c.lineTo(-20 + i * 6, 1 - hash(i + 3) * 5); } c.stroke(); },
  cauldron: (c, t) => { flame(c, -10, 1, 7, t); flame(c, 9, 1, 7, t + 1); shapeC(c, '#34343e', c => { c.moveTo(-23, -34); c.bezierCurveTo(-36, -4, 36, -4, 23, -34); c.closePath(); }); shapeC(c, '#6fe04a', ell(0, -34, 23, 6), INK, 2); for (let i = 0; i < 4; i++) { const u = (t * .7 + i / 4) % 1; c.globalAlpha = 1 - u; shapeC(c, '#a6ff7a', ell(-12 + i * 8, -36 - u * 26, 3.4 - u, 3.4 - u), '#2f8f1a', 1); } c.globalAlpha = 1; },
  bookshelf: c => { shapeC(c, '#7a4a22', c => c.rect(-28, -76, 56, 76)); const k = ['#d8301f', '#2f6fc4', '#3f9a3a', '#ffc21f', '#8a4fc0']; for (let j = 0; j < 3; j++) { shapeC(c, '#3e220c', c => c.rect(-23, -71 + j * 24, 46, 19), INK, 1); let x = -22; for (let i = 0; x < 16; i++) { const w = 5 + hash(i + j * 7) * 4, h = 12 + hash(i * 3 + j) * 5; shapeC(c, k[(i * 2 + j) % 5], c => c.rect(x, -52 + j * 24 - h, w, h), INK, .9); x += w; } } },
  swordrock: c => { shapeC(c, '#dfe8f2', poly(-4, -58, 4, -58, 4, -16, -4, -16), INK, 1.4); shapeC(c, '#ffc928', c => c.roundRect(-13, -64, 26, 6, 3), INK, 1.4); shapeC(c, '#8a3f1a', c => c.rect(-2.6, -78, 5.2, 14), INK, 1.2); shapeC(c, '#e2281a', ell(0, -80, 4.4, 4.4), INK, 1.2); shapeC(c, vg(c, -26, 0, '#a9a3b4', '#6b6577'), c => { c.moveTo(-30, 0); c.quadraticCurveTo(-28, -22, -8, -22); c.quadraticCurveTo(6, -28, 18, -18); c.quadraticCurveTo(30, -14, 30, 0); c.closePath(); }, '#3d3946', 1.8); },
  armorset: c => { shapeC(c, '#5a3015', c => c.rect(-16, -5, 32, 5)); c.strokeStyle = '#5a3015'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, -5); c.lineTo(0, -26); c.stroke(); shapeC(c, vg(c, -58, -18, '#dfe7f0', '#8d99a8'), c => { c.moveTo(-17, -56); c.quadraticCurveTo(0, -49, 17, -56); c.quadraticCurveTo(15, -34, 11, -20); c.lineTo(-11, -20); c.quadraticCurveTo(-15, -34, -17, -56); }); for (const x of [-18, 18]) shapeC(c, '#c0cbd9', ell(x, -52, 8, 7), INK, 1.5); shapeC(c, '#dfe7f0', c => { c.moveTo(-11, -60); c.bezierCurveTo(-13, -86, 13, -86, 11, -60); c.closePath(); }); c.fillStyle = INK; c.fillRect(-8, -70, 16, 3.6); shapeC(c, '#e2281a', c => { c.moveTo(0, -80); c.quadraticCurveTo(14, -98, 22, -78); c.quadraticCurveTo(10, -84, 0, -80); }, INK, 1.2); },
  bigteddy: c => { for (const x of [-13, 13]) { shapeC(c, '#a8703a', ell(x, -52, 7, 7)); shapeC(c, '#e8b98a', ell(x, -52, 3.4, 3.4), INK, 0); shapeC(c, '#a8703a', ell(x * 1.15, -6, 10, 7)); shapeC(c, '#e8b98a', ell(x * 1.15, -5, 5, 3.6), INK, 0); } shapeC(c, '#a8703a', ell(0, -17, 18, 17)); shapeC(c, '#e8b98a', ell(0, -15, 11, 11), INK, 0); for (const x of [-18, 18]) shapeC(c, '#a8703a', ell(x, -22, 6, 10, x * .03)); shapeC(c, '#a8703a', ell(0, -41, 17, 14)); shapeC(c, '#e8b98a', ell(0, -36, 7.5, 5.5), INK, 1); c.fillStyle = INK; for (const x of [-6.5, 6.5]) { c.beginPath(); c.arc(x, -43, 1.9, 0, TAU); c.fill(); } c.beginPath(); c.ellipse(0, -38.4, 2.6, 1.9, 0, 0, TAU); c.fill(); shapeC(c, '#e2281a', poly(-9, -31, 0, -27, 9, -31, 9, -23, 0, -27, -9, -23), INK, 1.1); },
  xmas: (c, t) => { shapeC(c, '#6b3a1a', c => c.rect(-4, -10, 8, 10)); for (const [y, w] of [[-8, 28], [-28, 23], [-47, 17]]) shapeC(c, '#2f8f3a', poly(-w, y, w, y, 0, y - 32), '#124a1c', 1.8); const k = ['#ffd23a', '#ff4a3a', '#4ad0ff', '#ff8ad0']; for (let i = 0; i < 9; i++) { const y = -13 - (i % 3) * 19, x = ((i / 3 | 0) - 1) * (13 - (i % 3) * 3.4); c.globalAlpha = Math.sin(t * 4 + i * 2) > -.3 ? 1 : .4; shapeC(c, k[i % 4], ell(x, y, 3, 3), INK, .8); } c.globalAlpha = 1; shapeC(c, '#ffd23a', c => { for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - 1.57, R = i % 2 ? 3.4 : 8; c.lineTo(Math.cos(a) * R, -80 + Math.sin(a) * R); } c.closePath(); }, '#a8650a', 1.2); },
  pond: (c, t) => { shapeC(c, '#7d7f86', ell(0, -5, 42, 13), '#3d3946', 1.8); shapeC(c, vg(c, -14, 4, '#8fe0ff', '#2f86c4'), ell(0, -6, 35, 9), '#1f5a86', 1.4); const x = Math.sin(t * .8) * 18; shapeC(c, '#ff8a2a', ell(x, -6, 7, 3), INK, 1); const d = Math.cos(t * .8) > 0 ? -1 : 1; shapeC(c, '#ff8a2a', poly(x + d * 6, -6, x + d * 12, -9, x + d * 12, -3), INK, 1); shapeC(c, '#3f9a3a', ell(-20, -8, 7, 2.6), INK, .9); shapeC(c, '#ff9ac0', ell(-20, -11, 3.6, 2.6), INK, .8); },
  cake: (c, t) => { shapeC(c, '#e8e8ee', ell(0, -2, 31, 5), '#8890a8', 1.5); shapeC(c, '#ffb3cf', c => c.roundRect(-25, -24, 50, 21, 4)); shapeC(c, '#fff', c => { c.moveTo(-26, -20); c.lineTo(-26, -26); c.lineTo(26, -26); c.lineTo(26, -20); for (let i = 0; i < 6; i++) c.quadraticCurveTo(22 - i * 8.7, -11, 17.3 - i * 8.7, -20); c.closePath(); }, INK, 1.2); shapeC(c, '#9a5a34', c => c.roundRect(-16, -43, 32, 18, 4)); shapeC(c, '#fff', c => c.roundRect(-17, -45, 34, 6, 3), INK, 1.2); for (const [x, k] of [[-9, '#4ad0ff'], [0, '#ffd23a'], [9, '#8ae04a']]) { shapeC(c, k, c => c.rect(x - 1.6, -57, 3.2, 12), INK, .9); flame(c, x, -58, 3.4, t); } },
  hoard: c => { for (let i = 0; i < 46; i++) { const u = hash(i + 3) - .5, y = -hash(i + 20) * 26 * (1 - Math.abs(u) * 1.9); coin2(c, u * 70, y, i); } for (const [x, y, k] of [[-16, -12, '#ff4a6a'], [12, -17, '#4ad0ff'], [2, -28, '#6fe07a']]) shapeC(c, k, poly(x - 5, y - 3, x - 2.5, y - 7, x + 2.5, y - 7, x + 5, y - 3, x, y + 4), INK, 1.2); c.save(); c.translate(19, -24); c.rotate(.3); c.scale(.55, .55); HAT.crown(c); c.restore(); },
  // 以下掛在牆上，原點在正中央
  painting: c => { shapeC(c, '#c98a1c', c => c.roundRect(-34, -27, 68, 54, 4), INK, 2.2); shapeC(c, '#8fc4e8', c => c.rect(-27, -20, 54, 40), INK, 1.4); c.save(); c.beginPath(); c.rect(-27, -20, 54, 40); c.clip(); shapeC(c, '#5fae35', ell(0, 26, 44, 15), INK, 1); c.translate(-9, 6); c.scale(.8, .8); head(c, { t: 0, look: { skin: 'red', horn: 'gold', hat: 'none' } }); c.restore(); },
  window: c => { shapeC(c, '#8d8f9b', ell(0, 0, 31, 31), INK, 2.2); shapeC(c, vg(c, -24, 24, '#1a2456', '#4a63b0'), ell(0, 0, 24, 24), INK, 1.6); shapeC(c, '#ffeeb0', ell(7, -7, 8, 8), INK, 0); c.fillStyle = '#fff'; for (const [x, y] of [[-12, -9], [-6, 9], [12, 10], [-15, 4]]) { c.beginPath(); c.arc(x, y, 1.3, 0, TAU); c.fill(); } c.strokeStyle = '#8d8f9b'; c.lineWidth = 4; c.beginPath(); c.moveTo(-24, 0); c.lineTo(24, 0); c.moveTo(0, -24); c.lineTo(0, 24); c.stroke(); },
  lantern: (c, t) => { const a = Math.sin(t * 1.3) * .06; c.save(); c.translate(0, -46); c.rotate(a); c.strokeStyle = '#4a4c52'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(0, -40); c.lineTo(0, 24); c.stroke(); c.fillStyle = 'rgba(255,210,90,.22)'; c.beginPath(); c.arc(0, 44, 34 + Math.sin(t * 7) * 1.5, 0, TAU); c.fill(); shapeC(c, '#ffd86a', c => c.roundRect(-10, 32, 20, 26, 4), INK, 1.8); flame(c, 0, 52, 6, t); shapeC(c, '#3c3e48', poly(-13, 32, 13, 32, 6, 22, -6, 22), INK, 1.5); shapeC(c, '#3c3e48', c => c.rect(-12, 57, 24, 5), INK, 1.5); c.restore(); },
  pennant: c => { const y = x => 14 - (x / 74) ** 2 * 22; c.strokeStyle = '#e8dcc0'; c.lineWidth = 2; c.beginPath(); for (let x = -74; x <= 74; x += 6) c.lineTo(x, y(x)); c.stroke(); ['#e2281a', '#ffc928', '#3fae3a', '#2f8fe0', '#c86bff', '#ff8a2a', '#e2281a'].forEach((k, i) => { const x = -63 + i * 21; shapeC(c, k, poly(x - 8, y(x - 8), x + 8, y(x + 8), x, y(x) + 19), INK, 1.3); }); },
  crest: c => { for (const q of [-1, 1]) { c.save(); c.scale(q, 1); c.rotate(.75); shapeC(c, '#dfe8f2', poly(-3, -38, 0, -44, 3, -38, 3, 20, -3, 20), INK, 1.3); shapeC(c, '#ffc928', c => c.roundRect(-9, 19, 18, 5, 2), INK, 1.2); shapeC(c, '#8a3f1a', c => c.rect(-2.5, 24, 5, 12), INK, 1.1); c.restore(); } shapeC(c, '#b5371c', c => { c.moveTo(0, -24); c.quadraticCurveTo(12, -17, 21, -18); c.quadraticCurveTo(21, 14, 0, 26); c.quadraticCurveTo(-21, 14, -21, -18); c.quadraticCurveTo(-12, -17, 0, -24); }, '#ffc928', 3.4); shapeC(c, '#ffc928', poly(3, -13, -8, 4, 0, 4, -3, 16, 9, -2, 1, -2), INK, 1.1); },
  web: c => { c.strokeStyle = 'rgba(235,240,255,.75)'; c.lineWidth = 1.5; c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; c.moveTo(0, 0); c.lineTo(Math.cos(a) * 34, Math.sin(a) * 34); } for (const R of [10, 20, 30]) for (let i = 0; i < 8; i++) { const a = i * TAU / 8, b = a + TAU / 8, m = (a + b) / 2; c.moveTo(Math.cos(a) * R, Math.sin(a) * R); c.quadraticCurveTo(Math.cos(m) * R * .78, Math.sin(m) * R * .78, Math.cos(b) * R, Math.sin(b) * R); } c.stroke(); for (const q of [-1, 1]) { c.strokeStyle = INK; c.lineWidth = 1.5; c.beginPath(); for (let i = 0; i < 4; i++) { c.moveTo(8, 9); c.quadraticCurveTo(8 + q * 8, 2 + i * 3, 8 + q * 11, 6 + i * 4); } c.stroke(); } shapeC(c, '#4a2f6b', ell(8, 11, 6, 7), INK, 1.3); shapeC(c, '#fff', ell(6, 8, 2, 2), INK, .8); shapeC(c, '#fff', ell(10.5, 8, 2, 2), INK, .8); },
  bats: (c, t) => { for (const [x, y, z, p] of [[-22, 6, 1, 0], [14, -12, .8, 1.6], [30, 14, .65, 3]]) { const f = Math.sin(t * 11 + p) * 8, d = Math.sin(t * 1.7 + p) * 4; c.save(); c.translate(x + d, y + Math.cos(t * 1.4 + p) * 4); c.scale(z, z); for (const q of [-1, 1]) { c.save(); c.scale(q, 1); shapeC(c, '#4a3564', c => { c.moveTo(3, -2); c.quadraticCurveTo(13, -14 + f, 24, -7 + f); c.quadraticCurveTo(18, -2 + f * .6, 15, 4 + f * .5); c.quadraticCurveTo(9, 0, 3, 5); c.closePath(); }, INK, 1.4); c.restore(); } shapeC(c, '#5c437a', ell(0, 0, 6, 7), INK, 1.4); shapeC(c, '#5c437a', poly(-5, -5, -5, -12, -1, -6), INK, 1); shapeC(c, '#5c437a', poly(5, -5, 5, -12, 1, -6), INK, 1); c.fillStyle = '#ffe04a'; c.beginPath(); c.arc(-2.2, -1, 1.3, 0, TAU); c.arc(2.2, -1, 1.3, 0, TAU); c.fill(); c.restore(); } },
  skullwall: (c, t) => { c.fillStyle = 'rgba(255,150,50,.2)'; c.beginPath(); c.arc(0, -16, 30 + Math.sin(t * 8) * 1.5, 0, TAU); c.fill(); flame(c, 0, -20, 11, t); shapeC(c, '#f1ead6', c => { c.moveTo(-15, -6); c.bezierCurveTo(-18, -28, 18, -28, 15, -6); c.quadraticCurveTo(14, 3, 8, 4); c.lineTo(8, 12); c.lineTo(-8, 12); c.lineTo(-8, 4); c.quadraticCurveTo(-14, 3, -15, -6); }, INK, 1.8); c.fillStyle = INK; for (const x of [-6, 6]) { c.beginPath(); c.ellipse(x, -7, 4, 4.6, 0, 0, TAU); c.fill(); } c.beginPath(); poly(0, -2, -2, 2, 2, 2)(c); c.fill(); c.fillRect(-3.4, 6, 1.4, 6); c.fillRect(2, 6, 1.4, 6); }
};
function crys(c, k) { for (const [x, h, r] of [[-13, 26, -.35], [12, 30, .3], [0, 44, 0]]) { c.save(); c.translate(x, 0); c.rotate(r); shapeC(c, vg(c, -h, 0, k[0], k[1]), poly(-9, 0, -10, -h * .7, 0, -h, 10, -h * .7, 9, 0), k[2], 1.5); shapeC(c, k[1], poly(2, 0, 2, -h * .7, 0, -h, 10, -h * .7, 9, 0), k[2], .5); c.restore(); } }
const SPOTS = { banner: [-150, 40], throne: [164, 48], fern: [-168, 108], tulip: [-98, 100], mushroom: [-30, 116], crystal: [36, 104], ruby: [92, 118], campfire: [28, 152], torch: [120, 66], chest: [154, 138], statue: [-98, 158],
  daisy: [-60, 134], cactus: [186, 96], glowcap: [-176, 150], pumpkin: [66, 140], nest: [-134, 128], cauldron: [104, 156], bookshelf: [-184, 70], swordrock: [-20, 88], armorset: [188, 60], bigteddy: [-56, 84], xmas: [160, 112], pond: [-10, 156], cake: [70, 92], hoard: [180, 158],
  painting: [34, -112], window: [174, -120], lantern: [-84, -128], pennant: [-24, -150], crest: [118, -60], web: [-186, -168], bats: [130, -176], skullwall: [186, -52] };
const WALL = new Set(['painting', 'window', 'lantern', 'pennant', 'crest', 'web', 'bats', 'skullwall']), LIVE = new Set(['campfire', 'torch', 'glowcap', 'pumpkin', 'cauldron', 'xmas', 'pond', 'cake', 'lantern', 'bats', 'skullwall']);
// 每樣擺飾原圖的範圍（左、上、右、下），和擺在巢穴裡要放大幾倍；以龍的體型為準，從底部往上長大
const BOX = { banner: [-19, -87, 19, 0], throne: [-29, -87, 29, 1], fern: [-33, -34, 33, 1], tulip: [-34, -57, 34, 1], mushroom: [-33, -36, 28, 1], crystal: [-30, -46, 30, 4], ruby: [-30, -46, 30, 4], campfire: [-24, -42, 24, 6], torch: [-10, -74, 10, 1], chest: [-30, -56, 30, 1], statue: [-25, -56, 25, 1], daisy: [-36, -36, 36, 1], cactus: [-25, -66, 23, 1], glowcap: [-30, -46, 28, 1], pumpkin: [-20, -33, 20, 2], nest: [-36, -36, 36, 6], cauldron: [-27, -42, 27, 4], bookshelf: [-30, -78, 30, 1], swordrock: [-32, -86, 32, 1], armorset: [-28, -91, 28, 1], bigteddy: [-27, -61, 27, 2], xmas: [-30, -89, 30, 1], pond: [-44, -20, 44, 9], cake: [-33, -66, 33, 4], hoard: [-46, -48, 46, 8],
  painting: [-36, -29, 36, 29], window: [-33, -33, 33, 33], lantern: [-16, -87, 16, 18], pennant: [-76, -11, 76, 35], crest: [-34, -36, 34, 34], web: [-36, -36, 36, 36], bats: [-48, -32, 48, 22], skullwall: [-18, -44, 18, 14] };
const BIG = { banner: 1.35, throne: 1.65, fern: 1.25, crystal: 1.45, ruby: 1.45, campfire: 1.3, torch: 1.25, chest: 1.25, statue: 1.8, glowcap: 1.1, pumpkin: 1.15, nest: 1.5, cauldron: 1.75, bookshelf: 1.65, swordrock: 1.3, armorset: 1.35, bigteddy: 1.5, xmas: 2, pond: 2, cake: 1.1, hoard: 2, painting: 1.35, window: 1.4, pennant: 1.15, crest: 1.25, web: 1.15, skullwall: 1.1 };
const deco = (c, k, t) => { if (LIVE.has(k)) return DECO[k](c, t); const [l, a, r, b] = BOX[k], w = r - l + 4, h = b - a + 4; c.drawImage(sprite('de' + k, w, h, c => { c.translate(2 - l, 2 - a); DECO[k](c, 0); }, Math.max(2, 2.3 * (BIG[k] || 1))), l - 2, a - 2, w, h); };
const denView = (W, H) => { const land = W > H, s = land ? Math.min(H / 390, W / 760) : Math.min(W / 510, H / 700); return { s, // 畫面左緣固定在排行榜木牌旁邊（-222），多的空間都留給右邊
   cx: 222 * s, cy: land ? H * .5 : H * .35 }; };
// 可擺放的範圍：直向橫向都看得到；地上的東西要站在地面，牆上的掛在龍的上方
const DENL = -200, DENR = 268; // 中心點左右能擺多遠；直拿時看得到的是 -222 到 288，大件的會再往內收，不會被畫面切掉
const denBox = (k, flip) => { const [l, t, r, b] = BOX[k]; return flip ? [-r, t, -l, b] : [l, t, r, b]; };
// 大件擺在龍的前面時，會擋到龍臉或排行榜木牌的話就縮到剛好不擋（最小是原圖大小）；離開那裡就恢復
const KEEP = [[32, -34, 97, 0], [-213, -128, -121, -56]];
function denSize(k, x, y, flip) { const full = BIG[k] || 1; if (WALL.has(k) || y < 4) return full; const [l, t, r] = denBox(k, flip); let s = full; for (const [L, , R, B] of KEEP) s = Math.min(s, Math.max((y - B) / -t, x > R ? (x - R) / -l : x < L ? (L - x) / r : 0)); return Math.max(s, 1); }
function denFit(k, x, y, V, H, flip) { // 回傳 x、y、放大倍數
  const top = V && H ? -V.cy / V.s : -240, [l, t, r, b] = denBox(k, flip), wide = z => { x = Math.max(DENL, -222 - l * z, Math.min(DENR, 288 - r * z, x)); }; x = Math.max(DENL, Math.min(DENR, x));
  if (WALL.has(k)) { const z = BIG[k] || 1; wide(z); return [x, Math.max(Math.max(-270, top + 34 * z), Math.min(-34, y)), z]; }
  const lo = x < 40 ? -6 : x < 134 ? lerp(-4, 62, (x - 40) / 94) : 46, hi = V && H && V.cy < H * .4 ? Math.max(160, Math.min(225, (H - 292 - V.cy) / V.s)) : 160; y = Math.max(lo, Math.min(hi - Math.max(0, b * (BIG[k] || 1) - 6), y)); // 直拿時，地面可以擺到主頁面按鈕的上緣
  const z = denSize(k, x, y, flip); wide(z); return [x, y, z];
}
const denSpot = (d, k, V, H) => denFit(k, ...((d.place && d.place[k]) || SPOTS[k] || [0, 100]), V, H, d.flip && d.flip[k]);
const BOARD = [-211, -126, 88, 68]; // 排行榜木牌：左、上、寬、高
function cave(c, W, H, t, d, sel, poke) {
  const V = denView(W, H), { s, cx, cy } = V, st = STONES[d.wear.stone] || STONES.teal, bg = BGS[d.wear.bg] || BGS.purple;
  c.fillStyle = vg(c, 0, H, bg, bg, '#000'); c.fillRect(0, 0, W, H);
  c.save(); c.translate(cx, cy); c.scale(s, s); const L = -cx / s, R = (W - cx) / s, B = (H - cy) / s, Tp = -cy / s;
  const q = c.createRadialGradient(20, -40, 10, 20, -40, 330); q.addColorStop(0, 'rgba(255,220,255,.16)'); q.addColorStop(1, 'rgba(255,220,255,0)'); c.fillStyle = q; c.fillRect(L, Tp, R - L, B - Tp);
  const pillar = (x, w) => shapeC(c, vg(c, Tp, 70, st[1], st[0], st[1]), c => { c.moveTo(x - w * 1.5, Tp - 5); c.quadraticCurveTo(x - w * .4, Tp * .5, x - w * .55, -20); c.quadraticCurveTo(x - w * .8, 40, x - w * 1.8, 80); c.lineTo(x + w * 1.8, 80); c.quadraticCurveTo(x + w * .8, 40, x + w * .55, -20); c.quadraticCurveTo(x + w * .4, Tp * .5, x + w * 1.5, Tp - 5); }, 'rgba(0,0,0,.4)', 2);
  pillar(-30, 26); pillar(130, 32); if (R > 330) pillar(330, 40); if (R > 540) pillar(540, 30);
  for (let x = L - 20, i = 0; x < R + 40; x += 34, i++) shapeC(c, st[1], poly(x - 26, Tp - 4, x + 26, Tp - 4, x + 4, Tp + 26 + hash(i) * 74), 'rgba(0,0,0,.35)', 1.5);
  c.fillStyle = vg(c, 50, B, st[0], st[1]); c.beginPath(); c.moveTo(L, B + 5); c.lineTo(L, 60); c.quadraticCurveTo(0, 40, R, 66); c.lineTo(R, B + 5); c.fill();
  shapeC(c, vg(c, -14, 90, st[0], st[1]), c => { c.moveTo(L - 5, 84); c.lineTo(L - 5, -8); c.quadraticCurveTo(-60, -16, 40, -4); c.quadraticCurveTo(74, 6, 92, 34); c.quadraticCurveTo(120, 50, 134, 74); c.quadraticCurveTo(0, 92, L - 5, 84); }, 'rgba(0,0,0,.35)', 2);
  c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 13; i++) { const x = -190 + i * 23; c.moveTo(x, 14); c.quadraticCurveTo(x + 7, 40, x - 2, 70); } c.stroke();
  const item = k => {
    const [x, y, z] = denSpot(d, k, V, H), [l, a, r, b] = denBox(k, d.flip && d.flip[k]).map(v => v * z); c.save(); c.translate(x, y); if (!WALL.has(k)) { c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(0, 1, Math.max(26, (r - l) * .46), 6 * Math.sqrt(z), 0, 0, TAU); c.fill(); }
    if (sel === k) { c.strokeStyle = '#ffe04a'; c.lineWidth = 3; c.setLineDash([8, 6]); c.lineDashOffset = -t * 24; c.beginPath(); c.roundRect(l - 6, a - 6, r - l + 12, b - a + 12, 12); c.stroke(); c.setLineDash([]); } if (d.flip && d.flip[k]) c.scale(-1, 1); c.scale(z, z); deco(c, k, t); c.restore(); };
  const put = Object.keys(SPOTS).filter(k => d.den[k] && !(d.stow && d.stow[k])).map(k => [k, WALL.has(k) ? -999 : denSpot(d, k, V, H)[1]]).sort((a, b) => a[1] - b[1]); for (const [k, y] of put) if (y < 4) item(k);
  // 立牌；網站版加高，上半寫排行榜，點了會打開
  const rk = !!window.MDOnline, [bx, by, bw, bh] = BOARD; shapeC(c, '#7a4a22', c => c.rect(-172, -62, 9, 58)); shapeC(c, vg(c, rk ? by : -96, -58, '#c98a45', '#8f5a26'), c => rk ? c.roundRect(bx, by, bw, bh, 4) : c.roundRect(-208, -96, 82, 38, 4), '#4a2608', 2);
  if (rk) { shapeC(c, vg(c, by, by + 29, '#ff8a2a', '#d9500c'), c => c.roundRect(bx + 3, by + 3, bw - 6, 27, 3), '#7a2f04', 1.5); c.fillStyle = '#fff'; c.font = '900 17px "Noto Sans TC","PingFang TC",sans-serif'; c.textAlign = 'center'; c.fillText('排行榜', bx + bw / 2, by + 23); } c.fillStyle = '#fff'; c.font = '18px "Lilita One",sans-serif'; c.textAlign = 'center'; c.fillText((d.far || 0) + ' m', -167, -71); c.textAlign = 'start';
  if (d.den.rug) shapeC(c, '#d8301f', poly(-122, -6, 74, -6, 88, 8, -136, 8), '#fff', 3); else { c.strokeStyle = '#c99a4a'; c.lineWidth = 3; c.beginPath(); for (let i = 0; i < 40; i++) { const x = -110 + i * 4.6; c.moveTo(x, -2); c.lineTo(x + (hash(i) - .5) * 30, 5 - hash(i + 4) * 9); } c.stroke(); }
  const n = Math.min(1, Math.sqrt((d.total || 0) / 6000)); if (n > .05) { for (let i = 0; i < 12 + n * 60; i++) coin2(c, -20 + (hash(i) - .5) * (130 + n * 90), 4 - hash(i + 50) * 16 * n * (1 - Math.abs(hash(i) - .5) * 2), i); }
  c.save(); c.translate(-26, 0 - n * 5); lying(c, { t: t * .15, wt: t * .55, look: d.wear, poke }, Math.sin(t * 1.6) * 2); c.restore();
  c.fillStyle = '#fff'; if (!poke) for (let i = 0; i < 3; i++) { const k = (t * .35 + i / 3) % 1; c.globalAlpha = 1 - k; c.font = `${12 + k * 14}px "Lilita One",sans-serif`; c.fillText('z', 84 + k * 20 + Math.sin(k * 6) * 5, -38 - k * 56); } c.globalAlpha = 1;
  for (const [k, y] of put) if (y >= 4) item(k);
  c.restore();
}
function coin2(c, x, y, i) { shapeC(c, i % 4 ? '#ffc21f' : '#ffe98a', ell(x, y, 7, 4.5, hash(i + 7) - .5), '#a8650a', 1.2); }
