import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { VisitorModel } from "./visitor-model";
import { makeAircraftMesh, updateAircraftModel } from "./aircraft-model";
import { buildAirportModel } from "./airport-model";
import { TRIBUTE, buildAirfieldModel } from "./airfield-model";
import type { World } from "../sim/world";
import type { Aircraft } from "../sim/types";
import { TICK } from "../sim/constants";
import { angleDiff, toFt, toKt } from "../sim/units";
import { AircraftLights } from "./aircraft-lights";
import { WeatherModel } from "./weather-model";
import { GliderModel, HOOK } from "./glider-model";
import type { Surroundings } from "../data/surroundings";
import { disposeModel } from "./model-tools";
import { buildCountryside } from "./countryside";
import { Forest, WoodMap } from "./forest";
import { buildSurroundings, FADE_M } from "./surroundings-model";
import { EnvironmentModel } from "./environment-model";
import { LIGHT_LOOKS, lightPeriod, skyTexture, type LightPeriod } from "./lighting";

interface Pose { time: number; x: number; y: number; alt: number; hdg: number }
/** Windows and rows that lie over the picture */
const COVERS = ".scene-top > :not(.scene-notices), .scene-notices > *, .workspace-window > .radio, .radio-chip, .focus-mode .monitor-switch, .picture-credit, .workspace-window.floating > *";
export type ViewMode = "tower" | "overview" | "follow" | "top";

/** Eye level above the middle of the cab, which is what the airport data gives as tower height. */
const EYE_M = 1.5;
const FOV = 48, TOWER_FOV = 58, MIN_FOV = 7, MAX_FOV = 70;

/** Direction from the eye to a point in the scene */
export function gazeAt(eye: { x: number; y: number; z: number }, point: { x: number; y: number; z: number }): { yaw: number; pitch: number } {
  const x = point.x - eye.x, y = point.y - eye.y, z = point.z - eye.z;
  return { yaw: Math.atan2(-x, -z), pitch: Math.atan2(y, Math.hypot(x, z)) };
}

/** Time of the picture: the simulation shows its last step as `ahead` goes from 0 to 1. */
export const pictureTime = (time: number, ahead: number): number => time - TICK + ahead * TICK;
/** How fast the chase camera may swing around, in degrees per second */
const SWING_DEG = 38, SWING_SEC = .9;
/**
 * Course the chase camera has taken over so far. It trails the aircraft softly, so small corrections while taxiing do not shake the picture.
 * Without `turning` it keeps its direction.
 */
export function swing(course: number, hdg: number, seconds: number, turning: boolean): number {
  const off = angleDiff(hdg, course); if (!turning || seconds <= 0) return course;
  return course + Math.max(-SWING_DEG * seconds, Math.min(SWING_DEG * seconds, off * (1 - Math.exp(-seconds / SWING_SEC))));
}

/** The ring on the ground helps to find a small aircraft from afar. Nobody needs it while following one or standing close by. */
export const needsRing = (view: ViewMode, distanceM: number, lengthM: number): boolean => view !== "follow" && distanceM > Math.max(150, lengthM * 14);

/** Where the camera hears from: scene coordinates, height above the field, direction to its right. */
export interface Listener { x: number; z: number; height: number; rightX: number; rightZ: number; followId: string | null }

/**
 * Camera yaw from the tower onto the runway. If it does not fit into the picture, the threshold with
 * touchdown zone and holding point stays in view, because that is where clearances are needed.
 */
export function runwayYaw(tower: { x: number; y: number }, threshold: { x: number; y: number }, end: { x: number; y: number }, viewAngle: number): number {
  const yawTo = (point: { x: number; y: number }) => Math.atan2(tower.x - point.x, point.y - tower.y);
  const from = yawTo(threshold), turn = Math.atan2(Math.sin(yawTo(end) - from), Math.cos(yawTo(end) - from));
  return from + Math.sign(turn) * Math.min(Math.abs(turn) / 2, Math.max(0, viewAngle / 2 - .2));
}

const wx = (x: number) => x;
const wz = (y: number) => -y;

