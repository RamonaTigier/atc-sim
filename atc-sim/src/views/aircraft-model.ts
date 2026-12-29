import { makeHelicopterMesh } from "./visitor-model";
import { makeGliderMesh } from "./glider-model";
import * as THREE from "three";
import { getType } from "../data/aircraft-types";
import type { Aircraft, AircraftTypeDef } from "../sim/types";
import { angleDiff, clamp } from "../sim/units";
import { batchStaticParts } from "./mesh-batch";

function wing(points: [number, number][], thickness: number, material: THREE.Material) {
  const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, z)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 1 });
  geometry.rotateX(Math.PI / 2);
  const position = geometry.getAttribute("position");
  for (let i = 0; i < position.count; i++) position.setY(i, position.getY(i) + Math.abs(position.getZ(i)) * .035);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

/** Shared proportions, separate silhouettes. Root height is the tire contact plane. */
export function makeAircraftMesh(typeId: string, airline: string): THREE.Group {
  const type = getType(typeId);
  if (type.shape === "glider") return makeGliderMesh();
  if (type.shape === "helicopter") return makeHelicopterMesh(airline);
  if (type.light) return makeLightMesh(type, airline);
  const length = type.lengthM;
  const wide = type.shape === "wide", prop = type.shape === "turboprop";
  const radius = wide ? 3.05 : prop ? 1.35 : typeId === "E190" ? 1.5 : 1.98;
  const span = wide ? 64.8 : prop ? 27 : typeId === "E190" ? 28.7 : 35.8;
  let hash = 0; for (const c of airline) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  const colors = [0x186b92, 0xba493b, 0x287c68, 0xc79b35, 0x665295];
  const paint = new THREE.MeshStandardMaterial({ color: 0xf1f3f1, roughness: .3, metalness: .08, envMapIntensity: .65 });
  const accent = new THREE.MeshStandardMaterial({ color: colors[hash % colors.length], roughness: .34, metalness: .12, envMapIntensity: .65 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x8e9a9e, roughness: .3, metalness: .7 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x17222d, roughness: .45 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x202327, roughness: .92 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x122b3d, roughness: .16, metalness: .3, envMapIntensity: 1.1 });
  const root = new THREE.Group();
  const bodyY = radius + 2.05;
  const profile: [number, number][] = [[0, 0], [.12, .025], [.38, .07], [.72, .12], [.94, .18], [1, .23], [1, .76], [.98, .83], [.9, .885], [.72, .94], [.42, .978], [.17, .994], [0, 1]];
  const body = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, x]) => new THREE.Vector2(r * radius, x * length)), 36), paint);
  body.rotation.z = -Math.PI / 2; body.position.set(-length / 2, bodyY, 0); root.add(body);
  function skinRadius(x: number) {
    const t = x / length + .5;
    const end = profile.findIndex((point) => point[1] >= t);
    if (end <= 0) return 0;
    const [r0, x0] = profile[end - 1]!, [r1, x1] = profile[end]!;
    return radius * (r0 + (r1 - r0) * (t - x0) / (x1 - x0));
  }
  function skinPatch(x0: number, x1: number, top: number, bottom: number, side: number, material: THREE.Material) {
    const points: number[] = [], indices: number[] = [], steps = 6;
    for (let j = 0; j <= steps; j++) for (let i = 0; i <= steps; i++) {
      const x = x0 + (x1 - x0) * i / steps, angle = top + (bottom - top) * j / steps, r = skinRadius(x) + .018;
      points.push(x, bodyY + Math.cos(angle) * r, side * Math.sin(angle) * r);
      if (i < steps && j < steps) {
        const a = j * (steps + 1) + i, b = a + 1, c = a + steps + 1, d = c + 1;
        if (side > 0) indices.push(a, c, b, b, c, d); else indices.push(a, b, c, b, d, c);
      }
    }
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3)); geometry.setIndex(indices); geometry.computeVertexNormals();
    // Batched geometries share the same attributes, even when a material has no texture.
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(points.length / 3 * 2), 2));
    root.add(new THREE.Mesh(geometry, material));
  }
  for (const side of [-1, 1]) {
    skinPatch(-length * .32, length * .30, 1.9, Math.PI, side, accent);
    skinPatch(-length * .29, length * .28, 1.72, 1.76, side, accent);
  }

  for (const side of [-1, 1]) {
    const main = wing([[length * .13, 0], [-length * .11, side * span / 2], [-length * .19, side * span / 2], [-length * .17, side * span * .12], [-length * .23, 0]], .28, paint);
    main.position.y = prop ? bodyY + radius * .35 : bodyY - radius * .42; root.add(main);
    const tail = wing([[-length * .31, 0], [-length * .43, side * span * .22], [-length * .49, side * span * .22], [-length * .46, 0]], .18, metal);
    tail.position.y = bodyY + radius * .25; root.add(tail);
    if (!prop) {
      const tipShape = new THREE.Shape([new THREE.Vector2(-length * .04, 0), new THREE.Vector2(-length * .023, wide ? 2.3 : 1.7), new THREE.Vector2(length * .008, wide ? 2.1 : 1.5), new THREE.Vector2(length * .02, 0)]);
      const tip = new THREE.Mesh(new THREE.ExtrudeGeometry(tipShape, { depth: .12, bevelEnabled: false }), accent);
      tip.position.set(-length * .14, main.position.y + span * .0175, side * span / 2); tip.rotation.x = side * -.18; root.add(tip);
    }
    const engineR = prop ? .65 : wide ? 1.65 : 1.05;
    const engineL = prop ? 3.5 : wide ? 7 : 4.5;
    const engineProfile = [[.56, -.5], [.84, -.32], [.98, -.1], [1, .32], [.95, .48], [.86, .5]];
    const engine = new THREE.Mesh(new THREE.LatheGeometry(engineProfile.map(([r, x]) => new THREE.Vector2(r! * engineR, x! * engineL)), 28), paint);
    engine.rotation.z = -Math.PI / 2;
    engine.position.set(length * .04, prop ? bodyY : bodyY - radius * .9, side * span * .24); root.add(engine);
    const intake = new THREE.Mesh(new THREE.CylinderGeometry(engineR * .86, engineR * .86, .1, 18), dark);
    intake.rotation.z = Math.PI / 2; intake.position.copy(engine.position); intake.position.x += engineL / 2 + .03; root.add(intake);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(engineR * .93, .08, 6, 20), metal);
    rim.rotation.y = Math.PI / 2; rim.position.copy(intake.position); root.add(rim);
    if (!prop) {
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(engineR * .57, engineR * .4, engineL * .22, 18), metal);
      exhaust.rotation.z = Math.PI / 2; exhaust.position.copy(engine.position); exhaust.position.x -= engineL * .45; root.add(exhaust);
      const fan = new THREE.Mesh(new THREE.ConeGeometry(engineR * .22, engineR * .65, 10), metal);
      fan.rotation.z = -Math.PI / 2; fan.position.copy(intake.position); fan.position.x += .05; root.add(fan);
      const bladeShape = new THREE.BoxGeometry(.04, engineR * .62, .1);
      for (let i = 0; i < 10; i++) { const blade = new THREE.Mesh(bladeShape, metal); const angle = i * Math.PI / 5; blade.rotation.x = angle; blade.position.set(intake.position.x + .06, intake.position.y + Math.cos(angle) * engineR * .48, intake.position.z + Math.sin(angle) * engineR * .48); root.add(blade); }
    }
    if (!prop) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(engineL * .55, 1.25, .35), paint);
      pylon.position.copy(engine.position); pylon.position.y += engineR * .8; root.add(pylon);
    }
    if (prop) {
      const rotor = new THREE.Group(); rotor.position.copy(intake.position); rotor.position.x += .2;
      for (let i = 0; i < 6; i++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(.12, 2.7, .2), dark);
        blade.rotation.x = i * Math.PI / 3; rotor.add(blade);
      }
      root.add(rotor); (root.userData.rotors ??= []).push(rotor);
    }
    addNavLight(root, .32, side, -length * .15, main.position.y + span * .0175, side * span / 2);
  }
  addNavLight(root, .25, 0, -length * .5 - .1, bodyY + radius * .35, 0);
  const finHeight = wide ? 9.8 : prop ? 5.3 : 6.5;
  const finShape = new THREE.Shape([new THREE.Vector2(-length * .13, 0), new THREE.Vector2(-length * .08, finHeight), new THREE.Vector2(-length * .025, finHeight * .94), new THREE.Vector2(length * .065, 0)]);
  const fin = new THREE.Mesh(new THREE.ExtrudeGeometry(finShape, { depth: .3, bevelEnabled: true, bevelSize: .08, bevelThickness: .08, bevelSegments: 1 }), accent);
  fin.position.set(-length * .32, bodyY + radius * .55, -.15); root.add(fin);
  const crestPaint = paint.clone(); crestPaint.side = THREE.DoubleSide;
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
    const baseX = -length * .32, baseY = bodyY + radius * .55, offset = i * .009;
    const crest = new THREE.Shape([new THREE.Vector2(baseX + length * (-.085 + offset), baseY + finHeight * .28), new THREE.Vector2(baseX + length * (-.065 + offset), baseY + finHeight * .65), new THREE.Vector2(baseX + length * (-.045 + offset), baseY + finHeight * .56)]);
    const feather = new THREE.Mesh(new THREE.ShapeGeometry(crest), crestPaint); feather.position.z = side > 0 ? .255 : -.255;
    root.add(feather);
  }

  const windowCount = Math.max(12, Math.round(length * .65));
  const windowGeometry = new THREE.CapsuleGeometry(.19, .16, 3, 6); windowGeometry.scale(.9, 1, .14);
  const windows = new THREE.InstancedMesh(windowGeometry, glass, windowCount * 2);
  const matrix = new THREE.Matrix4();
  for (const side of [-1, 1]) for (let i = 0; i < windowCount; i++) {
    matrix.makeTranslation(-length * .27 + i / windowCount * length * .58, bodyY + radius * .32, side * radius * .955);
    windows.setMatrixAt((side < 0 ? 0 : windowCount) + i, matrix);
  }
  root.add(windows);
  for (const side of [-1, 1]) {
    for (const [start, end] of [[.325, .36], [.366, .401], [.407, .44]]) skinPatch(length * start!, length * end!, .48, 1.15, side, glass);
    for (const x of [length * .28, -length * .29]) {
      skinPatch(x - .4, x - .35, .95, 1.98, side, metal); skinPatch(x + .35, x + .4, .95, 1.98, side, metal);
      skinPatch(x - .4, x + .4, .95, .98, side, metal); skinPatch(x - .4, x + .4, 1.95, 1.98, side, metal);
    }
  }

  const gear = new THREE.Group();
  for (const [x, z] of [[length * .31, 0], [-length * .12, -radius * 1.25], [-length * .12, radius * 1.25]]) {
    const gearTop = z === 0 ? bodyY - skinRadius(x!) + .12 : prop ? bodyY - radius * .75 : bodyY - radius * .42 - .25 + Math.abs(z!) * .035;
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(.12, .17, gearTop - .8, 8), metal); strut.position.set(x!, (gearTop + .8) / 2, z!); gear.add(strut);
    if (prop && z !== 0) { const pod = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), paint); pod.scale.set(1.6, .5, .45); pod.position.set(x!, gearTop, Math.sign(z!) * radius * 1.08); root.add(pod); }
    for (const side of [-1, 1]) for (let axle = 0; axle < (wide && z !== 0 ? 3 : 1); axle++) {
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(.64, .64, .34, 12), rubber);
      tire.rotation.x = Math.PI / 2; tire.position.set(x! + (axle - (wide && z !== 0 ? 1 : 0)) * 1.2, .64, z! + side * .34); gear.add(tire);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(.27, .27, .36, 10), metal); hub.rotation.x = Math.PI / 2; hub.position.copy(tire.position); gear.add(hub);
    }
  }
  root.userData.gear = gear; root.add(gear);
  for (const y of [bodyY + radius + .15, bodyY - radius - .15]) {
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(.2, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff5449, transparent: true }));
    beacon.position.set(-length * .03, y, 0); root.add(beacon); (root.userData.beacons ??= []).push(beacon);
  }
  batchStaticParts(gear);
  for (const rotor of root.userData.rotors ?? []) batchStaticParts(rotor);
  batchStaticParts(root, new Set(root.userData.beacons ?? []));
  root.traverse((object) => { if (object instanceof THREE.Mesh) { object.castShadow = true; object.receiveShadow = true; } });
  return root;
}

