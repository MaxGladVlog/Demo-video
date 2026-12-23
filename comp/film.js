"use strict";
const FPS = 60, DURATION = 24;
const $ = (s) => document.querySelector(s);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const mixA = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const rgb = (c, a = 1) => `rgba(${c.map(Math.round).join(",")},${a})`;

function bezier(x1, y1, x2, y2) {
  const c = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0, hi = 1;
    for (let i = 0; i < 30; i++) {
      const m = (lo + hi) / 2;
      if (c(x1, x2, m) < x) lo = m; else hi = m;
    }
    return c(y1, y2, (lo + hi) / 2);
  };
}
const OUT = bezier(0.16, 1, 0.3, 1), INOUT = bezier(0.66, 0, 0.16, 1), SOFT = bezier(0.4, 0, 0.2, 1);
let T = 0;
const at = (start, dur, ease = OUT) => ease(clamp((T - start) / dur));

/* ---------- timing ---------- */
const TYPE_START = 1.75;
const text = PROMPT.join("\n");
const keys = (() => {
  let seed = 7, t = TYPE_START;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return [...text].map((ch, i) => {
    const prev = text[i - 1];
    if (i) t += 0.021 + rnd() * 0.024 + (prev === "," ? 0.13 : prev === " " ? 0.012 : 0);
    return t;
  });
})();
const SEND = Math.max(5.35, keys[keys.length - 1] + 0.45);
const MORPH = SEND + 0.22;
const BUILD = [
  { id: "foundation", at: 8.6, name: "Foundation", step: 1, loc: [0, 0, 0.3], dim: [8.4, 10.6, 0.6] },
  { id: "frame", at: 9.75, name: "Timber frame", step: 2, loc: [0, -4.1, 1.9], dim: [8.9, 2.4, 2.8] },
  { id: "walls", at: 10.9, name: "Walls", step: 3, loc: [0, 0.9, 2.1], dim: [7.6, 8.2, 5.4] },
  { id: "windows", at: 12.05, name: "Windows and door", step: 4, loc: [0, -3.2, 2], dim: [6.9, 0.1, 4.6] },
  { id: "roof", at: 13.2, name: "Roof", step: 5, loc: [0, 0.2, 4.4], dim: [9.4, 11.8, 3.5] },
  { id: "chimney", at: 13.95, name: "Chimney", step: 5, loc: [2.1, 1.8, 5.6], dim: [0.9, 0.9, 2.3] },
];
const MATERIAL = 15.0, WORLD = 16.7, READY = 18.5, FULL = 20.0, TITLE_AT = 21.2;
const STEPS = [
  ["Prepare the scene", 7.3, 8.5], ["Foundation and deck", 8.6, 9.65], ["Timber frame", 9.75, 10.8],
  ["Walls", 10.9, 11.95], ["Windows and door", 12.05, 13.1], ["Roof and chimney", 13.2, 14.8],
  ["Materials", MATERIAL, 16.6], ["Forest and lighting", WORLD, 18.3],
];
window.EVENTS = { keys, spaces: [...text].map((c) => c === " "), send: SEND, morph: MORPH, build: BUILD.map((b) => b.at),
  done: STEPS.map((s) => s[2]), material: MATERIAL, world: WORLD, ready: READY, full: FULL, title: TITLE_AT, duration: DURATION };

