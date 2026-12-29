import * as THREE from "three";
import type { LineShape } from "../data/surroundings";
import type { Vec2 } from "../sim/vec";

/** Woods are looked up in a coarse picture of the land, which is far quicker than asking every outline for every tree. */
const CELL_M = 12, REACH_M = 12_000, SIDE = 2 * REACH_M / CELL_M;
const cell = (metres: number) => Math.floor((metres + REACH_M) / CELL_M);
/** Every tree stands on a grid with this spacing. Only every second and every fourth one is drawn further away, a little wider. */
const GRID_M = 12;
/** Up to where each kind of tree is drawn: all of them, every second, every fourth */
const FULL: [number, number, number] = [700, 2_000, 4_800], SIMPLE: [number, number, number] = [0, 900, 3_000];
const SOFT_M = 160, NEAR_M = 420, MOVED_M = 120;

export interface Tree { x: number; y: number; width: number; tall: number; shade: number; near: boolean }

/** Which places carry trees */
export class WoodMap {
  private readonly cells = new Uint8Array(SIDE * SIDE);

  /** Fills an outline with or without trees, row by row. Holes keep what was there. */
  area(rings: Vec2[][], wooded: boolean): void {
    const ys = rings[0]!.map((p) => p.y), top = Math.min(SIDE - 1, cell(Math.max(...ys)));
    for (let row = Math.max(0, cell(Math.min(...ys))); row <= top; row++) {
      const y = (row + .5) * CELL_M - REACH_M, cuts: number[] = [];
      for (const ring of rings) ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]!; if ((a.y > y) !== (b.y > y)) cuts.push(a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y)); });
      cuts.sort((a, b) => a - b);
      for (let i = 0; i + 1 < cuts.length; i += 2) { const from = Math.max(0, Math.ceil((cuts[i]! + REACH_M) / CELL_M - .5)), to = Math.min(SIDE - 1, Math.floor((cuts[i + 1]! + REACH_M) / CELL_M - .5)); if (to >= from) this.cells.fill(wooded ? 1 : 0, row * SIDE + from, row * SIDE + to + 1); }
    }
  }
  /** Roads, railways and rivers cut an aisle. */
  aisle({ points }: LineShape): void {
    points.slice(1).forEach((b, i) => { const a = points[i]!, steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (CELL_M / 2)); for (let n = 0; n <= steps; n++) this.clear(a.x + (b.x - a.x) * n / (steps || 1), a.y + (b.y - a.y) * n / (steps || 1)); });
  }
  private clear(x: number, y: number): void { const column = cell(x), row = cell(y); if (column >= 0 && row >= 0 && column < SIDE && row < SIDE) this.cells[row * SIDE + column] = 0; }
  has(x: number, y: number): boolean { const column = cell(x), row = cell(y); return column >= 0 && row >= 0 && column < SIDE && row < SIDE && this.cells[row * SIDE + column] === 1; }
}

/** The same number for the same place, so a tree stays where it is when the picture is made again. */
const chance = (i: number, j: number, salt: number): number => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(salt, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };

/** Trees around a point on the ground: dense close by, sparse and wide further away. */
export function treesAround(woods: WoodMap, at: Vec2, detailed: boolean): Tree[] {
  const reach = detailed ? FULL : SIMPLE, trees: Tree[] = [];
  for (let level = 0; level < 3; level++) {
    const step = 2 ** level, far = reach[level]!, n = Math.ceil(far / (GRID_M * step)), ci = Math.round(at.x / (GRID_M * step)), cj = Math.round(at.y / (GRID_M * step));
    for (let gi = ci - n; gi <= ci + n; gi++) for (let gj = cj - n; gj <= cj + n; gj++) {
      if (level < 2 && gi % 2 === 0 && gj % 2 === 0) continue; // belongs to a coarser level
      const i = gi * step, j = gj * step, x = (i + (chance(i, j, 1) - .5) * .9 * step) * GRID_M, y = (j + (chance(i, j, 2) - .5) * .9 * step) * GRID_M, away = Math.hypot(x - at.x, y - at.y);
      if (away >= far || !woods.has(x, y)) continue;
      const shown = Math.min(1, (far - away) / SOFT_M), wide = 1 + Math.min(1, Math.max(0, (away - 500) / 2_000)) * 1.5, shade = chance(i, j, 3);
      trees.push({ x, y, width: (4.6 + chance(i, j, 4) * 2.6) * wide * shown, tall: (8.5 + chance(i, j, 5) * 5.5) * shown, shade, near: away < NEAR_M });
    }
  }
  return trees;
}

/** Real trees near the viewer. They are planted anew whenever the viewer has moved on. */
export class Forest {
  readonly root = new THREE.Group();
  private readonly material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, envMapIntensity: .25 });
  private at: Vec2 | null = null;

  constructor(private readonly woods: WoodMap, private readonly detailed: boolean) { this.root.name = "forest"; }

  update({ x, z }: THREE.Vector3): void {
    if (this.at && Math.hypot(this.at.x - x, this.at.y + z) < MOVED_M) return;
    this.at = { x, y: -z }; this.clear();
    const all = treesAround(this.woods, this.at, this.detailed), dummy = new THREE.Object3D(), color = new THREE.Color();
    for (const near of [true, false]) {
      const trees = all.filter((tree) => tree.near === near); if (!trees.length) continue;
      const crowns = new THREE.InstancedMesh(near ? new THREE.SphereGeometry(1, 9, 6) : new THREE.IcosahedronGeometry(1, 0), this.material, trees.length);
      trees.forEach(({ x, y, width, tall, shade }, i) => {
        dummy.position.set(x, tall * .5, -y); dummy.rotation.set(0, shade * 6, 0); dummy.scale.set(width, tall * .56, width * (.8 + shade * .3)); dummy.updateMatrix();
        crowns.setMatrixAt(i, dummy.matrix); crowns.setColorAt(i, color.setHSL(.25 + shade * .04, .38 + shade * .08, .075 + shade * .04));
      });
      crowns.receiveShadow = true; crowns.name = "forest-trees"; crowns.computeBoundingSphere(); this.root.add(crowns);
    }
  }
  private clear(): void { for (const old of [...this.root.children] as THREE.InstancedMesh[]) { this.root.remove(old); old.geometry.dispose(); old.dispose(); } }
  dispose(): void { this.clear(); this.material.dispose(); }
}
