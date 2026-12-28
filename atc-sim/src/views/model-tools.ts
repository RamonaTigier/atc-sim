import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { LightPeriod } from "./lighting";
import { projectPavementUV } from "./surface-textures";

/** Parts that every airport model needs. */
export function grassTerrain(): { terrain: THREE.Mesh; grass: THREE.MeshStandardMaterial } {
  const pixels = new Uint8Array(128 * 128 * 4);
  let seed = 71421;
  for (let i = 0; i < 128 * 128; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const value = 155 + (seed >>> 26) * .32 + Math.sin(i % 128 / 7) * 3;
    pixels.set([value * .93, value, value * .82, 255], i * 4);
  }
  const grassTexture = new THREE.DataTexture(pixels, 128, 128);
  grassTexture.colorSpace = THREE.SRGBColorSpace; grassTexture.wrapS = grassTexture.wrapT = THREE.RepeatWrapping;
  grassTexture.magFilter = THREE.LinearFilter; grassTexture.minFilter = THREE.LinearMipmapLinearFilter; grassTexture.generateMipmaps = true; grassTexture.needsUpdate = true;
  const grass = new THREE.MeshStandardMaterial({ color: 0x9eae87, map: grassTexture, roughness: 1, vertexColors: true });
  grass.userData.worldTile = 52;
  // Large two-triangle ground planes lose depth interpolation precision at low
  // camera angles. Tessellation keeps nearby pavement above the terrain.
  const terrain = new THREE.Mesh(new THREE.PlaneGeometry(90000, 90000, 256, 256), grass);
  const groundPoints = terrain.geometry.getAttribute("position"), colors = new Float32Array(groundPoints.count * 3);
  for (let i = 0; i < groundPoints.count; i++) {
    const x = groundPoints.getX(i), z = groundPoints.getY(i);
    const shade = .89 + Math.sin(x / 1100 + Math.cos(z / 670)) * .06 + Math.sin(z / 550 + x / 1700) * .035;
    colors.set([shade, shade, shade], i * 3);
  }
  terrain.geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  terrain.name = "terrain";
  terrain.rotation.x = -Math.PI / 2; terrain.position.y = -.18; terrain.receiveShadow = true;
  return { terrain, grass };
}

/** Position in airport coordinates, z pointing north */
export interface Lamp { x: number; z: number; color: "white" | "blue" | "green" | "red" }

export function lampLights(lamps: Lamp[], period: LightPeriod): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  const lampColors: Record<string, number> = { white: 0xffe6b3, blue: 0x419ce1, green: 0x63e6aa, red: 0xff7663 };
  for (const color of Object.keys(lampColors)) {
    const positions = lamps.filter((p) => p.color === color); if (!positions.length) continue;
    const instanced = new THREE.InstancedMesh(new THREE.SphereGeometry(.3, 5, 4), new THREE.MeshBasicMaterial({ color: lampColors[color] }), positions.length);
    positions.forEach((p, i) => instanced.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, .55, -p.z))); out.push(instanced);
  }
  {
    // Small screen-sized halos keep distant runway lights readable; one draw call for all colors.
    // By day they stay dark until fog or rain calls for them.
    const canvas = document.createElement("canvas"); canvas.width = canvas.height = 32; const g = canvas.getContext("2d")!;
    const radial = g.createRadialGradient(16, 16, 0, 16, 16, 16); radial.addColorStop(0, "rgba(255,255,255,1)"); radial.addColorStop(.2, "rgba(255,255,255,.65)"); radial.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = radial; g.fillRect(0, 0, 32, 32);
    const geometry = new THREE.BufferGeometry(), positions: number[] = [], colors: number[] = [];
    for (const lamp of lamps) { positions.push(lamp.x, .8, -lamp.z); const color = new THREE.Color(lampColors[lamp.color]); colors.push(color.r, color.g, color.b); }
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3)); geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    const halos = new THREE.Points(geometry, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(canvas), size: period === "night" ? 5 : 3, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: period === "night" ? .9 : .35 }));
    halos.name = "lamp-halos"; out.push(halos);
  }
  return out;
}

export function mergeStatic(root: THREE.Group): void {
  // Merge static structures by material to keep the richer airport affordable on integrated GPUs.
  const batches = new Map<string, THREE.Mesh[]>();
  for (const child of [...root.children]) {
    if (child instanceof THREE.Mesh) projectPavementUV(child);
    if (!(child instanceof THREE.Mesh) || child.name || child instanceof THREE.InstancedMesh || Array.isArray(child.material) || child.material instanceof THREE.MeshBasicMaterial) continue;
    const key = `${child.material.uuid}/${child.castShadow}/${child.renderOrder}`;
    batches.set(key, [...batches.get(key) ?? [], child]);
  }
  for (const group of batches.values()) {
    if (group.length < 2) continue;
    const geometries = group.map((mesh) => { mesh.updateMatrix(); const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone(); return geometry.applyMatrix4(mesh.matrix); });
    const merged = mergeGeometries(geometries);
    if (merged) {
      const mesh = new THREE.Mesh(merged, group[0]!.material); mesh.castShadow = group[0]!.castShadow; mesh.receiveShadow = true; mesh.renderOrder = group[0]!.renderOrder;
      group.forEach((original) => { root.remove(original); original.geometry.dispose(); }); root.add(mesh);
    }
    geometries.forEach((geometry) => geometry.dispose());
  }
}

/** Frees everything a static model holds on the graphics card. */
export function disposeModel(root: THREE.Object3D): void {
  root.traverse((item) => {
    if (!(item instanceof THREE.Mesh || item instanceof THREE.Line || item instanceof THREE.Points)) return;
    item.geometry.dispose();
    for (const material of Array.isArray(item.material) ? item.material : [item.material]) { for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose(); material.dispose(); }
    if (item instanceof THREE.InstancedMesh) item.dispose();
  });
}
