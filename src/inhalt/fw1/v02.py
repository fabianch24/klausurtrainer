from hilfe import einheit

E = einheit("fw1", 2)

E.recap("""
### Klausurrelevant: Das musst du können
- **Phonetik vs. Phonologie** unterscheiden; **Minimalpaare**; die Teilbereiche artikulatorisch, akustisch, auditiv (F9–14).
- **Lautbildung**: Initiation, Phonation, Artikulation; Glottis, Ansatzrohr; Vokale vs. Konsonanten; **IPA** (F17–30).
- **Konsonanten** klassifizieren nach Artikulationsart, Artikulationsort und Stimmhaftigkeit (F33–39).
- **Vokale**: etwa 17 im Deutschen, Zungenhöhe und -lage, Lippenrundung, gespannt/ungespannt (F43–45).
- **Phon vs. Phonem** (F47).

### Phonetik und Phonologie
:::vergleich Zwei Blicke auf Laute (F10)
# Phonetik
- messbare Eigenschaften der Laute
- körperlich und physikalisch
- eher naturwissenschaftlich
# Phonologie
- Rolle der Laute im Sprachsystem
- unterscheiden Laute Bedeutungen?
- eher geisteswissenschaftlich
:::

- Laute haben selbst **keine Bedeutung**, sie **unterscheiden** aber Bedeutungen. Das zeigen **Minimalpaare** wie Wand – Wald, Dorf – Torf, Tasse – Tasche (F9–10).
- Die Phonetik betrachtet nur Laute der Sprechorgane, die der Kommunikation dienen. Husten oder Klatschen zählen nicht (F11).
- **Teilbereiche** (F14): **artikulatorisch** (Bildung der Laute), **akustisch** (Schall), **auditiv** (Wahrnehmung).

### Wie ein Laut entsteht
:::kette Die drei Prozesse der Lautbildung (F17–18)
Initiation :: Ausatmen erzeugt den Luftstrom
->
Phonation :: Stimmlippen im Kehlkopf erzeugen den Grundton
->
Artikulation :: Mund- und Nasenraum formen den Laut
:::

- Die **Glottis** (Stimmritze) ist die Öffnung zwischen den Stimmlippen (F21). Das **Ansatzrohr** sind die Luftwege oberhalb des Kehlkopfs (F18).
- **Vokal**: Ansatzrohr offen, die Luft strömt ungehindert. **Konsonant**: Verengung oder Verschluss (F23–24).
- Das **IPA** (Internationales Phonetisches Alphabet) schreibt Laute eindeutig in eckigen Klammern. Buchstaben können das nicht: Man**ie** – Fol**ie**, Ra**d** – Ra**t** (F30–31).

### Konsonanten
- Drei Parameter: **Artikulationsart**, **Artikulationsort**, **Stimmhaftigkeit** (F33).

:::reihe Artikulationsorte von vorn (Lippen) nach hinten (Kehlkopf) (F35)
bilabial :: `p b m`
labiodental :: `f v`
alveolar :: `t d s z n l`
postalveolar :: `ʃ ʒ`
palatal :: `ç j`
velar :: `k g x ŋ`
uvular :: `ʁ`
glottal :: `h ʔ`
:::

:::vergleich Artikulationsarten (F36–37)
# Obstruenten
- Luftstrom wird behindert, es entsteht ein Geräusch
- **Plosive** `p b t d k g ʔ`
- **Frikative** `f v s z ʃ ʒ ç x h`
# Sonoranten
- kein Geräusch, sondern Klang
- spontan stimmhaft
- **Nasale** `m n ŋ`
- **Laterale** `l`, **Vibranten** `r ʀ`
:::

- **Stimmhaft** heißt: Die Stimmlippen vibrieren. Bei Plosiven und Frikativen entstehen so Minimalpaare (F38).
- **Nasale**: Der Mund ist verschlossen, das Velum gesenkt, die Luft strömt durch die Nase. Mit `[ŋ]` beginnt im Deutschen kein Wort (F39–40).

### Vokale
- Das Deutsche hat **17 Vokale**, nicht nur die acht Buchstaben, dazu Diphthonge wie `[aɪ]`, `[aʊ]`, `[ɔʏ]` (F43).

:::vokaltrapez Vokaltrapez wie auf F45: farbig die 17 Vokale des Deutschen (F43), grau weitere IPA-Vokale
farbig: iː yː ɪ ʏ eː øː ɛ ɛː œ ə ɐ a aː uː ʊ oː ɔ
:::

- Lesen wie auf der Folie: Bei Paaren steht links vom Punkt der ungerundete, rechts der **gerundete** Vokal, zum Beispiel `[iː]` und `[yː]` (F45). Das Zeichen `ː` markiert die Länge: `[ɛ]` und `[ɛː]` sowie `[a]` und `[aː]` stehen an derselben Stelle.
- Achtung, die Quellen unterscheiden sich beim a: In der IPA-Tabelle (F45) steht `[a]` vorne unten, das Tutorium 1 (F23) nennt `[aː]` einen **tiefen Zentralvokal**.

| Parameter | Gegensatz | Beispiel |
|---|---|---|
| vertikale Zungenlage | hoch – tief | Kling – Klang |
| horizontale Zungenlage | vorn – hinten | Kiel – cool |
| Lippenrundung | ungerundet – gerundet | Kiel – kühl |
| Gespanntheit | gespannt – ungespannt | Miete – Mitte |

### Phon und Phonem
:::vergleich Zwei Einheiten, zwei Schreibweisen (F47–48)
# Phon `[k]`
- kleinste im Sprachschall unterscheidbare Einheit
- eckige Klammern
- `[k]` in Kuh, behauchtes `[kʰ]` in Kiel
# Phonem `/k/`
- kleinste bedeutungsunterscheidende Einheit
- Schrägstriche
- Klasse von Phonen mit derselben Funktion
:::

### Weitere Folieninhalte
- **Aktive Artikulatoren** sind bewegliche Organe (Unterlippe, Zunge mit Spitze, Kranz, Blatt, Rücken und Seite, Stimmritze). **Passive Artikulatoren** sind unbewegliche Organe, gegen die die aktiven bewegt werden, zum Beispiel die Oberlippe (F26).
""")

