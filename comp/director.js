"use strict";
/* Edit of the film: 120 BPM, one beat = 0.5 s. film.js draws the editor UI at a given editor time;
   everything here stages it, cuts between scenes and moves the camera. */
const LEN = 25, BEAT = 0.5;
const BACK = bezier(0.2, 1.7, 0.35, 1), IN = bezier(0.7, 0, 0.9, 0.4), WHIP = bezier(0.8, 0, 0.12, 1), LIN = (x) => clamp(x);
let t = 0;
const e = (s, d, f = OUT) => f(clamp((t - s) / d));
const HOT = [38, 148, 246], INK = [13, 22, 36], PAPER = [241, 246, 251], ICE = [139, 208, 255], WHITE = [255, 255, 255];
const el = (parent, cls, html = "", tag = "div") => { const n = document.createElement(tag); n.className = cls; n.innerHTML = html; $(parent).append(n); return n; };
const vis = (n, v) => { n.style.opacity = v; n.style.visibility = v <= 0.001 ? "hidden" : "visible"; };
const kf = (keys) => {
  let v = keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [a, , ] = keys[i - 1], [b, val, f] = keys[i];
    if (t >= b) v = val; else if (t > a) { v = mix(keys[i - 1][1], val, (f || INOUT)((t - a) / (b - a))); break; } else break;
  }
  return v;
};
const cam = (n, c) => { n.style.transform = `translate3d(${c.sx ?? 960}px,${c.sy ?? 540}px,${c.z || 0}px) rotateX(${c.rx || 0}deg) rotateY(${c.ry || 0}deg) rotateZ(${c.rz || 0}deg) scale(${c.s ?? 1}) translate(${-c.x}px,${-c.y}px)`; };
const shake = (at0, amp) => { const k = t - at0; return k < 0 || k > 0.5 ? 0 : amp * Math.exp(-k * 11) * Math.cos(k * 62); };

/* ---------- kinetic line: words push each other aside as they arrive ---------- */
class Kin {
  constructor(parent, words, o = {}) {
    this.o = { from: INK, hot: HOT, gap: 0.27, out: 1e9, cy: 540, cx: 960, up: 0, ...o };
    this.box = el(parent, "kin " + (o.cls || "")); this.box.style.position = "absolute"; this.box.style.inset = 0;
    this.w = words.map((q) => { const n = document.createElement("span"); n.textContent = q[0]; this.box.append(n); return { n, at: q[1], gap: q[2], drop: q[3], slot: q[4] }; });
  }
  measure() { this.fs = parseFloat(getComputedStyle(this.box).fontSize); for (const q of this.w) q.size = q.slot || q.n.offsetWidth; }
  draw() {
    const { from, hot, gap, out, cy, cx } = this.o;
    let x = 0; const xs = [];
    this.w.forEach((q, i) => {
      const k = e(q.at - 0.04, q.drop ? 0.4 : 0.5, q.drop ? BACK : OUT);
      if (i) x += (q.gap ?? gap) * this.fs * k;
      xs.push(x); x += q.size * k;
    });
    this.right = cx - x / 2 + x; this.left = cx - x / 2;
    this.w.forEach((q, i) => {
      const a = e(q.at, 0.42), o = e(out + i * 0.025, 0.24, IN), c = e(q.at + 0.12, 0.5, SOFT);
      q.x = cx - x / 2 + xs[i]; q.k = a;
      const y = cy - this.fs / 2 + (q.drop ? -330 * (1 - e(q.at, 0.34, IN)) : 46 * (1 - a)) - 120 * o;
      const s = q.drop ? 1 : mix(1.5, 1, a);
      vis(q.n, (q.drop ? (t >= q.at ? 1 : 0) : clamp(a * 1.6)) * (1 - o));
      q.n.style.transform = `translate(${q.x}px,${y}px) scale(${s})`;
      q.n.style.color = rgb(mixA(hot, from, c));
      const b = (1 - a) * 22 + o * 14; q.n.style.filter = b > 0.3 && !q.drop ? `blur(${b}px)` : "none";
    });
  }
}

