import * as THREE from "three";
import type { Aircraft } from "../sim/types";
import type { World } from "../sim/world";

const standard = (color: number, roughness = .5, metalness = .05) => new THREE.MeshStandardMaterial({ color, roughness, metalness });

/** Tow hook under the belly, just in front of the wheel. The nose points along +x. */
export const HOOK = new THREE.Vector3(.95, .36, 0);

/** Slender white sailplane, T-tail, one wheel. Same axes and animated parts as the powered ones. */
export function makeGliderMesh(): THREE.Group {
  const root = new THREE.Group(), white = standard(0xf7f8f7, .28), glass = standard(0x1d3a4b, .12, .3), red = standard(0xc9372c, .4), rubber = standard(0x202327, .9), bodyY = .72, nose = 2.7;
  const put = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = root) => { const mesh = new THREE.Mesh(geometry, material); mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
  const profile: [number, number][] = [[0, 0], [.16, .02], [.29, .08], [.36, .18], [.36, .3], [.26, .42], [.13, .55], [.09, .8], [.07, 1]];
  const body = put(new THREE.LatheGeometry(profile.map(([r, x]) => new THREE.Vector2(r, x * 6.6)), 18), white, nose, bodyY, 0); body.rotation.z = Math.PI / 2; body.scale.x = 1.15;
  const canopy = put(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), glass, nose - 1.25, bodyY + .2, 0); canopy.scale.set(.95, .42, .3);
  for (const side of [-1, 1]) {
    const shape = new THREE.Shape([[0, 0], [-.06, side * 4.6], [-.28, side * 7.5], [-.6, side * 7.5], [-.78, side * 4.6], [-.9, 0]].map(([x, z]) => new THREE.Vector2(x, z)));
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: .07, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 1 }); geometry.rotateX(Math.PI / 2);
    const wing = put(geometry, white, nose - 1.95, bodyY + .34, 0); wing.rotation.x = -side * .05;
    const tip = put(new THREE.BoxGeometry(.36, .1, .7), red, nose - 2.4, bodyY + .31 + Math.sin(.05) * 7.1, side * 7.12); tip.rotation.x = -side * .05;
  }
  const fin = new THREE.Shape([[0, 0], [-.42, 1.15], [-.95, 1.15], [-1, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
  put(new THREE.ExtrudeGeometry(fin, { depth: .06, bevelEnabled: false }), white, nose - 5.6, bodyY, -.03); put(new THREE.BoxGeometry(.3, .5, .075), red, nose - 6.35, bodyY + .75, 0);
  put(new THREE.BoxGeometry(.48, .05, 2.5), white, nose - 6.25, bodyY + 1.18, 0);
  const gear = new THREE.Group(), wheel = put(new THREE.CylinderGeometry(.24, .24, .13, 14), rubber, nose - 2.2, .24, 0, gear); wheel.rotation.x = Math.PI / 2; put(new THREE.BoxGeometry(.12, .3, .1), rubber, nose - 2.2, .4, 0, gear);
  put(new THREE.BoxGeometry(.16, .1, .07), rubber, HOOK.x, HOOK.y + .02, 0);
  root.userData.gear = gear; root.userData.fixedGear = true; root.add(gear);
  root.traverse((object) => { if (object instanceof THREE.Mesh) { object.castShadow = true; object.receiveShadow = true; } });
  return root;
}

function lampTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 64; const g = canvas.getContext("2d")!, glow = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, "#fff3b8"); glow.addColorStop(.25, "#ffc400"); glow.addColorStop(.5, "#ffab0088"); glow.addColorStop(1, "#ffb00000"); g.fillStyle = glow; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

const GORES = 12, CHUTE_M = 1.35, LINES_M = 2.6;
/** The cable's parachute: twelve panels with a vent at the top and a line from every seam. The top points along +y, the lines meet at the origin. */
export class ChuteModel {
  readonly root = new THREE.Group();
  private readonly canopy: THREE.BufferGeometry;
  private readonly lines: THREE.BufferGeometry;
  private shown = -1;

  constructor() {
    const color: number[] = [], orange = new THREE.Color(0xf06a1e), white = new THREE.Color(0xf4f1e8);
    for (let gore = 0; gore < GORES; gore++) for (let n = 0; n < ChuteModel.STEPS * ChuteModel.ROWS * 6; n++) { const tint = gore % 2 ? white : orange; color.push(tint.r, tint.g, tint.b); }
    this.canopy = new THREE.BufferGeometry(); this.canopy.setAttribute("position", new THREE.BufferAttribute(new Float32Array(color.length), 3)); this.canopy.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
    this.lines = new THREE.BufferGeometry(); this.lines.setAttribute("position", new THREE.BufferAttribute(new Float32Array(GORES * 6), 3));
    const cloth = new THREE.Mesh(this.canopy, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .85 })); cloth.castShadow = true;
    this.root.add(cloth, new THREE.LineSegments(this.lines, new THREE.LineBasicMaterial({ color: 0xd8d5cb }))); this.root.name = "winch-chute"; this.open(0);
  }
  private static readonly STEPS = 4;
  private static readonly ROWS = 6;

  /** 0 is pulled long and thin by the cable, 1 is full of air */
  open(share: number): void {
    if (Math.abs(share - this.shown) < .01) return; this.shown = share;
    const { STEPS, ROWS } = ChuteModel, mix = (closed: number, full: number) => closed + (full - closed) * share;
    /** Point on the cloth: `down` runs from the vent to the hem, `across` over one panel */
    const cloth = (gore: number, across: number, down: number): [number, number, number] => {
      const seam = Math.sin(across * Math.PI), bend = .16 + down * 1.42, angle = (gore + across) / GORES * Math.PI * 2;
      const radius = mix(.05 + .13 * down, CHUTE_M * Math.sin(bend)) * (1 + seam * mix(-.35, .07) * down), hem = down * down * seam;
      return [Math.cos(angle) * radius, mix(LINES_M + 2 * (1 - down), LINES_M + CHUTE_M * .85 * Math.cos(bend) + .16 * hem), Math.sin(angle) * radius];
    };
    const position = this.canopy.getAttribute("position") as THREE.BufferAttribute, line = this.lines.getAttribute("position") as THREE.BufferAttribute; let i = 0;
    for (let gore = 0; gore < GORES; gore++) {
      for (let a = 0; a < STEPS; a++) for (let d = 0; d < ROWS; d++) { const p = cloth(gore, a / STEPS, d / ROWS), q = cloth(gore, (a + 1) / STEPS, d / ROWS), u = cloth(gore, a / STEPS, (d + 1) / ROWS), v = cloth(gore, (a + 1) / STEPS, (d + 1) / ROWS); for (const corner of [p, q, v, p, v, u]) position.setXYZ(i++, ...corner); }
      line.setXYZ(gore * 2, 0, 0, 0); line.setXYZ(gore * 2 + 1, ...cloth(gore, 0, 1));
    }
    position.needsUpdate = line.needsUpdate = true; this.canopy.computeVertexNormals(); this.canopy.computeBoundingSphere(); this.lines.computeBoundingSphere();
  }
}

