/* ---------- Essen (ab 3.23, Fabian: „Essen tracken und fotografieren, gerne das Foto vom Essen in den Feed stellen“) ----------
   Mahlzeiten mit Foto, Art (Frühstück, Mittagessen, Abendessen, Snack), Zeit und Notiz. Makros sind bewusst noch nicht drin („im Moment sind die Makros egal“).
   Daten: S.db.essen[id] = { id, t, zeit, art, notiz?, foto (true, wenn es ein Foto gibt), gepostet?, makros?, weg? }.
   Abgleich: die Einträge ohne Foto stehen im Dokument nutzer/<uid>/daten/gym-essen (klein, etwa 150 Zeichen je Mahlzeit), jedes Foto in einem eigenen
   Dokument gym-foto-<id> (Firestore erlaubt 1 MB pro Dokument, ein Foto hat höchstens BILD_MAX Zeichen). Im Browser liegen die Fotos in IndexedDB
   (kb-fotos), nicht in localStorage, das wäre nach wenigen Fotos voll.
   Feed: „Im Feed posten“ legt feed/<uid>_essen-<id> an, mit denselben Feldern wie ein Trainings-Post (titel = Art, text = Notiz, bild, tr = "essen-<id>"),
   deshalb braucht es keine neue Firestore-Regel. Sehen können es wie alle Posts nur die eigenen Freunde (Feld sicht).

   Ab 3.94 (Fabian, 11.12.: „Ja, mit Foto an die KI“): Knopf „Nährwerte mit KI schätzen“ im Blatt (essenKiTeil in 43-extras.js), Schritt „essen“ in gym/ki/kern.mjs.
   Früher vorbereitet (Fabian damals: „in Zukunft, aber erstmal nicht“):
   - das Feld makros je Mahlzeit, Form siehe ESSEN_MAKROS (alles in Gramm, kcal ganzzahlig, dazu quelle: "ki" und t),
   - fotoDaten(id) liefert das Foto als data:-Adresse (zum Schicken an die KI-Funktion in gym/ki/kern.mjs),
   - makroTeil(e) zeigt vorhandene Makros schon auf der Karte an; essenMakrosSetzen(id, makros) speichert sie und gleicht ab.
   */
const ESSEN_ARTEN = [["fruehstueck", "Frühstück"], ["mittag", "Mittagessen"], ["abend", "Abendessen"], ["snack", "Snack"]];
const ESSEN_ART_NAME = Object.fromEntries(ESSEN_ARTEN);
const ESSEN_MAKROS = ["kcal", "eiweiss", "kohlenhydrate", "fett"];
const ESSEN_TAGE = 14; // so viele Tage zeigt das Tagebuch zuerst, „Ältere zeigen“ je 14 mehr
function essenArtZuZeit(t) { const h = new Date(t).getHours(); return h >= 4 && h < 11 ? "fruehstueck" : h >= 11 && h < 15 ? "mittag" : h >= 17 && h < 22 ? "abend" : "snack"; }
const mahlzeiten = () => lebend(S.db.essen || {}).sort((a, b) => b.zeit - a.zeit);

