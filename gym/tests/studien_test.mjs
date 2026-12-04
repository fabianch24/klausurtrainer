// Kraftbuch-Studien ohne Netz: PubMed und KI werden nachgestellt. Prüft Zerlegen der PubMed-Antwort, Vorauswahl,
// Zusammenfassen mit Zweitprüfung, Nachbessern nach Fehlern, Ablehnen, Zeitbudget und das Speichern. Aufruf: node gym/tests/studien_test.mjs
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { lauf, pubmedAus, vorfilter } from "../werkzeug/studien.mjs";
let fehler = 0; const ok = (b, t) => { console.log((b ? "ok     " : "FEHLER ") + t); if (!b) fehler++; };
const artikel = (pmid, titel, typ, abstract) => `<PubmedArticle><MedlineCitation><PMID Version="1">${pmid}</PMID><Article><Journal><JournalIssue><PubDate><Year>2024</Year><Month>Jan</Month></PubDate></JournalIssue><ISOAbbreviation>Sports Med</ISOAbbreviation></Journal><ArticleTitle>${titel}</ArticleTitle><Abstract><AbstractText Label="RESULTS" NlmCategory="RESULTS">${abstract}</AbstractText></Abstract><AuthorList><Author ValidYN="Y"><LastName>M&#xfc;ller</LastName><Initials>AB</Initials></Author><Author><LastName>Smith</LastName><Initials>J</Initials></Author><Author><LastName>Lee</LastName><Initials>K</Initials></Author><Author><LastName>Ng</LastName><Initials>T</Initials></Author></AuthorList><PublicationTypeList><PublicationType UI="D017418">${typ}</PublicationType></PublicationTypeList></Article></MedlineCitation><PubmedData><ArticleIdList><ArticleId IdType="doi">10.1/x${pmid}</ArticleId></ArticleIdList></PubmedData></PubmedArticle>`;
const lang = " Fifteen studies with 450 participants were included and higher volumes produced greater gains &lt;0.05.".repeat(6);
const XML = "<PubmedArticleSet>" + artikel("111", "Weekly volume and hypertrophy: a meta-analysis", "Meta-Analysis", lang) + artikel("222", "Protein in rats: a meta-analysis", "Meta-Analysis", lang)
  + artikel("333", "Caffeine and strength: a meta-analysis", "Meta-Analysis", lang) + artikel("444", "Rest intervals: a meta-analysis", "Meta-Analysis", lang) + artikel("555", "Kurz", "Meta-Analysis", "zu kurz") + "</PubmedArticleSet>";
const a = pubmedAus(XML);
ok(a.length === 5 && a[0].autoren === "Müller AB, Smith J, Lee K u. a." && a[0].doi === "10.1/x111" && a[0].jahr === 2024 && /^Results: Fifteen/.test(a[0].abstract) && /<0,?\.?05/.test(a[0].abstract), "PubMed-Antwort zerlegt (Autoren, DOI, Jahr, Abschnitt, Zeichen)");
ok(vorfilter(a[1]) === "Patienten, Kinder oder Tiere" && vorfilter(a[4]) === "kein Abstract" && !vorfilter(a[0]), "Vorauswahl lässt Tierversuche und Arbeiten ohne Abstract weg");
// Nachgestellte Dienste
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "studien-")); fs.mkdirSync(path.join(dir, "studien"));
fs.writeFileSync(path.join(dir, "studien", "quellen.json"), JSON.stringify({ themen: [["volumen", "V"], ["supplemente", "S"], ["pausen", "P"], ["sonstiges", "X"]], kern: [["111", "volumen"]], suche: "x" }));
let geschrieben = null, gemini = 0, pruefung = 0, zeit = 0;
const antwort = (obj) => ({ ok: true, status: 200, text: async () => JSON.stringify(obj), json: async () => obj });
const zusammenfassung = (kurz, extra = {}) => ({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify({ relevant: true, thema: "supplemente", art: "Metaanalyse", kurz, ergebnis: "15 Studien mit 450 Teilnehmenden.", praxis: "Mach mehr Sätze.", grenzen: "", studien: 15, teilnehmer: 450, ...extra }) }] } }] });
const K = { gym: dir, env: { GEMINI_API_KEY: "x", CLOUDFLARE_API_TOKEN: "x", CLOUDFLARE_ACCOUNT_ID: "konto1" }, jetzt: () => 1764000000000 + zeit, warte: async () => {}, log: () => {}, schreibe: (p, d) => { geschrieben = d; },
  holen: async (url, opt) => {
    if (url.includes("esearch")) return antwort({ esearchresult: { idlist: ["222", "333", "444", "555", "111"] } });
    if (url.includes("efetch")) return { ok: true, text: async () => XML };
    if (url.includes("generativelanguage") || url.includes(":generateContent")) {
      gemini++; const t = JSON.parse(opt.body).contents[0].parts.at(-1).text;
      if (/Titel: Rest intervals/.test(t)) return antwort(zusammenfassung("Pausen", { relevant: false, grund: "keine Kraft" }));
      return antwort(zusammenfassung(/Prüfung hat/.test(t) ? "Zweite Fassung" : "Erste Fassung"));
    }
    if (url.includes("cloudflare")) { pruefung++; const t = JSON.parse(opt.body).messages[1].content; const zweite = /Zweite Fassung/.test(t);
      return antwort({ choices: [{ message: { content: JSON.stringify(/Caffeine|Fifteen/.test(t) && !zweite && pruefung <= 2 ? { ok: false, fehler: ["Zahl 450 falsch"] } : { ok: true, fehler: [] }) } }] }); }
    throw new Error("unerwartet: " + url);
  } };
