from hilfe import einheit

E = einheit("sb2", 1)
# Entfallene IDs (nicht neu vergeben): sb2-v1-k10, sb2-v1-k11, sb2-v1-k12, sb2-v1-k13, sb2-v1-a04, sb2-v1-a05, sb2-v1-a06, sb2-v1-04, sb2-v1-06, sb2-v1-07

E.recap("""
### Klausurrelevant: Das musst du können
- Die **vier Kompetenzbereiche** der KMK-Standards für die Lehrerbildung (2004) nennen: Unterrichten, Erziehen, Beurteilen, Innovieren, mit insgesamt 11 Kompetenzen (F7–9).
- Konkrete Beispiele aus dem Schulalltag dem richtigen Kompetenzbereich zuordnen.

### Bildungswissenschaften und KMK-Standards
- Bildungswissenschaften befassen sich mit **Bildungs- und Erziehungsprozessen, Bildungssystemen und deren Rahmenbedingungen** (KMK, 2004, S. 4). Beteiligt sind Erziehungswissenschaft, Pädagogische Psychologie sowie Soziologie und Politikwissenschaft (F7).
- Die KMK formuliert **vier Kompetenzbereiche mit insgesamt 11 Kompetenzen**: Unterrichten, Erziehen, Beurteilen, Innovieren (F8).

:::matrix Die beiden Kompetenzbereiche dieses Teils (KMK, 2004; F9–10)
 | Leitsatz | Kompetenzen
Erziehen | Lehrkräfte üben ihre Erziehungsaufgabe aus. | 4: Lebensbedingungen kennen, Entwicklung beeinflussen · 5: Werte und Normen vermitteln, selbstbestimmtes Urteilen unterstützen · 6: Lösungen für Schwierigkeiten und Konflikte finden
Innovieren | Lehrkräfte entwickeln Schule und eigene Kompetenzen weiter. | 9: Beruf als öffentliches Amt mit besonderer Verantwortung · 10: Beruf als ständige Lernaufgabe · 11: an schulischen Projekten mitwirken
:::
""")

# ---------------------------------------------------------------- Karten
E.K("k01", "Die Kultusministerkonferenz (KMK) hat formuliert, was Lehrkräfte in ihrer Ausbildung lernen sollen. Welche vier Kompetenzbereiche nennt sie (2004)?", "Unterrichten, Erziehen, Beurteilen, Innovieren. Zusammen sind das 11 Kompetenzen.", 8)
E.K("k02", "Kompetenzbereich **Erziehen**: Mit welchem Satz fasst die KMK ihn zusammen?", "Lehrerinnen und Lehrer üben ihre Erziehungsaufgabe aus. Dazu gehören die Kompetenzen 4 bis 6.", 9)
E.K("k03", "KMK-Bereich Erziehen, **Kompetenz 4**: Was sollen Lehrkräfte über ihre Schülerinnen und Schüler wissen, und was tun sie damit?", "Sie kennen die sozialen und kulturellen Lebensbedingungen der Kinder und nehmen in der Schule Einfluss auf deren individuelle Entwicklung.", 9, paar=("Kompetenz 4 (Erziehen)", "Lebensbedingungen kennen"))
E.K("k04", "KMK-Bereich Erziehen, **Kompetenz 5**: Was vermitteln Lehrkräfte, und was unterstützen sie?", "Sie vermitteln Werte und Normen und unterstützen selbstbestimmtes Urteilen und Handeln.", 9, paar=("Kompetenz 5 (Erziehen)", "Werte und Normen vermitteln"))
E.K("k05", "KMK-Bereich Erziehen, **Kompetenz 6**: Was leisten Lehrkräfte, wenn es Schwierigkeiten oder Streit gibt?", "Sie finden Lösungsansätze für Schwierigkeiten und Konflikte in Schule und Unterricht.", 9, paar=("Kompetenz 6 (Erziehen)", "Konflikte lösen"))
E.K("k06", "Kompetenzbereich **Innovieren**: Mit welchem Satz fasst die KMK ihn zusammen?", "Lehrerinnen und Lehrer entwickeln die Schule und ihre eigenen Kompetenzen ständig weiter. Dazu gehören die Kompetenzen 9 bis 11.", 10)
E.K("k07", "KMK-Bereich Innovieren, **Kompetenz 9**: Als was sollen Lehrkräfte ihren Beruf verstehen?", "Als öffentliches Amt mit besonderer Verantwortung und Verpflichtung. Sie sind sich der besonderen Anforderungen des Berufs bewusst.", 10, paar=("Kompetenz 9 (Innovieren)", "Beruf als öffentliches Amt"))
E.K("k08", "KMK-Bereich Innovieren, **Kompetenz 10**: Was bedeutet der Beruf für das eigene Lernen der Lehrkraft?", "Lehrkräfte verstehen ihren Beruf als ständige Lernaufgabe.", 10, paar=("Kompetenz 10 (Innovieren)", "Beruf als ständige Lernaufgabe"))
E.K("k09", "KMK-Bereich Innovieren, **Kompetenz 11**: Woran beteiligen sich Lehrkräfte an ihrer Schule?", "An der Planung und Umsetzung schulischer Projekte und Vorhaben.", 10, paar=("Kompetenz 11 (Innovieren)", "an Schulprojekten mitwirken"))

