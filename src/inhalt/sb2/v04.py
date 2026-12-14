from hilfe import einheit

E = einheit("sb2", 4)

E.recap("""
### Klausurrelevant: Das musst du können
- **Bildung als Allheilmittel?**: individuelle und gesellschaftliche Ziele, Zielkonflikte, kein perfektes Bildungssystem (F7–13).
- **Bildungs- und Sozialpolitik**: komplementär vs. substituierend; liberale, konservative, sozialdemokratische Wohlfahrtsstaaten; De-Kommodifizierung und Stratifizierung (F16–26).
- **Varieties of Capitalism**: liberale vs. koordinierte Marktwirtschaften; generelle vs. spezifische Qualifikation; institutionelle Komplementaritäten (F39–51).

### Bildung als Allheilmittel?
- Bildung wirkt vielfach positiv (F7): **individuell** höhere Löhne (Mincer, 1958), bessere Arbeitsbedingungen und geringere Arbeitslosigkeit (duale Ausbildung → geringe Jugendarbeitslosigkeit, Breen, 2005), mehr politische Partizipation (Mettler, 2002), sozialer Aufstieg, höhere Lebenserwartung. **Gesellschaftlich** mehr Wachstum (Barro, 2001), Zusammenhalt (Green et al., 2006), stabilere Demokratien.
- Aber es gibt **immer Zielkonflikte**:

:::vergleich Zwei Beispiele für Zielkonflikte (F9)
# Starke duale Ausbildung
- + niedrige Jugendarbeitslosigkeit, geringere Lohnungleichheit
- + „diversified quality production“ (Streeck)
- − höhere Bildungs- und Geschlechterungleichheit
- − anfälliger bei Deindustrialisierung
# Niedrige Studiengebühren
- + weniger Schulden, geringere Hürden, weniger Bildungsungleichheit
- − weniger Geld für die Hochschulen
- − höhere Steuern, gegebenenfalls „negative Umverteilung“
:::
- Weitere Zielkonflikte: niedrige öffentliche gegen niedrige private Kosten, hohes Enrollment gegen hohe Qualität (F10).
- **Fazit**: Es gibt **kein perfektes Bildungssystem**. Was maximiert werden soll, ist eine **normative**, keine wissenschaftliche Frage. Es bleibt immer politisch (F13).

### Bildungspolitik und Sozialpolitik
- Bildungssysteme lassen sich nur im Zusammenspiel mit dem Wohlfahrtsstaat verstehen. Nach Heidenheimer wirken beide **komplementär** (Skandinavien) oder **substituierend** (angelsächsisch: Bildung > Sozialpolitik, Kontinentaleuropa: Sozialpolitik > Bildung) (F16).

:::kette Von alten zu neuen sozialen Risiken (F21)
Industrielles Zeitalter :: „alte“ soziale Risiken
-> Antwort
Kompensierende Sozialpolitik
Postindustrielles Zeitalter :: „neue“ soziale Risiken
-> Antwort
Sozialinvestitionen :: Fähigkeiten schaffen, erhalten, mobilisieren
:::
- Bildungspolitik wird so zum **Kernbestandteil des modernen Wohlfahrtsstaats** (F21, F26).
- Esping-Andersen (1990): drei Welten, **sozialdemokratisch** (Skandinavien), **liberal** (angelsächsisch), **konservativ** (Kontinentaleuropa). Unterschieden nach **De-Kommodifizierung** (wie leicht man unabhängig vom Markt einen akzeptierten Lebensstandard erreicht) und **Stratifizierung** (wie der Staat Ungleichheit erzeugt) (F24).

### Bildung und Kapitalismus (Varieties of Capitalism)
:::vergleich Hall & Soskice (2001): zwei Spielarten des Kapitalismus (F39–51)
# Koordiniert (z. B. Deutschland)
- Logik: **Kooperation**
- duale Ausbildung, **spezifische** Skills
- starke Gewerkschaften, Mitbestimmung, Kündigungsschutz
- Hausbanken, „geduldiges Kapital“
- hohe soziale Sicherung
- **inkrementelle** Innovation
# Liberal (z. B. USA)
- Logik: **Markt**
- akademisch, „on the job“, **generelle** Skills
- schwache Gewerkschaften, hire and fire
- Kapitalmärkte, Shareholder
- niedrige soziale Sicherung
- **radikale** Innovation
:::
- **Institutionelle Komplementaritäten**: Die Institutionen verstärken sich gegenseitig. Deshalb lassen sich einzelne Institutionen wie die duale Ausbildung nicht einfach „verpflanzen“, und Reformen sind schwierig (F51–52).
- **Komparative Vorteile**: Keine Spielart ist besser, jede hat eigene Vor- und Nachteile (F51).
- Spezifische Skills lohnen sich nur, wenn die Investition **nicht riskant** ist, also bei hoher sozialer Sicherung (F48).
- Ursprung (Thelen, 2004): in koordinierten Ländern Industrialisierung unter autoritären Systemen mit eingebundenen Handwerksgilden, in liberalen unter liberaleren Systemen ohne (USA) oder mit zerstörten Gilden (UK) (F42).
""")

