# ATC-Simulation: Recherche ähnlicher Produkte

> Stand der Recherche 2026-09-27 · gehört zu `ATC-SIM-PLAN.md`
> Umfasst kommerzielle Konkurrenz (PC / mobil / Web), Open-Source-Projekte und Schwächen der anderen.

> **Nachtrag vom 2026-10-18**: Der Text bleibt als historische Recherche vom September stehen. Die Aussage „Im Web ist alles 2D, es gibt keine vergleichbaren 3D-Projekte“ ist zurückgezogen. Inzwischen fanden sich ein offenes Turmprojekt mit zwei Ansichten in Go + Three.js und ein Browserprodukt mit allen Arbeitsplätzen und Karriere. Zahlen zu Funktionen und Bewertungen gelten nicht als aktuell. Ergebnisse und Quellen: [Nachprüfung im Oktober](ATC-SIMILAR-PROJECTS-2026-10.md).

---

## 0. Ergebnis vorab

**1. Zwei Ansichten sind Voraussetzung und kein Vorsprung.**
Tower! Simulator 3 auf dem PC hat längst „3D-Turm + 2D-Oberfläche“, Unmatched ATC mobil „Dutzende 3D-Ansichten, darunter 6 im Flugzeug“, und Airport Control 27 vom September 2026 simuliert alles in 3D. **Was unser Plan als Verkaufsargument führt, ist in der Gattung Standard.**

**2. Die echte Lücke liegt im Web.**
PC und mobil haben ausgereifte Produkte mit zwei Ansichten. Im Web (atc-sim.com, ProjectATC, HTML5-Spiele) gibt es **nur 2D-Radar oder lockeres Linienziehen, kein ausgereiftes „3D-Turm + 2D-Radar“**. Das ist unser einziger klarer Ansatz.

**3. Die Obergrenze der Gattung ernst nehmen.**
Endless ATC hat den besten Ruf der Gattung, 97 % positiv, und auf Steam im Monatsmittel **12–15 Spieler gleichzeitig**. Guter Ruf, kleiner Markt. Kommerziell Vorsicht, als Referenz-, Firmen- oder Übungsprojekt hervorragend.

---

## 1. Kommerzielle Konkurrenz

| Produkt | Plattform | Ansicht | Realismus | Ruf | Wichtig |
|---|---|---|---|---|---|
| **Tower! Simulator 3** | PC | 3D-Turm + 2D-Oberfläche | hoch | Steam **68 %** (~1000 Bewertungen, gemischt) | FeelThere, 2022-12. 11 Flughäfen + 31 DLCs. Spracherkennung ist Aushängeschild und größter Kritikpunkt |
| **Endless ATC** | PC / Android | nur 2D-Radar | tiefe Mechanik, einfache Bedienung | Steam **97 %** (515 Bewertungen) | startgrid, 2017. 9 Flughäfen. **Nur 12–15 gleichzeitig** |
| **Unmatched ATC** | Android / Windows | viele 3D-Ansichten + 2D-Bedienung | mittel | **3,9 / 5** (165.000 Bewertungen) | Vector3D, seit 2015. **Über 10 Mio. Downloads**, mobil führend. UATC2026 in Arbeit |
| **Airport Control 27** | PC | nur 3D | hoch | erschien 2026-09-21, noch keine Wertung | **Chinesisches Team CCC Games**, Unity, davor Mini Airways. Details unten |
| **I Am an ATC 4** | PC | 3D + 2D | mittel | überdurchschnittlich | TechnoBrain, Japan. In Szenen gegliedert, Kritik: „wie ein Rätsel / kein Wiederspielwert“ |
| **Airport Madness 3D** | PC / mobil | 3D-Turm | locker | gut | Günstig, viele Flughäfen, macht Spaß. Vereinfachte Sprechgruppen |
| **ATC Ground Point** | PC | 2D | mittel | **3,3 / 5** (51 Bewertungen) | Nur Boden, sehr klein |
| **ATC Simulator 2 / ATCpro** | PC | 2D-Radar | hoch | alt | Veraltete Oberfläche, Kompatibilitätsprobleme |

### Im Blick behalten: Airport Control 27

Erschien am 21. September 2026 auf Steam, am ersten Tag schon 4.748 Mitglieder im Community-Hub. Unity. Verkaufsargumente:

- Echte Anlagen 1:1 (Fluggastbrücken, ILS/PAPI/Pistenlichter, Markierungen, Grenzen je Typ)
- **Zweisprachiger dynamischer Funk**: KI erzeugt Lotse und Rückmeldung passend zu deinen Anweisungen, Chinesisch und Englisch
- Vollständige SID-/STAR-/Anflugverfahren mit Höhen- und Tempovorgaben
- Viel Freiheit am Boden (Pushback-Ort, Folgen, Aufrollen und warten, Startabbruch, Schnellabrollen)
- **Echte Lackierungen** (andere meiden sie wegen Rechten) + Steam Workshop für Lackierungen, Typen, Flughäfen, Flugpläne
- 4K / Ultrawide

**Urteil**: Beim Realismus ist es an der Spitze und nutzt seine Vorteile bei echten Lackierungen. **Dort nicht frontal antreten.**

---

## 2. Open Source (nutzbare Grundlagen)

Der praktisch wertvollste Teil dieser Recherche.

### BlueSky: TU Delft, akademischer Standard