export class Scene3D {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private aircraftLayer = new THREE.Group();
  private labels: HTMLDivElement;
  private labelEls = new Map<string, HTMLDivElement>();
  private labelOffsets = new Map<string, number>();
  /** Lines from the labels to the aircraft. They have a layer of their own below all labels, so none runs across a text. */
  private readonly leaders = document.createElement("div");
  private leaderEls = new Map<string, HTMLElement>();
  private meshes = new Map<string, THREE.Group>();
  private view: ViewMode = "tower";
  private followId: string | null = null;
  private lastFollowId: string | null = null;
  /** Chase view turns with the aircraft */
  turning = true;
  private courseAt = 0;
  /** Seconds of real time in which the picture has not moved on */
  private still = 0;
  private course = 0;
  private world: World;
  private disposed = false;
  private tmp = new THREE.Vector3();
  private onSelect: (id: string | null) => void;
  private boundClick: (e: MouseEvent) => void;
  private resizeObs: ResizeObserver;
  private resizeFrame: number | null = null;
  private renderWidth = 0;
  private renderHeight = 0;
  private el: HTMLElement;
  private shadows: boolean;
  private pointerStart = { x: 0, y: 0 };
  private boundPointerDown: (e: PointerEvent) => void;
  private halo = new THREE.Mesh(new THREE.RingGeometry(14, 14.35, 80), new THREE.MeshBasicMaterial({ color: 0xb7ebd8, transparent: true, opacity: .38, side: THREE.DoubleSide, depthWrite: false }));
  /** Last two positions of every aircraft. The simulation runs in ten steps a second, the picture glides from one to the next. */
  private tracks = new Map<string, { from: Pose; to: Pose; shown: Pose }>();
  private quality: "low" | "balanced" | "high";
  private environment: EnvironmentModel;
  private gliderField: GliderModel | null = null;
  private visitorField: VisitorModel | null = null;
  /** Airfields are smaller, so cameras stay closer. */
  private small: boolean;
  private period: LightPeriod;
  private skyMap: THREE.Texture | null = null;
  private reflection: THREE.WebGLRenderTarget | null = null;
  private sun: THREE.DirectionalLight | null = null;
  private sunOffset = new THREE.Vector3();
  private shadowRadius = 1800;
  private lights = new AircraftLights();
  private weather: WeatherModel;
  private hemisphere: THREE.HemisphereLight | null = null;
  private halos: THREE.PointsMaterial | null = null;
  private towerModel: THREE.Object3D | null = null;
  /** Looking out of the tower: the camera stays put and only turns and zooms. */
  private seated = false;
  private yaw = 0;
  /** Aircraft the head turns to and stays on, until the player looks around */
  private gazeId: string | null = null;
  /** Selection the view has already reacted to */
  private gazedSelection: string | null = null;
  private pitch = 0;
  private pointers = new Map<number, { x: number; y: number }>();
  private lookEvents = new AbortController();

