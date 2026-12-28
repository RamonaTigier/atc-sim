import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
import puppeteer from "puppeteer-core";
import { testBase as base } from "./test-base.mjs";

const executablePath = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"].find((path) => path && existsSync(path));
assert(executablePath, "Chrome/Edge nicht gefunden, Pfad mit CHROME_PATH angeben");
mkdirSync(".tmp", { recursive: true });
const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--enable-unsafe-swiftshader", "--disable-gpu"], defaultViewport: { width: 1280, height: 720 } });
const page = await browser.newPage(), errors = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
const wait = (selector) => page.waitForSelector(selector, { timeout: 25000 });
const click = async (selector, text) => { for (const el of await page.$$(selector)) if ((await el.evaluate((e) => e.textContent)).includes(text)) { await el.click(); return; } throw new Error(`Nicht gefunden: ${selector}: ${text}`); };
const text = (selector) => page.$eval(selector, (el) => el.textContent);
const saves = () => page.evaluate(() => JSON.parse(localStorage.getItem("final-vector.saves.v1") ?? "{}"));
/** Gives access to the running world, like the other browser tests do. */
async function capture() {
  await page.evaluate(async () => {
    window.testWorld = null;
    const resource = performance.getEntriesByType("resource").find((r) => r.name.includes("/src/views/scene3d.ts"));
    const { Scene3D } = await import(resource.name), original = window.sceneUpdate ??= Scene3D.prototype.update;
    Scene3D.prototype.update = function (...args) { window.testWorld = args[0]; return original.apply(this, args); };
  });
  await page.waitForFunction(() => window.testWorld);
}
const situation = () => page.evaluate(() => { const w = window.testWorld; return { time: Math.round(w.time * 10), actions: w.exportReplay().actions.length, planes: w.aircraftList().map((a) => [a.callsign, a.phase, Math.round(a.pos.x), Math.round(a.pos.y)]) }; });

try {
  await page.goto(`${base}/?menu=classic`); await wait(".start-modal");
  assert.equal(await page.$(".save-actions"), null); assert.equal(await page.$(".save-tag"), null);
  await click(".card", "Fliegender Wechsel"); assert.match(await text(".scenario-detail"), /mitten im Betrieb/); assert.match(await text(".card.sel"), /etwa 14 min/);
  await page.screenshot({ path: ".tmp/save-menu-new.png" });
  await page.click(".start-modal > .primary"); await wait(".topbar"); await capture();
  assert.match(await text(".pause-banner"), /Du übernimmst/); assert.equal(await page.evaluate(() => window.testWorld.time >= 600), true);
  assert((await page.$$(".flights .row")).length >= 5); await page.screenshot({ path: ".tmp/save-handover.png" });
  console.log("✓ Kurzschicht startet pausiert mitten im Betrieb");

  await click(".topbar button", "Beenden"); await wait(".start-modal"); assert.deepEqual(await saves(), {}, "bloßes Ansehen darf keinen Spielstand anlegen");
  await page.click(".start-modal > .primary"); await wait(".topbar"); await capture();
  await click(".pause-banner button", "Weiter"); await page.keyboard.press("n"); await wait(".recommended-command"); await page.keyboard.press("e"); await wait(".clearance-progress");
  await page.keyboard.press("4"); await new Promise((resolve) => setTimeout(resolve, 1500)); await click(".topbar button", "Pause");
  await new Promise((resolve) => setTimeout(resolve, 200)); const before = await situation(); assert(before.actions >= 1);
  await click(".topbar button", "Beenden"); await wait(".save-actions");
  assert.match(await text(".card.sel .save-tag"), /Gespeichert/); assert.match(await text(".save-info"), /Im Spiel 12:0\d Uhr · \d\/7 Flüge · Standard/);
  await page.screenshot({ path: ".tmp/save-menu.png" });
  console.log("✓ Beenden speichert und das Menü bietet Weiterspielen an");

  await click(".card", "Morgenverkehr"); assert.equal(await page.$(".save-actions"), null);
  await page.reload(); await wait(".save-actions"); assert.match(await text(".card.sel"), /Fliegender Wechsel/);
  await page.click(".save-actions .primary"); await wait(".topbar"); await capture(); assert.deepEqual(await situation(), before);
  assert.match(await text(".pause-banner"), /Spielstand geladen/);
  console.log("✓ Nach dem Neuladen geht es pausiert an exakt derselben Stelle weiter");

  await page.evaluate(() => { const w = window.testWorld; for (let i = 0; i < 300; i++) w.step(); });
  const later = await situation(); await page.reload(); await wait(".save-actions"); await page.click(".save-actions .primary"); await wait(".topbar"); await capture();
  assert.deepEqual(await situation(), later, "Schließen der Seite muss den letzten Stand sichern");
  console.log("✓ Auch Schließen oder Neuladen ohne Beenden sichert den Stand");

  await click(".topbar button", "Beenden"); await wait(".save-actions"); await click(".restart-shift", "Neu beginnen"); await wait(".topbar"); await capture();
  assert.equal((await situation()).actions, 0); assert.deepEqual(await saves(), {});
  await page.evaluate(() => { const w = window.testWorld; w.issue(w.aircraftList()[0].id, { kind: "goAround" }); }); await click(".topbar button", "Beenden"); await wait(".save-actions");
  await page.click(".save-actions .primary"); await wait(".topbar"); await capture();
  await page.evaluate(() => { const w = window.testWorld; while (w.status === "running") w.step(); });
  await page.waitForFunction(() => Object.keys(JSON.parse(localStorage.getItem("final-vector.saves.v1") ?? "{}")).length === 0);
  await wait(".result"); await click(".result button", "Zur Auswahl"); await wait(".start-modal > .primary");
  console.log("✓ Neu beginnen ersetzt den Stand, eine beendete Schicht löscht ihn");

  await page.click(".start-modal > .primary"); await wait(".topbar"); await capture();
  await page.evaluate(() => { const w = window.testWorld; w.issue(w.aircraftList()[0].id, { kind: "goAround" }); }); await click(".topbar button", "Beenden"); await wait(".save-actions");
  await page.evaluate(() => { const all = JSON.parse(localStorage.getItem("final-vector.saves.v1")); all.handover.checkpoint[0].x += 500; localStorage.setItem("final-vector.saves.v1", JSON.stringify(all)); });
  await page.reload(); await wait(".save-actions"); await page.click(".save-actions .primary"); await wait(".toast.danger");
  assert.match(await text(".toast"), /passt nicht mehr/); assert.equal(await page.$(".save-actions"), null);
  await page.evaluate(() => localStorage.setItem("final-vector.saves.v1", "{kaputt")); await page.reload(); await wait(".start-modal > .primary"); await page.evaluate(() => localStorage.removeItem("final-vector.saves.v1"));
  console.log("✓ Unpassende und beschädigte Stände werden gemeldet oder übergangen, das Menü bleibt benutzbar");

  await page.goto(`${base}/?level=handover&mode=standard&paused=1`); await wait(".topbar"); await capture();
  await page.evaluate(() => { const w = window.testWorld; w.issue(w.aircraftList()[0].id, { kind: "goAround" }); }); await click(".topbar button", "Beenden"); await wait(".start-modal > .primary");
  assert.deepEqual(await saves(), {}, "per Link geöffnete Schichten speichern nicht");
  assert.deepEqual(errors, []); console.log("✓ Per Link geöffnete Schichten lassen Spielstände unberührt, keine Browserfehler");
} catch (error) { await page.screenshot({ path: ".tmp/save-error.png" }); throw error; } finally { await browser.close(); }
