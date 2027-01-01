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

## Update auf 0.9.139 (Neue in der App unter News)

Geändert: `App.gs` und `Verein.gs`, beide ersetzen und als neue Version bereitstellen. Danach den PR mergen.
Der nächste Lauf von AppViertelstunde trägt alle nach, die sich seit 29.12.2026 zum ersten Mal angemeldet haben (Skripteigenschaften `EINGESTIEGEN` und `EINSTIEGE`).

## Update auf 0.9.138 (Kader U18 LK heißt 3LLD LK)

Geändert: `App.gs` und `Verein.gs`, beide ersetzen und als neue Version bereitstellen. Danach den PR mergen.
Der alte Name „U18 LK“ wird überall als „3LLD LK“ gelesen. Der nächste Lauf von AppViertelstunde benennt übrig gebliebene Zellen einmalig um (Skripteigenschaft `KADER_NAMEN`).
„3LLD LK“ ist ein eigener Kader neben „3LLD“ und zählt weiter zum Nachwuchs und zur Trikot-Gruppe Leistungskader.

## Update auf 0.9.130 (Persönliche Einladung mit Code)

`App.gs` und `Verein.gs` ersetzen, bestehende Bereitstellung auf „Neue Version“ setzen. Die exec-URL meldet danach `"version":"0.9.130"`, erst dann mergen.
Je Einladung mit Rückfrage entsteht die Skripteigenschaft `EINF_…`. Sie verschwindet beim Einlösen oder nach Ablauf der Einladung.

## Update auf 0.9.129 (Wartung: Eingaben, Anmeldung, Kassier-Seite)

1. Im Editor `App.gs`, `Verein.gs` und `Kassa.gs` ersetzen und speichern (`Push.gs` bleibt).
2. Bereitstellen → Bereitstellungen verwalten → Stift → **Neue Version** → Bereitstellen. Die Adresse bleibt gleich.
3. Prüfen: die exec-URL meldet `"version":"0.9.129"`. Erst dann den Pull Request mergen.

Der Link in der Kassier-Mail führt jetzt auf `kassier.html` und gilt 60 Tage. Links aus älteren Mails zeigen die neue Adresse an.
`?fehler=1` und `?langsam=1` gibt es nicht mehr, die Werte stehen für die App-Betreuung im Menü unter App-Info › Serverdiagnose.

## Update auf 0.9.127 (Sonderregel Spieltage für eine Person)

`App.gs` und `Verein.gs` ersetzen, bestehende Bereitstellung auf „Neue Version“ setzen. Die Web-App-Adresse zeigt danach `"version":"0.9.127"`.
Für die Mitglieds-IDs in `APP_SPIELTAG_NUR_LISTE` (Verein.gs) zählt an Spieltagen nur der Kader aus der Mitgliederliste, bei Trainings weiter „Wo ich spiele“.

## Update auf 0.9.123 (Zwei Bereiche in der Ansicht Obmann)

`App.gs`, `Verein.gs` und `Kassa.gs` ersetzen, bestehende Bereitstellung auf „Neue Version“ setzen. Die Web-App-Adresse zeigt danach `"version":"0.9.123"`.

„Zu erledigen“ kommt zusätzlich je Bereich (Nachwuchs und Damen, Mixed und Hobby). Neu ist die Aktion `beitragReminder`: Push an den für Mixed und Hobby zuständigen Obmann, höchstens einmal am Tag (Skripteigenschaft `BEITRAG_REMINDER`).

## Update auf 0.9.120 (Spieltag über „+ Termin“) – enthält 0.9.117 bis 0.9.119

`App.gs` und `Verein.gs` ersetzen, bestehende Bereitstellung auf „Neue Version“ setzen. Die Web-App-Adresse zeigt danach `"version":"0.9.120"`.

Der Tab **App-Spieltage** bekommt beim nächsten Eintrag automatisch die Spalten „Treffpunkt“ und „Gegner“, vorhandene Zeilen bleiben.

## Update auf 0.9.119 (Nachrichten an den zuständigen Obmann) – enthält 0.9.117 und 0.9.118

`App.gs` und `Verein.gs` ersetzen, bestehende Bereitstellung auf „Neue Version“ setzen. Die Web-App-Adresse zeigt danach `"version":"0.9.119"`.
Nachrichten zu Bestätigungen gehen je nach Bereich des Kaders (`appKaderBereich_`) an die zuständigen Obleute. Ohne Einstellung bekommt Mixed und Hobby, wer die Rollen Obmann **und** Admin hat, Nachwuchs und Damen die übrigen Obleute.
Ändern in der App: Menü ☰ › Benachrichtigungen (Skripteigenschaft `ZUSTAENDIG`). Absagen, Vertretungen, PRAE und Hinweise zum Instagram-Zugang gehen weiterhin an alle Obleute.

## Update auf 0.9.118 (Beitrittsdatum) – enthält 0.9.117

`App.gs` und `Verein.gs` ersetzen, bestehende Bereitstellung auf „Neue Version“ setzen. Die Web-App-Adresse zeigt danach `"version":"0.9.118"`.
Der Tab **App-Beitritt** (Mitglieds-ID, Name, Im Verein seit, Eingetragen von, Eingetragen am) entsteht mit dem ersten Eintrag von selbst. „Im Verein seit“ ist Text: `2019`, `09.2019` oder `05.01.2027`. Mitglieder tragen es im Profil ein, der Obmann im Menü der Person. Neue Mitglieder bekommen ab 1.1.2027 das Datum automatisch, bei einer Anmeldung über die App sofort, bei Zeilen von Hand im Sheet mit dem stündlichen Abgleich. Die Zahlungsfrist (Skripteigenschaft EINTRITT) bleibt davon unberührt.

## Update auf 0.9.117 (3DLL heißt 3LLD, zwei Trikots für Damen + Mixed)

`App.gs` und `Verein.gs` ersetzen, bestehende Bereitstellung auf „Neue Version“ setzen. Die Web-App-Adresse zeigt danach `"version":"0.9.117"`.
Der alte Kadername „3DLL“ wird überall als „3LLD“ gelesen. Beim nächsten Lauf von AppViertelstunde werden die Zellen in Termine, App-Benutzer und Finanzen (Beitragstabelle) einmalig umbenannt (Skripteigenschaft `KADER_NAMEN`).
Die Trikot-Gruppen **1LL Mixed** und **2LL Mixed** (Nummern 1–99) entstehen einmalig von selbst, falls die Kader noch in keiner Gruppe stecken.

## Update auf 0.9.115 (Obmann bestätigt Anmeldungen)

`App.gs` und `Verein.gs` ersetzen, bestehende Bereitstellung auf „Neue Version“ setzen. Der Tab **App-Anmeldungen** entsteht mit der ersten Anmeldung von selbst.
Das Formular in der App legt dort nur eine Anfrage an (Kader und die 4 Schnuppertrainings prüft der Server). Erst mit „Bestätigen“ im Reiter Mitglieder entstehen Mitgliederzeile (noch ohne Kader), Mitglieds-ID und die Verknüpfung mit einem bestehenden Zugang. Den Kader weist der Obmann danach zu („Nicht zugewiesen“, Aufgabe „Kader zuweisen“), der Kader aus dem QR-Code ist vorgeschlagen; die Anfrage wird dann gelöscht. Erwachsene bei Mixed und Hobby Kraiwiesen (Kadername enthält „Mixed“ oder „Hobby“) füllen kein Formular aus, sie beantworten nur „Möchtest du Mitglied werden?“ und kommen mit der Bestätigung direkt in ihren Schnupperkader. „Ablehnen“ legt das PDF in den Papierkorb. Trainer:innen erstellen nur noch Schnupper-QRs, die persönliche Einladung ist dem Obmann vorbehalten. „Anmeldung (PDF) übernehmen“ durch den Obmann gilt weiterhin sofort.

