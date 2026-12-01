// city3d/diagrams3d.js — the slide diagrams as real objects standing in the city.
//
// export createDiagrams3D({ scene }) -> { show(slide, step, anchor), update(dt), dispose(), has(n), audit(n) }
//   anchor = { position:[x,y,z], facing:[x,y,z], width? }  centre of the diagram in open air, the
//            direction from there toward the camera, and an optional width in metres (default 20).
//
// Every diagram stands on a dark glass display panel 20 units wide. Everything is laid out flat on
// the panel plane on a grid; depth is only used for meaning (a selected passage lifts forward).
// Labels are big plates that sit well in front of every solid of their own diagram, so nothing of
// the diagram can ever clip them, while the city can still hide the whole diagram.
//
// Cost: only the active diagram exists. Solids are three InstancedMeshes (boxes, cones, balls), plus
// one panel and one sprite per label. No lights, no shadows, no per-frame allocation.
//
// Colour: amber = Cora material or product, red = a cost or a limit, white/grey = everything else.

import * as THREE from 'three';

const Q = 0x3ab4ff;      // spare accent
const E = 0xffbe33;      // Cora material or product
const A = 0xb184ff;      // spare accent
const W = 0xeef3fb;      // plain object
const M = 0x8291ab;      // stored, not selected
const R = 0xff5d5d;      // a cost or a limit
const INK = 0x0b121e;
const DARK = 0x2a3752;   // text lines on a card
const ACCENT = 0xffd27a; // panel border

const PW = 20;           // panel width, design units (diagrams are authored 20 wide)
const DEFAULT_W = 20;    // metres
const DIM = 0.5;         // brightness of an earlier step
const CAP = 1.3;         // cap height of every label, design units (about 1.3 m on a 20 m panel)
const NAME_PX = 76;
const PX = CAP / (NAME_PX * 0.7);   // design units per label-canvas pixel
const PLATE_H = 92;                  // label canvas height, px
const TITLE_SIZE = 0.62;             // the panel title is a smaller header
const LABEL_Z = 2.4;                 // labels float this far forward of the panel
const FONT = `700 ${NAME_PX}px "Segoe UI", system-ui, sans-serif`;

const BOX = 0;
const CONE = 1;
const BALL = 2;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOut = (t) => 1 - (1 - t) * (1 - t) * (1 - t);
const backOut = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;

/* ---------- shared geometry: face shading is baked, so no lights are needed ---------- */

function shaded(geometry) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  if (g !== geometry) geometry.dispose();
  const normal = g.getAttribute('normal');
  const colour = new Float32Array(normal.count * 3);
  for (let i = 0; i < normal.count; i++) {
    const v = Math.min(1, Math.max(0.3,
      0.4 + 0.6 * Math.max(0, normal.getZ(i)) + 0.4 * Math.max(0, normal.getY(i)) +
      0.1 * Math.max(0, normal.getX(i))));
    colour[i * 3] = colour[i * 3 + 1] = colour[i * 3 + 2] = v;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colour, 3));
  return g;
}

/* ---------- storyboard recorder ---------- */

