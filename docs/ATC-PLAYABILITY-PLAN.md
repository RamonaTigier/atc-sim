# Kestrel Approach: Lückenanalyse und Plan zur Spielbarkeit

2026-10-18. Wunsch des Nutzers: das ganze Spiel an den zwei Videos in refs messen, Modelle verbessern und mit dem Code beginnen. Der Text trennt Belege, Entwurfsziele und spätere Erweiterungen. Abnahmewerte sind Ziele und nicht schon umgesetzt.

## 1. Heutiges Urteil

Zu Beginn dieser Runde konnte das Spiel Starts und Landungen zeigen und bestand 29 Simulationstests. Normale Spieler klickten aber vor allem im richtigen Moment auf Freigaben. Vorausplanung, räumliche Steuerung, Preis der Wahl und Erholung nach Fehlern fehlten. Mehr Verkehr deckt Stillstand am Boden auf. Aus der Vorführung wird so noch kein Spiel zur Stoßzeit.

TypeScript / React / Three.js und die reine Simulationsschicht bleiben, umgebaut wird schrittweise. Erst ein Flughafen mit solidem Gesamtablauf, dann zwei Pisten und weitere Flughäfen. Modelle und Spiel wachsen gemeinsam: 3D muss Positionen, Routen, Rollhalte, Piste und Zustände richtig zeigen.

## 2. Belege

- `refs/37151313493-1-192.mp4`, 144,999 s: Texte und Bild belegen Pistenzuteilung, Rollrouten und Funk.
- `refs/41972336480-1-192.mp4`, 75,476 s, neu geprüft: 00:20 Boden rufen/Abrollweg, Zeiten und Position; 00:29 Warten beim Rollen, Piste kreuzen, Listen je Platz; 00:55 Weg auf der Karte bearbeiten, bestätigen/abbrechen, Route.
- Drei aktuelle Screenshots des Nutzers, der Code in `atc-sim/src`, Versuche ohne Browser mit ganzen Schichten und dichtem Verkehr.
- Alte Pläne nur als Geschichte. Ihre Angaben zu Funktionen, Versionen und Videozeiten gelten nicht als aktuell. Videos belegen auch keine Algorithmen hinter nicht gezeigten Funktionen.

## 3. Messwerte vor dem Umbau

Alle Werte vom selben deterministischen Test-Bot, kein Spieltest mit Menschen.

| Größe | Ergebnis | Bedeutung |
| --- | --- | --- |
| Morgenverkehr | 45 Spielminuten = 7,5 reale (1×) | Sollte Wellen und mehrere Planungsrunden bieten |
| Bewegungen | 6 Landungen, 5 Starts, 0 Verstöße, 0-mal durchgestartet | Bei wenig Verkehr läuft es |
| Erfolgreiche Befehle | 34; Abflug etwa 2, Anflug etwa 4 je Flug | Route, Übergabe und Service erledigt meist das System |
| Zwei oder mehr Anflüge zugleich | 219 Spielsekunden, etwa 8,1 % der Schicht | Ordnen ist fast nie nötig |
| Erste Landung in der Übung | 391 Spielsekunden, etwa 65 reale | Warten braucht Zweck und Anleitung |
| Übung ohne Flugzeug | etwa 77 reale Sekunden, 38,5 % von 200 | Nach dem Ziel wird nur auf die Uhr gewartet |
| Dichter Verkehr | Abstände × 0,55, Grenze 12; 5 Landungen, 3 Starts, 1 Verstoß, 1-mal durchgestartet | Mehr Flugzeuge allein machen kein Spiel |
| Ende des dichten Versuchs | 6 Flugzeuge am Boden bewegen sich 10 Spielminuten nicht | Ausweichen kann nur anhalten, gegenseitiges Warten bleibt ungelöst |
| Echte Größe des Hangardachs | Hülle etwa 2×45×720 m | Skalierung + Drehung ließ das Modell durch die Piste ragen, ein Geometriefehler |

## 4. Wichtigste Unterschiede zum Vorbild

