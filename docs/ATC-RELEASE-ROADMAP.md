# Runway Vacated: Fahrplan zur Testversion

Stand: 2026-10-18. Vorschläge für die nächste Phase. Die Punkte sind dadurch noch nicht umgesetzt.

> Nachtrag 2026-12-27: Umgesetzt sind automatisches Speichern mit „Weiterspielen“, Schutz in den Übungen und die Kurzschicht „Fliegender Wechsel“ mit Übernahme und Ankündigung. Offen bleiben interaktive Übungen, manuelles Speichern, gesammelte Einstellungen und Ton.

## 1. Ziel der nächsten Phase

Aus dem jetzigen System soll eine ATC-Testversion werden, die fremde Spieler allein spielen können. Der Bogen: Spiel öffnen → Urteilen lernen → Schicht übernehmen → planen und erholen → auswerten → noch eine Schicht. Wer unterbricht, kann weiterspielen.

Empfohlener Umfang: ein Flughafen mit vollständigem Bild und Ton, drei interaktive Übungen, sechs Schichten mit verschiedenen Themen und freies Spiel mit Seeds. Die acht vorhandenen Karten dürfen umgebaut werden, sechs weitere gleichartige sind nicht nötig.

Als Ausgangspunkt dauert eine Schicht etwa 6–10 reale Minuten, mit Pause, Zeitraffer und „Nächste Anfrage“. Länge, Dichte und Schwierigkeit entscheiden Spieltests.

## 2. Ausgangslage und größte Lücken

| Bereich | Vorhanden | Fehlt zur fertigen Version |
| --- | --- | --- |
| Planung | Anflug und Abflug von Hand, Routen, Übergaben, Wirbelschleppen und Pistenschutz, Plan und Vergleich, Startfenster | Kosten einer Route kaum erkennbar; Neulinge können Systeminfos schwer in eigene Urteile übersetzen |
| Schichten | Drei Übungen, feste Schichten, Seeds, Kontrolle und Böen | Übungen arbeiten vor allem mit Hilfe und Hervorhebung; manche Härtetests variieren nur Dichte und Typen, wenig eigene Identität |
| Oberfläche | Menü, Arbeitsplatz, bewegliche Bereiche, Handy-Layout, Schnellfreigabe | Informationsebenen am Anfang, ständige Aufgabenhinweise, Übernahme und Übergabe sowie einheitliche Einstellungen |
| Auswertung | Bewertung, Verspätungsgründe, Daten je Flug, Wiederholung und Export | Persönlicher Fortschritt, nächstes Lernziel, Qualifikationen |
| Speichern | Bestwerte, Grafik, Fensterlayout | Laufende Schicht, alle Einstellungen, Wiederherstellung mit Versionen |
| Darstellung | Flugzeuge mit Größenunterschieden, Fahrwerk, Licht und Lage, Beläge, Tag- und Abendstimmung | Eigener Charakter des Flughafens, Material und Detailtiefe; Bodendienste hängen kaum am echten Zustand |
| Ton | Signale, Funkstimmen mit Auswahl, Triebwerke, Umgebung nach Kamerahöhe, Lautstärken (seit 0.2.2) | Feinabstimmung nach Gehör |
| Funk | Funkbetrieb nach Flughafengröße, ATIS, Delivery, Info-Platz (seit 0.2.4) | Flughafen mit mehreren Turmfrequenzen |
| Flugplätze | Seit 0.3.0 Kestrel Airpark (K1T7), das erfundene Kestrel unter „Kestrel Klassik“, seit 0.2.5 Schwarze Heide (EDLD) mit echten Umrissen, Betrieb auf 08 und 26, Kleinflugzeuge, seit 0.2.6 Platzrunde, seit 0.2.7 Segelflug mit Warnlicht, seit 0.2.8 Betriebszeiten, Lärmschutz, Hubschrauber, Fallschirmspringer und Nachtflug. Seit 0.3.9 Essen-Mülheim (EDLE) und Siegerland (EDGS). Seit 0.3.11 Mönchengladbach (EDLN) und Niederrhein (EDLV) mit Turm und je zehn Schichten auf allen echten Plätzen. Seit 0.3.10 entstehen neue Plätze außerhalb des Repositorys | Auswahl mit Suche und Filter steht (seit 0.3.7), nun weitere echte Flugplätze; Umgebung (Wald, Wasser, Straßen) und Höhendaten im Abruf |
| Spielstand als Datei | Herunterladen und Laden mit Prüfung und Rückfrage, eigener Schlüssel, ZIP für itch.io (seit 0.2.12) | Karriere |
| Menü und Umgebung | Splashscreen, Hauptmenü, eigenes Szenario, Optionen, Umgebung aus OpenStreetMap (seit 0.2.10), 10 km weit mit weichem Rand (seit 0.3.4) | Karriere, Gelände |
| Sicht | Turmblick, Flugzeuglichter, Dunst, Nebel und Regen (seit 0.2.3), Sicht wirkt auf Abstände, Landungen und Entscheidungen (seit 0.2.9), aktuelles Wetter und Wolken (seit 0.3.3), mitdrehende Verfolgerkamera (seit 0.3.6) | Schlechteres Wetter gibt mehr Punkte (Karriere) |
| Flugstreifen | Zustandsfarben mit Zeichen, Piktogramme, Lärmzeugnis, PPR-Liste, feste Höhe (seit 0.3.7), vier Fächer je Arbeitsstand, Balken für die Antwortzeit, Notizfeld, Monitor „Traffic“ und Funkfenster (seit 0.3.8) | Trennlinie zum Verschieben, Bundesschilder |
| Beladung | Passagiere, Fracht, Post, Treibstoff, Boarding, Strecken nach Gewicht, Temperatur, Wind und Belag (seit 0.3.5) | Bodenfahrzeuge |
| Barrierefreiheit | Farbschemata, Schriftgröße, weniger Bewegung, Tastatur, Funk für Screenreader (seit 0.3.0) | Test mit Screenreader und Betroffenen |
| Seed-Modus | Auf allen Plätzen im Offenen Sektor (seit 0.3.0) | In der Karriere, Highscoreliste zum Vergleich der Lotsen, Punktevergabe noch zu besprechen |
| Prüfung | 108 Logiktests aus der letzten Runde, Browserabläufe und Build bestanden | Zu wenig Belege zu Erstverständnis, Tempo und Lust auf mehr |

