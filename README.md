# USCE Vereinsapp

Eigene, kostenlose Vereinsapp des USC Eugendorf Volleyball als Progressive Web App (PWA).
Die Oberfläche liegt hier und wird über GitHub Pages ausgeliefert; Daten und Login kommen
über eine Apps-Script-Web-App im Vereinskonto aus Google Sheets (Quelltext in `backend/`).

**Adresse (nach Aktivierung von Pages):** https://uscevolleyball.github.io/usce-app/

## Aufbau

| Datei | Zweck |
|---|---|
| `index.html`, `style.css`, `app.js` | Oberfläche im Vereinsdesign: Anmeldung per Einmalcode, Navigation je Rolle |
| `config.js` | Adresse der Schnittstelle (`apiUrl`) |
| `kassier.html`, `kassier.js` | Seite hinter dem Link in der Kassier-Mail: Überweisung bestätigen |
| `backend/App.gs` | Apps-Script-Schnittstelle, Einrichtung siehe `backend/EINRICHTUNG.md` |
| `manifest.webmanifest` | macht die Seite am Handy installierbar |
| `sw.js` | Service Worker: Offline-Start, Cache |
| `icons/` | App-Symbole aus dem Standard-Emblem (Vorlage `quelle-standard.png`, kommt per `EmblemIconQuelleHochladen` aus dem Obmann-Skript) |
| `emblem/aktuell.png` | **stabile Bildadresse** für das aktuelle Saisonemblem |
| `.nojekyll` | GitHub Pages liefert die Dateien unverändert aus |

## Stabile Emblem-Adresse

    https://uscevolleyball.github.io/usce-app/emblem/aktuell.png

Diese Adresse bleibt immer gleich; nur der Inhalt der Datei wird beim Emblemwechsel ersetzt.
Gedacht für die Gmail-Signatur im Vereinskonto und für die App selbst.
Aktuell liegt dort noch ein Platzhalter. Das echte Emblem schreibt später das Obmann-Skript
(`EmblemAktualisieren`) hierher.

## GitHub Pages einschalten (einmalig, im Vereinskonto)

Nur der Besitzer des Repos (Konto `uscevolleyball`) darf das einstellen.

1. Auf github.com mit dem Vereinskonto anmelden.
2. https://github.com/uscevolleyball/usce-app/settings/pages öffnen.
3. Unter **Build and deployment** → **Source**: „Deploy from a branch“.
4. **Branch**: `main`, Ordner `/ (root)` → **Save**.
5. Nach 1–2 Minuten ist die Seite unter der Adresse oben erreichbar.

## Änderungen

Bei jeder Änderung an App-Dateien in `sw.js` die Zahl in `CACHE_NAME` erhöhen,
sonst sehen installierte Geräte noch die alte Version.