/* ---------- static markup ---------- */
const icon = (d, s = "") => `<svg class="i" viewBox="0 0 16 16" style="${s}">${d}</svg>`;
const I = {
  plus: icon('<path d="M8 3v10M3 8h10"/>'), up: icon('<path d="M8 13V3.2M3.8 7.2 8 3l4.2 4.2"/>', "stroke-width:1.7"),
  mic: icon('<rect x="6" y="1.8" width="4" height="7.4" rx="2"/><path d="M3.6 7.6a4.4 4.4 0 0 0 8.8 0M8 12v2.3"/>'),
  search: icon('<circle cx="7" cy="7" r="4.4"/><path d="m10.4 10.4 3.4 3.4"/>'),
  pen: icon('<path d="M13.6 8.6v3.6a1.8 1.8 0 0 1-1.8 1.8H4a1.8 1.8 0 0 1-1.8-1.8V4.4A1.8 1.8 0 0 1 4 2.6h3.6"/><path d="M12.3 1.9a1.3 1.3 0 0 1 1.9 1.9L8.6 9.4l-2.4.5.5-2.4z"/>'),
  select: icon('<path d="M4 2.4 12.4 8 8.6 8.9 6.7 12.6z"/>'), orbit: icon('<circle cx="8" cy="8" r="5.4"/><path d="M8 5v6M5 8h6"/>'),
  move: icon('<path d="M8 2v12M2 8h12M6.4 3.6 8 2l1.6 1.6M6.4 12.4 8 14l1.6-1.6M3.6 6.4 2 8l1.6 1.6M12.4 6.4 14 8l-1.6 1.6"/>'),
  rotate: icon('<path d="M13.2 8a5.2 5.2 0 1 1-1.6-3.7M12 1.8v2.8H9.2"/>'),
  scale: icon('<rect x="2.5" y="8" width="5.5" height="5.5"/><path d="M9 7l4.5-4.5M10 2.5h3.5V6"/>'),
  extrude: icon('<path d="M3 9.5h10v4H3zM8 7.5v-5M6 4.4l2-2 2 2"/>'), inset: icon('<rect x="2.5" y="2.5" width="11" height="11"/><rect x="5.5" y="5.5" width="5" height="5"/>'),
  bevel: icon('<path d="M2.5 13.5v-7l4-4h7v11z"/>'), loop: icon('<rect x="2.5" y="2.5" width="11" height="11"/><path d="M8 2.5v11"/>'),
  knife: icon('<path d="m2.5 13.5 9-11 2 2-8 7z"/>'), measure: icon('<path d="m2 11 9-9 3 3-9 9zM5 8l1.4 1.4M7.6 5.4 9 6.8"/>'),
  eye: icon('<path d="M1.6 8S4 3.9 8 3.9 14.4 8 14.4 8 12 12.1 8 12.1 1.6 8 1.6 8z"/><circle cx="8" cy="8" r="1.7"/>'),
  mesh: icon('<path d="M8 2.4 13.4 12.6H2.6z"/>', "color:#7cc7ff"), box: icon('<rect x="3" y="3.4" width="10" height="9.4" rx="1.4"/><path d="M3 6.4h10"/>'),
  sun: icon('<circle cx="8" cy="8" r="2.6"/><path d="M8 1.6v1.6M8 12.8v1.6M1.6 8h1.6M12.8 8h1.6M3.5 3.5l1.1 1.1M11.4 11.4l1.1 1.1M12.5 3.5l-1.1 1.1M4.6 11.4l-1.1 1.1"/>', "color:#dcc074"),
  cam: icon('<rect x="2" y="5" width="8" height="6.4" rx="1"/><path d="m10 7.6 4-2v5.2l-4-2z"/>', "color:#8fb7a0"),
  tree: icon('<path d="M8 1.8 12 7h-2l3 4.2H3L6 7H4zM8 11.2v3"/>', "color:#8fb37d"), down: icon('<path d="m5 6.5 3 3 3-3"/>'),
  wire: icon('<circle cx="8" cy="8" r="5.2"/><ellipse cx="8" cy="8" rx="2.2" ry="5.2"/><path d="M2.8 8h10.4"/>'),
  solid: icon('<circle cx="8" cy="8" r="5.2" fill="currentColor"/>'), matp: icon('<circle cx="8" cy="8" r="5.2"/><path d="M8 2.8a5.2 5.2 0 0 1 0 10.4z" fill="currentColor"/>'),
  rend: icon('<circle cx="8" cy="8" r="5.2"/><circle cx="6.4" cy="6.4" r="1.4" fill="currentColor"/>'),
  cog: icon('<circle cx="8" cy="8" r="2"/><circle cx="8" cy="8" r="5.2"/>'), obj: icon('<rect x="3.2" y="3.2" width="9.6" height="9.6" rx="1"/>'),
  prev: icon('<path d="M12 3.6 6 8l6 4.4zM4 3.6v8.8"/>'), back: icon('<path d="M11.6 3.6 5 8l6.6 4.4z"/>'), play: icon('<path d="M4.6 3.2 12 8l-7.4 4.8z"/>'),
  next: icon('<path d="M4 3.6 10 8l-6 4.4zM12 3.6v8.8"/>'), dots: icon('<path d="M3.6 8h.01M8 8h.01M12.4 8h.01"/>', "stroke-width:2.2"),
};

$("#topbar").innerHTML = `<div class="menu"><span style="color:#fff;font-weight:500">File</span><span>Edit</span><span>Render</span><span>Window</span><span>Help</span></div>
<div class="tabs"><span class="on">Layout</span><span>Modeling</span><span>UV</span><span>Shading</span><span>Animation</span><span>Rendering</span></div>
<div class="end">Untitled scene</div>`;

