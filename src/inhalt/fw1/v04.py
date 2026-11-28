from hilfe import einheit

E = einheit("fw1", 4)

E.recap("""
### Die Silbe
- Die Silbe gilt als **kleinste suprasegmentale Sprecheinheit**. Prosodische Struktur bildet Domänen für Regeln: Auslautverhärtung in Mund `[mʊnt]`, aber Mun.des `[mʊndəs]` (F12–13).
- Jede Silbe hat mindestens einen **Nukleus** (Silbenkern, meist ein Vokal): Be.a `[beː.a]` (F13).
- Meist gibt es einen **Ansatz** (Onset, Anfangsrand), oft eine **Koda** (Endrand). Beide können komplex sein: schlank `[ʃlaŋk]`, Rumpf `[ʁʊmpf]` (F14).
- **Nukleus + Koda = Reim**. Deshalb reimen sich Saum, Raum, Baum: Nukleus und Koda hängen eng zusammen, Ansatz und Nukleus nicht (F17–18).

:::silbe Silbenstruktur von „Rumpf“ (nach F23)
Ansatz: ʁ
Nukleus: ʊ
Koda: m pf
:::

### Regeln für die Silbe
- **Komplexe Koda → einfacher Nukleus** (ungespannter Kurzvokal): Hanf `[hanf]`, aber nicht *`[haːnf]`. **Komplexer Nukleus → keine oder höchstens einfache Koda** (F28).
- Ausnahme: **koronale Obstruenten** `[s, t]` dürfen dazukommen: Mond `[moːnt]`, Haupt, Jagd, Obst, oft bei flektierten Formen wie (du) steigst (F29).
- **Ansatzmaximierung**: Silben sollen einen Ansatz haben, und komplexe Ansätze werden bevorzugt: Ma.tro.se `[ma.tʁoː.zə]`, nicht *`[mat.ʁoː.zə]`, We.ge `[veː.gə]` (F30). Auch der Glottalverschluss in `[ʔaːbɐ]` füllt den Ansatz (F14).

:::stufen Sonoritätshierarchie: zum Nukleus hin steigt die Sonorität (F33–34)
Plosive :: am wenigsten sonor
Frikative
Nasale
Liquide
Vokale :: am sonorsten, Silbengipfel
:::

- **Sonoritätsabfolgebeschränkung**: Von den Rändern zum Nukleus nimmt die Sonorität zu, zu den Rändern hin ab. Deshalb gibt es `[amt]` und `[alm]`, aber nicht *`[atm]` und *`[aml]` (F33, F42).

:::vergleich Komplexe Ansätze und Kodas im Deutschen (F36–39)
# Ansatz
- ✓ Obstruent + Sonorant: Blau, Traum, Pflaume
- ✓ selten Plosiv + Nasal: knapp, gnädig
- ✓ Frikativ + Plosiv nur mit `[s]`/`[ʃ]`: Skat, Spiel
- ✗ *dl, *tl, *sn, *sl, *fn (engl. Snack)
# Koda
- ✓ Sonorant + Obstruent: stark, Sumpf
- ✓ Liquid + Nasal: Film, Wurm
- ✓ Frikativ + Plosiv: Haft, acht, Ast
- ✗ *fk, *sk, *fp, *sp (engl. ask, wasp)
:::

- **Affrikaten** sind homorgan gebildete Plosiv-Frikativ-Abfolgen: `[pf]`, `[ts]`, `[tʃ]` (Topf, Hatz, Matsch). In der Koda würden sie die Sonoritätsabfolge verletzen, deshalb werten manche sie als **ein** Segment (umstritten) (F40).

### Ambisyllabizität
- Kippe `[kɪpə]` vs. Kiepe `[kiːpə]`: In Kippe ist `[p]` zugleich Koda der ersten und Ansatz der zweiten Silbe, ein **Silbengelenk** (keine Geminate wie ital. città) (F45–46).
- Betonte Silben müssen mindestens **zwei Reimpositionen** besetzen: Langvokal oder Kurzvokal mit Koda (F46).

### Andere Sprachen
- **Hawaiianisch** und **Japanisch** erlauben (fast) keine Koda: ticket → kikiki, Starbucks → sutābakkusu. Der eingefügte Vokal ist eine **Epenthese** (F48–49).
- Japanisch zählt **Moren** statt Silben: kekkon hat 2 Silben, aber 4 Moren (ke-k-ko-n) (F50).
- **Vokalharmonie** im Türkischen: dal – dal**lar**, diş – diş**ler**. Nach hinteren Vokalen *-lar*, nach vorderen *-ler* (F51).
""")

