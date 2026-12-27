import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
import puppeteer from "puppeteer-core";
import { testBase as base } from "./test-base.mjs";

const executablePath = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find((file) => file && existsSync(file));
const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--enable-unsafe-swiftshader", "--disable-gpu"], defaultViewport: { width: 1440, height: 900 } });
const errors = [];
mkdirSync(".tmp", { recursive: true });

/** Test machines have no voices, so a stand-in records what would be spoken. */
async function open(voices, url = "/?lite=1") {
  const context = await browser.createBrowserContext(), page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message)); page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await page.evaluateOnNewDocument((voices) => {
    const log = window.spoken = []; let active = null;
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
    Object.defineProperty(window, "speechSynthesis", { value: {
      getVoices: () => voices, addEventListener() {}, removeEventListener() {},
      speak(utterance) {
        const entry = { text: utterance.text, voice: utterance.voice.name, volume: utterance.volume, rate: utterance.rate, state: "waiting", overlap: !!active }; log.push(entry); active = utterance;
        setTimeout(() => {
          if (active !== utterance) return;
          if (utterance.voice.broken) { active = null; entry.state = "failed"; utterance.onerror?.({ error: "network" }); return; }
          entry.state = "speaking"; utterance.onstart?.();
          setTimeout(() => { if (active !== utterance) return; active = null; entry.state = "done"; utterance.onend?.(); }, 900);
        }, 30);
      },
      cancel() { const old = active; active = null; if (old) { log.at(-1).state = "cancelled"; setTimeout(() => old.onerror?.({ error: "canceled" })); } },
    } });
  }, voices);
  await page.goto(base + url); return page;
}
const local = [["Hedda", "de-DE"], ["Katja", "de-DE"], ["Stefan", "de-DE"], ["Zira", "en-US"], ["Hazel", "en-GB"]].map(([name, lang]) => ({ name, lang, localService: true }));
const spoken = (page) => page.evaluate(() => window.spoken);
const setVolume = (page, id, value) => page.$eval(`[data-volume=${id}]`, (input, value) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value); input.dispatchEvent(new Event("input", { bubbles: true })); }, String(value));
const clickText = async (page, selector, text) => { for (const element of await page.$$(selector)) if ((await element.evaluate((el) => el.textContent)).includes(text)) { await element.click(); return; } throw new Error(`Nicht gefunden: ${text}`); };

