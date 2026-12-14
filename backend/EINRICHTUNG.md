# Schnittstelle einrichten (einmalig, im Vereinskonto)

`App.gs` ist der Quelltext der Apps-Script-Web-App. Er wird hier versioniert und von hier
in den Apps-Script-Editor übernommen (Code lässt sich nur im Browser-Editor ändern).

1. Im Browser mit **usce.volleyball@gmail.com** anmelden, https://script.google.com → **Neues Projekt**.
2. Projekt umbenennen in **USCE App API**. Inhalt von `Code.gs` durch `App.gs` ersetzen, speichern.
3. Projekteinstellungen → Zeitzone **Europe/Vienna**.
4. Funktion **AppEinrichten** ausführen, Berechtigungen bestätigen (Tabellen, Mail senden).
   Legt in der Obmann-Datei die Tabs „App-Benutzer“ und „App-Sitzungen“ (ausgeblendet) an
   und trägt Sebastian und Philipp aus dem Tab „Trainer“ als Pilot ein.
5. Funktion **AppTest** ausführen → Ausführungsprotokoll zeigt beide als aktiv (es wird keine Mail verschickt).
6. **Bereitstellen → Neue Bereitstellung → Web-App**: Ausführen als **Ich**, Zugriff **Jeder** → Bereitstellen.
7. Die Web-App-URL (endet auf `/exec`) in `config.js` bei `apiUrl` eintragen und in `sw.js` `CACHE_NAME` erhöhen.

Code-Änderungen später: Editor → Bereitstellen → **Bereitstellungen verwalten** → Stift →
Version „Neue Version“. So bleibt die URL gleich.

## Zugang verwalten

Tab „App-Benutzer“ in der Obmann-Datei: Häkchen „Aktiv“, Name, E-Mail, Rollen (`Obmann`, `Trainer`),
Trainerdatei-ID, Kader. Häkchen weg = Zugang sofort gesperrt (spätestens nach 10 Minuten).
Ein Gerät abmelden: Zeile im ausgeblendeten Tab „App-Sitzungen“ löschen.

## Sicherheit

- Login-Codes: 6 Ziffern, 10 Minuten gültig, 5 Versuche, höchstens 5 Codes je Stunde und Adresse.
- Unbekannte Adressen bekommen dieselbe Antwort wie bekannte, aber keine Mail.
- Sitzungs-Token (256 Bit) liegt nur am Gerät; im Sheet steht nur der SHA-256-Hash.
- Die App sieht keine Datei-IDs; jede Anfrage prüft Sitzung und Rolle im Skript.

## Update auf 0.5.0 (Phase C: Trainer schreibend)

1. Im Vereinskonto den Inhalt von `App.gs` im Editor komplett durch die neue Version ersetzen, speichern.
2. Einmal **AppTest** ausführen. Google fragt nach einer **neuen Berechtigung für Google Drive**
   (Belege ablegen, Belege für die Obmann-Adressen freigeben) → bestätigen.
3. Bereitstellen → Bereitstellungen verwalten → Stift → Version „Neue Version“ → Bereitstellen.
4. Erst danach den Pull Request mergen (sonst kennt das Skript die neuen Aktionen nicht).

Was 0.5.0 schreibt (immer nur für die angemeldete Person):

