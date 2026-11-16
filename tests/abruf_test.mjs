// Test der Web-App-Anmeldung im Google-Skript (werkzeug/abruf/Code.gs): GitHub-OIDC-Token mit RS256 prüfen.
// Läuft mit nachgebauten Apps-Script-Diensten (Utilities, CacheService, UrlFetchApp) und einem eigenen Testschlüssel. Kein Netz.
import { readFileSync } from "node:fs";
import crypto from "node:crypto";
let fehler = 0, n = 0;
const ok = (b, t) => { n++; if (!b) { fehler++; console.log("FEHLER " + t); } };
const signed = (buf) => Array.from(buf, (b) => (b > 127 ? b - 256 : b));
const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "test1", use: "sig", alg: "RS256" };
let abrufe = 0;
const Utilities = {
  DigestAlgorithm: { SHA_256: "sha256" }, Charset: { UTF_8: "utf8" },
  base64DecodeWebSafe: (s) => signed(Buffer.from(s, "base64url")),
  newBlob: (bytes) => ({ getDataAsString: () => Buffer.from(bytes.map((b) => b & 255)).toString("utf8") }),
  computeDigest: (alg, text) => signed(crypto.createHash(alg).update(text, "utf8").digest()),
};
const speicher = new Map();
const CacheService = { getScriptCache: () => ({ get: (k) => speicher.get(k) || null, put: (k, v) => speicher.set(k, v) }) };
const UrlFetchApp = { fetch: (url) => { abrufe++; if (!/token\.actions\.githubusercontent\.com\/\.well-known\/jwks$/.test(url)) throw new Error("falsche Adresse"); return { getContentText: () => JSON.stringify({ keys: [{ kty: "RSA", kid: "anders", n: "AQAB", e: "AQAB" }, jwk] }) }; } };
const code = readFileSync(new URL("../werkzeug/abruf/Code.gs", import.meta.url), "utf8");
const pruefe = new Function("Utilities", "CacheService", "UrlFetchApp", code + "\nreturn githubToken_;")(Utilities, CacheService, UrlFetchApp);
const jetzt = Math.floor(Date.now() / 1000);
const GUT = { iss: "https://token.actions.githubusercontent.com", aud: "studium-abruf", repository: "fabianch24/klausurtrainer", ref: "refs/heads/main",
  workflow_ref: "fabianch24/klausurtrainer/.github/workflows/vorlesungen.yml@refs/heads/main", iat: jetzt - 5, exp: jetzt + 300 };
const b64 = (x) => Buffer.from(typeof x === "string" ? x : JSON.stringify(x)).toString("base64url");
const token = (inhalt, kid = "test1", schl = privateKey) => { const k = b64({ alg: "RS256", typ: "JWT", kid }), p = b64(inhalt); return k + "." + p + "." + crypto.sign("sha256", Buffer.from(k + "." + p), schl).toString("base64url"); };
ok(pruefe(token(GUT)) === true, "Gültiges Token des Lernpfad-Workflows wird angenommen");
ok(abrufe === 1 && pruefe(token(GUT)) === true && abrufe === 1, "Öffentliche Schlüssel von GitHub werden zwischengespeichert");
const t = token(GUT).split("."); t[1] = b64({ ...GUT, repository: "fabianch24/klausurtrainer" , ref: "refs/heads/main", exp: jetzt + 9999 });
ok(pruefe(t.join(".")) === "signatur", "Verändertes Token: Signatur passt nicht");
ok(pruefe(token(GUT, "test1", crypto.generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey)) === "signatur", "Fremder Schlüssel wird abgelehnt");
ok(pruefe(token({ ...GUT, aud: "andere" })) === "aud", "Falsche Zielgruppe wird abgelehnt");
ok(pruefe(token({ ...GUT, workflow_ref: "fabianch24/klausurtrainer/.github/workflows/ki-agent.yml@refs/heads/main" })) === "workflow", "Anderer Workflow (z. B. KI-Agent) wird abgelehnt");
ok(pruefe(token({ ...GUT, repository: "jemand/klausurtrainer" })) === "repo", "Fremdes Repository wird abgelehnt");
ok(pruefe(token({ ...GUT, exp: jetzt - 1 })) === "zeit", "Abgelaufenes Token wird abgelehnt");
ok(pruefe(token(GUT, "unbekannt")) === "kid" && abrufe === 2, "Unbekannte Schlüssel-ID: einmal neu laden, dann ablehnen");
ok(pruefe("") === "form" && pruefe("a.b") === "form", "Kein oder kaputtes Token");
console.log(fehler ? `Abruf-Web-App: ${fehler} von ${n} Prüfungen fehlgeschlagen.` : `Abruf-Web-App: alle ${n} Prüfungen bestanden.`);
process.exit(fehler ? 1 : 0);