# ---------------------------------------------------------------- Karten
E.K("k01", "Wie wird die **Silbe** üblicherweise definiert?", "Als kleinste suprasegmentale Sprecheinheit.", 13)
E.K("k07", "Wofür steht das Zeichen **σ** (Sigma) in der Phonologie?", "Für die Silbe.", 18)
E.K("k02", "Was ist der **Nukleus** einer Silbe?", "Der Silbenkern, meist ein Vokal. Jede Silbe hat einen.", 13, paar=("Nukleus", "Silbenkern, meist ein Vokal"))
E.K("k03", "Was ist der **Ansatz** einer Silbe?", "Der Anfangsrand der Silbe (auch Onset oder Kopf).", 14, paar=("Ansatz", "Anfangsrand der Silbe"))
E.K("k04", "Was ist die **Koda** einer Silbe?", "Der Endrand der Silbe.", 14, paar=("Koda", "Endrand der Silbe"))
E.K("k05", "Was ist der **Reim** einer Silbe?", "Nukleus und Koda zusammen.", 14, paar=("Reim", "Nukleus + Koda"))
E.K("k06", "Was zeigen Reime wie Saum, Raum, Baum über die Silbe?", "Nukleus und Koda hängen eng zusammen (sie bilden den Reim), Ansatz und Nukleus nicht.", 17)
E.K("k12", "Wie lautet die **Sonoritätshierarchie**?", "Vokale > Liquide > Nasale > Frikative > Plosive.", 34)
E.K("k13", "Was besagt die **Sonoritätsabfolgebeschränkung**?", "Die Sonorität nimmt von den Silbenrändern zum Nukleus (Silbengipfel) hin zu und zu den Rändern hin ab.", 33)
E.K("k08", "Welche Regel verbindet Koda und Nukleus?", "Komplexe Koda verlangt einen einfachen Nukleus (ungespannter Kurzvokal). Komplexer Nukleus erlaubt keine oder höchstens eine einfache Koda.", 28)
E.K("k10", "Was ist die **Ansatzmaximierung**?", "Silben sollen einen Ansatz haben, und komplexe Ansätze werden einfacher Koda + einfachem Ansatz vorgezogen: Ma.tro.se, nicht *Mat.ro.se.", 30)
E.K("k11", "Welche Silben haben im Deutschen keinen Ansatz?", "Fast keine: Nur die zweiten Silben in Eigennamen wie Bea und Theo. Sonst füllt z. B. der Glottalverschluss den Ansatz (`[ʔaːbɐ]`).", "14, 30")
E.K("k09", "Welche Ausnahme gibt es bei überkomplexen Silben?", "Koronale Obstruenten `[s, t]` dürfen dazukommen: Mond `[moːnt]`, Obst, Haupt, oft bei Flexion: (du) steigst, (des) Arzts.", 29)
E.K("k14", "Welche komplexen Ansätze erlaubt das Deutsche?", "Obstruent + Sonorant (Blau, Traum), selten Plosiv + Nasal (knapp, gnädig), Plosiv + Frikativ (Pfau, Zunder), Frikativ + Plosiv nur mit `[s]`/`[ʃ]` (Skat, Spiel). Nicht: *dl, *tl, *sn, *fn.", "36–37")
E.K("k15", "Welche Abfolge gilt in komplexen Kodas?", "Liquid vor Nasal vor Obstruent (Wurm, Sumpf). Stimmlose koronale Obstruenten können beliebig folgen.", 38)
E.K("k16", "Was sind **Affrikaten**?", "Homorgan gebildete Plosiv-Frikativ-Abfolgen wie `[pf]`, `[ts]`, `[tʃ]` (Topf, Hatz, Matsch). Sie stehen im Ansatz und in der Koda.", 40)
E.K("k17", "Was ist ein **Silbengelenk** (Ambisyllabizität)?", "Ein Konsonant, der zugleich Koda der ersten und Ansatz der zweiten Silbe ist, z. B. `[p]` in Kippe.", 46)
E.K("k18", "Wie viele Reimpositionen muss eine betonte Silbe besetzen?", "Mindestens zwei: Langvokal oder Kurzvokal mit Koda.", 46)
E.K("k20", "Was ist eine **Mora**?", "Eine prosodische Einheit, bei der jede gleich lang ist, etwa im Japanischen. kekkon hat 2 Silben, aber 4 Moren.", 50)
E.K("k21", "Was ist **Vokalharmonie**?", "Vokale in einem Wort gleichen sich an, z. B. im Türkischen: Plural -lar nach hinteren, -ler nach vorderen Vokalen (dallar, dişler).", 51)
E.K("k19", "Warum wird engl. ticket im Hawaiianischen zu kikiki?", "Das Hawaiianische erlaubt keine Koda.", 48)