## 3. Phase 1: eine vollständige, leicht lernbare Schicht

### Interaktive Übungen

Drei Übungen als Zustandsautomat mit Aufgaben: Anfrage sehen → Grenze verstehen → entscheiden → Folge sehen → einmal allein schaffen.

- Übung 1: Flug erkennen, Anflug- und Landefreigabe, Abrollen und Übergabe, jeweils mit Zweck.
- Übung 2: Pushback und Rollen, Rollhalt, Turm rufen, Start und Übergabe an den Abflug.
- Übung 3: Reihenfolge aus einem Anflug und einem Abflug, mit echtem Vergleich zwischen Warten und Vorziehen.
- Nur Nötiges zum aktuellen Schritt hervorheben, nach Abschluss Schritt für Schritt den ganzen Arbeitsplatz zeigen.
- Abschluss anhand von Tatsachen der Simulation erkennen. Maus, Tastatur und andere erlaubte Wege zählen, kein bestimmter Knopf.
- Am Ende ohne direkte Lösung einmal allein urteilen. Wiederholen und direkter Zugang zu anderen Modi bleiben möglich.

Abnahme: Neulinge schaffen alle drei ohne lange Texte. Fehler werden gezielt erklärt. Pause, Zeitraffer, Neustart und erlaubte Alternativen blockieren die Übung nicht.

### Übernahme und Rhythmus

Eine Vorzeigeschicht neu bauen, an der alle Systeme zusammenkommen:

1. Übergabe: Wetter, Piste, Verkehrslage, bekannte Ereignisse, Ziel. Bleibt im Spiel nachlesbar.
2. Beginn: wenig Verkehr, um den Flughafen kennenzulernen und einen Ablauf komplett zu schaffen.
3. Hauptwelle: gemischte Typen erzwingen Abwägungen zwischen Wirbelschleppen, Anflug/Abflug und Rollwegen.
4. Wechsel: angekündigte Kontrolle oder Wetter mit Zeit zur Vorbereitung.
5. Erholung: Rückstau abbauen, letzte Flüge abschließen, offene Übergaben und Positionen klar zeigen.
6. Feierabend: Auswertung mit bester Entscheidung, einem Verbesserungspunkt und Neustart.

