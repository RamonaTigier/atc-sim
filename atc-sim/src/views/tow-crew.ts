import * as THREE from "three";
import { GliderField, TOW_LINK_M } from "../sim/gliders";
import type { Aircraft } from "../sim/types";
import type { World } from "../sim/world";
import { angleDiff } from "../sim/units";
import { TICK } from "../sim/constants";
import type { Vec2 } from "../sim/vec";

type HookOf = (ac: Aircraft) => THREE.Vector3 | null;
const DRIVE_SPEED = 11, DRIVE_ACCEL = 4, STEER = 95, WALK_SPEED = 2.4;
/** Seen from the start: along the launch direction, and away from the runway */
const PARKED: Spot = [-21, 14], CART: Spot = [-12, 22], WAITING: Spot = [-9.5, 18.5];
type Spot = [along: number, side: number];
/** Further apart than that after a jump in time: take the new place at once. */
const JUMP_SEC = 5;

const standard = (color: number, roughness = .5, metalness = .05) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const radians = (hdg: number) => (90 - hdg) * Math.PI / 180;
const headingOf = (x: number, y: number) => Math.atan2(x, y) * 180 / Math.PI;
const shadowed = (root: THREE.Object3D) => root.traverse((object) => { if (object instanceof THREE.Mesh) object.castShadow = object.receiveShadow = true; });

/** Small field tractor. The bonnet points along +x. */
function makeTractor() {
  const root = new THREE.Group(), paint = standard(0xe2661c, .42), dark = standard(0x202427, .85), glass = standard(0x2a4757, .15, .2), rim = standard(0xc9cdcf, .6), wheels: { group: THREE.Group; radius: number; steers: boolean }[] = [];
  const box = (w: number, h: number, d: number, material: THREE.Material, x: number, y: number) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material); mesh.position.set(x, y, 0); root.add(mesh); };
  box(1.35, .5, .66, paint, .75, .98); box(1.2, .1, .5, paint, .7, 1.26); box(.06, .4, .55, dark, 1.45, .95); box(1.1, .3, .9, dark, -.35, .7); box(.07, .7, .07, dark, .95, 1.55); box(.5, .1, .1, dark, -1.15, .45);
  // Cab: glass between four posts, with a roof
  box(.88, .82, .9, glass, -.42, 1.46); for (const x of [-.86, .02]) for (const z of [-.46, .46]) { const post = new THREE.Mesh(new THREE.BoxGeometry(.07, .9, .07), dark); post.position.set(x, 1.47, z); root.add(post); } box(1.15, .1, 1.12, paint, -.42, 1.95);
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(.08, .09, .16, 10), new THREE.MeshStandardMaterial({ color: 0xffa31a, emissive: 0xff8a00, emissiveIntensity: .2 })); beacon.position.set(-.42, 2.08, 0); root.add(beacon);
  for (const side of [-1, 1]) {
    for (const [x, radius, w] of [[-.55, .62, .34], [1.05, .38, .24]] as const) {
      const group = new THREE.Group(); group.position.set(x, radius, side * .72); group.rotation.order = "YZX"; root.add(group); wheels.push({ group, radius, steers: x > 0 });
      const tyre = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, w, 20), dark), hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * .52, radius * .52, w + .03, 14), rim); for (const mesh of [tyre, hub]) { mesh.rotation.x = Math.PI / 2; group.add(mesh); }
      // Lugs and bolts, so that one sees the wheel turning
      for (let n = 0; n < 8; n++) { const a = n * Math.PI / 4, lug = new THREE.Mesh(new THREE.BoxGeometry(.07, .1, w * .96), dark); lug.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0); lug.rotation.z = a + Math.PI / 2; group.add(lug); if (n % 2) { const bolt = new THREE.Mesh(new THREE.BoxGeometry(.05, .05, w + .06), dark); bolt.position.set(Math.cos(a) * radius * .32, Math.sin(a) * radius * .32, 0); group.add(bolt); } }
    }
    const guard = new THREE.Mesh(new THREE.BoxGeometry(1.1, .07, .36), paint); guard.position.set(-.55, 1.3, side * .7); root.add(guard);
  }
  shadowed(root); root.name = "glider-tractor"; return { root, wheels, beacon: beacon.material as THREE.MeshStandardMaterial };
}

