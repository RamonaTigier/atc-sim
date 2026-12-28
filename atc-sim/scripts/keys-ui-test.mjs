import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
import puppeteer from "puppeteer-core";
import { testBase as base } from "./test-base.mjs";

const executablePath = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find((file) => file && existsSync(file));
const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--enable-unsafe-swiftshader", "--disable-gpu"], defaultViewport: { width: 1280, height: 860 } });
const page = await browser.newPage(), errors = []; mkdirSync(".tmp", { recursive: true });
page.on("pageerror", (error) => errors.push(error.message)); page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
const wait = (selector) => page.waitForSelector(selector, { timeout: 25000 }), text = (selector) => page.$eval(selector, (el) => el.textContent), sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const click = async (selector, label) => { for (const el of await page.$$(selector)) if ((await el.evaluate((e) => e.textContent)).includes(label)) { await el.click(); return; } throw new Error(`Nicht gefunden: ${label}`); };
const keyOf = (action) => text(`[data-action=${action}] kbd`), view = () => page.$eval(".camera-controls .on", (el) => el.textContent), stored = () => page.evaluate(() => localStorage.getItem("final-vector.keys"));
const cap = (code) => page.$eval(`[data-code=${code}] b`, (el) => el.textContent), fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll(".modal,.keyboard-picture")].every((el) => el.scrollWidth <= el.clientWidth + 1));

