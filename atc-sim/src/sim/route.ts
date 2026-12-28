import type { Route } from "./types";
import { add, dist, len, scale, sub, type Vec2 } from "./vec";

/**
 * Polyline route, parameterised by arc length.
 * Uses nearest-point projection plus look-ahead instead of "waypoint reached" checks, so aircraft can never circle a waypoint.
 */
class PolylineRoute implements Route {
  readonly points: Vec2[];
  readonly total: number;
  minS = 0;
  /** Where a route crosses itself, only the next stretch counts. Otherwise a circle would be skipped at its start. */
  windowM = Infinity;
  loop?: { untilS: number; rest: Vec2[] };
  private cum: number[];

  constructor(points: Vec2[]) {
    const pts: Vec2[] = [];
    for (const p of points) {
      const last = pts[pts.length - 1];
      if (!last || dist(last, p) > 0.5) pts.push(p);
    }
    this.points = pts;
    this.cum = [0];
    for (let i = 1; i < pts.length; i++) {
      this.cum.push((this.cum[i - 1] as number) + dist(pts[i - 1] as Vec2, pts[i] as Vec2));
    }
    this.total = this.cum[this.cum.length - 1] ?? 0;
  }

  private projectRaw(p: Vec2): number {
    let best = Infinity;
    let bestS = 0;
    for (let i = 0; i < this.points.length - 1; i++) {
      const a = this.points[i] as Vec2;
      const b = this.points[i + 1] as Vec2;
      const ab = sub(b, a);
      const l2 = ab.x * ab.x + ab.y * ab.y;
      const t = l2 < 1e-9 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * ab.x + (p.y - a.y) * ab.y) / l2));
      let s = (this.cum[i] as number) + Math.sqrt(l2) * t, q = add(a, scale(ab, t));
      if (this.windowM < Infinity) {
        const from = this.cum[i] as number, to = this.cum[i + 1] as number, low = this.minS - 12, high = this.minS + this.windowM;
        if (to < low || from > high) continue;
        s = Math.max(low, Math.min(high, s)); q = add(a, scale(ab, Math.max(0, Math.min(1, (s - from) / Math.max(1e-9, to - from)))));
      }
      const d = dist(p, q);
      if (d < best) {
        best = d;
        bestS = s;
      }
    }
    return bestS;
  }

  /** Corners still to come */
  ahead(marginM: number): Vec2[] { return this.points.filter((_, i) => i > 0 && this.cum[i]! > this.minS + marginM); }

  project(p: Vec2): number {
    const s = this.projectRaw(p);
    return Math.max(s, this.minS - 12);
  }

  pointAt(s: number): Vec2 {
    const clamped = Math.max(0, Math.min(this.total, s));
    if (this.points.length === 0) return { x: 0, y: 0 };
    if (this.points.length === 1) return this.points[0] as Vec2;
    for (let i = 0; i < this.points.length - 1; i++) {
      const s0 = this.cum[i] as number;
      const s1 = this.cum[i + 1] as number;
      if (clamped <= s1 || i === this.points.length - 2) {
        const segLen = s1 - s0;
        const t = segLen < 1e-9 ? 0 : (clamped - s0) / segLen;
        const a = this.points[i] as Vec2;
        const b = this.points[i + 1] as Vec2;
        return add(a, scale(sub(b, a), t));
      }
    }
    return this.points[this.points.length - 1] as Vec2;
  }

  follow(pos: Vec2, lookaheadM: number) {
    const s = this.project(pos);
    this.minS = Math.max(this.minS, s);
    const targetS = Math.min(this.total, this.minS + lookaheadM);
    return {
      target: this.pointAt(targetS),
      s: this.minS,
      finished: this.minS >= this.total - 1,
      total: this.total,
    };
  }

  remaining(pos: Vec2): number {
    return Math.max(0, this.total - this.project(pos));
  }
}

export function makeRoute(points: Vec2[]): Route {
  return new PolylineRoute(points);
}

/** A full circle first, then the rest of the way */
export function makeLoopRoute(circle: Vec2[], rest: Vec2[], windowM: number): Route {
  const route = new PolylineRoute([...circle, ...rest]); route.windowM = windowM; route.loop = { untilS: routeLength(circle) - 200, rest };
  return route;
}

/** Retain graph waypoints for leases, while rounding the physical track inside the pavement. */
export function makeGroundRoute(points: Vec2[]): Route {
  const route = makeRoute(points), pointAt = route.pointAt.bind(route);
  route.pointAt = (s: number) => {
    let along = 0;
    for (let i = 1; i < route.points.length - 1; i++) {
      const a = route.points[i - 1]!, b = route.points[i]!, c = route.points[i + 1]!;
      const before = dist(a, b), after = dist(b, c); along += before;
      const r = Math.min(18, before * .35, after * .35);
      if (s < along - r || s > along + r || r < 2) continue;
      const p = { x: b.x + (a.x - b.x) * r / before, y: b.y + (a.y - b.y) * r / before };
      const q = { x: b.x + (c.x - b.x) * r / after, y: b.y + (c.y - b.y) * r / after };
      const t = (s - along + r) / (2 * r), u = 1 - t;
      return { x: u * u * p.x + 2 * u * t * b.x + t * t * q.x, y: u * u * p.y + 2 * u * t * b.y + t * t * q.y };
    }
    return pointAt(s);
  };
  return route;
}

/** Evenly spaced samples along the polyline (for the 3D guide line) */
export function sampleRoute(route: Route, stepM: number): Vec2[] {
  const out: Vec2[] = [];
  for (let s = 0; s <= route.total; s += stepM) out.push(route.pointAt(s));
  return out;
}

/** Total length */
export function routeLength(points: Vec2[]): number {
  let l = 0;
  for (let i = 1; i < points.length; i++) l += len(sub(points[i] as Vec2, points[i - 1] as Vec2));
  return l;
}
