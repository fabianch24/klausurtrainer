/* ---------- Mein Tag: persönliches Dashboard (ab 5.19) ----------
   Nur für Fabian (voller KI-Zugang, kiVoll()). Die Daten kommen von der Web-App des Google-Skripts „Studium-Abruf“
   (werkzeug/abruf/Code.gs, doPost mit dem Firebase-Ausweis; das Skript antwortet nur Fabians eigenem Konto):
   Termine der nächsten Tage aus Google Kalender, ungelesene Mails (nur Absender und Betreff, nichts wird als gelesen markiert),
   neue Dateien im Studium-Eingang und Suche in Drive › Studium. „Erinnerung eintragen“ legt einen Termin mit Benachrichtigung
   im Google-Kalender an. Auf dem iPhone erinnert die Kalender-App, wenn das Google-Konto dort eingerichtet ist; für
   iCloud-Erinnerungen gibt es keine offizielle Schnittstelle. Der letzte Stand liegt in localStorage „kt-tag“ (schneller Start, offline). */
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
    S.tag.daten = { termine: j.termine, mails: j.mails, eingang: j.eingang, stand: j.stand || new Date(jetzt()).toISOString() };
    ls.set("kt-tag", S.tag.daten);
  } catch (e) { S.tag.fehler = e.meldung || "Fehler beim Laden."; }
  S.tag.laedt = false; renderWennRuhig();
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
function terminListe(termine) {
  if (teilFehler(termine)) return h("p", { class: "fehler klein" }, "Kalender nicht lesbar. Ist die Freigabe für den Kalender erteilt?");
  const liste = (termine || []).filter((t) => (t.tag || lokalerTag(Date.parse(t.von))) >= lokalerTag(jetzt()));
  if (!liste.length) return h("p", { class: "klein leise" }, "Keine Termine in den nächsten Tagen.");
  const gruppen = new Map();
  for (const t of liste) { const k = t.tag || lokalerTag(Date.parse(t.von)); if (!gruppen.has(k)) gruppen.set(k, []); gruppen.get(k).push(t); }
  return h("div", { class: "stapel tag-termine", style: "gap:10px" }, [...gruppen].map(([k, ts]) => h("div", { class: "stapel", style: "gap:4px" },
    h("span", { class: "label" }, tagName(k)),
    ts.map((t) => h("div", { class: "tag-zeile" },
      h("span", { class: "tag-punkt", style: "background:" + (/^#[0-9a-f]{3,8}$/i.test(t.farbe || "") ? t.farbe : "var(--fach)") }),
      h("span", { class: "mono tag-zeit" }, t.ganz ? "ganztags" : tagUhr(t.von)),
      h("span", { class: "dehn stapel", style: "gap:0" }, h("span", { class: "fett" }, umbrechbar(t.t)), t.ort || t.kal ? h("span", { class: "mini leise" }, umbrechbar([t.ort, t.kal].filter(Boolean).join(" · "))) : null))))));
}
async function erinnerungEintragen(form) {
  const d = Object.fromEntries(new FormData(form));
  if (!String(d.titel || "").trim() || !d.datum) { S.tag.meldung = { fehler: true, text: TAG_FEHLER.eingabe }; return render(); }
  S.tag.sendet = true; S.tag.meldung = null; render();
  try {
    await brueckeRuf({ was: "erinnerung", titel: d.titel, datum: d.datum, zeit: d.zeit || "", vorher: Number(d.vorher) || 0 });
    S.tag.meldung = { fehler: false, text: "Eingetragen: „" + String(d.titel).trim() + "“, " + tagName(d.datum) + (d.zeit ? " um " + d.zeit : "") + "." };
    S.tag.entwurf = null; tagLaden(true);
  } catch (e) { S.tag.meldung = { fehler: true, text: e.meldung }; S.tag.entwurf = d; }
  S.tag.sendet = false; render();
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
  const d = S.tag.daten || {}, mails = d.mails || {}, morgen = lokalerTag(jetzt() + 864e5), e = S.tag.entwurf || {};
  const kopf = h("section", { class: "stapel" }, h("span", { class: "label" }, "Persönlich"), h("h1", null, "Mein Tag"),
    h("div", { class: "zeile", style: "gap:8px;flex-wrap:wrap" }, h("span", { class: "leise dehn" }, tagDatum(jetzt())),
      knopf(S.tag.laedt ? "Lädt …" : "Aktualisieren", () => tagLaden(), "tag-neu", "klein zweit", { disabled: S.tag.laedt })),
    S.tag.fehler ? h("p", { class: "fehler klein", "data-k": "tag-fehler" }, S.tag.fehler) : null,
    d.stand ? h("span", { class: "mini leiser" }, "Stand " + tagUhr(d.stand) + " Uhr") : null);
  const termine = h("section", { class: "blatt stapel", "data-k": "tag-termine" }, h("h2", { class: "tag-titel" }, ic("kalender"), "Termine"), d.termine ? terminListe(d.termine) : h("p", { class: "klein leise" }, S.tag.laedt ? "Lädt …" : "Noch nichts geladen."));
  // Entwurf merken: Kommt während des Tippens ein neuer Stand (render), bleibt das Geschriebene stehen.
  const form = h("form", { class: "stapel tag-form", "data-k": "tag-form", oninput: (ev) => { S.tag.entwurf = Object.fromEntries(new FormData(ev.currentTarget)); }, onsubmit: (ev) => { ev.preventDefault(); erinnerungEintragen(ev.currentTarget); } },
    h("label", { class: "stapel", style: "gap:4px" }, h("span", { class: "klein fett" }, "Was?"), h("input", { class: "eingabe", name: "titel", "data-k": "tag-was", maxlength: "120", placeholder: "z. B. Übungsblatt abgeben", value: e.titel || "", required: true })),
    h("div", { class: "eingabe-zeile" },
      h("label", { class: "stapel", style: "gap:4px;flex:1 1 140px" }, h("span", { class: "klein fett" }, "Tag"), h("input", { class: "eingabe", type: "date", name: "datum", "data-k": "tag-datum", value: e.datum || morgen, required: true })),
      h("label", { class: "stapel", style: "gap:4px;flex:1 1 100px" }, h("span", { class: "klein fett" }, "Uhrzeit"), h("input", { class: "eingabe", type: "time", name: "zeit", "data-k": "tag-zeit", value: e.zeit != null ? e.zeit : "09:00" }))),
    h("label", { class: "stapel", style: "gap:4px" }, h("span", { class: "klein fett" }, "Erinnern"),
      h("select", { class: "eingabe", name: "vorher", "data-k": "tag-vorher" }, [["0", "zur Uhrzeit"], ["10", "10 Minuten vorher"], ["60", "1 Stunde vorher"], ["1440", "1 Tag vorher"]].map(([v, t]) =>
        h("option", { value: v, selected: String(e.vorher || "0") === v ? true : null }, t)))),
    h("div", { class: "zeile", style: "gap:10px;flex-wrap:wrap" }, h("button", { class: "knopf", type: "submit", "data-k": "tag-eintragen", disabled: S.tag.sendet }, S.tag.sendet ? "Trage ein …" : "Eintragen"),
      S.tag.meldung ? h("span", { class: "klein " + (S.tag.meldung.fehler ? "fehler" : "ok-text"), "data-k": "tag-meldung", role: "status" }, S.tag.meldung.text) : null),
    h("p", { class: "mini leise" }, "Landet in deinem Google-Kalender. Auf dem iPhone erinnert dich die Kalender-App, wenn dein Google-Konto dort eingerichtet ist (Einstellungen › Kalender › Accounts). Ohne Uhrzeit wird es ein ganztägiger Termin."));
  const erinnerung = h("section", { class: "blatt stapel" }, h("h2", { class: "tag-titel" }, ic("glocke"), "Erinnerung eintragen"), form);
  const mailListe = teilFehler(mails) ? h("p", { class: "fehler klein" }, "Mails nicht lesbar. Ist die Freigabe für Gmail erteilt?")
    : !d.mails ? h("p", { class: "klein leise" }, S.tag.laedt ? "Lädt …" : "Noch nichts geladen.")
    : !mails.ungelesen ? h("p", { class: "klein leise" }, "Keine ungelesenen Mails.")
    : h("div", { class: "stapel", style: "gap:6px" }, (mails.liste || []).map((m) => h("a", { class: "tag-link", href: "https://mail.google.com/mail/u/0/#inbox/" + encodeURIComponent(m.id), target: "_blank", rel: "noopener" },
      h("span", { class: "fett" }, umbrechbar(m.von || "Unbekannt")), h("span", { class: "klein" }, umbrechbar(m.betreff)), m.zeit ? h("span", { class: "mini leise" }, tagName(lokalerTag(Date.parse(m.zeit))) + ", " + tagUhr(m.zeit)) : null)));
  const post = h("section", { class: "blatt stapel", "data-k": "tag-mails" }, h("h2", { class: "tag-titel" }, ic("brief"), "Mails", mails.ungelesen ? h("span", { class: "marker" }, mails.ungelesen + " ungelesen") : null), mailListe,
    h("p", { class: "mini leise" }, "Nur Absender und Betreff. Die Mails bleiben ungelesen."));
  const neu = Array.isArray(d.eingang) ? d.eingang : [];
  const eingang = h("section", { class: "blatt stapel", "data-k": "tag-eingang" }, h("h2", { class: "tag-titel" }, ic("ordner"), "Neu im Studium-Eingang"),
    teilFehler(d.eingang) ? h("p", { class: "fehler klein" }, "Google Drive nicht lesbar.") : !neu.length ? h("p", { class: "klein leise" }, d.eingang ? "Nichts Neues in den letzten 14 Tagen." : "Noch nichts geladen.")
      : h("div", { class: "stapel", style: "gap:6px" }, neu.map((f) => h("a", { class: "tag-link", href: f.url, target: "_blank", rel: "noopener" }, h("span", { class: "fett" }, umbrechbar(f.name)), h("span", { class: "mini leise" }, [f.fach || "Eingang", tagName(lokalerTag(Date.parse(f.zeit)))].join(" · "))))));
  const tr = S.tag.treffer;
  const suche = h("section", { class: "blatt stapel", "data-k": "tag-suche" }, h("h2", { class: "tag-titel" }, ic("lupe"), "Unterlagen suchen"),
    h("form", { class: "eingabe-zeile", onsubmit: (ev) => { ev.preventDefault(); tagSuchen(ev.currentTarget.q.value); } },
      h("input", { class: "eingabe", name: "q", "data-k": "tag-q", placeholder: "Name oder Inhalt, z. B. Stellenwert", value: S.tag.q, minlength: "2", "aria-label": "Suche in Drive › Studium", oninput: (ev) => { S.tag.q = ev.target.value; } }),
      h("button", { class: "knopf klein", type: "submit", "data-k": "tag-suchen", disabled: S.tag.sucht }, S.tag.sucht ? "Sucht …" : "Suchen")),
    tr && tr.fehler ? h("p", { class: "fehler klein" }, tr.fehler) : Array.isArray(tr) ? (tr.length ? h("div", { class: "stapel", style: "gap:6px" }, tr.map((f) => h("a", { class: "tag-link", href: f.url, target: "_blank", rel: "noopener" },
      h("span", { class: "fett" }, umbrechbar(f.name)), h("span", { class: "mini leise" }, umbrechbar(f.pfad))))) : h("p", { class: "klein leise" }, "Nichts gefunden.")) : h("p", { class: "mini leise" }, "Sucht in Google Drive › Studium, auch im Text der PDFs."));
  return [kopf, termine, erinnerung, post, eingang, suche];
}
// Kurzer Blick auf der Startseite (nur für Fabian): nächster Termin und ungelesene Mails
function tagKarte() {
  if (!tagSichtbar()) return null;
  tagFrisch(15);
  const d = S.tag.daten || {}, termine = Array.isArray(d.termine) ? d.termine : [], jetztMs = jetzt();
  const naechster = termine.find((t) => (t.ganz ? (t.tag || "") >= lokalerTag(jetztMs) : Date.parse(t.bis) > jetztMs));
  const ungelesen = d.mails && !d.mails.fehler ? d.mails.ungelesen || 0 : null;
  return h("button", { class: "blatt flach tag-karte", type: "button", "data-k": "tag-karte", onclick: () => geh("tag") },
    h("div", { class: "ic-box" }, ic("kalender")),
    h("div", { class: "stapel dehn", style: "gap:2px;text-align:left" },
      h("span", { class: "fett" }, "Mein Tag"),
      h("span", { class: "klein leise" }, naechster ? tagName(naechster.tag || lokalerTag(Date.parse(naechster.von))) + (naechster.ganz ? "" : " " + tagUhr(naechster.von)) + ": " + umbrechbar(naechster.t)
        : S.tag.laedt && !d.stand ? "Lädt …" : S.tag.fehler && !d.stand ? S.tag.fehler : "Keine Termine in den nächsten Tagen")),
    ungelesen ? h("span", { class: "marker" }, ic("brief"), String(ungelesen)) : null);
}
