# Lotsenspiel v1: Plan für den Neuanfang

> 2026-10-18 · Status: wartet auf Prüfung durch zz
> Alte Umsetzung und Dokumente (`ATC-SIM-PLAN.md` / `ATC-AC27-BENCHMARK.md` / `ATC-COMPETITOR-SCAN.md`) dienen nicht als Codebasis, nur als **Protokoll der Fehler**. Der alte Code ist gelöscht und wird nicht wiederhergestellt.
> Einziger harter Beleg sind die zwei Videos zu „Airport Control 27“ in `refs/` (Trailer 145 s + Spielszenen 75 s). `refs/bluesky` und `refs/vice` sind nur Vorbild für Algorithmen und Fachstruktur.

---

## 0. Entscheidungen im Überblick

| Punkt | Entscheidung |
|---|---|
| Gattung | Alle Plätze, ganzer Ablauf (Luft + Boden), mittlerer Realismus, einfache Bedienung |
| Plattform | Browser ohne Installation, Desktop zuerst (≥1280×720) |
| Technik | TypeScript + Vite; 3D mit three.js; Oberfläche mit React (Begründung §5.3) |
| Form | **Arbeitsplatz mit beweglichen Fenstern** über der 3D-Ansicht, kein festes HUD |
| Knappe Ressource | Die Piste ist die einzige exklusive Ressource, der Boden der Engpass. Spannung entsteht aus der Reihenfolge |
| Aufbau | Schichten von 60 Spielminuten mit Bewertung, Endlosmodus später |
| Erster Flughafen | Erfunden (datengetrieben, erweiterbar), kein echter 1:1 |
| Nicht dabei | Spracherkennung, Mehrspieler, echte Lackierungen, volle Flugdynamik, mobil, 1:1-Modelle |
| Reihenfolge | **3D und Spiel gemeinsam** (Entscheidung vom 2026-10-18, ersetzt „erst 2D, dann 3D“): Hauptansicht von Anfang an 3D, 2D nur als Bodenkarte |
| Erste Lieferung | Eine vollständig spielbare Schicht mit Landungen und Starts, 2 Schichten insgesamt |

---

## 1. Drei Erkenntnisse aus den Videos (bestimmen die Richtung)

Beide Videos wurden alle 3–5 Sekunden als Einzelbild geprüft. Alles Folgende ist im Bild belegt und nicht vermutet.

### 1.1 Das Produkt ist der Arbeitsplatz, 3D ist die Kulisse

Im Spiel sind 6 Arten beweglicher Fenster gleichzeitig offen, alle verschieb- und skalierbar, es gibt sogar „Fenster bearbeiten“:

| Fenster | Inhalt | Beleg |
|---|---|---|
| Bodenkarte | Grundriss, Flugzeugsymbole, Rollwegnamen (H2/H9/H10…), blaue/rote Markierungen, Route ziehen | Spielszene 00:15 / 00:20 |
| Luftraumradar | Schwarz, Schilder (Rufzeichen+Höhe+Trend), Ringe, auch sehr klein nutzbar | 00:50 oben rechts |
| Funkprotokoll | `[09:45:38] [GND] → [UAL8844]` in beide Richtungen, mit Frequenzwechsel | 00:55 unten links |
| Flugliste | Nach Platz (Knöpfe GND / TWR / APP mit Zahl), eine Karte je Flug, farbig | unten rechts |
| Befehlsleiste | Nach Auswahl 2–4 **Sprechgruppen** | 00:20 „Durchstarten / Landefreigabe zurücknehmen / Abrollweg wählen“ |
| Flugkarte | Rufzeichen, Typ, Plan/Ist, Position, Piste, Zustand, Entfernung, Tempo, Höhe | unten Mitte |

In der 3D-Ansicht dazwischen ist ein Flugzeug nur eine Silhouette mit türkisem Schild. **90 % der Bedienung geschieht in Fenstern, 3D liefert Raumgefühl und Stimmung.** Genau umgekehrt zu unserer früheren Idee der „Hauptansicht“.

### 1.2 Die Hälfte spielt am Boden, und dort ist der Engpass

