// Programmier-Agent der KI-Zentrale. Läuft in GitHub Actions (.github/workflows/ki-agent.yml), nicht auf der Website.
// Bekommt einen Auftrag (Issue mit Label „ki-auftrag“, Nachbesserung per Kommentar „/ki …“), ändert das Repository mit Werkzeugen,
// prüft mit tests/ci.sh und legt einen Pull Request an (Zweig ki/auftrag-<nr>, Vorschau ki-<nr>--prufungstrainer.netlify.app).
// Übernommen wird nur, wenn Fabian im KI-Chat „Übernehmen“ tippt und die Tests grün sind.
// Modelle: kostenlose Stufen über das OpenAI-Format (Gemini, Cerebras, Groq). Leitplanken: nichts unter .github/ (das darf der
// Schlüssel von Actions ohnehin nicht), keine erzeugten Dateien, keine Geheimnisse, nur Pfade im Repository.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const E = process.env, WURZEL = process.cwd(), REPO = E.GITHUB_REPOSITORY, NR = Number(E.AUFTRAG_NR), ZWEIG = "ki/auftrag-" + NR;
const MAX_SCHRITTE = Number(E.KI_SCHRITTE) || 45, MAX_TOKENS = Number(E.KI_TOKENS) || 600000;
const log = (...x) => console.log("[agent]", ...x);
if (!REPO || !NR) { console.error("GITHUB_REPOSITORY und AUFTRAG_NR fehlen"); process.exit(2); }

// Modelle in Reihenfolge. Gemini Flash-Lite hat das größte Gratis-Kontingent (viele Anfragen, großer Kontext).
const GEMINI = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
const MODELLE = E.KI_TEST_MODELL_URL ? [{ name: "Testmodell", url: E.KI_TEST_MODELL_URL, key: "test", modell: "test" }] : [ // KI_TEST_…: nur für tests/agent_test.mjs
  E.GEMINI_API_KEY && { name: "Gemini 3.5 Flash-Lite", url: GEMINI, key: E.GEMINI_API_KEY, modell: E.KI_AGENT_MODELL || "gemini-3.5-flash-lite" },
  E.CEREBRAS_API_KEY && { name: "Cerebras GPT-OSS 120B", url: "https://api.cerebras.ai/v1/chat/completions", key: E.CEREBRAS_API_KEY, modell: "gpt-oss-120b", extra: { reasoning_effort: "medium" } },
  E.GEMINI_API_KEY && { name: "Gemini 3.6 Flash", url: GEMINI, key: E.GEMINI_API_KEY, modell: "gemini-3.6-flash" },
  E.GROQ_API_KEY && { name: "Groq GPT-OSS 120B", url: "https://api.groq.com/openai/v1/chat/completions", key: E.GROQ_API_KEY, modell: "openai/gpt-oss-120b", extra: { reasoning_effort: "medium" }, kleinerKontext: true },
  // OpenRouter: nur kostenlose Modelle (:free), großer Kontext. Ersatz, wenn Gemini und Groq ausgelastet sind.
  E.OPENROUTER_API_KEY && { name: "OpenRouter GPT-OSS 120B (frei)", url: "https://openrouter.ai/api/v1/chat/completions", key: E.OPENROUTER_API_KEY, modell: "openai/gpt-oss-120b:free" },
].filter(Boolean);
if (!MODELLE.length) { console.error("Kein Modell-Schlüssel (GEMINI_API_KEY, CEREBRAS_API_KEY, GROQ_API_KEY oder OPENROUTER_API_KEY) in den Actions-Geheimnissen"); process.exit(2); }

