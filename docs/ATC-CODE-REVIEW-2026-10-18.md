# Code-Review: Arbeitsstand vom 2026-10-18

> Prüfzeitraum 19:22–19:36. HEAD = `49329b8`, 36 Dateien nicht eingecheckt (+607 / −347).
> **Wichtig: Während der Prüfung schrieb eine andere Sitzung ständig in den Arbeitsstand** (`world.ts` 19:25→19:29, `operations-test.ts` 19:26, `ground.ts` 19:29). Die Ergebnisse gelten also nur für den Inhalt zum Zeitpunkt der Stichprobe und sind kein Urteil über die Endfassung.

---

## 0. Fazit

1. **Die Richtung stimmt.** Aus „im richtigen Moment Freigabe klicken“ wurde „ordnen, freigeben, erholen“. Plan, Vergleich, Betriebsfenster, Wiederholung und Schutzmodus sind echte neue Mechaniken und keine Dekoration.
2. **Dieser Stand ist grün**: `npm run accept` (Typprüfung + 10 Logikgruppen) läuft komplett durch, die Simulation hat weiterhin keine Abhängigkeit zur Darstellung. Statt 108 gibt es 131 Prüfungen (neue Gruppe control mit 23).
3. **Es gibt aber 2 sichtbare Fehler und 3 strukturelle Risiken.** „Angezeigte Dauer im Menü“ und „1× ist Echtzeit“ sind zwei Hälften derselben Änderung, umgesetzt wurde nur eine. Liste unten nach Schwere.

---

## 1. Was diese Änderungen tun

| Thema | Wichtigste Änderung | Urteil |
|---|---|---|
| **Zeit und Funk** | `TIME_SCALE` 6 → 1 (1× = Echtzeit); Anweisungen gelten erst nach Funkspruch und vollständiger Rückmeldung (`pendingClearance`); eine Frequenz arbeitet nacheinander (`channelAvailable`) | Deutlich realistischer. Damit bestimmt aber die Schichtdauer das Tempo, und die wurde nicht angepasst (siehe P1-1) |
| **Schutzmodus** | `guarded` (gefährliche Freigaben abgelehnt) / `consequence` (erlaubt, Kollision heißt verloren); `runwayTraffic` trennt „Freigabe“ und „tatsächliche Belegung“; Kollision setzt `status: failed` | **Die beste Modellentscheidung dieser Runde**: Freigabe ≠ Belegung. Der Standardwert ist problematisch (siehe P1-2) |
| **Boden** | Rollwege als Einbahn (B hinaus, A hinein), Umfahrung C entfernt, neuer Abrollweg A4; Kreuzungen reservieren + Folgen; Pushback und Abrollen auf Bézierkurven | Klarere Struktur. Ohne C verschwindet das Spielelement „Umfahrung“ ganz, `bypass` ist nun tot |
| **Planung und Auswertung** | `planning` (Pistenplan/Vergleich), `operations` (Kontrolle/Böen), `journal` + `replay`, Oberfläche `decisions`, bewegliche Fenster | Die wichtigste Investition in Spieltiefe, richtige Richtung |

---

## 2. Bestätigte Stärken

- `npm run typecheck` besteht, alle 10 Gruppen von `npm run accept` grün.
- Zahl der Prüfungen: 29 (sim) + 12 (gameplay) + 18 (planning) + 4 (challenge, deckt 128 Flugpläne / 28 komplette Schichten ab) + 8 (edge) + 11 (experience) + 16 (operations) + 10 (decisions) = 108, passend zur Doku. Dazu 23 aus `control` = **131**.
- Die Schichtentrennung hält: kein Import von `three` / `react` / `ui` / `views` in `src/sim`.
- Im Browser geprüft (Chrome ohne Fenster + lokal 5173): Start, Arbeitsplatz, Radar, Bodenkarte, Funk und Flugliste erscheinen korrekt, keine Fehler in der Konsole.

---

## 3. Befunde

### P1-1 Das Menü zeigt eine falsche Dauer (fällt sofort auf)

