# Vergleich: „Airport Control 27“ im Detail

> 2026-09-28 · neu ausgewertet anhand von zwei offiziellen Videos in refs/ und drei Screenshots
> - `refs/37151313493-1-192.mp4`: offizieller Trailer mit eingeblendeten Funktionen
> - `refs/41972336480-1-192.mp4`: Spielszenen (langer Ablauf 06:15 → 13:12)
> - Dazu gehören: `ATC-COMPETITOR-SCAN.md` (ältere Recherche), `ATC-SIM-PLAN.md` (Gesamtplan)
>
> „Airport Control 27“: CCC Games (davor Mini Airways), Unity, Steam Early Access ab 2026-09-22.

---

## 0. Ergebnis vorab

1. **Es ist kein Radarspiel, es simuliert alle Arbeitsplätze und den ganzen Ablauf.** Etwa die Hälfte spielt am Boden: Pushback mit Richtung der Nase → Rollroute → Warten an der Piste → Start → SID → Übergabe. Anflüge laufen umgekehrt bis zu Abrollweg und Position. Wir haben bisher nur die Hälfte in der Luft.
2. **Es überzeugt durch das Zusammenspiel der Mechaniken, nicht nur durch das Bild.** Situationsabhängige Befehle mit echten Sprechgruppen, Funkprotokoll [Platz]→[Rufzeichen] in beide Richtungen und bewegliche Fenster sorgen für das Gefühl „ich lotse“. Keins davon braucht 1:1-Grafik.
3. **Den Vorsprung bei realistischen Inhalten holen wir nicht auf und sollten es nicht versuchen.** Maßstäbliche Flughäfen, echte Lackierungen, zweisprachiger KI-Funk, Tageslauf und Wetter sind Aufwand auf Unity-AAA-Niveau. Im Web zählt: kein Einstiegsaufwand und der ganze Ablauf ohne Abstriche an der Mechanik.
4. **Größte Lücken unserer beiden Fassungen (atc-sim / atc-sim2) der Reihe nach: fehlender Bodenbereich > Form der Befehle > Inszenierung des Funks > 3D.** 3D fällt am stärksten auf, bringt für den Aufwand aber nicht am meisten.

---

## 1. Mechaniken (mit Belegen aus den Videos)

### 1.1 Vollständige Kette

| Schritt | Umsetzung dort | Beleg |
|---|---|---|
| Pushback | Freigabe mit **Richtung der Nase** (Süd/Nord …), Schlepperanimation an der Fluggastbrücke | Spielszene 00–08 s; Screenshot 2, Funk „Pushback und Anlassen frei, Nase nach Süden“ |
| Rollroute | Im Bodenradar **Route zeichnen + bestätigen/abbrechen**; Karte zeigt Routenkette (`N_B_A_A14`); türkise Pfeile am 3D-Boden | Trailer 39–54 s „Rollroute planen“; Screenshot 3 |
| Rollen steuern | Schnell rollen / Vordermann folgen / ohne Rolllicht / anhalten / warten / **Piste kreuzen** | Befehlsmenü 28–32 s; Screenshot 1 |
| Start | Warten vor der Piste → Startfreigabe mit Wind, danach schnelle Beschleunigung | Screenshot 2, Spielszene 46–53 s |
| Nach der Landung | **Abrollweg wählen** (etwa Schnellabrollweg B3), Vorbeifahrt abwarten, Boden rufen | Befehlsmenü 15–27 s |
| Übergabe | Drei Plätze GND / TWR / APP, im Funk Frequenzwechsel wie „Rufen Sie Turm 119.05“ | Screenshot 1 Funk, Umschalter unten rechts |

### 1.2 Form der Befehle (entscheidender Unterschied)

- **Situationsabhängige Befehlsleiste**: Nach der Auswahl hängen die Knöpfe unten vom Zustand ab. Beim Pushback „freigeben/warten/Piste ändern“, beim Rollen „Weg ändern/anhalten/Turm rufen/Piste kreuzen“, im Endteil „nach Landung des Vordermanns/Piste in Sicht/vorn warten“. Kein Formular mit Zahlen.
- Räumliche Befehle (Rollweg, Piste) werden im Radarfenster angeklickt und bestätigt.
- Die Texte sind Sprechgruppen. Wer die Optionen liest, lernt die Sprache.

