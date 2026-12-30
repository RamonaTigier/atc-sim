import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
import puppeteer from "puppeteer-core";
import { testBase as base } from "./test-base.mjs";

const executablePath = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find((file) => file && existsSync(file));
const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--enable-unsafe-swiftshader", "--disable-gpu"], defaultViewport: { width: 1280, height: 720 } });
const page = await browser.newPage(), errors = [];
page.on("pageerror", (error) => errors.push(error.message)); page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
const settle = () => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
mkdirSync(".tmp", { recursive: true });
/** Remembers the live scene by listening in on its update. */
const watch = () => page.evaluate(async () => {
  const { Scene3D } = await import("/src/views/scene3d.ts"), update = Scene3D.prototype.update;
  if (!Scene3D.watched) { Scene3D.watched = true; Scene3D.prototype.update = function (...args) { window.scene = this; return update.apply(this, args); }; }
});
const camera = () => page.evaluate(() => { const { camera, seated, towerModel, scene } = window.scene, d = camera.getWorldDirection(camera.position.clone()); return { position: camera.position.toArray().map(Math.round), direction: d.toArray(), fov: camera.fov, seated, tower: towerModel?.visible ?? null, fog: scene.fog.far, rain: scene.getObjectByName("rain").visible }; });
const views = () => page.$$eval(".camera-controls button", (buttons) => buttons.map((button) => button.textContent));
const text = (selector) => page.$eval(selector, (el) => el.textContent);
const card = async (label) => { for (const element of await page.$$(".card")) if ((await element.evaluate((el) => el.textContent)).includes(label)) { await element.click(); return; } throw new Error(`Nicht gefunden: ${label}`); };
const visible = (selector) => page.$eval(selector, (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth; });
try {
  await page.goto(`${base}/?menu=classic&lite=1`); await page.waitForSelector(".cards"); assert.equal(await page.$(".data-credit"), null); await page.goto(`${base}/?menu=sector&lite=1`); await page.waitForSelector(".cards");
  for (const [width, height] of [[1440, 900], [1280, 720], [390, 844]]) {
    await page.setViewport({ width, height }); await page.click("[data-airport=edld]"); await card("Schwarze Heide · Wochenende"); await page.waitForSelector(".data-credit"); await page.screenshot({ path: `.tmp/airfield-menu-${width}.png` });
    assert(await visible(".start-modal > .primary"), `Startknopf im Bild bei ${width}×${height}`); assert(await page.$eval(".start-modal", (el) => el.scrollWidth <= el.clientWidth + 1));
    assert.match(await text(".data-credit"), /Schwarze Heide.*OpenStreetMap.*ODbL-1\.0/); assert.equal(await page.$(".mode-picker"), null); assert.equal(await page.$eval("#radio-plan", (el) => el.disabled), true);
  }
  assert.deepEqual(await page.$$eval(".data-credit a", (links) => links.map((link) => link.href)), ["https://www.openstreetmap.org/copyright", "https://opendatacommons.org/licenses/odbl/1-0/"]);
  await page.setViewport({ width: 1280, height: 720 }); console.log("✓ Startmenü: Platz, Quelle und Lizenz sichtbar, Startknopf in drei Größen erreichbar");

  await page.click(".start-modal > .primary"); await page.waitForSelector(".topbar"); assert.match(await text(".scene-caption"), /EDLD/); assert.match(await text(".picture-credit"), /OpenStreetMap/); assert(await visible(".picture-credit a")); assert(await page.evaluate(() => { const note = document.querySelector(".picture-credit").getBoundingClientRect(), stage = document.querySelector(".stage").getBoundingClientRect(); return note.right <= stage.right && note.bottom <= stage.bottom && stage.right - note.right < 40 && stage.bottom - note.bottom < 40; }), "Quelle steht unten rechts im Bild"); assert.match(await text("#root"), /RWY 26/);
  await page.waitForFunction(() => /1 offene Anfrage/.test(document.querySelector(".dispatch-summary").textContent), { timeout: 30000 }); await page.keyboard.press("n"); await page.waitForSelector(".strip"); await page.keyboard.press("e");
  await page.waitForFunction(() => /Delta|D-E/.test(document.querySelector(".radio").textContent), { timeout: 30000 }); console.log("✓ Schicht beginnt, Anfrage wird beantwortet, Quelle steht in der Ansicht");

  for (const [level, runway] of [["heide-weekend", "26"], ["heide-east", "08"]]) {
    await page.goto(`${base}/?level=${level}&mode=standard&fast=420&bot=1&lite=1&paused=1`); await page.waitForSelector(".topbar"); await watch(); await page.waitForFunction(() => window.scene); await settle();
    const at = await camera(); assert(at.seated && at.tower === false); assert(Math.hypot(at.position[0] - 108, at.position[2] - 123) < 3, "Kamera sitzt in der Kanzel"); assert(at.direction[2] < 0, "Blick nach Norden zur Piste");
    assert.match(await text("#root"), new RegExp(`RWY ${runway}`)); assert.doesNotMatch(await text("#root"), /RWY 27/); await page.screenshot({ path: `.tmp/airfield-${runway}-tower.png` });
    const model = await page.evaluate(() => { const { scene, towerModel } = window.scene; let meshes = 0; scene.traverse((item) => { if (item.isMesh) meshes++; }); return { tower: towerModel.name, meshes }; });
    assert.equal(model.tower, "tower"); assert(model.meshes < 500, `Zu viele Objekte: ${model.meshes}`);
    for (const [key, name] of [["d", "top"], ["f", "overview"]]) { await page.keyboard.press(key); await settle(); await page.screenshot({ path: `.tmp/airfield-${runway}-${name}.png` }); } assert.equal((await camera()).tower, true);
  }
  console.log("✓ 26 und 08: Blick aus dem Turm, Turmmodell von außen, aktive Piste richtig angezeigt");

  // Winch launch: request, light on by the player, picture, cable, light off
  await page.goto(`${base}/?level=heide-gliders&mode=standard&fast=100&bot=0&lite=1&view=overview`); await page.waitForSelector(".topbar"); await watch(); await page.waitForFunction(() => window.scene);
  await page.goto(`${base}/?level=heide-weekend&mode=standard&fast=200&bot=1&lite=1&view=follow`); await page.waitForSelector(".topbar"); await watch(); await page.waitForFunction(() => window.scene); await page.evaluate(() => [...document.querySelectorAll(".row")].find((row) => row.textContent.includes("D-EXWN")).click()); await page.waitForSelector(".ac-label.sel");
  // Label and drawn aircraft have to move together, frame by frame.
  const shake = await page.evaluate(async () => {
    const { Vector3 } = await import("/node_modules/.vite/deps/three.js"), id = window.scene.world.aircraftList().find((ac) => ac.callsign === "D-EXWN").id, gaps = [];
    for (let i = 0; i < 45; i++) {
      await new Promise((resolve) => requestAnimationFrame(resolve)); const at = window.scene.meshes.get(id).position, point = new Vector3(at.x, at.y + 5, at.z).project(window.scene.camera), stage = document.querySelector(".stage"), [x, y] = document.querySelector(".ac-label.sel").style.transform.match(/translate\(([\d.]+)px, ([\d.]+)px/).slice(1).map(Number);
      gaps.push([x - (point.x + 1) / 2 * stage.clientWidth, y - (1 - point.y) / 2 * stage.clientHeight]);
    }
    const spread = (axis) => Math.max(...gaps.map((gap) => gap[axis])) - Math.min(...gaps.map((gap) => gap[axis])); return [spread(0), spread(1)];
  });
  assert(shake.every((px) => px < 1.5), `Tafel wackelt: ${shake}`); assert(await page.$(".radar .radar-route")); console.log("✓ Die Tafel bleibt ruhig am Flugzeug, die Linie zum Wegpunkt steht im Radar");
  await page.goto(`${base}/?level=heide-gliders&mode=standard&fast=100&bot=0&lite=1&view=overview`); await page.waitForSelector(".topbar"); await watch(); await page.waitForFunction(() => window.scene);
  const glider = () => page.evaluate(() => { const { world, scene } = window.scene, lights = scene.getObjectByName("warning-lights"), ac = world.gliders.gliders[0]; return { on: world.gliders.lightOn, stage: ac.glider.stage, wants: ac.glider.wants, lamps: lights.geometry.attributes.position.count, cable: scene.getObjectByName("winch-cable").visible, winch: !!scene.getObjectByName("winch"), meshes: window.scene.meshes.size, lying: !!world.gliders.cable(world.time)?.lying }; });
  const before = await glider(); assert.deepEqual([before.on, before.stage, before.wants, before.lamps, before.winch, before.cable, before.lying], [false, "ready", "light", 2, true, true, true]);
  await page.evaluate(() => [...document.querySelectorAll(".row")].find((row) => row.textContent.includes("D-4718")).click()); await page.waitForSelector(".recommended-command"); assert.match(await text(".recommended-command"), /Warnlicht einschalten/); assert.match(await text(".strip"), /sperrt alle Motorstarts/); await page.screenshot({ path: ".tmp/glider-request.png" });
  await page.keyboard.press("4"); await page.keyboard.press("e"); await page.waitForSelector(".warning-light", { timeout: 20000 }); await page.waitForFunction(() => window.scene.scene.getObjectByName("winch-cable").visible && window.scene.world.gliders.gliders[0].glider.stage === "launch", { timeout: 40000 }); await page.screenshot({ path: ".tmp/glider-launch.png" });
  // The parachute is a link of the rope: both its ends lie on the line, folded during the launch and open on the way down.
  const link = () => page.evaluate(() => { const { scene } = window.scene, chute = scene.getObjectByName("winch-chute"), line = scene.getObjectByName("winch-cable").geometry.attributes.position, at = (i) => chute.position.clone().set(line.getX(i), line.getY(i), line.getZ(i)); let near = 0; for (let i = 0; i < line.count; i++) if (at(i).distanceTo(chute.position) < at(near).distanceTo(chute.position)) near = i; const axis = chute.position.clone().set(0, 1, 0).applyQuaternion(chute.quaternion), before = at(near).sub(at(near - 1)).normalize(); return { gap: at(near).distanceTo(chute.position), bend: before.angleTo(axis) * 180 / Math.PI, open: !window.scene.world.gliders.cable(window.scene.world.time)?.glider }; });
  const taut = await link(); assert(taut.gap < .01 && taut.bend < 6, `Schirm neben dem Seil: ${JSON.stringify(taut)}`);
  await page.waitForFunction(() => { const { world } = window.scene, cable = world.gliders.cable(world.time); return cable && !cable.glider && cable.heightM < 200 && cable.heightM > 40; }, { timeout: 60000 }); const falling = await link(); assert(falling.gap < .01 && falling.bend < 12, `Seil knickt am Schirm: ${JSON.stringify(falling)}`);
  await page.waitForFunction(() => /Warnlicht ausschalten/.test(document.querySelector(".recommended-command")?.textContent ?? ""), { timeout: 60000 }); assert.equal((await glider()).cable, false); await page.keyboard.press("e"); await page.waitForFunction(() => !document.querySelector(".warning-light"), { timeout: 20000 }); assert.equal((await glider()).stage, "soaring");
  // Without a controller nobody needs the box about a takeoff clearance.
  await page.goto(`${base}/?level=heide-weekend&mode=standard&fast=100&bot=1&lite=1&paused=1`); await page.waitForSelector(".topbar"); await watch(); await page.waitForFunction(() => window.scene);
  const holding = await page.evaluate(async () => { const { botTick } = await import("/src/sim/bot.ts"), { world } = window.scene; for (let i = 0; i < 20000; i++) { world.step(); if (i % 20 === 0) botTick(world); const ac = world.aircraftList().find((item) => item.phase === "hold_short"); if (ac) return ac.callsign; } });
  assert(holding); await page.waitForFunction((callsign) => { const row = [...document.querySelectorAll(".row")].find((item) => item.textContent.includes(callsign)); row?.click(); return document.querySelector(".strip-head b")?.textContent === callsign; }, { timeout: 20000 }, holding); assert(await page.$(".strip-load")); assert(!await page.$(".departure-opportunity"), "Kasten zur Startfreigabe am Infoplatz");
  console.log("✓ Am Infoplatz fehlt der Kasten zur Startfreigabe, die Beladung steht im Streifen");
  console.log("✓ Windenstart: Bitte, Warnlicht an, Seil im Bild, Warnlicht aus");

  await page.setViewport({ width: 390, height: 844 }); await page.goto(`${base}/?level=heide-weekend&fast=300&bot=1&lite=1&paused=1`); await page.waitForSelector(".topbar"); await settle(); assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); assert(await visible(".picture-credit a"), "Quelle auch auf dem Handy sichtbar"); await page.screenshot({ path: ".tmp/airfield-phone.png" });
  await page.setViewport({ width: 1280, height: 720 }); await page.goto(`${base}/?level=heide-weekend&lang=en&lite=1&paused=1`); await page.waitForSelector(".topbar"); assert.match(await text(".picture-credit"), /OpenStreetMap contributors/); console.log("✓ Handy ohne Querlauf, englische Oberfläche mit Quelle");
  assert.deepEqual(errors, []); console.log("\nBrowsertest Schwarze Heide bestanden");
} finally { await browser.close(); }