/* ---------- 1 · sentence ---------- */
const line = new Kin("#x-line", [["Every", 0.1], ["world", 0.35], ["starts", 0.6], ["with", 0.85], ["a", 1.0], ["sentence.", 1.1]], { cls: "l1" });
const bar = el("#x-line", "a bar");
function sLine() {
  line.draw();
  const z = e(1.52, 0.5, IN), s = Math.exp(z * Math.log(330));
  const bx = line.right + mix(-4, 16, e(0.1, 0.3)), by = 540 - 62;
  const on = t > 1.35 || (t * 2.6) % 1 < 0.62 || t < 0.12 ? 1 : 0;
  bar.style.transform = `translate(${bx}px,${by}px)`; vis(bar, on);
  const n = $("#x-line"), px = bx + 4, py = by + 66;
  n.style.transformOrigin = `${px}px ${py}px`;
  const d = 0.05 * t; n.style.transform = `translate(${(960 - px) * z + (px - 960) * d * (1 - z)}px,${(540 - py) * z}px) scale(${s * (1 + d)})`;
}

/* ---------- 2 · prompt ---------- */
const P = "#x-prompt";
const psky = el(P, "a sky", "", "img"); psky.src = "../assets/sky.jpg";
const prig = el(P, "a rig"); prig.id = "prig";
const hl = el("#prig", "a hl", "What shall we make today?");
const box = el("#prig", "a box"); box.id = "pbox";
const tx = el("#pbox", "a tx"), cr = el("#pbox", "a cr");
const pmax = el("#pbox", "a max", "Max"), btn = el("#pbox", "a btn", I.up);
const dot = el("#prig", "a"); dot.style.borderRadius = "50%";
tx.innerHTML = PROMPT.map((l) => [...l].map((c) => `<span>${c}</span>`).join("")).join("\n");
const chars = [...tx.querySelectorAll("span")];
const n1 = PROMPT[0].length;
const kt = (() => {
  let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const lay = (n, a, b) => { const w = Array.from({ length: n }, () => 0.6 + r()), sum = w.reduce((x, y) => x + y); let c = 0; return w.map((q) => { const v = a + (b - a) * c / sum; c += q; return v; }); };
  return [...lay(n1, 2.2, 3.95), ...lay(chars.length - n1, 4.05, 4.95)];
})();
const SENDT = 5.5, BX = 360, BY = 412, BW = 1200, BH = 246;
let cpos;
const caretAt = (tt) => { let i = -1; while (i + 1 < kt.length && kt[i + 1] <= tt) i++; return cpos[i + 1]; };
function sPrompt() {
  chars.forEach((c, i) => { const g = t - kt[i]; c.style.visibility = g >= 0 ? "visible" : "hidden"; c.style.color = rgb(mixA(HOT, [21, 24, 28], SOFT(clamp((g - 0.12) / 0.3)))); });
  let fx = 0; const N = 24;
  for (let i = 0; i < N; i++) fx += caretAt(t + 0.12 - i * 0.022)[0] / N;
  const pull = e(3.95, 0.75, WHIP), snap = e(1.96, 0.62, OUT);
  const s = Math.exp(mix(mix(Math.log(60), Math.log(5.1), snap), Math.log(1.28), pull)) * (1 + 0.03 * e(4.6, 1.4, LIN));
  const cx = BX + 44 + fx, cy = BY + 38 + 28;
  const c0 = caretAt(t), press = Math.sin(Math.PI * clamp((t - SENDT) / 0.22));
  const near = 1 - snap;
  cam(prig, { x: mix(mix(cx, BX + 44 + c0[0] + 1.5, near), 960, pull), y: mix(mix(cy, cy, near), 520, pull), s, sx: mix(mix(1120, 960, near), 960, pull), rz: -3.2 * (1 - pull) * snap });
  const z = 1 + 0.12 * Math.log(s);
  psky.style.transform = `scale(${z}) translate(${-t * 14 - fx * 0.05 * (1 - pull)}px,${t * 5}px)`;
  psky.style.filter = `blur(${mix(16, 0, pull)}px)`;
  const h = e(4.25, 0.6); vis(hl, h * (1 - e(SENDT, 0.2, SOFT))); hl.style.transform = `translateY(${40 * (1 - h) - 60 * e(SENDT, 0.25, IN)}px)`;
  // collapse the box into the send button
  const m = e(SENDT + 0.14, 0.3, WHIP), bs = 66, gone = t >= SENDT + 0.44;
  const X1 = BX + BW - bs - 22, Y1 = BY + BH - bs - 22;
  Object.assign(box.style, { left: mix(BX, X1, m) + "px", top: mix(BY, Y1, m) + "px", width: mix(BW, bs, m) + "px", height: mix(BH, bs, m) + "px", borderRadius: mix(40, 33, m) + "px",
    transform: `scale(${1 - 0.03 * press})`, boxShadow: `0 ${40 * (1 - m)}px ${90 * (1 - m)}px rgba(18,42,80,.24)`, background: rgb(WHITE) });
  vis(box, gone ? 0 : 1);
  const f = 1 - e(SENDT + 0.08, 0.12, SOFT); vis(tx, f); vis(pmax, f);
  const w = mix(BW, bs, m), hh = mix(BH, bs, m), pad = mix(22, 0, m);
  Object.assign(btn.style, { left: w - bs - pad + "px", top: hh - bs - pad + "px", background: rgb(mixA(mixA([20, 23, 28], HOT, e(SENDT, 0.12, SOFT)), WHITE, e(SENDT + 0.18, 0.2, SOFT))), color: "#fff", transform: `scale(${1 - 0.18 * press})` });
  btn.firstChild.style.opacity = 1 - m;
  Object.assign(pmax.style, { left: w - 190 + "px", top: hh - 76 + "px" });
  cr.style.transform = `translate(${44 + c0[0]}px,${38 + c0[1] + 5}px)`;
  vis(cr, t > 5.0 && (t * 2) % 1 > 0.55 || t > SENDT ? 0 : 1);
  // dot: dips, then flies to centre and becomes the iris
  const j = t - (SENDT + 0.44);
  vis(dot, 0);
  const iris = $("#x-iris");
  if (gone && t < 6.6) {
    const a = e(SENDT + 0.44, 0.22, INOUT), q = e(6.02, 0.5, WHIP);
    const zz = 1.317, x0 = 960 + (X1 + 33 - 960) * zz, y0 = 540 + (Y1 + 33 - 520) * zz;
    const x = mix(x0, 960, a), y = mix(y0, 540, a) - 150 * Math.sin(Math.PI * a), r = 33 * zz * (1 + 0.5 * a) * (1 - 0.35 * Math.sin(Math.PI * clamp((t - 5.98) / 0.14))) + 1150 * q;
    const st = Math.abs(Math.cos(Math.PI * a)) * a * (1 - a) * 1.4;
    iris.style.transform = `translate(${x}px,${y}px) scale(${r / 100 * (1 + st)},${r / 100 * (1 - st * 0.6)})`;
    iris.style.background = "#fff";
    vis(iris, 1 - e(6.42, 0.16, SOFT));
  } else vis(iris, 0);
}

