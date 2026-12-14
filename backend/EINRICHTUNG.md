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
