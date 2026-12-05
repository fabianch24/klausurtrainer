/* ---------- Mein Tag: persönliches Dashboard (ab 5.19) ----------
   Nur für Fabian (voller KI-Zugang, kiVoll()). Die Daten kommen von der Web-App des Google-Skripts „Studium-Abruf“
   (werkzeug/abruf/Code.gs, doPost mit dem Firebase-Ausweis; das Skript antwortet nur Fabians eigenem Konto):
   Termine der nächsten Tage aus Google Kalender, ungelesene Mails (nur Absender und Betreff, nichts wird als gelesen markiert),
   neue Dateien aus Moodle und OLAT und Suche in Drive › Studium. „Erinnerung eintragen“ legt einen Termin mit Benachrichtigung
   im Google-Kalender an. Auf dem iPhone erinnert die Kalender-App, wenn das Google-Konto dort eingerichtet ist; für
   iCloud-Erinnerungen gibt es keine offizielle Schnittstelle. Der letzte Stand liegt in localStorage „kt-tag“ (schneller Start, offline).
   Abgaben (ab 5.21): fällige Moodle-Aufgaben und eigene Fristen, abhakbar; gespeichert im Google-Skript, gleich auf allen Geräten. */
const BRUECKE = "https://script.google.com/macros/s/AKfycbw8qGL_2ooRcPt2hhEBnpM047w_ORZHtj9-3R-qmagGQlj9CbOYD6IGIU1biz3Vfeib/exec";
S.tag = { daten: ls.get("kt-tag", null), laedt: false, fehler: null, sendet: false, meldung: null, q: "", treffer: null, sucht: false };
const tagSichtbar = () => !!(S.cloud && S.uid && kiVoll());
const TAG_FEHLER = { anmeldung: "Mein Tag gibt es nur für dein eigenes Konto.", eingabe: "Bitte gib einen Text und ein Datum an.", was: "Das Google-Skript kennt diese Aktion noch nicht.", intern: "Das Google-Skript hatte einen Fehler." };
async function ausweis() {
  if (window.__kt_test && window.__kt_ausweis) return window.__kt_ausweis; // nur Tests (tests/tag_test.js)
  const fb = fbBereit || await firebase(), u = fb.auth.currentUser;
  if (!u) throw new Error("abgemeldet");
  return u.getIdToken();
}
async function brueckeRuf(daten) {
  let r;
  try {
    const token = await ausweis();
    // Als einfache Anfrage (Text) ohne eigene Kopfzeilen: So antwortet die Web-App von Google ohne Vorabprüfung des Browsers.
    r = await fetch(BRUECKE, { method: "POST", body: JSON.stringify({ ...daten, token }), signal: AbortSignal.timeout(40000) });
  } catch (e) { throw { meldung: e && e.message === "abgemeldet" ? "Bitte melde dich neu an." : "Keine Verbindung zu Google. Bist du online?" }; }
  let j = null;
  try { j = await r.json(); } catch (e) {}
  // Die alte Fassung des Skripts kennt nur den Ausweis von GitHub und lehnt den Firebase-Ausweis am Aussteller ab (grund „iss“).
  if (j && !j.ok && j.fehler === "anmeldung" && j.grund === "iss") throw { meldung: "Noch nicht eingerichtet: Das Google-Skript „Studium-Abruf“ braucht einmal deine Freigabe für Kalender und Gmail." };
  if (!j || !j.ok) throw { meldung: TAG_FEHLER[j && j.fehler] || "Das Google-Skript ist gerade nicht erreichbar." };
  return j;
}
async function tagLaden(still) {
  if (!tagSichtbar() || S.tag.laedt) return;
  S.tag.laedt = true; S.tag.fehler = null;
  if (!still) renderWennRuhig();
  try {
    const j = await brueckeRuf({ was: "tag" });
    S.tag.daten = { abgaben: j.abgaben, eingang: j.eingang, stundenplan: j.stundenplan, stand: j.stand || new Date(jetzt()).toISOString() };
    ls.set("kt-tag", S.tag.daten);
  } catch (e) { S.tag.fehler = e.meldung || "Fehler beim Laden."; }
  S.tag.laedt = false; renderWennRuhig();
  if (!S.tag.fehler) folienFristen();
}
// Beim Öffnen auffrischen, wenn der Stand älter als ein paar Minuten ist
function tagFrisch(minuten) { const d = S.tag.daten; if (!d || jetzt() - Date.parse(d.stand || 0) > minuten * 60000) tagLaden(true); }
const tagDatum = (ms) => new Date(ms).toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" });
const tagUhr = (iso) => new Date(iso).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
const lokalerTag = (ms) => { const d = new Date(ms); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
function tagName(key) {
  const heute = lokalerTag(jetzt());
  if (key === heute) return "Heute";
  if (key === lokalerTag(jetzt() + 864e5)) return "Morgen";
  return new Date(key + "T12:00:00").toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "numeric" });
}
const teilFehler = (x) => x && !Array.isArray(x) && x.fehler;
// Dateinamen und Betreffzeilen ohne Leerzeichen (G1-A_WiSe26-27_V06_…) sollen auf schmalen Handys umbrechen können:
// Unterstriche werden Leerzeichen, in sehr langen Zeichenketten steht alle 20 Zeichen eine unsichtbare Umbruchstelle.
const umbrechbar = (x) => String(x == null ? "" : x).replace(/_+/g, " ").replace(/(\S{20})(?=\S)/g, "$1​");
// Stundenplan (ab 5.40, Fabian: „Einen Stundenplan hinzufügen“): feste Veranstaltungen mit ihren Terminen, beim ersten Mal aus seinem
// Uni-Kalender (Horde), gespeichert im Google-Skript und unter „Bearbeiten“ änderbar. Überschneidungen werden genannt.
const PLAN_TAGE = ["", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];
const PLAN_ARTEN = ["Vorlesung", "Übung", "Seminar", "Tutorium", "Ringvorlesung", "Sonstiges"];
const planDaten = () => { const p = S.tag.daten && S.tag.daten.stundenplan; return p && Array.isArray(p.eintraege) ? p : null; };
const planMin = (z) => { const [a, b] = String(z || "0:0").split(":").map(Number); return a * 60 + b; };
const planMs = (key, z) => Date.parse(key + "T" + z + ":00");
const planAm = (key) => (planDaten() ? planDaten().eintraege : []).filter((e) => (e.termine || []).includes(key)).sort((a, b) => planMin(a.von) - planMin(b.von));
function planNaechste(n) { // die nächsten Veranstaltungen ab jetzt, laufende zählen mit
  const aus = [], t = jetzt();
  for (let i = 0; i < 45 && aus.length < n; i++) { const key = lokalerTag(t + i * 864e5); for (const e of planAm(key)) if (planMs(key, e.bis) > t) aus.push({ ...e, key }); }
  return aus.slice(0, n);
}
function planZeile(e, key, amTag) {
  const t = jetzt(), laeuft = planMs(key, e.von) <= t && t < planMs(key, e.bis), vorbei = planMs(key, e.bis) <= t;
  const parallel = amTag.find((x) => x.id !== e.id && planMin(x.von) < planMin(e.bis) && planMin(e.von) < planMin(x.bis));
  return h("div", { class: "tag-zeile" + fachFarbe(e.fach) + (vorbei ? " plan-vorbei" : ""), "data-k": "plan-" + e.id + "-" + key },
    h("span", { class: "tag-punkt", style: "background:var(--fach)" }),
    h("span", { class: "mono tag-zeit" }, e.von + "–" + e.bis),
    h("span", { class: "dehn stapel", style: "gap:0" },
      h("span", null, h("span", { class: "fett" }, umbrechbar(e.kurz || e.titel)), e.art ? h("span", { class: "leise" }, " · " + e.art) : null),
      e.ort ? h("span", { class: "mini leise" }, umbrechbar(e.ort)) : null,
      parallel ? h("span", { class: "mini plan-parallel" }, "Gleichzeitig: " + (parallel.kurz || parallel.titel) + (parallel.art ? " (" + parallel.art + ")" : "")) : null),
    laeuft ? h("span", { class: "marker" }, "jetzt") : null);
}
function planTag(key) { const amTag = planAm(key); return h("div", { class: "stapel", style: "gap:6px" }, h("span", { class: "label" }, tagName(key)), amTag.map((e) => planZeile(e, key, amTag))); }
function planNeueTermine(wtag) { // jede Woche ab dieser Woche bis zum Ende des Semesters, ohne vorlesungsfreie Zeit
  const p = planDaten() || {}, alle = (p.eintraege || []).flatMap((e) => e.termine || []).sort(), ende = alle[alle.length - 1] || lokalerTag(jetzt() + 84 * 864e5), aus = [];
  const d = new Date(lokalerTag(jetzt()) + "T12:00:00"); d.setDate(d.getDate() + ((wtag - (d.getDay() || 7) + 7) % 7));
  for (let i = 0; i < 40 && lokalerTag(d.getTime()) <= ende; i++, d.setDate(d.getDate() + 7)) { const k = lokalerTag(d.getTime()); if (!(p.frei || []).some((f) => k >= f.von && k <= f.bis)) aus.push(k); }
  return aus.length ? aus : [lokalerTag(d.getTime())];
}
function planTagSetzen(e, neu) { // Wochentag ändern: alle Termine um dieselbe Zahl von Tagen verschieben
  const diff = neu - e.tag; e.tag = neu;
  e.termine = (e.termine || []).map((k) => { const d = new Date(k + "T12:00:00"); d.setDate(d.getDate() + diff); return lokalerTag(d.getTime()); });
}
async function planSpeichern() {
  const liste = S.tag.planEdit || [];
  if (liste.some((e) => !String(e.kurz || "").trim() || !/^\d\d:\d\d$/.test(e.von || "") || !/^\d\d:\d\d$/.test(e.bis || "") || e.von >= e.bis)) { S.tag.planMeldung = { fehler: true, text: "Bitte bei jeder Veranstaltung einen Namen angeben, Beginn vor Ende." }; return render(); }
  S.tag.planSendet = true; S.tag.planMeldung = null; render();
  try {
    const j = await brueckeRuf({ was: "stundenplan", eintraege: liste });
    S.tag.daten = { ...(S.tag.daten || {}), stundenplan: j.stundenplan }; ls.set("kt-tag", S.tag.daten);
    S.tag.planEdit = null; S.tag.planMeldung = { fehler: false, text: "Stundenplan gespeichert." };
  } catch (e) { S.tag.planMeldung = { fehler: true, text: e.meldung || "Speichern hat nicht geklappt." }; }
  S.tag.planSendet = false; render();
}
function planEditor() {
  const liste = S.tag.planEdit, feld = (titel, flex, kind) => h("label", { class: "stapel", style: "gap:4px;flex:" + flex }, h("span", { class: "klein fett" }, titel), kind);
  return h("div", { class: "stapel", style: "gap:10px", "data-k": "plan-editor" },
    liste.map((e, i) => h("fieldset", { class: "plan-feld stapel", "data-k": "plan-feld-" + i },
      h("div", { class: "eingabe-zeile" },
        feld("Name", "2 1 180px", h("input", { class: "eingabe", value: e.kurz || "", maxlength: "60", placeholder: "z. B. Arithmetik", "data-k": "plan-kurz-" + i, oninput: (ev) => { e.kurz = ev.target.value; } })),
        feld("Art", "1 1 130px", h("select", { class: "eingabe", "data-k": "plan-art-" + i, onchange: (ev) => { e.art = ev.target.value; } }, PLAN_ARTEN.map((a) => h("option", { value: a, selected: (e.art || "Vorlesung") === a || null }, a))))),
      h("div", { class: "eingabe-zeile" },
        feld("Tag", "1 1 120px", h("select", { class: "eingabe", "data-k": "plan-tag-" + i, onchange: (ev) => { planTagSetzen(e, Number(ev.target.value)); render(); } }, [1, 2, 3, 4, 5, 6].map((t) => h("option", { value: t, selected: e.tag === t || null }, PLAN_TAGE[t])))),
        feld("Von", "1 1 100px", h("input", { class: "eingabe", type: "time", value: e.von || "", "data-k": "plan-von-" + i, oninput: (ev) => { e.von = ev.target.value; } })),
        feld("Bis", "1 1 100px", h("input", { class: "eingabe", type: "time", value: e.bis || "", "data-k": "plan-bis-" + i, oninput: (ev) => { e.bis = ev.target.value; } }))),
      feld("Ort", "1 1 auto", h("input", { class: "eingabe", value: e.ort || "", maxlength: "60", placeholder: "z. B. Hörsaalzentrum Westend, HZ 5", "data-k": "plan-ort-" + i, oninput: (ev) => { e.ort = ev.target.value; } })),
      h("div", { class: "zeile", style: "gap:8px;flex-wrap:wrap" },
        h("span", { class: "mini leise dehn" }, (e.termine || []).length + ((e.termine || []).length === 1 ? " Termin" : " Termine") + ((e.termine || []).length ? ", " + tagName(e.termine[0]) + " bis " + tagName(e.termine[e.termine.length - 1]) : "")),
        knopf("Entfernen", () => { liste.splice(i, 1); render(); }, "plan-weg-" + i, "klein zweit")))),
    h("div", { class: "zeile", style: "gap:8px;flex-wrap:wrap" },
      knopf("Veranstaltung hinzufügen", () => { liste.push({ kurz: "", art: "Vorlesung", tag: 1, von: "10:00", bis: "12:00", ort: "", fach: "", termine: planNeueTermine(1) }); render(); }, "plan-neu", "klein zweit"),
      knopf(S.tag.planSendet ? "Speichert …" : "Speichern", () => planSpeichern(), "plan-speichern", "klein", { disabled: !!S.tag.planSendet }),
      knopf("Abbrechen", () => { S.tag.planEdit = null; S.tag.planMeldung = null; render(); }, "plan-abbrechen", "klein zweit")));
}
// Kürzel für schmale Kästchen im Wochenraster: „Sb1“, „G1 Ü“, „FW1“, „ÄB“
const planKuerzel = (e) => { const w = String(e.fach || e.kurz || e.titel || "?").trim().split(/\s+/), k = /^BW/.test(w[0]) && w[1] ? w[1] : w[0].length <= 4 ? w[0] : w.map((x) => x[0]).join("").slice(0, 3).toUpperCase(); return k + (e.art === "Übung" ? " Ü" : e.art === "Tutorium" ? " T" : ""); };
// Wochenraster (ab 5.41, Fabian: „Tage als Spalten, Zeit als Zeilen“): Woche mit der nächsten Veranstaltung, mit Pfeilen blättern
function planRaster() {
  const t = jetzt(), naechste = planNaechste(1)[0], basis = new Date((naechste ? naechste.key : lokalerTag(t)) + "T12:00:00");
  basis.setDate(basis.getDate() - ((basis.getDay() + 6) % 7) + 7 * (S.tag.wocheV || 0)); // Montag der Woche
  const tage = [];
  for (let i = 0; i < 7; i++) { const d = new Date(basis); d.setDate(basis.getDate() + i); const k = lokalerTag(d.getTime()); if (i < 5 || planAm(k).length) tage.push(k); }
  const alle = tage.flatMap((k) => planAm(k)), PX = 40, heute = lokalerTag(t);
  const ab = Math.min(8, ...alle.map((e) => Math.floor(planMin(e.von) / 60))), bis = Math.max(16, ...alle.map((e) => Math.ceil(planMin(e.bis) / 60))), hoehe = (bis - ab) * PX;
  const datum = (k) => new Date(k + "T12:00:00");
  const spalte = (k) => {
    const am = planAm(k), spur = [], ende = [];
    for (const e of am) { let s = ende.findIndex((x) => x <= planMin(e.von)); if (s < 0) s = ende.length; ende[s] = planMin(e.bis); spur.push(s); }
    const n = Math.max(1, ende.length);
    return h("div", { class: "raster-tag" + (k === heute ? " heute" : ""), style: "height:" + hoehe + "px;--px:" + PX + "px" },
      am.map((e, i) => h("div", { class: "raster-block" + fachFarbe(e.fach) + (n > 1 ? " geteilt" : "") + (planMs(k, e.bis) <= t ? " plan-vorbei" : ""), "data-k": "plan-raster-" + e.id + "-" + k,
        title: e.von + "–" + e.bis + " " + (e.kurz || e.titel) + (e.art ? " (" + e.art + ")" : "") + (e.ort ? ", " + e.ort : ""),
        style: "top:" + (planMin(e.von) - ab * 60) * PX / 60 + "px;height:" + (planMin(e.bis) - planMin(e.von)) * PX / 60 + "px;left:" + spur[i] * 100 / n + "%;width:" + 100 / n + "%" },
        h("span", { class: "fett raster-l" }, e.kurz || e.titel), h("span", { class: "fett raster-k" }, planKuerzel(e)), e.ort ? h("span", { class: "leise raster-o" }, e.ort.split(",").pop().trim()) : null)));
  };
  return h("div", { class: "stapel", style: "gap:8px", "data-k": "plan-raster" },
    h("div", { class: "zeile", style: "gap:8px" }, h("span", { class: "klein fett dehn" }, "Woche ab " + datum(tage[0]).toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "numeric" })),
      knopf("‹", () => { S.tag.wocheV = (S.tag.wocheV || 0) - 1; render(); }, "plan-zurueck", "klein zweit", { "aria-label": "Vorige Woche" }),
      knopf("›", () => { S.tag.wocheV = (S.tag.wocheV || 0) + 1; render(); }, "plan-vor", "klein zweit", { "aria-label": "Nächste Woche" })),
    h("div", { class: "raster", style: "grid-template-columns:2.4rem repeat(" + tage.length + ",minmax(0,1fr))" },
      h("span", null), tage.map((k) => h("span", { class: "raster-kopf mini" + (k === heute ? " heute" : "") }, PLAN_TAGE[(datum(k).getDay() + 6) % 7 + 1].slice(0, 2) + " " + datum(k).getDate() + ".")),
      h("div", { class: "raster-zeiten", style: "height:" + hoehe + "px" }, Array.from({ length: bis - ab }, (_, i) => h("span", { class: "mini leise", style: "top:" + i * PX + "px" }, ab + i + ":00"))),
      tage.map(spalte)));
}
function stundenplanTeil() {
  const roh = S.tag.daten && S.tag.daten.stundenplan, p = planDaten(), heute = lokalerTag(jetzt());
  const naechste = planNaechste(1)[0], frei = p && (p.frei || []).find((f) => heute >= f.von && heute <= f.bis);
  const inhalt = S.tag.planEdit ? planEditor()
    : teilFehler(roh) ? h("p", { class: "fehler klein" }, "Stundenplan nicht lesbar.")
    : !p ? h("p", { class: "klein leise" }, S.tag.laedt ? "Lädt …" : "Noch nichts geladen.")
    : !p.eintraege.length ? h("p", { class: "klein leise" }, "Noch keine Veranstaltungen. Tippe auf Bearbeiten und trag deine festen Termine ein.")
    : h("div", { class: "stapel", style: "gap:10px" },
      frei ? h("p", { class: "klein", "data-k": "plan-frei" }, (frei.text || "Vorlesungsfrei") + " bis " + tagName(frei.bis) + ".") : null,
      naechste ? planTag(naechste.key) : h("p", { class: "klein leise" }, "Keine Veranstaltungen mehr in diesem Semester."),
      planRaster());
  return h("section", { class: "blatt stapel", "data-k": "tag-stundenplan" },
    h("div", { class: "zeile", style: "gap:8px;flex-wrap:wrap" }, h("h2", { class: "tag-titel dehn" }, ic("kalender"), "Stundenplan"),
      p && !S.tag.planEdit ? knopf("Bearbeiten", () => { S.tag.planEdit = JSON.parse(JSON.stringify(p.eintraege)); S.tag.planMeldung = null; render(); }, "plan-bearbeiten", "klein zweit") : null),
    inhalt,
    S.tag.planMeldung ? h("p", { class: "klein " + (S.tag.planMeldung.fehler ? "fehler" : "ok-text"), "data-k": "plan-meldung", role: "status" }, S.tag.planMeldung.text) : null,
    p && p.quelle && !S.tag.planEdit ? h("p", { class: "mini leise" }, (p.quelle === "App" ? "Von dir geändert" : "Aus deinem " + p.quelle) + ", Stand " + new Date(String(p.stand).slice(0, 10) + "T12:00:00").toLocaleDateString("de-DE") + ".") : null);
}
// Warum Moodle fehlt, in Klartext und mit dem Weg zur Lösung (ab 5.38.1, Fabian: „Moodle ist nicht mehr verbunden“; ab 5.39 verbindet der Studium-Helfer selbst neu)
function moodleHinweis(grund, stand) {
  const abgelaufen = /abgelaufen|neu verbinden|invalidtoken|token/i.test(grund);
  return h("div", { class: "mini leise stapel", "data-k": "moodle-hinweis", style: "gap:4px" },
    h("p", null, abgelaufen ? "Der Moodle-Zugang ist abgelaufen. Deshalb kommen gerade keine neuen Vorlesungen und keine Moodle-Abgaben." : "Moodle antwortet gerade nicht, du siehst deine eigenen Fristen. Grund: " + String(grund).replace(/^Moodle:\s*/, "").slice(0, 160)),
    abgelaufen ? h("p", null, "So geht es weiter: Am PC Chrome öffnen und bei Moodle anmelden. Der Studium-Helfer in Chrome holt dann von selbst einen neuen Zugang (solange er auf die Anmeldung wartet, steht M an seinem Symbol). Neue Vorlesungen kommen danach spätestens nach drei Stunden.") : null,
    stand ? h("p", null, "Was schon abgegeben ist, zeigt der letzte Stand aus Moodle (" + tagName(lokalerTag(Date.parse(stand))) + ").") : null);
}
// Abgaben (ab 5.21): Fristen aus Moodle und eigene, abhakbar. Gespeichert im Google-Skript, damit es auf allen Geräten gleich ist.
const FACH_ANZEIGE = { "BW-A Sb1": "Bildungswissenschaften · Sb1", "BW-A Sb2": "Bildungswissenschaften · Sb2", "BW-A": "Bildungswissenschaften",
  "FD1 Literaturdidaktik": "Literaturdidaktik", "FW1 Sprachwissenschaft": "Sprachwissenschaft", "G1 Arithmetik": "Arithmetik" };