| Aktion | Ziel |
|---|---|
| Sondertag (Zusatztraining, Turnier, Urlaub/Ausfall) | eigene Trainerdatei, Personal Calender Spalte B/C/D; Zusatztraining zusätzlich Beginn/Ende im Gruppenblatt (nur wenn dort noch leer) |
| Training absagen / zurücknehmen | Obmann-Datei, Tab Termine: Status, Grund, geändert von/am (nur als Haupttrainer:in, nur künftige Termine); optional Vermerk „Abgesagt: …“ im Personal Calender Spalte D – die abgesagte Gruppe (gleiche Zeiten) verliert den Haken „Training trotzdem“, andere Gruppen des Tages mit Stunden bekommen ihn und zählen weiter |
| Training trotzdem (Urlaub/Feiertag) | Gruppenblatt Spalte J – Entscheidung der Trainerin / des Trainers; bei einem Feiertags-Termin als Haupttrainer:in wird der Tab Termine mitgezogen („entfällt“ ↔ „geplant“, Grund „Findet trotz Feiertag … statt“) |
| PRAE übermitteln | wie der Knopf in der Trainerdatei: Zeile in „Übermittlungen“, Mail an die Obmann-Adressen aus den Stammdaten, Belege des Monats für diese Adressen freigegeben; 0 € → sofort erledigt |
| Beleg hochladen | Vereins-Drive „PRAE Rechnungen/<Name>“, Zeile im Tab „Rechnungen“ der Trainerdatei |

Übermittelte und freigegebene Monate sind gesperrt – wie das onEdit der Trainerdatei, nur hier im Skript geprüft.
Die Monatsansicht der Gesamtübersicht wird für die PRAE kurz auf den Monat gestellt und danach zurückgestellt.
Die Übermitteln-Knöpfe in der Trainerdatei aktualisieren sich beim nächsten Öffnen (onOpen).

## Update auf 0.6.0 (Vertretung, Assistenz, Spieler:innen)

1. Im Vereinskonto den Inhalt von `App.gs` im Editor komplett durch die neue Version ersetzen, speichern.
2. Einmal **AppEinrichten** ausführen: legt die Tabs **App-Einsätze** und **App-Zusagen** an, ergänzt in
   „App-Benutzer“ die Spalte **Spielt in** und erweitert die Rollen-Auswahl um „Spieler“. Bestehende Zeilen bleiben.
3. In „App-Benutzer“ bei dir die Rollen auf **Obmann, Trainer, Spieler** stellen. Die Gruppen, in denen du spielst,
   wählst du danach in der App unter Spieler:in → Termine → „Wo ich spiele“.
4. Bereitstellen → Bereitstellungen verwalten → Stift → Version „Neue Version“ → Bereitstellen.
5. Erst danach den Pull Request mergen.

Was 0.6.0 zusätzlich schreibt:

| Aktion | Ziel |
|---|---|
| Vertretung (nur Haupttrainer:in, künftige Termine) | Tab App-Einsätze „Geführt von“; Tab Termine „geändert von/am“ (Zeile bleibt bei TermineErzeugen erhalten); Trainerdatei der Vertretung: Beginn/Ende im Gruppenblatt des Trainings (nur wenn leer); eigene Trainerdatei: Vermerk „Vertretung: …“ im Personal Calender, nur diese Gruppe fällt weg |
| Vertretung entfernen | alles davon zurück (nur Zellen, die die App selbst geschrieben hat) |
| Assistenz (wer das Training geführt hat, ab Trainingsbeginn, bis 14 Tage zurück, höchstens 2) | Tab App-Einsätze „Assistenz 1/2“; Trainerdatei der Assistenz: Beginn/Ende im Gruppenblatt (nur wenn leer, bei Urlaub/Feiertag mit Haken „Training trotzdem“) → zählt in deren PRAE; Haken weg → wieder entfernt; gesperrte Monate bleiben unverändert |
| Zu-/Absage (Rolle Spieler, bis Trainingsbeginn) | Tab App-Zusagen, eine Zeile je Person und Termin |
| Kraiwiesen-Verantwortliche | dürfen ihr Training absagen (ohne Trainerdatei-Vermerk); keine Vertretung/Assistenz |

Welches Gruppenblatt: das Blatt, in dem die Haupttrainerin bzw. der Haupttrainer an dem Tag dieselben Zeiten hat, sonst
ein Blatt mit dem Namen des Trainings bzw. Kaders. Steht im Ziel schon ein anderes Training, wird nichts überschrieben
(Hinweis in der App).