# ---------------------------------------------------------------- Aussagen
E.A("a01", "Jede Silbe hat eine Koda.", False,
    "Pflicht ist nur der Nukleus. Be.a hat eine zweite Silbe nur aus dem Nukleus.", 13)
E.A("a02", "Nukleus und Koda bilden zusammen den Reim.", True,
    "Deshalb reimen sich Saum, Raum und Baum.", 14)
E.A("a03", "Silben mit Langvokal dürfen beliebig komplexe Kodas haben.", False,
    "Komplexer Nukleus erlaubt keine oder höchstens eine einfache Koda, außer koronalen Obstruenten wie in Mond.", "28–29")
E.A("a04", "„Mond“ `[moːnt]` verstößt nicht gegen die Silbenregeln, weil `[t]` ein koronaler Obstruent ist.", True,
    "Koronale Obstruenten `[s, t]` dürfen im Reim überkomplexer Silben stehen.", 29)
E.A("a05", "Nach der Ansatzmaximierung wird „Matrose“ als `[mat.ʁoː.zə]` silbifiziert.", False,
    "Komplexe Ansätze werden bevorzugt: `[ma.tʁoː.zə]`.", 30)
E.A("a06", "Liquide sind sonorer als Nasale.", True,
    "Vokale > Liquide > Nasale > Frikative > Plosive.", 34)
E.A("a07", "Plosive sind die sonorsten Konsonanten.", False,
    "Plosive stehen in der Hierarchie ganz unten.", 34)
E.A("a08", "Die Silbe `[atm]` ist im Deutschen nicht möglich, weil die Sonorität in der Koda wieder ansteigen würde.", True,
    "Der Nasal `[m]` ist sonorer als der Plosiv `[t]`. In der Koda muss die Sonorität abnehmen.", 42)
E.A("a09", "Ansätze wie `[sn]` oder `[fn]` kommen in deutschen Erbwörtern vor.", False,
    "Sie fehlen im Deutschen (nur in Fremdwörtern wie Snack).", 36)
E.A("a10", "Frikativ + Plosiv ist im Ansatz nur mit `[s]` oder `[ʃ]` möglich, etwa in Spiel oder Stil.", True,
    "Eigentlich nimmt die Sonorität dabei zum Nukleus hin ab, deshalb ist die Abfolge sonst nicht erlaubt.", 37)
E.A("a11", "Dass Affrikaten ein einziges Segment sind, ist unumstritten.", False,
    "In manchen Darstellungen werden sie als ein Segment gewertet, das ist aber umstritten.", 40)
E.A("a12", "Das `[p]` in „Kippe“ ist eine Geminate wie das doppelte t in ital. città.", False,
    "Es ist ein Silbengelenk: ein Laut, der zu zwei Silben gehört, keine doppelte Artikulation.", 46)
E.A("a13", "Das Japanische erlaubt außer `/n/` und Geminaten keine Kodas.", True,
    "Daraus ergeben sich regelmäßige KV-, V- oder KVV-Silben.", 49)
E.A("a14", "Das japanische Wort kekkon hat zwei Silben und vier Moren.", True,
    "ke-k-ko-n: Jede Mora ist gleich lang.", 50)

# ---------------------------------------------------------------- Fragen
E.F("01", 3, "Kreuzen Sie alle Aussagen an, die für die Silbenstruktur des Wortes „Film“ `[fɪlm]` zutreffen.",
    ["Der Nukleus enthält einen Kurzvokal.",
     "Der Silbenreim enthält den Vokal im Nukleus und eine doppelt besetzte Koda.",
     "Die Sonorität der Laute `[l]` und `[m]` in der Koda ist höher als die des Frikativs im Ansatz.",
     "Das Wort ist zweisilbig.",
     "Der Ansatz enthält den Konsonanten `[f]` und den Vokal.",
     "Der Silbenreim enthält vier Einzellaute (Phone)."],
    "Aufgabe von einem alten Klausurbogen, gelöst nach den Folien: einsilbig, Ansatz `[f]`, Reim `[ɪlm]` (drei Laute) mit Kurzvokal und komplexer Koda. Liquide und Nasale sind sonorer als Frikative.", "14, 28, 34", r=3)
