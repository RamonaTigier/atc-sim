import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

/**
 * The finished build under the conditions of itch.io: in a frame of another site, in a folder below the root, on a server that
 * minds upper and lower case. Run `npm run build:itch` first. Nothing here talks to itch.io or to a map or weather service.
 */
const site = fileURLToPath(new URL("../dist-itch/site", import.meta.url)); if (!existsSync(join(site, "index.html"))) { console.error("Erst npm run build:itch ausführen"); process.exit(1); }
const files = readdirSync(site, { recursive: true, withFileTypes: true }).filter((item) => item.isFile()).map((item) => join(item.parentPath, item.name).slice(site.length + 1).replaceAll("\\", "/"));
assert(files.length <= 1000 && files.every((file) => file.length < 240), "Grenzen von itch.io"); assert(files.reduce((sum, file) => sum + statSync(join(site, file)).size, 0) < 500e6);
console.log(`✓ Grenzen von itch.io eingehalten: ${files.length} Dateien`);

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".json": "application/json" }, FOLDER = "/html/4711/", missing = [];
const game = createServer((request, response) => {
  const path = decodeURIComponent(new URL(request.url, "http://x").pathname), file = path === FOLDER ? "index.html" : path.slice(FOLDER.length);
  if (!path.startsWith(FOLDER) || !files.includes(file)) { missing.push(path); response.writeHead(403).end(); return; }
  response.writeHead(200, { "content-type": TYPES[extname(file)] ?? "text/plain" }).end(readFileSync(join(site, file)));
});
const store = createServer((request, response) => void response.writeHead(200, { "content-type": "text/html" }).end(`<!doctype html><title>Projektseite</title><body style="margin:0"><button id="outside">Seite</button><iframe id="game" allow="autoplay; fullscreen *; gamepad" allowfullscreen scrolling="no" style="border:0;width:1280px;height:720px" src="http://127.0.0.1:${game.address().port}${FOLDER}"></iframe><div style="height:2000px"></div>`));
await new Promise((done) => game.listen(0, "127.0.0.1", done)); await new Promise((done) => store.listen(0, "localhost", done));