# ---------------------------------------------------------------- Karten
E.K("k01", "Was untersucht die **Phonetik**?", "Sprachlaute in ihren messbaren physiologischen und physikalischen Eigenschaften.", 11, paar=("Phonetik", "messbare Eigenschaften der Laute"))
E.K("k02", "Was untersucht die **Phonologie**?", "Die Rolle der Laute im Sprachsystem, vor allem ihre bedeutungsunterscheidende Funktion.", 10, paar=("Phonologie", "Funktion der Laute im System"))
E.K("k19", "Was ist ein **Phon**, und wie schreibt man es?", "Die kleinste im Sprachschall unterscheidbare Einheit. In eckigen Klammern, z. B. `[k]`.", 47, paar=("Phon", "kleinste unterscheidbare Lauteinheit"))
E.K("k20", "Was ist ein **Phonem**, und wie schreibt man es?", "Die kleinste bedeutungsunterscheidende Einheit der Sprache. In Schrägstrichen, z. B. `/k/`.", "47–48", paar=("Phonem", "kleinste bedeutungsunterscheidende Einheit"))
E.K("k05", "Was ist die **Glottis**?", "Die Stimmritze: die Öffnung zwischen den Stimmlippen. Sie ist für die Stimmbildung zuständig.", 21, paar=("Glottis", "Stimmritze"))
E.K("k06", "Was ist das **Ansatzrohr** (der Vokaltrakt)?", "Die Luftwege oberhalb des Kehlkopfs: Mundraum und Nasenraum.", 18, paar=("Ansatzrohr", "Mund- und Nasenraum"))
E.K("k07", "Worin unterscheidet sich die Bildung von Vokalen und Konsonanten?", "Vokal: Das Ansatzrohr ist offen, die Luft strömt ungehindert. Konsonant: Verengung oder Verschluss.", "23–24")
E.K("k23", "Was unterscheidet aktive und passive Artikulatoren?", "Aktiv = bewegliche Organe (Unterlippe, Zunge, Stimmritze). Passiv = unbewegliche Stellen, gegen die sie sich bewegen (Oberlippe, Zähne, Alveolen, Gaumen, Uvula).", 26)
E.K("k03", "Nenne die drei Teilbereiche der Phonetik.", ["artikulatorisch: Bildung der Laute", "akustisch: Eigenschaften des Schalls", "auditiv: Wahrnehmung der Laute"], 14)
E.K("k04", "Welche drei Prozesse bilden einen Sprachlaut, in dieser Reihenfolge?", ["Initiation: Luftstrom durch Ausatmen", "Phonation: Stimmgebung im Kehlkopf", "Artikulation: Formung im Ansatzrohr"], 18)
E.K("k08", "Nach welchen drei Parametern klassifiziert man Konsonanten?", ["Artikulationsart", "Artikulationsort", "Stimmhaftigkeit"], 33)
E.K("k09", "Nach welchen vier Parametern klassifiziert man Vokale?", ["vertikale Zungenlage (hoch – tief)", "horizontale Zungenlage (vorn – hinten)", "Lippenrundung", "gespannt – ungespannt"], 44)
E.K("k10", "Was sind **Obstruenten**?", "Plosive und Frikative. Der Luftstrom wird durch Verschluss oder Enge behindert, es entsteht ein Geräusch.", 36, paar=("Obstruenten", "Plosive und Frikative"))
E.K("k11", "Was sind **Sonoranten**?", "Nasale, Laterale, Approximanten und auch Vokale. Kein Geräusch, sondern Klang. Sie sind spontan stimmhaft.", 36, paar=("Sonoranten", "Nasale, Laterale, Vokale"))
E.K("k12", "Wie wird ein **Nasal** gebildet?", "Der Mundraum ist verschlossen und das Velum gesenkt. Die Luft strömt durch die Nase.", 39)
E.K("k13", "Welche Konsonanten des Deutschen sind **bilabial**?", "`[p]`, `[b]`, `[m]` wie in Puppe, Bube, Mumie.", 35, paar=("bilabial", "`[p] [b] [m]`"))
E.K("k14", "Welche Konsonanten des Deutschen sind **labiodental**?", "`[f]` und `[v]` wie in Phase und Vase.", 35, paar=("labiodental", "`[f] [v]`"))
E.K("k15", "Welche Konsonanten des Deutschen sind **postalveolar**?", "`[ʃ]` und `[ʒ]` wie in Schuh und Gelee.", 35, paar=("postalveolar", "`[ʃ] [ʒ]`"))
E.K("k16", "Welche Konsonanten des Deutschen sind **palatal**?", "`[ç]` und `[j]` wie in China und ja.", 35, paar=("palatal", "`[ç] [j]`"))
E.K("k17", "Welche Konsonanten des Deutschen sind **velar**?", "`[k]`, `[g]`, `[x]` wie in Kai, Gau, Ach, dazu der Nasal `[ŋ]` wie in Enge.", "35–37", paar=("velar", "`[k] [g] [x] [ŋ]`"))
E.K("k18", "Welche Laute des Deutschen sind **glottal**?", "`[h]` wie in Hallo und der Glottisverschluss `[ʔ]` wie in Be|amter.", "35–37", paar=("glottal", "`[h] [ʔ]`"))
E.K("k24", "Warum reichen Buchstaben nicht, um Laute zu notieren?", "Gleiche Buchstaben stehen für verschiedene Laute (Man**ie** – Fol**ie**), und derselbe Laut wird verschieden geschrieben (Ra**d** – Ra**t**).", 31)
E.K("k21", "Was zeigen Wortpaare wie Wand – Wald oder Dorf – Torf?", "Es sind Minimalpaare: Ein einziger Laut unterscheidet die Bedeutung.", 10)
E.K("k22", "Wie viele Vokale hat das Deutsche?", "17 Vokale, nicht nur die acht Vokalbuchstaben. Dazu kommen Diphthonge wie `[aɪ]`, `[aʊ]`, `[ɔʏ]`.", 43)
E.K("k25", "Nenne ein Wortpaar für gespannte und ungespannte Vokale.", "Miete – Mitte, Mut – Mutter, Hüte – Hütte oder Ofen – offen.", 44)