/** Somebody in a yellow vest who hooks the cable on and holds the wing */
function makeHelper() {
  const root = new THREE.Group(), vest = standard(0xd7e52a, .8), trousers = standard(0x2c3a4d, .9), skin = standard(0xc99a78, .8), cap = standard(0xb5402f, .8), shoe = standard(0x1d1f22, .9);
  const limb = (length: number, radius: number, material: THREE.Material, x: number, y: number, z: number, end: THREE.Material) => { const joint = new THREE.Group(); joint.position.set(x, y, z); const bone = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length - radius * 2, 3, 8), material); bone.position.y = -length / 2; const tip = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.15, 8, 6), end); tip.position.set(.03, -length, 0); joint.add(bone, tip); root.add(joint); return joint; };
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.17, .34, 4, 10), vest); body.position.y = 1.14; body.scale.z = 1.25; const stripe = new THREE.Mesh(new THREE.CylinderGeometry(.185, .185, .05, 14), standard(0xe9ecee, .4)); stripe.position.y = 1.08; stripe.scale.z = 1.25;
  const head = new THREE.Mesh(new THREE.SphereGeometry(.115, 12, 10), skin); head.position.y = 1.62; const hat = new THREE.Mesh(new THREE.SphereGeometry(.125, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), cap); hat.position.y = 1.64; const peak = new THREE.Mesh(new THREE.BoxGeometry(.12, .02, .16), cap); peak.position.set(.13, 1.65, 0); root.add(body, stripe, head, hat, peak);
  const legs = [-1, 1].map((side) => limb(.82, .075, trousers, 0, .84, side * .1, shoe)), arms = [-1, 1].map((side) => limb(.6, .05, vest, 0, 1.38, side * .26, skin));
  shadowed(root); root.name = "glider-helper"; return { root, legs, arms };
}

/**
 * The launch crew: a tractor brings the next glider to the cable and fetches landed ones, a helper hooks the cable on and holds the wing.
 * Pure decoration. The simulation decides where the gliders are, this only shows who moves them.
 */
export class TowCrew {
  readonly root = new THREE.Group();
  private readonly tractor = makeTractor();
  private readonly helper = makeHelper();
  private readonly rope: THREE.Line;
  private hdg = 0;
  private speed = 0;
  private stride = 0;
  private pace = 0;
  private path: Vec2[] = [];
  private job = "";
  private last: number | null = null;