function recorder(h) {
  const items = [];
  const labels = [];
  const pulses = [];
  let step = 0;
  let lit = null;
  let always = false;

  function add(kind, o) {
    const it = {
      kind, from: step, lit, always, delay: 0, dur: 0.5, mode: 'pop',
      x: 0, y: 0, z: 0, sx: 1, sy: 1, sz: 1, rz: 0, color: W,
      fx: 0, fy: 0, fz: 0, reject: 0, ...o,
    };
    items.push(it);
    return it;
  }

  const r = {
    items, labels, pulses, h,
    // everything recorded after this belongs to demo step `n`, and stays bright at steps in `keep`
    stage(n, keep = null) { step = n; lit = keep; },
    // chrome that is always at full strength
    chrome(on) { always = on; },

    box(x, y, w, hh, color, o = {}) {
      return add(BOX, { x, y, sx: w, sy: hh, sz: o.depth ?? 0.4, color, ...o });
    },
    ball(x, y, radius, color, o = {}) {
      return add(BALL, { x, y, sx: radius, sy: radius, sz: radius, color, ...o });
    },
    // a thick segment that grows from its first point to its second
    link(x1, y1, x2, y2, color, o = {}) {
      const z1 = o.z ?? 0;
      const z2 = o.z2 ?? z1;
      const t = o.thick ?? 0.2;
      const length = Math.hypot(x2 - x1, y2 - y1, z2 - z1);
      return add(BOX, {
        x: (x1 + x2) / 2, y: (y1 + y2) / 2, z: (z1 + z2) / 2,
        fx: x1, fy: y1, fz: z1, sx: length, sy: t, sz: t, color, mode: 'grow',
        dir: [x2 - x1, y2 - y1, z2 - z1], ...o,
      });
    },
    // polyline with an arrowhead on the last point
    arrow(points, color, o = {}) {
      const z = o.z ?? 0;
      const delay = o.delay ?? 0;
      const t = o.thick ?? 0.22;
      const dur = (o.dur ?? 0.45) / (points.length - 1);
      for (let i = 1; i < points.length; i++) {
        r.link(points[i - 1][0], points[i - 1][1], points[i][0], points[i][1], color,
          { ...o, z, thick: t, delay: delay + (i - 1) * dur, dur });
      }
      const [ax, ay] = points[points.length - 2];
      const [bx, by] = points[points.length - 1];
      const a = Math.atan2(by - ay, bx - ax);
      const head = t * 3.2;
      add(CONE, {
        x: bx - Math.cos(a) * head / 2, y: by - Math.sin(a) * head / 2, z,
        sx: head * 0.8, sy: head, sz: head * 0.8, rz: a - Math.PI / 2, color,
        delay: delay + dur * (points.length - 1), dur: 0.25, reject: o.reject ?? 0,
      });
    },
    frame(x, y, w, hh, color, o = {}) {
      const t = o.thick ?? 0.2;
      r.box(x, y + hh / 2, w + t, t, color, { depth: t, ...o });
      r.box(x, y - hh / 2, w + t, t, color, { depth: t, ...o });
      r.box(x - w / 2, y, t, hh, color, { depth: t, ...o });
      r.box(x + w / 2, y, t, hh, color, { depth: t, ...o });
    },
    // a card with lines of text on it; the lines follow the card when it moves
    page(x, y, w, hh, color, o = {}) {
      const z = o.z ?? 0;
      const depth = o.depth ?? 0.4;
      r.box(x, y, w, hh, color, { ...o, depth });
      const n = o.rows ?? Math.max(1, Math.floor(hh / 0.75));
      const gap = hh / (n + 1);
      for (let i = 0; i < n; i++) {
        const len = (w - 0.7) * (i === n - 1 ? 0.55 : 1);
        const lx = x - (w - 0.7) / 2 + len / 2;
        const ly = y + hh / 2 - gap * (i + 1);
        const line = { ...o, depth: 0.1, z: z + depth / 2 + 0.05 };
        if (o.mode === 'fly') {
          line.fx = o.fx + (lx - x);
          line.fy = o.fy + (ly - y);
          line.fz = (o.fz ?? 0) + depth / 2 + 0.05;
        }
        r.box(lx, ly, len, Math.min(0.16, gap * 0.4), DARK, line);
      }
    },
    check(x, y, color, o = {}) {
      const z = o.z ?? 0.7;
      const s = o.size ?? 1;
      r.link(x - 0.6 * s, y + 0.05 * s, x - 0.15 * s, y - 0.45 * s, color, { ...o, z, thick: 0.3 * s, dur: 0.2 });
      r.link(x - 0.15 * s, y - 0.45 * s, x + 0.7 * s, y + 0.55 * s, color,
        { ...o, z, thick: 0.3 * s, dur: 0.25, delay: (o.delay ?? 0) + 0.2 });
    },
    // a red cross: two bars at 45 degrees
    cross(x, y, o = {}) {
      const s = o.size ?? 1;
      const z = o.z ?? 0.7;
      const d = 0.55 * s;
      r.link(x - d, y - d, x + d, y + d, R, { ...o, z, thick: 0.3 * s, dur: 0.2 });
      r.link(x - d, y + d, x + d, y - d, R, { ...o, z, thick: 0.3 * s, dur: 0.2, delay: (o.delay ?? 0) + 0.15 });
    },
    // align: 'center' (x is the middle), 'left' (x is the left edge), 'right' (x is the right edge)
    label(text, x, y, color = W, o = {}) {
      labels.push({
        text, x, y, z: LABEL_Z, color, size: 1, align: 'center', from: step, lit, always,
        delay: 0, dur: 0.4, fx: null, fy: y, ...o,
      });
    },
    // a bead that keeps travelling along a path while its step is current
    pulse(points, color, o = {}) {
      const it = add(BALL, { color, sx: 0.32, sy: 0.32, sz: 0.32, mode: 'pulse', ...o });
      const lengths = [0];
      for (let i = 1; i < points.length; i++) {
        lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
      }
      pulses.push({ item: it, points, lengths, total: lengths[lengths.length - 1], z: o.z ?? 1.0 });
    },
  };
  return r;
}

