// Packt die Netlify-Funktion „ki“ (netlify/functions/ki/) zu funktionen/ki.zip und schreibt funktionen/manifest.json.
// Der Ordner funktionen/ liegt bewusst NEBEN website/: Das Paket enthält die Folientexte und darf nie öffentlich abrufbar sein.
// Aufruf: node src/funktion.mjs      (läuft auch über python3 src/bauen.py alles)
// Braucht das Werkzeug von Netlify (@netlify/zip-it-and-ship-it). Ort über KI_WERKZEUG, sonst /home/claude/werkzeug.
// Baut Netlify die Seite später selbst aus einem Git-Repository, ist dieses Skript überflüssig: Netlify packt netlify/functions dann allein.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const WURZEL = join(dirname(fileURLToPath(import.meta.url)), ".."), ZIEL = join(WURZEL, "funktionen");
const WERKZEUG = process.env.KI_WERKZEUG || "/home/claude/werkzeug";
const { zipFunctions } = await import(join(WERKZEUG, "node_modules/@netlify/zip-it-and-ship-it/dist/main.js"));
rmSync(ZIEL, { recursive: true, force: true }); mkdirSync(ZIEL, { recursive: true });
const ergebnis = await zipFunctions(join(WURZEL, "netlify/functions"), ZIEL, { config: { "*": { nodeVersion: "22" } } });
const liste = ergebnis.map((f) => {
  const zip = readFileSync(f.path);
  return { name: f.name, datei: f.path.split("/").pop(), sha256: createHash("sha256").update(zip).digest("hex"), bytes: zip.length,
    runtime: f.runtimeVersion || f.runtime, invocationMode: f.invocationMode || null,
    config: { ...(f.displayName ? { display_name: f.displayName } : {}), ...(f.generator ? { generator: f.generator } : {}), ...(f.routes ? { routes: f.routes } : {}), ...(f.buildData ? { build_data: f.buildData } : {}), ...(f.priority ? { priority: f.priority } : {}) } };
});
writeFileSync(join(ZIEL, "manifest.json"), JSON.stringify({ funktionen: liste }, null, 1));
for (const f of liste) console.log(`Funktion ${f.name}: ${Math.round(f.bytes / 1024)} KB · ${f.runtime} · ${f.invocationMode || "normal"}`);