## Update auf 0.9.102 (Obmann gibt Eltern zum Einkaufen frei) – enthält die Wunschliste (0.9.99)

Geändert: **App.gs** und **Verein.gs**. Ersetzen, speichern, neue Version bereitstellen. Die Web-App-Adresse zeigt danach `"version":"0.9.102"`.

## Update auf 0.9.99 (Fanshop-Wunschliste) – setzt 0.9.92 voraus

Geändert gegenüber 0.9.96: nur **App.gs**. Wer 0.9.96 noch nicht eingespielt hat, ersetzt zusätzlich **Kassa.gs** (Verein.gs und Push.gs bleiben).

1. Im Skript „USCE App API“ (Vereinskonto) die genannten Dateien durch die aus `backend/` ersetzen und speichern.
2. Bereitstellen → Bereitstellungen verwalten → Stift → Version „Neue Version“ → Bereitstellen. Die Web-App-Adresse zeigt danach `"version":"0.9.99"`.

Die Wünsche stehen in den Skripteigenschaften (`WUNSCH_<Mitglieds-ID>`), es kommt kein neuer Tab dazu.

## Update auf 0.9.96 (Bankdaten beim Kassier) – setzt 0.9.92 voraus

Geändert: **App.gs** und **Kassa.gs** (Verein.gs und Push.gs bleiben). Ersetzt 0.9.95.

1. Im Skript „USCE App API“ (Vereinskonto) `App.gs` und `Kassa.gs` durch die Dateien aus `backend/` ersetzen und speichern.
2. Bereitstellen → Bereitstellungen verwalten → Stift → Version „Neue Version“ → Bereitstellen. Die Web-App-Adresse zeigt danach `"version":"0.9.96"`.

## Update auf 0.9.44 (Memberlist → App-Benutzer automatisch) – setzt 0.9.39–0.9.43 voraus

1. `App.gs` und `Verein.gs` im Editor „USCE App API“ ersetzen, speichern.
2. Einmal **AppMitgliederAbgleich** ausführen (Ausführungsprotokoll zeigt, was angelegt/angepasst wurde; es wird nichts gesendet).
3. Bereitstellen → Bereitstellungen verwalten → Stift → „Neue Version“. Kein neuer Trigger nötig: `AppViertelstunde` ruft den Abgleich einmal pro Stunde auf.

Was der Abgleich tut: neue Zeilen in der Memberlist (Aktiv/Inaktiv) bekommen Mitglieds-ID und App-Zugang (Rolle Spieler),
„Spielt in“ folgt den Memberlist-Kadern (bei Zugängen mit Trainer-/Obmann-/Vorstandsrolle nur ergänzen, nie entfernen), geänderte E-Mail-Adressen stellen den Zugang um (nur wenn die neue Adresse noch keinen eigenen Zugang hat).
Skripteigenschaften: `ML_MAILS` (letzte Adresse je Mitglieds-ID), `ML_ABGLEICH_AM` (letzter Lauf).

## Update auf 0.9.20 (Trikots) – enthält 0.9.19

Neu: Reiter „Trikot“ (Obmann: Trikot-Gruppen, 2–4 Varianten mit Bild, Sponsorenlogos/Pflicht-Sponsoren, Design-Anträge freigeben, Nummern; Trainer:in: Nummern der eigenen Kader, eigenes Design nach Freischaltung), Trikot-Karte im Profil (Nummer, Größe, Abstimmung).
Speicher: Skripteigenschaft `TRIKOT` (wird beim ersten Speichern angelegt; Start: Minivolleys, Kleinfeld = U13/U14/U16 T2), Tab `App-Trikots` (entsteht automatisch), Drive-Ordner „App Trikots“ (privat).

1. `Verein.gs` und `App.gs` im Skript „USCE App API“ ersetzen.
2. Bereitstellen → Bereitstellungen verwalten → bestehende Bereitstellung bearbeiten → **Neue Version**.
3. Prüfen: die exec-URL meldet `"version":"0.9.20"`.

## Update auf 0.9.19 (Trainer:innen als Köpfe im Termin)

Im Termin stehen die Trainer:innen als runde Köpfe (Profilbild, Spitzname/Vorname, antippbar ins Profil) mit kurzer Funktion darunter. „Verantwortlich (Schlüssel)“ heißt jetzt kurz 🔑.

1. `Verein.gs` und `App.gs` im Skript „USCE App API“ ersetzen.
2. Bereitstellen → Bereitstellungen verwalten → bestehende Bereitstellung bearbeiten → **Neue Version**.
3. Prüfen: die exec-URL meldet `"version":"0.9.19"`.

## Update auf 0.9.18 (Termin bearbeiten als Obmann)

Obmann-Ansicht → Termin öffnen → ✏️ oben rechts: Ort, Beginn, Ende, Haupttrainer:in ändern, für diesen Termin oder auch für alle künftigen Termine desselben Trainings (gleicher Wochentag, gleiche Beginnzeit). Es zieht überall mit:
- **Trainerdateien:** Beginn/Ende im Gruppenblatt bei allen Trainer:innen des Termins (Haupt, Weitere, Assistenz), die dort dieselbe Zeit haben. Neue Haupttrainer:in: Stunden bei der bisherigen entfernt, bei der neuen eingetragen (nur in ein leeres Feld). Übermittelte/freigegebene PRAE-Monate werden nicht angefasst (Hinweis in der Vorschau).
- **Nur dieser Termin:** Zeile bekommt „geändert von/am“, `TermineErzeugen` behält sie.
- **Auch künftige:** Zeile im Tab Trainings wird angepasst und die Termin-IDs auf die neue Beginnzeit umgestellt (samt App-Zusagen, App-Einsätzen, Chat, Fahrgemeinschaften) – so erzeugt `TermineErzeugen` dieselben Zeilen und Hallensperren wirken weiter. Wird die Zeile im Tab Trainings nicht gefunden, bleiben die Termine als „geändert“ markiert.
- Bei eingetragener Vertretung muss diese zuerst entfernt werden, bevor die Haupttrainer:in gewechselt wird.

Außerdem in 0.9.18:
- **Mitgliederliste (Obmann):** eine Spalte je Zahlung (Semesterkarte: „1. S · 15.9.“ und „2. S · 15.3.“, Saisonkarte: eine Spalte, Liga eigene Spalte), nur ✓/✗. Das Fälligkeitsdatum steht erst in der aufgeklappten Karte.
- **„Neu in Version …“:** Karte oben im Newsfeed nach einem Update, je Rolle, mit „▶ Zeig's mir“ direkt ins passende Tutorial (Liste `NEU_IN` in tutorial.js – bei jeder Version ergänzen).
- **Erstanmeldung „Elternteil oder Kind?“:** gespeichert je Zugang in der Skripteigenschaft `WER` (JSON). Elternteile bekommen den Hinweis auf den eigenen Kind-Zugang mit geführter Tour; sie dürfen den Kind-QR jetzt auch erstellen, wenn am Zugang nur die Karte des Kindes hängt. Erneut fragen: Menü → 📖 Anleitung → „Abfrage Elternteil/Kind erneut“.