E.F("02", 3, "Welche Fantasiewörter könnten mögliche Wörter des Deutschen sein?",
    ["Tumpf", "Pfimp", "Bmakf", "Fpim", "Kanl"],
    "Tumpf und Pfimp halten die Sonoritätsabfolge ein. *Bmakf und *Fpim haben unmögliche Ansätze, *Kanl eine Koda, in der die Sonorität wieder steigt.", "55 (Lösung in V5, F10)", r=2)
E.F("03", 2, "Warum gibt es Silben wie `[amt]` und `[alm]`, aber nicht `[atm]` und `[aml]`?",
    ["In der Koda muss die Sonorität vom Nukleus weg abnehmen, bei `[tm]` und `[ml]` stiege sie wieder.",
     "In der Koda dürfen höchstens zwei Konsonanten stehen, ganz egal in welcher Reihenfolge.",
     "Nach einem ungespannten Kurzvokal darf in der Koda grundsätzlich kein Nasal stehen.",
     "`[t]` und `[m]` werden am selben Artikulationsort gebildet und schließen sich deshalb aus.",
     "Durch die Auslautverhärtung würde `[m]` am Silbenende stimmlos und kaum hörbar."],
    "Vokale > Liquide > Nasale > Frikative > Plosive. In der Koda muss die Sonorität abnehmen: `[m]` vor `[t]` geht, `[t]` vor `[m]` nicht.", 42)
E.F("04", 3, "Vergleichen Sie „Kippe“ `[kɪpə]` und „Kiepe“ `[kiːpə]`. Welche Aussagen treffen zu?",
    ["In „Kippe“ ist `[p]` ein Silbengelenk.",
     "In „Kippe“ gehört `[p]` zugleich zur Koda der ersten und zum Ansatz der zweiten Silbe.",
     "In „Kippe“ wird `[p]` doppelt artikuliert, wie in ital. città.",
     "In „Kiepe“ ist `[p]` ebenfalls ambisyllabisch.",
     "Silbengrenzen liegen immer genau zwischen zwei Segmenten."],
    "Die betonte erste Silbe von Kippe braucht neben dem Kurzvokal eine Koda, deshalb gehört `[p]` zu beiden Silben. In Kiepe füllt der Langvokal den Reim (eigene Schlussfolgerung aus F46).", "45–46", r=2)
E.F("05", 2, "Warum wird „Matrose“ als `[ma.tʁoː.zə]` und nicht als `[mat.ʁoː.zə]` silbifiziert?",
    ["Ansatzmaximierung: Ein komplexer Ansatz wird einfacher Koda plus einfachem Ansatz vorgezogen.",
     "Sonorität: `[t]` darf im Deutschen grundsätzlich nicht in der Koda einer betonten Silbe stehen.",
     "Auslautverhärtung: `[t]` am Silbenende würde stimmhaft werden und das Wort verändern.",
     "Ambisyllabizität: `[t]` ist ein Silbengelenk und gehört deshalb allein zur zweiten Silbe."],
    "Das ist das Beispiel der Vorlesung für die Ansatzmaximierung. `[t]` darf sehr wohl in der Koda stehen (Mond, Haft).", 30)
E.F("06", 3, "Welche Aussagen zu „Hanf“ `[hanf]`, „Rumpf“ `[ʁʊmpf]` und „Mond“ `[moːnt]` treffen zu?",
    ["„Hanf“ hat eine komplexe Koda und deshalb einen Kurzvokal.",
     "„Mond“ ist eine erlaubte Ausnahme, weil `[t]` ein koronaler Obstruent ist.",
     "„Rumpf“ verstößt gegen die Silbenregeln, weil die Koda drei Laute hat.",
     "*`[haːnf]` wäre ebenfalls ein mögliches Wort des Deutschen.",
     "Silben mit Langvokal haben im Deutschen nie eine Koda."],
    "Komplexe Koda verlangt einen Kurzvokal (Hanf, Rumpf). Nach Langvokal ist höchstens eine einfache Koda erlaubt, plus koronale Obstruenten wie in Mond.", "28–29", r=2)
