import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
import puppeteer from "puppeteer-core";
import { testBase as base } from "./test-base.mjs";

const executablePath = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find((file) => file && existsSync(file));
const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--enable-unsafe-swiftshader", "--disable-gpu"], defaultViewport: { width: 1280, height: 720 } });
const page = await browser.newPage(), errors = [];
page.on("pageerror", (error) => errors.push(error.message)); page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const settle = () => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
mkdirSync(".tmp", { recursive: true });
/** Remembers the live scene by listening in on its update. */
const watch = () => page.evaluate(async () => {
  const { Scene3D } = await import("/src/views/scene3d.ts"), update = Scene3D.prototype.update;
  if (!Scene3D.watched) { Scene3D.watched = true; Scene3D.prototype.update = function (...args) { window.scene = this; return update.apply(this, args); }; }
});
const camera = () => page.evaluate(() => { const { camera, seated, towerModel, scene } = window.scene, d = camera.getWorldDirection(camera.position.clone()); return { position: camera.position.toArray().map(Math.round), direction: d.toArray(), fov: camera.fov, seated, tower: towerModel?.visible ?? null, fog: scene.fog.far, rain: scene.getObjectByName("rain").visible }; });
const views = () => page.$$eval(".camera-controls button", (buttons) => buttons.map((button) => button.textContent));
try {
  await page.goto(`${base}/?level=morning-rush&fast=1500&bot=1&lite=1&paused=1`); await page.waitForSelector(".topbar"); await watch(); await page.waitForFunction(() => window.scene); await settle();
  assert.deepEqual(await views(), ["Turm", "Überblick", "Verfolgen", "Von oben"]);
  let now = await camera();
  assert.deepEqual(now.position, [650, 36, -670]); assert(now.seated && now.tower === false); assert(now.direction[2] > .5, "Blick geht zur Piste");
  const threshold = await page.evaluate(() => { const p = window.scene.camera.position.clone().set(1200, 0, 0).project(window.scene.camera); return [p.x, p.y, p.z]; });
  assert(Math.abs(threshold[0]) < 1 && Math.abs(threshold[1]) < 1 && threshold[2] < 1); await page.screenshot({ path: ".tmp/view-tower.png" });
  console.log("✓ Turm: Kamera steht in der Kanzel und blickt auf die Piste, Schwelle im Bild");

  const box = await page.$eval(".stage canvas", (el) => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height * .35 }; });
  await page.mouse.move(box.x, box.y); await page.mouse.down(); await page.mouse.move(box.x + 120, box.y, { steps: 5 }); await page.mouse.up(); await settle();
  const turned = await camera(); assert.deepEqual(turned.position, now.position); assert(turned.direction[0] > now.direction[0] + .1, "Ziehen nach rechts dreht nach links, also nach Osten");
  for (let i = 0; i < 10; i++) await page.mouse.wheel({ deltaY: -120 }); await settle();
  const zoomed = await camera(); assert(zoomed.fov < 12 && zoomed.fov >= 7); assert.deepEqual(zoomed.position, now.position); await page.screenshot({ path: ".tmp/view-binoculars.png" });
  await page.keyboard.press("f"); await settle(); now = await camera(); assert(!now.seated && now.tower === true && now.fov === 48 && now.position[1] === 560);
  await page.keyboard.press("a"); await settle(); now = await camera(); assert.equal(now.fov, 58); assert(now.seated);
  console.log("✓ Umschauen und Fernglas ohne Ortswechsel, Überblick und Rückkehr setzen die Ansicht zurück");

  const target = await page.evaluate(() => { const s = window.scene, rect = s.renderer.domElement.getBoundingClientRect(); for (const [id, mesh] of s.meshes) { const p = mesh.position.clone().project(s.camera); if (p.z < 1 && Math.abs(p.x) < .9 && Math.abs(p.y) < .5) return { id, x: rect.x + (p.x + 1) / 2 * rect.width, y: rect.y + (1 - p.y) / 2 * rect.height + 12 }; } });
  assert(target); await page.mouse.click(target.x, target.y); await page.waitForSelector(".strip");
  assert.equal(await page.$eval(".ac-label.sel .cs", (el) => el.textContent), await page.$eval(".strip-head b", (el) => el.textContent));
  console.log("✓ Knapp daneben geklickt wählt das entfernte Flugzeug trotzdem");

  // The view turns to whatever is selected in the flight list, and lets go once the player drags.
  const aim = () => page.evaluate(() => { const s = window.scene, id = [...s.world.aircraft.keys()].find((key) => key === s.world.selectedId), p = s.meshes.get(id).position.clone().project(s.camera); return Math.hypot(p.x, p.y) + (p.z > 1 ? 9 : 0); });
  const onTarget = () => page.waitForFunction(() => { const s = window.scene, p = s.meshes.get(s.world.selectedId)?.position.clone().project(s.camera); return p && p.z < 1 && Math.hypot(p.x, p.y) < .06; }, { timeout: 20000 });
  const row = async (index) => { await page.evaluate((i) => document.querySelectorAll(".flight-rows .row")[i].click(), index); };
  await row(0); await onTarget(); const first = await camera(); assert(first.seated);
  await row(2); await onTarget(); const second = await camera(); assert.deepEqual(second.position, first.position); assert(Math.hypot(...second.direction.map((value, i) => value - first.direction[i])) > .02, "Zweite Auswahl dreht weiter");
  await page.mouse.move(box.x, box.y + 130); await page.mouse.down(); await page.mouse.move(box.x + 160, box.y + 130, { steps: 5 }); await page.mouse.up(); await settle(); const free = await aim(); assert(free > .1, "Ziehen löst den Blick"); await settle(); assert(Math.abs(await aim() - free) < .02);
  for (const button of await page.$$(".camera-controls button")) if (await button.evaluate((el) => el.textContent) === "Turm") await button.click(); await onTarget();
  await page.keyboard.press("f"); await settle(); await page.keyboard.press("a"); await settle(); assert(await aim() < .06, "Turm zeigt sofort den gewählten Flug");
  console.log("✓ Turm folgt der Auswahl in der Flugliste, Ziehen löst den Blick, „Turm“ holt ihn zurück");

  // Chase view: the checkbox decides whether the camera turns with the aircraft. The choice is remembered.
  await page.goto(`${base}/?level=morning-rush&fast=1500&bot=1&lite=1&paused=1`); await page.waitForSelector(".topbar"); await watch(); await page.waitForFunction(() => window.scene); assert.equal(await page.$(".camera-turn"), null, "nur beim Verfolgen");
  await row(0); await page.keyboard.press("s"); await page.waitForSelector(".camera-turn"); await settle(); assert(await page.$eval(".camera-turn input", (el) => el.checked)); await page.screenshot({ path: ".tmp/view-turning.png" });
  const around = () => page.evaluate(() => { const s = window.scene, p = s.meshes.get(s.world.selectedId).position, c = s.camera.position; return [Math.atan2(c.x - p.x, c.z - p.z) * 180 / Math.PI, Math.hypot(c.x - p.x, c.z - p.z)]; });
  const turnBy = async (degrees) => { const [from, far] = await around(); await page.evaluate((by) => { const track = window.scene.tracks.get(window.scene.world.selectedId); track.from = { ...track.from, hdg: track.from.hdg + by }; track.to = { ...track.to, hdg: track.to.hdg + by }; }, degrees); await sleep(6000); const [to, now] = await around(); assert(Math.abs(now - far) < 2, "Abstand bleibt"); return ((from - to) % 360 + 540) % 360 - 180; };
  const swung = await turnBy(60); assert(Math.abs(swung - 60) < 6, `Kamera dreht ${swung}°`);
  await page.click(".camera-turn input"); assert.equal(await page.evaluate(() => localStorage.getItem("final-vector.turn")), "off"); const still = await turnBy(60); assert(Math.abs(still) < 2, `Kamera dreht ${still}°`);
  await page.click(".camera-turn input"); await settle(); assert(Math.abs(await turnBy(0)) < 2, "Einschalten holt nichts nach"); await page.click(".camera-turn input"); await page.reload(); await page.waitForSelector(".topbar"); await watch(); await page.waitForFunction(() => window.scene); await row(0); await page.keyboard.press("s"); await page.waitForSelector(".camera-turn"); assert.equal(await page.$eval(".camera-turn input", (el) => el.checked), false);
  await page.keyboard.press("g"); await page.waitForFunction(() => document.querySelector(".camera-turn input").checked); assert.equal(await page.evaluate(() => localStorage.getItem("final-vector.turn")), "on"); await page.keyboard.press("g"); await page.waitForFunction(() => !document.querySelector(".camera-turn input").checked);
  // Deselecting keeps the view. Only when the aircraft is gone does the tower take over.
  await page.keyboard.press("Escape"); await settle(); assert.equal(await page.$eval(".camera-controls .on", (el) => el.textContent), "Verfolgen"); await row(0); await settle();
  await page.evaluate(() => { const w = window.scene.world; w.finish(w.find(w.selectedId)); }); await page.waitForFunction(() => document.querySelector(".camera-controls .on")?.textContent === "Turm", { timeout: 10000 }); await settle(); assert((await camera()).seated); console.log("✓ Verlässt das verfolgte Flugzeug den Luftraum, übernimmt der Blick vom Turm");
  console.log("✓ Verfolgen: Kamera dreht weich mit, das Kontrollkästchen schaltet es ab und bleibt gemerkt");

  await page.goto(`${base}/?level=peak-flow&fast=600&bot=1&lite=1&paused=1`); await page.waitForSelector(".topbar"); await watch(); await page.waitForFunction(() => window.scene); await settle();
  const wet = await camera(); assert(wet.rain && wet.fog < 8000); await page.screenshot({ path: ".tmp/view-rain.png" });
  await page.keyboard.press("d"); await settle(); const above = await camera(); assert(!above.rain && above.fog > 20000);
  console.log("✓ Regen und Dunst vom Turm aus, Ansicht von oben bleibt klar");

  // Same airport without a tower in its data.
  await page.goto(`${base}/?menu=classic&lite=1`); await page.waitForSelector(".cards"); await watch();
  await page.evaluate(async () => { const { AIRPORTS } = await import("/src/data/airports/index.ts"); delete AIRPORTS.kestrel.tower; });
  await page.click(".start-modal > .primary"); await page.waitForSelector(".topbar"); await page.waitForFunction(() => window.scene); await settle();
  const none = await camera(); assert.deepEqual(none.position, [1080, 560, 840]); assert(!none.seated && none.tower === null);
  assert.deepEqual(await views(), ["Überblick", "Verfolgen", "Von oben"]);
  console.log("✓ Ohne Turmposition zeigt „Turm“ wie bisher den ganzen Flughafen");

  await page.reload(); await page.setViewport({ width: 390, height: 844 }); await page.goto(`${base}/?level=morning-rush&fast=300&bot=1&lite=1&paused=1`); await page.waitForSelector(".topbar"); await settle();
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll(".topbar button")].filter((b) => b.offsetParent).every((b) => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1; }))); await page.screenshot({ path: ".tmp/view-mobile.png" });
  assert.deepEqual(errors, []); console.log("✓ Kopfzeile passt auch am Handy, keine Browserfehler\n\nAnsichtstests bestanden");
} finally { await browser.close(); }
