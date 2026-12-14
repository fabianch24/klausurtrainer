from hilfe import einheit

E = einheit("fd1", 1)
# Entfallene IDs (nicht neu vergeben): fd1-v1-k06, fd1-v1-a04

E.recap("""
### Klausurrelevant: Das musst du können
- Die **Grundkonzeptionen** der Lese- und Literaturdidaktik und ihre Herkunft (preußische Reformen, Volksschullehrerausbildung, Hiecke/Wackernagel) kennen (F6–7).
- Wissen, dass Lesen und Leseerwerb nicht nur von Psycholog:innen erforscht werden, sondern ein didaktisches Feld sind (F7).

### Grundkonzeptionen der Lese- und Literaturdidaktik
:::vergleich Vier Konfliktlinien der Gegenwart (F6)
# gegenstandsorientiert
- Literatur- und Mediendidaktik vom Gegenstand aus
# kompetenzorientiert
- Lese-, Literatur- und Mediendidaktik von den Kompetenzen aus
# machtkritisch
- kritische Deutschdidaktik
# pragmatisch
- methoden- und vermittlungsorientiert
:::

### Woher das kommt (F7)
- Germanistik und muttersprachlicher Unterricht an Gymnasien entstehen im Kontext der **preußischen Reformen** als Reaktion auf die Französische Revolution. Danach: Kontroverse **Hiecke / Wackernagel** (1840er), Radikalisierung des Nationalismus, Neuanfänge in zwei deutschen Staaten nach 1945, Erweiterung des Textbegriffs.
- Die **Volksschullehrerausbildung** stand lange in einer ganz anderen, „seminaristischen“ Tradition.
- **Lesen und Leseerwerb** wurden lange **nur von Psycholog:innen** erforscht.
- Weitere Einflüsse: Reformpädagogik, kritische Erziehungswissenschaft, politisch-administrative Vorgaben.
""")

# ---------------------------------------------------------------- Karten
E.K("k01", "Welche vier Konfliktlinien prägen die Lese- und Literaturdidaktik der Gegenwart?", "Gegenstandsorientierte Literatur- und Mediendidaktik, kompetenzorientierte Lese-, Literatur- und Mediendidaktik, machtkritische Deutschdidaktik, methoden- und vermittlungsorientierte Pragmatiker.", 6)
E.K("k02", "In welchem Kontext entstanden Germanistik und muttersprachlicher Unterricht?", "Im Kontext der preußischen Reformen als Reaktion auf die Französische Revolution, zunächst an Gymnasien.", 7)
E.K("k03", "Welche Kontroverse prägte den Deutschunterricht in den 1840er Jahren?", "Die Kontroverse zwischen Hiecke und Wackernagel.", 7)
E.K("k04", "In welcher Tradition stand die Ausbildung der Volksschullehrkräfte?", "Lange in einer ganz anderen, „seminaristischen“ Tradition als die gymnasiale Germanistik.", 7)
E.K("k05", "Wer erforschte lange das Lesen und den Leseerwerb?", "Lange nur Psychologinnen und Psychologen.", 7)

# ---------------------------------------------------------------- Aussagen
E.A("a01", "Lesen und Leseerwerb wurden lange vor allem von Psychologinnen und Psychologen erforscht.", True,
    "Die Folie nennt das als eine der historischen Wurzeln des Fachs.", 7)
E.A("a02", "Die Ausbildung der Volksschullehrkräfte folgte von Anfang an derselben Tradition wie die gymnasiale Germanistik.", False,
    "Sie stand lange in einer ganz anderen, „seminaristischen“ Tradition.", 7)
E.A("a03", "Die machtkritische Deutschdidaktik ist eine der vier Konfliktlinien der Gegenwart.", True,
    "Daneben stehen gegenstandsorientierte, kompetenzorientierte und pragmatische Ansätze.", 6)

# ---------------------------------------------------------------- Fragen
E.F("01", 2, "Eine Dozentin fordert, Unterricht solle sich vor allem daran ausrichten, welche Lese- und Medienkompetenzen Kinder erwerben. Welcher Grundkonzeption entspricht das?",
    ["Kompetenzorientierte Lese-, Literatur- und Mediendidaktik",
     "Gegenstandsorientierte Literatur- und Mediendidaktik",
     "Machtkritische Deutschdidaktik",
     "Methoden- und vermittlungsorientierte Pragmatik"],
    "Die Ausrichtung an zu erwerbenden Kompetenzen ist kompetenzorientiert. Gegenstandsorientiert geht vom Text oder Medium aus.", 6)
E.F("02", 1, "Als Reaktion worauf entstanden Germanistik und muttersprachlicher Unterricht im Kontext der preußischen Reformen?",
    ["Auf die Französische Revolution", "Auf die Reformpädagogik", "Auf die Gründung zweier deutscher Staaten", "Auf die ersten Lesestudien der Psychologie"],
    "So beschreibt es die Folie. Die Neuanfänge in zwei deutschen Staaten kamen erst nach 1945.", 7)
E.F("03", 2, "Welche Aussage zur Geschichte des Fachs trifft laut Vorlesung zu?",
    ["Lesen und Leseerwerb wurden lange nur von Psychologinnen und Psychologen erforscht.",
     "Die Volksschullehrerausbildung war von Anfang an Teil der universitären Germanistik.",
     "Die Kontroverse Hiecke / Wackernagel fand erst nach 1945 statt.",
     "Reformpädagogik und kritische Erziehungswissenschaft spielten keine Rolle."],
    "Die Volksschullehrerausbildung war seminaristisch, die Kontroverse fand in den 1840ern statt, und Reformpädagogik und kritische Erziehungswissenschaft werden als Einflüsse genannt.", 7)
