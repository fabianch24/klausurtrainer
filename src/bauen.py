# Baut die App aus ihren Teilen: app/farben.css + app/stil.css + app/rumpf.html + app/NN-*.js  ->  ../index.html (Artifact-Format, ohne HTML-Rahmen).
# Aufruf: python3 bauen.py            nur die App
#         python3 bauen.py alles      App + Lerndaten (daten.py) + Website (website.py)
# Die Schriften (src/fonts/*.woff2, OFL) werden als data-URI eingebettet. So lädt die Seite nichts von fremden Servern.
import base64, glob, os, re, subprocess, sys

HIER = os.path.dirname(os.path.abspath(__file__))
APP = os.path.join(HIER, "app")
TITEL = "Fabians Klausurtrainer"
# ab 7.0 (Geminis Entwurf 1): Fraunces für Überschriften, Plus Jakarta Sans für alles andere (beide OFL, nur lateinische Zeichen)
SCHRIFTEN = [("Fraunces", "fraunces-600.woff2", "600"), ("Plus Jakarta Sans", "jakarta.woff2", "200 800")]


def lies(pfad):
    with open(pfad, encoding="utf-8") as fh:
        return fh.read()


def schriften_css():
    out = []
    for name, datei, gewicht in SCHRIFTEN:
        with open(os.path.join(HIER, "fonts", datei), "rb") as fh:
            b64 = base64.b64encode(fh.read()).decode("ascii")
        out.append(f'@font-face {{ font-family: "{name}"; font-style: normal; font-weight: {gewicht}; font-display: block; '
                   f'src: url(data:font/woff2;base64,{b64}) format("woff2"); }}')
    return "\n".join(out)


def farben_css():
    """@hell und @dunkel aus farben.css in echte Regeln übersetzen (dunkel: nach Gerät und nach Einstellung)."""
    def regel(m):
        art, wahl, inhalt = m.group(1), m.group(2).strip(), m.group(3)
        if art == "hell":
            return f'{wahl or ":root"} {{{inhalt}}}'
        return (f'@media (prefers-color-scheme: dark) {{ :root:not([data-theme="light"]) {wahl} {{{inhalt}}} }}\n'
                f':root[data-theme="dark"] {wahl} {{{inhalt}}}')
    return re.sub(r"^@(hell|dunkel)([^{]*)\{([^}]*)\}", regel, lies(os.path.join(APP, "farben.css")), flags=re.M)


def baue():
    css = lies(os.path.join(APP, "stil.css")).replace("/*SCHRIFTEN*/", schriften_css() + "\n" + farben_css())
    js = "\n".join(lies(p).rstrip() + "\n" for p in sorted(glob.glob(os.path.join(APP, "[0-9][0-9]-*.js"))))
    if "</script" in js.lower():
        raise SystemExit("Abbruch: </script> im JavaScript")
    html = (f'<meta name="claude:viewport-fit-sides" content="cover">\n<title>{TITEL}</title>\n<style>\n{css}</style>\n<!--APP-->\n'
            f'{lies(os.path.join(APP, "rumpf.html")).strip()}\n<script>\n(() => {{\n"use strict";\n{js}}})();\n</script>\n')
    ziel = os.path.join(HIER, "..", "index.html")
    with open(ziel, "w", encoding="utf-8") as fh:
        fh.write(html)
    print(f"index.html: {len(html.encode('utf-8')) / 1024:.0f} KB (CSS {len(css) / 1024:.0f}, JS {len(js) / 1024:.0f})")


if __name__ == "__main__":
    baue()
    if "alles" in sys.argv:
        for skript in ("daten.py", "website.py"):
            r = subprocess.run([sys.executable, os.path.join(HIER, skript)])
            if r.returncode:
                sys.exit(r.returncode)