# ---------------------------------------------------------------- Aussagen
E.A("a01", "Die KMK-Standards umfassen vier Kompetenzbereiche mit insgesamt 11 Kompetenzen.", True,
    "Unterrichten, Erziehen, Beurteilen und Innovieren.", 8)
E.A("a02", "Werte und Normen zu vermitteln gehört zum Kompetenzbereich Innovieren.", False,
    "Das ist Kompetenz 5 im Bereich Erziehen.", 9)
E.A("a03", "Den Lehrberuf als ständige Lernaufgabe zu verstehen gehört zum Kompetenzbereich Innovieren.", True,
    "Das ist Kompetenz 10.", 10)

# ---------------------------------------------------------------- Fragen
E.F("01", 1, "In welche vier Kompetenzbereiche gliedern die KMK-Standards (2004) die Lehrerbildung?",
    ["Unterrichten, Erziehen, Beurteilen, Innovieren",
     "Unterrichten, Erziehen, Beraten, Verwalten",
     "Lehren, Lernen, Beurteilen, Fördern",
     "Unterrichten, Betreuen, Beurteilen, Integrieren"],
    "Die KMK nennt Unterrichten, Erziehen, Beurteilen und Innovieren mit zusammen 11 Kompetenzen.", 8)
E.F("02", 3, "Auf dem Schulhof streiten zwei Kinder heftig. Die Lehrerin bespricht den Streit mit ihnen und sucht mit beiden eine Lösung. Welchem KMK-Kompetenzbereich entspricht das?",
    ["Erziehen", "Unterrichten", "Beurteilen", "Innovieren"],
    "Lösungsansätze für Schwierigkeiten und Konflikte zu finden ist Kompetenz 6 im Bereich Erziehen.", 9)
E.F("03", 3, "Herr Sommer besucht jedes Jahr Fortbildungen, weil er seinen Beruf als ständige Lernaufgabe versteht. Welchem KMK-Kompetenzbereich entspricht das?",
    ["Innovieren", "Erziehen", "Unterrichten", "Beurteilen"],
    "Den Beruf als ständige Lernaufgabe zu verstehen ist Kompetenz 10 im Bereich Innovieren.", 10)
E.F("05", 3, "Eine Lehrerin sagt: „Ich habe ein öffentliches Amt und trage deshalb eine besondere Verantwortung.“ Welchem KMK-Kompetenzbereich ordnet die Vorlesung dieses Berufsverständnis zu?",
    ["Innovieren", "Erziehen", "Unterrichten", "Beurteilen"],
    "Kompetenz 9 („Beruf als öffentliches Amt mit besonderer Verantwortung“) gehört zum Bereich Innovieren, nicht zum Erziehen.", 10)
