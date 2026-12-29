import * as THREE from "three";
import { areaOf, contains, HOUSES_M, RADIUS_M, type AreaKind, type LineKind, type Surroundings } from "../data/surroundings";
import type { Vec2 } from "../sim/vec";
import { boundingBox } from "./airfield-model";
import { fadeWithDistance, LAND_ORDER } from "./countryside";
import type { LightPeriod } from "./lighting";
import { AREA_COLOR, Triangles } from "./map-shapes";

/** Between the terrain at -.75 and everything that belongs to the airport. All map layers share it and are painted in order, so they never flicker. */
const GROUND_M = -.6;
const ORDER: AreaKind[] = ["settled", "crop", "meadow", "scrub", "wood", "water"];
const LINE: Record<LineKind, { width: number; color: number }> = { motorway: { width: 24, color: 0x3f4446 }, main: { width: 9, color: 0x484c4d }, road: { width: 5.5, color: 0x565956 }, path: { width: 3, color: 0x7a7058 }, rail: { width: 4, color: 0x4d4339 }, river: { width: 14, color: 0x1f3a48 }, stream: { width: 2.5, color: 0x2b4b58 } };
const CANOPY_M = 11, NEAR_TREES_M = 2_200, NEAR_M = 5_000;
/** The map ends in a soft edge, where the invented land takes over. */
export const FADE_M: [from: number, to: number] = [RADIUS_M * .8, RADIUS_M * .95];

