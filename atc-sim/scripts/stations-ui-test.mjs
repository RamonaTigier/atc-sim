import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
import puppeteer from "puppeteer-core";
import { testBase as base } from "./test-base.mjs";

const executablePath = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find((file) => file && existsSync(file));
const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--enable-unsafe-swiftshader", "--disable-gpu"], defaultViewport: { width: 1440, height: 900 } });
const page = await browser.newPage(), errors = [];
page.on("pageerror", (error) => errors.push(error.message)); page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
await page.evaluateOnNewDocument(() => {
  window.spoken = []; const voices = ["Hedda", "Katja", "Stefan"].map((name) => ({ name, voiceURI: name, lang: "de-DE", localService: true })); let active = null;
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  Object.defineProperty(window, "speechSynthesis", { value: { getVoices: () => voices, addEventListener() {}, removeEventListener() {}, speak(u) { active = u; window.spoken.push({ text: u.text, voice: u.voice.name }); setTimeout(() => active === u && u.onstart?.(), 20); }, cancel() { active = null; } } });
});
mkdirSync(".tmp", { recursive: true });
const text = (selector) => page.$eval(selector, (el) => el.textContent), tabs = () => page.$$eval(".seat-tabs button", (buttons) => buttons.map((button) => button.childNodes[0].textContent));
const clickText = async (selector, label) => { for (const element of await page.$$(selector)) if ((await element.evaluate((el) => el.textContent)).includes(label)) { await element.click(); return; } throw new Error(`Nicht gefunden: ${label}`); };
const shift = async (radio, level = "morning-rush", fast = 0) => { await page.goto(`${base}/?level=${level}&mode=standard&lite=1&radio=${radio}${fast ? `&fast=${fast}` : ""}`); await page.waitForSelector(".topbar"); };
const fits = () => page.evaluate(() => [".flights", ".radio", ".strip"].every((selector) => { const el = document.querySelector(selector); return !el || el.scrollWidth <= el.clientWidth + 1; }));
try {
  await page.goto(`${base}/?menu=tutorials&lite=1`); await page.waitForSelector(".cards");
  assert.equal(await page.$eval("#radio-plan", (el) => el.disabled), true); await page.goto(`${base}/?menu=sector&lite=1`); await page.waitForSelector(".cards"); await clickText(".card", "Morgenverkehr");
  assert.equal(await page.$$eval("#radio-plan option", (options) => options.length), 5); await page.select("#radio-plan", "airfield"); assert.match(await text(".radio-picker p"), /keine Freigaben/);
  await page.screenshot({ path: ".tmp/stations-menu.png" });
  for (const [width, height] of [[1280, 720], [390, 844]]) { await page.setViewport({ width, height }); assert(await page.$eval(".start-modal", (el) => el.scrollWidth <= el.clientWidth + 1)); await page.screenshot({ path: `.tmp/stations-menu-${width}.png` }); }
  await page.setViewport({ width: 1440, height: 900 }); await page.reload(); await page.waitForSelector(".cards"); await clickText(".card", "Morgenverkehr"); assert.equal(await page.$eval("#radio-plan", (el) => el.value), "airfield");
  console.log("✓ Funkbetrieb im Startmenü: Auswahl, Erklärung, gespeichert, in Übungen gesperrt");

  await page.click(".start-modal > .primary"); await page.waitForSelector(".topbar"); assert.deepEqual(await tabs(), ["Alle", "INFO"]); assert.equal(await page.$(".atis"), null); assert.equal(await page.$(".plan-open"), null);
  await page.waitForFunction(() => /1 offene Anfrage/.test(document.querySelector(".dispatch-summary").textContent), { timeout: 20000 });
  await page.keyboard.press("n"); await page.waitForSelector(".recommended-command"); assert.match(await text(".recommended-command"), /Piste und Wind durchgeben/); assert.match(await text(".strip"), /Wartet auf Piste und Wind/); assert(await fits()); await page.screenshot({ path: ".tmp/stations-info.png" });
  await page.keyboard.press("e"); await page.waitForFunction(() => /Betriebspiste 27/.test(document.querySelector(".radio-body").textContent)); assert.match(await text(".radio-live"), /INFO · Info spricht/);
  await page.waitForFunction(() => /Pushback|Rückstoß|Schlepper|entscheidet selbst/i.test(document.querySelector(".strip").textContent) && !document.querySelector(".clearance-progress"), { timeout: 30000 });
  await page.click(".exit-button"); await page.waitForSelector(".save-actions"); assert.equal(await page.$eval("#radio-plan", (el) => el.value), "airfield"); await page.select("#radio-plan", "own"); assert.equal(await page.$(".save-actions"), null);
  console.log("✓ Info-Platz: eine Frequenz, Anfrage und Antwort, eigener Spielstand");

  await shift("tower"); assert.deepEqual(await tabs(), ["Alle", "TWR"]); assert.match(await text(".radio-stations"), /TWR 118\.505/); assert.equal(await page.$eval(".seat-tabs button:nth-child(2)", (el) => el.title), "Turm + Boden · 118.505 MHz");
  await shift("international"); await page.keyboard.press("n"); await page.waitForSelector(".recommended-command"); assert.deepEqual(await tabs(), ["Alle", "APP", "TWR", "GND", "DEL"]); assert.match(await text(".recommended-command"), /Streckenfreigabe geben/);
  await page.keyboard.press("e"); await page.waitForFunction(() => /Squawk [1-6][0-7]{3}, danach Boden 121\.855/.test(document.querySelector(".radio-body").textContent)); await page.waitForFunction(() => /Pushback/.test(document.querySelector(".recommended-command")?.textContent ?? ""), { timeout: 30000 }); assert(await fits()); await page.screenshot({ path: ".tmp/stations-delivery.png" });
  await shift("regional", "tutorial", 60); await page.keyboard.press("Tab"); await page.waitForSelector(".strip"); assert.match(await text(".strip"), /Anflugkontrolle reiht diesen Flug ein/); assert.equal(await page.$(".recommended-command"), null);
  console.log("✓ Turmplatz, Delivery und externer Anflug zeigen passende Frequenzen und Schritte");

  await shift("", "operating-windows", 660); assert.deepEqual(await tabs(), ["Alle", "APP", "TWR", "GND"]); assert.match(await text(".atis"), /ATIS [B-Z]126\.125/);
  await page.click(".atis button"); await page.waitForFunction(() => window.spoken.length === 1); const [atis] = await page.evaluate(() => window.spoken);
  assert.match(atis.text, /^Kestrel Information (Bravo|Charlie|Delta|Echo).*Böen zwo sechs Knoten/); assert.notEqual(atis.voice, "Hedda"); await page.waitForFunction(() => /stoppen/.test(document.querySelector(".atis button").textContent)); await page.click(".atis button"); await page.waitForFunction(() => /anhören/.test(document.querySelector(".atis button").textContent));
  console.log("✓ ATIS mit Buchstabe, Wetter und eigener Stimme, lässt sich stoppen");
  for (const [width, height] of [[1920, 1080], [1280, 720], [1024, 768], [390, 844]]) { await page.setViewport({ width, height }); await page.goto(`${base}/?level=morning-rush&mode=standard&lite=1&radio=international`); await page.waitForSelector(".topbar"); assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}`); }
  assert.deepEqual(errors, []); console.log("\nFunktests im Browser bestanden");
} finally { await browser.close(); }
