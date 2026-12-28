# Umbau: Simulationstempo, Freiheit bei Freigaben und Bewegung am Boden

Datum: 2026-10-18. Gilt für das Spielverzeichnis `atc-sim/`.

## Ergebnis der Prüfung

| Rückmeldung | Ursache und Lücke | Umsetzung in dieser Runde |
|---|---|---|
| Auch 1× ist zu schnell | `TIME_SCALE = 6` stauchte Bewegung, Bremsen und Funkzeiten. Eine Schicht von 45 Minuten dauerte nur 7,5 reale Minuten | 1× ist Echtzeit. 2×, 4×, Pause und „Nächste Anfrage“ bleiben |
| Freigaben zu stark eingeschränkt | Echte Belegung, Reservierung für andere Landungen, Wirbelschleppen, Planreihenfolge, Wetter, Kontrolle und geschätzte Fenster führten alle zur selben Ablehnung | Schalter „Schutz“ oben, voreingestellt aus. An: Risiken werden abgelehnt. Aus: Warnung, du entscheidest, echte Kollision oder Überschießen der Piste führt zum Scheitern |
| Landung wirkt wie eine Vollbremsung | 6-faches Tempo verstärkte den Eindruck; beim Aufsetzen wurde hart auf 140 kt gekappt und sofort ausgerichtet; Aufsetzen direkt an der Schwelle ohne Höhe und Abfangen; beim Abrollen sprang der Kurs um 90°, Position und Tempo sprangen mit | Etwa 15 m Höhe über der Schwelle, 250 m Abfangen; Tempo und Kurs beim Aufsetzen bleiben erhalten; Bremsen steigt von 0,4 auf 2,2 m/s²; Kurs, Querablage und Abrollweg ändern sich stetig |
| Luft- und Bodenphysik vermischt | `gs` heißt Geschwindigkeit über Grund, in der Luft wurde trotzdem noch einmal Wind addiert; Abheben wurde ohne Wind berechnet | Geschwindigkeit über Grund wird direkt integriert; Rücken- und Gegenwind fließen bei der Umrechnung des Zieltempos ein, Abheben und Zeitschätzung nutzen dieselbe Umrechnung |
| Übergabe ohne Ablauf | `issue()` änderte das Flugzeug sofort, nur das Protokoll der Rückmeldung kam 2,5 Sekunden später | Jede Anweisung wird erst gesprochen, dann zurückgemeldet, dann ausgeführt. Gleiche Frequenz nacheinander, verschiedene parallel. Die Oberfläche zeigt Phase, Countdown und Fortschritt |
| Keine frühe Übergabe | Nur in fester Phase und Höhe anklickbar, Bestätigung und echte Übergabe vermischt | Turm schon beim Rollen rufen, gilt ab dem Rollhalt; am Rollhalt vorab an DEP, gilt nach dem Abheben ab 1500 ft; GND nach dem Aufsetzen |
| Flugzeug dreht sich beim Pushback | Der Bug verfolgte von Anfang an den Endkurs, getrennt vom Weg; im Modus „Mit Hilfe“ wurde nach 40 m abgebrochen | Langsames Schieben auf einer Kurve, der Bug folgt der Tangente der Gegenrichtung; Ende erst am Vorfeldpunkt; beide Modi nutzen denselben Weg; kein Drehen im Stand |
| Netz zu dicht, Westseite nicht verbunden | Drei Parallelwege P/A, B, C und eine zusätzliche Schleife im Osten; westlichster Abrollweg nur bei x=-400 | A nach Westen für Ankünfte, B nach Osten für Abflüge; C und Ostschleife entfernt, nötiger Westring bleibt; A4 ergänzt, 2100 m nach der Schwelle, Anschluss bei x=-900 |
| Kein Gefühl von Kolonne | Rollwege wurden komplett exklusiv vergeben, Nachfolgende hielten oft weit entfernt abrupt an | Gleiche Richtung teilt sich die Strecke; Tempo richtet sich nach Vordermann, Länge, Abstand und Bremsweg; automatisches Halten und Anfahren; reserviert werden nur Kreuzungen |

Aus den Beobachtungen anderer Agenten bestätigten sich der 6-fache Takt, der Sprung beim Aufsetzen und der überflüssige Weg C. Nur auf 3× zu gehen würde die Bewegung weiter stauchen, nur die Übergabe zu verzögern löst die übrigen Handlungen nicht, und Drehen im Stand nach dem Pushback reicht ebenfalls nicht. In der Darstellung standen außerdem feste C-Schilder, Kartenbeschriftungen und Randlichter. Nur Daten zu löschen genügt also nicht.