### 1.3 Information und Inszenierung

- **Funkprotokoll**: `[Platz] → [Rufzeichen]` in beide Richtungen, mit Rückmeldung und Frequenzwechsel. Trailertext „mehrsprachiger Funk“ (KI-Sprachausgabe).
- **Flugkarte**: Rufzeichen/Kategorie/Typ + Zeitfenster (07:35 > 07:43, Plan gegen Ist) + Zustand + Route + Position und Piste + Entfernung/Tempo/Richtung/Höhe.
- **Flugliste je Platz** (unten rechts) mit Farben für den Zustand.
- **Punktetafel**: Landungen / Starts / gelbe Karten / rote Karten (oben bei 61 s).
- **Wetterfenster**: aktueller Wind und Vorhersage; Windwechsel → Entscheidung **Piste wechseln** (23 ↔ 05).
- **Bewegliche Fenster**: alles verschieb- und skalierbar, unten „Fenster bearbeiten“.

### 1.4 Darstellung (Vorsprung durch Inhalte, nur notiert)

Flughafen 1:1 (Brücken, Schlepper, rote Sperrlinien, Rollweg- und Anflugbefeuerung, PAPI), echte Lackierungen, Reifenrauch, Tageslauf (Morgennebel → Mittagsdunst → Abendrot → Sterne), Stadt im Hintergrund, filmische Kamera.

---

## 2. Stand unserer beiden Fassungen

Beide setzen denselben `ATC-SIM-PLAN.md` um und haben **denselben Umfang**: nur der Teil in der Luft (STAR → Führung → ILS-Landung; Warten vor der Piste → Start → SID → Verlassen). Pushback, Rollen und Kreuzen fehlen.

| | atc-sim | atc-sim2 |
|---|---|---|
| Umfang | ~3670 Zeilen | ~4820 Zeilen |
| typecheck | ✅ | ✅ |
| Prüfung der Simulation | `src/dev/headless.ts`, Schnelltest (2 h: 19 erzeugt / 11 gelandet / 0 Abstürze) | `scripts/sim-test.ts`, **alle 20 Prüfungen bestanden** (Bewegung/Anflug/Konflikt/Warten/Start/NaN/Leistung) |
| Ansichten | ViewHost + mount/unmount | Beide Ansichten bleiben bestehen + setVisible; Turm mit OrbitControls drehbar |
| 3D-Szene | Flacher Boden + 2 Pisten + Terminal als Kasten + Turm als Zylinder; Flugzeug aus Zylinder+Kegel+Platten, Farbe nach Kategorie | Mit Rollwegen, Nebel und Umgebung, Flugzeuge etwas feiner |
| Oberfläche | Kopfzeile + feste Spalte rechts (Zahlenfelder + Knöpfe) | Kopfzeile + Spalte, in Klassen, Befehle ebenfalls als Formular |
| Funk | Ereignisprotokoll wie ein Erzähler | ebenso (anderes Format) |
| dist vorhanden | nein | ja (node_modules lokal nachinstalliert) |

**Urteil**: Keine der beiden ist reif für einen Vergleich. Die Lücke liegt nicht zwischen ihnen, sondern in dem, was beiden fehlt. Zwei parallele Fassungen zu pflegen lohnt nicht, bald eine als Basis wählen (§4).

---

## 3. Lücken nach Wirkung aufs Erlebnis