| Bereich | Stand | Folge für Spieler | Richtung |
| --- | --- | --- | --- |
| Boden | Nach Pushback automatisch auf dem einzigen kürzesten Weg, nach der Landung automatisch zur Position | Kein Gewinn durch Route und Reihenfolge | Halt nach Pushback, Rollfreigabe, Vorschau und Bestätigung, Grund für Stau, Umleiten/Vorrang |
| Netz | Ein Hauptrollweg für beide Richtungen, ohne Reservierung und Kreuzungslogik | Bei Dichte Kopf an Kopf, ohne Lösung | Ankunft und Abflug trennen, Alternativen, Richtungen, Konfliktpunkte und Reservierung |
| Gemeinsame Piste | Eine Belegungs-ID + eine Landefreigabe reserviert lange | Sicher, aber grob und ohne Blick in die Zukunft | Belegung, Freigabe und geplante Reihenfolge trennen; erst erklärbare Fenster, Sperre beim Ausführen bleibt |
| Ordnen im Anflug | Ein Einflug/eine STAR; Liste nach Entfernung; kein Warten | Kein Abwägen von schnell/langsam, Einfädeln, Zwischenstart | Ankunftszeit/Nummer, Warten/Fortsetzen, Erholung nach Durchstarten, Tempo und Wirbelschleppen |
| Konflikte | Nur aktueller Abstand, keine Vorhersage | Erst erkennbar, wenn es zu spät ist | Vorhersage und Verstoß trennen; Partner, Zeit und Grund zeigen |
| Plätze | GND/TWR/APP nur als Funktext | Ablauf ohne Zuständigkeit | Zugehörigkeit, gültige Übergabe, Filter und Hinweise; mit Hilfe weniger Wiederholung |
| Rückmeldung | Befehl wirkt sofort, Rückmeldung nach 2,5 Spielsekunden | Die Verzögerung ist keine Warteschlange; 0,42 reale Sekunden spürt niemand | Zustände „gesendet/läuft/wartet“, Dringendes zuerst, Funk nicht als Strafe |
| Typen und Positionen | Kategorie und Größe vorhanden, aber ungenutzt | Groß und klein unterscheiden sich kaum | Leistungsgrenzen, passende Positionen, Abstände, Belegungszeit |
| Wertung | Nur Bewegungen und Verstöße; `points` wird verworfen, Durchstarten zählt nicht | Unklar, warum man noch einmal spielen sollte | Sicherheit/Umfang/Verspätung, Rückblick; sicheres Durchstarten ist kein Fehler |
| Lernen und Rhythmus | Fester Text, zwei Schichten, Start mit Stoßzeit; Übung wartet nach der Landung auf das Ende | Neulinge verpassen Schlüsselmomente, Könner haben kein Ziel | Aufgaben in Stufen, Pausen, Ende bei Ziel; Wellen und Regeln |
| Arbeitsplatz | Kleine feste Bereiche, Radartext etwa 7–8 px, Überlappung | Viel Information, unklare Priorität | Lesbares Radar, ausweichende Schilder, Zustandsebenen, Warteschlange, anpassbare Fenster |
| 3D | Zusammengesetzte Körper, falsches Dach, schwacher Boden und Maßstab | Unglaubwürdig, hilft nicht beim Verstehen | Aufbau und Maße, Silhouette/Material/Fahrwerk, Markierungen, Lichter, ruhige Kamera |
| Wiederspielen und Debuggen | Fester Plan, keine Ergebnisse, kein Seed, keine Wiederholung | Schwer zu verbessern, seltene Staus nicht auffindbar | Gleicher Seed wiederholbar, Protokoll, Ergebnisse; vollständige Wiederholung später als eigenes Modul |

## 5. Produktziel und Grundsätze

Lotsenspiel für den ganzen Ablauf im Desktop-Browser. Spieler verantworten Reihenfolge, Freigaben und Konflikte, Piloten fliegen, rollen und weichen im Normalfall aus.

Als Startwert dauert eine Schicht 8–15 reale Minuten, Übungen sind kurze Aufgaben. Pause geht immer, Zeitraffer steuert den Rhythmus. In der Spitze stehen 2–4 sinnvolle Dinge gleichzeitig an, keine Dutzende gleicher Klicks.

Drei Abwägungen kehren immer wieder:

1. Schnell hinter langsam: reduzieren, warten oder umordnen?
2. Eine Landung naht, zwei warten am Rollhalt: Reicht ein Fenster sicher?
3. Naher Abrollweg spart Pistenzeit, der Rollweg ist voll: weiter ausrollen oder auf Entlastung warten?

Jede Ablehnung wird begründet, jedes Warten nennt wen oder was. Das System „repariert“ schlechte Planung nicht durch Versetzen oder heimliches Entfernen.

## 6. Spielentwurf im Detail

### 6.1 Abflug

Anfrage an der Position → Pushback → Warten auf Rollfreigabe → Route wählen/ansehen → Freigabe → Rollhalt → Turm rufen → Aufrollen/Start → Start → Übergabe.

Eine empfohlene Route senkt den Aufwand, Weg, Stau und Alternative müssen aber sichtbar sein. Die Pushback-Richtung soll zu Geometrie und Abrollweg passen, vier fast gleiche Zierknöpfe helfen nicht.

### 6.2 Anflug

Anfrage → Reihenfolge → Tempo/Höhe/Warten → Leitstrahl → Turm rufen → Landung → Abrollweg → Piste frei → Boden rufen → Position und Route → angekommen, Service beendet.

„Gelandet“ und „abgefertigt“ getrennt zeigen. Sind alle Positionen voll, zuerst von der Piste an einen sicheren Platz. Die Piste darf nie dauerhaft blockiert sein. Durchstarten braucht einen klaren Rückweg und Hinweise.

### 6.3 Sicherheit am Boden

- Der Plan enthält Richtungen, Tempo, erlaubte Typen, Konfliktpunkte und sichere Halte. Ankunft und Abflug möglichst trennen, Zusammenführungen für Entscheidungen behalten.
- Nur das nächste Stück oder den Konfliktbereich reservieren, nicht die ganze Route. Feste Vorfahrt gegen Verhungern, unabhängig von der Map-Reihenfolge.
- Bewusstes Halten, Vordermann, belegte Strecke, fehlende Position und fehlende Freigabe unterscheiden.
- Pushback-Konflikte an der Position prüfen, Kurven nicht durch Gras, Größe in den Freiraum einrechnen.
- Überwachung auf Stillstand macht ausführbare Vorschläge. Warten auf dich ist erlaubt, endloses gegenseitiges Warten nicht.

### 6.4 Reihenfolge in Luft und auf der Piste

