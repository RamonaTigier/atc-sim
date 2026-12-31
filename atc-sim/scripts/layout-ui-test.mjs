import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
import puppeteer from "puppeteer-core";
import { overlaps } from "./overlap.mjs";
import { testBase as base } from "./test-base.mjs";

/** Acceptance: texts and signs never overlap, in every window size, text size and choice of monitors. Also the board, the notes and the time to answer. */
const executablePath = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find((file) => file && existsSync(file));
const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--enable-unsafe-swiftshader", "--disable-gpu"] });
const page = await browser.newPage(), errors = []; page.on("pageerror", (error) => errors.push(error.message)); page.on("console", (message) => { if (message.type() === "error" && !/Failed to load resource/.test(message.text())) errors.push(message.text()); });
await page.setRequestInterception(true); page.on("request", (request) => void (/overpass/.test(request.url()) ? request.abort() : request.continue()));
mkdirSync(".tmp", { recursive: true });
const settle = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms)), wait = (selector) => page.waitForSelector(selector, { timeout: 25_000 }), shoot = (name) => page.screenshot({ path: `.tmp/layout-${name}.png` });
const open = async (query, width, height, text = 100) => {
  await page.setViewport({ width, height }); await page.goto(`${base}/?${query}&lite=1`); await wait(".flights");
  await page.evaluate((text) => { document.documentElement.dataset.text = String(text); document.documentElement.style.setProperty("--text-scale", String(text / 100)); }, text); await settle(600);
};
const press = async (key) => { await page.evaluate(() => document.activeElement?.blur()); await page.keyboard.press(key); await settle(); };

