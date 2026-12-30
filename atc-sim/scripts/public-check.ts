/**
 * Stops as soon as something private is about to become part of the public repository: airports that are not in
 * public-airports.ts, the airport tools with their profiles, raw map exports and keys.
 *
 *   npm run public:check          runs first in accept and in every build, in the CI and in the hook .githooks/pre-commit
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { basename, join, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { PRIVATE_FOLDER } from "./private-airports";
import { PUBLIC_AIRPORTS } from "./public-airports";

const FORBIDDEN: [RegExp, string][] = [
  [/(^|\/)(spiel|werkzeuge)\//i, "Ordner aus atc-sim-json"],
  [/\.(profile|rules)\.json$|(^|\/)(profil|profile|rules)(\.openaip)?\.json$/i, "Profil oder Platzregeln, gehört zu den Werkzeugen"],
  [/\.geojson$|(^|\/)(openaip|faa)\.json$/i, "Rohdaten"],
  [/(^|\/)(save-keys|openaip-key)[^/]*$/i, "Schlüssel"],
];
const ALLOWED = ["atc-sim/save-keys.example.json", "atc-sim/scripts/save-keys.ts"];

/** Problems among these files, given relative to `root` with forward slashes. `privateFolder` adds the names that exist on this computer. */
export function privateContent(root: string, files: readonly string[], privateFolder = PRIVATE_FOLDER): string[] {
  const problems: string[] = [], known = existsSync(privateFolder) ? readdirSync(privateFolder, { withFileTypes: true }).filter((item) => item.isDirectory()).map((item) => item.name.toLowerCase()).filter((id) => !PUBLIC_AIRPORTS.includes(id)) : [];
  for (const file of files) {
    if (ALLOWED.includes(file)) continue;
    const rule = FORBIDDEN.find(([pattern]) => pattern.test(file)); if (rule) { problems.push(`${file}: ${rule[1]}`); continue; }
    const named = known.find((id) => new RegExp(`(^|[^a-z0-9])${id}([^a-z0-9]|$)`, "i").test(basename(file))); if (named) { problems.push(`${file}: Datei zum privaten Platz ${named.toUpperCase()}`); continue; }
    if (/(^|\/)src\/data\/airports\/[^/]+\.json$/.test(file) && !PUBLIC_AIRPORTS.includes(basename(file, ".json").toLowerCase())) { problems.push(`${file}: Platz ist nicht für das Repository freigegeben`); continue; }
    if (!/\.(json|tsx?|mjs|js)$/i.test(file) || !existsSync(join(root, file))) continue;
    const text = readFileSync(join(root, file), "utf8");
    if (/\.json$/i.test(file)) {
      let data: { id?: unknown; icao?: unknown; runways?: unknown; nodes?: unknown; levels?: unknown; traffic?: unknown } | null; try { data = JSON.parse(text.replace(/^\uFEFF/, "")) as typeof data; } catch { continue; }
      if (data && Array.isArray(data.runways) && Array.isArray(data.nodes) && !PUBLIC_AIRPORTS.includes(String(data.id).toLowerCase())) problems.push(`${file}: enthält den Platz ${String(data.icao ?? data.id)}`);
      else if (data && Array.isArray(data.levels) && data.traffic) problems.push(`${file}: Schichten eines privaten Platzes`);
    } else if (/(^|\/)src\//.test(file)) for (const [, id] of text.matchAll(/airportId:\s*["'`]([a-z0-9]+)["'`]/gi)) if (!PUBLIC_AIRPORTS.includes(id!.toLowerCase())) { problems.push(`${file}: Schicht auf dem Platz ${id!.toUpperCase()}`); break; }
  }
  return problems;
}

/** Everything git has or would add, without files that are deleted already. `staged` is exactly what the next commit contains. Without git (a downloaded ZIP) all files outside the ignored folders. */
export function repositoryFiles(root: string, staged = false): string[] {
  const git = spawnSync("git", ["--no-optional-locks", "ls-files", "-z", "--cached", ...(staged ? [] : ["--others", "--exclude-standard"])], { cwd: root, encoding: "utf8", maxBuffer: 1 << 26 });
  if (git.status === 0 && git.stdout) return git.stdout.split("\0").filter((file) => file && (staged || existsSync(join(root, file))));
  const walk = (folder: string): string[] => readdirSync(folder, { withFileTypes: true }).flatMap((item) => /^(\.git|node_modules|dist|dist-itch|refs|\.tmp|\.workbuddy)$/.test(item.name) ? [] : item.isDirectory() ? walk(join(folder, item.name)) : [relative(root, join(folder, item.name)).split(sep).join("/")]);
  return walk(root);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = fileURLToPath(new URL("../..", import.meta.url)), files = repositoryFiles(root, process.argv.includes("--staged")), problems = privateContent(root, files);
  if (problems.length) { console.error(`Abbruch: ${problems.length} private Datei(en) im öffentlichen Repository.\n${problems.map((text) => `  ${text}`).join("\n")}\nPrivate Plätze gehören nach atc-sim-json/spiel, Werkzeuge nach atc-sim-json/werkzeuge. Öffentliche Plätze stehen in scripts/public-airports.ts.`); process.exitCode = 1; }
  else console.log(`✓ ${files.length} Dateien geprüft, nichts Privates im Repository`);
}