- Radar zeigt Nummer, Ankunftszeit, Endteil, Freigabe und nächsten Bedarf. Liste nach Entfernung und Dringlichkeit.
- Zuerst Warten/Fortsetzen, Direkt, Erholung nach Durchstarten und Tempogrenzen, danach komplexere Verfahren.
- „Belegt“, „freigegeben“ und „geplant“ trennen. Ziehen ändert nur die Absicht und umgeht keine Prüfung.
- Fenster aus Eintritt, Dauer und Unsicherheit. Zuerst strenge Sperre, komplexere bedingte Freigaben erst nach Belastungstests.
- Abstände sind Spielwerte und keine echten Vorschriften. Warnungen kosten nichts, erst zu wenig Abstand ist ein Ereignis.

### 6.5 Lernen, Modi, Inhalte

Mit Hilfe laufen übliche Übergaben und empfohlenes Rollen automatisch, im Standard gibst du frei und wählst Routen. Bewegung und Sicherheit sind gleich.

Vorschlag:

| Schicht | Neue Entscheidung | Erstes Ziel |
| --- | --- | --- |
| Erster Empfang | Auswählen, Anflug, Landung | Neulinge landen in 3 Minuten, sofortige Rückmeldung |
| Erster Abflug | Pushback, Rollen, Start | Ohne Anleitung beide Ketten schaffen |
| Kreuzungsmoment | Einer rein, einer raus | Mindestens zwei sichere, vergleichbare Lösungen |
| Morgenverkehr | Schnell/langsam, Schlange, Abrollweg | 8–15 Minuten mit mehreren Runden, kein Stillstand durch den Algorithmus |
| Schwere Welle | Wirbelschleppen, große Positionen, Langsame | Reihenfolge erzeugt erklärbare Unterschiede |
| Abenddienst | Licht, schlechte Sicht, vorsichtige Fenster | Lesbar, Umgebung hat Bedeutung für die Bedienung |

Seeds und freies Spiel dienen der Wiederholung. Windwechsel, Sperrung und zwei Pisten erst nach Verfahren für die Gegenrichtung, Belegungsmodell und Tests.

### 6.6 Wertung und Rückblick

- Ereignisse nach Schwere; Umfang, voller Ablauf, mittlere und gesamte Verspätung getrennt.
- Sicheres Durchstarten ist eine Lösung. Eine Note „ohne Durchstarten“ darf nicht zu riskanten Landungen verleiten.
- Am Ende wichtige Ereignisse, Wartegründe, offene Flüge und verlorene Zeit, mit Sprung zu Flug und Zeitpunkt.
- Bestwert je Schicht und Seed für den Vergleich. In Übungen zählt das Ziel, keine komplizierten Punkte.

## 7. Modelle und Bild

### 7.1 Flughafen

Zuerst echte Geometrie: Hangardächer mit klarer Breite/Höhe/Länge, Gebäude nicht in Sicherheitsflächen. Terminal in Körper, Glas, Dach und Brücken gliedern, Brücken sinnvoll anschließen, Positionen mit Leitlinien und Nummern.

Beläge für Piste, Hauptrollweg, Verbindungen und Vorfeld unterscheiden. Mittellinien, Ränder, Haltelinien, Namen der Abrollwege und nötige Lichter ergänzen. Routen und 3D nutzen dieselben Daten, keine zweite Fassung in der Darstellung.

### 7.2 Flugzeuge

Drei parametrische Silhouetten für Schmalrumpf, Großraum und Turboprop: veränderlicher Rumpfquerschnitt, gepfeilte Flügel, Leitwerk, Triebwerke, Cockpitfenster, Fahrwerk und Reifen. Erkennbar durch Proportion, nicht durch bedeutungslose Kleinteile.

Rumpf, Glas, Metall und Leitwerk mit eigenem Material. Bodenhöhe berücksichtigt Fahrwerk und Reifen, kein Rumpf im Boden. Fahrwerk in der Luft ein, am Boden aus; Propeller drehen sich; Lichter mit geteiltem Material oder Instanzen statt je einer Lichtquelle.

### 7.3 Kamera und Umgebung

Der Turm zeigt Piste und Vorfeld, von oben sieht man auf Knopfdruck alles, der Verfolger dringt nicht in Gebäude ein. Ziehen hebt die Auswahl nicht auf, verschwundene Ziele haben einen klaren Rückfall. Tag und Dämmerung, lesbares Licht, Schatten, Belichtung. Modellfehler nicht hinter Nebel oder Überstrahlung verstecken.

Qualitätsstufen und Sparmodus bleiben. Erst auf normalen Notebooks mit integrierter Grafik und vielen Flugzeugen messen, dann über Detailstufen entscheiden.

## 8. Technik und Abhängigkeiten

Simulation und Darstellung bleiben getrennt. Vorgeschlagene Aufteilung:

- `sim/ground.ts`: Bewegung am Boden, Durchfahrt, Gründe für Stau.
- `sim/runway.ts`: Belegung, Freigabe, Prüfung und Zeitfenster.
- `sim/sequencing.ts`: Ankunftszeit, Reihenfolge, künftige Konflikte.
- `sim/traffic.ts`: Wellen, Seed und sicheres Einsetzen.
- `sim/scoring.ts`: strukturierte Ereignisse, Verspätung, Auswertung.
- `views/aircraft-model.ts` / `airport-model.ts`: parametrische Modelle.
- `ui/`: eigene Komponenten für Karte, Radar, Befehle, Flüge, Übungen, Auswertung, damit App nicht weiter wächst.

