/**
 * The room as a real space. Everything in the room lives in metres on one floor
 * plan, and one camera turns those positions into the picture, so the walls,
 * the window, the furniture and the pet all share the same perspective.
 *
 * Floor plan: the two walls meet in the back corner at (0, 0).
 *  - u runs along the LEFT wall (the wall in the plane v = 0), towards the front left.
 *  - v runs along the RIGHT wall (the wall in the plane u = 0), towards the front right.
 *  - y is height above the floor.
 * Pure TypeScript, no React, so the pet's brain and the tests can use it.
 */

export interface RoomSize {
  /** Length of the left wall (along u), metres. */
  A: number;
  /** Length of the right wall (along v), metres. */
  B: number;
  /** Wall height, metres. */
  H: number;
}

export const ROOM: RoomSize = { A: 5.4, B: 5.4, H: 2.7 };
/** How close to a wall the pet (and furniture footprints) may get, metres. */
export const WALL_GAP = 0.18;

/**
 * The camera: a two-point perspective (vertical lines stay vertical, like an
 * architecture photo), standing out on the diagonal and up high, looking at the corner.
 */
const CAM = { u: 12.5, v: 12.5, y: 6.4 };
const YAW = Math.atan2(CAM.v, CAM.u);
/** Forward (towards the corner) and right, in floor-plan coordinates. */
const FWD = { u: -Math.cos(YAW), v: -Math.sin(YAW) };
/** +v goes right on screen, +u goes left. */
const RIGHT = { u: -Math.sin(YAW), v: Math.cos(YAW) };

export interface Projected {
  /** Screen position in camera units (focal length 1); y grows downwards. */
  x: number;
  y: number;
  /** Distance in front of the camera, metres. */
  z: number;
}

export function project(u: number, v: number, y = 0): Projected {
  const du = u - CAM.u;
  const dv = v - CAM.v;
  const z = du * FWD.u + dv * FWD.v;
  const x = du * RIGHT.u + dv * RIGHT.v;
  return { x: x / z, y: (CAM.y - y) / z, z };
}

/** Screen units per metre at a floor point (for sizing things placed there). */
export function scaleAt(u: number, v: number): number {
  return 1 / project(u, v).z;
}

/** The floor point under a screen position (camera units), or null above the horizon. */
export function unprojectFloor(x: number, y: number): { u: number; v: number } | null {
  if (y <= 0.0001) return null;
  const t = CAM.y / y;
  return { u: CAM.u + t * (FWD.u + RIGHT.u * x), v: CAM.v + t * (FWD.v + RIGHT.v * x) };
}

export type Wall = 'left' | 'right';

/** A point on a wall: `s` metres along it from the corner, `h` metres up, `out` metres out into the room. */
export function wallPoint(wall: Wall, s: number, h: number, out = 0): [number, number, number] {
  return wall === 'left' ? [s, out, h] : [out, s, h];
}

export function projectWall(wall: Wall, s: number, h: number, out = 0): Projected {
  const [u, v, y] = wallPoint(wall, s, h, out);
  return project(u, v, y);
}

/** The point on a wall under a screen position: along-wall distance and height. */
export function unprojectWall(wall: Wall, x: number, y: number): { s: number; h: number } | null {
  // Ray: P = CAM + t * (FWD + RIGHT * x) - up * t * y
  const du = FWD.u + RIGHT.u * x;
  const dv = FWD.v + RIGHT.v * x;
  const t = wall === 'left' ? -CAM.v / dv : -CAM.u / du;
  if (!(t > 0)) return null;
  const s = wall === 'left' ? CAM.u + t * du : CAM.v + t * dv;
  return { s, h: CAM.y - t * y };
}

/** Which way a move on the floor looks on screen: 1 = to the right, -1 = to the left. */
export function screenDir(du: number, dv: number): 1 | -1 {
  return du * RIGHT.u + dv * RIGHT.v >= 0 ? 1 : -1;
}