  constructor(
    el: HTMLElement,
    labelsEl: HTMLDivElement,
    world: World,
    onSelect: (id: string | null) => void,
    opts: { shadows?: boolean; quality?: "low" | "balanced" | "high" } = {},
  ) {
    this.el = el;
    this.world = world;
    this.onSelect = onSelect;
    this.labels = labelsEl; this.leaders.className = "leaders"; this.labels.prepend(this.leaders);
    this.shadows = opts.shadows !== false;
    this.small = !!world.idx.def.scenery; this.environment = new EnvironmentModel(world.idx.def);
    this.quality = opts.quality ?? "balanced";
    this.period = lightPeriod(world.level.startClockMin + world.time / 60);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true });
    this.renderer.setPixelRatio(this.shadows ? Math.min(window.devicePixelRatio, this.quality === "high" ? 2 : 1.5) : 1);
    this.renderer.setSize(el.clientWidth, el.clientHeight);
    this.renderer.shadowMap.enabled = this.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = LIGHT_LOOKS[this.period].exposure;
    el.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(FOV, el.clientWidth / Math.max(1, el.clientHeight), 1, 60000);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.minDistance = this.small ? 14 : 60;
    this.controls.maxDistance = 9000;

    this.buildSky();
    this.buildLights();
    this.buildAirport();
    this.scene.add(this.environment.root);
    if (world.idx.def.glider) { this.gliderField = new GliderModel(world); this.scene.add(this.gliderField.root); }
    if (world.idx.def.heliport || world.idx.def.dropZone) { this.visitorField = new VisitorModel(world); this.scene.add(this.visitorField.root); }
    this.weather = new WeatherModel(LIGHT_LOOKS[this.period].fog, this.period, this.sunOffset);
    this.scene.add(this.weather.root, this.lights.points);
    this.scene.add(this.aircraftLayer);
    this.halo.rotation.x = -Math.PI / 2; this.halo.visible = false; this.scene.add(this.halo);
    this.setView("tower");
    this.listenForLook();

    this.boundClick = (e: MouseEvent) => this.handleClick(e);
    this.boundPointerDown = (e) => { this.pointerStart = { x: e.clientX, y: e.clientY }; };
    this.renderer.domElement.addEventListener("pointerdown", this.boundPointerDown);
    this.renderer.domElement.addEventListener("click", this.boundClick);
    this.resizeObs = new ResizeObserver(() => { if (this.resizeFrame === null) this.resizeFrame = requestAnimationFrame(() => { this.resizeFrame = null; this.resize(); }); });
    this.resizeObs.observe(el);
    this.resize();
  }

  private buildSky(): void {
    this.skyMap = skyTexture(this.period); this.scene.background = this.skyMap;
    if (this.shadows && this.quality !== "low") {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.reflection = pmrem.fromEquirectangular(this.skyMap); this.scene.environment = this.reflection.texture; pmrem.dispose();
    }
    this.scene.fog = new THREE.Fog(LIGHT_LOOKS[this.period].fog, 4800, 26000);
  }

  private buildLights(): void {
    const look = LIGHT_LOOKS[this.period], evening = this.period !== "day";
    const hemi = new THREE.HemisphereLight(evening ? 0xa9c4e7 : 0xd8eafa, 0x596249, look.skyLight);
    this.scene.add(hemi); this.hemisphere = hemi;

    const sun = new THREE.DirectionalLight(look.sun, look.sunlight);
    sun.position.set(900, evening ? 600 : 1700, 1300); this.sunOffset.copy(sun.position); this.sun = sun;
    sun.castShadow = this.shadows;
    sun.shadow.mapSize.set(this.quality === "high" ? 4096 : 2048, this.quality === "high" ? 4096 : 2048);
    const cam = sun.shadow.camera as THREE.OrthographicCamera;
    cam.left = -1800;
    cam.right = 1800;
    cam.top = 1800;
    cam.bottom = -1800;
    cam.near = 100;
    cam.far = 6000;
    sun.shadow.bias = -0.00015;
    sun.shadow.normalBias = .12;
    this.scene.add(sun, sun.target);
    if (evening && this.small) {
      // A few floodlights on the hangars light the apron.
      for (const stand of this.world.idx.def.stands.filter((_, i) => i % 2 === 0)) { const light = new THREE.SpotLight(0xffe8c7, this.period === "night" ? 5200 : 900, 90, Math.PI / 3, .7, 2); light.position.set(stand.pos.x + 6, 9, wz(stand.pos.y - 22)); light.target.position.set(stand.pos.x, 0, wz(stand.pos.y + 8)); this.scene.add(light, light.target); }
    } else if (evening) {
      for (const stand of this.world.idx.def.stands) {
        const apronLight = new THREE.SpotLight(0xffe8c7, this.period === "night" ? 42000 : 7000, 260, Math.PI / 3, .6, 2);
        apronLight.position.set(stand.pos.x - 55, 46, wz(550));
        apronLight.target.position.set(stand.pos.x, 0, wz(475));
        this.scene.add(apronLight, apronLight.target);
      }
    }
  }

  private airportModel: THREE.Group | null = null;
  private tribute: THREE.Object3D | null = null;
  private surroundings: THREE.Group | null = null;
  private countryside: THREE.Group | null = null;
  private forest: Forest | null = null;

  /** The map arrives later than the first picture, so the airport is built again without the drawn woods. */
  setSurroundings(data: Surroundings | null): void {
    const detailed = this.shadows && this.quality !== "low";
    for (const old of [this.surroundings, this.airportModel]) if (old) { this.scene.remove(old); disposeModel(old); }
    const woods = new WoodMap(); this.surroundings = data ? buildSurroundings(data, this.period, detailed, woods) : null; if (this.surroundings) this.scene.add(this.surroundings);
    this.buildAirport(woods); if (this.towerModel) this.towerModel.visible = !this.seated;
  }

  private buildAirport(woods = new WoodMap()): void {
    const detailed = this.shadows && this.quality !== "low";
    const airport = this.airportModel = this.small ? buildAirfieldModel(this.world.idx, this.period, detailed, !!this.surroundings) : buildAirportModel(this.world.idx, this.period, detailed);
    this.towerModel = airport.getObjectByName("tower") ?? null;
    // Behind the map, or behind the drawn groves without one, the land goes on.
    if (this.countryside) { this.scene.remove(this.countryside); disposeModel(this.countryside); this.countryside = null; }
    if (this.forest) { this.scene.remove(this.forest.root); this.forest.dispose(); this.forest = null; }
    if (this.small) {
      const [from, to] = this.surroundings ? FADE_M : [2_600, 4_200]; this.countryside = buildCountryside(from, to, woods); this.forest = new Forest(woods, detailed); this.scene.add(this.countryside, this.forest.root);
    }
    this.halos = (airport.getObjectByName("lamp-halos") as THREE.Points | undefined)?.material as THREE.PointsMaterial ?? null;
    this.tribute = airport.getObjectByName(TRIBUTE) ?? null;
    this.scene.add(airport);
  }

  setView(view: ViewMode): void {
    const stayed = this.seated && view === "tower";
    this.view = view;
    this.camera.up.set(0, 1, 0);
    this.controls.enableRotate = view !== "top";
    this.controls.mouseButtons.LEFT = view === "top" ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE;
    this.controls.touches.ONE = view === "top" ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE;
    const tower = this.world.idx.def.tower;
    this.seated = view === "tower" && !!tower;
    this.setFov(this.seated ? TOWER_FOV : FOV);
    if (this.towerModel) this.towerModel.visible = !this.seated;
    if (this.seated) {
      this.controls.enabled = false;
      this.camera.position.set(wx(tower!.pos.x), tower!.heightM + EYE_M, wz(tower!.pos.y));
      const chosen = this.followId && this.world.find(this.followId) ? this.followId : null;
      this.gazeId = chosen; this.gazedSelection = this.followId;
      if (!chosen) this.faceRunway();
      else if (!stayed) this.gaze(1);
      return;
    }
    if (view === "tower" || view === "overview") {
      this.controls.enabled = true;
      // With winch launches the strips north of the runway belong into the picture.
      if (this.world.gliders) { this.camera.position.set(640, 400, -760); this.controls.target.set(290, 0, wz(-10)); }
      else if (this.world.idx.def.tribute) {
        // From the side on which the lettering can be read, with all of it in the picture.
        const { pos, hdg } = this.world.idx.def.tribute, a = hdg * Math.PI / 180, x = pos.x * .4, y = pos.y * .4;
        this.camera.position.set(x - Math.sin(a) * 440, 220, wz(y - Math.cos(a) * 440)); this.controls.target.set(x, 0, wz(y));
      }
      else if (this.small) { this.camera.position.set(330, 200, -300); this.controls.target.set(-20, 0, wz(-95)); }
      else { this.camera.position.set(1080, 560, 840); this.controls.target.set(140, 0, wz(120)); }
    } else if (view === "top") {
      this.controls.enabled = true;
      this.camera.up.set(0, 0, -1);
      const [height, north] = this.small ? [1650, -60] : [3000, 250];
      this.camera.position.set(0, height, wz(north));
      this.controls.target.set(0, 0, wz(north));
    } else {
      this.controls.enabled = true;
      const ac = this.followId ? this.world.find(this.followId) : null;
      if (ac) {
        const p = new THREE.Vector3(wx(ac.pos.x), Math.max(0, ac.altM - this.world.idx.def.elevationM), wz(ac.pos.y));
        p.y += 4;
        this.camera.position.copy(p).add(this.chaseOffset(ac.hdg, ac.lengthM));
        this.controls.target.copy(p);
        this.lastFollowId = ac.id; this.course = ac.hdg;
      }
    }
    this.controls.update();
  }

  listener(): Listener {
    const { position, matrixWorld } = this.camera, right = this.tmp.setFromMatrixColumn(matrixWorld, 0);
    return { x: position.x, z: position.z, height: position.y, rightX: right.x, rightZ: right.z, followId: this.view === "follow" ? this.followId : null };
  }

  private faceRunway(): void {
    const { threshold, end } = this.world.idx.runway, vertical = this.camera.fov * Math.PI / 360;
    this.yaw = runwayYaw(this.world.idx.def.tower!.pos, threshold, end, 2 * Math.atan(Math.tan(vertical) * this.camera.aspect)); this.pitch = .03;
    this.look();
  }
  /** Turns towards the chosen aircraft. Share 1 looks there at once. */
  private gaze(share: number): void {
    const ac = this.gazeId ? this.world.find(this.gazeId) : null; if (!ac) { this.gazeId = null; return; }
    const { yaw, pitch } = gazeAt(this.camera.position, { x: wx(this.shown(ac).x), y: Math.max(0, this.shown(ac).alt - this.world.idx.def.elevationM) + ac.lengthM * .1, z: wz(this.shown(ac).y) });
    this.yaw += Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)) * share; this.pitch += (pitch - this.pitch) * share; this.look();
  }
  private look(): void {
    this.pitch = THREE.MathUtils.clamp(this.pitch, -1.2, 1.2);
    this.camera.rotation.set(this.pitch, this.yaw, 0, "YXZ");
    this.camera.updateMatrixWorld();
  }
  private setFov(fov: number): void {
    this.camera.fov = THREE.MathUtils.clamp(fov, MIN_FOV, MAX_FOV); this.camera.updateProjectionMatrix();
  }

  /** Dragging turns the head, the wheel or two fingers work like binoculars. Active only in the tower. */
  private listenForLook(): void {
    const canvas = this.renderer.domElement, options = { signal: this.lookEvents.signal };
    // Shows that the lettering in the grass is a link.
    if (this.tribute) canvas.addEventListener("pointermove", (event) => { const over = !event.buttons && !!this.tribute && this.aim(event).ray.intersectObject(this.tribute).length > 0; canvas.style.cursor = over ? "pointer" : ""; canvas.title = over ? this.world.idx.def.tribute!.url : ""; }, options);
    canvas.addEventListener("pointerdown", (event) => { if (this.seated) { this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY }); canvas.setPointerCapture(event.pointerId); } }, options);
    canvas.addEventListener("pointermove", (event) => {
      const last = this.pointers.get(event.pointerId); if (!this.seated || !last) return;
      const other = [...this.pointers].find(([id]) => id !== event.pointerId)?.[1], now = { x: event.clientX, y: event.clientY };
      if (other) this.setFov(this.camera.fov * Math.hypot(last.x - other.x, last.y - other.y) / Math.max(1, Math.hypot(now.x - other.x, now.y - other.y)));
      else {
        const perPixel = this.camera.fov * Math.PI / 180 / Math.max(1, this.renderHeight);
        if (Math.hypot(event.clientX - this.pointerStart.x, event.clientY - this.pointerStart.y) > 5) this.gazeId = null;
        this.yaw += (now.x - last.x) * perPixel; this.pitch += (now.y - last.y) * perPixel; this.look();
      }
      this.pointers.set(event.pointerId, now);
    }, options);
    for (const type of ["pointerup", "pointercancel"] as const) canvas.addEventListener(type, (event) => { this.pointers.delete(event.pointerId); }, options);
    canvas.addEventListener("wheel", (event) => { if (!this.seated) return; event.preventDefault(); this.setFov(this.camera.fov * Math.exp(THREE.MathUtils.clamp(event.deltaY, -120, 120) * .0016)); }, { ...options, passive: false });
  }

  setFollow(id: string | null): void {
    this.followId = id;
    if (this.view === "follow") this.setView("follow");
  }

  private chaseOffset(hdg: number, length = 40): THREE.Vector3 {
    const r = (hdg * Math.PI) / 180;
    const fwd = new THREE.Vector3(Math.sin(r), 0, -Math.cos(r));
    const side = new THREE.Vector3(Math.cos(r), 0, Math.sin(r));
    const scale = THREE.MathUtils.clamp(length / 40, length < 15 ? .28 : .8, 1.75);
    return fwd.multiplyScalar(-78 * scale).addScaledVector(side, 58 * scale).add(new THREE.Vector3(0, 29 * scale, 0));
  }

  private resize(): void {
    const w = this.el.clientWidth;
    const h = this.el.clientHeight;
    if (w === 0 || h === 0) return;
    if (w === this.renderWidth && h === this.renderHeight) return;
    this.renderWidth = w; this.renderHeight = h;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private aim(e: MouseEvent): { ndc: THREE.Vector2; ray: THREE.Raycaster } {
    const rect = this.renderer.domElement.getBoundingClientRect(), ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1), ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera); return { ndc, ray };
  }

  private handleClick(e: MouseEvent): void {
    if (Math.hypot(e.clientX - this.pointerStart.x, e.clientY - this.pointerStart.y) > 5) return;
    const rect = this.renderer.domElement.getBoundingClientRect(), { ndc, ray } = this.aim(e);
    const hits = ray.intersectObjects(this.aircraftLayer.children, true);
    if (hits.length === 0) {
      // Distant aircraft are only a few pixels wide, so a near miss counts too.
      let nearest: string | null = null, best = 22;
      for (const [id, mesh] of this.meshes) {
        this.tmp.copy(mesh.position).project(this.camera); if (Math.abs(this.tmp.z) > 1) continue;
        const distance = Math.hypot((this.tmp.x - ndc.x) * rect.width / 2, (this.tmp.y - ndc.y) * rect.height / 2);
        if (distance < best) { best = distance; nearest = id; }
      }
      // Aircraft come first, the lettering in the grass is only a link.
      if (!nearest && this.tribute && ray.intersectObject(this.tribute).length) { window.open(this.world.idx.def.tribute!.url, "_blank", "noopener,noreferrer"); return; }
      this.onSelect(nearest);
      return;
    }
    let obj: THREE.Object3D | null = hits[0]!.object;
    while (obj && !obj.userData.aircraftId) obj = obj.parent;
    this.onSelect((obj?.userData.aircraftId as string) ?? null);
  }

  /** `ahead`: share of the next simulation step that has already passed */
  private glide(ac: Aircraft, time: number, ahead: number): Pose {
    const now: Pose = { time, x: ac.pos.x, y: ac.pos.y, alt: ac.altM, hdg: ac.hdg }, track = this.tracks.get(ac.id);
    // Loading, replays and jumps in time start afresh.
    if (!track || time < track.to.time || time - track.to.time > 1 || Math.hypot(now.x - track.to.x, now.y - track.to.y) > 150) { this.tracks.set(ac.id, { from: now, to: now, shown: now }); return now; }
    if (time > track.to.time) { track.from = track.to; track.to = now; }
    const { from, to } = track, span = to.time - from.time, share = span > 0 ? THREE.MathUtils.clamp((pictureTime(time, ahead) - from.time) / span, 0, 1) : 1, mix = (a: number, b: number) => a + (b - a) * share;
    return track.shown = { time, x: mix(from.x, to.x), y: mix(from.y, to.y), alt: mix(from.alt, to.alt), hdg: from.hdg + angleDiff(to.hdg, from.hdg) * share };
  }
  /** Where an aircraft is drawn at the moment */
  private shown(ac: Aircraft): Pose { return this.tracks.get(ac.id)?.shown ?? { time: 0, x: ac.pos.x, y: ac.pos.y, alt: ac.altM, hdg: ac.hdg }; }

  update(world: World, dtReal: number, view: ViewMode, selected: string | null, follow: string | null, ahead = 1): void {
    this.world = world;
    this.environment.update(world); this.visitorField?.update(world, this.camera);
    this.followId = follow ?? selected;

    const alive = new Set<string>();
    for (const ac of world.everyone()) {
      alive.add(ac.id);
      let mesh = this.meshes.get(ac.id);
      if (!mesh) {
        mesh = makeAircraftMesh(ac.typeId, ac.airline);
        mesh.userData.aircraftId = ac.id;
        mesh.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
          }
        });
        this.aircraftLayer.add(mesh);
        this.meshes.set(ac.id, mesh);
      }
      const pose = this.glide(ac, world.time, ahead);
      mesh.position.set(wx(pose.x), Math.max(0, pose.alt - world.idx.def.elevationM), wz(pose.y));
      mesh.rotation.y = ((90 - pose.hdg) * Math.PI) / 180;
      const isSel = ac.id === selected;
      // Seen from far above, aircraft grow a little. Tower and chase view keep the true size.
      const pixels = ac.lengthM * this.renderHeight / (2 * Math.max(1, this.camera.position.distanceTo(mesh.position)) * Math.tan(this.camera.fov * Math.PI / 360));
      mesh.scale.setScalar(this.seated || this.view === "follow" ? 1 : THREE.MathUtils.clamp(26 / pixels, 1, ac.lengthM < 15 ? 3 : 1.7));
      updateAircraftModel(mesh, ac, dtReal, world.idx.def.elevationM, world.time);
      void isSel;
    }

    for (const [id, mesh] of this.meshes) {
      if (!alive.has(id)) {
        this.aircraftLayer.remove(mesh);
        mesh.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh) {
            m.geometry.dispose();
            const mat = m.material as THREE.Material | THREE.Material[];
            if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
            else mat.dispose();
          }
        });
        this.meshes.delete(id); this.tracks.delete(id);
      }
    }

    if (view !== this.view) {
      this.setView(view);
    }

    if (view === "follow" && this.followId) {
      const ac = world.find(this.followId);
      const pose = ac && this.shown(ac);
      if (ac && pose && ac.id !== this.lastFollowId) {
        const p = new THREE.Vector3(wx(pose.x), Math.max(0, pose.alt - world.idx.def.elevationM), wz(pose.y));
        p.y += 4;
        this.camera.position.copy(p).add(this.chaseOffset(ac.hdg, ac.lengthM));
        this.controls.target.copy(p);
        this.lastFollowId = ac.id; this.course = pose.hdg;
      }
      if (pose) {
        const p = new THREE.Vector3(wx(pose.x), Math.max(0, pose.alt - world.idx.def.elevationM), wz(pose.y));
        p.y += 4;
        const delta = p.clone().sub(this.controls.target);
        this.controls.target.copy(p);
        this.camera.position.add(delta);
        // Swing around the aircraft by as much as it has turned. The angle and distance the player has chosen stay.
        // Counted in game time: at four times the speed a circling glider turns four times as fast, and the camera with it.
        // The simulation moves in tenths of a second, the picture in between. Only the time of the picture passes evenly.
        const now = pictureTime(world.time, ahead); this.still = now === this.courseAt ? this.still + dtReal : 0;
        // During a pause the camera finishes its turn in real time.
        const passed = this.still > .5 ? Math.min(.1, dtReal) : now - this.courseAt; this.courseAt = now;
        const course = swing(this.course, pose.hdg, THREE.MathUtils.clamp(passed, 0, 1), this.turning), turned = (this.course - course) * Math.PI / 180; this.course = this.turning ? course : pose.hdg;
        if (turned) this.camera.position.sub(p).applyAxisAngle(new THREE.Vector3(0, 1, 0), turned).add(p);
      }
    } else if (view === "follow" && !this.followId && this.lastFollowId) {
      this.lastFollowId = null; this.setView("tower"); this.view = "follow";
    }

    const selectedAc = selected ? world.find(selected) : null;
    this.halo.visible = !!selectedAc && selectedAc.altM - world.idx.def.elevationM < 5 && needsRing(view, this.camera.position.distanceTo(this.tmp.set(wx(this.shown(selectedAc).x), 0, wz(this.shown(selectedAc).y))), selectedAc.lengthM);
    if (selectedAc) { const pose = this.shown(selectedAc); this.halo.position.set(pose.x, .35, -pose.y); this.halo.scale.setScalar(Math.max(selectedAc.lengthM < 15 ? .45 : .85, selectedAc.lengthM / 40)); }
    if (this.sun && this.shadows) {
      const local = selectedAc && selectedAc.altM - world.idx.def.elevationM < 150;
      const radius = local ? this.small ? 160 : 300 : this.small ? 900 : 1800, target = this.sun.target.position;
      target.set(local ? Math.round(selectedAc.pos.x / 4) * 4 : 0, 0, local ? -Math.round(selectedAc.pos.y / 4) * 4 : 0);
      this.sun.position.copy(target).add(this.sunOffset);
      if (radius !== this.shadowRadius) {
        this.shadowRadius = radius; const camera = this.sun.shadow.camera;
        camera.left = camera.bottom = -radius; camera.right = camera.top = radius; camera.updateProjectionMatrix();
      }
    }
    if (!this.seated) this.controls.update();
    else {
      if (selected !== this.gazedSelection) { this.gazedSelection = selected; this.gazeId = selected; }
      if (this.gazeId) this.gaze(1 - Math.exp(-dtReal * 5));
    }
    this.gliderField?.update(world, (ac) => { const mesh = this.meshes.get(ac.id); return mesh ? mesh.localToWorld(HOOK.clone()) : null; }, ahead);
    this.forest?.update(this.camera.position);
    const sky = this.weather.update(world, this.camera, this.scene.fog as THREE.Fog), look = LIGHT_LOOKS[this.period];
    if (this.sun) this.sun.intensity = look.sunlight * (1 - .72 * Math.min(1, Math.max(sky.murk + sky.rain * .5, sky.overcast * .75)));
    if (this.hemisphere) this.hemisphere.intensity = look.skyLight * (1 + .25 * sky.murk - .15 * sky.rain);
    if (this.halos) { this.halos.opacity = Math.max(this.period === "night" ? .9 : this.period === "dusk" ? .35 : 0, Math.min(.6, sky.murk * .9)); this.halos.visible = this.halos.opacity > .02; }
    this.camera.updateMatrixWorld();
    this.lights.update(world, this.meshes, this.camera, this.period, sky, this.renderer.getPixelRatio());
    this.renderer.render(this.scene, this.camera);
    this.updateLabels(world, selected);
    void dtReal;
  }

  /** What lies over the picture, in its own coordinates. Measured a few times a second, that is enough for windows that hardly move. */
  private covers: { left: number; top: number; right: number; bottom: number }[] = [];
  private coversAt = -Infinity;
  private measureCovers(): void {
    const now = performance.now(); if (now - this.coversAt < 200) return; this.coversAt = now;
    const frame = this.el.getBoundingClientRect(), root = this.el.parentElement ?? document;
    this.covers = [...root.querySelectorAll(COVERS)].map((el) => el.getBoundingClientRect()).filter((box) => box.width > 0 && box.height > 0 && box.right > frame.left && box.left < frame.right && box.bottom > frame.top && box.top < frame.bottom)
      .map((box) => ({ left: box.left - frame.left - 3, top: box.top - frame.top - 3, right: box.right - frame.left + 3, bottom: box.bottom - frame.top + 3 }));
  }

  private updateLabels(world: World, selected: string | null): void {
    this.measureCovers();
    const w = this.el.clientWidth;
    const h = this.el.clientHeight;
    const seen = new Set<string>();

    const scale = Number(document.documentElement.dataset.text ?? 100) / 100, occupied: { x: number; y: number; width: number }[] = [];
    const conflicts = new Set(world.conflicts.flatMap((pair) => pair.split("|")));
    const aircraft = world.everyone().filter((ac) => ac.glider?.stage !== "queued").sort((a, b) => Number(b.id === selected) - Number(a.id === selected) || Number(conflicts.has(b.id)) - Number(conflicts.has(a.id)));
    for (const ac of aircraft) {
      seen.add(ac.id);
      let el = this.labelEls.get(ac.id);
      if (!el) {
        el = document.createElement("div");
        el.className = "ac-label";
        el.innerHTML = `<span class="cs"></span><span class="meta"></span>`;
        el.addEventListener("mousedown", (ev) => {
          ev.stopPropagation();
          this.onSelect(ac.id);
        });
        this.labels.appendChild(el);
        this.labelEls.set(ac.id, el);
        const line = document.createElement("i"); this.leaders.appendChild(line); this.leaderEls.set(ac.id, line);
      }
      const leader = this.leaderEls.get(ac.id)!;
      // Tied to the drawn aircraft. The simulated one moves in ten steps a second, which would make the label shake.
      const pose = this.shown(ac); this.tmp.set(wx(pose.x), Math.max(0, pose.alt - world.idx.def.elevationM) + (ac.lengthM > 60 ? 18 : ac.lengthM < 15 ? 5 : 12), wz(pose.y));
      this.tmp.project(this.camera);
      if (this.tmp.z > 1 || this.tmp.z < -1 || this.tmp.x < -0.98 || this.tmp.x > 0.98 || this.tmp.y < -0.98 || this.tmp.y > 0.98) {
        el.style.display = leader.style.display = "none";
        continue;
      }
      const conflict = conflicts.has(ac.id), important = ac.id === selected || conflict, width = (important ? 150 : 80) * scale, tall = 26 * scale;
      const x = THREE.MathUtils.clamp(((this.tmp.x + 1) / 2) * w, width / 2 + 5, w - width / 2 - 5), anchorY = ((1 - this.tmp.y) / 2) * h;
      const cover = (bottom: number) => this.covers.find((box) => x + width / 2 > box.left && x - width / 2 < box.right && bottom > box.top && bottom - tall < box.bottom);
      const taken = (bottom: number, spare = 0) => occupied.some((box) => Math.abs(box.x - x) < (box.width + width) / 2 + 6 + spare && Math.abs(box.y - bottom) < tall + spare);
      let y = anchorY, found = false;
      for (const offset of [0, tall + 2, 2 * tall + 4]) {
        const candidate = anchorY - offset;
        if (candidate < 22 || candidate > h - 4) continue;
        // It only moves back down once there is clearly room, otherwise it would jump to and fro.
        const spare = offset < (this.labelOffsets.get(ac.id) ?? 0) ? 14 : 0;
        if (taken(candidate, spare) || cover(candidate)) continue;
        y = candidate; found = true; this.labelOffsets.set(ac.id, offset); break;
      }
      // Behind the weather row or another window: just below or above it, if that is close. Otherwise only the label that matters stays.
      const behind = found ? undefined : cover(anchorY);
      if (behind) for (const candidate of [behind.bottom + tall + 1, behind.top - 1].sort((a, b) => Math.abs(a - anchorY) - Math.abs(b - anchorY))) {
        if (candidate < 22 || candidate > h - 4 || cover(candidate) || !important && (taken(candidate) || Math.abs(candidate - anchorY) > 3 * tall)) continue;
        y = candidate; found = true; break;
      }
      if (!found && (!important || behind)) { el.style.display = leader.style.display = "none"; continue; }
      occupied.push({ x, y, width });
      el.style.display = "flex"; leader.style.display = y > anchorY ? "none" : "block"; leader.style.height = `${8 + Math.max(0, anchorY - y)}px`; leader.style.transform = `translate(${x}px, ${y}px)`;
      el.style.transform = `translate(-50%, -100%) translate(${x}px, ${y}px)`;
      el.className = `ac-label ${ac.glider ? "glider" : ac.visitor ? "visitor" : ac.kind}${ac.id === selected ? " sel" : ""}${conflict ? " conflict" : ""}`;
      const cs = el.firstElementChild as HTMLElement;
      const meta = el.lastElementChild as HTMLElement;
      if (cs.textContent !== ac.callsign) cs.textContent = ac.callsign;
      const altTxt = ac.altM - world.idx.def.elevationM > 30 ? `${Math.round(toFt(ac.altM) / 100) * 100}ft` : "";
      const metaTxt = `${altTxt} ${Math.round(toKt(ac.gs))}kt`;
      if (meta.textContent !== metaTxt) meta.textContent = metaTxt;
    }

    for (const [id, el] of this.labelEls) {
      if (!seen.has(id)) {
        el.remove(); this.labelOffsets.delete(id); this.leaderEls.get(id)?.remove(); this.leaderEls.delete(id);
        this.labelEls.delete(id);
      }
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.resizeObs.disconnect();
    if (this.resizeFrame !== null) cancelAnimationFrame(this.resizeFrame);
    this.renderer.domElement.removeEventListener("click", this.boundClick);
    this.renderer.domElement.removeEventListener("pointerdown", this.boundPointerDown);
    this.controls.dispose(); this.lookEvents.abort();
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();
    this.scene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) && !(obj instanceof THREE.Line) && !(obj instanceof THREE.Points)) return;
      geometries.add(obj.geometry);
      for (const material of Array.isArray(obj.material) ? obj.material : [obj.material]) {
        materials.add(material);
        for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
      }
    });
    geometries.forEach((g) => g.dispose());
    textures.forEach((t) => t.dispose());
    this.skyMap?.dispose(); this.forest?.dispose(); this.reflection?.dispose(); this.weather.dispose();
    materials.forEach((m) => m.dispose());
    this.labelEls.forEach((el) => el.remove());
    this.labelEls.clear(); this.leaders.remove(); this.leaderEls.clear();
    this.meshes.clear();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
