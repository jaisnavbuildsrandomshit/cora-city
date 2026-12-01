// city3d/cora-products.js — procedural concept models of Cora's four products, shown as a slowly
// turning display in the city. They are stylised illustrations, not scans or photos of tested
// products. No external assets: every mesh, texture and material is built here and disposed here.
import * as THREE from 'three';
import { mergeGeometries } from './vendor/utils/BufferGeometryUtils.js';

const SPACING = 2.15;       // distance between item centres in a row, model units
const SPIN = 0.5;           // rad/s
const POP_DELAY = 0.45;     // seconds after the stop is shown before the display appears
const POP_TIME = 0.7;
const ACCENT = 0x9ae27a;

const SLIDE_ITEMS = { 1: ['box'], 4: ['box', 'film', 'foam', 'cpla'], 6: ['stack'] };

export const PRODUCT_KINDS = ['box', 'cpla', 'film', 'foam', 'stack'];

const smoothOut = (t) => 1 - (1 - t) ** 3;
const backOut = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;

/* ---------- shared pieces ---------- */

// Tracks everything created so dispose() can release it.
function keeper() {
  const things = [];
  return {
    keep(thing) { things.push(thing); return thing; },
    dispose() { for (const t of things) t.dispose(); things.length = 0; },
  };
}

// Pale fibre flecks on cream: starch products are never perfectly uniform.
function speckleTexture(base, fleck) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, 128, 128);
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 260; i++) {
    g.fillStyle = fleck;
    g.globalAlpha = 0.1 + rand() * 0.22;
    g.fillRect(rand() * 128, rand() * 128, 1 + rand() * 2.2, 1 + rand() * 2.2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  return texture;
}

function makeMaterials(own) {
  const std = (params) => own.keep(new THREE.MeshStandardMaterial(params));
  const speckle = own.keep(speckleTexture('#ffffff', '#8a6a3a'));
  return {
    tps: std({ color: 0xe6d8b6, map: speckle, roughness: 0.88, metalness: 0 }),
    foam: std({ color: 0xf0e8d2, map: speckle, roughness: 0.96, metalness: 0 }),
    core: std({ color: 0xd2bd92, roughness: 0.92 }),
    cpla: own.keep(new THREE.MeshPhysicalMaterial({
      color: 0xf6f8f9, roughness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.22, side: THREE.DoubleSide,
    })),
    film: own.keep(new THREE.MeshPhysicalMaterial({
      color: 0xd9f1e4, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.55,
      clearcoat: 0.6, clearcoatRoughness: 0.1, ior: 1.45, specularIntensity: 1,
      side: THREE.DoubleSide, depthWrite: false,   // plain alpha blending: transmission costs a whole extra scene pass
    })),
    sheet: own.keep(new THREE.MeshPhysicalMaterial({
      color: 0xb4e0c8, roughness: 0.05, transparent: true, opacity: 0.62, clearcoat: 1,
      clearcoatRoughness: 0.05, side: THREE.DoubleSide, depthWrite: false,
    })),
    plinth: std({ color: 0xf3f6f2, roughness: 0.5 }),
    ring: own.keep(new THREE.MeshBasicMaterial({ color: ACCENT, toneMapped: false })),
  };
}

/* ---------- geometry helpers ---------- */

function outline(path, w, d, r) {
  const hw = w / 2;
  const hd = d / 2;
  path.moveTo(-hw + r, -hd);
  path.lineTo(hw - r, -hd);
  path.quadraticCurveTo(hw, -hd, hw, -hd + r);
  path.lineTo(hw, hd - r);
  path.quadraticCurveTo(hw, hd, hw - r, hd);
  path.lineTo(-hw + r, hd);
  path.quadraticCurveTo(-hw, hd, -hw, hd - r);
  path.lineTo(-hw, -hd + r);
  path.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
}

// A rounded slab (optionally a hollow shell) standing on y = 0, `height` tall.
function slab(w, d, r, height, wall = 0) {
  const shape = new THREE.Shape();
  outline(shape, w, d, r);
  if (wall) {
    const hole = new THREE.Path();
    outline(hole, w - 2 * wall, d - 2 * wall, Math.max(0.01, r - wall));
    shape.holes.push(hole);
  }
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 4 });
  geometry.rotateX(-Math.PI / 2);
  return geometry;   // ExtrudeGeometry is already non-indexed
}

const flat = (geometry) => (geometry.index ? geometry.toNonIndexed() : geometry);
const moved = (geometry, x, y, z) => flat(geometry.clone()).translate(x, y, z);

/* ---------- the four products ---------- */