# ---------------------------------------------------------------- Aussagen
E.A("a01", "Die Phonetik ist eher naturwissenschaftlich orientiert, die Phonologie eher geisteswissenschaftlich.", True,
    "Die Phonetik misst körperliche und physikalische Eigenschaften. Die Phonologie fragt nach der Funktion der Laute im Sprachsystem.", 10)
E.A("a02", "Ein einzelner Laut wie `[p]` trägt in der Regel selbst eine Bedeutung.", False,
    "Laute sind in der Regel bedeutungslos. Sie können aber Bedeutungen unterscheiden, wie in Dorf – Torf.", "9–10")
E.A("a03", "Husten und Fingerschnipsen gehören zum Gegenstand der Phonetik, weil sie hörbar sind.", False,
    "Die Phonetik untersucht nur Laute, die mit den Sprechorganen gebildet werden und der sprachlichen Kommunikation dienen.", 11)
E.A("a04", "Die auditive Phonetik beschreibt, wie Laute mit den Sprechorganen gebildet werden.", False,
    "Das macht die artikulatorische Phonetik. Die auditive Phonetik untersucht die Wahrnehmung durch Ohr, Nerven und Gehirn.", 14)
E.A("a05", "Bei Vokalen fließt der Luftstrom ungehindert durch das Ansatzrohr.", True,
    "Es gibt keinen Luftdruckunterschied zwischen Ansatzrohr und Umgebung. Die Vokalqualität bestimmen Zungenposition und Lippenrundung.", 24)