Reihenfolge: Netz → Durchfahrt → Routen von Hand → Plätze/ganzer Ablauf → Reihenfolge und Verkehr → Wertung/Rückblick. Geometrie ab Phase 1 korrigieren, Bilddetails durchgehend.

## 9. Lieferphasen und Abnahme

| Phase | Lieferung | Schwelle |
| --- | --- | --- |
| A: glaubwürdiger Flughafen | Dach und Maße, bessere Modelle, drei ruhige Ansichten | Keine Gebäude auf Betriebsflächen, kein Flugzeug im Boden, Positionen und Abrollwege erkennbar |
| B: steuerbarer Boden | Neues Netz, Pushback- und Rollfreigabe, Vorschau, Gründe, Reservierung | Normaler und dichter Verkehr komplett; Dauerstau ohne endgültigen Stillstand, Überlappung oder Sprünge |
| C: Arbeitsplatz für alles | Übergaben, Flugstreifen, lesbares Radar, Aufgaben und Übungen | Menschen schaffen beide Ketten ohne Doku; Aufgaben und Daten stimmen, wichtige Fenster frei |
| D: Reihenfolge und Herausforderung | Ankunftszeit, Warten/Fortsetzen, Durchstarten, Wellen, Typunterschiede | Mehrere sichere Strategien mit verschiedener Verspätung; Vorhersagen kosten keine Punkte |
| E: runde Partien | Mehr Schichten, Ergebnisse, Rückblick, Tageszeit und Ton | Alles schaffbar, Ergebnis nachprüfbar, Neustart/Pause/Zeitraffer stabil |
| F: Erweiterung | Gegenrichtung, Windwechsel, Sperrung, zwei Pisten, volle Wiederholung | Erst nach eigenen Tests zu Sicherheit und Verfahren öffnen |

Jede Phase bleibt spielbar. Zuerst ein Flughafen mit voller Planung. Eine Runde Code erreicht nicht die Endqualität der Videos.

## 10. Prüfung

1. Die 29 Tests behalten, dazu Freigabe/Übergabe, Belegung, volle Positionen, Durchstarten, neue Routen, Typgrößen.
2. Gegenverkehr, Kreuzung, Rückstau vor Abrollwegen, volle Positionen, Schwere, Rücknahme, Umleitung. Stillstand des Programms und bewusstes Warten getrennt zählen.
3. Ganze Schichten mit vielen Seeds: endliche Koordinaten, freigegebene Ressourcen, kein ewiges Warten, keine doppelte Position, keine doppelte Piste.
4. Echte Klicks im Browser, nicht nur `fast&bot`-Bilder: empfohlene und eigene Route, Warten/Fortsetzen, Übergabe, Pause, Neustart, Auswertung, Ergebnisse.
5. Bild bei 1280×720, 1440×900, 1920×1080, für jede Ansicht und Vorfeld/Start/Landung.
6. Leistung mit genannter Hardware, Qualität und Flugzeugzahl. Tests beweisen keinen Spaß. Mindestens drei Neulinge und erfahrene Spieler mit gleichem Seed, gemessen werden erste Dauer, Unklarheiten, sinnloses Warten, Lust auf mehr.

## 11. Umfang und Risiken

Vorerst kein echter Flughafen 1:1, keine Lizenzen für Lackierungen, keine mehrsprachige Sprachausgabe, kein Mehrspieler, keine volle Flugdynamik. Zuerst Entscheidungen im ganzen Ablauf und räumliche Glaubwürdigkeit.

Hauptrisiko: Boden und Netz bedingen einander, mehr Verkehr verdeckt das nur. Zweitens: viele Übergaben und Befehle mit Spielspaß verwechseln. Drittens: zu früh Bilddetails, während festgefahrene Zustände bleiben.

Erfolg heißt: Spieler verstehen es, planen voraus, verschiedene Entscheidungen haben verschiedene Folgen, Fehler lassen sich heilen, und sie wollen es besser noch einmal versuchen. Das zeigen nur Umsetzung und Spieltests zusammen.

## 12. Fortschritt dieser Runde

Die erste Runde für die Planung an einem Flughafen ist fertig. Zu den Endzielen dieses Dokuments bleibt Abstand.