const r = await lauf(K);
const e = (geschrieben || {}).eintraege || [];
ok(e.length === 2 && e.some((x) => x.pmid === "111" && x.kern && x.thema === "volumen") && e.some((x) => x.pmid === "333" && !x.kern && x.thema === "supplemente"), "Kernarbeit und neue Arbeit aufgenommen, Kernthema bleibt vorgegeben");
ok(e.every((x) => x.kurz === "Zweite Fassung" || x.kurz === "Erste Fassung") && e.some((x) => x.kurz === "Zweite Fassung"), "Nach gefundenen Fehlern wird nachgebessert und erneut geprüft");
ok(geschrieben.abgelehnt["222"] && /KI/.test(geschrieben.abgelehnt["444"]) && geschrieben.abgelehnt["555"], "Unpassendes wird abgelehnt (Vorauswahl und KI)");
ok(e.every((x) => x.en && x.en.kurz && x.en.praxis), "Jede Zusammenfassung bekommt eine englische Fassung (3.17)");
ok(geschrieben.rueckschau && geschrieben.rueckschau.tag && geschrieben.rueckschau.start === 0, "Rückschau auf ältere Metaanalysen einmal am Tag (3.17)");
ok(e.every((x) => x.ki && x.pruefer === "cloudflare/gpt-oss-120b" && x.aufgenommen === "2025-11-24") && geschrieben.gesucht && r.neu === 4, "Herkunft, Prüfer, Datum und Suchzeitpunkt gespeichert");
// zweiter Lauf am selben Tag: keine neue Suche, nichts zu tun
const vorher = gemini; fs.writeFileSync(path.join(dir, "studien", "studien.json"), JSON.stringify(geschrieben)); geschrieben = null;
await lauf(K); ok(gemini === vorher && geschrieben === null, "Zweiter Lauf ohne neue Suche fragt keine KI");
// alte Fassung (ohne fassung) wird neu geschrieben, das Aufnahmedatum bleibt, Sonderzeichen werden geglättet
const alt = JSON.parse(fs.readFileSync(path.join(dir, "studien", "studien.json"), "utf8")); delete alt.eintraege[0].fassung; alt.eintraege[0].aufgenommen = "2025-01-01"; alt.eintraege[0].kurz = "Alt";
fs.writeFileSync(path.join(dir, "studien", "studien.json"), JSON.stringify(alt)); geschrieben = null; await lauf(K);
const neu = geschrieben && geschrieben.eintraege.find((x) => x.pmid === alt.eintraege[0].pmid);
ok(neu && neu.kurz !== "Alt" && neu.fassung === 2 && neu.aufgenommen === "2025-01-01" && geschrieben.eintraege.length === 2, "Alte Fassung neu geschrieben, Datum der Aufnahme bleibt");
console.log(fehler ? fehler + " Fehler" : "Studien: alles ok"); process.exit(fehler ? 1 : 0);