E.A("a06", "Stimmhaftigkeit geht mit einer Vibration der Stimmlippen einher.", True,
    "Über die Stimmhaftigkeit wird bei der Phonation entschieden. Man kann die Vibration am Kehlkopf fühlen.", 38)
E.A("a07", "Bei einem Nasal ist das Velum gehoben, sodass der Weg durch die Nase versperrt ist.", False,
    "Beim Nasal ist das Velum gesenkt und der Mundraum verschlossen. Erst so strömt die Luft durch die Nase.", 39)
E.A("a08", "Deutsche Wörter können mit dem velaren Nasal `[ŋ]` beginnen.", False,
    "Laut Vorlesung kann ein deutsches Wort mit dem bilabialen Nasal `[m]` beginnen, nicht aber mit dem velaren `[ŋ]`. `[ŋ]` steht zum Beispiel in Anker.", "39–40")
E.A("a09", "Sonoranten sind spontan stimmhaft.", True,
    "Bei Sonoranten entsteht kein Geräusch, sondern ein Klang, dem man eine Tonhöhe zuordnen kann.", 36)
E.A("a10", "Phone schreibt man in Schrägstrichen, Phoneme in eckigen Klammern.", False,
    "Es ist umgekehrt: Phone stehen in eckigen Klammern `[k]`, Phoneme in Schrägstrichen `/k/`.", "30–48")
E.A("a11", "Das `[k]` in „Kuh“ und das behauchte `[kʰ]` in „Kiel“ sind verschiedene Phone, gehören aber zum selben Phonem.", True,
    "Ein Phonem ist eine Klasse von Phonen mit derselben Funktion. Beide Laute gehören zu `/k/`.", 48)
