# Packt die Quellen der App in eine ZIP und wieder aus. So wandern sie in einem Stück zwischen PC und Claude.
# Aufruf im Ordner Quiz-App:
#   python3 src/paket.py ein [ziel.zip]    packt (Standard: alt/quellen.zip)
#   python3 src/paket.py aus <quelle.zip>  packt über den vorhandenen Ordner aus (überschreibt, löscht nichts)
import hashlib, os, sys, zipfile

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DABEI = ["Bauplan.md", "Aenderungen.md", "UEBERGABE.md", "CLAUDE.md", "README.md", "index.html", "website.zip", "src", "tests", "fragen", "website", "material", "selbsttests", "netlify", "funktionen", "werkzeug", ".github", ".gitignore", "netlify.toml", "package.json"]
NICHT = ("__pycache__",)


def dateien():
    for name in DABEI:
        pfad = os.path.join(WURZEL, name)
        if os.path.isfile(pfad):
            yield name
        for ordner, unter, files in os.walk(pfad):
            unter[:] = sorted(u for u in unter if u not in NICHT)
            for f in sorted(files):
                if not f.endswith(".pyc"):
                    yield os.path.relpath(os.path.join(ordner, f), WURZEL).replace(os.sep, "/")


def ein(ziel):
    os.makedirs(os.path.dirname(ziel), exist_ok=True)
    liste = list(dateien())
    with zipfile.ZipFile(ziel, "w", zipfile.ZIP_DEFLATED) as z:
        for rel in liste:
            z.write(os.path.join(WURZEL, rel), rel)
    print(f"{len(liste)} Dateien -> {ziel} ({os.path.getsize(ziel) // 1024} KB, md5 {md5(ziel)})")


def aus(quelle):
    with zipfile.ZipFile(quelle) as z:
        namen = [n for n in z.namelist() if not n.endswith("/")]
        for n in namen:
            ziel = os.path.join(WURZEL, n)
            os.makedirs(os.path.dirname(ziel), exist_ok=True)
            with open(ziel, "wb") as f:  # überschreibt an Ort und Stelle, ohne zu löschen
                f.write(z.read(n))
    print(f"{len(namen)} Dateien ausgepackt nach {WURZEL}")


def md5(pfad):
    return hashlib.md5(open(pfad, "rb").read()).hexdigest()


if __name__ == "__main__":
    art = sys.argv[1] if len(sys.argv) > 1 else "ein"
    if art == "ein":
        ein(sys.argv[2] if len(sys.argv) > 2 else os.path.join(WURZEL, "alt", "quellen.zip"))
    elif art == "aus" and len(sys.argv) > 2:
        aus(sys.argv[2])
    else:
        raise SystemExit(__doc__ or "Aufruf: paket.py ein [ziel.zip] | aus <quelle.zip>")