// Thermoplastic-starch takeaway clamshell with a hinged lid, `open` radians.
function takeawayBox(m, own, open) {
  const W = 1.7;
  const D = 1.2;
  const H = 0.46;
  const group = new THREE.Group();
  const tray = mergeGeometries([slab(W, D, 0.12, H, 0.07), slab(W - 0.04, D - 0.04, 0.1, 0.06)]);
  group.add(new THREE.Mesh(own.keep(tray), m.tps));

  const lidW = W + 0.06;
  const lidD = D + 0.06;
  const parts = [
    moved(slab(lidW, lidD, 0.13, 0.2, 0.07), 0, 0, 0),
    moved(slab(lidW, lidD, 0.13, 0.05), 0, 0.17, 0),
    moved(new THREE.BoxGeometry(W * 0.62, 0.035, 0.05), 0, 0.235, -0.28),
    moved(new THREE.BoxGeometry(W * 0.62, 0.035, 0.05), 0, 0.235, 0),
    moved(new THREE.BoxGeometry(W * 0.62, 0.035, 0.05), 0, 0.235, 0.28),
    moved(new THREE.BoxGeometry(0.3, 0.1, 0.05), 0, 0.09, lidD / 2),   // front latch tab
  ];
  const lid = new THREE.Mesh(own.keep(mergeGeometries(parts)), m.tps);
  // Hinge on the back edge; the lid's own origin moves there so it swings about it.
  const hinge = new THREE.Group();
  hinge.position.set(0, H, -D / 2);
  lid.position.set(0, 0, D / 2);
  hinge.rotation.x = -open;
  hinge.add(lid);
  group.add(hinge);
  return group;
}

// Round hot-food container: tub with a snap-on lid, slightly glossy white.
function cplaTub(m, own) {
  const tub = [[0, 0], [0.46, 0], [0.49, 0.025], [0.58, 0.3], [0.7, 0.66], [0.75, 0.69], [0.75, 0.74],
    [0.69, 0.74], [0.67, 0.68], [0.55, 0.3], [0.45, 0.07], [0, 0.07]];
  const lid = [[0, 0.2], [0.18, 0.2], [0.24, 0.17], [0.4, 0.17], [0.46, 0.2], [0.55, 0.19], [0.72, 0.12],
    [0.79, 0.09], [0.79, 0], [0.7, 0], [0.7, 0.05]];
  const lathe = (points, segments) => own.keep(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), segments));
  const group = new THREE.Group();
  group.add(new THREE.Mesh(lathe(tub, 40), m.cpla));
  const cover = new THREE.Mesh(lathe(lid, 40), m.cpla);
  cover.position.y = 0.67;
  group.add(cover);
  return group;
}

// A roll of translucent PLA film with a sheet unrolling toward the viewer.
function filmRoll(m, own) {
  const group = new THREE.Group();
  const roll = new THREE.Group();
  roll.rotation.z = Math.PI / 2;           // axis along x
  const wound = own.keep(new THREE.CylinderGeometry(0.5, 0.5, 1.2, 40));
  const core = own.keep(new THREE.CylinderGeometry(0.2, 0.2, 1.36, 24, 1, true));
  const inner = own.keep(new THREE.CylinderGeometry(0.34, 0.34, 1.16, 32));
  roll.add(new THREE.Mesh(wound, m.film), new THREE.Mesh(inner, m.film), new THREE.Mesh(core, m.core));
  roll.position.y = 0.5;
  group.add(roll);

  // The sheet leaves the bottom of the roll and lies down, curling up at its free edge.
  const sheet = new THREE.PlaneGeometry(1.2, 1.7, 1, 20);
  const p = sheet.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const s = p.getY(i) + 0.85;            // 0 at the roll, 1.7 at the free edge
    const lift = 0.012 + 0.2 * Math.max(0, s - 1.0) ** 2 + 0.025 * Math.sin(s * 3.2);
    p.setXYZ(i, p.getX(i), lift, s);
  }
  sheet.computeVertexNormals();
  group.add(new THREE.Mesh(own.keep(sheet), m.sheet));
  group.position.z = -0.6;
  const holder = new THREE.Group();
  holder.add(group);
  holder.scale.setScalar(0.85);
  return holder;
}

// A small heap of S-shaped starch-foam loose fill, one instanced draw call.
function foamPile(m, own) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.22, -0.05, 0), new THREE.Vector3(-0.12, 0.07, 0), new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.12, -0.07, 0), new THREE.Vector3(0.22, 0.05, 0),
  ]);
  // A capped tube: the two end spheres hide the open tube ends.
  const radius = 0.085;
  const end = (v) => flat(new THREE.SphereGeometry(radius, 8, 6)).translate(v.x, v.y, v.z);
  const peanut = own.keep(mergeGeometries([
    flat(new THREE.TubeGeometry(curve, 14, radius, 6, false)),
    end(curve.getPoint(0)), end(curve.getPoint(1)),
  ]));
  const count = 46;
  const pile = new THREE.InstancedMesh(peanut, m.foam, count);
  let seed = 11;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const dummy = new THREE.Object3D();
  const tone = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const r = Math.sqrt(rand()) * 0.66;
    const a = rand() * Math.PI * 2;
    dummy.position.set(Math.cos(a) * r, 0.1 + (1 - (r / 0.66) ** 2) * 0.3 + rand() * 0.05, Math.sin(a) * r);
    dummy.rotation.set(rand() * 3.14, rand() * 6.28, rand() * 3.14);
    dummy.scale.setScalar(0.9 + rand() * 0.25);
    dummy.updateMatrix();
    pile.setMatrixAt(i, dummy.matrix);
    pile.setColorAt(i, tone.setHSL(0.11, 0.35, 0.86 + rand() * 0.1));
  }
  own.keep({ dispose: () => pile.dispose() });
  const group = new THREE.Group();
  group.add(pile);
  return group;
}

