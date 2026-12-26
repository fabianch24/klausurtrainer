// Studium-Abruf · holt neue Dateien aus Moodle nach Google Drive › Studium, direkt in die Fachordner (ab 05.12.2026 ohne Eingang, zielPfad_).
// Google Drive für Desktop bringt sie von dort automatisch in den Ordner „Studium“ auf dem PC.
// OLAT holt seit 5.65 der OLAT-Abruf auf GitHub (werkzeug/olat/abruf.mjs) und legt neue Dateien über doPost („olat-ablegen“) hier ab, daneben der Studium-Helfer in Chrome.
// Läuft nur in Fabians Google-Konto (Tabelle „Studium-Abruf“, Menü „Studium-Abruf“). Quelle: werkzeug/abruf/Code.gs im Repository.
// Nur lesend: Moodle über die offizielle Schnittstelle der Moodle-App. Es wird nichts eingereicht oder geändert.
// Den Moodle-Zugang hält der Studium-Helfer in Chrome frisch (moodle-stand und moodle-zugang, ab 5.39).
// Ab 5.40: Stundenplan für „Mein Tag“ (aus Fabians Uni-Kalender) und neue Fassungen von Moodle-Dateien ersetzen die alte Datei.
// Zugänge stehen nur in den Eigenschaften dieses Skripts (nicht in der Tabelle, nicht im Code).
// Lernpfad: Die Web-App dieses Skripts (doPost) nennt GitHub die Vorlesungsfolien in den Fachordnern und gibt sie heraus.
// Zugang ohne gemeinsames Geheimnis: nur mit dem signierten Ausweis (OIDC-Token) des Lernpfad-Workflows aus Fabians Repository.
var MOODLE = 'https://moodle.studiumdigitale.uni-frankfurt.de/moodle';
// Ab 5.61 (03.12.2026): Seit 27.11. spiegelt der PC Dokumente\Claude nach Drive › Computer › Claude. Der alte Sync-Ordner „Studium“
// (18Tmak6SnDW8V2nMTaXrZh9vlHxgw9gyV, Eingang 1aBnjKLFWl9Cv3356DYVYoOZ3DgcmSMiX) bekommt nichts Neues mehr und wird nicht mehr gelesen.
// Einen Eingang gibt es seit 05.12.2026 nicht mehr (Fabian): Moodle- und OLAT-Dateien kommen gleich in den passenden Ordner (zielPfad_).
var STUDIUM = '1Z6QUsfRmTVTIMIainfmDcilwD9VnfObe'; // Drive › Computer › Claude › Studium (am PC Dokumente\Claude\Studium)
var LERNPFAD_FAECHER = ['BW-A Sb1', 'BW-A Sb2', 'FD1 Literaturdidaktik', 'FW1 Sprachwissenschaft', 'G1 Arithmetik']; // Fachordner für die Lernpfad-Automatik (G1 nur fürs KI-Material)
var GRENZE = 45 * 1024 * 1024, NEU_TAGE = 10, LAUFZEIT = 5 * 60 * 1000;
var FAECHER = [[/Sb ?1\b|Studienbaustein ?1\b/i, 'BW-A Sb1'], [/Sb ?2\b|Studienbaustein ?2\b/i, 'BW-A Sb2'], [/Literaturdidaktik|Lese- und Literatur/i, 'FD1 Literaturdidaktik'],
  [/Sprachwissenschaft/i, 'FW1 Sprachwissenschaft'], [/\bG1\b|Arithmetik/i, 'G1 Arithmetik'], [/Ästhetische Bildung/i, 'Ästhetische Bildung'], [/Tutorien|LOV/i, 'Tutorien']];

// Kurse, die Fabian nicht belegt (Lernkompass): werden übersprungen.
var AUSLASSEN = [/Literaturwissenschaft/i, /Fachdidaktische Vertiefung Kunst/i];
function auslassen_(text) { return AUSLASSEN.some(function (r) { return r.test(text); }); }

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Studium-Abruf')
    .addItem('Zugänge eintragen', 'zugaenge')
    .addItem('Jetzt abrufen', 'abrufen')
    .addItem('Automatisch abrufen (alle 3 Stunden)', 'automatikAn')
    .addItem('Automatik ausschalten', 'automatikAus')
    .addToUi();
}

/* ---------- Ablauf ---------- */
function abrufen() {
  var sperre = LockService.getUserLock();
  if (!sperre.tryLock(5000)) return;
  try { Logger.log(lauf_()); } finally { sperre.releaseLock(); }
  try { abgabenKalender_(); } catch (e) { Logger.log('Abgaben im Kalender: ' + e.message); }
  try { terminAusloeser_(); } catch (e) { Logger.log('Termin-Auslöser: ' + e.message); }
  try { olatFassungen_(); } catch (e) { Logger.log('OLAT-Fassungen: ' + e.message); }
}
// Neue Fassungen von OLAT-Dateien (ab 5.43): Der OLAT-Abruf legt sie als „Name (neue Fassung).pdf“ ab. Das Skript ersetzt damit den
// Inhalt der schon vorhandenen Datei im Studium-Ordner (gleiche Datei-ID, auch wenn sie einsortiert oder umbenannt ist, über originalFilename) und legt
// die Kopie in den Papierkorb. Gibt es die alte Datei nicht, bekommt die neue einfach den ursprünglichen Namen.
function olatFassungen_() {
  var it = DriveApp.searchFiles("title contains 'neue Fassung' and trashed = false"), neuer = [];
  while (it.hasNext()) {
    var f = it.next(), name = f.getName(), basis = name.replace(/ \(neue Fassung\)( \(\d+\))?(\.[A-Za-z0-9]{1,5})?$/, '$2');
    if (basis === name || !imOrdner_(f, STUDIUM)) continue;
    var eltern = f.getParents(), fach = eltern.hasNext() ? eltern.next().getName() : '', altId = olatOriginal_(basis, f.getId()), alt = altId ? ersetzen_(altId, f.getBlob()) : null;
    if (alt) { f.setTrashed(true); neuer.push({ name: alt.getName(), fach: fach, zeit: new Date().toISOString(), url: alt.getUrl() }); } else f.setName(basis);
  }
  if (neuer.length) { var sp = PropertiesService.getScriptProperties(); sp.setProperty('AKTUALISIERT', JSON.stringify(neuer.concat(json_(sp.getProperty('AKTUALISIERT'), [])).slice(0, 10))); }
  return neuer.length;
}
function imOrdner_(datei, ziel) { // liegt die Datei (bis zu 6 Ebenen tief) im Ordner ziel?
  var stufe = [datei];
  for (var i = 0; i < 6 && stufe.length; i++) {
    var weiter = [];
    for (var j = 0; j < stufe.length; j++) { var p = stufe[j].getParents(); while (p.hasNext()) { var o = p.next(); if (o.getId() === ziel) return true; weiter.push(o); } }
    stufe = weiter;
  }
  return false;
}
function olatOriginal_(basis, ausser) { // Datei im Studium-Ordner mit diesem Namen oder ursprünglichen Namen (originalFilename bleibt beim Umbenennen)
  var ordner = [STUDIUM], treffer = null, kopf = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() };
  for (var n = 0; n < 80 && ordner.length; n++) {
    var o = ordner.shift(), seite = '';
    do {
      var r = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files?pageSize=1000&fields=nextPageToken,files(id,name,mimeType,originalFilename,modifiedTime)&q=' +
        encodeURIComponent("'" + o + "' in parents and trashed = false") + (seite ? '&pageToken=' + seite : ''), { headers: kopf, muteHttpExceptions: true });
      if (r.getResponseCode() !== 200) return treffer ? treffer.id : null;
      var j = JSON.parse(r.getContentText());
      (j.files || []).forEach(function (x) {
        if (x.mimeType === 'application/vnd.google-apps.folder') ordner.push(x.id);
        else if (x.id !== ausser && (x.name === basis || x.originalFilename === basis) && (!treffer || x.modifiedTime > treffer.modifiedTime)) treffer = x;
      });
      seite = j.nextPageToken || '';
    } while (seite);
  }
  return treffer ? treffer.id : null;
}
// Folien zu Beginn der Veranstaltung (ab 5.42, Fabian: „passende Folien zu Beginn jedes Termins automatisch laden“). Zusätzlich zum Abruf alle
// 3 Stunden plant das Skript einen einmaligen Abruf 10 Minuten nach Beginn und 30 Minuten nach Ende der nächsten Moodle-Veranstaltung im Stundenplan.
// Es gibt höchstens einen solchen Auslöser, der alte wird jedes Mal gelöscht (Grenze 20 Auslöser je Skript). Zeitauslöser nutzen den gespeicherten Code.
function abrufenTermin() { abrufen(); }
function terminAusloeser_() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'abrufenTermin') ScriptApp.deleteTrigger(t); });
  var plan = stundenplan_(), jetzt = Date.now(), naechste = 0;
  (plan.eintraege || []).forEach(function (e) {
    if (MOODLE_FAECHER.indexOf(e.fach) < 0) return;
    (e.termine || []).forEach(function (k) {
      [new Date(k + 'T' + e.von + ':00').getTime() + 10 * 60000, new Date(k + 'T' + e.bis + ':00').getTime() + 30 * 60000].forEach(function (z) {
        if (z > jetzt + 60000 && z < jetzt + 2 * 864e5 && (!naechste || z < naechste)) naechste = z;
      });
    });
  });
  if (naechste) ScriptApp.newTrigger('abrufenTermin').timeBased().at(new Date(naechste)).create();
  return naechste ? new Date(naechste).toISOString() : null;
}

function lauf_() {
  var t0 = Date.now(), p = PropertiesService.getUserProperties(), blatt = blatt_(), bekannt = bekannt_(blatt);
  var alt = Date.now() - NEU_TAGE * 864e5, neu = [], zeilen = [], meldungen = [], dateien = [], start = {};
  var schreiben = function () { if (zeilen.length) { blatt.getRange(blatt.getLastRow() + 1, 1, zeilen.length, zeilen[0].length).setValues(zeilen); zeilen = []; } };
  if (p.getProperty('MOODLE_TOKEN')) { try { dateien = dateien.concat(moodleDateien_(p.getProperty('MOODLE_TOKEN'))); } catch (e) { meldungen.push('Moodle: ' + e.message); } }
  else meldungen.push('Moodle: noch nicht verbunden');
  // OLAT läuft über den Studium-Helfer in Chrome. Ein früher hier gespeichertes WebDAV-Passwort wird nicht mehr gebraucht.
  ['OLAT_USER', 'OLAT_PASS', 'START_OLAT', 'OLAT_CODE'].forEach(function (k) { if (p.getProperty(k)) p.deleteProperty(k); });
  // 1. Durchgang: Bekanntes überspringen. Beim ersten Lauf je Quelle gilt alles Ältere als schon vorhanden
  // (liegt meist längst einsortiert im Studium-Ordner). Erst danach wird geladen, damit der Start vollständig ist.
  var offen = [], neuer = [], stabil = stabil_(blatt);
  for (var i = 0; i < dateien.length; i++) {
    var d = dateien[i];
    if (bekannt[d.schluessel]) continue;
    bekannt[d.schluessel] = true;
    // Neue Fassung einer schon geladenen Moodle-Datei (ab 5.40): ersetzt den Inhalt der vorhandenen Datei, auch wenn sie längst einsortiert ist
    var vorher = stabil[stabilKey_(d.schluessel)];
    if (vorher && d.geaendert > vorher.zeit) { d.ersetzt = vorher.id; offen.push(d); continue; }
    if (vorher) { zeilen.push(zeile_(d, 'unverändert', '')); continue; } // nur die Adresse ist neu (Moodle zählt sie bei jeder Änderung im Ordner hoch)
    if (!(d.quelle in start)) start[d.quelle] = !p.getProperty('START_' + d.quelle);
    if (start[d.quelle] && d.geaendert && d.geaendert < alt) zeilen.push(zeile_(d, 'war schon vorher da', ''));
    else offen.push(d);
  }
  schreiben();
  for (var q in start) if (start[q]) p.setProperty('START_' + q, String(Date.now()));
  // 2. Durchgang: Neues laden, solange Zeit ist. Der Rest kommt beim nächsten Lauf.
  for (var j = 0; j < offen.length; j++) {
    var d2 = offen[j];
    if (Date.now() - t0 > LAUFZEIT) { meldungen.push('Zeit um, ' + (offen.length - j) + ' Dateien kommen beim nächsten Lauf'); break; }
    if (d2.groesse > GRENZE) { zeilen.push(zeile_(d2, 'zu groß, bitte selbst laden', d2.web || '')); continue; }
    try {
      var blob = d2.laden(), datei = d2.ersetzt ? ersetzen_(imStudium_(d2.ersetzt), blob) : null;
      if (datei) { zeilen.push(zeile_(d2, 'neue Fassung', datei.getUrl())); neuer.push({ name: datei.getName(), fach: d2.fach, zeit: new Date().toISOString(), url: datei.getUrl() }); }
      else { datei = ablegen_(d2.fach, d2.ordner, d2.name, blob); zeilen.push(zeile_(d2, 'neu abgelegt', datei.getUrl())); neu.push(d2); }
      if (zeilen.length >= 10) schreiben();
    } catch (e) { meldungen.push(d2.name + ': ' + e.message); }
  }
  schreiben();
  var stand = Utilities.formatDate(new Date(), 'Europe/Berlin', 'dd.MM.yyyy HH:mm') + ' · ' + neu.length + ' neu · ' + dateien.length + ' Dateien gesehen' + (neuer.length ? ' · ' + neuer.length + (neuer.length === 1 ? ' neue Fassung' : ' neue Fassungen') : '') + (meldungen.length ? ' · ' + meldungen.join(' | ') : '');
  p.setProperty('STAND', stand);
  try { SpreadsheetApp.getActive().toast(stand, 'Studium-Abruf', 8); } catch (e) {}
  if (neu.length) mail_('Studium: ' + neu.length + (neu.length === 1 ? ' neue Datei' : ' neue Dateien') + ' in Studium',
    neu.map(function (x) { return '• ' + x.fach + ': ' + x.name + ' (' + x.quelle + ')'; }).join('\n') + '\n\nLiegt in Google Drive › Studium im passenden Ordner (Vorlesungen, Abgaben, Übungen oder Claude) und kommt beim nächsten Start von Google Drive für Desktop auf den PC.');
  if (neuer.length) {
    var sp = PropertiesService.getScriptProperties();
    sp.setProperty('AKTUALISIERT', JSON.stringify(neuer.concat(json_(sp.getProperty('AKTUALISIERT'), [])).slice(0, 10)));
    mail_('Studium: ' + (neuer.length === 1 ? 'eine Datei hat eine neue Fassung' : neuer.length + ' Dateien haben eine neue Fassung'), neuer.map(function (x) { return '• ' + x.fach + ': ' + x.name; }).join('\n') +
      '\n\nDie alte Datei wurde ersetzt, auch wenn sie schon einsortiert war. Google Drive hebt die alte Fassung 30 Tage lang unter „Versionen verwalten“ auf.');
  }
  var ernst = meldungen.filter(function (m) { return /abgelaufen|abgelehnt|Fehler|HTTP/.test(m); });
  var heute = Utilities.formatDate(new Date(), 'Europe/Berlin', 'yyyy-MM-dd');
  if (ernst.length && p.getProperty('FEHLER_MAIL') !== heute) { p.setProperty('FEHLER_MAIL', heute); mail_('Studium-Abruf: bitte kurz prüfen', ernst.join('\n') + '\n\nSteht oben „Zugang abgelaufen“: der Ablauf „Neue Vorlesungen“ auf GitHub erneuert den Zugang beim nächsten Lauf selbst. Sonst Tabelle „Studium-Abruf“ › Menü Studium-Abruf › Zugänge eintragen.'); }
  return stand;
}

