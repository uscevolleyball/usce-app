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

## Kalender-Abo (Aktion `kalenderAbo`, `doGet ?ics=…`)

Neu in `App.gs`: Abschnitt „Kalender-Abo (.ics)“, `doGet` liefert mit `?ics=<Abo-Token>` einen Kalender
mit den eigenen Trainings (120 Tage, abgesagte als „ENTFÄLLT“). Jede Person hat einen eigenen Token
(Skripteigenschaften `icsTok:<email>` / `ics:<hash>`); „Neuen Link erzeugen“ in der App macht den alten ungültig.
Deaktivierte Personen (Häkchen „Aktiv“ weg) bekommen sofort einen leeren Kalender.
Nach dem Einspielen: Bereitstellungen verwalten → Neue Version (die URL bleibt gleich).

## Push-Nachrichten (Firebase Cloud Messaging)

Kostenlos (Firebase Spark-Tarif). Am iPhone nur, wenn die App auf dem Startbildschirm liegt (ab iOS 16.4).

1. Firebase-Konsole im Vereinskonto: Projekt `usce-app` (Analytics aus), Web-App registrieren.
   `firebaseConfig` und den Web-Push-Schlüssel (Projekteinstellungen › Cloud Messaging › Web-Push-Zertifikate)
   in `config.js` als `firebase` und `vapidKey` eintragen. Beide Werte sind öffentlich.
2. Projekteinstellungen › Dienstkonten › „Neuen privaten Schlüssel generieren“. Die JSON-Datei ist **geheim**.
3. Skriptprojekt „USCE App API“: neue Datei `Push.gs` mit dem Inhalt aus `backend/Push.gs` anlegen, `App.gs` aktualisieren.
4. Projekteinstellungen (Zahnrad) › Skripteigenschaften › `FCM_DIENSTKONTO` = gesamter Inhalt der JSON-Datei.
   Danach die heruntergeladene Datei löschen.
5. Im Editor `PushTest` ausführen (fragt beim ersten Mal die Berechtigung „externe Dienste aufrufen“ ab). Sendet nichts.
6. Bereitstellungen verwalten › Bearbeiten › Neue Version.

Gesendet wird bei: Training abgesagt (an Obmann-Rollen, Trainer:innen des Termins und Personen mit diesem Kader)
und PRAE übermittelt (an Obmann-Rollen). Die auslösende Person bekommt nichts.

## Update auf 0.7.0 – alles in einem Schritt (heute Abend)

Eine Reihenfolge für alles, was seit 0.5.0 dazugekommen ist (0.6.0, 0.7.0, Kalender-Abo, Push):

1. Skriptprojekt „USCE App API“ im Vereinskonto öffnen. `App.gs` komplett durch `backend/App.gs` ersetzen.
   Neue Datei `Push.gs` mit dem Inhalt von `backend/Push.gs` anlegen. Speichern.
2. **AppEinrichten** ausführen. Das legt die Tabs App-Einsätze und App-Zusagen an und ergänzt die Spalte „Spielt in“ sowie die Rolle „Spieler“.
3. Im Tab „App-Benutzer“ bei dir selbst die Rollen auf **Obmann, Trainer, Spieler** stellen.
4. Firebase-Schritte 1, 2 und 4 aus dem Abschnitt „Push-Nachrichten“ erledigen, dabei `FCM_DIENSTKONTO` als Skripteigenschaft setzen.
5. **AppTest** und dann **PushTest** ausführen. Google fragt einmal nach neuen Berechtigungen, alle bestätigen:
   - Gmail: Entwürfe für den E-Mail-Verteiler
   - externe Dienste: Push
   - Drive
6. Bereitstellen → Bereitstellungen verwalten → Stift → Neue Version → Bereitstellen.
7. Erst danach PR 8 mergen.

Was 0.7.0 zusätzlich liest und schreibt:

| Aktion | Wer | Ziel |
|---|---|---|
| Hallensperre eintragen / Zeit begrenzen / entfernen | Obmann | Tab Sperren (gleiche Spalten wie bisher). Trainings in dieser Halle und Zeit werden im Tab Termine sofort auf „entfällt“ bzw. wieder „geplant“ gesetzt. Zeilen mit „geändert von“ bleiben unberührt, wie bei TermineErzeugen. |
| Sperre abhaken (geprüft) | Obmann | Spalte Quelle bekommt vorne „✓ geprüft (Name) ·“. Es gibt keine neue Spalte, damit TermineEinrichten nichts löscht. |
| Turnier bestätigen | Haupttrainer:in des Kaders | Turniere kommen aus dem Jahreskalender (JK-Daten). Personal Calender, Spalte C der eigenen Datei und der bis zu 2 Assistenzen (nur wenn die Zelle leer ist). Wird ein Haken entfernt, verschwindet auch der Eintrag. Zusätzlich eine Zeile in App-Einsätze (ID `T|Datum|Kader`). |
| Turniertag als Sondertag | – | gesperrt: Turniertage pflegt nur der Obmann im Jahreskalender |
| Mitglieder / Kader | Obmann: alle Felder; Trainer:in: nur eigene Kader, nur Name, Jahrgang, Geburtsdatum, Telefon | Memberlist (nur lesen). Wird am Gerät nicht gespeichert. |
| Beitrag bezahlt | Obmann | Memberlist, Spalten „1. · Sep–Feb“ und „2. · Mär–Aug“ |
| E-Mail-Verteiler | Obmann | Entwurf im Vereins-Gmail: An = Vereinsadresse, aktive Mitglieder in BCC, höchstens 49 je Entwurf. **Es wird nichts gesendet.** |
