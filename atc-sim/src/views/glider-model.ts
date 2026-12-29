import * as THREE from "three";
import type { Aircraft } from "../sim/types";
import type { World } from "../sim/world";

const standard = (color: number, roughness = .5, metalness = .05) => new THREE.MeshStandardMaterial({ color, roughness, metalness });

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
  root.userData.gear = gear; root.userData.fixedGear = true; root.add(gear);
  root.traverse((object) => { if (object instanceof THREE.Mesh) { object.castShadow = true; object.receiveShadow = true; } });
  return root;
}

function lampTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 64; const g = canvas.getContext("2d")!, glow = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, "#fff3b8"); glow.addColorStop(.25, "#ffc400"); glow.addColorStop(.5, "#ffab0088"); glow.addColorStop(1, "#ffb00000"); g.fillStyle = glow; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

/** Winch, launch cart, cable and the two yellow warning lights. */
export class GliderModel {
  readonly root = new THREE.Group();
  private readonly cable: THREE.Line;
  private readonly chute: THREE.Mesh;
  private readonly glow: THREE.Points;
  private readonly drum = new THREE.Group();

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
    this.chute = new THREE.Mesh(new THREE.ConeGeometry(.9, 1, 10, 1, true), new THREE.MeshStandardMaterial({ color: 0xf0722c, side: THREE.DoubleSide, roughness: .9 })); this.chute.visible = false;
    this.root.add(this.glow, this.cable, this.chute);
    if (!gliders) return;
    const facing = Math.atan2(gliders.launchPoint.y - gliders.winch.y, gliders.launchPoint.x - gliders.winch.x), winch = new THREE.Group();
    box(5.4, .5, 2.2, dark, 0, .75, 0, winch); box(1.7, 1.7, 2.1, yellow, -1.8, 1.85, 0, winch); box(1.2, .7, 1.9, standard(0x2a4757, .2, .2), -1.75, 2.2, 0, winch).scale.set(1.5, 1, 1.12);
    for (const x of [-1.7, 1.7]) for (const z of [-1.05, 1.05]) { const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.48, .48, .3, 14), dark); wheel.rotation.x = Math.PI / 2; wheel.position.set(x, .48, z); winch.add(wheel); }
    for (const z of [-.5, .5]) { const reel = new THREE.Mesh(new THREE.CylinderGeometry(.62, .62, .5, 12), steel); reel.rotation.x = Math.PI / 2; reel.position.z = z; this.drum.add(reel); } this.drum.position.set(1.4, 1.65, 0); winch.add(this.drum);
    winch.position.set(gliders.winch.x, 0, -gliders.winch.y); winch.rotation.y = facing; winch.name = "winch"; this.root.add(winch);
    // The launch crew's cart, behind the queue
    const cart = new THREE.Group(); box(3, 1.7, 1.9, standard(0xf2f2ec, .8), 0, 1.35, 0, cart); box(3.02, .35, 1.92, standard(0xc9372c, .8), 0, 1.1, 0, cart); box(1, .6, .05, standard(0x2a4757, .2), .3, 1.75, .96, cart);
    const back = { x: gliders.launchPoint.x - gliders.winch.x, y: gliders.launchPoint.y - gliders.winch.y }, length = Math.hypot(back.x, back.y); cart.position.set(gliders.launchPoint.x + back.x / length * 13, 0, -(gliders.launchPoint.y + back.y / length * 13)); cart.rotation.y = facing; this.root.add(cart);
  }

  update(world: World, drawn: (ac: Aircraft) => { x: number; y: number; alt: number }): void {
    const field = world.gliders; if (!field) return;
    this.glow.visible = field.lightOn && Math.floor(world.time * 2) % 2 === 0;
    const cable = field.cable(world.time); this.cable.visible = this.chute.visible = !!cable; if (!cable) return;
    if (!cable.lying) this.drum.rotation.z = world.time * 14;
    // Hooked to the drawn aircraft, which glides between the steps of the simulation
    const pose = cable.glider && drawn(cable.glider), to = pose ?? cable.to, heightM = pose && !cable.lying ? Math.max(.4, pose.alt - world.idx.def.elevationM) : cable.heightM;
    const line = this.cable.geometry.getAttribute("position") as THREE.BufferAttribute, count = line.count;
    for (let i = 0; i < count; i++) { const t = i / (count - 1), sag = Math.sin(t * Math.PI) * heightM * .1; line.setXYZ(i, cable.from.x + (to.x - cable.from.x) * t, cable.lying ? i ? .3 : 1.6 : Math.max(.3, 1.6 * (1 - t) + heightM * t - sag), -(cable.from.y + (to.y - cable.from.y) * t)); }
    line.needsUpdate = true;
    this.chute.position.set(to.x, Math.max(.5, heightM - .5), -to.y); this.chute.visible = !cable.lying && !field.gliders.some((ac) => ac.glider!.stage === "launch");
  }
}
