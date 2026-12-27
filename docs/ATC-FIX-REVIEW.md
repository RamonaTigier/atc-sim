# Probleme im Spiel und Korrekturen dieser Runde

2026-10-18. Geprüft wurden Zustandsautomat, Prüfung der Anweisungen und Freigabe von Ressourcen, dazu Tests im Browser. Flughafen, Schichten und Bedienung blieben erhalten.

## Gefunden und behoben

| Problem | Ursache und Korrektur |
| --- | --- |
| Nach Pushback mit Nase nach Norden oder Westen entfernte sich das Flugzeug immer weiter | Die Richtung der Nase diente als Bewegungsrichtung, die Route kam nicht voran. Geschoben wird jetzt entlang des Pushback-Wegs, alle vier Richtungen führen zum Start. |
| Beenden konnte DOM-Fehler auslösen, nach dem Neustart blieben Schilder und GPU-Daten übrig | Doppeltes Aufräumen von Hand und durch den Effect entfernt, Aufräumen ist wiederholbar. Schilder, Geometrien, Materialien, Texturen und Listener werden entfernt. Eine zweite, nutzlose Animationsschleife ist weg. |
| Landungen zählten auch bei großer Höhe oder Querablage | An der Schwelle werden Höhe, Querablage und Kurs geprüft. Instabile Anflüge starten durch und werden gezählt. |
| Trotz Landefreigabe durften andere auf die Piste | Eine Landefreigabe reserviert die Piste. Landung, Aufrollen und Start teilen sich eine Sperrprüfung. Landefreigaben lassen sich zurücknehmen. Beim Abrollen wird die Piste erst frei, wenn das Heck sie verlassen hat. |
| Startfreigabe beim Aufrollen ließ das Flugzeug schon auf dem Rollweg beschleunigen | Die Freigabe wird vorgemerkt, der Startlauf beginnt erst nach Aufrollen und Ausrichten. |
| Flugzeuge hielten beim Ausrollen vor dem Abrollweg oder sprangen zurück, wenn ein verpasster gewählt wurde | Bremsung und Abstand werden einheitlich berechnet, danach bleibt Rolltempo. Wählbar sind nur Abrollwege, die sicher erreichbar sind. |
| Tempoanweisungen in Anflug und Abflug wirkten nicht, Zustand nach Abbruch des Anflugs widersprüchlich | Die automatische Tempowahl beachtet deine Vorgabe. Kurs- oder Direktanweisung im Anflug führt zurück in die Führungsphase. |
| Nach dem Überfliegen der Piste ging kein Direktflug zum IAF mehr | Die Automatik überschrieb die Route in jedem Bild. Jetzt gibt es einen einmaligen Hinweis, deine neue Führung bleibt gültig. |
| Belegte Positionen blockierten alle späteren Flüge, bei voller Belegung wurden Positionen doppelt vergeben | Jeder fällige Flug wird einzeln geprüft, wartende Abflüge blockieren keine Anflüge. Bei voller Belegung wird gewartet, während des Hineinrollens ist die Position reserviert. |
| Ungültige URL-Parameter führten zu weißem Bildschirm, extreme Vorspulwerte blockierten lange | Unbekannte Schichten führen zur Auswahl zurück. Vorspulen endet spätestens mit der Schicht, nur endliche Zahlen sind erlaubt. |
| Ab 60 Funkzeilen kein automatisches Scrollen mehr | Auslöser ist die ID der letzten Zeile. Dazu begrenzte Protokollgröße, ablaufende Hinweise und getrennte Kopien verschachtelter Objekte im Snapshot. |

## Verbesserte Bedienung

- Neues Radar mit Auswahl per Klick und Tastatur, zeigt Flugzeuge, Rufzeichen, Höhe, Wegpunkte und gewählte Route.
- Auswahl per Klick auf der Bodenkarte. Flugkarten haben zwei Zeilen, damit lange Zustände nicht gequetscht werden.
- Anzeige von Piste (frei / belegt / reserviert), Wind, Restzeit und letzten Ereignissen.
- Die Befehlsleiste zeigt Hinweise zur Phase. Ohne Leitstrahl oder bei belegter Piste sind Knöpfe gesperrt und nennen den Grund.
- Seitenfenster und Befehlsleiste überlappen bei 1280×720 und 1024×768 nicht mehr. Kürzel für Ansicht und Tempo bleiben und stören fokussierte Knöpfe nicht.
- Pistennummern an beiden Enden korrigiert. Normale Landungen werden nicht mehr als roter Konflikt markiert. Die Auswertung zählt Durchstarten.