| Bereich | Umgesetzt |
| --- | --- |
| Modelle | Drei parametrische Silhouetten, veränderlicher Rumpf, Flügel/Leitwerk/Triebwerke/Fenster, einziehbares Fahrwerk, Propeller; Hangardach korrigiert; Terminal, Brücken, Linien und Lichter, Tag und Dämmerung |
| Leistung | Statisches nach Material gebündelt, Lichter instanziiert, Material wiederverwendet; logarithmische Tiefe gegen Flimmern; Aufräumen von Geometrie, Texturen und Schildern. Keine Aussage „60 fps auf integrierter Grafik“ aus Software-Rendering |
| Boden | Getrennte Richtungen, Wahl B/C, Reservierung von Strecken und Kreuzungen, Gründe für Stau, Rollfreigabe nach Pushback/Abrollen im Standard, Planung über Kartenpunkte |
| Ganzer Ablauf | APP/TWR/GND/DEP mit gültiger Übergabe; zwei Modi; passende Positionen für Große, bei voller Belegung zuerst von der Piste |
| Luft und Piste | Ankunftszeit und Reihenfolge, Warteschleife und Direkt, Erholung nach Durchstarten, Konfliktwarnung, Wirbelschleppen und Sperre |
| Arbeitsplatz | Ausweichende Radarschilder, Flüge nach Dringlichkeit, Filter, kommende Flüge, große Karte; vier Fensterarten ziehen/skalieren/speichern/zurücksetzen |
| Inhalt und Auswertung | Sechs Schichten, vorzeitiges Ende, Noten aus Verspätung/Position/Sicherheit, Rückblick, Bestwerte je Modus |
| Prüfung | 29 alte + 12 Tests zu Spiel und Modellen; sechs ganze Schichten, 18 dichte Wellen/Umfahrungen; Browsertests von Hand und zu Fenstern/Modellen |

Runde zwei brachte mehrere Einflüge, Pistenplan und Seeds, Runde drei Verspätungsgründe, Wiederholung, Oberfläche und Bild, siehe unten. Offen: bedingte Freigaben, allgemeine Erkennung und Lösung von Stillstand, Gegenrichtung und Windwechsel, zwei Pisten, lebendigerer Funk, Abstimmung mit Spielern.

Die ersten Modelle sind im Code erzeugte einfache Formen und lösen vor allem Silhouette, Proportion, Freiraum und Information. Material, Gebäudedetails und Umgebung nähern sich den Videos erst nach Spieltests weiter an, mit Messung von Qualität und Leistung auf Zielgeräten.

## 13. Runde zwei: Plan, Zusammenführen, Grenzfälle

Der Pistenplan bestimmt nun wirklich die Reihenfolge: hinzufügen, entfernen, ziehen oder Pfeile, Anzeige von Eintritt, Start/Landung, Freigabe und Verspätung. Ohne Plan freie Freigabe, mit Plan nur der erste. Flüge mit Landefreigabe oder auf der Piste stehen fest vorn, Durchstarten löscht den Platz, danach können sie neu hinzu. Der Plan ändert keine Route und erteilt nichts, Tempo, Warten und Boden bleiben deine Aufgabe.

Neu ist der Härtetest mit drei Strömen: 35 Spielminuten, 6 Anflüge + 6 Abflüge. Nord ORVIN, Ost ESTRA, Süd SOVIN auf verschiedenen Höhen und Wegen. Der Seed bestimmt Typen, kleine Verschiebungen, Einflugfolge, Positionen, Wind und Tageszeit. Gleicher Seed und gleiche Regeln sind wiederholbar, Neustart behält ihn, Ergebnisse je Seed und Modus. Der langsamste Turboprop kommt zuletzt, damit der Generator kein unvermeidbares Auflaufen erzeugt.

Belastungstests deckten auf und behoben:

- Bei freier Piste fehlte die Zeit für Aufrollen und Startlauf. Die Befehlsprüfung kennt jetzt ein Fenster zum kurzen Endteil aus Restweg, Abhebetempo, Steigen, frühester Ankunft und 2 NM Puffer. Belegung und Wirbelschleppen gehen vor, auch Anflüge ohne Landefreigabe sind geschützt.
- Ankünfte verloren nach dem Abrollen ihre reservierte Position, Abflüge gaben sie am Vorfeldpunkt zu früh frei. In B/AP drohte Gegenverkehr. Reserviert bleibt nun bis zur Ankunft oder bis das Heck den gemeinsamen Weg verlassen hat.
- Die Umfahrung C traf am Ostende gegen den Hauptweg auf B1090. Jetzt B1090 → C1090 → P1090 in gleicher Richtung, für beide Verarbeitungsreihenfolgen getestet.
- Abflüge konnten über die SID ohne Übergabe an DEP entkommen. Das zählt jetzt als Verstoß, ohne Übergabe gibt es keine Bestnote. Danach nimmt der Flug hier nichts mehr an.
- Verspätetes Erscheinen wegen belegter Position überschrieb die Sollzeit und verdeckte Verspätung. Nun zählt die ursprüngliche Anfrage.
- Schwere Abflüge auf unpassender Position werden beim Start abgelehnt. Hinweise mit Hilfe passen zu den möglichen Freigaben.

71 Logiktests: 29 alte + 12 Spiel/Modelle + 18 Reihenfolge/Fenster + 4 Seeds + 8 Grenzfälle. Geprüft werden 128 gültige Flugpläne und 28 ganze Schichten. Ein zusätzlicher Lauf mit 128 Seeds schaffte überall 12 Flüge und 6 Positionen ohne Verstoß und Durchstarten, mit freigegebenen Ressourcen. Die 18 dichten Varianten bestehen weiter. Browsertests decken beide Abläufe von Hand, Planänderung, Sperren, Seeds und Layout ab.

Das belegt, dass Simulation und Ablauf funktionieren, nicht den Spielspaß. Danach folgen Verspätungsgründe und Wiederholung, später Tests mit Menschen und mehreren Strategien, dann Windwechsel und Pistenverfahren.

## 14. Runde drei: Rhythmus, Oberfläche, Bild

Leitfaden: Aufgabe sehen, weniger warten, aus der Auswertung besser werden.

