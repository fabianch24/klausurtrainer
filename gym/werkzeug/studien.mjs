// Kraftbuch-Studien: Metaanalysen zu Kraft und Muskelaufbau aus PubMed, verständlich auf Deutsch.
// 1. Kernliste (gym/studien/quellen.json) ergänzen. 2. Höchstens alle 6 Tage PubMed nach neuen Metaanalysen durchsuchen.
// 2b. Ab Kraftbuch 3.17 (Fabian: „mehr Studien hinzufügen“): einmal am Tag eine Rückschau auf ältere Metaanalysen (nach Relevanz, jeden Tag die nächsten 40 Treffer).
// 4. Ab 3.17 (Fabian: „auf Englisch ist der Bereich für dein Training trotzdem deutsch“): jede Zusammenfassung zusätzlich auf Englisch (Feld en).
// 3. Titel und Abstract holen, kostenlose KI fasst zusammen (Gemini, Ersatz Cloudflare, Groq, OpenRouter),
//    eine zweite KI prüft jede Zahl und Aussage gegen den Abstract. Nur Geprüftes kommt in gym/studien/studien.json.
// Aufruf im Ablauf .github/workflows/gym.yml: node gym/werkzeug/studien.mjs (Zeitbudget STUDIEN_MINUTEN, Standard 12)
import fs from "node:fs";
import path from "node:path";
import { frage } from "../../werkzeug/vorlesung/neu.mjs";

const HIER = path.dirname(new URL(import.meta.url).pathname), GYM = path.join(HIER, "..");
const EUTILS = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/";
const SCHREIBER = ["gemini-3.6-flash", "gemini-flash-latest", "gemini-3.5-flash", "gemini-2.5-flash"];
const PRUEFER = ["gemini-2.5-flash", "gemini-3.5-flash-lite", "gemini-flash-lite-latest"]; // nur wenn Cloudflare fehlt
const NEU_PRO_LAUF = 15, ENGLISCH_PRO_LAUF = 20, RUECKSCHAU = 80, // ab 3.20 mehr Studien (Fabian: „mehr Studien in die App“)
  MAX_VERSUCHE = 3, FASSUNG = 2, UPDATES_PRO_LAUF = 10; // FASSUNG: Stand der Schreibregeln, ältere Einträge werden nach und nach neu geschrieben

