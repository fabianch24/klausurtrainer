/* ---------- KI-Chat ----------
   Der Chat spricht mit der KI-Zentrale: der Netlify-Funktion „ki“ (Quellen unter netlify/functions/ki/). Dort liegen die Schlüssel der
   Anbieter und die Folientexte; die Website kennt beides nicht. Jede Anfrage trägt das Anmelde-Token von Firebase.
   Die App führt die Schritte nacheinander aus, damit kein Aufruf lange dauert und der Fortschritt sichtbar ist:
     schnell:    antwort
     gruendlich: plan (Zentrale) → antwort (Fachmodell) → pruefung (Modell einer anderen Familie) → bei Fehlern korrektur
     rat:        plan → mehrere Modelle antworten gleichzeitig → urteil (Vorsitz führt zusammen)
   Den Reiter gibt es nur, wenn die Zentrale für dieses Konto „erlaubt“ meldet. Der Verlauf liegt nur in diesem Browser.
   Ein Eingabefeld für alles (ab 5.13): Bereich und Gründlichkeit wählt die App selbst (kiBereichFuer, kiModusFuer). Wer will, stellt sie
   unter „Einstellungen“ (Knopf oben) fest, dort liegen auch Websuche und Rat.
   Website (nur Besitzer, früher „Werkstatt“): Fragen zum Projekt und Aufträge für Änderungen, mit Wissen aus Bauplan und Dateiübersicht;
   der Auftrag lässt sich kopieren oder als GitHub-Issue an den Programmier-Agenten geben. Erkannt an Wörtern wie „Website“, „Layout“,
   „Knopf“ mit einem Änderungswunsch; kurze Folgenachrichten bleiben im Bereich der letzten Antwort.
   Allgemein (nur Besitzer): persönlicher Assistent ohne Vorlesungsbezug, mit Gedächtnis-Netz (86-gedaechtnis.js); entscheidet die Zentrale
   im Plan (aufgabe „allgemein“). Websuche bei aktuellen Themen von selbst. */
const KI_PFAD = "/.netlify/functions/ki", KI_MAX = 40;
const KI_MODI = { auto: ["Auto", "Die KI wählt selbst."], schnell: ["Schnell", "Ein Modell antwortet sofort."], gruendlich: ["Gründlich", "Ein zweites Modell prüft die Antwort."], rat: ["Rat", "Mehrere Modelle antworten, eines führt zusammen."] };
S.ki = { status: ls.get("kt-ki-status", null), chat: ls.get("kt-ki-chat", []), werk: ls.get("kt-ki-werk", []), allg: ls.get("kt-ki-allg", []), bwahl: ls.get("kt-ki-bwahl", "auto"),
  mwahl: ls.get("kt-ki-mwahl", "auto"), engine: ls.get("kt-ki-engine", "auto"), websuche: ls.get("kt-ki-websuche", false), extras: false, laeuft: null, entwurf: "", info: false, test: null,
  gh: { liste: null, laedt: false, fehler: null, nach: null, text: "", t: 0 } }; // gh: Änderungen des Programmier-Agenten
const kiBereiche = () => { const st = S.ki.status || {}; return [["auto", "Auto"], ["lernen", "Lernen"], ...(st.allgemein ? [["allgemein", "Allgemein"]] : []), ...(st.werkstatt ? [["website", "Website"]] : [])]; };
const kiVoll = () => !!(S.ki.status && S.ki.status.stufe === "voll");
const kiListe = () => S.ki.chat;
// Bereich einer Nachricht (ältere Nachrichten ohne Angabe: aus den alten Merkmalen)
const kiNBereich = (n) => n.bereich || (n.werk ? "website" : n.modus === "allgemein" ? "allgemein" : "lernen");
const kiLetzterBereich = () => { for (let i = S.ki.chat.length - 1; i >= 0; i--) if (S.ki.chat[i].r === "k") return kiNBereich(S.ki.chat[i]); return null; };
// ab 5.30 auch Tippfehler wie „gitbub“ und Wünsche zu Ton und Mikrofon („als MP3“, „meine Stimme aufnehmen“)
const KI_WEB_NOMEN = /\b(website|webseite|web-?app|klausurtrainer|interface|oberfläche|layout|design|darkmode|dunkelmodus|button|buttons|knopf|knöpfe|menü|reiter|startseite|ki-chat|ki-zentrale|werkstatt|programmier-agent|agent|git\w*|issue|netlify|quellcode|bug|mp3|audiodatei|sprachausgabe|spracheingabe|mikrofon)\b|\b(die|der|meine[rn]?|in der|deine[rn]?) (app|ki)\b|\bstimme (auf|aufnehm|aufzunehm)/i;
const KI_WEB_WUNSCH = /änder|einbau|\bbau|hinzufüg|ergänz|verbesser|entfern|umbau|vereinfach|benutzerfreundlich|kompliziert|unübersichtlich|\bsoll|möchte|\bwill\b|wünsch|fehlt|kaputt|funktioniert nicht|geht nicht|aufgebaut|doof|blöd|schlecht|auftrag|würde gern|hätte gern|wäre (cool|schön|toll)|kannst du|könntest du/i;
const KI_FACH = /vorlesung|folie|klausur|definition|erkläre|was ist|was sind|was bedeutet|unterschied|beispiel|phon|graph|morph|silbe|lesen|literatur|bildung|lern|didaktik|frag mich/i;
const KI_AKTUELL = /\b(aktuell\w*|neueste\w*|neuigkeit\w*|news|nachrichten|preis\w*|kostet|wetter|wer ist|wer hat|wann (ist|kommt|findet))\b/i;
function kiBereichFuer(frage) {
  const st = S.ki.status || {}, wahl = S.ki.bwahl;
  if (wahl !== "auto") return kiBereiche().some(([b]) => b === wahl) ? wahl : "lernen";
  if (st.werkstatt && KI_WEB_NOMEN.test(frage) && KI_WEB_WUNSCH.test(frage)) return "website";
  // Kurze Folgenachricht („du hast Freiraum“, „mach einfach“) bleibt beim Website-Gespräch
  if (st.werkstatt && kiLetzterBereich() === "website" && frage.length < 200 && !KI_FACH.test(frage)) return "website";
  return "lernen"; // „Allgemein“ erkennt die Zentrale im Plan
}
function kiModusFuer(bereich) {
  const modi = (S.ki.status && S.ki.status.modi) || [], w = S.ki.mwahl;
  if (bereich === "allgemein") return "schnell";
  if (w !== "auto" && modi.includes(w) && !(bereich === "website" && w === "rat")) return w;
  return modi.includes("gruendlich") ? "gruendlich" : modi[0] || "schnell";
}

function kiSichtbar() {
  // Vor der Anmeldung zählt das Konto, das zuletzt in diesem Browser angemeldet war. So springt die Leiste beim Laden nicht.
  const s = S.ki.status, uid = S.uid || (ls.get("kt-fb", false) ? ls.get("kt-uid", null) : null);
  return !!(S.cloud && s && s.erlaubt && s.uid && s.uid === uid);
}
const kiSichern = () => { for (const [k, key] of [["chat", "kt-ki-chat"], ["werk", "kt-ki-werk"], ["allg", "kt-ki-allg"]]) { S.ki[k] = S.ki[k].slice(-KI_MAX); ls.set(key, S.ki[k]); } };
function kiVergessen() {
  S.ki.status = null; S.ki.chat = []; S.ki.werk = []; S.ki.allg = []; S.ki.laeuft = null; S.ki.entwurf = ""; S.ki.test = null;
  for (const key of ["kt-ki-status", "kt-ki-chat", "kt-ki-werk", "kt-ki-allg"]) ls.del(key);
  gdVergessen();
}

