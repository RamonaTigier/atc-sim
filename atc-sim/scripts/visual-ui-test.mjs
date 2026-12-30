import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
import puppeteer from "puppeteer-core";
import { testBase } from "./test-base.mjs";

const base = testBase;
const executablePath = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find((p) => p && existsSync(p));
const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--enable-unsafe-swiftshader", "--disable-gpu"], defaultViewport: { width: 1440, height: 900 } });
const page = await browser.newPage(), errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
const settle = () => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
async function clickText(selector, text) { for (const button of await page.$$(selector)) if ((await button.evaluate((el) => el.textContent)).includes(text)) { await button.click(); return; } throw new Error(`Nicht gefunden: ${text}`); }
const area = () => page.$eval(".stage", (el) => { const r = el.getBoundingClientRect(); return r.width * r.height / (innerWidth * innerHeight); });
mkdirSync(".tmp", { recursive: true });
try {
  if (!process.argv.includes("--lighting-only")) {
  await page.goto(`${base}/?level=ground-school&mode=standard&paused=1&focus=1`); await page.waitForSelector(".flights .row");
  await page.click(".flights .row"); await page.keyboard.press("s"); await settle();
  await page.evaluate(async () => {
    const source = performance.getEntriesByType("resource").find((e) => e.name.includes("/src/views/scene3d.ts"));
    const { Scene3D } = await import(source.name), original = Scene3D.prototype.update;
    Scene3D.prototype.update = function (...args) { const result = original.apply(this, args); window.visualScene = this; return result; };
  });
  await page.waitForFunction(() => !!window.visualScene);
  const focused = await area(); assert(focused > .48, `Szene im Fokus zu klein: ${focused}`);
  await page.screenshot({ path: ".tmp/visual-day-focus.png" });
  await page.$eval(".stage", (el) => el.scrollIntoView());
  await (await page.$(".stage")).screenshot({ path: ".tmp/visual-day-scene.png" });
  await page.click(".monitors-all"); await settle(); const normal = await area(); assert(focused > normal * 1.2);
  await page.screenshot({ path: ".tmp/visual-day-workbench.png" });
  // V: all, each one alone, none, and all again. The buttons mix freely, R shows and hides the radio.
  const shown = () => page.evaluate(() => [[".ground-panel", "Boden"], [".radar", "Radar"], [".traffic", "Traffic"], [".radio", "Funk"]].filter(([selector]) => { const box = document.querySelector(selector)?.getBoundingClientRect(); return box && box.width > 100 && box.height > 60; }).map(([, name]) => name).join());
  const press = async (key) => { await page.evaluate(() => document.activeElement?.blur()); await page.keyboard.press(key); await settle(); return shown(); };
  assert.equal(await shown(), "Boden,Radar,Traffic"); assert.deepEqual([await press("v"), await press("v"), await press("v"), await press("v")], ["Boden", "Radar", "Traffic", ""]); assert(Math.abs(await area() - focused) < .01);
  assert.match(await page.$eval(".monitors-all", (el) => el.textContent), /Alle Monitore \(V\)/); assert.deepEqual(await page.$$eval("[data-monitor]", (all) => all.map((el) => el.getAttribute("aria-pressed"))), ["false", "false", "false"]);
  assert.equal(await press("r"), "Funk"); assert(await page.$eval(".radio", (el) => { const r = el.getBoundingClientRect(), board = document.querySelector(".flights").getBoundingClientRect(), strip = document.querySelector(".strip").getBoundingClientRect(); return r.right <= board.left && r.bottom <= strip.top - 20 && r.left > innerWidth / 3; }), "Funk steht unten rechts über dem Bild, darunter bleibt Platz");
  await page.click(".radio-fold"); await settle(); await page.click(".radio-chip"); await settle(); assert.equal(await shown(), "Funk"); await press("r");
  await page.click("[data-monitor=ground]"); await page.click("[data-monitor=traffic]"); await settle(); assert.equal(await shown(), "Boden,Traffic"); assert.match(await page.$eval(".monitors-all", (el) => el.textContent), /Alle Monitore \(V\)/, "eine eigene Mischung führt zu allen zurück"); assert.equal(await page.$(".scene-top .operations"), null, "mit Traffic stehen oben keine Meldungen"); await page.click("[data-monitor=traffic]"); await settle(); assert(await page.$(".scene-top .operations"));
  // The button does what V does, and says what comes next.
  await page.click("[data-monitor=ground]"); await settle(); const steps = []; for (let i = 0; i < 5; i++) { const says = await page.$eval(".monitors-all", (el) => el.textContent); await page.click(".monitors-all"); await settle(); steps.push(`${says}: ${await shown()}`); }
  assert.deepEqual(steps, ["Alle Monitore (V): Boden,Radar,Traffic", "Nur Boden (V): Boden", "Nur Radar (V): Radar", "Nur Traffic (V): Traffic", "Monitore aus (V): "]);
  await page.click(".monitors-all"); await settle(); assert.equal(await shown(), "Boden,Radar,Traffic"); for (let i = 0; i < 4; i++) await press("v"); assert.equal(await shown(), "");
  assert(await page.$eval(".recommended-command", (el) => { const r = el.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest(".recommended-command") !== null; }));
  const audit = await page.evaluate(() => {
    const s = window.visualScene, airport = s.scene.children.find((o) => o.children.some((child) => child.name === "terrain"));
    return { staticObjects: airport.children.length, drawCalls: s.renderer.info.render.calls, triangles: s.renderer.info.render.triangles, textures: s.renderer.info.memory.textures, sceneArea: document.querySelector(".stage").getBoundingClientRect().toJSON() };
  });
  assert(audit.staticObjects < 50, JSON.stringify(audit));
  console.log(`✓ Fokus ${(focused * 100).toFixed(1)} %, Arbeitsplatz ${(normal * 100).toFixed(1)} %; Werkzeuge und Freigaben nutzbar; ${audit.staticObjects} statische Objekte`);
  await page.evaluate(async () => {
    const source = performance.getEntriesByType("resource").find((e) => e.name.includes("/src/views/scene3d.ts"));
    const { Scene3D } = await import(source.name), dispose = Scene3D.prototype.dispose; window.lightDisposals = [];
    Scene3D.prototype.dispose = function () {
      const record = { sky: false, reflection: !this.reflection };
      this.skyMap?.addEventListener("dispose", () => { record.sky = true; });
      this.reflection?.addEventListener("dispose", () => { record.reflection = true; });
      dispose.call(this); window.lightDisposals.push(record);
    };
  });
  await page.click(".quality-button"); await settle(); await page.click(".quality-button"); await settle();
  assert(await page.evaluate(() => {
    const s = window.visualScene; let bumps = 0;
    s.scene.traverse((o) => { for (const material of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) if (material.bumpMap) bumps++; });
    return s.quality === "low" && s.scene.environment === null && bumps === 0 && window.lightDisposals.length === 2 && window.lightDisposals.every((record) => record.sky && record.reflection);
  }));
  await page.click(".quality-button"); await settle();
  console.log("✓ Sparsam schaltet Spiegelung und Relief ab, alte Daten werden frei, zurück auf Mittel klappt");
  await page.evaluate(() => localStorage.setItem("final-vector.window.v1.flights", JSON.stringify({ x: 330, y: 160, width: 315, height: 270 })));
  await page.reload(); await page.waitForSelector(".focus-mode .topbar");
  assert(await page.$eval(".flights", (el) => { const r = el.getBoundingClientRect(); return r.x === 330 && r.width === 315; }), "ohne Monitore bleibt die Liste, wo der Spieler sie hingestellt hat");
  await page.click(".monitors-all"); await settle();
  assert(await page.$eval(".flights", (el) => { const r = el.getBoundingClientRect(); return r.x === 330 && r.width === 315; }));
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("final-vector.window.v1.flights")).x), 330);
  for (let i = 0; i < 4; i++) await press("v");
  console.log("✓ Bewegliche Kontrollstreifen bleiben bei jeder Wahl der Monitore an ihrem Platz");
  await page.setViewport({ width: 390, height: 844 }); await settle();
  if (!(await page.$eval(".flights", (el) => el.getBoundingClientRect().width > 0))) await clickText(".mobile-navigation button", "Flüge");
  await settle(); await page.click(".flights .row");
  await clickText(".mobile-navigation button", "Boden"); await settle();
  assert(await page.$eval(".ground-panel", (el) => el.getBoundingClientRect().height > 100));
  await clickText(".mobile-navigation button", "Boden");
  await page.screenshot({ path: ".tmp/visual-mobile.png" });
  console.log("✓ Fokus wird gespeichert, schmale Ansicht funktioniert");
  }

  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(`${base}/?level=heavy-wave&mode=standard&paused=1&focus=1`); await page.waitForSelector(".flights .row");
  await page.click(".flights .row"); await page.keyboard.press("s"); await settle();
  await page.screenshot({ path: ".tmp/visual-dusk-focus.png" });
  // Isolated rendering fixture; night is a lighting sample, not a new shipped mission.
  await page.evaluate(async () => {
    const source = performance.getEntriesByType("resource").find((e) => e.name.includes("/src/views/scene3d.ts"));
    const { Scene3D } = await import(source.name), build = Scene3D.prototype.buildSky;
    Scene3D.prototype.buildSky = function () { this.period = "night"; this.renderer.toneMappingExposure = 1.18; this.world.level = { ...this.world.level, startClockMin: 21 * 60 }; return build.call(this); };
  });
  await page.click(".quality-button"); await settle();
  await page.screenshot({ path: ".tmp/visual-night-sample.png" });
  await page.keyboard.press("d"); await settle(); await page.screenshot({ path: ".tmp/visual-night-top.png" });
  assert.equal(await page.$$eval(".stage canvas", (els) => els.length), 1);
  assert.equal(await page.$("vite-error-overlay"), null); assert.deepEqual(errors, []);
  console.log("✓ Tag, Dämmerung, Nacht und Ansicht von oben korrekt, keine doppelten Flächen oder Browserfehler");
} catch (e) { await page.screenshot({ path: ".tmp/visual-failure.png" }); throw e; }
finally { await browser.close(); }