  constructor(private readonly field: GliderField, ropeMaterial: THREE.Material) {
    this.rope = new THREE.Line(new THREE.BufferGeometry(), ropeMaterial); this.rope.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3)); this.rope.frustumCulled = false; this.rope.visible = false; this.rope.name = "tow-rope";
    this.root.add(this.tractor.root, this.helper.root, this.rope, this.cart()); this.hdg = headingOf(field.dir.x, field.dir.y); this.put(this.tractor.root, field.fromStart(...PARKED), this.hdg); this.put(this.helper.root, field.fromStart(...WAITING), this.hdg);
  }

  private cart(): THREE.Group {
    const cart = new THREE.Group(), white = standard(0xf2f2ec, .8), red = standard(0xc9372c, .8), glass = standard(0x2a4757, .2), dark = standard(0x202427, .9), box = (w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material); mesh.position.set(x, y, z); cart.add(mesh); };
    box(3, 1.7, 1.9, white, 0, 1.35, 0); box(3.02, .35, 1.92, red, 0, 1.1, 0); for (const side of [-1, 1]) { box(1, .6, .05, glass, .3, 1.75, side * .96); const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .2, 14), dark); wheel.rotation.x = Math.PI / 2; wheel.position.set(0, .3, side * .9); cart.add(wheel); } box(.9, .08, .08, dark, 1.9, .5, 0);
    shadowed(cart); this.put(cart, this.field.fromStart(...CART), headingOf(this.field.dir.x, this.field.dir.y)); return cart;
  }
  private put(object: THREE.Object3D, p: Vec2, hdg: number): void { object.position.set(p.x, 0, -p.y); object.rotation.y = radians(hdg); }

  /** `share` is how far the picture is between the last two steps of the simulation. */
  update(world: World, hookOf: HookOf, share = 1): void {
    // Counted in the time of the picture. The simulation moves in tenths of a second, and legs that only move in those look like gliding.
    const now = world.time - TICK + share * TICK, passed = this.last === null || now < this.last - TICK ? Infinity : Math.max(0, now - this.last), jumped = passed > JUMP_SEC; this.last = now;
    const gliders = this.field.gliders, moving = gliders.find((ac) => ac.route && ["towed", "queued"].includes(ac.glider!.stage)), landed = moving ? undefined : gliders.find((ac) => ac.glider!.stage === "landing" && ac.gs === 0);
    this.drive(moving, landed, hookOf, share, jumped ? 0 : passed, jumped); this.walk(world, moving, hookOf, share, jumped ? 0 : passed, jumped);
    this.tractor.beacon.emissiveIntensity = (moving || landed) && Math.floor(world.time * 2.5) % 2 === 0 ? 2.2 : .15;
  }

  /** Where the tractor belongs: in front of a glider that waits for it, or where the simulation drives it. Between two steps it moves on smoothly. */
  private hitch(ac: Aircraft, share: number): { at: Vec2; hdg: number } {
    const tug = ac.glider!.tug; if (!tug) return { at: GliderField.hitch(ac), hdg: ac.hdg };
    const { last } = tug; return { at: { x: last.pos.x + (tug.pos.x - last.pos.x) * share, y: last.pos.y + (tug.pos.y - last.pos.y) * share }, hdg: last.hdg + angleDiff(tug.hdg, last.hdg) * share };
  }

  private drive(moving: Aircraft | undefined, landed: Aircraft | undefined, hookOf: HookOf, share: number, passed: number, jumped: boolean): void {
    const { root, wheels } = this.tractor, at: Vec2 = { x: root.position.x, y: -root.position.z }, ac = moving ?? landed, hook = ac ? hookOf(ac) : null, { field } = this;
    const tug = moving?.glider!.tug, pulls = !!tug, hitch = ac && hook ? this.hitch(ac, share) : null;
    const job = hitch ? `${landed || moving?.glider!.stage === "towed" ? "fetch" : "bring"} ${ac!.id}` : "home";
    if (job !== this.job) {
      this.job = job; const along = (at.x - field.launchPoint.x) * field.dir.x + (at.y - field.launchPoint.y) * field.dir.y, side = (at.x - field.launchPoint.x) * field.out.x + (at.y - field.launchPoint.y) * field.out.y;
      // Around the cable instead of across it, and around the wing of the glider at the start.
      const via: Spot[] = job === "home" ? along > -8 && side < 11 ? [[Math.max(9, along + 4), 6], [9, 13.5], [-6, 13.5]] : [] : job.startsWith("fetch") ? [[-34, 2], [-34, -16]] : []; this.path = via.map((spot) => field.fromStart(...spot));
      // A landed glider is approached from behind, so drive around its wing tip.
      if (ac && job.startsWith("fetch")) for (const [ahead, beside] of [[-8, 13], [6, 13], [15, 6]] as const) { const a = ac.hdg * Math.PI / 180; this.path.push({ x: ac.pos.x + Math.sin(a) * ahead + field.out.x * beside, y: ac.pos.y + Math.cos(a) * ahead + field.out.y * beside }); }
    }
    const goal = hitch?.at ?? field.fromStart(...PARKED), rest = hitch?.hdg ?? headingOf(field.dir.x, field.dir.y), before = this.hdg; let rolled = 0;
    if (jumped) { this.put(root, goal, this.hdg = rest); this.path = []; this.speed = 0; }
    else if (pulls) {
      // Hooked on: the simulation drives. The first moment closes the last gap smoothly.
      const close = Math.hypot(goal.x - at.x, goal.y - at.y) < .9 ? 1 : 1 - Math.exp(-passed * 6), next = { x: at.x + (goal.x - at.x) * close, y: at.y + (goal.y - at.y) * close };
      rolled = Math.hypot(next.x - at.x, next.y - at.y); this.hdg = close === 1 ? rest : this.hdg + angleDiff(rest, this.hdg) * close; this.put(root, next, this.hdg); this.speed = tug!.speed; this.path = [];
    } else {
      while (this.path.length && Math.hypot(this.path[0]!.x - at.x, this.path[0]!.y - at.y) < 5) this.path.shift();
      const target = this.path[0] ?? goal, way = { x: target.x - at.x, y: target.y - at.y }, left = Math.hypot(way.x, way.y);
      if (!this.path.length && left < 1.2) { const step = Math.min(1, passed * 2.5); this.speed = 0; this.hdg += angleDiff(rest, this.hdg) * step; this.put(root, { x: at.x + way.x * step, y: at.y + way.y * step }, this.hdg); rolled = left * step; }
      else {
        const off = angleDiff(headingOf(way.x, way.y), this.hdg), wanted = Math.min(DRIVE_SPEED, this.path.length ? DRIVE_SPEED : 1 + left * .7) * Math.max(.22, Math.cos(Math.min(90, Math.abs(off)) * Math.PI / 180));
        this.speed += Math.max(-DRIVE_ACCEL * 2 * passed, Math.min(DRIVE_ACCEL * passed, wanted - this.speed)); this.hdg += Math.max(-STEER * passed, Math.min(STEER * passed, off));
        rolled = Math.min(this.speed * passed, left); const a = this.hdg * Math.PI / 180; this.put(root, { x: at.x + Math.sin(a) * rolled, y: at.y + Math.cos(a) * rolled }, this.hdg);
      }
    }
    const steer = rolled > .001 ? Math.max(-.6, Math.min(.6, -angleDiff(this.hdg, before) * Math.PI / 180 / rolled * 1.6)) : 0;
    for (const { group, radius, steers } of wheels) { group.rotation.z -= rolled / radius; if (steers) group.rotation.y += (steer - group.rotation.y) * Math.min(1, passed * 6); }
    this.rope.visible = !!hitch && !!moving && Math.hypot(root.position.x - hook!.x, root.position.z - hook!.z) < TOW_LINK_M + 1.5; if (!this.rope.visible) return;
    const line = this.rope.geometry.getAttribute("position") as THREE.BufferAttribute, a = radians(this.hdg); line.setXYZ(0, hook!.x, hook!.y, hook!.z); line.setXYZ(1, root.position.x - Math.cos(a) * 1.4, .45, root.position.z + Math.sin(a) * 1.4); line.needsUpdate = true;
  }

  private walk(world: World, moving: Aircraft | undefined, hookOf: HookOf, share: number, passed: number, jumped: boolean): void {
    const { root, legs, arms } = this.helper, { field } = this, cable = field.cable(world.time), start = headingOf(field.dir.x, field.dir.y), brought = moving?.glider!.stage === "queued" ? moving : undefined;
    const waiting = cable?.lying ? cable.glider : undefined, flying = field.gliders.find((ac) => ac.glider!.stage === "launch"), wing = brought ?? waiting ?? flying;
    let goal = field.fromStart(...WAITING), facing = start + 60, holds = false, carries = false;
    if (waiting && cable!.hooking !== undefined) { const end = this.cableEnd(waiting, cable!.hooking, hookOf); if (end) { goal = { x: end.x + field.out.x * .45, y: -end.z + field.out.y * .45 }; facing = start + 180; carries = true; } }
    // The cable is not back yet: wait where its end will lie.
    else if (!wing && field.gliders.some((ac) => ac.glider!.stage === "queued" && !ac.route && Math.hypot(ac.pos.x - field.launchPoint.x, ac.pos.y - field.launchPoint.y) < .5)) { goal = field.fromStart(8, 1.7); facing = start; }
    // At the lower wing tip: beside the glider while it is moved, at the start until it has left.
    else if (wing) { const from = wing === flying ? field.launchPoint : { x: wing.lastPos.x + (wing.pos.x - wing.lastPos.x) * share, y: wing.lastPos.y + (wing.pos.y - wing.lastPos.y) * share }, a = (wing === flying ? start : wing.hdg) * Math.PI / 180; goal = { x: from.x + Math.sin(a) * .1 + Math.cos(a) * 7.55, y: from.y + Math.cos(a) * .1 - Math.sin(a) * 7.55 }; facing = wing === flying ? start : wing.hdg; holds = wing.glider!.stage === "cleared" || wing.gs > .05 && wing !== flying; }
    const at: Vec2 = { x: root.position.x, y: -root.position.z }, way = { x: goal.x - at.x, y: goal.y - at.y }, left = Math.hypot(way.x, way.y), haste = left > 6 ? WALK_SPEED * 1.7 : WALK_SPEED, beside = holds && !!brought && left < 1.5, step = jumped ? left : Math.min(left, (beside ? 6 : haste) * passed);
    const hdg = 90 - root.rotation.y * 180 / Math.PI, wanted = step > .004 && !beside && !carries ? headingOf(way.x, way.y) : facing;
    const next = left > .001 ? { x: at.x + way.x / left * step, y: at.y + way.y / left * step } : at; this.put(root, next, jumped ? facing : hdg + angleDiff(wanted, hdg) * Math.min(1, passed * 6));
    this.stride += step * 3.1; if (passed > 0) this.pace += (Math.min(1, step / passed / 1.2) - this.pace) * Math.min(1, passed * 8); const swing = Math.sin(this.stride) * .6 * this.pace; legs[0]!.rotation.z = swing; legs[1]!.rotation.z = -swing;
    arms[0]!.rotation.z = carries ? .9 : holds && left < 1.5 ? 1.35 : -swing * .8; arms[1]!.rotation.z = carries ? .9 : swing * .8;
  }

  /** The end of the cable while it is carried from the grass to the hook */
  cableEnd(ac: Aircraft, share: number, hookOf: HookOf): THREE.Vector3 | null {
    const hook = hookOf(ac); if (!hook) return null; const ground = this.field.fromStart(8, 1.2), t = Math.max(0, Math.min(1, share * 1.9 - .78)), smooth = t * t * (3 - 2 * t);
    return new THREE.Vector3(ground.x + (hook.x - ground.x) * smooth, .1 + (hook.y - .1) * smooth + Math.sin(smooth * Math.PI) * .7, -ground.y + (hook.z + ground.y) * smooth);
  }
}