- **Profil einer Person:** Tipp auf einen Kopf in den Zu-/Absagen → neue Aktion `person`. Sichtbarkeit: Obmann/Vorstand (Ansicht Obmann) alle Stammdaten; Trainer:in (Ansicht Trainer:in, eigener Kader) Geburtsdatum + Telefon; Mitglieder Name + Kader nur bei „alle Mitglieder“, sonst nur Vor-/Spitzname. „‹ Zurück“ geht dorthin, woher man kam.
- **Trainer:in:** Reiter „Eingaben“ heißt „Sondertrainings“, Belege haben den eigenen Reiter „Beleg“.
- **Reiter-Stapel:** Trainer:in Verein/Kalender/Abrechnung/Team, Obmann Verein/Kalender/Mitglieder/Finanzen, Mitglied/Kassier Verein. Kurz tippen = zuletzt genutzter Reiter, lange drücken = auffächern (Liste `STAPEL` in app.js).
- Version klein in der fixierten Fußzeile unter der Tab-Leiste.

1. `Verein.gs` und `App.gs` im Skript „USCE App API“ ersetzen.
2. Bereitstellen → Bereitstellungen verwalten → bestehende Bereitstellung bearbeiten → **Neue Version**.
3. Prüfen: die exec-URL meldet `"version":"0.9.18"`.

## Update auf 0.9.16 (enthält 0.9.12 bis 0.9.15) – ein Schritt

0.9.13: PRAE ohne alte Unterschrift, Kalender-Abo mit Auswahl (meine / Kader / Spieltage / Heimspiele), Link in den Termin, Zu-/Absagen-Zahl, stündlich, Erinnerung 2 Tage vorher; Facelift 2; Inaktiv setzen / Reaktivieren, Mitgliederkarten auch für Inaktive, „Zugänge prüfen“.
0.9.14: Krank-Knopf je Termin, Trainingsregeln je Training (Mindestteilnehmer Pflicht, Maximum optional, Anmeldefrist, Spätmeldungen je Semester = Ampel), Pflichtabfrage für Haupttrainer:innen beim nächsten Öffnen, automatische Absage 1 h vorher bei zu wenigen Zusagen, Anmelde-Erinnerung im Newsfeed; Heimspiel nur bei Ort VS/MS Eugendorf.
0.9.15: Profilbild (im Gerät auf 256 px verkleinert, Vereins-Drive-Ordner „App Profilbilder“, privat, nur mit Zustimmung), Spitzname, runde Köpfe mit Spitzname/Vorname in den Zu- und Absagen.
0.9.16: Turnierplanung (Reiter „Spieltage“: alle Spieltage aller Kader, Haupttrainer:innen und Obmann tragen ein, Ort Pflicht, Heimspiel = VS/MS Eugendorf, Heimspiele im Buffet wählbar), Reiter „Events“ und „Live“ (YouTube-Link je Spieltag, automatisch im Newsfeed, Bibliothek), Chat und Fahrgemeinschaft je Termin, „Einfügen“ bei Beleg/Antrag (Datei, Bild, Dokument scannen → PDF).

1. `Verein.gs` und `App.gs` im Skript „USCE App API“ ersetzen (Kassa.gs, Push.gs bleiben).
2. Bereitstellen → Bereitstellungen verwalten → bestehende Bereitstellung bearbeiten → **Neue Version**.
3. Prüfen: die exec-URL meldet `"version":"0.9.16"`.
4. Einmal **`AppTriggerEinrichten`** ausführen (legt zusätzlich `AppViertelstunde` alle 15 Minuten an – prüft die Mindestteilnehmer). Ohne diesen Schritt fällt nie ein Training automatisch aus.
5. Tab **App-Zusagen** bekommt beim ersten Zusagen automatisch die Spalte „Spätmeldung“.
6. Beim ersten Profilbild entsteht im Vereins-Drive der Ordner „App Profilbilder“ (nicht freigeben). Bild/Spitzname stehen in Skripteigenschaften `PB_…`/`SN_…`.
7. Regeln stehen in der Skripteigenschaft `TRAININGSREGELN` (JSON je Trainingsname). Eine Regel ohne Haken „automatisch absagen“ prüft nur, sagt aber nichts ab.
8. Die Tabs **App-Spieltage**, **App-Chat** und **App-Fahrten** entstehen beim ersten Eintrag automatisch. Livestream-Links stehen in der Skripteigenschaft `LIVESTREAMS`.

## Update auf 0.9.12 (Zahlungen)

Zahlungsstatus je Karte (grüner Haken / rotes X mit Fälligkeit), „Ich habe bezahlt“ (Mitglied) + Bestätigung durch den Obmann, Zahlen-Dialog mit EPC-QR, Kontoauszug-Abgleich (CSV bleibt am Gerät).

1. `Verein.gs` und `App.gs` im Skript „USCE App API“ ersetzen.
2. Bereitstellen → Bereitstellungen verwalten → bestehende Bereitstellung bearbeiten → **Neue Version**.
3. Prüfen: die exec-URL meldet `"version":"0.9.12"`.
4. Der Tab **App-Zahlungen** entsteht automatisch bei der ersten Meldung eines Mitglieds.
5. Trikot: 40 € (fest im Code; eine Zeile „Trikot“ in der Tariftabelle im Tab Finanzen hat Vorrang), BIC als Schlüssel „BIC“ im Bereich MB_Einst.

## Update auf 0.9.11

Eltern-Zugang (mehrere Mitglieds-IDs in App-Benutzer Spalte J) kann im Profil unter Familie den „Eigenen QR-Zugang“ für jedes Kind erstellen.

1. `Verein.gs` und `App.gs` im Skript „USCE App API“ ersetzen.
2. Bereitstellen → Bereitstellungen verwalten → bestehende Bereitstellung bearbeiten → **Neue Version**.
3. Prüfen: die exec-URL meldet `"version":"0.9.11"`.

## Update auf 0.9.10 (Mitglied bearbeiten)

1. Im Vereinskonto im Skript „USCE App API“ den Inhalt von `App.gs` durch die neue Version ersetzen (Verein.gs, Kassa.gs, Push.gs bleiben).
2. Bereitstellen → Bereitstellungen verwalten → bestehende Bereitstellung bearbeiten → **Neue Version** → Bereitstellen.
3. Prüfen: Die exec-URL zeigt `0.9.10`.

Neu: Obmann → Mitglieder → Mitglied aufklappen → „Bearbeiten / Kader ändern“. Schreibt nur geänderte Zellen in die Mitgliederliste (Zellen mit Formel bleiben), zieht bei Kaderänderung „Spielt in“ und bei E-Mail-Änderung die Adresse des App-Zugangs (Tab App-Benutzer) nach. Admin darf das ebenso. Vorstand bleibt nur lesend.

## Update auf 0.9.8 (Abmeldepflicht, Anwesenheit, Buffet, Geschwister)

Geändert: **App.gs** und **Verein.gs** (Kassa.gs und Push.gs bleiben). Enthält 0.9.7, falls das noch nicht eingespielt ist.

1. Im Skript „USCE App API“ `App.gs` und `Verein.gs` ersetzen und speichern.
2. Bereitstellen → Bereitstellungen verwalten → Stift → Version **Neue Version** → Bereitstellen. Die exec-URL muss `"version":"0.9.8"` zeigen.
3. Einmal **AppEinrichten** ausführen (Auswahlliste Rollen bekommt „Buffet“). Marianne in App-Benutzer Rollen „Vorstand, Trainer, Spieler, Buffet“.
4. Erst dann den Pull Request mergen.

