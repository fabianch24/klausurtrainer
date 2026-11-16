// Studium-Abruf · holt neue Dateien aus Moodle nach Google Drive › Studium › Eingang.
// Google Drive für Desktop bringt sie von dort automatisch in den Ordner „Studium“ auf dem PC.
// OLAT holt der Studium-Helfer in Chrome (werkzeug/olat-helfer): Der WebDAV-Zugang der Uni liefert von außen nur leere Antworten.
// Läuft nur in Fabians Google-Konto (Tabelle „Studium-Abruf“, Menü „Studium-Abruf“). Quelle: werkzeug/abruf/Code.gs im Repository.
// Nur lesend: Moodle über die offizielle Schnittstelle der Moodle-App. Es wird nichts eingereicht oder geändert.
// Zugänge stehen nur in den Eigenschaften dieses Skripts (nicht in der Tabelle, nicht im Code).
// Lernpfad: Die Web-App dieses Skripts (doPost) nennt GitHub die Vorlesungsfolien in den Fachordnern und gibt sie heraus.
// Zugang ohne gemeinsames Geheimnis: nur mit dem signierten Ausweis (OIDC-Token) des Lernpfad-Workflows aus Fabians Repository.
var MOODLE = 'https://moodle.studiumdigitale.uni-frankfurt.de/moodle';
var EINGANG = '1aBnjKLFWl9Cv3356DYVYoOZ3DgcmSMiX'; // Drive › Computer › Studium › Eingang
var STUDIUM = '18Tmak6SnDW8V2nMTaXrZh9vlHxgw9gyV'; // Drive › Computer › Studium
var LERNPFAD_FAECHER = ['BW-A Sb1', 'BW-A Sb2', 'FD1 Literaturdidaktik', 'FW1 Sprachwissenschaft']; // Fachordner mit Einheiten in der App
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
}

function lauf_() {
  var t0 = Date.now(), p = PropertiesService.getUserProperties(), blatt = blatt_(), bekannt = bekannt_(blatt);
  var alt = Date.now() - NEU_TAGE * 864e5, neu = [], zeilen = [], meldungen = [], dateien = [], start = {};
  var schreiben = function () { if (zeilen.length) { blatt.getRange(blatt.getLastRow() + 1, 1, zeilen.length, zeilen[0].length).setValues(zeilen); zeilen = []; } };
  if (p.getProperty('MOODLE_TOKEN')) { try { dateien = dateien.concat(moodleDateien_(p.getProperty('MOODLE_TOKEN'))); } catch (e) { meldungen.push('Moodle: ' + e.message); } }
  else meldungen.push('Moodle: noch nicht verbunden');
  // OLAT läuft über den Studium-Helfer in Chrome. Ein früher hier gespeichertes WebDAV-Passwort wird nicht mehr gebraucht.
  ['OLAT_USER', 'OLAT_PASS', 'START_OLAT'].forEach(function (k) { if (p.getProperty(k)) p.deleteProperty(k); });
  // 1. Durchgang: Bekanntes überspringen. Beim ersten Lauf je Quelle gilt alles Ältere als schon vorhanden
  // (liegt meist längst einsortiert im Studium-Ordner). Erst danach wird geladen, damit der Start vollständig ist.
  var offen = [];
  for (var i = 0; i < dateien.length; i++) {
    var d = dateien[i];
    if (bekannt[d.schluessel]) continue;
    bekannt[d.schluessel] = true;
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
      var datei = ablegen_(d2.fach, d2.ordner, d2.name, d2.laden());
      zeilen.push(zeile_(d2, 'neu im Eingang', datei.getUrl()));
      neu.push(d2);
      if (zeilen.length >= 10) schreiben();
    } catch (e) { meldungen.push(d2.name + ': ' + e.message); }
  }
  schreiben();
  var stand = Utilities.formatDate(new Date(), 'Europe/Berlin', 'dd.MM.yyyy HH:mm') + ' · ' + neu.length + ' neu · ' + dateien.length + ' Dateien gesehen' + (meldungen.length ? ' · ' + meldungen.join(' | ') : '');
  p.setProperty('STAND', stand);
  try { SpreadsheetApp.getActive().toast(stand, 'Studium-Abruf', 8); } catch (e) {}
  if (neu.length) mail_('Studium: ' + neu.length + (neu.length === 1 ? ' neue Datei' : ' neue Dateien') + ' im Eingang',
    neu.map(function (x) { return '• ' + x.fach + ': ' + x.name + ' (' + x.quelle + ')'; }).join('\n') + '\n\nLiegt in Google Drive › Studium › Eingang und kommt beim nächsten Start von Google Drive für Desktop auf den PC.');
  var ernst = meldungen.filter(function (m) { return /abgelaufen|abgelehnt|Fehler|HTTP/.test(m); });
  var heute = Utilities.formatDate(new Date(), 'Europe/Berlin', 'yyyy-MM-dd');
  if (ernst.length && p.getProperty('FEHLER_MAIL') !== heute) { p.setProperty('FEHLER_MAIL', heute); mail_('Studium-Abruf: bitte kurz prüfen', ernst.join('\n') + '\n\nTabelle „Studium-Abruf“ › Menü Studium-Abruf › Zugänge eintragen.'); }
  return stand;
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
   POST {token, was: "datei", id: "…"} -> {ok, name, daten (base64)}   nur PDFs aus den Fachordnern unten */
