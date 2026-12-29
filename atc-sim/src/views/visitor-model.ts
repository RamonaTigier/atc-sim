import * as THREE from "three";
import { addNavLight } from "./aircraft-model";
import type { World } from "../sim/world";
import { batchStaticParts } from "./mesh-batch";

const standard = (color: number, roughness = .5, metalness = .05) => new THREE.MeshStandardMaterial({ color, roughness, metalness });

/** Light helicopter on skids. Nose along +x like all other models, the skids touch the ground at height 0. */
export function makeHelicopterMesh(callsign: string): THREE.Group {
  let hash = 0; for (const c of callsign) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  const root = new THREE.Group(), paint = standard([0xc8352c, 0x1f5c9e, 0xe0a51e][hash % 3]!, .3, .1), white = standard(0xf3f4f2, .35), glass = standard(0x18303d, .1, .35), metal = standard(0x59636a, .45, .6), dark = standard(0x22272b, .8);
  const put = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = root) => { const mesh = new THREE.Mesh(geometry, material); mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
  const tube = (from: [number, number, number], to: [number, number, number], radius: number, material: THREE.Material, parent: THREE.Object3D = root) => { const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), mesh = put(new THREE.CylinderGeometry(radius, radius, a.distanceTo(b), 8), material, 0, 0, 0, parent); mesh.position.copy(a).add(b).multiplyScalar(.5); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize()); return mesh; };
  const cabin = put(new THREE.SphereGeometry(1, 24, 16), paint, 1.1, 1.55, 0); cabin.scale.set(2.05, 1.02, .88);
  // Slightly larger than the cabin, cut off below and behind: the bubble window
  const bubble = put(new THREE.SphereGeometry(1, 24, 12, Math.PI * .62, Math.PI * .76, Math.PI * .12, Math.PI * .46), glass, 1.16, 1.6, 0); bubble.scale.set(2.04, 1.02, .9); bubble.rotation.y = 0;
  for (const side of [-1, 1]) { const door = put(new THREE.BoxGeometry(1.05, .62, .04), glass, .85, 1.88, side * .8); door.rotation.x = -side * .3; }
  put(new THREE.BoxGeometry(1.7, .5, .9), white, -.1, 2.45, 0);
  const boom = put(new THREE.CylinderGeometry(.34, .13, 5.2, 12), paint, -3.1, 1.95, 0); boom.rotation.z = Math.PI / 2 + .04; boom.rotation.y = Math.PI;
  const fin = new THREE.Shape([[0, -.75], [-.45, -.75], [-1, 1.05], [-.55, 1.05]].map(([x, y]) => new THREE.Vector2(x, y))); put(new THREE.ExtrudeGeometry(fin, { depth: .08, bevelEnabled: false }), white, -5.25, 2.05, -.04);
  put(new THREE.BoxGeometry(.5, .06, 1.9), white, -4.4, 2.05, 0);
  tube([0, 2.6, 0], [0, 3.15, 0], .09, metal);
  const gear = new THREE.Group(); root.add(gear);
  for (const side of [-1, 1]) { tube([-1.1, .07, side * 1.02], [2.3, .07, side * 1.02], .065, metal, gear); tube([2.3, .07, side * 1.02], [2.75, .32, side * 1.02], .06, metal, gear); for (const x of [-.4, 1.6]) tube([x, .08, side * 1.02], [x, .85, side * .4], .05, metal, gear); }
  const rotor = new THREE.Group(); rotor.position.y = 3.18; put(new THREE.CylinderGeometry(.2, .24, .16, 12), metal, 0, 0, 0, rotor);
  for (let i = 0; i < 3; i++) { const arm = new THREE.Group(); arm.rotation.y = i * Math.PI * 2 / 3; const blade = put(new THREE.BoxGeometry(4.9, .035, .26), dark, 2.6, .04, 0, arm); blade.rotation.z = .02; rotor.add(arm); }
  const disc = put(new THREE.CircleGeometry(5.05, 40), new THREE.MeshBasicMaterial({ color: 0x30363a, transparent: true, opacity: .1, side: THREE.DoubleSide, depthWrite: false }), 0, .05, 0, rotor); disc.rotation.x = -Math.PI / 2; disc.name = "rotor-disc"; root.add(rotor);
  const tail = new THREE.Group(); tail.position.set(-5.75, 2.35, .2); for (const angle of [0, Math.PI / 2]) { const blade = put(new THREE.BoxGeometry(.1, 1.55, .03), dark, 0, 0, 0, tail); blade.rotation.z = angle; } root.add(tail);
  Object.assign(root.userData, { gear, fixedGear: true, mainRotor: rotor, tailRotor: tail, rotorDisc: disc });
  for (const part of [gear, tail]) batchStaticParts(part); batchStaticParts(rotor, new Set([disc])); batchStaticParts(root);
  // Position lights sit on the cabin and at the top of the fin.
  addNavLight(root, .055, -1, 1.1, 1.3, -.9); addNavLight(root, .055, 1, 1.1, 1.3, .9); addNavLight(root, .05, 0, -6.22, 3.02, 0);
  root.traverse((object) => { if (object instanceof THREE.Mesh && object !== disc) { object.castShadow = true; object.receiveShadow = true; } });
  return root;
}