- `src/ui/session.tsx:28`: `Math.round(level.durationMin / 6)` Minuten.
- `src/sim/world.ts:24` steht aber schon auf `TIME_SCALE = 1`, und `App.start()` setzt fest `setSpeed(1)`.
- Folge: Morgenverkehr mit 45 Spielminuten steht als „etwa 8 Minuten“ im Menü, dauert aber **45 Minuten**. Selbst mit 4× sind es 11.
- Dahinter steckt eine Produktfrage: `docs/ATC-RELEASE-ROADMAP.md` nennt 6–10 reale Minuten je Runde, tatsächlich sind es **45 Minuten bei 1×**. Entweder Schichten auf 10 Minuten kürzen, 4× als Standard oder offen „Dienst in Echtzeit“ sagen.

| Ort | Steht dort | Tatsächlich |
|---|---|---|
| Karte im Menü | etwa 8 Minuten | 45 Minuten (1×) |
| Hinweis in der Auswertung | 6 Minuten nach Pushback-Anfrage | im Code 8 Minuten (Sollzeit in `world.ts`) |

### P1-2 Voreingestellt ist „auf eigene Gefahr“, auch in den Übungen

- `world.ts:65` `options.safetyMode ?? "consequence"`; `App.tsx:40` fällt ohne gespeicherten Wert ebenfalls auf `consequence` zurück.
- In `consequence` ist `permissionError()` immer `undefined`, jede gefährliche Freigabe geht durch. Eine Kollision setzt sofort `status: "failed"`.
- Übung 3 hat zwei Abflüge und einen Anflug auf derselben Piste. Genau dort scheitern Neulinge am ehesten in den ersten 3 Minuten.
- Vorschlag: `level.lesson === true` erzwingt `guarded`. `consequence` als „Realistischer Modus“ beim Start ausdrücklich ankreuzen lassen und in localStorage speichern.

### P2-1 Wind zählt doppelt (Fensterschätzung zu vorsichtig)

- `gs` bedeutet jetzt **Geschwindigkeit über Grund**: `integrate()` addiert keinen Wind mehr, `speedTo()` rechnet ihn ins Zieltempo ein (richtig, abgedeckt durch den control-Test „Wind wird beim Integrieren nicht doppelt addiert“).
- `src/sim/runway.ts:46` und `:66` rechnen aber weiter `Math.max(ac.gs, vapp) + kt(env.windKt)`, addieren also noch einmal Wind.
- Wirkung: `approachRunwayETA` / `departureWindowEstimates` liegen bei 8–18 kt Wind um 3–8 % daneben, die „Reserve X Sekunden“ ist je nach Windrichtung systematisch zu optimistisch oder zu pessimistisch.

### P2-2 `previewCommand` nutzt eine „Schattenumgebung“, das ist zerbrechlich

```ts
// commands.ts:141
const preview = Object.assign(Object.create(env) as SimEnv, { say: noop, ..., groundLocks: new Map(env.groundLocks) });
return executeCommand(preview, { ...ac, ... }, cmd);
```

- Die reine Prüfung wird durch „Vererbung von der echten Welt + Liste leerer Funktionen“ nachgestellt.
- Ein Test sichert, dass Durchstarten und Übergabe in der Vorschau die Welt nicht ändern, aber nur für diese beiden Befehle. **Bekommt `SimEnv` später eine Methode mit Nebenwirkung und fehlt sie in der Liste, ändert die „Vorschau“ die echte Welt**, ohne Fehlermeldung.
- Vorschlag: Prüfung als eigenes, nur lesendes `validate(env, ac, cmd)` mit `CommandResult`, `executeCommand` ändert nur Zustand. Oder mindestens eine allgemeine Prüfung: `JSON.stringify(snapshot())` ist vor und nach der Vorschau jedes Befehls gleich.

### P2-3 Testhilfe `confirmed()` lässt Simulationszeit vergehen

- `scripts/test-radio.ts` ruft nach dem Befehl `step()` auf, bis die Rückmeldung wirkt (etwa 5 Sekunden).
- Dadurch sind Prüfungen mit absoluten Zeiten wie `to(world, 301)` nicht mehr kontrolliert. Mein Lauf um 19:28 scheiterte genau deshalb an `operations-test.ts:69` (wenige Minuten später wurde die Datei geändert und war grün).
- Vorschlag: `confirmed()` gibt den Wirkzeitpunkt zurück, Tests nutzen `to(world, commitAt + x)` oder relative Zeiten.

### P3-1 Tote Symbole und doppelte Namen

