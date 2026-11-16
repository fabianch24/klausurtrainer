// Studium-Abruf · holt neue Dateien aus Moodle und OLAT nach Google Drive › Studium › Eingang.
// Google Drive für Desktop bringt sie von dort automatisch in den Ordner „Studium“ auf dem PC.
// Läuft nur in Fabians Google-Konto (Tabelle „Studium-Abruf“, Menü „Studium-Abruf“). Quelle: werkzeug/abruf/Code.gs im Repository.
// Nur lesend: Moodle über die offizielle Schnittstelle der Moodle-App, OLAT über WebDAV. Es wird nichts eingereicht oder geändert.
// Zugänge stehen nur in den Benutzer-Eigenschaften dieses Skripts (nicht in der Tabelle, nicht im Code).
var MOODLE = 'https://moodle.studiumdigitale.uni-frankfurt.de/moodle';
var OLAT = 'https://olat-ce.server.uni-frankfurt.de/olat/webdav/';
var HELFER = 'https://prufungstrainer.netlify.app/.netlify/functions/ki'; // listet OLAT-Ordner (Apps Script kann kein PROPFIND)
var HELFER_TOR = 'GJz0f_cO_Q8k_fuIrqfLw7haimGKT-4b';
var EINGANG = '1aBnjKLFWl9Cv3356DYVYoOZ3DgcmSMiX'; // Drive › Computer › Studium › Eingang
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
  if (p.getProperty('OLAT_USER')) { try { dateien = dateien.concat(olatDateien_(p.getProperty('OLAT_USER'), p.getProperty('OLAT_PASS'))); } catch (e) { meldungen.push('OLAT: ' + e.message); } }
  else meldungen.push('OLAT: noch nicht verbunden');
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

/* ---------- OLAT (WebDAV, nur lesend) ---------- */
function olatListe_(user, pass) {
  var liste = [], offen = null, runden = 0;
  do {
    var r = UrlFetchApp.fetch(HELFER, { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      payload: JSON.stringify({ was: 'olat-liste', schluessel: HELFER_TOR, benutzer: user, passwort: pass, offen: offen }) });
    var j = JSON.parse(r.getContentText() || '{}');
    if (r.getResponseCode() === 401) throw new Error('Anmeldung abgelehnt, bitte WebDAV-Passwort prüfen');
    if (!j.ok) throw new Error('Fehler ' + (j.fehler || 'HTTP ' + r.getResponseCode()));
    liste = liste.concat(j.dateien || []);
    offen = j.offen && j.offen.length ? j.offen : null;
  } while (offen && ++runden < 8);
  return liste;
}
function olatDateien_(user, pass) {
  var auth = 'Basic ' + Utilities.base64Encode(user + ':' + pass, Utilities.Charset.UTF_8);
  return olatListe_(user, pass).filter(function (d) { return !auslassen_(d.pfad); }).map(function (d) {
    var teile = d.pfad.split('/').filter(String), kurs = teile.length > 2 ? teile[1] : (teile[0] || 'OLAT');
    return { quelle: 'OLAT', fach: fach_(d.pfad, kurs), ordner: teile.slice(2, -1).slice(-2), name: teile[teile.length - 1], groesse: d.groesse || 0,
      geaendert: Date.parse(d.geaendert) || 0, schluessel: 'O|' + d.pfad + '|' + d.geaendert, web: '',
      laden: function () {
        var r = UrlFetchApp.fetch(OLAT + d.href, { headers: { Authorization: auth }, muteHttpExceptions: true });
        if (r.getResponseCode() !== 200) throw new Error('HTTP ' + r.getResponseCode());
        return r.getBlob();
      } };
  });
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
  var html = HtmlService.createHtmlOutput(DIALOG_).setWidth(460).setHeight(470);
  SpreadsheetApp.getUi().showModalDialog(html, 'Zugänge eintragen');
}
function zugaengeStand() {
  var p = PropertiesService.getUserProperties();
  return { moodle: !!p.getProperty('MOODLE_TOKEN'), olat: p.getProperty('OLAT_USER') || '', stand: p.getProperty('STAND') || '' };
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
  if (d.olatUser && d.olatPass) {
    var n = olatListe_(d.olatUser.trim(), d.olatPass).length;
    p.setProperty('OLAT_USER', d.olatUser.trim()); p.setProperty('OLAT_PASS', d.olatPass);
    aus.push('OLAT verbunden (' + n + ' Dateien sichtbar).');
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
      } else if (/^s\d{7}$/i.test(v) && c + 1 < werte[r].length && String(werte[r][c + 1] === null ? '' : werte[r][c + 1]) !== '') {
        var pw = String(werte[r][c + 1]), n = olatListe_(v, pw).length;
        p.setProperty('OLAT_USER', v); p.setProperty('OLAT_PASS', pw); b.getRange(r + 1, c + 1, 1, 2).clearContent();
        aus.push('OLAT verbunden (' + n + ' Dateien sichtbar).');
      }
    }
  });
  Logger.log(aus.join(' ') || 'Keine Zugänge in der Tabelle gefunden.');
  return aus.join('\n');
}
// Zur Fehlersuche: zeigt, welche OLAT-Ordner die WebDAV-Schnittstelle liefert (nur Namen und Antwortcodes, keine Zugangsdaten).
function olatDiagnose() {
  var p = PropertiesService.getUserProperties();
  var r = UrlFetchApp.fetch(HELFER, { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify({ was: 'olat-liste', schluessel: HELFER_TOR, benutzer: p.getProperty('OLAT_USER'), passwort: p.getProperty('OLAT_PASS'), diagnose: true }) });
  var j = JSON.parse(r.getContentText() || '{}');
  Logger.log('HTTP ' + r.getResponseCode() + ' · Antwortcodes ' + JSON.stringify(j.stati || {}) + ' · Dateien ' + (j.dateien || []).length + ' · offen ' + (j.offen || []).length + ' · Hinweise ' + JSON.stringify(j.hinweise || []) + ' · Ordner: ' + (j.ordner || []).slice(0, 80).join(' | '));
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
  + '<label>OLAT: WebDAV-Benutzername</label><input id="u" autocomplete="off" placeholder="z. B. s1234567">'
  + '<label>OLAT: WebDAV-Passwort</label><input id="w" type="password" autocomplete="new-password"><p>Das eigene WebDAV-Passwort aus OLAT › Einstellungen › WebDAV-Zugang.</p>'
  + '<button id="b" onclick="los()">Speichern und testen</button><div id="aus"></div>'
  + '<script>google.script.run.withSuccessHandler(function(s){if(s.moodle)document.getElementById("ms").textContent="Moodle ist verbunden. Nur für einen neuen Zugang ausfüllen.";if(s.olat)document.getElementById("u").value=s.olat;}).zugaengeStand();'
  + 'function los(){var b=document.getElementById("b"),a=document.getElementById("aus");b.disabled=true;a.textContent="Prüfe …";'
  + 'google.script.run.withSuccessHandler(function(t){a.textContent=t;b.disabled=false;document.getElementById("m").value="";document.getElementById("w").value="";})'
  + '.withFailureHandler(function(e){a.textContent="Fehler: "+e.message;b.disabled=false;})'
  + '.speichern({moodle:document.getElementById("m").value,olatUser:document.getElementById("u").value,olatPass:document.getElementById("w").value});}</script>';
