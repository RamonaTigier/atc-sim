import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import puppeteer from "puppeteer-core";
import { testBase as base } from "./test-base.mjs";

const executablePath = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find((file) => file && existsSync(file));
const folder = resolve(".tmp/savefile"); rmSync(folder, { recursive: true, force: true }); mkdirSync(folder, { recursive: true });
const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--enable-unsafe-swiftshader", "--disable-gpu"], defaultViewport: { width: 1280, height: 720 } });
const errors = [], sleep = (ms) => new Promise((done) => setTimeout(done, ms));
/** Each context is a browser of its own with empty storage. */
async function visitor() {
  const context = await browser.createBrowserContext({ downloadBehavior: { policy: "allow", downloadPath: folder } }), page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message)); page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  const text = (selector) => page.$eval(selector, (el) => el.textContent), wait = (selector) => page.waitForSelector(selector, { timeout: 25000 });
  const click = async (selector, label) => { for (const el of await page.$$(selector)) if ((await el.evaluate((e) => e.textContent)).includes(label)) { await el.click(); return; } throw new Error(`Nicht gefunden: ${label}`); };
  const stored = () => page.evaluate(() => Object.fromEntries(Object.entries({ ...localStorage }).filter(([key]) => key.startsWith("final-vector.")).sort()));
  const load = async (file) => { const input = await page.$(".savegame input[type=file]"); await input.uploadFile(file); };
  return { page, text, wait, click, stored, load };
}
const files = () => readdirSync(folder).filter((name) => /^runway-vacated-\d.*\.fvsave$/.test(name));
async function newFile(before) { for (let i = 0; i < 60; i++) { const found = files().filter((name) => !before.includes(name)); if (found.length) { await sleep(200); return resolve(folder, found[0]); } await sleep(100); } throw new Error("Kein Download angekommen"); }
const noOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll(".main-menu,.modal,.main-overlay")].every((el) => el.scrollWidth <= el.clientWidth + 1));
const capture = (page) => page.evaluate(async () => { const { Scene3D } = await import("/src/views/scene3d.ts"), update = Scene3D.prototype.update; Scene3D.prototype.update = function (...args) { window.testWorld = args[0]; return update.apply(this, args); }; });

