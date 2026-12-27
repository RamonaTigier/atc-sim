# Aurora Approach: Lotsensimulation · vollständiger Plan und Fortschritt

> v0.5 · 2026-09-28 · **Phase: M3 fertig + Feinschliff P0/P1 fertig. Am selben Tag Hauptablauf nachgeprüft und repariert (§10). Als Nächstes Konflikte nach Bereich trennen, dann P2**
> Dazu gehören: `ATC-COMPETITOR-SCAN.md` (Recherche), `ATC-AC27-BENCHMARK.md` (Vergleich + Weg P0–P3, maßgeblich für die laufende Arbeit)
> Code: `atc-sim/` · Vorlagen: `refs/bluesky`, `refs/vice`
> Zur Codebasis: Seit 2026-09-28 gibt es nur noch eine Fassung (atc-sim2 als Basis, nach `atc-sim/` verschoben). Unterschiede zur alten Fassung in §8.

---

## 0. Entscheidungen (festgelegt)

| Punkt | Entscheidung |
|---|---|
| Technik | Nur Web: TypeScript + Vite + Three.js (three 0.186.1 / vite 8.3.1 / TypeScript 7.0.2) |
| Realismus | **Mittel**: echte Mechanik, einfache Bedienung |
| 3D-Ansichten | **Turm + Verfolger** |
| Plattform | Webseite, keine Installation |
| Umfang | bis **M3 (Spieltiefe)** |
| Open Source | Nach Bedarf `refs/bluesky` (Algorithmen/Konstanten), `refs/vice` (Datenstruktur/Sprechgruppen) |

---

## 1. Positionierung

**Ein Satz**: Lotsensimulation mit zwei Ansichten, sofort im Browser spielbar. Kleinste Hürde, volle Mechanik.

### 1.1 Unterschied (nach der Recherche korrigiert)

Der ursprüngliche Plan verkaufte „zwei Ansichten“. **Das war falsch.** Tower! Simulator 3 und Unmatched ATC haben das längst, und Airport Control 27 vom September 2026 treibt Realismus bis 1:1.

Korrigiert: **Web ohne Hürde + zwei Ansichten + mittlerer Realismus**.

Im Web (atc-sim.com, ProjectATC) gibt es nur 2D-Radar oder lockeres Linienziehen, **kein ausgereiftes „3D-Turm + 2D-Radar“**. Das ist der einzige klar freie Platz.

### 1.2 Zielgruppe

„Neugierige ohne Erfahrung“, keine Simulationsexperten. Die bleiben bei Endless ATC.

### 1.3 Drei Lehren aus Fehlern anderer

| Regel | Anlass |
|---|---|
| **Kein Bezahlfortschritt**, alles offen | UATC bekam viel Kritik für Flughäfen gegen Münzen |
| **Maus und Tastatur zuerst, Sprache nie als Kern** | Spracherkennung bei Tower!3 versagt mit Akzent |
| **Schrittweise Einführung**, zuerst ein Flugzeug | Tower!3 hat kein Tutorial, „ohne PDF nicht spielbar“ |

### 1.4 Nicht in Phase 1

Mehrspieler / Import echter Karten / volle Flugdynamik / Touchbedienung / Befehle per Sprache.

---

## 2. Vorlagen

Per SSH nach `refs/` geklont (**nur als Vorlage, nicht Teil des Builds**):

| Repository | Zweig / Commit | Größe | Nutzen |
|---|---|---|---|
| `refs/bluesky` | master @ `5a925b41` | 296 MB | Konflikterkennung, Leistungsmodelle, Verkehr, ILS, Sektoren. **Viele Konstanten stammen direkt von hier** |
| `refs/vice` | master @ `67a97361` | 1,6 GB | Datenstruktur für Luftraum und Verfahren, Sprechgruppen |

> Die 1,6 GB von vice stammen vor allem aus `sherpa-onnx` + `whisper.cpp` und 460 LFS-Audiodateien. Die eigentliche Lotsenlogik ist klein.

---

## 3. Aufbau

```
┌──────────────────────────────────────────────────┐
│ Ansichten (austauschbar)                         │
│   RadarView(2D)   SceneView(3D)   ViewHost       │
├──────────────────────────────────────────────────┤
│ Befehle / Eingabe (eine Oberfläche für beide)    │
├──────────────────────────────────────────────────┤
│ Weltmodell (einzige Wahrheit)                    │
├──────────────────────────────────────────────────┤
│ Simulationskern (nur Logik, ohne Darstellung, 20 Hz) │
│   Zustände · Befehle · Konflikte · Verkehr · Punkte │
└──────────────────────────────────────────────────┘
```

### 3.1 Fünf feste Regeln (Bruch heißt Nacharbeit)

1. Der Kern **importiert nie `three`**, bleibt testbar und ohne Anzeige lauffähig
2. **Ansichten lesen nur Snapshots** und schreiben nie zurück
3. **Fester Schritt + Akkumulator**: Logik 20 Hz, Bild frei; Zeitraffer ändert nur die angesammelte Zeit
4. **Innen nur SI** (Meter, m/s), ft/kt/NM erst bei der Anzeige
5. **Feste Schnittstelle**: `mount(container)` / `update(snapshot, dt)` / `unmount()`

