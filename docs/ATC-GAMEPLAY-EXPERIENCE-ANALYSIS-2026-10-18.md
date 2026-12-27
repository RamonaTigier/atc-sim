# Analyse: Spielerlebnis verbessern

Datum: 2026-10-18  
Umfang: Erlebnis, Tempo, Rückmeldung und Reifegrad der aktuellen Version.  
Status: Analyse und Vorschläge. Die beschriebenen Funktionen sind dadurch noch nicht umgesetzt.

## Kernaussage

Am meisten lohnt sich Arbeit an **Entscheidungsdichte, Wartezeit und Rückmeldung**. Der Ablauf ist recht vollständig, aber Spieler verbringen leicht viel Zeit mit Warten, Nachreichen von Freigaben und Lesen. Nach einer gelungenen Verkehrsplanung sollte das Spiel deutlicher zeigen, was die Entscheidung bewirkt hat.

Grundlage sind der aktuelle Code und automatische Abläufe. Das ersetzt keinen Spieltest. Ob Warten langweilt, Informationen verständlich sind und Lust auf eine weitere Runde entsteht, muss mit Menschen geprüft werden.

Die folgenden Punkte sind nach empfohlener Priorität sortiert.

## 1. Zuerst Rundenlänge und Warten verbessern

### Problem

1× ist jetzt Echtzeit, der Aufbau der Schichten stammt aber noch aus der gestauchten Zeit. Lange Schichten beginnen mit wenig Verkehr, bis zur ersten Entscheidung vergeht viel Zeit.

Außerdem wurde eine Stelle vergessen: `atc-sim/src/ui/session.tsx` rechnet noch `Math.round(level.durationMin / 6)`. Eine Schicht von 45 Minuten steht mit etwa 8 Minuten im Menü. Das sollte zuerst korrigiert werden.

### Richtung

- 1× in Echtzeit wie gewünscht behalten, das Tempo über den Aufbau der Schicht verbessern.
- Kurze und volle Schichten unterscheiden und den Zeitaufwand vorher nennen.
- Kurze Schichten beginnen mit einer „Übernahme“: Flugzeuge rollen, warten und fliegen schon an, die erste Entscheidung kommt schnell.
- „Nächste Anfrage“ um wählbare Haltepunkte ergänzen, etwa Aufsetzen, Abheben und Verlassen der Piste, damit sehenswerte Momente nicht übersprungen werden.
- Beim Warten das nächste Ereignis und die erwartete Zeit nennen, damit klar ist, warum gerade nichts ansteht.

Ziel: weniger leeres Warten, ohne den Spaß am Zusehen zu verlieren.

## 2. Zeigen, was eine Entscheidung bewirkt

### Problem

Startfenster, Pistenplan und Vergleich gibt es, aber Spieler müssen verstreute Angaben zusammensetzen, um Dringlichkeit und beste Reihenfolge zu erkennen. Auch der Erfolg könnte konkreter bestätigt werden.

### Richtung

Bei der Auswahl eines Flugs drei Fragen gebündelt beantworten:

1. Was muss bei diesem Flug jetzt gelöst werden?
2. Wer ist betroffen, wenn er zuerst drankommt?
3. Was kosten Warten, Reduzieren oder eine andere Reihenfolge?

Nach einer wirksamen Entscheidung kurz und nachprüfbar rückmelden: kürzere Schlange, genutztes Fenster, welche Flüge früher oder später dran sind.

Aussagen wie „so viel Zeit gespart“ brauchen eine echte Berechnung. Ohne Vergleichsrechnung nur direkt beobachtbare Änderungen zeigen und nicht mit geratenen Zahlen belohnen.

Ziel: Spieler entwickeln ein eigenes Urteil, eine gute Planung fühlt sich klar nach Erfolg an.

## 3. Weniger Formalitäten, Funk behalten

### Problem