async function kiRuf(daten) {
  if (window.__kt_test && typeof window.__kt_ruf === "function") return window.__kt_ruf(daten); // nachgestellte KI-Zentrale (tests/puter_test.js)
  let r;
  try {
    const fb = fbBereit || await firebase(), u = fb.auth.currentUser;
    if (!u) throw new Error("abgemeldet");
    r = await fetch(KI_PFAD, { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + (await u.getIdToken()) }, body: JSON.stringify(daten), signal: AbortSignal.timeout ? AbortSignal.timeout(40000) : undefined });
  } catch (e) { throw { fehler: "netz", meldung: e && e.message === "abgemeldet" ? "Bitte melde dich neu an." : "Keine Verbindung zur KI. Bist du online?" }; }
  let j = null;
  try { j = await r.json(); } catch (e) {}
  if (!j || !j.ok) throw { fehler: (j && j.fehler) || "intern", meldung: (j && j.meldung) || "Die KI ist gerade nicht erreichbar.", versucht: (j && j.versucht) || [] };
  return j;
}
// Gemeinsam lernen (ab 5.59): Fehler gehen ohne Namen an die KI-Zentrale (Schritt lernen → GitHub-Issue). Der Ablauf „Neue Vorlesungen“
// prüft sie an den Folien und macht daraus Erfahrungen, die bei passenden Fragen allen Nutzern helfen. Läuft nebenher, Fehler sind egal.
const kiLernen = (daten) => kiRuf({ was: "lernen", ...daten }).catch(() => null);
const kiBezug = (stellen) => { const s = (stellen || []).find((x) => x && x.m && x.m !== "drive" && (x.a === "f" || x.a === "z")); return s ? { modul: s.m, vl: s.v, ...(s.a === "f" && s.f ? { folie: s.f } : {}) } : {}; };
const kiFrageVor = (n) => { const c = kiListe(), i = c.indexOf(n); for (let j = i - 1; j >= 0; j--) if (c[j].r === "n") return c[j].t; return ""; };
function kiFehlerZeile(n) {
  if (n.werk || n.modus === "allgemein" || n.bereich === "website" || n.bereich === "allgemein" || n.pruefstand != null) return null;
  if (n.gemeldet) return h("p", { class: "mini leise ki-gemeldet", "data-k": "ki-gemeldet" }, ic("check"), " Gemeldet. Die KI prüft das an den Folien und lernt daraus.");
  if (S.ki.meldet !== n) return h("div", { class: "ki-stimme" }, h("button", { class: "ki-stimme-knopf", type: "button", "data-k": "ki-fehler", onclick: () => { S.ki.meldet = n; kiZeichne(false); setTimeout(() => { const f = document.querySelector('[data-k="ki-fehler-text"]'); if (f) f.focus(); }, 0); } }, ic("info"), "Fehler melden"));
  const senden = () => {
    const feld = document.querySelector('[data-k="ki-fehler-text"]'), notiz = feld ? feld.value.trim().slice(0, 400) : "";
    kiLernen({ art: "antwort", quelle: "nutzer", frage: kiFrageVor(n).slice(0, 800), antwort: kiOhneMarken(n.t).slice(0, 2500), ...(notiz ? { notiz } : {}), ...kiBezug(n.stellen) });
    n.gemeldet = true; S.ki.meldet = null; kiSichern(); kiZeichne(false); toast("Danke. Die KI prüft das an den Folien und lernt daraus.");
  };
  return h("div", { class: "ki-meldung blatt klein", "data-k": "ki-fehler-form" },
    h("label", { class: "mini", for: "ki-fehler-text" }, "Was stimmt nicht? (freiwillig, bitte nichts Persönliches)"),
    h("textarea", { id: "ki-fehler-text", "data-k": "ki-fehler-text", rows: 2, maxlength: 400, placeholder: "z. B. Laut Folie heißt das anders …" }),
    h("div", { class: "aktionen-zeile" }, h("button", { class: "knopf klein", type: "button", "data-k": "ki-fehler-senden", onclick: senden }, "Senden"),
      h("button", { class: "knopf klein zweit", type: "button", onclick: () => { S.ki.meldet = null; kiZeichne(false); } }, "Abbrechen")));
}
// Antwortet das erste Modell nicht rechtzeitig, fragt ein zweiter Aufruf die übrigen. Sind Modelle nur für diese Minute ausgelastet
// (Kontingent der kostenlosen Stufen, z. B. beim Prüfstand), wartet die App kurz und fragt sie noch einmal (ab 5.32).
async function kiMitAusweichen(daten) {
  try { return await kiRuf(daten); }
  catch (e) {
    const versucht = e.versucht || [], hart = versucht.filter((v) => !["limit", "gross"].includes(v.grund)).map((v) => v.id);
    if (e.fehler === "limit" || (["zeit", "ausfall"].includes(e.fehler) && hart.length < versucht.length)) {
      await new Promise((r) => setTimeout(r, 12000));
      return kiRuf({ ...daten, ...(hart.length ? { ohne: hart } : {}) });
    }
    if (!["zeit", "ausfall"].includes(e.fehler) || !versucht.length) throw e;
    return kiRuf({ ...daten, ohne: versucht.map((v) => v.id) });
  }
}
async function kiStatusLaden(erzwingen) {
  const s = S.ki.status;
  if (!S.uid || !S.cloud) return;
  if (s && s.uid !== S.uid) kiVergessen(); // anderes Konto in diesem Browser: dessen Chat nicht zeigen
  else if (!erzwingen && s && jetzt() - s.t < 6 * 3600000) return;
  try {
    const j = await kiRuf({ was: "status" }), vorher = kiSichtbar();
    S.ki.status = { erlaubt: !!j.erlaubt, stufe: j.stufe || null, modi: j.modi || [], stimmen: j.stimmen || [], modelle: j.modelle || [], werkstatt: !!j.werkstatt, allgemein: !!j.allgemein, github: !!j.github, erweiterungen: j.erweiterungen || [], t: jetzt(), uid: S.uid };
    ls.set("kt-ki-status", S.ki.status);
    if (kiVoll()) gdLaden();
    if (vorher !== kiSichtbar() || (S.ansicht || {}).name === "ki") renderWennRuhig();
  } catch (e) { /* Zentrale nicht erreichbar (zum Beispiel in einer lokalen Kopie): Es bleibt beim letzten Stand. */ }
}
// Üben mit der KI (ab 5.29, Fabian lernt jetzt mit der KI der Website statt mit ChatGPT): Abfrage zu einer Prüfung oder Vorlesung. Die App
// gibt die schwachen Stellen mit (zuletzt falsch oder geraten, dann fällig, dann neu). Die KI fragt sie offen ab und markiert Frage und
// Bewertung mit [[frage: id]] und [[bewertung: richtig|teilweise|falsch; id: …]]. Die App blendet das aus, zeigt eine Marke und bucht
// die Bewertung in den Lernstand wie eine Antwort in der Lektion (Richtig gibt Punkte).
const KI_MARKE = /\s*\[\[(frage|bewertung):\s*([^\]]*)\]\]/g;
const kiOhneMarken = (t) => String(t || "").replace(KI_MARKE, "").trim();
const KI_KRITIK = /^\s*(?:die|deine|meine|diese|seine) (?:ursprüngliche |vorherige |obige |erste |bisherige |gegebene )?antwort (?:(?:war|ist) (?:nicht|falsch|fehlerhaft|unvollständig|ungenau|teilweise falsch)|enthält|enthielt|hätte)\b|^\s*(?:der prüfer|laut prüfer)/i;
const kiMarken = (t) => (String(t || "").match(KI_MARKE) || []).map((x) => x.trim());
const KI_BEWERTUNG = { richtig: ["gruen", "Richtig"], teilweise: ["gelb", "Teilweise richtig"], falsch: ["rot", "Falsch"] };
function kiSchwaechen() {
  const a = S.ki.abfrage, p = a && (S.index.pruefungen || []).find((x) => x.id === a.pid); if (!p) return [];
  const rang = (d) => { const e = S.prog.fragen[d.id]; return frageOffen(e) ? 0 : !e ? 2 : frageFaellig(e) ? 1 : 3; };
  return modsVon(p).filter((m) => !a.mid || m.id === a.mid).flatMap((m) => [...(m.fragen || []), ...(m.aussagen || [])])
    .filter((d) => (a.nr == null || d.vl === a.nr) && !a.gefragt.includes(d.id) && rang(d) < 3 && !gemeldet(d.id))
    .map((d) => [rang(d), lernpaketHash(d.id + a.t), d]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).slice(0, 10)
    .map(([, , d]) => "- [" + d.id + "] " + (d.frage || d.text) + " | Lösung: " + lernpaketLoesung(d) + (d.erklaerung ? " | " + d.erklaerung.slice(0, 160) : ""));
}
function kiUeben(p, mid, nr) {
  const m = mid && S.module[mid], wo = p.kurz + (m && modsVon(p).length > 1 ? ", " + teilName(m, true) : "") + (nr ? ", Vorlesung " + nr : "");
  S.ki.abfrage = { pid: p.id, mid: mid || null, nr: nr || null, wo, t: jetzt(), gefragt: [], gebucht: [], stand: { richtig: 0, teilweise: 0, falsch: 0 } };
  if (!["auto", "lernen"].includes(S.ki.bwahl)) S.ki.bwahl = "auto";
  geh("ki"); kiSenden("Frag mich ab: " + wo + ". Fang mit meinen schwachen Stellen an.");
}
function kiBuchen(text) {
  const a = S.ki.abfrage; let bewertung = null;
  for (const [, art, wert] of String(text || "").matchAll(/\[\[(frage|bewertung):\s*([^\]]*)\]\]/g)) {
    const id = (/id:\s*([\w-]+)/.exec(wert) || /^\s*([\w]+-[\w-]+)\s*$/.exec(wert) || [])[1], it = id && S.items[id];
    if (art === "bewertung") {
      const b = /teilweise/i.test(wert) ? "teilweise" : /falsch/i.test(wert) ? "falsch" : /richtig/i.test(wert) ? "richtig" : null;
      if (!b) continue;
      bewertung = b; a.stand[b]++;
      if (it && (it.typ === "f" || it.typ === "a") && !a.gebucht.includes(id)) { // wie eine Antwort in der Lektion, nur einmal je Abfrage
        const e = S.prog.fragen[id] || { n: 0, r: 0, l: 0, t: 0, s: 0 }, ok = b === "richtig";
        S.prog.fragen[id] = { n: e.n + 1, r: e.r + (ok ? 1 : 0), l: ok ? 1 : 0, t: jetzt(), s: ok ? folgeF(e) + 1 : 0 };
        a.gebucht.push(id); if (ok) buche(XP.frage, { f: 1 });
        speichern(new Set([modulVon(id)]), false, ok);
      }
    }
    if (it && !a.gefragt.includes(id)) a.gefragt.push(id);
  }
  return bewertung ? { bewertung } : {};
}
function kiAbfrageLeiste() {
  const a = S.ki.abfrage, n = a.stand.richtig + a.stand.teilweise + a.stand.falsch;
  return h("div", { class: "ki-abfrage", "data-k": "ki-abfrage", title: a.wo }, h("span", { class: "klein dehn" }, h("strong", null, "Abfrage"), " · " + (n ? a.stand.richtig + " von " + n + " richtig" : a.wo)),
    h("button", { class: "text-knopf", type: "button", "data-k": "ki-abfrage-ende", onclick: () => { S.ki.abfrage = null; render(); } }, "Beenden"));
}
// Kurzer Lernstand für Fragen wie „Was soll ich heute lernen?“. Nur bei solchen Fragen: sonst erzählt das Modell Datum und Tage bis zur Klausur.
const KI_PLANFRAGE = /lern(en|plan|stand)|heute|morgen|woche|wiederhol|klausur|prüfung|termin|wie viel|wann|fortschritt|schaffe/i;
function kiLernstand() {
  const zeilen = (S.index.pruefungen || []).map((p) => {
    const st = standPruefung(p), tage = p.datum ? Math.ceil((keyZuMs(p.datum) - jetzt()) / TAG) : null;
    return p.kurz + ": " + (p.ohneKlausur ? "keine Klausur in diesem Semester, " : "") + (p.datum && !p.ohneKlausur ? "Klausur am " + p.datum.split("-").reverse().join(".") + " (in " + tage + " Tagen), " : "") + proz(st.ok, st.n) + " % gelernt, " + st.lektFertig + " von " + st.lekt + " Lektionen fertig, " + st.faellig + " Wiederholungen fällig";
  });
  const lg = lage();
  return zeilen.join("\n") + "\nSerie: " + mehrzahl(serieStand().serie, "Tag", "Tage") + ". Heute " + lg.heute + " von " + lg.ziel + " XP.";
}