/** Position lights as in reality: red on the left wing, green on the right, white at the tail. */
export const NAV_COLORS = { left: 0xff1414, right: 0x00d948, tail: 0xffffff };
export function addNavLight(root: THREE.Group, radius: number, side: number, x: number, y: number, z: number): void {
  // Without tone mapping, which would turn the pure colours into pink and mint.
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(radius, 8, 6), new THREE.MeshBasicMaterial({ color: side < 0 ? NAV_COLORS.left : side > 0 ? NAV_COLORS.right : NAV_COLORS.tail, toneMapped: false }));
  lamp.position.set(x, y, z); root.add(lamp); (root.userData.nav ??= {})[side < 0 ? "left" : side > 0 ? "right" : "tail"] = lamp.position.clone();
}

/** Small propeller aircraft with fixed gear. Same axes and animated parts as the large ones. */
function makeLightMesh(type: AircraftTypeDef, livery: string): THREE.Group {
  const { wing: layout, engines, spanM: span } = type.light!, length = type.lengthM, root = new THREE.Group();
  let hash = 0; for (const c of livery) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  const color = [0x2459a5, 0xb8322f, 0x1f7a58, 0xd99a1c, 0x3d4654][hash % 5]!, yellow = hash % 7 === 3;
  const standard = (options: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(options);
  const paint = standard({ color: yellow ? 0xf0c62c : 0xf3f4f2, roughness: .35, metalness: .05 }), accent = standard({ color: yellow ? 0x2b2f33 : color, roughness: .4 }), glass = standard({ color: 0x1b3444, roughness: .15, metalness: .3 });
  // Red or green paint on both wing tips would look like wrong position lights.
  const tips = !yellow && (color === 0xb8322f || color === 0x1f7a58) ? paint : accent;
  const metal = standard({ color: 0x9aa3a6, roughness: .4, metalness: .6 }), rubber = standard({ color: 0x202327, roughness: .92 });
  const put = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = root) => { const mesh = new THREE.Mesh(geometry, material); mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
  const radius = type.id === "UL" ? .56 : engines === 2 ? .68 : .63, high = layout === "high", bodyY = high ? 1.32 : engines === 2 ? 1.22 : 1.12, nose = length * .42;
  // Fuselage: rounded cowling, cabin, tapered tail.
  const profile: [number, number][] = [[0, 0], [.3, .008], [.55, .06], [.72, .13], [.92, .25], [1, .38], [.98, .5], [.72, .64], [.42, .8], [.2, .95], [.05, 1]];
  const body = put(new THREE.LatheGeometry(profile.map(([r, x]) => new THREE.Vector2(r * radius, x * length)), 20), paint, nose, bodyY, 0); body.rotation.z = Math.PI / 2; body.scale.z = .92; body.scale.x = 1.12;
  for (const side of [-1, 1]) { const stripe = put(new THREE.BoxGeometry(length * .52, .11, .03), accent, nose - length * .4, bodyY + .02, side * radius * .9); stripe.rotation.y = side * -.035; }
  // Cabin: windscreen in front, side windows, roof carried by the high wing.
  const cabin = put(new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), glass, nose - length * (high ? .38 : .4), bodyY + radius * .55, 0); cabin.scale.set(length * (high ? .17 : .2), high ? .62 : .72, radius * .86);
  if (high) put(new THREE.BoxGeometry(length * .2, .1, radius * 1.5), paint, nose - length * .4, bodyY + radius * .55 + .58, 0);
  const wingY = high ? bodyY + radius * .55 + .62 : bodyY - radius * .55, chord = span * .145, wingX = nose - length * (high ? .28 : .3);
  for (const side of [-1, 1]) {
    const shape = new THREE.Shape([[0, 0], [-chord * .06, side * span * .5], [-chord * (high ? .8 : .72), side * span * .5], [-chord, 0]].map(([x, z]) => new THREE.Vector2(x, z)));
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: .13, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 1 }); geometry.rotateX(Math.PI / 2);
    const main = put(geometry, paint, wingX, wingY, 0); main.rotation.x = -side * (high ? .025 : .1);
    const tipY = wingY + span / 2 * Math.sin(high ? .025 : .1); put(new THREE.BoxGeometry(chord * .8, .15, .45), tips, wingX - chord * .42, tipY - .05, side * (span / 2 - .18));
    addNavLight(root, .12, side, wingX - chord * .15, tipY, side * span / 2);
    if (high) { const from = new THREE.Vector3(wingX - chord * .4, bodyY - radius * .7, side * radius * .8), to = new THREE.Vector3(wingX - chord * .4, wingY - .1, side * span * .27), strut = put(new THREE.CylinderGeometry(.045, .045, from.distanceTo(to), 6), paint, 0, 0, 0); strut.position.copy(from).add(to).multiplyScalar(.5); strut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize()); }
  }
  put(new THREE.BoxGeometry(length * .11, .07, span * .3), paint, nose - length * .94, bodyY + radius * .25, 0);
  const finShape = new THREE.Shape([[0, 0], [-length * .1, 1.25], [-length * .17, 1.25], [-length * .17, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
  put(new THREE.ExtrudeGeometry(finShape, { depth: .08, bevelEnabled: false }), accent, nose - length * .82, bodyY + radius * .2, -.04);
  // Engines and propellers
  const spots = engines === 2 ? [-1, 1].map((side) => ({ x: wingX + .75, y: wingY + .12, z: side * span * .2 })) : [{ x: nose + .02, y: bodyY, z: 0 }];
  for (const spot of spots) {
    if (engines === 2) { const pod = put(new THREE.CapsuleGeometry(.3, 1.5, 4, 12), paint, spot.x - .75, spot.y, spot.z); pod.rotation.z = Math.PI / 2; }
    const rotor = new THREE.Group(); rotor.position.set(spot.x + .06, spot.y, spot.z);
    const spinner = put(new THREE.ConeGeometry(.15, .34, 12), metal, .12, 0, 0, rotor); spinner.rotation.z = -Math.PI / 2;
    put(new THREE.BoxGeometry(.04, engines === 2 ? 1.85 : 1.75, .13), rubber, .02, 0, 0, rotor); root.add(rotor); (root.userData.rotors ??= []).push(rotor);
  }
  // Fixed gear
  const gear = new THREE.Group();
  for (const [x, z] of [[nose - length * .14, 0], [nose - length * .43, -span * .115], [nose - length * .43, span * .115]] as const) {
    const top = new THREE.Vector3(x, bodyY - radius * .6, z * .45), foot = new THREE.Vector3(x, .2, z), leg = put(new THREE.CylinderGeometry(.045, .045, top.distanceTo(foot), 6), metal, 0, 0, 0, gear); leg.position.copy(top).add(foot).multiplyScalar(.5); leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(foot).normalize());
    const tire = put(new THREE.CylinderGeometry(.2, .2, .14, 14), rubber, x, .2, z, gear); tire.rotation.x = Math.PI / 2;
    if (!high) { const fairing = put(new THREE.SphereGeometry(1, 10, 6), paint, x - .05, .27, z, gear); fairing.scale.set(.42, .2, .13); }
  }
  addNavLight(root, .08, 0, nose - length - .04, bodyY + radius * .2, 0);
  root.userData.gear = gear; root.userData.fixedGear = true; root.add(gear);
  const beacon = put(new THREE.SphereGeometry(.07, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff5449, transparent: true }), nose - length * .97, bodyY + 1.5, 0); root.userData.beacons = [beacon];
  batchStaticParts(gear); for (const rotor of root.userData.rotors) batchStaticParts(rotor); batchStaticParts(root, new Set([beacon]));
  root.traverse((object) => { if (object instanceof THREE.Mesh) { object.castShadow = true; object.receiveShadow = true; } });
  return root;
}