> **Nachprüfung 2026-09-28: 1/3/4 eingehalten, 2/5 weichen ab. Code oder Tabelle anpassen.**
> - Regel 1 ✅: `three` nur in `views/scene.ts` und `views/daycycle.ts`.
> - Regel 3 ✅: fester Schritt + Akkumulator, realDt je Bild auf 0,25 s begrenzt, `MAX_STEPS_PER_FRAME` gegen Aufschaukeln.
> - Regel 4 ⚠️: Es gibt noch Zahlen an `units.ts` vorbei: dreimal `* 1852` in `views/radar.ts`, `/ 0.514444` in `worldStats()` in `sim/world.ts`, das kt/NM in die Simulation bringt. `formatAltitude()`/`formatNm()` ruft niemand auf, `FL0xx` wird in Radar und Befehlsleiste je von Hand gebaut.
> - Regel 2/5 ⚠️: **Keine Snapshot-Schicht.** `radar.update(world)` / `scene.update(world)` lesen die lebende `World`, ohne `dt`; `unmount()` existiert überall, wird aber nicht aufgerufen (§8.2: „keine Host-Schicht“). Die Ansichten schreiben nicht (Auswahl über `onSelect` an `main.ts`), `ui/list.ts` setzt aber direkt `world.selectedId`. Entweder `Readonly<World>`/Snapshot-Typ und einheitlich Command/Input, oder Regeln 2/5 an die Realität anpassen.

### 3.2 Rolle der Ansichten (geändert 2026-09-28: 3D als Hauptbühne)

**Hauptbühne fest 16:9** (virtuell 1600×900, ganz mit `transform: scale` eingepasst). 3D ist für 16:9 komponiert, andere Verhältnisse schneiden die Piste ab oder lassen Leere. Feste virtuelle Auflösung beseitigt auch Gedränge zwischen Kopfzeile und Spalte in schmalen Fenstern.

| Ansicht | Rolle | Darstellung |
|---|---|---|
| 3D-Turm (Standard) | **Hauptansicht**: Raum, Schlange/Landung/Durchstarten sichtbar | Füllt die Bühne, HTML-Schilder (Rufzeichen/Höhe/Trend/Tempo, Konflikt rot, Auswahl weiß) |
| 3D-Verfolger | Prüfen, Zuschauen, Rückblick | Füllt die Bühne, Schilder ebenso |
| 2D-Radar | Feine Führung | Fenster 300×300 oben links (Taste `M`), `F1` vergrößert auf die ganze Bühne |

Spalte (Flugliste + Funk) und Befehlsleiste liegen als Ebenen in der Bühne und nicht mehr in der Browserseite.

**Ansicht wechseln = Kamera und Ebenen wechseln, nicht das Spiel.** Befehle, Welt und Punkte sind gleich, beide lesen dieselbe `World`.

---

## 4. Koordinaten und Einheiten (Grundlage)

- **Koordinaten**: lokale ENU-Ebene, Ursprung = Flughafenmitte, ohne Erdkrümmung (Radar ist ohnehin eine Projektion)
  - `x` = Ost (m) / `y` = Nord (m) / `z` = Höhe (m)
- **Kurs**: Grad, `0` = Nord, im Uhrzeigersinn
- **Wind**: Grad, **aus** dieser Richtung (üblich); Strömung = Windrichtung + 180
- **Wirkung**: Vektor über Grund = Eigengeschwindigkeit (entlang Kurs) + Windvektor

---

## 5. Wichtige Werte

Herkunft: `BS` = aus BlueSky, `Projekt` = selbst abgestimmt.

### 5.1 Staffelung und Konflikte

| Größe | Wert | Herkunft |
|---|---|---|
| Radarstaffelung (Radius) | **3,0 NM** | Nahverkehrsbereich |
| Höhenstaffelung (halbe Höhe) | **1000 ft** | BS `asas_pzh` |
| Vorschau | **300 s** | BS `asas_dtlookahead` |
| Kritisches Fenster | 60 s | Projekt |
| Wirbelschleppen | Nach Kategorie, 3–8 NM | BS als Start, vereinfacht. **Nicht angeschlossen**: `wakeSeparation()` in `conflict.ts` existiert, wird aber nie aufgerufen (keine Start-/Landefolge), Abstand nur über nächsten Punkt |

### 5.2 Bewegung

| Größe | Wert | Herkunft |
|---|---|---|
| Größte Schräglage | 25° | BS `bankdef` |
| Größte Drehrate | 4 °/s | Projekt (gegen Überdrehen bei wenig Tempo) |
| Toter Bereich Höhe | 2 ft | BS `epsalt` |
| Normale Sinkrate | 1500 fpm | BS `vsdef`. **Nur Referenz** (`DEFAULT_DESCENT_RATE` ungenutzt), tatsächlich je Typ 1800–2500 fpm |
| Leistungstabelle | 10 Typen (A320/B738/B77W/A388…) | Projekt, typische öffentliche Werte |

