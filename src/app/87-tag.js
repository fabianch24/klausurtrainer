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
const tagSichtbar = () => !!(S.cloud && kiVoll() && (S.uid || (angemeldetErwartet() && S.ki.status.uid === ls.get("kt-uid", null))));
const TAG_FEHLER = { anmeldung: "Mein Tag gibt es nur für dein eigenes Konto.", eingabe: "Bitte gib einen Text und ein Datum an.", was: "Das Google-Skript kennt diese Aktion noch nicht.", intern: "Das Google-Skript hatte einen Fehler." };
async function ausweis() {
  if (window.__kt_test && window.__kt_ausweis) return window.__kt_ausweis; // nur Tests (tests/tag_test.js)
  const u = await angemeldeter();
  if (!u) throw new Error("abgemeldet");
  return u.getIdToken();
}
async function brueckeRuf(daten, frist) {
  let r;
  try {
    const token = await ausweis();
    // Als einfache Anfrage (Text) ohne eigene Kopfzeilen: So antwortet die Web-App von Google ohne Vorabprüfung des Browsers.
    r = await fetch(BRUECKE, { method: "POST", body: JSON.stringify({ ...daten, token }), signal: AbortSignal.timeout(frist || 40000) });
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
  S.tag.laedt = true; S.tag.fehler = null; S.tag.versucht = jetzt();
  if (!still) renderWennRuhig();
  try {
    const j = await brueckeRuf({ was: "tag" });
    S.tag.daten = { abgaben: j.abgaben, eingang: j.eingang, stundenplan: j.stundenplan, stand: j.stand || new Date(jetzt()).toISOString() };
    ls.set("kt-tag", S.tag.daten);
  } catch (e) { S.tag.fehler = e.meldung || "Fehler beim Laden."; }
  S.tag.laedt = false; renderWennRuhig();
  if (!S.tag.fehler) folienFristen();
}
// Beim Öffnen auffrischen, wenn der Stand älter als ein paar Minuten ist. Höchstens ein Versuch je halbe Minute: ohne Netz
// bleibt der Stand alt, und jeder Fehlschlag zeichnet neu und käme sonst gleich wieder hier an (Dauerschleife, bis 7.51).
function tagFrisch(minuten) { const d = S.tag.daten; if (jetzt() - (S.tag.versucht || 0) < 30000) return; if (!d || jetzt() - Date.parse(d.stand || 0) > minuten * 60000) tagLaden(true); }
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
  return h("div", { class: "tag-zeile" + fachFarbe(e.fach) + (vorbei ? " plan-vorbei" : "") + (planOffenIst(e, key) ? " plan-gewaehlt" : ""), "data-k": "plan-" + e.id + "-" + key, role: "button", tabindex: "0", onclick: () => planOeffnen(e, key), onkeydown: (ev) => { if (ev.key === "Enter") planOeffnen(e, key); } },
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
      am.map((e, i) => h("div", { class: "raster-block" + fachFarbe(e.fach) + (n > 1 ? " geteilt" : "") + (planMs(k, e.bis) <= t ? " plan-vorbei" : "") + (planOffenIst(e, k) ? " plan-gewaehlt" : ""), "data-k": "plan-raster-" + e.id + "-" + k, role: "button", onclick: () => planOeffnen(e, k),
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
// Folien aus dem Stundenplan (ab 5.66, Fabian: „beim Stundenplan auf die Vorlesung drücken und zu den Folien weitergeleitet werden,
// bei der Mathe-Übung die Mathe-Übungsblätter“; ersetzt „Diese Woche“, das nur schon verarbeitete Vorlesungen zeigte). Sucht über die
// vorhandene Drive-Suche des Google-Skripts: Vorlesung N heißt in Drive „NN. Vorlesung – Thema“, N zählt die Vorlesungstermine des Fachs.
// Übungen zeigen die neuesten Blätter („07. Übung – Aufgabenblatt“). Dazu der Ordner in Drive und, falls verarbeitet, die Einheit im Lernpfad.
const PLAN_ORDNER = { "G1 Arithmetik": { v: "1yK0Din4qNzcA3Znpb4gzfxIIIle6qYwf", u: "1HL4XsqX7pvJ-el2ahNbSktlP70Y0U_Fi" }, "BW-A Sb1": { v: "1YYoIkxgnJuKMVzBI5mytMH1g5Mud2VXy" },
  "BW-A Sb2": { v: "142DiL9r9mV_nAmHxPRmqI6A65g9ep88e" }, "FD1 Literaturdidaktik": { v: "1_GuzX8t8y-pRAfWJfdWEActM1FWVXJxM" }, "FW1 Sprachwissenschaft": { v: "1xCgDXIPnoYkBrLmEGEVAGI5RfCY5ZE0Q" },
  "Ästhetische Bildung": { v: "1gP-SP3suU9nV2G4ucHxSIMl7NyB8l6wz" } };
const planUebung = (e) => /übung|tutorium/i.test(e.art || "");
const planOffenIst = (e, key) => !!(S.tag.offen && S.tag.offen.id === e.id && S.tag.offen.key === key);
function planNummer(e, key) { // die wievielte Vorlesung (oder Übung) des Fachs an diesem Tag ist
  const alle = new Set(); for (const x of (planDaten() || { eintraege: [] }).eintraege) if (x.fach === e.fach && planUebung(x) === planUebung(e)) for (const t of x.termine || []) alle.add(t);
  return [...alle].sort().indexOf(key) + 1;
}
function planEinheit(e, key, nr) { // passende Einheit im Lernpfad: Datum aus den Folien, sonst die gleiche Nummer
  if (planUebung(e)) return null;
  const pm = moduleZuFach(e.fach), fertig = (E) => E.lektionen.length || (E.v && E.v.recap);
  for (const { p, m } of pm) for (const E of S.einheiten[m.id] || []) if (fertig(E) && vlDaten(E.v && E.v.datum).includes(key)) return { p, m, E };
  for (const { p, m } of pm) for (const E of S.einheiten[m.id] || []) if (fertig(E) && E.nr === nr) return { p, m, E };
  return null;
}
// ab 5.69 (Fabian: „sucht sehr lange nach den Vorlesungen, kann man es beschleunigen? Ggf. die Folien automatisch auf die Seite hochladen“):
// 1. Folien, die schon in der App stehen (wissen/folien.json → v.pdf der Vorlesung), erscheinen sofort ohne Drive-Suche.
// 2. Sonst zeigt die App das letzte Suchergebnis aus dem Browser (kt-plansuche, 12 Stunden) sofort und fragt Drive im Hintergrund.
// 3. Die Suchen nach früheren Nummern laufen gleichzeitig statt nacheinander. 4. Beim Öffnen von Mein Tag sucht die App die Folien von heute vorab.
const PLAN_SUCHE_MS = 12 * 3600000;
function planOrdnerPfad(e, ue) { return "Studium › " + e.fach + " › " + (ue ? "Übungen" : "Vorlesungen"); }
function planSucheRoh(q) { // eine Drive-Suche, gemerkt im Browser; gleiche laufende Suchen teilen sich die Antwort
  const c = ls.get("kt-plansuche", {}), x = c[q];
  S.tag.suchen = S.tag.suchen || {};
  if (!S.tag.suchen[q]) S.tag.suchen[q] = brueckeRuf({ was: "suche", q }).then((j) => { const l = j.treffer || [], c2 = ls.get("kt-plansuche", {});
    for (const k of Object.keys(c2)) if (jetzt() - c2[k].t > PLAN_SUCHE_MS) delete c2[k];
    c2[q] = { t: l.length ? jetzt() : jetzt() - PLAN_SUCHE_MS + 120000, l }; ls.set("kt-plansuche", c2); return l; }).finally(() => { delete S.tag.suchen[q]; });
  return { gemerkt: x && x.l && x.l.length && jetzt() - x.t < PLAN_SUCHE_MS ? x.l : null, frisch: S.tag.suchen[q] }; // ab 6.30: ein leeres Ergebnis wird nie als „gemerkt“ gezeigt (neue Folien tauchten sonst bis zu 12 Stunden nicht auf)
}
function planFilter(l, ordner, n) {
  return (l || []).filter((t) => t && t.url && (t.pfad === ordner || String(t.pfad).startsWith(ordner + " › ")) && new RegExp("^0?" + n + "\\.").test(t.name))
    .sort((a, b) => a.name.localeCompare(b.name, "de", { numeric: true }));
}
function planNummern(ue, nr) { // gesuchte Nummern in Reihenfolge: die eigene; nur bei Übungen zusätzlich das letzte Blatt davor. Vorlesungen nie mit älteren Folien auffüllen (ab 6.24, Fabian: „bei der aktuellen Woche sind alte Vorlesungen, das darf nicht mehr passieren“)
  const l = [nr]; if (ue && nr > 1) l.push(nr - 1); return l;
}
function planWaehlen(o, listen) { // erste Nummer mit Treffern
  const nums = planNummern(o.ue, o.nr);
  for (let i = 0; i < nums.length; i++) if (listen[i] && listen[i].length) { o.treffer = listen[i]; o.vorher = i ? nums[i] : null; return true; }
  o.treffer = []; o.vorher = null; return false;
}
function planAusApp(e, key, nr) { // Folien aus den App-Daten (nur Vorlesungen, die schon im Lernpfad stehen; Zuordnung über das Datum wie planEinheit)
  const vl = planEinheit(e, key, nr), pdf = vl && vl.E.v && vl.E.v.pdf;
  return (pdf || []).map((d) => ({ name: d.name, url: "https://drive.google.com/file/d/" + encodeURIComponent(d.id) + "/view" }));
}
// Vorlesungsfolien aus dem Stundenplan öffnen sich in der App zum Mitschreiben (ab 6.50), Übungsblätter weiter in Drive
function planFolienOeffnen(ev, o, f) {
  const ziel = !o.ue && moduleZuFach(o.e.fach)[0], d = folienDatei(f), nr = o.vorher || o.nr;
  if (!ziel || !d.id || !nr || !/\.pdf$/i.test(f.name)) return;
  ev.preventDefault();
  const E = (S.einheiten[ziel.m.id] || []).find((x) => x.nr === nr);
  if (E && E.v && E.v.recap && E.v.pdf && E.v.pdf.some((x) => x.id === d.id)) { setzeOpt({ mitlesen: true }); return geh("recap", { pid: ziel.p.id, mid: ziel.m.id, nr }); }
  folienMerken(ziel.m.id, nr, [d]); geh("folien", { pid: ziel.p.id, mid: ziel.m.id, nr });
}
async function planOeffnen(e, key) {
  if (planOffenIst(e, key)) { S.tag.offen = null; return render(); }
  const ue = planUebung(e), nr = planNummer(e, key), o = { id: e.id, key, e, nr, ue, laedt: true, treffer: [] };
  S.tag.offen = o;
  const ordner = planOrdnerPfad(e, ue), nums = planNummern(ue, nr), app = ue ? [] : planAusApp(e, key, nr);
  if (app.length) { o.treffer = app; o.laedt = false; }
  const suchen = nums.map((n) => planSucheRoh(String(n).padStart(2, "0") + ". " + (ue ? "Übung" : "Vorlesung")));
  if (o.laedt && suchen.every((x) => x.gemerkt)) { planWaehlen(o, suchen.map((x, i) => planFilter(x.gemerkt, ordner, nums[i]))); o.laedt = false; o.frischt = true; }
  render();
  setTimeout(() => { const el = $app.querySelector('[data-k="plan-offen"]'); if (el && el.scrollIntoView) el.scrollIntoView({ behavior: BEWEGT ? "smooth" : "auto", block: "nearest" }); }, 30);
  if (app.length) return; // schon da, keine Suche nötig
  try {
    // ab 5.67 auch Unterordner „Vorlesung NN“ und „Übung NN“; ab 5.67.1 zählen Übungen wie Vorlesungen ihre Termine (Übung 07 = 01.12.),
    // gesucht wird „NN. Übung“ (die Suche liefert höchstens 20 Treffer), vor dem Termin das letzte Blatt. Ab 5.68: Die Foliensätze zählen nicht immer
    // wie die Termine (Termin ausgefallen oder ein Foliensatz für zwei Termine), dann die neueste frühere Nummer.
    const listen = await Promise.all(suchen.map((x, i) => x.frisch.then((l) => planFilter(l, ordner, nums[i]))));
    planWaehlen(o, listen);
  } catch (err) { if (o.laedt) o.fehler = (err && err.meldung) || "Drive gerade nicht erreichbar."; }
  o.laedt = false; o.frischt = false; if (S.tag.offen === o) render();
}
// Vorab suchen (ab 5.69): die Veranstaltungen von heute, damit das Antippen sofort Ergebnisse zeigt. Höchstens alle 30 Minuten.
function planVorab() {
  const p = planDaten(), heute = lokalerTag(jetzt()); if (!p || !p.eintraege || jetzt() - (S.tag.vorabT || 0) < 1800000) return;
  S.tag.vorabT = jetzt();
  for (const e of p.eintraege) if ((e.termine || []).includes(heute)) { const ue = planUebung(e), nr = planNummer(e, heute); if (!nr || (!ue && planAusApp(e, heute, nr).length)) continue;
    for (const n of planNummern(ue, nr)) planSucheRoh(String(n).padStart(2, "0") + ". " + (ue ? "Übung" : "Vorlesung")).frisch.catch(() => {}); }
}
function planOffenTeil() {
  const o = S.tag.offen; if (!o) return null;
  const e = o.e, kommt = planMs(o.key, e.bis) > jetzt(), ord = (PLAN_ORDNER[e.fach] || {})[o.ue ? "u" : "v"], vl = planEinheit(e, o.key, o.vorher || o.nr);
  return h("div", { class: "plan-offen stapel" + fachFarbe(e.fach), "data-k": "plan-offen", role: "region", "aria-label": "Unterlagen zu " + (e.kurz || e.titel) },
    h("div", { class: "zeile", style: "gap:8px" }, h("span", { class: "tag-punkt", style: "background:var(--fach)" }),
      h("span", { class: "dehn stapel", style: "gap:0" }, h("span", { class: "fett" }, umbrechbar(e.kurz || e.titel) + (o.nr ? " · " + (o.ue ? (e.art || "Übung") : "Vorlesung") + " " + o.nr : "")),
        h("span", { class: "mini leise" }, tagName(o.key) + " · " + e.von + "–" + e.bis)),
      knopf("Schließen", () => { S.tag.offen = null; render(); }, "plan-offen-zu", "klein zweit")),
    o.laedt ? h("p", { class: "klein leise" }, "Sucht in Drive …")
      : o.frischt && !o.treffer.length ? h("p", { class: "klein leise" }, "Schaut in Drive nach, ob es schon Neues gibt …")
      : o.fehler ? h("p", { class: "fehler klein" }, o.fehler)
      : o.treffer.length ? h("div", { class: "stapel", style: "gap:6px", "data-k": "plan-offen-dateien" }, o.treffer.map((f) => h("a", { class: "tag-link", href: f.url, target: "_blank", rel: "noopener", onclick: (ev) => planFolienOeffnen(ev, o, f) },
          h("span", { class: "fett" }, umbrechbar(f.name.replace(/\.pdf$/i, ""))), h("span", { class: "mini leise" }, o.ue ? (o.vorher ? "Letztes Blatt (Übung " + o.vorher + "), das neue ist noch nicht da" : "Übung " + o.nr + " in Drive") : o.vorher ? "Neueste Folien (Nummer " + o.vorher + "). Die Foliensätze zählen anders als die Termine." : "Folien in Drive"))))
      : h("p", { class: "klein leise", "data-k": "plan-offen-leer" }, o.ue ? "Noch keine Übungsblätter in Drive." : kommt ? "Die Folien kommen zur Vorlesung. Die App schaut kurz nach Beginn und nach dem Ende nach." : "Die Folien zu Vorlesung " + o.nr + " sind noch nicht in Drive. Moodle und OLAT werden zu den Vorlesungszeiten und morgens und abends abgefragt."),
    h("div", { class: "zeile", style: "gap:8px;flex-wrap:wrap" },
      vl ? knopf(vl.E.v && vl.E.v.recap ? "Zusammenfassung lesen" : "Im Lernpfad üben", () => vorlesungOeffnen(vl), "plan-offen-lernpfad", "klein") : null,
      ord ? h("a", { class: "knopf klein zweit", href: "https://drive.google.com/drive/folders/" + ord, target: "_blank", rel: "noopener", "data-k": "plan-offen-ordner" }, o.ue ? "Alle Übungsblätter" : "Alle Folien") : null));
}
function stundenplanTeil() {
  const roh = S.tag.daten && S.tag.daten.stundenplan, p = planDaten(), heute = lokalerTag(jetzt());
  if (p && !S.tag.planEdit) setTimeout(() => { try { planVorab(); } catch (e) { /* nur Vorarbeit */ } }, 0);
  const naechste = planNaechste(1)[0], frei = p && (p.frei || []).find((f) => heute >= f.von && heute <= f.bis);
  const inhalt = S.tag.planEdit ? planEditor()
    : teilFehler(roh) ? h("p", { class: "fehler klein" }, "Stundenplan nicht lesbar.")
    : !p ? h("p", { class: "klein leise" }, S.tag.laedt ? "Lädt …" : "Noch nichts geladen.")
    : !p.eintraege.length ? h("p", { class: "klein leise" }, "Noch keine Veranstaltungen. Tippe auf die drei Punkte und dann auf Bearbeiten.")
    : h("div", { class: "stapel", style: "gap:10px" },
      frei ? h("p", { class: "klein", "data-k": "plan-frei" }, (frei.text || "Vorlesungsfrei") + " bis " + tagName(frei.bis) + ".") : null,
      naechste ? planTag(naechste.key) : h("p", { class: "klein leise" }, "Keine Veranstaltungen mehr in diesem Semester."),
      planRaster(), planOffenTeil());
  return h("section", { class: "blatt stapel", "data-k": "tag-stundenplan" },
    kopfzeile("Stundenplan", p && !S.tag.planEdit ? mehrKnopf("plan-mehr", null, [{ t: "Bearbeiten", ic: "stift", k: "plan-bearbeiten", los: planBearbeiten }]) : null),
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
async function fristEintragen(form, alt) {
  const d = Object.fromEntries(new FormData(form));
  if (!String(d.titel || "").trim() || !d.datum) { S.tag.abMeldung = { fehler: true, text: TAG_FEHLER.eingabe }; return render(); }
  S.tag.fristSendet = true; S.tag.abMeldung = null; render();
  try {
    abgabenSetzen(await brueckeRuf({ was: "frist", titel: d.titel, fach: d.fach, datum: d.datum }));
    S.tag.abMeldung = { fehler: false, text: "Eingetragen: „" + String(d.titel).trim() + "“, fällig " + tagName(d.datum).replace(/\.$/, "") + "." };
    if (alt) { abgabenSetzen(await brueckeRuf({ was: "frist-weg", id: alt })); S.tag.abMeldung = null; toast("Frist geändert"); }
    S.tag.fristEntwurf = null; blattZu();
  } catch (e) { S.tag.abMeldung = { fehler: true, text: e.meldung }; S.tag.fristEntwurf = { ...d, alt }; }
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
  const menueE = () => [{ t: x.erledigt ? "Wieder offen" : "Erledigt", ic: "check", k: k + "-m-haken", aus: !!x.abgegeben, los: () => abhaken(x, !x.erledigt) },
    x.url ? { t: "In Moodle öffnen", ic: "welt", k: k + "-m-url", los: () => window.open(x.url, "_blank", "noopener") } : null,
    x.eigen ? ["-", { t: "Bearbeiten", ic: "stift", k: k + "-m-edit", los: () => fristBlatt(x) }, { t: "Löschen", ic: "muell", rot: true, k: k + "-weg", los: () => fristLoeschen(x) }] : null];
  const el = h("div", { class: "abgabe" + fachFarbe(x.fach) + (offen ? (n < 0 && !x.unsicher ? " ueber" : "") : " erledigt"), "data-k": k },
    h("input", { type: "checkbox", id: k + "-c", class: "abgabe-haken", "data-k": k + "-haken", checked: !!x.erledigt, disabled: !!x.abgegeben || !!S.tag.hakt, onchange: (ev) => abhaken(x, ev.target.checked) }),
    h("label", { class: "dehn stapel", for: k + "-c", style: "gap:1px" },
      h("span", { class: "fett" }, umbrechbar(x.titel)),
      h("span", { class: "mini leise" }, fachAnzeige(x.fach) + " · " + fristDatum(x)),
      offen && x.unsicher ? h("span", { class: "klein leise" }, "Stand unklar, Moodle ist gerade nicht verbunden")
        : offen ? h("span", { class: "klein" + (n < 0 ? " fehler" : n <= 3 ? " fett" : " leise") }, fristWann(x) + (x.ab && Date.parse(x.ab) > jetzt() ? " · abgeben ab " + tagName(lokalerTag(Date.parse(x.ab))) : ""))
        : h("span", { class: "mini ok-text" }, x.abgegeben ? "In Moodle abgegeben" : "Erledigt")),
    mehrKnopf(k + "-mehr", x.titel, menueE));
  return halten(el, x.titel, menueE);
}
async function fristLoeschen(x) { // mit „Rückgängig“: trägt dieselbe Frist wieder ein
  const alt = { titel: x.titel, fach: x.fach, datum: fristKey(x.faellig) };
  await fristWeg(x);
  if (S.tag.abMeldung && S.tag.abMeldung.fehler) return;
  toast("Frist gelöscht", { t: "Rückgängig", los: async () => { try { abgabenSetzen(await brueckeRuf({ was: "frist", ...alt })); } catch (e) { S.tag.abMeldung = { fehler: true, text: e.meldung }; } render(); } });
}
// Eigene Frist eintragen oder bearbeiten (ab 7.0 im Blatt). Das Skript kennt kein Ändern: erst die neue eintragen, dann die alte entfernen.
function fristBlatt(x) {
  if (x) S.tag.fristEntwurf = { alt: x.id, titel: x.titel, fach: x.fach, datum: fristKey(x.faellig) }; else if (S.tag.fristEntwurf && S.tag.fristEntwurf.alt) S.tag.fristEntwurf = null;
  S.tag.abMeldung = null;
  blattAuf({ titel: x ? "Frist bearbeiten" : "Frist eintragen", k: "abg-blatt", inhalt: fristForm });
}
function fristForm() {
  const e = S.tag.fristEntwurf || {}, alt = e.alt, faecher = FRIST_FAECHER.includes(e.fach) || !e.fach ? FRIST_FAECHER : [e.fach, ...FRIST_FAECHER];
  return [h("form", { class: "stapel tag-form", "data-k": "abg-form", oninput: (ev) => { S.tag.fristEntwurf = { ...Object.fromEntries(new FormData(ev.currentTarget)), alt }; }, onsubmit: (ev) => { ev.preventDefault(); if (document.activeElement) document.activeElement.blur(); fristEintragen(ev.currentTarget, alt); } },
      h("label", { class: "stapel", style: "gap:4px" }, h("span", { class: "klein fett" }, "Was?"), h("input", { class: "eingabe", name: "titel", "data-k": "abg-was", maxlength: "120", placeholder: "z. B. Feedbackaufgabe 4", value: e.titel || "", required: true })),
      h("div", { class: "eingabe-zeile" },
        h("label", { class: "stapel", style: "gap:4px;flex:1 1 160px" }, h("span", { class: "klein fett" }, "Fach"),
          h("select", { class: "eingabe", name: "fach", "data-k": "abg-fach" }, faecher.map((f) => h("option", { value: f, selected: (e.fach || "G1 Arithmetik") === f ? true : null }, fachAnzeige(f))))),
        h("label", { class: "stapel", style: "gap:4px;flex:1 1 140px" }, h("span", { class: "klein fett" }, "Fällig am"), h("input", { class: "eingabe", type: "date", name: "datum", "data-k": "abg-datum", value: e.datum || lokalerTag(jetzt() + 7 * 864e5), required: true }))),
      h("button", { class: "knopf breit", type: "submit", "data-k": "abg-eintragen", disabled: S.tag.fristSendet }, S.tag.fristSendet ? "Speichert …" : alt ? "Speichern" : "Eintragen")),
    S.tag.abMeldung && S.tag.abMeldung.fehler ? h("p", { class: "klein fehler", role: "status" }, S.tag.abMeldung.text) : null];
}
function abgabenTeil() {
  const a = S.tag.daten && S.tag.daten.abgaben, liste = abgabenListe();
  const offen = (liste || []).filter((x) => !x.erledigt), fertig = (liste || []).filter((x) => x.erledigt).reverse();
  const inhalt = teilFehler(a) ? h("p", { class: "fehler klein" }, "Abgaben nicht lesbar.")
    : !a ? h("p", { class: "klein leise" }, S.tag.laedt ? "Lädt …" : "Noch nichts geladen.")
    : !liste ? h("p", { class: "klein leise" }, "Abgaben kommen mit der neuen Version des Google-Skripts.")
    : h("div", { class: "stapel", style: "gap:8px" },
      offen.length ? offen.map(abgabeZeile) : h("p", { class: "klein leise" }, "Alles erledigt, nichts offen."),
      fertig.length ? h("details", { class: "abgabe-mehr", open: S.tag.erledigtAuf || null, ontoggle: (ev) => { S.tag.erledigtAuf = ev.currentTarget.open; } },
        h("summary", { class: "klein fett", "data-k": "abg-erledigt" }, "Erledigt (" + fertig.length + ")"),
        h("div", { class: "stapel", style: "gap:8px;margin-top:8px" }, fertig.map(abgabeZeile))) : null);
  return h("section", { class: "blatt stapel", "data-k": "tag-abgaben" },
    kopfzeile("Abgaben", liste ? h("button", { type: "button", class: "rund", "data-k": "abg-plus", "aria-label": "Frist eintragen", title: "Frist eintragen", onclick: () => fristBlatt() }, ic("plus")) : null),
    a && a.hinweis ? moodleHinweis(a.hinweis, a.moodleStand) : null,
    inhalt,
    S.tag.abMeldung ? h("p", { class: "klein " + (S.tag.abMeldung.fehler ? "fehler" : "ok-text"), "data-k": "abg-meldung", role: "status" }, S.tag.abMeldung.text) : null,
    null);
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
        h("span", { class: "mini leise" }, tagName(p.datum) + (/verlegt/.test(p.termin || "") ? " (Termin noch offen)" : "")),
        h("span", { class: "klein" + (klausurTage(p) <= 3 ? " fett" : " leise") }, klausurWann(p))),
      h("button", { class: "knopf klein zweit abgabe-knopf", type: "button", "data-k": "klausur-" + p.id + "-lernen", onclick: () => { ls.set("kt-pid", p.id); geh("pruefung", { pid: p.id }); } }, "Lernen")))));
}
// Aktuelle Vorlesungen (ab 5.57, Fabian: „die aktuellen Folien der Woche auf einen Blick, sodass ich sofort draufgehen kann“): je Fach
// die neueste Vorlesung mit Stoff, Antippen öffnet die Zusammenfassung (Recap) oder die Vorlesung im Lernpfad. „Neu“ bis 7 Tage nach dem Erstellen.
function vorlesungOeffnen(o) {
  ls.set("kt-pid", o.p.id);
  if (o.E.v && o.E.v.recap) return geh("recap", { pid: o.p.id, mid: o.m.id, nr: o.E.nr });
  ls.set("kt-mid", o.m.id); geh("pruefung", { pid: o.p.id });
  setTimeout(() => { const el = $app.querySelector('[data-k="einheit-' + o.m.id + '-' + o.E.nr + '"]'); if (el) el.scrollIntoView({ block: "start" }); }, 60);
}
// Datum einer Vorlesung aus den Folien (für die Einheit im Lernpfad, ab 5.63)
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
  const planBearbeitbar = planDaten() && !S.tag.planEdit;
  const kopf = [mehrKnopf("tag-mehr", null, () => [
      { t: S.tag.laedt ? "Lädt …" : "Aktualisieren", sub: d.stand ? "Stand " + tagUhr(d.stand) + " Uhr" : null, ic: "wdh", k: "tag-neu", aus: S.tag.laedt, los: () => tagLaden() },
      { t: "Unterlagen suchen", ic: "lupe", k: "tag-suche-auf", los: tagSucheBlatt },
      { t: "Frist eintragen", ic: "plus", k: "abg-neu", los: () => fristBlatt() },
      planBearbeitbar ? { t: "Stundenplan bearbeiten", ic: "stift", k: "plan-bearbeiten", los: planBearbeiten } : null], "kopf-mehr"),
    h("p", { class: "leise", "data-k": "tag-datum" }, tagDatum(jetzt()), S.tag.laedt ? " · lädt …" : null),
    S.tag.fehler ? h("p", { class: "fehler klein", "data-k": "tag-fehler" }, S.tag.fehler) : null];
  // ab 5.66: „Diese Woche“ und „Neu aus Moodle und OLAT“ entfallen (Fabian: unnötig), die Folien öffnet der Stundenplan
  return [kopf, klausurenTeil(), abgabenTeil(), stundenplanTeil()];
}
function planBearbeiten() { S.tag.planEdit = JSON.parse(JSON.stringify(planDaten().eintraege)); S.tag.planMeldung = null; render(); const el = $app.querySelector('[data-k="tag-stundenplan"]'); if (el) el.scrollIntoView({ block: "start" }); }
function tagSucheBlatt() { blattAuf({ titel: "Unterlagen suchen", k: "tag-suche-blatt", inhalt: () => tagSucheTeil() }); }
function tagSucheTeil() {
  const tr = S.tag.treffer;
  return h("section", { class: "stapel", "data-k": "tag-suche" },
    h("form", { class: "eingabe-zeile", onsubmit: (ev) => { ev.preventDefault(); tagSuchen(ev.currentTarget.q.value); } },
      h("input", { class: "eingabe", name: "q", "data-k": "tag-q", placeholder: "Name oder Inhalt, z. B. Stellenwert", value: S.tag.q, minlength: "2", "aria-label": "Suche in Drive › Studium", oninput: (ev) => { S.tag.q = ev.target.value; } }),
      h("button", { class: "knopf klein", type: "submit", "data-k": "tag-suchen", disabled: S.tag.sucht }, S.tag.sucht ? "Sucht …" : "Suchen")),
    tr && tr.fehler ? h("p", { class: "fehler klein" }, tr.fehler) : Array.isArray(tr) ? (tr.length ? h("div", { class: "stapel", style: "gap:6px" }, tr.map((f) => h("a", { class: "tag-link", href: f.url, target: "_blank", rel: "noopener" },
      h("span", { class: "fett" }, umbrechbar(f.name)), h("span", { class: "mini leise" }, umbrechbar(f.pfad))))) : h("p", { class: "klein leise" }, "Nichts gefunden.")) : h("p", { class: "mini leise" }, "Sucht in Google Drive › Studium, auch im Text der PDFs."));
}
