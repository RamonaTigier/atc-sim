import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
import puppeteer from "puppeteer-core";
import { testBase } from "./test-base.mjs";

const base = testBase;
const executablePath = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find((file) => file && existsSync(file));
const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--enable-unsafe-swiftshader", "--disable-gpu"], defaultViewport: { width: 1440, height: 900 } });
const page = await browser.newPage(), errors = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
await page.evaluateOnNewDocument(() => { window.browserErrors = []; window.addEventListener("error", (event) => window.browserErrors.push(event.message)); });
const wait = (selector) => page.waitForSelector(selector, { timeout: 20000 });
const clickText = async (selector, text) => { for (const element of await page.$$(selector)) if ((await element.evaluate((el) => el.textContent)).includes(text)) { await element.click(); return; } throw new Error(`Nicht gefunden: ${selector}: ${text}`); };
const pause = async () => { if (await page.$$eval(".topbar button", (buttons) => buttons.some((button) => button.textContent === "Pause"))) await clickText(".topbar button", "Pause"); };
const settle = () => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
async function capture() {
  await page.evaluate(async () => {
    const source = performance.getEntriesByType("resource").find((entry) => entry.name.includes("/src/views/scene3d.ts"));
    const { Scene3D } = await import(source.name), original = Scene3D.prototype.update;
    Scene3D.prototype.update = function (...args) { window.testWorld = args[0]; window.environment = this.environment; return original.apply(this, args); };
  });
  await page.waitForFunction(() => window.testWorld && window.environment);
}
mkdirSync(".tmp", { recursive: true });
try {
  await page.goto(`${base}/?menu=classic&lite=1`); await wait(".cards");
  assert.equal(await page.$$eval(".card", (cards) => cards.length), 11);
  await clickText(".card", "Betriebslage"); assert.match(await page.$eval(".scenario-operations", (el) => el.textContent), /Pistenkontrolle.*Böen aus Südwest/);
  for (const [width, height] of [[1280, 720], [1024, 768], [390, 844]]) {
    await page.setViewport({ width, height }); await settle();
    const box = await page.$eval(".start-modal > .primary", (el) => { const r = el.getBoundingClientRect(); return [r.left, r.right, r.bottom]; });
    assert(box[0] >= 0 && box[1] <= width && box[2] <= height, `Startknopf der Betriebslage abgeschnitten ${width}×${height}`);
  }
  console.log("✓ Menü und Ereignisvorschau funktionieren auf Desktop, Tablet und Handy");

  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(`${base}/?level=operating-windows&mode=standard&safety=guarded&fast=65&lite=1&view=top&paused=1`); await wait(".inspection-start"); await pause(); await capture();
  assert.equal(await page.$eval(".inspection-start", (el) => el.disabled), false);
  await page.click(".inspection-start"); await wait(".runway-state.closed"); await wait(".map-closure");
  assert.match(await page.$eval(".operation-item.kind-inspection", (el) => el.textContent), /Läuft.*Vorbei in/);
  assert.equal(await page.evaluate(() => window.testWorld.exportReplay().actions.filter((action) => action.kind === "operation").length), 1);
  assert(await page.evaluate(() => window.environment.root.children.slice(-2).every((object) => object.visible)));
  await page.screenshot({ path: ".tmp/operations-inspection.png" });
  await page.click(".operation-heading"); assert.equal(await page.$(".operation-body"), null); await page.click(".operation-heading");
  await page.evaluate(() => { const w = window.testWorld, end = w.operations.snapshot().find((event) => event.kind === "inspection").endsAt; while (w.time < end + .1) w.step(); });
  await page.waitForFunction(() => !document.querySelector(".runway-state.closed") && !document.querySelector(".map-closure"));
  assert(await page.evaluate(() => window.environment.root.children.slice(-2).every((object) => !object.visible)));
  console.log("✓ Vorgezogene Kontrolle, Countdown, 3D-Sperre und Freigabe stimmen, Anzeige einklappbar");

  await page.evaluate(async () => {
    const { botTick } = await import("/src/sim/bot.ts"), w = window.testWorld;
    for (let tick = 0; tick < w.level.durationMin * 600 && w.status === "running"; tick++) { w.step(); if (tick % 20 === 0) botTick(w); }
    window.originalScore = JSON.stringify(w.score); window.originalOperations = JSON.stringify(w.snapshot().operations);
  });
  await wait(".operation-review"); assert.match(await page.$eval(".operation-review", (el) => el.textContent), /früher.*Böen aus Südwest/);
  assert.equal(await page.evaluate(() => window.testWorld.score.landings + window.testWorld.score.takeoffs), 8);
  await clickText(".debrief button", "Wiederholung"); await wait(".replay-transport");
  await page.$eval('input[aria-label="Zeitpunkt der Wiederholung"]', (el) => { el.focus(); }); await page.keyboard.press("End");
  await page.waitForFunction(() => JSON.stringify(window.testWorld.score) === window.originalScore && JSON.stringify(window.testWorld.snapshot().operations) === window.originalOperations);
  await clickText(".replay-heading button", "Zur Auswertung"); await wait(".operation-review");
  assert.equal(await page.evaluate(() => JSON.stringify(window.testWorld.score)), await page.evaluate(() => window.originalScore));
  console.log("✓ Rückblick zeigt die Strategie, Wiederholung bildet sie nach, Ergebnis bleibt");

  await page.goto(`${base}/?level=operating-windows&mode=standard&safety=guarded&fast=715&bot=1&lite=1&paused=1`); await wait(".operation-item.kind-weather.active"); await pause(); await capture();
  await clickText(".flights .row", "OPS204"); await wait(".guidance");
  assert.match(await page.$eval(".guidance", (el) => el.textContent), /Seitenwind in Böen.*AT72.*15 kt.*vorbei/);
  assert.match(await page.$eval(".weather", (el) => el.textContent), /18G26kt/);
  assert(await page.$$eval(".strip .cmd", (buttons) => buttons.some((el) => el.textContent.includes("Start frei") && el.disabled)));
  assert.match(await page.$$eval(".flights .row", (rows) => rows.find((row) => row.textContent.includes("OPS204")).querySelector(".row-pick").title), /Seitenwind in Böen/);
  assert(await page.$eval(".strip .cmd.primary:disabled", (el) => getComputedStyle(el).backgroundColor !== "rgb(165, 229, 206)"), "gesperrter Knopf darf nicht hervorgehoben sein");
  await page.click(".plan-open"); await wait(".plan-modal"); await page.click('button[aria-label="Hinzufügen: OPS204"]');
  assert.match(await page.$eval(".plan-reason", (el) => el.textContent), /nach Ende von: Böen aus Südwest/); await clickText(".plan-modal .editor-head button", "Schließen");
  for (const [width, height] of [[1440, 900], [1024, 768], [390, 844]]) {
    await page.setViewport({ width, height }); await settle();
    if (width === 390) await clickText(".mobile-navigation button", "Lage");
    const fits = await page.evaluate(() => { const r = document.querySelector(".operation-board").getBoundingClientRect(), strip = document.querySelector(".strip").getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && (r.right <= strip.left || Math.min(r.bottom, document.querySelector(".operation-board").closest(".traffic")?.getBoundingClientRect().bottom ?? Infinity) <= strip.top) && document.documentElement.scrollWidth <= innerWidth; });
    assert(fits, `Ereignisanzeige läuft über oder verdeckt Freigaben ${width}×${height}`);
    assert.equal(await page.$eval(".operation-item", (el) => getComputedStyle(el).display), "block", "Ereigniszeile darf den Wetterstil nicht erben");
    assert.equal(await page.$("vite-error-overlay"), null, "keine Fehlermeldung von Vite erlaubt");
    assert.deepEqual(await page.evaluate(() => window.browserErrors), [], "Browserfehler beim Skalieren");
    await page.screenshot({ path: `.tmp/operations-${width === 390 ? "mobile" : width === 1024 ? "compact" : "wind"}.png` });
  }
  console.log("✓ Freigabe und Plan nennen dasselbe Ende, Anzeige verdeckt in drei Größen nichts");

  await page.goto(`${base}/?level=operating-windows&mode=standard&safety=guarded&fast=65&lite=1&paused=1`); await wait(".mobile-operations.has-event");
  assert.equal(await page.$eval(".flights", (el) => getComputedStyle(el).display), "flex");
  assert(await page.$eval(".mobile-operations", (el) => { const r = el.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest(".mobile-operations") === el; }), "Zugang „Lage“ muss bei offener Flugliste klickbar sein");
  await page.click(".mobile-operations"); await page.waitForFunction(() => getComputedStyle(document.querySelector(".flights")).display === "none");
  await page.click(".operation-heading"); assert.equal(await page.$(".operation-body"), null); await page.click(".mobile-operations"); await wait(".operation-body");
  assert(await page.$eval(".inspection-start", (el) => { const r = el.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === el; }), "„Lage“ muss den Knopf zum Vorziehen erreichbar machen");
  await page.click(".inspection-start"); await wait(".runway-state.closed"); await page.screenshot({ path: ".tmp/operations-mobile-inspection.png" });
  assert.equal(await page.$("vite-error-overlay"), null); assert.deepEqual(await page.evaluate(() => window.browserErrors), []); assert.deepEqual(errors, []);
  console.log("✓ Am Handy lässt sich die Kontrolle über „Lage“ sehen und vorziehen");
} catch (error) {
  await page.screenshot({ path: ".tmp/operations-ui-failure.png" }); console.log(await page.$eval(".app", (el) => el.innerText)); throw error;
} finally { await browser.close(); }