### 5.3 Anflug und Verfahren

| Größe | Wert | Herkunft |
|---|---|---|
| Gleitwinkel | 3° | Standard |
| Querablage beim Einfangen | 1,5 NM (danach 3,0) | Projekt (Hysterese gegen Zittern) |
| Größter Winkel beim Einfangen | 60° (danach 80°) | Projekt (real 30°) |
| Fenster für den Gleitpfad | Folgt nur bis 1000 ft über dem Profil | Projekt (seit 2026-09-28: Freigabe aus FL240 holte das Profil sonst nie ein und schoss über die Schwelle) |
| Zielentfernung beim Eindrehen | 12 NM | Projekt |
| Schenkel der Warteschleife | 1 Minute | Standard |
| ILS-Kegel | 50 NM / ±20° | BS `ilsgate`. **Nicht umgesetzt**: nur Ablage und Winkel, Gleitpfad innerhalb 16 NM |

### 5.4 Darstellung und Bedienung

| Größe | Wert | Herkunft |
|---|---|---|
| Abstand der Spurpunkte | 5 s | Projekt (BS `trails` 10 s, dichter für bessere Führung) |
| Ausblenden der Spur | 120 s | Projekt (BS `tcol0` 60 s) |
| Verzögerte Rückmeldung | **2,5 s** | Projekt |
| Logiktakt | 20 Hz | Projekt |
| Abstand der Starts | 90 s | BS `dtakeoff`. **Nicht angeschlossen** (kein Rollen, Abflüge warten einzeln vor der Piste) |
| Anfangshöhe Anflug | FL140–FL180 | Projekt (`trafgen` nimmt FL200–FL300, die Typen sinken aber nur 1800–2500 fpm. Ab FL200 müsste man 45 NM vorher sinken, um 3° zu schaffen. Das vergrault Spieler und ist keine Schwierigkeit) |
| Anfangstempo Anflug | 240–260 kt | Projekt (`trafgen` 250–350; langsamer gibt mehr Sinkreserve) |
| Startpunkt Anflug | 3–6 NM vor dem Einflugpunkt | Projekt (vorher 8–14: am Radarrand sichtbar, aber minutenlang nichts zu tun) |
| Standardtempo | 2× | Projekt (Logik bleibt 20 Hz, nur der Akkumulator ändert sich) |
| Beschleunigtes Steigen/Sinken | Sinken ×1,35 / Steigen ×1,2, endet 500 ft vor dem Ziel | Projekt (ohne Überschreitung wäre der Befehl wirkungslos) |

---

## 6. Spielentwurf

### 6.1 Kernschleife

```
Verkehr entsteht → Anweisung → Crew meldet zurück und führt aus (Verzögerung, Trägheit)
   ↑                                          ↓
   └──── Punkte ←── Konflikt/Landung/Start ←── Welt mit 20 Hz
```

### 6.2 Befehle (Minimalversion, umgesetzt)

| Art | Befehl |
|---|---|
| Führung | `HDG 000–360`, `TURN LEFT/RIGHT`, `DIRECT <fix>` |
| Höhe | `ALT` (steigen/sinken und halten), `EXPEDITE` |
| Tempo | `SPD`, `RESUME NORMAL SPEED` |
| Anflug | `ILS APP RWY xx`, `GO AROUND`, `HOLD AT <fix>` |
| Boden | `CLEARED FOR TAKEOFF` (Warten vor der Piste → Startlauf); Rollen/Pushback gehören zu P2 und fehlen |

### 6.3 Punkte und anpassende Schwierigkeit

**Können = Obergrenze gleichzeitiger Flugzeuge** (bewährt bei Endless ATC): Start 4, je 12 Punkte +1, höchstens 18. Die eigentliche Drossel ist die Zahl aktiver Flüge (Kapazität + 2). Die Rate ist absichtlich hoch, Lücken füllen sich sofort.

- Plus: Landung 12 (richtige Piste +6), Start 6, **Serie** (jede weitere Landung ohne Verstoß +3, höchstens 5 Stufen, Abzug setzt zurück)
- Minus: ernster Konflikt 5, Staffelungsverlust 15, Durchstarten 4, Sektor verlassen 8, falsche Piste 5
- **Nur Hinweis**: Vorhersage (300 s), Ablehnung wegen belegter Piste (wirkt nicht, Erklärung im Funk)
- Rückmeldung: Text in der Bühnenmitte bei Landung/Start, blinkende Karten, Hinweis bei mehr Kapazität, Spieluhr (1 reale Minute = 1 Spielstunde, Beginn 07:30)

### 6.4 Flughafen aus Daten

Pisten/Wegpunkte/Sektoren/STAR/SID als Daten, neuer Flughafen = neue Datei.

---

## 7. Meilensteine und Abnahme

