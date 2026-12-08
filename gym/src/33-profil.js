/* ---------- Profil (ab 3.26, Fabian: „der Tab Aktivität ist unnötig, stattdessen ein Profil wie bei Instagram“, „Profilbild und Name ändern können“) ----------
   Reiter „Profil“ statt „Mehr“ und „Studien“: Kopf mit rundem Bild, Zahlen (Trainings, Wochen in Folge, Freunde), Name, „Profil bearbeiten“,
   darunter die eigenen Posts als Raster und eine kurze Liste (Studien, Plan, Essen, Einstellungen). Freunde haben dieselbe Ansicht (Ansicht „freund“).
   Profilbild und Name stehen in den Einstellungen (einst.profilBild als kleines JPEG, einst.profilName) und gleichen sich so mit ab.
   Freunde sehen das Bild über den Wochenstand (Feld ava in gym/<uid>, braucht die Regel gymOk mit 'ava'; ohne Regel wird ohne Bild gespeichert). */
function meinBild() { const b = S.db && S.db.einst && S.db.einst.profilBild; return typeof b === "string" && b.startsWith("data:image/") ? b : null; }
function profilBildVon(uid) {
  const ich = ichVorab(); if (ich && uid === ich.uid) return meinBild();
  const x = ((S.freunde || {}).liste || []).find((f) => f.uid === uid); return x && typeof x.ava === "string" && x.ava.startsWith("data:image/") ? x.ava : null;
}
// Rundes Bild: Foto, sonst der erste Buchstabe auf ruhiger Farbe
function avatarVon(name, art, uid) {
  const b = uid ? profilBildVon(uid) : null;
  return h("span", { class: "avatar" + (art ? " " + art : "") + (b ? " mit-bild" : ""), "aria-hidden": "true" },
    b ? h("img", { src: b, alt: "", decoding: "async" }) : String(name || "?").trim().slice(0, 1).toUpperCase() || "?");
}
function profilBildKlein() { const ich = ichVorab(); return ich && meinBild() ? h("span", { class: "tab-bild" }, h("img", { src: meinBild(), alt: "" })) : ic("person"); }
// Bild auf 256 px quadratisch zuschneiden (etwa 15 KB), damit es in Stamm und Wochenstand passt
async function profilBildVerkleinern(datei) {
  const url = URL.createObjectURL(datei);
  try {
    const img = await new Promise((ok, nein) => { const i = new Image(); i.onload = () => ok(i); i.onerror = nein; i.src = url; });
    const g = 256, c = document.createElement("canvas"); c.width = c.height = g;
    const s = Math.min(img.naturalWidth, img.naturalHeight), x = (img.naturalWidth - s) / 2, y = (img.naturalHeight - s) / 2;
    c.getContext("2d").drawImage(img, x, y, s, s, 0, 0, g, g);
    return c.toDataURL("image/jpeg", 0.82);
  } finally { URL.revokeObjectURL(url); }
}
function profilSpeichern(name, bild) {
  const E = S.db.einst; E.profilName = String(name || "").trim().slice(0, 24) || undefined; if (bild !== undefined) E.profilBild = bild || undefined;
  E.t = jetzt(); S.gymLetzter = null; sichern(); gymVeroeffentlichen(); S.dialog = null; S.hinweis = "Profil gespeichert."; render();
}
function profilDialog(D, zu) {
  if (D.name === undefined) D.name = (S.db.einst.profilName || meinName() || "").replace(/^Ich$/, "");
  if (D.bild === undefined) D.bild = meinBild();
  const datei = h("input", { type: "file", accept: "image/*", class: "unsichtbar", "data-k": "profil-datei", onchange: async (e) => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    try { D.bild = await profilBildVerkleinern(f); D.fehler = null; } catch (x) { D.fehler = "Dieses Foto lässt sich nicht öffnen."; }
    render(); } });
  const ich = ichVorab();
  return [h("div", { class: "zeile" }, h("button", { type: "button", class: "text-knopf", "data-k": "profil-abbrechen", onclick: zu }, "Abbrechen"), h("h2", { class: "dehn mitte" }, "Profil bearbeiten"),
      h("button", { type: "button", class: "text-knopf fett", "data-k": "profil-fertig", onclick: () => profilSpeichern(D.name, D.bild) }, "Fertig")),
    h("div", { class: "profil-bild-wahl" },
      h("button", { type: "button", class: "avatar riesig" + (D.bild ? " mit-bild" : ""), "data-k": "profil-bild", "aria-label": "Profilbild ändern", onclick: () => datei.click() },
        D.bild ? h("img", { src: D.bild, alt: "" }) : String(D.name || (ich && ich.displayName) || "?").trim().slice(0, 1).toUpperCase()),
      datei,
      h("div", { class: "zeile mitte" }, knopf(D.bild ? "Bild ändern" : "Bild auswählen", () => datei.click(), "profil-bild-knopf", "text-knopf"),
        D.bild ? knopf("Entfernen", () => { D.bild = null; render(); }, "profil-bild-weg", "text-knopf rot") : null)),
    h("label", { class: "stapel eng" }, h("span", { class: "klein leise" }, "Name"),
      h("input", { class: "suche", "data-k": "profil-name", maxlength: "24", value: D.name || "", placeholder: "Dein Vorname", autocomplete: "given-name", oninput: (e) => { D.name = e.target.value; } })),
    h("p", { class: "klein leise" }, "Deine Freunde sehen Name und Bild im Feed."),
    D.fehler ? h("p", { class: "klein fehler" }, D.fehler) : null];
}
// Zahlenreihe wie bei Instagram (Beiträge, Follower, Gefolgt)
function profilZahlen(werte) { return h("div", { class: "profil-zahlen" }, werte.map(([z, w, k, fn]) => h(fn ? "button" : "div", { type: fn ? "button" : null, class: "profil-zahl", "data-k": k, onclick: fn || null }, h("strong", { class: "zahl" }, String(z)), h("span", null, w)))); }
// Raster der Posts: Foto oder ruhige Tafel mit dem Titel; antippen öffnet den Post als Blatt
function postRaster(posts, leerText) {
  if (!posts.length) return h("p", { class: "leer klein", "data-k": "raster-leer" }, leerText);
  return h("div", { class: "post-raster", "data-k": "post-raster" }, posts.map((p) => {
    const bild = typeof p.bild === "string" && p.bild.startsWith("data:image/") ? p.bild : null;
    return h("button", { type: "button", class: "raster-feld", "data-k": "raster-" + p.id, "aria-label": p.titel || "Post", onclick: () => { S.dialog = { art: "post", id: p.id }; render(); } },
      bild ? h("img", { src: bild, alt: "", decoding: "async", loading: "lazy" }) : h("span", { class: "raster-tafel", translate: "no" }, h("strong", null, p.titel || "Training"), h("span", { class: "mini" }, feedZeit(p.t || 0))));
  }));
}
function postDialog(D, zu) {
  const p = ((S.feed || {}).posts || []).find((x) => x.id === D.id); if (!p) return null;
  return [h("div", { class: "zeile" }, h("h2", { class: "dehn" }, "Post"), h("button", { type: "button", class: "text-knopf", "data-k": "dialog-zu", onclick: zu }, "Schließen")), postKarte(p)];
}
function feedVorbereiten() { // Feed aus dem Speicher und im Hintergrund frisch (für Profil und Freunde)
  if (!S.feed) { const c = cacheHolen("kb-feed"); if (c) { S.feed = { posts: c, zeigen: FEED_SEITE, t: 0, alt: true }; kommAusSpeicher(); } }
  if (S.nutzer && (!S.feed || jetzt() - S.feed.t > 60000)) feedLaden();
}
function viewProfil() {
  const ich = ichVorab(), alle = trainingsNeu(), st = gymStand(), E = S.db.einst;
  if (ich) { feedVorbereiten(); if (!S.freunde) { const c = cacheHolen("kb-freunde"); if (c) S.freunde = { liste: c, t: 0 }; } if (S.nutzer && (!S.freunde || jetzt() - S.freunde.t > 60000)) freundeLaden(); }
  if (S.nutzer) S.aktualisieren = () => Promise.all([feedLaden(false, true), freundeLaden()]);
  const meine = ich ? ((S.feed || {}).posts || []).filter((p) => p.uid === ich.uid) : [];
  const freunde = ((S.freunde || {}).liste || []);
  const zeile = (icon, text, k, fn, rechts) => h("button", { type: "button", class: "menue-zeile", "data-k": k, onclick: fn }, ic(icon), h("span", { class: "dehn" }, text), rechts ? h("span", { class: "leise klein" }, rechts) : null, ic("rechts"));
  return [h("header", { class: "kopf profil-kopf" },
      h("div", { class: "zeile" }, h("h1", { class: "dehn titel-klein", translate: "no" }, ich ? meinName() : "Profil"),
        h("button", { type: "button", class: "symbol-knopf", "data-k": "profil-einstellungen", "aria-label": "Einstellungen", title: "Einstellungen", onclick: () => zeige("mehr") }, ic("zahnrad"))),
      h("div", { class: "profil-oben" },
        h("button", { type: "button", class: "profil-bild-knopf", "data-k": "profil-bild-oben", "aria-label": "Profil bearbeiten", onclick: () => { S.dialog = { art: "profil" }; render(); } }, avatarVon(meinName(), "gross", ich && ich.uid)),
        profilZahlen([[alle.length, alle.length === 1 ? "Training" : "Trainings", "profil-trainings", () => zeige("fortschritt")], [st.serie || 0, (st.serie || 0) === 1 ? "Woche in Folge" : "Wochen in Folge", "profil-serie"],
          [freunde.length, freunde.length === 1 ? "Freund" : "Freunde", "profil-freunde", ich ? () => zeige("feed") : null]])),
      h("p", { class: "klein leise", "data-k": "profil-woche" }, st.woche ? "Diese Woche " + st.woche + (st.woche === 1 ? " Training" : " Trainings") + ", " + (st.saetze || 0) + ((st.saetze || 0) === 1 ? " Satz" : " Sätze") : "Diese Woche noch kein Training"),
      ich ? h("div", { class: "zeile" }, knopf("Profil bearbeiten", () => { S.dialog = { art: "profil" }; render(); }, "profil-bearbeiten", "klein zweit dehn"), knopf("Freund einladen", einladen, "profil-einladen", "klein zweit dehn"))
        : h("div", { class: "stapel eng" }, h("p", { class: "klein leise" }, "Melde dich an, dann sind deine Trainings auf allen Geräten gesichert und du kannst mit Freunden posten."), knopf("Mit Google anmelden", anmelden, "anmelden", "haupt"),
          S.fehler ? h("p", { class: "fehler klein" }, S.fehler) : null)),
    ich ? h("section", { class: "stapel eng" }, h("h2", { class: "abschnitt" }, "Beiträge"), postRaster(meine, "Noch keine Posts. Teile dein nächstes Training im Feed.")) : null,
    h("nav", { class: "menue", "aria-label": "Mehr" },
      zeile("buch", "Studien", "profil-studien", () => zeige("studien")),
      aktiverPlan() ? zeile("kalender", "Mein Plan", "profil-plan", () => zeige("meinplan")) : zeile("kalender", "Plan erstellen", "profil-plan", () => zeige("plan")),
      zeile("kamera", "Essen", "profil-essen", () => zeige("essen")),
      zeile("zahnrad", "Einstellungen", "profil-einstellungen-zeile", () => zeige("mehr"), S.nutzer ? { ok: "Gesichert", laeuft: "Gleicht ab …", fehler: "Offline" }[S.sync] || "" : ""))];
}
// Profil eines Freundes (ersetzt die Karten aus „Aktivität“): wenig Text, Zahlen, Rekorde, gemeinsame Trainings, Posts
function viewFreundProfil() {
  if (!S.freunde) { const c = cacheHolen("kb-freunde"); if (c) S.freunde = { liste: c, t: 0 }; } if (S.nutzer && (!S.freunde || jetzt() - S.freunde.t > 60000)) freundeLaden();
  const uid = S.para.id, x = ((S.freunde || {}).liste || []).find((f) => f.uid === uid) || { uid, name: "Freund", leer: true };
  feedVorbereiten();
  if (S.nutzer) S.aktualisieren = () => Promise.all([feedLaden(false, true), freundeLaden()]);
  const posts = ((S.feed || {}).posts || []).filter((p) => p.uid === uid), z = zusammenZahl(x);
  return [h("header", { class: "kopf profil-kopf" },
      h("div", { class: "zeile" }, h("button", { type: "button", class: "zurueck", "data-k": "zurueck", onclick: () => zurueck("feed") }, ic("links"), "Freunde"), h("span", { class: "dehn" }),
        h("button", { type: "button", class: "symbol-knopf", "data-k": "freund-menue", "aria-label": "Mehr", onclick: () => { S.dialog = { art: "aktion", aktionen: [[ "Als Freund entfernen", () => { S.dialog = null; gymEntfreunden(uid); zurueck("feed"); }, "entfernen-" + uid, true ]] }; render(); } }, ic("punkte"))),
      h("div", { class: "profil-oben" }, h("span", { class: "freund-blase gross" + freundeRing(x) }, h("span", { class: "blase-bild" }, avatarVon(x.name, "gross", uid))),
        profilZahlen([[x.woche || 0, (x.woche || 0) === 1 ? "Training" : "Trainings", "freund-woche"], [x.saetze || 0, "Sätze", "freund-saetze"], [x.serie || 0, (x.serie || 0) === 1 ? "Woche in Folge" : "Wochen in Folge", "freund-serie"]])),
      h("h1", { class: "titel-klein", translate: "no" }, x.name || "Freund"),
      h("p", { class: "klein leise" }, x.leer ? "Noch nicht im Kraftbuch aktiv." : "Diese Woche" + (x.letztes && x.letztes.d ? " · zuletzt " + x.letztes.n + ", " + wannText(x.letztes.d) : ""))),
    (x.rek || []).length ? h("section", { class: "stapel eng" }, h("h2", { class: "abschnitt" }, "Neue Rekorde"), h("ul", { class: "schlicht-liste" }, x.rek.map((r) => h("li", { translate: "no" }, ic("pokal"), " " + r.u + " ", h("span", { class: "leise" }, r.w))))) : null,
    z ? h("p", { class: "klein", "data-k": "zusammen-" + uid }, ic("leute"), " Zusammen trainiert: " + (z.zahl === 1 ? "1 Mal" : z.zahl + " Mal")) : null,
    h("section", { class: "stapel eng" }, h("h2", { class: "abschnitt" }, "Beiträge"), postRaster(posts, "Noch keine Posts."))];
}
// Aktionsblatt wie bei iOS und Instagram: Liste von Aktionen, rot für Löschen, darunter Abbrechen
function aktionDialog(D, zu) {
  return [D.titel ? h("p", { class: "klein leise mitte" }, D.titel) : null,
    h("div", { class: "aktion-liste" }, D.aktionen.map(([text, fn, k, rot]) => h("button", { type: "button", class: "aktion" + (rot ? " rot" : ""), "data-k": k, onclick: fn }, text))),
    h("button", { type: "button", class: "aktion abbrechen", "data-k": "aktion-abbrechen", onclick: zu }, "Abbrechen")];
}
Object.assign(ICONS, {
  person: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c.8-3.6 3.8-5.5 7.5-5.5s6.7 1.9 7.5 5.5",
  zahnrad: "M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM19.4 13.5l1.6 1.2-1.8 3.1-1.9-.7a7 7 0 0 1-1.7 1l-.3 2h-3.6l-.3-2a7 7 0 0 1-1.7-1l-1.9.7-1.8-3.1 1.6-1.2a7 7 0 0 1 0-3l-1.6-1.2 1.8-3.1 1.9.7a7 7 0 0 1 1.7-1l.3-2h3.6l.3 2a7 7 0 0 1 1.7 1l1.9-.7 1.8 3.1-1.6 1.2a7 7 0 0 1 0 3z",
  kalender: "M5 6.5A1.5 1.5 0 0 1 6.5 5h11A1.5 1.5 0 0 1 19 6.5v12a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18.5v-12zM5 10h14M9 3.5v3M15 3.5v3",
});