export function updateAircraftModel(mesh: THREE.Group, ac: Aircraft, dt: number, elevation: number, time = 0) {
  (mesh.userData.gear as THREE.Group).visible = mesh.userData.fixedGear || ac.altM - elevation < 80 || ac.phase === "approach" && ac.altM - elevation < 500;
  mesh.rotation.order = "YZX";
  const airborne = ["arrival", "approach", "departure"].includes(ac.phase);
  const previous = mesh.userData.pose as { time: number; hdg: number } | undefined;
  const elapsed = previous ? time - previous.time : 0;
  for (const rotor of mesh.userData.rotors ?? []) rotor.rotation.x = (rotor.rotation.x + Math.max(0, elapsed) * (ac.gs > .5 ? 38 : 3)) % (Math.PI * 2);
  const { mainRotor, tailRotor, rotorDisc } = mesh.userData as Partial<Record<"mainRotor" | "tailRotor" | "rotorDisc", THREE.Object3D>>;
  if (mainRotor && tailRotor && rotorDisc) {
    // The engine is shut down while it stands on its spot.
    const spin = ac.phase === "parked" ? mesh.userData.spin = Math.max(0, (mesh.userData.spin ?? 0) - Math.max(0, elapsed) * 2.5) : mesh.userData.spin = 34;
    mainRotor.rotation.y = (mainRotor.rotation.y + Math.max(0, elapsed) * spin) % (Math.PI * 2); tailRotor.rotation.z = (tailRotor.rotation.z + Math.max(0, elapsed) * spin * 1.7) % (Math.PI * 2); rotorDisc.visible = spin > 15;
  }
  const turnRate = previous && elapsed > .001 && elapsed < 2 ? angleDiff(ac.hdg, previous.hdg) / elapsed * Math.PI / 180 : 0;
  if (!previous || elapsed < 0) mesh.userData.bankTarget = 0;
  if (elapsed > .001 && elapsed < 2) mesh.userData.bankTarget = clamp(Math.atan(turnRate * ac.gs / 9.81), ac.glider ? -.7 : -.44, ac.glider ? .7 : .44);
  const bank = airborne ? (mesh.userData.bankTarget ?? 0) : 0;
  const flare = ac.phase === "approach" && ac.altM - elevation < 20;
  const landingPitch = ac.phase === "landing" && ac.touchdownAt !== null ? .07 * Math.max(0, 1 - (time - ac.touchdownAt) / 4) : 0;
  // Climb rate changes in steps, the nose does not.
  const climb = mesh.userData.climb = previous && elapsed >= 0 && elapsed < 2 ? (mesh.userData.climb ?? ac.vs) + (ac.vs - (mesh.userData.climb ?? ac.vs)) * (1 - Math.exp(-elapsed / 1.2)) : ac.vs;
  const pitch = mainRotor ? airborne ? -.1 * Math.min(1, ac.gs / 30) : 0 : flare ? .07 : airborne ? clamp((ac.glider ? Math.asin(clamp(climb / Math.max(1, ac.gs), -1, 1)) : Math.atan2(climb, Math.max(1, ac.gs))) + (ac.phase === "approach" ? .045 : 0), -.09, ac.glider ? .75 : .16) : landingPitch;
  if (airborne || ac.phase === "landing" && landingPitch > 0) {
    const blend = 1 - Math.exp(-dt * 5);
    mesh.rotation.x += (bank - mesh.rotation.x) * blend; mesh.rotation.z += (pitch - mesh.rotation.z) * blend;
  } else {
    // A glider at rest puts one wing on the grass. Somebody lifts it for towing and for the launch.
    const low = ac.glider && ac.gs < .05 && ac.glider.stage !== "cleared" ? .09 : 0; mesh.rotation.z = 0;
    mesh.rotation.x = ac.glider && previous ? mesh.rotation.x + (low - mesh.rotation.x) * (1 - Math.exp(-dt * 2.5)) : low;
  }
  if (!previous || elapsed < 0 || elapsed > .001) mesh.userData.pose = { time, hdg: ac.hdg };
  for (const beacon of mesh.userData.beacons ?? []) beacon.material.opacity = ac.phase === "parked" ? .2 : Math.sin(time * 5) > .7 ? 1 : .12;
}