Abnahme: Jeder Abschnitt bringt ein neues Urteil. In Lücken ist das nächste Ereignis klar und überspringbar. Kein unerklärtes Warten am Ende. Mindestens zwei erlaubte Strategien führen mit verschiedenen Kosten zum Ziel.

### Spielstände und Einstellungen

- Menü mit Weiterspielen, Neue Schicht, Übungen, Härtetest und Einstellungen.
- Automatisches und manuelles Speichern nutzen dasselbe versionierte Format. Nach dem Laden ist pausiert.
- Speichern von Schicht, Seed, Regelversion, Simulationszeit, gültigen Aktionen und nötigem Zustand. Ein Snapshot der Anzeige reicht nicht.
- Alte Versionen, beschädigte Daten und fehlenden Browserspeicher sauber behandeln, andere Ergebnisse und Einstellungen behalten.
- Pause beim Wechsel in den Hintergrund. Bei der Rückkehr kein plötzlicher Zeitsprung, Ton passend steuern.
- Einstellungen für Grafik, Tongruppen, Größe der Oberfläche und Hinweise an einem Ort. Fensterlayout behalten.

Abnahme: Speichern während Pushback, Rollen, Anflug, belegter Piste und Kontrolle. Nach dem Neuladen stimmen Ressourcen, Freigaben, Plan und weiterer Verlauf überein. Fortsetzen darf nicht doppelt werten oder doppelt speichern.

## 4. Phase 2: vergleichbare und umkehrbare Strategie

Zuerst Vorhandenes ausbauen. Jede Neuerung gehört in eine konkrete Schicht.

| Neu | Was Spieler entscheiden | Wichtigste Abnahme |
| --- | --- | --- |
| Vergleich Hauptweg/Umfahrung | Kürzere Route oder den erwarteten Stau umfahren | Strecke, geschätzte Zeit und Grund des Staus zeigen, Unbekanntes kennzeichnen, vor Übernahme nichts reservieren |
| Umleiten an sicheren Punkten | Warten oder auf die Umfahrung wechseln | Nur an erlaubten Knoten; alte Reservierungen freigeben, nicht rückwärts durch andere fahren |
| Angekündigte bevorzugte Ankunft | Wer trägt die Verspätung, wenn ein Fenster frei bleiben muss | Vorrang lesbar, Kosten absehbar, mehrere sichere Lösungen |
| Wahlziele mit Thema | Zusätzlich zur Sicherheit Wirbelschleppen, Pünktlichkeit oder Boden verbessern | Risiko nicht belohnen, sicheres Durchstarten kein Verstoß, nicht nur Klicktempo |

Vorschlag für die Schichten:

1. Übernahme am Morgen: kompletter Ablauf und einfache Mischung.
2. Schwer und leicht: Wirbelschleppen und kurze Fenster nutzen.
3. Volles Vorfeld: Hauptweg oder Umfahrung, warten oder sicher umleiten.
4. Betriebsfenster: früher kontrollieren, auf Wind warten, mit besseren Vorzeichen und Rhythmus.
5. Bevorzugte Ankunft: Plan umstellen und Kosten sichtbar machen.
6. Nachtspitze: alles kombiniert, mit bekannten Regeln Spitze und Erholung schaffen.

Gegenrichtung später: erst Anflug, Durchstarten, Rollen und Rollhalt ergänzen, dann Windwechsel bauen. Zwei Pisten kommen, wenn Themen und Rhythmus mit einer Piste funktionieren.

## 5. Phase 3: Modelle, Flughafen, Oberfläche und Ton aus einem Guss

### Grafik und Modelle

Einheitlicher, klarer und zurückhaltend realistischer Stil. Wichtige Details müssen aus Turm-, Verfolger- und Vogelperspektive sichtbar sein.

