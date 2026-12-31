import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
import puppeteer from "puppeteer-core";
import { testBase as base } from "./test-base.mjs";

const executablePath = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find((file) => file && existsSync(file));
const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--enable-unsafe-swiftshader", "--disable-gpu"], defaultViewport: { width: 1280, height: 720 } });
const page = await browser.newPage(), errors = []; page.on("pageerror", (error) => errors.push(error.message)); page.on("console", (message) => { if (message.type() === "error" && !/Failed to load resource/.test(message.text())) errors.push(message.text()); });
// The map server of the volunteers is never asked by a test.
await page.setRequestInterception(true); page.on("request", (request) => void (/overpass/.test(request.url()) ? request.abort() : request.continue()));
mkdirSync(".tmp", { recursive: true });
const wait = (selector) => page.waitForSelector(selector, { timeout: 25_000 }), text = (selector) => page.$eval(selector, (el) => el.textContent), settle = (ms = 350) => new Promise((resolve) => setTimeout(resolve, ms)), shoot = (name) => page.screenshot({ path: `.tmp/strips-${name}.png` });
const noOverflow = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll(".modal,.airport-choice,.airport-picker,.strip,.ppr-note")].every((el) => el.scrollWidth <= el.clientWidth + 1));
const capture = async () => { await page.evaluate(async () => { const { Scene3D } = await import("/src/views/scene3d.ts"), original = window.sceneUpdate ??= Scene3D.prototype.update; window.testWorld = null; Scene3D.prototype.update = function (...args) { window.testWorld = args[0]; return original.apply(this, args); }; }); await page.waitForFunction(() => window.testWorld); };
const open = async (query) => { await page.goto(`${base}/?${query}&lite=1`); await wait(".flights"); await capture(); await settle(); };
const pick = (callsign) => page.evaluate((cs) => [...document.querySelectorAll(".row")].find((row) => row.textContent.includes(cs)).click(), callsign);

