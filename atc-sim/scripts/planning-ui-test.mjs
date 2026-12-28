import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
import puppeteer from "puppeteer-core";
import { testBase } from "./test-base.mjs";

const base = testBase;
const executablePath = [process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
].find((path) => path && existsSync(path));
assert(executablePath, "Chrome/Edge nicht gefunden, Pfad mit CHROME_PATH angeben");
mkdirSync(".tmp", { recursive: true });
const browser = await puppeteer.launch({ executablePath, headless: true,
  args: ["--enable-unsafe-swiftshader", "--disable-gpu"], defaultViewport: { width: 1280, height: 720 } });
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
const wait = (selector) => page.waitForSelector(selector, { timeout: 25000 });
const clickText = async (selector, text) => {
  for (const element of await page.$$(selector)) {
    if ((await element.evaluate((el) => el.textContent)).includes(text)) { await element.click(); return; }
  }
  throw new Error(`Nicht gefunden: ${selector}: ${text}`);
};
const planOrder = () => page.$$eval(".plan-row .plan-callsign", (items) => items.map((item) => item.firstChild.textContent));
const assertPaused = async (paused) => {
  assert.equal(await page.$$eval(".topbar button", (buttons) => buttons.some((button) => button.textContent === "Weiter")), paused);
};
async function assertModalFits(selector) {
  for (const [width, height] of [[1280, 720], [1024, 768]]) {
    await page.setViewport({ width, height });
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const bounds = await page.$eval(selector, (modal) => {
      const rect = modal.getBoundingClientRect();
      return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom,
        viewportWidth: innerWidth, viewportHeight: innerHeight,
        horizontalOverflow: modal.scrollWidth > modal.clientWidth + 2 };
    });
    assert(bounds.left >= 0 && bounds.right <= width + 1 && bounds.top >= 0 && bounds.bottom <= height + 1 && !bounds.horizontalOverflow,
      `${selector} läuft bei ${width}×${height} über: ${JSON.stringify(bounds)}`);
  }
  await page.setViewport({ width: 1280, height: 720 });
}