// Schon geladene Moodle-Dateien (ab 5.40): Schlüssel ohne Stand → Drive-Datei und Stand der zuletzt geladenen Fassung
function stabil_(blatt) {
  var n = blatt.getLastRow() - 1, aus = {};
  if (n < 1) return aus;
  blatt.getRange(2, 7, n, 2).getValues().forEach(function (z) {
    var m = /^(M\|.+)\|(\d+)$/.exec(String(z[1] || '')), id = (/\/d\/([\w-]{20,})/.exec(String(z[0] || '')) || [])[1];
    if (!m || !id) return;
    var zeit = Number(m[2]) * 1000, k = stabilKey_(z[1]);
    if (!aus[k] || aus[k].zeit < zeit) aus[k] = { id: id, zeit: zeit };
  });
  return aus;
}
// Ab 7.38: Ohne Stand und ohne Moodles Fassungszähler in der Adresse (…/mod_resource/content/3/Datei.pdf), sonst gilt eine ersetzte Datei als neu
function stabilKey_(s) { return String(s).replace(/\|\d+$/, '').replace(/(\/mod_(?:resource|folder)\/content)\/\d+\//, '$1/'); }
// Ab 5.61: Die Tabelle merkt sich Dateien aus dem alten Studium-Ordner. Liegt die gemerkte Datei nicht im aktuellen Studium-Ordner,
// gilt die gleichnamige Kopie dort (Name oder ursprünglicher Name). Gibt es keine, null: Die neue Fassung wird dann neu abgelegt.
function imStudium_(id) {
  try { var f = DriveApp.getFileById(id); return imOrdner_(f, STUDIUM) ? id : olatOriginal_(f.getName(), id); } catch (e) { return null; }
}
// Inhalt einer vorhandenen Drive-Datei ersetzen (Drive hebt die alte Fassung auf). null, wenn sie fehlt oder im Papierkorb liegt.
function ersetzen_(id, blob) {
  var f;
  if (!id) return null;
  try { f = DriveApp.getFileById(id); if (f.isTrashed()) return null; } catch (e) { return null; }
  var r = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files/' + encodeURIComponent(id) + '?uploadType=media', { method: 'patch',
    contentType: blob.getContentType() || 'application/octet-stream', payload: blob.getBytes(), headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('Drive ' + r.getResponseCode());
  return f;
}

/* ---------- Moodle (offizielle App-Schnittstelle, nur lesende Funktionen) ---------- */
function moodle_(token, fn, args) {
  var nutzlast = { wstoken: token, wsfunction: fn, moodlewsrestformat: 'json' };
  flach_(args || {}, '', nutzlast);
  var r = UrlFetchApp.fetch(MOODLE + '/webservice/rest/server.php', { method: 'post', payload: nutzlast, muteHttpExceptions: true });
  var j = JSON.parse(r.getContentText() || 'null');
  if (j && j.exception) throw new Error(j.errorcode === 'invalidtoken' ? 'Zugang abgelaufen, bitte Moodle neu verbinden' : fn + ': ' + (j.message || j.errorcode) + (j.debuginfo ? ' (' + String(j.debuginfo).slice(0, 200) + ')' : ''));
  return j;
}
function flach_(o, vor, aus) {
  for (var k in o) { var name = vor ? vor + '[' + k + ']' : k; if (o[k] !== null && typeof o[k] === 'object') flach_(o[k], name, aus); else aus[name] = String(o[k]); } // als Text: sonst sendet Apps Script Zahlen als 123.0
}
function moodleDateien_(token) {
  var info = moodle_(token, 'core_webservice_get_site_info'), jetzt = Date.now() / 1000, liste = [];
  var kurse = moodle_(token, 'core_enrol_get_users_courses', { userid: info.userid }).filter(function (k) { return k.visible !== 0 && (!k.enddate || k.enddate > jetzt - 60 * 86400) && !auslassen_(k.fullname + ' ' + k.shortname); });
  kurse.forEach(function (k) {
    var fach = fach_(k.fullname + ' ' + k.shortname, k.shortname || k.fullname);
    moodle_(token, 'core_course_get_contents', { courseid: k.id }).forEach(function (abschnitt) {
      (abschnitt.modules || []).forEach(function (m) {
        if (m.uservisible === false || (m.modname !== 'resource' && m.modname !== 'folder')) return;
        (m.contents || []).forEach(function (c) { if (c.type === 'file' && c.fileurl) liste.push(moodleEintrag_(token, fach, c)); });
      });
    });
  });
  try { // Aufgabenblätter hängen in Moodle oft als „zusätzliche Dateien“ an der Aufgabe
    var a = moodle_(token, 'mod_assign_get_assignments', { courseids: kurse.map(function (k) { return k.id; }) });
    (a.courses || []).forEach(function (k) {
      var fach = fach_(k.fullname + ' ' + k.shortname, k.shortname || k.fullname);
      (k.assignments || []).forEach(function (as) { (as.introattachments || []).forEach(function (c) { if (c.fileurl) liste.push(moodleEintrag_(token, fach, c)); }); });
    });
  } catch (e) { /* ohne Aufgabenblätter weiter */ }
  return liste;
}
function moodleEintrag_(token, fach, c) {
  var url = c.fileurl, ohne = url.split('?')[0];
  return { quelle: 'Moodle', fach: fach, ordner: [], name: c.filename, groesse: c.filesize || 0, geaendert: (c.timemodified || 0) * 1000,
    schluessel: 'M|' + ohne + '|' + (c.timemodified || 0), web: ohne.replace('/webservice/pluginfile.php', '/pluginfile.php'),
    laden: function () {
      var r = UrlFetchApp.fetch(url + (url.indexOf('?') < 0 ? '?' : '&') + 'token=' + token, { muteHttpExceptions: true });
      if (r.getResponseCode() !== 200) throw new Error('HTTP ' + r.getResponseCode());
      return r.getBlob();
    } };
}

/* ---------- Web-App für GitHub: Vorlesungsfolien für den Lernpfad (nur lesend) ----------
   Anmeldung ohne gemeinsames Geheimnis: GitHub Actions schickt sein OIDC-Token (JWT, von GitHub signiert, wenige Minuten gültig).
   Geprüft werden Signatur (RS256 mit den öffentlichen Schlüsseln von GitHub), Aussteller, Zielgruppe, Ablauf und dass es genau
   der Lernpfad-Workflow aus fabianch24/klausurtrainer auf main ist.
   POST {token, was: "liste"}          -> {ok, dateien: [{id, name, fach, ort, groesse, erstellt, geaendert}]}
   POST {token, was: "datei", id: "…"} -> {ok, name, daten (base64)}   nur PDFs aus den Fachordnern unten
   Ab 5.65 schreibt der OLAT-Abruf im selben Workflow (werkzeug/olat/abruf.mjs) neue OLAT-Dateien direkt in die Fachordner (zielPfad_):
   POST {token, was: "olat-ablegen", fach, name, daten (base64)} -> {ok}   nur bekannte Fächer, höchstens 35 MB
   POST {token, was: "olat-meldung", text}                        -> {ok}   Mail an Fabian, höchstens eine am Tag
   POST {token, was: "stand"}                                     -> {ok, stand}   letzter Moodle-Abruf („07.12.2026 19:30 · 0 neu · …“), ab 5.68 für den Wächter */
var GITHUB_REPO = 'fabianch24/klausurtrainer', GITHUB_AUD = 'studium-abruf';
var GITHUB_WORKFLOW = GITHUB_REPO + '/.github/workflows/vorlesungen.yml@refs/heads/main';
function doPost(e) {
  var aus;
  try {
    var d = JSON.parse((e && e.postData && e.postData.contents) || '{}'), tok = String(d.token || ''), ok;
    if (d.was === 'moodle-stand' || d.was === 'moodle-zugang') aus = moodleZugang_(d); // Moodle-Zugang erneuern (ab 5.65 der OLAT-Abruf auf GitHub, der Studium-Helfer ist seit 05.12.2026 entfernt)
    else if (/^https:\/\/securetoken\.google\.com\//.test(aussteller_(tok))) aus = tag_(d, tok); // „Mein Tag“ aus der App (Firebase-Ausweis)
    else if ((ok = githubToken_(tok)) !== true) aus = { ok: false, fehler: 'anmeldung', grund: ok };
    else if (d.was === 'olat-ablegen') aus = olatAblegen_(d); // OLAT-Abruf auf GitHub (ab 5.65, werkzeug/olat/abruf.mjs)
    else if (d.was === 'olat-meldung') aus = olatMeldung_(d);
    else if (d.was === 'liste') aus = { ok: true, dateien: folienListe_() };
    else if (d.was === 'stand') aus = { ok: true, stand: PropertiesService.getUserProperties().getProperty('STAND') || '' }; // ab 5.68: letzter Moodle-Abruf für den Wächter auf GitHub
    else if (d.was === 'alle') aus = { ok: true, dateien: wissenListe_() };
    else if (d.was === 'datei') {
      var f = d.wissen ? wissenDatei_(String(d.id || '')) : folienListe_().filter(function (x) { return x.id === d.id; })[0];
      if (!f) aus = { ok: false, fehler: 'unbekannt' };
      else if (f.groesse > 30 * 1024 * 1024) aus = { ok: false, fehler: 'zu-gross' };
      else aus = { ok: true, name: f.name, daten: Utilities.base64Encode(DriveApp.getFileById(f.id).getBlob().getBytes()) };
    } else aus = { ok: false, fehler: 'was' };
  } catch (err) { aus = { ok: false, fehler: 'intern' }; }
  return ContentService.createTextOutput(JSON.stringify(aus)).setMimeType(ContentService.MimeType.JSON);
}
// true oder ein kurzer Grund, warum das Token nicht passt.
function githubToken_(jwt) {
  var t = jwt.split('.');
  if (t.length !== 3) return 'form';
  var kopf = JSON.parse(text_(t[0])), inhalt = JSON.parse(text_(t[1])), jetzt = Date.now() / 1000;
  if (kopf.alg !== 'RS256') return 'alg';
  if (inhalt.iss !== 'https://token.actions.githubusercontent.com') return 'iss';
  if (inhalt.aud !== GITHUB_AUD) return 'aud';
  if (inhalt.repository !== GITHUB_REPO || inhalt.ref !== 'refs/heads/main') return 'repo';
  if (inhalt.workflow_ref !== GITHUB_WORKFLOW) return 'workflow';
  if (!(inhalt.exp > jetzt) || !(inhalt.iat < jetzt + 300)) return 'zeit';
  if (typeof BigInt === 'undefined') return 'bigint';
  var k = githubSchluessel_(kopf.kid, false) || githubSchluessel_(kopf.kid, true);
  if (!k) return 'kid';
  return rsaOk_(t[0] + '.' + t[1], bytes_(t[2]), k) ? true : 'signatur';
}
function githubSchluessel_(kid, neu) { return schluessel_('https://token.actions.githubusercontent.com/.well-known/jwks', 'gh-jwks', kid, neu); }
// Öffentliche Schlüssel (JWKS) eines Ausstellers, eine Stunde zwischengespeichert. neu = Zwischenspeicher übergehen (Schlüsselwechsel).
function schluessel_(url, name, kid, neu) {
  var c = CacheService.getScriptCache(), roh = neu ? null : c.get(name);
  if (!roh) { roh = UrlFetchApp.fetch(url).getContentText(); c.put(name, roh, 3600); }
  var keys = JSON.parse(roh).keys || [];
  for (var i = 0; i < keys.length; i++) if (keys[i].kid === kid && keys[i].kty === 'RSA') return keys[i];
  return null;
}
function aussteller_(jwt) { try { return String(JSON.parse(text_(String(jwt).split('.')[1] || '')).iss || ''); } catch (e) { return ''; } }

/* ---------- Mein Tag: persönliches Dashboard in der App (ab 5.19) ----------
   Die App schickt den Firebase-Ausweis (ID-Token) ihrer Google-Anmeldung. Antwort bekommt nur, wer dieselbe bestätigte E-Mail
   hat wie das Konto, unter dem dieses Skript läuft (Fabian). Termine und Erinnerungen über Google Kalender (auf dem iPhone in der
   Kalender-App, wenn das Google-Konto dort eingerichtet ist; für iCloud-Erinnerungen gibt es keine offizielle Schnittstelle).
   Mails nur lesend über den Gmail-Dienst (gmail.readonly) und nur Absender, Betreff, Zeit; nichts wird als gelesen markiert.
   Dateien: neu aus Moodle und OLAT und Suche in Drive › Studium (Name und Inhalt). Rechte: siehe appsscript.json.
   Abgaben (ab 5.21): fällige Moodle-Aufgaben und eigene Fristen, abhakbar (siehe abgaben_). */
// Erlaubt: Klausurtrainer (prufungstrainer) und, seit 21.12.2026, die KI-Zentrale mit eigenem Projekt (ki-zentrale-e6dc0).
var FIREBASE_PROJEKTE = ['prufungstrainer', 'ki-zentrale-e6dc0'];
var FIREBASE_JWKS = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
// true oder ein kurzer Grund. besitzer: E-Mail des Kontos, unter dem das Skript läuft.
function firebaseToken_(jwt, besitzer) {
  var t = String(jwt).split('.');
  if (t.length !== 3) return 'form';
  var kopf = JSON.parse(text_(t[0])), inhalt = JSON.parse(text_(t[1])), jetzt = Date.now() / 1000;
  if (kopf.alg !== 'RS256') return 'alg';
  if (FIREBASE_PROJEKTE.indexOf(inhalt.aud) < 0 || inhalt.iss !== 'https://securetoken.google.com/' + inhalt.aud) return 'iss';
  if (!(inhalt.exp > jetzt) || !(inhalt.iat < jetzt + 300) || !inhalt.sub) return 'zeit';
  if (inhalt.email_verified !== true || !besitzer || String(inhalt.email || '').toLowerCase() !== String(besitzer).toLowerCase()) return 'person';
  if (typeof BigInt === 'undefined') return 'bigint';
  var k = schluessel_(FIREBASE_JWKS, 'fb-jwks', kopf.kid, false) || schluessel_(FIREBASE_JWKS, 'fb-jwks', kopf.kid, true);
  if (!k) return 'kid';
  return rsaOk_(t[0] + '.' + t[1], bytes_(t[2]), k) ? true : 'signatur';
}
function tag_(d, tok) {
  var ok = firebaseToken_(tok, Session.getEffectiveUser().getEmail());
  if (ok !== true) return { ok: false, fehler: 'anmeldung', grund: ok };
  var teil = function (f) { try { return f(); } catch (e) { return { fehler: String((e && e.message) || e).slice(0, 160) }; } };
  if (d.was === 'tag') return { ok: true, stand: new Date().toISOString(), abgaben: teil(function () { return abgaben_(); }), eingang: teil(function () { return eingang_(14); }), stundenplan: teil(function () { return stundenplan_(); }) };
  if (/^claude-/.test(String(d.was))) return claude_(d); // Claude-Ablage (ab 08.12.2026, siehe claude_)
  if (d.was === 'abhaken') return abhaken_(d);
  if (d.was === 'frist') return fristNeu_(d);
  if (d.was === 'frist-weg') return fristWeg_(d);
  if (d.was === 'stundenplan') return stundenplanSetzen_(d);
  if (d.was === 'suche') { var tr = teil(function () { return suche_(String(d.q || '')); }); return tr.fehler ? { ok: false, fehler: 'intern', grund: tr.fehler } : { ok: true, treffer: tr }; }
  if (d.was === 'folien-pdf') return folienPdf_(String(d.id || '')); // Originalfolien bei „Folie für Folie“ (ab 6.48)
  return { ok: false, fehler: 'was' };
}
function folienPdf_(id) { // nur PDFs, nur mit Fabians Anmeldung (tag_)
  var f; try { f = DriveApp.getFileById(id); } catch (e) { return { ok: false, fehler: 'unbekannt' }; }
  if (f.getMimeType() !== MimeType.PDF || f.isTrashed()) return { ok: false, fehler: 'unbekannt' };
  if (f.getSize() > 30 * 1024 * 1024) return { ok: false, fehler: 'zu-gross' };
  return { ok: true, name: f.getName(), daten: Utilities.base64Encode(f.getBlob().getBytes()) };
}
// Termine und Mails zeigt „Mein Tag“ ab 5.40 nicht mehr (Fabian: dort steht ohnehin nichts), dafür den Stundenplan (unten).
// Neu aus Moodle und OLAT (ab 05.12.2026 ohne Eingang): zuletzt vom Abruf abgelegte Dateien (neuGemerkt_), neueste zuerst
function eingang_(tage) {
  var grenze = Date.now() - tage * 864e5, aus = [];
  try { json_(PropertiesService.getScriptProperties().getProperty('NEU_ABGELEGT'), []).forEach(function (x) { if (Date.parse(x.zeit) >= grenze) aus.push(x); }); } catch (e) { /* ohne Liste weiter */ }
  // Neue Fassungen schon einsortierter Moodle-Dateien (ab 5.40, vom Abruf gemerkt)
  try { json_(PropertiesService.getScriptProperties().getProperty('AKTUALISIERT'), []).forEach(function (x) { if (Date.parse(x.zeit) >= grenze) aus.push({ name: x.name, fach: x.fach, zeit: x.zeit, url: x.url, aktualisiert: true }); }); } catch (e) { /* ohne neue Fassungen weiter */ }
  aus.sort(function (a, b) { return a.zeit < b.zeit ? 1 : a.zeit > b.zeit ? -1 : 0; });
  return aus.slice(0, 15);
}
// Suche in Drive › Studium nach Name und Inhalt (Drive liest auch PDFs)
function suche_(q) {
  q = String(q).replace(/['"\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (q.length < 2) return [];
  // ab 6.30: Suche nach „NN. Vorlesung“ / „NN. Übung“ (Stundenplan der App) nur im Titel: schnell, und die Volltextsuche füllte die 200 Treffer
  // mit fremden Dateien, sodass neue Folien fehlten oder die Antwort lange dauerte. Neue Ordner, die noch nicht im Zwischenspeicher stehen,
  // werden über die Elternkette gefunden (bis vier Ebenen).
  var nurTitel = /^\d{1,2}\.\s*(Vorlesung|Übung)$/i.test(q);
  var ordner = studiumOrdner_(), aus = [], n = 0, grenze = nurTitel ? 400 : 200;
  var it = DriveApp.searchFiles(nurTitel ? "title contains '" + q + "' and trashed = false" : "(title contains '" + q + "' or fullText contains '" + q + "') and trashed = false");
  var pfadVon = function (o, tiefe) {
    if (ordner[o.getId()] != null) return ordner[o.getId()];
    if (tiefe >= 4) return null;
    var pp = o.getParents();
    while (pp.hasNext()) { var oben = pfadVon(pp.next(), tiefe + 1); if (oben != null) return oben + ' › ' + o.getName(); }
    return null;
  };
  while (it.hasNext() && aus.length < 20 && n++ < grenze) {
    var f = it.next(), p = f.getParents();
    while (p.hasNext()) { var pf = pfadVon(p.next(), 0); if (pf != null) { aus.push({ name: f.getName(), pfad: pf, url: f.getUrl(), zeit: f.getLastUpdated().toISOString() }); break; } }
  }
  return aus;
}
// Ordner unter Studium mit ihrem Pfad, sechs Stunden zwischengespeichert
function studiumOrdner_() {
  var c = CacheService.getScriptCache(), roh = c.get('studium-ordner-3'); // -3 ab 5.67: Unterordner je Vorlesung und Übung
  if (roh) return JSON.parse(roh);
  var aus = {};
  var lauf = function (o, pfad, tiefe) { aus[o.getId()] = pfad; if (tiefe >= 4) return; var it = o.getFolders(); while (it.hasNext()) { var u = it.next(); lauf(u, pfad + ' › ' + u.getName(), tiefe + 1); } };
  lauf(DriveApp.getFolderById(STUDIUM), 'Studium', 0);
  var s = JSON.stringify(aus); if (s.length < 90000) c.put('studium-ordner-3', s, 21600);
  return aus;
}
/* ---------- Stundenplan (ab 5.40) ----------
   Feste Veranstaltungen mit ihren Terminen. Beim ersten Mal aus Fabians Uni-Kalender (Horde, abgelesen am 26.11.2026), danach in der
   Skript-Eigenschaft STUNDENPLAN, änderbar nur über die App (Firebase-Ausweis, was: "stundenplan"). In der Weihnachtspause fallen die
   Termine aus wie im Uni-Kalender. Eintrag: {id, titel, kurz, fach, art, tag (1 = Montag … 7), von, bis, ort, termine: ["JJJJ-MM-TT", …]} */
var STUNDENPLAN_FREI = [['2026-12-21', '2027-01-08', 'Weihnachtspause']];
var STUNDENPLAN_START = [ // Kennung, Titel im Uni-Kalender, kurz, Fach, Art, Wochentag, von, bis, Ort, erster Termin, Zahl der Termine
  ['g1-v', 'Arithmetik und Diagnose (L1M-G1-A)', 'Arithmetik', 'G1 Arithmetik', 'Vorlesung', 1, '10:00', '12:00', 'Hörsaaltrakt Bockenheim, H VI', '2026-10-12', 15],
  ['fw1-v', 'Einführung in die Sprachwissenschaft (einsemestrig, EV SW I, Köhlich)', 'Sprachwissenschaft', 'FW1 Sprachwissenschaft', 'Vorlesung', 1, '12:00', '14:00', 'Hörsaaltrakt Bockenheim, H 12', '2026-10-12', 15],
  ['sb2-v', 'BW-A/Sb2: Einführung in Erziehung sowie Innovation', 'Bildungswissenschaften Sb2', 'BW-A Sb2', 'Vorlesung', 2, '08:00', '10:00', 'SKW, Raum SKW A', '2026-10-13', 15],
  ['g1-ue', 'Arithmetik und Diagnose (L1M-G1-A)', 'Arithmetik', 'G1 Arithmetik', 'Übung', 2, '08:00', '10:00', 'Seminarpavillon Westend, SP 0.03', '2026-10-20', 13],
  ['aeb-v', 'L1-ÄB:I: Ringvorlesung Ästhetische Bildung', 'Ästhetische Bildung', 'Ästhetische Bildung', 'Ringvorlesung', 2, '10:00', '12:00', 'SKW, Raum SKW B', '2026-10-13', 15],
  ['sb2-v2', 'BW-A/Sb2: Einführung in Erziehung sowie Innovation', 'Bildungswissenschaften Sb2', 'BW-A Sb2', 'Vorlesung', 3, '10:00', '12:00', 'Hörsaalzentrum Westend, HZ 5', '2026-10-14', 5],
  ['sb1-v', 'BW-A/Sb1: Einführung in Unterricht sowie Diagnostik und Beratung', 'Bildungswissenschaften Sb1', 'BW-A Sb1', 'Vorlesung', 4, '10:00', '12:00', 'SKW, Raum SKW A', '2026-10-15', 15],
  ['fd1-v', 'Einführung in die Lese- und Literaturdidaktik für die Grundschule', 'Literaturdidaktik', 'FD1 Literaturdidaktik', 'Vorlesung', 4, '12:00', '14:00', 'SKW, Raum SKW B', '2026-10-15', 15]];
function stundenplanTermine_(ab, n) {
  var aus = [], t = Date.parse(ab + 'T12:00:00Z');
  for (var i = 0; aus.length < n && i < 60; i++, t += 7 * 864e5) {
    var k = new Date(t).toISOString().slice(0, 10);
    if (!STUNDENPLAN_FREI.some(function (f) { return k >= f[0] && k <= f[1]; })) aus.push(k);
  }
  return aus;
}
function stundenplan_() {
  var p = PropertiesService.getScriptProperties(), t = p.getProperty('STUNDENPLAN');
  if (t) return json_(t, { eintraege: [] });
  var plan = { stand: '2026-11-26', quelle: 'Uni-Kalender (Horde)', frei: STUNDENPLAN_FREI.map(function (f) { return { von: f[0], bis: f[1], text: f[2] }; }),
    eintraege: STUNDENPLAN_START.map(function (s) { return { id: s[0], titel: s[1], kurz: s[2], fach: s[3], art: s[4], tag: s[5], von: s[6], bis: s[7], ort: s[8], termine: stundenplanTermine_(s[9], s[10]) }; }) };
  p.setProperty('STUNDENPLAN', JSON.stringify(plan));
  return plan;
}
function stundenplanSetzen_(d) {
  var e = Array.isArray(d.eintraege) ? d.eintraege : null, zeit = /^([01]\d|2[0-3]):[0-5]\d$/, tagIso = /^\d{4}-\d\d-\d\d$/, aus = [];
  if (!e || e.length > 30) return { ok: false, fehler: 'eingabe' };
  for (var i = 0; i < e.length; i++) {
    var x = e[i] || {}, kurz = String(x.kurz || x.titel || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    var termine = (Array.isArray(x.termine) ? x.termine : []).filter(function (t) { return tagIso.test(t); }).slice(0, 40).sort();
    if (!kurz || !zeit.test(x.von) || !zeit.test(x.bis) || x.von >= x.bis || !(Number(x.tag) >= 1 && Number(x.tag) <= 7) || !termine.length) return { ok: false, fehler: 'eingabe' };
    aus.push({ id: abgabeId_(x.id) || 's' + Utilities.getUuid().replace(/-/g, '').slice(0, 8), titel: String(x.titel || kurz).replace(/\s+/g, ' ').trim().slice(0, 120), kurz: kurz,
      fach: String(x.fach || '').slice(0, 40), art: String(x.art || '').slice(0, 20), tag: Number(x.tag), von: x.von, bis: x.bis, ort: String(x.ort || '').replace(/\s+/g, ' ').trim().slice(0, 60), termine: termine });
  }
  var plan = { stand: new Date().toISOString().slice(0, 10), quelle: 'App', frei: stundenplan_().frei || [], eintraege: aus };
  if (JSON.stringify(plan).length > 8500) return { ok: false, fehler: 'eingabe' };
  sperre_(function () { PropertiesService.getScriptProperties().setProperty('STUNDENPLAN', JSON.stringify(plan)); });
  return { ok: true, stundenplan: plan };
}
/* ---------- Abgaben (ab 5.21) ----------
   Moodle: Aufgaben mit Fälligkeit aus den belegten Kursen, „abgegeben“ aus dem Abgabestatus (15 Minuten zwischengespeichert).
   Eigene Fristen: Skript-Eigenschaft ABGABEN_EIGENE, beim ersten Mal aus FRISTEN_START (Vorlesungspläne, Folien, Moodle; Stand 30.10.2026).
   Abgehakt: ABGABEN_ERLEDIGT (Kennung → Datum), gilt auf allen Geräten. Kennt Moodle eine eigene Frist inzwischen selbst
   (gleiches Fach, gleiche Nummer, sonst höchstens 1,5 Tage auseinander), zeigt die Liste nur die Moodle-Aufgabe.
   Eigenschaften fassen höchstens 9 KB: darum begrenzte Listen. */
var FRISTEN_START = [
  ['f-sb2-a3', 'BW-A Sb2', 'Aufgabe 3', '2026-11-25', 'Einführung Sb2, Folie 21'],
  ['f-sb1-a3', 'BW-A Sb1', 'Aufgabe 3', '2026-12-02', 'Moodle, Stand 30.10.'],
  ['f-fd1-a3', 'FD1 Literaturdidaktik', 'Abgabeaufgabe 3: Literarisches Lernziel', '2026-12-09', 'Vorlesungsplan'],
  ['f-sb2-a4', 'BW-A Sb2', 'Aufgabe 4', '2026-12-09', 'Einführung Sb2, Folie 21'],
  ['f-sb1-a4', 'BW-A Sb1', 'Aufgabe 4', '2026-12-16', 'Moodle, Stand 30.10.'],
  ['f-fd1-s2', 'FD1 Literaturdidaktik', 'Selbsteinschätzungsbogen 2', '2026-12-31', 'Vorlesungsplan'],
  ['f-sb2-a5', 'BW-A Sb2', 'Aufgabe 5', '2027-01-13', 'Einführung Sb2, Folie 21'],
  ['f-sb1-a5', 'BW-A Sb1', 'Aufgabe 5', '2027-01-20', 'Moodle, Stand 30.10.'],
  ['f-fd1-a4', 'FD1 Literaturdidaktik', 'Abgabeaufgabe 4: Stundenverlaufsplan', '2027-01-27', 'Vorlesungsplan'],
  ['f-bwa-anm', 'BW-A', 'In Goethe Campus anmelden: Teilnahme und Modulprüfung (1. bis 31.01.)', '2027-01-31', 'Moodle Sb1'],
  ['f-fd1-s3', 'FD1 Literaturdidaktik', 'Selbsteinschätzungsbogen 3', '2027-02-07', 'Vorlesungsplan']];
function json_(t, sonst) { try { return t ? JSON.parse(t) : sonst; } catch (e) { return sonst; } }
function eigeneFristen_(p) {
  var t = p.getProperty('ABGABEN_EIGENE');
  if (t != null) return json_(t, []);
  var start = FRISTEN_START.map(function (f) { return { id: f[0], fach: f[1], titel: f[2], faellig: f[3], quelle: f[4] }; });
  p.setProperty('ABGABEN_EIGENE', JSON.stringify(start));
  return start;
}
// „a3“ für Aufgabe oder Abgabeaufgabe 3, „s2“ für Selbsteinschätzungsbogen 2, sonst leer
function abgabeNr_(t) {
  var m = /(selbsteinsch|aufgabe|abgabe|übung|uebung|blatt)\D{0,30}?(\d{1,2})(?!\d)/i.exec(String(t || ''));
  return m ? (/selbst/i.test(m[1]) ? 's' : 'a') + Number(m[2]) : '';
}
function gleicheAbgabe_(m, f) {
  if (m.fach !== f.fach) return false;
  var a = abgabeNr_(m.titel), b = abgabeNr_(f.titel);
  if (a && b) return a === b;
  return Math.abs(Date.parse(m.faellig) - Date.parse(f.faellig)) < 1.5 * 864e5;
}
function entitaeten_(t) { return String(t || '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, ' ').trim(); }
function abgabenMoodle_() {
  var token = PropertiesService.getUserProperties().getProperty('MOODLE_TOKEN');
  if (!token) return [];
  var cache = CacheService.getScriptCache(), alt = cache.get('abgaben-moodle');
  if (alt) return JSON.parse(alt);
  var info = moodle_(token, 'core_webservice_get_site_info'), jetzt = Date.now() / 1000, liste = [], status = 0;
  var kurse = moodle_(token, 'core_enrol_get_users_courses', { userid: info.userid }).filter(function (k) { return k.visible !== 0 && (!k.enddate || k.enddate > jetzt - 60 * 86400) && !auslassen_(k.fullname + ' ' + k.shortname); });
  if (kurse.length) {
    var a = moodle_(token, 'mod_assign_get_assignments', { courseids: kurse.map(function (k) { return k.id; }) });
    (a.courses || []).forEach(function (k) {
      var fach = fach_(k.fullname + ' ' + k.shortname, k.shortname || k.fullname);
      (k.assignments || []).forEach(function (as) {
        if (!as.duedate || as.duedate < jetzt - 30 * 86400 || as.duedate > jetzt + 200 * 86400) return;
        var x = { id: 'm' + as.id, titel: entitaeten_(as.name).slice(0, 120) || 'Aufgabe', fach: fach, faellig: new Date(as.duedate * 1000).toISOString(), url: MOODLE + '/mod/assign/view.php?id=' + as.cmid, quelle: 'Moodle' };
        if (as.allowsubmissionsfromdate > jetzt) x.ab = new Date(as.allowsubmissionsfromdate * 1000).toISOString();
        if (status++ < 25) try { // Abgabestatus: „submitted“ heißt abgegeben
          var l = moodle_(token, 'mod_assign_get_submission_status', { assignid: as.id }).lastattempt || {}, sub = l.submission || l.teamsubmission || {};
          if (sub.status === 'submitted') x.abgegeben = true;
        } catch (e) { /* Status unbekannt: bleibt offen */ }
        liste.push(x);
      });
    });
  }
  try { // Zeitleiste von Moodle: Fristen anderer Aktivitäten (z. B. freiwillige Abgaben, Tests); Aufgaben stehen schon oben
    (moodle_(token, 'core_calendar_get_action_events_by_timesort', { timesortfrom: Math.floor(jetzt - 30 * 86400), limitnum: 50 }).events || []).forEach(function (e) {
      if (e.modulename === 'assign' || !e.timesort) return;
      var k = e.course || {};
      liste.push({ id: 't' + e.id, titel: entitaeten_(e.activityname || e.name).replace(/ ist fällig\.?$/, '').slice(0, 120) || 'Frist', fach: fach_((k.fullname || '') + ' ' + (k.shortname || ''), k.shortname || k.fullname || 'Moodle'),
        faellig: new Date(e.timesort * 1000).toISOString(), url: String(e.url || (e.action && e.action.url) || '').indexOf(MOODLE) === 0 ? String(e.url || e.action.url) : '', quelle: 'Moodle' });
    });
  } catch (e) { /* ohne Zeitleiste weiter */ }
  cache.put('abgaben-moodle', JSON.stringify(liste), 900);
  // Letzter guter Stand (ab 5.40): fällt Moodle aus, bleibt Abgegebenes trotzdem abgehakt
  var letzt = JSON.stringify({ stand: new Date().toISOString(), liste: liste });
  if (letzt.length < 9000) PropertiesService.getScriptProperties().setProperty('MOODLE_LETZTER', letzt);
  return liste;
}
// Aufgabenblätter in Drive › Studium (ab 5.25): Fach und Nummer, z. B. „BW-A Sb2|a3“. Zählt nur in Fach- und Eingangsordnern,
// auch in Fach › Abgaben › Abgabe N (ab 05.12.2026), nicht in Claude-Ordnern und nicht für eigene Abgaben (Fabian_Chudzik_…). Eine Stunde zwischengespeichert.
function aufgabenblaetter_() {
  var c = CacheService.getScriptCache(), roh = c.get('aufgabenblaetter');
  if (roh) return JSON.parse(roh);
  var ordner = studiumOrdner_(), aus = {}, n = 0;
  var it = DriveApp.searchFiles("(title contains 'Aufgabe' or title contains 'Abgabeaufgabe' or title contains 'Selbsteinsch') and trashed = false");
  while (it.hasNext() && n++ < 300) {
    var f = it.next(), name = f.getName(), nr = abgabeNr_(name);
    if (!nr || /^Fabian_Chudzik/i.test(name)) continue;
    var p = f.getParents();
    while (p.hasNext()) {
      var pfad = ordner[p.next().getId()];
      if (pfad == null || / › (Meine PDFs|Claude)( |$)/.test(pfad)) continue;
      pfad.split(' › ').forEach(function (s) { if (FACH_LANG[s]) aus[s + '|' + nr] = true; });
    }
  }
  c.put('aufgabenblaetter', JSON.stringify(aus), 3600);
  return aus;
}
// Mathe-Übung (Arithmetik), ab 5.25 nach Fabians Angabe: jede Woche ein neues Blatt, eine Woche Zeit, am Dienstag in der Übung
// in Präsenz zeigen, nichts hochladen. Zeigt immer den nächsten Dienstag der Vorlesungszeit (bis 12.02.2027), ohne 22.12. (Fabian: kein Mathe) und 29.12.
var MATHE_BIS = '2027-02-09', MATHE_FREI = ['2026-12-22', '2026-12-29'];
function matheUebung_(heute) {
  var s = Utilities.formatDate(heute, Session.getScriptTimeZone(), 'yyyy-MM-dd'), t = s.split('-').map(Number), d = new Date(Date.UTC(t[0], t[1] - 1, t[2]));
  d.setUTCDate(d.getUTCDate() + (9 - d.getUTCDay()) % 7);
  var tag = d.toISOString().slice(0, 10);
  while (MATHE_FREI.indexOf(tag) >= 0) { d.setUTCDate(d.getUTCDate() + 7); tag = d.toISOString().slice(0, 10); }
  if (tag > MATHE_BIS) return null;
  return { id: 'g1-' + tag, titel: 'Mathe-Übung fertig machen und in der Übung zeigen', kurz: 'Mathe-Übung zeigen', fach: 'G1 Arithmetik', faellig: tag, quelle: 'jede Woche, Dienstag in Präsenz', eigen: true, praesenz: true, bereit: true };
}
function abgaben_() {
  var p = PropertiesService.getScriptProperties(), erledigt = json_(p.getProperty('ABGABEN_ERLEDIGT'), {}), moodle = [], hinweis = '', blaetter = null, moodleStand = '';
  // Die einzelne Frist „Mathe-Übung“ ersetzt ab 5.25 die wöchentliche Mathe-Übung (matheUebung_)
  var eigene = eigeneFristen_(p).filter(function (f) { return !(/^mathe-übung/i.test(f.titel) && /arithmetik/i.test(f.fach)); });
  try { moodle = abgabenMoodle_(); } catch (e) {
    hinweis = 'Moodle: ' + String((e && e.message) || e).slice(0, 140);
    var letzt = json_(p.getProperty('MOODLE_LETZTER'), null); // letzter guter Stand (ab 5.40)
    if (letzt && Array.isArray(letzt.liste)) { moodle = letzt.liste; moodleStand = String(letzt.stand || ''); }
  }
  try { blaetter = aufgabenblaetter_(); } catch (e) { /* Drive nicht lesbar: alle eigenen Fristen zeigen */ }
  // Nur, was Fabian schon bearbeiten kann (ab 5.25): Moodle-Aufgaben ab der Freischaltung; eigene Fristen, sobald das Aufgabenblatt
  // in Drive liegt, sonst 5 Tage vorher (ohne Nummer 31 Tage vorher); selbst eingetragene immer.
  var jetzt = Date.now(), liste = moodle.map(function (m) { m.bereit = !m.ab; return m; });
  eigene.forEach(function (f) {
    var dop = moodle.filter(function (m) { return gleicheAbgabe_(m, f); })[0];
    if (dop) { if (erledigt[f.id] && !erledigt[dop.id]) erledigt[dop.id] = erledigt[f.id]; return; }
    var nr = abgabeNr_(f.titel), rest = Date.parse(f.faellig) - jetzt;
    var bereit = f.quelle === 'eigene' || !blaetter || (nr ? !!blaetter[f.fach + '|' + nr] || rest < 5 * 864e5 : rest < 31 * 864e5);
    // Ohne Moodle (und ohne letzten Stand) weiß niemand, ob es schon abgegeben ist: dann „unklar“ statt überfällig (ab 5.40)
    liste.push({ id: f.id, titel: f.titel, fach: f.fach, faellig: f.faellig, quelle: f.quelle || '', eigen: true, bereit: bereit, unsicher: !!hinweis && !moodleStand && MOODLE_FAECHER.indexOf(f.fach) >= 0 });
  });
  // Doppelte zusammenführen: gleiches Fach, gleicher Tag und beide Selbsteinschätzungsbogen (Titel einmal mit Nummer, einmal ohne,
  // z. B. Moodle und Folienfrist). Moodle-Eintrag bleibt; Haken (erledigt) wandert mit.
  var tagVon = function (x) { return String(x.faellig || '').slice(0, 10); };
  liste = liste.filter(function (x, i) {
    if (!/selbsteinsch/i.test(x.titel)) return true;
    return !liste.some(function (y, j) {
      if (j === i || y.fach !== x.fach || tagVon(y) !== tagVon(x) || !/selbsteinsch/i.test(y.titel)) return false;
      var xm = !x.eigen, ym = !y.eigen;
      if (xm !== ym) { if (xm) return false; if (erledigt[x.id] && !erledigt[y.id]) erledigt[y.id] = erledigt[x.id]; return true; }
      if (j < i) { if (erledigt[x.id] && !erledigt[y.id]) erledigt[y.id] = erledigt[x.id]; return true; }
      return false;
    });
  });
  var mathe = matheUebung_(new Date());
  if (mathe) liste.push(mathe);
  var von = jetzt - 30 * 864e5;
  liste = liste.filter(function (x) { return x.bereit && Date.parse(x.faellig) >= von; });
  liste.forEach(function (x) { x.erledigt = !!(x.abgegeben || erledigt[x.id]); });
  liste.sort(function (a, b) { return Date.parse(a.faellig) - Date.parse(b.faellig); });
  return { liste: liste, hinweis: hinweis, moodleStand: moodleStand };
}
var MOODLE_FAECHER = ['BW-A Sb1', 'BW-A Sb2', 'FD1 Literaturdidaktik']; // Fächer, deren Abgaben in Moodle liegen
function abgabeId_(id) { id = String(id || ''); return /^[a-z0-9-]{2,40}$/i.test(id) ? id : ''; }
function sperre_(f) { var l = LockService.getScriptLock(); l.waitLock(10000); try { return f(); } finally { l.releaseLock(); } }
// Eigene Fristen nach Fälligkeit speichern; passt die Liste nicht in eine Eigenschaft (höchstens 9 KB), fallen die frühesten weg
function speichereFristen_(p, liste) {
  liste.sort(function (a, b) { return Date.parse(a.faellig) - Date.parse(b.faellig); });
  while (liste.length && JSON.stringify(liste).length > 8500) liste.shift();
  p.setProperty('ABGABEN_EIGENE', JSON.stringify(liste));
}
function abhaken_(d) {
  var id = abgabeId_(d.id);
  if (!id) return { ok: false, fehler: 'eingabe' };
  sperre_(function () {
    var p = PropertiesService.getScriptProperties(), e = json_(p.getProperty('ABGABEN_ERLEDIGT'), {});
    if (d.erledigt === false) delete e[id]; else e[id] = new Date().toISOString().slice(0, 10);
    var k = Object.keys(e).sort(function (a, b) { return e[a] < e[b] ? -1 : e[a] > e[b] ? 1 : 0; });
    while (k.length && JSON.stringify(e).length > 8500) delete e[k.shift()];
    p.setProperty('ABGABEN_ERLEDIGT', JSON.stringify(e));
  });
  return mitKalender_({ ok: true, abgaben: abgaben_() });
}
function fristNeu_(d) {
  var titel = entitaeten_(d.titel).slice(0, 120), fach = entitaeten_(d.fach).slice(0, 60), datum = String(d.datum || '');
  if (!titel || !/^\d{4}-\d\d-\d\d$/.test(datum) || isNaN(Date.parse(datum))) return { ok: false, fehler: 'eingabe' };
  sperre_(function () {
    var p = PropertiesService.getScriptProperties(), alt = Date.now() - 90 * 864e5;
    var eigene = eigeneFristen_(p).filter(function (f) { return Date.parse(f.faellig) >= alt; });
    eigene.push({ id: 'e' + Date.now().toString(36), fach: fach || 'Sonstiges', titel: titel, faellig: datum, quelle: 'eigene' });
    speichereFristen_(p, eigene);
  });
  return mitKalender_({ ok: true, abgaben: abgaben_() });
}
function fristWeg_(d) {
  var id = abgabeId_(d.id);
  if (!id) return { ok: false, fehler: 'eingabe' };
  sperre_(function () {
    var p = PropertiesService.getScriptProperties(), e = json_(p.getProperty('ABGABEN_ERLEDIGT'), {});
    speichereFristen_(p, eigeneFristen_(p).filter(function (f) { return f.id !== id; }));
    delete e[id]; p.setProperty('ABGABEN_ERLEDIGT', JSON.stringify(e));
  });
  return mitKalender_({ ok: true, abgaben: abgaben_() });
}
// Abgaben im iPhone-Kalender (ab 5.22): offene Abgaben als ganztägige Termine im Google-Hauptkalender, Erinnerung am Vortag um 9 Uhr.
// Auf dem iPhone erscheinen sie, wenn das Google-Konto in der Kalender-App eingerichtet ist. Erkennung über das Merkmal „abgabe“ (Kennung).
// Erledigtes und Entferntes verschwindet wieder. Läuft nach jeder Änderung und mit dem Abruf alle 3 Stunden.
var FACH_LANG = { 'BW-A Sb1': 'Bildungswissenschaften Sb1', 'BW-A Sb2': 'Bildungswissenschaften Sb2', 'BW-A': 'Bildungswissenschaften', 'FD1 Literaturdidaktik': 'Literaturdidaktik', 'FW1 Sprachwissenschaft': 'Sprachwissenschaft', 'G1 Arithmetik': 'Arithmetik' };
function abgabenKalender_() {
  var kal = CalendarApp.getDefaultCalendar(), jetzt = Date.now(), da = {}, offen = {}, tz = Session.getScriptTimeZone();
  kal.getEvents(new Date(jetzt - 40 * 864e5), new Date(jetzt + 220 * 864e5)).forEach(function (ev) { var id = ev.getTag('abgabe'); if (id) { if (da[id]) ev.deleteEvent(); else da[id] = ev; } });
  abgaben_().liste.forEach(function (x) {
    if (x.erledigt || Date.parse(x.faellig) < jetzt - 864e5) return;
    var tag = /^\d{4}-\d\d-\d\d$/.test(x.faellig) ? x.faellig : Utilities.formatDate(new Date(x.faellig), tz, 'yyyy-MM-dd'), t = tag.split('-').map(Number);
    var datum = new Date(t[0], t[1] - 1, t[2]), titel = (x.kurz || 'Abgabe: ' + x.titel) + ' (' + (FACH_LANG[x.fach] || x.fach || 'Studium') + ')', ev = da[x.id];
    offen[x.id] = true;
    if (ev && ev.getTitle() === titel && ev.isAllDayEvent() && ev.getAllDayStartDate().getTime() === datum.getTime()) return;
    if (ev) ev.deleteEvent();
    ev = kal.createAllDayEvent(titel, datum, { description: 'Aus „Mein Tag“ im Klausurtrainer (' + (x.quelle || 'eigene Frist') + '). Abhaken in der App nimmt den Termin wieder heraus.' + (x.url ? '\n' + x.url : '') });
    ev.setTag('abgabe', x.id); ev.removeAllReminders(); ev.addPopupReminder(900);
  });
  Object.keys(da).forEach(function (id) { if (!offen[id]) da[id].deleteEvent(); });
}
function mitKalender_(aus) { try { abgabenKalender_(); } catch (e) { aus.kalender = String((e && e.message) || e).slice(0, 120); } return aus; }
// Im Editor ausführbar: Abgaben jetzt in den Kalender bringen
function abgabenInKalender() { abgabenKalender_(); Logger.log('Abgaben im Kalender aktualisiert.'); }
// Im Editor ausführbar: warum kommen (keine) Abgaben aus Moodle? Zeigt Kurse und Aufgaben mit Fälligkeit, keine Zugangsdaten.
function abgabenProbe() {
  CacheService.getScriptCache().remove('abgaben-moodle');
  var token = PropertiesService.getUserProperties().getProperty('MOODLE_TOKEN');
  if (!token) { Logger.log('Kein Moodle-Zugang eingetragen.'); return; }
  var info = moodle_(token, 'core_webservice_get_site_info'), jetzt = Date.now() / 1000;
  var kurse = moodle_(token, 'core_enrol_get_users_courses', { userid: info.userid });
  Logger.log('Kurse: ' + kurse.map(function (k) { return k.shortname + (k.visible === 0 ? ' (versteckt)' : '') + (k.enddate && k.enddate < jetzt - 60 * 86400 ? ' (beendet)' : '') + (auslassen_(k.fullname + ' ' + k.shortname) ? ' (ausgelassen)' : ''); }).join(' | '));
  var a = moodle_(token, 'mod_assign_get_assignments', { courseids: kurse.map(function (k) { return k.id; }) });
  (a.courses || []).forEach(function (k) {
    Logger.log(k.shortname + ': ' + (k.assignments || []).map(function (x) { return x.name + ' · fällig ' + (x.duedate ? new Date(x.duedate * 1000).toISOString().slice(0, 10) : '–') + (x.cutoffdate ? ' · Schluss ' + new Date(x.cutoffdate * 1000).toISOString().slice(0, 10) : ''); }).join(' | '));
  });
  try {
    var t = moodle_(token, 'core_calendar_get_action_events_by_timesort', { timesortfrom: Math.floor(jetzt - 30 * 86400), limitnum: 50 });
    Logger.log('Zeitleiste: ' + (t.events || []).map(function (e) { return e.name + ' (' + (e.course && e.course.shortname) + ', ' + new Date(e.timesort * 1000).toISOString().slice(0, 10) + ')'; }).join(' | '));
  } catch (e) { Logger.log('Zeitleiste: ' + e.message); }
  Logger.log('In Mein Tag: ' + abgabenMoodle_().length + ' Moodle-Abgaben');
}
// Einmal im Editor ausführen: Google fragt dann nach den neuen Rechten (Kalender, Gmail lesen). Ändert nichts.
function meinTagFreigeben() {
  var s = 'Kalender: ' + CalendarApp.getDefaultCalendar().getName() + ' · ungelesene Mails: ' + (Gmail.Users.Labels.get('me', 'INBOX').threadsUnread || 0) + ' · Studium: ' + DriveApp.getFolderById(STUDIUM).getName();
  Logger.log(s);
  return s;
}
function bytes_(b64url) { return Utilities.base64DecodeWebSafe(b64url + '==='.slice((b64url.length + 3) % 4)); }
function text_(b64url) { return Utilities.newBlob(bytes_(b64url)).getDataAsString('UTF-8'); }
function hex_(bytes) { var h = ''; for (var i = 0; i < bytes.length; i++) h += ((bytes[i] & 255) + 256).toString(16).slice(1); return h; }
function zahl_(bytes) { return BigInt('0x' + (hex_(bytes) || '0')); }
function potenz_(b, e, m) { var r = BigInt(1), n0 = BigInt(0), n1 = BigInt(1); b = b % m; while (e > n0) { if ((e & n1) === n1) r = r * b % m; e = e >> n1; b = b * b % m; } return r; }
// RSASSA-PKCS1-v1_5 mit SHA-256 (RFC 8017): s^e mod n muss 00 01 FF…FF 00 DigestInfo Hash ergeben.
function rsaOk_(daten, sig, jwk) {
  var nb = bytes_(jwk.n), n = zahl_(nb), k = hex_(nb).replace(/^(00)+/, '').length / 2;
  if (sig.length !== k) return false;
  var m = potenz_(zahl_(sig), zahl_(bytes_(jwk.e)), n).toString(16);
  while (m.length < 2 * k) m = '0' + m;
  var t = '3031300d060960864801650304020105000420' + hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, daten, Utilities.Charset.UTF_8));
  if (k < t.length / 2 + 11) return false;
  return m === '0001' + new Array(k - t.length / 2 - 3 + 1).join('ff') + '00' + t;
}
/* ---------- Drive-Wissen für die KI (ab 5.22) ----------
   GitHub (Lernpfad-Workflow, OIDC-Ausweis) holt alle Dateien aus Drive › Studium als Text für die KI, auch Literatur.
   Nur lesend. Ausgenommen: Claude/Quiz-App (Quellen der App), andere Dateitypen als PDF, Word, PowerPoint, Text. */
var WISSEN_TYPEN = /\.(pdf|docx|pptx|txt|md)$/i, WISSEN_OHNE = [/^Claude\/Quiz-App(\/|$)/];
function wissenListe_() {
  var aus = [];
  var gehe = function (ordner, pfad, tiefe) {
    if (WISSEN_OHNE.some(function (r) { return r.test(pfad); })) return;
    var it = ordner.getFiles();
    while (it.hasNext()) {
      var f = it.next(), n = f.getName();
      if (WISSEN_TYPEN.test(n) && f.getSize() <= 30 * 1024 * 1024) aus.push({ id: f.getId(), name: n, pfad: pfad, groesse: f.getSize(), geaendert: f.getLastUpdated().getTime() });
    }
    if (tiefe < 8) { var u = ordner.getFolders(); while (u.hasNext()) { var o = u.next(); gehe(o, (pfad ? pfad + '/' : '') + o.getName(), tiefe + 1); } }
  };
  gehe(DriveApp.getFolderById(STUDIUM), '', 0);
  return aus;
}
// Eine Datei für das Drive-Wissen: nur wenn sie in Drive › Studium liegt (Weg über die Elternordner) und nicht ausgenommen ist
function wissenDatei_(id) {
  if (!/^[\w-]{10,80}$/.test(id)) return null;
  var f; try { f = DriveApp.getFileById(id); } catch (e) { return null; }
  if (!WISSEN_TYPEN.test(f.getName())) return null;
  var teile = [], o = f.getParents();
  for (var t = 0; t < 12 && o.hasNext(); t++) {
    var p = o.next();
    if (p.getId() === STUDIUM) {
      var pfad = teile.reverse().join('/');
      return WISSEN_OHNE.some(function (r) { return r.test(pfad); }) ? null : { id: f.getId(), name: f.getName(), groesse: f.getSize(), pfad: pfad };
    }
    teile.push(p.getName()); o = p.getParents();
  }
  return null;
}

// PDFs in <Fach>/Vorlesungen, <Fach>/Tutorien und <Fach>/Übungen (mit Unterordnern), nur für die Fächer in LERNPFAD_FAECHER. Ohne Eingang seit 05.12.2026.
function folienListe_() {
  var wurzel = DriveApp.getFolderById(STUDIUM), aus = [];
  var unter = function (o, name) { if (!o) return null; var it = o.getFoldersByName(name); return it.hasNext() ? it.next() : null; };
  var sammle = function (ordner, fach, ort, tiefe) {
    if (!ordner) return;
    var it = ordner.getFilesByType(MimeType.PDF);
    while (it.hasNext()) {
      var f = it.next();
      if (/\(zu (Vorlesung|VL)\s*\d/i.test(f.getName())) continue; // ab 5.67: Begleitmaterial im Vorlesungsordner (Vorlagen, Texte) ist keine Folie
      aus.push({ id: f.getId(), name: f.getName(), fach: fach, ort: ort, groesse: f.getSize(), erstellt: f.getDateCreated().getTime(), geaendert: f.getLastUpdated().getTime() });
    }
    if (tiefe > 0) { var u = ordner.getFolders(); while (u.hasNext()) { var o = u.next(); sammle(o, fach, ort + '/' + o.getName(), tiefe - 1); } }
  };
  LERNPFAD_FAECHER.forEach(function (fach) {
    var o = unter(wurzel, fach);
    sammle(unter(o, 'Vorlesungen'), fach, fach + '/Vorlesungen', 1);
    sammle(unter(o, 'Tutorien'), fach, fach + '/Tutorien', 1);
    sammle(unter(o, 'Übungen'), fach, fach + '/Übungen', 1); // Aufgabenblätter und Lösungsskizzen (Arithmetik) fürs KI-Material
  });
  return aus;
}

/* ---------- OLAT-Abruf auf GitHub (ab 5.65) ---------- */
var OLAT_FAECHER = FAECHER.map(function (x) { return x[1]; });
function olatAblegen_(d) {
  var fach = String(d.fach || ''), name = sauber_(d.name), daten = String(d.daten || '');
  if (OLAT_FAECHER.indexOf(fach) < 0) return { ok: false, fehler: 'fach' };
  if (!name || !/\.[A-Za-z0-9]{1,5}$/.test(name)) return { ok: false, fehler: 'name' };
  if (!daten || daten.length > 48 * 1024 * 1024) return { ok: false, fehler: 'zu-gross' };
  // gleiche Datei liegt schon im Zielordner: nicht doppelt ablegen
  if (!/\(neue Fassung\)/.test(name) && zielOrdner_(zielPfad_(fach, name)).getFilesByName(name).hasNext()) return { ok: true, schon: true };
  var blob = Utilities.newBlob(Utilities.base64Decode(daten), /\.pdf$/i.test(name) ? MimeType.PDF : 'application/octet-stream', name);
  var f = ablegen_(fach, [], name, blob);
  if (/\(neue Fassung\)/.test(name)) { try { olatFassungen_(); } catch (e) { /* beim nächsten Abruf */ } }
  return { ok: true, id: f.getId() };
}
function olatMeldung_(d) {
  var sp = PropertiesService.getScriptProperties(), heute = Utilities.formatDate(new Date(), 'Europe/Berlin', 'yyyy-MM-dd');
  if (sp.getProperty('OLAT_MELDUNG') === heute) return { ok: true, schon: true };
  sp.setProperty('OLAT_MELDUNG', heute);
  mail_('Studium: OLAT-Abruf braucht dich', String(d.text || '').slice(0, 600));
  return { ok: true };
}

/* ---------- Ablage in Drive ---------- */
function fach_(text, sonst) {
  for (var i = 0; i < FAECHER.length; i++) if (FAECHER[i][0].test(text)) return FAECHER[i][1];
  return sauber_(sonst).slice(0, 60) || 'Sonstiges';
}
function sauber_(t) { return String(t || '').replace(/[\\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120); }
/* Ablage direkt im Studium-Ordner (ab 05.12.2026, Fabian: „es gibt keinen Eingang mehr“). Wohin, entscheidet der Dateiname:
   Aufgabenblätter → Fach/Abgaben/Abgabe N, Selbsteinschätzungsbögen → Fach/Abgaben/Selbsteinschätzungsbogen N, Übungsblätter und
   Lösungsskizzen → Fach/Übungen, Tutorien → Fach/Tutorien, Hinweise und Korrekturen → Claude/Abgabe-Hinweise/Fach, andere Dateitypen
   (Zip, Video, Word …) → Claude/Material/Fach, Literatur (Jahreszahl im Namen) → Claude/Literatur/Fach, übrige PDFs und Folien →
   Fach/Vorlesungen. Fächer ohne Fachordner (z. B. Tutorien) → Claude/Material/<Fach>. Gleich große Datei gleichen Namens: nichts doppelt.
   Vorlesungen benennt Claude später nach Fabians Muster um („01. Vorlesung – Thema“).
   Ab 5.67 (Fabian, 07.12.2026: „jede Vorlesung und jede Übung in einem eigenen Ordner“): Mit erkennbarer Nummer kommen Folien nach
   Fach/Vorlesungen/Vorlesung NN, Übungsblätter und Lösungen nach Fach/Übungen/Übung NN, Tutorien nach Fach/Tutorien/Tutorium NN. */
function nummer_(n, wort) {
  var m = /^(\d{1,2})(?!\d)[.\s_–-]/.exec(n) || new RegExp('(?:^|[^a-zäöü])(?:' + wort + ')\\s?_?(\\d{1,2})(?!\\d)', 'i').exec(n);
  var z = m ? Number(m[1]) : 0;
  return z > 0 ? (z < 10 ? '0' : '') + z : '';
}
function mitNummer_(fach, art, einzeln, nr) { return nr ? [fach, art, einzeln + ' ' + nr] : [fach, art]; }
var FACHORDNER = FAECHER.map(function (x) { return x[1]; }).filter(function (f) { return f !== 'Tutorien'; });
function zielPfad_(fach, name) {
  var n = String(name || ''), m;
  if (FACHORDNER.indexOf(fach) < 0) return ['Claude', 'Material', fach];
  if (/^Fabian_Chudzik/i.test(n) && (m = /aufgabe\s*(\d{1,2})(?!\d)/i.exec(n))) return [fach, 'Abgaben', 'Abgabe ' + Number(m[1])];
  if ((m = /selbsteinsch\D{0,40}?(\d{1,2})(?!\d)/i.exec(n))) return [fach, 'Abgaben', 'Selbsteinschätzungsbogen ' + Number(m[1])];
  if (/(ü|ue)bung|l(ö|oe)sung|selbstkontroll/i.test(n)) return mitNummer_(fach, 'Übungen', 'Übung', nummer_(n, '(?:ü|ue)b(?:ung)?|l(?:ö|oe)sung'));
  if ((m = /(?:^|[^a-zäöü])(?:abgabe)?aufgabe\s*(\d{1,2})(?!\d)/i.exec(n))) return [fach, 'Abgaben', 'Abgabe ' + Number(m[1])];
  if (/(^|[^a-zäöü])tut(orium|orien)?([^a-zäöü]|$)/i.test(n)) return mitNummer_(fach, 'Tutorien', 'Tutorium', nummer_(n, 'tut(?:orium)?'));
  if (/hinweis|checkliste|zitier|\bapa\b|fehlerquelle|korrektur|zwischenstand|bewertung|deckblatt|manual|leitfaden|sitzungsplan/i.test(n)) return ['Claude', 'Abgabe-Hinweise', fach];
  if (!/\.(pdf|pptx?)$/i.test(n)) return ['Claude', 'Material', fach];
  if (/\b(19|20)\d\d\b/.test(n) && !/vorlesung|sitzung|folien|wise|sose|\bv\s?\d|ev\s?\d/i.test(n)) return ['Claude', 'Literatur', fach];
  return mitNummer_(fach, 'Vorlesungen', 'Vorlesung', nummer_(n, 'e?v|vl|vorlesung|sitzung'));
}
function zielOrdner_(teile) {
  var f = DriveApp.getFolderById(STUDIUM);
  teile.forEach(function (t) { t = sauber_(t); if (!t) return; var it = f.getFoldersByName(t); if (it.hasNext()) f = it.next(); else { f = f.createFolder(t); try { CacheService.getScriptCache().remove('studium-ordner-3'); } catch (e) { /* Suche kennt ihn nach sechs Stunden */ } } });
  return f;
}
// Für „Mein Tag“: zuletzt abgelegte Dateien (höchstens 15)
function neuGemerkt_(datei, fach) {
  try {
    var sp = PropertiesService.getScriptProperties(), liste = json_(sp.getProperty('NEU_ABGELEGT'), []);
    liste.unshift({ name: datei.getName(), fach: fach, zeit: new Date().toISOString(), url: datei.getUrl() });
    sp.setProperty('NEU_ABGELEGT', JSON.stringify(liste.slice(0, 15)));
  } catch (e) { /* nur Anzeige */ }
}
function ablegen_(fach, ordner, name, blob) {
  var f = zielOrdner_(zielPfad_(fach, name));
  var n = sauber_(name) || 'Datei', punkt = n.lastIndexOf('.'), basis = punkt > 0 ? n.slice(0, punkt) : n, endung = punkt > 0 ? n.slice(punkt) : '', i = 2;
  var vorh = f.getFilesByName(n); // gleiche Datei liegt schon da (gleicher Name, gleiche Größe): nicht als „Name (2)“ doppelt ablegen
  if (vorh.hasNext()) { try { var v = vorh.next(); if (v.getSize() === blob.getBytes().length) return v; } catch (e) { /* wie bisher weiter */ } }
  while (f.getFilesByName(n).hasNext()) n = basis + ' (' + (i++) + ')' + endung;
  var neu = f.createFile(blob.setName(n));
  neuGemerkt_(neu, fach);
  return neu;
}

/* ---------- Moodle-Zugang frisch halten (ab 5.39) ----------
   Bis 05.12.2026 fragte der Studium-Helfer in Chrome bei jedem Lauf „moodle-stand“, jetzt erneuert der OLAT-Abruf auf GitHub den Zugang. Ist das Token abgelaufen
   und Fabian in Chrome bei Moodle angemeldet, holt der Helfer über die offizielle App-Anmeldung (launch.php, wie die Moodle-App)
   ein neues und schickt die App-Adresse (moodlemobile://token=…) als „moodle-zugang“. Ohne gemeinsames Geheimnis: Angenommen
   wird nur ein Token, das Moodle bestätigt und das zu Fabians Moodle-Konto gehört. Antworten nennen weder Konto noch Namen.
   POST {was: "moodle-stand"}              -> {ok, gueltig: true | false | null (Moodle gerade nicht erreichbar)}
   POST {was: "moodle-zugang", wert: "…"}  -> {ok} oder {ok: false, fehler: "eingabe" | "abgelehnt" | "moodle" | "zu-oft"} */
var MOODLE_KONTO = 88583; // Fabians Nutzernummer in Moodle-GU (nicht geheim, steht in jeder Moodle-Seite)
function moodleKonto_(t) {
  try { return Number(moodle_(t, 'core_webservice_get_site_info').userid) === MOODLE_KONTO; }
  catch (e) { return /^(Zugang abgelaufen|core_webservice_get_site_info:)/.test(String(e && e.message)) ? false : null; }
}
function moodleZugang_(d) {
  var c = CacheService.getScriptCache(), n = Number(c.get('moodle-zugang-n') || 0);
  if (n >= 40) return { ok: false, fehler: 'zu-oft' };
  c.put('moodle-zugang-n', String(n + 1), 3600);
  var p = PropertiesService.getUserProperties(), alt = p.getProperty('MOODLE_TOKEN');
  if (d.was === 'moodle-stand') return { ok: true, gueltig: alt ? moodleKonto_(alt) : false };
  var t = tokenAus_(d.wert);
  if (!t) return { ok: false, fehler: 'eingabe' };
  if (t !== alt) {
    var k = moodleKonto_(t);
    if (k !== true) return { ok: false, fehler: k === null ? 'moodle' : 'abgelehnt' };
    p.setProperty('MOODLE_TOKEN', t);
    p.setProperty('MOODLE_NEU', new Date().toISOString());
    c.remove('abgaben-moodle');
  }
  return { ok: true };
}

/* ---------- Tabelle ---------- */
function tabelle_() {
  var id = PropertiesService.getUserProperties().getProperty('TABELLE');
  try { return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActive(); } catch (e) { return SpreadsheetApp.getActive(); }
}
function blatt_() {
  var t = tabelle_(), b = t.getSheetByName('Dateien');
  if (!b) {
    b = t.insertSheet('Dateien');
    b.getRange(1, 1, 1, 8).setValues([['Abgerufen', 'Quelle', 'Fach', 'Datei', 'Geändert', 'Stand', 'Link', 'Schlüssel']]).setFontWeight('bold');
    b.setFrozenRows(1); b.hideColumns(8);
    var leer = t.getSheetByName('Tabellenblatt1') || t.getSheetByName('Sheet1');
    if (leer && leer.getLastRow() === 0 && t.getSheets().length > 1) t.deleteSheet(leer);
  }
  return b;
}
function bekannt_(b) {
  var n = b.getLastRow() - 1, aus = {};
  if (n > 0) b.getRange(2, 8, n, 1).getValues().forEach(function (z) { if (z[0]) aus[z[0]] = true; });
  return aus;
}
function zeile_(d, stand, link) {
  return [new Date(), d.quelle, d.fach, d.name, d.geaendert ? new Date(d.geaendert) : '', stand, link, d.schluessel];
}
function mail_(betreff, text) { MailApp.sendEmail(Session.getEffectiveUser().getEmail(), betreff, text); }

/* ---------- Einrichten ---------- */
function zugaenge() {
  var html = HtmlService.createHtmlOutput(DIALOG_).setWidth(460).setHeight(300);
  SpreadsheetApp.getUi().showModalDialog(html, 'Zugänge eintragen');
}
function zugaengeStand() {
  var p = PropertiesService.getUserProperties();
  return { moodle: !!p.getProperty('MOODLE_TOKEN'), stand: p.getProperty('STAND') || '' };
}
function speichern(d) {
  var p = PropertiesService.getUserProperties(), aus = [];
  p.setProperty('TABELLE', SpreadsheetApp.getActive().getId());
  if (d.moodle) {
    var t = tokenAus_(d.moodle);
    if (!t) return 'Moodle: Den eingefügten Wert erkenne ich nicht. Er beginnt mit moodlemobile://token=';
    var info = moodle_(t, 'core_webservice_get_site_info');
    p.setProperty('MOODLE_TOKEN', t);
    aus.push('Moodle verbunden (' + info.fullname + ').');
  }
  return aus.join('\n') || 'Nichts eingetragen.';
}
function tokenAus_(wert) {
  wert = String(wert || '').trim();
  var m = /token=([A-Za-z0-9+\/=_%-]+)/.exec(wert);
  if (m) {
    try {
      var teile = Utilities.newBlob(Utilities.base64Decode(decodeURIComponent(m[1]).replace(/-/g, '+').replace(/_/g, '/'))).getDataAsString().split(':::');
      return /^[0-9a-f]{32}$/i.test(teile[1] || '') ? teile[1] : null;
    } catch (e) { return null; }
  }
  return /^[0-9a-f]{32}$/i.test(wert) ? wert : null;
}
// Falls Zugänge in Zellen der Tabelle eingefügt wurden: in die Benutzer-Eigenschaften übernehmen, testen, Zellen leeren.
// Gibt nur Meldungen zurück, nie die Werte selbst.
function zugaengeAusTabelle() {
  var t = SpreadsheetApp.getActive(), p = PropertiesService.getUserProperties(), aus = [];
  p.setProperty('TABELLE', t.getId());
  t.getSheets().forEach(function (b) {
    if (b.getName() === 'Dateien' || b.getLastRow() === 0) return;
    var werte = b.getDataRange().getValues();
    for (var r = 0; r < werte.length; r++) for (var c = 0; c < werte[r].length; c++) {
      var v = String(werte[r][c] === null ? '' : werte[r][c]).trim();
      if (!v) continue;
      if (/token=/.test(v)) {
        var tok = tokenAus_(v);
        if (!tok) { aus.push('Moodle: Wert nicht erkannt.'); continue; }
        var info = moodle_(tok, 'core_webservice_get_site_info');
        p.setProperty('MOODLE_TOKEN', tok); b.getRange(r + 1, c + 1).clearContent();
        aus.push('Moodle verbunden (' + info.fullname + ').');
      } else if (/\/admin\/tool\/mobile\/launch\.php/.test(v)) {
        b.getRange(r + 1, c + 1).clearContent();
      }
    }
  });
  Logger.log(aus.join(' ') || 'Keine Zugänge in der Tabelle gefunden.');
  return aus.join('\n');
}
// Probe für die Web-App: zählt die Folien, die GitHub sehen würde (ohne Schlüssel, nur im Editor).
function lernpfadProbe() {
  var l = folienListe_(), je = {};
  l.forEach(function (x) { je[x.ort] = (je[x.ort] || 0) + 1; });
  Logger.log(l.length + ' PDFs · ' + JSON.stringify(je) + ' · BigInt: ' + typeof BigInt);
}
function automatikAn() {
  automatikAus_();
  PropertiesService.getUserProperties().setProperty('TABELLE', SpreadsheetApp.getActive().getId());
  ScriptApp.newTrigger('abrufen').timeBased().everyHours(3).create();
  SpreadsheetApp.getUi().alert('Automatik an: alle 3 Stunden. Neue Dateien landen direkt in den Fachordnern in Google Drive › Studium, du bekommst dazu eine Mail.');
}
function automatikAus() { automatikAus_(); SpreadsheetApp.getUi().alert('Automatik aus.'); }
function automatikAus_() { ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'abrufen') ScriptApp.deleteTrigger(t); }); }

/* ---------- Claude-Ablage (ab 08.12.2026): Dateien in Drive › Mein Computer › Claude lesen und ändern, auch wenn der PC aus ist ----------
   Nur über tag_ (Firebase-Ausweis mit Fabians bestätigter E-Mail: Fabian selbst oder seine KI-Zentrale mit seinem Ausweis).
   Nur unterhalb von CLAUDE (am PC Dokumente\Claude), keine Sprünge nach oben. Drive für Desktop bringt Änderungen auf den PC, sobald er
   online ist; Drive hebt die alten Fassungen auf (Versionsverlauf). Pfade mit / oder \, z. B. „Gedächtnis/Projektgedächtnis/x.md“.
   {was: "claude-liste", pfad}   -> {ok, pfad, eintraege: [{name, ordner, groesse, geaendert}]}
   {was: "claude-lesen", pfad}   -> {ok, name, geaendert, text} (Textdateien, Zeilenenden als \n) | {ok, name, geaendert, absaetze: […]} (docx)
   {was: "claude-schreiben", pfad, stand?, neu?, text | ersetzen: [{alt, neu}] | absaetze: [{op, …}]} -> {ok, name, geaendert}
     stand: geaendert aus claude-lesen; passt es nicht mehr, wird nichts geschrieben (fehler „geaendert“).
     neu: true legt eine fehlende Textdatei an (der Ordner muss es geben).
     absaetze (docx, Nummern ab 1 wie bei claude-lesen, jeweils nach den vorigen Schritten gezählt):
       {op: "text", nr, text} · {op: "weg", nr} · {op: "verschieben", nr, nach} (nach 0 = an den Anfang) · {op: "neu", nach, text, wie?} (Format wie Absatz wie, sonst wie nach)
   {was: "claude-ersetzen", pfad, stand | neu: true, daten (Base64)} -> {ok, name, geaendert, neu?} (ab 26.12.2026): eine ganze Datei (PDF, Bild, Word …)
     austauschen oder neu anlegen. Die bisherige Fassung wird vorher dauerhaft im Versionsverlauf behalten; klappt das nicht, wird nichts geschrieben. */
var CLAUDE = '1YCjUjouvj7rYeveWrVk1Wv445nTGIBP8';
var CLAUDE_TEXT = /\.(md|txt|json|csv|tsv|gs|js|mjs|html|css|ya?ml|xml|log|ini)$/i, CLAUDE_DOCX = /\.docx$/i;
var DOCX_TYP = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
var CLAUDE_TYPEN = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', docx: DOCX_TYP,
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  zip: 'application/zip', mp4: 'video/mp4', mp3: 'audio/mpeg', md: 'text/markdown', txt: 'text/plain', csv: 'text/csv', html: 'text/html', json: 'application/json' };
function claude_(d) {
  try {
    if (d.was === 'claude-ordnen') return claudeOrdnen_(d); // ab 18.12.2026, Funktion in Ordnen.gs
    var teile = claudeTeile_(d.pfad);
    if (d.was === 'claude-liste') {
      var o = claudeOrdner_(teile), aus = [], it = o.getFolders();
      while (it.hasNext() && aus.length < 300) { var u = it.next(); if (!u.isTrashed()) aus.push({ name: u.getName(), ordner: true, geaendert: u.getLastUpdated().toISOString() }); }
      it = o.getFiles();
      while (it.hasNext() && aus.length < 300) { var x = it.next(); if (!x.isTrashed()) aus.push({ name: x.getName(), ordner: false, groesse: x.getSize(), geaendert: x.getLastUpdated().toISOString() }); }
      aus.sort(function (a, b) { return a.ordner !== b.ordner ? (a.ordner ? -1 : 1) : a.name.localeCompare(b.name); });
      return { ok: true, pfad: teile.join('/'), eintraege: aus };
    }
    if (!teile.length) return { ok: false, fehler: 'pfad fehlt' };
    var ordner = claudeOrdner_(teile.slice(0, -1)), name = teile[teile.length - 1], f = claudeKind_(ordner, name, true);
    if (d.was === 'claude-lesen') {
      if (!f) return { ok: false, fehler: 'datei fehlt: ' + teile.join('/') };
      var kopf = { ok: true, name: f.getName(), geaendert: f.getLastUpdated().toISOString(), groesse: f.getSize() };
      if (CLAUDE_TEXT.test(name)) { kopf.text = claudeText_(f.getBlob()).text; return kopf; }
      if (CLAUDE_DOCX.test(name)) { kopf.absaetze = docxAbsaetze_(docxXml_(f.getBlob()).xml).map(function (p) { return p.text; }); return kopf; }
      if (f.getSize() > 5 * 1024 * 1024) return { ok: false, fehler: 'zu gross' };
      kopf.daten = Utilities.base64Encode(f.getBlob().getBytes()); return kopf;
    }
    if (d.was === 'claude-ersetzen') return claudeErsetzen_(d, ordner, f, name, teile);
    if (d.was !== 'claude-schreiben') return { ok: false, fehler: 'was' };
    if (!f) {
      if (!d.neu || typeof d.text !== 'string' || !CLAUDE_TEXT.test(name)) return { ok: false, fehler: 'datei fehlt: ' + teile.join('/') };
      f = ordner.createFile(Utilities.newBlob(d.text, 'text/plain', name));
      return { ok: true, name: f.getName(), geaendert: f.getLastUpdated().toISOString(), neu: true };
    }
    if (d.stand && f.getLastUpdated().toISOString() !== String(d.stand)) return { ok: false, fehler: 'geaendert', geaendert: f.getLastUpdated().toISOString() };
    var blob;
    if (CLAUDE_TEXT.test(name)) {
      var alt = claudeText_(f.getBlob()), neuText = typeof d.text === 'string' ? d.text.replace(/\r\n/g, '\n') : textErsetzen_(alt.text, d.ersetzen);
      if (alt.crlf) neuText = neuText.replace(/\n/g, '\r\n');
      blob = Utilities.newBlob((alt.bom ? '\uFEFF' : '') + neuText, f.getMimeType() || 'text/plain', name);
    } else if (CLAUDE_DOCX.test(name)) {
      var doc = docxXml_(f.getBlob());
      if (!Array.isArray(d.absaetze) || !d.absaetze.length) return { ok: false, fehler: 'absaetze fehlt' };
      doc.teile[doc.i] = Utilities.newBlob(docxAendern_(doc.xml, d.absaetze), 'application/xml', 'word/document.xml');
      blob = Utilities.zip(doc.teile, name).setContentType(DOCX_TYP);
    } else return { ok: false, fehler: 'nur Text- und Word-Dateien' };
    ersetzen_(f.getId(), blob);
    f = DriveApp.getFileById(f.getId());
    return { ok: true, name: f.getName(), geaendert: f.getLastUpdated().toISOString() };
  } catch (e) { return { ok: false, fehler: String((e && e.message) || e).slice(0, 200) }; }
}
function claudeErsetzen_(d, ordner, f, name, teile) {
  var daten = String(d.daten || '');
  if (!daten || daten.length > 8 * 1024 * 1024) return { ok: false, fehler: daten ? 'zu gross' : 'daten fehlt' };
  if (d.neu === true) {
    if (f) return { ok: false, fehler: 'gibt es schon: ' + teile.join('/') };
    var n = ordner.createFile(Utilities.newBlob(Utilities.base64Decode(daten), CLAUDE_TYPEN[name.split('.').pop().toLowerCase()] || 'application/octet-stream', name));
    return { ok: true, name: n.getName(), geaendert: n.getLastUpdated().toISOString(), neu: true };
  }
  if (!f) return { ok: false, fehler: 'datei fehlt: ' + teile.join('/') };
  if (!d.stand) return { ok: false, fehler: 'stand fehlt' };
  if (f.getLastUpdated().toISOString() !== String(d.stand)) return { ok: false, fehler: 'geaendert', geaendert: f.getLastUpdated().toISOString() };
  var typ = f.getMimeType();
  if (/^application\/vnd\.google-apps/.test(typ)) return { ok: false, fehler: 'Google-Dokumente gehen so nicht' };
  claudeFassungBehalten_(f.getId());
  ersetzen_(f.getId(), Utilities.newBlob(Utilities.base64Decode(daten), typ, name));
  f = DriveApp.getFileById(f.getId());
  return { ok: true, name: f.getName(), geaendert: f.getLastUpdated().toISOString() };
}
// Drive räumt alte Fassungen binärer Dateien nach 30 Tagen weg. keepForever hält die jetzige Fassung fest, bevor sie ersetzt wird.
function claudeFassungBehalten_(id) {
  var basis = 'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(id), kopf = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() };
  var r = UrlFetchApp.fetch(basis + '?fields=headRevisionId', { headers: kopf, muteHttpExceptions: true });
  var rev = r.getResponseCode() === 200 && JSON.parse(r.getContentText()).headRevisionId;
  if (rev) r = UrlFetchApp.fetch(basis + '/revisions/' + encodeURIComponent(rev), { method: 'patch', contentType: 'application/json', payload: '{"keepForever":true}', headers: kopf, muteHttpExceptions: true });
  if (!rev || r.getResponseCode() !== 200) throw new Error('alte Fassung nicht gesichert (Drive ' + r.getResponseCode() + '), nichts geschrieben');
}
function claudeTeile_(pfad) {
  var t = String(pfad || '').replace(/\\/g, '/').split('/').map(function (x) { return x.trim(); }).filter(Boolean);
  if (t.some(function (x) { return x === '.' || x === '..'; })) throw new Error('pfad ungültig');
  return t;
}
function claudeKind_(ordner, name, datei) {
  var it = datei ? ordner.getFilesByName(name) : ordner.getFoldersByName(name), treffer = [];
  while (it.hasNext()) { var x = it.next(); if (!x.isTrashed()) treffer.push(x); }
  if (treffer.length > 1) throw new Error('mehrdeutig, ' + treffer.length + '× ' + name);
  return treffer[0] || null;
}
function claudeOrdner_(teile) {
  var o = DriveApp.getFolderById(CLAUDE);
  for (var i = 0; i < teile.length; i++) { o = claudeKind_(o, teile[i], false); if (!o) throw new Error('ordner fehlt: ' + teile.slice(0, i + 1).join('/')); }
  return o;
}
function claudeText_(blob) {
  var t = blob.getDataAsString('UTF-8'), bom = t.charAt(0) === '\uFEFF';
  if (bom) t = t.slice(1);
  return { text: t.replace(/\r\n/g, '\n'), crlf: /\r\n/.test(t), bom: bom };
}
// Jedes alt muss genau einmal vorkommen, sonst wird nichts geändert (wie repo_aendern).
function textErsetzen_(text, liste) {
  if (!Array.isArray(liste) || !liste.length) throw new Error('text oder ersetzen fehlt');
  liste.forEach(function (e, i) {
    var alt = String((e && e.alt) || '').replace(/\r\n/g, '\n'), neu = String((e && e.neu) == null ? '' : e.neu).replace(/\r\n/g, '\n'), erst = alt ? text.indexOf(alt) : -1;
    if (erst < 0) throw new Error('Ersetzung ' + (i + 1) + ': alt kommt nicht vor');
    if (text.indexOf(alt, erst + 1) >= 0) throw new Error('Ersetzung ' + (i + 1) + ': alt kommt mehrmals vor');
    text = text.slice(0, erst) + neu + text.slice(erst + alt.length);
  });
  return text;
}
function docxXml_(blob) {
  var teile = Utilities.unzip(blob.setContentType('application/zip'));
  for (var i = 0; i < teile.length; i++) if (teile[i].getName() === 'word/document.xml') return { teile: teile, i: i, xml: teile[i].getDataAsString('UTF-8') };
  throw new Error('kein word/document.xml');
}
/* --- Word-Absätze als reiner Text (ohne Google-Dienste, damit testbar: tests/abruf_test.mjs) --- */
var DOCX_P = /<w:p\b[^>]*\/>|<w:p\b[^>]*>[\s\S]*?<\/w:p>/g;
function xmlText_(s) { return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&'); }
function xmlEsc_(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function docxAbsaetze_(xml) {
  var aus = [], m; DOCX_P.lastIndex = 0;
  while ((m = DOCX_P.exec(xml))) {
    var p = m[0], t = '', r = /<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:tab\/>|<w:br\/>/g, x;
    while ((x = r.exec(p))) t += x[0] === '<w:tab/>' ? '\t' : x[0] === '<w:br/>' ? '\n' : xmlText_(x[1]);
    aus.push({ xml: p, start: m.index, ende: m.index + p.length, text: t });
  }
  return aus;
}
// Neuer Absatz mit dem Format (Absatz- und erste Zeichenformatierung) von vorlage
function docxAbsatz_(vorlage, text) {
  var auf = (/^<w:p\b[^>]*?(?=\/?>)/.exec(vorlage) || ['<w:p'])[0], ppr = (/<w:pPr>[\s\S]*?<\/w:pPr>/.exec(vorlage) || [''])[0], rpr = (/<w:r\b[^>]*>\s*(<w:rPr>[\s\S]*?<\/w:rPr>)/.exec(vorlage) || ['', ''])[1];
  return auf + '>' + ppr + (text ? '<w:r>' + rpr + '<w:t xml:space="preserve">' + xmlEsc_(text) + '</w:t></w:r>' : '') + '</w:p>';
}
function docxAendern_(xml, ops) {
  if (/w:txbxContent/.test(xml)) throw new Error('Dokument mit Textfeldern wird nicht geändert');
  var ps = docxAbsaetze_(xml);
  if (!ps.length) throw new Error('keine Absätze');
  var liste = ps.map(function (p, i) { return { xml: p.xml, slot: i }; });
  var hol = function (nr, wer) { var n = Number(nr); if (!(n >= 1 && n <= liste.length && n % 1 === 0)) throw new Error(wer + ': Absatz ' + nr + ' gibt es nicht (1 bis ' + liste.length + ')'); return n - 1; };
  var einfuegen = function (nach, eintrag, wer) {
    var n = Number(nach);
    if (n === 0) { eintrag.slot = liste[0].slot; eintrag.vorn = true; liste.unshift(eintrag); return; }
    var j = hol(n, wer); eintrag.slot = liste[j].slot; eintrag.vorn = false; liste.splice(j + 1, 0, eintrag);
  };
  ops.forEach(function (o, k) {
    var wer = 'Schritt ' + (k + 1) + ' (' + (o && o.op) + ')';
    if (o.op === 'text') { var i = hol(o.nr, wer); liste[i].xml = docxAbsatz_(liste[i].xml, String(o.text == null ? '' : o.text)); }
    else if (o.op === 'weg') { liste.splice(hol(o.nr, wer), 1); if (!liste.length) throw new Error(wer + ': das Dokument wäre leer'); }
    else if (o.op === 'verschieben') {
      var von = hol(o.nr, wer), nach = Number(o.nach); if (nach !== 0) hol(nach, wer);
      if (nach === von + 1) return; // steht schon dort
      var e = liste.splice(von, 1)[0]; einfuegen(nach > von ? nach - 1 : nach, e, wer);
    } else if (o.op === 'neu') {
      var nachN = Number(o.nach), wie = o.wie != null ? liste[hol(o.wie, wer)] : nachN === 0 ? liste[0] : liste[hol(nachN, wer)];
      einfuegen(nachN, { xml: docxAbsatz_(wie.xml, String(o.text == null ? '' : o.text)) }, wer);
    } else throw new Error(wer + ': unbekannt');
  });
  var aus = xml.slice(0, ps[0].start);
  for (var s = 0; s < ps.length; s++) {
    aus += liste.filter(function (x) { return x.slot === s; }).map(function (x) { return x.xml; }).join('');
    aus += xml.slice(ps[s].ende, s + 1 < ps.length ? ps[s + 1].start : xml.length);
  }
  return aus;
}

var DIALOG_ = '<style>body{font:14px Arial,sans-serif;margin:0 4px}label{display:block;margin:12px 0 4px;font-weight:bold}input{width:100%;box-sizing:border-box;padding:7px}'
  + 'p{margin:4px 0;color:#555;font-size:12px}button{margin-top:16px;padding:8px 16px;background:#1a73e8;color:#fff;border:0;border-radius:4px;cursor:pointer}#aus{white-space:pre-wrap;margin-top:12px}</style>'
  + '<label>Moodle</label><input id="m" type="password" autocomplete="off" placeholder="moodlemobile://token=…"><p id="ms">Wert aus den Entwicklertools (Anleitung im Chat).</p>'
  + '<p>OLAT holt der Studium-Helfer in Chrome, dafür braucht es hier nichts.</p>'
  + '<button id="b" onclick="los()">Speichern und testen</button><div id="aus"></div>'
  + '<script>google.script.run.withSuccessHandler(function(s){if(s.moodle)document.getElementById("ms").textContent="Moodle ist verbunden. Nur für einen neuen Zugang ausfüllen.";}).zugaengeStand();'
  + 'function los(){var b=document.getElementById("b"),a=document.getElementById("aus");b.disabled=true;a.textContent="Prüfe …";'
  + 'google.script.run.withSuccessHandler(function(t){a.textContent=t;b.disabled=false;document.getElementById("m").value="";})'
  + '.withFailureHandler(function(e){a.textContent="Fehler: "+e.message;b.disabled=false;})'
  + '.speichern({moodle:document.getElementById("m").value});}</script>';