# ---------------------------------------------------------------- Karten
E.K("k08", "Was sind **Sozialinvestitionen**?", "Die Antwort auf „neue“ soziale Risiken im postindustriellen Zeitalter: Politik, die menschliche Fähigkeiten schafft, erhält und mobilisiert (Esping-Andersen, 2002; Garritzmann et al., 2017).", 21)
E.K("k18", "Was sind **institutionelle Komplementaritäten**?", "Das Funktionieren einer Institution beeinflusst das der anderen: Die Institutionen verstärken sich gegenseitig (Markt oder Kooperation).", 51)
E.K("k06", "Was heißt es, wenn Bildung und Sozialpolitik **komplementär** sind?", "Beides ist stark ausgebaut, zum Beispiel in Skandinavien.", 16, paar=("komplementär", "Bildung und Sozialpolitik stark"))
E.K("k07", "Was heißt es, wenn Bildung und Sozialpolitik **substituierend** wirken?", "Ein Land setzt auf eines statt auf das andere: angelsächsische Länder auf Bildung, kontinentaleuropäische auf Sozialpolitik.", 16, paar=("substituierend", "eines statt des anderen"))
E.K("k13", "Was kennzeichnet eine **koordinierte** Marktwirtschaft?", "Kooperation, duale Ausbildung, spezifische Skills, inkrementelle Innovation (zum Beispiel Deutschland).", 41, paar=("koordinierte Marktwirtschaft", "Kooperation, spezifische Skills"))
E.K("k14", "Was kennzeichnet eine **liberale** Marktwirtschaft?", "Markt, akademische Bildung, generelle Skills, radikale Innovation (zum Beispiel USA).", 41, paar=("liberale Marktwirtschaft", "Markt, generelle Skills"))
E.K("k15", "Wie unterscheiden sich die Arbeitsbeziehungen in koordinierten und liberalen Marktwirtschaften?", "Koordiniert: starke Gewerkschaften und Arbeitgeberverbände, Lohnverhandlung über der Unternehmensebene, Mitbestimmung, Kündigungsschutz. Liberal: schwache Gewerkschaften, Lohn auf Unternehmensebene, top-down, hire and fire.", 44)
E.K("k16", "Wie unterscheiden sich die Finanzsysteme koordinierter und liberaler Marktwirtschaften?", "Koordiniert: Hausbanken mit „geduldigem Kapital“, Stakeholder Capitalism. Liberal: Kapitalmärkte, Streubesitz, Shareholder Capitalism.", 46)
E.K("k09", "Welche drei Welten des Wohlfahrtskapitalismus unterscheidet Esping-Andersen (1990)?", "Sozialdemokratisch (Skandinavien), liberal (angelsächsische Länder), konservativ (Kontinentaleuropa).", 24)
E.K("k10", "Was bedeutet **De-Kommodifizierung** bei Esping-Andersen?", "Wie leicht man unabhängig vom Markt einen akzeptierten Lebensstandard erreicht.", 24, paar=("De-Kommodifizierung", "Lebensstandard unabhängig vom Markt"))
E.K("k11", "Was bedeutet **Stratifizierung** bei Esping-Andersen?", "Die Art, wie der Staat Ungleichheiten erzeugt.", 24, paar=("Stratifizierung", "wie der Staat Ungleichheit erzeugt"))
E.K("k12", "Was sind die drei Kernargumente von Varieties of Capitalism (Hall & Soskice, 2001)?", "1. Es gibt verschiedene Spielarten (koordinierte und liberale Marktwirtschaften). 2. Institutionen verstärken sich gegenseitig (institutionelle Komplementaritäten). 3. Keine Spielart ist besser (komparative Vorteile).", 39)
E.K("k17", "Wann investieren Beschäftigte in spezifische Skills?", "Wenn die Investition nicht riskant ist, also bei hoher sozialer Sicherung und Kündigungsschutz (De-Kommodifizierung).", 48)
E.K("k19", "Warum lässt sich die duale Ausbildung nicht einfach in ein anderes Land „verpflanzen“?", "Weil sie von anderen Institutionen abhängt (Kooperation der Sozialpartner, Kündigungsschutz, soziale Sicherung). Ohne diese Komplementaritäten fehlen die Anreize.", 52)
E.K("k20", "Woher kommen die Unterschiede in der Berufsbildung (Thelen, 2004)?", "Koordinierte Länder industrialisierten unter autoritären Systemen, Handwerksgilden waren eingebunden. In liberalen Ländern waren Gilden nicht entwickelt (USA) oder zerstört (UK), es gab Klassenkonflikte.", 42)
E.K("k01", "Welche positiven Effekte hat Bildung für den Einzelnen?", "Höhere Löhne (Mincer, 1958), bessere Arbeitsbedingungen und geringere Arbeitslosigkeit (Breen, 2005), mehr politische Partizipation (Mettler, 2002), sozialer Aufstieg, höhere Lebenserwartung.", 7)
E.K("k02", "Welche positiven Effekte hat Bildung für ein Land?", "Mehr Wachstum (Barro, 2001), gesellschaftlicher Zusammenhalt (Green et al., 2006), stabilere Demokratien.", 7)
E.K("k03", "Welche Vor- und Nachteile hat eine starke duale Ausbildung?", "Vorteile: niedrige Jugendarbeitslosigkeit, geringere Lohnungleichheit, „diversified quality production“. Nachteile: höhere Bildungs- und Geschlechterungleichheit, anfälliger bei Deindustrialisierung.", 9)
E.K("k04", "Welche Vor- und Nachteile haben niedrige Studiengebühren?", "Vorteile: weniger Verschuldung, geringere Hürden für einkommensschwächere und bildungsfernere Familien, weniger Bildungsungleichheit. Nachteile: weniger Geld für Hochschulen, höhere Steuern, gegebenenfalls „negative Umverteilung“.", 9)
E.K("k05", "Gibt es das perfekte Bildungssystem?", "Nein. Es gibt immer Zielkonflikte. Was maximiert werden soll, ist eine normative und keine wissenschaftliche Frage, sie bleibt politisch.", 13)