| Bereich | Verhalten |
| --- | --- |
| Freigaben | Sammelanzeige, N für die nächste Anfrage, E für die hervorgehobene Freigabe, Fortschritt je Flug. Kurs/Höhe/Tempo und andere Pushback-Richtungen bei Bedarf; Gründe für Sperren direkt sichtbar |
| Rhythmus | Ohne offene Anfrage Sprung zur nächsten Freigabe oder Sicherheitsentscheidung, höchstens 5 Spielminuten. Bewegung, Ressourcen und Zeit bleiben echt, kein Bot, keine automatische Freigabe. Bewusstes Warten erzeugt keine falschen Aufgaben |
| Rückblick | Soll und Ist, Position, Übergabe und Zeit über Soll je Zustand (Boden/Kapazität, Freigabe, Piste/Reihenfolge, Flug, Rollen), Tipps zum größten Posten. Ausdrücklich als Schätzung |
| Wiederholung | Angenommene Befehle und Planänderungen je Tick bauen Schicht und Modus nach; Abspielen, Pause, Zeitleiste, ±1 Minute, Einzelschritte, JSON. Nur lesend, Ergebnis bleibt; kein Import, keine Zusage über Versionen hinweg |
| Desktop | Kopfzeile, Szene, Arbeitsplatz, Hauptaktion und Ziele neu geordnet; klarere Texte; Erfolg und Ablehnung in verschiedenen Farben; Befehlsbereich mit dynamischer Höhe |
| Schmal | Ein Bereich von vieren zugleich, nach Auswahl Platz für die Szene; Navigation und Freigabe getrennt. Fensterkoordinaten ruhen und bleiben gespeichert |
| Flughafen | Prozedurales Gras, weichere Mähstreifen, Wald, Servicefahrzeuge, Fugen, Straßen/Parkplätze, Terminalschild, Dachdetails; weiter gebündelt und instanziiert |
| Flugzeuge | Fan und Konus, Material und Lichter, Neigung aus Kurven- und Steigrate; am Boden waagerecht mit Reifenkontakt |
| Stabilität | Tiefenfehler sehr großer Flächen bei flachem Blick behoben: Das Flugzeug stand auf dem Belag, das Bild zeigte Gras. Unterteiltes Gelände und Pixelprüfung; Wechsel der Qualität räumt Renderer und GPU auf |

Von oben ist Norden oben und Osten rechts wie auf Karte und Radar. Ziehen verschiebt, Rad zoomt. Feste Flugzeugteile sind gebündelt, Fahrwerk, Propeller und Lichter bleiben beweglich. Jets sinken von 57–65 auf 12 Zeichenobjekte, Turboprops von 45 auf 14, der Flughafen bleibt unter 50. Das sind Objektbudgets und keine Bildraten.

Die 71 Tests bleiben, dazu 11 zu Erlebnis und Modellen, zusammen 82: Wiederholung aller sieben Schichten, Planänderung, abgelehnte Befehle nicht im Protokoll, beliebige Sprünge und kleine Zeitschritte, Haltegrenzen, echte Verspätungsgründe, Schutz beendeter Welten, Lage, abgeschlossene Flüge, bewusstes Warten, Auswahl nach Bündelung und Budgets.

Browsertests decken Abläufe von Hand, Kürzel, Vorspulen, Enden der Wiederholung, Export, Schutz der Ergebnisse, Grafik/Ton, 1280×720 / 1024×768 / 390×844 und Beläge aus flachem Winkel ab. Zeiten des Software-Renderers gelten nicht als Bildrate auf Geräten.

Offen sind Vergleiche mit Menschen bei gleichem Seed: erstes Verständnis, wiederholte Klicks, Leerlauf, Lust auf mehr. Danach Wetter und Ereignisse, Gegenrichtung, zwei Pisten und Balance statt weiterer Schritte ohne Rückmeldung.

## 15. Runde vier: Betriebsfenster ändern die Strategie

Neue achte Schicht „Betriebslage“, 32 Spielminuten, 8 Flüge. Die ersten sieben bleiben, Ereignisse gibt es nur in dieser klar benannten Herausforderung.

- Kontrolle: Ankündigung in Minute 1, ab Minute 5 keine neuen Starts und Landungen, Dauer 150 Spielsekunden. Vorziehen in eine Lücke ist möglich. Erteilte Landefreigaben und Flugzeuge auf der Piste bleiben gültig, kontrolliert wird, wenn sie wirklich frei ist. Ab dem Termin gibt es keine neuen Freigaben, sonst finge die Kontrolle nie an. Danach geht es automatisch weiter.
- Böen aus Südwest: Ankündigung Minute 7, wirksam 9–13, 210° / 18G26kt. Geprüft werden neue Freigaben gegen Seitenwind leicht / mittel / schwer 15 / 24 / 28 kt und Rückenwind 10 kt. Die AT72 kann warten, Jets nutzen das Fenster. Führen, warten, rollen, umplanen und durchstarten bleiben möglich. Erteiltes gilt weiter.
- Der Plan umgeht bekannte Kontrollen und Wetterfenster. Bei anstehender Kontrolle zählt die Räumzeit freigegebener Flüge plus volle Dauer, ohne jeden Wartenden als neue Verschiebung zu rechnen. Plan und Prüfung teilen den Ereigniszustand.
- Eine einklappbare Anzeige führt Ankündigung, Beginn, Räumen, Countdown und Zeitplan. Das Menü zeigt Zeiten, die Auswertung echten Beginn und Vorsprung, „Nächste Anfrage“ hält bei Änderungen.
- Der Windsack folgt Richtung, Stärke und Zeit. Sperrkreuze und Fahrzeug nur während der Kontrolle, auch auf der Karte. Pause und Wiederholung nutzen dieselbe Zeit.
- Vorziehen ist eine ausdrückliche Aktion im Protokoll. Ereignisse und Wetter entstehen aus den Daten, Wiederholung vor und zurück möglich, dort lässt sich keine Kontrolle starten.

