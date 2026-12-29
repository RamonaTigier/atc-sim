import * as THREE from "three";
import type { World } from "../sim/world";
import { cloudsAt, inCloud, CLOUD_BASE_M, type Sky } from "./sky";
import type { LightPeriod } from "./lighting";

const SIZE = 256, REACH = 24_000, SHADOW_REACH = 9_000;
/** Metres one repeat of the pattern covers. The second, finer layer breaks up the repetition. */
const TILE = 5200;

/** Soft noise that continues seamlessly at the edges, the same in every session */
function noise(): THREE.DataTexture {
  const data = new Uint8Array(SIZE * SIZE), hash = (x: number, y: number, seed: number) => { const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453; return n - Math.floor(n); }, ease = (t: number) => t * t * (3 - 2 * t);
  const raw = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    let sum = 0, weight = .5;
    for (let cells = 4; cells <= 64; cells *= 2, weight /= 1.9) {
      const u = x / SIZE * cells, v = y / SIZE * cells, i = Math.floor(u), j = Math.floor(v), a = ease(u - i), b = ease(v - j), at = (p: number, q: number) => hash(p % cells, q % cells, cells);
      sum += weight * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b);
    }
    raw[y * SIZE + x] = sum;
  }
  // Spread evenly by rank, so that a share of the sky is really covered by that share of the pattern.
  const order = Array.from(raw.keys()).sort((a, b) => raw[a]! - raw[b]!); order.forEach((pixel, rank) => { data[pixel] = Math.floor(rank / order.length * 256); });
  const texture = new THREE.DataTexture(data, SIZE, SIZE, THREE.RedFormat); texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter; texture.generateMipmaps = true; texture.needsUpdate = true;
  return texture;
}

const VERTEX = `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec2 vGround; varying float vFar;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0); vGround = world.xz; vFar = distance(world.xz, cameraPosition.xz);
  gl_Position = projectionMatrix * viewMatrix * world;
  #include <logdepthbuf_vertex>
}`;
const FRAGMENT = `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform sampler2D pattern; uniform vec2 drift; uniform float cover, opacity, reach; uniform vec3 light, dark;
varying vec2 vGround; varying float vFar;
void main() {
  #include <logdepthbuf_fragment>
  vec2 at = (vGround - drift) / ${TILE.toFixed(1)};
  float n = texture2D(pattern, at).r * .8 + texture2D(pattern, at * 3.7 + .37).r * .2;
  float edge = 1.0 - cover, thick = smoothstep(edge - .02, edge + .2, n);
  thick = mix(thick, 1.0, smoothstep(.85, 1.0, cover) * .75);
  float alpha = thick * opacity * (1.0 - smoothstep(reach * .3, reach * .95, vFar));
  if (alpha < .004) discard;
  gl_FragColor = vec4(mix(light, dark, clamp((n - edge) * 1.6, 0.0, 1.0)), alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const COLORS: Record<LightPeriod, { light: number; dark: number; shadow: number }> = {
  day: { light: 0xf6f9fa, dark: 0xa9b6be, shadow: .26 }, dusk: { light: 0xe9c9b8, dark: 0x7d8296, shadow: .16 }, night: { light: 0x33475a, dark: 0x18242f, shadow: 0 },
};

/**
 * One layer of clouds and its shadows. From below it is a ceiling, from above a thin veil with gaps, so that the
 * airport stays in view. Only a picture: the simulation knows visibility and rain, not clouds.
 */
export class CloudModel {
  root = new THREE.Group();
  private deck: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private shadow: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private drift = new THREE.Vector2();
  private last: number | null = null;

  constructor(private period: LightPeriod, private sun: { x: number; y: number; z: number }) {
    const pattern = noise(), layer = (reach: number, light: number, dark: number) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(reach * 2, reach * 2, 24, 24).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide,
        uniforms: { pattern: { value: pattern }, drift: { value: new THREE.Vector2() }, cover: { value: 0 }, opacity: { value: 0 }, reach: { value: reach }, light: { value: new THREE.Color(light) }, dark: { value: new THREE.Color(dark) } } }));
      mesh.frustumCulled = false; this.root.add(mesh); return mesh;
    };
    const look = COLORS[period];
    this.deck = layer(REACH, look.light, look.dark); this.deck.position.y = CLOUD_BASE_M; this.deck.renderOrder = -5; this.deck.name = "clouds";
    this.shadow = layer(SHADOW_REACH, 0x0a1218, 0x0a1218); this.shadow.position.y = .5; this.shadow.renderOrder = -6; this.shadow.name = "cloud-shadows";
  }

  /** Returns how much of the sun the clouds take away, 0 to 1. */
  update(world: World, camera: THREE.PerspectiveCamera, sky: Sky, fog: THREE.Fog): number {
    const cover = cloudsAt(world.level, world.time) / 8, height = camera.position.y, step = this.last === null ? 0 : world.time - this.last; this.last = world.time;
    // The pattern moves with the wind on the clock of the simulation, a little faster than the air below.
    const from = world.windDirDeg * Math.PI / 180, metres = step * (world.windKt * .5144 * 1.4 + 2);
    if (Math.abs(step) < 600) this.drift.set((this.drift.x - Math.sin(from) * metres) % (TILE * 10), (this.drift.y + Math.cos(from) * metres) % (TILE * 10));
    const above = Math.min(1, Math.max(0, (height - CLOUD_BASE_M + 60) / 120)), hidden = Math.max(0, 1 - sky.murk * 1.5), overcast = Math.max(0, (cover - .6) / .4);
    const deck = this.deck.material.uniforms, shadow = this.shadow.material.uniforms;
    this.deck.position.x = this.shadow.position.x = camera.position.x; this.deck.position.z = this.shadow.position.z = camera.position.z;
    deck.drift!.value.copy(this.drift); deck.cover!.value = cover + (Math.min(cover, .84) - cover) * above; deck.opacity!.value = (.82 - above * .5) * hidden; this.deck.visible = cover > .01 && deck.opacity!.value > .01;
    // The sun shines at an angle, so a shadow lies beside its cloud. A closed ceiling has none.
    const lean = CLOUD_BASE_M / this.sun.y; shadow.drift!.value.set(this.drift.x - this.sun.x * lean, this.drift.y - this.sun.z * lean);
    shadow.cover!.value = cover; shadow.opacity!.value = COLORS[this.period].shadow * hidden * (1 - overcast); this.shadow.visible = cover > .01 && shadow.opacity!.value > .01;
    // Passing through the layer is a short, light haze.
    const inside = inCloud(height) * cover; if (inside > 0) { fog.near = fog.near * (1 - inside) + 60 * inside; fog.far = Math.min(fog.far, fog.far * (1 - inside) + 7000 * inside); }
    return overcast;
  }

  /** Shared by both layers and unknown to the general clean-up, because it sits in the uniforms. */
  dispose(): void { this.deck.material.uniforms.pattern!.value.dispose(); }
}
