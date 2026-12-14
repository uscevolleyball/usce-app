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