# ---------------------------------------------------------------- Aussagen
E.A("a01", "Eine starke duale Ausbildung geht mit niedriger Jugendarbeitslosigkeit einher.", True,
    "Das ist einer ihrer Vorteile (Breen, 2005).", "7, 9")
E.A("a02", "Eine starke duale Ausbildung geht mit geringerer Bildungsungleichheit einher.", False,
    "Sie geht mit höherer Bildungs- und Geschlechterungleichheit einher.", 9)
E.A("a03", "Welches Bildungssystem das beste ist, kann die Wissenschaft eindeutig beantworten.", False,
    "Es hängt davon ab, was maximiert werden soll. Das ist eine normative Frage.", 13)
E.A("a04", "In Skandinavien wirken Bildungs- und Sozialpolitik komplementär.", True,
    "In angelsächsischen Ländern und Kontinentaleuropa wirken sie eher substituierend.", 16)
E.A("a05", "Sozialinvestitionen sind die Antwort auf die „alten“ sozialen Risiken des Industriezeitalters.", False,
    "Auf alte Risiken antwortet kompensierende Sozialpolitik, Sozialinvestitionen antworten auf neue Risiken.", 21)
E.A("a06", "Nach Varieties of Capitalism ist die koordinierte Marktwirtschaft der liberalen überlegen.", False,
    "Keine Spielart ist besser. Beide haben komparative Vorteile.", 51)