var GITHUB_REPO = 'fabianch24/klausurtrainer', GITHUB_AUD = 'studium-abruf';
var GITHUB_WORKFLOW = GITHUB_REPO + '/.github/workflows/vorlesungen.yml@refs/heads/main';
function doPost(e) {
  var aus;
  try {
    var d = JSON.parse((e && e.postData && e.postData.contents) || '{}'), ok = githubToken_(String(d.token || ''));
    if (ok !== true) aus = { ok: false, fehler: 'anmeldung', grund: ok };
    else if (d.was === 'liste') aus = { ok: true, dateien: folienListe_() };
    else if (d.was === 'datei') {
      var f = folienListe_().filter(function (x) { return x.id === d.id; })[0];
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
function githubSchluessel_(kid, neu) {
  var c = CacheService.getScriptCache(), roh = neu ? null : c.get('gh-jwks');
  if (!roh) { roh = UrlFetchApp.fetch('https://token.actions.githubusercontent.com/.well-known/jwks').getContentText(); c.put('gh-jwks', roh, 3600); }
  var keys = JSON.parse(roh).keys || [];
  for (var i = 0; i < keys.length; i++) if (keys[i].kid === kid && keys[i].kty === 'RSA') return keys[i];
  return null;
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
// PDFs in <Fach>/Vorlesungen, <Fach>/Tutorien und Eingang/<Fach> (mit Unterordnern), nur für Fächer mit Lernpfad.
function folienListe_() {
  var wurzel = DriveApp.getFolderById(STUDIUM), eingang = DriveApp.getFolderById(EINGANG), aus = [];
  var unter = function (o, name) { if (!o) return null; var it = o.getFoldersByName(name); return it.hasNext() ? it.next() : null; };
  var sammle = function (ordner, fach, ort, tiefe) {
    if (!ordner) return;
    var it = ordner.getFilesByType(MimeType.PDF);
    while (it.hasNext()) {
      var f = it.next();
      aus.push({ id: f.getId(), name: f.getName(), fach: fach, ort: ort, groesse: f.getSize(), erstellt: f.getDateCreated().getTime(), geaendert: f.getLastUpdated().getTime() });
    }
    if (tiefe > 0) { var u = ordner.getFolders(); while (u.hasNext()) { var o = u.next(); sammle(o, fach, ort + '/' + o.getName(), tiefe - 1); } }
  };
  LERNPFAD_FAECHER.forEach(function (fach) {
    var o = unter(wurzel, fach);
    sammle(unter(o, 'Vorlesungen'), fach, fach + '/Vorlesungen', 1);
    sammle(unter(o, 'Tutorien'), fach, fach + '/Tutorien', 1);
    sammle(unter(eingang, fach), fach, 'Eingang/' + fach, 2);
  });
  return aus;
}

/* ---------- Ablage in Drive ---------- */
function fach_(text, sonst) {
  for (var i = 0; i < FAECHER.length; i++) if (FAECHER[i][0].test(text)) return FAECHER[i][1];
  return sauber_(sonst).slice(0, 60) || 'Sonstiges';
}
function sauber_(t) { return String(t || '').replace(/[\\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120); }
function ablegen_(fach, ordner, name, blob) {
  var f = DriveApp.getFolderById(EINGANG);
  [fach].concat(ordner || []).forEach(function (t) { t = sauber_(t); if (!t) return; var it = f.getFoldersByName(t); f = it.hasNext() ? it.next() : f.createFolder(t); });
  var n = sauber_(name) || 'Datei', punkt = n.lastIndexOf('.'), basis = punkt > 0 ? n.slice(0, punkt) : n, endung = punkt > 0 ? n.slice(punkt) : '', i = 2;
  while (f.getFilesByName(n).hasNext()) n = basis + ' (' + (i++) + ')' + endung;
  return f.createFile(blob.setName(n));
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
  SpreadsheetApp.getUi().alert('Automatik an: alle 3 Stunden. Neue Dateien landen in Google Drive › Studium › Eingang, du bekommst dazu eine Mail.');
}
function automatikAus() { automatikAus_(); SpreadsheetApp.getUi().alert('Automatik aus.'); }
function automatikAus_() { ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'abrufen') ScriptApp.deleteTrigger(t); }); }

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