/** A floor step of `m` metres that moves straight right (dir 1) or left (-1) on screen. */
export function screenStep(dir: number, m: number): { du: number; dv: number } {
  return { du: RIGHT.u * dir * m, dv: RIGHT.v * dir * m };
}

/** Bounds of the whole room picture in camera units (walls, floor and their thickness). */
export function roomBounds(room: RoomSize = ROOM) {
  const pts = [
    project(0, 0, room.H + 0.2),
    project(room.A + 0.15, -0.15, room.H),
    project(-0.15, room.B + 0.15, room.H),
    project(room.A + 0.15, room.B + 0.15, -0.2),
    project(room.A + 0.15, -0.15, -0.2),
    project(-0.15, room.B + 0.15, -0.2),
  ];
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

// ---------------------------------------------------------------------------
// Footprints and walking

export interface Rect {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}

export const rectAt = (u: number, v: number, fu: number, fv: number): Rect => ({
  u0: u - fu / 2,
  v0: v - fv / 2,
  u1: u + fu / 2,
  v1: v + fv / 2,
});

export const overlaps = (a: Rect, b: Rect, pad = 0) =>
  a.u0 < b.u1 + pad && b.u0 < a.u1 + pad && a.v0 < b.v1 + pad && b.v0 < a.v1 + pad;

export const insideRoom = (r: Rect, room: RoomSize = ROOM, gap = 0.02) =>
  r.u0 >= gap && r.v0 >= gap && r.u1 <= room.A - gap && r.v1 <= room.B - gap;

export const clampToFloor = (u: number, v: number, room: RoomSize = ROOM, gap = WALL_GAP + 0.1): [number, number] => [
  Math.max(gap, Math.min(room.A - gap, u)),
  Math.max(gap, Math.min(room.B - gap, v)),
];

const CELL = 0.2;

/**
 * A walking grid over the floor. Furniture footprints block cells; paths go
 * around them with A* and are then straightened where the way is clear.
 */
export class FloorNav {
  readonly nu: number;
  readonly nv: number;
  private blocked: Uint8Array;

  constructor(
    blockers: Rect[],
    readonly room: RoomSize = ROOM,
  ) {
    this.nu = Math.round(room.A / CELL);
    this.nv = Math.round(room.B / CELL);
    this.blocked = new Uint8Array(this.nu * this.nv);
    const pad = 0.12; // the pet is not a point
    for (let i = 0; i < this.nu; i++)
      for (let j = 0; j < this.nv; j++) {
        const cu = (i + 0.5) * CELL;
        const cv = (j + 0.5) * CELL;
        const nearWall = cu < WALL_GAP || cv < WALL_GAP || cu > room.A - WALL_GAP || cv > room.B - WALL_GAP;
        const inFurniture = blockers.some((r) => cu > r.u0 - pad && cu < r.u1 + pad && cv > r.v0 - pad && cv < r.v1 + pad);
        if (nearWall || inFurniture) this.blocked[i * this.nv + j] = 1;
      }
  }

  private cellOf(u: number, v: number): [number, number] {
    return [Math.max(0, Math.min(this.nu - 1, Math.floor(u / CELL))), Math.max(0, Math.min(this.nv - 1, Math.floor(v / CELL)))];
  }

  isFree(u: number, v: number): boolean {
    const [i, j] = this.cellOf(u, v);
    return !this.blocked[i * this.nv + j];
  }

  /** The nearest free floor point to (u, v). */
  nearestFree(u: number, v: number): [number, number] {
    if (this.isFree(u, v)) return [u, v];
    const [ci, cj] = this.cellOf(u, v);
    for (let r = 1; r < Math.max(this.nu, this.nv); r++) {
      let best: [number, number] | null = null;
      let bestD = Infinity;
      for (let i = ci - r; i <= ci + r; i++)
        for (let j = cj - r; j <= cj + r; j++) {
          if (i < 0 || j < 0 || i >= this.nu || j >= this.nv) continue;
          if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r || this.blocked[i * this.nv + j]) continue;
          const p: [number, number] = [(i + 0.5) * CELL, (j + 0.5) * CELL];
          const d = Math.hypot(p[0] - u, p[1] - v);
          if (d < bestD) {
            bestD = d;
            best = p;
          }
        }
      if (best) return best;
    }
    return [u, v];
  }

  /** True if a straight walk from a to b crosses no blocked cell. */
  clear(a: [number, number], b: [number, number]): boolean {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (CELL / 2));
    for (let k = 1; k < n; k++) {
      const t = k / n;
      if (!this.isFree(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) return false;
    }
    return true;
  }

  /**
   * Waypoints from `from` to `to` (excluding `from`). The end point itself may
   * be inside furniture (a bed, a litter box): the pet walks the last stretch in.
   */
  path(from: [number, number], to: [number, number]): [number, number][] {
    if (this.clear(from, to)) return [to];
    const start = this.cellOf(...this.nearestFree(from[0], from[1]));
    const goalFree = this.nearestFree(to[0], to[1]);
    const goal = this.cellOf(goalFree[0], goalFree[1]);
    const nv = this.nv;
    const idx = (i: number, j: number) => i * nv + j;
    const g = new Float32Array(this.nu * nv).fill(Infinity);
    const came = new Int32Array(this.nu * nv).fill(-1);
    const open: number[] = [idx(...start)];
    g[open[0]] = 0;
    const h = (n: number) => Math.hypot(Math.floor(n / nv) - goal[0], (n % nv) - goal[1]);
    const goalIdx = idx(...goal);
    let found = false;
    let guard = 0;
    while (open.length && guard++ < 20000) {
      let bi = 0;
      for (let k = 1; k < open.length; k++) if (g[open[k]] + h(open[k]) < g[open[bi]] + h(open[bi])) bi = k;
      const cur = open.splice(bi, 1)[0];
      if (cur === goalIdx) {
        found = true;
        break;
      }
      const ci = Math.floor(cur / nv);
      const cj = cur % nv;
      for (let di = -1; di <= 1; di++)
        for (let dj = -1; dj <= 1; dj++) {
          if (!di && !dj) continue;
          const ni = ci + di;
          const nj = cj + dj;
          if (ni < 0 || nj < 0 || ni >= this.nu || nj >= nv) continue;
          const n = idx(ni, nj);
          if (this.blocked[n]) continue;
          if (di && dj && (this.blocked[idx(ci + di, cj)] || this.blocked[idx(ci, cj + dj)])) continue;
          const ng = g[cur] + (di && dj ? Math.SQRT2 : 1);
          if (ng < g[n]) {
            g[n] = ng;
            came[n] = cur;
            if (!open.includes(n)) open.push(n);
          }
        }
    }
    if (!found) return [to];
    const cells: [number, number][] = [];
    for (let n = goalIdx; n !== -1 && n !== idx(...start); n = came[n]) cells.unshift([(Math.floor(n / nv) + 0.5) * CELL, ((n % nv) + 0.5) * CELL]);
    cells.push(to);
    // Straighten: skip waypoints that can be seen past.
    const out: [number, number][] = [];
    let at = from;
    let k = 0;
    while (k < cells.length) {
      let far = k;
      for (let m = cells.length - 1; m > k; m--)
        if (this.clear(at, cells[m])) {
          far = m;
          break;
        }
      out.push(cells[far]);
      at = cells[far];
      k = far + 1;
    }
    return out;
  }

  /** A random free floor point. */
  randomFree(rand: () => number): [number, number] {
    for (let n = 0; n < 40; n++) {
      const u = WALL_GAP + 0.2 + rand() * (this.room.A - 2 * WALL_GAP - 0.4);
      const v = WALL_GAP + 0.2 + rand() * (this.room.B - 2 * WALL_GAP - 0.4);
      if (this.isFree(u, v)) return [u, v];
    }
    return this.nearestFree(this.room.A / 2, this.room.B / 2);
  }
}