E.A("a07", "Radikale Innovation ist in liberalen Marktwirtschaften besser möglich.", True,
    "Durch generelle Skills, hire and fire, top-down Management und Kapitalmarktfinanzierung.", 51)
E.A("a08", "In liberalen Marktwirtschaften gibt es starke betriebliche Mitbestimmung.", False,
    "Mitbestimmung (Betriebsrat, Aufsichtsrat) kennzeichnet koordinierte Marktwirtschaften.", 44)
E.A("a09", "Hohe soziale Sicherung schafft Anreize, in spezifische Skills zu investieren.", True,
    "Spezifische Skills lohnen sich nur, wenn die Investition nicht riskant ist.", 48)
E.A("a10", "Niedrige Studiengebühren haben laut Vorlesung keinerlei Nachteile.", False,
    "Weniger Geld für die Hochschulen, höhere Steuern und gegebenenfalls negative Umverteilung.", 9)
E.A("a11", "Neben koordinierten und liberalen gibt es weitere Spielarten, etwa abhängige Marktwirtschaften in Mittel- und Osteuropa.", True,
    "Außerdem hierarchische (Lateinamerika), netzwerkbasierte (Nordostasien) und staatlich geführte (China, Südasien).", 53)

# ---------------------------------------------------------------- Fragen
E.F("01", 2, "Was ist das Zwischenfazit der Vorlesung zur Frage nach dem perfekten Bildungssystem?",
    ["Es gibt keins: Es gibt immer Zielkonflikte, und die Ziele zu wählen ist eine normative Frage.",
     "Es ist das skandinavische System, weil es Bildung und Sozialpolitik verbindet.",
     "Es ist erreichbar, wenn ein Land genug Geld für Bildung ausgibt.",
     "Die Wissenschaft kann eindeutig bestimmen, welches System optimal ist."],
    "Bildung hat viele positive Effekte, aber es gibt immer Zielkonflikte. Was maximiert werden soll, bleibt politisch.", 13)
E.F("02", 3, "Ein Land mit starker dualer Ausbildung freut sich über niedrige Jugendarbeitslosigkeit. Welcher Nachteil ist laut Vorlesung damit verbunden?",
    ["Höhere Bildungs- und Geschlechterungleichheit",
     "Höhere Lohnungleichheit zwischen den Beschäftigten",
     "Geringere „diversified quality production“",
     "Mehr Verschuldung der Auszubildenden"],
    "Die duale Ausbildung senkt Jugendarbeitslosigkeit und Lohnungleichheit, erhöht aber Bildungs- und Geschlechterungleichheit und ist anfälliger bei Deindustrialisierung.", 9)
E.F("03", 2, "Worauf antwortet die Politik der Sozialinvestitionen?",
    ["Auf neue soziale Risiken im postindustriellen Zeitalter",
     "Auf alte soziale Risiken im industriellen Zeitalter",
     "Auf sinkende Steuereinnahmen durch die Globalisierung",
     "Auf zu hohe Studiengebühren in liberalen Ländern"],
    "Alte Risiken werden kompensierend abgesichert, neue Risiken mit Sozialinvestitionen, die Fähigkeiten schaffen und mobilisieren.", 21)
E.F("04", 2, "Wie wirken Bildungs- und Sozialpolitik in Skandinavien zusammen?",
    ["Komplementär: Beide sind stark ausgebaut.",
     "Substituierend: Bildung statt Sozialpolitik.",
     "Substituierend: Sozialpolitik statt Bildung.",
     "Unabhängig: Sie beeinflussen sich nicht."],
    "Skandinavien setzt auf beides (komplementär). Angelsächsische Länder setzen eher auf Bildung, Kontinentaleuropa eher auf Sozialpolitik.", 16)