try {
  // 196 invented airports beside the six real ones, added before the menu opens
  await page.goto(`${base}/`); await wait(".splash,.main-menu"); await page.evaluate(async () => {
    const { AIRPORTS, REAL_AIRPORTS } = await import("/src/data/airports/index.ts"), states = ["BY", "NI", "HE", "SN", "TH"];
    for (let i = 0; i < 196; i++) { const id = `t${i}`, at = i % 4; AIRPORTS[id] = { ...AIRPORTS.edld, id, icao: `${at === 3 ? "KT" : "ED"}${String(i).padStart(3, "0")}`, name: i === 57 ? "Übungsplatz Süd" : `Probefeld ${i}`, country: at === 3 ? "US" : "DE", region: at === 3 ? "US-CA" : `DE-${states[i % 5]}` }; REAL_AIRPORTS.push(id); }
  });
  await page.keyboard.press("Space"); await wait(".main-menu"); await page.click(".entry-sector"); await wait(".airport-picker"); assert.equal((await page.$$(".airport-picker button")).length, 202); assert.match(await text(".airport-count"), /202 Flugplätze/);
  const typing = await page.evaluate(async () => {
    const input = document.querySelector(".airport-search input"), set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set, frame = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))); let slowest = 0;
    for (const value of ["p", "pr", "pro", "", "e", "ed", ""]) { const start = performance.now(); set.call(input, value); input.dispatchEvent(new Event("input", { bubbles: true })); void document.body.offsetHeight; slowest = Math.max(slowest, performance.now() - start); await frame(); }
    return slowest;
  });
  assert(typing < 150, `Suche in 200 Plätzen braucht ${Math.round(typing)} ms`);
  const names = () => page.$$eval(".airport-picker button", (items) => items.map((item) => item.dataset.airport)); const search = ".airport-search input";
  await page.type(search, "uebung"); assert.deepEqual(await names(), ["t57"]); assert.match(await text(".airport-count"), /1 von 202/); await page.keyboard.press("Escape"); assert.equal(await page.$eval(search, (el) => el.value), ""); assert(await page.$(".airport-picker"), "Escape leert zuerst die Suche");
  await page.type(search, "edld"); assert.deepEqual(await names(), ["edld"]); await page.keyboard.press("Enter"); assert.equal(await page.$eval("[data-airport=edld]", (el) => el.getAttribute("aria-pressed")), "true"); assert.match(await text(".scenario-stats"), /EDLD/);
  await page.keyboard.press("Escape"); assert.equal(await page.$eval("#airport-region", (el) => el.disabled), true); await page.select("#airport-country", "DE"); assert.deepEqual((await page.$$eval("#airport-region option", (items) => items.map((item) => item.textContent))).slice(1), ["Bayern", "Hessen", "Niedersachsen", "Nordrhein-Westfalen", "Sachsen", "Thüringen"]);
  await page.select("#airport-region", "DE-NW"); assert.deepEqual((await names()).sort(), ["edgs", "edld", "edle", "edln", "edlv"]); await page.select("#airport-country", "US"); assert.equal(await page.$eval("#airport-region", (el) => el.value), ""); assert((await names()).includes("k1t7")); await shoot("airports");
  await page.type(search, "zzz"); assert.match(await text(".airport-none"), /Kein Flugplatz/); await page.click(".airport-count button"); assert.equal((await names()).length, 202);
  await page.setViewport({ width: 390, height: 844 }); await settle(); assert(await noOverflow()); await shoot("airports-phone"); await page.setViewport({ width: 1280, height: 720 });
  console.log(`✓ Flugplatzauswahl: 200 Plätze, Suche, Land, Bundesland, auch auf dem Handy (langsamster Tastendruck ${Math.round(typing)} ms)`);

  // Several states at once
  await open("level=peak-flow&fast=600&bot=1&paused=1"); const busy = await page.evaluate(() => window.testWorld.aircraftList().find((ac) => ac.phase === "taxi_out").callsign);
  await page.evaluate((callsign) => { const world = window.testWorld, late = world.latenessSec.bind(world); world.latenessSec = (cs) => cs === callsign ? 400 : late(cs); world.step(); }, busy);
  const bar = (callsign) => page.evaluate((cs) => { const el = [...document.querySelectorAll(".row")].find((row) => row.textContent.includes(cs)).querySelector(".state-bar"), style = getComputedStyle(el); return { states: el.dataset.states, signs: el.querySelectorAll("svg").length, blinking: el.classList.contains("blinking"), animation: style.animationName, sec: parseFloat(style.animationDuration), image: style.backgroundImage, label: el.getAttribute("aria-label") }; }, callsign);
  await page.keyboard.press("p"); await page.waitForFunction((cs) => [...document.querySelectorAll(".row")].find((row) => row.textContent.includes(cs))?.querySelector(".state-bar").dataset.states.includes("late busy"), { timeout: 15_000 }, busy); await page.keyboard.press("p"); await settle();
  let now = await bar(busy); const count = now.states.split(" ").length; assert.equal(now.signs, count); assert.equal(now.blinking, true); assert.equal(now.animation, `strip-${count}`); assert(now.sec >= count, "höchstens ein Farbwechsel je Sekunde"); assert.match(now.label, /Verspätet, Anweisung läuft/); await shoot("states");
  await pick(busy); await settle(); now = await bar(busy); assert.equal(now.blinking, false); assert.equal(now.animation, "none"); assert.match(now.image, /linear-gradient/); assert.equal(now.signs, count, "Alle Zeichen bleiben stehen");
  await page.evaluate(() => { document.documentElement.dataset.motion = "reduced"; }); const other = await page.evaluate(() => { const el = document.querySelector(".state-bar[data-states='late busy']"); el.classList.add("blinking"); const style = getComputedStyle(el); return [style.animationName, style.backgroundImage]; }); assert.equal(other[0], "none"); assert.match(other[1], /linear-gradient/);
  console.log("✓ Flugstreifen: Farben wechseln ruhig, ein Klick beendet es, bei weniger Bewegung stehen sie nebeneinander");
  assert.equal(await page.$$eval(".flight-rows .row", (rows) => rows.every((row) => row.querySelector(".aircraft-sign svg") && row.querySelector(".state-bar"))), true); assert.match(await text(".strip .registration"), /^D-A[A-Z]{3}$/);
  await page.evaluate(() => [...document.querySelectorAll(".topbar button")].find((el) => /Hilfe/.test(el.textContent)).click()); await wait(".strip-legend"); assert.deepEqual([(await page.$$(".strip-legend .state-bar")).length, (await page.$$(".strip-legend .aircraft-sign")).length], [8, 16]);
  assert.equal(new Set(await page.$$eval(".strip-legend svg", (all) => all.map((el) => el.innerHTML))).size, 33, "jedes Zeichen ist anders"); await page.keyboard.press("Escape"); console.log("✓ Kennzeichen am Linienflug, 8 Zustände, 9 Flugphasen und 16 Piktogramme in der Hilfe erklärt");

  // Nothing jumps while messages come and go
  for (const [width, height] of [[1280, 720], [390, 844]]) for (const level of ["operating-windows", "heide-morning"]) {
    await page.setViewport({ width, height }); await open(`level=${level}&fast=30&bot=1&paused=1`);
    const sizes = await page.evaluate(async () => {
      const { botTick } = await import("/src/sim/bot.ts"), world = window.testWorld, rows = new Set(), strips = new Set(), frame = () => new Promise((done) => setTimeout(done, 160));
      for (let round = 0; round < 30 && world.status === "running"; round++) {
        for (let i = 0; i < 400; i++) { world.step(); if (i % 20 === 0) botTick(world); } await frame(); const list = [...document.querySelectorAll(".row")]; list.forEach((row) => { if (row.offsetHeight) rows.add(row.offsetHeight); if (row.scrollHeight > row.clientHeight + 1) rows.add(`zu klein: ${row.textContent}`); });
        list[round % Math.max(1, list.length)]?.click(); await frame(); const strip = document.querySelector(".strip"); if (strip) { strips.add(strip.offsetHeight); if (strip.scrollHeight > strip.clientHeight + 1) strips.add(`zu klein: ${strip.textContent}`); }
      }
      return [[...rows], [...strips]];
    });
    assert.deepEqual(sizes.map((list) => list.length), [1, 1], `${width} ${level}: ${JSON.stringify(sizes)}`);
  }
  await page.setViewport({ width: 1280, height: 720 }); await open("level=peak-flow&fast=600&bot=1&paused=1"); assert(await page.$$eval(".flight-rows .row", (rows) => rows.every((row) => row.offsetHeight <= 50 && !row.querySelector(".row-next")) && rows.length > 3), "Streifen sind zwei Zeilen hoch, Funksprüche stehen unten");
  // Every phase in both languages fits the narrowest board on a computer, beside the longest time.
  for (const lang of ["de", "en"]) { await open(`level=peak-flow&fast=600&bot=1&paused=1&lang=${lang}`); const cut = await page.evaluate(async () => { const { T } = await import("/src/i18n/index.ts"), row = document.querySelector(".flight-rows .row"), ph = row.querySelector(".ph"), rt = row.querySelector(".rt"), all = (part) => Object.values(part).flatMap((item) => typeof item === "string" ? [item] : all(item)); rt.textContent = "12:34"; return all(T.phase).filter((name) => { ph.textContent = T.board.short(name); return ph.scrollWidth > ph.clientWidth; }); }); assert.deepEqual(cut, [], `${lang}: abgeschnittene Texte`); }
  // B and the options move strips on final, at once and for good. Only the picture changes.
  await open("level=niederrhein-mixed&fast=1000&bot=1&paused=1&lang=de"); const landing = await page.evaluate(() => window.testWorld.aircraftList().find((ac) => ac.phase === "approach" && ac.landCleared).callsign), where = () => page.evaluate((cs) => document.querySelector(`.row[data-callsign="${cs}"]`).closest(".bay").dataset.bay, landing), points = () => page.evaluate(() => JSON.stringify([window.testWorld.score, window.testWorld.runwayOccupantId]));
  const untouched = await points(); assert.equal(await where(), "air"); await page.evaluate(() => document.activeElement?.blur()); await page.keyboard.press("b"); await settle(); assert.equal(await where(), "runway"); assert.match(await text(".toast"), /Endanflug liegt jetzt unter „Piste“/); assert.equal(await points(), untouched);
  await page.click(".options-button"); await wait(".option-strips"); assert.deepEqual(await page.$$eval(".option-strips .choice button", (all) => all.map((el) => [el.textContent, el.getAttribute("aria-pressed")])), [["In der Luft", "false"], ["Piste", "true"]]); assert.match(await text(".option-strips p"), /Taste B/); await page.click(".option-strips .choice button"); await page.keyboard.press("Escape"); await settle(); assert.equal(await where(), "air");
  await page.keyboard.press("b"); await open("level=niederrhein-mixed&fast=1000&bot=1&paused=1"); assert.equal(await where(), "runway", "bleibt gespeichert"); await page.evaluate(() => localStorage.removeItem("final-vector.final-bay")); console.log("✓ Fach im Endanflug: Taste B und Optionen, sofort und dauerhaft");
  // The chosen strip stays chosen, in sight and focused on its way through the four bays, and the camera stays with it.
  await open("level=peak-flow&fast=20&bot=1&paused=1&view=follow&lang=de"); const trip = await page.evaluate(async () => {
    const { botTick } = await import("/src/sim/bot.ts"), world = window.testWorld, frame = () => new Promise((done) => setTimeout(done, 150)), ac = world.aircraftList().find((item) => item.kind === "dep"), button = () => document.querySelector(`.row[data-callsign="${ac.callsign}"] .row-pick`); button().focus(); button().click(); await frame(); const bays = [], bad = [];
    for (let round = 0; round < 90 && world.find(ac.id); round++) { for (let i = 0; i < 200; i++) { world.step(); if (i % 20 === 0) botTick(world); } await frame(); if (!world.find(ac.id)) break; const row = button().closest(".row"), box = row.getBoundingClientRect(), list = row.closest(".bay-strips").getBoundingClientRect(), bay = row.closest(".bay").dataset.bay; if (bays.at(-1) !== bay) bays.push(bay); if (!row.classList.contains("sel") || document.activeElement !== button() || box.top < list.top - 1 || box.bottom > list.bottom + 1 || document.querySelector(".camera-controls .on").textContent !== "Verfolgen") bad.push([bay, row.classList.contains("sel"), document.activeElement === button(), Math.round(box.top - list.top), Math.round(list.bottom - box.bottom), ac.phase]); }
    return { bays, bad };
  }); assert.deepEqual(trip, { bays: ["stand", "taxi", "runway", "air"], bad: [] }); console.log("✓ Streifen: zwei Zeilen, nichts abgeschnitten, Auswahl und Verfolgen bleiben über alle vier Fächer");
  await page.setViewport({ width: 1280, height: 720 }); console.log("✓ Alle Streifen bleiben gleich hoch, und alles passt hinein");

  // The paper note: one registered guest turned away, one uninvited guest let in
  await page.goto(`${base}/?menu=sector`); await wait(".start-modal"); await page.click("[data-airport=edld]"); await page.evaluate(() => [...document.querySelectorAll(".card")].find((el) => /Frühe Gäste/.test(el.textContent)).click()); await page.click(".start-modal > .primary"); await wait(".flights"); await capture(); await page.evaluate(() => [...document.querySelectorAll(".topbar button")].find((el) => el.textContent === "Pause").click()); await settle();
  assert.deepEqual(await page.$$eval(".ppr-list li", (items) => items.map((item) => item.dataset.callsign)), ["D-EHXQ", "D-GXQP", "D-MXTH"]);
  assert.match(await text(".ppr-note"), /Starts und Landungen08:00–20:30.*nur angemeldet06:00–08:00.*Keine Platzrunden06:00–09:00.*Lärmzeugnis13:00–15:00.*2000 kg/);
  const box = await page.evaluate(() => { const note = document.querySelector(".ppr-note").getBoundingClientRect(); return [...document.querySelectorAll(".operations>*,.scene-caption,.panel")].filter((el) => { const other = el.getBoundingClientRect(); return other.width && other.left < note.right && other.right > note.left && other.top < note.bottom && other.bottom > note.top; }).map((el) => el.className); }); assert.deepEqual(box, [], "der Zettel verdeckt nichts");
  await page.evaluate(async () => {
    const { botTick } = await import("/src/sim/bot.ts"), world = window.testWorld, wrong = ["D-GXQP", "D-EXTQ"];
    for (let i = 0; i < 9500 && world.status === "running"; i++) { world.step(); if (i % 20) continue; const asking = world.aircraftList().find((ac) => wrong.includes(ac.callsign) && ac.pilot?.question === "landing" && ac.pilot.requestedAt !== null && !ac.pilot.informed && !ac.pendingClearance); if (asking) world.issue(asking.id, { kind: "permit", granted: !asking.pilot.allowed }); else botTick(world); }
  }); await settle(700);
  const note = () => page.evaluate(() => ({ list: [...document.querySelectorAll(".ppr-list li")].map((item) => [item.dataset.callsign, item.className, !!item.querySelector("s"), !!item.querySelector("mark")]), wrong: document.querySelector(".ppr-wrong")?.textContent, html: document.querySelector(".ppr-note").innerHTML }));
  const before = await note(); assert.deepEqual(before.list.slice(0, 2), [["D-EHXQ", "done", true, false], ["D-GXQP", "refused", false, true]]); assert.match(before.wrong, /ohne Genehmigung erlaubt.*D-EXTQ/); await shoot("note");
  const quiet = await page.$$eval(".flight-rows .noise-sign", (all) => all.map((el) => el.getAttribute("aria-label"))); assert(quiet.length > 0 && quiet.every((label) => /^Lärmzeugnis (vorhanden|fehlt)$/.test(label)));
  await page.evaluate(() => [...document.querySelectorAll(".topbar button")].find((el) => /Beenden/.test(el.textContent)).click()); await wait(".start-modal"); await page.waitForSelector(".save-actions .primary"); await page.click(".save-actions .primary"); await wait(".ppr-note"); await settle(700); assert.equal((await note()).html, before.html, "nach dem Laden sieht der Zettel gleich aus");
  console.log("✓ PPR-Zettel: erledigt durchgestrichen, zu Unrecht abgelehnt rosa, ohne Genehmigung rot, nach dem Laden gleich");
  await page.click(".ppr-title"); assert.equal(await page.$(".ppr-body"), null); await page.reload(); await settle(); await page.setViewport({ width: 390, height: 844 }); await open("level=heide-morning&fast=20&bot=0&paused=1"); assert(await page.$(".ppr-note.folded")); await page.click(".ppr-title"); await settle(); assert(await noOverflow()); await shoot("note-phone");
  await page.setViewport({ width: 1280, height: 720 }); await open("level=heide-noon&fast=0&bot=1&paused=1");
  assert(await page.evaluate(async () => { const { botTick } = await import("/src/sim/bot.ts"), world = window.testWorld; for (let i = 0; i < 20_000 && world.status === "running"; i++) { const ac = world.aircraftList().find((item) => item.pilot?.question === "circuits" && item.pilot.requestedAt !== null && !item.pilot.informed && !item.pendingClearance); if (ac) { window.asking = ac.callsign; return true; } world.step(); if (i % 20 === 0) botTick(world); } return false; }));
  await settle(); await pick(await page.evaluate(() => window.asking)); await wait(".guidance .noise-sign"); await shoot("request"); console.log("✓ Zettel lässt sich einklappen, Lärmzeugnis steht in der Anfrage und im Streifen");
  assert.deepEqual(errors, []); console.log("\nBrowsertest Flugstreifen und Flugplatzauswahl bestanden");
} finally { await browser.close(); }