const FRIST_FAECHER = ["BW-A Sb1", "BW-A Sb2", "FD1 Literaturdidaktik", "FW1 Sprachwissenschaft", "G1 Arithmetik", "Sonstiges"];
const fachAnzeige = (f) => FACH_ANZEIGE[f] || f || "Sonstiges";
const fachFarbe = (f) => (/^BW-A/.test(f || "") ? " fach-bwa" : /^FD1/.test(f || "") ? " fach-fd1" : /^FW1/.test(f || "") ? " fach-fw1" : /^G1/.test(f || "") ? " fach-g1" : "");
const fristKey = (f) => (/^\d{4}-\d\d-\d\d$/.test(f) ? f : lokalerTag(Date.parse(f)));
const fristTage = (f) => Math.round((Date.parse(fristKey(f) + "T12:00:00") - Date.parse(lokalerTag(jetzt()) + "T12:00:00")) / 864e5);
function fristWann(x) {
  const n = fristTage(x.faellig);
  return n === 0 ? "heute fällig" : n === 1 ? "morgen fällig" : n > 1 ? "in " + n + " Tagen" : n === -1 ? "seit gestern überfällig" : "seit " + -n + " Tagen überfällig";
}
const fristDatum = (x) => new Date(fristKey(x.faellig) + "T12:00:00").toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "numeric" }) + (/T/.test(x.faellig) ? ", " + tagUhr(x.faellig) + " Uhr" : "");
const abgabenListe = () => { const a = S.tag.daten && S.tag.daten.abgaben; return a && Array.isArray(a.liste) ? a.liste : null; };
function abgabenSetzen(j) { if (j && j.abgaben && Array.isArray(j.abgaben.liste)) { S.tag.daten = { ...(S.tag.daten || {}), abgaben: j.abgaben }; ls.set("kt-tag", S.tag.daten); } }
async function abhaken(x, an) {
  if (S.tag.hakt) return;
  S.tag.hakt = x.id; S.tag.abMeldung = null; x.erledigt = an; render();
  try { abgabenSetzen(await brueckeRuf({ was: "abhaken", id: x.id, erledigt: an })); }
  catch (e) { x.erledigt = !an; S.tag.abMeldung = { fehler: true, text: e.meldung }; }
  S.tag.hakt = null; render();
}
async function fristEintragen(form) {
  const d = Object.fromEntries(new FormData(form));
  if (!String(d.titel || "").trim() || !d.datum) { S.tag.abMeldung = { fehler: true, text: TAG_FEHLER.eingabe }; return render(); }
  S.tag.fristSendet = true; S.tag.abMeldung = null; render();
  try {
    abgabenSetzen(await brueckeRuf({ was: "frist", titel: d.titel, fach: d.fach, datum: d.datum }));
    S.tag.abMeldung = { fehler: false, text: "Eingetragen: „" + String(d.titel).trim() + "“, fällig " + tagName(d.datum) + "." };
    S.tag.fristEntwurf = null; S.tag.fristAuf = false;
  } catch (e) { S.tag.abMeldung = { fehler: true, text: e.meldung }; S.tag.fristEntwurf = d; }
  S.tag.fristSendet = false; render();
}
// Fristen von Folien (ab 5.51, Fabians Wunsch): Die Lernpfad-Automatik liest Fristen mit Datum aus neuen Folien
// (werkzeug/vorlesung/neu.mjs, in index.json „fristen“). Mein Tag trägt jede künftige davon einmal als eigene Frist ein, mit Vorlesung
// und Folie im Titel. Steht dieselbe Abgabe schon in der Liste (wie gleicheAbgabe_ im Google-Skript: gleiches Fach und gleiche Nummer,
// ohne Nummern höchstens einen Tag auseinander), etwa aus Moodle oder von einem anderen Gerät, wird nichts eingetragen. Kommt sie später
// in Moodle, zeigt das Skript nur noch die Moodle-Aufgabe. Gemerkt wird je Gerät in localStorage „kt-folienfristen“, höchstens 3 neue je Laden.
const FOLIEN_FRISTEN = "kt-folienfristen";
const abgabeNr = (t) => { const m = /(selbsteinsch|aufgabe|abgabe|übung|uebung|blatt)\D{0,30}?(\d{1,2})(?!\d)/i.exec(String(t || "")); return m ? (/selbst/i.test(m[1]) ? "s" : "a") + Number(m[2]) : ""; };
const gleicheAbgabe = (x, fach, titel, datum) => {
  if (x.fach !== fach) return false;
  const a = abgabeNr(x.titel), b = abgabeNr(titel);
  return a && b ? a === b : Math.abs(fristTage(x.faellig) - fristTage(datum)) <= 1;
};
// Hinten „(Vorlesung 7, Folie 13)“. Würde das Skript darin eine falsche Nummer finden („Blatt hochladen, bis 12 Uhr“ wäre Nummer 12),
// stehen Folie und Uhrzeit vorn.
function folienTitel(f) {
  const bis = f.uhrzeit ? ", bis " + String(f.uhrzeit).replace(/^0/, "").replace(/:00$/, "") + " Uhr" : "";
  const hinten = f.was + bis + " (Vorlesung " + f.vl + ", Folie " + f.folie + ")";
  return abgabeNr(hinten) === abgabeNr(f.was) ? hinten : "Folie " + f.folie + " (Vorlesung " + f.vl + ")" + bis + ": " + f.was;
}
async function folienFristen() {
  const alle = (S.index && Array.isArray(S.index.fristen) && S.index.fristen) || [];
  if (S.tag.folienLaeuft || !tagSichtbar() || !abgabenListe()) return;
  S.tag.folienLaeuft = true;
  const gemerkt = ls.get(FOLIEN_FRISTEN, null) || {}, heute = lokalerTag(jetzt()), alt = lokalerTag(jetzt() - 60 * 864e5), neu = [];
  try {
    for (const f of alle) {
      if (!f || !f.id || !f.was || gemerkt[f.id] || !(String(f.datum) >= heute)) continue;
      const titel = folienTitel(f);
      if (abgabenListe().some((x) => gleicheAbgabe(x, f.fach, titel, f.datum))) { gemerkt[f.id] = f.datum; continue; }
      if (neu.length >= 3) break;
      abgabenSetzen(await brueckeRuf({ was: "frist", titel, fach: f.fach, datum: f.datum }));
      gemerkt[f.id] = f.datum; neu.push(f);
    }
  } catch (e) {} // still: beim nächsten Laden noch einmal
  for (const k of Object.keys(gemerkt)) if (!(String(gemerkt[k]) >= alt)) delete gemerkt[k];
  ls.set(FOLIEN_FRISTEN, gemerkt);
  if (neu.length) S.tag.abMeldung = { fehler: false, text: "Von den Folien eingetragen: " + neu.map((f) => "„" + f.was + "“, fällig " + tagName(f.datum)).join("; ") + "." };
  S.tag.folienLaeuft = false; renderWennRuhig();
}
async function fristWeg(x) {
  if (S.tag.hakt) return;
  S.tag.hakt = x.id; S.tag.abMeldung = null; render();
  try { abgabenSetzen(await brueckeRuf({ was: "frist-weg", id: x.id })); } catch (e) { S.tag.abMeldung = { fehler: true, text: e.meldung }; }
  S.tag.hakt = null; render();
}
function abgabeZeile(x) {
  const n = fristTage(x.faellig), offen = !x.erledigt, k = "abg-" + x.id;
  return h("div", { class: "abgabe" + fachFarbe(x.fach) + (offen ? (n < 0 && !x.unsicher ? " ueber" : "") : " erledigt"), "data-k": k },
    h("input", { type: "checkbox", id: k + "-c", class: "abgabe-haken", "data-k": k + "-haken", checked: !!x.erledigt, disabled: !!x.abgegeben || !!S.tag.hakt, onchange: (ev) => abhaken(x, ev.target.checked) }),
    h("label", { class: "dehn stapel", for: k + "-c", style: "gap:1px" },
      h("span", { class: "fett" }, umbrechbar(x.titel)),
      h("span", { class: "mini leise" }, fachAnzeige(x.fach) + " · " + fristDatum(x)),
      offen && x.unsicher ? h("span", { class: "klein leise" }, "Stand unklar, Moodle ist gerade nicht verbunden")
        : offen ? h("span", { class: "klein" + (n < 0 ? " fehler" : n <= 3 ? " fett" : " leise") }, fristWann(x) + (x.ab && Date.parse(x.ab) > jetzt() ? " · abgeben ab " + tagName(lokalerTag(Date.parse(x.ab))) : ""))
        : h("span", { class: "mini ok-text" }, x.abgegeben ? "In Moodle abgegeben" : "Erledigt")),
    x.url ? h("a", { class: "knopf klein zweit abgabe-knopf", href: x.url, target: "_blank", rel: "noopener", "aria-label": "In Moodle öffnen: " + x.titel }, "Moodle") : null,
    x.eigen && x.erledigt ? h("button", { class: "knopf klein zweit abgabe-knopf", type: "button", "data-k": k + "-weg", disabled: !!S.tag.hakt, "aria-label": "Aus der Liste nehmen: " + x.titel, title: "Aus der Liste nehmen", onclick: () => fristWeg(x) }, ic("x")) : null);
}
function abgabenTeil() {
  const a = S.tag.daten && S.tag.daten.abgaben, liste = abgabenListe(), e = S.tag.fristEntwurf || {};
  const offen = (liste || []).filter((x) => !x.erledigt), fertig = (liste || []).filter((x) => x.erledigt).reverse();
  const inhalt = teilFehler(a) ? h("p", { class: "fehler klein" }, "Abgaben nicht lesbar.")
    : !a ? h("p", { class: "klein leise" }, S.tag.laedt ? "Lädt …" : "Noch nichts geladen.")
    : !liste ? h("p", { class: "klein leise" }, "Abgaben kommen mit der neuen Version des Google-Skripts.")
    : h("div", { class: "stapel", style: "gap:8px" },
      offen.length ? offen.map(abgabeZeile) : h("p", { class: "klein leise" }, "Alles erledigt, nichts offen."),
      fertig.length ? h("details", { class: "abgabe-mehr", open: S.tag.erledigtAuf || null, ontoggle: (ev) => { S.tag.erledigtAuf = ev.currentTarget.open; } },
        h("summary", { class: "klein fett", "data-k": "abg-erledigt" }, "Erledigt (" + fertig.length + ")"),
        h("div", { class: "stapel", style: "gap:8px;margin-top:8px" }, fertig.map(abgabeZeile))) : null);
  const form = h("details", { class: "abgabe-mehr", open: S.tag.fristAuf || null, ontoggle: (ev) => { S.tag.fristAuf = ev.currentTarget.open; } },
    h("summary", { class: "klein fett", "data-k": "abg-neu" }, "Eigene Frist eintragen"),
    h("form", { class: "stapel tag-form", style: "margin-top:8px", "data-k": "abg-form", oninput: (ev) => { S.tag.fristEntwurf = Object.fromEntries(new FormData(ev.currentTarget)); }, onsubmit: (ev) => { ev.preventDefault(); fristEintragen(ev.currentTarget); } },
      h("label", { class: "stapel", style: "gap:4px" }, h("span", { class: "klein fett" }, "Was?"), h("input", { class: "eingabe", name: "titel", "data-k": "abg-was", maxlength: "120", placeholder: "z. B. Feedbackaufgabe 4", value: e.titel || "", required: true })),
      h("div", { class: "eingabe-zeile" },
        h("label", { class: "stapel", style: "gap:4px;flex:1 1 160px" }, h("span", { class: "klein fett" }, "Fach"),
          h("select", { class: "eingabe", name: "fach", "data-k": "abg-fach" }, FRIST_FAECHER.map((f) => h("option", { value: f, selected: (e.fach || "G1 Arithmetik") === f ? true : null }, fachAnzeige(f))))),
        h("label", { class: "stapel", style: "gap:4px;flex:1 1 140px" }, h("span", { class: "klein fett" }, "Fällig am"), h("input", { class: "eingabe", type: "date", name: "datum", "data-k": "abg-datum", value: e.datum || lokalerTag(jetzt() + 7 * 864e5), required: true }))),
      h("div", null, h("button", { class: "knopf", type: "submit", "data-k": "abg-eintragen", disabled: S.tag.fristSendet }, S.tag.fristSendet ? "Trage ein …" : "Frist eintragen"))));
  return h("section", { class: "blatt stapel", "data-k": "tag-abgaben" },
    h("h2", { class: "tag-titel" }, ic("check"), "Abgaben", offen.length ? h("span", { class: "marker" }, offen.length + " offen") : null),
    a && a.hinweis ? moodleHinweis(a.hinweis, a.moodleStand) : null,
    inhalt,
    S.tag.abMeldung ? h("p", { class: "klein " + (S.tag.abMeldung.fehler ? "fehler" : "ok-text"), "data-k": "abg-meldung", role: "status" }, S.tag.abMeldung.text) : null,
    liste ? form : null,
    h("p", { class: "mini leise" }, "Aus Moodle mit Fälligkeit und deine eigenen Fristen. Abgehakt gilt auf allen Geräten, in Moodle Abgegebenes hakt sich selbst ab."));
}
// Klausuren (ab 5.51, Fabians Wunsch): zwei Wochen vorher steht jede Klausur in Mein Tag (ganz oben) und auf der Startkarte, mit dem
// Termin aus den Unterlagen (index.json „pruefungen“, gepflegt in src/daten.py) und einem Knopf zum Lernen. Fächer ohne Klausur nie.
const KLAUSUR_TAGE = 14;
const klausurTage = (p) => tagNr(Date.parse(p.datum + "T12:00:00")) - tagNr(jetzt());
const klausurenBald = () => ((S.index && S.index.pruefungen) || []).filter((p) => !p.ohneKlausur && /^\d{4}-\d\d-\d\d$/.test(p.datum || "") && klausurTage(p) >= 0 && klausurTage(p) <= KLAUSUR_TAGE)
  .sort((a, b) => a.datum.localeCompare(b.datum));