Die ganze Kette: Pushback (Nase nach Süd/Nord) → **Rollroute zeichnen** (Karte zeigt `N_B_A_A14`) → folgen / anhalten / warten / Piste kreuzen → vor der Piste warten → Startfreigabe mit Wind → Start → Übergabe. Umgekehrt nach der Landung: Abrollweg (etwa Schnellabrollweg B3) → Vorbeifahrt abwarten → Boden rufen → zur Position.

Der Boden macht Spaß, weil er die **Piste vom Landepunkt zur einzigen gemeinsamen Ressource** macht: Landen, Starten und Kreuzen streiten um denselben Belag. Erst dadurch hat Reihenfolge einen Preis.

### 1.3 Die Befehlsleiste ist die Sprache des Spielers, kein Formular

Die Optionen sind Sprechgruppen: `Durchstarten`, `Pushback und Anlassen frei, Nase nach Süden`, `Über B3 abrollen`, `Vor der Piste halten`. Lesen heißt lernen. Das ist die wichtigste Quelle des Lotsengefühls und kostet nichts (Oberfläche + Zustandszuordnung).

> **Korrektur am alten Plan**: „3D-Turm + 2D-Radar“ galt als Schutzwall, das ist falsch (Tower!3 und Unmatched ATC haben das standardmäßig). Schwer und unterscheidend sind **Arbeitsplatz + situationsabhängige Befehle + Boden**, alle ohne großen Grafikaufwand.

---

## 2. Positionierung und Grenzen

**Ein Satz**: Ein Flughafen, den man auf einer Webseite sofort leiten kann: sichtbare Landungen und Starts, keine Vokabeln, aber volle Mechanik.

- Zielgruppe: Neugierige ohne Erfahrung. Experten bleiben bei Endless ATC.
- Unterschied: Web ohne Hürde × ganzer Ablauf mit Boden × Arbeitsplatz. PC und mobil sind besetzt, im Web fehlt ein ausgereiftes Produkt.
- Obergrenze akzeptieren: Endless ATC hat 97 % Lob, aber 12–15 Spieler auf Steam. Referenz- oder internes Projekt, kein Geschäft.

**Nicht dabei**: Spracherkennung und gesprochener Funk (Schwachpunkt von Tower!3), Freischalten gegen Geld (Kritik an UATC), Anlagen 1:1 und echte Lackierungen (Gebiet von AC27), volle Flugdynamik, Mehrspieler, mobil.

---

## 3. Spielentwurf

### 3.1 Was ist eine Runde

Eine Runde = **eine Schicht**, 60 Spielminuten. Am Anfang liegt der Flugplan vor (Ankünfte/Abflüge mit Sollzeit), vom ruhigen Morgen bis zur Spitze.

| Element | Entwurf |
|---|---|
| Zeit | 1x = 10 reale Sekunden je Spielminute (60 Minuten ≈ 10 reale); 1/2/4/8-fach, Pause |
| Ende | Nach Ablauf Bewertung S/A/B/C aus Bewegungen + Verstößen |
| Schichten | 5 Stufen: ① 1 Landung ② 3 gemischt ③ Boden wird voll ④ Wind → Pistenwechsel ⑤ Spitze mit zwei Pisten |
| Zufall | Flugplan aus Seed, Wetter und Flusssteuerung leicht zufällig; gleicher Seed = gleiches Ergebnis (für Wiederholung und Abstimmung) |
| Scheitern | Kein hartes Ende, nur schlechtere Note; falsche Piste, Staffelungsverlust, Eindringen zählen als Verstoß |

> Schichten statt Endlosmodus: Anfang, Ende und unterschiedliche Noten geben Anlass zur Wiederholung. Endlos wird nach Schicht 6 freigeschaltet.

### 3.2 Kernschleife und Spannung

```
Flugplan (vorab lesbar) → Reihenfolge planen (wer landet, wer geht) → Anweisung (Rückmeldung verzögert)
        ↑                                                              ↓
   Note / Auswertung ←── Ereignisse (Landung, Start, Verstoß, Durchstarten) ←── Welt läuft mit 10 Hz
```

Spannung kommt nur von drei Stellen, alle um die Piste:

1. **Reihenfolge im Anflug**: zwei gleichzeitig, wer zuerst? Der zweite länger führen oder warten lassen?
2. **Schlange am Boden**: Die Pushback-Reihenfolge bestimmt, wer zuerst an der Piste ist. Ist der Vordermann langsam, staut es sich
3. **Gemeinsame Piste**: Start, Landung und Kreuzen schließen sich aus. Wer dem einen gibt, muss dem anderen absagen

### 3.3 Plätze und Übergaben

Drei Plätze **GND / TWR / APP**, alle von einer Person geführt. Ein Platz ist **Ansicht + Befehlsgruppe**, kein eigener Spieler.

- Übergaben sind Spiel und kein Rauschen: Anflug geordnet → Turm → Landefreigabe → nach der Landung Boden → Abrollweg und Rollen. Zu frühe Übergaben weist die Crew zurück, Punktabzug, aber korrigierbar.
- Jeder Platz zeigt nur seine Befehle, damit niemand zwischen zu vielen Knöpfen rätselt.
- Der Frequenzwechsel erscheint im Funk (`Rufen Sie Turm 118.1`). Wichtige Inszenierung, fast kostenlos.

### 3.4 Befehle je Platz

| Platz | Befehle |
|---|---|
| **GND** | Pushback (Nase N/S/O/W) · Rollen über (Route auf der Karte, Punkte ergänzt) · Vordermann folgen · anhalten · weiterrollen · Piste kreuzen · Turm rufen |
| **TWR** | Aufrollen und halten · Start frei · Landung frei · Durchstarten · über X abrollen · Boden rufen · Abflug rufen |
| **APP** | Sinken / Steigen auf · Kurs · Direkt (Punkt anklicken) · Tempo · ILS-Anflug Piste xx · Warteschleife · Turm rufen |
| Allgemein | Rückmeldung, Ablehnung (bei belegter Piste mit Grund, etwa „Auf Piste 18L steht XXX“) |

Einheitlich als **reine Daten + Prüfung + Warteschlange**: `{ type, aircraftId, params }` → `validate()` liefert `ok | reject(reason)` → Schlange → nach 2,5 s Rückmeldung und Wirkung. Damit sind begründete Ablehnung und Wiederholung von selbst möglich.

### 3.5 Punkte und Note

- Plus: Landung +12 (richtige Piste +6), Start +6, pünktliche Übergabe +2
- Verstöße: Staffelungsverlust −15, Eindringen −20, Durchstarten −4, falsche Piste −8, Sektor verlassen −8
- Note aus Bewegungen und Verstößen, S braucht 0 Verstöße und ≥95 %
- **Vorhergesagte Konflikte warnen nur** (feste Regel: niemand soll sinnlos handeln, nur um einen Alarm loszuwerden)

### 3.6 Einführung

Die erste Schicht ist kein Text, sondern **eine Schicht mit 1 Flugzeug**. Es kommt über die STAR, man klickt „ILS-Anflug → Landung frei“. Schicht zwei ergänzt Sinken, drei Pushback und Start. Begriffe lernt man über die Knöpfe, ein PDF gibt es nicht.

---

## 4. Flughafen und Datenmodell

Ein Flughafen ist **reine Daten**: Datei hinzufügen und Prüfung bestehen.

```ts
// Aufbau (Skizze, tatsächlich mit zod definiert und geprüft)
interface Airport {
  id: string; name: string;
  runways: Runway[];              // Geometrie, Schwelle, ILS, Abrollwege
  taxiways: { nodes: TaxiNode[]; edges: TaxiEdge[] };  // gerichteter Graph, Kanten mit Einbahn/Breite/Höchsttempo
  stands: Stand[];                // Position, Ausrichtung, mögliche Pushback-Richtungen
  fixes: Fix[];                   // Wegpunkte
  procedures: { stars: STAR[]; sids: SID[] };  // mit Höhen- und Tempogrenzen
  sectors: Sector[];              // Polygone + Übergabepunkte
}
```

**Prüfung beim Start, Fehler brechen ab** (eine Ursache der alten Endloskreise):

- Netz verbunden: jede Position erreicht jede Schwelle
- Jede Piste hat mindestens einen Abrollweg, von dem es zurück ins Netz geht
- Winkel zwischen STAR-Ende und Leitstrahl ≤ 30°, sonst kein Einfangen
- Kreuzungen von Piste und Rollweg ausdrücklich als `crossing` (sonst fehlt der Halt für das Spielelement)

