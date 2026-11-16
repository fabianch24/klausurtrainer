# Bausteine für die Inhaltsdateien (eine Datei pro Vorlesung: inhalt/<modul>/vNN.py).
# IDs entstehen aus Modulkürzel + Vorlesung + eigener Endung, z. B. sb1-v2-04, sb1-v2-k01.
# IDs nie ändern oder neu vergeben: Der Lernstand hängt daran.


class Einheit:
    """Sammelt alles zu einer Vorlesung: Recap, Fragen, Karten, Aussagen, Reihenfolgen."""

    def __init__(self, kuerzel, vl):
        self.kuerzel, self.vl = kuerzel, vl
        self.recap_text = ""
        self.fragen, self.karten, self.aussagen, self.reihen = [], [], [], []

    def _id(self, ende):
        return f"{self.kuerzel}-v{self.vl}-{ende}"

    def recap(self, text):
        """Markdown mit Grafik-Blöcken (:::typ … :::). Folienangaben als (F12) oder (F12–14)."""
        self.recap_text = text.strip("\n")

    def F(self, ende, stufe, frage, antworten, erkl, folie, r=1, grafik=None):
        """Auswahlfrage. Die ersten r Antworten sind richtig, die App mischt.
        stufe: 1 Wissen, 2 Verstehen/Abgrenzen, 3 Anwenden (Fallbeispiel)."""
        d = {"id": self._id(ende), "vl": self.vl, "stufe": stufe, "frage": frage, "antworten": list(antworten),
             "richtig": list(range(r)), "mehrfach": r > 1, "erklaerung": erkl, "folie": folie}
        if grafik:
            d["grafik"] = grafik.strip("\n")
        self.fragen.append(d)

    def K(self, ende, vorne, hinten, folie, paar=None):
        """Karteikarte. paar=("Begriff", "kurze Bedeutung"): zusätzlich fürs Zuordnen nutzbar.
        paar=True nimmt Vorder- und Rückseite, wenn beide kurz sind."""
        k = {"id": self._id(ende), "vl": self.vl, "vorne": vorne, "hinten": hinten, "folie": folie}
        if paar:
            k["paar"] = [vorne, hinten] if paar is True else list(paar)
        self.karten.append(k)

    def A(self, ende, text, wahr, erkl, folie):
        """Aussage für Wahr/Falsch."""
        self.aussagen.append({"id": self._id(ende), "vl": self.vl, "text": text, "wahr": bool(wahr),
                              "erklaerung": erkl, "folie": folie})

    def R(self, ende, frage, schritte, erkl, folie):
        """Reihenfolge: schritte in der richtigen Reihenfolge angeben, die App mischt."""
        self.reihen.append({"id": self._id(ende), "vl": self.vl, "frage": frage, "schritte": list(schritte),
                            "erklaerung": erkl, "folie": folie})


def einheit(kuerzel, vl):
    return Einheit(kuerzel, vl)