try {
  let views = 0;
  for (const level of ["morning-rush&fast=700", "heide-morning&fast=300", "heide-gliders&fast=200"]) for (const text of [100, 130, 150]) for (const [width, height] of [[1440, 900], [1280, 720], [1024, 768], [1920, 1080], [390, 844]]) {
    const phone = width < 700; if (phone && text > 100) continue;
    await open(`level=${level}&bot=1&paused=1`, width, height, text);
    // With a selection, then every choice of monitors, then without the radio
    for (const step of phone ? ["", "n"] : ["", "n", "v", "v", "v", "v", "v", "r"]) {
      if (step) await press(step); const found = await overlaps(page, phone ? { behind: ".scene-top" } : {}); views++;
      if (found.length) await shoot("failure"); assert.deepEqual(found, [], `${level} ${width}×${height}, Schrift ${text} %, nach „${step || "Start"}“`);
    }
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "nichts läuft aus dem Fenster");
  }
  console.log(`✓ Keine überlappenden Texte in ${views} Ansichten: fünf Fenstergrößen, drei Schriftgrößen, alle Monitore, mit und ohne Funk`);

  // The main menu with its three boxes, top and bottom. While scrolling, the display button may cover something for a moment.
  let menus = 0;
  for (const menu of ["main", "options"]) for (const text of [100, 130, 150]) for (const [width, height] of [[1920, 1080], [1440, 900], [1280, 720], [1024, 768], [390, 844]]) {
    await page.setViewport({ width, height }); await page.goto(`${base}/?menu=${menu}`); await wait(menu === "main" ? ".news" : ".voice-help"); if (menu === "options") await page.click(".voice-help > button");
    await page.evaluate((text) => { document.documentElement.dataset.text = String(text); document.documentElement.style.setProperty("--text-scale", String(text / 100)); }, text); await settle(500);
    for (const end of [false, true]) {
      const moved = await page.evaluate((selector, end) => { const el = document.querySelector(selector); if (end) el.scrollTop = el.scrollHeight; return el.scrollTop > 0; }, menu === "main" ? ".main-overlay" : ".options-modal", end); await settle(120);
      const found = await overlaps(page, menu === "main" ? { area: "body", behind: moved ? ".backdrop,.access-button" : ".backdrop" } : { area: ".options-modal", behind: ".options-head" }); menus++;
      if (found.length) await shoot("failure"); assert.deepEqual(found, [], `Menü ${menu} ${width}×${height}, Schrift ${text} %`);
    }
    assert(await page.evaluate(() => [...document.querySelectorAll(".news-card,.voice-guide,.main-overlay")].every((el) => el.scrollWidth <= el.clientWidth + 1) && document.documentElement.scrollWidth <= innerWidth), `Menü ${menu} ${width}, Schrift ${text} %: nichts läuft quer`);
  }
  console.log(`✓ Hauptmenü mit drei Boxen und Stimmen-Anleitung: ${menus} Ansichten ohne Überlappung`);

  await open("level=heide-morning&fast=300&bot=1&paused=1", 1440, 900);
  const place = await page.evaluate(() => { const box = (selector) => document.querySelector(selector).getBoundingClientRect(), note = box(".ppr-note"), stage = box(".stage"); return { right: stage.right - note.right, half: note.left > stage.left + stage.width / 2, top: note.top - stage.top, font: getComputedStyle(document.querySelector(".ppr-list li")).fontFamily, loaded: document.fonts.check("17px Caveat") }; });
  assert(place.half && place.right >= 0 && place.right < 40 && place.top < 160, `PPR-Liste oben rechts: ${JSON.stringify(place)}`); assert.match(place.font, /^Caveat/); assert(place.loaded);
  // Only the label's own line may touch it. All lines lie on one layer below the labels.
  assert(await page.evaluate(() => { const layer = document.querySelector(".labels .leaders"), labels = [...document.querySelectorAll(".labels .ac-label")]; return layer && labels.length > 0 && labels.every((label) => layer.compareDocumentPosition(label) & Node.DOCUMENT_POSITION_FOLLOWING) && !document.querySelector(".ac-label i.leader"); }), "Linien liegen unter den Namensschildern");
  console.log("✓ PPR-Liste steht oben rechts in Handschrift, Linien liegen unter den Namensschildern");

  // The monitors use the whole left side, the window for the chosen flight stands beside them. Without monitors it takes the full width.
  for (const [width, height] of [[1280, 720], [1920, 1080], [1024, 768]]) for (const text of [100, 150]) {
    await open("level=morning-rush&fast=700&bot=1&paused=1", width, height, text); await press("n"); const side = () => page.evaluate(() => { const box = (selector) => { const el = document.querySelector(selector); return el && getComputedStyle(el).display !== "none" ? el.getBoundingClientRect() : null; }, column = box(".workbench"), strip = box(".strip"); return { column: column && [Math.round(column.right), Math.round(innerHeight - column.bottom)], strip: [Math.round(strip.left), Math.round(innerWidth - strip.right)] }; });
    const with3 = await side(); assert(with3.column && with3.column[1] === 12 && with3.strip[0] > with3.column[0] && with3.strip[1] === 12, `${width} ${text}: ${JSON.stringify(with3)}`); for (let i = 0; i < 4; i++) await press("v"); assert.deepEqual(await side(), { column: null, strip: [12, 12] }, `${width} ${text}: ohne Monitore`); for (let i = 0; i < 1; i++) await press("v");
  }
  console.log("✓ Monitore reichen links bis unten, ohne sie nutzt der untere Bereich die ganze Breite");

  // Labels in the picture never hide behind the rows and windows above it.
  let labels = 0; for (const level of ["morning-rush&fast=900", "heide-weekend&fast=900", "niederrhein-mixed&fast=900"]) for (const view of ["tower", "overview", "top"]) { await open(`level=${level}&bot=1&paused=1&view=${view}`, 1280, 800); await press("n"); await settle(400); const hidden = await page.evaluate(() => { const covers = [...document.querySelectorAll(".scene-caption,.environment-bar,.pause-banner,.scene-notices>*,.radio,.picture-credit")].map((el) => el.getBoundingClientRect()).filter((box) => box.width), all = [...document.querySelectorAll(".ac-label")].filter((el) => getComputedStyle(el).display !== "none"); return [all.length, all.filter((el) => { const a = el.getBoundingClientRect(); return covers.some((b) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1); }).map((el) => el.textContent)]; }); labels += hidden[0]; assert.deepEqual(hidden[1], [], `${level} ${view}: Schild hinter einer Leiste`); }
  assert(labels > 5); console.log("✓ Namensschilder weichen Leisten, Funk und PPR-Liste aus");

  await open("level=peak-flow&fast=600&bot=1&paused=1", 1440, 900);
  const board = await page.evaluate(() => ({ bays: [...document.querySelectorAll(".bay")].map((el) => el.dataset.bay), fields: [...document.querySelectorAll(".flight-rows .row")].every((row) => ["cs", "ph"].every((name) => row.querySelector(`.${name}`)?.textContent)), rows: document.querySelectorAll(".flight-rows .row").length, wide: document.querySelector(".flights").getBoundingClientRect().width, across: [...document.querySelectorAll(".flights,.flight-rows,.bay-strips")].every((el) => el.scrollWidth <= el.clientWidth + 1), atis: document.querySelector(".board-atis").textContent }));
  assert.deepEqual([...board.bays].sort(), ["air", "runway", "stand", "taxi"]); assert(board.rows > 2 && board.fields && board.across && board.wide >= 330, JSON.stringify(board)); assert.match(board.atis, /\d{3}° \/ \d+.*hPa/);
  await page.type(".board-notes textarea", "vr KST101 zuerst"); assert.equal((await page.$$('[data-monitor][aria-pressed="true"]')).length, 3, "Tippen löst keine Taste aus"); await page.reload(); await wait(".board-notes textarea"); assert.equal(await page.$eval(".board-notes textarea", (el) => el.value), "vr KST101 zuerst");
  await open("level=morning-rush&bot=0&paused=1", 1440, 900); assert.equal(await page.$eval(".board-notes textarea", (el) => el.value), "", "eine andere Schicht beginnt mit leerem Feld");
  console.log("✓ Kontrollstreifen: vier Fächer, alle Felder, nichts läuft quer, Notizen bleiben für die Schicht");

  // The bar runs from right to left, changes its tone, and stands still during a pause
  await open("level=peak-flow&bot=0&fast=170&paused=1", 1440, 900); const bar = () => page.evaluate(() => { const all = [...document.querySelectorAll(".row .answer-bar[role]")]; return all.map((el) => { const i = el.querySelector("i"), outer = el.getBoundingClientRect(), inner = i.getBoundingClientRect(), style = getComputedStyle(i); return { tone: el.className.replace("answer-bar", "").trim(), share: inner.width / outer.width, left: Math.abs(inner.left - outer.left) < 1, animation: style.animationName, sec: parseFloat(style.animationDuration), value: Number(el.getAttribute("aria-valuenow")) }; }); });
  const first = await bar(); assert(first.length > 0 && first.every((item) => item.left)); await settle(1500); assert.deepEqual((await bar()).map((item) => item.share), first.map((item) => item.share), "in der Pause steht der Balken");
  const tones = new Set(first.map((item) => item.tone)); let blinking = null; await press("4"); await page.evaluate(() => { const button = [...document.querySelectorAll(".topbar button")].find((el) => el.textContent === "4×"); button.click(); if (document.querySelector(".pause-banner button")) document.querySelector(".pause-banner button").click(); });
  for (let i = 0; i < 240 && !(blinking && tones.has("soon")); i++) { await settle(300); for (const item of await bar()) { tones.add(item.tone); if (item.tone === "urgent") blinking = item; } }
  assert(tones.has("good") && tones.has("soon") && blinking, [...tones].join()); assert.equal(blinking.animation, "answer-blink"); assert(blinking.sec >= 1, "höchstens einmal je Sekunde"); await shoot("answer");
  await page.evaluate(() => { document.documentElement.dataset.motion = "reduced"; }); assert.equal(await page.evaluate(() => { const el = document.querySelector(".row .answer-bar[role]"); el.className = "answer-bar urgent"; return getComputedStyle(el.querySelector("i")).animationName; }), "none");
  console.log("✓ Antwortbalken: grün, gelb, rot blinkend, steht in der Pause, ohne Blinken bei weniger Bewegung");
  assert.deepEqual(errors, []); console.log("\nBrowsertest Aufteilung und Überlappungen bestanden");
} finally { await browser.close(); }