**Erste Flughäfen**: Kestrel (eine Piste + 6 Positionen, zum Lernen) und Halcyon (zwei parallele Pisten + 16 Positionen + zwei Rollwege, Hauptort). Erfunden, weil echte Karten und Verfahren Rechte- und Genauigkeitsfragen haben und die Geometrie dem Spiel dienen soll (echte Rollwege bedeuten oft 5 Minuten Warten).

---

## 5. Technik

### 5.1 Schichten

```
┌─────────────────────────────────────────────┐
│ Oberfläche (React)                          │
│   Fenster: Boden / Radar / Funk / Flüge / Befehle │
├─────────────────────────────────────────────┤
│ 3D-Ansicht (three.js, imperativ, ein Einhängepunkt) │
├─────────────────────────────────────────────┤
│ Eingabe und Befehle: Command → validate → queue │
├─────────────────────────────────────────────┤
│ Simulationskern (reines TS, ohne Render/DOM, 10 Hz) │
│   Zustände · Bodenbelegung · Konflikte · Verkehr · Punkte │
└─────────────────────────────────────────────┘
        Datenfluss in eine Richtung: Snapshot → Oberfläche
```

### 5.2 Sieben feste Regeln (in eslint / tsconfig, Verstoß bricht den Build)

1. `src/sim/**` importiert nie `three`, `react`, `src/ui/**`, `src/views/**`, gesichert mit `no-restricted-imports`
2. In der Simulation **keine** Zahlen in kt / ft / NM, innen nur SI, Umrechnung nur in `format/`
3. Zustände als unterscheidbare Unions (`phase: 'taxi' | 'hold_short' | ...`), nicht aus mehreren Booleans
4. Befehle kommen nur aus `availableCommands(aircraft, world)`, in der Oberfläche kein `if (phase === ...)` für Knöpfe
5. Deterministisch: fester Schritt + Zufall aus `seed`; `seed + Befehlsprotokoll` ergibt Bild für Bild dasselbe
6. Ansichten lesen nur Snapshots, jede Änderung läuft über Command
7. Flughafendaten werden beim Start geprüft, bei Fehlern Abbruch statt Nachsicht

### 5.3 Wahl der Technik

| Ebene | Wahl | Grund |
|---|---|---|
| Sprache/Build | TypeScript strict + Vite | unstrittig |
| Simulation | Reines TS, `Map<EntityId, Entity>`, 10 Hz | selbst geschrieben, testbar, ohne Framework |
| Oberfläche | **React 19 + `useSyncExternalStore`** | 6 bewegliche Fenster mit 10 Hz und viel bedingter Anzeige. Handgeschriebenes DOM war Hauptquelle alter Fehler (Ansichten störten sich, Listen scrollten nicht, Auswahl ging verloren). React löst das für rund 45 KB |
| 3D | three.js (ohne R3F) | Eine Szene, eine Schleife, ein Einhängepunkt: imperativ besser steuerbar, keine Vermischung mit dem React-Lebenszyklus |
| 2D | Canvas 2D + Treffererkennung | Bodenkarte und Radar teilen Umrechnung und Zeichnen, eigener Zoom, einheitliche Koordinaten |
| Tests | Vitest (Einheiten + Szenarien) | Simulation ohne Browser, Wiederholung als wichtigstes Mittel zur Abstimmung |
| Ton | WebAudio | Funkknacken + Signale ohne Material und Sprachausgabe |

**Simulation im Web Worker?** In v1 nein. Die Snapshot-Grenze ist schon serialisierbar, bei Bedarf umziehen. Zu früh verdoppelt es den Aufwand beim Debuggen.

### 5.4 Schlüsselentwürfe des Kerns (gegen alte Fehler)