/** Metres of rope between the glider and the lines of the parachute */
const LEADER_M = 9, OPENS_SEC = 1.4, UP = new THREE.Vector3(0, 1, 0);

const TOW_ROPE_M = 7.5, TRACTOR_SPEED = 9;
/** Small field tractor that fetches landed gliders. The bonnet points along +x. */
function makeTractor(): THREE.Group {
  const root = new THREE.Group(), paint = standard(0x6d7f8c, .45), dark = standard(0x202427, .85), glass = standard(0x2a4757, .15, .2), rim = standard(0xc9cdcf, .6);
  const box = (w: number, h: number, d: number, material: THREE.Material, x: number, y: number) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material); mesh.position.set(x, y, 0); root.add(mesh); };
  box(1.35, .55, .7, paint, .75, .95); box(.06, .4, .55, dark, 1.44, .95); box(1.1, .3, .9, dark, -.35, .7); box(.95, .85, .95, glass, -.4, 1.45); box(1.15, .08, 1.12, paint, -.4, 1.93); box(.07, .7, .07, dark, .95, 1.5); box(.5, .1, .1, dark, -1.15, .45);
  for (const side of [-1, 1]) {
    for (const [x, r, w] of [[-.55, .62, .34], [1.05, .36, .24]] as const) { const tyre = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 18), dark), hub = new THREE.Mesh(new THREE.CylinderGeometry(r * .5, r * .5, w + .03, 12), rim); for (const mesh of [tyre, hub]) { mesh.rotation.x = Math.PI / 2; mesh.position.set(x, r, side * .72); root.add(mesh); } }
    const guard = new THREE.Mesh(new THREE.BoxGeometry(1.1, .07, .36), paint); guard.position.set(-.55, 1.28, side * .7); root.add(guard);
  }
  root.traverse((object) => { if (object instanceof THREE.Mesh) object.castShadow = object.receiveShadow = true; }); root.name = "glider-tractor"; return root;
}