E.A("a12", "Das Deutsche hat einen bilabialen Frikativ als Sprachlaut.", False,
    "Ein bilabialer Frikativ klingt etwa wie das Ausblasen einer Kerze. Im Deutschen ist das kein Sprachlaut, im Japanischen schon.", 41)
E.A("a13", "Das Deutsche hat genau acht Vokale, nämlich a, ä, e, i, o, ö, u und ü.", False,
    "Das sind die Vokalbuchstaben. Die Vorlesung zählt 17 Vokale, zum Beispiel `[iː]` und `[ɪ]` oder `[oː]` und `[ɔ]`.", 43)
E.A("a14", "„Rad“ und „Rat“ zeigen, dass ein Laut nicht eindeutig einem Buchstaben zugeordnet ist.", True,
    "Beide Wörter enden auf denselben Laut `[t]`, er wird aber einmal mit d und einmal mit t geschrieben.", 31)
E.A("a15", "Das Phonem ist die kleinste bedeutungsunterscheidende Einheit der Sprache.", True,
    "So definiert es die Vorlesung. Das Phon ist dagegen die kleinste im Sprachschall unterscheidbare Einheit.", 47)

# ---------------------------------------------------------------- Fragen
E.F("01", 3, "Bei welchen dieser Laute vibrieren die Stimmlippen?",
    ["`[b]`", "`[z]`", "`[m]`", "`[p]`", "`[s]`", "`[k]`"],
    "`[b]` und `[z]` sind stimmhafte Obstruenten, `[m]` ist als Sonorant spontan stimmhaft. `[p]`, `[s]` und `[k]` sind stimmlos.", "36–38", r=3)
E.F("02", 3, "Welche Aussagen treffen auf den Laut `[m]` zu?",
    ["Er ist bilabial.", "Er ist ein Nasal.", "Er ist ein Sonorant.", "Er ist ein Obstruent.", "Bei seiner Bildung ist das Velum gehoben.", "Er ist velar."],
    "`[m]` wird mit beiden Lippen gebildet. Das Velum ist gesenkt, die Luft strömt durch die Nase. Nasale gehören zu den Sonoranten.", "35–40", r=3)
E.F("03", 3, "Vergleiche die Anfangslaute von „Fall“ `[f]` und „Wall“ `[v]`. Welche Aussagen treffen zu?",
    ["Beide sind labiodental.", "Beide sind Frikative.", "Sie unterscheiden sich in der Stimmhaftigkeit.", "Sie unterscheiden sich im Artikulationsort.", "Beide sind Sonoranten.", "`[f]` ist ein Plosiv."],
    "`[f]` und `[v]` sind labiodentale Frikative. `[f]` ist stimmlos, `[v]` stimmhaft. Frikative sind Obstruenten, keine Sonoranten.", "35–38", r=3)
E.F("04", 3, "Welcher Laut ist ein stimmloser velarer Plosiv?",
    ["`[k]`", "`[g]`", "`[x]`", "`[t]`", "`[ŋ]`"],
    "`[k]` ist velar, stimmlos und ein Plosiv. `[g]` ist stimmhaft, `[x]` ein Frikativ, `[t]` alveolar und `[ŋ]` ein Nasal.", "34–37")
E.F("05", 3, "Welcher dieser Laute ist palatal?",
    ["`[ç]`", "`[x]`", "`[ʃ]`", "`[h]`", "`[k]`"],
    "Palatal sind `[ç]` und `[j]`. `[x]` und `[k]` sind velar, `[ʃ]` ist postalveolar, `[h]` glottal.", 35)