const klausurWann = (p) => { const n = klausurTage(p); return n === 0 ? "heute" : n === 1 ? "morgen" : "in " + n + " Tagen"; };
function klausurenTeil() {
  const ks = klausurenBald();
  if (!ks.length) return null;
  return h("section", { class: "blatt stapel", "data-k": "tag-klausuren" },
    h("h2", { class: "tag-titel" }, ic("ziel"), ks.length === 1 ? "Klausur bald" : "Klausuren bald"),
    h("div", { class: "stapel", style: "gap:8px" }, ks.map((p) => h("div", { class: "abgabe" + fachFarbe(p.code), "data-k": "klausur-" + p.id },
      h("div", { class: "dehn stapel", style: "gap:1px;min-width:0;overflow-wrap:anywhere" },
        h("span", { class: "fett" }, umbrechbar(p.titel)),
        h("span", { class: "mini leise" }, umbrechbar(p.termin || tagName(p.datum))),
        p.format ? h("span", { class: "mini leise" }, umbrechbar(p.format)) : null,
        h("span", { class: "klein" + (klausurTage(p) <= 3 ? " fett" : " leise") }, klausurWann(p))),
      h("button", { class: "knopf klein zweit abgabe-knopf", type: "button", "data-k": "klausur-" + p.id + "-lernen", onclick: () => { ls.set("kt-pid", p.id); geh("pruefung", { pid: p.id }); } }, "Lernen")))));
}
// Aktuelle Vorlesungen (ab 5.57, Fabian: „die aktuellen Folien der Woche auf einen Blick, sodass ich sofort draufgehen kann“): je Fach
// die neueste Vorlesung mit Stoff, Antippen öffnet die Zusammenfassung (Recap) oder die Vorlesung im Lernpfad. „Neu“ bis 7 Tage nach dem Erstellen.
function neuesteVorlesungen() {
  const out = [];
  for (const p of (S.index && S.index.pruefungen) || []) for (const m of modsVon(p)) {
    const E = [...(S.einheiten[m.id] || [])].reverse().find((x) => x.lektionen.length || (x.v && x.v.recap));
    if (E && !out.some((o) => o.E === E)) out.push({ p, m, E, neu: !!(E.v && E.v.erstellt) && tagNr(jetzt()) - tagNr(Date.parse(E.v.erstellt + "T12:00:00")) <= 7 });
  }
  return out;
}
function vorlesungOeffnen(o) {
  ls.set("kt-pid", o.p.id);
  if (o.E.v && o.E.v.recap) return geh("recap", { pid: o.p.id, mid: o.m.id, nr: o.E.nr });
  ls.set("kt-mid", o.m.id); geh("pruefung", { pid: o.p.id });
  setTimeout(() => { const el = $app.querySelector('[data-k="einheit-' + o.m.id + '-' + o.E.nr + '"]'); if (el) el.scrollIntoView({ block: "start" }); }, 60);
}
function vorlesungenTeil() {
  const vs = neuesteVorlesungen();
  if (!vs.length) return null;
  return h("section", { class: "blatt stapel", "data-k": "tag-vorlesungen" },
    h("h2", { class: "tag-titel" }, ic("buch"), "Aktuelle Vorlesungen"),
    h("div", { class: "stapel", style: "gap:8px" }, vs.map((o) => h("div", { class: "abgabe tag-vl" + fachFarbe(o.p.code), "data-k": "vl-" + o.m.id + "-" + o.E.nr, onclick: () => vorlesungOeffnen(o), style: "cursor:pointer" },
      h("div", { class: "dehn stapel", style: "gap:1px;min-width:0;flex:1 1 auto;overflow-wrap:anywhere" },
        h("span", { class: "mini leise" }, umbrechbar(teilName(o.m)) + " · Vorlesung " + o.E.nr + (o.neu ? " · neu" : "")),
        h("span", { class: "fett" }, umbrechbar(o.E.titel))),
      h("button", { type: "button", class: "knopf klein zweit abgabe-knopf", "aria-label": "Öffnen: " + o.E.titel }, o.E.v && o.E.v.recap ? "Lesen" : "Lernpfad")))),
    h("p", { class: "mini leise" }, "Je Fach die neueste Vorlesung. Antippen öffnet die Zusammenfassung."));
}
// Diese Woche (ab 5.63, Fabian: „alle Vorlesungen der Woche oben sehen, genauso wie Unterlagen suchen“): jede Veranstaltung der laufenden
// Woche aus dem Stundenplan, Vorlesungen mit ihrer Einheit im Lernpfad, sobald die Folien verarbeitet sind. Zuordnung über das Fach
// (Stundenplan „BW-A Sb1“ zu Modul „BW-A Sb1“, „FD1 Literaturdidaktik“ zu „Literaturdidaktik“) und den Termin: zuerst das Datum der
// Vorlesung aus den Folien, sonst die erste noch freie Einheit, die zwischen einem Tag vorher und sechs Tagen nachher erstellt wurde.
const MONATE = ["januar", "februar", "märz", "april", "mai", "juni", "juli", "august", "september", "oktober", "november", "dezember"];
function vlDaten(text) { // „2. Dezember 2026“, „23.11.2026/25.11.2026“ -> ["2026-12-02"], ["2026-11-23", "2026-11-25"]
  const aus = [], t = String(text || "");
  for (const m of t.matchAll(/(\d{1,2})\.(\d{1,2})\.(\d{4})/g)) aus.push(m[3] + "-" + String(m[2]).padStart(2, "0") + "-" + String(m[1]).padStart(2, "0"));
  for (const m of t.matchAll(/(\d{1,2})\.\s*([A-Za-zÄÖÜäöü]+)\s+(\d{4})/g)) { const i = MONATE.indexOf(m[2].toLowerCase()); if (i >= 0) aus.push(m[3] + "-" + String(i + 1).padStart(2, "0") + "-" + String(m[1]).padStart(2, "0")); }
  return aus;
}
function moduleZuFach(fach) {
  const f = String(fach || "").trim(), aus = [];
  if (!f) return aus;
  for (const p of (S.index && S.index.pruefungen) || []) for (const m of modsVon(p)) if (m.kurz === f || f.endsWith(" " + m.kurz)) aus.push({ p, m });
  return aus;
}
function wocheTage() { // Montag bis Sonntag der laufenden Woche
  const d = new Date(lokalerTag(jetzt()) + "T12:00:00"); d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => { const x = new Date(d); x.setDate(d.getDate() + i); return lokalerTag(x.getTime()); });
}
function wocheListe() {
  const tage = wocheTage(), termine = [];
  for (const key of tage) for (const e of planAm(key)) termine.push({ e, key });
  const vergeben = new Set(), zuordnen = (pm, pruef) => { for (const { p, m } of pm) for (const E of S.einheiten[m.id] || []) { const id = m.id + ":" + E.nr; if (!vergeben.has(id) && (E.lektionen.length || (E.v && E.v.recap)) && pruef(E)) { vergeben.add(id); return { p, m, E }; } } return null; };
  for (const t of termine) t.pm = /vorlesung/i.test(t.e.art || "") ? moduleZuFach(t.e.fach) : [];
  for (const t of termine) t.vl = t.pm.length ? zuordnen(t.pm, (E) => vlDaten(E.v && E.v.datum).includes(t.key)) : null;
  for (const t of termine) if (t.pm.length && !t.vl) t.vl = zuordnen(t.pm, (E) => { const er = E.v && E.v.erstellt; if (!/^\d{4}-\d\d-\d\d$/.test(er || "")) return false; const n = tagNr(Date.parse(er + "T12:00:00")) - tagNr(Date.parse(t.key + "T12:00:00")); return n >= -1 && n <= 6 && !vlDaten(E.v.datum).length; });
  return termine;
}
function wocheTeil() {
  const p = planDaten();
  if (!p) return null;
  const liste = wocheListe(), heute = lokalerTag(jetzt()), t0 = jetzt();
  if (!liste.length) return null;
  return h("section", { class: "blatt stapel", "data-k": "tag-woche" },
    h("h2", { class: "tag-titel" }, ic("buch"), "Diese Woche"),
    h("div", { class: "stapel", style: "gap:8px" }, liste.map(({ e, key, vl, pm }) => {
      const vorbei = planMs(key, e.bis) <= t0, laeuft = planMs(key, e.von) <= t0 && !vorbei;
      // OLAT-Fächer (ab 5.64, Text ab 5.65): Folien holt der OLAT-Abruf auf GitHub, sobald sie in OLAT stehen
      const olat = /^(FW1|G1)\b|Ästhetische/.test(e.fach || "");
      const status = vl ? "Vorlesung " + vl.E.nr + ": " + vl.E.titel : !pm.length ? null : vorbei ? (olat ? "Noch keine Folien in OLAT. Der Abruf schaut zu den Vorlesungszeiten und morgens und abends nach." : "Folien noch nicht verarbeitet") : "Folien kommen zur Vorlesung";
      return h("div", { class: "abgabe tag-vl" + fachFarbe(e.fach) + (vorbei && !vl ? " plan-vorbei" : "") + (key === heute ? " woche-heute" : ""), "data-k": "woche-" + e.id + "-" + key, onclick: vl ? () => vorlesungOeffnen(vl) : null, style: vl ? "cursor:pointer" : null },
        h("div", { class: "dehn stapel", style: "gap:1px;min-width:0;flex:1 1 auto;overflow-wrap:anywhere" },
          h("span", { class: "mini leise" }, tagName(key) + " · " + e.von + "–" + e.bis + (e.art ? " · " + e.art : "") + (laeuft ? " · jetzt" : "")),
          h("span", { class: "fett" }, umbrechbar(e.kurz || e.titel)),
          status ? h("span", { class: "klein" + (vl ? "" : " leise") }, umbrechbar(status)) : null),
        vl ? h("button", { type: "button", class: "knopf klein zweit abgabe-knopf", "aria-label": "Öffnen: " + vl.E.titel }, vl.E.v && vl.E.v.recap ? "Lesen" : "Lernpfad") : null);
    })),
    h("p", { class: "mini leise" }, "Alle Veranstaltungen von Montag bis Sonntag. Neue Folien holt die App kurz nach Beginn und nach Ende jeder Vorlesung."));
}
async function tagSuchen(q) {
  S.tag.q = String(q || "").trim(); if (S.tag.q.length < 2) return;
  S.tag.sucht = true; S.tag.treffer = null; render();
  try { S.tag.treffer = (await brueckeRuf({ was: "suche", q: S.tag.q })).treffer || []; }
  catch (e) { S.tag.treffer = { fehler: e.meldung }; }
  S.tag.sucht = false; render();
}
function viewTag() {
  tagFrisch(5);
  const d = S.tag.daten || {};
  const kopf = h("section", { class: "stapel" }, h("span", { class: "label" }, "Persönlich"), h("h1", null, "Mein Tag"),
    h("div", { class: "zeile", style: "gap:8px;flex-wrap:wrap" }, h("span", { class: "leise dehn" }, tagDatum(jetzt())),
      knopf(S.tag.laedt ? "Lädt …" : "Aktualisieren", () => tagLaden(), "tag-neu", "klein zweit", { disabled: S.tag.laedt })),
    S.tag.fehler ? h("p", { class: "fehler klein", "data-k": "tag-fehler" }, S.tag.fehler) : null,
    d.stand ? h("span", { class: "mini leiser" }, "Stand " + tagUhr(d.stand) + " Uhr") : null);
  const neu = Array.isArray(d.eingang) ? d.eingang : [];
  const eingang = h("section", { class: "blatt stapel", "data-k": "tag-eingang" }, h("h2", { class: "tag-titel" }, ic("ordner"), "Neu aus Moodle und OLAT"),
    teilFehler(d.eingang) ? h("p", { class: "fehler klein" }, "Google Drive nicht lesbar.") : !neu.length ? h("p", { class: "klein leise" }, d.eingang ? "Nichts Neues in den letzten 14 Tagen." : "Noch nichts geladen.")
      : h("div", { class: "stapel", style: "gap:6px" }, neu.map((f) => h("a", { class: "tag-link", href: f.url, target: "_blank", rel: "noopener" }, h("span", { class: "fett" }, umbrechbar(f.name)), h("span", { class: "mini leise" }, [f.fach || "Eingang", tagName(lokalerTag(Date.parse(f.zeit))), f.aktualisiert ? "neue Fassung" : ""].filter(Boolean).join(" · "))))));
  const tr = S.tag.treffer;
  const suche = h("section", { class: "blatt stapel", "data-k": "tag-suche" }, h("h2", { class: "tag-titel" }, ic("lupe"), "Unterlagen suchen"),
    h("form", { class: "eingabe-zeile", onsubmit: (ev) => { ev.preventDefault(); tagSuchen(ev.currentTarget.q.value); } },
      h("input", { class: "eingabe", name: "q", "data-k": "tag-q", placeholder: "Name oder Inhalt, z. B. Stellenwert", value: S.tag.q, minlength: "2", "aria-label": "Suche in Drive › Studium", oninput: (ev) => { S.tag.q = ev.target.value; } }),
      h("button", { class: "knopf klein", type: "submit", "data-k": "tag-suchen", disabled: S.tag.sucht }, S.tag.sucht ? "Sucht …" : "Suchen")),
    tr && tr.fehler ? h("p", { class: "fehler klein" }, tr.fehler) : Array.isArray(tr) ? (tr.length ? h("div", { class: "stapel", style: "gap:6px" }, tr.map((f) => h("a", { class: "tag-link", href: f.url, target: "_blank", rel: "noopener" },
      h("span", { class: "fett" }, umbrechbar(f.name)), h("span", { class: "mini leise" }, umbrechbar(f.pfad))))) : h("p", { class: "klein leise" }, "Nichts gefunden.")) : h("p", { class: "mini leise" }, "Sucht in Google Drive › Studium, auch im Text der PDFs."));
  const woche = wocheTeil(); // ab 5.63 oben: die Woche und die Suche, „Aktuelle Vorlesungen“ nur noch ohne Veranstaltungen in dieser Woche
  return [kopf, woche, suche, klausurenTeil(), woche ? null : vorlesungenTeil(), abgabenTeil(), stundenplanTeil(), eingang];
}
// Kurzer Blick auf der Startseite (nur für Fabian): Klausur in den nächsten zwei Wochen (ab 5.51), nächste offene Abgabe und nächste Veranstaltung (ab 5.40)
function tagKarte() {
  if (!tagSichtbar()) return null;
  tagFrisch(15);
  const d = S.tag.daten || {}, naechste = planNaechste(1)[0], ab = (abgabenListe() || []).find((x) => !x.erledigt && !x.unsicher), kl = klausurenBald()[0];
  return h("button", { class: "blatt flach tag-karte", type: "button", "data-k": "tag-karte", onclick: () => geh("tag") },
    h("div", { class: "ic-box" }, ic("kalender")),
    h("div", { class: "stapel dehn", style: "gap:2px;text-align:left" },
      h("span", { class: "fett" }, "Mein Tag"),
      kl ? h("span", { class: "klein", "data-k": "tag-karte-klausur" }, h("span", { class: "fett" }, "Klausur " + klausurWann(kl) + ": "), umbrechbar(kl.kurz)) : null,
      ab ? h("span", { class: "klein" + (fristTage(ab.faellig) < 0 ? " fehler" : ""), "data-k": "tag-karte-abgabe" }, h("span", { class: "fett" }, "Abgabe " + fristWann(ab) + ": "), umbrechbar(ab.titel) + " (" + fachAnzeige(ab.fach) + ")") : null,
      h("span", { class: "klein leise", "data-k": "tag-karte-plan" }, naechste ? tagName(naechste.key) + " " + naechste.von + ": " + umbrechbar(naechste.kurz || naechste.titel) + (naechste.ort ? " (" + umbrechbar(naechste.ort.split(",").pop().trim()) + ")" : "")
        : planDaten() ? "Keine Veranstaltungen in den nächsten Wochen" : S.tag.fehler && !S.tag.laedt ? S.tag.fehler : "Stundenplan lädt …")));
}
