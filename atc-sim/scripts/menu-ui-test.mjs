import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import puppeteer from "puppeteer-core";
import { testBase as base } from "./test-base.mjs";
import { mapReply } from "./test-map.mjs";

const executablePath = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find((file) => file && existsSync(file));
const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--enable-unsafe-swiftshader", "--disable-gpu"], defaultViewport: { width: 1280, height: 720 } });
const page = await browser.newPage(), errors = [];
page.on("pageerror", (error) => errors.push(error.message)); page.on("console", (message) => { if (message.type() === "error" && !/Failed to load resource/.test(message.text())) errors.push(message.text()); });
/** The real map server is never asked: tests must not cost volunteers' computing time. */
let asked = [], server = "ok"; await page.setRequestInterception(true);
page.on("request", (request) => {
  if (!/overpass/.test(request.url())) return void request.continue();
  asked.push({ url: request.url(), body: request.postData() }); const headers = { "access-control-allow-origin": "*" };
  void request.respond(server === "ok" ? { status: 200, contentType: "application/json", headers, body: JSON.stringify(mapReply()) } : { status: 429, headers, body: "busy" });
});
mkdirSync(".tmp", { recursive: true });
const wait = (selector, options) => page.waitForSelector(selector, options), text = (selector) => page.$eval(selector, (el) => el.textContent), sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const clickText = async (selector, label) => { for (const element of await page.$$(selector)) if ((await element.evaluate((el) => el.textContent)).includes(label)) { await element.click(); return; } throw new Error(`Nicht gefunden: ${label}`); };
const noOverflow = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll(".main-menu,.modal,.main-overlay")].every((el) => el.scrollWidth <= el.clientWidth + 1));
const options = (selector) => page.$$eval(`${selector} option`, (items) => items.filter((item) => !item.disabled).map((item) => item.value));
const watch = () => page.evaluate(async () => { const { Scene3D } = await import("/src/views/scene3d.ts"), update = Scene3D.prototype.update; if (!Scene3D.watched) { Scene3D.watched = true; Scene3D.prototype.update = function (...args) { window.scene = this; return update.apply(this, args); }; } });