| Thema | Alter Fehler | In v1 |
|---|---|---|
| Wegpunkte folgen | Zwei Radien für „erreicht“ und „früh abdrehen“ widersprachen sich, Flugzeuge kreisten endlos und belegten Plätze | Weg nach **Bogenlänge**, `s += v·dt`, Ankunft sicher; dazu Schutz: 5 Minuten ohne Fortschritt von `s` wirft einen Fehler |
| Verkehr erzeugen | Vorab gesetzte Flugzeuge füllten die Kapazität, die Funktion kehrte sofort zurück, nie wieder Verkehr | Ausdrückliches **Konto** (`slots: { inUse, reserved, max }`), vorher `reserve()`, paarweise freigeben, bei Ungleichgewicht Warnung |
| Freischalten der Befehle | Knopf hing an einem Zustand, den erst der Befehl erzeugt | Reine Funktion `availableCommands()` und **vollständiger Test aller Phasen** (jede hat erreichbare Optionen) |
| Konflikte trennen | Wartende am Boden zählten wie Flugzeuge in der Luft | Drei Module `airConflict` / `groundConflict` / `runwayConflict` mit eigenen Regeln und Texten |
| Einheiten gemischt | Überall `* 1852`, `/ 0.514444` | Nur in `format/`, eslint verbietet Zahlenliterale in sim |

### 5.5 Bodenmodell (das Schwerste an v1)

- **Graph**: gerichtet. Knoten: `stand`, `taxi`, `holding` (Rollhalt), `exit` (Abrollweg), `crossing` (Pistenkreuzung), `intersection`.
- **Belegung**: Ein Flugzeug belegt „Kante + Stück voraus“. Der Nachfolgende braucht vorher eine Reservierung, sonst hält er vor dem Knoten (Liste: „wartet“). „Folgen“ lockert den Abstand, „Anhalten“ macht aktiv Platz.
- **Pushback**: Position + Richtung → Schlepper 30–40 m gerade → eigene Kraft. Der Bereich um die Position ist belegt, dahinter kann niemand gleichzeitig zurück.
- **Piste**: eine exklusive Ressource, `free / landing / takeoff / crossing`. Jede Freigabe geht durch `validate`, bei Konflikt Ablehnung mit Grund. Die wichtigste Sperre im Spiel.
- **Rolltempo**: gerade 15 kt, Kurve 10, Vorfeld 5. „Schnell rollen“ (+5 kt, größerer Radius) möglich.

---

## 6. Meilensteine

Jeder ist ein **spielbares oder prüfbares** Stück und nicht „eine Ebene fertig“. Die Kriterien stehen fest, wer sie nicht erreicht, ist nicht fertig.

| # | Inhalt | Abnahme | Umfang |
|---|---|---|---|
| **M0** Fundament | Gerüst, strict TS, eslint-Regeln, zod-Schema + Prüfer, 10-Hz-Schleife, Seed-Zufall, Wiederholung, Vitest, Daten für Kestrel, ein Flugzeug auf einer Linie | `npm test` grün; `npm run replay` bildet 10 Minuten exakt nach; absichtlich zerstörtes Netz meldet Fehler | S |
| **M1** Luft | STAR, Kurs/Höhe/Tempo, ILS bis Landung, Durchstarten, SID, Konflikte | Bot-Lotse 60 Minuten: ≥ 8 Landungen, 0 NaN, 0 Kreisen | M |
| **M2** Boden | Pushback, Netz, Route zeichnen und folgen, Rollhalt, Kreuzen, Abrollwege, Position, Bodenkonflikte | Bot-Schicht: **Pushback→Start** und **Landung→Position** je ≥ 10, 0 Stillstand | L |
| **M3** Arbeitsplatz | Fenster (ziehen/skalieren/speichern), sechs Arten, Befehlsleiste, Übergaben, Funk, Note | **Neulinge schaffen ohne Doku in 3 Minuten** je einmal beide Ketten | M |
| **M4** 3D | Prozeduraler Flughafen, einfache Flugzeuge, drei Ansichten, Tag/Nacht, gleiche Quelle wie 2D | Wechsel verliert keinen Zustand; Abweichung 3D zu Karte < 5 m; Pistenlichter nachts erkennbar | M |
| **M5** Inhalt und Feinschliff | 5 Schichten, Einführung, Notenkurve, Ton, Halcyon, Leistung (40 Flugzeuge, 60 fps) | Alle 5 schaffbar; nichts verdeckt bei 1680×1050 und 1280×720; ≥ 55 fps mit 40 | M |

> **M3 ist die erste Version für andere** (nur 2D). 3D in M4 ist Zugabe, keine Voraussetzung. Absicht: Zuletzt stand 3D ganz vorn, und niemand merkte, dass der Spielablauf kaputt war.