/* Fotos im Browser (IndexedDB) und online (eigenes Dokument je Foto) */
const FOTOS = new Map(); // id → data:-Adresse oder "laedt"/"fehlt"
let fotoDbVersprechen = null;
function fotoDb() {
  if (!fotoDbVersprechen) fotoDbVersprechen = new Promise((ok, nein) => {
    if (!window.indexedDB) return nein(new Error("ohne IndexedDB"));
    const r = indexedDB.open("kb-fotos", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("fotos");
    r.onsuccess = () => ok(r.result); r.onerror = () => nein(r.error);
  });
  fotoDbVersprechen.catch(() => { fotoDbVersprechen = null; });
  return fotoDbVersprechen;
}
async function fotoIdb(art, id, wert) {
  const db = await fotoDb();
  return new Promise((ok, nein) => {
    const tx = db.transaction("fotos", art === "get" ? "readonly" : "readwrite"), st = tx.objectStore("fotos");
    const r = art === "get" ? st.get(id) : art === "put" ? st.put(wert, id) : st.delete(id);
    r.onsuccess = () => ok(r.result); r.onerror = () => nein(r.error);
  });
}
// Foto einer Mahlzeit als data:-Adresse: erst Speicher, dann Browser, dann online. Auch für die spätere Makro-Schätzung.
async function fotoDaten(id) {
  const da = FOTOS.get(id); if (da && da.startsWith("data:")) return da;
  let d = await fotoIdb("get", id).catch(() => null);
  if (!d && S.nutzer && FB.fs) { const s = await FB.fs.getDoc(dok("foto-" + id)).catch(() => null); d = s && s.exists() ? s.data().bild : null; if (d) fotoIdb("put", id, d).catch(() => {}); }
  if (d) FOTOS.set(id, d);
  return d || null;
}
function fotoFuer(id) { // für die Anzeige: sofort, was da ist; sonst laden und danach neu zeichnen
  const da = FOTOS.get(id); if (da && da.startsWith("data:")) return da;
  if (!da) { FOTOS.set(id, "laedt"); fotoDaten(id).then((d) => { if (!d) FOTOS.set(id, "fehlt"); renderLeise(); }, () => { FOTOS.set(id, "fehlt"); renderLeise(); }); }
  return null;
}

// Welche Fotos dieses Geräts schon online sind (je Konto), damit nach einer späteren Anmeldung nur die fehlenden hochgehen
function fotoOben(uid) { const o = ls.get("kb-fotos-oben", null); return new Set(o && o.uid === uid ? o.ids : []); }
function fotoObenMerken(uid, id, weg) { const s = fotoOben(uid); if (weg) s.delete(id); else s.add(id); ls.set("kb-fotos-oben", { uid, ids: [...s] }); }

/* Speichern, Löschen, Posten */
async function essenSpeichern(D) {
  if (D.laeuft || D.bildLaedt) return;
  const id = D.id || neueId(), alt = S.db.essen[id] || {}, zeit = D.zeit || jetzt();
  const e = { id, t: jetzt(), zeit, art: ESSEN_ART_NAME[D.art2] ? D.art2 : essenArtZuZeit(zeit) };
  const notiz = String(D.notiz || "").trim().slice(0, 500); if (notiz) e.notiz = notiz;
  if (alt.gepostet) e.gepostet = alt.gepostet; if (alt.makros) e.makros = alt.makros;
  eiweissUebernehmen(e, D); /* ab 3.53: Eiweiß von Hand */
  makrosUebernehmen(e, D); /* ab 3.94: Kalorien, Kohlenhydrate, Fett (von der KI geschätzt oder von Hand) */
  const mit = (D.mit || []).filter((m) => m && m.n).slice(0, 6); if (mit.length) e.mit = mit; // ab 3.26: mit wem man gegessen hat
  D.laeuft = true; render();
  if (D.bild) {
    e.foto = true; FOTOS.set(id, D.bild);
    await fotoIdb("put", id, D.bild).catch(() => {});
    if (D.bild !== D.bildVorher && S.nutzer) { fotoObenMerken(S.nutzer.uid, id, true); S.offen.add("foto-" + id); }
  } else if (alt.foto && D.bildVorher) fotoWeg(id); // Foto entfernt
  S.db.essen[id] = e; sichern("essen");
  S.dialog = null;
  if (D.posten && S.nutzer) { await essenPosten(id); if (S.ansicht !== "feed") zeige("feed"); } else { S.hinweis = D.id ? "Mahlzeit geändert." : "Mahlzeit gespeichert."; render(); }
}
function fotoWeg(id) {
  FOTOS.delete(id); fotoIdb("del", id).catch(() => {}); S.offen.delete("foto-" + id);
  if (S.nutzer && FB.fs) FB.fs.deleteDoc(dok("foto-" + id)).catch(() => {});
}
function essenLoeschen(id) {
  const e = S.db.essen[id]; if (!e) return;
  if (e.foto) fotoWeg(id);
  if (e.gepostet && S.nutzer && FB.fs) FB.fs.deleteDoc(feedDok(S.nutzer.uid + "_essen-" + id)).then(() => { if (S.feed) S.feed.posts = S.feed.posts.filter((p) => p.id !== S.nutzer.uid + "_essen-" + id); }).catch(() => {});
  S.db.essen[id] = { id, weg: true, t: jetzt(), zeit: e.zeit };
  sichern("essen"); S.essenLoeschFrage = null; S.hinweis = "Mahlzeit gelöscht."; render();
}
// Post für den Feed: gleiche Felder wie ein Training (Regel feedOk), erkennbar an tr = "essen-<id>"
function essenPostVon(e, bild) {
  const art = ESSEN_ART_NAME[e.art] || "Mahlzeit", namen = (e.mit || []).map((m) => vorname(m.n)).filter(Boolean);
  const mitText = namen.length ? " mit " + (namen.length > 1 ? namen.slice(0, -1).join(", ") + " und " + namen[namen.length - 1] : namen[0]) : "";
  const d = { uid: S.nutzer.uid, name: meinName(), t: jetzt(), titel: (art + mitText).slice(0, 60), tr: ("essen-" + e.id).slice(0, 40) }; // „mit wem“ steht im Titel, so braucht es keine neue Regel
  if (e.notiz) d.text = String(e.notiz).slice(0, 500);
  if (bild) d.bild = bild;
  return d;
}
async function essenPosten(id) {
  const e = S.db.essen[id]; if (!e || !S.nutzer || !FB.fs) return;
  S.essenPostet = id; render();
  try {
    const bild = e.foto ? await fotoDaten(id) : null; // ab 3.26 auch ohne Foto
    const post = essenPostVon(e, bild); post.sicht = await sichtListe();
    await FB.fs.setDoc(feedDok(S.nutzer.uid + "_essen-" + id), post);
    e.gepostet = jetzt(); e.t = jetzt(); sichern("essen");
    S.feedRegeln = true; S.feed = null; S.hinweis = "Gepostet. Deine Freunde sehen es jetzt im Feed.";
  } catch (x) {
    if (verweigert(x)) { S.feedRegeln = false; S.hinweis = "Der Feed ist noch nicht freigeschaltet. Die Mahlzeit ist gespeichert."; }
    else S.hinweis = "Posten hat nicht geklappt. Die Mahlzeit ist gespeichert.";
  }
  S.essenPostet = null; render();
}
// Vorbereitet für die spätere KI-Schätzung (noch nicht benutzt): Makros übernehmen und abgleichen
function essenMakrosSetzen(id, m) {
  const e = S.db.essen[id]; if (!e || e.weg || !m) return;
  const z = {}; for (const k of ESSEN_MAKROS) if (Number.isFinite(+m[k]) && +m[k] >= 0) z[k] = Math.round(+m[k]);
  e.makros = { ...z, quelle: m.quelle || "ki", t: jetzt() }; e.t = jetzt(); sichern("essen"); render();
}

/* Ansichten */
function essenFotoWahl(D, beschriftung, k) { // verstecktes Dateifeld; auf dem Handy bietet es Kamera oder Fotos an
  const datei = h("input", { type: "file", accept: "image/*", class: "unsichtbar", "aria-label": "Foto wählen", tabindex: "-1", "data-k": k + "-datei", onchange: async (ev) => {
    const f = ev.target.files && ev.target.files[0]; if (!f) return;
    const D2 = D || (S.dialog = { art: "essen", zeit: jetzt() });
    D2.bildLaedt = true; D2.fehler = null; render();
    try { D2.bild = await bildVerkleinern(f); if (!D2.bild) D2.fehler = "Das Foto ist zu groß. Nimm ein anderes."; }
    catch (x) { D2.bild = null; D2.fehler = "Dieses Foto lässt sich nicht öffnen. Nimm ein anderes."; }
    D2.bildLaedt = false; render(); } });
  return [datei, knopf(beschriftung, () => datei.click(), k, "")];
}
function makroTeil(e) {
  const m = e.makros; if (!m) return null;
  const teile = [m.kcal != null ? m.kcal + " kcal" : null, m.eiweiss != null ? m.eiweiss + " g Eiweiß" : null, m.kohlenhydrate != null ? m.kohlenhydrate + " g Kohlenhydrate" : null, m.fett != null ? m.fett + " g Fett" : null].filter(Boolean);
  return teile.length ? h("p", { class: "klein leise", "data-k": "essen-makros-" + e.id }, (m.quelle === "ki" ? "Geschätzt: " : "") + teile.join(" · ")) : null;
}
const uhrzeitText = (t) => new Date(t).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
function essenKarte(e) {
  const bild = e.foto ? fotoFuer(e.id) : null, frage = S.essenLoeschFrage === e.id;
  return h("article", { class: "karte stapel essen-karte", "data-k": "essen-" + e.id },
    e.foto ? (bild ? h("img", { class: "essen-bild", src: bild, alt: (ESSEN_ART_NAME[e.art] || "Mahlzeit") + " am " + datumText(e.zeit), loading: "lazy", decoding: "async" })
      : h("div", { class: "essen-bild leer-bild klein leise" }, FOTOS.get(e.id) === "fehlt" ? "Foto nicht verfügbar" : "Foto lädt …")) : null,
    h("div", { class: "zeile" }, h("div", { class: "dehn stapel eng" }, h("strong", null, ESSEN_ART_NAME[e.art] || "Mahlzeit"), h("span", { class: "klein leise" }, uhrzeitText(e.zeit) + ((e.mit || []).length ? " · mit " + e.mit.map((m) => m.n).join(", ") : "") + (e.gepostet ? " · im Feed" : ""))),
      h("button", { type: "button", class: "text-knopf klein", "data-k": "essen-bearbeiten-" + e.id, onclick: () => { S.dialog = { art: "essen", id: e.id, zeit: e.zeit, art2: e.art, notiz: e.notiz || "", bild: e.foto ? bild : null, bildVorher: e.foto ? bild : null, eiweiss: e.makros && e.makros.eiweiss != null ? String(e.makros.eiweiss) : "" }; render(); } }, "Bearbeiten")),
    e.notiz ? h("p", { class: "post-text", translate: "no" }, e.notiz) : null,
    makroTeil(e),
    h("div", { class: "zeile umbruch" },
      e.foto && S.nutzer && !e.gepostet ? knopf(S.essenPostet === e.id ? "Wird gepostet …" : [ic("leute"), "Im Feed posten"], () => essenPosten(e.id), "essen-posten-" + e.id, "klein zweit") : null,
      h("button", { type: "button", class: "text-knopf klein" + (frage ? " fehler" : ""), "data-k": "essen-loeschen-" + e.id, onclick: () => { if (frage) essenLoeschen(e.id); else { S.essenLoeschFrage = e.id; render(); } } }, frage ? "Wirklich löschen?" : "Löschen")));
}
// Karte auf der Trainingsseite: heute gegessen, schnell ein Foto machen
// ab 3.28 (Fabian: „Mobility und Essen heute sollen versteckter sein, die App ist vor allem fürs Training“): eine schlichte Zeile unten auf der Trainingsseite
function essenTeil() {
  const heute = new Date(jetzt()); heute.setHours(0, 0, 0, 0);
  const liste = mahlzeiten().filter((e) => e.zeit >= heute.getTime());
  const kamera = essenFotoWahl(null, [ic("kamera")], "essen-foto"); kamera.forEach((x) => { if (x.tagName === "BUTTON") { x.className = "rund neben-knopf"; x.setAttribute("aria-label", "Mahlzeit fotografieren"); } });
  return h("section", { class: "neben-zeile", "data-k": "essen-heute" },
    h("button", { type: "button", class: "neben-haupt", "data-k": "essen-tagebuch", onclick: () => zeige("essen") },
      h("span", { class: "stapel eng dehn" }, h("span", { class: "fett" }, "Essen heute"),
        h("span", { class: "klein leise" }, (liste.length ? liste.length + (liste.length === 1 ? " Mahlzeit" : " Mahlzeiten") : "Noch nichts eingetragen") + eiweissKurz(liste))),
      liste.length ? h("span", { class: "essen-leiste klein-leiste" }, liste.slice(-3).reverse().map((e) => { const b = e.foto ? fotoFuer(e.id) : null;
        return h("span", { class: "essen-mini", "data-k": "essen-mini-" + e.id }, b ? h("img", { src: b, alt: "" }) : h("span", { class: "essen-mini-leer" }, ic("kamera"))); })) : null),
    ...kamera);
}
function viewEssen() {
  const alle = mahlzeiten(), tage = S.para.tage || ESSEN_TAGE, grenze = new Date(jetzt()); grenze.setHours(0, 0, 0, 0);
  const ab = grenze.getTime() - (tage - 1) * TAG, sichtbar = alle.filter((e) => e.zeit >= ab), gruppen = [];
  for (const e of sichtbar) { const d = new Date(e.zeit); d.setHours(0, 0, 0, 0); const g = gruppen[gruppen.length - 1]; if (g && g.tag === d.getTime()) g.liste.push(e); else gruppen.push({ tag: d.getTime(), liste: [e] }); }
  const tagName = (t) => t === grenze.getTime() ? "Heute" : t === grenze.getTime() - TAG ? "Gestern" : datumText(t, true);
  return [h("header", { class: "kopf" }, h("button", { type: "button", class: "zurueck", "data-k": "zurueck", onclick: () => zurueck("training") }, ic("links"), "Training"),
      h("h1", null, "Essen"), h("p", { class: "leise" }, "Dein Essens-Tagebuch mit Fotos. Posten kannst du einzelne Mahlzeiten für deine Freunde.")),
    eiweissKarte(alle), /* ab 3.53 */
    h("div", { class: "zeile umbruch" }, ...essenFotoWahl(null, [ic("kamera"), "Mahlzeit fotografieren"], "essen-neu"),
      knopf("Ohne Foto", () => { S.dialog = { art: "essen", zeit: jetzt() }; render(); }, "essen-neu-ohne", "klein text-knopf")),
    !alle.length ? leer("Noch keine Mahlzeiten. Fotografier dein nächstes Essen.") : null,
    gruppen.map((g) => h("section", { class: "stapel", "data-k": "essen-tag-" + g.tag }, h("div", { class: "stapel eng" }, h("h2", null, tagName(g.tag)), tagSummeTeil(g.liste, g.tag)) /* ab 3.96 */, h("div", { class: "stapel" }, g.liste.map(essenKarte)))),
    alle.length > sichtbar.length ? knopf("Ältere zeigen", () => { S.para = { ...S.para, tage: tage + ESSEN_TAGE }; merkeAnsicht(); render(); }, "essen-mehr", "zweit breit") : null];
}
// Blatt „Mahlzeit“ (Dialog art „essen“): Foto, Art, Zeit, Notiz, optional gleich posten
function essenDialog(D, zu) {
  if (!D.art2) D.art2 = essenArtZuZeit(D.zeit || jetzt());
  const zeitWert = (() => { const d = new Date(D.zeit || jetzt()); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); })();
  const feld = h("textarea", { class: "suche post-feld", "data-k": "essen-notiz", rows: "2", maxlength: "500", placeholder: "Was gab es? (freiwillig)", oninput: (e) => { D.notiz = e.target.value; } });
  feld.value = D.notiz || "";
  return [h("h2", null, D.id ? "Mahlzeit bearbeiten" : "Mahlzeit eintragen"),
    D.bild ? h("div", { class: "stapel eng" }, h("img", { class: "post-bild", src: D.bild, alt: "Foto der Mahlzeit", "data-k": "essen-vorschau" }),
      knopf("Foto entfernen", () => { D.bild = null; D.posten = false; render(); }, "essen-foto-weg", "text-knopf rot"), essenKiTeil(D)) /* ab 3.94 KI schätzt Nährwerte */
      : essenFotoWahl(D, [ic("kamera"), D.bildLaedt ? "Foto wird vorbereitet …" : "Foto hinzufügen"], "essen-dlg-foto").map((x) => (x.tagName === "BUTTON" ? (x.classList.add("zweit", "breit"), x) : x)),
    h("div", { class: "segment umbruch-segment", role: "group", "aria-label": "Mahlzeit" }, ESSEN_ARTEN.map(([w, t]) => h("button", { type: "button", "data-k": "essen-art-" + w, "aria-pressed": D.art2 === w ? "true" : "false", onclick: () => { D.art2 = w; render(); } }, t))),
    h("label", { class: "stapel eng" }, h("span", { class: "klein leise" }, "Wann"), h("input", { type: "datetime-local", class: "suche", "data-k": "essen-zeit", value: zeitWert, max: (() => { const d = new Date(jetzt() + 3600000); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); })(),
      onchange: (e) => { const t = new Date(e.target.value).getTime(); if (Number.isFinite(t)) D.zeit = Math.min(t, jetzt() + 3600000); } })),
    feld,
    eiweissFeld(D), /* ab 3.53 */
    mitWemTeil(D),
    S.nutzer && !(D.id && S.db.essen[D.id] && S.db.essen[D.id].gepostet) ? h("label", { class: "schalter" }, h("span", { class: "dehn" }, "Auch im Feed posten (nur deine Freunde sehen es)"),
      h("input", { type: "checkbox", "data-k": "essen-posten", checked: !!D.posten, onchange: (e) => { D.posten = e.target.checked; } })) : null,
    D.fehler ? h("p", { class: "klein fehler", "data-k": "essen-fehler" }, D.fehler) : null,
    knopf(D.laeuft ? "Wird gespeichert …" : "Speichern", () => essenSpeichern(D).catch(() => { D.laeuft = false; S.hinweis = "Speichern hat nicht geklappt."; render(); }), "essen-speichern", "haupt breit"),
    knopf("Abbrechen", zu, "essen-zu", "text-knopf breit")];
}

