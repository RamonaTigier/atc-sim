import * as THREE from "three";
import type { AreaKind } from "../data/surroundings";

export const AREA_COLOR: Record<AreaKind, number> = { settled: 0x5c6748, crop: 0x827745, meadow: 0x55693a, scrub: 0x43582c, wood: 0x26341d, water: 0x1f3a48 };

/** Collects coloured triangles, so thousands of shapes become a handful of draw calls. */
export class Triangles {
  private position: number[] = [];
  private color: number[] = [];
  private tint = new THREE.Color();
  add(points: [number, number, number][], color: number, shade = 1): void { this.tint.setHex(color).multiplyScalar(shade); for (const p of points) { this.position.push(...p); this.color.push(this.tint.r, this.tint.g, this.tint.b); } }
  mesh(material: THREE.Material): THREE.Mesh {
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.position, 3)); geometry.setAttribute("color", new THREE.Float32BufferAttribute(this.color, 3)); geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material); mesh.receiveShadow = true; return mesh;
  }
}