const MAX_JUMPERS = 12;
/** Rectangular canopy, curved from tip to tip, front along +x */
function canopyGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(2.9, .28, 8.4, 2, 1, 14), position = geometry.getAttribute("position");
  for (let i = 0; i < position.count; i++) { const z = position.getZ(i), x = position.getX(i); position.setXYZ(i, x, position.getY(i) - (z / 4.2) ** 2 * 1.35 - (x < 0 ? .12 : 0), z * .93); }
  geometry.computeVertexNormals(); return geometry;
}

/** Landing spot for helicopters, drop zone marker and everybody hanging under a canopy. */
export class VisitorModel {
  readonly root = new THREE.Group();
  private readonly jumpers: { root: THREE.Group; canopy: THREE.Group }[] = [];

  constructor(world: World) {
    const { heliport, dropZone } = world.idx.def, white = standard(0xf1f1ea, .8), flat = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D) => { const mesh = new THREE.Mesh(geometry, material); mesh.rotation.x = -Math.PI / 2; mesh.position.set(x, y, z); mesh.receiveShadow = true; parent.add(mesh); return mesh; };
    if (heliport) {
      const pad = new THREE.Group(); pad.name = "heliport"; pad.position.set(heliport.pad.x, 0, -heliport.pad.y); this.root.add(pad);
      flat(new THREE.CircleGeometry(10, 48), standard(0x62686a, .95), 0, .02, 0, pad); flat(new THREE.RingGeometry(8.6, 9.2, 48), white, 0, .07, 0, pad);
      for (const x of [-1.6, 1.6]) flat(new THREE.PlaneGeometry(.75, 5.4), white, x, .07, 0, pad); flat(new THREE.PlaneGeometry(2.6, .75), white, 0, .07, 0, pad);
      const lamp = new THREE.MeshBasicMaterial({ color: 0x7dffab }); for (let i = 0; i < 8; i++) { const mesh = new THREE.Mesh(new THREE.SphereGeometry(.14, 8, 6), lamp); mesh.position.set(Math.cos(i * Math.PI / 4) * 9.7, .16, Math.sin(i * Math.PI / 4) * 9.7); pad.add(mesh); }
    }
    if (!world.level.jumps?.length || !dropZone) return;
    // Landing cross for the jumpers
    const cross = new THREE.Group(), orange = standard(0xf0722c, .9); cross.name = "drop-zone"; cross.position.set(dropZone.x, 0, -dropZone.y); for (const [w, h] of [[14, 2], [2, 14]] as const) flat(new THREE.PlaneGeometry(w, h), orange, 0, h > w ? .06 : .05, 0, cross); this.root.add(cross);
    const canopyShape = canopyGeometry(), body = new THREE.CapsuleGeometry(.24, 1.1, 4, 8), suit = standard(0x26303a, .9), colors = [0xe4442f, 0x2f7fd1, 0xf3c22b, 0x35a56a, 0xb24fc0, 0xf58a2e], line = new THREE.LineBasicMaterial({ color: 0xdfe5e8, transparent: true, opacity: .55 });
    for (let i = 0; i < MAX_JUMPERS; i++) {
      const root = new THREE.Group(), canopy = new THREE.Group(), person = new THREE.Mesh(body, suit); person.position.y = .8; person.castShadow = true;
      const cloth = new THREE.Mesh(canopyShape, new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: .75, side: THREE.DoubleSide })); cloth.position.y = 7.2; cloth.castShadow = true;
      const points: THREE.Vector3[] = []; for (const z of [-3.7, -1.9, 1.9, 3.7]) for (const x of [-1.2, 1.2]) points.push(new THREE.Vector3(0, 1.35, Math.sign(z) * .2), new THREE.Vector3(x, 7.05 - (z / 4) ** 2 * 1.35, z));
      canopy.add(cloth, new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points), line)); root.add(person, canopy); root.visible = false; root.name = "jumper"; this.root.add(root); this.jumpers.push({ root, canopy });
    }
  }

  update(world: World, camera: THREE.Camera): void {
    const list = this.jumpers.length ? world.visitors!.jumpers(world.time) : [];
    this.jumpers.forEach(({ root, canopy }, i) => {
      const item = list[i]; root.visible = !!item; if (!item) return;
      root.position.set(item.pos.x, item.heightM, -item.pos.y); root.rotation.y = -item.hdg * Math.PI / 180 + Math.PI / 2; canopy.visible = item.open && item.heightM > .5;
      // Like aircraft: a little larger from afar, otherwise nobody would find them.
      root.scale.setScalar(THREE.MathUtils.clamp(camera.position.distanceTo(root.position) / 700, 1, 2.6));
    });
  }
}