/* ---------- PubMed ---------- */
const entity = (s) => String(s || "").replace(/<[^>]+>/g, "").replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const eins = (xml, re) => { const m = xml.match(re); return m ? entity(m[1]) : ""; };
// Zerlegt die XML-Antwort von efetch in Artikel: Nummer, Titel, Abstract (mit Abschnittsnamen), Zeitschrift, Jahr, Autoren, DOI, Typen
export function pubmedAus(xml) {
  return String(xml).split(/<PubmedArticle>/).slice(1).map((a) => {
    const abstract = [...a.matchAll(/<AbstractText([^>]*)>([\s\S]*?)<\/AbstractText>/g)].map((m) => { const l = (m[1].match(/Label="([^"]+)"/) || [])[1]; return (l ? l.charAt(0) + l.slice(1).toLowerCase() + ": " : "") + entity(m[2]); }).join("\n");
    const autoren = [...a.matchAll(/<Author[ >][\s\S]*?<\/Author>/g)].map((m) => { const n = eins(m[0], /<LastName>([\s\S]*?)<\/LastName>/), i = eins(m[0], /<Initials>([\s\S]*?)<\/Initials>/); return n ? n + (i ? " " + i : "") : eins(m[0], /<CollectiveName>([\s\S]*?)<\/CollectiveName>/); }).filter(Boolean);
    const datum = (a.match(/<PubDate>([\s\S]*?)<\/PubDate>/) || [])[1] || "", jahr = +((datum.match(/(19|20)\d\d/) || [])[0] || 0);
    return { pmid: eins(a, /<PMID[^>]*>(\d+)<\/PMID>/), titel: eins(a, /<ArticleTitle>([\s\S]*?)<\/ArticleTitle>/), abstract,
      journal: eins(a, /<ISOAbbreviation>([\s\S]*?)<\/ISOAbbreviation>/) || eins(a, /<Title>([\s\S]*?)<\/Title>/), jahr,
      autoren: autoren.length > 3 ? autoren.slice(0, 3).join(", ") + " u. a." : autoren.join(", "),
      doi: eins(a, /<ArticleId IdType="doi">([\s\S]*?)<\/ArticleId>/) || eins(a, /<ELocationID EIdType="doi"[^>]*>([\s\S]*?)<\/ELocationID>/),
      typen: [...a.matchAll(/<PublicationType[^>]*>([\s\S]*?)<\/PublicationType>/g)].map((m) => entity(m[1])) };
  }).filter((x) => x.pmid);
}
// Vorauswahl ohne KI: nur Übersichtsarbeiten mit Abstract, keine Patienten, Kinder oder Tierversuche (spart Anfragen)
const NICHT = /cancer|tumou?r|stroke|cardiac|heart failure|coronary|copd|pulmonary|kidney|renal|dialysis|diabet|hiv|parkinson|sclerosis|dementia|osteoarthritis|arthroplasty|fracture|surgery|injur|patient|rehabilitat|children|child|adolescen|paediatric|pediatric|youth|school|rats?\b|mice|mouse|pregnan|postpartum|sarcopeni|frail|obes|depress|schizophren|autism|cerebral palsy|spinal cord/i;
export function vorfilter(a) {
  if (!a.abstract || a.abstract.length < 400) return "kein Abstract";
  if (!a.typen.some((t) => /meta-analysis|systematic review/i.test(t)) && !/meta-?analy|meta-?regression/i.test(a.titel)) return "keine Übersichtsarbeit";
  if (NICHT.test(a.titel)) return "Patienten, Kinder oder Tiere";
  return "";
}

/* ---------- KI ---------- */
const THEMEN_TEXT = "volumen (Trainingsvolumen, Sätze pro Woche), frequenz (wie oft pro Woche), last (Gewicht, Wiederholungsbereich, Training mit Blutflussrestriktion), versagen (Nähe zum Muskelversagen), pausen (Satzpausen), bewegung (Bewegungsumfang), tempo (Tempo, exzentrisch und konzentrisch), uebungen (Übungsauswahl, freie Gewichte, Maschinen), programm (Trainingsplanung, Periodisierung, Satztechniken), protein (Eiweiß), supplemente (Nahrungsergänzung wie Kreatin, Koffein), ernaehrung (Kalorien, Diät), ausdauer (Ausdauer und Kraft), erholung (Schlaf, Trainingspausen), personen (Frauen, Männer, Alter), sonstiges";
const SCHREIB_SYSTEM = `Du schreibst für Fabian. Er studiert, trainiert im Fitnessstudio und ist kein Sportwissenschaftler. Du fasst eine wissenschaftliche Übersichtsarbeit (Metaanalyse oder systematisches Review) zu Krafttraining verständlich auf Deutsch zusammen.
Regeln:
- Verwende nur, was in Titel und Abstract steht. Erfinde keine Zahlen, Studien oder Ergebnisse. Steht etwas nicht im Abstract, lass es weg.
- Einfache, kurze Sätze. Erkläre Fachbegriffe beim ersten Vorkommen in Klammern, zum Beispiel Hypertrophie (Muskelwachstum). Keine Abkürzung ohne ausgeschriebene Form, also zum Beispiel „Maximalkraft (das höchste Gewicht für genau eine Wiederholung)“ statt „1RM“.
- Schreib „Muskelwachstum“ statt „Hypertrophie“, „Satz“ statt „Set“ und keine anderen englischen Wörter.
- Keine Statistikbegriffe wie p-Wert, Effektstärke (d, g, SMD), Konfidenzintervall, posterior oder signifikant. Übersetze sie in Alltagssprache, zum Beispiel „deutlich mehr“, „etwas mehr“, „kein klarer Unterschied“. Anzahl der Studien und Teilnehmenden, Prozentangaben und Mengen (Sätze, Gramm, Wiederholungen) sind erwünscht.
- Vorsichtig formulieren, wenn der Abstract vorsichtig ist: „deutet darauf hin“, „im Schnitt“. Nie „beweist“.
- Dezimalzahlen mit Komma.
Relevant ist die Arbeit, wenn sie gesunde Erwachsene (auch Ältere oder Trainierte) untersucht und es um Krafttraining, Muskelaufbau, Muskelkraft oder Einflüsse darauf geht (Ernährung, Nahrungsergänzung, Schlaf, Ausdauertraining). Nicht relevant sind Arbeiten zu Krankheiten oder Patienten, Kindern und Jugendlichen, Tierversuchen oder reiner Reha.
Themen (nimm genau eine Kennung): ${THEMEN_TEXT}.
Antworte nur mit JSON:
{"relevant": true, "grund": "nur wenn nicht relevant, ein kurzer Satz", "thema": "kennung", "art": "Metaanalyse oder Netzwerk-Metaanalyse oder Meta-Regression oder Systematisches Review", "kurz": "die Hauptaussage in einem Satz, höchstens 150 Zeichen", "ergebnis": "2 bis 4 Sätze: was untersucht und verglichen wurde, wie viele Studien und Teilnehmende (falls genannt), das Hauptergebnis mit den wichtigsten Zahlen", "praxis": "1 bis 2 Sätze in Du-Form: was das für dein Training heißt, nur was aus dem Abstract folgt", "grenzen": "1 Satz zu Einschränkungen, wenn der Abstract welche nennt, sonst leer", "studien": 0, "teilnehmer": 0}
Bei studien und teilnehmer null, wenn der Abstract keine Zahl nennt.`;
const PRUEF_SYSTEM = `Du prüfst eine deutsche Zusammenfassung einer Studie gegen den englischen Abstract. Fehler sind: eine Zahl, die nicht im Abstract steht oder falsch übertragen ist; eine Aussage, die dem Abstract widerspricht oder über ihn hinausgeht; eine umgekehrte Richtung eines Ergebnisses; eine Übertreibung (sicher statt vorläufig); ein Tipp, der nicht aus dem Abstract folgt; eine Abkürzung ohne Erklärung; Statistikbegriffe (p-Wert, Effektstärke, Konfidenzintervall, posterior, signifikant) oder englische Fachwörter wie „Set“ oder „Hypertrophie“. Stil und Wortwahl sind keine Fehler, ebenso wenig sinnvolle Vereinfachungen.
Antworte nur mit JSON: {"ok": true, "fehler": ["kurze Beschreibung je Fehler"]}`;
const quelleText = (a) => `Titel: ${a.titel}\nZeitschrift: ${a.journal}, ${a.jahr}\nPublikationstyp: ${a.typen.join(", ")}\nAbstract:\n${a.abstract}`;

async function cloudflare(K, system, text) {
  const key = K.env.CLOUDFLARE_API_TOKEN, konto = String(K.env.CLOUDFLARE_ACCOUNT_ID || "").trim();
  if (!key || !/^[A-Za-z0-9_-]{6,64}$/.test(konto)) throw new Error("Cloudflare nicht eingerichtet");
  const r = await K.holen("https://api.cloudflare.com/client/v4/accounts/" + konto + "/ai/v1/chat/completions", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + key },
    body: JSON.stringify({ model: "@cf/openai/gpt-oss-120b", messages: [{ role: "system", content: system }, { role: "user", content: text }], max_tokens: 3000 }), signal: AbortSignal.timeout(180000) });
  const t = await r.text(); if (!r.ok) throw new Error("Cloudflare: HTTP " + r.status);
  const roh = ((JSON.parse(t).choices || [])[0] || {}).message?.content || "", m = String(roh).match(/\{[\s\S]*\}/);
  if (!m) throw new Error("Cloudflare: kein JSON"); return { daten: JSON.parse(m[0]), modell: "cloudflare/gpt-oss-120b" };
}
// Zweite Meinung: möglichst eine andere Modellfamilie als die Zusammenfassung
async function pruefen(K, a, z, schreiber) {
  const text = "Abstract:\n" + a.abstract + "\n\nZusammenfassung:\n" + JSON.stringify({ kurz: z.kurz, ergebnis: z.ergebnis, praxis: z.praxis, grenzen: z.grenzen, studien: z.studien, teilnehmer: z.teilnehmer }, null, 1);
  if (!/^cloudflare/.test(schreiber)) { try { return await cloudflare(K, PRUEF_SYSTEM, text); } catch (e) { K.log("Prüfung über Gemini, weil " + e.message); } }
  return frage(K, { modelle: PRUEFER, system: PRUEF_SYSTEM, text, maxTokens: 4000 });
}
const kurzText = (s, n) => { s = String(s || "").replace(/[‐‑]/g, "-").replace(/[  ]/g, " ").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, "") + " …" : s; };
const zahlOderNull = (x) => (Number.isFinite(+x) && +x > 0 ? Math.round(+x) : null);
export function eintragAus(a, z, { thema, kern, heute, ki, pruefer, themen }) {
  return { pmid: a.pmid, doi: a.doi || null, titel: a.titel, autoren: a.autoren, jahr: a.jahr, journal: a.journal,
    art: ["Metaanalyse", "Netzwerk-Metaanalyse", "Meta-Regression", "Systematisches Review"].includes(z.art) ? z.art : "Metaanalyse",
    thema: thema || (themen.includes(z.thema) ? z.thema : "sonstiges"), kern: !!kern,
    kurz: kurzText(z.kurz, 170), ergebnis: kurzText(z.ergebnis, 900), praxis: kurzText(z.praxis, 400), grenzen: kurzText(z.grenzen, 300),
    studien: zahlOderNull(z.studien), teilnehmer: zahlOderNull(z.teilnehmer), aufgenommen: heute, ki, pruefer, fassung: FASSUNG };
}
// Eine Arbeit: zusammenfassen, prüfen, bei Fehlern einmal mit den Fehlern nachbessern und erneut prüfen
async function bearbeite(K, a, { thema, kern, heute, themen }) {
  let hinweis = "", letzteFehler = [];
  for (let runde = 0; runde < 2; runde++) {
    const s = await frage(K, { modelle: SCHREIBER, system: SCHREIB_SYSTEM, text: quelleText(a) + (thema ? "\n\nVorgegebenes Thema: " + thema : "") + hinweis, maxTokens: 6000 });
    const z = s.daten || {};
    if (!thema && z.relevant === false) return { abgelehnt: "KI: " + kurzText(z.grund || "nicht relevant", 160) };
    if (!z.kurz || !z.ergebnis || !z.praxis) { hinweis = "\n\nDeine letzte Antwort war unvollständig. Fülle kurz, ergebnis und praxis aus."; continue; }
    const p = await pruefen(K, a, z, s.modell), urteil = p.daten || {};
    if (urteil.ok === true || (Array.isArray(urteil.fehler) && !urteil.fehler.length && urteil.ok !== false)) return { eintrag: eintragAus(a, z, { thema, kern, heute, ki: s.modell, pruefer: p.modell, themen }) };
    letzteFehler = (urteil.fehler || []).map(String).slice(0, 6);
    hinweis = "\n\nEine Prüfung hat in deiner ersten Fassung diese Fehler gefunden. Schreibe die Zusammenfassung neu und vermeide sie:\n- " + letzteFehler.join("\n- ");
  }
  return { fehler: "Prüfung nicht bestanden: " + kurzText(letzteFehler.join("; "), 300) };
}

