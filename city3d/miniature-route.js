// Camera design for Cora City. The model sits in front of the city's southern edge, so every
// resting shot looks north across it. Slides differ in side, height, distance and lens; the
// diagram board and product display are then placed from the camera, so they always land on the
// right of the frame, clear of the glass panel (left) and the control bar (bottom).

const ASPECT = 16 / 9;          // the composition is designed for a widescreen window
const BOARD_WIDTH = 20;         // diagrams3d authors boards 20 units wide and 13 tall
const BOARD_RATIO = 13 / 20;
const MIN_DISPLAY_HEIGHT = 2.4;  // lowest a framed hero display may sit; the ground is at 0
const BELOW_BOARD = [0, 2.2, 1.2]; // a display under the board: offset from the board's x, plate height, z
const MAX_SCALE = 1.35;
const BOARD_OFFSET = [6.43, 0.32, 0.95];   // board position relative to the station centre

// The opening: a low sweep in from the south-west, along the front of the city, rising to reveal
// it, then settling toward slide 1. The route continues into slide 1's resting shot.
export const miniatureFlyover = [
  { position: [-92, 7.5, 98], target: [-32, 4, 32], fov: 54 },
  { position: [-64, 8.5, 78], target: [-22, 4, 28], fov: 54 },
  { position: [-30, 11, 62], target: [-4, 4, 26], fov: 52 },
  { position: [6, 20, 64], target: [2, 3, 18], fov: 50 },
  { position: [18, 31, 56], target: [0, 3, 12], fov: 49 },
  { position: [-8, 28, 52], target: [-18, 4, 24], fov: 50 },
];

// Resting shot per slide. side/rise/back place the camera from its station centre (x, height, z);
// ndc is where the board (or the aim point) sits in the frame: x -1..1 left to right, y -1..1 bottom
// to top. Slides without a board use wide glass, so their aim point sits further right.
const SHOTS = {
  1: { side: -6, rise: 8.5, back: 11, fov: 52, ndc: [0.6, 0.18], aim: [2, 0.9, -2], products: { items: ['box'], ndc: [0.52, -0.12], size: 0.34 } },
  2: { side: 1.5, rise: 3.6, back: 8, fov: 44, ndc: [0.66, 0.1] },
  3: { side: -4, rise: 7, back: 13.5, fov: 56, ndc: [0.5, 0.4], products: { items: ['box', 'film', 'foam'], below: true, size: 0.4 } },
  4: { side: 3.2, rise: 5.6, back: 9.5, fov: 44, ndc: [0.5, 0.42], products: { items: ['cpla', 'box'], below: true, size: 0.4 } },
  5: { side: -7, rise: 10.5, back: 12, fov: 50, ndc: [0.66, 0.05] },
  6: { side: 2.5, rise: 3.2, back: 11, fov: 48, ndc: [0.5, 0.4], products: { items: ['stack'], below: true, size: 0.4 } },
  7: { side: 0, rise: 7.5, back: 15, fov: 56, ndc: [0.52, 0.0] },
  8: { side: -4, rise: 6.5, back: 10.5, fov: 48, ndc: [0.52, 0.04] },
  9: { side: -3.5, rise: 5.2, back: 8.5, fov: 48, ndc: [0.66, 0.2] },
};

// Finale: a high pull-back from the north-west corner, taking in the whole city.
const FINALE = { position: [-74, 66, -52], aim: [8, 0, 8], fov: 48, ndc: [0.7, 0.05] };

// Chapter changes take a long, calm route over a different part of the model. The waypoints shape
// the flight only; they never change a resting composition. Keep them at least 24 above the roofs
// when they cross the city.
const SCENIC_TURNS = new Map([
  [3, {
    via: [[-24, 30, 12], [-16, 31, 8], [-9, 28, 16]],
    lookVia: [[-20, 3, 2], [-14, 3, -2], [-8, 3, 10]],
  }],
  [5, {
    via: [[-8, 22, 50], [0, 25, 54], [4, 21, 48]],
    lookVia: [[-6, 5, 26], [2, 5, 24], [8, 6, 24]],
  }],
  [7, {
    via: [[10, 30, 10], [20, 31, 6], [25, 27, 14]],
    lookVia: [[12, 4, 2], [22, 4, -2], [24, 5, 14]],
  }],
  [8, {
    via: [[28, 30, 30], [20, 31, 22], [11, 28, 24]],
    lookVia: [[22, 5, 14], [14, 7, 14], [9, 9, 12]],
  }],
  [9, {
    via: [[2, 33, 14], [14, 35, 2], [26, 30, 8]],
    lookVia: [[4, 3, 2], [18, 3, -8], [26, 4, -6]],
  }],
]);

const tan = (degrees) => Math.tan((degrees * Math.PI) / 360);