const executablePath = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find((file) => file && existsSync(file));
const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--enable-unsafe-swiftshader", "--disable-gpu"], defaultViewport: { width: 1320, height: 800 } }), page = await browser.newPage(), errors = [], asked = new Set();
page.on("pageerror", (error) => errors.push(error.message)); page.on("console", (message) => { if (message.type() === "error" && !/Failed to load resource|ERR_FAILED/.test(message.text())) errors.push(message.text()); });
await page.setRequestInterception(true); page.on("request", (request) => { const { hostname } = new URL(request.url()); if (["127.0.0.1", "localhost", ""].includes(hostname) || /^(data|blob):/.test(request.url())) void request.continue(); else { asked.add(hostname); void request.abort(); } });
const settle = (ms = 400) => new Promise((done) => setTimeout(done, ms)), frame = async () => { await page.waitForSelector("#game"); return (await page.$("#game")).contentFrame(); };
const open = async () => { await page.goto(`http://localhost:${store.address().port}/`); const inner = await frame(); await inner.waitForSelector(".splash,.main-menu", { timeout: 25_000 }); return inner; };
const click = (inner, selector, text) => inner.evaluate((selector, text) => { const el = [...document.querySelectorAll(selector)].find((item) => !text || item.textContent.includes(text)); if (!el) throw new Error(`${selector} ${text} fehlt`); el.click(); }, selector, text);
try {
  let inner = await open(); assert.deepEqual(missing.filter((path) => !/favicon\.ico/.test(path)), [], "alle Pfade sind relativ"); await page.mouse.click(660, 380); await inner.waitForSelector(".main-menu"); assert.deepEqual(errors, []);
  console.log("✓ Startet im Rahmen einer fremden Seite, keine Datei fehlt");

  await click(inner, ".entry-sector"); await inner.waitForSelector(".cards"); await click(inner, "[data-airport=edlv]"); await settle(); await click(inner, ".card", "Erster Linienflug"); await click(inner, ".start-modal > .primary"); await inner.waitForSelector(".topbar"); await settle(1500);
  assert(await inner.evaluate(() => document.querySelector(".stage canvas") && document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight + 1), "passt ohne Rollbalken in 1280 × 720");
  const stage = await (await inner.$(".stage canvas")).boundingBox(); await page.mouse.click(stage.x + stage.width / 2, stage.y + stage.height / 2);
  for (const key of ["Space", "Tab", "ArrowDown", "n"]) await page.keyboard.press(key); const strips = await (await inner.$(".board-atis")).boundingBox(); for (const at of [{ x: stage.x + 200, y: stage.y + 200 }, { x: strips.x + 20, y: strips.y + 5 }]) { await page.mouse.move(at.x, at.y); await page.mouse.wheel({ deltaY: 300 }); } await settle(); assert.equal(await page.evaluate(() => scrollY), 0, "Tasten und Mausrad bewegen nicht die Projektseite"); assert(await inner.$(".strip"), "Tasten kommen im Spiel an");
  mkdirSync(".tmp", { recursive: true }); await page.screenshot({ path: ".tmp/itch.png" }); console.log("✓ Schicht läuft bei 1280 × 720, Tasten wirken im Spiel und nicht auf der Seite");

  // A shift nobody has touched is only kept after half a minute.
  await page.keyboard.press("4"); await settle(14_000);
  assert(await inner.evaluate(() => document.fullscreenEnabled), "Vollbild ist im Rahmen möglich");
  await inner.evaluate(() => { [...document.querySelectorAll(".topbar button")].find((el) => /Beenden/.test(el.textContent)).click(); }); await inner.waitForSelector(".start-modal"); inner = await open(); await page.mouse.click(660, 380); await inner.waitForSelector(".main-menu");
  assert(await inner.evaluate(() => Object.keys(localStorage).includes("final-vector.saves.v1"))); await click(inner, ".entry-sector"); await inner.waitForSelector(".cards"); await click(inner, "[data-airport=edlv]"); await inner.waitForSelector(".save-actions,.save-tag"); console.log("✓ Der Spielstand übersteht das Neuladen der Projektseite");

  const folder = resolve(".tmp/itch-download"); mkdirSync(folder, { recursive: true }); const session = await browser.target().createCDPSession(); await session.send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: folder }); const before = readdirSync(folder).length;
  await inner.evaluate(() => { document.querySelector(".menu-head button:last-child").click(); }); await inner.waitForSelector(".option-savegame"); await click(inner, ".option-savegame button"); for (let i = 0; i < 40 && readdirSync(folder).filter((name) => !name.endsWith(".crdownload")).length <= before; i++) await settle(250);
  assert(readdirSync(folder).length > before, "Spielstand als Datei lässt sich herunterladen"); console.log("✓ Der Spielstand lässt sich als Datei herunterladen");
  const strict = await browser.newPage(); strict.on("pageerror", (error) => errors.push(`ohne Speicher: ${error.message}`)); await strict.evaluateOnNewDocument(() => { for (const name of ["localStorage", "sessionStorage", "indexedDB"]) Object.defineProperty(window, name, { get() { throw new DOMException("The operation is insecure.", "SecurityError"); } }); });
  await strict.setRequestInterception(true); strict.on("request", (request) => void (/^(127\.0\.0\.1|localhost|)$/.test(new URL(request.url()).hostname) || /^(data|blob):/.test(request.url()) ? request.continue() : request.abort()));
  await strict.goto(`http://localhost:${store.address().port}/`); const bare = await (await strict.waitForSelector("#game")).contentFrame(); await bare.waitForSelector(".splash,.main-menu", { timeout: 25_000 }); await strict.mouse.click(660, 380); await bare.waitForSelector(".main-menu");
  await click(bare, ".entry-options"); await bare.waitForSelector(".options-modal"); await click(bare, ".options-head .primary"); await click(bare, ".entry-sector"); await bare.waitForSelector(".cards"); await click(bare, ".start-modal > .primary"); await bare.waitForSelector(".topbar"); await settle(1500); assert(await bare.$(".flights")); console.log("✓ Läuft auch, wenn der Browser dem Rahmen jeden Speicher verbietet");
  assert.deepEqual([...asked].filter((host) => !/overpass/.test(host)), [], "fremde Dienste nur für Karte und Wetter"); assert.deepEqual(errors, []); console.log("\nTest unter Bedingungen von itch.io bestanden");
} finally { await browser.close(); game.close(); store.close(); }
