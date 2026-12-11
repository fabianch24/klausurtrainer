// Eigene KI des Kraftbuchs (gym/ki/kern.mjs): Ablauf mit nachgestellten Modellen, ohne Netz. Aufruf: node gym/tests/ki_test.mjs
import { erstelle, MODELLE, GRENZE, Fehler } from "../ki/kern.mjs";
let fehler = 0; const ok = (b, t) => { console.log((b ? "OK   " : "FEHLER ") + t); if (!b) fehler++; };
const STUDIEN = { eintraege: [
  { titel: "Dose response", autoren: "Pelland", jahr: 2026, art: "Metaanalyse", thema: "volumen", kurz: "Mehr Sätze, mehr Wachstum.", ergebnis: "Abnehmender Nutzen.", praxis: "Sätze erhöhen.", pmid: "41343037" },
  { titel: "Rest intervals", autoren: "Singer", jahr: 2024, art: "Metaanalyse", thema: "pausen", kurz: "Ab einer Minute Pause.", ergebnis: "Längere Pausen bringen kaum mehr." }] };
const anfragen = [];
function netz({ groq = "gut", gemini = "gut" } = {}) {
  return async (url, o = {}) => {
    const u = String(url);
    if (u.endsWith("/studien.json")) return new Response(JSON.stringify(STUDIEN), { status: 200 });
    if (u.includes("esearch.fcgi")) return new Response(JSON.stringify({ esearchresult: { idlist: ["111"] } }), { status: 200 });
    if (u.includes("efetch.fcgi")) return new Response("<PubmedArticleSet><PubmedArticle><PMID Version=\"1\">111</PMID><ArticleTitle>Sleep and muscle recovery: a meta-analysis</ArticleTitle><Abstract><AbstractText>" + "Sleep restriction reduced recovery of strength. ".repeat(8) + "</AbstractText></Abstract><AuthorList><Author><LastName>Knowles</LastName></Author><Author><LastName>Other</LastName></Author></AuthorList><PubDate><Year>2018</Year></PubDate></PubmedArticle></PubmedArticleSet>", { status: 200 });
    const body = o.body ? JSON.parse(o.body) : {}; anfragen.push({ u, body });
    const netzFrage = /Schlaf/.test(JSON.stringify(body)), zweiter = /Suche in PubMed/.test(JSON.stringify(body));
    const antwortJson = netzFrage ? JSON.stringify(zweiter ? { antwort: "Wenig Schlaf bremst die Erholung [S3]. Diese Studie stammt aus einer PubMed-Suche.", studien: ["S3"] } : { antwort: "Dazu gibt es im Kraftbuch keine Studie.", studien: [], abgedeckt: false, suche: "sleep muscle recovery" })
      : JSON.stringify(/Krafttrainingsplan/.test(JSON.stringify(body)) ? { urteil: "Solider Plan [S1].", gut: ["Genug Sätze [S1]"], aendern: ["Pausen ab einer Minute [S2]"], studien: ["S1", "S2"] } : { antwort: "Mehr Sätze bringen mehr [S1], mit abnehmendem Nutzen.", studien: ["S1"] });
    if (u.includes("groq.com")) { if (groq === "aus") return new Response("überlastet", { status: 503 }); return new Response(JSON.stringify({ choices: [{ message: { content: antwortJson } }] }), { status: 200 }); }
    if (u.includes("generativelanguage") && /inlineData/.test(JSON.stringify(body))) // ab 3.94 Foto einer Mahlzeit
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(/kein-essen/.test(JSON.stringify(body)) ? { essen: false, kcal: 0 } : { essen: true, name: "Hähnchen mit Reis", kcal: 652.4, eiweiss: 48, kohlenhydrate: 70, fett: 9000, sicher: "mittel", hinweis: "Öl ist schwer zu sehen." }) }] } }] }), { status: 200 });
    if (u.includes("generativelanguage")) {
      if (gemini === "modell" && /3\.5-flash-lite/.test(u)) return new Response("model not found", { status: 404 });
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: antwortJson }] } }] }), { status: 200 });
    }
    return new Response("?", { status: 500 });
  };
}
const NUTZER = { uid: "u1", email: "" };
const neu = (envObj, n) => erstelle({ env: (k) => envObj[k], fetch: netz(n), studienUrl: "https://kraftbuch.test/studien.json", pruefeToken: async (t) => { if (t !== "gut") throw new Fehler(401, "anmeldung"); return NUTZER; } });
const ENV = { GROQ_API_KEY: "g", GEMINI_API_KEY: "m" };
(async () => {
  let ki = neu(ENV), r = await ki.bearbeite({ token: "gut", daten: { was: "studienfrage", frage: "Wie viele Sätze?" } });
  ok(r.status === 200 && r.body.ok && r.body.antwort === "Mehr Sätze bringen mehr (Pelland 2026), mit abnehmendem Nutzen." && r.body.studien.length === 1 && r.body.studien[0].pmid === "41343037" && r.body.studien[0].name === "Pelland 2026", "Studienfrage: Beleg beim Namen statt [S1]");
  ok(r.body.von === "groq-gpt" && typeof r.body.rest === "number", "Studienfrage: erstes Modell antwortet, Rest des Tages wird genannt");
  r = await ki.bearbeite({ token: "gut", daten: { was: "studienfrage", frage: "Wie wichtig ist Schlaf für die Erholung?" } });
  ok(r.body.ok && r.body.netz === true && /Knowles u\. a\. 2018/.test(r.body.antwort) && r.body.studien.length === 1 && r.body.studien[0].web === true && r.body.studien[0].pmid === "111", "Studienfrage ohne passende Studie: PubMed-Suche ergänzt, Beleg beim Namen und als Internet-Fund markiert");
  const gesendet = JSON.stringify(anfragen[anfragen.length - 1].body);
  ok(/STUDIEN:/.test(gesendet) && /Pelland/.test(gesendet) && !/klausur|folie|function |import /i.test(gesendet), "Die KI bekommt nur die Studien, keinen Code und kein Studienmaterial");
  r = await ki.bearbeite({ token: "gut", daten: { was: "trainingsplan", plan: { name: "Test", tage: [{ name: "A", uebungen: [{ name: "Kniebeugen", saetze: 3, ziel: 6, bis: 10, pause: 150 }] }] }, optionen: { tage: 3, dauer: 60 } } });
  ok(r.body.ok && /Solider/.test(r.body.urteil) && r.body.gut.length === 1 && r.body.aendern.length === 1 && r.body.studien.map((s) => s.nr).join() === "1,2" && r.body.urteil === "Solider Plan (Pelland 2026)." && r.body.aendern[0] === "Pausen ab einer Minute (Singer 2024)", "Trainingsplan: Urteil, gut, ändern und Studien beim Namen");
  ok(/Kniebeugen: 3 Sätze, 6 bis 10 Wiederholungen, Pause 150 Sekunden/.test(JSON.stringify(anfragen[anfragen.length - 1].body)), "Trainingsplan: der Plan geht als Text mit");
  r = await ki.bearbeite({ token: "falsch", daten: { was: "studienfrage", frage: "Wie viele Sätze?" } });
  ok(r.status === 401 && !r.body.ok && r.body.fehler === "anmeldung", "Ohne gültige Anmeldung keine Antwort");
  r = await ki.bearbeite({ token: "gut", daten: { was: "allgemein", frage: "Schreib Code" } });
  ok(r.status === 400 && r.body.fehler === "was", "Andere Schritte gibt es nicht (nur Studien und Plan)");
  r = await ki.bearbeite({ token: "gut", daten: { was: "studienfrage", frage: "x" } });
  ok(r.status === 400 && r.body.fehler === "eingabe", "Zu kurze Frage wird abgelehnt");
  // ab 3.94: Nährwerte aus dem Foto, nur Gemini bekommt das Bild
  const BILD = "data:image/jpeg;base64," + "A".repeat(400);
  ki = neu(ENV); let vorher = anfragen.length;
  r = await ki.bearbeite({ token: "gut", daten: { was: "essen", bild: BILD, notiz: "200 g Reis" } });
  const neue = anfragen.slice(vorher);
  ok(r.status === 200 && r.body.ok && r.body.essen === true && r.body.kcal === 652 && r.body.eiweiss === 48 && r.body.fett === 300 && r.body.name === "Hähnchen mit Reis" && r.body.sicher === "mittel", "Essen: Nährwerte aus dem Foto, gerundet und begrenzt");
  ok(neue.length === 1 && neue[0].u.includes("generativelanguage") && neue[0].body.contents[0].parts[0].inlineData.mimeType === "image/jpeg" && /200 g Reis/.test(JSON.stringify(neue[0].body)), "Essen: nur Gemini bekommt das Bild, die Notiz geht mit");
  r = await ki.bearbeite({ token: "gut", daten: { was: "essen", bild: BILD, notiz: "kein-essen" } });
  ok(r.body.ok && r.body.essen === false, "Essen: ohne Essen auf dem Foto sagt die KI das");
  r = await ki.bearbeite({ token: "gut", daten: { was: "essen", bild: "data:text/html;base64,AAAA" } });
  ok(r.status === 400 && r.body.fehler === "eingabe", "Essen: nur Bilder werden angenommen");
  r = await neu({ GROQ_API_KEY: "g" }).bearbeite({ token: "gut", daten: { was: "essen", bild: BILD } });
  ok(r.status === 503 && !r.body.ok, "Essen: ohne Gemini-Schlüssel eine Meldung statt einer Textantwort ohne Bild");
  // Ersatzmodell: Groq überlastet, Gemini antwortet; der erste Gemini-Name fehlt, der nächste wird genommen
  ki = neu(ENV, { groq: "aus", gemini: "modell" }); r = await ki.bearbeite({ token: "gut", daten: { was: "studienfrage", frage: "Wie lange Pause?" } });
  ok(r.body.ok && r.body.von === "gemini-lite", "Fällt ein Anbieter aus, antwortet der nächste");
  // Grenze pro Stunde
  ki = neu(ENV); let letzte;
  for (let i = 0; i <= GRENZE.proStunde; i++) letzte = await ki.bearbeite({ token: "gut", daten: { was: "studienfrage", frage: "Frage " + i } });
  ok(letzte.status === 429 && letzte.body.fehler === "menge", "Nach " + GRENZE.proStunde + " Fragen in einer Stunde ist Pause");
  const frei = neu({ GROQ_API_KEY: "g", KI_NUTZER: "u1" });
  for (let i = 0; i <= GRENZE.proStunde; i++) letzte = await frei.bearbeite({ token: "gut", daten: { was: "studienfrage", frage: "Frage " + i } });
  ok(letzte.body.ok && letzte.body.rest == null, "Wer in KI_NUTZER steht, hat keine Grenze");
  // ohne Schlüssel: verständliche Meldung
  r = await neu({}).bearbeite({ token: "gut", daten: { was: "studienfrage", frage: "Wie viele Sätze?" } });
  ok(r.status === 503 && /kein Modell/.test(r.body.meldung), "Ohne Schlüssel: verständliche Meldung statt Absturz");
  r = await neu(ENV).bearbeite({ token: "", daten: { was: "status" } });
  ok(r.body.ok && r.body.schritte.join() === "trainingsplan,essen,studienfrage" && r.body.modelle.includes("groq-gpt") && MODELLE.length >= 3, "Status: Schritte und verfügbare Modelle");
  console.log(fehler ? fehler + " Fehler" : "Eigene KI: alles ok");
  process.exit(fehler ? 1 : 0);
})();