| Was | Wer |
|---|---|
| Absage mit Grund (Krank, Verletzt, Schule/Arbeit, Urlaub/Familie, Sonstiges). Pflicht in U14 LK, U16 LK, 3LLD LK, U18 T1, U20, 2LLD (änderbar über Skripteigenschaft `PFLICHT_KADER`, Kader mit Komma). Neue Spalte „Grund“ im Tab App-Zusagen (wird automatisch angehängt) | Mitglied |
| Startseite: jede Absage in Pflicht-Kadern mit Grund, bis das Training vorbei ist | Haupttrainer:in bzw. Vertretung |
| Startseite: „Bitte zu- oder absagen“ für Pflicht-Trainings der nächsten 7 Tage ohne Antwort | Mitglied |
| Zu-/Absage auch für Turniere aus dem Jahreskalender | Mitglied |
| Reiter **Anwesenheit**: Balken je Person für Trainings (seit 1.9., ohne Ferientrainings) und Turniere: teilgenommen, krank, abgesagt, ohne Rückmeldung | Trainer:in (eigene Kader), Obmann (alle) |
| Reiter **Buffet**: Heimspiel-Schichtplan nach Mariannes Vorlage (Dienste mit Plätzen/Zeit, Bringliste), Team ohne eigenes Turnier, Selbsteintrag, „Freie Plätze zufällig befüllen“, Kalendereintrag + Startseiten-Hinweis fürs Team. Tabs App-Buffet und App-Buffet-Einträge entstehen beim ersten Speichern | Rolle Buffet (Marianne) und Obmann planen, Team trägt sich ein |
| Geschwister mit Eltern-Mail: Umschalter „Für: Max / Mia“ in der Ansicht Mitglied, jedes Kind sagt selbst zu/ab | Mitglied |
| Eigener QR-Zugang je Kind (Kader → Mitglied → „Eigener QR-Zugang“), einmal gültig, 30 Tage, ohne E-Mail | Trainer:in, Obmann |
| Startseite ohne Zeile „Angemeldet als …“ | – |

## Update auf 0.9.7 (laufendes Training, Haupttrainer:in ändern, PRAE-News)

Geändert: **App.gs** und **Verein.gs** (Kassa.gs und Push.gs bleiben).

1. Im Skript „USCE App API“ `App.gs` und `Verein.gs` ersetzen und speichern.
2. Bereitstellen → Bereitstellungen verwalten → Stift → Version **Neue Version** → Bereitstellen. Die exec-URL muss `"version":"0.9.7"` zeigen.
3. Erst dann den Pull Request mergen.

| Was | Wer |
|---|---|
| Startseite: Karte „Aktuell laufendes Training“ mit Zeitbalken (Prozent, Restzeit), aktualisiert sich alle 30 s | Mitglied, Trainer:in, Obmann |
| Haupttrainer:in an einem Tag ändern (Vertretung) – jetzt bei jedem Training, auch vergangenen; die Haupttrainer:in selbst oder der Obmann in der Ansicht Obmann. Stunden gehen an die Vertretung, Ausfall in der Datei der geplanten Haupttrainer:in (nicht in schon übermittelten Monaten). | Haupttrainer:in, Obmann |
| News: eigene PRAE „übermittelt“, „freigegeben“/„zurückgewiesen“, „überwiesen“ – jede Stufe 7 Tage ganz oben im Feed (Quelle: Tab App-PRAE) | Trainer:in |
| Gehalt: Urgestein steht oben; Trainer:innen im Termin untereinander | – |

## Update auf 0.9.6 (Trainer:innen in der App, Rolle Vorstand, Trainergehalt)

Geändert: **App.gs** und **Kassa.gs** (Verein.gs und Push.gs bleiben).

1. Im Skript „USCE App API“ (Vereinskonto) `App.gs` und `Kassa.gs` durch die Dateien aus `backend/` ersetzen und speichern.
2. Bereitstellen → Bereitstellungen verwalten → Stift → Version **Neue Version** → Bereitstellen. Die exec-URL muss `"version":"0.9.6"` zeigen.
3. Einmal **AppEinrichten** ausführen: aktualisiert die Auswahlliste der Spalte Rollen (u. a. „Vorstand, Trainer, Spieler“, „Obmann, Trainer, Spieler, Admin“). Daten bleiben.
4. Erst dann den Pull Request mergen.

| Was | Wer |
|---|---|
| Rolle **Vorstand**: Obmann-Ansicht (Obmann, Hallen, Mitglieder, Gehalt) nur ansehen, Hinweis „Nur ansehen“; ändern, freigeben, senden geht nicht. Keine Kassier-Ansicht. | z. B. Rechte Hand |
| Reiter **Gehalt** in der Obmann-Ansicht: Stundensatz/Turniertag je Trainer-Rolle und Bonus/„bezahlt“ je Kader aus dem Tab Finanzen, Änderung speichert sofort dort (Formeln werden nicht überschrieben); darunter die berechneten Sätze je Trainer:in (nur lesen). | Obmann ändert, Vorstand liest |

## Update auf 0.9.5 (Anträge Obmann → Kassier, Kassier-Ansicht für Obmann, Rolle Admin, Schnupperer, Sperre ganztägig)

Geändert: **App.gs**, **Verein.gs** und **Kassa.gs** (Push.gs bleibt).

1. Im Skript „USCE App API“ (Vereinskonto) die Inhalte von `App.gs`, `Verein.gs` und `Kassa.gs` durch die Dateien aus `backend/` ersetzen und speichern.
2. **Bereitstellen → Bereitstellungen verwalten → bestehende Bereitstellung bearbeiten → Version: Neue Version → Bereitstellen.** Die exec-URL muss danach `"version":"0.9.5"` zeigen.
3. Tab **App-Benutzer**: bei Sebastian in „Rollen“ `Obmann, Trainer, Spieler, Admin` eintragen.
4. Anmelde-Vorlage prüfen: Die App füllt `USC_Eugendorf_Nachwuchs_Anmeldung.pdf` aus dem Drive des **Vereinskontos**. Liegt die neue, online ausfüllbare Fassung nur in Sebastians Drive, sie mit dem Vereinskonto teilen und in den Skripteigenschaften `ANMELDE_VORLAGE_ID` = Datei-ID setzen. Ohne Vorlage erzeugt die App ein schlichtes PDF mit denselben Angaben.
5. Erst dann den Pull Request mergen.

| Was | Wer |
|---|---|
| Ansicht „Kassier“ im Umschalter; Kassa liegt nur noch dort | Kassier hakt PRAE „überwiesen“ ab und entscheidet Anträge; Obmann und Vize sehen an |
| Camp-Zahlungen (Kassa → Camp) und Mitgliedsbeiträge abhaken | Obmann; Kassier sieht nur |
| **Anträge**: Buchungen (Events, Ausflüge, Turniere, Camps …) stellt der Obmann auf der Obmann-Seite als Antrag (Gruppe aus Finanzen, Betrag, Begründung, optional Angebot/Beleg). Der Kassier bestätigt oder lehnt ab (Ablehnung mit Begründung) im Reiter Kassa → Anträge. Erst die Bestätigung schreibt in die Buchungstabelle im Tab Finanzen; der Obmann bekommt eine Benachrichtigung. Neuer Tab **App-Anträge** in der Obmann-Datei (legt die App beim ersten Antrag selbst an). Der frühere Reiter „Buchung“ entfällt, direkt buchen kann nur noch Admin. | Obmann stellt, Kassier entscheidet |
| Rolle **Admin**: alle Rechte inkl. „überwiesen“, keine zusätzlichen Benachrichtigungen | App-Betreuung (Sebastian) |
| **Schnupperer**: Startseite → „Anmeldung Schnupperer“ → Kader → QR (mehrfach nutzbar, 60 Tage). Scan = Gast nur mit Vor-/Nachname (Gast-ID G0001 …, keine E-Mail). Gast sieht die nächsten 4 Trainings des Kaders und sagt zu/ab. Gezählt werden Zusagen zu stattgefundenen Trainings. Nach 4 zeigt die App nur noch die Anmeldung (Formular, Unterschrift mit dem Finger, PDF, Mitglieds-ID, Zeile in der Mitgliederliste mit dem Kader aus dem QR). Danach Zugang mit der angegebenen E-Mail; gibt es die E-Mail schon (Geschwister), hängt die Karte dort an und man meldet sich mit dem E-Mail-Code an. | Trainer:innen, Obmann |
| Hallensperre: Kästchen „ganztägig“ | Obmann |
| Offene Mitgliedsbeiträge: Hinweis „Angehakt = bekommt eine Erinnerung“ | Obmann |