// Englische Fassung: nur übersetzen, nichts hinzufügen (die deutsche Fassung ist bereits gegen den Abstract geprüft)
const EN_SYSTEM = `Translate the German summary of a sports science review into clear, simple English for a gym-goer. Translate only; do not add, drop or change any number or claim.
Keep "you" form in "praxis". Use decimal points instead of commas. Answer only with JSON: {"kurz": "...", "ergebnis": "...", "praxis": "...", "grenzen": "..."} (grenzen empty if empty in German).`;
async function englisch(K, e) {
  const s = await frage(K, { modelle: SCHREIBER, system: EN_SYSTEM, text: JSON.stringify({ kurz: e.kurz, ergebnis: e.ergebnis, praxis: e.praxis, grenzen: e.grenzen || "" }), maxTokens: 3000 });
  const z = s.daten || {};
  if (!z.kurz || !z.ergebnis || !z.praxis) throw new Error("Übersetzung unvollständig");
  return { kurz: kurzText(z.kurz, 190), ergebnis: kurzText(z.ergebnis, 1000), praxis: kurzText(z.praxis, 450), grenzen: kurzText(z.grenzen, 330) };
}

/* ---------- Ablauf ---------- */
export async function lauf(K) {
  const gym = K.gym || GYM, quellen = JSON.parse(fs.readFileSync(path.join(gym, "studien", "quellen.json"), "utf8")), zielDatei = path.join(gym, "studien", "studien.json");
  const D = fs.existsSync(zielDatei) ? JSON.parse(fs.readFileSync(zielDatei, "utf8")) : { stand: null, gesucht: null, eintraege: [], offen: {}, abgelehnt: {} };
  D.offen = D.offen || {}; D.abgelehnt = D.abgelehnt || {};
  const themen = quellen.themen.map((t) => t[0]), da = new Set(D.eintraege.map((e) => e.pmid)), heute = new Date(K.jetzt()).toISOString().slice(0, 10);
  const frist = K.jetzt() + (Number(K.env.STUDIEN_MINUTEN) || 12) * 60000, bericht = [];
  const erlaubt = (pmid) => !da.has(pmid) && !D.abgelehnt[pmid] && (!D.offen[pmid] || D.offen[pmid].versuche < MAX_VERSUCHE);
  // Aufgaben: zuerst fehlende Kernarbeiten, dann (höchstens alle 6 Tage) neue Treffer der PubMed-Suche
  const aufgaben = quellen.kern.filter(([p]) => erlaubt(p)).map(([pmid, thema]) => ({ pmid, thema, kern: true }));
  // ältere Fassungen nach den fehlenden Kernarbeiten neu schreiben (Datum der Aufnahme bleibt)
  aufgaben.push(...D.eintraege.filter((e) => (e.fassung || 1) < FASSUNG && (e.neuVersuche || 0) < MAX_VERSUCHE).slice(0, UPDATES_PRO_LAUF).map((e) => ({ pmid: e.pmid, thema: e.thema, kern: e.kern, alt: e })));
  let gesucht = false;
  if (!D.gesucht || K.jetzt() - Date.parse(D.gesucht) > 6 * 86400000) {
    try {
      const r = await K.holen(EUTILS + "esearch.fcgi?db=pubmed&retmode=json&retmax=40&sort=pub_date&datetype=edat&reldate=" + (D.gesucht ? 45 : 120) + "&term=" + encodeURIComponent(quellen.suche));
      const ids = (((await r.json()) || {}).esearchresult || {}).idlist || [];
      const neu = ids.filter((p) => erlaubt(p) && !aufgaben.some((x) => x.pmid === p)).slice(0, 15);
      aufgaben.push(...neu.map((pmid) => ({ pmid, thema: null, kern: false }))); gesucht = true;
      K.log("PubMed-Suche: " + ids.length + " Treffer, " + neu.length + " neu");
    } catch (e) { K.log("PubMed-Suche fehlgeschlagen: " + e.message); }
  }
  // Rückschau: einmal am Tag die nächsten 40 älteren Treffer nach Relevanz (am Ende der Liste wieder von vorn)
  let rueckschau = false;
  const R = D.rueckschau || { tag: null, start: 0 };
  if (R.tag !== heute) {
    try {
      const r = await K.holen(EUTILS + "esearch.fcgi?db=pubmed&retmode=json&sort=relevance&retmax=" + RUECKSCHAU + "&retstart=" + (R.start || 0) + "&term=" + encodeURIComponent(quellen.suche));
      const ids = (((await r.json()) || {}).esearchresult || {}).idlist || [];
      const neu = ids.filter((p) => erlaubt(p) && !aufgaben.some((x) => x.pmid === p)).slice(0, 15);
      aufgaben.push(...neu.map((pmid) => ({ pmid, thema: null, kern: false })));
      D.rueckschau = { tag: heute, start: ids.length < RUECKSCHAU ? 0 : (R.start || 0) + RUECKSCHAU }; rueckschau = true;
      K.log("Rückschau ab " + (R.start || 0) + ": " + ids.length + " Treffer, " + neu.length + " neu");
    } catch (e) { K.log("Rückschau fehlgeschlagen: " + e.message); }
  }
  const ohneEnglisch = () => D.eintraege.filter((e) => !e.en && (e.enVersuche || 0) < MAX_VERSUCHE);
  if (!aufgaben.length && !ohneEnglisch().length) { K.log("Nichts zu tun."); if (gesucht || rueckschau) { if (gesucht) D.gesucht = new Date(K.jetzt()).toISOString(); K.schreibe(zielDatei, D); } return { neu: 0, bericht }; }
  // Titel und Abstracts in Blöcken holen (PubMed erlaubt 3 Anfragen pro Sekunde ohne Schlüssel)
  const artikel = new Map();
  for (let i = 0; i < aufgaben.length; i += 20) {
    const ids = aufgaben.slice(i, i + 20).map((x) => x.pmid).join(",");
    try { const r = await K.holen(EUTILS + "efetch.fcgi?db=pubmed&retmode=xml&rettype=abstract&id=" + ids); for (const a of pubmedAus(await r.text())) artikel.set(a.pmid, a); }
    catch (e) { K.log("PubMed-Abruf fehlgeschlagen: " + e.message); }
    await K.warte(400);
  }
  let neueGeprueft = 0, neu = 0;
  const arbeite = async (x) => {
    const a = artikel.get(x.pmid); if (!a) return;
    if (!x.kern && !x.alt) { const v = vorfilter(a); if (v) { D.abgelehnt[a.pmid] = v; return; } if (neueGeprueft >= NEU_PRO_LAUF) return; neueGeprueft++; }
    if (K.jetzt() > frist) return;
    try {
      const e = await bearbeite(K, a, { thema: x.thema, kern: x.kern, heute, themen });
      if (e.eintrag && x.alt) { D.eintraege[D.eintraege.indexOf(x.alt)] = { ...e.eintrag, aufgenommen: x.alt.aufgenommen || heute }; neu++; bericht.push("Neu geschrieben: " + a.autoren.split(",")[0] + " " + a.jahr); }
      else if (e.eintrag) { D.eintraege.push(e.eintrag); da.add(a.pmid); delete D.offen[a.pmid]; neu++; bericht.push((x.kern ? "Kern" : "Neu") + ": " + a.autoren.split(",")[0] + " " + a.jahr + " – " + e.eintrag.kurz); }
      else if (x.alt) { x.alt.neuVersuche = (x.alt.neuVersuche || 0) + 1; K.log(a.pmid + ": Neufassung nicht bestanden, die alte bleibt"); }
      else if (e.abgelehnt) { D.abgelehnt[a.pmid] = e.abgelehnt; }
      else { D.offen[a.pmid] = { versuche: ((D.offen[a.pmid] || {}).versuche || 0) + 1, grund: e.fehler }; K.log(a.pmid + ": " + e.fehler); }
    } catch (err) { if (x.alt) { x.alt.neuVersuche = (x.alt.neuVersuche || 0) + (/HTTP 4\d\d|kein JSON/.test(err.message) ? 1 : 0); K.log(a.pmid + ": " + err.message); return; } D.offen[a.pmid] = { versuche: ((D.offen[a.pmid] || {}).versuche || 0) + (/HTTP 4\d\d|kein JSON/.test(err.message) ? 1 : 0), grund: kurzText(err.message, 200) }; K.log(a.pmid + ": " + err.message); }
  };
  // drei gleichzeitig, damit das Kontingent pro Minute reicht und der Lauf kurz bleibt
  const warteschlange = [...aufgaben];
  await Promise.all([0, 1, 2].map(async () => { while (warteschlange.length && K.jetzt() < frist) await arbeite(warteschlange.shift()); }));
  // Englische Fassung für Einträge ohne (neue zuerst übersetzt, weil sie hinten stehen und alte schon eine haben)
  let englische = 0;
  for (const e of ohneEnglisch().slice(0, ENGLISCH_PRO_LAUF)) {
    if (K.jetzt() > frist) break;
    try { e.en = await englisch(K, e); delete e.enVersuche; englische++; } catch (err) { e.enVersuche = (e.enVersuche || 0) + 1; K.log(e.pmid + ": Englisch fehlgeschlagen, " + err.message); }
  }
  if (englische) bericht.push(englische + " Zusammenfassungen auf Englisch");
  D.eintraege.sort((a, b) => themen.indexOf(a.thema) - themen.indexOf(b.thema) || (b.kern - a.kern) || b.jahr - a.jahr);
  D.stand = new Date(K.jetzt()).toISOString(); if (gesucht) D.gesucht = D.stand;
  K.schreibe(zielDatei, D);
  K.log("Fertig: " + neu + " neu, " + D.eintraege.length + " insgesamt, " + Object.keys(D.offen).length + " offen.");
  return { neu: neu + englische, bericht };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const K = { env: process.env, holen: fetch, warte: (ms) => new Promise((r) => setTimeout(r, ms)), jetzt: () => Date.now(), log: (...x) => console.log("[studien]", ...x),
    schreibe: (p, d) => fs.writeFileSync(p, JSON.stringify(d, null, 1) + "\n") };
  lauf(K).then((r) => {
    if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, "### Kraftbuch-Studien\n" + (r.bericht.map((b) => "- " + b).join("\n") || "Nichts Neues.") + "\n");
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, "neu=" + (r.neu ? 1 : 0) + "\n");
  }).catch((e) => { console.error("[studien] Abbruch:", e.message); process.exit(1); });
}