try {
  await page.goto(`${base}/?level=intersection&mode=standard&fast=65&lite=1`);
  await wait(".topbar"); await clickText(".topbar button", "Pause"); await assertPaused(true);
  await page.click(".plan-open"); await wait(".plan-modal");
  assert.equal(await page.$$eval(".plan-candidate", (items) => items.length), 3);
  for (let i = 0; i < 3; i++) await page.click('.plan-candidate button[aria-label^="Hinzufügen: "]');
  assert.deepEqual(await planOrder(), ["AUR201", "SKY310", "KST106"]);
  await page.click('button[aria-label="KST106 nach vorn"]');
  assert.deepEqual(await planOrder(), ["AUR201", "KST106", "SKY310"]);
  await page.click('button[aria-label="AUR201 nach hinten"]');
  assert.deepEqual(await planOrder(), ["KST106", "AUR201", "SKY310"]);
  await page.click('button[aria-label="AUR201 aus dem Plan nehmen"]');
  assert.deepEqual(await planOrder(), ["KST106", "SKY310"]);
  assert.equal(await page.$$eval(".plan-candidate", (items) => items.length), 1);
  await page.click('button[aria-label="Hinzufügen: AUR201"]');
  assert.deepEqual(await planOrder(), ["KST106", "SKY310", "AUR201"]);
  await page.setDragInterception(true);
  const rows = await page.$$(".plan-row");
  await rows[2].dragAndDrop(rows[0]);
  assert.deepEqual(await planOrder(), ["AUR201", "KST106", "SKY310"]);
  await page.setDragInterception(false);
  await page.click('button[aria-label="SKY310 nach vorn"]'); await page.click('button[aria-label="SKY310 nach vorn"]');
  assert.deepEqual(await planOrder(), ["SKY310", "AUR201", "KST106"]);
  const windows = await page.$$eval(".plan-track > span", (bars) => bars.map((bar) => ({ left: parseFloat(bar.style.left), right: parseFloat(bar.style.left) + parseFloat(bar.style.width) })));
  assert.equal(windows.length, 3);
  for (let i = 1; i < windows.length; i++) assert(windows[i].left >= windows[i - 1].right - .01, "Belegung darf keine Wartezeit auf den Vordermann enthalten");
  await assertModalFits(".plan-modal");
  await page.screenshot({ path: ".tmp/plan-workbench.png" });
  await page.keyboard.press("Escape");
  assert.equal(await page.$(".plan-modal"), null); await assertPaused(true); await wait(".pause-banner");
  await clickText(".topbar button", "Weiter"); await assertPaused(false);
  await page.click(".plan-open"); await wait(".plan-modal"); await assertPaused(true);
  await page.keyboard.press("Escape"); await assertPaused(false);
  console.log("✓ Plan: Hinzufügen, Entfernen, Pfeile, Ziehen, zwei Größen, Esc stellt den Pausenzustand wieder her");

  await page.goto(`${base}/?level=tutorial&mode=standard&fast=340&bot=1&lite=1`);
  await wait(".topbar"); await clickText(".topbar button", "Pause");
  await page.click(".plan-open"); await wait(".plan-modal");
  await page.click('button[aria-label="Hinzufügen: AUR102"]');
  await wait(".plan-row.locked");
  assert.equal(await page.$eval(".plan-row.locked", (row) => row.draggable), false);
  assert(await page.$$eval(".plan-row.locked .plan-controls button", (buttons) => buttons.length === 3 && buttons.every((button) => button.disabled)));
  console.log("✓ Landefreigabe sperrt Verschieben, Entfernen und Ziehen");

  await page.goto(`${base}/?menu=classic&lite=1`); await wait(".cards");
  assert.equal(await page.$$eval(".card", (cards) => cards.length), 11);
  await clickText(".card", "Drei Ströme"); await wait("#challenge-seed");
  await page.click("#challenge-seed"); await page.keyboard.down("Control"); await page.keyboard.press("A"); await page.keyboard.up("Control"); await page.keyboard.type("  ui   alpha  ");
  await page.click(".scenario-detail h2");
  assert.equal(await page.$eval("#challenge-seed", (input) => input.value), "UI-ALPHA");
  await assertModalFits(".start-modal"); await page.screenshot({ path: ".tmp/challenge-menu.png" });
  await clickText(".start-modal > .primary", "Schicht beginnen"); await wait(".seed-label");
  assert.match(await page.$eval(".seed-label", (item) => item.textContent), /UI-ALPHA/);
  await clickText(".topbar button", "Beenden"); await wait("#challenge-seed");
  assert.equal(await page.$eval("#challenge-seed", (input) => input.value), "UI-ALPHA");
  await page.click(".seed-picker button");
  const randomSeed = await page.$eval("#challenge-seed", (input) => input.value);
  assert.match(randomSeed, /^KEKS-[A-Z0-9]+$/); assert.notEqual(randomSeed, "UI-ALPHA");
  console.log("✓ Menü, vereinheitlichter Seed, Seed bleibt nach Beenden, neuer Seed; kein Überlauf");

  const helperAudit = await page.evaluate(async () => {
    const { recordKey } = await import("/src/ui/session.tsx");
    const { createChallenge, normalizeChallengeSeed, CHALLENGE_ID } = await import("/src/sim/challenge.ts");
    return { normalized: normalizeChallengeSeed("  ui  alpha  "),
      same: recordKey(CHALLENGE_ID, "standard", "  ui  alpha  ") === recordKey(CHALLENGE_ID, "standard", "UI-ALPHA"),
      first: recordKey(CHALLENGE_ID, "standard", "UI-ALPHA"), second: recordKey(CHALLENGE_ID, "standard", "UI-BETA"), radio: recordKey(CHALLENGE_ID, "standard", "UI-ALPHA", "airfield"),
      sameSchedule: JSON.stringify(createChallenge("ui-alpha")) === JSON.stringify(createChallenge("UI-ALPHA")) };
  });
  assert.equal(helperAudit.normalized, "UI-ALPHA"); assert(helperAudit.same && helperAudit.sameSchedule);
  assert.notEqual(helperAudit.first, helperAudit.second); assert.notEqual(helperAudit.first, helperAudit.radio);

  await page.goto(`${base}/?level=seed-challenge&mode=standard&seed=%20ui%20%20alpha%20&fast=999999&bot=1&lite=1`);
  await wait(".result"); assert.match(await page.$eval(".challenge-code", (item) => item.textContent), /UI-ALPHA/);
  await page.waitForFunction((key) => JSON.parse(localStorage.getItem("final-vector.records.v2") ?? "{}")[key], {}, helperAudit.first);
  const firstRecord = await page.evaluate((key) => JSON.parse(localStorage.getItem("final-vector.records.v2"))[key], helperAudit.first);
  await clickText(".result button", "Noch einmal"); await wait(".seed-label");
  assert.match(await page.$eval(".seed-label", (item) => item.textContent), /UI-ALPHA/);
  assert.equal(await page.$(".result"), null);
  await clickText(".topbar button", "Beenden"); await wait("#challenge-seed");
  assert.equal(await page.$eval("#challenge-seed", (input) => input.value), "UI-ALPHA");
  await page.goto(`${base}/?level=seed-challenge&mode=standard&seed=ui-beta&fast=999999&bot=1&lite=1`);
  await wait(".result"); assert.match(await page.$eval(".challenge-code", (item) => item.textContent), /UI-BETA/);
  await page.waitForFunction((key) => JSON.parse(localStorage.getItem("final-vector.records.v2") ?? "{}")[key], {}, helperAudit.second);
  const retained = await page.evaluate((key) => JSON.parse(localStorage.getItem("final-vector.records.v2"))[key], helperAudit.first);
  assert.deepEqual(retained, firstRecord);
  assert.deepEqual(errors, [], "Browserfehler");
  console.log("✓ Seed per URL, Neustart mit gleichem Seed, getrennte Bestwerte je Seed und Version; keine Browserfehler");
} catch (error) {
  await page.screenshot({ path: ".tmp/planning-ui-failure.png" });
  console.log(await page.$eval(".app", (app) => app.innerText));
  throw error;
} finally { await browser.close(); }
