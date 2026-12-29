import * as THREE from "three";
import { AREA_COLOR, Triangles } from "./map-shapes";
import type { WoodMap } from "./forest";

/** Everything is flat and painted in order. The map lies on top of the invented land. */
const GROUND_M = -.6, OUTER_M = 25_000, CELL_M = 720;
/** The land fades, so it is drawn as something transparent, but before clouds, haze and lights. */
export const LAND_ORDER = -20;

/**
 * Lets a layer appear or vanish between two distances from the airport, along a wavy line instead of a sharp edge.
 * `from` < `to` fades out with the distance, the other way round fades in.
 */
export function fadeWithDistance<T extends THREE.Material>(material: T, ...edges: [from: number, to: number][]): T {
  const share = edges.map(([from, to]) => { const step = `smoothstep(${Math.min(from, to).toFixed(1)}, ${Math.max(from, to).toFixed(1)}, reachM)`; return from < to ? `(1.0 - ${step})` : step; }).join(" * ");
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vLand;").replace("#include <project_vertex>", "#include <project_vertex>\nvec4 landPosition = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nlandPosition = instanceMatrix * landPosition;\n#endif\nvLand = (modelMatrix * landPosition).xz;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vLand;")
      .replace("#include <color_fragment>", `#include <color_fragment>\nfloat reachM = length(vLand) + 260.0 * sin(vLand.x / 410.0 + 1.7 * sin(vLand.y / 730.0)) + 180.0 * sin(vLand.y / 290.0);\ndiffuseColor.a *= ${share};`);
  };
  material.customProgramCacheKey = () => `fade ${share}`;
  return material;
}

/** Woods from above: rounded crowns in changing greens. Far away the single crowns melt into one colour, so nothing flickers. */
export function paintCrowns<T extends THREE.Material>(material: T): T {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
vec2 crownSpot(vec2 c) { return fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453); }
float crownLight(vec2 p) { vec2 c = floor(p), f = fract(p); float best = 0.0; for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec2 o = vec2(float(i), float(j)), r = crownSpot(c + o); best = max(best, (1.0 - length(o + r - f)) * (.75 + .5 * r.x)); } return best; }`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
{ vec2 p = vLand / 11.0; float clear = 1.0 - smoothstep(.25, .9, max(fwidth(p.x), fwidth(p.y))), wide = sin(vLand.x / 83.0 + 2.0 * sin(vLand.y / 131.0)) * sin(vLand.y / 97.0 + 1.4 * sin(vLand.x / 171.0));
diffuseColor.rgb *= (1.0 + .16 * wide) * mix(1.0, .45 + .95 * crownLight(p), clear); }`);
  };
  material.customProgramCacheKey = () => `${key} crowns`;
  return material;
}

/** Invented fields and woods from the edge of the known land to the haze. They keep the horizon from being an empty lawn. */
export function buildCountryside(fromM: number, toM: number, woods: WoodMap): THREE.Group {
  const root = new THREE.Group(); root.name = "countryside";
  const fields = new Triangles(), forest = new Triangles();
  let seed = 40_4711; const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const count = Math.ceil(OUTER_M / CELL_M), size = count * 2 + 1, corners = Array.from({ length: size * size }, (_, i): [number, number] => [(i % size - count + (random() - .5) * .62) * CELL_M, (Math.floor(i / size) - count + (random() - .5) * .62) * CELL_M]);
  /** Woods cluster instead of being sprinkled evenly. */
  const wooded = (x: number, z: number) => Math.sin(x / 2900 + 1.3 * Math.sin(z / 4100)) + Math.sin(z / 2300 + 2 + Math.sin(x / 3700)) > .72;
  type Corner = [number, number];
  const mix = (a: Corner, b: Corner, t: number): Corner => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const quad = (out: Triangles, ring: [Corner, Corner, Corner, Corner], height: number, color: number, shade: number) => { const [a, b, c, d] = ring.map(([x, z]): [number, number, number] => [x, height, z]) as [[number, number, number], [number, number, number], [number, number, number], [number, number, number]]; out.add([a, d, c, a, c, b], color, shade); };
  for (let row = 0; row < size - 1; row++) for (let column = 0; column < size - 1; column++) {
    const i = row * size + column, [a, b, d, c] = [corners[i]!, corners[i + 1]!, corners[i + size]!, corners[i + size + 1]!], x = (a[0] + c[0]) / 2, z = (a[1] + c[1]) / 2, far = Math.hypot(x, z), draw = random(), turned = random() < .5;
    if (far < fromM - CELL_M || far > OUTER_M) continue;
    if (wooded(x, z) || draw < .06) {
      quad(forest, [a, b, c, d], GROUND_M, AREA_COLOR.wood, .85 + random() * .25);
      if (far > (fromM + toM) / 2) woods.area([[a, b, c, d].map(([x, z]) => ({ x, y: -z }))], true);
      continue;
    }
    // A cell is split into a few strips, each a field of its own.
    const parts = 1 + Math.floor(random() * 4), ring: [Corner, Corner, Corner, Corner] = turned ? [a, b, c, d] : [b, c, d, a];
    for (let n = 0; n < parts; n++) { const s = n / parts, t = (n + 1) / parts, kind = random() < .52 ? "crop" : "meadow"; quad(fields, [mix(ring[0], ring[1], s), mix(ring[0], ring[1], t), mix(ring[3], ring[2], t), mix(ring[3], ring[2], s)], GROUND_M, AREA_COLOR[kind], .84 + random() * .32); }
  }
  const edges: [number, number][] = [[toM, fromM], [OUTER_M * .72, OUTER_M * .96]];
  const paint = () => fadeWithDistance(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, transparent: true, depthWrite: false }), ...edges);
  for (const mesh of [fields.mesh(paint()), forest.mesh(paintCrowns(paint()))]) { mesh.renderOrder = LAND_ORDER; mesh.receiveShadow = false; root.add(mesh); }
  return root;
}