/* ---------- labels ---------- */

let ruler = null;

function textWidth(text) {
  ruler ??= document.createElement('canvas').getContext('2d');
  ruler.font = FONT;
  return ruler.measureText(text).width;
}

// Canvas size of one label plate, px.
function labelMetrics(text) {
  return { w: Math.ceil(textWidth(text)) + 52, h: PLATE_H };
}

function makeLabel(text, color, title) {
  const { w, h } = labelMetrics(text);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const css = `#${color.toString(16).padStart(6, '0')}`;
  if (!title) {
    ctx.fillStyle = '#0b121e';           // solid: reads against any background
    ctx.strokeStyle = css;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(4, 4, w - 8, h - 8, 24);
    ctx.fill();
    ctx.stroke();
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = FONT;
  ctx.fillStyle = title ? '#f4f7fb' : color === W ? '#ffffff' : css;
  ctx.fillText(text, w / 2, h / 2 + 3);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// Design-unit footprint of a label plate.
function labelSize(l) {
  const { w, h } = labelMetrics(l.text);
  const k = PX * l.size;
  return { w: w * k, h: h * k };
}

function labelCentre(l, w) {
  return l.align === 'left' ? l.x + w / 2 : l.align === 'right' ? l.x - w / 2 : l.x;
}

/* ---------- storyboards ---------- */
// Panel coordinates: x -10..10, y -h/2..h/2. The title sits in the top 1.7 units.

const BOARDS = {
  // Slide 3: organisation chart
  3: {
    title: 'Organisation chart', h: 13,
    draw(r) {
      const xs = [-7.4, -2.5, 2.5, 7.4];
      r.label('CEO', 0, 2.6, E, { size: 0.9 });
      r.link(0, 1.7, 0, 0.5, W, { delay: 0.4, dur: 0.3, thick: 0.2 });
      r.link(xs[0], 0.5, xs[3], 0.5, W, { delay: 0.7, dur: 0.6, thick: 0.2 });
      ['CTO', 'CMO', 'CFO', 'COO'].forEach((role, i) => {
        const d = 1.2 + i * 0.25;
        r.link(xs[i], 0.5, xs[i], -0.6, W, { delay: d, dur: 0.25, thick: 0.2 });
        r.label(role, xs[i], -1.9, W, { size: 0.9, delay: d + 0.2 });
      });
    },
  },

  // Slide 4: corn to three materials, plus the tub still in testing
  4: {
    title: 'Corn to our products', h: 13,
    draw(r) {
      const ys = [3.4, 1.1, -1.2, -3.5];
      r.label('corn', -9.5, 0, E, { align: 'left', size: 0.9 });
      r.link(-4.2, 0, 0.2, 0, W, { delay: 0.5, thick: 0.22 });
      r.link(0.2, ys[3], 0.2, ys[0], W, { delay: 0.9, dur: 0.5, thick: 0.22 });
      [['box', ys[0], W], ['film', ys[1], W], ['foam', ys[2], W], ['CPLA tub?', ys[3], M]].forEach(([name, y, c], i) => {
        r.arrow([[0.2, y], [3.2, y]], c, { delay: 1.3 + i * 0.3 });
        r.label(name, 3.5, y, c, { align: 'left', size: 0.6, delay: 1.9 + i * 0.3 });
      });
      r.pulse([[-4.2, 0], [0.2, 0], [0.2, ys[0]], [3.2, ys[0]]], E, { delay: 3.2 });
      r.pulse([[-4.2, 0], [0.2, 0], [0.2, ys[1]], [3.2, ys[1]]], E, { delay: 3.6 });
      r.pulse([[-4.2, 0], [0.2, 0], [0.2, ys[2]], [3.2, ys[2]]], E, { delay: 4.0 });
    },
  },

  // Slide 6: channel
  6: {
    title: 'Proposed sales channel', h: 13,
    draw(r) {
      const ys = [3.2, -0.4, -4.0];
      ['Cora', 'Hyperpure?', 'Restaurants'].forEach((name, i) => {
        r.label(name, -9.5, ys[i], i === 0 ? E : W, { align: 'left', delay: i * 0.7 });
      });
      r.arrow([[-7.2, 1.95], [-7.2, 0.85]], W, { delay: 0.5, dur: 0.3 });
      r.arrow([[-7.2, -1.65], [-7.2, -2.75]], W, { delay: 1.2, dur: 0.3 });
      r.box(8.2, ys[0], 2.6, 2.2, E, { depth: 1.2, delay: 0.3 });
      r.page(8.2, ys[1], 3.2, 2.4, M, { rows: 3, delay: 1.0 });
      [-1.2, 0, 1.2].forEach((dx, i) => r.box(8.2 + dx * 1.3, ys[2], 1.3, 1.8, E, { depth: 1, delay: 1.7 + i * 0.2 }));
      r.pulse([[8.2, ys[0]], [8.2, ys[1]], [8.2, ys[2]]], E, { delay: 2.8 });
    },
  },

  // Slide 7: pilot timeline
  7: {
    title: 'Three-month pilot', h: 13,
    draw(r) {
      const xs = [-6.8, 0, 6.8];
      ['Month 1', 'Month 2', 'Month 3'].forEach((name, i) => {
        r.label(name, xs[i], 3.1, W, { size: 0.6, delay: i * 0.6 });
      });
      r.link(-8.4, 1.0, 8.4, 1.0, M, { delay: 0.2, dur: 1.2, thick: 0.2 });
      xs.forEach((x, i) => r.ball(x, 1.0, 0.6, i === 2 ? E : W, { delay: i * 0.6 + 0.2 }));
      ['Test', 'Sell', 'Decide'].forEach((name, i) => {
        r.label(name, xs[i], -1.6, i === 2 ? E : W, { size: 0.85, delay: 1.0 + i * 0.5 });
      });
      r.pulse([[-8.4, 1.0], [8.4, 1.0]], E, { delay: 2.8 });
    },
  },

  // Slide 9: active buyers per quarter
  9: {
    title: 'Buyers per quarter, 2027', h: 13,
    draw(r) {
      const base = -4.2;
      r.label('₹26.64 lakh sales', -9.5, 3.4, E, { align: 'left', size: 0.6, delay: 2.0 });
      [['Q1', 6], ['Q2', 14], ['Q3', 22], ['Q4', 32]].forEach(([q, n], i) => {
        const x = -6 + i * 4;
        const h = n * 0.2;
        r.box(x, base + h / 2, 2.6, h, i === 3 ? E : W, { depth: 0.8, mode: 'rise', delay: i * 0.5 });
        r.label(String(n), x, base + h + 1.0, i === 3 ? E : W, { size: 0.55, delay: 0.5 + i * 0.5 });
        r.label(q, x, -5.3, M, { size: 0.5, delay: i * 0.5 });
      });
    },
  },
};

// Pairs of labels that would touch when viewed up to `angle` degrees off-axis, or that leave the
// panel. Sprites face the camera, so only the spacing between their centres foreshortens.
function auditBoard(n, angle = 35, gap = 0.25) {
  const board = BOARDS[n];
  const rec = recorder(board.h);
  board.draw(rec);
  const c = Math.cos((angle * Math.PI) / 180);
  const rects = rec.labels.map((l) => {
    const { w, h } = labelSize(l);
    return { l, w, h, x: labelCentre(l, w) };
  });
  const bad = [];
  for (let i = 0; i < rects.length; i++) {
    const a = rects[i];
    for (let j = i + 1; j < rects.length; j++) {
      const b = rects[j];
      if (a.l.from === b.l.from || true) {
        const dx = Math.abs(a.x - b.x) * c;
        const dy = Math.abs(a.l.y - b.l.y);
        if (dx < (a.w + b.w) / 2 + gap && dy < (a.h + b.h) / 2 + gap) bad.push(`${a.l.text} / ${b.l.text}`);
      }
    }
    if (a.x - a.w / 2 < -PW / 2 + 0.1 || a.x + a.w / 2 > PW / 2 - 0.1 ||
        a.l.y + a.h / 2 > board.h / 2 - 1.9 && !a.l.title || a.l.y - a.h / 2 < -board.h / 2 + 0.3) bad.push(`${a.l.text} outside`);
  }
  // title strip
  const t = labelSize({ text: board.title, size: TITLE_SIZE });
  if (t.w > PW - 1) bad.push(`title too wide (${t.w.toFixed(1)})`);
  return bad;
}

/* ---------- the layer ---------- */

function glassTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');
  const pane = ctx.createLinearGradient(0, 0, 420, 390);
  pane.addColorStop(0, '#537692');
  pane.addColorStop(.48, '#1b3149');
  pane.addColorStop(1, '#2b5270');
  ctx.beginPath();
  ctx.roundRect(3, 3, 506, 354, 23);
  ctx.fillStyle = pane;
  ctx.fill();
  const rim = ctx.createLinearGradient(0, 0, 480, 380);
  rim.addColorStop(0, '#f3fcff');
  rim.addColorStop(.48, '#b5deff88');
  rim.addColorStop(1, '#dbf4ff');
  ctx.strokeStyle = rim;
  ctx.lineWidth = 3;
  ctx.stroke();
  const glow = ctx.createLinearGradient(0, 0, 0, 116);
  glow.addColorStop(0, '#ddf4ff80');
  glow.addColorStop(1, '#ddf4ff00');
  ctx.clip();
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 512, 116);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createDiagrams3D({ scene, camera, miniature = false }) {
  const geometries = [
    shaded(new THREE.BoxGeometry(1, 1, 1)),
    shaded(new THREE.ConeGeometry(0.7, 1, 12)),
    shaded(new THREE.SphereGeometry(1, 16, 10)),
  ];
  const solid = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false });
  const panelGeometry = new THREE.PlaneGeometry(1, 1);
  const glassMap = miniature ? glassTexture() : null;
  const panelMaterial = new THREE.MeshBasicMaterial({
    color: miniature ? 0xffffff : 0x0a1220, map: glassMap, transparent: true,
    opacity: 0, depthWrite: false, toneMapped: false, fog: false,
    side: THREE.DoubleSide,
  });
  const reduced = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const typography = miniature ? document.createElement('div') : null;
  if (typography) {
    typography.className = 'citydiagram-type';
    typography.setAttribute('aria-hidden', 'true');
    document.body.append(typography);
  }
  const screenPoint = new THREE.Vector3();

  // scratch objects, so update() allocates nothing
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const ink = new THREE.Color(INK);
  const tint = new THREE.Color();
  const X = new THREE.Vector3(1, 0, 0);
  const Z = new THREE.Vector3(0, 0, 1);
  const UP = new THREE.Vector3(0, 1, 0);
  const goalPosition = new THREE.Vector3();
  const goalQuaternion = new THREE.Quaternion();
  let goalScale = 1;

  let active = null;
  let disposed = false;

  function aim(anchor) {
    if (!anchor) return;
    goalPosition.fromArray(anchor.position);
    position.fromArray(anchor.facing || [0, 0, 1]);
    if (position.lengthSq() < 1e-6) position.set(0, 0, 1);
    position.normalize();
    // lookAt(eye, target, up) points local +Z from target to eye: here, along `facing`.
    // The higher miniature-city camera looks down into the display.
    if (!miniature) position.y = 0;
    if (position.lengthSq() < 1e-6) position.set(0, 0, 1);
    matrix.lookAt(position, scale.set(0, 0, 0), UP);
    goalQuaternion.setFromRotationMatrix(matrix);
    goalScale = (anchor.width || DEFAULT_W) / PW;
  }

  function build(n) {
    const board = BOARDS[n];
    const H = board.h;
    const rec = recorder(H);
    // the panel: a thin accent border and a title along the top edge, always at full strength
    rec.chrome(true);
    if (!miniature) {
      const b = 0.16;
      rec.box(0, H / 2 - b / 2, PW, b, ACCENT, { depth: 0.3, z: -0.1, mode: 'still' });
      rec.box(0, -H / 2 + b / 2, PW, b, ACCENT, { depth: 0.3, z: -0.1, mode: 'still' });
      rec.box(-PW / 2 + b / 2, 0, b, H, ACCENT, { depth: 0.3, z: -0.1, mode: 'still' });
      rec.box(PW / 2 - b / 2, 0, b, H, ACCENT, { depth: 0.3, z: -0.1, mode: 'still' });
      rec.box(0, H / 2 - 1.75, PW - 1, 0.1, ACCENT, { depth: 0.2, z: -0.05, mode: 'still' });
    }
    const size = miniature ? Math.min(.76, 19 / labelSize({ text: board.title, size: 1 }).w) : TITLE_SIZE;
    rec.label(board.title, 0, H / 2 - (miniature ? 1.12 : 0.9), W,
      { size, title: true, mode: 'still', dur: 0.01 });
    rec.chrome(false);
    board.draw(rec);

    const group = new THREE.Group();
    group.name = `diagram-${n}`;

    const counts = [0, 0, 0];
    for (const it of rec.items) it.index = counts[it.kind]++;
    const meshes = counts.map((count, kind) => {
      if (!count) return null;
      const mesh = new THREE.InstancedMesh(geometries[kind], solid, count);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.renderOrder = 3;
      for (let i = 0; i < count; i++) {
        mesh.setMatrixAt(i, matrix.makeScale(0, 0, 0));
        mesh.setColorAt(i, ink);
      }
      group.add(mesh);
      return mesh;
    });

    for (const it of rec.items) {
      it.base = new THREE.Color(it.color);
      it.q = new THREE.Quaternion();
      if (it.mode === 'grow') {
        it.dir = new THREE.Vector3().fromArray(it.dir);
        it.q.setFromUnitVectors(X, position.copy(it.dir).normalize());
      } else if (it.rz) {
        it.q.setFromAxisAngle(Z, it.rz);
      }
      it.k = 0;
    }

    const labels = rec.labels.map((l) => {
      const texture = miniature ? null : makeLabel(l.text, l.color, l.title);
      const material = new THREE.SpriteMaterial({
        map: texture, transparent: true, depthWrite: false, toneMapped: false, fog: false, opacity: 0,
      });
      const sprite = new THREE.Sprite(material);
      let word = null;
      if (typography) {
        material.visible = false;
        word = document.createElement('span');
        word.className = l.title ? 'citydiagram-word citydiagram-heading' : 'citydiagram-word';
        word.textContent = l.text;
        word.hidden = true;
        typography.append(word);
      }
      sprite.renderOrder = 10;
      sprite.visible = false;
      const { w, h } = labelSize(l);
      const cx = labelCentre(l, w);
      sprite.scale.set(w, h, 1);
      sprite.position.set(cx, l.y, l.z);
      sprite.userData.capM = CAP * l.size;       // cap height in design units, for checks
      sprite.userData.title = Boolean(l.title);
      group.add(sprite);
      return { ...l, cx, fcx: l.fx === null ? cx : labelCentre({ ...l, x: l.fx }, w),
        sprite, material, texture, word, k: 0 };
    });

    const panel = new THREE.Mesh(panelGeometry, panelMaterial);
    panel.position.set(0, 0, -0.35);
    panel.scale.set(miniature ? PW * 1.12 : PW, miniature ? H + .6 : H, 1);
    panel.renderOrder = 1;
    group.add(panel);
    panelMaterial.opacity = 0;

    scene.add(group);
    return {
      n, h: H, group, meshes, items: rec.items, labels, pulses: rec.pulses,
      step: -2, time: 0, end: 0, settled: false,
    };
  }

  function release() {
    if (!active) return;
    scene.remove(active.group);
    for (const mesh of active.meshes) mesh?.dispose();
    for (const l of active.labels) {
      l.texture?.dispose();
      l.material.dispose();
      l.word?.remove();
    }
    active = null;
  }

  function setStep(step) {
    active.step = step;
    active.time = 0;
    active.settled = false;
    let end = 0;
    for (const list of [active.items, active.labels]) {
      for (const it of list) {
        if (it.from === step && !it.always) end = Math.max(end, it.delay + it.dur, it.reject + 0.5);
      }
    }
    active.end = end + 0.8;
  }

  // brightness the item is heading for: 0 hidden, DIM earlier stage, 1 current
  function wanted(it, step, time) {
    if (it.from > step) return 0;
    if (it.always) return 1;
    const rejected = it.reject && (it.from < step || time > it.reject) ? 0.45 : 1;
    if (it.from === step || it.lit?.includes(step)) return rejected;
    return DIM * (rejected < 1 ? 0.8 : 1);
  }

  function writeItem(it, step, time, blend) {
    const mesh = active.meshes[it.kind];
    const shown = it.from <= step;
    const t = !shown ? 0 : it.always || it.from < step ? 1 : clamp01((time - it.delay) / it.dur);
    const target = wanted(it, step, time);
    it.k = target === 0 ? 0 : it.k === 0 ? (it.from < step || it.always ? target : 1) : it.k + (target - it.k) * blend;

    let sx = it.sx; let sy = it.sy; let sz = it.sz;
    position.set(it.x, it.y, it.z);
    if (t <= 0) {
      sx = sy = sz = 0;
    } else if (t < 1 && it.mode !== 'still') {
      const e = easeOut(t);
      if (it.mode === 'grow') {
        position.set(it.fx + it.dir.x * e / 2, it.fy + it.dir.y * e / 2, it.fz + it.dir.z * e / 2);
        sx *= e;
      } else if (it.mode === 'fly') {
        position.set(it.fx + (it.x - it.fx) * e, it.fy + (it.y - it.fy) * e, it.fz + (it.z - it.fz) * e);
      } else if (it.mode === 'rise') {
        position.y = it.y - (it.sy * (1 - e)) / 2;
        sy *= e;
      } else {
        const k = backOut(t);
        sx *= k; sy *= k; sz *= k;
      }
    }
    mesh.setMatrixAt(it.index, matrix.compose(position, it.q, scale.set(sx, sy, sz)));
    mesh.setColorAt(it.index, tint.copy(ink).lerp(it.base, it.k));
  }

  function writeLabel(l, step, time, blend) {
    const shown = l.from <= step;
    const t = !shown ? 0 : l.always || l.from < step ? 1 : clamp01((time - l.delay) / l.dur);
    const target = wanted(l, step, time);
    l.k = target === 0 ? 0 : l.k === 0 ? target : l.k + (target - l.k) * blend;
    const e = easeOut(t);
    l.sprite.visible = t > 0;
    l.material.opacity = e * (l.k >= 1 ? 1 : 0.3 + 0.7 * l.k);
    l.sprite.position.x = l.fcx + (l.cx - l.fcx) * e;
  }

  function writePulse(p, step, time) {
    const it = p.item;
    const mesh = active.meshes[it.kind];
    const on = it.from === step && time >= it.delay && !reduced.matches;
    if (on) {
      const d = ((time - it.delay) * 5 + (it.phase || 0) * p.total) % p.total;
      let i = 1;
      while (i < p.lengths.length - 1 && p.lengths[i] < d) i++;
      const span = p.lengths[i] - p.lengths[i - 1];
      const f = span > 0 ? (d - p.lengths[i - 1]) / span : 0;
      const a = p.points[i - 1];
      const bb = p.points[i];
      position.set(a[0] + (bb[0] - a[0]) * f, a[1] + (bb[1] - a[1]) * f, p.z);
      scale.set(it.sx, it.sy, it.sz);
    } else {
      position.set(0, 0, 0);
      scale.set(0, 0, 0);
    }
    mesh.setMatrixAt(it.index, matrix.compose(position, it.q, scale));
    mesh.setColorAt(it.index, it.base);
  }

  function flag() {
    for (let i = 0; i < 3; i++) {
      const mesh = active.meshes[i];
      if (!mesh) continue;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  }

  function update(dt) {
    if (!active || disposed) return;
    const instant = reduced.matches;
    const d = Math.min(0.1, Math.max(0, dt || 0));
    const group = active.group;

    // glide to the anchor of the current stop (the board moves between stops)
    const glide = instant ? 1 : 1 - Math.exp(-d / 0.35);
    group.position.lerp(goalPosition, glide);
    group.quaternion.slerp(goalQuaternion, glide);
    group.scale.setScalar(group.scale.x + (goalScale - group.scale.x) * glide);
    if (panelMaterial.opacity < 0.9) panelMaterial.opacity = instant ? 0.9 : Math.min(0.9, panelMaterial.opacity + d * 2.5);

    active.time += d;
    if (instant) active.time = Math.max(active.time, active.end);
    const { step, time, items, labels, pulses } = active;

    if (!active.settled) {
      const done = time >= active.end;
      const blend = done || instant ? 1 : 1 - Math.exp(-d / 0.12);
      for (let i = 0; i < items.length; i++) {
        if (items[i].mode !== 'pulse') writeItem(items[i], step, time, blend);
      }
      for (let i = 0; i < labels.length; i++) writeLabel(labels[i], step, time, blend);
      active.settled = done;
    } else if (!pulses.length) {
      return;
    }
    for (let i = 0; i < pulses.length; i++) writePulse(pulses[i], step, time);
    flag();
  }

  function updateTypography() {
    if (!typography || !active || !camera) return;
    const height = window.innerHeight;
    const projection = camera.projectionMatrix.elements[5];
    for (const { word, material, sprite, title } of active.labels) {
      if (!sprite.visible) { word.hidden = true; continue; }
      sprite.getWorldPosition(screenPoint);
      const z = -screenPoint.applyMatrix4(camera.matrixWorldInverse).z;
      const px = sprite.scale.y * active.group.scale.x * projection * height / (2 * z);
      screenPoint.applyMatrix4(camera.projectionMatrix);
      word.hidden = z < 1 || px < 12 || screenPoint.x < -.95 || screenPoint.x > .95 || Math.abs(screenPoint.y) > .9;
      if (word.hidden) continue;
      word.style.left = `${(screenPoint.x + 1) * 50}%`;
      word.style.top = `${(1 - screenPoint.y) * 50}%`;
      word.style.opacity = material.opacity;
      word.style.fontSize = `${Math.min(title ? 23 : 32, px * (title ? .86 : .74))}px`;
    }
  }

  function show(slide, step = 0, anchor) {
    if (disposed) return;
    const n = slide?.n;
    if (!BOARDS[n]) {
      release();
      return;
    }
    const last = slide.steps ? slide.steps.length - 1 : 0;
    const wantedStep = slide.steps ? Math.max(0, Math.min(last, Math.trunc(Number(step)) || 0)) : 0;
    const fresh = !active || active.n !== n;
    aim(anchor);
    if (fresh) {
      release();
      active = build(n);
      active.group.position.copy(goalPosition);
      active.group.quaternion.copy(goalQuaternion);
      active.group.scale.setScalar(goalScale);
    }
    if (fresh || active.step !== wantedStep) {
      setStep(wantedStep);
      update(0);
    }
  }

  function dispose() {
    if (disposed) return;
    release();
    disposed = true;
    for (const g of geometries) g.dispose();
    panelGeometry.dispose();
    solid.dispose();
    panelMaterial.dispose();
    glassMap?.dispose();
    typography?.remove();
  }

  return { show, update, updateTypography, dispose, has: (n) => Boolean(BOARDS[n]), audit: auditBoard };
}