// Look direction that puts `point` at ndc [x, y] in a frame with vertical field of view `fov`.
function aimTarget(position, point, fov, [ndcX, ndcY]) {
  const dx = point[0] - position[0];
  const dy = point[1] - position[1];
  const dz = point[2] - position[2];
  const flat = Math.hypot(dx, dz);
  const heading = Math.atan2(dx, -dz) - Math.atan(ndcX * tan(fov) * ASPECT);
  const pitch = Math.atan2(dy, flat) - Math.atan(ndcY * tan(fov));
  const reach = 14;
  return [
    position[0] + Math.sin(heading) * Math.cos(pitch) * reach,
    position[1] + Math.sin(pitch) * reach,
    position[2] - Math.cos(heading) * Math.cos(pitch) * reach,
  ];
}

// World position, scale and spread direction of a product display: either framed at `ndc` at the
// depth of `point` (the board), or hung just below the board. `size` is the share of the frame
// height an item may use.
function displayAt(position, target, fov, point, { items, ndc: [nx, ny] = [0, 0], size, below }) {
  const f = target.map((v, i) => v - position[i]);
  const len = Math.hypot(...f);
  f.forEach((v, i) => { f[i] = v / len; });
  const right = [-f[2], 0, f[0]];
  const flat = Math.hypot(right[0], right[2]);
  right[0] /= flat;
  right[2] /= flat;
  const up = [
    right[1] * f[2] - right[2] * f[1],
    right[2] * f[0] - right[0] * f[2],
    right[0] * f[1] - right[1] * f[0],
  ];
  const depth = point.reduce((sum, v, i) => sum + (v - position[i]) * f[i], 0);
  const half = depth * tan(fov);
  const at = below
    ? [point[0] + BELOW_BOARD[0], BELOW_BOARD[1], point[2] + BELOW_BOARD[2]]
    : position.map((v, i) => v + f[i] * depth + right[i] * nx * half * ASPECT + up[i] * ny * half);
  at[1] = Math.max(at[1], below ? BELOW_BOARD[1] : MIN_DISPLAY_HEIGHT);   // never sink the plates into the ground
  // One item is about 1.6 units across; a row also may not exceed a third of the frame width.
  const row = items.length * 2.2;
  const scale = Math.min(MAX_SCALE, (size * 2 * half) / 1.6, (0.34 * 2 * half * ASPECT) / row);
  return { items, position: at, scale, right };
}

export function miniatureRoute(stops, stations) {
  const bySlide = new Map(stations.flatMap((s) => s.slides.map((n) => [n, s])));
  const last = stops.at(-1).slide;
  return stops.map((stop, i) => {
    const station = bySlide.get(stop.slide);
    if (!station) throw new Error(`Miniature city: no screen for ${stop.id}`);
    const { id, centre: [x, height, z] } = station;
    const previous = bySlide.get(stops[i - 1]?.slide);
    const stationChange = Boolean(previous) && previous !== station;
    const finale = stop.slide === last;
    const shot = finale ? FINALE : SHOTS[stop.slide];
    if (!shot) throw new Error(`Miniature city: no camera shot for ${stop.id}`);

    const panel = [x + BOARD_OFFSET[0], height + BOARD_OFFSET[1], z + BOARD_OFFSET[2]];
    const position = finale ? shot.position : [x + shot.side, height + shot.rise, z + shot.back];
    const aim = finale ? shot.aim : shot.aim ? [x + shot.aim[0], height + shot.aim[1], z + shot.aim[2]] : panel;
    const target = aimTarget(position, aim, shot.fov, shot.ndc);

    const scenic = finale ? {
      via: [[36, 36, -30], [-6, 54, -58]], lookVia: [[22, 2, -4], [2, 0, 0]],
    } : stationChange && SCENIC_TURNS.get(stop.slide);
    // Between stations without a scenic route, rise above the roofs rather than cut through them.
    const crossing = stationChange && previous.centre[2] !== z;
    const via = scenic?.via ?? (crossing ? [
      [previous.centre[0], 26, previous.centre[2] + 9],
      [position[0], 26, position[2]],
    ] : undefined);

    let diagram = null;
    if (!finale && !shot.aim) {
      // The board hangs at the panel point and turns to face the camera. Its width follows the
      // distance, so it fills about a third of the frame height whatever the lens.
      const depth = Math.hypot(panel[0] - position[0], panel[1] - position[1], panel[2] - position[2]);
      const width = Math.max(3.6, Math.min(6.2, (0.34 * 2 * depth * tan(shot.fov)) / BOARD_RATIO));
      diagram = { position: panel, facing: position, width: Math.min(width, BOARD_WIDTH) };
    }
    return {
      ...stop,
      billboard: id,
      position,
      target,
      fov: shot.fov,
      // Slide changes inside a station and ordinary hops are level tracks; the long routes are
      // reserved for chapter turns and the finale.
      move: scenic ? 'fly' : 'track',
      duration: scenic ? 8.5 : stationChange ? 4.2 : 3.2,
      via,
      lookVia: scenic?.lookVia,
      diagram,
      products: shot.products ? displayAt(position, target, shot.fov, panel, shot.products) : null,
    };
  });
}