E.F("05", 3, "Ein Land schafft die Studiengebühren ab. Welcher Nachteil kann laut Vorlesung entstehen?",
    ["Den Hochschulen fehlt Geld, und die Steuern steigen.",
     "Kinder aus ärmeren Familien studieren seltener als vorher.",
     "Studierende verschulden sich stärker als zuvor.",
     "Die Bildungsungleichheit zwischen Familien wächst."],
    "Niedrige Gebühren senken Schulden, Hürden und Ungleichheit. Der Zielkonflikt: weniger Geld im System, höhere Steuern, gegebenenfalls negative Umverteilung.", 9)
E.F("06", 3, "In einem Land gibt es starke Gewerkschaften, Betriebsräte, Hausbanken mit „geduldigem Kapital“ und eine duale Ausbildung. Welche Spielart des Kapitalismus liegt vor?",
    ["Koordinierte Marktwirtschaft", "Liberale Marktwirtschaft", "Abhängige Marktwirtschaft", "Staatlich geführte Marktwirtschaft"],
    "Kooperation von Sozialpartnern, Mitbestimmung, Hausbanken und spezifische Skills kennzeichnen koordinierte Marktwirtschaften wie Deutschland.", "41–46")
E.F("07", 3, "In einer Region gibt es vor allem akademische Bildung, hire and fire und Finanzierung über Kapitalmärkte. Welche Art von Innovation ist dort nach Hall und Soskice (2001) besonders gut möglich?",
    ["Radikale Innovation", "Inkrementelle Innovation", "Diversified quality production", "Gar keine Innovation"],
    "Generelle Skills, hire and fire und Kapitalmärkte begünstigen radikale Innovation (liberale Marktwirtschaft). Inkrementelle Innovation und Qualitätsproduktion gehören zur koordinierten.", 51)
E.F("08", 3, "Ein US-Bundesstaat will die deutsche duale Ausbildung übernehmen. Warum wird das nach Varieties of Capitalism schwierig?",
    ["Weil sich Institutionen gegenseitig verstärken und die nötigen Partnerinstitutionen fehlen",
     "Weil die duale Ausbildung schlechtere Ergebnisse bringt als akademische Bildung",
     "Weil die USA für eine duale Ausbildung zu wenig Geld ausgeben können",
     "Weil der Föderalismus in den USA jede Bildungsreform verbietet"],
    "Institutionelle Komplementaritäten: Ohne Kooperation der Sozialpartner, Kündigungsschutz und soziale Sicherung fehlen die Anreize. Keine Spielart ist an sich besser.", "51–52")
E.F("09", 2, "Was meint De-Kommodifizierung bei Esping-Andersen (1990)?",
    ["Wie leicht man unabhängig vom Markt einen akzeptierten Lebensstandard erreicht",
     "Wie der Staat durch seine Sozialpolitik Ungleichheiten erzeugt",
     "Wie hoch der Anteil privater Ausgaben an den Bildungsausgaben ist",
     "Wie stark der Staat sich aus der Finanzierung von Bildung zurückzieht"],
    "De-Kommodifizierung misst die Unabhängigkeit vom Markt. Wie der Staat Ungleichheit erzeugt, ist Stratifizierung.", 24)
E.F("10", 2, "Warum investieren Beschäftigte in koordinierten Marktwirtschaften eher in spezifische Skills?",
    ["Hohe soziale Sicherung und Kündigungsschutz machen die Investition weniger riskant.",
     "Hire and fire belohnt Beschäftigte, die sich auf eine Tätigkeit spezialisieren.",
     "Kapitalmärkte finanzieren die Ausbildung jedes einzelnen Beschäftigten.",
     "Akademische Bildung vermittelt dort vor allem betriebsspezifisches Wissen."],
    "Spezifische Skills lohnen sich nur, wenn die Investition sicher ist. Soziale Sicherung und Kündigungsschutz sorgen dafür.", 48)