Gäste stehen im Tab App-Benutzer mit Rolle `Gast` und einer Adresse `g0001@gast.usce.invalid` (nie zustellbar, nur interne Kennung) und im Tab App-Einladungen. Der tägliche Lauf (`AppTaeglich`) zählt die Trainings und meldet „Schnuppern vorbei“ an Obmann und QR-Ersteller:in.

## Update auf 0.9.38 (Archiv)

Reihenfolge einhalten:

1. Skript „USCE App API“: `App.gs` → Datei „App“, `Verein.gs` → Datei „Verein“ ersetzen, Neue Version bereitstellen, exec meldet `"version":"0.9.38"`.
2. **Obmann-Skript** (Obmann-Datei → Erweiterungen → Apps Script), Datei `Termine.gs`, Funktion `TermineErzeugen` – zwei Stellen:
   - nach der Zeile `var kal = tmKalender_(o, jahr);` einfügen:
     ```
     // App 0.9.38 (Archiv): nur ab dem 1. des Vormonats erzeugen – ältere Zeilen bleiben stehen, bis AppArchivieren sie holt
     var heuteA = new Date(), grenzeA = new Date(heuteA.getFullYear(), heuteA.getMonth() - 1, 1);
     kal = kal.filter(function (k) { return k.datum >= grenzeA; });
     ```
   - die Zeile `.forEach(function (r) { if (r[0] && String(r[15]).trim()) alt[r[0]] = r; });` ersetzen durch
     ```
     .forEach(function (r) { if (r[0] && (String(r[15]).trim() || (r[1] instanceof Date && r[1] < grenzeA))) alt[r[0]] = r; });
     ```
   Ohne diese Änderung würde TermineErzeugen (täglich ~00:20) die archivierten Trainings wieder neu anlegen.
3. Skript „USCE App API“: **`AppArchivVorschau`** ausführen – das Ausführungsprotokoll zeigt je Tab, wie viele Zeilen wandern würden (nichts wird geändert).
4. Passt das: **`AppArchivieren`** ausführen (legt beim ersten Mal die Datei „USCE App Archiv“ im Vereins-Drive an), danach **`AppArchivTriggerEinrichten`** (monatlich am 1., ca. 3 Uhr).

Archiviert wird alles vor dem 1. des Vormonats: Termine, App-Zusagen, App-Einsätze, App-Chat, App-Fahrten, Sperren, App-News,
App-Buffet(-Einträge). Nicht archiviert: Spieltage, PRAE-Tabs, Trainerdateien. Saison-Auswertungen (Termine „Alle Termine ab
1. September“, Anwesenheit) lesen das Archiv mit; Spätmeldungen des laufenden Semesters merkt sich die Skripteigenschaft
`ARCHIV_SPAET`. Rückgängig: `AppArchivZurueckholen` hängt alle Archivzeilen wieder an die Tabs der Obmann-Datei an.

## Update auf 0.9.37 (Aufwärm-Trigger)

1. Im Vereinskonto `App.gs` und `Verein.gs` im Editor komplett ersetzen – **jede Datei in die gleichnamige Datei** (App.gs → „App“, Verein.gs → „Verein“), speichern.
2. Bereitstellen → Bereitstellungen verwalten → Bearbeiten → Neue Version → Bereitstellen. exec meldet `"version":"0.9.37"`.
3. Im Editor oben die Funktion **`AppTriggerEinrichten`** (Datei Verein) auswählen und einmal ▶ Ausführen. Danach gibt es zusätzlich den Trigger `AppAufwaermen` (alle 10 Minuten).

`AppAufwaermen` füllt die Zwischenspeicher: Grunddaten (Termine, Trainingsfunktionen, Einsätze, Trainerliste), die Termine aller Ansichten
und das Profil jeder Person, die die App in den letzten 14 Tagen benutzt hat. Was schon im Cache liegt, wird nicht neu gelesen.
Je Lauf höchstens 20 s (Trigger-Kontingent im Gmail-Konto ca. 90 min/Tag; 144 Läufe × meist wenige Sekunden).

## Update auf 0.9.36 (Profil lädt schneller)

1. Im Vereinskonto `App.gs` und `Verein.gs` im Editor komplett ersetzen, speichern (Kassa.gs/Push.gs unverändert).
2. Bereitstellen → Bereitstellungen verwalten → Bearbeiten → Neue Version → Bereitstellen.
3. Prüfen: die exec-URL meldet `"version":"0.9.36"`. Dann den Pull Request mergen (Reihenfolge egal, die App braucht nichts Neues vom Server).

Das fertige Profil liegt 10 Minuten je Person im Script-Cache (`pf:…`). Jede schreibende Aktion (alles außer `APP_PROFIL_LESEN`
in App.gs) macht alle Profile ungültig (Zähler `pfgen`). Änderungen direkt im Sheet (Memberlist, Finanzen) zeigt das Profil
spätestens nach 10 Minuten. Finanzen wird je Anfrage nur noch einmal gelesen.

## Update auf 0.9.34 (Wunschliste 18.12. Teil 2) – enthält 0.9.33

1. Im Vereinskonto `App.gs` und `Verein.gs` im Editor komplett ersetzen, speichern (Kassa.gs/Push.gs unverändert).
2. Bereitstellen → Bereitstellungen verwalten → Stift → Version „Neue Version“ → Bereitstellen.
3. Prüfen: die exec-URL meldet `"version":"0.9.34"`. Erst dann den Pull Request mergen.

Neu: Die Vereinsregel „Leistungskader/Walter = Absage nur mit Begründung“ entfällt. Ob eine Absage begründet werden muss,
legt die Haupttrainer:in je Training in den Trainingsregeln fest (`grund` true/false, Pflichtfrage in der Ersteinrichtung).
Bis die Frage beantwortet ist, gilt für das Training keine Begründungspflicht. Mitglieder-, Trikot- und Anwesenheitslisten
liefern zusätzlich `kopf` (Profilbild-Schlüssel + Anzeigename).

## Update auf 0.9.33 (Ladezeit Ansicht Mitglied)

Nur `Verein.gs` und `App.gs` ersetzen, Neue Version bereitstellen, exec meldet 0.9.33. Trainingsregeln werden je Anfrage
nur noch einmal gelesen statt für jede Zeile im Tab Termine (News/Termine in der Ansicht Mitglied brauchten 12–44 s).

## Update auf 0.9.32 (Wunschliste 18.12., Ladezeiten) – enthält 0.9.31

1. Im Vereinskonto `App.gs` und `Verein.gs` im Editor komplett ersetzen, speichern (Kassa.gs/Push.gs unverändert).
2. Bereitstellen → Bereitstellungen verwalten → Stift → Version „Neue Version“ → Bereitstellen.
3. Prüfen: die exec-URL meldet `"version":"0.9.32"`. Erst dann den Pull Request mergen.

