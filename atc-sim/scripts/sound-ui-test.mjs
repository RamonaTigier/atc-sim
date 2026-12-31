import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
import puppeteer from "puppeteer-core";
import { testBase as base } from "./test-base.mjs";

const executablePath = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find((file) => file && existsSync(file));
const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--enable-unsafe-swiftshader", "--disable-gpu"], defaultViewport: { width: 1440, height: 900 } });
const errors = [];
mkdirSync(".tmp", { recursive: true });

/** Test machines have no voices, so a stand-in records what would be spoken. */
async function open(voices, url = "/?menu=options&lite=1") {
  const context = await browser.createBrowserContext(), page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message)); page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await page.evaluateOnNewDocument((voices) => {
    const log = window.spoken = []; let active = null; for (const voice of voices) voice.voiceURI = voice.name;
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
  let page = await open(local, "/?menu=main&lite=1"); await page.waitForSelector(".main-menu");
  assert.equal(await page.title(), "Runway Vacated: Air Traffic Control Strategy");
  assert.match(await page.$eval(".credits", (el) => el.textContent), /^v\d+\.\d+\.\d+ · Weiterentwickelt von CAMASS · Basiert auf atc-sim von starlake4G · Code unter MIT-Lizenz · Eigene Inhalte © CAMASS$/);
  console.log("✓ Name, Version und Urheber im Startmenü");
  await page.click(".entry-options"); await page.waitForSelector(".volumes"); await page.click(".sound-switch button");
  assert.equal(await page.$(".sound-online"), null, "Ohne Online-Stimmen kein Schalter dafür");
  await setVolume(page, "voice", 50); await page.screenshot({ path: ".tmp/sound-menu.png" });
  assert.deepEqual(await page.$$eval("#own-voice option", (options) => options.map((option) => option.textContent)), ["Hedda", "Katja", "Stefan"]);
  assert.match(await page.$eval(".voice-few", (el) => el.textContent), /Nur 3 deutsche Stimmen gefunden/); assert(await page.$(".voice-help > button"));
  await clickText(page, ".own-voice button", "Probe hören"); await page.waitForFunction(() => window.spoken.at(-1)?.state === "done");
  let last = (await spoken(page)).at(-1); assert.equal(last.text, "Aurora eins null zwo, Piste zwo sieben, Landung frei"); assert.equal(last.volume, .4);
  await page.keyboard.press("Escape"); assert.equal(await page.$(".options-modal"), null); await page.waitForSelector(".main-menu");
  await page.goto(`${base}/?menu=options&lite=1`); await page.waitForSelector(".options-modal");
  assert.equal(await page.$eval(".sound-switch button", (el) => el.getAttribute("aria-pressed")), "true"); assert.equal(await page.$eval("[data-volume=voice]", (el) => el.value), "50");
  await page.select("#own-voice", "Stefan"); await page.waitForFunction(() => window.spoken.at(-1).voice === "Stefan" && window.spoken.at(-1).state === "done");
  await page.reload(); await page.waitForSelector(".own-voice"); assert.equal(await page.$eval("#own-voice", (el) => el.value), "Stefan");
  console.log("✓ Eigene Stimme: Auswahl spricht zur Probe und bleibt gespeichert");
  await page.select("#xray-sound", "Ecks Ray"); await page.waitForFunction(() => window.spoken.at(-1).text.includes("Kilo Ecks Ray") && window.spoken.at(-1).state === "done");
  await page.reload(); await page.waitForSelector("#xray-sound"); assert.equal(await page.$eval("#xray-sound", (el) => el.value), "Ecks Ray"); await page.select("#xray-sound", "Ecks-Reh"); await page.waitForFunction(() => window.spoken.at(-1).text.includes("Ecks-Reh")); await page.reload(); await page.waitForSelector("#xray-sound");
  console.log("✓ X-Ray: Schreibweise nach Gehör wählbar und gespeichert");
  console.log("✓ Lautstärken wirken, bleiben gespeichert, Escape schließt die Optionen");

  await page.click(".options-head .primary"); await page.click(".entry-classic"); await clickText(page, ".start-modal .primary", "Schicht"); await page.waitForSelector(".pause-banner");
  await page.keyboard.press("n"); await page.waitForSelector(".recommended-command"); await page.keyboard.press("e");
  await new Promise((resolve) => setTimeout(resolve, 600)); assert.equal((await spoken(page)).length, 0, "In der Pause wird nicht gesprochen");
  await page.keyboard.press("Space"); await page.waitForFunction(() => window.spoken.at(-1)?.state === "speaking");
  await page.keyboard.press("Space"); await page.waitForFunction(() => window.spoken.at(-1).state === "cancelled");
  const interrupted = (await spoken(page)).at(-1).text; await page.keyboard.press("Space");
  await page.waitForFunction((text) => window.spoken.filter((entry) => entry.text === text && entry.state === "done").length === 1, {}, interrupted);
  await page.waitForFunction((text) => window.spoken.some((entry) => entry.text !== text && entry.state === "done"), { timeout: 20000 }, interrupted);
  const all = await spoken(page); assert(all.every((entry) => !entry.overlap)); const reply = all.find((entry) => entry.text !== interrupted);
  assert(all.every((entry) => entry.rate <= 1.25), "In Echtzeit nicht hetzen"); assert.equal(all[0].voice, "Stefan"); assert.notEqual(reply.voice, "Stefan"); assert.match(reply.text, /Aurora eins null zwo$/);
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
  await page.waitForSelector(".options-modal"); await clickText(page, ".own-voice button", "Probe hören");
  await page.waitForFunction(() => window.spoken.at(-1)?.state === "done");
  assert.deepEqual((await spoken(page)).map((entry) => entry.state), ["failed", "done"]); assert.equal((await spoken(page))[1].voice, "Hedda");
  console.log("✓ Ohne Internet übernimmt eine installierte Stimme");
  await clickText(page, ".language-picker button", "English");
  await clickText(page, ".own-voice button", "Play sample"); await page.waitForFunction(() => window.spoken.at(-1)?.state === "done" && window.spoken.length === 3);
  last = (await spoken(page)).at(-1); assert.equal(last.voice, "Hazel"); assert.match(last.text, /cleared to land/);
  console.log("✓ Englisch nutzt englische Stimmen");

  page = await open([{ name: "Microsoft Katja Online (Natural)", lang: "de-DE", localService: false }, ...local]); await page.waitForSelector(".options-modal");
  assert.match(await page.$eval("#own-voice", (el) => el.selectedOptions[0].textContent), /Katja \(online\)/);
  await page.click(".sound-online input"); await page.screenshot({ path: ".tmp/sound-online.png" });
  assert.deepEqual(await page.$$eval("#own-voice option", (options) => options.map((option) => option.textContent)), ["Hedda", "Katja", "Stefan"]);
  await page.evaluate(() => { localStorage.setItem("kestrel.quality", "low"); }); await page.reload(); await page.waitForSelector(".options-modal");
  assert.deepEqual(await page.evaluate(() => [localStorage.getItem("kestrel.quality"), localStorage.getItem("final-vector.quality")]), [null, null]);
  console.log("✓ Online-Stimmen lassen sich abschalten, Daten unter dem alten Namen werden entfernt");

  page = await open([]); await page.waitForSelector(".options-modal"); await page.click(".sound-switch button");
  assert.match(await page.$eval(".option-sound", (el) => el.textContent), /keine deutsche Stimme.*Keine deutschen Stimmen gefunden/);
  await page.click(".voice-help > button"); assert.deepEqual(await page.$$eval("[data-system]", (items) => items.map((item) => item.dataset.system)), ["windows", "macos", "linux", "android", "ios"]); assert.equal((await page.$$('[data-system][aria-pressed="true"]')).length, 1);
  for (const id of ["windows", "macos", "linux", "android", "ios"]) { await page.click(`[data-system=${id}]`); assert((await page.$$(".voice-guide li")).length >= 3, id); assert.match(await page.$eval(".voice-guide", (el) => el.textContent), /Deutsch.*Starte danach den Browser neu/); assert(await page.$eval(".voice-guide a", (el) => /^https:/.test(el.href) && el.target === "_blank" && /noreferrer/.test(el.rel))); }
  await page.click(".voice-help > button"); assert.equal(await page.$(".voice-guide"), null); await page.keyboard.press("Escape");
  await page.click(".entry-classic"); await clickText(page, ".start-modal .primary", "Schicht"); await page.waitForSelector(".pause-banner"); await page.keyboard.press("n"); await page.keyboard.press("e"); await page.keyboard.press("Space");
  await page.waitForFunction(() => document.querySelector(".radio-body")?.textContent.includes("PILOT"), { timeout: 20000 });
  assert.equal((await spoken(page)).length, 0);
  await page.setViewport({ width: 390, height: 844 }); await page.goto(`${base}/?menu=options&lite=1`); await page.waitForSelector(".options-modal");
  assert(await page.evaluate(() => { const panel = document.querySelector(".option-sound").getBoundingClientRect(), modal = document.querySelector(".options-modal"); return panel.left >= 0 && panel.right <= innerWidth && modal.scrollWidth <= modal.clientWidth + 1; }), "Lautstärkefeld am Handy");
  console.log("✓ Ohne Stimmen läuft das Spiel mit Signaltönen weiter");
  // Renders the real sound graph faster than real time and measures it.
  page = await open([]); await page.waitForSelector(".options-modal");
  const levels = await page.evaluate(async () => {
    const [{ Soundscape }, { World }, { LEVELS }] = await Promise.all([import("/src/ui/soundscape.ts"), import("/src/sim/world.ts"), import("/src/data/levels.ts")]);
    const rush = LEVELS.find((level) => level.id === "morning-rush"), rate = 24000, seconds = 4;
    async function render({ height = 30, distance = 90, typeId = "A320", phase = null, gs = 0, altM = 0, vs = 0, volumes = [.56, .48], running = true, count = 1 }) {
      const context = new OfflineAudioContext(2, rate * seconds, rate), scape = new Soundscape(context), world = new World(rush); world.step();
      const template = world.aircraftList()[0]; world.aircraft.clear();
      if (phase) for (let n = 0; n < count; n++) world.aircraft.set(`T${n}`, Object.assign(Object.create(Object.getPrototypeOf(template)), template, { id: `T${n}`, typeId, phase, gs, vs, altM: world.idx.def.elevationM + altM, pos: { x: n * 40, y: 0 }, hdg: 270, touchdownAt: null }));
      const listener = { x: 0, z: distance, height, rightX: 1, rightZ: 0, followId: altM ? "T0" : null };
      scape.setVolumes(...volumes);
      for (let t = 0; t < seconds; t += .064) context.suspend(t).then(() => { world.time += .064; scape.update(world, listener, running); context.resume(); });
      const samples = (await context.startRendering()).getChannelData(0).slice(rate * 2); let sum = 0, peak = 0, crossings = 0;
      for (let i = 1; i < samples.length; i++) { sum += samples[i] ** 2; peak = Math.max(peak, Math.abs(samples[i])); if (samples[i] * samples[i - 1] < 0) crossings++; }
      return { rms: Math.sqrt(sum / samples.length), peak, brightness: crossings / (samples.length / rate) / 2 };
    }
    return { ground: await render({}), tower: await render({ height: 560, distance: 1000 }), high: await render({ height: 3000 }), idle: await render({ phase: "taxi_ready" }), takeoff: await render({ phase: "takeoff", gs: 60 }), heavy: await render({ phase: "takeoff", gs: 60, typeId: "B77W" }), prop: await render({ phase: "takeoff", gs: 50, typeId: "AT72" }),
      far: await render({ phase: "takeoff", gs: 60, height: 560, distance: 1000, volumes: [.56, 0] }), crowd: await render({ phase: "takeoff", gs: 60, typeId: "B77W", count: 5, volumes: [1, 1] }), cruise: await render({ phase: "arrival", gs: 125, altM: 1500, height: 1530 }), paused: await render({ phase: "takeoff", gs: 60, running: false }), muted: await render({ phase: "takeoff", gs: 60, volumes: [0, 0] }) };
  });
  console.log(Object.entries(levels).map(([name, value]) => `  ${name.padEnd(8)} ${value.rms.toFixed(4)} Spitze ${value.peak.toFixed(2)} · ${Math.round(value.brightness)} Hz`).join("\n"));
  for (const value of Object.values(levels)) assert(Number.isFinite(value.rms) && value.peak < 1);
  assert(levels.takeoff.rms > levels.idle.rms * 2 && levels.idle.rms > levels.ground.rms && levels.takeoff.rms > levels.far.rms * 2);
  assert(levels.far.brightness < levels.takeoff.brightness && levels.heavy.brightness < levels.takeoff.brightness);
  assert(levels.cruise.rms > levels.high.rms); assert(levels.paused.rms < 1e-4 && levels.muted.rms < 1e-4); assert(levels.far.rms > levels.tower.rms, "Ein Start muss auch aus der Turmansicht hörbar sein");
  console.log("✓ Klang: Phase, Typ, Entfernung und Höhe hörbar verschieden, nichts übersteuert, Pause ist still");
  assert.deepEqual(errors, []); console.log("\nTontests bestanden");
} finally { await browser.close(); }