try {
  await page.goto(`${base}/?level=morning-rush&fast=300&mode=standard&lite=1&paused=1&view=tower`); await wait(".topbar"); await sleep(500);
  for (const [key, name] of [["s", "Verfolgen"], ["d", "Von oben"], ["f", "Überblick"], ["a", "Turm"]]) { await page.keyboard.press(key); assert.equal(await view(), name); }
  for (const key of ["F1", "F2", "F4"]) { assert.equal(await page.evaluate((key) => document.body.dispatchEvent(new KeyboardEvent("keydown", { key, code: key, cancelable: true, bubbles: true })), key), true, `${key} gehört dem Browser`); assert.equal(await view(), "Turm"); }
  await page.keyboard.press("h"); await wait(".help-modal"); assert.match(await text(".help-modal"), /N wählt die nächste aus, E erteilt/); assert.match(await text(".help-modal"), /S folgt dem gewählten Flug/); await page.keyboard.press("Escape"); assert.equal(await page.$(".help-modal"), null);
  await page.keyboard.press("n"); await wait(".recommended-command kbd"); assert.equal(await text(".recommended-command kbd"), "E"); console.log("✓ Ansichten auf A S D F, F-Tasten bleiben beim Browser");

  await page.click(".options-button"); await wait(".open-keyboard"); assert.match(await text(".option-keyboard"), /Standardbelegung/); await page.click(".open-keyboard"); await wait(".keyboard-modal");
  await click(".layout-picker button", "QWERTZ"); assert.equal(await cap("KeyY"), "Z"); assert.equal(await cap("Semicolon"), "Ö"); await page.screenshot({ path: ".tmp/keys-qwertz.png" }); assert(await fits());
  await click(".layout-picker button", "AZERTY"); assert.equal(await cap("KeyQ"), "A"); assert.equal(await keyOf("viewTower"), "Q"); assert.equal(await keyOf("viewFollow"), "S"); await page.screenshot({ path: ".tmp/keys-azerty.png" });
  await click(".layout-picker button", "QWERTY"); assert.equal(await cap("KeyY"), "Y"); assert.equal(await keyOf("viewTower"), "A"); await click(".layout-picker button", "QWERTZ"); console.log("✓ Umschalten ändert nur die Beschriftung");

  await page.click("[data-action=clearance]"); assert.match(await text(".keyboard-note"), /Neue Taste für „Freigabe erteilen“/); await page.screenshot({ path: ".tmp/keys-waiting.png" });
  await page.keyboard.press("F5"); assert.match(await text(".keyboard-note"), /reserviert/); assert(await page.$(".keyboard-modal"), "F5 lädt hier nicht neu"); await page.keyboard.press("Enter"); assert.match(await text(".keyboard-note"), /nicht belegen/);
  await page.keyboard.down("Control"); await page.keyboard.press("r"); await page.keyboard.up("Control"); assert.match(await text(".keyboard-note"), /Kombinationen/); assert.equal(await keyOf("clearance"), "…");
  await page.keyboard.press("y"); assert.equal(await keyOf("clearance"), "Z"); assert.match(await text(".keyboard-note"), /„Freigabe erteilen“ liegt jetzt auf Z/);
  await page.click("[data-code=KeyN]"); await page.keyboard.press("y"); assert.equal(await keyOf("nextRequest"), "Z"); assert.equal(await keyOf("clearance"), "N"); assert.match(await text(".keyboard-note"), /Getauscht/);
  await page.click("[data-action=pause]"); await page.keyboard.press("Escape"); assert(await page.$(".keyboard-modal")); assert.equal(await keyOf("pause"), "Leertaste"); await page.click("[data-action=viewTop]"); await page.keyboard.press("Space"); assert.equal(await keyOf("viewTop"), "Leertaste"); assert.equal(await keyOf("pause"), "D");
  assert.deepEqual(JSON.parse(await stored()), { layout: "qwertz", keys: { clearance: "KeyN", nextRequest: "KeyY", pause: "KeyD", viewTop: "Space" } }); console.log("✓ Ändern, Tauschen, Abbrechen, gesperrte Tasten");

  await page.keyboard.press("Escape"); await wait(".open-keyboard"); assert.match(await text(".option-keyboard"), /QWERTZ · eigene Belegung/); await page.keyboard.press("Escape"); assert.equal(await page.$(".options-modal"), null);
  assert.equal(await text(".recommended-command kbd"), "N"); assert.equal(await text(".dispatch-summary kbd"), "Z"); await page.evaluate(() => document.activeElement?.blur()); await page.keyboard.press("Space"); assert.equal(await view(), "Von oben"); await page.keyboard.press("e"); assert.equal(await page.$(".clearance-progress"), null); await page.keyboard.press("n"); await wait(".clearance-progress");
  assert(await page.$(".pause-banner")); await page.keyboard.press("d"); assert.equal(await page.$(".pause-banner"), null); await page.reload(); await wait(".topbar"); await page.keyboard.press("y"); await wait(".recommended-command kbd"); assert.equal(await text(".recommended-command kbd"), "N"); console.log("✓ Neue Tasten wirken sofort, stehen in den Hinweisen und bleiben nach dem Neuladen");

  await page.goto(`${base}/?menu=options`); await wait(".open-keyboard"); await page.click(".open-keyboard"); await wait(".keyboard-modal"); await click(".keyboard-foot button", "Standardbelegung"); assert.equal(await keyOf("clearance"), "E"); assert.deepEqual(JSON.parse(await stored()), { layout: "qwertz", keys: {} });
  for (const [width, height] of [[1024, 768], [800, 700], [390, 844]]) { await page.setViewport({ width, height }); await sleep(150); assert(await fits(), String(width)); await page.screenshot({ path: `.tmp/keys-${width}.png` }); }
  await click(".keyboard-modal .options-head button", "Zurück"); await wait(".open-keyboard"); await page.goto(`${base}/?menu=sector`); await wait(".menu-keys"); assert.equal(await text(".menu-keys"), "E Freigabe · N nächste Anfrage · Leertaste Pause · 1 / 2 / 4 Tempo · A S D F Ansicht");
  await page.goto(`${base}/?menu=options&lang=en`); await wait(".open-keyboard"); await page.click(".open-keyboard"); assert.match(await text(".keyboard-modal"), /Keyboard shortcuts.*Issue clearance/); console.log("✓ Zurücksetzen, drei Größen, Hauptmenü, Englisch");
  assert.deepEqual(errors, [], "Browserfehler");
} finally { await browser.close(); }
