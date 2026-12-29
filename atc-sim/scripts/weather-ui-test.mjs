import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
import puppeteer from "puppeteer-core";
import { testBase as base } from "./test-base.mjs";
import { brightSkyReply, nwsReply } from "./test-weather.mjs";

const executablePath = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find((file) => file && existsSync(file));
const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--enable-unsafe-swiftshader", "--disable-gpu"], defaultViewport: { width: 1280, height: 720 } });
const page = await browser.newPage(), errors = [], asked = []; let answer = "ok", changes = {};
page.on("pageerror", (error) => errors.push(error.message)); page.on("console", (message) => { if (message.type() === "error" && !/Failed to load resource/.test(message.text())) errors.push(message.text()); });
mkdirSync(".tmp", { recursive: true });
const now = () => new Date(Date.now() - 20 * 60_000).toISOString();
// No service is ever asked by a test: every address except the game itself is answered here.
await page.setRequestInterception(true);
page.on("request", (request) => {
  const url = request.url(); if (url.startsWith(base) || /^(data|blob):/.test(url)) return void request.continue();
  if (!/brightsky|weather\.gov/.test(url)) return void request.abort();
  asked.push(url); if (answer === "silent") return; if (answer === "broken") return void request.respond({ status: 503, headers: { "access-control-allow-origin": "*" }, body: "" });
  void request.respond({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(url.includes("brightsky") ? brightSkyReply({ timestamp: now(), ...changes }) : nwsReply({ timestamp: now(), ...changes })) });
});
const settle = () => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
const text = (selector) => page.$eval(selector, (el) => el.textContent);
const click = (selector) => page.evaluate((s) => document.querySelector(s).click(), selector);
const menu = async (airport = "edld", query = "", fresh = true) => {
  await page.goto(`${base}/?menu=sector&lite=1${query}`); if (fresh) { await page.evaluate(() => localStorage.clear()); await page.reload(); }
  await page.waitForSelector(`[data-airport="${airport}"]`); await click(`[data-airport="${airport}"]`); await page.evaluate(() => [...document.querySelectorAll(".card")][0].click()); await page.waitForSelector("#scenario-weather"); await settle();
};
const status = () => text(".weather-status"), choice = () => page.$eval("#scenario-weather", (el) => el.value);
const waitStatus = (pattern, timeout = 5000) => page.waitForFunction((source) => new RegExp(source).test(document.querySelector(".weather-status").textContent), { timeout }, pattern.source);
try {
  await menu(); assert.equal(asked.length, 0); assert.match(await status(), /IP-Adresse/); await page.select("#scenario-weather", "live"); await page.waitForSelector(".live-weather");
  const shown = await text(".live-weather"); assert.match(shown, /Gemessen.*\d\d:\d\d Uhr.*Dinslaken, 7 km entfernt.*230°, 10 kt, Böen 17 kt.*mehr als 10 km.*bedeckt/); assert.match(shown, /Deutscher Wetterdienst über Bright Sky/); assert.match(await text(".scenario-summary"), /Piste 26/); assert.equal(await page.$("#scenario-wind"), null); assert(await page.evaluate(() => { const modal = document.querySelector(".start-modal"); return modal.scrollWidth <= modal.clientWidth; }));
  await page.screenshot({ path: ".tmp/weather-menu.png" }); console.log("✓ Auf Wunsch geladen: Messzeit, Station, Wind, Böen, Sicht, Piste und Quelle");
  await page.select("#scenario-weather", "own"); await page.waitForSelector("#scenario-wind"); await page.screenshot({ path: ".tmp/weather-own.png" }); await page.select("#scenario-weather", "live"); await page.waitForSelector(".live-weather");
  assert(await page.$eval(".live-weather button", (el) => el.disabled)); await page.select("#scenario-weather", "own"); await page.waitForSelector("#scenario-wind"); assert.equal(await page.$eval("#scenario-direction", (el) => el.value), "225"); await page.select("#scenario-weather", "live"); await page.waitForSelector(".live-weather");
  await menu("edld", "", false); assert.equal(await choice(), "live"); await page.select("#scenario-weather", "own"); await page.waitForSelector("#scenario-wind"); await page.select("#scenario-weather", "live"); await page.waitForSelector(".live-weather"); assert.equal(asked.length, 1); console.log("✓ Höchstens eine Abfrage in 10 Minuten, auch nach dem Neuladen der Seite");
  await page.evaluate(() => { const store = JSON.parse(localStorage.getItem("final-vector.weather")); store.edld.at -= 600_000; localStorage.setItem("final-vector.weather", JSON.stringify(store)); }); changes = { wind_direction_10: 80 }; await menu("edld", "", false); assert.equal(await page.$eval(".live-weather button", (el) => el.disabled), false); await click(".live-weather button"); await page.waitForFunction(() => /Piste 08/.test(document.querySelector(".scenario-summary").textContent)); assert.equal(asked.length, 2); changes = {}; console.log("✓ Danach lässt sich neu laden, und die Piste dreht mit dem Wind");
  await page.evaluate(() => [...document.querySelectorAll(".start-modal .primary")].at(-1).click()); await page.waitForSelector(".topbar"); assert.match(await text(".weather-credit"), /Deutscher Wetterdienst.*\d\d:\d\d/); assert.match(await text(".weather"), /80° \/ 10G17kt/); await page.screenshot({ path: ".tmp/weather-shift.png" });
  await page.evaluate(() => [...document.querySelectorAll(".topbar button")].find((el) => el.textContent.startsWith("4×")).click()); await page.waitForFunction(() => Object.keys(JSON.parse(localStorage.getItem("final-vector.saves.v1") ?? "{}")).length > 0, { timeout: 30_000 }); answer = "broken"; await page.goto(`${base}/?lite=1&menu=sector`); await page.waitForSelector(".save-actions .primary"); await click(".save-actions .primary"); await page.waitForSelector(".topbar"); assert.match(await text(".weather"), /80° \/ 10G17kt/); assert.equal(asked.length, 2); console.log("✓ Im Spiel stehen Quelle und Messzeit, der Spielstand lädt ohne Netz");
  answer = "ok"; changes = { wind_direction_10: 350, wind_speed_10: 48, wind_gust_speed_10: 78 }; await menu(); await page.select("#scenario-direction", "90"); await settle(); await page.select("#scenario-weather", "live"); await waitStatus(/zu stark: 350°, 26 kt, Böen 42 kt.*15 kt Seitenwind/); assert.equal(await choice(), "own"); assert.equal(await page.$eval("#scenario-direction", (el) => el.value), "90");
  changes = { visibility: 600 }; await menu(); await page.select("#scenario-weather", "live"); await waitStatus(/nur 600 m.*1500 m/); assert.equal(await choice(), "own"); changes = { timestamp: "2026-12-01T10:00:00Z" }; await menu(); await page.select("#scenario-weather", "live"); await waitStatus(/älter als drei Stunden/); changes = {}; console.log("✓ Sturm, Nebel und alte Messung werden mit Grund abgelehnt, die Einstellung bleibt");
  answer = "broken"; const before = asked.length; await menu(); await page.select("#scenario-weather", "live"); await waitStatus(/nicht geantwortet.*Neuer Versuch ab \d\d:\d\d/); await page.select("#scenario-weather", "live"); await settle(); await waitStatus(/nicht geantwortet/); assert.equal(asked.length, before + 1); assert.equal(await choice(), "own");
  answer = "silent"; await menu(); const since = Date.now(); await page.select("#scenario-weather", "live"); await waitStatus(/wird geladen/); await waitStatus(/nicht geantwortet/, 12_000); assert(Date.now() - since < 11_500); assert.equal(await choice(), "own"); console.log("✓ Ausfall und Schweigen: Meldung nach höchstens 10 Sekunden, kein Dauerfragen");
  answer = "ok"; await menu("k1t7", "&lang=en"); await page.select("#scenario-weather", "live"); await page.waitForSelector(".live-weather"); assert.match(await text(".live-weather"), /San Antonio.*330°, 6 kt.*no clouds.*US National Weather Service/); assert.match(asked.at(-1), /KSAT/);
  await click('[data-airport="edld"]'); await page.waitForSelector("#scenario-wind"); assert.equal(await choice(), "own"); await page.setViewport({ width: 390, height: 844 }); await page.select("#scenario-weather", "live"); await page.waitForSelector(".live-weather"); assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await page.screenshot({ path: ".tmp/weather-phone.png" });
  await page.goto(`${base}/?menu=classic&lite=1&lang=de`); await page.waitForSelector(".card"); await page.evaluate(() => [...document.querySelectorAll(".card")].at(-1).click()); await page.waitForSelector("#scenario-weather"); assert(await page.$eval('#scenario-weather option[value="live"]', (el) => el.disabled)); console.log("✓ Texas über den US-Wetterdienst, Handy ohne Querlauf, Klassik ohne echtes Wetter");
  assert.deepEqual(errors, []); console.log("\nBrowsertest aktuelles Wetter bestanden");
} finally { await browser.close(); }