/** Woods, water, roads and houses around a real airport. Pure decoration, the simulation knows nothing of it. */
export function buildSurroundings(data: Surroundings, period: LightPeriod, detailed: boolean): THREE.Group {
  const root = new THREE.Group(); root.name = "surroundings";
  const matt = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), wet = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .16, metalness: .25 });
  const ground = new Triangles(), water = new Triangles(), ways = new Triangles(), canopy = new Triangles(), houses = new Triangles();
  let seed = 90210; const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };

  function flat(out: Triangles, outline: Vec2[], holes: Vec2[][], height: number, color: number, shade = 1) {
    const vector = (ring: Vec2[]) => ring.map((p) => new THREE.Vector2(p.x, p.y)), outer = vector(outline), inner = holes.map(vector);
    // Triangulation expects the outline counter-clockwise and holes clockwise.
    if (THREE.ShapeUtils.isClockWise(outer)) outer.reverse(); inner.forEach((ring) => { if (!THREE.ShapeUtils.isClockWise(ring)) ring.reverse(); });
    const all = [...outer, ...inner.flat()];
    for (const face of THREE.ShapeUtils.triangulateShape(outer, inner)) out.add(face.map((i): [number, number, number] => [all[i]!.x, height, -all[i]!.y]), color, shade);
  }
  function band(out: Triangles, points: Vec2[], width: number, height: number, color: number) {
    const edge = points.map((p, i) => { const a = points[Math.max(0, i - 1)]!, b = points[Math.min(points.length - 1, i + 1)]!, size = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / size * width / 2, ny = (b.x - a.x) / size * width / 2; return [[p.x + nx, height, -p.y - ny], [p.x - nx, height, -p.y + ny]] as [[number, number, number], [number, number, number]]; });
    edge.slice(1).forEach(([left, right], i) => { const [a, b] = edge[i]!; out.add([a, b, left, b, right, left], color); });
  }
  function walls(out: Triangles, outline: Vec2[], low: number, high: number, color: number) {
    const ring = THREE.ShapeUtils.isClockWise(outline.map((p) => new THREE.Vector2(p.x, p.y))) ? [...outline].reverse() : outline;
    ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]!; out.add([[a.x, low, -a.y], [b.x, low, -b.y], [b.x, high, -b.y], [a.x, low, -a.y], [b.x, high, -b.y], [a.x, high, -a.y]], color); });
  }

  // Large areas first, so a meadow inside a town lies on top of it.
  const areas = [...data.areas].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || areaOf(b.outline) - areaOf(a.outline)), trees: { p: Vec2; size: number; tall: number; shade: number }[] = [];
  areas.forEach((area) => {
    flat(area.kind === "water" ? water : ground, area.outline, area.holes, GROUND_M, AREA_COLOR[area.kind], area.kind === "crop" || area.kind === "meadow" ? .86 + random() * .28 : 1);
  });
  for (const { kind, points } of data.lines) { const { width, color } = LINE[kind], flows = kind === "river" || kind === "stream"; band(flows ? water : ways, points, width, GROUND_M, color); }

  // ---- woods: single trees close to the airport thin out towards a closed canopy further away ----
  const woods = areas.filter((area) => area.kind === "wood"), budget = detailed ? 9_000 : 2_500, inWood = (p: Vec2, area: typeof woods[number]) => contains(p, area.outline) && !area.holes.some((hole) => contains(p, hole));
  const close = woods.filter((area) => area.outline.some((p) => Math.hypot(p.x, p.y) < NEAR_TREES_M)), spacing = Math.max(11, Math.sqrt(close.reduce((sum, area) => sum + Math.min(areaOf(area.outline), NEAR_TREES_M ** 2 * 2), 0) / (budget * .7)));
  for (const area of woods) {
    const xs = area.outline.map((p) => p.x), ys = area.outline.map((p) => p.y);
    if (close.includes(area)) for (let x = Math.max(-NEAR_TREES_M, Math.min(...xs)); x < Math.min(NEAR_TREES_M, Math.max(...xs)); x += spacing) for (let y = Math.max(-NEAR_TREES_M, Math.min(...ys)); y < Math.min(NEAR_TREES_M, Math.max(...ys)); y += spacing) {
      const p = { x: x + (random() - .5) * spacing, y: y + (random() - .5) * spacing }; if (random() < (NEAR_TREES_M - Math.hypot(p.x, p.y)) / 900 && inWood(p, area)) trees.push({ p, size: 4 + random() * 2.5 + spacing * .18, tall: 7 + random() * 4, shade: random() });
    }
    // The canopy starts low where trees stand, so it only fills the gaps between them.
    const top = close.includes(area) ? CANOPY_M * .75 : CANOPY_M; if (areaOf(area.outline) < 400) continue;
    flat(canopy, area.outline, area.holes, top, 0x25381a, .85 + random() * .2); walls(canopy, area.outline, -.8, top, 0x18240f); area.holes.forEach((hole) => walls(canopy, [...hole], -.8, top, 0x18240f));
    // Crowns along the edge break the straight silhouette.
    area.outline.forEach((a, i) => { const b = area.outline[(i + 1) % area.outline.length]!, size = Math.hypot(b.x - a.x, b.y - a.y); if (Math.hypot(a.x, a.y) < NEAR_M) for (let d = random() * 20; d < size && trees.length < budget; d += detailed ? 24 : 60) trees.push({ p: { x: a.x + (b.x - a.x) * d / size, y: a.y + (b.y - a.y) * d / size }, size: 6 + random() * 4, tall: 8 + random() * 4, shade: random() }); });
  }

  // ---- houses ----
  const roofs = [0x9a5a43, 0x8a4f3c, 0x7c4a3b, 0x5b5f62, 0x6b4a40], wallColors = [0xe3dccb, 0xd9cdb8, 0xece7dc, 0xcdb9a0, 0xb98d74];
  for (const { outline, heightM } of data.houses) {
    const box = boundingBox(outline), size = areaOf(outline), pitched = size < 420 && heightM > 4 && size > box.length * box.width * .8, wall = wallColors[Math.floor(random() * wallColors.length)]!, roof = roofs[Math.floor(random() * roofs.length)]!;
    const eave = pitched ? heightM * .62 : heightM; walls(houses, outline, -.8, eave, size > 420 ? 0xd5d8d6 : wall);
    if (!pitched) { flat(houses, outline, [], eave, size > 420 ? 0x8d9496 : 0x74797b); continue; }
    const corner = (along: number, side: number, up: number): [number, number, number] => { const l = along * (box.length / 2 + .3), w = side * (box.width / 2 + .3); return [box.center.x + box.axis.x * l - box.axis.y * w, up, -(box.center.y + box.axis.y * l + box.axis.x * w)]; };
    const [a, b, c, d, r, s] = [corner(-1, -1, eave), corner(1, -1, eave), corner(1, 1, eave), corner(-1, 1, eave), corner(-1, 0, heightM), corner(1, 0, heightM)];
    houses.add([a, b, s, a, s, r, c, d, r, c, r, s], roof); houses.add([d, a, r, b, c, s], wall);
  }

  // ---- towns further away: the map is only asked for houses near the airport, so simple ones are made up ----
  const blocks: { p: Vec2; size: number; tall: number; shade: number }[] = [], towns = areas.filter((area) => area.kind === "settled"), builtArea = towns.reduce((sum, area) => sum + areaOf(area.outline), 0), most = detailed ? 9_000 : 2_500, gap = Math.max(42, Math.sqrt(builtArea / most));
  for (const area of towns) {
    const xs = area.outline.map((p) => p.x), ys = area.outline.map((p) => p.y);
    for (let x = Math.min(...xs); x < Math.max(...xs); x += gap) for (let y = Math.min(...ys); y < Math.max(...ys); y += gap) {
      const p = { x: x + (random() - .5) * gap * .7, y: y + (random() - .5) * gap * .7 }; if (Math.max(Math.abs(p.x), Math.abs(p.y)) > HOUSES_M && Math.hypot(p.x, p.y) < FADE_M[1] && blocks.length < most && contains(p, area.outline)) blocks.push({ p, size: 9 + random() * 6, tall: 6 + random() * 4, shade: random() });
    }
  }

  const build = matt.clone(); build.side = THREE.DoubleSide;
  if (period !== "day") { build.emissive = new THREE.Color(0xffc98a); build.emissiveIntensity = period === "night" ? .035 : .015; }
  const town = houses.mesh(build); town.castShadow = detailed;
  const foliage = matt.clone(); foliage.transparent = true; const leaves = canopy.mesh(fadeWithDistance(foliage, FADE_M));
  const paint = matt.clone(); paint.depthWrite = wet.depthWrite = false; paint.transparent = wet.transparent = true; fadeWithDistance(paint, FADE_M); fadeWithDistance(wet, FADE_M);
  [ground.mesh(paint), water.mesh(wet), ways.mesh(paint)].forEach((mesh, i) => { mesh.renderOrder = LAND_ORDER + 2 + i; root.add(mesh); });
  leaves.renderOrder = LAND_ORDER + 5; root.add(leaves, town);
  if (blocks.length) {
    const simple = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), blocks.length), dummy = new THREE.Object3D(), color = new THREE.Color();
    blocks.forEach(({ p, size, tall, shade }, i) => { dummy.position.set(p.x, tall / 2 - .6, -p.y); dummy.rotation.set(0, Math.floor(shade * 4) * .4, 0); dummy.scale.set(size, tall, size * (.7 + shade * .5)); dummy.updateMatrix(); simple.setMatrixAt(i, dummy.matrix); simple.setColorAt(i, color.setHex(roofs[Math.floor(shade * roofs.length)]!)); });
    simple.name = "simple-houses"; root.add(simple);
  }
  if (trees.length) {
    const crowns = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, envMapIntensity: .25 }), trees.length), dummy = new THREE.Object3D(), color = new THREE.Color();
    trees.forEach(({ p, size, tall, shade }, i) => { dummy.position.set(p.x, tall * .72, -p.y); dummy.rotation.set(0, shade * 6, 0); dummy.scale.set(size * .8, tall * .72, size * .8 * (.8 + shade * .3)); dummy.updateMatrix(); crowns.setMatrixAt(i, dummy.matrix); crowns.setColorAt(i, color.setHSL(.25 + shade * .04, .38 + shade * .08, .085 + shade * .035)); });
    crowns.receiveShadow = true; crowns.name = "surrounding-trees"; root.add(crowns);
  }
  // Lit windows and street lamps: small points that are visible from afar.
  if (period !== "day" && data.houses.length) {
    const spots = data.houses.filter((_, i) => i % 2 === 0).flatMap(({ outline, heightM }) => { const a = outline[0]!, b = outline[1]!; return [(a.x + b.x) / 2, Math.min(heightM * .5, 4), -(a.y + b.y) / 2]; });
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
    root.add(new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xffcf8f, size: period === "night" ? 2.4 : 1.6, sizeAttenuation: false, transparent: true, opacity: period === "night" ? .8 : .45, depthWrite: false })));
  }
  return root;
}