/* ---------- 3 & 6 · editor in space ---------- */
const plan = new Kin("#x-plan", [["It", 7.6], ["plans.", 7.8]], { from: WHITE, cx: 1480, cy: 540 });
const PIECES = [["#stage", 0, 0, -1500, 6.05], ["#chat", -900, 80, 500, 6.15], ["#card", -900, 80, 500, 6.15], ["#outliner", 900, -240, 700, 6.25], ["#props", 1000, 300, 300, 6.33], ["#timeline", 0, 700, 600, 6.42], ["#topbar", 0, -500, 800, 6.5]];
async function sEditor() {
  const late = t > 12;
  const T0 = late ? kf([[16, 16.75], [17.2, 18.75, LIN], [18.2, 19.4, LIN]]) : kf([[6, 7.05], [7.1, 7.35, LIN], [8.5, 9.5, LIN]]);
  await seekEditor(T0 * FPS);
  const spread = late ? 0 : 1;
  for (const [id, x, y, z, at0] of PIECES) {
    const k = spread * (1 - e(at0, 0.95)), rest = late ? 0 : { "#stage": -90, "#chat": 40, "#card": 40, "#outliner": 60, "#props": 30, "#timeline": 20, "#topbar": 0 }[id];
    $(id).style.transform = `translate3d(${x * k}px,${y * k}px,${z * k + rest * (1 - e(8, 1))}px)`;
  }
  const f = $("#film"), glow = $("#x-ed");
  { const q = late ? t - 14 : t - 6; glow.style.backgroundImage = `radial-gradient(circle at ${30 + 12 * q}% 15%,#e6f5ff,transparent 58%),radial-gradient(circle at ${88 - 10 * q}% 92%,#1d7fe6,transparent 62%)`; }
  if (!late) {
    const m = e(7.42, 0.6, WHIP), d = clamp((t - 6) / 2.5);
    cam(f, { x: mix(960, 150, m), y: mix(540, mix(200, 330, e(7.6, 1.0, SOFT)), m), s: mix(mix(0.7, 0.86, e(6, 1.5)), 3.3, m), sx: mix(960, 520, m), sy: 540,
      rx: mix(mix(52, 14, e(6.05, 1.3)), 6, m), ry: mix(mix(-42, -17, e(6.05, 1.4)) + 5 * d, 21 - 6 * d, m), rz: mix(mix(14, 3, e(6.05, 1.4)), -4, m) });
    vis($("#hud"), 1 - e(7.5, 0.25, SOFT)); vis($("#x-plan"), 1); plan.draw();
  } else {
    vis($("#x-plan"), 0);
    const a = e(16, 0.95), p = e(17.25, 0.75, WHIP);
    cam(f, { x: mix(mix(1500, 960, a), 970, p), y: mix(mix(760, 540, a), 486, p), s: mix(mix(1.75, 0.84, a), 1.56, p), rx: mix(mix(20, 9, a), 0, p), ry: mix(mix(-46, 20, a) - 5 * (t - 16.9), 0, p), rz: mix(mix(9, -3, a), 0, p) });
    vis($("#hud"), 1 - e(17.35, 0.3, SOFT));
  }
}