Solange ein Funkspruch offen ist, nimmt dasselbe Flugzeug keine weitere Anweisung an. Kurs, Höhe und Tempo nacheinander zu ändern heißt mehrfach warten und wirkt zerstückelt.

### Richtung

- Zusammengehörige Änderungen als eine kombinierte Anweisung senden.
- Noch nicht gesendete Anweisungen bearbeiten oder zurückziehen, „wartet“, „wird gesprochen“, „wartet auf Rückmeldung“ und „gilt“ klar unterscheiden.
- Vorrang für Dringendes wie Durchstarten, damit normale Sprüche nicht im Weg stehen.
- Funkfortschritt auf dem Flugstreifen zeigen, damit niemand mehrfach denselben Knopf drückt.

Der gewünschte Ablauf „erst sprechen und bestätigen, dann ausführen“ bleibt. Es geht um weniger unnötige Schritte, erklärte Wartezeiten und Vorrang.

## 4. Mehr Strategie auf zwei Rollwegen

### Problem

Automatisches Folgen hält den Verkehr flüssig. Wer nach der Freigabe nur noch wartet, hat am Boden aber wenig zu entscheiden.

### Richtung

Die kompakte Anordnung mit zwei Parallelwegen behalten: A/P an der Piste für Ankünfte, B am Vorfeld für Abflüge. Darin sinnvolle Entscheidungen ergänzen:

- Wann schiebt jemand zurück, ohne die Schlange zu früh zu füllen?
- Wer hat an Querverbindungen Vorrang?
- Welcher Abrollweg wägt Pistenzeit und Rollstrecke am besten ab?
- Passende Positionen verteilen und Platz für spätere große Flugzeuge lassen.

Automatisches Folgen soll gute Planung flüssig ausführen. Spieler bestimmen Zeitpunkt, Vorrang und Verteilung. Eine dritte Umfahrung ist für mehr Tiefe nicht nötig.

## 5. Übungen lehren Urteilen, Schichten haben ein Thema

### Problem

Die Übungen arbeiten mit Hinweisen, Beschreibungen und Pause am Anfang. Das hilft beim Bedienen, erklärt aber zu wenig, warum etwas sinnvoll ist. Manche Härtetests ändern nur Zeiten oder Typen derselben Flüge und unterscheiden sich kaum.

### Richtung

- Erst eine Entscheidung mit Begründung zeigen, dann eine kleine Aufgabe ohne Lösung stellen.
- Jede Schicht dreht sich um einen Konflikt: Wirbelschleppen zwischen schwer und leicht, knappe Positionen, Kontrollfenster, bevorzugte Ankunft oder Wetterbesserung.
- Die Beschreibung nennt das Thema, die Auswertung greift es auf.
- Schwierigkeit steigt durch Kombination und weniger Spielraum, nicht nur durch mehr Flugzeuge.

Ziel: übertragbare Denkweisen lernen und sagen können, was an jeder Schicht besonders ist.

## 6. Aus dem Scheitern lernen

### Problem

Frei freigeben und erst bei echtem Unfall scheitern lässt Spielern Verantwortung. Bleibt am Ende aber nur eine Ergebnisseite, ist schwer zu erkennen, welche frühere Entscheidung dazu führte.

### Richtung

- Den gewählten Schutzschalter behalten: Risiken ablehnen oder erlauben und die Folgen tragen.
- Unfallbericht mit Flügen, Ort und vorherigen Warnungen.
- Die Wiederholung springt zur entscheidenden Anweisung und in die Zeit vor dem Unfall.
- Übungen und freies Spiel bieten Neustart ab einem Zwischenpunkt, offizielle Härtetests behalten das volle Ergebnis.

Ziel: Scheitern wird zur verständlichen Erfahrung, die Unterschiede der Regeln bleiben.

## 7. Weiterspielen und faire Bestwerte

### Problem

Lange Schichten in Echtzeit brauchen Unterbrechung und Fortsetzung. Einstellungen und Ergebnisse werden schon gespeichert, eine laufende Schicht noch nicht.