try {
  let page = await open(local); await page.waitForSelector(".cards");
  assert.equal(await page.title(), "Final Vector: Air Traffic Control Strategy");
  assert.match(await page.$eval(".credits", (el) => el.textContent), /^v\d+\.\d+\.\d+ · Weiterentwickelt von CAMASS · Basiert auf atc-sim von starlake4G · MIT-Lizenz$/);
  console.log("✓ Name, Version und Urheber im Startmenü");
  await page.click(".sound-button"); await page.click(".sound-more"); await page.waitForSelector(".sound-panel");
  assert.match(await page.$eval(".sound-panel", (el) => el.textContent), /3 deutsche Stimmen/);
  await setVolume(page, "voice", 50); await page.screenshot({ path: ".tmp/sound-menu.png" });
  await clickText(page, ".sound-panel button", "Stimme testen"); await page.waitForFunction(() => window.spoken.at(-1)?.state === "done");
  let last = (await spoken(page)).at(-1); assert.equal(last.text, "Aurora eins null zwo, Piste zwo sieben, Landung frei"); assert.equal(last.volume, .4);
  await page.keyboard.press("Escape"); assert.equal(await page.$(".sound-panel"), null);
  await page.reload(); await page.waitForSelector(".cards");
  assert.equal(await page.$eval(".sound-button", (el) => el.getAttribute("aria-pressed")), "true");
  await page.click(".sound-more"); assert.equal(await page.$eval("[data-volume=voice]", (el) => el.value), "50"); await page.keyboard.press("Escape");
  console.log("✓ Lautstärken wirken, bleiben gespeichert, Escape schließt das Feld");

  await clickText(page, ".start-modal .primary", "Schicht"); await page.waitForSelector(".pause-banner");
  await page.keyboard.press("n"); await page.waitForSelector(".recommended-command"); await page.keyboard.press("e");
  await new Promise((resolve) => setTimeout(resolve, 600)); assert.equal((await spoken(page)).length, 0, "In der Pause wird nicht gesprochen");
  await page.keyboard.press("Space"); await page.waitForFunction(() => window.spoken.at(-1)?.state === "speaking");
  await page.keyboard.press("Space"); await page.waitForFunction(() => window.spoken.at(-1).state === "cancelled");
  const interrupted = (await spoken(page)).at(-1).text; await page.keyboard.press("Space");
  await page.waitForFunction((text) => window.spoken.filter((entry) => entry.text === text && entry.state === "done").length === 1, {}, interrupted);
  await page.waitForFunction((text) => window.spoken.some((entry) => entry.text !== text && entry.state === "done"), { timeout: 20000 }, interrupted);
  const all = await spoken(page); assert(all.every((entry) => !entry.overlap)); const reply = all.find((entry) => entry.text !== interrupted);
  assert(all.every((entry) => entry.rate <= 1.25), "In Echtzeit nicht hetzen"); assert.equal(all[0].voice, "Hedda"); assert.notEqual(reply.voice, "Hedda"); assert.match(reply.text, /Aurora eins null zwo$/);
  console.log("✓ Lotse und Crew sprechen nacheinander mit eigenen Stimmen, Pause unterbricht und wiederholt");
  // The strip re-renders as options change, so the click happens inside the page.
  await page.waitForFunction(() => { const button = document.querySelector(".recommended-command:not(:disabled)"); button?.click(); return !!button; }, { timeout: 20000 });
  await page.waitForFunction((n) => window.spoken.length > n, { timeout: 20000 }, all.length);
  await page.click(".sound-button"); await page.waitForFunction(() => window.spoken.every((entry) => entry.state !== "speaking" && entry.state !== "waiting"));
  const silent = (await spoken(page)).length; await new Promise((resolve) => setTimeout(resolve, 5000)); assert.equal((await spoken(page)).length, silent);
  console.log("✓ Ton aus bricht den Funkspruch ab und es kommt nichts nach");
  for (const [width, height] of [[1920, 1080], [1440, 900], [1280, 720], [1024, 768]]) {
    await page.setViewport({ width, height }); await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))); await page.click(".sound-more"); await page.waitForSelector(".sound-panel");
    const fit = await page.evaluate(() => { const panel = document.querySelector(".sound-panel").getBoundingClientRect(), bar = document.querySelector(".topbar"); return { inside: panel.left >= 0 && panel.right <= innerWidth && panel.bottom <= innerHeight, bar: bar.scrollWidth <= bar.clientWidth + 1, onTop: !!document.elementFromPoint(panel.left + 20, panel.top + 20)?.closest(".sound-panel") }; });
    assert.deepEqual(fit, { inside: true, bar: true, onTop: true }, `${width}×${height}: ${JSON.stringify(fit)}`);
    await page.screenshot({ path: `.tmp/sound-${width}.png` }); await page.keyboard.press("Escape");
  }
  console.log("✓ Lautstärkefeld passt in vier Größen und wird nicht verdeckt");

  page = await open([{ name: "Microsoft Katja Online (Natural)", lang: "de-DE", localService: false, broken: true }, ...local]);
  await page.waitForSelector(".cards"); await page.click(".sound-button"); await page.click(".sound-more"); await clickText(page, ".sound-panel button", "Stimme testen");
  await page.waitForFunction(() => window.spoken.at(-1)?.state === "done");
  assert.deepEqual((await spoken(page)).map((entry) => entry.state), ["failed", "done"]); assert.equal((await spoken(page))[1].voice, "Hedda");
  console.log("✓ Ohne Internet übernimmt eine installierte Stimme");
  await clickText(page, ".language-picker button", "English"); await page.click(".sound-more").catch(() => {}); if (!(await page.$(".sound-panel"))) await page.click(".sound-more");
  await clickText(page, ".sound-panel button", "Test voice"); await page.waitForFunction(() => window.spoken.at(-1)?.state === "done" && window.spoken.length === 3);
  last = (await spoken(page)).at(-1); assert.equal(last.voice, "Hazel"); assert.match(last.text, /cleared to land/);
  console.log("✓ Englisch nutzt englische Stimmen");

  page = await open([]); await page.waitForSelector(".cards"); await page.click(".sound-button"); await page.click(".sound-more");
  assert.match(await page.$eval(".sound-panel", (el) => el.textContent), /keine deutsche Stimme/); await page.keyboard.press("Escape");
  await clickText(page, ".start-modal .primary", "Schicht"); await page.waitForSelector(".pause-banner"); await page.keyboard.press("n"); await page.keyboard.press("e"); await page.keyboard.press("Space");
  await page.waitForFunction(() => document.querySelector(".radio-body")?.textContent.includes("PILOT"), { timeout: 20000 });
  assert.equal((await spoken(page)).length, 0);
  await page.setViewport({ width: 390, height: 844 }); await page.goto(`${base}/?lite=1`); await page.waitForSelector(".cards"); await page.click(".sound-more");
  assert(await page.evaluate(() => { const panel = document.querySelector(".sound-panel").getBoundingClientRect(), modal = document.querySelector(".start-modal"); return panel.left >= 0 && panel.right <= innerWidth && modal.scrollWidth <= modal.clientWidth + 1; }), "Lautstärkefeld am Handy");
  console.log("✓ Ohne Stimmen läuft das Spiel mit Signaltönen weiter");
  assert.deepEqual(errors, []); console.log("\nTontests bestanden");
} finally { await browser.close(); }
