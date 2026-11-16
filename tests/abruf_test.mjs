// Test der Web-App im Google-Skript (werkzeug/abruf/Code.gs): Anmeldung mit dem OIDC-Token von GitHub Actions.
// Läuft ohne Netz: Apps-Script-Dienste sind nachgestellt, das Token signiert ein Testschlüssel.
import { readFileSync } from "node:fs";
import crypto from "node:crypto";
import vm from "node:vm";
let fehler = 0, n = 0;
const ok = (b, t) => { n++; if (!b) { fehler++; console.log("FEHLER " + t); } };
const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "test-kid", alg: "RS256", use: "sig" };
const signed = (b) => Array.from(b, (x) => (x > 127 ? x - 256 : x)); // Apps Script liefert Java-Bytes (-128..127)
const b64u = (x) => Buffer.from(typeof x === "string" ? x : JSON.stringify(x)).toString("base64url");
const jetzt = Math.floor(Date.now() / 1000);
const GUT = { iss: "https://token.actions.githubusercontent.com", aud: "studium-abruf", repository: "fabianch24/klausurtrainer", ref: "refs/heads/main",
  workflow_ref: "fabianch24/klausurtrainer/.github/workflows/vorlesungen.yml@refs/heads/main", exp: jetzt + 300, iat: jetzt - 5 };
const token = (inhalt, kopf = { alg: "RS256", kid: "test-kid", typ: "JWT" }, schluessel = privateKey) => {
  const a = b64u(kopf) + "." + b64u(inhalt);
  return a + "." + crypto.sign("sha256", Buffer.from(a), schluessel).toString("base64url");
};
let abrufe = 0;
const ctx = {
  Utilities: {
    base64DecodeWebSafe: (s) => signed(Buffer.from(s.replace(/=+$/, ""), "base64url")),
    base64Encode: (b) => Buffer.from(b.map((x) => x & 255)).toString("base64"),
    computeDigest: (alg, s) => signed(crypto.createHash("sha256").update(s, "utf8").digest()),
    newBlob: (b) => ({ getDataAsString: () => Buffer.from(b.map((x) => x & 255)).toString("utf8") }),
    DigestAlgorithm: { SHA_256: "SHA_256" }, Charset: { UTF_8: "UTF_8" },
  },
  CacheService: { getScriptCache: () => { const m = ctx.__cache || (ctx.__cache = new Map()); return { get: (k) => m.get(k) || null, put: (k, v) => m.set(k, v) }; } },
  UrlFetchApp: { fetch: (url) => { abrufe++; return { getContentText: () => JSON.stringify({ keys: [jwk] }) }; } },
  ContentService: { createTextOutput: (t) => ({ setMimeType: () => t }), MimeType: { JSON: "json" } },
  DriveApp: {}, MimeType: { PDF: "application/pdf" }, PropertiesService: {}, SpreadsheetApp: {}, LockService: {}, Logger: { log() {} },
  BigInt, JSON, Date, Math, String, Array,
};
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL("../werkzeug/abruf/Code.gs", import.meta.url), "utf8"), ctx);
const pruefe = (t) => vm.runInContext("githubToken_(" + JSON.stringify(t) + ")", ctx);
ok(pruefe(token(GUT)) === true, "Echtes Token des Lernpfad-Workflows wird angenommen");
ok(abrufe === 1 && pruefe(token(GUT)) === true && abrufe === 1, "Schlüssel von GitHub werden zwischengespeichert");
const fremd = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
ok(pruefe(token(GUT, undefined, fremd)) === "signatur", "Fremd signiertes Token wird abgelehnt");
const t = token(GUT).split("."); t[1] = b64u({ ...GUT, repository: "angreifer/repo" });
ok(pruefe(t.join(".")) === "repo", "Verändertes Token (anderes Repository) wird abgelehnt");
const t2 = token(GUT).split("."); t2[1] = b64u({ ...GUT, exp: jetzt + 999 });
ok(pruefe(t2.join(".")) === "signatur", "Verändertes Token (gleiche Felder, andere Zeit) scheitert an der Signatur");
ok(pruefe(token({ ...GUT, workflow_ref: "fabianch24/klausurtrainer/.github/workflows/ki-agent.yml@refs/heads/main" })) === "workflow", "Anderer Workflow (KI-Agent) wird abgelehnt");
ok(pruefe(token({ ...GUT, ref: "refs/heads/ki/auftrag-3" })) === "repo", "Anderer Zweig wird abgelehnt");
ok(pruefe(token({ ...GUT, aud: "etwas-anderes" })) === "aud", "Falsche Zielgruppe wird abgelehnt");
ok(pruefe(token({ ...GUT, exp: jetzt - 10 })) === "zeit", "Abgelaufenes Token wird abgelehnt");
ok(pruefe(token(GUT, { alg: "none", kid: "test-kid" })) === "alg", "alg none wird abgelehnt");
ok(pruefe("kein.token") === "form", "Kaputtes Token wird abgelehnt");
const antwort = JSON.parse(vm.runInContext("doPost({ postData: { contents: JSON.stringify({ was: 'liste', token: 'x.y.z' }) } })", ctx).replace(/^/, ""));
ok(antwort.ok === false && antwort.fehler, "Web-App ohne gültiges Token gibt nichts heraus");
console.log(fehler ? `Google-Skript: ${fehler} von ${n} Prüfungen fehlgeschlagen.` : `Google-Skript: alle ${n} Prüfungen bestanden.`);
process.exit(fehler ? 1 : 0);