## Prüfung

- Simulationstests von 13 auf 29 erweitert, darunter vier Pushback-Richtungen, Reservieren und Freigeben der Piste, stabiler Anflug, Erholung nach dem Durchstarten, Abrollen, volle Positionen und getrennte Snapshots.
- Morgenverkehr komplett automatisch gesteuert: 6 Landungen, 5 Starts, 0 Verstöße, 0-mal durchgestartet.
- Browsertests: unbekannte Schicht, dreimal Beenden und Neustart, Radarauswahl, Pause und Zeitraffer, drei Ansichten, Kürzel, zwei Desktopgrößen, Neustart nach der Auswertung. Geprüft auf Browserfehler und Reste von Szene und Schildern.
- TypeScript-Prüfung und Build erfolgreich.

## Gute Richtungen für später

Oben steht die erste Prüfrunde. Spätere Runden ergänzten Rollfreigaben von Hand, Reservierungen am Boden, Routen auf der Karte, Pistenreihenfolge, bewegliche Fenster, Seeds und Wiederholung. Plan und Fortschritt stehen in `ATC-PLAYABILITY-PLAN.md`. Offen bleiben Verfahren für die Gegenrichtung, zwei Pisten und die Balance mit echten Spielern.

## Unabhängige Prüfung und Nachprüfung durch GPT-6.1 Sol

2026-10-18, auf Nutzerwunsch mit GPT-6.1 Sol und mittlerer Denktiefe, geprüft wurde der noch nicht eingecheckte Stand. Der Unteragent las nur Code, schrieb temporäre Skripte zur Reproduktion und berichtete. Der Hauptagent korrigierte, danach prüfte derselbe Unteragent gezielt nach.

| Priorität | Bestätigtes Problem | Korrektur und Nachprüfung |
| --- | --- | --- |
| P2 | Ein geplanter, noch nicht freigegebener Vordermann reichte über den Beginn der Kontrolle hinaus. Der Nachfolgende wurde trotzdem mit dem ursprünglichen Ende geschätzt, etwa 36 Sekunden zu früh. | `sim/operations.ts` und `sim/planning.ts` legen für jeden Snapshot einen eigenen Kontext für Kontrollfenster an. Überschreitet ein Vordermann den Beginn, verschiebt sich die ganze Kontrolle für alle dahinter. In der Reproduktion änderte sich die Schätzung von 450 auf 488,3 Sekunden, tatsächlich waren es etwa 486,2. Die gut 2 Sekunden sind Schätzfehler des Modells. Nach der Kontrolle wird sie nicht doppelt addiert. |
| P2 | Wurde ein gelandetes Flugzeug beim Abrollen noch auf der Piste angehalten, konnte die Kontrolle nicht beginnen. Der Plan zeigte trotzdem eine immer weiter rückende feste Zeit. | Bei bewusstem Halt oder Blockade am Boden gilt die Freigabezeit als unbekannt. Belegung, Start, Freigabe und Verspätung der Nachfolgenden stehen auf „offen“, der Hinweis nennt das Flugzeug, das weiter muss. Danach wird neu geschätzt. Auch nach 200 Sekunden Wartezeit korrekt. |
| P2 | Bei 390×844 verdeckte die Flugliste Ankündigung und Knopf zum Vorziehen, neue Spieler konnten das Fenster verpassen. | Unten am Handy gibt es jetzt den festen Zugang „Lage“ mit Anzahl. Antippen blendet andere Bereiche aus und öffnet die Karte. Der Unteragent prüfte Trefferfläche, echte vorgezogene Kontrolle und erneutes Öffnen. |

Letzter Stand: 98 Logiktests bestanden. Der Browsertest zu Betriebsereignissen umfasst Kontrolle und Ende, wetterbedingte Grenzen, Gründe im Plan, Auswertung und Wiederholung sowie echte Klicks auf Desktop, Tablet und Handy. TypeScript und Build bestanden. Die Nachprüfung fand keine neuen klaren Fehler durch diese drei Korrekturen. Das gilt nur für diese Codeprüfung und gezielte Reproduktion. Spielspaß und Schwierigkeit müssen echte Spieler beurteilen.
