// Prüft den Firebase-Ausweis (ID-Token) einer angemeldeten Person gegen die öffentlichen Google-Schlüssel (wie gym/ki/kern.mjs).
const JWK_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const b64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
let jwk = { bis: 0, keys: {} };
async function schluessel(neu, holen) {
  if (!neu && jwk.bis > Date.now()) return jwk.keys;
  const r = await holen(JWK_URL, { signal: AbortSignal.timeout(4000) });
  if (!r.ok) throw new Error("ausfall");
  const alter = /max-age=(\d+)/.exec(r.headers.get("cache-control") || "");
  jwk = { bis: Date.now() + Math.min(Number(alter ? alter[1] : 3600), 21600) * 1000, keys: Object.fromEntries(((await r.json()).keys || []).map((k) => [k.kid, k])) };
  return jwk.keys;
}
export async function pruefeAusweis(token, { projekte, holen = (...a) => fetch(...a) }) {
  const teile = String(token || "").split(".");
  const kopf = JSON.parse(new TextDecoder().decode(b64u(teile[0]))), daten = JSON.parse(new TextDecoder().decode(b64u(teile[1])));
  if (teile.length !== 3 || kopf.alg !== "RS256" || typeof kopf.kid !== "string") throw new Error("anmeldung");
  let keys = await schluessel(false, holen); if (!keys[kopf.kid]) keys = await schluessel(true, holen);
  const k = keys[kopf.kid]; if (!k) throw new Error("anmeldung");
  const key = await crypto.subtle.importKey("jwk", { kty: k.kty, n: k.n, e: k.e, alg: "RS256", ext: true }, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64u(teile[2]), new TextEncoder().encode(teile[0] + "." + teile[1]));
  const t = Date.now() / 1000;
  if (!ok || !projekte.includes(daten.aud) || daten.iss !== "https://securetoken.google.com/" + daten.aud || typeof daten.sub !== "string" || !daten.sub || !(daten.exp > t) || !(daten.iat <= t + 300)) throw new Error("anmeldung");
  return { uid: daten.sub, name: typeof daten.name === "string" ? daten.name : "", email: daten.email_verified === true ? String(daten.email || "").toLowerCase() : "" };
}