- Python 3 (numpy + pygame oder Qt/OpenGL), MIT-Lizenz, über 3000 Commits, aktiv
- Leistungsmodelle, FMS (LNAV / VNAV), Autopilot, **Konflikterkennung und -lösung**, Staffelung an Bord
- **Kompatibel mit BADA 3.x**; weltweite Navigations- und Flughafendaten; Szenarien als `.SCN` abspielbar
- Betrieb ohne Oberfläche, Massensimulation

→ **Beste Vorlage für Konflikterkennung und Leistungsmodelle.** Lieber dort nachlesen als neu herleiten.

### vice: mmp/vice, virtueller ATC-Simulator in Go

- Go + SDL2, noch im September 2026 aktualisiert
- Eigene Spracherkennung und -ausgabe, DME-Bögen, Tests über viele Szenarien

→ **Vorlage für Datenstrukturen von Luftraum und Verfahren, Sprechgruppen** sowie Technik der Sprache.

### Autonomous-ATC: BlueSky-Zweig mit Reinforcement Learning

- Tiefes Lernen mit mehreren Agenten für automatische Führung, mit Paper

→ Wenig nötig. Für „KI-Kopilot“ oder automatischen Verkehr gibt es hier Trainingsideen.

> Keins ist Webtechnik, sie lassen sich **nicht direkt zum Spiel umbauen**. Algorithmen und Daten sind übertragbar.

---

## 3. Stand im Web (unsere Chance)

| Produkt | Ansicht | Lage |
|---|---|---|
| atc-sim.com | 2D-Radar | Ohne Plugin, 4 Flughäfen (KORD / EHAM / KJFK / RJBB) |
| ProjectATC | 2D-Turm + Radar | Echte US-Flughäfen (KSAN gratis), Karriere mit 25 Aufgaben, Piloten machen Fehler |
| HTML5-Spiele | 2D, locker | Linien ziehen, Zusammenstöße vermeiden, kein Realismus |

**Fazit: Im Web gibt es kein ausgereiftes „3D-Turm + 2D-Radar“.** Vorhanden sind reines 2D oder lockeres Linienziehen.

Dazu löst das Web den größten Schmerz der Gattung: **den Download**. ATC will man „mal ausprobieren“, dafür lädt niemand 20 GB.

---

## 4. Schwächen der anderen = unsere Chancen

Diese Liste ist mehr wert als die Funktionstabelle, sie zeigt, wo sich gewinnen lässt.

| Problem | Beleg | Unsere Antwort |
|---|---|---|
| **Einstieg zu schwer, kein Tutorial** | Tower!3: „ohne PDF nicht spielbar“, Hilfe nur auf YouTube | **Schrittweise Einführung**: zuerst eine Landung, dann mehr |
| **Unzuverlässige Spracherkennung** | Tower!3 scheitert an ungewöhnlichen Rufzeichen, Akzenten, „taxi via“ | **Maus und Tastatur zuerst, Sprache optional**, nie Kernmechanik |
| **Unschöne Monetarisierung** | UATC: „ein Jahr bis zum nächsten Flughafen“, „Münzen verschwinden“ | **Kein Bezahlfortschritt.** Alles offen |
| **Kein Wiederspielwert** | I Am an ATC 4: „wie ein Fahrplanrätsel, danach tot“ | **Zufälliger Verkehr + anpassende Schwierigkeit** (schon im Plan) |
| **Wettrüsten beim Realismus** | Airport Control 27: 1:1 + echte Lackierungen + Workshop | **Bewusst aussteigen**, niedrige Hürde und Sofortspiel |
| **Veraltete Oberfläche / Kompatibilität** | ATC Simulator 2, ATCpro haben Probleme | Im Web gelöst, alte Browser beachten |

---

## 5. Folgen für den ursprünglichen Plan

Der Aufbau bleibt, die **Positionierung ändert sich**:

| Ursprünglich | Neu |
|---|---|
| „Unser Unterschied sind zwei Ansichten“ | Zwei Ansichten sind **Voraussetzung**. Unterschied: **Web ohne Hürde + zwei Ansichten + mittlerer Realismus** |
| Mittlerer Realismus | **Beibehalten und betonen.** Hoher Realismus ist durch Endless ATC / Tower!3 / Airport Control 27 besetzt |
| Zielgruppe Experten | **Neugierige ohne Erfahrung.** Experten holt man Endless ATC nicht weg |

**Empfohlene Position**: eher zugänglich (ohne die Mechanik aufzugeben) × starke 3D-Ansicht × sofort im Browser.

Dort steht nur Airport Madness 3D (Produkt aus der Zeit um 2015, altes Bild, zu stark vereinfacht). **Der Platz ist frei.**

---

## 6. In einem Satz

> Die Lücke liegt nicht im „Was“, sondern im „Für wen“.
> PC und mobil haben die Experten versorgt. **Frei ist der Platz im Web: Link öffnen, spielen, Flugzeuge landen sehen, ohne Vokabeln zu lernen.**

---

## Anhang: Quellen

- Steam-Seiten und Bewertungen (Tower! Simulator 3 / Endless ATC / Airport Control 27)
- Google Play und AppBrain (Unmatched Air Traffic Control)
- Offizieller Start Guide von FeelThere als PDF (Staffelung, Typklassen, Wirbelschleppen)
- GitHub: mmp/vice, TUDelft-CNS-ATM/bluesky
- Vergleich von flyawaysimulation, Neuheiten bei simulationdaily