E.F("11", 2, "Wie erklärt Thelen (2004), dass sich die Berufsbildung in Deutschland und den USA so unterschiedlich entwickelt hat?",
    ["Durch die Geschichte: eingebundene Handwerksgilden in Deutschland, kaum Gilden in den USA",
     "Durch die Höhe der Bildungsausgaben, die in den USA schon immer niedriger waren",
     "Durch den Einfluss der OECD, die in Deutschland früher aktiv wurde",
     "Durch das Wahlsystem, weil Mehrheitswahl duale Ausbildung verbietet"],
    "In koordinierten Ländern verlief die Industrialisierung unter autoritären Systemen mit eingebundenen Gilden. In den USA gab es kaum Gilden, in Großbritannien wurden sie zerstört.", 42)

# --- Ergänzung 14.12.2026: mehr Prüfungsfragen ---
E.F("z10", 2, 'Welche positiven Effekte von Bildung nennt die Vorlesung auf Individualebene?', ['Höhere Löhne, geringere Arbeitslosigkeit, mehr politische Partizipation, sozialer Aufstieg, höhere Lebenserwartung', 'Nur höhere Steuern', 'Nur bessere Noten', 'Keine messbaren Effekte'], 'Folie 7. Auf Länderebene: Wachstum, Zusammenhalt, stabilere Demokratien. Aber: Bildung ist kein Allheilmittel.', 7)
E.F("z11", 2, 'Was zeigt das Beispiel der dualen Ausbildung beim Thema Zielkonflikte?', ['Niedrige Jugendarbeitslosigkeit und Lohnungleichheit, aber höhere Bildungs- und Geschlechterungleichheit und Anfälligkeit für Deindustrialisierung', 'Nur Vorteile', 'Nur Nachteile', 'Keine Konflikte'], 'Folie 9.', 9)
E.F("z12", 2, 'Welche Schlussfolgerung zieht die Vorlesung zum „perfekten Bildungssystem“?', ['Es gibt keins; Bildung hat viele positive Effekte, aber immer Zielkonflikte', 'Das perfekte System ist die duale Ausbildung', 'Das perfekte System ist das amerikanische', 'Es gibt eins, es muss nur gefunden werden'], 'Folie 13.', 13)
E.F("z13", 2, 'Was unterscheidet „alte“ von „neuen“ sozialen Risiken?', ['Alte: industrielles Zeitalter, kompensierende Sozialpolitik. Neue: postindustriell, Sozialinvestitionen in Humankapital', 'Alte: Sozialinvestitionen; neue: Kompensation', 'Es gibt keinen Unterschied', 'Alte Risiken sind Digitalisierung'], 'Folie 21 (Esping-Andersen 2002; Morel, Palier, Palme 2012).', 21)
E.F("z14", 2, 'Was kennzeichnet Sozialinvestitionen?', ['Sie zielen darauf, menschliche Fähigkeiten zu schaffen, zu erhalten und zu mobilisieren; Bildungspolitik ist ein Kernbestandteil des modernen Wohlfahrtsstaats', 'Sie kompensieren nur Einkommensverluste', 'Sie ersetzen die Bildungspolitik', 'Sie gelten nur für Rentner'], 'Folie 21.', 21)
E.F("z15", 2, 'Welche drei Welten des Wohlfahrtskapitalismus unterscheidet Esping-Andersen (1990)?', ['Sozialdemokratisch (Skandinavien), liberal (angelsächsische Länder), konservativ (Kontinentaleuropa)', 'Kommunistisch, liberal, religiös', 'Armut, Mittelstand, Reichtum', 'Nord, Süd, Ost'], 'Folie 24.', 24)
E.F("z16", 2, 'Was bedeutet De-Kommodifizierung?', ['Wie leicht Individuen einen sozial akzeptierten Lebensstandard unabhängig vom Markt erreichen können', 'Der Verkauf von Waren', 'Die Abschaffung von Schulen', 'Die Erhöhung von Steuern'], 'Folie 24. Stratifizierung: Art und Weise, wie der Staat Ungleichheiten erzeugt.', 24)
E.F("z17", 2, 'Welche Aussage zu den Spielarten des Kapitalismus (Hall & Soskice, 2001) stimmt?', ['Es gibt koordinierte (z. B. Deutschland) und liberale (z. B. USA) Marktwirtschaften; keine ist grundsätzlich besser', 'Es gibt nur einen Kapitalismus', 'Koordinierte sind immer besser', 'Liberale sind immer besser'], 'Folien 34, 39, 51.', 34)
E.F("z18", 3, 'Welche Ausbildungs- und Skill-Struktur gehört zu koordinierten Marktwirtschaften?', ['Duale Ausbildung, geringere Akademisierung, spezifische Skills, inkrementelle Innovation (diversified quality production)', 'On-the-job-Training und generelle Skills', 'Kaum berufliche Bildung', 'Radikale Innovation durch Märkte'], 'Folie 41. Liberale: kaum berufliche Bildung, akademische Bildung, generelle Skills, radikale Innovation.', 41)
E.F("z19", 2, 'Welche Arbeitsbeziehungen kennzeichnen koordinierte Marktwirtschaften?', ['Starke Gewerkschaften und Arbeitgeberverbände, Lohnverhandlung oberhalb der Unternehmensebene, Mitbestimmung, Kündigungsschutz', 'Schwache Gewerkschaften, Hire-and-fire', 'Lohnaushandlung nur im Unternehmen', 'Keine Mitbestimmung'], 'Folie 44.', 44)
E.F("z20", 2, 'Was kennzeichnet das Finanzsystem koordinierter und liberaler Marktwirtschaften?', ['Koordiniert: geduldiges Kapital (Hausbanken), Stakeholder capitalism. Liberal: Kapitalmärkte, Streubesitz, Shareholder capitalism', 'Koordiniert: Shareholder capitalism; liberal: Hausbanken', 'Beide gleich', 'Beide ohne Banken'], 'Folie 46.', 46)
E.F("z21", 3, 'Warum beeinflusst das Sozialsystem die Bereitschaft, in spezifische Skills zu investieren?', ['Hohe soziale Sicherung (Dekommodifizierung) macht spezifische Investitionen weniger riskant; niedrige Sicherung setzt Anreize für generelle Skills', 'Gar nicht', 'Niedrige Sicherung setzt Anreize für spezifische Skills', 'Hohe Sicherung verhindert jede Ausbildung'], 'Folie 48.', 48)
E.F("z22", 2, 'Was sind institutionelle Komplementaritäten?', ['Das Funktionieren einer Institution beeinflusst das Funktionieren der anderen; Institutionen verstärken sich gegenseitig', 'Institutionen arbeiten unabhängig', 'Institutionen widersprechen sich immer', 'Institutionen sind nur gesetzlich'], 'Folie 51.', 51)
E.K("kz10", 'Koordinierte vs. liberale Marktwirtschaft: Bildung?', 'Koordiniert: duale Ausbildung, spezifische Skills. Liberal: akademische Bildung, generelle Skills.', 41)
E.K("kz11", 'Spezifische vs. generelle Skills?', 'Spezifisch: auf Betrieb/Beruf zugeschnitten (koordiniert). Generell: breit einsetzbar (liberal).', 41)
E.K("kz12", 'Stakeholder vs. Shareholder capitalism?', 'Stakeholder: koordiniert, geduldiges Kapital. Shareholder: liberal, Kapitalmärkte.', 46)
E.K("kz13", 'Alte vs. neue soziale Risiken?', 'Alte: Kompensation. Neue: Sozialinvestitionen (Bildung).', 21)
E.K("kz14", 'Institutionelle Komplementarität?', 'Institutionen (Bildung, Arbeit, Finanzen, Soziales) stützen sich gegenseitig.', 51)
E.A("az10", 'Bildung ist ein Allheilmittel für alle sozialen Probleme.', False, 'Nein; Zielkonflikte bleiben (F13).', 13)
E.A("az11", 'Koordinierte Marktwirtschaften haben starke Gewerkschaften und Mitbestimmung.', True, 'Folie 44.', 44)
E.A("az12", 'Liberale Marktwirtschaften setzen auf Hire-and-fire und generelle Skills.', True, 'Folien 41, 44.', 44)
E.A("az13", 'Keine Spielart des Kapitalismus ist grundsätzlich besser.', True, 'Folie 51 (komparative Vorteile).', 51)