/* ---------- 4 · build ---------- */
const H = "#x-hero", B0 = 8.5;
const SHOTS = [
  { id: "foundation", w: "BASE", bg: PAPER, fg: INK, from: [0, 520, -6], clip: [0, 100] },
  { id: "frame", w: "FRAME", bg: HOT, fg: INK, from: [-900, -160, -12], clip: [100, 0] },
  { id: "walls", w: "WALLS", bg: INK, fg: PAPER, from: [900, -80, 9], clip: [0, -100] },
  { id: "windows", w: "GLASS", bg: [168, 217, 252], fg: INK, from: [0, -760, 5], clip: [-100, 0] },
  { id: "roof", w: "ROOF", bg: PAPER, fg: HOT, from: [120, -900, -10], clip: [0, 100] },
  { id: "chimney", w: "DETAIL", bg: HOT, fg: PAPER, from: [160, -900, 24], clip: [100, 0] },
].map((s, i) => ({ ...s, at: B0 + i * BEAT }));
for (const s of SHOTS) {
  s.bgEl = el(H, "a bg"); s.bgEl.style.background = rgb(s.bg);
  s.wEl = document.createElement("div"); s.wEl.className = "a big"; s.wEl.style.color = rgb(s.fg);
  s.wEl.innerHTML = [...s.w].map((c) => `<b>${c}</b>`).join(""); s.bgEl.append(s.wEl);
}
const xbg = el(H, "a bg"); xbg.style.background = rgb(PAPER);
const hrig = el(H, "a rig"); hrig.id = "hrig";
const hsh = el("#hrig", "a sh");
const ORDER = ["foundation", "walls", "windows", "roof", "frame", "chimney"];
const pic = {};
for (const id of ORDER) {
  const g = el("#hrig", "a"); g.id = "h_" + id; g.style.cssText = "left:0;top:0;width:1920px;height:1080px";
  for (const k of ["wire", "clay"]) { pic[id + k] = el("#h_" + id, "", "", "img"); pic[id + k].src = `layers/${id}_${k}.png`; }
  pic[id] = g;
}
const hcol = el("#hrig", "", "", "img"); hcol.src = "layers/house.png";
const EXPL = { foundation: [0, 170], frame: [-60, 60], walls: [0, -60], windows: [120, -70], roof: [0, -190], chimney: [60, -300] };
const LABELS = [["Roof", "9.4 × 11.8 m", 210, 250], ["Chimney", "stone, 2.3 m", 1440, 130], ["Timber frame", "cedar", 170, 600], ["Foundation", "stone, 0.6 m", 1500, 850]].map((q) => {
  const n = el(H, "a lb", `<b style="font-weight:500">${q[0]}</b>\n<span style="opacity:.6">${q[1]}</span>`); return { n, q };
});
const TILES = [[0.33, 0.42, 0.16], [0.12, 0.5, 0.12], [0.73, 0.42, 0.13], [0.6, 0.2, 0.14], [0.5, 0.86, 0.17], [0.3, 0.6, 0.14], [0.86, 0.6, 0.13], [0.42, 0.7, 0.13], [0.03, 0.1, 0.14], [0.2, 0.76, 0.12]];
const crop = (n, i, w, h) => { const [u, v, s] = TILES[i % TILES.length], W = w / s, HH = W * 9 / 16; Object.assign(n.style, { backgroundImage: "url(layers/final.jpg)", backgroundSize: `${W}px ${HH}px`, backgroundPosition: `${-clamp(u * W, 0, W - w)}px ${-clamp(v * HH, 0, HH - h)}px` }); };
const EX = 11.5, SNAP = 12.5, MAT = 12.62;
const hsky = el(H, "a hsky", "", "img"); hsky.src = "../assets/sky.jpg"; $(H).insertBefore(hsky, hrig);
hrig.style.zIndex = 100;
const RING = 12, TW = 300, TH = 210;
const tiles = Array.from({ length: RING }, (_, i) => { const n = el(H, "tile"); n.style.width = TW + "px"; n.style.height = TH + "px"; crop(n, i, TW, TH); return n; });
/* cards are thrown out of the house on the snap, then keep circling it */
function ringAt(i) {
  const k = t - SNAP, grow = e(SNAP, 0.7, bezier(0.1, 0.9, 0.25, 1)), spin = 2.3 * (1 - Math.exp(-2.4 * k)) + 0.62 * k;
  const a = (i / RING) * Math.PI * 2 + spin, R = 1020 * grow, tilt = mix(0.55, 0.2, e(SNAP, 1.5, INOUT)), roll = -0.1 + 0.05 * Math.sin(k * 1.3);
  const x = Math.cos(a) * R, d = Math.sin(a) * R, y = d * tilt + 34 * Math.sin(i * 2.4 + k * 2), p = 1900 / (1900 - d);
  return { x: 960 + (x * Math.cos(roll) - y * Math.sin(roll)) * p, y: 540 + (x * Math.sin(roll) + y * Math.cos(roll)) * p, p, d, ry: -Math.cos(a) * 52, grow };
}
const MATS = [["Cedar", 14, 0, 0.7, 0.483, 0.057], ["Stone", 14.5, 3, 0.63, 0.205, 0.04], ["Glass", 15, 6, 0.345, 0.275, 0.15], ["Light", 15.5, 9, 0.0, 0.0, 0.3]].map(([w, at0, slot, u, v, sc]) => {
  const n = el(H, "a mcard", `<div class="im"></div><div class="tn"></div><div class="wd">${[...w].map((c) => `<b>${c}</b>`).join("")}</div>`), W0 = 1280 / sc, H0 = W0 * 9 / 16;
  Object.assign(n.firstChild.style, { backgroundImage: "url(../assets/placeholder/03_final.png)", backgroundSize: `${W0}px ${H0}px`, backgroundPosition: `${-u * W0}px ${-v * H0}px` });
  return { n, at: at0, slot };
});
function sCards() {
  tiles.forEach((n, i) => {
    const m = MATS.find((q) => q.slot === i), on = t >= SNAP && !(m && t >= m.at - 0.2); vis(n, on ? 1 : 0); if (!on) return;
    const q = ringAt(i);
    n.style.zIndex = q.d > 0 ? 140 + i : 40 + i;
    n.style.transform = `translate(${q.x - TW / 2}px,${q.y - TH / 2}px) scale(${q.p * mix(0.2, 1, q.grow)}) perspective(900px) rotateY(${q.ry}deg)`;
  });
  MATS.forEach(({ n, at: a0, slot }, j) => {
    const last = j === 3, on = t >= a0 - 0.2 && t < a0 + 0.75; vis(n, on ? 1 : 0); if (!on) return;
    const q = ringAt(slot), k = e(a0 - 0.2, 0.42, bezier(0.5, 0, 0.1, 1)), o = last ? e(15.72, 0.28, IN) : e(a0 + 0.27, 0.4, IN), side = j % 2 ? 1 : -1;
    const x = mix(q.x, 960, k) + (last ? 0 : side * 2300 * o), y = mix(q.y, 540, k) - 90 * Math.sin(Math.PI * k) + (last ? 0 : 160 * o);
    const s = Math.exp(mix(Math.log(TW / 1280 * q.p), Math.log(1), k)) * (1 + 0.06 * (t - a0)) * (1 + (last ? 0.75 : 0.9) * o);
    n.style.zIndex = 200 + j;
    n.style.transform = `translate(${x - 640}px,${y - 360}px) perspective(1800px) scale(${s}) rotateY(${q.ry * (1 - k) + side * 14 * (1 - k) + (last ? 0 : -side * 38 * o)}deg) rotateZ(${side * 9 * Math.sin(Math.PI * k) + (last ? 0 : side * 7 * o)}deg)`;
    n.firstChild.style.transform = `scale(${mix(1.25, 1.02, e(a0 - 0.2, 0.9))})`;
    n.style.borderRadius = 44 * (1 - (last ? o : 0)) + "px";
    [...n.querySelectorAll("b")].forEach((b, i) => { const a = e(a0 - 0.02 + i * 0.025, 0.36), z = last ? e(15.8 + i * 0.008, 0.14, IN) : 0; b.style.transform = `translateY(${(1 - a) * 400 - 420 * z}px)`; });
  });
}
function sHero() {
  for (const s of SHOTS) {
    const w = e(s.at - 0.02, 0.26, OUT), on = t >= s.at - 0.02 && t < s.at + 0.8;
    vis(s.bgEl, on ? 1 : 0); if (!on) continue;
    const [cx, cy] = s.clip, k = 100 * (1 - w);
    s.bgEl.style.clipPath = s === SHOTS[0] ? "none" : `inset(${cy > 0 ? k : 0}% ${cx < 0 ? k : 0}% ${cy < 0 ? k : 0}% ${cx > 0 ? k : 0}%)`;
    s.wEl.style.transform = `translate(0,${s.fit.y - 14 * (t - s.at)}px) scale(${s.fit.s * (1 + 0.09 * (t - s.at))})`;
    [...s.wEl.children].forEach((b, i) => { const a = e(s.at + 0.01 + i * 0.022, 0.3); b.style.transform = `translateY(${(1 - a) * 420}px) rotate(${(1 - a) * (i % 2 ? 16 : -16)}deg)`; });
  }
  vis(xbg, t >= EX ? 1 : 0);
  const mk = e(MAT, 0.85, SOFT);
  const ex = e(EX, 0.6, OUT) * (1 - e(SNAP - 0.2, 0.2, IN)), drift = e(EX, 1, LIN);
  let sy = 0; for (const s of SHOTS) sy += shake(s.at + 0.17, s.id === "chimney" ? 8 : 16); sy += shake(SNAP, 26);
  const zoom = kf([[8.5, 1.5], [9.0, 1.4, LIN], [9.12, 1.28, OUT], [9.5, 1.24, LIN], [9.62, 1.18, OUT], [10, 1.16, LIN], [10.12, 1.12, OUT], [10.5, 1.09, LIN], [10.64, 1.0, OUT], [11.5, 1.04, LIN], [11.9, 0.7, OUT], [12.3, 0.73, LIN], [12.52, 1.0, IN], [12.95, 0.78, OUT], [13.45, 0.8, LIN], [13.6, 0.86, OUT], [14, 0.88, LIN], [16, 0.98, LIN]]);
  cam(hrig, { x: 990, y: kf([[8.5, 700], [10.5, 560], [10.7, 500, OUT], [14, 500]]), sy: 560 + sy, s: zoom, rz: kf([[8.5, -3], [9, -1.5, LIN], [9.1, 2.5, OUT], [9.5, 1.5, LIN], [9.6, -2, OUT], [10, -1, LIN], [10.1, 1.6, OUT], [10.5, 0.8, LIN], [10.6, -1, OUT], [11.5, 0, LIN], [12.3, -2, LIN], [12.5, 0, IN], [12.9, 3, OUT], [14, -2, INOUT], [16, 2, INOUT]]) });
  for (const s of SHOTS) {
    const g = pic[s.id], k = e(s.at, 0.27, bezier(0.3, 0.6, 0.35, 1.06)), [dx, dy] = EXPL[s.id];
    const q = 1 - k, sq = shake(s.at + 0.2, 0.03);
    vis(g, t >= s.at && mk < 1 ? 1 : 0);
    const b = BOXES[s.id]; g.style.transformOrigin = `${(b[0] + b[2]) * 50}% ${b[3] * 100}%`;
    g.style.transform = `translate(${s.from[0] * q + dx * ex}px,${s.from[1] * q + dy * ex * (1 + 0.1 * drift)}px) rotate(${s.from[2] * q}deg) scale(${1 + sq},${1 - sq * 1.6})`;
    vis(pic[s.id + "wire"], 0);
  }
  vis(hsh, 0.42 * e(8.55, 0.3) * (1 - 0.5 * ex) * (1 - e(SNAP, 0.25, SOFT)));
  const m = mix(10, 96, mk);
  vis(hcol, mk > 0 ? 1 : 0); hcol.style.webkitMaskImage = mk < 1 ? `linear-gradient(105deg,#000 ${m - 7}%,transparent ${m}%)` : "none";
  LABELS.forEach(({ n, q }, i) => {
    const a = e(EX + 0.18 + i * 0.05, 0.35), o = 1 - e(SNAP - 0.24, 0.12, SOFT); vis(n, a * o);
    n.style.transform = `translate(${q[2] + (i % 2 ? 60 : -60) * (1 - a)}px,${q[3]}px)`;
  });
  vis(hsky, e(SNAP - 0.03, 0.22, SOFT)); hsky.style.transform = `translate(${-46 * (t - SNAP)}px,${12 * (t - SNAP)}px) scale(${mix(1.35, 1.12, e(SNAP, 0.9))})`;
  sCards();
}