- `types.ts:255` enthält noch `{ kind: "taxi"; route: "main" | "bypass" }`, die Umfahrung C ist aber aus den Daten entfernt (auch der edge-Test prüft „zwei Hauptrollwege ohne C-Knoten“). `bypass` lebt nur noch als Typ und CSS-Klasse.
- `runwayBlockReason` in `runway.ts:124` ist nur ein anderer Name für `runwayWarning`. Beide tauchen in `world.ts` und `decisions-test.ts` auf und wirken wie zwei verschiedene Kriterien.

### P3-2 `world.ts` ist bereits ein Alleskönner

485 Zeilen verwalten Flüge erzeugen, Funkwarteschlange, Kollision, Wertung, Pistenbelegung, Sektor, Plan, Ereignisse, Wiederholung und Snapshot. `aircraft.ts` (458) und `commands.ts` (397) liegen ebenfalls an der Grenze von 400.
Noch geht das, aber **mit zwei Pisten oder dem Kreuzen von Pisten bricht es hier zuerst**. Vorschlag: „Funk/Frequenz“ und „Wertung/Bericht“ auslagern. Beide haben eigene Typen und klare Grenzen.

### P3-3 Streifen auf 3D-Flächen, Flughafen zu klein im Bild

Siehe `docs/review-3d-2026-10-18.png` (Stand 19:32, 1280×720, nicht lite): Auf Piste und Rollwegen erscheinen regelmäßige Querstreifen wie Texturwiederholung oder Z-Fighting. Der Flughafen füllt wenig Bild, die Perspektive wirkt flach.
Kein Funktionsfehler, passt aber nicht zu „3D ist die Hauptansicht“. Am besten als eigene Liste zur Bildabnahme mit Screenshot-Vergleich führen und nicht in Logiktests mischen.

---

## 4. Empfohlene Schritte (der Reihe nach)

1. **Zuerst die 36 offenen Dateien in Paketen einchecken** (Funkwarteschlange / Schutzmodus / Einbahnen / Oberfläche und Plan). Ein Fehlgriff kostet sonst einen ganzen Tag.
2. **Drei Zahlen korrigieren**: Dauer im Menü, die 6 Minuten in der Auswertung, beide `+ wind` in `runway.ts`. In einer halben Stunde machbar, alle sichtbar oder für Prognosen wichtig.
3. **Übungen standardmäßig `guarded`**, `consequence` wird zur bewussten Wahl.
4. **Allgemeine Prüfung für `previewCommand`** (Vorschau beliebiger Befehle ändert keinen Snapshot), damit P2-2 von Tests statt Disziplin abhängt.
5. **Eigene Runde für die 3D-Abnahme**: Oberflächen, Standardkamera, Tag/Nacht und Schatten.

---

## 5. Nicht geprüft

- Die Browsertests (`ui-test`, `planning-ui-test`, `decisions-ui-test`, `operations-ui-test`, `experience-ui-test`, `control-ui-test`, `visual-ui-test`) wurden nicht einzeln ausgeführt.
- Spielgefühl: Den Druck durch Funk nacheinander in Echtzeit kann nur ein Mensch beurteilen.
- Dateien änderten sich während der Prüfung, jeder Befund kann in der Endfassung schon behoben sein. Vor Korrekturen anhand der Zeilennummern neu prüfen.

---

# Zweite Runde (20:50, zur Fassung mit der „Umbaubeschreibung“)

> Der Arbeitsstand ist jetzt stabil (keine Schreibzugriffe nach 20:40), HEAD weiterhin `49329b8`, **43 Dateien, +683/−386 nicht eingecheckt**.

## Bestätigt

| Aussage | Prüfung | Ergebnis |
|---|---|---|
| 133 Logikprüfungen | `npm run accept` ausgeführt | ✅ EXIT=0; 29+12+18+4+8+11+16+10+25 = 133 |
| Build erfolgreich | `npm run build` | ✅ 1.012 kB / gzip 285 kB |
| Browsertest erfolgreich | `control-ui-test.mjs http://localhost:5173` | ✅ alle 5 (siehe aber Problem 4) |
| 1× ist Echtzeit | `TIME_SCALE = 1` | ✅ |
| Ausführung erst nach Rückmeldung | `pendingClearance{startsAt,readbackAt,commitAt}` | ✅ |
| Frühe Übergabe | `pendingHandoff` + Bedingung in `completeHandoff` | ✅ |
| Aufsetzen/Abfangen/ansteigendes Bremsen | Zweig landing in `aircraft.ts`: Rampe 0,4→2,2 m/s², Aufsetztempo bleibt, Querablage klingt exponentiell ab | ✅ |
| Zwei Rollwege + A4 | `kestrel.ts` ohne C-Knoten, A4 bei atM=2100 an x=-900 | ✅ |
| Automatisches Folgen | gleiche Richtung teilt Strecke + Tempo-Regler + Reservierung nur an Kreuzungen | ✅ (im Verfolger-Screenshot sichtbar) |