Neu im Backend: `uebergabe`/`uebergabeEinloesen` (iPhone: Anmeldung vom Browser in die Startbildschirm-App,
Einmal-Code 7 Tage, Skripteigenschaften `ueb:*`), `terminDurchgefuehrt`, `trikotBezahlt` (Spalte „Trikot bezahlt“
im Tab App-Trikots wird automatisch angehängt), Mixed-Zusatz-Befreiung (Spalte „Geschlecht“ in der Memberlist, falls vorhanden),
schnellerer Zwischenspeicher (gzip, geteilte Termindaten). Langsame Anfragen (≥ 4 s) sieht die App-Betreuung im Menü unter App-Info › Serverdiagnose (seit 0.9.129).

## Update auf 0.9.4 (Kassier-Ansicht, offene Mitgliedsbeiträge)

Enthält auch 0.9.3 (News, Ansichten) – ein Durchgang reicht.

1. Im Skript „USCE App API“ `App.gs` und `Verein.gs` ersetzen und eine **neue Datei `Kassa.gs`** anlegen
   (Dateien → + → Skript, Name `Kassa`) und mit dem Inhalt aus `backend/Kassa.gs` füllen. Speichern.
2. **Dienst einschalten:** links bei **Dienste** auf **+** → **Google Sheets API** → Hinzufügen (Kennung bleibt `Sheets`).
   Nötig für „Buchung erfassen“ und den Buchungs-Export (die App findet so die Buchungstabellen im Tab Finanzen).
3. Einmal **AppTest** ausführen und die neuen Berechtigungen bestätigen (Drive, Mail).
4. Bereitstellen → Bereitstellungen verwalten → Stift → Version **Neue Version** → Bereitstellen. Prüfen: die exec-URL zeigt `0.9.4`.
5. Kassier freischalten (erst nach Rücksprache): im Tab **App-Benutzer** eine Zeile mit Häkchen, Name, E-Mail und Rolle **Kassier**.
   Zum Testen kannst du bei dir selbst `Kassier` an die Rollen anhängen (`Obmann, Trainer, Spieler, Kassier`).
6. Danach den Pull Request mergen.

Was 0.9.4 kann:

| Bereich | Wer | Was |
|---|---|---|
| Kassa → PRAE | Kassier tippt „überwiesen“, Obmann sieht alles | Raster der Saison aus dem Tab Eingang. Freigegebenes Feld antippen = überwiesen (5 s rückgängig), „Alle überweisen“ je Monat, darunter „PDFs ⬇“ (ZIP aller Formulare des Monats). Schreibt wie der Kassier-Knopf aus 0.8: Trainerdatei „Übermittlungen“ Spalte J, Eingang-Status, App-PRAE; Mail + Push an Trainer:in und Obmann. Liste „Zur Überweisung offen“ mit Zahlungs-QR (EPC, aus IBAN/BIC der Stammdaten). |
| Kassa → Budget | Kassier | Tabellen „SOLL/IST je Gruppe“ und „Budget je Monat“ aus der Obmann-Gesamtübersicht, nur lesen. |
| Kassa → Belege | Kassier | Rechnungen aus den Trainerdateien je Person, einzeln oder als ZIP. |
| Kassa → Bankdaten | nur Kassier (seit 0.9.65 nicht mehr Obmann) | Name, Kontoinhaber:in, Bank, IBAN, BIC. Die Trainer:innen tragen sie im Profil ein (Stammdaten der Trainerdatei; ohne Trainerdatei Skripteigenschaft BANK_…). Wird nicht am Gerät gespeichert. |
| Kassa → Buchung | Kassier und Obmann | Einnahme/Ausgabe in die Buchungstabelle der Gruppe im Tab Finanzen (erste leere Zeile, sonst wird die Tabelle verlängert), Notiz „erfasst von …“, Beleg im Vereins-Drive „Kassa Belege/Jahr/Monat“ (verlinkt in der Notiz). Trainergehalt, Mitgliedsbeitrag und Camp sind ausgenommen. |
| Kassa → Export | Kassier | CSV (Excel, „;“) mit PRAE und Buchungen für Monat oder Saison; Beleg-ZIP. |
| Kassa → Camp | Kassier und Obmann | Angemeldete Kinder, Anzahlung/Rest abhaken (Memberlist-Spalten „Camp Anzahlung bezahlt“/„Camp Rest bezahlt“). |
| Obmann → Offene Mitgliedsbeiträge | Obmann | Fällige, nicht abgehakte Posten laut Tarif (2. Semester ab März, Sonderregelung ausgenommen). Erinnerungsmail als Entwurf in der App (Text änderbar, Geschwister mit gleicher Adresse in einer Mail); gesendet wird erst, wenn der Obmann bei der Mail „Senden“ und dann „Wirklich senden?“ drückt. |
| Push | Kassier | „PRAE zur Überweisung“, wenn der Obmann in der App freigibt (Freigaben im Sheet lösen keinen Push aus). |

## Update auf 0.9.3 (News, Vereins-Veranstaltungen, Ansichten)

1. Im Vereinskonto das Skript „USCE App API“ öffnen und **App.gs** und **Verein.gs** durch die Fassung aus dem Repo ersetzen (Push.gs bleibt).
2. **Bereitstellen → Bereitstellungen verwalten → bestehende Bereitstellung → Bearbeiten → Version: Neue Version → Bereitstellen.** Keine neue Bereitstellung anlegen.
3. Prüfen: Die Web-App-Adresse zeigt `"version":"0.9.3"`. Danach den PR mergen.

Neu:
- **Tab „App-News“** in der Obmann-Datei (legt die App beim ersten Speichern selbst an): eine Zeile je Eintrag. Art „Veranstaltung“ = Termin mit Datum/Von/Bis/Ort/Adresse, erscheint bei allen (Spalte „Für“ = alle) bzw. den genannten Kadern in Terminen, Kalender-Abo und News; Mitglieder können zu-/absagen (Tab „App-Zusagen“, Termin-ID `V|<ID>`). Art „Info“ = nur News bis „Anzeigen bis“.
- **News auf der Startseite** (unter der Begrüßung): Veranstaltungen der nächsten 30 Tage, Infos, Hallensperren und Ferien der nächsten 14 Tage. In der Obmann-Ansicht: anlegen, bearbeiten, löschen.
- **Ansichten**: Reihenfolge Mitglied – Trainer:in – Obmann, „Mitglied“ ist die Standardansicht. Die Karte zum Dazunehmen der Mitgliederansicht verschwindet, sobald sie aktiv ist; Trainer:innen ohne Mitgliederansicht werden einmal gefragt (Ja/Nein).

## Update auf 0.9.143 (Mitgliederliste: aktuelles Semester und Spalte „App“)

`App.gs` und `Verein.gs` ersetzen, neue Version bereitstellen, danach den Pull Request mergen. Keine neuen Tabs oder Berechtigungen.

## Update auf 0.9.142 (Haupttrainer:innen ändern eigene Trainings, auch als Serie)

`App.gs` und `Verein.gs` ersetzen, neue Version bereitstellen, danach den Pull Request mergen. Keine neuen Tabs oder Berechtigungen.
Änderungen bei bezahlten Kadern und alle Serien stehen als Zeile „Änderung“ im Tab App-Terminanfragen, bis der Obmann sie bestätigt.

## Update auf 0.9.88 (Camp anlegen und ausschreiben)