// Mit wem gegessen (ab 3.26, Fabian: „eintragen können, mit wem man essen war“): Freunde antippen oder einen Namen eintippen
function mitWemTeil(D) {
  if (!D.mit) D.mit = (D.id && S.db.essen[D.id] && S.db.essen[D.id].mit) ? S.db.essen[D.id].mit.map((m) => ({ ...m })) : [];
  const freunde = ((S.freunde || {}).liste || []).filter((x) => !x.leer || x.name), an = (m) => D.mit.some((y) => (m.uid ? y.uid === m.uid : y.n === m.n));
  const umschalten = (m) => { D.mit = an(m) ? D.mit.filter((y) => !(m.uid ? y.uid === m.uid : y.n === m.n)) : [...D.mit, m]; render(); };
  const eigene = D.mit.filter((m) => !m.uid);
  return h("div", { class: "stapel eng", "data-k": "essen-mit" }, h("span", { class: "klein leise" }, "Mit wem? (freiwillig)"),
    h("div", { class: "chips umbruch" },
      freunde.map((x) => h("button", { type: "button", "data-k": "essen-mit-" + x.uid, "aria-pressed": an({ uid: x.uid }) ? "true" : "false", onclick: () => umschalten({ uid: x.uid, n: vorname(x.name) || "Freund" }) }, avatarVon(x.name, "mini-avatar", x.uid), " ", vorname(x.name) || "Freund")),
      eigene.map((m) => h("button", { type: "button", "aria-pressed": "true", onclick: () => umschalten(m) }, m.n, " ", ic("x")))),
    h("input", { class: "suche", "data-k": "essen-mit-name", placeholder: "Name eintippen und Enter", enterkeyhint: "done", maxlength: "24",
      onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); const n = e.target.value.trim(); if (n && !an({ n })) { e.target.value = ""; umschalten({ n }); } } } }));
}
