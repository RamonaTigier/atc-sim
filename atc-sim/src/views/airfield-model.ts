import * as THREE from "three";
import type { AirportIndex } from "../sim/airport";
import type { BuildingDef } from "../sim/types";
import type { Vec2 } from "../sim/vec";
import type { LightPeriod } from "./lighting";
import { grassTerrain, lampLights, mergeStatic, type Lamp } from "./model-tools";
import { pavementMaterial, terminalGlassMaterial } from "./surface-textures";

/** Heights of the ground layers. They stay far enough apart to keep their order in the depth buffer. */
const LAYER = { terrain: -.75, field: -.5, strip: -.28, apron: 0, taxiway: .03, runway: .06, paint: .12 };

/** Smallest rectangle along one of the walls that holds the outline: orientation and size of a building. */
export function boundingBox(outline: Vec2[]): { center: Vec2; axis: Vec2; length: number; width: number } {
  let best = { center: outline[0]!, axis: { x: 1, y: 0 }, length: 0, width: Infinity }, smallest = Infinity;
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length]!, size = Math.hypot(b.x - a.x, b.y - a.y); if (size < 1) return;
    const axis = { x: (b.x - a.x) / size, y: (b.y - a.y) / size }, along = outline.map((p) => p.x * axis.x + p.y * axis.y), across = outline.map((p) => -p.x * axis.y + p.y * axis.x);
    const [a0, a1, c0, c1] = [Math.min(...along), Math.max(...along), Math.min(...across), Math.max(...across)], area = (a1 - a0) * (c1 - c0);
    if (area >= smallest - .01) return;
    smallest = area; const m = (a0 + a1) / 2, n = (c0 + c1) / 2, center = { x: axis.x * m - axis.y * n, y: axis.y * m + axis.x * n };
    best = a1 - a0 >= c1 - c0 ? { center, axis, length: a1 - a0, width: c1 - c0 } : { center, axis: { x: -axis.y, y: axis.x }, length: c1 - c0, width: a1 - a0 };
  });
  return best;
}
const areaOf = (outline: Vec2[]) => Math.abs(outline.reduce((sum, a, i) => { const b = outline[(i + 1) % outline.length]!; return sum + a.x * b.y - b.x * a.y; }, 0)) / 2;
const contains = (p: Vec2, polygon: Vec2[]) => polygon.reduce((hit, a, i) => { const b = polygon[(i + 1) % polygon.length]!; return (a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x ? !hit : hit; }, false);

/** Photovoltaic roof, seen in reality on several of the hangars */
function solarMaterial(): THREE.MeshStandardMaterial {
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 128; const g = canvas.getContext("2d")!;
  g.fillStyle = "#747c80"; g.fillRect(0, 0, 128, 128);
  for (let row = 0; row < 2; row++) for (let column = 0; column < 4; column++) { g.fillStyle = "#1c2c42"; g.fillRect(column * 32 + 1, row * 64 + 4, 30, 48); g.strokeStyle = "#51637a"; g.lineWidth = 1; g.strokeRect(column * 32 + 1.5, row * 64 + 4.5, 29, 47); }
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 4;
  const material = new THREE.MeshStandardMaterial({ map, roughness: .38, metalness: .25 }); material.userData.worldTile = 0; return material;
}

/** Draws an airport from its scenery data: real outlines, no assumptions about the layout. With `mapped` the drawn woods and fields give way to the loaded map. */
/** How far beside the runway a taxiway still counts as swinging onto it */
const JOINT_M = 24;
/** Pieces of pavement between the runway and the taxiways that end on it: each leg close by, joined with the nearest points of the runway edge. */
export function runwayJoints(taxiways: readonly Vec2[][], at: (along: number, right?: number) => Vec2, dir: Vec2, totalM: number, widthM: number): Vec2[][] {
  const start = at(0), half = widthM / 2, patches: Vec2[][] = [];
  const place = (p: Vec2) => { const x = p.x - start.x, y = p.y - start.y; return { along: x * dir.x + y * dir.y, right: x * dir.y - y * dir.x }; };
  const near = (p: Vec2) => { const spot = place(p), along = Math.max(0, Math.min(totalM, spot.along)), right = Math.max(-half, Math.min(half, spot.right)); return { p: at(along, right), gap: Math.hypot(spot.along - along, spot.right - right) }; };
  for (const way of taxiways) {
    // Only a way that really reaches the runway. Others just pass by.
    if (![way[0]!, way.at(-1)!].some((end) => near(end).gap < 1.5)) continue;
    // Short pieces, so that a long leg is filled only where it is close.
    const fine = way.flatMap((p, i) => { const next = way[i + 1]; if (!next) return [p]; const parts = Math.max(1, Math.ceil(Math.hypot(next.x - p.x, next.y - p.y) / 6)); return Array.from({ length: parts }, (_, n) => ({ x: p.x + (next.x - p.x) * n / parts, y: p.y + (next.y - p.y) * n / parts })); });
    fine.slice(1).forEach((b, i) => {
      const a = fine[i]!, na = near(a), nb = near(b); if (na.gap > JOINT_M || nb.gap > JOINT_M || na.gap < .01 && nb.gap < .01) return;
      const corners = [a, b, nb.p, na.p].filter((p, k, all) => Math.hypot(p.x - all[(k + all.length - 1) % all.length]!.x, p.y - all[(k + all.length - 1) % all.length]!.y) > .02);
      const size = Math.abs(corners.reduce((sum, p, k) => { const q = corners[(k + 1) % corners.length]!; return sum + p.x * q.y - q.x * p.y; }, 0)) / 2;
      if (corners.length > 2 && size > .05) patches.push(corners);
    });
    // At the very end of the runway the last bend runs out along the edge instead of stopping square in the middle.
    for (const points of [way, [...way].reverse()]) {
      const end = points[0]!, before = points.find((p) => Math.hypot(p.x - end.x, p.y - end.y) > 14) ?? points.at(-1)!;
      const spot = place(end), from = place(before), side = Math.sign(spot.right - from.right), out = Math.abs(spot.along) < 1.5 ? -1 : Math.abs(spot.along - totalM) < 1.5 ? 1 : 0;
      if (out && Math.abs(spot.right - from.right) > Math.abs(spot.along - from.along) / 2) patches.push([at(spot.along, spot.right), at(spot.along + out * 5.25, spot.right), at(spot.along, spot.right + side * Math.min(12, half))]);
    }
  }
  return patches;
}

/** Lettering in the grass: lighter, freshly mown letters with a thin chalk edge. Named, so that a click can find it. */
export const TRIBUTE = "tribute";
function tributeModel({ text, note, pos, hdg, widthM }: NonNullable<AirportIndex["def"]["tribute"]>): THREE.Mesh {
  const canvas = document.createElement("canvas"); canvas.width = 2048; canvas.height = 280; const g = canvas.getContext("2d")!;
  g.textAlign = "center"; g.textBaseline = "alphabetic"; g.lineJoin = "round";
  const write = (words: string, size: number, y: number, edge: number, spacing: number) => { g.font = `800 ${size}px "Arial Black", Arial, sans-serif`; g.letterSpacing = `${spacing}px`; g.lineWidth = edge; g.strokeStyle = "#f3f1e2"; g.fillStyle = "#d9dca6"; g.strokeText(words, 1024, y, 1980); g.fillText(words, 1024, y, 1980); };
  write(text, 208, note ? 184 : 214, 9, 18); if (note) write(note, 58, 260, 4, 14);
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(widthM, widthM * canvas.height / canvas.width), new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 1 }));
  mesh.name = TRIBUTE; mesh.receiveShadow = true; mesh.rotation.set(-Math.PI / 2, 0, -hdg * Math.PI / 180); mesh.position.set(pos.x, LAYER.paint, -pos.y); return mesh;
}