E.F("06", 3, "In welchem Wort kommt ein velarer Nasal vor?",
    ["Enge", "Nonne", "Mama", "Hammer", "Nase"],
    "In „Enge“ steht `[ŋ]`. „Nonne“ und „Nase“ haben den alveolaren Nasal `[n]`, „Mama“ und „Hammer“ den bilabialen `[m]`.", "37–40")
E.F("07", 2, "Welche dieser Laute sind Obstruenten?",
    ["`[p]`", "`[s]`", "`[x]`", "`[m]`", "`[l]`", "`[n]`"],
    "Obstruenten sind Plosive und Frikative, hier `[p]`, `[s]` und `[x]`. Nasale und Laterale sind Sonoranten.", "36–37", r=3)
E.F("08", 3, "„Kiel“ und „kühl“: In welchem Parameter unterscheiden sich die beiden Vokale?",
    ["Lippenrundung", "vertikale Zungenlage", "horizontale Zungenlage", "Gespanntheit", "Stimmhaftigkeit"],
    "`[iː]` ist ungerundet, `[yː]` gerundet. Zungenhöhe, Zungenlage und Gespanntheit sind gleich.", 44)
E.F("09", 3, "„Miete“ und „Mitte“: In welchem Parameter unterscheiden sich die betonten Vokale?",
    ["gespannt – ungespannt", "gerundet – ungerundet", "vorn – hinten", "stimmhaft – stimmlos", "nasal – oral"],
    "`[iː]` in Miete ist gespannt, `[ɪ]` in Mitte ungespannt. Dasselbe Muster zeigen Mut – Mutter und Ofen – offen.", 44)
E.F("10", 3, "„Kiel“ und „cool“: In welchem Parameter unterscheiden sich die beiden Vokale?",
    ["horizontale Zungenlage", "vertikale Zungenlage", "Gespanntheit", "Stimmhaftigkeit", "Artikulationsart"],
    "`[iː]` ist ein vorderer, `[uː]` ein hinterer Vokal. Beide sind hoch und gespannt.", 44)
E.F("11", 2, "Was geschieht bei der Phonation?",
    ["Die Stimmlippen im Kehlkopf erzeugen den Grundton.", "Durch Ausatmen entsteht ein Luftstrom.", "Mund- und Nasenraum formen den Sprachlaut.", "Das Ohr nimmt den Schall auf.", "Die Zunge bildet einen Verschluss."],
    "Phonation ist die Stimmgebung im Kehlkopf. Der Luftstrom entsteht bei der Initiation, geformt wird der Laut bei der Artikulation.", "17–18")
E.F("12", 3, "„Kuh“ wird mit `[k]` gesprochen, „Kiel“ mit behauchtem `[kʰ]`. Welche Aussagen treffen zu?",
    ["`[k]` und `[kʰ]` sind zwei verschiedene Phone.", "Beide gehören zum Phonem `/k/`.", "Phoneme notiert man in Schrägstrichen.",
     "`[k]` und `[kʰ]` sind zwei Phoneme des Deutschen.", "Die Behauchung unterscheidet im Deutschen Bedeutungen."],
    "Die beiden Laute klingen objektiv verschieden, haben aber dieselbe Funktion. Deshalb sind es zwei Phone eines Phonems.", 48, r=3)
E.F("13", 2, "Ein Forscher misst die physikalischen Eigenschaften des Sprachschalls. In welchem Teilbereich arbeitet er?",
    ["Akustische Phonetik", "Artikulatorische Phonetik", "Auditive Phonetik", "Phonologie", "Morphologie"],
    "Die akustische Phonetik untersucht den Schall. Die artikulatorische beschreibt die Bildung, die auditive die Wahrnehmung.", 14)