/* ---------- 7 · world and title ---------- */
const WD = "#x-world";
const wp = el(WD, "a pic", "", "img"); wp.src = MODEL.type === "image" ? "../" + MODEL.src : "../assets/placeholder/03_final.png";
const veil = el(WD, "a veil"), warm = el(WD, "a warm");
const w3 = el(WD, "a w3"); w3.style.inset = 0; w3.id = "w3";
const VERBS = [[["Write", 17.95], ["it.", 18.03]], [["Build", 18.45], ["it.", 18.53]], [["Step", 18.95], ["inside.", 19.05]]].map((v, i) => new Kin("#w3", v, { from: [253, 250, 244], hot: ICE, out: i === 2 ? 19.42 : 1e9 }));
const WIN = [0.398, 0.555];
const IN_AT = 19.45, TITLE0 = 20.5;
const [tA, tB] = TITLE;
const morph = tA === "From words to worlds.";
const ttl = new Kin(WD, morph ? [["From", 20.5], ["words", 20.75], ["to", 21.0], ["wor", 21.25], ["l", 22.0, 0, 1], ["ds.", 21.25, 0]] : tA.split(" ").map((w, i) => [w, 20.5 + i * 0.25]), { cls: "ttl", from: [253, 250, 244], hot: ICE, cy: 500 });
const sub = el(WD, "a sub", tB);
function sWorld() {
  const u = WIN[0] * 1920, v = WIN[1] * 1080;
  let c;
  if (t < 18.5) c = { x: 960, y: 560, s: mix(1.42, 1.2, e(18, 0.45)) + 0.03 * (t - 18), rz: 0 };
  else if (t < 19) c = { x: 1130, y: 400, s: mix(2.1, 1.78, e(18.5, 0.45)), rz: mix(-5, -2.5, e(18.5, 0.5)) };
  else if (t < 20.02) { const k = e(IN_AT, 0.56, IN); c = { x: u, y: v, s: mix(2.0, 1.75, e(19, 0.42)) * Math.exp(k * Math.log(9)), rz: mix(4, 1.5, e(19, 0.45)) - 8 * k }; }
  else { const k = e(20.0, 1.5, bezier(0.12, 0.9, 0.2, 1)); c = { x: mix(u, 960, k), y: mix(v, 540, k), s: Math.exp(mix(Math.log(13), Math.log(1.03), k)) * (1 + 0.012 * (t - 20)), rz: 6 * (1 - k) }; }
  cam(wp, c);
  const w = t < 20.0 ? e(19.72, 0.28, SOFT) : 1 - e(20.0, 0.6, SOFT); vis(warm, w);
  vis(veil, t < 20 ? 0.22 : 0.62 * e(20.1, 0.8, SOFT));
  VERBS.forEach((k, i) => { const a = 18 + i * 0.5, on = t >= a && t < (i === 2 ? 19.9 : a + 0.5); k.box.style.display = on ? "block" : "none"; if (on) k.draw(); });
  ttl.box.style.display = t >= 20.4 ? "block" : "none"; if (t >= 20.4) {
    ttl.draw();
    const hit = 22.32; ttl.box.style.transform = `translateY(${shake(hit, 12)}px)`;
    if (morph) { const l = ttl.w[4]; l.n.style.color = "#5cbcff"; }
  }
  const a = e(22.5, 0.7); vis(sub, a); sub.style.transform = `translateY(${640 + 30 * (1 - a)}px)`; sub.style.letterSpacing = mix(0.12, -0.01, a) + "em"; sub.style.filter = a < 1 ? `blur(${12 * (1 - a)}px)` : "none";
}