Vergleich mit gleichem Plan und Bot: Warten auf den Termin ergibt etwa 1.849 Sekunden Verspätung und 1-mal Durchstarten, Vorziehen in Minute 1 etwa 1.057 und 0, also rund 792 weniger. Beide schaffen 3 Landungen, 5 Starts, 3 Positionen und 5 Übergaben ohne Staffelungsverstoß. Vorausplanung ändert also das Ergebnis. Das gilt nicht für alle Spieler gleich und heißt nicht „je früher, desto besser“.

16 neue Logiktests, zusammen 98: Datenprüfung, Vorziehen, Schutz erteilter Freigaben, drei Pistenfreigaben, Typen bei Böen, Ende, Planschätzung und Umordnen, Haltegrenzen, getrennte Snapshots, Wiederholung, gleiche Zeit in der Szene, zwei ganze Strategien. Im Browser: Menü mit acht Schichten, Vorziehen/Ende, wetterbedingte Freigaben, Gründe, Rückblick/Wiederholung, drei Bildschirmgrößen.

Ein vom Nutzer gewünschter Unteragent mit GPT-6.1 Sol und mittlerer Denktiefe bestätigte drei P2: zu frühe Prognose hinter einem Vordermann über den Kontrollbeginn; feste Zeit trotz angehaltenem Flugzeug auf der Piste; verdeckte Ereigniskarte am Handy. Nun gibt es je Snapshot eine eigene Kontrollprognose, „offen“ bei unbekannter Freigabe und den Zugang „Lage“ mit Zahl. Zwei Logiktests und echte Klicks am Handy kamen dazu, alles besteht, die Nachprüfung fand nichts Neues. Details in `ATC-FIX-REVIEW.md`.

Wetter wirkt derzeit nur über Windanteile und neue Freigaben, ohne Abdrift, Nässe oder Verfahren bei schlechter Sicht. Alle Grenzen sind einstellbare Spielregeln. Als Nächstes Dichte und Wartezeit mit Menschen abstimmen, dann neue Ereignisse, Gegenrichtung und zwei Pisten.

## 16. Runde fünf: Entscheidungen vorhersehen und vergleichen

Auf Wunsch untersuchte derselbe Unteragent (GPT-6.1 Sol, mittlere Denktiefe) lohnende Richtungen. Umgesetzt wurden zwei: Vergleich benachbarter Reihenfolgen und das volle Startfenster auch bei Reserve. Zeit und Stau zwischen Hauptweg und Umfahrung folgen später.

### Vergleich

Noch nicht freigegebene Flüge, die keinen freigegebenen Vordermann überspringen, haben „Vergleich ↑“. Eine Kopie des Planers rechnet zur selben Zeit mit derselben Prognose und ändert weder Welt noch Routen, Ereignisse oder Protokoll.

- Gesamtverspätung und „Piste frei nach letztem Flug“ stehen nebeneinander mit eigener Farbe, damit keine Verbesserung eine Verschlechterung verdeckt.
- Je Flug steht, wer früher und wer später drankommt. Nur Flüge im Plan, ohne neue Flüge und Reaktionszeit.
- Enthält eine Variante Warten, zu kurze Fenster oder unbekannte Räumzeit, heißt es „noch nicht vergleichbar“, mit Grund und Zahl berechenbarer Flüge. Unbekannt zählt nie als null.
- Erst Übernehmen verschiebt einmal und schreibt ins Protokoll. Abbrechen und wiederholtes Ansehen nicht. Ein eigener Bereich hält den Knopf am Handy erreichbar.

Festes Beispiel, schwer und leicht warten am Rollhalt: B77W→AT72 ergibt für die Räumung etwa 291,6 Sekunden, AT72→B77W etwa 182,0, Unterschied rund 109,6. Die Anzeige zeigt Schätzung und Wirkung je Flug. Das ist ein Vergleich des Planers und kein garantierter Gewinn in jeder Schicht.

### Positives Startfenster

Am Rollhalt oder beim Aufrollen erscheint die kleinste Reserve aller Anflüge: vorsichtige Ankunft − Aufrollen und Startlauf − Steigen − 2 NM/Anflugtempo − 5 Spielsekunden. Maßgeblich ist die kleinste Reserve, nicht die früheste Ankunft. Bei Langsamen kann der Puffer länger dauern.

Reserve und maßgeblicher Flug sind immer sichtbar, die Rechnung lässt sich öffnen. Daneben stehen weiter echte Hindernisse wie Belegung, Wirbelschleppen, Wind, Kontrolle, Plan oder Übergabe. Die Freigabe nutzt dieselbe Prüfung, nichts geschieht automatisch. Ohne Anflug und bei erteilter Startfreigabe gibt es klare Zustände. Die Rechnung öffnet in einem eigenen Scrollbereich, die Freigabe bleibt sichtbar.

