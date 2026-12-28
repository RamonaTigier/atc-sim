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
const shoot = (name) => page.screenshot({ path: `.tmp/everyday-${name}.png` });
/** Puts the camera anywhere for a close look, without the game moving it back. */
const lookAt = async (from, to) => { await page.keyboard.press("F4"); await settle(); await page.evaluate((from, to) => { const view = window.scene; view.setView("overview"); view.camera.position.set(...from); view.controls.target.set(...to); view.controls.minDistance = 1; view.controls.update(); }, from, to); await settle(); };
try {
  await open("level=heide-morning&fast=20&bot=0"); await page.waitForFunction(() => /1 offene Anfrage/.test(document.querySelector(".dispatch-summary").textContent), { timeout: 30000 });
  assert.match(await text(".next-decision"), /Landung erlauben\?/); await page.keyboard.press("n"); await page.waitForSelector(".strip-cmds kbd"); assert.equal(await page.$(".recommended-command"), null, "Das Spiel verrät die Antwort nicht");
  const rule = await text(".guidance"); assert.match(rule, /Es ist 07:4\d Uhr/); assert.match(rule, /08:00–20:30.*Voranmeldung.*Angemeldet: D-EHXQ/); await shoot("permission"); await page.keyboard.press("j"); await page.waitForSelector(".clearance-progress"); await page.keyboard.press("4");
  await page.waitForFunction(() => window.scene.world.score.requests === 1, { timeout: 30000 }); assert.equal((await score()).ruleErrors, 0); console.log("✓ Voranmeldung: Regeln stehen beim Flug, J erlaubt, keine Lösung vorgegeben");

  await open("level=heide-morning&fast=150&bot=0"); await pick("D-EXTQ"); await page.waitForFunction(() => /Landung ablehnen/.test(document.querySelector(".strip-cmds").textContent)); await page.keyboard.press("k"); await page.waitForSelector(".clearance-progress"); await page.keyboard.press("4"); await page.waitForFunction(() => window.scene.world.score.diverted === 1, { timeout: 30000 }); assert.equal((await score()).ruleErrors, 0); assert.match(await text(".strip"), /Dreht ab.*Ausweichplatz/);
  console.log("✓ Ablehnen mit K");

  await open("level=heide-noon&fast=370&bot=1&paused=1"); const lift = await page.evaluate(() => window.scene.world.visitors.list.map((ac) => [ac.callsign, ac.visitor.stage])); assert(lift.length > 0, JSON.stringify(lift));
  await page.evaluate(() => { const { world } = window.scene; const heli = world.visitors.list[0]; for (let i = 0; i < 6000 && !(heli.visitor.stage === "approach" && Math.hypot(heli.pos.x + 254, heli.pos.y + 112) < 25); i++) world.step(); }); await settle(); await pick("D-HXQA");
  await lookAt([-225, 14, 150], [-254, 7, 118]); await shoot("helicopter"); assert(await page.evaluate(() => !!window.scene.scene.getObjectByName("heliport"))); await page.keyboard.press("F1"); await settle(); await shoot("helicopter-tower"); await page.keyboard.press("F4"); await settle(); await shoot("overview");
  console.log("✓ Hubschrauber landet auf der eigenen Stelle");

  await open("level=heide-noon&fast=500&bot=1&view=tower&paused=1"); await page.evaluate(() => { const { world } = window.scene; for (let i = 0; i < 9000 && !world.visitors.list.some((ac) => ac.visitor.wants === "drop"); i++) world.step(); }); await settle(); await pick("D-EXJP"); assert.match(await text(".guidance"), /ruhen alle Starts etwa \d Minuten/); assert.deepEqual(await page.$$eval(".strip-cmds kbd", (all) => all.map((item) => item.textContent)), ["J", "K"]); await shoot("drop-question"); await page.keyboard.press("j");
  await page.evaluate(() => { const { world } = window.scene; const low = () => { const all = world.visitors.jumpers(world.time); return all.filter((item) => item.open).length === 6 && all[0].heightM < 130; }; for (let i = 0; i < 9000 && !low(); i++) world.step(); }); await settle(); assert.match(await text(".warning-light"), /keine Starts/); assert.equal(await page.evaluate(() => window.scene.scene.getObjectsByProperty("name", "jumper").filter((item) => item.visible).length), 6);
  await lookAt([150, 60, -200], [350, 110, -395]); await shoot("jumpers"); console.log("✓ Fallschirmspringer: Entscheidung mit J oder K, Schirme im Bild, Startverbot angezeigt");

  await open("level=heide-night&fast=560&bot=1&view=tower&paused=1"); await shoot("night-tower"); await page.keyboard.press("F4"); await settle(); await shoot("night-overview"); await page.evaluate(() => { const { world } = window.scene, heli = () => world.visitors.list[0]; for (let i = 0; i < 6000 && heli()?.visitor.stage !== "approach"; i++) world.step(); }); await lookAt([-215, 16, 160], [-254, 10, 118]); await shoot("night-helipad"); console.log("✓ Nachtflug");

  await page.setViewport({ width: 390, height: 844 }); await open("level=heide-morning&fast=20&bot=0&paused=1"); await page.keyboard.press("n"); await settle(); assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await shoot("phone");
  await page.setViewport({ width: 1280, height: 720 }); await open("level=heide-morning&lang=en&fast=20&bot=0&paused=1"); await page.keyboard.press("n"); await page.waitForSelector(".guidance"); assert.match(await text(".guidance"), /Regular hours 08:00–20:30.*Registered: D-EHXQ/); console.log("✓ Handy ohne Querlauf, englische Texte");
  assert.deepEqual(errors, []); console.log("\nBrowsertest Alltag am Platz bestanden");
} finally { await browser.close(); }