/* ---------- cut list ---------- */
const CUTS = [["#x-line", 0, 2.0, sLine], ["#x-prompt", 2.0, 6.58, sPrompt], ["#x-ed", 6.08, 8.5, sEditor], ["#x-hero", 8.5, 16, sHero], ["#x-ed", 16, 18, sEditor], ["#x-world", 18, LEN + 1, sWorld]];
window.EVENTS = { duration: LEN, keys: kt, spaces: chars.map((c) => c.textContent === " "), words: [0.1, 0.35, 0.6, 0.85, 1.0, 1.1], send: SENDT, hits: SHOTS.map((s) => s.at + 0.16), explode: EX, snap: SNAP, mats: [14, 14.5, 15, 15.5], verbs: [18, 18.5, 19], title: [20.5, 20.75, 21, 21.25], drop: 22.32 };
/* sub-frame samples per frame: fast moves get more motion-blur samples */
const FAST = [[1.5, 2.65], [3.9, 4.75], [5.5, 8.05], [8.45, 11.95], [12.2, 18.05], [19.4, 20.7]];
const WHIPS = [[1.7, 2.1], [4.08, 4.5], [7.5, 7.95], [12.45, 12.75], [17.4, 17.85], [19.75, 20.2]];
window.samples = (f) => { const s = f / FPS; if (WHIPS.some(([a, b]) => s >= a && s <= b)) return 28; return FAST.some(([a, b]) => s >= a && s <= b) ? 12 : s > 23.4 && s < 24.3 ? 1 : 5; };
window.seek = async (frame) => {
  t = frame / FPS;
  const act = CUTS.filter((c) => t >= c[1] - 1e-6 && t < c[2] - 1e-6), ids = act.map((c) => c[0]);
  for (const id of new Set(CUTS.map((c) => c[0]))) $(id).style.display = ids.includes(id) ? "block" : "none";
  $("#x-prompt").style.zIndex = 2; $("#x-iris").style.zIndex = 4; $("#x-fade").style.zIndex = 9;
  if (ids.length > 1) {
    const q = e(6.02, 0.5, WHIP); $("#x-ed").style.zIndex = 5;
    const r = Math.max(0, 1150 * q * 0.93 - 30); $("#x-ed").style.clipPath = `circle(${r}px at 960px 540px)`;
  } else $("#x-ed").style.clipPath = "none";
  if (!ids.includes("#x-prompt")) vis($("#x-iris"), 0);
  for (const c of act) await c[3]();
  vis($("#x-fade"), e(LEN - 0.55, 0.45, SOFT));
};
window.ready = (async () => {
  await editorReady;
  await Promise.all(["500 90px Manrope", "800 90px Manrope", "400 90px Manrope", "300 90px Manrope", "400 20px Inter", "400 20px Mono"].map((f) => document.fonts.load(f)));
  await Promise.all([...document.images].filter((i) => i.getAttribute("src")).map((i) => i.decode()));
  for (const c of CUTS) $(c[0]).style.display = "block";
  for (const k of [line, plan, ttl, ...VERBS]) k.measure();
  for (const s of SHOTS) { const w = [...s.wEl.children].reduce((a, b) => a + b.offsetWidth, 0); s.fit = { s: Math.min(1.7, 1640 / w), y: 0 }; s.fit.y = 330 - 260; s.wEl.style.transformOrigin = "50% 50%"; }
  cpos = [[0, 0], ...chars.map((c, i) => i + 1 < n1 || i >= n1 ? [c.offsetLeft + c.offsetWidth, c.offsetTop] : [c.offsetLeft + c.offsetWidth, c.offsetTop])];
  await seek(0);
})();
if (new URLSearchParams(location.search).has("play")) {
  const o = $("#out"); o.style.transformOrigin = "0 0"; o.style.transform = `scale(${Math.min(innerWidth / 1920, innerHeight / 1080)})`;
  ready.then(() => { const t0 = performance.now(); const tick = async () => { await seek(((performance.now() - t0) / 1000 % LEN) * FPS); requestAnimationFrame(tick); }; tick(); });
}