---

## 7. Regeln für Qualität (gegen „der alte Code war schlecht“)

Ursache war nicht Unvermögen, sondern **fehlende ausführbare Regeln und Abnahme nach Augenmaß**. Vier Punkte sind Pflicht:

1. **Abnahme durch Maschinen.** Kriterien jedes Meilensteins als `npm run accept:mN`. Läuft es nicht, ist es nicht fertig. Zwei Klicks im Browser zählen nicht.
2. **Die Wiederholung ist der einzige Einstieg beim Debuggen.** Fehlerberichte enthalten `seed + Befehlsprotokoll`, ein Befehl stellt sie nach. Ohne sie keine Abstimmung und keine Regressionstests.
3. **Eine Datei, eine Aufgabe, über 400 Zeilen teilen.** Alte `world.ts` / `aircraft.ts` hatten tausend Zeilen, jede Änderung traf drei Stellen.
4. **Ein Commit je Arbeitspaket mit „was geändert / wie geprüft“.** `docs/CHANGELOG.md` nur ergänzen, Neues oben.

---

## 8. Risiken

| Risiko | Folge | Antwort |
|---|---|---|
| Boden größer als gedacht (Netz + Belegung + Routen + Kreuzen) | M2 zieht sich, alles verschiebt sich | Zuerst „Knoten reservieren + Einbahn“, kein paralleles Rollen, kein Überholen; M2 verlangt nur keinen Stillstand |
| Macht keinen Spaß (Rhythmus) | Alles umsonst | Nach M3 sofort 3 Runden testen, erst Rhythmus, dann M4; Werte nur in `tuning.ts` |
| React mit 10 Hz ruckelt | Schlechtes Gefühl | Nur geänderte Fenster zeichnen; Radar und Karte sind ohnehin Canvas |
| Handarbeit für Daten | Flughäfen teuer | Zuerst nur 2; Struktur für halbautomatischen Import aus OSM/OurAirports vorbereiten, nicht in v1 |
| 3D-Grafik frisst Zeit | Endloser Feinschliff | Alles prozedural und einfach, keine fremden Modelle; M4 hart auf etwa 2 Wochen begrenzt |

---

## 9. Verwendung der Vorlagen

| Vorlage | Wofür |
|---|---|
| `refs/bluesky/bluesky/traffic/asas/detection.py` | Analytische Lösung für den nächsten Punkt und Vorschau (nur „< 3 NM/1000 ft?“, keine Lösungsvorschläge) |
| `refs/bluesky/bluesky/traffic/performance/bada` | Größenordnung für Steigen, Sinken, Tempo (selbst abgestimmt, ohne BADA) |
| `refs/vice/sim/strips.go`, `handoff.go`, `schedule.go` | **Fachstruktur** für Kontrollstreifen, Übergabe und Schichten, kein Go-Code |
| `refs/vice/sim/spawn_arrivals.go` / `spawn_departures.go` | Idee zur Dosierung des Verkehrs |
| `refs/vice/aviation/airport.go` | Datenmodell für Flughafen, Pisten, Rollwege |

---

## 10. Vier Fragen an zz

1. **Echter oder erfundener Flughafen?** Empfehlung: erfunden (keine Rechtefragen, Geometrie fürs Spiel), Import später.
2. **Muss 3D in v1?** Empfehlung: M4. 3D ist aber der erste Eindruck. Zum Vorzeigen ließe sich M4 vor M3 ziehen, dann kommt die Prüfung des Spiels später.
3. **React oder reines DOM?** Empfehlung: React (§5.3). Für weniger Abhängigkeit ein eigener Renderer mit 200 Zeilen, dafür mehr Zeit für Stabilität.
4. **Reichen 10 reale Minuten?** 60 Spielminuten sind geschätzt. 30 (kurz, zum Testen) oder 90 (mehr Dienstgefühl) sind möglich.

---

## 11. Nächster Schritt (nach deiner Zustimmung)

M0 umfasst acht Dinge in etwa einer Woche. Danach fliegt ein Flugzeug über die STAR ein und du landest es selbst:

1. Gerüst + strict TS + eslint-Regeln (kein three/react in sim)
2. Schema `airport` (zod) + Prüfer + Daten für Kestrel
3. 10-Hz-Schleife + Seed-Zufall
4. Grundgerüst der Flugzeugzustände (Phasen als Union)
5. Linie nach Bogenlänge verfolgen (mit Schutz gegen Kreisen)
6. Wiederholung: `seed + Befehlsprotokoll → Bild für Bild`
7. Vitest + erste Prüfungen (Folgen/Einheiten/Prüfer)
8. Skript `npm run accept:m0`

Die Details von M1 kommen erst nach M0, die Oberfläche wird nicht vorab entworfen.

---

## 12. Stand der Umsetzung (2026-10-18)

Nach Entscheidung von zz (erfundener Flughafen, 3D dabei, Framework nach Eignung, erst eine normale Schicht, erweiterbar) ist die erste spielbare Version da.

### 12.1 Fertig

| Punkt | Status | Hinweis |
|---|---|---|
| Gerüst | ✅ | TS strict + Vite + React 19 + three 0.186; `npm run typecheck / sim:test / build` grün |
| Simulationskern | ✅ | 10 Hz; 12 Phasen; Route nach Bogenlänge; Rollwegnetz + Dijkstra; Pistensperre; Konflikte; Punkte |
| Flughafendaten | ✅ | Kestrel (eine Piste 2400 m, 6 Positionen, 3 Abrollwege, zwei Richtungen), Prüfung beim Start (Verbindung/Abrollwege/Wegpunkte) |
| Schichten | ✅ | Übung (1 Landung) und Morgenverkehr (45 Minuten / 11 Flüge), datengetrieben, siehe `docs/CONTENT-GUIDE.md` |
| 3D | ✅ | Prozeduraler Flughafen (Piste, Rollwege, Vorfeld, Terminal, Brücken, Turm, Hangars, Tanks), Gras, einfache Flugzeuge (Schmal-/Großraum/Turboprop + Farben), Himmel, Nebel |
| Ansichten | ✅ | Übersicht / Verfolger (von hinten, drehbar) / von oben, gleicher Zustand |
| Befehlsleiste | ✅ | Nur aus `availableCommands()` je Phase: Pushback-Richtung, Aufrollen, Start, Landung, Abrollwege, Führung/Höhe/Tempo/ILS |
| Funk | ✅ | `[Platz] → [Rufzeichen]` + Rückmeldung nach 2,5 s; Ablehnungen mit konkretem Grund |
| Oberfläche | ✅ | Kopfzeile (Uhr/Flüge/Ziel/Verstöße/Tempo/Ansicht), Flugliste, Funk, Bodenkarte, Befehle, Start und Auswertung |
| Tests ohne Browser | ✅ | 13 Prüfungen, darunter „Bot spielt alles: 6 Landungen + 5 Starts, 0 Verstöße“ |

### 12.2 Abweichungen vom Plan

- **Feste Bereiche statt beweglicher Fenster**: zuerst spielbar, Ziehen und Speichern später (`ui/App.tsx` besteht aus eigenen Komponenten, die Simulation bleibt unberührt).
- **Keine Übergaben**: Die Leiste bietet alles direkt, im Funk stehen Platznamen. Kommt als Nächstes.
- **Wirbelschleppen fehlen**: nur 3 NM/1000 ft nach nächstem Punkt, keine Ordnung nach Kategorie.
- **Nur eine Piste zugleich**: `runwayOccupantId` ist ein Einzelwert, zwei Pisten brauchen ein neues Modell.
- **Kein 2D-Radar**: nur Bodenkarte. Reihenfolge derzeit über Entfernung in der Liste und 3D-Schilder.

### 12.3 Kandidaten für danach (nach Nutzen)

1. Plätze und Übergaben (drei Reiter + Frequenzwechsel) für das Gefühl des ganzen Ablaufs
2. Ordnen im Anflug: Abstandsringe im Endteil + erwartete Landezeit, sonst ist dichter Verkehr Raten
3. Bewegliche Fenster + gespeichertes Layout
4. Wirbelschleppen-Tabelle (mehr Abstand hinter Schweren)
5. Zwei Pisten / Kreuzen (neues Ressourcenmodell)
6. Nacht und Wetter (`daycycle` + Sicht)