1. `App.gs` und `Verein.gs` je in die gleichnamige Datei kopieren, dazu alle Dateien, die der Pull Request sonst nennt. Speichern, neue Version bereitstellen.
2. Es kommen keine neuen Berechtigungen, Tabs oder Trigger dazu.

| Aktion | Wer | Ziel |
|---|---|---|
| Camp speichern | Obmann | Skripteigenschaften `CAMP` und `CAMP_TEXT`. **Es wird nichts gesendet.** |
| Camp ausschreiben | Obmann | Anmeldung offen, **E-Mail** vom Vereinspostfach (Mitglieder der gewählten Kader in BCC, gewählte Trainer:innen getrennt) und Push. Jede Person nur einmal. |
| E-Mails über der Tagesgrenze | AppViertelstunde | warten in `CAMP_POST0` … und gehen von selbst raus; 25 E-Mails am Tag bleiben für Anmeldecodes frei |

## Update auf 0.9.2 (Tarife, Sonderregelung, Camp 2027) – enthält 0.9.1

1. **App.gs** und **Verein.gs** ersetzen, bestehende Bereitstellung → „Neue Version“, prüfen: `"version":"0.9.2"`. Danach mergen.
2. Mitgliederliste (am 15.12. schon erledigt): am Tabellenende Checkbox-Spalten „Saisonkarte Senior Hobby – 120 €“, „Saisonkarte Junior Hobby – 120 €“, „Saisonkarte Mixed – 180 €“, „Zusatzpaket Ligabeitrag – 20 €“. Die App findet sie über den Anfang der Überschrift, die Position ist egal.
3. Camp-QR-Codes: Bilder als `camp/anzahlung.png` und `camp/restbetrag.png` ins Repository legen (Zahlungs-QR aus dem Online-Banking oder ein EPC-QR mit IBAN, Betrag, Verwendungszweck).

Tarifregel: Gehört jemand zu einem Kader mit Semester-Tarif (z. B. 2LLD/3LLD + Mixed), gilt der teuerste Semester-Tarif, sonst die Saisonkarte (nur Mixed → Mixed, Hobby Kraiwiesn → Senior Hobby, Hobby Kids → Junior Hobby). Ligabeitrag für alle in 1LL/2LL Mixed (laut Finanzen). „Sonder regelung“ angehakt = kein Beitrag. Camp: Obmann legt unter Mitglieder → „Camp 2027“ Plätze, Anmeldeschluss und Kurzinfo fest und gibt frei (Skripteigenschaft CAMP, JSON); dann Hinweis auf der Startseite der betroffenen Mitglieder; anmelden dürfen Minis, Kleinfeld, U16*, U18*, U20, 2LLD, 3LLD.

## Update auf 0.9.1 (Speichern-Fehler im Profil, Beitrag auf der Karte, Familie verknüpfen)

1. Im Projekt „USCE App API“ **App.gs** durch `backend/App.gs` und **Verein.gs** durch `backend/Verein.gs` ersetzen. Speichern.
2. Bereitstellen → **Bereitstellungen verwalten** → bestehende Bereitstellung bearbeiten → Version „Neue Version“ → Bereitstellen (nicht „Neue Bereitstellung“).
3. Prüfen: Web-App-Adresse öffnen, dort muss `"version":"0.9.1"` stehen. Danach mergen.

Neu: „Meine Daten ändern“ schreibt nur geänderte Felder, ohne Zahlenformat zu setzen (typisierte Spalten der Tabelle „Mitgliederliste“); klappt ein Feld nicht, nennt die App das Feld statt „Interner Fehler“ (Details im Ausführungsprotokoll). Mitgliedskarte zeigt nur den eigenen Tarif aus Finanzen: Semester → zwei Zeilen mit bezahlt/offen, Saison → eine Zeile (bezahlt, sobald eine der beiden Semester-Spalten abgehakt ist), Zusatz extra. Spalte „Sonder regelung“: steht ein Betrag mit € drin, ersetzt er den Standardbetrag; „befreit/frei/gratis/kein Beitrag“ = 0 €; sonst nur Hinweis. Mitglieder → Mitglied öffnen → „Familie verknüpfen mit Mitglieds-ID“ (Obmann): trägt die andere ID in Spalte J bei allen Zugängen ein, deren eigene Karte eine der beiden ist (beide Richtungen, „Trennen“ entfernt es). „Mitgliederkarten anlegen“ hängt neue Geschwister mit gleicher E-Mail an bestehende Zugänge an.

## Update auf 0.9.0 (Termine wie Klubraum, Spieler-Ansicht, Termine ab 1. September, Mitgliederkarten)

1. Im Projekt „USCE App API“ die Datei **App.gs** komplett durch `backend/App.gs` ersetzen, ebenso **Verein.gs** mit `backend/Verein.gs`. Speichern.
2. Bereitstellen → **Bereitstellungen verwalten** → bestehende Bereitstellung mit dem Stift bearbeiten → Version „Neue Version“ → Bereitstellen. *Nicht* „Neue Bereitstellung“ (die hätte eine neue Adresse).
3. Prüfen: die Web-App-Adresse im Browser öffnen, dort muss `"version":"0.9.0"` stehen.
4. Erst danach mergen.

Neu: Termine als farbige Karten je Kader, Woche als Stundenraster, Monat mit Balken, Detailseite je Termin mit Zu-/Absage. Start → „Spieler-Ansicht einschalten“ (Trainer:in/Obmann, setzt Rolle Spieler in App-Benutzer). Termine → „Alle Termine ab 1. September zeigen“ (Wahl bleibt am Gerät). Mitglieder → „Mitgliederkarten anlegen“ (erst Vorschau, dann anlegen): fehlende Mitglieds-IDs in der Memberlist, je E-Mail-Adresse ein App-Zugang als Spieler:in mit Kader (Geschwister mit gleicher Adresse teilen sich einen Zugang und sehen alle Karten). Es wird nichts gesendet.

## Update auf 0.8.0 – alles in einem Schritt

Eine Reihenfolge für alles, was seit 0.5.0 dazugekommen ist (0.6.0, 0.7.0, 0.8.0, Kalender-Abo, Push):

1. Skriptprojekt „USCE App API“ im Vereinskonto öffnen. `App.gs` komplett durch `backend/App.gs` ersetzen.
   Neue Datei `Push.gs` mit dem Inhalt von `backend/Push.gs` anlegen.
   Neue Datei `Verein.gs` mit dem Inhalt von `backend/Verein.gs` anlegen. Speichern.
2. **AppEinrichten** ausführen. Das legt die Tabs App-Einsätze, App-Zusagen, App-Einladungen und App-PRAE an und ergänzt in App-Benutzer die Spalten „Spielt in“, „Mitglieds-ID“, „Sichtbar für“ und „Unterschrift (Datei-ID)“ sowie die Rolle „Spieler“.
3. Im Tab „App-Benutzer“ bei dir selbst die Rollen auf **Obmann, Trainer, Spieler** stellen.
4. Firebase-Schritte 1, 2 und 4 aus dem Abschnitt „Push-Nachrichten“ erledigen, dabei `FCM_DIENSTKONTO` als Skripteigenschaft setzen.
5. **AppTest** und dann **PushTest** ausführen. Google fragt einmal nach neuen Berechtigungen, alle bestätigen:
   - Gmail: Entwürfe für den E-Mail-Verteiler
   - externe Dienste: Push
   - Drive
   - Gmail-Entwürfe (Zahlungsmail nach dem 4. Probetraining)
   - E-Mails senden (PRAE-Entscheidung an Trainer:in, Formular an den Kassier)
