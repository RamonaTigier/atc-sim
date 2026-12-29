import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DEFAULT_ACCESS, parseAccess, resolveAccess } from "../src/access";
import { AIRPORTS, getAirport, type AirportId } from "../src/data/airports";
import { groundFrame } from "../src/ui/maps";
import { belongsInFile } from "../src/ui/savefile";
import { pronounced } from "../src/ui/speech";

/** Colours of a theme, read from the style sheet itself so that the test never checks a copy. */
const css = readFileSync(new URL("../src/ui/themes.css", import.meta.url), "utf8");
const theme = (selector: string): Record<string, string> => {
  const start = css.indexOf(`${selector} {`); assert(start >= 0, `${selector} fehlt`);
  return Object.fromEntries([...css.slice(start, css.indexOf("}", start)).matchAll(/--([\w-]+):(#[0-9a-f]{6})/g)].map((match) => [match[1]!, match[2]!]));
};
const themes = { Dunkel: theme(":root"), Hell: theme(':root[data-theme="light"]'), "Hoher Kontrast": theme(':root[data-theme="contrast"]') };
const luminance = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255).map((c) => c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4).reduce((sum, c, i) => sum + c * [.2126, .7152, .0722][i]!, 0);
const contrast = (a: string, b: string) => { const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number]; return (high + .05) / (low + .05); };

const STATUS = ["ok", "caution", "warn", "danger", "locked"], SURFACES = ["window", "sidebar", "panel", "raised"];
for (const [name, colors] of Object.entries(themes)) {
  const least = (minimum: number, inks: string[], grounds: string[]) => { for (const ink of inks) for (const ground of grounds) { const value = contrast(colors[ink]!, colors[ground]!); assert(value >= minimum, `${name}: ${ink} auf ${ground} hat nur ${value.toFixed(2)}:1, nötig sind ${minimum}:1`); } };
  const strict = name === "Hoher Kontrast" ? 7 : 4.5;
  least(strict, ["text", "muted", "accent", ...STATUS], SURFACES); least(4.5, ["text", "muted", "accent"], ["hover", "select"]); least(4.5, ["on-accent"], ["accent"]); least(3, ["focus", "strong"], SURFACES);
  least(4.5, ["radar-tag", "radar-ac", "radar-active", "danger"], ["radar-bg"]); least(3, ["radar-fix", "radar-rwy", "radar-route", "radar-planned", "radar-twy"], ["radar-bg"]);
  // Flight strips: the frame carries the contrast, the colours only have to differ. The note is paper with ink.
  const bars = ["emergency", "danger", "radio", "late", "busy", "boarding", "onTime", "done"].map((state) => colors[`strip-${state}`]!); least(3, ["strip-edge"], SURFACES); least(4.5, ["note-ink", "note-red"], ["note"]); least(4.5, ["note-ink"], ["note-marker"]);
  const apart = (a: string, b: string) => Math.hypot(...[1, 3, 5].map((at) => parseInt(a.slice(at, at + 2), 16) - parseInt(b.slice(at, at + 2), 16))); bars.forEach((a, i) => bars.slice(i + 1).forEach((b) => assert(apart(a, b) > 60, `${name}: Streifenfarben ${a} und ${b} sind zu ähnlich`)));
}
assert.deepEqual(new Set(Object.values(themes).map((colors) => Object.keys(colors).sort().join())).size, 1, "Alle Farbschemata müssen dieselben Rollen haben");
console.log("✓ Kontrast: Text mindestens 4,5:1 auf jeder Fläche, Linien und Radarzeichen 3:1, hoher Kontrast 7:1");

for (const file of ["../src/styles.css", "../src/ui/experience.css", "../src/ui/menu.css", "../src/ui/visual.css", "../src/ui/strips.css"]) {
  const sheet = readFileSync(new URL(file, import.meta.url), "utf8");
  assert.deepEqual([...sheet.matchAll(/(?<![\w-])font(?:-size)?:(?:\d+ )?\d+(?:\.\d+)?px/g)].map((match) => match[0]), [], `${file}: Schriftgrößen müssen mit --text-scale wachsen`);
}
console.log("✓ Jede Schriftgröße folgt der Einstellung");

assert.deepEqual(parseAccess(null), DEFAULT_ACCESS); assert.deepEqual(parseAccess("kaputt"), DEFAULT_ACCESS); assert.deepEqual(parseAccess("null"), DEFAULT_ACCESS);
assert.deepEqual(parseAccess('{"theme":"light","text":999,"motion":"reduced","announce":true}'), { theme: "light", text: 100, motion: "reduced", announce: true });
const plain = { light: false, contrast: false, reduced: false }, system = { ...DEFAULT_ACCESS, theme: "system" as const };
assert.equal(resolveAccess(system, plain).theme, "dark"); assert.equal(resolveAccess(system, { ...plain, light: true }).theme, "light"); assert.equal(resolveAccess(system, { ...plain, light: true, contrast: true }).theme, "contrast");
assert.equal(resolveAccess(DEFAULT_ACCESS, { ...plain, light: true }).theme, "dark"); assert.equal(resolveAccess(DEFAULT_ACCESS, { ...plain, reduced: true }).reduced, true); assert.equal(resolveAccess({ ...DEFAULT_ACCESS, motion: "full" }, { ...plain, reduced: true }).reduced, false);
assert(belongsInFile("final-vector.access"), "Die Einstellungen gehören in die Spielstanddatei");
console.log("✓ Einstellungen: Vorgaben des Systems, eigene Wahl geht vor, beschädigte Werte schaden nicht");

assert.equal(pronounced("November-Null-X-Ray-Yankee, Whiskey 2", "de-DE"), "November-Null-Ecks-Reh-Jänki, Wiski 2"); assert.equal(pronounced("X-Ray, Mike", "en-US"), "X-Ray, Mike"); assert.equal(pronounced("Mikes Echolot", "de_DE"), "Mikes Echolot");
console.log("✓ Buchstabieralphabet klingt auf Deutsch richtig, der Text auf dem Bildschirm bleibt");

for (const id of Object.keys(AIRPORTS) as AirportId[]) {
  const def = getAirport(id), { px, py } = groundFrame(def), spots = [...def.stands.map((stand) => stand.pos), ...def.runways.flatMap((runway) => def.scenery ? [runway.threshold, runway.end] : [])];
  for (const spot of spots) assert(px(spot) >= 4 && px(spot) <= 316 && py(spot) >= 4 && py(spot) <= 146, `${def.icao}: Die Bodenkarte zeigt nicht den ganzen Platz`);
}
console.log("✓ Die Bodenkarte zeigt jeden Platz ganz");