Flugzeugmodell in der Verfolgeransicht (Rumpf/Flügel/Leitwerk/Triebwerke/Fahrwerk + Farben) und Fluglage sind deutlich besser als zuvor, der Arbeitsplatz ist klar gegliedert.

## Weiterhin offen

**1. Die Dauer im Menü ist noch falsch (der einzige grobe Fehler, den Spieler sehen)**
`src/ui/session.tsx:28` rechnet weiter `Math.round(level.durationMin / 6)`. 1× ist Echtzeit, `start()` setzt fest `setSpeed(1)`: 45 Minuten Morgenverkehr stehen als „etwa 8 Minuten“ da. Diese Stelle wurde bei der Änderung von TIME_SCALE vergessen.

**2. Übungen starten mit „Schutz aus“**
`world.ts:65` nutzt `consequence`, `App.tsx:40` fällt darauf zurück, `start()` macht keine Ausnahme für `level.lesson`. In Übung 3 teilen sich zwei Abflüge und ein Anflug die Piste, ohne Schutz kann ein Neuling in drei Minuten scheitern. Vorschlag: Übungen erzwingen `guarded` (nur Standardwert ändern).

**3. `runway.ts` mischt Geschwindigkeit über Grund und Eigengeschwindigkeit**
`:46` und `:67` rechnen weiter `Math.max(ac.gs, kt(vappKt)) + kt(env.windKt)`. `gs` gilt über Grund, `vapp` in der Luft. Beide landen im selben `max` und bekommen Wind addiert. Ist `gs ≥ vapp`, zählt er doppelt. Lösung: `Math.max(ac.gs, kt(vappKt) + Windanteil)`.

**4. Sechs Browsertests nutzen fest `localhost:5174`**
`control/decisions/experience/operations/planning/visual` haben 5174 als Standard, `ui-test.mjs` und `dev` dagegen 5173. Sie laufen nur, wenn 5173 zufällig belegt ist und Vite ausweicht. Auf einem anderen Rechner gibt es `ERR_CONNECTION_REFUSED`, genau das passierte mir zuerst. Ein typisches falsches Grün: Adresse aus `process.env.BASE_URL` lesen oder im Skript selbst preview starten.

**5. 43 Dateien weiterhin nicht eingecheckt**
„Fertig“, aber HEAD steht auf `49329b8`, +683/−386 liegen nur im Arbeitsverzeichnis. In diesem Repository wurde schon einmal der gesamte Code gelöscht. Erst in 3–4 Commits sichern, dann die nächste Runde besprechen.

**6. Struktur**
`world.ts` hat 497 Zeilen (Erzeugen/Funk/Kollision/Wertung/Piste/Plan/Wiederholung/Snapshot in einer Klasse). Die Schattenumgebung von `previewCommand` besteht weiter (durch Tests abgesichert, neue Methoden in `SimEnv` bleiben aber ein stilles Risiko).

## Zur 3D-Ansicht

Verfolgeransicht in Ordnung. **Die Weitansicht hat noch zwei Probleme** (Screenshots `docs/review-3d-wide-2046.png` weit, `docs/review-3d-follow-2046.png` Verfolger):

- Piste und Rollwege zeigen in der Ferne „Leitersprossen“: Den Texturen fehlen Mipmaps und Anisotropie, bei flachem Blick entsteht Aliasing. `anisotropy=8` + Mipmaps sollten das meiste lösen.
- Der Flughafen ist zu klein im Bild, ein 37 m langes Flugzeug in der Weitansicht praktisch unsichtbar. Standardkamera 25–30 % näher oder „Flugzeug + Schild“ deutlicher machen.

## Zum Produkt (drei Standardwerte, keine Mechanik)

1. **Standardtempo 1× → 4×**: Echtzeit ist realistisch, aber 45 Minuten je Runde sind für neugierige Einsteiger zu lang. Auch 4× behält Funk und Trägheit.
2. **Übungen mit Schutz**: Dort soll man den Ablauf lernen und nicht die Folgen tragen.
3. **consequence in „Realistischer Modus“ umbenennen und beim Start ankreuzen**: „Schutz aus“ klingt, als hätte man etwas abgeschaltet, das Spieler für die Empfehlung halten.