| Meilenstein | Inhalt | Abnahme | Status |
|---|---|---|---|
| **M0** Gerüst | Fester Takt, Weltmodell, Zustände und Bewegung, 2D-Punkte | Mit HDG 090 + 3000 ft ein sauberer Bogen und stabile Höhe | ✅ fertig (im Browser geprüft) |
| **M1** 2D spielbar | Radar, Befehle, Konfliktwarnung, Punkte, Zufallsverkehr | Über 10 Flugzeuge ohne Absturz; gestufte Warnung | ✅ fertig (Radar + Befehle + Punkte geprüft) |
| **M2** 3D | Szene, einfache Flugzeuge, Turm, Verfolger, Wechsel | Wechsel ohne Zustandsverlust; 3D = 2D | ✅ fertig (geprüft, gleiche Quelle) |
| **M3** Tiefe | ILS, Durchstarten, Warten, Wind und Wetter, parallele Anflüge, Abflüge | Belebte Mischung läuft komplett | ✅ fertig (nach Reparatur 2026-09-28 erneut geprüft, §8.3) |

> **Nachprüfung 2026-09-28**: Die früheren Werte zu M1/M3 („2 h ohne Browser: 19 erzeugt / 11 gelandet / 3 übergeben“) stammten aus der gelöschten Fassung. In der Basis trafen Endloskreis in `steerRoute`, feststeckender Verkehr und selbst gesperrter ILS-Knopf zusammen. **Damals konnte dieser Code kein einziges Flugzeug landen**, die Abnahme galt nicht. Alle drei sind repariert und durch Tests des ganzen Ablaufs gesichert, siehe §10.

---

## 8. Fortschritt (2026-09-27 · M3 fertig)

### 8.1 Projekt und Simulationskern ✅

| Modul | Status | Hinweis |
|---|---|---|
| `package.json` / `tsconfig` / `vite.config` | ✅ | scripts: dev / build / preview / typecheck |
| `src/sim/units.ts` `vec.ts` | ✅ | SI, ENU-Vektoren, Winkel |
| `src/sim/types.ts` | ✅ | Alle Typen; Command mit takeoff; ApproachClearance mit slopeCaptured (Gleitpfad erreicht, verkleinert die Befehlsleiste). **Kein** takeoffCleared / expedite (Beschreibung der alten Fassung), GROUND über phase, expedite nur als Befehl |
| `src/sim/airport.ts` | ✅ | Geometrie, Gleitpfad, Leitstrahl (Winkel korrigiert); `sectorAt()` vorhanden, aber **nicht angeschlossen** (Grenze ist ein Kreis mit `radarRange × 1.2`) |
| `src/sim/aircraft.ts` | ✅ | Leistung, Befehlsschlange, Bewegung, Anflug (Vorsteuerung + proportional), Warten, Startlauf, Durchstarten |
| `src/sim/conflict.ts` | ✅ | Nächster Punkt analytisch, drei Warnstufen, Wirbelschleppen |
| `src/sim/weather.ts` | ✅ | Abdrift, Böen, Gegen-/Seitenwind, Pistenempfehlung |
| `src/sim/world.ts` | ✅ | 20 Hz + Akkumulator, Verkehr (Kapazität + 2), Konflikte ohne Doppelzählung, Punkte, Ereignisse (log). **Kein** Pistenwechsel mit Hysterese (`weather.recommendRunway()` nie aufgerufen) und **keine** Snapshot-Schicht, Ansichten lesen die lebende `World` (§3.1) |
| `src/sim/traffic.ts` | ✅ | Rufzeichen/Typen, STAR-Anflüge, SID-Abflüge (warten vor der Piste) |
| `src/sim/score.ts` | ✅ | Punkte + Kurve der Schwierigkeit |
| `src/data/airports/aurora.ts` | ✅ | Aurora International: Parallelpisten 18L/18R, 8 Einflugpunkte, 8 STARs, 8 SIDs, IAF/FAF, runde TMA |

### 8.2 Ansichten und Oberfläche ✅ (Stand der Basis)

| Modul | Status | Hinweis |
|---|---|---|
| `src/views/radar.ts` | ✅ | Radar mit Canvas2D: Ringe/Sektoren/Pisten/Punkte/Spuren/Schilder/Konfliktlinien; Rad zoomt, Ziehen verschiebt, Klick wählt. Fenster 300×300 oben links, `F1` vergrößert; unsichtbar wird nicht gezeichnet |
| `src/views/scene.ts` | ✅ | Three.js (**Hauptansicht**): Boden/Pisten/Rollwege/Turm/Flugzeuge + Tageslauf und Lichter; zwei Kameras teilen OrbitControls (Verfolger drehbar, Rad für Abstand, Mittelpunkt folgt je Bild); **Zustand auf freie Bildrate interpoliert**; **HTML-Schilder** (außerhalb des Bilds als Randmarke mit Pfeil + NM; Konflikt rot, Auswahl weiß) |
| `src/views/stage.ts` | ✅ | Maßstab der 16:9-Bühne: `getStageScale()` für Puffer und Mauskoordinaten |
| `src/ui/hud.ts` | ✅ | Kopfzeile (Punkte/Rang/**Spieluhr**/Verkehr/Wind/Tempo/Ansicht) + Tafel Landungen/Starts/**Serie**/gelb/rot + Alarm; Texte in der Mitte, blinkende Karten, Kapazität |
| `src/ui/commands.ts` | ✅ | Befehle nach Phase; Höhen als **drei Vorschläge aus dem 3°-Profil** (erster grün = jetzt empfohlen); belegte Piste mit `·belegt`; `canClearApproach()` testbar |
| `src/main.ts` `styles.css` | ✅ | Aufbau der Bühne (3D + Radarfenster + Ebenen), Hauptschleife, Tastatur (Tab wählt / F1–F3 Ansicht / M Radar / `?view=`), Skalierung, Sonden zum Debuggen |