// A small order: boxes stacked and offset, as they would arrive on a pallet.
function boxStack(m, own) {
  const group = new THREE.Group();
  const one = takeawayBox(m, own, 0);
  const layout = [[-0.55, 0, -0.1, 0.05], [0.55, 0, 0.05, -0.08], [-0.02, 0.5, 0, 0.1]];
  for (const [x, y, z, turn] of layout) {
    const box = one.clone();
    box.position.set(x, y, z);
    box.rotation.y = turn;
    group.add(box);
  }
  group.scale.setScalar(0.82);
  return group;
}

const BUILDERS = {
  box: (m, own) => takeawayBox(m, own, 0.62),
  cpla: cplaTub,
  film: filmRoll,
  foam: foamPile,
  stack: boxStack,
};

// One item on its round display plate: { holder, turntable } where only the turntable spins.
function buildItem(kind, m, own) {
  const holder = new THREE.Group();
  const plate = new THREE.Mesh(own.keep(new THREE.CylinderGeometry(1, 1, 0.07, 48)), m.plinth);
  plate.position.y = 0.035;
  const ring = new THREE.Mesh(own.keep(new THREE.TorusGeometry(1, 0.02, 6, 64)), m.ring);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.075;
  const turntable = new THREE.Group();
  turntable.position.y = 0.07;
  turntable.add(BUILDERS[kind](m, own));
  holder.add(plate, ring, turntable);
  return { holder, turntable };
}

/* ---------- the display in the city ---------- */

export function createCoraProducts({ scene }) {
  const own = keeper();
  const materials = makeMaterials(own);
  const root = new THREE.Group();
  root.name = 'cora-products';
  root.visible = false;
  scene.add(root);

  const items = new Map();      // kind -> { holder, turntable }, built on first use
  let shown = null;
  let age = 0;
  let scale = 0;
  let night = 0;

  function item(kind) {
    if (!items.has(kind)) {
      const made = buildItem(kind, materials, own);
      made.holder.visible = false;
      root.add(made.holder);
      items.set(kind, made);
    }
    return items.get(kind);
  }

  // display: { items, position, scale, right } from miniature-route.js, or null to hide.
  function show(display, slide) {
    // Which products stand on which slide of the investor pitch (slides 3 and the rest: none).
    const wanted = slide === undefined ? display?.items : SLIDE_ITEMS[slide];
    shown = display && wanted
      ? { ...display, items: wanted, scale: display.scale * Math.min(1, Math.max(0.6, display.items.length / wanted.length)) }
      : null;
    age = 0;
    for (const { holder } of items.values()) holder.visible = false;
    if (!shown) {
      root.visible = false;
      return;
    }
    shown.items.forEach((kind, i) => {
      const { holder } = item(kind);
      const offset = (i - (shown.items.length - 1) / 2) * SPACING;
      holder.position.set(shown.right[0] * offset, 0, shown.right[2] * offset);
      holder.visible = true;
    });
    root.position.fromArray(shown.position);
    scale = 0;
    root.scale.setScalar(1e-4);
    root.visible = false;
  }

  function update(dt, nightness = 0) {
    if (!shown) return;
    age += dt;
    const t = Math.min(1, Math.max(0, (age - POP_DELAY) / POP_TIME));
    root.visible = t > 0;
    scale = shown.scale * (t < 1 ? backOut(t) : 1);
    root.scale.setScalar(Math.max(scale, 1e-4));
    for (const { turntable, holder } of items.values()) {
      if (holder.visible) turntable.rotation.y += dt * SPIN;
    }
    // The shared environment light fades with the city at night; keep the products readable.
    if (Math.abs(nightness - night) > 0.01) {
      night = nightness;
      for (const material of Object.values(materials)) {
        if (material.isMeshBasicMaterial) continue;
        material.envMapIntensity = 1 - 0.55 * night;
        if (material.emissive) {
          material.emissive.set(material === materials.cpla || material === materials.plinth ? 0x303840 : 0x2e2a20);
          material.emissiveIntensity = 0.55 * night;
        }
      }
    }
  }

  function dispose() {
    scene.remove(root);
    own.dispose();
    items.clear();
    shown = null;
  }

  return { show, update, dispose };
}

// A single item on a plain stage for rendering product shots; the caller owns the result.
export function buildProductShot(kind) {
  const own = keeper();
  const { holder, turntable } = buildItem(kind, makeMaterials(own), own);
  return { group: holder, turntable, dispose: () => own.dispose() };
}
