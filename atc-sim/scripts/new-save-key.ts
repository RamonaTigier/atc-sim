import { KEY_FILE, addKey } from "./save-keys";

/** npm run save:key */
try {
  const { current, keys } = addKey();
  console.log(`Schlüssel ${current} ist jetzt aktiv, ${Object.keys(keys).length === 1 ? "es ist der erste" : `${Object.keys(keys).length - 1} frühere bleiben gültig`}.\nDatei: ${KEY_FILE}\nBitte eine Kopie an einem sicheren Ort ablegen. GitHub sichert diese Datei nicht, ohne sie lassen sich alte Spielstände nicht mehr laden.`);
} catch (error) { console.error(`Fehler: ${error instanceof Error ? error.message : String(error)}`); process.exitCode = 1; }
