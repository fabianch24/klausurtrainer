// Studium-Helfer (OLAT) · findet neue Dateien in Fabians OLAT-Kursen über seine Anmeldung im Browser.
// Grund: Der WebDAV-Zugang von OLAT antwortet von außen leer. Die Dateien haben aber feste Adressen:
//   /olat/auth/RepositoryEntry/<Kurs>/CourseNode/<Ordner>/<Datei>
// Nur lesend: lädt Seiten und Dateien, klickt nichts, reicht nichts ein. Wird von hintergrund.js (Erweiterung) benutzt.
(function (global) {
  const OLAT = "https://olat-ce.server.uni-frankfurt.de";
  const FAECHER = [[/Sb ?1\b|Studienbaustein ?1\b/i, "BW-A Sb1"], [/Sb ?2\b|Studienbaustein ?2\b/i, "BW-A Sb2"], [/Literaturdidaktik|Lese- und Literatur/i, "FD1 Literaturdidaktik"],
    [/Sprachwissenschaft/i, "FW1 Sprachwissenschaft"], [/\bG1\b|Arithmetik/i, "G1 Arithmetik"], [/Ästhetische Bildung/i, "Ästhetische Bildung"], [/Tutorien|LOV/i, "Tutorien"]];
  const AUSLASSEN = [/Literaturwissenschaft/i, /Fachdidaktische Vertiefung Kunst/i]; // belegt Fabian nicht
  const NEU_TAGE = 10, NEU_TAGE_NEUER_ORDNER = 6;
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));
  const ZEICHEN = { nbsp: " ", amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", auml: "ä", ouml: "ö", uuml: "ü", Auml: "Ä", Ouml: "Ö", Uuml: "Ü", szlig: "ß", ndash: "–", mdash: "—", bdquo: "„", ldquo: "“", rdquo: "”" };
  const text = (html) => String(html || "").replace(/<[^>]+>/g, " ")
    .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (g, n) => (n[0] === "#" ? String.fromCodePoint(n[1] === "x" || n[1] === "X" ? parseInt(n.slice(2), 16) : +n.slice(1)) : ZEICHEN[n] || g))
    .replace(/\s+/g, " ").trim();
  const sauber = (t) => String(t || "").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
  const fach = (name) => { for (const [r, f] of FAECHER) if (r.test(name)) return f; return sauber(name).slice(0, 60) || "Sonstiges"; };
  async function holen(pfad) {
    const r = await fetch(pfad.startsWith("http") ? pfad : OLAT + pfad, { credentials: "include" });
    return r.text();
  }
  // Ab 1.4: Seit Ende November 2026 zeigt die OLAT-Startseite keine Kurslinks mehr. Angemeldet heißt daher nur noch:
  // „Abmelden“ steht da und kein Anmeldeformular (vorher verlangte die Prüfung zusätzlich „RepositoryEntry“ und meldete immer „abgemeldet“).
  const angemeldet = (html) => /Abmelden|Logout/.test(html) && !/HRZ-Passwort|name="dmzloginform|o_login_form/i.test(html);
  // „am 09.11.2026 um 09:26 Uhr“ (deutsche Zeit, auf eine Stunde genau reicht)
  function datum(zeile) {
    const m = /(\d\d)\.(\d\d)\.(\d{4})\s*um\s*(\d\d):(\d\d)/.exec(zeile);
    return m ? Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4] - 1, +m[5]) : 0;
  }
  // Kurse: feste Liste für das WiSe 2026/27 plus alle, die sammler.js beim Besuch von OLAT auf der Startseite gefunden hat.
  const KURSE = { "28928081926": "FW1 Sprachwissenschaft", "28278849536": "G1 Arithmetik", "28261744642": "Ästhetische Bildung", "28615901191": "Tutorien" };
  async function kurse(gesammelt) {
    const html = await holen("/olat/home");
    if (!angemeldet(html)) return null;
    return [...new Set([...Object.keys(KURSE), ...(gesammelt || []), ...[...html.matchAll(/RepositoryEntry\/(\d{8,})/g)].map((m) => m[1])])];
  }
  async function ordnerKnoten(kursId) {
    const html = await holen("/olat/auth/RepositoryEntry/" + kursId);
    const wurzel = /"id":"id\d+","text":"((?:[^"\\]|\\.)*)","parent":"#"/.exec(html); // oberster Knoten = Kurstitel
    const titel = text(wurzel ? wurzel[1].replace(/\\\//g, "/").replace(/\\"/g, '"') : (/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html) || [])[1]).replace(/\s*-\s*OLAT\s*$/, "");
    const knoten = new Map();
    // Das Kursmenü steht als JSON für jstree in der Seite: {"id":"id<Knoten>","text":"<span …>Titel</span>",…,"li_attr":{"class":"node-bc"}}
    for (const m of html.matchAll(/"id":"id(\d+)","text":"((?:[^"\\]|\\.)*)"[^{}]*?"li_attr":\{"class":"node-bc"\}/g)) {
      if (!knoten.has(m[1])) knoten.set(m[1], text(m[2].replace(/\\\//g, "/").replace(/\\"/g, '"')).slice(0, 80));
    }
    // Ab 1.5 (05.12.2026): Ordner mit Unterknoten (z. B. „Übung 07“ mit „Abgabe ÜB07“ in Arithmetik) haben vor li_attr ein children-Feld.
    // Deshalb Ordner zusätzlich am Symbol icon-bc erkennen, sonst fehlen die Mathe-Übungsblätter.
    for (const m of html.matchAll(/"id":"id(\d+)","text":"((?:[^"\\]|\\.)*)","parent":"[^"]*","icon":"fonticon icon-bc"/g)) {
      if (!knoten.has(m[1])) knoten.set(m[1], text(m[2].replace(/\\\//g, "/").replace(/\\"/g, '"')).slice(0, 80));
    }
    return { titel, knoten: [...knoten].map(([id, name]) => ({ id, name })) };
  }
  async function dateien(kursId, knotenId, tiefe = 0, pfad) {
    const html = await holen(pfad || "/olat/auth/RepositoryEntry/" + kursId + "/CourseNode/" + knotenId), aus = [];
    const muster = new RegExp('href="([^"]*/CourseNode/' + knotenId + '/[^"]+)"');
    for (const stueck of html.split(/<tr\b/i).slice(1)) {
      const zeile = stueck.split(/<\/tr>/i)[0], m = muster.exec(zeile);
      if (!m) continue;
      const href = m[1].replace(/&amp;/g, "&"), roh = href.split("?")[0].split("/").pop();
      let name; try { name = decodeURIComponent(roh.replace(/\+/g, " ")); } catch (e) { name = roh.replace(/\+/g, " "); }
      if (!/\.[a-z0-9]{1,5}$/i.test(name) && /Ordner|Folder/i.test(text(zeile))) { // Unterordner
        if (tiefe < 3) aus.push(...(await dateien(kursId, knotenId, tiefe + 1, href)));
        continue;
      }
      aus.push({ href: href.startsWith("http") ? href : OLAT + href, name, datum: datum(text(zeile)) });
    }
    return aus;
  }
  // stand: { bekannt: { schluessel: 1 }, start: Zeit oder null }. laden(datei, ziel) lädt herunter.
  async function abgleich(stand, laden, melde) {
    const ids = await kurse(stand.kurse);
    if (!ids) return { abgemeldet: true };
    const erster = !stand.start, grenze = Date.now() - NEU_TAGE * 864e5, neu = [], fehler = [];
    let gesehen = 0;
    const basen = new Set(Object.keys(stand.bekannt).map((k) => k.slice(0, k.lastIndexOf("|")))); // Kurs|Knoten|Name, ohne Datum (ab 1.2)
    const knotenBekannt = new Set([...basen].map((b) => b.split("|").slice(0, 2).join("|"))); // Kurs|Knoten (ab 1.5)
    for (const id of ids) {
      let k;
      try { k = await ordnerKnoten(id); } catch (e) { fehler.push("Kurs " + id + ": " + e); continue; }
      if (!k.knoten.length || (k.titel && AUSLASSEN.some((r) => r.test(k.titel)))) continue;
      const f = KURSE[id] || fach(k.titel || "OLAT");
      for (const kn of k.knoten) {
        let liste = [];
        try { liste = await dateien(id, kn.id); } catch (e) { fehler.push(kn.name + ": " + e); }
        for (const d of liste) {
          gesehen++;
          const basis = id + "|" + kn.id + "|" + d.name, schluessel = basis + "|" + d.datum;
          if (stand.bekannt[schluessel]) continue;
          const fassung = basen.has(basis); stand.bekannt[schluessel] = 1; basen.add(basis);
          if (erster && d.datum && d.datum < grenze) continue; // beim ersten Mal gilt Älteres als schon vorhanden
          if (!erster && !knotenBekannt.has(id + "|" + kn.id) && d.datum && d.datum < Date.now() - NEU_TAGE_NEUER_ORDNER * 864e5) continue; // ab 1.5: neu erkannter Ordner, Älteres liegt schon in Drive
          // Neue Fassung einer schon geladenen Datei (ab 1.2): Name mit „(neue Fassung)“, das Google-Skript ersetzt damit die alte Datei in Drive
          const name = fassung ? sauber(d.name).replace(/(\.[a-z0-9]{1,5})?$/i, " (neue Fassung)$1") : sauber(d.name);
          try { await laden(d, f + "/" + name); neu.push(f + ": " + d.name + (fassung ? " (neue Fassung)" : "")); }
          catch (e) { delete stand.bekannt[schluessel]; fehler.push(d.name + ": " + e); }
        }
        if (melde) melde(gesehen);
        await pause(300); // OLAT schonen
      }
    }
    if (erster) stand.start = Date.now();
    return { neu, gesehen, fehler };
  }
  // Ab 1.3: nur prüfen, ob die Anmeldung noch gilt. Der Abruf hält die OLAT-Sitzung zugleich am Leben.
  async function anmeldung() { return angemeldet(await holen("/olat/home")); }
  global.OlatKern = { abgleich, kurse, ordnerKnoten, dateien, fach, anmeldung };
})(typeof self !== "undefined" ? self : globalThis);