### 8.3 Prüfung

| Prüfung | Ergebnis |
|---|---|
| `npm run typecheck` | ✅ keine Fehler |
| `npm run sim:test` (`scripts/sim-test.ts`) | ✅ alle **50**: Teile (Bewegung/Befehle/ILS/Durchstarten/Konflikt/Warten/Start/NaN/Leistung) + Ablauf (Wegpunkte gehen weiter, Verkehr entsteht ohne Eingriff, echte STAR-Landung mit `canClearApproach()`) + Bereiche und Strafen (Wartende am Boden kein Staffelungsverlust, Vorhersage kostet nichts, nur noch Turm) |
| `npm run build` | ✅ (`dist/` erzeugt; Warnung zu three über 500 kB gehört zu §9 Allgemeines) |
| Browser | ✅ 2026-09-28: Anflüge erhalten `ILS 18L/18R/36L/36R`, nach Klick Landung auf dem Gleitpfad (Landung +1, Funk „Landung, Piste 18L“); ⚠️ in 20 Minuten 6 rote Karten, alle von wartenden Flugzeugen am Boden, die sich gegenseitig Staffelungsverlust meldeten (§10, offen) |

---

## 9. Restarbeiten: Weg P0–P3 nach „Airport Control 27“

> Grundlage: `ATC-AC27-BENCHMARK.md`. Grundsatz: keine realistischen Inhalte jagen (1:1/Lackierungen/KI-Stimme), sondern den ganzen Ablauf ergänzen.

1. **P0 · Bedienung und Inszenierung** ✅ fertig (2026-09-28, kein neuer Bereich)
   - Funk nach Platz: `[Platz]>[Rufzeichen]` + Rückmeldung nach 2,5 s (`stationOf`, Rückruf `SimContext.onExecuted`, `describeCommand` übersetzt und Einheiten korrigiert)
   - Befehlsleiste `ui/commands.ts` nach Phase (wartend → nur Start; Luft → Führung/Höhe/Tempo; Anflug → ILS/Durchstarten; auf ILS → nur Durchstarten), über der Ansicht
   - Flugliste `ui/list.ts` (Abflug/Anflug, Konflikt rot, Klick wählt) + Funk `ui/radio.ts` (vier Farben, scrollt mit) + Tafel Landung/Start/gelb/rot (score mit yellow/red)
   - Prüfung: typecheck ✅ · sim:test 50/50 ✅ · build ✅ · Browser (Befehl→Rückmeldung, Liste) ✅; Hilfe `__step(s)` in main.ts für Umgebungen ohne rAF
   - ⚠️ „Freischalten nach Phase ✅“ war falsch: Die erste ILS-Freigabe war unerreichbar (§10), 2026-09-28 behoben
2. **P1 · 3D-Überarbeitung** ✅ fertig (2026-09-28)
   - `views/daycycle.ts`: Tageslauf (1 reale Minute = 1 Spielstunde, Beginn morgens), liefert Sonne/Mond, Himmelsfarben, Nebel, Licht, Sterne, Flughafenlichter
   - Szene: Himmelskuppel (Shader) + 700 Sterne, Hemi+Sonne+Mond, ACES, Nebel nach Sicht (Gewitter dichter und dunkler)
   - Lichter als Punktwolke: Pistenrand (letzte 600 m gelb), grüne Schwelle/rotes Ende, einfache Anflugreihe + 300-m-Balken, PAPI (2 weiß 2 rot), blaue Rollwege/Vorfeld; `toneMapped:false` für die Nacht
   - Terminal + Brücken + 4 geparkte Flugzeuge (Vorfeld Ost), Positionslichter (links rot, rechts grün, Heck weiß, slot=-1 ohne Umfärben)
   - **Versteckter Fehler behoben**: Turmkamera (y=88) steckte im Schaft, der Boden der Kanzel (y=92) verdeckte die obere Hälfte, jetzt y=96
   - Prüfung: typecheck ✅ · sim:test 50/50 ✅ · build ✅ · Bilder morgens/mittags/abends/nachts + Verfolger nachts