| # | Lücke | Ebene | Wirkung | Aufwand |
|---|---|---|---|---|
| 1 | **Bodenbereich fehlt ganz**: kein Pushback, keine Rollroute, kein Kreuzen, keine Abrollwege, GROUND kennt nur takeoff | Spiel | ★★★ die Hälfte des Vorbilds existiert bei uns nicht | Groß (Rollwegdaten + Routensuche + Befehlskette), aber reine Mechanik, im Web machbar |
| 2 | **Befehle als Formular statt situationsabhängiger Leiste** | Oberfläche | ★★★ entscheidet über das Lotsengefühl | Mittel (Oberfläche + Zustandszuordnung) |
| 3 | **Funk ohne Inszenierung**: Erzähltext (`${callsign}, ${describeCommand}`) ohne [Platz]→[Rufzeichen], Rückmeldung und Frequenzwechsel | Inszenierung | ★★ sehr billig, viel Wirkung | Klein (lastInstruction ist da, nur Verpackung) |
| 4 | **Keine beweglichen Fenster / Liste je Platz / Punktetafel** | Oberfläche | ★★ | Mittel |
| 5 | **Schwache 3D-Grundlage**: kein Tageslauf, keine Befeuerung (Anflug/Rand/PAPI), keine geparkten Flugzeuge, Flugzeuge aus Grundkörpern | Darstellung | ★★ fällt am meisten auf, ist aber nicht der Kern | Mittel (Licht + prozedurale Details, kein 1:1) |
| 6 | Kein Gefühl für Flugplan (Zeitfenster / Position / Plan) | Spiel | ★ | Klein (beim Erzeugen einplanen) |
| 7 | Windwechsel löst schon einen Konfigurationswechsel aus, aber der Befehl „Piste wechseln“ fehlt | Spiel | ★ | Klein |

---

## 4. Strategie und Weg

**Positionierung bleibt** (Konkurrenzanalyse §5 gilt weiter und wird durch die Videos gestützt): keine Schlacht um Realismus mit Airport Control 27, sondern „Web ohne Hürde + mittlerer Realismus + ganzer Ablauf“. **Eine Korrektur**: Der ganze Ablauf samt Boden gehört ausdrücklich dazu. Er ist nachweislich der Kern, den Spieler wollen, und mechanisch im Web machbar.

**Ausdrücklich nicht**: Flughäfen 1:1, echte Lackierungen/Workshop, zweisprachige KI-Stimmen, 4K-Ultrawide.

**Empfohlene Reihenfolge** (Wirkung im Verhältnis zum Aufwand):

1. **P0 · Bedienung und Inszenierung** (kein neuer Bereich, zuerst die Luft „wie ein Spiel“ machen)
   - Situationsabhängige Befehle nach Phase statt Zahlenformular
   - Funk als `[Platz] → [Rufzeichen] + Rückmeldung`
   - Flugliste mit Zustandsfarben + Tafel für Landungen/Starts/gelb/rot
2. **P1 · Erste große 3D-Überarbeitung**
   - Tageslauf (Himmel + Sonne/Mond + Belichtung), Befeuerung von Piste, Rollwegen und Anflug
   - Geparkte Flugzeuge + Brücken (prozedural), Nebel und Wetter
3. **P2 · Bodenbereich** (größter Einzelposten, erst nach Bestätigung von P0/P1)
   - Daten: Rollwegnetz (Knoten + Kanten), Positionen
   - Simulation: Pushback mit Richtung, Routen und Folgen, Belegung/Kreuzen, Abrollwege
   - Oberfläche: Route im Bodenradar zeichnen, Pfeile in 3D
4. **P3 · Flugplan**: Zeitfenster, Positionen, Pistenwechsel

**Zu den beiden Fassungen** (Entscheidung beim Nutzer):
- Empfehlung: **eine als Basis**, Stärken der anderen übernehmen und archivieren. Tendenz **atc-sim2** (20 Prüfungen, die Plan §10 ausdrücklich fordert, Oberfläche in Klassen, dauerhafte Ansichten). ViewHost und Schnelltest aus atc-sim übernehmen.
- Oder atc-sim als Basis und die Tests aus atc-sim2 übertragen. Die Simulation stimmt zu 90 % überein, Zusammenführen ist günstig.
- In jedem Fall: Plan §8 steht noch auf „M0 läuft“, tatsächlich ist M0–M3 fertig. Vor dem nächsten Schritt angleichen.