/* --- Hilfen: Shell, GitHub --- */
function sh(befehl, args, opt = {}) {
  const r = spawnSync(befehl, args, { cwd: WURZEL, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: opt.zeit || 15 * 60 * 1000, env: { ...E, ...(opt.env || {}) } });
  return { code: r.status == null ? 1 : r.status, aus: (r.stdout || "") + (r.stderr || "") };
}
async function gh(pfad, opt = {}) {
  const r = await fetch((E.GITHUB_API || "https://api.github.com") + "/repos/" + REPO + pfad, { method: opt.method || "GET", body: opt.body ? JSON.stringify(opt.body) : undefined,
    headers: { authorization: "Bearer " + E.GITHUB_TOKEN, accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28", ...(opt.body ? { "content-type": "application/json" } : {}) } });
  const j = await r.json().catch(() => null);
  if (!r.ok && !(opt.ok || []).includes(r.status)) throw new Error("GitHub " + r.status + " " + pfad + ": " + (j && j.message));
  return j;
}

/* --- Leitplanken für Pfade --- */
const GESPERRT = [/^\.github\//, /^\.git\//, /^website\//, /^funktionen\//, /^fragen\//, /^node_modules\//, /^index\.html$/, /^website\.zip$/,
  /^netlify\/functions\/ki\/(material|projekt)\.mjs$/, /(^|\/)\.env/, /geheim|secret|\.pem$|\.key$/i];
function pfadPruefen(p, schreiben) {
  const rel = path.posix.normalize(String(p || "").replace(/\\/g, "/")).replace(/^\.?\/+/, "");
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) throw new Error("Pfad außerhalb des Repositorys");
  if (schreiben && GESPERRT.some((r) => r.test(rel))) throw new Error("Diese Datei darf der Agent nicht ändern (erzeugt, Workflow oder geheim): " + rel);
  return rel;
}

/* --- Werkzeuge --- */
let geaendert = new Set(), letztePruefung = null;
const WERKZEUGE = {
  liste: { beschreibung: "Listet Dateien im Repository (git ls-files) unter einem Pfad.", parameter: { pfad: { type: "string" } },
    run: ({ pfad = "" }) => { const r = sh("git", ["ls-files", "--", pfad ? pfadPruefen(pfad) : "."]); const z = r.aus.trim().split("\n").filter(Boolean); return z.slice(0, 300).join("\n") + (z.length > 300 ? "\n… (" + z.length + " Dateien)" : ""); } },
  lesen: { beschreibung: "Liest eine Datei mit Zeilennummern. von/bis für Ausschnitte (höchstens 300 Zeilen auf einmal).", parameter: { pfad: { type: "string" }, von: { type: "integer" }, bis: { type: "integer" } }, pflicht: ["pfad"],
    run: ({ pfad, von, bis }) => { const rel = pfadPruefen(pfad); const z = fs.readFileSync(path.join(WURZEL, rel), "utf8").split("\n"); const a = Math.max(1, von || 1), b = Math.min(z.length, bis || a + 299, a + 299);
      return rel + " (" + z.length + " Zeilen), Zeilen " + a + "–" + b + ":\n" + z.slice(a - 1, b).map((x, i) => (a + i) + ": " + x).join("\n").slice(0, 24000); } },
  suchen: { beschreibung: "Sucht mit einem regulären Ausdruck in den Dateien (git grep). Gibt Datei:Zeile:Text zurück.", parameter: { muster: { type: "string" }, pfad: { type: "string" } }, pflicht: ["muster"],
    run: ({ muster, pfad }) => { const r = sh("git", ["grep", "-n", "-I", "-E", "--", String(muster).slice(0, 200), ...(pfad ? [pfadPruefen(pfad)] : [])]); const z = r.aus.trim().split("\n").filter(Boolean); return z.length ? z.slice(0, 80).map((x) => x.slice(0, 300)).join("\n") + (z.length > 80 ? "\n… (" + z.length + " Treffer)" : "") : "Keine Treffer."; } },
  ersetzen: { beschreibung: "Ersetzt in einer Datei genau eine Stelle: alt muss genau einmal vorkommen (mit Leerzeichen und Zeilenumbrüchen). Für alle Änderungen an bestehenden Dateien.", parameter: { pfad: { type: "string" }, alt: { type: "string" }, neu: { type: "string" } }, pflicht: ["pfad", "alt", "neu"],
    run: ({ pfad, alt, neu }) => { const rel = pfadPruefen(pfad, true), datei = path.join(WURZEL, rel), s = fs.readFileSync(datei, "utf8"); const n = s.split(alt).length - 1;
      if (n !== 1) throw new Error("alt kommt " + n + "-mal vor. Nimm mehr umgebenden Text (genau wie in der Datei).");
      fs.writeFileSync(datei, s.replace(alt, () => neu)); geaendert.add(rel); return "Ersetzt in " + rel + "."; } },
  schreiben: { beschreibung: "Legt eine neue Datei an oder überschreibt eine kleine (bis 200 Zeilen). Große bestehende Dateien nur mit „ersetzen“ ändern.", parameter: { pfad: { type: "string" }, inhalt: { type: "string" } }, pflicht: ["pfad", "inhalt"],
    run: ({ pfad, inhalt }) => { const rel = pfadPruefen(pfad, true), datei = path.join(WURZEL, rel);
      if (fs.existsSync(datei) && fs.readFileSync(datei, "utf8").split("\n").length > 200) throw new Error("Datei ist groß. Bitte mit „ersetzen“ ändern.");
      fs.mkdirSync(path.dirname(datei), { recursive: true }); fs.writeFileSync(datei, String(inhalt)); geaendert.add(rel); return "Geschrieben: " + rel + " (" + String(inhalt).split("\n").length + " Zeilen)."; } },
  pruefen: { beschreibung: "Baut und prüft. art \"schnell\": Bauen + Kern-Tests der KI (1 Minute). art \"voll\": alle Tests inklusive Layout-Prüfung auf Handy und Desktop (mehrere Minuten). Vor „fertig“ immer \"voll\".", parameter: { art: { type: "string", enum: ["schnell", "voll"] } },
    run: ({ art = "schnell" }) => { const r = E.KI_TEST_PRUEFEN ? sh("bash", ["-c", E.KI_TEST_PRUEFEN]) : sh("bash", ["tests/ci.sh", art === "voll" ? "voll" : "schnell"]); letztePruefung = { art, ok: r.code === 0, bei: geaendert.size };
      const z = r.aus.trim().split("\n"); return (r.code === 0 ? "GRÜN" : "ROT (Code " + r.code + ")") + "\n" + z.filter((x) => /FEHLER|Error|error|ABBRUCH|Traceback|bestanden|Funde|ok\b/i.test(x)).slice(-60).join("\n").slice(0, 9000); } },
  fertig: { beschreibung: "Beendet die Arbeit. titel: kurzer Titel der Änderung, zusammenfassung: was geändert wurde und warum (Deutsch, für Fabian, ohne Fachjargon).", parameter: { titel: { type: "string" }, zusammenfassung: { type: "string" } }, pflicht: ["titel", "zusammenfassung"], run: () => "ok" },
};
const TOOLS = Object.entries(WERKZEUGE).map(([name, w]) => ({ type: "function", function: { name, description: w.beschreibung, parameters: { type: "object", properties: w.parameter, required: w.pflicht || [] } } }));

/* --- Anweisungen --- */
function anweisungen() {
  const plan = fs.existsSync("Bauplan.md") ? fs.readFileSync("Bauplan.md", "utf8") : "";
  const abschnitt = (titel) => { const i = plan.indexOf("## " + titel); if (i < 0) return ""; const j = plan.indexOf("\n## ", i + 4); return plan.slice(i, j < 0 ? undefined : j).slice(0, 5000); };
  return `Du bist der Programmier-Agent von Fabians Lern-Website „Fabians Klausurtrainer“ und ihrer KI-Zentrale. Du setzt einen Auftrag im Repository um.
Arbeitsweise: 1) Verstehen, 2) betroffene Stellen mit „suchen“ und „liste“ finden, 3) nur die nötigen Ausschnitte „lesen“, 4) mit „ersetzen“ kleine, gezielte Änderungen machen (neue Dateien mit „schreiben“), 5) „pruefen“ schnell, Fehler beheben, 6) „pruefen“ voll, 7) „fertig“.
Regeln:
- Ändere nur Quellen. Erzeugte Dateien (index.html, website/, fragen/, funktionen/, material.mjs, projekt.mjs) entstehen beim Bauen.
- Kommentare und Texte auf Deutsch. Wenig Text im Layout. Abkürzungen (FD1, FW1, BW-A …) nie ohne ausgeschriebenen Namen. Keine Fragen zu Folienaufbau oder Organisatorischem.
- Alles muss auf dem Handy (360/390 px) und am PC, hell und dunkel, ohne Text außerhalb von Kästen funktionieren (tests/layout_qa.js, tests/ki_layout.js).
- Neue Fähigkeiten der KI als Erweiterung: Datei netlify/functions/ki/plugins/<name>.mjs nach dem Muster von rechner.mjs, Eintrag in plugins/index.mjs, Prüfungen in tests/ki_kern_test.mjs.
- Sicherheit: Anmeldung, Zugangsstufen und Schlüssel in netlify/functions/ki/kern.mjs nicht aufweichen. Nie Geheimnisse in Dateien schreiben. Keine kostenpflichtigen Dienste einbauen.
- Halte Änderungen klein und passend zum bestehenden Stil. Wenn der Auftrag unklar ist: das Naheliegende umsetzen und die Annahme in „fertig“ nennen.
- Aktualisiere Bauplan.md (Abschnitt und Änderungsprotokoll), wenn sich Aufbau oder Abläufe ändern.

${abschnitt("In drei Sätzen")}
${abschnitt("Aufbau der App (Version 5)")}
${abschnitt("KI-Zentrale und KI-Chat (ab Version 5.7)")}`;
}

/* --- Modell fragen (mit Wechsel bei Limit oder Ausfall) --- */
let modellNr = 0, tokens = 0;
const genutzt = new Set();
async function frage(nachrichten) {
  for (let versuch = 0; versuch < MODELLE.length * 2; versuch++) {
    const m = MODELLE[modellNr % MODELLE.length];
    const ziel = m.kleinerKontext ? kuerzen(nachrichten, 6000) : nachrichten;
    try {
      const r = await fetch(m.url, { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + m.key },
        body: JSON.stringify({ model: m.modell, messages: ziel, tools: TOOLS, tool_choice: "auto", temperature: 0.2, ...(m.extra || {}) }), signal: AbortSignal.timeout(180000) });
      const j = await r.json().catch(() => null);
      if (!r.ok) { log(m.name, "HTTP", r.status, JSON.stringify(j).slice(0, 300)); modellNr++; if (r.status === 429) await new Promise((x) => setTimeout(x, 20000)); continue; }
      tokens += (j.usage && j.usage.total_tokens) || 0; genutzt.add(m.name);
      return j.choices[0].message;
    } catch (e) { log(m.name, "Fehler", e.message); modellNr++; }
  }
  throw new Error("Kein Modell erreichbar");
}
// Groq hat nur 8000 Tokens pro Minute: ältere Werkzeug-Ergebnisse werden gekürzt.
function kuerzen(nachrichten, budget) {
  const aus = nachrichten.map((n) => ({ ...n }));
  for (let i = 1; i < aus.length - 4 && JSON.stringify(aus).length / 3.5 > budget; i++) if (aus[i].role === "tool" && aus[i].content.length > 300) aus[i].content = aus[i].content.slice(0, 300) + " … [gekürzt]";
  return aus;
}
// Lange Läufe: alte Werkzeug-Ergebnisse kürzen, damit der Kontext klein bleibt (wie graphify: nur das Nötige lesen).
function verdichten(nachrichten) {
  const tools = nachrichten.map((n, i) => (n.role === "tool" ? i : -1)).filter((i) => i >= 0);
  for (const i of tools.slice(0, -8)) if (nachrichten[i].content.length > 400) nachrichten[i].content = nachrichten[i].content.slice(0, 400) + " … [älteres Ergebnis gekürzt]";
}

/* --- Ablauf --- */
async function main() {
  const issue = await gh("/issues/" + NR);
  const kommentare = (await gh("/issues/" + NR + "/comments?per_page=50")).filter((k) => /^\/ki\b/.test(k.body || "") && k.user && k.user.login === REPO.split("/")[0]);
  const auftrag = "AUFTRAG #" + NR + ": " + issue.title + "\n\n" + (issue.body || "") + (kommentare.length ? "\n\nNACHBESSERUNGEN (neueste zuletzt):\n" + kommentare.map((k) => "- " + k.body.replace(/^\/ki\s*/, "")).join("\n") : "");
  sh("git", ["config", "user.name", "KI-Agent"]); sh("git", ["config", "user.email", "ki-agent@users.noreply.github.com"]);
  const vorhanden = sh("git", ["ls-remote", "--exit-code", "--heads", "origin", ZWEIG]).code === 0;
  if (vorhanden) { sh("git", ["fetch", "origin", ZWEIG]); sh("git", ["checkout", "-B", ZWEIG, "origin/" + ZWEIG]); } else sh("git", ["checkout", "-B", ZWEIG]);
  log("Auftrag", NR, vorhanden ? "(weiter auf bestehendem Zweig)" : "(neuer Zweig)", "Modelle:", MODELLE.map((m) => m.name).join(", "));
  const nachrichten = [{ role: "system", content: anweisungen() }, { role: "user", content: auftrag + (vorhanden ? "\n\nAuf dem Zweig liegt schon eine frühere Fassung. Prüfe sie und bessere nach." : "") }];
  let ende = null;
  for (let schritt = 1; schritt <= MAX_SCHRITTE && tokens < MAX_TOKENS && !ende; schritt++) {
    verdichten(nachrichten);
    const msg = await frage(nachrichten);
    nachrichten.push({ ...msg, content: msg.content || "" });
    const aufrufe = msg.tool_calls || [];
    if (!aufrufe.length) { nachrichten.push({ role: "user", content: "Nutze die Werkzeuge. Wenn du fertig bist: erst „pruefen“ mit art \"voll\", dann „fertig“." }); continue; }
    for (const c of aufrufe.slice(0, 5)) {
      const w = WERKZEUGE[c.function && c.function.name]; let args = {}, erg;
      try { args = JSON.parse(c.function.arguments || "{}"); erg = w ? String(await w.run(args)) : "Unbekanntes Werkzeug"; } catch (e) { erg = "FEHLER: " + e.message; }
      log("Schritt", schritt, c.function && c.function.name, JSON.stringify(args).slice(0, 160), "→", erg.split("\n")[0].slice(0, 120));
      if (c.function && c.function.name === "fertig" && w) ende = args;
      nachrichten.push({ role: "tool", tool_call_id: c.id, content: erg });
    }
  }
  const status = sh("git", ["status", "--porcelain"]).aus.trim();
  if (!status) { await gh("/issues/" + NR + "/comments", { method: "POST", body: { body: "Der Agent hat nichts geändert." + (ende ? "\n\n" + ende.zusammenfassung : "") } }); return; }
  if (!letztePruefung || letztePruefung.art !== "voll" || letztePruefung.bei !== geaendert.size) WERKZEUGE.pruefen.run({ art: "voll" });
  const gruen = !!(letztePruefung && letztePruefung.ok);
  const titel = String((ende && ende.titel) || issue.title).slice(0, 120), text = String((ende && ende.zusammenfassung) || "Der Agent hat die Schritte aufgebraucht, bevor er fertig war.");
  sh("git", ["add", "-A"]);
  sh("git", ["commit", "-m", titel + " (Auftrag #" + NR + ")\n\n" + text + "\n\nKI-Agent · " + [...genutzt].join(", ")]);
  const push = sh("git", ["push", "-f", "origin", ZWEIG]);
  if (push.code) throw new Error("Push fehlgeschlagen: " + push.aus.slice(-500));
  let vorschau = null;
  if (E.NETLIFY_AUTH_TOKEN && E.NETLIFY_SITE_ID && gruen) {
    const d = sh("npx", ["--yes", "netlify-cli@27.16.1", "deploy", "--dir", "website", "--functions", "netlify/functions", "--alias", "ki-" + NR, "--site", E.NETLIFY_SITE_ID, "--json"]);
    try { vorschau = JSON.parse(d.aus.slice(d.aus.indexOf("{"))).deploy_url; } catch (e) { log("Vorschau fehlgeschlagen", d.aus.slice(-400)); }
  }
  const dateien = sh("git", ["diff", "--name-only", "origin/main...HEAD"]).aus.trim().split("\n").filter(Boolean);
  const heikel = dateien.filter((d) => /netlify\/functions\/ki\/kern\.mjs|firestore\.rules|src\/app\/30-speicher\.js/.test(d));
  const body = "Auftrag #" + NR + "\n\n" + text + "\n\n**Tests:** " + (gruen ? "grün" : "ROT") + (vorschau ? "\n**Vorschau:** " + vorschau + " (Anmeldung mit Google geht auf der Vorschau nicht)" : "") +
    "\n\n**Geänderte Dateien:**\n" + dateien.map((d) => "- `" + d + "`").join("\n") + (heikel.length ? "\n\n⚠️ Sicherheitsrelevante Dateien geändert: " + heikel.join(", ") + ". Bitte genau ansehen." : "") +
    "\n\n_KI-Agent mit " + [...genutzt].join(", ") + ", " + Math.round(tokens / 1000) + "k Tokens._";
  const offen = await gh("/pulls?state=open&head=" + REPO.split("/")[0] + ":" + encodeURIComponent(ZWEIG));
  const pr = offen.length ? await gh("/pulls/" + offen[0].number, { method: "PATCH", body: { title: titel, body } }) : await gh("/pulls", { method: "POST", body: { title: titel, head: ZWEIG, base: "main", body, draft: !gruen } });
  await gh("/issues/" + pr.number + "/labels", { method: "POST", body: { labels: [gruen ? "tests-gruen" : "tests-rot"] } });
  await gh("/issues/" + pr.number + "/labels/" + (gruen ? "tests-rot" : "tests-gruen"), { method: "DELETE", ok: [404] });
  await gh("/issues/" + NR + "/comments", { method: "POST", body: { body: (gruen ? "Fertig, Tests grün: " : "Fertig, aber Tests rot: ") + pr.html_url + (vorschau ? "\nVorschau: " + vorschau : "") + "\n\n" + text } });
  log("Pull Request", pr.html_url, gruen ? "grün" : "rot");
}
main().catch(async (e) => {
  console.error(e);
  try { await gh("/issues/" + NR + "/comments", { method: "POST", body: { body: "Der Agent ist abgebrochen: " + String(e.message).slice(0, 500) } }); } catch (x) {}
  process.exit(1);
});