3. **P1.5 · Entlastung + 16:9-Bühne in 3D** ✅ fertig (2026-09-28)
   - Konflikte nach Phase getrennt: `GROUND`/`LANDED` zählen nicht zur Luft (zwei Wartende meldeten sich sonst sicher Staffelungsverlust)
   - Strafen entschärft: Vorhersage (300 s) **ohne Abzug und Karte**, gelb für CRITICAL, rot für LOSS und falsche Piste. Niemand soll nur gegen Alarme kurven
   - Plätze reduziert: `stationOf()` kennt nur noch den Turm (ohne Übergabe wäre APP Rauschen), GND kommt mit P2
   - Bühne fest 16:9 (1600×900 + `transform: scale`): 3D als Hauptansicht, Radar 300×300 oben links (`M`, `F1` groß), Spalte und Befehle als Ebenen; kein Gedränge mehr
   - 3D-Schilder (`views/scene.ts` + `.labels`): Rufzeichen/Höhe+Trend/Tempo, Konflikt rot, Auswahl weiß. Ohne sie ließe sich in 3D nicht lotsen
   - Maßstab: Mauskoordinaten und Ziehen durch `getStageScale()`, Puffer mit `dpr × scale` (sonst unscharf und verschobene Klicks)
   - Fehlendes Scrollen von `.al-body` ergänzt (lange Listen verdrängten den Funk)
   - **Sperre der Piste**: `runwayOccupant()` prüft GROUND/TAKEOFF/LANDED auf dem Belag (auch Gegenrichtung, 150 m seitlich). Belegt heißt **sofort abgelehnt** (keine Rückmeldung, kein Abzug), der Funk nennt „auf Piste 18L steht XXX“, die Leiste zeigt `ILS 18L·belegt` / `warten (18L belegt)` rot gestrichelt
   - **Randmarken in 3D**: Flugzeuge außerhalb des Bilds erscheinen gestrichelt am Rand (Pfeil in Drehrichtung + NM). Vom Turm sieht man nur die Nähe, ohne Marken fände man ferne Flüge nicht
   - **Rhythmus (zweite Runde, mehr Spiel)**: Standard 2×; Kapazität ab 4, je 12 Punkte +1; Rate Kapazität×6 Anflüge / ×3,5 Abflüge (erster neuer Flug nach 2,5 Minuten, 6 aktive nach 5)
   - **Anflugprofil**: Höhe FL200–FL280 → **FL140–FL180**, 240–260 kt, Start 8–14 NM → 3–6 NM. Vorher musste man 45 NM vorher sinken, sonst sah man nur zu, wie der Flug den Sektor verließ
   - **`expedite` repariert und wirksam**: beim Sinken wirkungslos, beim Steigen sogar Halten. Jetzt `intent.expedite` mit mehr als Standardrate (×1,35 / ×1,2), Ende 500 ft vor dem Ziel (gegen Überschwingen)
   - **Weniger Befehle, mehr Spiel**: statt 5–6 fester Höhen **drei Vorschläge aus dem 3°-Profil** (erster grün), Tempo 5 → 3; Kategorie und Platz aus der Zeile entfernt (ohne Spielwirkung)
   - **Positive Rückmeldung**: Texte, Serie mit Bonus, blinkende Karten, Kapazität, Spieluhr (`sim/clock.ts`, auch für den Tageslauf)
   - **Schutz vor Abflugstau**: Abflüge nur an freie Pistenenden. Sonst standen an beiden Enden welche und alle vier Landerichtungen waren gesperrt, ohne dass man verstand warum (ohne Eingriff wirklich blockiert)
   - **Verfolger neu**: Er zitterte, weil die Kamera mit festem Faktor einem 20-Hz-Ziel nachlief. Jetzt wird **interpoliert** (`prevTf/curTf` + Rest aus `accumulator/TICK_DT`), die Kamera verschiebt den Mittelpunkt starr mit und dreht mit der Nase → das Flugzeug steht still (Streuung über 30 Bilder 0 px). OrbitControls ist aktiv (vorher `enabled = false`), nur Verschieben ist aus, Abstand 45–1500 m, der gewählte Winkel bleibt
   - Prüfung: typecheck ✅ · sim:test 50/50 ✅ · build ✅ · Browser: Bühne immer 16:9, Kopfzeile 1600/1600 ohne Überlauf, Schilder richtig, Randmarke links mit richtigem Winkel, Radarklick bei Maßstab 0,375, Ablehnung und Freigabe auf 18R, keine roten Karten durch Wartende
4. **P2 · Boden**: Netz (Knoten+Kanten+Positionen), Pushback (Richtung), Routen und Folgen, Belegung/Kreuzen/Abrollwege
   - Bereichstrennung und „belegt = abgelehnt“ aus P1.5 sind die Grundlage. P2 macht daraus Belegung, die das Netz kennt (Halt, Kreuzung, Abrollweg), dazu Reihenfolge im Anflug und Abstand im Endteil
5. **P3 · Flugplan**: Zeitfenster, Positionen, Wind → Pistenwechsel
6. **Allgemeines**: mehr Flughäfen (Daten sind bereit), three nachladen für schnelleren Start

---

## 10. Bekannte Probleme und Risiken

**Nachprüfung und Reparatur 2026-09-28 (P0, Hauptablauf)**, die Ursache für „laut Doku fertig, läuft aber nicht“:

| Problem | Reparatur |
|---|---|
| **Endloskreis in `steerRoute`**: Der Radius zum frühen Abdrehen (`turnRadius × 1.2` ≈ 2,5 NM) war viel größer als der für „erreicht“ (2 s ≈ 0,15 NM). Flugzeuge kreisten um den ersten STAR-Punkt, `routeIndex` blieb stehen (40 Minuten zwischen 35 und 40 NM) | Weiter, sobald das Skalarprodukt aus Geschwindigkeit und Richtung zum Punkt negativ wird (Punkt passiert). Der Index läuft nur vorwärts, auch beim frühen Eindrehen |
| **Verkehr blockiert sich am Anfang**: 3 vorab gesetzte Flugzeuge füllten `capacity=3`, `updateTraffic` kehrte sofort zurück, nie neuer Verkehr | Grenze `capacity + SPAWN_HEADROOM(2)`, Anzeige „aktiv x/Grenze“ |
| **ILS sperrt sich selbst**: `ui/commands.ts` zeigte die Anflugfreigabe nur bei `phase === 'APPROACH'`, die Phase entsteht aber erst durch die Freigabe → nie anklickbar | `canClearApproach(ac)` (Anflug in der Luft, auch nach Durchstarten). „Auf ILS nur Durchstarten“ hängt nun an `slopeCaptured`; LANDED/TAKEOFF wird vorher geprüft |
| **Profil uneinholbar, Überschießen der Schwelle**: Gleitpfad stur proportional, aus FL240 selbst mit voller Rate nicht einholbar. Hinter der Schwelle ging der Leitstrahl verloren, die Verfolgung legte das Ziel nach hinten, endloses Kreisen und ein dauerhaft belegter Platz | Fenster von 1000 ft (darüber gilt deine Höhe); zu tief darf voll steigen (±3,5 m/s reichten nicht); ohne Aufsetzen hinter der Schwelle automatisch Durchstarten; auf dem Gleitpfad selbst Anflugtempo |
| **`issueCommand` bei schnellem Klicken wirkungslos**: Gleiche Befehle reihten sich neu ein, `executeAt` wanderte immer weiter | Gleicher Befehl in der Schlange bleibt stehen |
| **Wartende am Boden melden „Staffelung verloren“**: Nur LANDED war ausgenommen, je ein Flugzeug an beiden Enden (0,41 NM, gleiche Höhe) hieß immer LOSS, in 20 Minuten 6 rote Karten, −76 Punkte | `evaluatePair` nach Phase, GROUND/LANDED nicht in der Luft; Pistensperre gesondert (§10 offen und §9 P2) |
| **Abzug für Vorhersagen**: „Könnte in 300 s zu nah sein“ kostete 2 Punkte und gelb, man flog Umwege nur gegen den Alarm | Nur Hinweis im Funk; gelb für CRITICAL, rot für LOSS und falsche Piste. APP ohne Übergabespiel ging im Turm auf |

**In dieser Runde behoben** (Reste im Kern, die nie im Betrieb geprüft waren):

| Problem | Reparatur |
|---|---|
| **Schon im Startlauf Drehung zur SID** (vom Nutzer entdeckt: Kurs 277°, schräg von der Piste; Wartende drehten sich langsam im Stand) | Bei GROUND/TAKEOFF bleibt der Kurs fest, erst in CLIMB übernimmt die SID |
| **Seitenwind blies Flugzeuge im Startlauf von der Mittellinie** | Am Boden (Warten/Start/Ausrollen) rollt `integrate` nur entlang der Nase, ohne Abdrift |
| Verfolger glitt beim Zielwechsel langsam herüber | `lastFollowId` merken, bei Wechsel `snapNextFrame` |
| Turmkamera (y=88) im Schaft, Kanzelboden (y=92) verdeckt oben | Kamera im Glasring (y=96), in P1 gefunden |
| `steerRoute` kreist bei mehreren Punkten (frühes Abdrehen ohne `routeIndex`) | Weiter bei negativem Skalarprodukt, einseitig und windfest |
| Winkel in `localizerCapture` verkehrt (gerade = 180°, nie eingefangen) | `180 - angle` entfernt |
| Rein proportionaler Gleitpfad lag ~30 m daneben, nie „aufgesetzt“ | Vorsteuerung (Tempo entlang der Piste × Winkel) + proportional, Vorzeichen geprüft |
| Wartende wurden auf Mindesttempo angehoben, „flogen“ los und trieben ab | `applySpeed` erlaubt am Boden 0, `updateAircraft` hält bei GROUND den Kurs (diese Basis hat **kein** `takeoffCleared`, sie nutzt phase). Der Kern lehnt Tempo/Kurs für GROUND weiterhin nicht ab, nur die Leiste zeigt sie nicht |
| `mouseup` des Radars am window, Klicks in der Spalte löschten die Auswahl | Auswahl nur bei Drücken und Loslassen auf der Fläche |
| STAR enthielt den Startpunkt selbst und hing mit der Kurvenlogik fest | Start 8–14 NM vor dem Einflugpunkt, erster Punkt bleibt; eigentliche Ursache siehe Tabelle oben |
| Startlauf zu langsam (A388 erst nach 96 s) | Behoben, anders als früher notiert: `GROUND_ACCEL = 4.5 kt/s` (`aircraft.ts`) nur im Startlauf, accel/decel der Tabelle (0,8–1,5 kt/s) nur in der Luft |