$("#chat").innerHTML = `<div class="head">Assistant<span class="r">${I.dots}</span></div>
<div id="bubble">${PROMPT.join(" ")}</div>
<div id="reply">I'll build it step by step in this scene.</div>
<div id="steps">${STEPS.map((s) => `<div class="step"><svg class="mark" viewBox="0 0 18 18" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6"><circle cx="9" cy="9" r="7"/><path d="m5.8 9.3 2.2 2.2 4.3-4.8" pathLength="1" stroke-dasharray="1 2"/></svg><span>${s[0]}</span></div>`).join("")}</div>
<div id="done">The cabin is ready.<br><span class="dim">Every object in the scene stays editable.</span></div>`;

const ROWS = [
  ["Scene collection", I.box, 0, 0], ["Camera", I.cam, 1, 0], ["Sun", I.sun, 1, 0], ["Cabin", I.box, 1, BUILD[0].at],
  ...BUILD.map((b) => [b.name, I.mesh, 2, b.at + 0.12, b.id]),
  ["Environment", I.box, 1, WORLD], ["Forest", I.tree, 2, WORLD + 0.35], ["Rocks and ferns", I.tree, 2, WORLD + 0.7],
];
$("#outliner").innerHTML = `<div class="head">Outliner<span class="r">${I.search}</span></div>` + ROWS.map((r, i) =>
  `<div class="ln" style="top:${44 + i * 26}px;padding-left:${12 + r[2] * 20}px">${r[1]}<span>${r[0]}</span><span class="eye">${I.eye}</span></div>`).join("");

const fld = (id, l, axis) => `<div class="fld"><label>${l}</label><div class="v num" id="${id}"><i></i>${axis ? `<em>${axis}</em>` : ""}<b></b></div></div>`;
$("#props").innerHTML = `<div class="head">Properties</div>
<div class="rail">${[I.cog, I.cam, I.sun, I.obj, I.bevel, I.matp].map((x) => `<span>${x.replace(/color:[^"]*/, "")}</span>`).join("")}</div>
<div class="pg" id="pobj"><h4>${I.obj}<span id="oname"></span></h4>
${["X", "Y", "Z"].map((a, i) => fld("l" + i, i ? "" : "Location", a)).join("")}<div class="sep"></div>
${["X", "Y", "Z"].map((a, i) => fld("r" + i, i ? "" : "Rotation", a)).join("")}<div class="sep"></div>
${["X", "Y", "Z"].map((a, i) => fld("d" + i, i ? "" : "Dimensions", a)).join("")}<div class="sep"></div>
${fld("coll", "Collection")}${fld("disp", "Display")}</div>
<div class="pg" id="pmat"><canvas id="ball" width="504" height="304"></canvas><h4>${I.matp}Cedar timber</h4>
${fld("m0", "Base color")}${fld("m1", "Roughness")}${fld("m2", "Specular")}${fld("m3", "Grain scale")}${fld("m4", "Bump")}${fld("m5", "Variation")}
<div class="sep"></div><h4>${I.sun.replace(/color:[^"]*/, "")}Sunlight</h4>${fld("m6", "Strength")}${fld("m7", "Temperature")}</div>`;

$("#timeline").innerHTML = `<div class="head">Timeline<span class="r num" id="frame"></span></div><div class="transport">${I.prev}${I.back}${I.play}${I.next}</div><canvas width="2504" height="204"></canvas>`;

$("#hud").innerHTML = `<div class="vh"><span class="mode">Object mode ${I.down}</span><span>View</span><span>Select</span><span>Add</span><span>Object</span>
<div class="shading">${[I.wire, I.solid, I.matp, I.rend].map((x) => `<span>${x}</span>`).join("")}</div></div>
<div class="tools">${[I.select, I.orbit, I.move, I.rotate, I.scale, I.extrude, I.inset, I.bevel, I.loop, I.knife, I.measure].map((x, i) => `<span class="${i === 2 ? "on" : ""}">${x}</span>`).join("")}</div>
<div class="info">User perspective<br><span id="active"></span></div>
<svg id="nav" width="110" height="110" style="right:16px;top:52px" viewBox="-55 -55 110 110"></svg>
<svg id="gizmo" width="1252" height="892" style="left:0;top:0"></svg>
<div class="status"><svg id="spin" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke-width="1.8" stroke-linecap="round"><circle cx="8" cy="8" r="6" stroke="#4a4a4f"/><path d="M8 2a6 6 0 0 1 6 6" stroke="#5cbcff"/></svg><span id="stext"></span></div>`;

const HIST = ["A reading chair in soft\nmorning light", "Concrete pavilion by a lake", "Brass desk lamp", "Low-rise courtyard house\nwith a garden", "Ceramic vase set", "Mountain road\nat dusk", "Mountain road\nat noon"];
let hy = 268;
$("#intro").innerHTML = `<div class="round" style="left:32px;top:22px;width:42px;height:42px;font:500 16px Inter">CO</div>
<div class="round" style="left:1847px;top:18px;width:50px;height:50px">${I.pen.replace('style=""', 'style="width:23px;height:23px"')}</div>
<div class="hist row" style="top:207px;font-size:19px;gap:14px">${I.search.replace('style=""', 'style="width:19px;height:19px"')}Search</div>
<div id="headline">What shall we make today?</div>` +
  HIST.map((h, i) => {
    const y = hy, n = h.split("\n").length;
    hy += n * 30 + 30 + (i > 4 ? 6 : 0);
    const k = Math.max(0, i - 4);
    return `<div class="hist" style="top:${y}px;opacity:${[1, 0.72, 0.36][k]};transform:translateX(${[0, -5, -17][k]}px) rotate(${[0, -0.8, -2][k]}deg)">${h}</div>`;
  }).join("");

$("#card").innerHTML = `<div id="ph"></div><div id="text"></div><div id="plus" class="round">${I.plus}</div>
<div id="max" class="max">Max</div><div id="mic">${I.mic}</div><div id="send" class="round"><span id="arrow">${I.up}</span><span id="stop" style="position:absolute;width:10px;height:10px;border-radius:2px;background:currentColor"></span></div>`;
$("#title").innerHTML = `<h1>${TITLE[0]}</h1><p>${TITLE[1]}</p>`;

const LAYER = "layers/";
const useStaged = MODEL.type === "placeholder";
if (useStaged) {
  $("#parts").innerHTML = ["foundation", "walls", "windows", "roof", "frame", "chimney"].map((id) =>
    ["clay", "wire", "sel"].map((k) => `<img id="${id}_${k}" src="${LAYER}${id}_${k}.png">`).join("")).join("");
  $("#house").src = LAYER + "house.png";
  $("#world").src = LAYER + "final.jpg";
} else if (MODEL.type === "image") {
  $("#world").src = "../" + MODEL.src;
}
for (const id of ["house", "world", "media"]) $("#" + id).style.objectFit = "cover";
const REVEAL_WORLD = useStaged ? WORLD : MATERIAL;

/* ---------- viewport grid, solved from the placeholder image's vanishing points ---------- */
const gridC = $("#grid");
gridC.width = 3168; gridC.height = 1782;
function camera() {
  const k = at(6.4, 2.6, INOUT);
  const h = mix(11, 2.2, k), D = 26;
  return { h, D, yaw: mix(-0.24, 0, k), pitch: mix(Math.atan(11 / 26), 0, k), cy: mix(441, 518, k), f: 1659 };
}
function drawGrid(cam, alpha) {
  const g = gridC.getContext("2d"), s = gridC.width / 1568;
  g.clearRect(0, 0, gridC.width, gridC.height);
  if (alpha <= 0) return;
  const A = 33.9 * Math.PI / 180 + cam.yaw, c = Math.cos(A), sn = Math.sin(A);
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const proj = (u, v) => {
    const X = u * sn - v * c, Y = cam.D + u * c + v * sn;
    const z = Y * cp + cam.h * sp, y = cam.h * cp - Y * sp;
    return [X, y, z];
  };
  const NEAR = 1.5, N = 60;
  const seg = (p, q, col, w) => {
    if (p[2] < NEAR && q[2] < NEAR) return;
    if (p[2] < NEAR || q[2] < NEAR) {
      const t = (NEAR - p[2]) / (q[2] - p[2]), m = p.map((v, i) => mix(v, q[i], t));
      if (p[2] < NEAR) p = m; else q = m;
    }
    const fade = clamp(1.12 - ((p[2] + q[2]) / 2) / 72) ** 1.5 * alpha;
    if (fade < 0.01) return;
    g.strokeStyle = rgb(col, fade); g.lineWidth = w * s;
    g.beginPath();
    for (const [i, r] of [p, q].entries()) g[i ? "lineTo" : "moveTo"]((784 + cam.f * r[0] / r[2]) * s, (cam.cy + cam.f * r[1] / r[2]) * s);
    g.stroke();
  };
  for (let i = -N; i <= N; i++) for (let j = -N; j < N; j += 4) {
    const major = i % 10 === 0;
    const w = major ? 0.8 : 0.55, col = major ? [128, 128, 133] : [92, 92, 96];
    seg(proj(i, j), proj(i, j + 4), i ? col : [104, 142, 62], i ? w : 1);
    seg(proj(j, i), proj(j + 4, i), i ? col : [172, 66, 74], i ? w : 1);
  }
}
function drawNav(cam) {
  const A = 33.9 * Math.PI / 180 + cam.yaw, p = cam.pitch + 0.16;
  const ax = [["X", [Math.sin(A), Math.cos(A), 0], "#d8545f"], ["Y", [-Math.cos(A), Math.sin(A), 0], "#83ab4c"], ["Z", [0, 0, 1], "#5389cf"]];
  const pts = [];
  for (const [n, v, col] of ax) for (const s of [1, -1]) {
    const [x, y, z] = v.map((q) => q * s);
    pts.push({ n: s > 0 ? n : "", x: x * 36, y: -(z * Math.cos(p) + y * Math.sin(p)) * 36, d: y * Math.cos(p) - z * Math.sin(p), col, s });
  }
  pts.sort((a, b) => b.d - a.d);
  $("#nav").innerHTML = pts.map((q) => (q.s > 0 ? `<line x2="${q.x}" y2="${q.y}" stroke="${q.col}" stroke-width="2"/>` : "") +
    `<circle cx="${q.x}" cy="${q.y}" r="${q.s > 0 ? 9.5 : 7}" fill="${q.s > 0 ? q.col : "#2b2b2d"}" stroke="${q.col}" stroke-width="1.4"/>` +
    (q.n ? `<text x="${q.x}" y="${q.y + 4}" text-anchor="middle" font-size="11" font-weight="600" fill="#141415">${q.n}</text>` : "")).join("");
}

/* ---------- material sphere ---------- */
const ball = $("#ball").getContext("2d");
const woodSrc = new Image();
woodSrc.src = LAYER + "final.jpg";
function drawBall(k, rough) {
  const W = 504, H = 304, r = 122, cx = W / 2, cy = H / 2;
  ball.fillStyle = "#19191b"; ball.fillRect(0, 0, W, H);
  ball.save(); ball.beginPath(); ball.arc(cx, cy, r, 0, 7); ball.clip();
  ball.fillStyle = "#a9a8a6"; ball.fillRect(cx - r, cy - r, 2 * r, 2 * r);
  ball.globalAlpha = k;
  const n = 61;
  for (let i = 0; i < n; i++) {
    const u0 = -1 + (2 * i) / n, u1 = -1 + (2 * (i + 1)) / n;
    const a0 = Math.asin(u0) / Math.PI + 0.5, a1 = Math.asin(u1) / Math.PI + 0.5;
    ball.drawImage(woodSrc, woodSrc.width * (0.7185 + 0.042 * a0), woodSrc.height * 0.5, woodSrc.width * 0.042 * (a1 - a0) + 1, woodSrc.height * 0.145, cx + u0 * r, cy - r, (u1 - u0) * r + 1, 2 * r);
  }
  ball.globalAlpha = 1;
  let g = ball.createRadialGradient(cx - 44, cy - 52, 10, cx, cy, r * 1.08);
  g.addColorStop(0, "rgba(255,246,230,.26)"); g.addColorStop(0.45, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.78)");
  ball.fillStyle = g; ball.fillRect(0, 0, W, H);
  const hr = mix(26, 74, rough);
  g = ball.createRadialGradient(cx - 44, cy - 54, 0, cx - 44, cy - 54, hr);
  g.addColorStop(0, `rgba(255,250,240,${mix(0.75, 0.16, rough)})`); g.addColorStop(1, "rgba(255,250,240,0)");
  ball.fillStyle = g; ball.fillRect(0, 0, W, H);
  ball.restore();
}

/* ---------- per-frame drawing ---------- */
const op = (s, v) => { const e = typeof s === "string" ? $(s) : s; e.style.opacity = v; e.style.visibility = v <= 0.001 ? "hidden" : "visible"; };
const FULLR = [0, 0, 1920, 1080], VIEW = [344, 40, 1252, 892];
const CARD0 = [589, 424, 742, 112], CARD1 = [16, 968, 312, 96];
let stageRect;

function drawIntro() {
  const e = at(0.25, 1.7), leave = at(MORPH - 0.1, 0.7, SOFT);
  op("#intro", 1);
  [...$("#intro").children].forEach((el, i) => {
    if (el.dataset.o === undefined) { el.dataset.o = el.style.opacity || 1; el.dataset.t = el.style.transform || ""; }
    const isHead = el.id === "headline", d = isHead ? 0.35 : 0.5 + i * 0.045;
    const a = at(d, 1.2), y = mix(18, 0, a) - 14 * leave;
    op(el, el.dataset.o * a * (1 - leave));
    el.style.transform = `translateY(${y}px) ${el.dataset.t}`;
    el.style.filter = a < 1 || leave > 0 ? `blur(${mix(9, 0, a) + leave * 7}px)` : "none";
  });
  const push = mix(1.035, 1, e) + 0.012 * clamp((T - 1.5) / 4);
  $("#intro").style.transform = `scale(${push})`;
  return push;
}

function drawStage() {
  const m = at(MORPH, 1.45, INOUT), full = at(FULL, 1.5, INOUT);
  stageRect = mixA(mixA(FULLR, VIEW, m), FULLR, full);
  const [x, y, w, h] = stageRect, st = $("#stage").style;
  Object.assign(st, { left: x + "px", top: y + "px", width: w + "px", height: h + "px", borderRadius: 6 * m * (1 - full) + "px" });
  st.zIndex = full > 0 ? 5 : 0;
  op("#sky", 1 - at(MORPH + 0.15, 1.0, SOFT));
  $("#sky").style.transform = `scale(${1.05 + 0.02 * clamp(T / 7) - 0.03 * m})`;

  const sw = Math.max(w, h * 16 / 9), sh = sw * 9 / 16;
  const push = 1 + 0.035 * SOFT(clamp((T - 8.6) / 11.4)) + 0.05 * bezier(0.3, 0, 0.6, 1)(clamp((T - FULL) / 5));
  Object.assign($("#space").style, { left: (w - sw) / 2 + "px", top: (h - sh) / 2 + "px", width: sw + "px", height: sh + "px",
    transform: `scale(${push})`, transformOrigin: "50% 58%" });
  return { sw, sh, push, full, m };
}

const maskUp = (el, box, k) => {
  const soft = 5, top = box[1] * 100, bot = box[3] * 100;
  const edge = mix(bot + 1, top - soft - 1, k);
  el.style.webkitMaskImage = `linear-gradient(to bottom, transparent ${edge}%, #000 ${edge + soft}%)`;
};
function drawModel() {
  let current = null;
  if (useStaged) {
    const covered = at(WORLD + 0.2, 1.7, SOFT) >= 1;
    for (const b of BUILD) {
      const box = BOXES[b.id], wire = at(b.at, 0.6, SOFT), clay = at(b.at + 0.42, 0.6, SOFT);
      const gone = at(MATERIAL + 0.1, 0.4, SOFT);
      const lead = at(b.at + 0.85, 0.5, SOFT);
      const w = $(`#${b.id}_wire`), c = $(`#${b.id}_clay`), s = $(`#${b.id}_sel`);
      op(w, wire > 0 && !covered ? mix(1, 0.1, lead) * (1 - gone) : 0); maskUp(w, box, wire); maskUp(s, box, wire);
      op(c, clay > 0 && !covered ? 1 : 0); maskUp(c, box, clay);
      const nxt = BUILD[BUILD.indexOf(b) + 1], end = nxt ? nxt.at : 14.85;
      op(s, at(b.at + 0.05, 0.25, SOFT) * (1 - at(end - 0.12, 0.22, SOFT)));
      if (T >= b.at && T < end) current = b;
    }
    const mk = at(MATERIAL + 0.15, 1.5, SOFT), hs = $("#house"), e = mix(12, 92, mk);
    op(hs, mk > 0 && !covered ? 1 : 0);
    hs.style.webkitMaskImage = `linear-gradient(100deg, #000 ${e - 9}%, transparent ${e}%)`;
  } else {
    current = BUILD.filter((b) => T >= b.at && T < 14.85).pop() || null;
  }
  const wk = at(REVEAL_WORLD + 0.2, 1.7, SOFT), wo = $("#world"), r = mix(0, 125, wk);
  op(wo, MODEL.type !== "video" && wk > 0 ? 1 : 0);
  wo.style.webkitMaskImage = wk < 1 ? `radial-gradient(ellipse 62% 78% at 52% 62%, #000 ${r - 26}%, transparent ${r}%)` : "none";
  return current;
}

function drawGizmo(cur, s) {
  const g = $("#gizmo");
  if (!cur || s.full > 0 || !useStaged) { g.innerHTML = ""; return; }
  const b = BOXES[cur.id];
  const px = (u, c, size) => (u - c) * size * s.push + c * size;
  const X = px((b[0] + b[2]) / 2, 0.5, s.sw) + (VIEW[2] - s.sw) / 2, Y = px((b[1] + b[3]) / 2, 0.58, s.sh);
  const a = at(cur.at + 0.12, 0.35), n = BUILD[BUILD.indexOf(cur) + 1], out = at((n ? n.at : 14.85) - 0.2, 0.2, SOFT);
  const L = 74 * a, ax = [["#e0525e", 0.96, -0.17], ["#86b04c", -0.9, -0.12], ["#5089d6", 0, -1]];
  g.style.opacity = a * (1 - out);
  g.innerHTML = ax.map(([c, x, y]) => {
    const ex = X + x * L, ey = Y + y * L, n = Math.hypot(x, y), ux = x / n, uy = y / n;
    return `<line x1="${X}" y1="${Y}" x2="${ex}" y2="${ey}" stroke="${c}" stroke-width="2.4"/>
    <path d="M${ex + ux * 14} ${ey + uy * 14}L${ex - uy * 5.5} ${ey + ux * 5.5}L${ex + uy * 5.5} ${ey - ux * 5.5}z" fill="${c}"/>`;
  }).join("") + `<circle cx="${X}" cy="${Y}" r="5" fill="#f6f6f7" stroke="#f0923e" stroke-width="2"/>`;
}

function drawCard(introPush) {
  const m = at(MORPH, 1.35, INOUT), el = $("#card");
  const typed = keys.filter((k) => k <= T).length, line2 = at(keys[PROMPT[0].length], 0.45);
  const ent = at(0.55, 1.4);
  const from = [...CARD0];
  from[3] += 27 * line2 * (1 - at(MORPH - 0.05, 0.4, SOFT));
  const [x, y, w, h] = mixA(from, CARD1, m);
  const press = Math.sin(Math.PI * clamp((T - SEND + 0.08) / 0.3));
  Object.assign(el.style, { left: x + "px", top: y + "px", width: w + "px", height: h + "px", borderRadius: mix(21, 12, m) + "px",
    background: rgb(mixA([250, 252, 254], [47, 47, 50], SOFT(clamp(m * 1.5)))), zIndex: 3,
    boxShadow: `0 ${mix(16, 0, m)}px ${mix(44, 0, m)}px rgba(18,42,80,${0.2 * (1 - m)}), inset 0 0 0 1px rgba(255,255,255,${0.055 * m})`,
    transform: `translateY(${mix(26, 0, ent)}px) scale(${mix(introPush, 1, m) * (1 - 0.004 * press)})`, filter: ent < 1 ? `blur(${mix(10, 0, ent)}px)` : "none" });
  op(el, ent * (1 - at(FULL, 0.4, SOFT)));
  const dark = m > 0.5, fg = mixA([24, 27, 31], [214, 214, 217], m);
  const ph = $("#ph"), sent = at(MORPH - 0.12, 0.3, SOFT);
  ph.textContent = dark ? "Describe a change" : "Describe a task";
  Object.assign(ph.style, { left: mix(20, 14, m) + "px", top: mix(20, 14, m) + "px", fontSize: mix(17.5, 14, m) + "px", color: dark ? "#8b8b90" : "#6c7178" });
  op(ph, typed ? at(MORPH + 0.95, 0.5) : 1);
  const tx = $("#text"), blink = typed && typed < keys.length ? 1 : (T * 1.7) % 1 < 0.55 ? 1 : 0;
  tx.innerHTML = typed ? text.slice(0, typed) + `<u style="opacity:${blink}"></u>` : `<u style="opacity:${T > 1.2 ? blink : 0};margin-left:-2px"></u>`;
  Object.assign(tx.style, { left: "20px", top: 18 - 12 * sent + "px", font: "400 17.5px/27px Inter", filter: sent > 0 ? `blur(${sent * 5}px)` : "none" });
  op(tx, 1 - sent);
  const by = h - mix(47, 42, m), sz = mix(35, 30, m);
  const place = (s, left, color) => Object.assign($(s).style, { left: left + "px", top: by + "px", width: sz + "px", height: sz + "px", color });
  place("#plus", mix(12, 10, m), rgb(fg));
  $("#plus").style.background = rgb(mixA([233, 236, 240], [62, 62, 66], m));
  place("#send", w - sz - mix(12, 10, m), "");
  const ready = at(keys[0], 0.4, SOFT), work = at(MORPH + 0.7, 0.4, SOFT) * (1 - at(READY, 0.4, SOFT));
  $("#send").style.background = rgb(mixA(mixA([222, 226, 231], [20, 23, 28], ready), [232, 232, 235], m));
  $("#send").style.color = rgb(mixA(mixA([90, 96, 104], [255, 255, 255], ready), [30, 30, 32], m));
  $("#send").style.transform = `scale(${1 - 0.13 * press})`;
  op("#arrow", 1 - work); op("#stop", work);
  Object.assign($("#mic").style, { left: w - mix(88, 76, m) + "px", top: by + mix(9, 7, m) + "px", color: rgb(fg) });
  Object.assign($("#max").style, { left: w - mix(150, 128, m) + "px", top: by + mix(5.5, 4, m) + "px", color: rgb(fg), fontSize: mix(22, 18, m) + "px" });
}

function drawPanels(full) {
  const slide = (id, d, dx, dy) => {
    const a = at(MORPH + d, 1.15), el = $(id);
    el.style.transform = `translate(${dx * (1 - a)}px,${dy * (1 - a)}px)`;
    op(el, at(MORPH + d, 0.55, SOFT) * (1 - at(FULL + 0.25, 0.7, SOFT)));
  };
  slide("#topbar", 0.35, 0, -30); slide("#chat", 0.2, -70, 0); slide("#outliner", 0.42, 80, 0); slide("#props", 0.52, 80, 0); slide("#timeline", 0.6, 0, 70);
  const rise = (s, t, dist = 12) => { const a = at(t, 0.7), e = $(s); op(e, a); e.style.transform = `translateY(${dist * (1 - a)}px)`; };
  rise("#bubble", MORPH + 0.75, 26); rise("#reply", MORPH + 1.25); rise("#done", READY);
  [...document.querySelectorAll(".step")].forEach((el, i) => {
    const [, s, e] = STEPS[i], a = at(MORPH + 1.4 + i * 0.05, 0.6), on = at(s, 0.3, SOFT), ok = at(e, 0.35);
    op(el, a); el.style.transform = `translateY(${10 * (1 - a)}px)`;
    el.style.color = rgb(mixA(mixA([142, 142, 147], [245, 245, 247], on), [176, 176, 181], ok));
    const [c, p] = el.querySelector("svg").children, busy = on > 0 && ok === 0;
    c.setAttribute("stroke", rgb(mixA(mixA([74, 74, 79], [92, 188, 255], on), [120, 168, 120], ok)));
    c.setAttribute("stroke-dasharray", busy ? "30 14" : "44 0");
    c.setAttribute("transform", `rotate(${busy ? T * 300 : 0} 9 9)`);
    p.setAttribute("stroke", "#9ccb9c"); p.setAttribute("stroke-dashoffset", 1 - ok); p.style.opacity = ok > 0 ? 1 : 0;
  });
}

const setF = (id, v, fill = 0) => { const e = $("#" + id); e.querySelector("b").textContent = v; e.querySelector("i").style.width = fill * 100 + "%"; };
function drawData(cur) {
  const lit = MATERIAL, active = T >= lit ? "timber" : cur && cur.id;
  document.querySelectorAll("#outliner .ln").forEach((el, i) => {
    const r = ROWS[i], a = r[3] ? at(r[3], 0.5) : 1, sel = r[4] && r[4] === active;
    op(el, a); el.style.transform = `translateX(${14 * (1 - a)}px)`;
    el.style.background = sel ? "#3f5877" : i % 2 ? "#262628" : "transparent";
    el.style.color = sel ? "#fff" : "#cfcfd2";
  });
  const b = cur || (T < BUILD[0].at ? null : BUILD[5]), k = cur ? at(cur.at + 0.1, 0.8) : 1;
  $("#oname").textContent = b ? b.name : "No active object";
  for (let i = 0; i < 3; i++) {
    setF("l" + i, b ? (i === 2 ? mix(b.loc[2] + 0.9, b.loc[2], k) : b.loc[i]).toFixed(2) + " m" : "–");
    setF("r" + i, b ? "0°" : "–"); setF("d" + i, b ? (b.dim[i] * k).toFixed(2) + " m" : "–");
  }
  setF("coll", b ? "Cabin" : "–"); setF("disp", b ? (k < 0.6 ? "Wire" : "Solid") : "–");
  const mat = at(MATERIAL - 0.1, 0.45, SOFT);
  op("#pobj", 1 - mat); op("#pmat", mat);
  document.querySelectorAll("#props .rail span").forEach((e, i) => {
    const on = i === (T >= MATERIAL + 0.1 ? 5 : 3);
    e.style.background = on ? "#3a3a3e" : "none"; e.style.color = on ? "#fff" : "#8b8b90";
  });
  if (mat > 0) {
    const q = at(MATERIAL + 0.25, 1.3, INOUT), z = at(WORLD + 0.1, 1.5, INOUT), rough = mix(0.5, 0.68, q);
    drawBall(at(MATERIAL + 0.2, 0.9, SOFT), rough);
    setF("m0", ""); $("#m0").style.background = rgb(mixA([168, 167, 165], [152, 92, 52], at(MATERIAL + 0.2, 0.9, SOFT)));
    setF("m1", rough.toFixed(2), rough); setF("m2", mix(0.5, 0.32, q).toFixed(2), mix(0.5, 0.32, q));
    setF("m3", mix(1, 6.4, q).toFixed(1), mix(0.1, 0.64, q)); setF("m4", mix(0, 0.24, q).toFixed(2), mix(0, 0.24, q));
    setF("m5", mix(0, 0.45, q).toFixed(2), mix(0, 0.45, q));
    setF("m6", mix(1, 3.2, z).toFixed(1), mix(0.2, 0.64, z)); setF("m7", Math.round(mix(6500, 4100, z) / 10) * 10 + " K", mix(0.65, 0.41, z));
  }
  const n = ROWS.filter((r) => (r[1] === I.mesh || r[1] === I.tree || r[2] === 1 && r[3] === 0) && T >= r[3]).length;
  $("#active").textContent = cur ? `Cabin | ${cur.name}` : T >= WORLD ? "Environment" : T >= MATERIAL ? "Cabin | Cedar timber" : "Scene collection";
  const mode = T < BUILD[0].at ? 1 : cur ? (T < cur.at + 0.5 ? 0 : 1) : T < WORLD ? 2 : 3;
  document.querySelectorAll(".shading span").forEach((e, i) => { e.style.background = i === mode ? "#4c6e9b" : "none"; e.style.color = i === mode ? "#fff" : "#8b8b90"; });

  const st = STEPS.filter((s) => T >= s[1]).pop();
  $("#stext").textContent = T >= READY ? "Scene ready" : !st || st === STEPS[0] ? "Preparing scene" : st === STEPS[6] ? "Applying materials" : st === STEPS[7] ? "Adding forest and lighting" : `Building ${st[0].toLowerCase()}`;
  $("#spin").style.transform = `rotate(${T * 300}deg)`;
  $("#spin").style.display = T >= READY ? "none" : "block";
  op(".status", at(MORPH + 1.2, 0.5, SOFT) * (1 - at(READY + 0.9, 0.5, SOFT)));

  const cv = $("#timeline canvas"), g = cv.getContext("2d");
  g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, 1252, 102);
  const f = 250 * SOFT(clamp((T - 8.6) / (READY - 8.6))) * 0.25 + 250 * clamp((T - 8.6) / (READY - 8.6)) * 0.75;
  const X = (v) => 30 + v * 4.77;
  g.fillStyle = "#1c1c1e"; g.fillRect(0, 24, 1252, 78);
  g.font = "11.5px Inter"; g.textAlign = "center";
  for (let i = 0; i <= 250; i += 5) {
    g.fillStyle = i % 25 ? "#262628" : "#333337"; g.fillRect(X(i), 24, 1, 78);
    if (i % 25 === 0 && Math.abs(i - f) > 7) { g.fillStyle = "#8b8b90"; g.fillText(i, X(i), 16); }
  }
  g.fillStyle = "#4c6e9b44"; g.fillRect(X(0), 24, f * 4.77, 78);
  const marks = [...BUILD.map((q) => q.at), MATERIAL, WORLD];
  marks.forEach((t, i) => {
    const a = at(t, 0.4); if (a <= 0) return;
    const u = clamp((t - 8.6) / (READY - 8.6)), x = X(250 * (SOFT(u) * 0.25 + u * 0.75));
    g.save(); g.translate(x, 42 + (i % 3) * 21); g.rotate(Math.PI / 4); g.scale(a, a); g.fillStyle = T - t < 1.1 ? "#5cbcff" : "#c9c9cc"; g.fillRect(-4.2, -4.2, 8.4, 8.4); g.restore();
  });
  g.fillStyle = "#6b98d1"; g.fillRect(X(f) - 0.75, 20, 1.5, 82);
  g.beginPath(); g.roundRect(X(f) - 17, 3, 34, 18, 4); g.fill();
  g.fillStyle = "#fff"; g.fillText(Math.round(f), X(f), 16);
  $("#frame").textContent = `Frame ${Math.round(f)} / 250`;
}

let mediaIdx = -1;
async function drawMedia() {
  if (MODEL.type !== "video") { op("#media", 0); return; }
  const i = clamp(Math.floor((T - MODEL.startAt) * FPS), 0, MODEL.frames - 1), el = $("#media");
  op(el, at(MODEL.startAt, 0.5, SOFT));
  if (i !== mediaIdx && T >= MODEL.startAt) {
    mediaIdx = i; el.src = `../build/model/${String(i + 1).padStart(5, "0")}.jpg`;
    await el.decode();
  }
}

window.seekEditor = async (frame) => {
  T = frame / FPS;
  const push = drawIntro(), s = drawStage(), cur = drawModel(), cam = camera();
  if (T > MORPH) op("#intro", T < MORPH + 0.8 ? 1 : 0);
  drawGrid(cam, T < WORLD + 2 ? at(MORPH + 0.2, 1.0, SOFT) : 0);
  drawNav(cam); drawGizmo(cur, s); drawCard(push); drawPanels(s.full); drawData(cur);
  op("#hud", at(MORPH + 0.75, 0.7, SOFT) * (1 - at(FULL, 0.45, SOFT)));
  op("#shade", 0.6 * at(TITLE_AT - 0.3, 1.3, SOFT));
  const h1 = $("#title h1"), p = $("#title p"), a = at(TITLE_AT, 1.3), c = at(TITLE_AT + 0.35, 1.3);
  $("#title").style.zIndex = 6; $("#black").style.zIndex = 7;
  op("#title", a > 0 ? 1 : 0); op(h1, a); op(p, c);
  h1.style.transform = `translateY(${20 * (1 - a)}px)`; p.style.transform = `translateY(${14 * (1 - c)}px)`;
  h1.style.filter = a < 1 ? `blur(${8 * (1 - a)}px)` : "none";
  op("#black", 1 - at(0.1, 1.3, SOFT) + at(DURATION - 0.55, 0.5, SOFT));
  await drawMedia();
};
window.editorReady = (async () => {
  await Promise.all(["400 14px Inter", "500 14px Inter", "300 90px Manrope", "250 40px Manrope", "italic 20px Playfair"].map((f) => document.fonts.load(f)));
  await Promise.all([...document.images, woodSrc].filter((i) => i.getAttribute("src")).map((i) => i.decode()));
  await window.seekEditor(0);
})();