try {
  await page.goto(base); await wait(".splash"); const shown = Date.now(); assert.equal(await page.$(".main-menu"), null);
  const calls = await page.$$eval(".callsign", (items) => items.map((item) => item.textContent)); assert.equal(new Set(calls).size, 5); assert(calls.every((call) => /^(AUR|VLT|NRD|SKY|KST)\d+$/.test(call)), calls.join());
  assert(!/EDDL|BAW|KLM|EZY|DLH|AFR/.test(await text(".backdrop"))); await sleep(600); await page.screenshot({ path: ".tmp/splash.png" });
  await wait(".main-menu", { timeout: 6000 }); const lasted = Date.now() - shown; assert(lasted > 2000 && lasted < 5000, `${lasted} ms`);
  await page.reload(); await wait(".splash"); await page.keyboard.press("Space"); await wait(".main-menu", { timeout: 1000 }); await page.reload(); await wait(".splash"); await page.click(".splash"); await wait(".main-menu", { timeout: 1000 });
  console.log("✓ Splashscreen: etwa drei Sekunden, Taste oder Klick überspringt, nur Rufzeichen aus dem Spiel");

  assert.deepEqual(await page.$$eval(".main-entry b", (items) => items.map((item) => item.textContent)), ["Karriere", "Offener Sektor", "Kestrel Klassik", "Optionen", "Credits"]);
  assert.equal(await page.$eval(".entry-career", (el) => el.disabled), true); assert.match(await text(".entry-career"), /späteren Version/); assert.match(await text(".credits"), /CAMASS.*starlake4G.*MIT/); await sleep(500); await page.screenshot({ path: ".tmp/main-menu.png" });
  const { version } = JSON.parse(readFileSync("package.json", "utf8")), cards = await page.$$eval(".news-card", (items) => items.map((item) => item.textContent)); assert.equal(cards.length, 3);
  assert.match(cards[0], /Als Nächstes geplant.*Ein Plan, kein Termin/); assert.match(cards[1], new RegExp(`Neu in v${version.replaceAll(".", "\\.")}`)); assert.match(cards[2], /Bekannte Fehler.*Fehler melden.*Alle Meldungen/);
  assert.deepEqual(await page.$$eval(".news-known a", (links) => links.map((link) => link.href)), ["https://github.com/RamonaTigier/atc-sim/issues/new", "https://github.com/RamonaTigier/atc-sim/issues"]); assert(await page.$$eval(".news a", (links) => links.every((link) => link.target === "_blank" && /noreferrer/.test(link.rel))));
  console.log("✓ Drei Boxen: Vorschau, Neuigkeiten dieser Version, bekannte Fehler mit Verweis zum Melden");
  await page.click(".entry-credits"); await wait(".credits-modal"); assert.match(await text(".credits-modal"), /CAMASS.*starlake4G.*OpenStreetMap.*ODbL 1\.0.*Overpass API.*Deutscher Wetterdienst.*CC BY 4\.0.*Bright Sky.*National Weather Service.*three\.js.*MIT.*React/s); assert(await page.$$eval(".credits-modal a", (links) => links.length > 14 && links.every((link) => /^https:/.test(link.href) && link.target === "_blank" && /noreferrer/.test(link.rel)))); assert(await noOverflow());
  await sleep(300); await page.screenshot({ path: ".tmp/credits.png" }); await page.setViewport({ width: 390, height: 844 }); await sleep(200); assert(await noOverflow()); await page.screenshot({ path: ".tmp/credits-phone.png" }); await page.setViewport({ width: 1280, height: 720 }); await page.keyboard.press("Escape"); await wait(".main-menu"); await page.goto(`${base}/?menu=credits`); await wait(".credits-modal"); await page.click(".credits-modal .primary"); await wait(".main-menu"); await page.goto(base); await wait(".splash"); await page.click(".splash"); await wait(".main-menu");
  console.log("✓ Credits: Mitwirkende, Dienste und Lizenzen mit Verweisen");
  await page.click(".entry-classic"); assert.equal((await page.$$(".card")).length, 11); assert.equal(await page.$(".airport-picker"), null); await page.keyboard.press("Escape"); await wait(".main-menu");
  await page.click(".entry-sector"); assert.equal((await page.$$(".card")).length, 12); assert.match(await text(".airport-picker .on"), /K1T7/); await page.click("[data-airport=edld]"); assert.equal((await page.$$(".card")).length, 12); assert(!/Drei Ströme/.test(await text(".cards")));
  for (const id of ["edle", "edgs", "edln", "edlv"]) { await page.click(`[data-airport=${id}]`); assert.equal((await page.$$(".card")).length, 12, id); }
  // The frame of the chosen airfield is complete on every side, also in the last column.
  for (const width of [1280, 1440, 1920, 1024]) { await page.setViewport({ width, height: 900 }); await sleep(80); assert(await page.evaluate(() => { const list = document.querySelector(".airport-picker"), frame = list.getBoundingClientRect(), right = frame.left + list.clientWidth; return list.scrollWidth <= list.clientWidth && [...list.children].every((el) => { const box = el.getBoundingClientRect(); return box.left >= frame.left + .5 && box.right <= right - .5; }); }), `Flugplatzknöpfe ${width}: rechter Rand abgeschnitten`); }
  await page.setViewport({ width: 1280, height: 720 });
  // The filter by result
  await page.evaluate(() => { const grades = { "essen-morning": "S", "essen-break": "A", "essen-evening": "B", "essen-early": "C" }; localStorage.setItem("final-vector.records.v2", JSON.stringify(Object.fromEntries(Object.entries(grades).map(([id, grade]) => [`${id}:standard`, { grade, points: 1, movements: 1, violations: 0 }])))); });
  await page.goto(`${base}/?menu=sector`); await wait(".cards"); await page.click("[data-airport=edle]"); const left = {}; for (const id of ["all", "noS", "noA", "noB", "unplayed"]) { await page.select("#shift-filter", id); await sleep(60); left[id] = [(await page.$$(".card")).length - 2, await text(".shift-filter [role=status]")]; }
  assert.deepEqual(left, { all: [10, "10 von 10"], noS: [9, "9 von 10"], noA: [8, "8 von 10"], noB: [7, "7 von 10"], unplayed: [6, "6 von 10"] }); assert(await page.$eval(".card.sel", (el) => !/Unter dem Deckel/.test(el.textContent)), "gewählt ist eine sichtbare Schicht"); await page.screenshot({ path: ".tmp/shift-filter.png" });
  await page.reload(); await wait(".cards"); assert.equal(await page.$eval("#shift-filter", (el) => el.value), "unplayed", "Filter bleibt gemerkt"); await page.select("#shift-filter", "all"); await page.evaluate(() => localStorage.removeItem("final-vector.records.v2")); await page.goto(base); await page.keyboard.press("Space"); await wait(".entry-sector"); await page.click(".entry-sector"); await wait(".cards"); console.log("✓ Offener Sektor: Filter nach Ergebnis, Knöpfe der Flugplätze ganz im Bild");
  await page.click(".menu-back"); await wait(".main-menu");
  console.log("✓ Hauptmenü: Karriere gesperrt, Kestrel Klassik, alle sechs echten Flugplätze, zurück mit Knopf und Escape");

  await page.click(".entry-classic"); await clickText(".card", "Eigenes Szenario"); await wait(".scenario-builder");
  await page.select("#scenario-direction", "90"); assert.deepEqual(await options("#scenario-wind"), ["3", "8"]); assert.match(await text(".scenario-builder"), /zu viel/); await page.select("#scenario-sight", "fog"); await page.select("#scenario-time", "1260"); await page.select("#scenario-traffic", "high");
  assert.match(await text(".scenario-summary"), /12 Flüge · Piste 27/); await page.screenshot({ path: ".tmp/scenario.png" });
  await page.click(".menu-back"); await page.click(".entry-sector"); await page.click("[data-airport=edld]"); await clickText(".card", "Eigenes Szenario"); assert.equal(await page.$eval("#scenario-sight", (el) => el.value), "clearing"); assert(!(await options("#scenario-sight")).includes("fog")); assert.equal(await page.$eval("#scenario-time", (el) => el.value), "1230"); assert.match(await text(".scenario-builder"), /08:00 bis 20:30/);
  assert.match(await text(".scenario-summary"), /Piste 08/); await page.click(".menu-back"); await page.click(".entry-classic"); await clickText(".card", "Eigenes Szenario"); await page.select("#scenario-time", "1260"); await page.select("#scenario-sight", "haze"); await page.select("#scenario-direction", "270"); await page.reload(); await page.keyboard.press("Space"); await wait(".entry-classic"); await page.click(".entry-classic"); await clickText(".card", "Eigenes Szenario");
  assert.deepEqual(await page.$$eval(".scenario-fields select", (items) => items.map((item) => item.value)), ["1260", "high", "own", "270", "8", "haze"]);
  for (const [width, height] of [[1280, 720], [1024, 768], [390, 844]]) { await page.setViewport({ width, height }); await sleep(100); assert(await noOverflow(), `Szenario ${width}`); await page.screenshot({ path: `.tmp/scenario-${width}.png` }); }
  await page.setViewport({ width: 1280, height: 720 }); console.log("✓ Eigenes Szenario: nur spielbare Mischungen, bleibt gespeichert, passt in drei Größen");

  await page.click(".start-modal > .primary"); await wait(".topbar"); assert.match(await text(".clock"), /21:0/); assert.match(await text(".scene-caption"), /Eigenes Szenario/);
  await page.keyboard.press("n"); await wait(".recommended-command"); await page.keyboard.press("e"); await page.keyboard.press("4"); await sleep(1500);
  await page.click(".options-button"); await wait(".options-modal"); assert.match(await text(".options-head"), /angehalten/); const stopped = await text(".clock"); await sleep(1200); assert.equal(await text(".clock"), stopped);
  await clickText(".option-graphics button", "Einfach"); assert.equal(await page.evaluate(() => localStorage.getItem("final-vector.quality")), "low"); await clickText(".option-safety button", "An"); assert.match(await text(".safety-toggle"), /an/); await clickText(".language-picker button", "English"); assert.match(await text(".option-map"), /Woods, water/); await clickText(".language-picker button", "Deutsch");
  assert.equal((await page.$$(".stage canvas")).length, 1); await page.screenshot({ path: ".tmp/options-playing.png" }); await page.keyboard.press("Escape"); assert.equal(await page.$(".options-modal"), null); await sleep(1500); assert.notEqual(await text(".clock"), ""); assert.equal(await page.$(".pause-banner"), null, "Danach läuft die Schicht weiter");
  await page.click(".exit-button"); await wait(".save-actions"); await page.click(".menu-back"); assert.match(await text(".entry-resume"), /Eigenes Szenario · 21:0/);
  await page.reload(); await page.keyboard.press("Space"); await wait(".entry-resume"); await page.click(".entry-resume"); await wait(".topbar"); assert.match(await text(".pause-banner"), /Spielstand geladen/); await page.click(".exit-button"); await wait(".save-actions"); assert.match(await text(".card.sel"), /Eigenes Szenario/);
  console.log("✓ Optionen im Spiel halten die Schicht an und wirken sofort, Weiterspielen steht im Hauptmenü");
  assert.equal(asked.length, 0, "Der erfundene Flughafen braucht keine Karte");

  const visit = async () => { await page.goto(`${base}/?level=heide-weekend&mode=standard&paused=1`); await wait(".topbar"); await watch(); await page.waitForFunction(() => window.scene); };
  const around = () => page.evaluate(() => window.scene.scene.getObjectsByProperty("name", "surroundings").length);
  server = "busy"; await visit(); await page.waitForFunction(() => /ließ sich nicht laden/.test(document.querySelector(".toast")?.textContent ?? "")); assert.equal(asked.length, 2); assert.notEqual(asked[0].url, asked[1].url); assert.equal(await around(), 0);
  await visit(); await sleep(800); assert.equal(asked.length, 2, "Nach einem Fehlschlag hat der Server Ruhe"); await page.click(".options-button"); await wait("[data-map=edld]"); assert.match(await text("[data-map=edld]"), /frühestens nach zwei Minuten/); assert.equal(await page.$eval("[data-map=edld] button", (el) => el.disabled), true);
  console.log("✓ Kartenserver nicht erreichbar: Platz bleibt spielbar, kein Dauerfragen");

  server = "ok"; await page.evaluate(() => localStorage.removeItem("final-vector.surroundings.failed")); await visit(); await page.waitForFunction(() => window.scene.surroundings, { timeout: 20000 }); assert.equal(asked.length, 3); assert.equal(await around(), 1);
  assert(!/Muster|Beispiel|GmbH/.test(await page.evaluate(async () => { const { storedSurroundings } = await import("/src/ui/surroundings.ts"); return JSON.stringify(await storedSurroundings("edld")); })));
  await visit(); await page.waitForFunction(() => window.scene.surroundings, { timeout: 20000 }); assert.equal(asked.length, 3, "Beim zweiten Mal kommt alles aus dem Speicher");
  await page.click(".options-button"); await page.waitForFunction(() => /Häuser · .*MB · Kartenstand 28\.12\.2026/.test(document.querySelector("[data-map=edld]")?.textContent ?? "")); assert.equal(await page.$eval(".option-map .map-credit a", (el) => el.href), "https://www.openstreetmap.org/copyright");
  await clickText("[data-map=edld] button", "Neu laden"); await sleep(500); await page.waitForFunction(() => !document.querySelector("[data-map=edld] button").disabled); assert.equal(asked.length, 4); await clickText("[data-map=edld] button", "Löschen"); await page.waitForFunction(() => !window.scene.surroundings); assert.match(await text("[data-map=edld]"), /Noch nicht geladen/); assert.equal(await around(), 0);
  await visit(); await sleep(800); assert.equal(asked.length, 4, "Gelöscht bleibt gelöscht");
  await page.evaluate(() => { localStorage.removeItem("final-vector.surroundings.failed"); localStorage.setItem("final-vector.surroundings", "off"); }); await visit(); await sleep(800); assert.equal(asked.length, 4, "Abgeschaltet heißt abgeschaltet");
  console.log("✓ Umgebung: einmal laden, speichern, neu laden, löschen, abschalten; keine Namen im Speicher");

  await page.evaluate(() => localStorage.setItem("final-vector.window.v1.radar", '{"x":20,"y":60,"width":300,"height":300}')); await page.goto(`${base}/?menu=options`); await wait(".options-modal"); await clickText(".option-reset button", "Fenster"); await clickText(".option-reset button", "Bestwerte"); assert.match(await text(".option-reset"), /Wirklich/); await clickText(".option-reset button", "Wirklich");
  assert.deepEqual(await page.evaluate(() => [localStorage.getItem("final-vector.window.v1.radar"), localStorage.getItem("final-vector.records.v2")]), [null, "{}"]);
  await page.setViewport({ width: 390, height: 844 }); for (const menu of ["options", "main", "sector", "tutorials"]) { await page.goto(`${base}/?menu=${menu}`); await wait(menu === "main" ? ".main-menu" : ".modal"); assert(await noOverflow(), menu); await sleep(300); await page.screenshot({ path: `.tmp/menu-${menu}-390.png` }); }
  await page.goto(`${base}/?level=heide-weekend&lite=1&paused=1`); await wait(".options-button"); assert(await page.$eval(".options-button", (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.right <= innerWidth; }));
  for (const [width, height] of [[1280, 720], [1024, 768]]) { await page.setViewport({ width, height }); await sleep(150); assert(await page.$eval(".topbar", (el) => el.scrollWidth <= el.clientWidth + 1), `Kopfzeile ${width}`); }
  console.log("✓ Zurücksetzen, Handy ohne Querlauf, Optionen in der Kopfzeile erreichbar"); assert.deepEqual(errors, [], "Browserfehler");
} finally { await browser.close(); }