- Flugzeuge: Zuerst eine A320 als Maßstab, mit einheitlicher Nase, Cockpitscheiben, Flügeldicke, Spitzen, Pylonen, Fahrwerk und Material. Danach die anderen. Schwere, Regionalflugzeuge und Turboprops bleiben an der Silhouette erkennbar.
- Lackierung: eine vollständige Gestaltung für Rumpf, Leitwerk und Lichter, daraus wenige erfundene Fluggesellschaften, aus der Ferne erkennbar.
- Flughafen: einheitliche Belagtöne, Fugen, Reifenspuren, Schultern, Linien, Schilder an Rollhalt und Rollwegen, Positionsnummern. Zuerst der Hauptbereich.
- Gebäude: Terminalglas, Verbindung der Fluggastbrücken, Hangartore und Straßenmaßstab geben Charakter. Wiederholungen begrenzen.
- Betrieb: Schlepper koppelt beim Pushback an und fährt mit, Hinweise beim Einrollen, Bodendienste nach dem Halt. Alles aus dem echten Flugzustand.
- Kamera: Fokus, Zoomgrenzen, Schilder und Auswahl je Ansicht abstimmen. Flugzeuge und Beläge bleiben bei Wetter und Dämmerung sichtbar.
- Technik: weiter bündeln und instanziieren, bei Bedarf Detailstufen. Bildrate und Speicher auf Zielgeräten messen, nicht aus Polygonzahl oder Screenshot schließen.

### Oberfläche

- Ebene 1 beantwortet immer: Wer braucht mich, was blockiert, was kommt als Nächstes?
- Ebene 2 hilft beim Entscheiden: Reihenfolge, Zeitfenster, Routenvergleich, Vorbereitung.
- Ebene 3 enthält Rechnungen, Protokoll und tiefe Wiederholung.
- Einheitliche Schrift, Größen, Abstände, Knopfzustände, Symbole und Sprache. Farbe immer mit Text oder Form kombinieren.
- Kurze Animationen für Bereiche und Freigaben, dazu die Option „weniger Bewegung“.
- Mit einer kompletten Schicht von Hand bei 1280×720 Texte und Flächen prüfen. Schmal müssen Ereignisse und Übernehmen erreichbar bleiben.

### Ton

Drei Ebenen: Umgebung, Triebwerke und Rollen je nach Phase und Entfernung, Funk und Bedienung. Umgebung zuerst für Tag und Nacht.

Beim Funk zuerst Rhythmus aus Ruf und Antwort, leichtes Rauschen und passende Untertitel, danach Sprache mit begrenzten Sätzen. Die Tonwarteschlange verzögert keine Freigabe und blockiert keine Bedienung. Für Zeitraffer und Wiederholung gelten klare Regeln.

Lautstärke für Gesamt, Umgebung, Flugzeuge, Funk und Signale. Pause, versteckte Seite, Verlassen und Umschalten beenden Töne sauber, ohne Überlagerung und Reste.

## 6. Phase 4: langfristige Ziele und Qualität

- Qualifikationen: Fortschritt über Übungen und Themen zeigen, Härtetests bleiben direkt zugänglich.
- Abzeichen: sicher beendet, pünktlicher, bestimmtes Planungsziel. Kein Sammeln durch Wiederholung.
- Eigener Vergleich: gleiche Schicht, Regeln und Seed gegen den Bestwert, mit Verweis auf überprüfbare Entscheidungen.
- Feste Tages- und Wochen-Seeds lassen sich lokal erzeugen. Die Regelversion gehört zum Schlüssel, damit alles wiederholbar und fair bleibt.
- Vor der Veröffentlichung Laden, leere Zustände, Fehler, Einstellungen, Rechte an Material und Paket einheitlich behandeln.

