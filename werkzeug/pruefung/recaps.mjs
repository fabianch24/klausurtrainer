// Einmalige Prüfung (Claude, 01.12.2026): Deckt der Überblick (recap) jeder Vorlesung die Fachinhalte der Folien ab?
// Läuft nur auf dem Zweig claude/recap-pruefung, schreibt werkzeug/pruefung/ergebnis.json.
import fs from "node:fs";
const E = process.env, GEM = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
const MOD = [
  E.GEMINI_API_KEY && { url: GEM, key: E.GEMINI_API_KEY, m: "gemini-3.6-flash" },
  E.GEMINI_API_KEY && { url: GEM, key: E.GEMINI_API_KEY, m: "gemini-3.5-flash-lite" },
  E.CEREBRAS_API_KEY && { url: "https://api.cerebras.ai/v1/chat/completions", key: E.CEREBRAS_API_KEY, m: "gpt-oss-120b" },
  E.GROQ_API_KEY && { url: "https://api.groq.com/openai/v1/chat/completions", key: E.GROQ_API_KEY, m: "openai/gpt-oss-120b" },
].filter(Boolean);
const warte = ms => new Promise(r => setTimeout(r, ms));
async function frage(text) {
  for (let runde = 0; runde < 3; runde++) for (const x of MOD) {
    try {
      const r = await fetch(x.url, { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + x.key },
        body: JSON.stringify({ model: x.m, temperature: 0.1, response_format: { type: "json_object" }, messages: [{ role: "user", content: text }] }) });
      if (!r.ok) { console.log(x.m, r.status, (await r.text()).slice(0, 200)); continue; }
      const j = await r.json(); const s = j.choices[0].message.content;
      return { modell: x.m, ...JSON.parse(s.slice(s.indexOf("{"), s.lastIndexOf("}") + 1)) };
    } catch (e) { console.log(x.m, String(e).slice(0, 200)); }
    await warte(20000);
  }
  return { fehler: true };
}
function recap(f) {
  const s = fs.readFileSync(f, "utf8");
  if (f.endsWith(".json")) return JSON.parse(s).recap || "";
  const m = s.match(/E\.recap\("""([\s\S]*?)"""/); return m ? m[1] : "";
}
const erg = fs.existsSync("werkzeug/pruefung/ergebnis.json") ? JSON.parse(fs.readFileSync("werkzeug/pruefung/ergebnis.json", "utf8")) : {};
for (const kz of ["fd1", "fw1", "g1", "sb1", "sb2"]) for (const f of fs.readdirSync("src/inhalt/" + kz).filter(n => /^v\d+\.(json|py)$/.test(n)).sort()) {
  const nr = f.slice(1, 3), key = kz + "-v" + nr, mat = `material/${key}.k.txt`;
  if (erg[key] && !erg[key].fehler) continue;
  if (!fs.existsSync(mat)) continue;
  const prompt = `Du prüfst eine Lernzusammenfassung („Überblick“) einer Uni-Vorlesung (Lehramt Grundschule) auf Vollständigkeit.
Unten stehen alle Folientexte (## F<n> = Foliennummer) und der Überblick. Im Überblick verweisen (F12) oder (F12–14) auf Folien.
Aufgabe: Finde jede Folie, deren prüfungsrelevanter FACHINHALT im Überblick fehlt oder nur so knapp angedeutet ist, dass man ihn damit nicht lernen kann.
Prüfungsrelevant: Fachbegriffe, Definitionen, Modelle, Stufen, Merkmale, Aufzählungen, Unterscheidungen, Befunde/Studienergebnisse, Theorien mit Autor, didaktische Prinzipien, typische Beispiele zu Kernbegriffen.
NICHT melden: Titel-, Gliederungs-, Agenda-, Organisations-, Literatur-, Dank-, Pausen-, reine Aufgaben- oder Diskussionsfolien ohne neuen Inhalt, Bildnachweise, Wiederholungen von schon Abgedecktem.
Prüfe inhaltlich, nicht nur die Foliennummern: Steht der Inhalt im Überblick (auch ohne Verweis), ist er abgedeckt.
Antworte NUR als JSON: {"fehlt":[{"folie":12,"inhalt":"was genau fehlt, höchstens 20 Wörter, Begriffe wörtlich von der Folie","gewicht":"hoch|mittel"}],"urteil":"vollständig|kleine Lücken|große Lücken"}
"hoch" = Kernbegriff oder Modell der Vorlesung. Erfinde nichts, nenne nur, was wörtlich auf der Folie steht.

=== FOLIEN ===
${fs.readFileSync(mat, "utf8").slice(0, 120000)}

=== ÜBERBLICK ===
${recap("src/inhalt/" + kz + "/" + f)}`;
  console.log("prüfe", key);
  erg[key] = await frage(prompt);
  fs.writeFileSync("werkzeug/pruefung/ergebnis.json", JSON.stringify(erg, null, 1));
  await warte(4000);
}