`recordKey` in `atc-sim/src/ui/session.tsx` enthält Schicht, Modus, Seed und Version, aber nicht den Schutz. Ergebnisse mit unterschiedlichen Regeln landen so im selben Eintrag und sind kaum vergleichbar.

### Richtung

- Laufende Schichten automatisch speichern und im Menü „Weiterspielen“ anbieten.
- Nach dem Laden pausieren, damit man sich orientieren kann.
- Gespeichert werden Flugzeuge, offener Funk, Plan, Ereignisse und Zufallszustand, damit es nahtlos weitergeht.
- Ergebnisse nennen die Regeln, Schichten mit Wechsel werden markiert.
- Bestwerte nach Regeln trennen oder gemischte Ergebnisse kennzeichnen.
- Neben Punkten auch vermeidbare Verspätung und Fluss am Boden zeigen, damit Fortschritt sichtbar wird.

## 8. Ton und Szene spiegeln den Betrieb

### Problem

Bisher gibt es vor allem künstliche Töne für Anweisung, Rückmeldung und Alarm. Auch mit feineren Modellen wirkt das Ganze wie ein Werkzeug, solange der Flughafen kaum reagiert.

### Richtung

- Triebwerke klingen je nach Entfernung und Phase.
- Reifengeräusche, Funkrauschen, Schlepper und Einwinker ergänzen.
- Bodendienste reagieren auf Pushback, Aufsetzen und Einrollen.
- Die Verfolgerkamera setzt Schlüsselmomente in Szene, bei viel Verkehr bleibt sie ruhig und stört nicht.
- Gewählter Flug, Funkquelle und Bewegung gehören sichtbar zusammen.

Zuerst soll das Gefühl „der Flughafen lebt“ entstehen, danach folgen Modelldetails. Ton und Animation dienen dem Betrieb und dürfen nicht dauernd ablenken.

## Empfohlenes nächstes Paket

Zuerst eine **Schicht mit Übernahme, etwa 10–15 Minuten, speicherbar**, als vollständiges Muster:

1. Schon am Anfang gibt es eine klare Entscheidung.
2. In der Mitte zwingt eine angekündigte Änderung zum Umplanen.
3. Am Ende löst sich der Stau, das Ziel ist eindeutig erreicht.
4. Die Auswertung nennt wichtigste Verspätungen und gute Entscheidungen samt passender Wiederholung.

An dieser Schicht Hinweise, Funk, Warten und Rückmeldung schleifen und Bewährtes auf die anderen übertragen.

Im Spieltest beobachten:

- Wie lange warten Spieler ohne Entscheidung?
- Entstehen Fehler durch unklare Regeln, übersehene Informationen oder unklare Knöpfe?
- Können Spieler einen Erfolg oder Misserfolg erklären?
- Ändern sie in Runde zwei ihre Strategie und wollen weiterspielen?

## Empfohlene Reihenfolge

| Priorität | Arbeit | Zweck |
| --- | --- | --- |
| P0 | Dauer im Menü; kurze Schicht mit Übernahme; Speichern und Fortsetzen | Zeitaufwand kennen und eine Runde gut beenden können |
| P1 | Entscheidungshilfen bündeln; Funkwarteschlange verbessern; Ergebnis besser rückmelden | Weniger Kleinteiligkeit, Planung im Mittelpunkt |
| P1 | Bestwerte nach Schutz trennen; Wiederholung zeigt Ursache des Scheiterns | Klare Regeln, Lernen und Vergleichen |
| P2 | Mehr Strategie auf zwei Rollwegen; thematische Übungen und Härtetests | Mehr Unterschiede und Wiederspielwert |
| P2 | Ton, Bodendienste und Kamera in Schlüsselmomenten | Lebendiger Flughafen, reiferer Eindruck |

Das sind Vorschläge für später. Diesmal wurde nur die Analyse festgehalten, kein Code aus der Tabelle geändert.