2,2 m/s² ist ein einstellbarer Bremswert fürs Spiel und keine Aussage über alle echten Flugzeugtypen. Echtes Ausrollen hängt auch von Gewicht, Schubumkehr, Störklappen, Radbremsen und Belag ab. Diese Runde stützt sich auf die Phasen Abfangen, Aufsetzen des Hauptfahrwerks, Absenken des Bugrads und Bremsen am Boden aus dem [FAA Airplane Flying Handbook, Kapitel 16](https://www.faa.gov/sites/faa.gov/files/regulations_policies/handbooks_manuals/aviation/airplane_handbook/17_afh_ch16.pdf), um die Übergänge stetig zu machen. Es bleibt ein leichtes kinematisches Modell.

## Regeln für Freigaben und Scheitern

- **Startlauf**: `takeoffRollM` in `src/data/aircraft-types.ts` gibt die Rollstrecke ohne Wind an. Daraus folgt eine gleichmäßige Beschleunigung (`takeoffAccel` in `runway.ts`), die auch das Startfenster nutzt. Die Werte sind gerundete, typische Größen.
- **Schutz an**: Zu geringe Entfernung, kurzer Endteil, Belegung, Wirbelschleppen, Plan, Kontrolle und Windgrenze des Typs können ablehnen. Anweisungen zu Anflug, Rollen und Warten bleiben zum Entschärfen möglich. Kommt beim Startlauf ein Hindernis zu nah, wird gebremst oder der Start abgebrochen.
- **Schutz aus**: Dieselben Bedingungen erscheinen als Warnung, die Freigabe ist erlaubt. Ein knappes geschätztes Fenster bremst niemanden automatisch, eine Reservierung erzwingt kein Durchstarten. Die Crew startet weiterhin durch, wenn die Landefreigabe fehlt oder Höhe, Ablage oder Tempo nicht passen.
- **Echtes Scheitern**: Die angenäherten Rumpf- und Flügelformen schneiden sich auf ähnlicher Höhe, ein Flugzeug trifft das Kontrollfahrzeug oder schießt über die Piste hinaus. Danach hält die Simulation an, nennt die Beteiligten und bietet Neustart und Auswertung. Ein Erfolg wird nicht gespeichert.
- Freigaben mit Warnung lassen sich anklicken, werden aber nicht mit E vorgeschlagen und müssen nicht erteilt werden, um weiterzukommen. Automatisches Folgen und Vorrang an Kreuzungen gehören in beiden Modi zum Fahrverhalten. Ohne Schutz trägst du das Risiko bei Starts und Landungen, das Folgen am Boden bleibt aktiv.
- Weiterhin abgelehnt werden ungültige Werte, falsche Phasen und Anweisungen nach der Übergabe an DEP. Ohne diese Voraussetzungen lässt sich die Handlung nicht ausführen.

## Funk und frühe Übergabe

Jede gültige Anweisung speichert `startsAt / readbackAt / commitAt`, mit fester Simulationszeit nach Textlänge.[^1] Vor der vollständigen Rückmeldung gilt die alte Freigabe weiter, ein geparktes Flugzeug bewegt sich nicht vorzeitig. Während eines Funkspruchs nimmt dasselbe Flugzeug keine weitere Anweisung an, auf einer Frequenz sprechen nie zwei gleichzeitig.

[^1]: Seit der Übersetzung (2026-12-27) hängt die Dauer an der Art des Befehls statt am Text, mit unveränderten Werten. So läuft das Spiel in jeder Sprache gleich ab.

Beim Bestätigen werden Zustand und Schutz erneut geprüft. Beginnt bei aktivem Schutz während des Funkspruchs eine Pistenkontrolle, wird eine noch nicht bestätigte Startfreigabe nicht wirksam, Funk und Hinweis nennen den Grund. Pause hält den Funk an, Fortsetzen oder „Nächste Anfrage“ führt ihn weiter.

Bestätigung und Wirkung der frühen Übergabe sind getrennt: Eine bestätigte Vorab-Übergabe an DEP belegt nur `pendingHandoff`, nicht den Funkplatz. Der Turm kann also normal aufrollen und starten lassen. Ist die Bedingung erfüllt, wechselt die Zuständigkeit genau einmal und zählt einmal. Durchstarten löscht veraltete Vorab-Übergaben.

Zum Ton gehören lokale Signaltöne, Rauschen und Stimmen aus Browser und Betriebssystem. Ob ein Funkspruch fertig ist, bestimmen Text und Fortschritt der Rückmeldung. Das Ende einer Sprachausgabe des Betriebssystems dient nicht als Simulationsuhr.

## Hinweise zu Rollwegnetz und Kolonnen

1. Knoten auf A behalten intern das Präfix P, die Oberfläche zeigt einheitlich A. B ist der zweite Parallelweg. Verbindungen zu Positionen und die vier Abrollwege zählen nicht als weitere Parallelwege.
2. Von A4 führt zu jeder Position eine gerichtete Route, bei Bedarf über die Westverbindung zurück auf B Richtung Osten. Im Osten bleibt nur B1090 → P1090 → LINEUP.
3. Pushback, Aufrollen und Abrollen verlaufen in Kurven. 3D-Beläge und Bodenkarte nutzen dieselben Kontrollpunkte. An normalen Kreuzungen wird innerhalb des Belags abgerundet, die Knoten bleiben für Reservierungen erhalten.
4. Das Folgen gilt über Zwischenknoten hinweg. Erst wenn der nächste Abschnitt wirklich abbiegt, werden Fahrzeuge hinter der Kurve ausgeblendet. So folgt niemand einem Flugzeug auf einem anderen Zweig und übersieht keinen Vordermann in gleicher Richtung.
5. Der Halteabstand an Kreuzungen berücksichtigt beide Flugzeuggrößen, damit Flügel von Großraumjets niemanden an der Einmündung streifen. Belegt der Vordermann die Kreuzung, beansprucht der Nachfolgende sie nicht.
6. Nutzer der Piste werden aus dem echten Zustand abgeleitet und nicht mehr durch Überschreiben einer einzelnen ID versteckt. Der Snapshot enthält alle.

## Reihenfolge von Umsetzung und Abnahme

1. Ausgangsstand und vorhandene Referenz-Klone prüfen, Git-Verlauf erhalten.
2. Uhr anpassen, Risikohinweis und Ablehnung trennen, Schutzschalter und Scheitern anbinden.
3. Deterministischen Funkablauf und frühe Übergabe einbauen, mit Fortschritt, Snapshot und Wiederholung verbinden.
4. Aufsetztempo, Abfangen, ansteigendes Bremsen, Kurs und Abrollweg korrigieren, Windanteile bei Geschwindigkeit über Grund und Abheben berichtigen.
5. Pushback neu bauen, auf zwei Rollwege reduzieren, westlichen Abrollweg und Schilder ergänzen, automatisches Folgen und Vorrang schaffen.
6. In der Schicht „Betriebslage“ fragt die AT72 schon in Minute 6,5 nach Pushback, damit sie nach Schieben, Rollen und Funk noch während der Böen wartet. Die Zufallsfolge der Seed-Flugpläne bleibt gleich. Seed-Schichten dauern nun 45 Minuten, die Sollzeit für Abflüge liegt 8 Minuten nach der Anfrage. Das passt zu Schieben, Rollen und Funk.
7. Alte Tests auf Ablehnung schalten den Schutz ausdrücklich ein, alte Tests mit sofortigen Anweisungen warten auf den echten Tick der Rückmeldung. Es gibt keine Sonderregel, die sie überspringt. Neu sind Tests zu Steuerung, Physik und Folgen sowie Browsertests für Schalter, Warnung, Funk, Scheitern und Handy.

Die Regeln der Wiederholung haben jetzt Version 2. Gespeichert werden Schutz zu Beginn und jede Umschaltung, Zwischenzustände des Funks eingeschlossen. Aufnahmen mit alter Physik werden nicht stillschweigend nach neuen Regeln abgespielt. Der alte Befehl `taxi.route = bypass` gilt weiter als Name der Hauptroute. Gelöschte C-Punkte werden nicht zu erfundenen Wegen.

## Prüfung in dieser Runde

- `npm run accept`: neun Gruppen, 133 Logikprüfungen, darunter 128 Seed-Flugpläne, 28 komplette Seed-Schichten, 18 dichte Wellen sowie alle Schichten und Wiederholungen.
- `npm run control:ui:test`: prüft mit echten Klicks gespeicherten Schutzschalter, dasselbe Risiko in beiden Modi, Ausführung erst nach der Rückmeldung, frühe Übergabe an DEP, Scheitern nach Kollision, Karte mit zwei Rollwegen und Handy-Layout.
- Betroffene Browsertests zu Anflug und Abflug, Betriebslage und Entscheidungen wurden gesondert geprüft.

Weitere Physik könnte Bremsstufen je Typ, nasse Piste, Schubumkehr und Störklappen, mehr Schlepprichtungen und Lenkwinkel umfassen. Vollständige Aerodynamik, Abdrift bei Seitenwind und Integration von Gewicht und Schub gehören nicht zum jetzigen kinematischen Modell.