## Fazit

Die Mechanik hat klar gewonnen, die Zahlen stimmen. Offen sind drei Restarbeiten: **Dauer im Menü, Standard der Übungen, Port der Browsertests**, dazu ein Commit. Zusammen unter einer Stunde. Ohne sie heißt „133 Prüfungen bestanden“ nur „auf dem Entwicklungsrechner bestanden“.

---

# Dritte Runde: Ergebnis (21:10)

Auf Wunsch von zz wurden „1 und 3, Nebensachen, 3D“ bearbeitet.

## Behoben

| Punkt | Änderung | Beleg |
|---|---|---|
| Dauer im Menü | `format.ts` erhält `DEFAULT_SPEED` / `realMinutes()`, das Menü zeigt „etwa 45 Minuten (1× Echtzeit)“, das Starttempo nutzt dieselbe Konstante | `ab5085b`/`f3cf954` |
| Port der Browsertests | Alle sieben Skripte nutzen `scripts/test-base.mjs` (Kommandozeile > `BASE_URL` > 5173) | `cf60439`; `control-ui-test` läuft am Standardport mit 5 Punkten |
| Doppelter Wind | `groundSpeedFor()` ausgelagert und in Anflugzeit, Startfenster und Abheben genutzt; kein zusätzlicher Wind mehr | `ab5085b` |
| Schattenumgebung der Vorschau | Die Liste leerer Funktionen ist nun eine Typeinteilung mit `AssertNever`: Eine nicht eingeordnete neue Methode in `SimEnv` meldet `tsc` mit Namen (getestet mit `dummyWrite`). Dazu eine allgemeine Prüfung, die Snapshots vor und nach der Vorschau jedes Befehls in einer laufenden Welt vergleicht | `32922d3`/`cf60439` |
| world zu groß | Konflikt, Kollision, Sektorgrenze und Entfernen geparkter Flugzeuge als reine Funktionen in `safety.ts`, `TICK/TIME_SCALE` in `constants.ts` (verhindert zirkuläre Importe); 497 → 471 Zeilen | `32922d3` |
| 3D aus der Ferne | Mittellinie 0,65→1,5 m, gestrichelte Pistenlinie 1,6 m, Anisotropie 4→8 + ausdrückliche Mipmaps; Übersichtskamera rund ein Drittel näher; Terminaldach spiegelt weniger (Metallwert .55→.08) | `ce1c252`/`4e4e54c` |

`npm run accept` bleibt grün (control 25 → 26, zusammen 134), `npm run build` besteht.

## Berichtigung zu den 3D-Streifen

Vorige Runde lautete mein Urteil „fehlende Mipmaps führen zu Aliasing“. Bei doppelter Auflösung zeigte sich: **Die Textur ist nicht die Hauptursache.** Die 0,65 m breite Mittellinie war in der Ferne bei „1 Pixel ≈ 2 m“ dünner als ein Pixel und wurde als gestrichelte Linie abgetastet. Die breitere Linie mildert das. Ganz weg wäre es erst, wenn die Linie in der Belagstextur liegt und mit den Mipmaps weichgezeichnet wird. Das ist Folgearbeit.

## Noch offen (Entscheidung bei zz)

1. **Übungen starten mit „Schutz aus“**: diesmal unverändert (zz nannte nur 1 und 3). Übung 3 hat weiter zwei Abflüge und einen Anflug auf einer Piste, Empfehlung: `level.lesson` erzwingt `guarded`.
2. **world.ts mit 471 Zeilen**: Weiteres Aufteilen müsste auch Felder verschieben (`score`/`reports`/`radio`), nicht nur Methoden. Nutzen und Risiko gesondert abwägen.
3. **Standard 1× / 45 Minuten je Runde**: Der Text ist jetzt ehrlich. Ob 4× Standard wird, ist eine Produktentscheidung.

## Nebenbei gefunden (unverändert)

- `taxi.route: "main" | "bypass"` in `commands.ts` behält `bypass`, laut Doku für alte Wiederholungen. Vertretbar, aber ohne echten Pfad im Typ.
- `findCollision` in `safety.ts` prüft jeden Tick O(n²) grob + Bewegungsvolumen. Bei 8–12 Flugzeugen kein Problem, ab etwa hundert braucht es ein räumliches Raster.
