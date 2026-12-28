import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { setLanguage } from "../src/i18n";
import { de } from "../src/i18n/de";
import { en } from "../src/i18n/en";
import { ACTIONS, ACTION_GROUPS, DEFAULT_KEYS, KEY_ROWS, LAYOUTS, assign, bindKey, bindings, chooseLayout, codeOf, guessLayout, isDefault, isUsable, labelFor, parseKeys, resetKeys, serializeKeys, type Bindings } from "../src/ui/keys";
import { keyLabel, withKeys } from "../src/ui/key-text";
import { belongsInFile } from "../src/ui/savefile";

let passed = 0;
function test(name: string, run: () => void) { setLanguage("de"); resetKeys(); chooseLayout("qwertz"); run(); passed++; console.log(`✓ ${name}`); }
const unique = (keys: Bindings) => new Set(Object.values(keys)).size === ACTIONS.length;

test("Standardbelegung: jede Aktion hat genau eine Taste, keine F-Taste", () => {
  assert(unique(DEFAULT_KEYS)); assert.equal(Object.values(ACTION_GROUPS).flat().length, new Set(ACTIONS).size); assert.deepEqual(Object.keys(DEFAULT_KEYS).sort(), [...ACTIONS].sort());
  for (const code of Object.values(DEFAULT_KEYS)) { assert(isUsable(code), code); assert(!/^F\d/.test(code)); }
  for (const code of ["F1", "F12", "Escape", "Enter", "NumpadEnter", "ShiftLeft", "ControlLeft", "AltRight", "MetaLeft", "CapsLock", "ContextMenu", "PrintScreen", "", "constructor"]) assert(!isUsable(code), code);
});
test("Beschriftung: QWERTZ, QWERTY und AZERTY unterscheiden sich an den richtigen Stellen", () => {
  const row = (layout: typeof LAYOUTS[number], i: number) => KEY_ROWS[i]!.map((code) => labelFor(code, layout, de.keyboard.named)).join("");
  assert.equal(row("qwertz", 1).slice(0, 6), "QWERTZ"); assert.equal(row("qwerty", 1).slice(0, 6), "QWERTY"); assert.equal(row("azerty", 1).slice(0, 6), "AZERTY"); assert.equal(row("azerty", 2).slice(0, 10), "QSDFGHJKLM");
  for (const layout of LAYOUTS) for (const [i, codes] of KEY_ROWS.entries()) for (const code of codes) assert.equal(labelFor(code, layout, de.keyboard.named)?.length, 1, `${layout} ${i} ${code}`);
  chooseLayout("azerty"); assert.equal(keyLabel("viewTower"), "Q"); assert.equal(keyLabel("speed4"), "4"); chooseLayout("qwertz"); assert.equal(keyLabel("viewTower"), "A"); assert.equal(keyLabel("pause"), "Leertaste"); setLanguage("en"); assert.equal(keyLabel("pause"), "Space");
});
test("Belegte Taste: beide Aktionen tauschen, nie bleibt eine ohne Taste", () => {
  const swap = assign({ ...DEFAULT_KEYS }, "clearance", "KeyN"); assert.equal(swap.swapped, "nextRequest"); assert.equal(swap.bindings.nextRequest, "KeyE"); assert(unique(swap.bindings));
  assert.deepEqual(assign({ ...DEFAULT_KEYS }, "clearance", "KeyE"), { bindings: { ...DEFAULT_KEYS }, swapped: null }); assert.equal(assign({ ...DEFAULT_KEYS }, "clearance", "KeyR").swapped, null);
});
test("Speichern: nur Änderungen, jede Reihenfolge von Änderungen kommt genau zurück", () => {
  assert.equal(serializeKeys(null, { ...DEFAULT_KEYS }), '{"keys":{}}'); const codes = [...KEY_ROWS.flat(), "Space", "Tab", "ArrowUp"]; let seed = 7; const random = (n: number) => (seed = seed * 48271 % 2147483647) % n;
  for (let round = 0; round < 300; round++) { let keys: Bindings = { ...DEFAULT_KEYS }; for (let i = 0; i < 1 + round % 30; i++) keys = assign(keys, ACTIONS[random(ACTIONS.length)]!, codes[random(codes.length)]!).bindings; assert(unique(keys)); assert.deepEqual(parseKeys(serializeKeys("azerty", keys)), { layout: "azerty", bindings: keys }); }
});
test("Beschädigte Angaben schaden nicht", () => {
  for (const text of [null, "", "{", "null", "[]", "5", '{"keys":5}', '{"layout":"dvorak","keys":{"clearance":"F1","pause":7,"unbekannt":"KeyX","deny":"Escape"}}']) assert.deepEqual(parseKeys(text), { layout: null, bindings: DEFAULT_KEYS }, String(text));
  assert(unique(parseKeys('{"keys":{"clearance":"KeyN","permit":"KeyN"}}').bindings));
});
test("Ziffernblock zählt als Ziffer, aber nicht ohne Num-Taste", () => {
  assert.equal(codeOf({ code: "Numpad4", key: "4" }), "Digit4"); assert.equal(codeOf({ code: "Numpad4", key: "ArrowLeft" }), "Numpad4"); assert.equal(codeOf({ code: "Digit4", key: "'" }), "Digit4");
});
test("Erste Vermutung nach Sprache", () => {
  for (const [language, layout] of [["de-DE", "qwertz"], ["de", "qwertz"], ["fr-FR", "azerty"], ["fr", "azerty"], ["fr-BE", "azerty"], ["fr-CH", "qwertz"], ["fr-CA", "qwerty"], ["nl-BE", "azerty"], ["en-US", "qwerty"], ["es", "qwerty"]] as const) assert.equal(guessLayout(language), layout, language);
});
test("Texte nennen immer die aktuelle Taste, in beiden Sprachen", () => {
  assert.equal(withKeys("{clearance} und {pause}, {unbekannt}"), "E und Leertaste, {unbekannt}"); bindKey("clearance", "KeyR"); assert.equal(withKeys("{clearance}"), "R"); assert(!isDefault()); assert.equal(bindings().clearance, "KeyR");
  const strings = (value: unknown): string[] => typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(strings) : [], used = (texts: object) => strings(texts).flatMap((text) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]!));
  for (const texts of [de, en]) { const names = used(texts); assert(names.length > 15); for (const name of names) assert((ACTIONS as string[]).includes(name), name); for (const text of strings(texts)) assert(!/\bF[1-4]\b/.test(text), text); }
  assert.deepEqual([...new Set(used(de))].sort(), [...new Set(used(en))].sort());
});
test("Jeder Text mit Platzhalter läuft durch withKeys", () => {
  const names: string[] = []; const walk = (value: unknown, key: string) => { if (typeof value === "string") { if (/\{\w+\}/.test(value)) names.push(key); } else if (value && typeof value === "object") for (const [name, child] of Object.entries(value)) walk(child, /^\d+$|^(tower|follow|top|overview)$/.test(name) ? key : name); }; walk(de, "");
  const folder = new URL("../src/ui/", import.meta.url), source = readdirSync(folder).filter((name) => name.endsWith(".tsx")).map((name) => readFileSync(new URL(name, folder), "utf8")).join("\n");
  for (const name of new Set(names)) { if (name === "paragraphs") { assert(source.includes("withKeys(text)")); continue; } const all = source.match(new RegExp(`T\\.\\w+\\.${name}\\b`, "g"))!.length, wrapped = (source.match(new RegExp(`withKeys\\(T\\.\\w+\\.${name}\\b`, "g")) ?? []).length; if (name === "intro") assert(source.includes("withKeys(T.help.intro)")); else assert.equal(wrapped, all, name); }
  assert(belongsInFile("final-vector.keys"));
});
console.log(`\n${passed} Prüfungen der Tastaturbelegung bestanden`);