export function buildAirfieldModel(idx: AirportIndex, period: LightPeriod = "day", detailed = true, mapped = false): THREE.Group {
  const root = new THREE.Group(), scenery = idx.def.scenery!, runway = idx.runway;
  const cache = new Map<string, THREE.MeshStandardMaterial>();
  const mat = (color: number, roughness = .85, metalness = 0) => { const key = `${color}/${roughness}/${metalness}`; if (!cache.has(key)) cache.set(key, new THREE.MeshStandardMaterial({ color, roughness, metalness })); return cache.get(key)!; };
  const asphalt = pavementMaterial("asphalt", detailed), runwayMat = pavementMaterial("runway", detailed), solar = solarMaterial(), glass = terminalGlassMaterial(period !== "day");
  const white = mat(0xe8e8e0), yellow = mat(0xe6bb50), metal = mat(0x7d8b92, .45, .5);
  const add = (mesh: THREE.Mesh, height = 0) => { mesh.castShadow = height > 1.5; mesh.receiveShadow = true; root.add(mesh); return mesh; };

  // ---- ground ----
  const { terrain, grass } = grassTerrain(); terrain.position.y = LAYER.terrain; root.add(terrain);
  const tint = (color: number) => { const material = grass.clone(); material.color.setHex(color); material.vertexColors = false; material.userData.worldTile = 52; return material; };
  function area(outline: Vec2[], material: THREE.Material, height: number) {
    const geometry = new THREE.ShapeGeometry(new THREE.Shape(outline.map((p) => new THREE.Vector2(p.x, p.y)))).toNonIndexed(); geometry.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geometry, material); mesh.position.y = height; return add(mesh);
  }
  /** Flat band along a line. Long ones are split, because huge triangles are imprecise at low camera angles. */
  function band(points: Vec2[], width: number, material: THREE.Material, height: number) {
    const path = points.flatMap((p, i) => { const next = points[i + 1]; if (!next) return [p]; const parts = Math.max(1, Math.ceil(Math.hypot(next.x - p.x, next.y - p.y) / 60)); return Array.from({ length: parts }, (_, n) => ({ x: p.x + (next.x - p.x) * n / parts, y: p.y + (next.y - p.y) * n / parts })); });
    const vertices: number[] = [], indices: number[] = [];
    path.forEach((p, i) => {
      const a = path[Math.max(0, i - 1)]!, b = path[Math.min(path.length - 1, i + 1)]!, length = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / length * width / 2, ny = (b.x - a.x) / length * width / 2;
      vertices.push(p.x + nx, height, -p.y - ny, p.x - nx, height, -p.y + ny);
      if (i) { const k = i * 2; indices.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    });
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3)); geometry.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(path.length * 4), 2)); geometry.setIndex(indices); geometry.computeVertexNormals();
    return add(new THREE.Mesh(geometry, material));
  }
  const ground = { pit: mat(0xcbb58d, 1), crop: tint(0x7f7358), grain: tint(0xc9b77c), green: tint(0x7fa35f) };
  for (const field of scenery.fields) if (!mapped || field.kind === "pit") area(field.outline, ground[field.kind], LAYER.field);
  const mown = tint(0xb3b88a); for (const strip of scenery.strips) band([strip.a, strip.b], strip.widthM, mown, LAYER.strip);
  for (const apron of scenery.aprons) area(apron, asphalt, LAYER.apron);
  for (const way of scenery.taxiways) {
    const length = way.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - way[i]!.x, p.y - way[i]!.y), 0);
    band(way, length < 14 ? 7 : runway.widthM < 20 ? 7.5 : 10.5, asphalt, LAYER.taxiway); band(way, .3, yellow, LAYER.paint);
  }

  // ---- runway, positions as distance from its first end and offset to the right ----
  const { dir } = idx, displaced = runway.displacedM ?? 0, total = runway.lengthM + displaced;
  const at = (along: number, right = 0): Vec2 => ({ x: runway.threshold.x + dir.x * (along - displaced) + dir.y * right, y: runway.threshold.y + dir.y * (along - displaced) - dir.x * right });
  const paint = (from: number, to: number, right: number, width: number) => band([at(from, right), at(to, right)], width, white, LAYER.paint);
  band([at(0), at(total)], runway.widthM, runwayMat, LAYER.runway);
  for (const side of [-1, 1]) paint(0, total, side * (runway.widthM / 2 - .7), .45);
  for (let along = displaced + 75; along < total - displaced - 75; along += 50) paint(along, along + 30, 0, .45);
  const numeral = (text: string, along: number, turned: boolean) => {
    const canvas = document.createElement("canvas"); canvas.width = 256; canvas.height = 256; const g = canvas.getContext("2d")!;
    g.fillStyle = "#e8e8e0"; g.font = "bold 210px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 128, 138, 220);
    const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(9, 13), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false })), p = at(along);
    mesh.rotation.set(-Math.PI / 2, 0, Math.atan2(dir.y, dir.x) - Math.PI / 2 + (turned ? Math.PI : 0)); mesh.position.set(p.x, LAYER.paint + .05, -p.y); root.add(mesh);
  };
  const other = idx.def.runways.find((item) => item.id !== runway.id);
  for (const end of [0, 1]) {
    const m = (along: number) => end ? total - along : along;
    band([at(m(displaced), -runway.widthM / 2), at(m(displaced), runway.widthM / 2)], 1.2, white, LAYER.paint);
    // Narrow runways have room for fewer stripes and none beside the touchdown point.
    for (const right of [-12, -9, -6, -3, 3, 6, 9, 12].filter((right) => Math.abs(right) < runway.widthM / 2)) paint(m(displaced + 4), m(displaced + 27), right, 1.6);
    if (runway.widthM >= 20) for (const right of [-6, 6]) paint(m(displaced + 250), m(displaced + 280), right, 3);
    for (const tip of [38, 82].filter((tip) => tip < displaced)) { paint(m(tip - 24), m(tip), 0, .5); for (const side of [-1, 1]) band([at(m(tip)), at(m(tip - 7), side * 2.6)], .55, white, LAYER.paint); }
    const label = end ? other?.id : runway.id; if (label) numeral(label, m(displaced + 42), !!end);
  }

  /** Direction of the nearest taxiway, for markings across it */
  const across = (p: Vec2): Vec2 => { let best = Infinity, out = { x: 1, y: 0 }; for (const way of scenery.taxiways) way.slice(1).forEach((b, i) => { const a = way[i]!, size = Math.hypot(b.x - a.x, b.y - a.y), distance = Math.min(Math.hypot(p.x - a.x, p.y - a.y), Math.hypot(p.x - b.x, p.y - b.y)); if (size > 1 && distance < best) { best = distance; out = { x: (b.x - a.x) / size, y: (b.y - a.y) / size }; } }); return out; };
  for (const hold of scenery.holds) { const along = across(hold); for (const offset of [-.9, -.3, .3, .9]) { const c = { x: hold.x + along.x * offset, y: hold.y + along.y * offset }; band([{ x: c.x + along.y * 5, y: c.y - along.x * 5 }, { x: c.x - along.y * 5, y: c.y + along.x * 5 }], .22, yellow, LAYER.paint); } }

  // Where a taxiway swings onto the runway, the pavement reaches all the way to its edge. The map only knows the middle lines.
  for (const patch of runwayJoints(scenery.taxiways, at, dir, total, runway.widthM)) area(patch, asphalt, LAYER.taxiway - .004);

  // ---- buildings ----
  const wallColor: Record<BuildingDef["kind"], number> = { hangar: 0xdfe1dc, hall: 0xd8dcdd, office: 0xd9d8d2, house: 0xd9cdb8, shed: 0x9b8f7c, tank: 0xe4e6e3 };
  const roofs = { light: mat(0xd3d7d8, .7), dark: mat(0x4b5358, .8), tile: mat(0x9a5a43, .9) };
  const doorBlue = mat(0x46669b, .7), fascia = mat(0x8b8576), dark = mat(0x23292d), sill = mat(0x6f767a);
  /** Upright rectangle between two ground points, moved outwards a little. The outside is to the right of a → b. */
  function wall(a: Vec2, b: Vec2, low: number, high: number, material: THREE.Material, out = 0, tile = 0) {
    const size = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = (b.y - a.y) / size, ny = -(b.x - a.x) / size, p = [a, b].map((q) => ({ x: q.x + nx * out, y: q.y + ny * out }));
    const geometry = new THREE.BufferGeometry(), [c, d] = p as [Vec2, Vec2];
    geometry.setAttribute("position", new THREE.Float32BufferAttribute([c.x, low, -c.y, d.x, low, -d.y, d.x, high, -d.y, c.x, low, -c.y, d.x, high, -d.y, c.x, high, -c.y], 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(Array.from({ length: 6 }, () => [nx, 0, -ny]).flat(), 3));
    const u = tile ? size / tile : 1; geometry.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, 1, 0, 0, u, 1, 0, 1], 2));
    return add(new THREE.Mesh(geometry, material), high - low);
  }
  const between = (a: Vec2, b: Vec2, t: number): Vec2 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  function flatRoof(building: BuildingDef, box: ReturnType<typeof boundingBox>) {
    const material = building.roof === "solar" ? solar : roofs[building.roof], mesh = area(building.outline, material, building.heightM); mesh.castShadow = true;
    if (building.roof !== "solar") return;
    // Panels follow the building, not the map grid.
    const position = mesh.geometry.getAttribute("position"), uv = mesh.geometry.getAttribute("uv");
    for (let i = 0; i < position.count; i++) { const x = position.getX(i) - box.center.x, y = -position.getZ(i) - box.center.y; uv.setXY(i, (x * box.axis.x + y * box.axis.y) / 7, (-x * box.axis.y + y * box.axis.x) / 4.4); }
  }
  /** Ridge along the longer side, for houses and barns */
  function gable(building: BuildingDef, box: ReturnType<typeof boundingBox>, eave: number) {
    const corner = (along: number, side: number, up: number): [number, number, number] => { const l = along * (box.length / 2 + .4), w = side * (box.width / 2 + .4); return [box.center.x + box.axis.x * l - box.axis.y * w, up, -(box.center.y + box.axis.y * l + box.axis.x * w)]; };
    const top = building.heightM, [a, b, c, d, r, s] = [corner(-1, -1, eave), corner(1, -1, eave), corner(1, 1, eave), corner(-1, 1, eave), corner(-1, 0, top), corner(1, 0, top)];
    for (const [faces, material] of [[[a, b, s, a, s, r, c, d, r, c, r, s], roofs[building.roof === "solar" ? "dark" : building.roof]], [[d, a, r, b, c, s], mat(wallColor[building.kind])]] as const) {
      const geometry = new THREE.BufferGeometry(); geometry.setAttribute("position", new THREE.Float32BufferAttribute(faces.flat(), 3)); geometry.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(faces.length * 2), 2)); geometry.computeVertexNormals(); add(new THREE.Mesh(geometry, material), 3);
    }
  }
  scenery.buildings.forEach((building, number) => {
    const { outline, heightM: height, kind } = building, box = boundingBox(outline), walls = mat(wallColor[kind]);
    if (kind === "tank") {
      const radius = Math.sqrt(areaOf(outline) / Math.PI), body = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 40), building.roof === "dark" ? roofs.dark : walls); body.position.set(box.center.x, height / 2, -box.center.y); add(body, height);
      const lid = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 8, 0, Math.PI * 2, 0, Math.PI / 2), building.roof === "dark" ? sill : walls); lid.scale.set(radius, radius * .22, radius); lid.position.set(box.center.x, height, -box.center.y); add(lid, 2);
      return;
    }
    const pitched = kind === "house" && areaOf(outline) > box.length * box.width * .78, eave = pitched ? height * .6 : height;
    outline.forEach((a, i) => {
      const b = outline[(i + 1) % outline.length]!, size = Math.hypot(b.x - a.x, b.y - a.y);
      wall(a, b, -.8, eave, walls);
      if (building.doors?.includes(i)) {
        // Sliding doors in blue below a grey band. Some stand open.
        const low = height * .7, count = Math.max(2, Math.round(size / 5)), margin = Math.min(.08, 1.2 / size);
        wall(between(a, b, margin), between(a, b, 1 - margin), low, height * .94, fascia, .12);
        for (let n = 0; n < count; n++) { const t = (k: number) => margin + (1 - margin * 2) * k / count, open = (n + number * 2) % 7 === 3; wall(between(a, b, t(n + .02)), between(a, b, t(n + .98)), 0, low - .05, open ? dark : doorBlue, open ? .06 : .16); }
      } else if (kind === "office" && size > 4) for (let floor = 0; floor < Math.max(1, Math.round(height / 3.4)); floor++) wall(between(a, b, .1), between(a, b, .9), 1 + floor * 3.2, 2.3 + floor * 3.2, glass, .06, 24);
      else if (kind === "hall" && size > 12) wall(between(a, b, .04), between(a, b, .96), height * .72, height * .86, glass, .06, 40);
      else if (kind === "house" && size > 5) for (let t = .2; t < .9; t += 3.4 / size) wall(between(a, b, t), between(a, b, Math.min(.96, t + 1.1 / size)), 1, 2.2, dark, .05);
    });
    if (pitched) gable(building, box, eave); else flatRoof(building, box);
    if (kind === "hall") for (let along = -box.length / 2 + 6; along < box.length / 2 - 5; along += 9) {
      const p = { x: box.center.x + box.axis.x * along, y: box.center.y + box.axis.y * along }; if (!contains(p, outline)) continue;
      const light = new THREE.Mesh(new THREE.BoxGeometry(2.2, .5, Math.min(9, box.width * .4)), sill); light.position.set(p.x, height + .25, -p.y); light.rotation.y = Math.atan2(box.axis.y, box.axis.x); add(light);
    }
  });

  // ---- tower: glass cab leaning outwards on a flat building, with gallery and antennas ----
  const tower = idx.def.tower;
  if (tower) {
    const building = new THREE.Group(); building.name = "tower"; root.add(building);
    const floor = tower.heightM - 1.5, blue = mat(0x2f62ab, .5, .1), turn = Math.PI / 8 - Math.atan2(dir.y, dir.x);
    const ring = (top: number, bottom: number, height: number, y: number, material: THREE.Material) => { const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, height, 8), material); mesh.position.set(tower.pos.x, y, -tower.pos.y); mesh.rotation.y = turn; mesh.castShadow = mesh.receiveShadow = true; building.add(mesh); return mesh; };
    const base = ring(4.2, 4.2, floor + .8, (floor - .8) / 2, mat(0xd9d8d2)); building.remove(base); root.add(base);
    ring(5.5, 5.5, .25, floor + .1, sill); ring(3.7, 3.4, .9, floor + .6, blue); ring(4.6, 3.75, 2.9, floor + 2.5, glass); ring(4.9, 4.75, 1.1, floor + 4.5, blue); ring(4.7, 4.9, .15, floor + 5.1, sill);
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4 + turn, spot = (radius: number, y: number) => new THREE.Vector3(tower.pos.x + Math.sin(angle) * radius, y, -tower.pos.y + Math.cos(angle) * radius);
      const beam = (a: THREE.Vector3, b: THREE.Vector3, thickness: number, material: THREE.Material) => { const mesh = new THREE.Mesh(new THREE.CylinderGeometry(thickness, thickness, a.distanceTo(b), 6), material); mesh.position.copy(a).add(b).multiplyScalar(.5); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); mesh.castShadow = true; building.add(mesh); };
      beam(spot(3.78, floor + 1.05), spot(4.68, floor + 3.95), .12, white); beam(spot(5.35, floor + .2), spot(5.35, floor + 1.35), .05, white);
      const next = (i + 1) * Math.PI / 4 + turn, end = (y: number) => new THREE.Vector3(tower.pos.x + Math.sin(next) * 5.35, y, -tower.pos.y + Math.cos(next) * 5.35);
      for (const y of [floor + .75, floor + 1.35]) beam(spot(5.35, y), end(y), .035, white);
      if (i % 3 === 0) beam(spot(2.6, floor + 5.1), spot(2.6, floor + 8.6 + i * .25), .05, metal);
    }
  }

  // ---- small things ----
  if (scenery.signalArea) { area(scenery.signalArea, mat(0x59623f, 1), LAYER.strip + .1); scenery.signalArea.forEach((a, i, all) => band([a, all[(i + 1) % all.length]!], .5, white, LAYER.apron)); const c = boundingBox(scenery.signalArea).center, d = { x: dir.x, y: dir.y }; band([{ x: c.x - d.x * 2.5, y: c.y - d.y * 2.5 }, { x: c.x + d.x * 2, y: c.y + d.y * 2 }], .8, white, .05); band([{ x: c.x + d.x * 2 - d.y * 2.2, y: c.y + d.y * 2 + d.x * 2.2 }, { x: c.x + d.x * 2 + d.y * 2.2, y: c.y + d.y * 2 - d.x * 2.2 }], .8, white, .05); }
  if (scenery.boundary && idx.def.fence !== false) {
    const posts: Vec2[] = []; const fence = mat(0x8c9895, .6, .3);
    scenery.boundary.forEach((a, i, all) => { const b = all[(i + 1) % all.length]!, size = Math.hypot(b.x - a.x, b.y - a.y); for (let d = 0; d < size; d += 9) posts.push(between(a, b, d / size)); for (const y of [.55, 1.35]) wall(a, b, y, y + .05, fence); });
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(.1, 2.1, .1), fence, posts.length); posts.forEach((p, i) => mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, .4, -p.y))); root.add(mesh);
  }
  for (const papi of scenery.papi) for (let i = 0; i < 4; i++) { const p = { x: papi.x - dir.y * (i - 1.5) * 3.2, y: papi.y + dir.x * (i - 1.5) * 3.2 }, mesh = new THREE.Mesh(new THREE.BoxGeometry(1, .5, 1.1), white); mesh.position.set(p.x, .4, -p.y); add(mesh); }
  const pits = scenery.fields.filter((field) => field.kind === "pit");
  for (const pit of pits) { const box = boundingBox(pit.outline); for (let i = 0; i < 26; i++) { const p = { x: box.center.x + Math.sin(i * 12.9) * box.length * .46, y: box.center.y + Math.sin(i * 7.7 + 2) * box.width * .42 }; if (!contains(p, pit.outline)) continue; const mound = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), ground.pit); mound.scale.set(14 + i % 5 * 9, 2.5 + i % 4 * 1.6, 11 + i % 3 * 10); mound.rotation.y = i; mound.position.set(p.x, -.6, -p.y); add(mound, 3); } }

  // ---- trees ----
  const trees: { p: Vec2; size: number; shade: number }[] = [], groves = mapped ? scenery.woods.filter((wood) => areaOf(wood) < 20_000) : scenery.woods, total2 = groves.reduce((sum, wood) => sum + areaOf(wood), 0), spacing = Math.max(9, Math.sqrt(total2 / (detailed ? 6500 : 2200)));
  let seed = 4711; const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const floorOfWood = mat(0x3d5136, 1);
  for (const wood of groves) {
    const small = areaOf(wood) < 20_000, step = small ? 11 : spacing, xs = wood.map((p) => p.x), ys = wood.map((p) => p.y); if (!small) area(wood, floorOfWood, LAYER.field + .05);
    for (let x = Math.min(...xs); x < Math.max(...xs); x += step) for (let y = Math.min(...ys); y < Math.max(...ys); y += step) { const p = { x: x + (random() - .5) * step, y: y + (random() - .5) * step }; if (contains(p, wood)) trees.push({ p, size: (small ? 4.5 : step * .5) * (.8 + random() * .5), shade: random() }); }
  }
  // Groves on the horizon: this area is flat and full of woods.
  for (let i = 0; i < (mapped ? 0 : 80); i++) {
    const angle = i * 2.39996, radius = 2200 + (i * 37 % 100) * 30, center = { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius }, turn = random() * Math.PI;
    for (let n = 0; n < 24; n++) { const along = (random() - .5) * 210, side = (random() - .5) * 46; trees.push({ p: { x: center.x + Math.cos(turn) * along - Math.sin(turn) * side, y: center.y + Math.sin(turn) * along + Math.cos(turn) * side }, size: 7 + random() * 4, shade: random() }); }
  }
  const leaves = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, envMapIntensity: .25 });
  const crowns = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), leaves, trees.length), trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.09, .13, 1, 5), mat(0x685e49), trees.length), dummy = new THREE.Object3D();
  trees.forEach(({ p, size, shade }, i) => {
    const height = Math.min(8.5, size * .95) * (1 + shade * .3);
    dummy.rotation.set(shade * .3 - .15, shade * 6, 0); dummy.position.set(p.x, height * 1.2, -p.y); dummy.scale.set(size, height, size * (.8 + shade * .25)); dummy.updateMatrix(); crowns.setMatrixAt(i, dummy.matrix); crowns.setColorAt(i, new THREE.Color().setHSL(.24 + shade * .05, .34 + shade * .1, .13 + (i * 7 % 10) * .009));
    dummy.rotation.set(0, 0, 0); dummy.position.y = height * .35; dummy.scale.set(4, height * 1.2, 4); dummy.updateMatrix(); trunks.setMatrixAt(i, dummy.matrix);
  });
  crowns.castShadow = detailed; crowns.receiveShadow = true; root.add(crowns, trunks);

  // ---- lamps ----
  const lamps: Lamp[] = [...scenery.taxiLamps.map((p): Lamp => ({ x: p.x, z: p.y, color: "blue" })), ...scenery.runwayLamps.map((p): Lamp => ({ x: p.x, z: p.y, color: "white" }))];
  // The map does not always show lamps. Without any the runway would vanish at night.
  if (!scenery.runwayLamps.length) for (let along = 0; along <= total; along += 60) for (const side of [-1, 1]) { const p = at(along, side * (runway.widthM / 2 + 1.5)); lamps.push({ x: p.x, z: p.y, color: "white" }); }
  const reach = Math.min(13, runway.widthM / 2);
  for (let right = -reach; right <= reach + .01; right += reach / 4) { for (const [along, color] of [[displaced, "green"], [total, "red"]] as const) { const p = at(along, right); lamps.push({ x: p.x, z: p.y, color }); } }
  for (const light of lampLights(lamps, period)) root.add(light);
  mergeStatic(root);
  if (idx.def.tribute) root.add(tributeModel(idx.def.tribute));
  return root;
}
