import * as THREE from "three";
import type { AirportDef } from "../sim/types";
import type { Vec2 } from "../sim/vec";

/** Five stripes, each one stands up at another 3 knots: straight out from 15 knots on (FAA AC 150/5345-27). */
const STRIPES = 5, KT_PER_STRIPE = 3, HANGING_DEG = 82;
/** Degrees below the horizon of each stripe, seen from the pole */
export const droops = (windKt: number): number[] => Array.from({ length: STRIPES }, (_, i) => { const up = Math.min(1, Math.max(0, windKt / KT_PER_STRIPE - i)); return HANGING_DEG * (1 - up * up * (3 - 2 * up)); });

const inside = (p: Vec2, outline: Vec2[]): boolean => outline.reduce((odd, a, i) => { const b = outline[(i + 1) % outline.length]!; return a.y > p.y !== b.y > p.y && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x ? !odd : odd; }, false);
/** Where the map knows no windsock: half way along the runway, on the side without stands and as far out as the field allows. Estimated. */
export function windsockSpot({ scenery, runways, stands }: AirportDef): Vec2 {
  if (!scenery) return { x: 1050, y: -100 }; if (scenery.windsock) return scenery.windsock;
  const { threshold: a, end: b, widthM } = runways[0]!, length = Math.hypot(b.x - a.x, b.y - a.y), out = { x: -(b.y - a.y) / length, y: (b.x - a.x) / length }, middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const side = Math.sign(stands.reduce((sum, { pos }) => sum + (pos.x - middle.x) * out.x + (pos.y - middle.y) * out.y, 0)) > 0 ? -1 : 1, at = (m: number): Vec2 => ({ x: middle.x + out.x * side * m, y: middle.y + out.y * side * m });
  for (let m = 45; m > widthM / 2 + 15; m -= 3) if (!scenery.boundary || inside(at(m + 4), scenery.boundary)) return at(m);
  return at(widthM / 2 + 15);
}

export class Windsock {
  readonly root = new THREE.Group();
  private readonly sock = new THREE.Group();
  private readonly joints: THREE.Group[] = [];

  constructor(airport?: AirportDef) {
    // Small fields have the usual cone of 3.6 m on a pole of 6 m. The one of the large airport is bigger than life, so that it can be read from the tower.
    const small = !!airport?.scenery, at = airport ? windsockSpot(airport) : { x: 1050, y: -100 }, size = small ? .36 : 1, height = small ? 6 : 13;
    const steel = new THREE.MeshStandardMaterial({ color: 0xc4ced0, roughness: .55, metalness: .55 }), cloth = [0xf16c32, 0xf4eee0].map((color) => new THREE.MeshStandardMaterial({ color, roughness: .85, side: THREE.DoubleSide }));
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.24 * size, .3 * size, height, 8), steel); pole.position.y = height / 2; this.root.add(pole);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.02, .06, 6, 20), steel); ring.rotation.y = Math.PI / 2; ring.position.x = .4;
    this.sock.position.y = height; this.sock.scale.setScalar(size); this.sock.add(ring); this.root.add(this.sock);
    let parent: THREE.Object3D = this.sock;
    for (let i = 0; i < STRIPES; i++) {
      const joint = new THREE.Group(); joint.position.x = i ? 2 : .4; parent.add(joint); this.joints.push(joint); parent = joint;
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(.88 - i * .14, 1.02 - i * .14, 2, 12, 1, true), cloth[i % 2]); stripe.rotation.z = -Math.PI / 2; stripe.position.x = 1; joint.add(stripe);
    }
    this.root.position.set(at.x, 0, -at.y); this.root.name = "windsock";
  }

  /** Depends on simulation time only, so it rests while the game is paused. */
  update(dirDeg: number, windKt: number, time: number): void {
    const lively = Math.min(1, windKt / 12); this.sock.rotation.y = (90 - (dirDeg + 180)) * Math.PI / 180 + Math.sin(time * 2.6) * .06 * lively;
    const down = droops(windKt); this.joints.forEach((joint, i) => { joint.rotation.z = -(down[i]! - (i ? down[i - 1]! : 0)) * Math.PI / 180 + Math.sin(time * 5 - i * 1.1) * .035 * lively; });
  }
}