**Weiterhin offen**:

| Problem | Wirkung | Umgang |
|---|---|---|
| Eintritt in die Warteschleife vereinfacht (nach relativer Lage) | gering | Später direkt/versetzt/parallel |
| Konflikterkennung O(n²) | gering | Bei etwa hundert kein Problem |
| Leistungswerte geschätzt | gering | Gefühl, nicht Richtigkeit; später abstimmen |
| Vorgeschlagene Höhe aus Schrägentfernung zur nächsten Schwelle | gering | Projektion lieferte außerhalb Unsinn („steigen auf FL180“), daher Schrägentfernung und immer unter der aktuellen Freigabe. Echtes „descend via“ fehlt |
| Faktoren ×1,35 / ×1,2 geschätzt | gering | Gefühl, nach mehr Runden anpassen |
| Warten an beiden Enden je ein Abflug, muss erst einer weg, bevor gelandet wird | mittel (Entwurf) | Der Generator stellt niemanden mehr an belegte Enden. Ohne Netz bleibt die Schlange hart, P2 löst es mit Positionen/Halten/Routen |
| Sperre kennt nur „steht jemand auf dem Belag“ | mittel | Erste Fassung 2026-09-28 (§9 P1.5). Es fehlen Reihenfolge im Anflug, Warten am Abrollweg und Kreuzen, dafür braucht es P2 |
| `expedite` verkehrt: beim Sinken wirkungslos, beim Steigen Halten | mittel | Merkmal in `AircraftIntent`, `applyVertical` nutzt die volle Rate und überspringt `remaining/4` |
| `LANDED` integriert selbst mit „Eigentempo + Wind“ statt rollend | mittel | Widerspricht „am Boden keine Abdrift“: 25 s Ausrollen treiben ab. Bodenzweig von `integrate()` nutzen |
| Gewitter ist Platzhalter: `createWorld({storm:true})` mit `radius:1 m` im Ursprung, ohne Schalter | gering | Richtig wäre `weather.makeStorm()`, dort steckt aber ein fehlerhafter Ausdruck (bei x=0 des ersten Punkts wird die Länge 0). „R schaltet Gewitter“ aus §11 gab es nie |
| 19 Exporte ungenutzt (`sectorAt`/`wakeSeparation`/`recommendRunway`/`formatAltitude`/`makeStorm` …), `hasBeenControlled` nur geschrieben | gering | `noUnusedLocals` sieht Exporte nicht. Anschließen (Sektor, Wirbelschleppen, Pisten sind gewollt) oder löschen |
| Aufräumen der Ansichten: `prevPhase` löscht nichts; `scene.ts` legt je Flugzeug 7 Geometry + 3 Materialien an, ohne `dispose()`; `.al-body` in `ui/list.ts` ohne Stil (scrollt nicht) | gering | In langen Runden sicheres Leck, vor P2 aufräumen |
| Zwei Wege, die Welt zu ändern: Ansichten über `onSelect` (richtig), `ui/list.ts` direkt `world.selectedId = …` | gering | Einheitlich Command/Input oder `Readonly<World>` |
| Einfacher Bot-Lotse ordnet Anflüge nicht, viel Abzug | nur Test | Geprüft wird Mechanik, keine Punktzahl |
| `npm run dev` weicht bei belegtem 5173 auf 5174 aus | gering | Port in der Ausgabe beachten |

---

## 11. Starten

```bash
cd atc-sim
npm install        # erledigt
npm run typecheck  # Typprüfung
npm run dev        # Entwicklungsserver (5173, weicht bei Belegung aus)
npm run build      # Build (tsc --noEmit && vite build)
```

Test des Kerns ohne Browser (50 Prüfungen: Teile wie Bewegung/Befehle/Anflug/Konflikt, der Ablauf mit Wegpunkten, Verkehr und einer Landung nach Regeln der Leiste sowie Bereiche und Strafen):

```bash
cd atc-sim
npm run sim:test
```

> Tasten: `Leertaste` Pause · `1`/`2`/`4` Tempo · `F1` Radar groß / `F2` Turm (Standard) / `F3` Verfolger · `M` Radarfenster in 3D · `Tab` Flugzeug wechseln · `Esc` Auswahl aufheben · `R` Ansicht zurücksetzen (Radar zentriert, Turm auf Ausgangsplatz) · `?view=radar|tower|follow` öffnet eine Ansicht direkt. Die Bühne bleibt 16:9, andere Fenster zeigen schwarze Ränder.
> **Gewitter hat noch keinen Schalter** (`createWorld({storm})` ist Platzhalter, §10).
> Spiel: Anflüge kommen automatisch über die STAR und brauchen Sinken, Führung und ILS-Freigabe. Abflüge steigen nach „Start frei“ über die SID, beim Verlassen des Sektors zählt die Übergabe.