10 neue Logiktests, zusammen 108: positive und negative Reserve, Langsame, voller Puffer, alle Prüfungen trotz Reserve, Restweg, folgenlose Vorschau, Sperren/offen/Ereignisse, Protokoll und Wiederholung. Der Unteragent fand keine neuen klaren Fehler. Browser: echter Vergleich und Übernahme, gleiche Wiederholung, fester Vergleich schwer/leicht, offen und gesperrt, Reserve, Seitenwind, drei Bildschirmgrößen.

Alle älteren Tests zu Abläufen von Hand, Ziehen, Sperren und Seed-Ergebnissen sowie TypeScript und Build bestehen. Prognosen bleiben Schätzungen des Modells, Gefühl und Schwierigkeit müssen Spieler beurteilen.

## 17. Runde sechs: erstes Bildmuster

Nach dem Fahrplan zuerst ein einheitliches Muster für Flughafen, Flugzeuge, Kamera und Oberfläche. Keine neuen Schichten oder Freigaberegeln.

| Bereich | Änderung |
| --- | --- |
| Szene | „Fokus“ am Desktop mit Taste V, Anfragen und Freigaben bleiben; Boden, Radar, Funk einzeln öffnen. Bei 1440×900 mit Auswahl steigt die 3D-Fläche von etwa 45,3 % auf 59,6 % |
| Layout | Fokus wird gespeichert; bewegliche Flugliste steht dabei rechts und kehrt danach zurück, das eigene Layout bleibt. Schmal weiter mit Einzelbereichen |
| Kamera und Schilder | Abstand nach Flugzeuglänge; dünnerer, kleinerer Ring; Auswahl und Konflikte zuerst, andere weichen aus, weniger Nebensachen |
| Flugzeuge | Feineres Rumpfprofil, gewölbte Scheiben/Farbe/Türen, runde Fenster, Flügeldicke und V-Stellung, Spitzen, Triebwerke, Räder, korrektes Fahrwerk; Verkleidung beim Turboprop, sechs Silhouetten bleiben |
| Beläge | Beton/Rollweg/Piste getrennt, Maßstab in Weltkoordinaten; 8-m-Platten, feine Rauheit, dezente Abnutzung, Flicken, Reifenspuren in der Aufsetzzone |
| Terminal | Gegliedertes Glas mit Spiegelung, Dachkanten/Eingänge/Rippen, Brückendetails, Schilder für Positionen und Rollwege; gemeinsamer Atlas und Bündelung |
| Umgebung | Feines Gras und großflächige Helligkeit, verschiedene Bäume, Gebäude nah und fern, flache Hügel |
| Licht | Himmel als vorgefilterte Spiegelung, abgestimmte Belichtung und Töne für Tag/Dämmerung/Nacht; feinere Schatten um das gewählte Flugzeug; Vorfeldlichter passen zum Modell und strahlen auf die Arbeitsfläche statt aufs Dach |
| Nacht | Blaue Lichter an der Umfahrung, grüne Schwelle 27, rotes Ende; Lichtschein in einem Zeichenvorgang; Texturen, Himmel und Spiegelung werden beim Beenden frei |
| Sparsam | Ohne Spiegelung, Relief/Rauheit und Schatten, mit Grundmaterial, Linien und nötigen Lichtern; `lite` nutzt denselben Weg |

Statische Objekte: tags 47, bei Dämmerung/Nacht mit Lichtschein 48, weiter unter 50. Jets 13, Turboprops 15, Grenze 16 je Flugzeug. Objektbudgets, keine Bildraten.

Das Licht folgt der Spielzeit beim Erzeugen der Szene, ohne fließende Übergänge. Nachtbilder stammen aus einer eigenen Lichtszene, eine reguläre Nachtschicht gibt es noch nicht. Ton, interaktive Übungen, Spielstand und neue Themen folgen `ATC-RELEASE-ROADMAP.md`.

Prüfung: 108 Logiktests bestehen, nach der letzten Modelländerung erneut 23 zu Spiel und Erlebnis, dazu Typprüfung und Build. Der neue Bildtest prüft Szenenanteil, echte Klicks auf Werkzeuge und Freigaben, V, gespeicherte Wahl, zurückkehrende Fenster, schmale Navigation, Bilder zu Tageszeiten/von oben, abgeschaltete Details und freigegebenen Himmel. Ältere Tests decken Anflug von Hand, Rückblick, Export/Wiederholung, Grafik/Ton und drei Größen ab. Beläge zeigen weiter die richtigen Pixel.

Der alte Test von Hand bekam bei echtem Zeitraffer durch langsame Klicks zusätzliche Verspätung und fiel von S auf A. Er pausiert jetzt über die Oberfläche und springt mit „Nächste Anfrage“ weiter. Routenpunkte, Übergaben, Freigaben und die Prüfung auf S bleiben, die Wertung ist unverändert. Layouttests und Abläufe von Hand lassen sich getrennt ausführen.

Die Teile bestehen einzeln: Bedienung/Fenster/Geometriebudget/Auswertung sowie der komplette Abflug (mit Umfahrung C, Übergabe TWR/DEP, gespeichertem Ergebnis) und Anflug (ILS, Landung, Boden, Position, Note S).