E.F("14", 3, "Warum braucht man ein eigenes Lautalphabet wie das IPA? Kreuze alle zutreffenden Gründe an.",
    ["Dieselbe Buchstabenfolge steht für verschiedene Laute (Manie – Folie).", "Derselbe Laut wird verschieden geschrieben (Rad – Rat).", "Aussprachevarianten wie bei „Chemie“ zeigt die Schrift nicht.",
     "Buchstaben bilden jeden Laut eindeutig ab.", "Das IPA gilt nur für das Deutsche."],
    "Buchstaben repräsentieren Laute nur mangelhaft. Das IPA ist dagegen auf alle Sprachen anwendbar.", "30–31", r=3)
E.F("15", 3, "Welche Beschreibung passt zum Anfangslaut `[ʃ]` von „Schuh“?",
    ["stimmloser postalveolarer Frikativ", "stimmhafter postalveolarer Frikativ", "stimmloser alveolarer Frikativ", "stimmloser palataler Frikativ", "stimmloser velarer Plosiv"],
    "`[ʃ]` ist postalveolar, stimmlos und ein Frikativ. Stimmhaft wäre `[ʒ]` wie in Gelee, alveolar `[s]`, palatal `[ç]`.", "34–37")
E.F("16", 3, "Was haben `[b]`, `[d]` und `[g]` gemeinsam?",
    ["Es sind stimmhafte Plosive.", "Es sind stimmlose Plosive.", "Es sind stimmhafte Frikative.", "Es sind Nasale.", "Sie haben denselben Artikulationsort."],
    "Alle drei sind Plosive und stimmhaft. Der Ort ist verschieden: bilabial, alveolar und velar.", "34–37")

E.R("r01", "Bringe die Prozesse der Lautbildung in die richtige Reihenfolge.",
    ["Initiation: Ausatmen erzeugt den Luftstrom", "Phonation: Stimmgebung im Kehlkopf", "Artikulation: Formung im Ansatzrohr"],
    "Erst entsteht der Luftstrom, dann der Grundton, zuletzt wird daraus der Sprachlaut geformt.", 18)
E.R("r02", "Ordne die Artikulationsorte von vorn (Lippen) nach hinten (Kehlkopf).",
    ["bilabial", "labiodental", "alveolar", "postalveolar", "palatal", "velar", "uvular", "glottal"],
    "Von den Lippen über Zahndamm und Gaumen bis zur Stimmritze. So ist auch die Konsonantentabelle aufgebaut.", "34–35")

