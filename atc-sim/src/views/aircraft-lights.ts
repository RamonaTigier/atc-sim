import { reducedMotion } from "../access";
import * as THREE from "three";
import type { Aircraft } from "../sim/types";
import type { World } from "../sim/world";
import type { LightPeriod } from "./lighting";
import type { Sky } from "./sky";

const MAX_LIGHTS = 256;
const RED = [1, .05, .05], GREEN = [0, .9, .25], WHITE = [1, .97, .9], WARM = [1, .92, .72];

export interface Lamp { /** Along the fuselage, sideways to the right, up; in metres. */ at: [number, number, number]; color: number[]; sizePx: number; strength: number; /** Only visible from ahead, like a headlight. */ beam?: boolean; /** Lamp of the model this light belongs to. Its place counts more than `at`. */ mount?: "left" | "right" | "tail" }

/** Which lights are on (`steadyLights`: nothing flashes). Follows real practice: beacon with engines running, strobes on the runway and in the air. */
export function lampsFor(ac: Pick<Aircraft, "phase" | "lengthM" | "takeoffPending">, aglM: number, time: number, dark: number, steadyLights = false): Lamp[] {
  if (ac.phase === "parked" || ac.phase === "done") return [];
  const span = ac.lengthM * .46, airborne = ["arrival", "approach", "departure"].includes(ac.phase), runway = ["lineup", "takeoff", "landing"].includes(ac.phase);
  const steady = .65 + .35 * dark, lamps: Lamp[] = [
    { at: [-ac.lengthM * .15, -span, 3], color: RED, sizePx: 8, strength: steady, mount: "left" }, { at: [-ac.lengthM * .15, span, 3], color: GREEN, sizePx: 8, strength: steady, mount: "right" }, { at: [-ac.lengthM * .5, 0, 4], color: WHITE, sizePx: 6, strength: steady * .8, mount: "tail" }];
  if (steadyLights || Math.sin(time * 5) > .7) lamps.push({ at: [0, 0, ac.lengthM > 60 ? 10 : 7], color: RED, sizePx: 11, strength: .7 + .3 * dark });
  if ((airborne || runway) && !steadyLights && time % 1.2 < .1) for (const side of [-1, 1]) lamps.push({ at: [-ac.lengthM * .15, side * span, 3], color: WHITE, sizePx: 15, strength: 1, mount: side < 0 ? "left" : "right" });
  if (ac.phase === "approach" || ac.phase === "landing" || ac.phase === "takeoff" || ac.phase === "lineup" && ac.takeoffPending || airborne && aglM < 3000) lamps.push({ at: [ac.lengthM * .3, 0, 2.5], color: WARM, sizePx: 26, strength: 1, beam: true });
  else if (ac.phase === "taxi_out" || ac.phase === "taxi_in") lamps.push({ at: [ac.lengthM * .36, 0, 1.6], color: WARM, sizePx: 12, strength: .4 + .4 * dark, beam: true });
  // The offsets above fit an airliner. A small aircraft is lower and closer to the ground.
  if (ac.lengthM < 15) for (const lamp of lamps) { lamp.at[2] *= .4; lamp.at[1] *= 1.35; if (lamp.beam) lamp.sizePx *= .65; }
  return lamps;
}

/** All aircraft lights in one draw call, with a constant size on screen so distant aircraft stay visible. */
export class AircraftLights {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private position = new THREE.BufferAttribute(new Float32Array(MAX_LIGHTS * 3), 3);
  private color = new THREE.BufferAttribute(new Float32Array(MAX_LIGHTS * 3), 3);
  private size = new THREE.BufferAttribute(new Float32Array(MAX_LIGHTS), 1);
  private tmp = new THREE.Vector3();

  constructor() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", this.position); geometry.setAttribute("color", this.color); geometry.setAttribute("size", this.size);
    this.points = new THREE.Points(geometry, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, // The core covers what lies behind it, the halo only adds. Otherwise a sunlit white wing would wash out red and green.
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec3 color; attribute float size; varying vec3 vColor;
        #include <common>
        #include <logdepthbuf_pars_vertex>
        void main() { vColor = color; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition; gl_PointSize = size;
        #include <logdepthbuf_vertex>
        }`,
      fragmentShader: `varying vec3 vColor;
        #include <common>
        #include <logdepthbuf_pars_fragment>
        void main() {
        #include <logdepthbuf_fragment>
          float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;
          float glow = pow(1.0 - d, 2.2) * 0.55 + smoothstep(0.32, 0.0, d); gl_FragColor = vec4(vColor * glow, smoothstep(0.42, 0.1, d) * max(vColor.r, max(vColor.g, vColor.b))); }`,
    }));
    this.points.frustumCulled = false; this.points.name = "aircraft-lights";
  }

  update(world: World, meshes: ReadonlyMap<string, THREE.Group>, camera: THREE.Camera, period: LightPeriod, sky: Sky, pixelRatio: number): void {
    const dark = Math.max(period === "night" ? 1 : period === "dusk" ? .7 : 0, sky.murk * .7), elevation = world.idx.def.elevationM;
    let count = 0;
    for (const ac of [...world.aircraft.values(), ...world.visitors?.list ?? []]) {
      const mesh = meshes.get(ac.id); if (!mesh) continue;
      mesh.updateMatrixWorld();
      const heading = ac.hdg * Math.PI / 180;
      for (const lamp of lampsFor(ac, ac.altM - elevation, world.time, dark, reducedMotion())) {
        if (count >= MAX_LIGHTS) break;
        // The model points along +x, its right wing along +z.
        const spot = lamp.mount && (mesh.userData.nav as Partial<Record<string, THREE.Vector3>> | undefined)?.[lamp.mount];
        const p = (spot ? this.tmp.copy(spot) : this.tmp.set(lamp.at[0], lamp.at[2], lamp.at[1])).applyMatrix4(mesh.matrixWorld);
        const dx = camera.position.x - p.x, dy = camera.position.y - p.y, dz = camera.position.z - p.z, distance = Math.hypot(dx, dy, dz) || 1;
        // Bright lights carry further through haze than the view does.
        let strength = lamp.strength * Math.exp(-distance / (sky.visibilityM * 1.6));
        if (lamp.beam) { const ahead = (Math.sin(heading) * dx - Math.cos(heading) * dz) / distance; strength *= THREE.MathUtils.smoothstep(ahead, .1, .9); }
        if (strength < .02) continue;
        this.position.setXYZ(count, p.x, p.y, p.z); this.color.setXYZ(count, lamp.color[0]! * strength, lamp.color[1]! * strength, lamp.color[2]! * strength);
        // Close up the lamp itself is visible, the halo only gets in the way.
        this.size.setX(count++, lamp.sizePx * (.65 + .35 * dark) * pixelRatio * Math.min(1, (lamp.mount ? .8 : .45) + distance / 700));
      }
    }
    this.points.geometry.setDrawRange(0, count);
    this.position.needsUpdate = this.color.needsUpdate = this.size.needsUpdate = true;
  }
}