/** Winch, launch cart, cable and the two yellow warning lights. */
export class GliderModel {
  readonly root = new THREE.Group();
  private readonly cable: THREE.Line;
  private readonly chute = new ChuteModel();
  private releasedAt: number | null = null;
  private readonly glow: THREE.Points;
  private readonly drum = new THREE.Group();
  private readonly tractor = makeTractor();
  private readonly rope: THREE.Line;
  private readonly parked = new THREE.Vector3();
  private drivenAt: number | null = null;

  constructor(world: World) {
    const { gliders } = world, lights = world.idx.def.glider?.lights ?? [], positions: number[] = [];
    const steel = standard(0x59656b, .6, .4), yellow = standard(0xe9b52c, .6), dark = standard(0x262c30, .9), box = (w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material); mesh.position.set(x, y, z); mesh.castShadow = true; parent.add(mesh); return mesh; };
    for (const p of lights) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(.07, .09, 2.6, 8), steel); pole.position.set(p.x, 1.3, -p.y); const head = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, .4, 12), new THREE.MeshStandardMaterial({ color: 0xffc51f, roughness: .3 })); head.position.set(p.x, 2.8, -p.y); this.root.add(pole, head); positions.push(p.x, 2.85, -p.y);
    }
    const lamps = new THREE.BufferGeometry(); lamps.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    // Fixed size on screen, so the light is noticed from the tower a kilometre away.
    this.glow = new THREE.Points(lamps, new THREE.PointsMaterial({ size: 26, sizeAttenuation: false, map: lampTexture(), transparent: true, depthWrite: false, fog: false })); this.glow.visible = false; this.glow.name = "warning-lights"; this.glow.frustumCulled = false;
    this.cable = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x2b2f31, transparent: true, opacity: .75 })); this.cable.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(25 * 3), 3)); this.cable.frustumCulled = false; this.cable.visible = false; this.cable.name = "winch-cable";
    this.chute.root.visible = false;
    this.rope = new THREE.Line(new THREE.BufferGeometry(), this.cable.material); this.rope.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3)); this.rope.frustumCulled = false; this.rope.visible = false;
    this.root.add(this.glow, this.cable, this.chute.root);
    if (!gliders) return;
    const facing = Math.atan2(gliders.launchPoint.y - gliders.winch.y, gliders.launchPoint.x - gliders.winch.x), winch = new THREE.Group();
    box(5.4, .5, 2.2, dark, 0, .75, 0, winch); box(1.7, 1.7, 2.1, yellow, -1.8, 1.85, 0, winch); box(1.2, .7, 1.9, standard(0x2a4757, .2, .2), -1.75, 2.2, 0, winch).scale.set(1.5, 1, 1.12);
    for (const x of [-1.7, 1.7]) for (const z of [-1.05, 1.05]) { const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.48, .48, .3, 14), dark); wheel.rotation.x = Math.PI / 2; wheel.position.set(x, .48, z); winch.add(wheel); }
    for (const z of [-.5, .5]) { const reel = new THREE.Mesh(new THREE.CylinderGeometry(.62, .62, .5, 12), steel); reel.rotation.x = Math.PI / 2; reel.position.z = z; this.drum.add(reel); } this.drum.position.set(1.4, 1.65, 0); winch.add(this.drum);
    winch.position.set(gliders.winch.x, 0, -gliders.winch.y); winch.rotation.y = facing; winch.name = "winch"; this.root.add(winch);
    // The launch crew's cart, behind the queue
    const cart = new THREE.Group(); box(3, 1.7, 1.9, standard(0xf2f2ec, .8), 0, 1.35, 0, cart); box(3.02, .35, 1.92, standard(0xc9372c, .8), 0, 1.1, 0, cart); box(1, .6, .05, standard(0x2a4757, .2), .3, 1.75, .96, cart);
    const back = { x: gliders.launchPoint.x - gliders.winch.x, y: gliders.launchPoint.y - gliders.winch.y }, length = Math.hypot(back.x, back.y); cart.position.set(gliders.launchPoint.x + back.x / length * 13, 0, -(gliders.launchPoint.y + back.y / length * 13)); cart.rotation.y = facing; this.root.add(cart);
    const beside = { x: -back.y / length * 6, y: back.x / length * 6 }; this.parked.set(gliders.launchPoint.x + back.x / length * 13 + beside.x, 0, -(gliders.launchPoint.y + back.y / length * 13 + beside.y)); this.tractor.rotation.y = facing; this.root.add(this.tractor, this.rope);
  }

  /** The tractor drives up to a landed glider, pulls it back and returns to its place beside the cart. */
  private drive(world: World, hookOf: (ac: Aircraft) => THREE.Vector3 | null): void {
    const job = world.gliders!.gliders.find((ac) => ac.route && ["towed", "queued"].includes(ac.glider!.stage)) ?? world.gliders!.gliders.find((ac) => ac.glider!.stage === "landing" && ac.gs === 0), hook = job && hookOf(job), angle = job ? (90 - job.hdg) * Math.PI / 180 : 0;
    const goal = hook ? new THREE.Vector3(hook.x + Math.cos(angle) * TOW_ROPE_M, 0, hook.z - Math.sin(angle) * TOW_ROPE_M) : this.parked, at = this.tractor.position, way = goal.clone().sub(at), left = Math.hypot(way.x, way.z), pulls = !!hook && !!job!.route && left < 6;
    const passed = this.drivenAt === null || world.time < this.drivenAt ? Infinity : world.time - this.drivenAt, step = pulls || passed > 5 ? left : Math.min(left, TRACTOR_SPEED * passed); this.drivenAt = world.time;
    if (left > .001) at.addScaledVector(way, step / left); if (pulls) this.tractor.rotation.y = angle; else if (left > .5) this.tractor.rotation.y = Math.atan2(-way.z, way.x);
    this.rope.visible = pulls; if (!pulls) return;
    const line = this.rope.geometry.getAttribute("position") as THREE.BufferAttribute; line.setXYZ(0, hook!.x, hook!.y, hook!.z); line.setXYZ(1, at.x - Math.cos(angle) * 1.4, .45, at.z + Math.sin(angle) * 1.4); line.needsUpdate = true;
  }

  update(world: World, hookOf: (ac: Aircraft) => THREE.Vector3 | null): void {
    const field = world.gliders; if (!field) return;
    this.drive(world, hookOf);
    this.glow.visible = field.lightOn && Math.floor(world.time * 2) % 2 === 0;
    const cable = field.cable(world.time); this.cable.visible = this.chute.root.visible = !!cable; if (!cable) { this.releasedAt = null; return; }
    if (!cable.lying) this.drum.rotation.z = world.time * 14;
    // Hooked to the drawn aircraft, which glides between the steps of the simulation
    const hook = cable.glider && hookOf(cable.glider), to = hook ? { x: hook.x, y: -hook.z } : cable.to, heightM = hook ? hook.y : cable.heightM;
    const line = this.cable.geometry.getAttribute("position") as THREE.BufferAttribute, count = line.count, length = Math.hypot(to.x - cable.from.x, to.y - cable.from.y) || 1;
    for (let i = 0; i < count; i++) {
      // At rest the cable lies in the grass and only rises to the hook over the last three metres.
      const t = !cable.lying ? i / (count - 1) : i === 0 ? 0 : i === count - 1 ? 1 : (1 - 3 / length) * i / (count - 2);
      const height = cable.lying ? i === 0 ? 1.6 : i === count - 1 ? heightM : .12 : Math.max(.12, 1.6 * (1 - t) + heightM * t - Math.sin(t * Math.PI) * heightM * .1);
      line.setXYZ(i, cable.from.x + (to.x - cable.from.x) * t, height, -(cable.from.y + (to.y - cable.from.y) * t));
    }
    line.needsUpdate = true;
// Folded on the rope in front of the glider. Once released it fills, brings the cable down upright and sways a little.
    this.releasedAt = cable.glider ? null : this.releasedAt ?? world.time;
    const since = this.releasedAt === null ? 0 : world.time - this.releasedAt, chute = this.chute.root; this.chute.open(Math.min(1, since / OPENS_SEC));
    if (cable.glider) {
      const back = Math.min(1, LEADER_M / Math.max(1, Math.hypot(length, cable.lying ? 0 : heightM))), end = new THREE.Vector3(to.x, cable.lying ? .22 : heightM, -to.y), along = new THREE.Vector3(cable.from.x - to.x, cable.lying ? 0 : 1.6 - heightM, to.y - cable.from.y);
      chute.position.copy(end).addScaledVector(along, back); chute.quaternion.setFromUnitVectors(UP, along.negate().normalize());
      if (!cable.lying) chute.position.y = Math.max(.25, chute.position.y - Math.sin((1 - back) * Math.PI) * heightM * .1);
    } else { chute.position.set(to.x, Math.max(.12, heightM), -to.y); chute.rotation.set(.12 * Math.sin(world.time * 1.7), 0, .1 * Math.sin(world.time * 1.3 + 1)); }
  }
}