6. **AppTriggerEinrichten** ausführen: täglicher Lauf um 7 Uhr (Probetrainings zählen, Zahlungsmail-Entwurf, Erinnerung nach 7 Tagen).
7. Anmeldeformular `USC_Eugendorf_Nachwuchs_Anmeldung.pdf` muss im Drive des Vereinskontos liegen (sonst erzeugt die App ein schlichtes PDF mit denselben Angaben).
8. Bereitstellen → Bereitstellungen verwalten → Stift → Neue Version → Bereitstellen.
9. Erst danach PR 8 mergen.
10. In der App unter PRAE bzw. Obmann einmal „Meine Unterschrift“ zeichnen.

Optionale Skripteigenschaften:

| Eigenschaft | Wozu |
|---|---|
| `KASSIER_MAIL` | Kassier-Adresse, falls sie im Tab „Trainer“ (Personen-Chip) nicht lesbar ist |

Was 0.9.131 (Saisonplan) zusätzlich liest und schreibt:

| Aktion | Wer | Ziel |
|---|---|---|
| Wochenplan der nächsten Saison ändern | Obmann | Tab App-Saisonplan in der Obmann-Datei. Der Tab Trainings der laufenden Saison bleibt bis zum 1.9. unverändert. |
| Trainer neue Saison, Haken „Plan überarbeitet“ | Obmann | Skripteigenschaft `SAISON_<Startjahr>`; wirkt erst am 1.9. |
| Erinnerung ohne Haken | Viertelstundenlauf | Push an den Obmann am 17.8. und vom 25. bis 31.8. um 9 Uhr |
| Saisonwechsel am 1.9. | einmaliger Auslöser `AppSaisonwechsel` (legt der tägliche Lauf am 31.8. selbst an), sonst der Viertelstundenlauf; setzt nach einem Abbruch fort | Zuerst vollständige Kopie jeder Datei in den Ordner „Sicherung Saison JJJJ-JJ“. Danach werden die bestehenden Dateien umgestellt: Tabs Trainings, Trainer, Finanzen (Buchungen leer), Memberlist (unbezahlt), Jahreskalender, Ferien (nur ergänzt), Trainerdateien. Datei-IDs und Freigaben bleiben. |
| Neue Trainer:in | Saisonwechsel | Kopie einer umgestellten Trainerdatei ohne persönliche Daten, Zeile in Trainer und App-Benutzer. In der neuen Datei einmal „Zugriff erlauben“ bestätigen. |
| August-PRAE nach dem 1.9. | Trainer:in, Obmann, Kassier in der App | Stunden und Sätze aus der Sicherung, Status wie immer in Übermittlungen und Eingang der laufenden Dateien |
| Archiv ab 1. Oktober | täglicher Lauf | Sicherungsordner heißt dann „Archiv Saison JJJJ-JJ“. Abgesetzte verlieren die Trainerrolle, sobald ihre letzte PRAE erledigt ist, und bleiben Mitglied. |

Rolle „Trainer“: Die erste Änderung im Finanz-Reiter (Trainergehalt) oder der Saisonwechsel legt im Tab Finanzen die Zeile unter der letzten Rolle an und erweitert die Satz-Formeln daneben.

Für den Saisonplan müssen `App.gs`, `Verein.gs` und `Kassa.gs` eingespielt sein. Vor dem ersten Wechsel (1.9.2027) einmal mit Kopien der echten Dateien proben.

Was 0.8.0 zusätzlich liest und schreibt:

| Aktion | Wer | Ziel |
|---|---|---|
| QR-Einladung erstellen | Obmann (Trainer:in: nur Schnupper-QR) | Tab App-Einladungen (nur Hash des Codes, 7 Tage gültig, einmal einlösbar) |
| Einladung einlösen | neue Person | Zeile in App-Benutzer mit Rolle Spieler, Push an die einladende Person |
| Kader zuordnen / Probetraining beenden | Einladende:r, Obmann | App-Benutzer „Spielt in“, App-Einladungen |
| Nach 4 Probetrainings (Zusagen) | täglicher Lauf | Gmail-**Entwurf** an die Person mit Beitrag laut Tab Finanzen + Konto aus MB_Einst, Push an Obmann und Einladende:n. **Es wird nichts gesendet.** |
| Profil ändern | Spieler:in | Telefon/Adresse in Memberlist bzw. Einladung, „Sichtbar für“ in App-Benutzer |
| Anmeldung | Spieler:in selbst (seit 0.9.115 erst nach Bestätigung durch den Obmann) oder Obmann (PDF übernehmen) | Neue Zeile in der Memberlist beim gleichen Kader, Mitglieds-ID, PDF privat im Ordner „USC Anmeldungen“ |
| Halle sperren (Kästchen) | Obmann | JK-Daten Spalte D, Kästchen im sichtbaren Jahreskalender-Monat, Termine sofort |
| Training am ersten/letzten Sperrtag freigeben | Obmann | Tab Termine (Status geplant, Grund „Freigegeben trotz Hallensperre“), Push an Haupttrainer:in |
| Unterschrift | Trainer:in, Obmann | PNG im Ordner „App Unterschriften“, Datei-ID in App-Benutzer Spalte L |
| PRAE übermitteln | Trainer:in | zusätzlich PDF mit Unterschrift unter PRAE/JJJJ/MM Monat, Zeile in App-PRAE |
| PRAE freigeben / zurückweisen | Obmann | Übermittlungen der Trainerdatei + Eingang wie bisher. Bei Freigabe: PDF mit beiden Unterschriften, Mail an den Kassier mit „erledigt“-Link |
| Kassier „erledigt“ | Kassier (Link) | Übermittlungen „Überwiesen am“, Eingang „überwiesen“, Push + Mail an Obmann und Trainer:in |

Was 0.7.0 liest und schreibt:


| Aktion | Wer | Ziel |
|---|---|---|
| Hallensperre eintragen / Zeit begrenzen / entfernen | Obmann | Tab Sperren (gleiche Spalten wie bisher). Trainings in dieser Halle und Zeit werden im Tab Termine sofort auf „entfällt“ bzw. wieder „geplant“ gesetzt. Zeilen mit „geändert von“ bleiben unberührt, wie bei TermineErzeugen. |
| Sperre abhaken (geprüft) | Obmann | Spalte Quelle bekommt vorne „✓ geprüft (Name) ·“. Es gibt keine neue Spalte, damit TermineEinrichten nichts löscht. |
| Turnier bestätigen | Haupttrainer:in des Kaders | Turniere kommen aus dem Jahreskalender (JK-Daten). Personal Calender, Spalte C der eigenen Datei und der bis zu 2 Assistenzen (nur wenn die Zelle leer ist). Wird ein Haken entfernt, verschwindet auch der Eintrag. Zusätzlich eine Zeile in App-Einsätze (ID `T|Datum|Kader`). |
| Turniertag als Sondertag | – | gesperrt: Turniertage pflegt nur der Obmann im Jahreskalender |
| Mitglieder / Kader | Obmann: alle Felder; Trainer:in: nur eigene Kader, nur Name, Jahrgang, Geburtsdatum, Telefon | Memberlist (nur lesen). Wird am Gerät nicht gespeichert. |
| Beitrag bezahlt | Obmann | Memberlist, Spalten „1. · Sep–Feb“ und „2. · Mär–Aug“ |
| E-Mail-Verteiler | Obmann | Entwurf im Vereins-Gmail: An = Vereinsadresse, aktive Mitglieder in BCC, höchstens 49 je Entwurf. **Es wird nichts gesendet.** |
