// Baut das Benutzerskript „Studium-Helfer (OLAT).user.js“ fürs iPhone: Kopf aus iphone.js, dann kern.js, dann der Rest von iphone.js.
// Aufruf: node werkzeug/olat-helfer/iphone.mjs <Zieldatei>   (die Datei kommt nach Drive, nicht auf die Website)
import { readFileSync, writeFileSync } from "node:fs";
export function userskript() {
  const ip = readFileSync(new URL("./iphone.js", import.meta.url), "utf8"), kern = readFileSync(new URL("./kern.js", import.meta.url), "utf8");
  const ende = ip.indexOf("// ==/UserScript==") + "// ==/UserScript==".length + 1;
  return ip.slice(0, ende) + kern + "\n" + ip.slice(ende);
}
if (process.argv[1] && process.argv[1].endsWith("iphone.mjs") && process.argv[2]) writeFileSync(process.argv[2], userskript());