async function kiSenden(text) {
  const frage = String(text == null ? S.ki.entwurf : text).trim();
  if (!frage || S.ki.laeuft || !S.ki.status) return;
  // Claude oder ChatGPT über Puter (ab 5.34). Die Anmeldung bei Puter startet hier, noch im Tippen, sonst blockiert der Browser ihr Fenster.
  // „Immer Claude“ fragt Claude (außer bei Kleinkram), „Automatisch“ nur bei schweren Fragen oder wenn die Gratis-Modelle ausfallen (ab 5.35).
  // Während einer Abfrage nie Puter: jede Runde wäre teuer, und abfragen können die Gratis-Modelle gut (ab 5.36)
  const imQuiz = !!S.ki.abfrage && jetzt() - S.ki.abfrage.t < 3 * 3600000;
  const wahl = kiWahl(), klein = kiKleinkram(frage), art = wahl === "claude" && !klein && !imQuiz ? "claude" : null;
  const anmeldung = art && window.puter && window.puter.auth && !puterAngemeldet() ? window.puter.auth.signIn().catch(() => null) : null;
  const auto = wahl === "auto" && !klein && puterAngemeldet();
  const liste = S.ki.chat, lauf = (S.ki.laeuft = { text: "" }), spur = [], vorname = meinName().split(/\s+/)[0] || (S.nutzer && S.nutzer.vorname) || "";
  let bereich = kiBereichFuer(frage), modus = kiModusFuer(bereich);
  const frageN = { r: "n", t: frage, bereich }; liste.push(frageN); S.ki.entwurf = "";
  const feld = $app.querySelector('[data-k="ki-frage"]'); if (feld) { feld.value = ""; feld.style.height = ""; }
  const zeige = (t) => { lauf.text = t; kiZeichne(true); };
  const merke = (rolle, r) => spur.push({ rolle, name: r.von.name, anbieter: r.von.anbieter, ms: r.ms });
  // Verlauf aus allen Bereichen (ab 5.30): Folgenachrichten wie „schreib beides als Auftrag“ brauchen das ganze Gespräch,
  // auch wenn eine Nachricht davor in einem anderen Bereich beantwortet wurde
  const verlauf = () => liste.slice(0, -1).filter((n) => n.r === "n" || n.r === "k").slice(-8).map((n) => ({ r: n.r, t: n.t.slice(0, 1500) }));
  const ab = S.ki.abfrage && jetzt() - S.ki.abfrage.t < 3 * 3600000 ? S.ki.abfrage : null; // laufende Abfrage (ab 5.29)
  const basis = () => ({ frage, verlauf: verlauf(), ...(vorname ? { name: vorname } : {}), ...(bereich !== "lernen" ? { bereich } : ab ? { schwaechen: kiSchwaechen().join("\n") } : {}) });
  const allgemein = async () => {
    const suche = S.ki.websuche || KI_AKTUELL.test(frage);
    zeige(suche ? "Suche im Web" : "Antwort wird geschrieben");
    const ged = gdAuszug(frage + "\n" + verlauf().slice(-2).map((n) => n.t).join("\n"));
    const a = await kiMitAusweichen({ was: "antwort", ...basis(), ...(ged ? { gedaechtnis: ged } : {}), ...(suche ? { suche: true } : {}) });
    merke("Antwort", a);
    return { t: a.text, stellen: a.stellen || [], gekuerzt: !!a.gekuerzt, ...(a.suche ? { suche: a.suche } : {}), ...(ged ? { ged: true } : {}), ...(a.erweiterungen ? { erw: a.erweiterungen } : {}) };
  };
  let aus;
  try {
    if (art) aus = await kiMitPuter(art, { bereich, basis, zeige, spur, anmeldung, lernstand: KI_PLANFRAGE.test(frage) ? kiLernstand() : "" });
    if (aus) { /* Claude oder ChatGPT hat geantwortet, ohne Prüfer der Gratis-Modelle */ }
    else if (ab && bereich !== "website") {
      // Laufende Abfrage (ab 5.36): Folgenachrichten wie „weiß ich nicht“ oder „nächste Frage“ bleiben in der Abfrage. Ohne Zentrale
      // und ohne Prüfer (der bewertete Fragen wie Antworten und ersetzte sie), das Thema der Abfrage steht vor der Nachricht für die Auszüge.
      bereich = frageN.bereich = "lernen"; modus = "schnell";
      zeige("Antwort wird geschrieben");
      const a = await kiMitAusweichen({ was: "antwort", ...basis(), frage: "(Abfrage: " + ab.wo + ") " + frage, abfrage: true });
      merke("Antwort", a); aus = { t: a.text, stellen: a.stellen || [], gekuerzt: !!a.gekuerzt };
    }
    else if (bereich === "allgemein") aus = await allgemein();
    else if (modus === "schnell" && bereich === "lernen") {
      zeige("Antwort wird geschrieben");
      const a = await kiMitAusweichen({ was: "antwort", ...basis(), ...(KI_PLANFRAGE.test(frage) ? { lernstand: kiLernstand() } : {}) });
      merke("Antwort", a); aus = { t: a.text, stellen: a.stellen || [], gekuerzt: !!a.gekuerzt };
    } else {
      zeige(bereich === "website" ? "Suche im Bauplan" : "Zentrale ordnet die Frage ein");
      let p = await kiRuf({ was: "plan", ...basis() });
      if (p.spur && p.spur.name) spur.push({ rolle: "Zentrale", name: p.spur.name, anbieter: p.spur.anbieter, ms: p.spur.ms });
      // Die Zentrale erkennt Website-Wünsche auch ohne Schlüsselwörter (ab 5.30)
      if (bereich === "lernen" && p.plan.aufgabe === "website" && S.ki.status.werkstatt && S.ki.bwahl === "auto") {
        bereich = frageN.bereich = "website"; zeige("Suche im Bauplan"); p = await kiRuf({ was: "plan", ...basis() });
      }
      if (bereich === "lernen" && p.plan.aufgabe === "allgemein" && S.ki.status.allgemein && S.ki.bwahl === "auto") {
        bereich = frageN.bereich = "allgemein"; modus = "schnell"; aus = await allgemein();
      } else {
        const mit = { ...basis(), plan: p.plan, stellen: p.stellen.map((s) => s.i) }, lernstand = p.plan.aufgabe === "lernplan" ? kiLernstand() : "";
        aus = { stellen: p.stellen };
        if (auto && bereich === "lernen" && (p.plan.schwer || p.plan.afb === 3) && kiPuterReicht()) { // schwere Frage: Claude (knapp)
          const x = await kiMitPuter("claude", { bereich, basis, zeige, spur, lernstand, p });
          if (x) aus = x;
        }
        if (aus.puter) { /* Claude hat geantwortet */ }
        else if (modus === "rat" && bereich === "lernen") {
          const stimmen = (S.ki.status.stimmen || []).slice(0, 3);
          zeige(mehrzahl(stimmen.length, "Modell antwortet", "Modelle antworten"));
          const gut = (await Promise.all(stimmen.map((s) => kiRuf({ was: "antwort", ...mit, lernstand, stimme: s.id }).catch(() => null)))).filter(Boolean);
          if (!gut.length) throw { meldung: "Gerade antwortet kein Modell." };
          gut.forEach((a) => merke("Stimme", a));
          Object.assign(aus, { t: gut[0].text, gekuerzt: !!gut[0].gekuerzt });
          if (gut.length > 1) {
            zeige("Vorsitz führt die Antworten zusammen");
            const u = await kiRuf({ was: "urteil", ...mit, lernstand, antworten: gut.map((a) => ({ text: a.text })) }).catch(() => null);
            if (u) { merke("Vorsitz", u); Object.assign(aus, { t: u.text, rat: gut.length, gekuerzt: !!u.gekuerzt }); }
          }
        } else {
          zeige("Antwort wird geschrieben");
          const a = await kiMitAusweichen({ was: "antwort", ...mit, lernstand });
          merke("Antwort", a); Object.assign(aus, { t: a.text, gekuerzt: !!a.gekuerzt, ...(a.erweiterungen ? { erw: a.erweiterungen } : {}) });
          if (p.plan.aufgabe !== "allgemein" && modus !== "schnell") { // „Gründlich“ heißt immer mit Prüfer (die Zentrale setzt pruefen zu oft auf false)
            zeige("Ein zweites Modell prüft");
            const pd = { was: "pruefung", frage, stellen: mit.stellen, antwort: kiOhneMarken(a.text), von: a.von.id, plan: p.plan, verlauf: mit.verlauf, ...(bereich === "website" ? { bereich } : {}) }; // Verlauf auch beim Lernen (ab 5.23)
            let pr = await kiMitAusweichen(pd).catch(() => null);
            if (pr && pr.urteil === "unklar") pr = await kiRuf({ ...pd, ohne: [pr.von.id] }).catch(() => pr);
            if (pr && pr.urteil !== "unklar") {
              merke("Prüfung", pr); Object.assign(aus, { urteil: pr.urteil, hinweise: pr.hinweise || [] });
              if (pr.urteil === "fehler") {
                zeige("Antwort wird verbessert");
                const k = await kiMitAusweichen({ was: "korrektur", ...mit, antwort: kiOhneMarken(a.text), hinweise: pr.hinweise, von: a.von.id }).catch(() => null);
                // Schreibt die Korrektur nur eine Bewertung („Die Antwort war nicht korrekt …“), bleibt die Antwort mit Hinweis stehen (ab 5.30)
                if (k && !KI_KRITIK.test(k.text)) { merke("Korrektur", k); Object.assign(aus, { t: k.text + (kiMarken(k.text).length ? "" : kiMarken(a.text).map((x) => "\n" + x).join("")), verbessert: true, gekuerzt: !!k.gekuerzt }); }
                // Aus dem Fehler lernen (ab 5.59): nur beim Lernstoff, ohne Namen
                if (bereich === "lernen" && (pr.hinweise || []).length) kiLernen({ art: "antwort", quelle: "pruefer", frage: frage.slice(0, 800), antwort: kiOhneMarken(a.text).slice(0, 2500), hinweise: pr.hinweise, ...kiBezug(p.stellen) });
              }
            }
          }
        }
      }
    }
    if (art && !aus.puter && PUTER_HINWEIS[S.puter.hinweis]) aus.puterHinweis = PUTER_HINWEIS[S.puter.hinweis];
    if (ab && bereich === "lernen" && aus.t) Object.assign(aus, kiBuchen(aus.t));
    liste.push({ r: "k", bereich, modus: bereich === "allgemein" ? "allgemein" : modus, spur, ...aus, ...(bereich === "website" ? { werk: true } : {}) });
    // Gedächtnis nebenher (ab 5.26 erst mit dem neuesten Stand aus Firestore, sonst überschreibt eine alte Kopie im Browser, was Claude aufgeräumt hat)
    if (kiVoll() && S.gd.aktiv) (async () => {
      await gdLaden();
      if (aus.t) gdAktivieren(frage + "\n" + kiOhneMarken(aus.t)); // genutzte Verbindungen werden stärker
      if (bereich !== "website") kiMerken(frage, kiOhneMarken(aus.t), aus.stellen);
    })();
  } catch (e) {
    // Gratis-Modelle ausgelastet oder ausgefallen: bei „Automatisch“ springt ChatGPT mini ein (ab 5.35)
    const ersatz = auto && e && ["limit", "ausfall", "zeit", "keinmodell"].includes(e.fehler) ? await kiMitPuter("chatgpt", { bereich, basis, zeige, spur, lernstand: "" }).catch(() => null) : null;
    if (ersatz) liste.push({ r: "k", bereich, modus: bereich === "allgemein" ? "allgemein" : modus, spur, ...ersatz });
    else liste.push({ r: "f", t: (e && e.meldung) || "Die KI ist gerade nicht erreichbar.", frage });
  }
  S.ki.laeuft = null; kiSichern(); kiZeichne(true);
}
function kiNochmal(frage) {
  // Fehlermeldung und die unbeantwortete Frage entfernen, dann neu senden
  const c = kiListe(); if (c.length && c[c.length - 1].r === "f") c.pop(); if (c.length && c[c.length - 1].r === "n") c.pop();
  kiSenden(frage);
}
const KI_PRUEFSTAND = [
  { frage: "Wie viele Grapheme hat das Wort Woche?", muss: [/\b4\b|\bvier\b/i, /ch/] },
  { frage: "Welches Prinzip ist dafür verantwortlich, dass Hemd nicht *Hemt geschrieben wird?", muss: [/morpholog/i] },
  { frage: "Im Englischen ist der Plural von party parties und nicht *partys. Im Deutschen ist der Plural Partys. Überlegen Sie, welche Prinzipien bei der Übertragung ins Deutsche heranzuziehen sind.", muss: [/etymolog/i, /morpholog/i] },
  { frage: "Wie heißen die verschiedenen Realisierungsvarianten eines Morphems?", muss: [/allomorph/i] },
  { frage: "Die Türme, auf den Türmen, der Turm, des Turms: Wie viele verschiedene Wörter sind das?", muss: [/lexem|lexikalische[sn]? wort/i, /wortform/i] }, // „lexikalisches Wort“ ist dasselbe wie Lexem (ab 5.32)
  { frage: "Sind [x] in „Bach“ und [ç] in „ich“ zwei Phoneme oder Allophone? Begründe.", muss: [/allophon/i] },
];
async function kiPruefstand() {
  if (S.ki.laeuft) return;
  const vorher = [S.ki.bwahl, S.ki.mwahl]; S.ki.bwahl = "lernen"; S.ki.mwahl = "gruendlich"; S.ki.info = false; render();
  let gut = 0;
  for (const t of KI_PRUEFSTAND) {
    await kiSenden(t.frage);
    const n = S.ki.chat[S.ki.chat.length - 1], ok = !!n && n.r === "k" && t.muss.every((r) => r.test(n.t));
    if (n && n.r === "k") n.pruefstand = ok;
    if (ok) gut++;
  }
  [S.ki.bwahl, S.ki.mwahl] = vorher;
  S.ki.chat.push({ r: "s", t: "Prüfstand: " + gut + " von " + KI_PRUEFSTAND.length + " Aufgaben richtig gelöst." }); kiSichern(); kiZeichne(true);
}
function kiNeu() { if (S.ki.laeuft) return; stimmeStopp(); S.ki.chat = []; S.ki.werk = []; S.ki.allg = []; S.ki.abfrage = null; kiSichern(); render(); }
// Gedächtnis: Die Zentrale schlägt Knoten und Kanten vor, die App führt sie zusammen. Läuft nebenher, Fehler bleiben still.
async function kiMerken(frage, antwort, stellen) { // stellen: Quellen der Antwort, damit neue Begriffe an ihrer Vorlesung hängen (ab 5.26)
  try {
    const j = await kiRuf({ was: "merken", frage, antwort: String(antwort || "").slice(0, 2500), bekannt: gdBekannt() });
    if ((j.knoten || []).length || (j.kanten || []).length) { gdMerge(j, { stellen: (stellen || []).map((x) => ({ m: x.m, v: x.v, name: x.name })) }); if (S.gd.zeig && (S.ansicht || {}).name === "ki") renderWennRuhig(); }
  } catch (e) { /* nächstes Mal */ }
}
/* --- Selbstentwicklung: Änderungen des Programmier-Agenten (GitHub) ansehen, übernehmen, verwerfen, nachbessern --- */
async function kiAenderungenLaden() {
  if (!S.ki.status || !S.ki.status.github || S.ki.gh.laedt) return;
  S.ki.gh.laedt = true; S.ki.gh.fehler = null; kiZeichneGh();
  try { const j = await kiRuf({ was: "aenderungen" }); S.ki.gh.liste = { aenderungen: j.aenderungen || [], auftraege: j.auftraege || [] }; S.ki.gh.t = jetzt(); }
  catch (e) { S.ki.gh.fehler = e.meldung || "GitHub antwortet nicht"; }
  S.ki.gh.laedt = false; kiZeichneGh();
}
async function kiGhAktion(was, daten, erfolg) {
  S.ki.gh.laedt = true; kiZeichneGh();
  try { await kiRuf({ was, ...daten }); toast(erfolg); S.ki.gh.nach = null; S.ki.gh.text = ""; }
  catch (e) { toast(e.meldung || "Das hat nicht geklappt"); }
  S.ki.gh.laedt = false; kiAenderungenLaden();
}
function kiZeichneGh() { const alt = document.getElementById("ki-gh"); if (alt) alt.replaceWith(kiGhBox()); }
function kiGhBox() {
  const g = S.ki.gh, l = g.liste, pruef = { gruen: ["gruen", "Tests grün"], rot: ["rot", "Tests rot"], offen: ["leer", "Tests laufen"] };
  const kopf = h("div", { class: "zeile", style: "justify-content:space-between" }, h("strong", null, "Änderungen der KI"),
    h("button", { class: "ki-rund", type: "button", "data-k": "ki-gh-neu", "aria-label": "Aktualisieren", title: "Aktualisieren", disabled: g.laedt, onclick: kiAenderungenLaden }, ic("wdh")));
  const inhalt = [];
  if (g.fehler) inhalt.push(h("p", { class: "klein fehler" }, g.fehler));
  else if (!l) inhalt.push(h("p", { class: "klein leise" }, g.laedt ? "Lädt …" : ""));
  else if (!l.aenderungen.length && !l.auftraege.length) inhalt.push(h("p", { class: "klein leise" }, "Keine offenen Aufträge. Beschreib unten einen Wunsch und schick den Auftrag an GitHub."));
  for (const a of (l && l.auftraege) || []) inhalt.push(h("div", { class: "gh-zeile" }, h("span", { class: "ki-punkte", "aria-hidden": "true" }, h("i"), h("i"), h("i")),
    h("a", { class: "ki-quelle dehn", href: a.url, target: "_blank", rel: "noopener noreferrer" }, "#" + a.nr + " " + a.titel), h("span", { class: "mini leise" }, "KI arbeitet")));
  for (const p of (l && l.aenderungen) || []) {
    const m = pruef[p.pruefung] || pruef.offen;
    inhalt.push(h("div", { class: "gh-karte", "data-k": "ki-pr-" + p.nr },
      h("div", { class: "zeile", style: "justify-content:space-between;flex-wrap:nowrap" }, h("strong", { class: "dehn" }, p.titel), h("span", { class: "marker " + m[0] }, m[1])),
      h("div", { class: "zeile mini" }, p.vorschau && p.pruefung === "gruen" ? h("a", { class: "ki-quelle", href: p.vorschau, target: "_blank", rel: "noopener noreferrer" }, "Vorschau") : null,
        h("a", { class: "ki-quelle", href: p.url, target: "_blank", rel: "noopener noreferrer" }, "Auf GitHub ansehen")),
      h("div", { class: "aktionen-zeile" },
        p.pruefung === "gruen" ? h("button", { class: "knopf klein gruen", type: "button", "data-k": "ki-uebernehmen-" + p.nr, disabled: g.laedt, onclick: () => kiGhAktion("uebernehmen", { nr: p.nr }, "Übernommen. Die Website wird gebaut und geprüft.") }, "Übernehmen") : null,
        p.auftrag ? h("button", { class: "knopf klein zweit", type: "button", "data-k": "ki-nachbessern-" + p.nr, disabled: g.laedt, onclick: () => { g.nach = g.nach === p.nr ? null : p.nr; kiZeichneGh(); } }, "Nachbessern") : null,
        h("button", { class: "knopf klein zweit", type: "button", "data-k": "ki-verwerfen-" + p.nr, disabled: g.laedt, onclick: () => kiGhAktion("verwerfen", { nr: p.nr }, "Verworfen") }, "Verwerfen")),
      g.nach === p.nr ? h("form", { class: "stapel", style: "gap:8px", onsubmit: (ev) => { ev.preventDefault(); if (g.text.trim()) kiGhAktion("kommentar", { nr: p.auftrag, text: g.text.trim() }, "Die KI bessert nach"); } },
        h("textarea", { class: "eingabe", rows: "2", "data-k": "ki-nachbessern-text", placeholder: "Was soll anders werden?", "aria-label": "Was soll anders werden?", oninput: (ev) => { g.text = ev.target.value; } }, g.text),
        h("button", { class: "knopf klein", type: "submit", "data-k": "ki-nachbessern-los" }, "Senden")) : null));
  }
  return h("section", { class: "blatt stapel gh-box", id: "ki-gh", "data-k": "ki-gh" }, kopf, inhalt);
}
async function kiAnGitHub(knopfEl, n) {
  knopfEl.disabled = true;
  const titel = ((n.t.match(/###\s*Ziel\s*\n+([^\n]+)/) || [])[1] || "Auftrag aus der Werkstatt").replace(/\[\d+\]/g, "").trim().slice(0, 100);
  try { const j = await kiRuf({ was: "auftrag", titel, text: n.t }); n.issue = { nr: j.nummer, url: j.url }; kiSichern(); toast("Auftrag #" + j.nummer + ": Die KI arbeitet daran"); render(); kiAenderungenLaden(); }
  catch (e) { knopfEl.disabled = false; toast(e.meldung || "GitHub antwortet nicht"); }
}
// Auftrag aus der Werkstatt in die Zwischenablage (für den Programmier-Agenten oder Claude)
async function kiKopieren(knopfEl, text) {
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { ok = false; }
  if (!ok) { const t = h("textarea", { class: "eingabe", readonly: true, "aria-label": "Auftrag zum Kopieren" }); t.value = text; knopfEl.replaceWith(t); t.select(); return; }
  toast("Auftrag kopiert");
}
async function kiTesten() {
  S.ki.test = "laeuft"; render();
  try { const j = await kiRuf({ was: "test" }); S.ki.test = Object.fromEntries(j.modelle.map((m) => [m.id, m])); } catch (e) { S.ki.test = { fehler: e.meldung }; }
  render();
}

/* --- Darstellung --- */
// Antworttext: Markdown wie in den Zusammenfassungen. Quellenangaben [2] werden zu Knöpfen, die zur Quelle springen.
// Codeblöcke (```) kommen vor allem aus der Werkstatt: als eigener, seitlich scrollender Kasten
function kiMd(text, n) {
  const teile = String(text).split(/^```[^\n]*$/m), box = h("div", { class: "md" });
  teile.forEach((t, i) => {
    if (i % 2) box.append(h("pre", { class: "ki-code" }, h("code", null, t.replace(/^\n/, "").replace(/\n$/, ""))));
    else if (t.trim()) box.append(...kiMdTeil(t, n).childNodes);
  });
  return box;
}
function kiMdTeil(text, n) {
  const roh = String(text).split("\n").filter((z) => !z.trim().startsWith(":::")).map((z) => z.replace(/^(\s*)#{1,6}\s+/, "$1### ")).join("\n")
    .replace(/\[(\d{1,2}(?:\s*[,;]\s*\d{1,2})*)\]/g, (m, nrn) => nrn.split(/[,;]/).map((x) => "" + x.trim() + "").join(""));
  const box = md(roh), gang = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), knoten = [];
  for (let k = gang.nextNode(); k; k = gang.nextNode()) if (k.nodeValue.includes("")) knoten.push(k);
  for (const k of knoten) {
    const frag = document.createDocumentFragment();
    k.nodeValue.split(/(\d+)/).forEach((t, i) => {
      if (i % 2 === 0) { if (t) frag.append(t); return; }
      const st = (n.stellen || []).find((s) => s.nr === Number(t));
      frag.append(st ? h("button", { class: "zitat", type: "button", title: st.name, "aria-label": "Quelle " + t + ": " + st.name, onclick: (ev) => kiQuelleZeigen(ev.currentTarget, st.nr) }, t) : "[" + t + "]");
    });
    k.replaceWith(frag);
  }
  return box;
}
function kiQuelleZeigen(knopf, nr) {
  const fussEl = knopf.closest(".ki-antwort").querySelector(".ki-fuss"); if (!fussEl) return;
  fussEl.open = true;
  const li = fussEl.querySelector('[data-nr="' + nr + '"]'); if (!li) return;
  li.scrollIntoView({ block: "center", behavior: "smooth" });
  li.classList.add("blink"); setTimeout(() => li.classList.remove("blink"), 1600);
}
const kiHost = (url) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch (e) { return ""; } };
function kiZurStelle(s) {
  const p = (S.index.pruefungen || []).find((x) => (x.module || []).includes(s.m)); if (!p) return;
  const E = s.a === "f" || s.a === "z" ? (S.einheiten[s.m] || []).find((x) => x.nr === s.v) : null;
  if (E && E.v && E.v.recap) geh("recap", { pid: p.id, mid: s.m, nr: s.v }); else geh("pruefung", { pid: p.id });
}
function kiAntwort(n) {
  const stellen = (n.stellen || []).filter((s) => s && s.name), spurL = (n.spur || []).filter((x) => x && x.name), letzter = spurL.filter((x) => ["Antwort", "Korrektur", "Vorsitz", "Stimme"].includes(x.rolle)).pop();
  const marke = n.puter ? ["", "Von " + n.puter] : n.modus === "allgemein" ? (stellen.length ? ["", "Mit Websuche"] : ["leer", n.ged ? "Mit Gedächtnis" : "Allgemein"]) : n.rat ? ["", "Rat aus " + n.rat + " Modellen"] : n.verbessert ? ["gruen", "Geprüft und verbessert"] : n.urteil === "ok" ? ["gruen", "Geprüft"]
    : n.urteil === "kleinigkeit" ? ["", "Geprüft, mit Hinweis"] : n.urteil === "fehler" ? ["rot", "Prüfer hat Zweifel"] : ["leer", "Ungeprüft"];
  const offeneHinweise = !n.verbessert && (n.urteil === "kleinigkeit" || n.urteil === "fehler") ? n.hinweise || [] : [];
  return h("article", { class: "ki-antwort blatt" },
    n.bewertung && KI_BEWERTUNG[n.bewertung] ? h("span", { class: "marker " + KI_BEWERTUNG[n.bewertung][0], "data-k": "ki-bewertung" }, KI_BEWERTUNG[n.bewertung][1]) : null,
    kiMd(kiOhneMarken(n.t), n),
    n.puterHinweis ? h("p", { class: "mini leise", "data-k": "puter-hinweis" }, n.puterHinweis) : null,
    offeneHinweise.length ? h("details", { class: "ki-hinweis" }, h("summary", null, "Hinweis des Prüfers"), h("p", null, offeneHinweise.join(" "))) : null,
    n.werk && /###\s*Ziel/.test(n.t) ? h("div", { class: "aktionen-zeile" }, h("button", { class: "knopf klein zweit", type: "button", "data-k": "ki-kopieren", onclick: (ev) => kiKopieren(ev.currentTarget, n.t) }, "Auftrag kopieren"),
      n.issue ? h("a", { class: "knopf klein zweit", href: n.issue.url, target: "_blank", rel: "noopener noreferrer", "data-k": "ki-issue" }, "Auftrag #" + n.issue.nr + " öffnen")
        : S.ki.status && S.ki.status.github ? h("button", { class: "knopf klein", type: "button", "data-k": "ki-github", onclick: (ev) => kiAnGitHub(ev.currentTarget, n) }, "An GitHub senden") : null) : null,
    n.suche === "nicht möglich" ? h("p", { class: "mini leise" }, "Die Websuche war gerade nicht möglich. Antwort ohne Suche.") : null,
    stimmeKnoepfe(n), // Vorlesen und Audio (88-stimme.js)
    kiFehlerZeile(n), // Fehler melden (ab 5.59)
    h("details", { class: "ki-fuss" },
      h("summary", null, n.werk ? h("span", { class: "marker leer" }, "Website") : null, h("span", { class: "marker " + marke[0] }, marke[0] === "gruen" ? ic("check") : null, marke[1]),
        n.pruefstand != null ? h("span", { class: "marker " + (n.pruefstand ? "gruen" : "rot") }, n.pruefstand ? "Prüfstand: richtig" : "Prüfstand: falsch") : null,
        h("span", null, stellen.length ? mehrzahl(stellen.length, "Quelle", "Quellen") : n.modus === "allgemein" ? "ohne Quellen" : n.werk ? "ohne Quelle aus dem Bauplan" : "ohne Quelle aus den Folien"), letzter ? h("span", null, letzter.name) : null),
      stellen.length ? h("ol", { class: "ki-quellen" }, stellen.map((s) => h("li", { "data-nr": s.nr },
        s.a === "w" ? [h("a", { class: "ki-quelle", href: s.url, target: "_blank", rel: "noopener noreferrer" }, s.name), h("p", { class: "mini leiser" }, kiHost(s.url))]
          : s.a === "b" || s.a === "d" ? h("strong", null, s.name) : h("button", { class: "ki-quelle", type: "button", onclick: () => kiZurStelle(s) }, s.name), s.auszug ? h("p", { class: "mini leise" }, s.auszug) : null))) : null,
      n.verbessert && (n.hinweise || []).length ? h("p", { class: "mini leise" }, "Der Prüfer hatte angemerkt: " + n.hinweise.join(" ")) : null,
      spurL.length ? h("ul", { class: "ki-spur mini leise" }, spurL.map((x) => h("li", null, x.rolle + ": " + x.name + " · über " + x.anbieter + " · " + ((x.ms || 0) / 1000).toFixed(1).replace(".", ",") + " s")),
        (n.erw || []).length ? h("li", null, "Erweiterungen: " + n.erw.join(", ")) : null) : null,
      n.gekuerzt ? h("p", { class: "mini leise" }, "Die Antwort wurde an der Längengrenze abgeschnitten.") : null));
}
function kiVorschlaege() {
  const z = ziel(), aus = [];
  if (z && z.next) { const wo = teilName(S.module[z.next.E.mid], true) === z.p.kurz ? z.p.kurz : z.p.kurz + ", " + teilName(S.module[z.next.E.mid], true); aus.push("Frag mich ab: " + wo + ", Vorlesung " + z.next.E.nr); }
  aus.push("Was soll ich heute lernen?");
  if (z && z.next) aus.push("Erkläre mir „" + z.next.E.titel + "“ einfach.");
  if ((S.ki.status || {}).werkstatt) aus.push("Auftrag: Im KI-Chat soll man Antworten vorlesen lassen können.");
  return aus;
}
function kiNachrichten() {
  const st = S.ki.status || {}, aus = [], liste = kiListe();
  if (!liste.length && !S.ki.laeuft) {
    const anbieter = [...new Set((st.modelle || []).map((m) => m.anbieter))].join(", ");
    return [h("div", { class: "ki-leer" }, figur("froh"),
      h("p", null, mitName(st.werkstatt ? "Frag mich etwas: zu deinen Vorlesungen, zur App oder einfach so." : "Frag mich etwas zu deinen Vorlesungen.")),
      h("div", { class: "ki-vorschlaege" }, kiVorschlaege().map((v, i) => h("button", { class: "ki-vorschlag", type: "button", "data-k": "ki-vorschlag-" + i, onclick: () => kiSenden(v) }, v))),
      h("p", { class: "mini leiser" }, "Antworten mit Quellen aus den Folien. Fragen gehen an KI-Anbieter (" + (anbieter || "Groq") + (kiWahl() !== "gratis" && puterAngemeldet() ? ", Claude und ChatGPT über Puter" : "") + "), bitte nichts Persönliches eingeben."))];
  }
  for (const n of liste) {
    if (n.r === "n") aus.push(h("div", { class: "ki-frage" }, n.t));
    else if (n.r === "k") aus.push(kiAntwort(n));
    else if (n.r === "s") aus.push(h("div", { class: "ki-notiz", role: "status" }, ic("pokal"), h("strong", null, n.t)));
    else aus.push(h("div", { class: "ki-fehler", role: "alert" }, h("span", null, n.t), n === liste[liste.length - 1] && n.frage ? knopf("Nochmal", () => kiNochmal(n.frage), "ki-nochmal", "klein zweit") : null));
  }
  if (S.ki.laeuft) aus.push(h("div", { class: "ki-laeuft", role: "status", "data-k": "ki-laeuft" }, h("span", { class: "ki-punkte", "aria-hidden": "true" }, h("i"), h("i"), h("i")), S.ki.laeuft.text));
  return aus;
}
// Zeichnet nur die Nachrichten neu. So bleiben Text und Schreibmarke im Eingabefeld, während die Antwort entsteht.
function kiZeichne(unten) {
  if ((S.ansicht || {}).name !== "ki" || imSpiel() || S.ergebnis) return;
  const liste = document.getElementById("ki-liste"); if (!liste) return render();
  liste.replaceChildren(...kiNachrichten());
  const los = $app.querySelector('[data-k="ki-senden"]'); if (los) los.disabled = !!S.ki.laeuft;
  const form = $app.querySelector('[data-k="ki-form"]'); if (form) form.classList.toggle("denkt", !!S.ki.laeuft); // Leuchtrand, solange die KI denkt
  const neu = $app.querySelector('[data-k="ki-neu"]'); if (neu) neu.hidden = !kiListe().length || !!S.ki.laeuft;
  stimmeMikroZeichnen();
  if (unten) requestAnimationFrame(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" }));
}
function viewKi() {
  const st = S.ki.status || {}, modi = ["auto", ...(st.modi || [])].filter((m) => KI_MODI[m]), bereiche = kiBereiche();
  const zeigGh = st.github && (kiLetzterBereich() === "website" || !!(S.ki.gh.liste && (S.ki.gh.liste.aenderungen || []).length));
  const kopf = h("section", { class: "stapel ki-kopf" },
    h("div", { class: "zeile", style: "flex-wrap:nowrap" }, h("h1", { class: "dehn" }, "KI-Chat"), h("span", { class: "marker" }, "Beta"),
      h("button", { class: "ki-rund", type: "button", "data-k": "ki-neu", "aria-label": "Neuer Chat", title: "Neuer Chat", hidden: !kiListe().length || !!S.ki.laeuft, onclick: kiNeu }, ic("plus")),
      kiVoll() ? h("button", { class: "ki-rund", type: "button", "data-k": "ki-gedaechtnis", "aria-label": "Gedächtnis", title: "Gedächtnis", "aria-expanded": S.gd.zeig ? "true" : "false", onclick: () => { S.gd.zeig = !S.gd.zeig; if (S.gd.zeig) gdLaden(); render(); } }, ic("netz")) : null,
      h("button", { class: "ki-rund", type: "button", "data-k": "ki-extras", "aria-label": "Einstellungen", title: "Einstellungen", "aria-expanded": S.ki.extras ? "true" : "false", onclick: () => { S.ki.extras = !S.ki.extras; render(); } }, ic("liste")),
      h("button", { class: "ki-rund", type: "button", "data-k": "ki-info", "aria-label": "Modelle und Verbindung", title: "Modelle und Verbindung", "aria-expanded": S.ki.info ? "true" : "false", onclick: () => { S.ki.info = !S.ki.info; render(); } }, ic("info"))),
    S.ki.extras ? h("section", { class: "blatt stapel klein", "data-k": "ki-extras-box" },
      bereiche.length > 2 ? [h("p", { class: "mini leise" }, "Worum geht es?"), h("div", { class: "segment ki-modi", role: "group", "aria-label": "Bereich" }, bereiche.map(([b, t]) =>
        h("button", { type: "button", "data-k": "ki-bereich-" + b, "aria-pressed": S.ki.bwahl === b ? "true" : "false", disabled: !!S.ki.laeuft, onclick: () => { S.ki.bwahl = b; ls.set("kt-ki-bwahl", b); render(); } }, t)))] : null,
      modi.length > 2 ? [h("p", { class: "mini leise" }, "Wie gründlich?"), h("div", { class: "segment ki-modi", role: "group", "aria-label": "Gründlichkeit" }, modi.map((m) =>
        h("button", { type: "button", "data-k": "ki-modus-" + m, "aria-pressed": S.ki.mwahl === m ? "true" : "false", title: KI_MODI[m][1], onclick: () => { S.ki.mwahl = m; ls.set("kt-ki-mwahl", m); render(); } }, KI_MODI[m][0])))] : null,
      puterWahl(),
      st.allgemein ? h("div", { class: "zeile ki-zeile" }, h("p", { class: "mini leise dehn" }, "Websuche immer an (sonst nur bei aktuellen Themen)"),
        h("button", { class: "ki-schalter", type: "button", "data-k": "ki-websuche", "aria-pressed": S.ki.websuche ? "true" : "false", onclick: () => { S.ki.websuche = !S.ki.websuche; ls.set("kt-ki-websuche", S.ki.websuche); render(); } }, ic("welt"), "Websuche")) : null) : null);
  if (!S.nutzer) return [kopf, h("section", { class: "blatt leise" }, S.anmeldung ? "Anmeldung läuft …" : "Melde dich an, um den KI-Chat zu nutzen.")];
  let info = null;
  if (S.ki.info) {
    const t = S.ki.test && typeof S.ki.test === "object" ? S.ki.test : null;
    info = h("section", { class: "blatt stapel klein", "data-k": "ki-infobox" },
      h("p", null, st.stufe === "voll" ? "Voller Zugang: alle Modelle, Rat und Verbindungstest." : "Offener Zugang für alle Angemeldeten, bis zu 20 Fragen pro Stunde."),
      h("ul", { class: "ki-modelle" }, (st.modelle || []).map((m) => { const e = t && t[m.id];
        return h("li", null, h("span", { class: "dehn" }, h("strong", null, m.name), " · " + m.familie + " · über " + m.anbieter),
          e ? h("span", { class: "marker " + (e.ok ? "gruen" : "rot") }, e.ok ? (e.ms / 1000).toFixed(1).replace(".", ",") + " s" : e.fehler === "limit" ? "Limit" : e.fehler === "zeit" ? "zu langsam" : "Fehler") : null); })),
      (st.erweiterungen || []).length ? h("p", { class: "klein" }, h("strong", null, "Erweiterungen: "), st.erweiterungen.map((x) => x.name).join(", ")) : null,
      t && t.fehler ? h("p", { class: "fehler" }, t.fehler) : null,
      st.stufe === "voll" ? h("div", { class: "aktionen-zeile" }, knopf(S.ki.test === "laeuft" ? "Teste …" : "Verbindung testen", kiTesten, "ki-test", "klein zweit", { disabled: S.ki.test === "laeuft" }),
        knopf("Prüfstand starten", kiPruefstand, "ki-pruefstand", "klein zweit", { disabled: !!S.ki.laeuft })) : null,
      st.stufe === "voll" ? h("p", { class: "mini leise" }, "Prüfstand: " + KI_PRUEFSTAND.length + " Aufgaben zum Anwenden und Übertragen. Zeigt, ob die KI sie richtig löst.") : null);
  }
  const feld = h("textarea", { class: "eingabe", "data-k": "ki-frage", rows: "1", maxlength: st.stufe === "voll" ? "4000" : "1500", placeholder: "Frag mich etwas …", "aria-label": "Deine Frage", enterkeyhint: "send",
    oninput: (ev) => { S.ki.entwurf = ev.target.value; ev.target.style.height = "auto"; ev.target.style.height = Math.min(ev.target.scrollHeight + 4, 150) + "px"; },
    // Am Rechner sendet die Eingabetaste, Umschalt+Eingabe macht eine neue Zeile. Am Handy macht die Eingabetaste eine neue Zeile.
    onkeydown: (ev) => { if (ev.key === "Enter" && !ev.shiftKey && !ev.isComposing && !(window.matchMedia && matchMedia("(pointer: coarse)").matches)) { ev.preventDefault(); kiSenden(); } } });
  feld.value = S.ki.entwurf;
  if (S.ki.entwurf) requestAnimationFrame(() => { feld.style.height = "auto"; feld.style.height = Math.min(feld.scrollHeight + 4, 150) + "px"; });
  if (st.github && !S.ki.gh.liste && !S.ki.gh.laedt && !S.ki.gh.fehler) setTimeout(kiAenderungenLaden, 0);
  if (kiWahl() !== "gratis" && !window.puter && !S.puter.laden) puterHolen().then(() => renderWennRuhig(), () => {}); // vorladen: die Anmeldung muss später sofort gehen
  return [kopf, info, kiVoll() && S.gd.zeig ? gdAnsicht() : null, zeigGh ? kiGhBox() : null,
    h("div", { class: "ki-liste", id: "ki-liste", "aria-live": "polite" }, kiNachrichten()),
    h("form", { class: "ki-eingabe" + (S.ki.abfrage ? " mit-abfrage" : "") + (S.ki.laeuft ? " denkt" : ""), "data-k": "ki-form", onsubmit: (ev) => { ev.preventDefault(); kiSenden(); } }, S.ki.abfrage ? kiAbfrageLeiste() : null, feld,
      stimmeKannHoeren() ? stimmeMikroKnopf() : null,
      h("button", { class: "knopf ki-los", type: "submit", "data-k": "ki-senden", "aria-label": "Senden", disabled: !!S.ki.laeuft }, ic("pfeil-r")))];
}