# --- Ergänzung 14.12.2026: mehr Prüfungsfragen ---
E.F("z10", 2, 'Welche drei Teilbereiche hat die Phonetik?', ['Artikulatorische, akustische und auditive Phonetik', 'Graphematik, Morphologie, Syntax', 'Phonologie, Semantik, Pragmatik', 'Initiation, Phonation, Artikulation'], 'Folien 13–14.', 13)
E.F("z11", 2, 'Welche Teilbereiche beschreiben die drei Prozesse der Lautbildung?', ['Initiation (Ausatmung), Phonation (Stimmgebung im Larynx), Artikulation (Modifikation im Ansatzrohr)', 'Atmung, Hören, Sprechen', 'Elision, Epenthese, Assimilation', 'Ansatz, Nukleus, Koda'], 'Folie 18.', 18)
E.F("z12", 2, 'Was ist die Glottis?', ['Die Stimmritze, die Öffnung zwischen den Stimmlippen', 'Der weiche Gaumen', 'Die Zungenspitze', 'Der Kehldeckel'], 'Folie 21.', 21)
E.F("z13", 2, 'Wodurch unterscheiden sich Vokale und Konsonanten bei der Lautbildung?', ['Bei Vokalen ist das Ansatzrohr offen, bei Konsonanten verengt oder geschlossen', 'Vokale sind immer stimmlos', 'Konsonanten haben keinen Luftstrom', 'Vokale werden nur mit den Lippen gebildet'], 'Folien 23–24.', 23)
E.F("z14", 2, 'Nach welchen Parametern werden Konsonanten klassifiziert?', ['Artikulationsart, Artikulationsort, Stimmhaftigkeit', 'Vokalhöhe, Lippenrundung, Gespanntheit', 'Länge, Betonung, Tonhöhe', 'Ansatz, Nukleus, Koda'], 'Folien 25, 33.', 33)
E.F("z15", 2, 'Nach welchen vier Parametern werden Vokale klassifiziert?', ['Vertikale Zungenlage, horizontale Zungenlage, Lippenrundung, gespannt/ungespannt', 'Artikulationsort, -art, Stimmhaftigkeit, Nasalität', 'Betonung, Länge, Ansatz, Koda', 'Frequenz, Lautstärke, Dauer, Tonhöhe'], 'Folie 44.', 44)
E.F("z16", 2, 'Was bestimmt, ob ein Nasal entsteht?', ['Das gesenkte Velum: die Luft strömt durch die Nase', 'Die Stimmlippen sind geschlossen', 'Die Lippen sind gerundet', 'Der Kehlkopf ist gehoben'], 'Folie 39.', 39)
E.F("z17", 2, 'Welche Nasale gibt es im Deutschen?', ['[m], [n] und [ŋ]', 'Nur [n]', '[m], [l], [r]', '[b], [d], [g]'], 'Folien 39–40: [ŋ] erscheint nicht am Wortanfang.', 40)
E.F("z18", 2, 'Was sind Obstruenten, was Sonoranten?', ['Obstruenten: Hemmnis wird überwunden (Plosive, Frikative); Sonoranten: Nasale, Liquide, Vokale', 'Obstruenten sind Vokale, Sonoranten Konsonanten', 'Beide bezeichnen Plosive', 'Obstruenten sind immer stimmhaft'], 'Folie 36.', 36)
E.F("z19", 2, 'Wie viele Vokale hat das Deutsche (phonetisch gezählt)?', ['Etwa 17 Vokale, obwohl es nur 8 Vokalbuchstaben gibt', 'Genau 8', 'Genau 5', 'Über 40'], 'Folie 43.', 43)
E.F("z20", 2, 'Warum braucht man das IPA?', ['Buchstaben repräsentieren Laute nur mangelhaft (z. B. Manie vs. Folie), das IPA ist für alle Sprachen einheitlich', 'Weil Lautschrift schneller zu schreiben ist', 'Weil Buchstaben im Deutschen eindeutig sind', 'Weil es nur Vokale beschreibt'], 'Folien 30–31.', 31)
E.F("z21", 2, 'Wie lautet die Aufgabe der Phonologie im Vergleich zur Phonetik?', ['Phonetik: Bildung und Eigenschaften von Lauten; Phonologie: Wie Laute verstanden werden und bedeutungsunterscheidend wirken', 'Beide untersuchen dasselbe', 'Phonologie misst Schallwellen', 'Phonetik untersucht Bedeutung'], 'Folien 10–11 und F47.', 11)
E.F("z22", 2, 'Was beschreibt die akustische Phonetik?', ['Die physikalischen Eigenschaften des Schallsignals (z. B. Frequenz, Amplitude)', 'Die Bildung der Laute im Mund', 'Die Wahrnehmung im Ohr', 'Die Bedeutung von Lauten'], 'Folie 14.', 14)
E.K("kz10", 'Phonetik: drei Teilbereiche?', 'Artikulatorisch, akustisch, auditiv.', 13)
E.K("kz11", 'Prozesse der Lautbildung?', 'Initiation → Phonation → Artikulation.', 18)
E.K("kz12", 'Konsonantenparameter?', 'Artikulationsart, Artikulationsort, Stimmhaftigkeit.', 33)
E.K("kz13", 'Vokalparameter?', 'Zungenhöhe, Zungenlage vorn/hinten, Lippenrundung, gespannt/ungespannt.', 44)
E.K("kz14", 'Obstruenten vs. Sonoranten?', 'Obstruenten: Plosive, Frikative (Hemmnis). Sonoranten: Nasale, Liquide, Vokale.', 36)