E.F("07", 2, "Welche Konsonantenfolgen sind im Deutschen als komplexer Ansatz erlaubt?",
    ["`[bl]` wie in Blau", "`[ʃt]` wie in Steuer", "`[kn]` wie in knapp", "`[tl]`", "`[sn]`", "`[fn]`"],
    "Obstruent + Sonorant ist der Normalfall, Plosiv + Nasal selten, Frikativ + Plosiv nur mit `[s]`/`[ʃ]`. *tl, *sn und *fn gibt es nicht.", "36–37", r=3)
E.F("08", 2, "Welche Aussagen zu Affrikaten treffen zu?",
    ["Sie sind homorgan gebildete Plosiv-Frikativ-Abfolgen wie `[pf]` oder `[ts]`.",
     "Sie können im Ansatz und in der Koda vorkommen.",
     "In der Koda würden sie eigentlich die Sonoritätsabfolge verletzen.",
     "Sie bestehen aus Frikativ und Plosiv in dieser Reihenfolge.",
     "Dass sie ein einziges Segment sind, ist in der Forschung unumstritten."],
    "Erst Plosiv, dann Frikativ, am selben Ort gebildet. Weil sie in der Koda die Sonoritätsabfolge verletzen würden, werten manche sie als ein Segment, das ist umstritten.", 40, r=3)
E.F("09", 3, "Im Japanischen wird „Starbucks“ zu sutābakkusu. Welche Aussagen treffen zu?",
    ["Die eingefügten Vokale vermeiden konsonantische Kodas.",
     "Das Einfügen eines Stützvokals ist eine Epenthese.",
     "Das Japanische erlaubt beliebig komplexe Kodas.",
     "Es handelt sich um Vokalharmonie.",
     "Es handelt sich um eine Metathese."],
    "Japanisch erlaubt außer `/n/` und Geminaten keine Kodas, deshalb wird oft `/u/` eingefügt. Das Einfügen eines Lauts ist eine Epenthese.", 49, r=2)
E.F("10", 2, "Wie viele Silben und wie viele Moren hat das japanische Wort kekkon?",
    ["2 Silben, 4 Moren", "4 Silben, 2 Moren", "2 Silben, 2 Moren", "3 Silben, 4 Moren"],
    "ke-k-ko-n: Jede Mora ist gleich lang. Geminaten und Kodas zählen als eigene Moren.", 50)
E.F("11", 3, "Türkisch: dal – dallar (Zweig – Zweige), diş – dişler (Zahn – Zähne). Was zeigt sich hier?",
    ["Vokalharmonie: Die Pluralendung richtet sich nach dem Vokal des Stamms.",
     "Auslautverhärtung: Die Endung wird am Wortende stimmlos.",
     "Epenthese: In den Plural wird ein Stützvokal eingefügt.",
     "Freie Allophonie: -lar und -ler sind beliebig austauschbar."],
    "Nach hinteren Vokalen steht -lar, nach vorderen -ler. Die Varianten sind nicht frei austauschbar.", 51)
E.F("12", 2, "Saum, Raum und Baum reimen sich. Welche Teile der Silbe stimmen dabei überein?",
    ["Nukleus und Koda", "Ansatz und Nukleus", "Nur der Ansatz", "Nur die Koda"],
    "Nukleus und Koda bilden den Reim. Der Ansatz kann wechseln.", "14, 17")
E.F("13", 2, "Welche Aussagen über die Silbe treffen zu?",
    ["Jede Silbe hat mindestens einen Nukleus.",
     "Nukleus und Koda bilden zusammen den Reim.",
     "Jede Silbe hat eine Koda.",
     "Der Ansatz ist das sonorste Element der Silbe.",
     "Silben ohne Ansatz sind im Deutschen der Normalfall."],
    "Pflicht ist nur der Nukleus, er ist auch der Silbengipfel. Ansatzlose Silben gibt es im Deutschen fast nur in Namen wie Bea und Theo.", "13–14, 30, 33", r=2)

# ---------------------------------------------------------------- Reihenfolgen
E.R("r01", "Ordne die Lautklassen nach ihrer Sonorität, von der sonorsten zur am wenigsten sonoren.",
    ["Vokale", "Liquide", "Nasale", "Frikative", "Plosive"],
    "Das ist die Sonoritätshierarchie. Zum Nukleus hin steigt die Sonorität.", 34)
