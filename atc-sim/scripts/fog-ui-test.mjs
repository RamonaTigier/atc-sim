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
const open = async (query) => {
  await page.goto(`${base}/?mode=standard&lite=1&${query}`); await page.waitForSelector(".topbar");
  await page.evaluate(async () => { const { Scene3D } = await import("/src/views/scene3d.ts"), update = Scene3D.prototype.update; if (!Scene3D.watched) { Scene3D.watched = true; Scene3D.prototype.update = function (...args) { window.scene = this; return update.apply(this, args); }; } });
  await page.waitForFunction(() => window.scene); await settle();
};
const text = (selector) => page.$eval(selector, (el) => el.textContent);
const pick = async (callsign) => { await page.evaluate((cs) => [...document.querySelectorAll(".row")].find((row) => row.textContent.includes(cs)).click(), callsign); await page.waitForSelector(".strip-cmds"); };
const score = () => page.evaluate(() => ({ ...window.scene.world.score }));
const shoot = (name) => page.screenshot({ path: `.tmp/fog-${name}.png` });
try {
  await open("level=fog-bank&fast=60&bot=1&paused=1"); assert.match(await text(".sight-status"), /Sicht 2600 Meter ↘.*Mäßige Sicht.*1,0 km.*3 NM/); await shoot("reduced");
  await open("level=fog-bank&fast=560&bot=1&view=tower&paused=1"); assert.match(await text(".sight-status.low"), /Nebelbetrieb.*2,0 km.*4 NM.*besser ab 07:0\d/); await shoot("tower"); await page.keyboard.press("F4"); await settle(); await shoot("overview");
  console.log("✓ Kestrel: Sicht, Regeln und Vorhersage stehen über der Ansicht");
  await open("level=fog-bank&fast=545&bot=0&paused=1"); await pick("KST355"); assert.match(await text(".recommended-command"), /Warteschleife/); assert.match(await text(".guidance"), /dieser Typ braucht 1000 m zum Landen, voraussichtlich ab 07:0\d Uhr/); await shoot("hold");
  await page.evaluate(() => { const { world } = window.scene; for (let i = 0; i < 20000 && !world.alerts.some((alert) => /Jets können landen/.test(alert.text)); i++) world.step(); }); await settle(); assert(await page.evaluate(() => /Sicht wieder über 600 m, Jets können landen/.test(document.querySelector("#root").textContent))); console.log("✓ Unter der Mindestsicht empfiehlt das Spiel die Warteschleife und meldet die Besserung");
  await open("level=heide-fog&fast=15&bot=0"); await page.keyboard.press("n"); await page.waitForSelector(".strip-cmds kbd"); assert.equal(await page.$(".recommended-command"), null); assert.match(await text(".guidance"), /Sicht 700 m.*braucht der Pilot 1500 m.*ab 09:2\d Uhr reicht die Sicht.*15 Minuten/); assert.match(await text(".sight-status"), /Kein Sichtflug/); await shoot("field"); await page.keyboard.press("k"); await page.waitForSelector(".clearance-progress"); await page.keyboard.press("4");
  await page.waitForFunction(() => window.scene.world.score.diverted === 1, { timeout: 30000 }); assert.equal((await score()).ruleErrors, 0); console.log("✓ Schwarze Heide: Vorhersage lesen und Ausweichplatz empfehlen");
  await open("level=heide-fog&fast=620&bot=1&paused=1"); assert.match(await text("#root"), /Wartet auf bessere Sicht/); await shoot("waiting");
  await open("level=heide-gliders&fast=60&paused=1"); assert.equal(await page.$(".sight-status"), null); console.log("✓ Bei klarer Sicht bleibt die Anzeige weg");
  await page.setViewport({ width: 390, height: 844 }); await open("level=fog-bank&fast=560&bot=1&paused=1"); assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await shoot("phone");
  await page.setViewport({ width: 1280, height: 720 }); await open("level=fog-bank&lang=en&fast=560&bot=1&paused=1"); assert.match(await text(".sight-status"), /Visibility \d+ metres.*Fog operations/); console.log("✓ Handy ohne Querlauf, englische Texte");
  assert.deepEqual(errors, []); console.log("\nBrowsertest schlechte Sicht bestanden");
} finally { await browser.close(); }
