import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
import puppeteer from "puppeteer-core";
import { testBase } from "./test-base.mjs";

const base = testBase;
const executablePath = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
].find((path) => path && existsSync(path));
assert(executablePath, "Chrome/Edge nicht gefunden, Pfad mit CHROME_PATH angeben");
const browser = await puppeteer.launch({ executablePath, headless: true,
  args: ["--enable-unsafe-swiftshader", "--disable-gpu"],
  defaultViewport: { width: 1280, height: 720 },
});
const page = await browser.newPage();
try {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  const wait = (selector) => page.waitForSelector(selector, { timeout: 15000 });
  const clickText = async (selector, text) => {
    const elements = await page.$$(selector);
    for (const element of elements) {
      if ((await element.evaluate((el) => el.textContent)).includes(text)) { await element.click(); return; }
    }
    throw new Error(`Nicht gefunden: ${selector}: ${text}`);
  };
  if (!process.argv.includes("--manual-only")) {
  await page.goto(`${base}/?level=unknown&lite=1`);
  await wait(".main-menu");
  assert.match(await page.$eval(".toast", (el) => el.textContent), /Schicht gibt es nicht/); await page.click(".entry-tutorials"); await wait(".cards");
  for (let i = 0; i < 3; i++) {
    await page.click(".card");
    await page.click(".modal > .primary");
    await wait(".topbar");
    assert.equal(await page.$$eval(".stage canvas", (els) => els.length), 1);
    await clickText(".topbar button", "Beenden");
    await wait(".cards");
    await page.waitForFunction(() => document.querySelectorAll(".stage canvas, .ac-label").length === 0);
  }
  console.log("✓ Ungültige Schicht führt zum Menü, mehrfacher Neustart räumt Szene und Schilder auf");

  await page.goto(`${base}/?level=morning-rush&fast=540&bot=1&lite=1`);
  await wait(".radar-aircraft");
  await clickText(".topbar button", "Pause");
  await page.click(".radar-aircraft");
  await wait(".strip");
  assert(await page.$(".radar-aircraft.selected"));
  await clickText(".topbar button", "4×");
  await clickText(".topbar button", "Verfolgen");
  await clickText(".topbar button", "Von oben");
  await clickText(".topbar button", "Turm");
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press("Escape");
  await page.keyboard.press("Tab");
  await wait(".strip");
  await page.keyboard.press("Space");
  await page.waitForFunction(() => [...document.querySelectorAll(".topbar button")].some((el) => el.textContent === "Pause"));
  await clickText(".topbar button", "Pause");
  // Pick the arrival with the most options and check that the command strip does not overlap the left windows.
  await clickText(".flights .row", "SKY118");
  for (const [width, height] of [[1280, 720], [1024, 768]]) {
    await page.setViewport({ width, height });
    await page.waitForFunction(() => document.querySelector(".stage canvas").width > 0);
    const layout = await page.evaluate(() => {
      const strip = document.querySelector(".strip").getBoundingClientRect();
      const radio = document.querySelector(".radio").getBoundingClientRect();
      return { inViewport: strip.left >= 0 && strip.right <= innerWidth && strip.bottom <= innerHeight,
        separate: radio.bottom <= strip.top };
    });
    assert(layout.inViewport && layout.separate, `Bereiche laufen über oder überlappen: ${width}×${height}`);
  }
  await page.setViewport({ width: 1280, height: 720 });
  mkdirSync(".tmp", { recursive: true });
  await clickText(".topbar button", "Layout");
  const header = await page.$('.workspace-window[data-window="ground"] .panel-title');
  const before = await header.boundingBox();
  await page.mouse.move(before.x + 30, before.y + 12); await page.mouse.down();
  await page.mouse.move(before.x + 90, before.y + 42, { steps: 8 }); await page.mouse.up();
  const moved = await header.boundingBox(); assert(moved.x > before.x + 40 && moved.y > before.y + 20);
  const handle = await page.$('.workspace-window[data-window="ground"] .window-resize'); const handleBox = await handle.boundingBox();
  await page.mouse.move(handleBox.x + 8, handleBox.y + 8); await page.mouse.down();
  await page.mouse.move(handleBox.x + 48, handleBox.y + 28, { steps: 6 }); await page.mouse.up();
  const savedLayout = await page.evaluate(() => JSON.parse(localStorage.getItem("final-vector.window.v1.ground")));
  assert(savedLayout.width > before.width + 25);
  await page.reload(); await wait(".topbar");
  const restoredLayout = await page.$eval('.workspace-window[data-window="ground"]', (element) => ({ x: element.getBoundingClientRect().x, width: element.getBoundingClientRect().width }));
  assert(Math.abs(restoredLayout.x - savedLayout.x) < 2 && Math.abs(restoredLayout.width - savedLayout.width) < 2);
  await clickText(".topbar button", "Layout"); await clickText(".topbar button", "Zurücksetzen");
  await page.waitForFunction(() => document.querySelectorAll(".workspace-window.floating").length === 0);
  await clickText(".flights .row", "SKY118");
  await page.screenshot({ path: ".tmp/ui-verified.png" });
  console.log("✓ Radarauswahl, Zeitraffer, Ansichten, Tasten, zwei Größen, Fenster ziehen/skalieren/speichern");

  const roofAudit = await page.evaluate(async () => {
    const { buildAirportModel } = await import("/src/views/airport-model.ts");
    const { buildAirport } = await import("/src/sim/airport.ts");
    const { AIRPORTS: { kestrel: KESTREL } } = await import("/src/data/airports/index.ts");
    const root = buildAirportModel(buildAirport(KESTREL, "27")); root.updateMatrixWorld(true);
    const roofs = root.children.filter((child) => child.name === "hangar-roof").map((roof) => {
      roof.geometry.computeBoundingBox();
      const box = roof.geometry.boundingBox.clone().applyMatrix4(roof.matrixWorld);
      return { size: [box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z], runwayClearance: box.min.z };
    });
    const drawObjects = root.children.length;
    root.traverse((object) => { if (object.geometry) object.geometry.dispose(); });
    return { roofs, drawObjects };
  });
  assert.equal(roofAudit.roofs.length, 3);
  for (const roof of roofAudit.roofs) assert(roof.size[0] < 160 && roof.size[2] < 110 && roof.runwayClearance > 150);
  assert(roofAudit.drawObjects < 50, "Bündelung der Flughafengeometrie funktioniert nicht");
  console.log("✓ Hangardächer, Freiraum der Piste und gebündelte Geometrie");

  await page.goto(`${base}/?level=tutorial&fast=999999999&bot=1&lite=1`);
  await wait(".result");
  assert.equal(await page.$eval(".grade", (el) => el.textContent), "S");
  await clickText(".result button", "Noch einmal");
  await wait(".topbar");
  assert.equal(await page.$$eval(".stage canvas", (els) => els.length), 1);
  await clickText(".topbar button", "Beenden");
  await wait(".cards");
  assert.deepEqual(errors, [], "Browserfehler");
  console.log("✓ Vorspulen begrenzt, Auswertung, Neustart und Beenden funktionieren; keine Browserfehler");
  }

  // Issue real UI clearances while paused. Wall-clock rendering/CDP latency must not become simulated permission delay.
  const waitCommand = async (text) => {
    for (let i = 0; i < 12; i++) {
      if (await page.$$eval(".strip button", (buttons, label) => buttons.some((button) => button.textContent.includes(label) && !button.disabled), text)) return;
      assert(await page.$eval(".advance-button", (button) => !button.disabled), `offene Entscheidung beim Warten auf ${text}`);
      await page.click(".advance-button");
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    }
    throw new Error(`nach dem Vorspulen weiterhin kein ${text}`);
  };
  await page.goto(`${base}/?level=ground-school&mode=standard&lite=1`);
  await wait(".topbar");
  await clickText(".topbar button", "Pause");
  await clickText(".flights .row", "KST101");
  await clickText(".topbar button", "Verfolgen");
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await page.screenshot({ path: ".tmp/model-follow.png" });
  await clickText(".strip button", "Nase nach Süd");
  await clickText(".topbar button", "4×");
  await waitCommand("Über B zum Rollhalt");
  await clickText(".strip button", "Rollroute planen");
  await wait(".route-modal");
  await page.click('.map-node[aria-label="Über B3"]');
  assert.match(await page.$eval(".route-string", (el) => el.textContent), /B3/);
  await page.screenshot({ path: ".tmp/route-editor.png" });
  await page.click(".route-modal .primary");
  await waitCommand("Turm rufen");
  await clickText(".strip button", "Turm rufen");
  await waitCommand("Aufrollen und halten");
  await clickText(".strip button", "Aufrollen und halten");
  await waitCommand("Start frei");
  await clickText(".strip button", "Start frei");
  await waitCommand("Abflug rufen");
  await clickText(".strip button", "Abflug rufen");
  if (!(await page.$(".result"))) await page.click(".advance-button");
  await wait(".result");
  assert.equal(await page.$eval(".grade", (el) => el.textContent), "S");
  assert.match(await page.$eval(".review-events", (el) => el.textContent), /Übergabe an DEP/);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("final-vector.records.v2"))["ground-school:standard"].grade), "S");
  console.log("✓ Abflug von Hand: Pushback, Route über B, Rollen, Turm, Start, Übergabe, Ergebnis gespeichert");

  await page.goto(`${base}/?level=tutorial&mode=standard&fast=80&lite=1`);
  await wait(".flights .row");
  await clickText(".topbar button", "Pause");
  await clickText(".flights .row", "AUR102");
  await waitCommand("ILS-Anflug");
  await clickText(".strip button", "ILS-Anflug");
  await clickText(".topbar button", "4×");
  await waitCommand("Turm rufen");
  await clickText(".strip button", "Turm rufen");
  await waitCommand("Landung frei");
  await clickText(".strip button", "Landung frei");
  await waitCommand("Boden rufen");
  await clickText(".strip button", "Boden rufen");
  await waitCommand("zur Position");
  await clickText(".strip button", "zur Position");
  for (let i = 0; i < 12 && !(await page.$(".result")); i++) {
    assert(await page.$eval(".advance-button", (button) => !button.disabled), "offene Entscheidung nach dem Einrollen");
    await page.click(".advance-button");
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  }
  await wait(".result");
  assert.equal(await page.$eval(".grade", (el) => el.textContent), "S");
  assert.match(await page.$eval(".review-events", (el) => el.textContent), /Abfertigung beendet/);
  await page.screenshot({ path: ".tmp/shift-review.png" });
  console.log("✓ Anflug von Hand: ILS, Turm, Landung, Abrollen, Boden, Position, Auswertung");
  await clickText(".result button", "Zur Auswahl");
  await wait(".cards");
  assert.equal(await page.$$eval(".card", (cards) => cards.length), 4);
  await page.screenshot({ path: ".tmp/scenario-menu.png" });
  assert.deepEqual(errors, [], "Browserfehler im Ablauf von Hand");
} catch (error) {
  mkdirSync(".tmp", { recursive: true });
  await page.screenshot({ path: ".tmp/ui-failure.png" });
  console.log(await page.$eval(".app", (element) => element.innerText));
  throw error;
} finally {
  await browser.close();
}