Zur Gliederung des Spiels lohnt ein Blick auf die [Modi von Mini Motorways](https://dinopoloclub.com/support/mini-motorways/): verschiedene Regeln sowie Tages- und Wochenaufgaben um einen Kern. Hier müssen erst eigene Themen und Wertung funktionieren.

## 7. Spieltests und Schwelle zur Veröffentlichung

Alles Zielvorschläge, die Messungen bestätigen müssen. Es sind keine vorhandenen Ergebnisse.

| Prüfung | Zielvorschlag / Erfassung |
| --- | --- |
| Erstes Verständnis | Mindestens 5 Personen ohne Vorkenntnis: Zeit bis zur ersten gültigen Freigabe, Unklarheiten, nötige Hinweise |
| Übungen | Die meisten schaffen sie allein, danach eine Schicht ohne erzwungene Führung |
| Wert der Entscheidungen | Spieler können mindestens einmal begründen, warum sie gewartet, umgestellt oder umgeleitet haben; zwei funktionierende Strategien je Schicht |
| Rhythmus | Leerlauf, wiederholte Klicks und übersehene Anfragen erfassen; hat Warten einen lesbaren Grund oder lässt es sich überspringen? |
| Wiederspielen | Starten sie nach der Auswertung freiwillig neu und probieren anderes? Welche Entscheidung würden sie ändern? |
| Leistung | Auf benannter integrierter Grafik 1080p bei mittlerer Qualität, zuerst stabile 30 fps, danach höhere Ziele |
| Stabilität | Komplette Schichten, Hintergrund, Neuladen und Fortsetzen, Wiederholung, wechselnde Schichten und Grafik; kein endgültiger Stillstand, kein wachsender Verbrauch |
| Oberfläche | Wichtige Freigaben, Ereignisse und Bestätigungen bei 1280×720 / 1024×768 / 390×844 sichtbar und klickbar |

Die 108 Logiktests bleiben Grundlage. Übungen, Wiederherstellung und Routen brauchen eigene Tests zu Zustandswechseln und Ressourcen. Die Zahl der Tests ersetzt kein Urteil über Spielspaß.

## 8. Konkreter Umfang der nächsten Codeänderungen

Das erste Paket dreht sich um eine vollständige Schicht:

1. Versionierter Spielstand, Weiterspielen, Pause im Hintergrund und Grundlage für Einstellungen.
2. Die erste echte interaktive Übung mit eigenständigem Urteil.
3. Übergabe, Fortschritt je Abschnitt und klareres Ende für eine reguläre Schicht.
4. Tongruppen und ein Muster für Umgebung und Flugzeuge.

Nach der Abnahme folgen drei Übungen, sechs Themen und Grafik für den ganzen Flughafen. Der Routenvergleich ist danach die wichtigste strategische Erweiterung.

## 9. Sonderthema Bild: Auswertung der letzten Screenshots

Die jüngsten Bilder von Vorfeld bei Tag und Verfolger in der Betriebslage lassen Flugzeuge, Flughafen und Arbeitsplatz erkennen, wirken aber noch deutlich künstlich erzeugt. Die Beobachtungen stammen aus den letzten Abnahmebildern, nicht aus den ersten Screenshots.

### Konkrete Probleme

1. Im Tagesbild 1440×900 nimmt die 3D-Fläche nur rund 42 % ein, drei feste Spalten und der untere Bereich wiegen schwer. Viel leeres Vorfeld und Gras, das gewählte Flugzeug bleibt klein.
2. Gras, Beläge und Himmel sind flach, Farbe und Detail unterscheiden sich kaum zwischen nah und fern. Schatten fallen auf, Reflexion und Bodenkontakt nicht im selben Maß.
3. Das Terminal ist ein langer Balken aus Wiederholungen, Glas und Beton heben sich wenig ab. Ferne Gebäude und Baumreihen wirken regelmäßig, der Ort hat keinen Charakter.
4. Das große Vorfeld lebt nur von feinen Fugen, Ränder und Linien sind zu sauber. Reifenspuren, unterschiedliche Nutzung, Flicken und Flecken fehlen als Maßstab.
5. In der Verfolgeransicht drängen sich Auswahlring und helle Knoten auf, Schild, Wetter und Anzeigen konkurrieren.
6. Triebwerke, Fahrwerk und Lage sind da, Nase, Cockpit, Flügeldicke und Materialübergänge brauchen für die Nähe einen Standard.

### Gestaltungsrichtung

„Klarer Flughafenrealismus“: echte Maße und Markierungen, zurückhaltende Details, klares Licht ohne Überstrahlung, ruhige Oberfläche. Der erfundene Flughafen Kestrel und seine Fluggesellschaften sind einheitlich erkennbar.

Tag: neutrale Beläge, natürliches, wenig gesättigtes Gras, klare weiße Rümpfe, gestufter Himmel. Dämmerung: warmes direktes Licht, kühle Schatten. Nacht: Lichter von Piste, Rollwegen, Vorfeld und Terminal formen den Raum, Flugzeuge und Linien bleiben lesbar.

### Reihenfolge

| Priorität | Änderung | Sichtbare Wirkung und Abnahme |
| --- | --- | --- |
| P0 | Bildaufbau: einklappbare Werkzeuge, schlankere Karten unten, Fokus-Ansicht; Turm und Verfolger neu ausrichten | Im Fokus etwa 60–70 % Szene; Anfragen, Freigaben und Grenzen bleiben erreichbar; gewähltes Flugzeug geht nicht in leerer Fläche unter |
| P0 | Licht und Tonwerte: Belichtung, Sonne, Himmel, Schatten und Umgebung abstimmen | Weiße Rümpfe weder grau noch überstrahlt, Details an Bauch und Reifen, Tiefenstaffelung; gleiche Materialien bei Tag und Dämmerung |
| P0 | Muster für Vorfeld und Piste: Beton/Asphalt, feine Rauheit und Normalen, Reifenspuren, Abnutzung | Nah als Material lesbar, fern kein Rauschen; echter Maßstab, klare Rollwegränder |
| P1 | Ein vollständiges Flugzeugmuster, am besten A320: Kontur, Cockpit, Flügel, Pylone, Reifen, Lackierung | In allen Ansichten erkennbar; Animation, Auswahl, Bündelung und Bodenkontakt bleiben korrekt; dann auf andere übertragen |
| P1 | Terminal und Umgebung: Glas, Stützen, Eingänge, sinnvolle Brücken, Schilder, Straßen | Zweck von Gebäuden und Positionen erkennbar, Maßstab nah bis fern, keine gleichmäßig verteilten Requisiten |
| P1 | Rückmeldung: dezenter Auswahlring, gestaffelte Schilder, Planungsknoten nur bei Bedarf | Auswahl, Anfrage und Gefahr schnell erkennbar, nicht alles gleichzeitig hervorgehoben |
| P1 | Nacht und Betrieb: gerichtete Lichter, schwaches Leuchten, Bodendienste je Phase | Nacht direkt spielbar; erklärbare Änderungen bei Pushback und Einrollen, Pause und Wiederholung synchron |

ACES-Tonwertabbildung, weiche Schatten und physikalische Standardmaterialien sind bereits aktiv. Diese Schalter noch einmal einzuschalten ist keine Verbesserung. Entscheidend sind Licht und Material, Maßstab der Texturen, Umgebung und Bildaufbau. Grundlage: [Material in Three.js](https://threejs.org/docs/pages/MeshStandardMaterial.html) und [Farbverwaltung](https://threejs.org/manual/pages/color-management.html).

### Erstes Bildpaket

Zuerst ein Muster aus „Flugzeug + Vorfeld + Terminal + Licht + Fokus-Ansicht“ von einem Standpunkt, abgenommen bei Tag, Dämmerung, Nacht und von oben. Danach den ganzen Flughafen, damit nicht alles gleichzeitig ohne einheitlichen Standard geändert wird.

- Vergleich bei gleicher Simulationszeit, Position, Ansicht, Auflösung und Qualität; Bilder mit und ohne Oberfläche.
- Flimmern von Linien und Text, verdeckendes Gelände, Reihenfolge von Glas, gedrängte Schilder und Reifenkontakt prüfen.
- Bildrate, Speicher, Zeichenobjekte und Ladegröße auf echten Geräten festhalten. Mehr Details müssen sichtbar etwas bringen.
- Mit einer kompletten Schicht prüfen, ob Anfragen, Gründe und Freigaben nach der Verschönerung gut erkennbar bleiben.

## 10. Stand der ersten Bildumsetzung (2026-10-18)

Das erste Paket ist fertig: Fokus-Ansicht am Desktop, Bildaufbau der Verfolgerkamera, ausweichende Schilder und Auswahl, gewölbte Flugzeugdetails und Lackierung, maßstäbliche Beläge, Terminal und Schilder, Spiegelungen und Lichtmuster für Tag, Dämmerung und Nacht. Umfang und Grenzen stehen in `ATC-PLAYABILITY-PLAN.md`, Abschnitt 17.

Das entspricht dem Muster aus Abschnitt 9. Spielstand, interaktive Übungen, vollständige Übernahme und Umgebungston aus Abschnitt 8 fehlen noch und gehören zu den nächsten Schritten.