try {
  const first = await visitor(); await first.page.goto(`${base}/?menu=main`); await first.wait(".main-menu");
  await first.page.evaluate(() => { localStorage.setItem("final-vector.records.v2", '{"tutorial:standard":{"grade":"S","points":100}}'); localStorage.setItem("final-vector.quality", "low"); localStorage.setItem("fremd", "bleibt"); });
  await first.page.goto(`${base}/?menu=classic`); await first.wait(".start-modal"); await first.click(".card", "Fliegender Wechsel"); await first.page.click(".start-modal > .primary"); await first.wait(".topbar"); await capture(first.page); await first.click(".pause-banner button", "Weiter");
  await first.page.keyboard.press("n"); await first.wait(".recommended-command"); await first.page.keyboard.press("e"); await sleep(1200); await first.page.click(".options-button"); await first.wait(".savegame");
  assert.equal(await first.page.$(".load-save"), null, "Im Spiel wird nicht geladen"); assert.match(await first.text(".savegame"), /nur im Hauptmenü/);
  const clock = await first.text(".clock"); await first.click(".savegame button", "herunterladen"); const saved = await newFile([]); assert.match(await first.text(".download-save"), /Datei erstellt/);
  assert(!/tutorial|grade|callsign/.test(readFileSync(saved, "utf8"))); await first.page.$eval(".option-savegame", (el) => el.scrollIntoView({ block: "center" })); await first.page.screenshot({ path: ".tmp/savefile-playing.png" });
  const original = await first.stored(); assert(original["final-vector.saves.v1"].length > 100);
  console.log("✓ Herunterladen im Spiel sichert die laufende Schicht, laden geht dort nicht");

  const second = await visitor(); await second.page.goto(`${base}/?menu=main`); await second.wait(".main-menu"); assert.equal(await second.page.$(".entry-resume"), null); assert.match(await second.text(".save-hint"), /nur in diesem Browser/); await second.page.screenshot({ path: ".tmp/savefile-menu.png" });
  await second.page.evaluate(() => { localStorage.setItem("final-vector.records.v2", '{"a":{},"b":{}}'); localStorage.setItem("final-vector.sound.v1", "{}"); localStorage.setItem("fremd", "bleibt"); });
  assert.match(await second.text(".save-hint"), /Cache[^]*Update/); assert(await second.page.$(".save-hint .save-warning"), "gelbes Warnschild fehlt"); await second.page.click(".save-hint button"); await second.wait(".savegame"); await sleep(200);
  assert(await second.page.$eval(".option-savegame", (el) => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight - 80; }), "Der Hinweis führt direkt zum Spielstand"); assert.match(await second.text(".savegame-here"), /0 laufende Schichten und 2 Bestwerte/);
  const untouched = await second.stored(), good = JSON.parse(readFileSync(saved, "utf8"));
  const bad = { "text.fvsave": ["Hallo", /keine Spielstanddatei/], "kaputt.fvsave": [JSON.stringify({ ...good, data: good.data.replace(/^..../, "AAAA") }), /beschädigt/], "halb.fvsave": [readFileSync(saved, "utf8").slice(0, 300), /beschädigt/], "schluessel.fvsave": [JSON.stringify({ ...good, key: 77 }), /Schlüssel/], "neuer.fvsave": [JSON.stringify({ ...good, format: 9 }), /neueren Spielversion/] };
  for (const [name, [content, message]] of Object.entries(bad)) { const file = resolve(folder, name); writeFileSync(file, content); await second.load(file); await second.page.waitForFunction((source) => new RegExp(source).test(document.querySelector(".savegame-problem")?.textContent ?? ""), {}, message.source); assert.equal(await second.page.$(".savegame-found"), null); assert.deepEqual(await second.stored(), untouched, name); }
  await second.page.screenshot({ path: ".tmp/savefile-problem.png" }); console.log("✓ Fremde, beschädigte, neuere Dateien und unbekannte Schlüssel ändern nichts");

  await second.load(saved); await second.wait(".savegame-found"); assert.equal(await second.page.$(".savegame-problem"), null); const found = await second.text(".savegame-found"); assert.match(found, /Version \d+\.\d+\.\d+/); assert.match(found, /Enthält 1 laufende Schicht und 1 Bestwert\./); assert.match(found, /Ersetzt alles.*2 Bestwerte/);
  await second.page.$eval(".savegame-found", (el) => el.scrollIntoView({ block: "center" })); await second.page.screenshot({ path: ".tmp/savefile-question.png" }); await second.click(".savegame-found button", "Abbrechen"); assert.equal(await second.page.$(".savegame-found"), null); assert.deepEqual(await second.stored(), untouched);
  await second.load(saved); await second.wait(".savegame-found"); await Promise.all([second.page.waitForNavigation(), second.page.click(".replace-save")]); await second.wait(".entry-resume"); assert.equal(await second.page.$(".splash"), null); assert.match(await second.text(".toast"), /Spielstand geladen/);
  /* The paused shift may save itself again between the two looks. Only the time stamp differs then. */ const plain = (text) => text?.replace(/"savedAt":\d+/g, ""); const after = await second.stored(); for (const key of ["final-vector.records.v2", "final-vector.saves.v1", "final-vector.quality"]) assert.equal(plain(after[key]), plain(original[key]), key); assert.equal(after["final-vector.sound.v1"], original["final-vector.sound.v1"]); assert.equal(await second.page.evaluate(() => localStorage.getItem("fremd")), "bleibt");
  await second.page.click(".entry-resume"); await second.wait(".topbar"); assert.equal(await second.text(".clock"), clock); assert.match(await second.text(".pause-banner"), /Spielstand geladen/);
  await second.page.goto(base); await second.wait(".splash"); assert.equal(await second.page.$(".toast"), null, "Die Meldung kommt nur einmal");
  console.log("✓ Anderer Browser: Nachfrage, Ersetzen, Weiterspielen an derselben Stelle");

  await first.page.keyboard.press("Escape"); await first.page.evaluate(() => { const w = window.testWorld; while (w.status === "running") w.step(); }); await first.wait(".result .download-save"); const before = files(); await first.page.$eval(".result .save-hint", (el) => el.scrollIntoView()); await first.page.screenshot({ path: ".tmp/savefile-result.png" });
  if (before.length) for (const name of before) rmSync(resolve(folder, name)); await first.page.click(".result .download-save"); await newFile([]); assert.match(await first.text(".result .download-save"), /Datei erstellt/);
  console.log("✓ Auswertung bietet den Download an");

  await second.page.setViewport({ width: 390, height: 844 }); await second.page.goto(`${base}/?menu=main`); await second.wait(".save-hint"); assert(await noOverflow(second.page)); await second.page.screenshot({ path: ".tmp/savefile-menu-390.png" });
  await second.page.click(".save-hint button"); await second.wait(".savegame"); const again = await newFile([]); await second.load(again); await second.wait(".savegame-found"); assert(await noOverflow(second.page)); await second.page.$eval(".savegame-found", (el) => el.scrollIntoView({ block: "center" })); await second.page.screenshot({ path: ".tmp/savefile-390.png" });
  await second.page.goto(`${base}/?menu=options&lang=en`); await second.wait(".savegame"); assert.match(await second.text(".savegame"), /Download saved game/); assert.match(await second.text(".savegame"), /exist only in this browser/);
  console.log("✓ Handy ohne Querlauf, Englisch"); assert.deepEqual(errors, [], "Browserfehler");
} finally { await browser.close(); }
