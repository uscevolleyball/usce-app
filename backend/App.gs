/**
 * USCE Vereinsapp – Schnittstelle (Apps-Script-Web-App im Vereinskonto)
 *
 * Eigenständiges Skriptprojekt "USCE App API" im Konto usce.volleyball@gmail.com.
 * Bereitstellen als Web-App: Ausführen als "Ich", Zugriff "Jeder".
 * Die App (GitHub Pages) schickt POST-Anfragen mit JSON im Text (Content-Type text/plain,
 * damit der Browser keine CORS-Vorabanfrage stellt).
 *
 * Phase A: Login per Einmalcode, Sitzungen, Benutzerprofil mit Rollen.
 * Phase B: lesend – Termine/Sperren/Ferien, Stunden und PRAE (Trainerdatei), Obmann-Übersicht.
 * Phase C: Trainer schreibend – Sondertage, eigenes Training absagen, PRAE übermitteln, Belege hochladen.
 * 0.8.0: QR-Einladung + Probetrainings, Mitgliedskarte/Selbsteintrag, Anmeldung, Jahreskalender-Hallensperren,
 *        Unterschrift + PRAE-PDF, Phase D (Freigabe/Zurückweisen), Kassier „erledigt“ – Code in Verein.gs.
 * 0.7.0: Hallensperren (Obmann), Turniertage bestätigen, Mitglieder/Kader, E-Mail-Verteiler-Entwürfe.
 * 0.9.8: Abmeldepflicht mit Begründung (Leistungskader, U18 T1, U20, 2LLD), Turnier-Zusagen, Anwesenheit, Buffeteinteilung – Code in Verein.gs.
 * 0.6.0: Vertretung, Assistenz (Stunden in deren Trainerdatei), Spieler:innen mit Zu-/Absage (Tabs App-Einsätze, App-Zusagen).
 * Daten liegen in der Obmann-Datei: Tabs "App-Benutzer" (sichtbar) und "App-Sitzungen" (ausgeblendet).
 * Geschrieben wird nur in die eigene Trainerdatei und in Spalten Status/Grund/geändert von/am im Tab Termine.
 *
 * Einmalig im Editor ausführen: AppEinrichten (legt Tabs an, trägt Pilot-Benutzer ein).
 * Prüfen ohne Mailversand: AppTest.
 */

var APP = {
  VERSION: '0.9.148',
  OBMANN_ID: '19Y8WkWG_3q2gkTK2r_5xdyY40YGnw3jGu3Sb8MopUdc',
  TAB_BENUTZER: 'App-Benutzer',
  TAB_SITZUNGEN: 'App-Sitzungen',
  TAB_TRAINER: 'Trainer',
  R0: 3,                       // Daten ab Zeile 3 (Zeile 1 Titel, Zeile 2 Kopf)
  CODE_MINUTEN: 10,
  CODE_VERSUCHE: 5,
  CODES_PRO_STUNDE: 5,
  CODES_PRO_6H: 10,            // je Adresse (0.9.129)
  CODES_GESAMT_STUNDE: 40,     // alle Adressen zusammen: schützt die Tagesgrenze der Mails (0.9.129)
  SITZUNG_TAGE: 180,
  ABSENDER: 'USC Eugendorf Volleyball',
  APP_URL: 'https://uscevolleyball.github.io/usce-app/',
  PILOT: [                     // Namensteil im Tab "Trainer" → Rollen
    { name: 'Ibertsberger', rollen: 'Obmann, Trainer' },
    { name: 'Bammer', rollen: 'Obmann, Trainer' }
  ],
  FARBE: { schwarz: '#000000', gold: '#D5AE49', gruen: '#2E7D32' }
};

var APP_KOPF_BENUTZER = ['Aktiv', 'Name', 'E-Mail', 'Rollen', 'Trainerdatei-ID', 'Kader', 'Notiz', 'Co-Trainings', 'Spielt in',
  'Mitglieds-ID', 'Sichtbar für', 'Unterschrift (Datei-ID)'];
var APP_ROLLEN = ['obmann', 'trainer', 'spieler', 'kassier', 'admin', 'gast', 'vorstand', 'buffet'];   // buffet = Buffeteinteilung Heimspiele (0.9.8)
   // vorstand = Obmann-Ansicht nur lesen (0.9.6)
   // gast = Schnupperer (0.9.5)   // admin = App-Betreuung: hat jede Rolle, bekommt aber keine Rollen-Benachrichtigungen
var APP_SICHTBAR_VORSTAND = 'Trainer:innen + Obmann';   // Mitgliedskarte: wer mich sieht (Spalte K)
var APP_SICHTBAR_ALLE = 'alle Mitglieder';
var APP_KOPF_SITZUNGEN = ['Token-Hash', 'E-Mail', 'Erstellt', 'Läuft ab', 'Zuletzt aktiv', 'Gerät'];

// ───────────────────────────── Einstieg ─────────────────────────────

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.ics) return appIcsAntwort_(String(p.ics), p);
  if (p.kassier) return appKassierUmzug_(String(p.kassier));   // Verein.gs
  return appJson_({ ok: true, dienst: 'USCE App API', version: APP.VERSION });
}

/** 0.9.129: letzter Serverfehler und langsamste Anfragen (früher exec?fehler=1 und ?langsam=1), nur für die App-Betreuung (Menü › App-Info). */
function appDiagnose_(b) {
  if (b.rollen.indexOf('admin') < 0) return appFehler_('ROLLE', 'Nur für die App-Betreuung.');
  var lesen = function (k, leer) { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(k) || leer); } catch (x) { return JSON.parse(leer); } };
  var lf = lesen('LETZTER_FEHLER', '{}');
  return { ok: true, version: APP.VERSION, langsam: lesen('LANGSAM', '[]'), fehlerLetzter: { am: lf.am || '', aktion: lf.aktion || '', ansicht: lf.ansicht || '', text: lf.text || '',
    zeilen: (String(lf.stack || '').match(/[A-Za-z]+(?:\.gs)?:\d+/g) || []).slice(0, 12) } };
}

/**
 * 0.9.129: Text aus der App bleibt im Sheet Text. Beginnt er mit =, + oder -, kommt dafür ein gleich aussehendes Zeichen (kein Apostroph, das geht
 * beim Lesen verloren). Zahlen und Telefonnummern bleiben, wie sie sind.
 */
function appOhneFormel_(x) {
  if (typeof x !== 'string') return x;
  var m = /^([\s\u0000-\u001f\u200b-\u200f\u2060\ufeff'’]*)([=+\-])/.exec(x);
  if (!m) return x;
  if (m[2] !== '=') {
    if (/^\s*'?[+\-][\d\s()\/.,\-]*$/.test(x)) return x;                       // Zahl oder Telefonnummer
    if (x.length > 2000 && /^[A-Za-z0-9+\/]+=*$/.test(x)) return x;             // Datei (base64)
  }
  return m[1].replace(/'/g, '’') + { '=': '＝', '+': '＋', '-': '–' }[m[2]] + x.slice(m[0].length);
}
/** Alle Texte einer Anfrage entschärfen, auch in Listen und Unterobjekten. */
function appAnfrageSauber_(x, tiefe) {
  tiefe = tiefe || 0;
  if (typeof x === 'string') return appOhneFormel_(x);
  if (!x || typeof x !== 'object') return x;
  if (tiefe > 12) return null;
  if (Array.isArray(x)) return x.map(function (y) { return appAnfrageSauber_(y, tiefe + 1); });
  var aus = {};
  Object.keys(x).forEach(function (k) { aus[k] = appAnfrageSauber_(x[k], tiefe + 1); });
  return aus;
}

function doPost(e) {
  var anfrage;
  try {
    anfrage = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!anfrage || typeof anfrage !== 'object' || Array.isArray(anfrage)) anfrage = {};   // 0.9.129
  } catch (err) {
    return appJson_(appFehler_('ANFRAGE', 'Ungültige Anfrage.'));
  }
  var t0 = Date.now();
  try {
    var erg = appVerarbeiten_(anfrage), ms = Date.now() - t0;
    if (erg && typeof erg === 'object' && !Array.isArray(erg)) erg.ms = ms;   // 0.9.32: Serverzeit mitschicken (Ladezeiten messen)
    appLangsamMerken_(anfrage.aktion, anfrage.ansicht, ms);
    return appJson_(erg);
  } catch (err) {
    console.error('Fehler bei ' + anfrage.aktion + ': ' + (err && err.stack || err));
    // 0.9.27: Ursache merken, weil Web-App-Protokolle anonymer Aufrufe fehlen. 0.9.129: Text und Zeile sieht nur die App-Betreuung (appDiagnose_)
    var kurz = String(err && err.message || err).slice(0, 160);
    try { PropertiesService.getScriptProperties().setProperty('LETZTER_FEHLER', JSON.stringify({ am: new Date().toISOString(), aktion: anfrage.aktion, ansicht: anfrage.ansicht || '', text: kurz, stack: String(err && err.stack || '').slice(0, 1500) })); } catch (x) { /* egal */ }
    return appJson_(appFehler_('SERVER', 'Interner Fehler (' + String(anfrage && anfrage.aktion || '').slice(0, 40) + ', ' + Utilities.formatDate(new Date(), 'Europe/Vienna', 'dd.MM. HH:mm') + '). Bitte Screenshot an Basti.'));
  }
}

/** Verteilt eine Anfrage auf die Aktion. Getrennt von doPost, damit es ohne Web-App testbar ist. */
// Schnupperer (nur Rolle „gast“) dürfen nur diese Aktionen – alles andere ist für sie gesperrt.
var APP_GAST_AKTIONEN = ['ich', 'abmelden', 'gast', 'zusage', 'anmeldeVorlage', 'anmeldungAnlegen', 'pushAnmelden', 'pushAbmelden', 'pushTest', 'feedback'];
// 0.9.49: Fans (Fan-QR eines Mitglieds, Verein.gs) – ausschließlich diese Aktionen, alles nur auf Team-Ebene
var APP_FAN_AKTIONEN = ['ich', 'abmelden', 'uebergabe', 'fan', 'fanKader', 'fanFolgen', 'fanEntfolgen', 'fanAustreten', 'kalenderAbo', 'instagram', 'instaBild', 'profilBild'];   // 0.9.50: profilBild = nur das eigene Foto
// 0.9.63: Ansicht „Fan“ der App-Betreuung – diese Aktionen laufen dort über den eigenen, verknüpften Fan-Zugang
var APP_FAN_SELBST = ['fan', 'fanKader', 'fanFolgen', 'fanEntfolgen', 'kalenderAbo'];
var APP_AKTION = '';
// 0.9.6: Rolle „Vorstand“ (z. B. Rechte Hand) sieht die Obmann-Ansicht, darf dort aber nichts ändern.
// Nur diese lesenden Aktionen laufen für sie mit Obmann-Rechten – und nur, wenn die App in der Ansicht Obmann fragt.
var APP_VORSTAND_LESEN = ['spieltage', 'events', 'terminExtras', 'obmann', 'praeFreigaben', 'praePdf', 'antraege', 'beitraegeOffen', 'sperren', 'jkHallen', 'ferienplan', 'saisonplan', 'mitglieder', 'probeListe', 'trainergehalt', 'finanzen', 'kassaCamp', 'campPlan', 'buffet', 'anwesenheit', 'zahlungAbgleich', 'zugaengePruefen', 'trikot', 'trikotBild', 'fanListe', 'instagram'];
var APP_ANSICHT = '';
var APP_FUER = '';   // 0.9.8: Mitglieds-ID des Kindes, für das ein Eltern-Zugang gerade handelt (Ansicht Mitglied)

// 0.9.36: Aktionen, die kein Profil verändern – alle anderen machen den Profil-Cache (Verein.gs appMeinProfil_) ungültig
var APP_PROFIL_LESEN = ['ich', 'diagnose', 'ueberallAbmelden', 'kassierInfo', 'uebergabe', 'termine', 'prae', 'obmann', 'eingaben', 'sperren', 'mitglieder', 'verteiler', 'kalenderAbo', 'pushAnmelden', 'pushAbmelden',
  'pushTest', 'zustaendig', 'probeListe', 'profil', 'team', 'anmeldeVorlage', 'anmeldungPdf', 'jkHallen', 'ferienplan', 'saisonplan', 'saisonBlock', 'saisonTrainer', 'saisonFertig', 'ferienSpeichern', 'ferienSerie', 'ferienLoeschen', 'mixedSpeichern', 'mixedLoeschen', 'reiheAnlegen', 'reiheLoeschen', 'terminAnfrage', 'teameventSpeichern', 'teameventLoeschen', 'unterschrift', 'bankdaten', 'bankdatenSpeichern', 'praeFreigaben', 'praePdf', 'campHinweis', 'campPlan', 'news', 'kassa', 'kassaPdfs',
  'kassaBelege', 'kassaBeleg', 'kassaBank', 'kassaGruppen', 'antraege', 'kassaExport', 'kassaCamp', 'finanzen', 'trainergehalt', 'beitraegeOffen', 'beitraegeVorschau', 'beitragReminder',
  'anwesenheit', 'buffet', 'zugaengePruefen', 'bilder', 'person', 'spieltage', 'events', 'terminExtras', 'chatSenden', 'chatLoeschen', 'fahrtSpeichern',
  'fahrtMitfahren', 'fahrtLoeschen', 'trainingsRegeln', 'zusageStandard', 'trikot', 'trikotBild', 'status', 'codeAnfordern', 'newsSpeichern', 'newsLoeschen', 'buffetSpeichern',
  'buffetLoeschen', 'praeVorschau', 'belegHochladen', 'einladungPruefen', 'familiePruefen', 'familieAntwort', 'schnupperPruefen', 'livestream', 'zusage', 'zusageSetzen', 'feedback',
  'fan', 'fanKader', 'fanFolgen', 'fanEntfolgen', 'fanAustreten', 'fanQr', 'fanListe', 'fanStatus', 'fanPruefen', 'fanEinloesen', 'instagram', 'instaBild',
  'terminErsatz', 'ersatzEntfernen', 'vertretungSuchen', 'vertretungZusagen', 'sperrMelden', 'zweitTrainer', 'assistenz', 'kassaBuchung', 'kassaBuchungAendern', 'kassaBuchungLoeschen', 'antragStellen', 'antragEntscheiden', 'wunschliste', 'wunschSetzen', 'shopFreigabe'];   // 0.9.55: Einsätze und Finanzen stehen in keinem Profil. zusage: nur die Probetrainings-Zahl von Schnupperern kann bis zu 10 min nachhinken
function appProfilCacheVerwerfen_() {
  try { CacheService.getScriptCache().put('pfgen', Date.now() + '-' + Math.random().toString(36).slice(2, 8), 21600); } catch (x) { /* Cache nicht erreichbar */ }
}

// 0.9.62 (Basti 23.12., Ladezeiten): Diese Aktionen lesen nur und dürfen dafür die gemeinsamen Grunddaten aus dem Cache nehmen (appVorrat_).
// Alles andere liest immer frisch aus dem Sheet, damit nie anhand veralteter Zeilennummern geschrieben wird.
// Neue lesende Aktion → hier eintragen (sonst ist sie nur langsamer, nie falsch).
var APP_VORRAT_LESEN = ['termine', 'news', 'campHinweis', 'spieltage', 'events', 'prae', 'unterschrift', 'eingaben', 'mitglieder', 'probeListe', 'praeFreigaben', 'obmann',
  'antraege', 'beitraegeOffen', 'jkHallen', 'ferienplan', 'sperren', 'trainergehalt', 'anwesenheit', 'buffet', 'profil', 'team', 'trikot', 'finanzen', 'kassa', 'kassaBelege',
  'kassaCamp', 'campPlan', 'kassaBank', 'kassaGruppen', 'fan', 'fanListe', 'instagram', 'instaBild', 'bilder', 'trikotBild', 'person', 'terminExtras', 'trainingsRegeln', 'verteiler', 'gast', 'wunschliste'];
// Lesen immer frisch („ich“ prüft beim Start, ob der Zugang noch gilt) oder schreiben nichts, was in den Grunddaten steht.
var APP_VORRAT_EGAL = ['saisonplan', 'saisonBlock', 'saisonTrainer', 'saisonFertig', 'ich', 'diagnose', 'ueberallAbmelden', 'kassierInfo', 'status', 'uebergabe', 'uebergabeEinloesen', 'codeAnfordern', 'codePruefen', 'abmelden', 'kalenderAbo', 'pushTest', 'feedback', 'neuLesen', 'social', 'bankdaten', 'bankdatenSpeichern',
  'anmeldeVorlage', 'anmeldungPdf', 'einladungPruefen', 'familiePruefen', 'familieAntwort', 'schnupperPruefen', 'fanPruefen', 'fanQr', 'fanStatus', 'fanEinloesen', 'fanKader', 'fanFolgen', 'fanEntfolgen', 'fanAustreten', 'praePdf', 'verteilerEntwurf',
  'kassaPdfs', 'kassaBeleg', 'kassaExport', 'kassaBuchung', 'kassaBuchungAendern', 'kassaBuchungLoeschen', 'antragStellen', 'antragEntscheiden',
  'beitraegeVorschau', 'beitragReminder', 'zugaengePruefen', 'livestream', 'wunschSetzen', 'shopFreigabe', 'shopEntscheiden'];

function appVerarbeiten_(a) {
  a = appAnfrageSauber_(a && typeof a === 'object' && !Array.isArray(a) ? a : {});   // 0.9.129
  APP_AKTION = String(a.aktion || '');
  APP_MEMO = {};   // 0.9.32: Grunddaten je Anfrage frisch aus dem Cache
  APP_ANSICHT = String(a.ansicht || '');
  APP_FUER = String(a.fuer || '').trim().toUpperCase();
  if (APP_PROFIL_LESEN.indexOf(APP_AKTION) < 0) appProfilCacheVerwerfen_();   // 0.9.36: alles außer reinem Lesen kann ein Profil ändern
  try { return appAusfuehren_(a); }
  finally { appNachAktion_(); APP_AKTION = ''; APP_MEMO = {}; }
}

/** 0.9.62: Nach jeder schreibenden Aktion erst alles ins Sheet schreiben, dann die betroffenen Grunddaten verwerfen – auch wenn sie abgebrochen ist. */
function appNachAktion_() {
  if (appVorratAn_() || APP_VORRAT_EGAL.indexOf(APP_AKTION) >= 0) return;
  try {
    if (!APP_BASIS_NUR[APP_AKTION] && APP_BASIS_UNBERUEHRT.indexOf(APP_AKTION) >= 0) return;
    try { SpreadsheetApp.flush(); } catch (x) { console.error('flush: ' + (x && x.message || x)); }
    appZaehlerNeu_(['gen'].concat(APP_BASIS_NUR[APP_AKTION] ? APP_BASIS_NUR[APP_AKTION].map(function (n) { return 'bgen:' + n; }) : ['bgen']));
    if (APP_PROFIL_LESEN.indexOf(APP_AKTION) < 0) appProfilCacheVerwerfen_();
    APP_MEMO = {};
  } catch (x) { console.error('Nach Aktion: ' + (x && x.message || x)); }
}

/** Cache-Zähler hochsetzen: alles, was unter dem alten Stand gespeichert ist, gilt nicht mehr. */
function appZaehlerNeu_(namen) {
  var c = CacheService.getScriptCache();
  namen.forEach(function (k) { c.put(k, Date.now() + '-' + Math.random().toString(36).slice(2, 8), 21600); });   // eindeutig, auch bei zwei Änderungen in derselben Millisekunde
}

/** 0.9.62: Menü „Daten neu laden“ (Obmann) – direkt im Sheet Geändertes sofort zeigen statt nach spätestens etwa 10 Minuten. */
function appNeuLesen_(b) {
  if (!appHatRolle_(b, 'obmann') && b.rollen.indexOf('vorstand') < 0) return appFehler_('ROLLE', 'Nur für Obmann / Vorstand.');
  try { appFerienKaderAbgleich_(); } catch (x) { console.error('Ferien-Kader: ' + (x && x.message || x)); }   // 0.9.69
  try { appMixedVerknuepfen_(); } catch (x) { console.error('Mixed verknüpfen: ' + (x && x.message || x)); }   // 0.9.111
  CacheService.getScriptCache().removeAll(['obm', 'praefrei', 'kassa', 'kassabelege', 'insta:liste', 'pr:' + appHash_(b.email), 'prb:' + appHash_(b.email)]);
  appZaehlerNeu_(['gen', 'bgen', 'pfgen']);
  return { ok: true };
}

function appAusfuehren_(a) {
  switch (a.aktion) {
    case 'codeAnfordern': return appCodeAnfordern_(a.email);
    case 'codePruefen':   return appCodePruefen_(a.email, a.code, a.geraet);
    case 'ich':           return appMitSitzung_(a.token, function (b) {
      APP_MEMO['#lesen'] = true;   // 0.9.105: Der Zugang ist hier schon frisch geprüft, der Rest (Memberlist …) darf aus den Grunddaten kommen
      return { ok: true, benutzer: appProfil_(b) };
    });
    case 'abmelden':      return appAbmelden_(a.token);
    case 'ueberallAbmelden': return appMitSitzung_(a.token, function (b) { return appUeberallAbmelden_(b); });   // 0.9.129
    case 'diagnose':      return appMitSitzung_(a.token, function (b) { return appDiagnose_(b); });   // 0.9.129
    case 'kassierInfo':   return appKassierInfo_(a.link);   // 0.9.129: Seite kassier.html, Zugang nur über den geheimen Link aus der Mail
    case 'kassierErledigt': return appKassierErledigt_(a.link);
    case 'uebergabe':     return appMitSitzung_(a.token, function (b) { return appUebergabeErstellen_(b); });   // 0.9.32
    case 'uebergabeEinloesen': return appUebergabeEinloesen_(a.code, a.geraet);   // 0.9.32
    case 'termine':       return appMitSitzung_(a.token, function (b) { return appTermine_(b, a); });
    case 'prae':          return appMitSitzung_(a.token, function (b) { return appPrae_(b); });
    case 'obmann':        return appMitSitzung_(a.token, function (b) { return appObmann_(b); });
    case 'einstellungen': return appMitSitzung_(a.token, function (b) { return appEinstellungen_(b, a); });
    case 'eingaben':      return appMitSitzung_(a.token, function (b) { return appEingaben_(b); });
    case 'sondertag':     return appMitSitzung_(a.token, function (b) { return appSondertag_(b, a); });
    case 'sondertagEntfernen': return appMitSitzung_(a.token, function (b) { return appSondertagEntfernen_(b, a); });
    case 'terminAbsagen': return appMitSitzung_(a.token, function (b) { return appTerminAbsagen_(b, a); });
    case 'terminZuruecknehmen': return appMitSitzung_(a.token, function (b) { return appTerminZuruecknehmen_(b, a); });
    case 'praeVorschau':  return appMitSitzung_(a.token, function (b) { return appPraeVorschau_(b, a); });
    case 'praeUebermitteln': return appMitSitzung_(a.token, function (b) { return appPraeUebermitteln_(b, a); });
    case 'trotzdem':      return appMitSitzung_(a.token, function (b) { return appTrotzdem_(b, a); });
    case 'terminErsatz':  return appMitSitzung_(a.token, function (b) { return appTerminErsatz_(b, a); });
    case 'terminBearbeiten': return appMitSitzung_(a.token, function (b) { return appAnfrageMelden_(b, appTerminBearbeiten_(b, a)); });
    case 'terminDurchgefuehrt': return appMitSitzung_(a.token, function (b) { return appTerminDurchgefuehrt_(b, a); });   // 0.9.32
    case 'ersatzEntfernen': return appMitSitzung_(a.token, function (b) { return appErsatzEntfernen_(b, a); });
    case 'vertretungSuchen': return appMitSitzung_(a.token, function (b) { return appVertretungSuchen_(b, a); });   // 0.9.84
    case 'vertretungZusagen': return appMitSitzung_(a.token, function (b) { return appVertretungZusagen_(b, a); });
    case 'sperrMelden':   return appMitSitzung_(a.token, function (b) { return appSperrMelden_(b, a); });
    case 'zweitTrainer':  return appMitSitzung_(a.token, function (b) { return appZweitTrainer_(b, a); });
    case 'assistenz':     return appMitSitzung_(a.token, function (b) { return appAssistenz_(b, a); });
    case 'zusageSetzen':  return appMitSitzung_(a.token, function (b) { return appZusageSetzen_(b, a); });   // 0.9.47
    case 'social':        return appMitSitzung_(a.token, function (b) { return appSocialSetzen_(b, a); });   // 0.9.47
    case 'zusage':        return appMitSitzung_(a.token, function (b) { return appZusage_(b, a); });
    case 'sperren':       return appMitSitzung_(a.token, function (b) { return appSperrenListe_(b); });
    case 'sperreSpeichern': return appMitSitzung_(a.token, function (b) { return appSperreSpeichern_(b, a); });
    case 'sperreLoeschen': return appMitSitzung_(a.token, function (b) { return appSperreLoeschen_(b, a); });
    case 'sperrePruefen': return appMitSitzung_(a.token, function (b) { return appSperrePruefen_(b, a); });
    case 'turnierAbsolviert': return appMitSitzung_(a.token, function (b) { return appTurnierAbsolviert_(b, a); });
    case 'mitglieder':    return appMitSitzung_(a.token, function (b) { return appMitglieder_(b, a); });
    case 'mitgliedBezahlt': return appMitSitzung_(a.token, function (b) { return appMitgliedBezahlt_(b, a); });
    case 'beitrittSetzen': return appMitSitzung_(a.token, function (b) { return appBeitrittSetzen_(b, a); });   // 0.9.118
    case 'kaderSetzen':   return appMitSitzung_(a.token, function (b) { return appKaderSetzen_(b, a); });   // 0.9.114
    case 'mitgliedSpeichern': return appMitSitzung_(a.token, function (b) { return appMitgliedSpeichern_(b, a); });
    case 'verteiler':     return appMitSitzung_(a.token, function (b) { return appVerteiler_(b); });
    case 'verteilerEntwurf': return appMitSitzung_(a.token, function (b) { return appVerteilerEntwurf_(b, a); });
    case 'belegHochladen': return appMitSitzung_(a.token, function (b) { return appBelegHochladen_(b, a); });
    case 'kalenderAbo':   return appMitSitzung_(a.token, function (b) { return appKalenderAbo_(b, !!a.neu); });
    case 'pushAnmelden':  return appMitSitzung_(a.token, function (b) { return appPushAnmelden_(b, a); });
    case 'pushAbmelden':  return appMitSitzung_(a.token, function (b) { return appPushAbmelden_(b, a); });
    case 'pushTest':      return appMitSitzung_(a.token, function (b) { return appPushTest_(b); });
    case 'zustaendig':    return appMitSitzung_(a.token, function (b) { return appZustaendigkeit_(b, a); });   // 0.9.119
    // 0.8.0 (Verein.gs)
    case 'einladungErstellen': return appMitSitzung_(a.token, function (b) { return appEinladungErstellen_(b, a); });
    case 'einladungPruefen': return appEinladungPruefen_(a);
    case 'einladungEinloesen': return appEinladungEinloesen_(a);
    case 'familiePruefen': return appFamiliePruefen_(a.link);   // 0.9.130: Link aus der Mail an die Person, der die E-Mail-Adresse gehört
    case 'familieAntwort': return appFamilieAntwort_(a.link, a.ja === true);
    case 'schnupperPruefen': return appSchnupperPruefen_(a);
    case 'schnupperEinloesen': return appSchnupperEinloesen_(a);
    // 0.9.49: Fan-Zugang und Instagram (Verein.gs)
    case 'fanQr':         return appMitSitzung_(a.token, function (b) { return appFanQr_(b); });
    case 'fanListe':      return appMitSitzung_(a.token, function (b) { return appFanListe_(b, a); });
    case 'fanStatus':     return appMitSitzung_(a.token, function (b) { return appFanStatus_(b, a); });
    case 'fanPruefen':    return appFanPruefen_(a);
    case 'fanEinloesen':  return appFanEinloesen_(a);
    case 'fan':           return appMitSitzung_(a.token, function (b) { return appFan_(b); });
    case 'fanKader':      return appMitSitzung_(a.token, function (b) { return appFanKader_(b, a); });
    case 'fanFolgen':     return appMitSitzung_(a.token, function (b) { return appFanFolgen_(b, a); });   // 0.9.63
    case 'fanEntfolgen':  return appMitSitzung_(a.token, function (b) { return appFanEntfolgen_(b, a); });
    case 'fanAustreten':  return appMitSitzung_(a.token, function (b) { return appFanAustreten_(b); });
    case 'instagram':     return appMitSitzung_(a.token, function (b) { return appInstagram_(b, a); });
    case 'instaBild':     return appMitSitzung_(a.token, function (b) { return appInstaBild_(b, a); });
    case 'gast':          return appMitSitzung_(a.token, function (b) { return appGast_(b); });
    case 'probeListe':    return appMitSitzung_(a.token, function (b) { return appProbeListe_(b); });
    case 'probeKader':    return appMitSitzung_(a.token, function (b) { return appProbeKader_(b, a); });
    case 'probeBeenden':  return appMitSitzung_(a.token, function (b) { return appProbeBeenden_(b, a); });
    case 'profil':        return appMitSitzung_(a.token, function (b) { return appMeinProfil_(b); });
    case 'profilSpeichern': return appMitSitzung_(a.token, function (b) { return appProfilSpeichern_(b, a); });
    case 'team':          return appMitSitzung_(a.token, function (b) { return appTeam_(b); });
    case 'anmeldeVorlage': return appMitSitzung_(a.token, function (b) { return appAnmeldeVorlage_(b); });
    case 'anmeldungEntscheiden': return appMitSitzung_(a.token, function (b) { return appAnmeldungEntscheiden_(b, a); });   // 0.9.115
    case 'anmeldungPdf':  return appMitSitzung_(a.token, function (b) { return appAnmeldungPdf_(b, a); });
    case 'anmeldungAnlegen': return appMitSitzung_(a.token, function (b) { return appAnmeldungAnlegen_(b, a); });
    case 'jkHallen':      return appMitSitzung_(a.token, function (b) { return appJkHallen_(b, a); });
    case 'jkHalleSetzen': return appMitSitzung_(a.token, function (b) { return appJkHalleSetzen_(b, a); });
    case 'ferienplan':    return appMitSitzung_(a.token, function (b) { return appFerienplan_(b); });   // 0.9.59
    case 'saisonplan':    return appMitSitzung_(a.token, function (b) { return appSaisonplan_(b); });   // 0.9.131
    case 'saisonBlock':   return appMitSitzung_(a.token, function (b) { return appSaisonBlock_(b, a); });
    case 'saisonTrainer': return appMitSitzung_(a.token, function (b) { return appSaisonTrainerSpeichern_(b, a); });
    case 'saisonFertig': return appMitSitzung_(a.token, function (b) { return appSaisonFertig_(b, a); });
    case 'ferienSpeichern': return appMitSitzung_(a.token, function (b) { return appFerienSpeichern_(b, a); });
    case 'ferienSerie': return appMitSitzung_(a.token, function (b) { return appFerienSerie_(b, a); });   // 0.9.73
    case 'ferienLoeschen': return appMitSitzung_(a.token, function (b) { return appFerienLoeschen_(b, a); });
    case 'reiheAnlegen': return appMitSitzung_(a.token, function (b) { return appAnfrageMelden_(b, appReiheAnlegen_(b, a)); });   // 0.9.112, Serien von Trainer:innen gehen seit 0.9.113 zuerst an den Obmann
    case 'terminAnfrage': return appMitSitzung_(a.token, function (b) { return appAnfrageBearbeiten_(b, a); });   // 0.9.113
    case 'reiheLoeschen': return appMitSitzung_(a.token, function (b) { return appReiheLoeschen_(b, a); });
    case 'terminSerie': return appMitSitzung_(a.token, function (b) { return appTerminSerie_(b, a); });   // 0.9.110
    case 'mixedSpeichern': return appMitSitzung_(a.token, function (b) { return appAnfrageMelden_(b, appMixedSpeichern_(b, a)); });   // 0.9.60
    case 'mixedLoeschen': return appMitSitzung_(a.token, function (b) { return appMixedLoeschen_(b, a); });
    case 'teameventSpeichern': return appMitSitzung_(a.token, function (b) { return appTeameventSpeichern_(b, a); });   // 0.9.78
    case 'teameventLoeschen': return appMitSitzung_(a.token, function (b) { return appTeameventLoeschen_(b, a); });
    case 'terminFreigeben': return appMitSitzung_(a.token, function (b) { return appTerminFreigeben_(b, a); });
    case 'unterschrift':  return appMitSitzung_(a.token, function (b) { return appUnterschrift_(b); });
    case 'unterschriftSpeichern': return appMitSitzung_(a.token, function (b) { return appUnterschriftSpeichern_(b, a); });
    case 'bankdaten':     return appMitSitzung_(a.token, function (b) { return appBankdaten_(b); });   // 0.9.65
    case 'bankdatenSpeichern': return appMitSitzung_(a.token, function (b) { return appBankdatenSpeichern_(b, a); });
    case 'praeFreigaben': return appMitSitzung_(a.token, function (b) { return appPraeFreigaben_(b, a); });
    case 'praePdf':       return appMitSitzung_(a.token, function (b) { return appPraePdfAnsehen_(b, a); });
    case 'praeEntscheiden': return appMitSitzung_(a.token, function (b) { return appPraeEntscheiden_(b, a); });
    case 'kartenAnlegen': return appMitSitzung_(a.token, function (b) { return appKartenAnlegen_(b, a); });
    case 'spielerRolle':  return appMitSitzung_(a.token, function (b) { return appSpielerRolle_(b, a); });
    case 'familieVerknuepfen': return appMitSitzung_(a.token, function (b) { return appFamilieVerknuepfen_(b, a); });
    case 'campFreigabe':  return appMitSitzung_(a.token, function (b) { return appCampFreigabe_(b, a); });
    case 'campPlan':      return appMitSitzung_(a.token, function (b) { return appCampPlan_(b); });   // 0.9.88
    case 'campSpeichern': return appMitSitzung_(a.token, function (b) { return appCampSpeichern_(b, a); });
    case 'campAusschreiben': return appMitSitzung_(a.token, function (b) { return appCampAusschreiben_(b, a); });
    case 'campHinweis':   return appMitSitzung_(a.token, function (b) { return appCampHinweis_(b); });
    case 'campAnmelden':  return appMitSitzung_(a.token, function (b) { return appCampAnmelden_(b, a); });
    case 'news':          return appMitSitzung_(a.token, function (b) { return appNews_(b, a); });
    case 'newsSpeichern': return appMitSitzung_(a.token, function (b) { return appNewsSpeichern_(b, a); });
    case 'newsLoeschen':  return appMitSitzung_(a.token, function (b) { return appNewsLoeschen_(b, a); });
    // 0.9.4 (Kassa.gs)
    case 'kassa':         return appMitSitzung_(a.token, function (b) { return appKassa_(b, a); });
    case 'kassaUeberweisen': return appMitSitzung_(a.token, function (b) { return appKassaUeberweisen_(b, a); });
    case 'kassaPdfs':     return appMitSitzung_(a.token, function (b) { return appKassaPdfs_(b, a); });
    case 'kassaBelege':   return appMitSitzung_(a.token, function (b) { return appKassaBelege_(b, a); });
    case 'kassaBeleg':    return appMitSitzung_(a.token, function (b) { return appKassaBeleg_(b, a); });
    case 'kassaBank':     return appMitSitzung_(a.token, function (b) { return appKassaBank_(b, a); });
    case 'finanzen':      return appMitSitzung_(a.token, function (b) { return appFinanzen_(b); });   // 0.9.48
    case 'kassaGruppen':  return appMitSitzung_(a.token, function (b) { return appKassaGruppen_(b); });
    case 'kassaBuchungAendern': return appMitSitzung_(a.token, function (b) { return appKassaBuchungAendern_(b, a); });
    case 'kassaBuchungLoeschen': return appMitSitzung_(a.token, function (b) { return appKassaBuchungLoeschen_(b, a); });
    case 'kassaBuchung':  return appMitSitzung_(a.token, function (b) { return appKassaBuchung_(b, a); });
    case 'antraege':      return appMitSitzung_(a.token, function (b) { return appAntraege_(b); });
    case 'antragStellen': return appMitSitzung_(a.token, function (b) { return appAntragStellen_(b, a); });
    case 'antragEntscheiden': return appMitSitzung_(a.token, function (b) { return appAntragEntscheiden_(b, a); });
    case 'kassaExport':   return appMitSitzung_(a.token, function (b) { return appKassaExport_(b, a); });
    case 'kassaCamp':     return appMitSitzung_(a.token, function (b) { return appKassaCamp_(b); });
    case 'kassaCampSetzen': return appMitSitzung_(a.token, function (b) { return appKassaCampSetzen_(b, a); });
    case 'trainergehalt': return appMitSitzung_(a.token, function (b) { return appTrainergehalt_(b); });
    case 'trainergehaltSpeichern': return appMitSitzung_(a.token, function (b) { return appTrainergehaltSpeichern_(b, a); });
    case 'beitraegeOffen': return appMitSitzung_(a.token, function (b) { return appBeitraegeOffen_(b); });
    case 'beitraegeVorschau': return appMitSitzung_(a.token, function (b) { return appBeitraegeVorschau_(b, a); });
    case 'beitragReminder': return appMitSitzung_(a.token, function (b) { return appBeitragReminder_(b); });   // 0.9.123
    case 'beitraegeSenden': return appMitSitzung_(a.token, function (b) { return appBeitraegeSenden_(b, a); });
    // 0.9.8 (Verein.gs)
    case 'anwesenheit':   return appMitSitzung_(a.token, function (b) { return appAnwesenheit_(b, a); });
    case 'buffet':        return appMitSitzung_(a.token, function (b) { return appBuffet_(b, a); });
    case 'buffetSpeichern': return appMitSitzung_(a.token, function (b) { return appBuffetSpeichern_(b, a); });
    case 'buffetLoeschen': return appMitSitzung_(a.token, function (b) { return appBuffetLoeschen_(b, a); });
    case 'zahlungMelden': return appMitSitzung_(a.token, function (b) { return appZahlungMelden_(b, a); });
    case 'zahlungAbgleich': return appMitSitzung_(a.token, function (b) { return appZahlungAbgleich_(b, a); });
    case 'zugaengePruefen': return appMitSitzung_(a.token, function (b) { return appZugaengePruefen_(b); });
    case 'profilBild':    return appMitSitzung_(a.token, function (b) { return appProfilBild_(b, a); });
    case 'bildZustimmung': return appMitSitzung_(a.token, function (b) { return appBildZustimmung_(b, a); });   // 0.9.74
    case 'spitzname':     return appMitSitzung_(a.token, function (b) { return appSpitznameSetzen_(b, a); });
    case 'bilder':        return appMitSitzung_(a.token, function (b) { return appBilder_(b, a); });
    case 'person':        return appMitSitzung_(a.token, function (b) { return appPerson_(b, a); });
    case 'spieltage':     return appMitSitzung_(a.token, function (b) { return appSpieltage_(b, a); });
    case 'spieltagSpeichern': return appMitSitzung_(a.token, function (b) { return appAnfrageMelden_(b, appSpieltagSpeichern_(b, a)); });
    case 'spieltagLoeschen': return appMitSitzung_(a.token, function (b) { return appSpieltagLoeschen_(b, a); });
    case 'livestream':    return appMitSitzung_(a.token, function (b) { return appLivestreamSetzen_(b, a); });
    case 'events':        return appMitSitzung_(a.token, function (b) { return appEvents_(b, a); });
    case 'terminExtras':  return appMitSitzung_(a.token, function (b) { return appTerminExtras_(b, a); });
    case 'chatSenden':    return appMitSitzung_(a.token, function (b) { return appChatSenden_(b, a); });
    case 'chatLoeschen':  return appMitSitzung_(a.token, function (b) { return appChatLoeschen_(b, a); });
    case 'fahrtSpeichern': return appMitSitzung_(a.token, function (b) { return appFahrtSpeichern_(b, a); });
    case 'fahrtMitfahren': return appMitSitzung_(a.token, function (b) { return appFahrtMitfahren_(b, a); });
    case 'fahrtLoeschen': return appMitSitzung_(a.token, function (b) { return appFahrtLoeschen_(b, a); });
    case 'trainingsRegeln': return appMitSitzung_(a.token, function (b) { return appTrainingsRegeln_(b, a); });
    case 'zusageStandard': return appMitSitzung_(a.token, function (b) { return appZusageStandardSpeichern_(b, a); });   // 0.9.67
    case 'trainingsRegelSpeichern': return appMitSitzung_(a.token, function (b) { return appTrainingsRegelSpeichern_(b, a); });
    case 'inaktivSetzen': return appMitSitzung_(a.token, function (b) { return appInaktivSetzen_(b, a); });
    case 'reaktivieren':  return appMitSitzung_(a.token, function (b) { return appReaktivieren_(b, a); });
    case 'reaktivZuweisen': return appMitSitzung_(a.token, function (b) { return appReaktivZuweisen_(b, a); });
    case 'kindQr':        return appMitSitzung_(a.token, function (b) { return appKindQr_(b, a); });
    case 'wunschliste':   return appMitSitzung_(a.token, function (b) { return appWunschliste_(b); });   // 0.9.99
    case 'wunschSetzen':  return appMitSitzung_(a.token, function (b) { return appWunschSetzen_(b, a); });
    case 'shopFreigabe':  return appMitSitzung_(a.token, function (b) { return appShopFreigabe_(b); });   // 0.9.102
    case 'shopEntscheiden': return appMitSitzung_(a.token, function (b) { return appShopEntscheiden_(b, a); });
    case 'einstiegKind':  return appMitSitzung_(a.token, function (b) { return appEinstiegKind_(b, a); });   // 0.9.91
    case 'einstiegAnfrage': return appMitSitzung_(a.token, function (b) { return appEinstiegAnfrage_(b, a); });
    case 'einstiegEntscheiden': return appMitSitzung_(a.token, function (b) { return appEinstiegEntscheiden_(b, a); });
    case 'einstiegFertig': return appMitSitzung_(a.token, function (b) { return appEinstiegFertig_(b); });
    case 'werSetzen':     return appMitSitzung_(a.token, function (b) { return appWerSetzen_(b, a); });
    case 'trikot':        return appMitSitzung_(a.token, function (b) { return appTrikot2_(b, a); });
    case 'trikotBild':    return appMitSitzung_(a.token, function (b) { return appTrikotBild_(b, a); });
    case 'trikotGruppe':  return appMitSitzung_(a.token, function (b) { return appTrikotGruppe_(b, a); });
    case 'trikotVariante': return appMitSitzung_(a.token, function (b) { return appTrikotVariante_(b, a); });
    case 'trikotEntscheiden': return appMitSitzung_(a.token, function (b) { return appTrikotEntscheiden_(b, a); });
    case 'trikotAusblenden': return appMitSitzung_(a.token, function (b) { return appTrikotAusblenden_(b, a); });
    case 'trikotSponsor': return appMitSitzung_(a.token, function (b) { return appTrikotSponsor_(b, a); });
    case 'trikotWahl':    return appMitSitzung_(a.token, function (b) { return appTrikotWahl_(b, a); });
    case 'trikotNummer':  return appMitSitzung_(a.token, function (b) { return appTrikotNummer_(b, a); });
    case 'trikotMelden':  return appMitSitzung_(a.token, function (b) { return appTrikotMelden_(b, a); });   // 0.9.74
    case 'trikotBestand': return appMitSitzung_(a.token, function (b) { return appTrikotBestand_(b, a); });   // 0.9.74
    case 'trikotBezahlt': return appMitSitzung_(a.token, function (b) { return appTrikotBezahltSetzen_(b, a); });   // 0.9.32
    case 'feedback':      return appMitSitzung_(a.token, function (b) { return appFeedback_(b, a); });   // 0.9.43
    case 'kindEinloesen': return appKindEinloesen_(a);
    case 'neuLesen':      return appMitSitzung_(a.token, function (b) { return appNeuLesen_(b); });   // 0.9.62
    case 'status':        return { ok: true, version: APP.VERSION };
    default:              return appFehler_('AKTION', 'Unbekannte Aktion.');
  }
}

// ───────────────────────────── Login ─────────────────────────────

function appCodeAnfordern_(email) {
  email = appEmail_(email);
  if (!email) return appFehler_('EMAIL', 'Bitte eine gültige E-Mail-Adresse eingeben.');

  var zuOft = appCodeGrenze_(email);
  if (zuOft) return zuOft;

  var b = appBenutzer_(email);
  // Gleiche Antwort für bekannte und unbekannte Adressen: verrät nicht, wer Zugang hat.
  var antwort = { ok: true, minuten: APP.CODE_MINUTEN };
  if (!b || /\.invalid$/.test(email)) return antwort;   // Gast-/Kind-QR-Adressen (…@….usce.invalid) sind nicht zustellbar
  appCodeSenden_(email, b.vorname, 'code:' + appHash_(email));
  return antwort;
}

/** Fehlermeldung, wenn für diese Adresse oder insgesamt gerade zu viele Codes angefordert wurden, sonst null. */
function appCodeGrenze_(email) {
  // 0.9.129: je Adresse auch über mehrere Stunden begrenzt, dazu alle verschickten Codes zusammen (gleiche Meldung für bekannte und unbekannte Adressen)
  var voll = appCodesVoll_();
  if (voll) return voll;
  if (!appZaehlerFrei_('rate:' + appHash_(email), APP.CODES_PRO_STUNDE, 3600)) {
    return appFehler_('ZU_OFT', 'Zu viele Codes angefordert. Bitte in einer Stunde nochmals versuchen.');
  }
  if (!appZaehlerFrei_('rate6:' + appHash_(email), APP.CODES_PRO_6H, 21600)) {
    return appFehler_('ZU_OFT', 'Zu viele Codes angefordert. Bitte in ein paar Stunden nochmals versuchen.');
  }
  return null;
}

/** Gesamtgrenze für alle verschickten Codes und Bestätigungsmails je Stunde. */
function appCodesVoll_() {
  if (Number(CacheService.getScriptCache().get('rate:gesamt') || 0) < APP.CODES_GESAMT_STUNDE) return null;
  console.error('Codes: Gesamtgrenze je Stunde erreicht');
  return appFehler_('ZU_OFT', 'Gerade melden sich sehr viele an. Bitte in einer Stunde nochmals versuchen.');
}

/** 6-stelligen Code erzeugen, unter key merken (nur als Hash) und per Mail schicken. Auch für die persönliche Einladung (Verein.gs). */
function appCodeSenden_(email, vorname, key) {
  appZaehlerFrei_('rate:gesamt', APP.CODES_GESAMT_STUNDE, 3600);

  var code = appZufallsCode_();
  CacheService.getScriptCache().put(key, JSON.stringify({ h: appHash_(email + '|' + code), n: 0, bis: Date.now() + APP.CODE_MINUTEN * 60000 }), APP.CODE_MINUTEN * 60);

  var text = 'Hallo ' + vorname + ',\n\n'
    + 'dein Anmeldecode für die USCE Vereinsapp lautet: ' + code + '\n\n'
    + 'Der Code gilt ' + APP.CODE_MINUTEN + ' Minuten. Wenn du keinen Code angefordert hast, '
    + 'kannst du diese Mail ignorieren.\n\nUSC Eugendorf Volleyball';
  var html = '<div style="font-family:Arial,sans-serif;font-size:15px;color:#111">'
    + '<p>Hallo ' + appHtml_(vorname) + ',</p>'
    + '<p>dein Anmeldecode für die USCE Vereinsapp:</p>'
    + '<p style="font-size:28px;font-weight:bold;letter-spacing:6px;color:#000;background:#D5AE49;'
    + 'display:inline-block;padding:8px 16px;border-radius:8px">' + code + '</p>'
    + '<p>Der Code gilt ' + APP.CODE_MINUTEN + ' Minuten. Wenn du keinen Code angefordert hast, '
    + 'kannst du diese Mail ignorieren.</p><p>USC Eugendorf Volleyball</p></div>';
  MailApp.sendEmail({ to: email, subject: 'Dein Anmeldecode: ' + code, body: text, htmlBody: html, name: APP.ABSENDER });
}

/** Zähler im Zwischenspeicher: true, solange höchstens max Aufrufe in etwa sek Sekunden waren (0.9.129). */
function appZaehlerFrei_(name, max, sek) {
  var c = CacheService.getScriptCache(), n = Number(c.get(name) || 0);
  if (n >= max) return false;
  c.put(name, String(n + 1), sek);
  return true;
}

/** Code gegen den gemerkten prüfen und verbrauchen: null, wenn er stimmt, sonst die Fehlermeldung. */
function appCodeFalsch_(email, code, key) {
  // 0.9.129: Lesen und Zählen unter Sperre, sonst zählen gleichzeitige Versuche nur einmal
  var cache = CacheService.getScriptCache();
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var roh = cache.get(key);
    if (!roh) return appFehler_('CODE', 'Code ungültig oder abgelaufen.');
    var eintrag = JSON.parse(roh);
    if (eintrag.h !== appHash_(email + '|' + code)) {
      eintrag.n++;
      var rest = Math.floor(((eintrag.bis || 0) - Date.now()) / 1000);   // Fehlversuche verlängern die Gültigkeit nicht
      if (eintrag.n >= APP.CODE_VERSUCHE || rest <= 0) cache.remove(key);
      else cache.put(key, JSON.stringify(eintrag), rest);
      return appFehler_('CODE', eintrag.n >= APP.CODE_VERSUCHE
        ? 'Zu viele Fehlversuche. Bitte einen neuen Code anfordern.'
        : 'Code falsch. Noch ' + (APP.CODE_VERSUCHE - eintrag.n) + ' Versuche.');
    }
    cache.remove(key);
  } finally { lock.releaseLock(); }
  return null;
}

function appCodePruefen_(email, code, geraet) {
  email = appEmail_(email);
  code = String(code || '').replace(/\D/g, '');
  if (!email || code.length !== 6) return appFehler_('CODE', 'Code ungültig oder abgelaufen.');

  var falsch = appCodeFalsch_(email, code, 'code:' + appHash_(email));
  if (falsch) return falsch;

  var b = appBenutzer_(email);
  if (!b) return appFehler_('CODE', 'Code ungültig oder abgelaufen.');
  var sz = appSitzungAnlegen_(email, geraet);
  return { ok: true, token: sz.token, ablauf: sz.ablauf.toISOString(), benutzer: appProfil_(b) };
}

/** Neue Sitzung (Token nur als Hash gespeichert). Auch für die Einladung per QR-Code (Verein.gs). */
function appSitzungAnlegen_(email, geraet) {
  var token = appZufallsToken_();
  var jetzt = new Date();
  var ablauf = new Date(jetzt.getTime() + APP.SITZUNG_TAGE * 86400000);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var s = appTab_(APP.TAB_SITZUNGEN);
    appAbgelaufeneEntfernen_(s, jetzt);
    s.appendRow([appHash_(token), email, jetzt, ablauf, jetzt, appOhneFormel_(String(geraet || '').slice(0, 120))]);
  } finally {
    lock.releaseLock();
  }
  if (typeof appEinstiegMerken_ === 'function') appEinstiegMerken_(email);   // 0.9.139: erste Anmeldung → News für den Obmann
  return { token: token, ablauf: ablauf };
}

function appAbmelden_(token) {
  if (!token) return { ok: true };
  var h = appHash_(String(token));
  CacheService.getScriptCache().remove('sitz:' + h);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var s = appTab_(APP.TAB_SITZUNGEN), n = s.getLastRow() - APP.R0 + 1;
    if (n > 0) {
      var hs = s.getRange(APP.R0, 1, n, 1).getValues();
      for (var i = hs.length - 1; i >= 0; i--) if (hs[i][0] === h) s.deleteRow(APP.R0 + i);
    }
  } finally {
    lock.releaseLock();
  }
  return { ok: true };
}

/** 0.9.129: „Auf allen Geräten abmelden“ – alle Sitzungen, offene Übergabe-Codes und Push-Geräte dieses Zugangs. */
function appUeberallAbmelden_(b) {
  // Zugänge per QR-Code (Kinder, Schnupperer, Fans) haben kein Postfach für einen neuen Code und kämen nicht mehr hinein
  if (!b.email || /\.invalid$/.test(b.email)) return appFehler_('ROLLE', 'Dein Zugang läuft über einen QR-Code. Bitte wende dich an den Verein, wenn dein Handy verloren ist.');
  var email = appEmail_(b.email), cache = CacheService.getScriptCache(), props = PropertiesService.getScriptProperties(), n = 0;
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var s = appTab_(APP.TAB_SITZUNGEN), anz = s.getLastRow() - APP.R0 + 1;
    var z = anz > 0 ? s.getRange(APP.R0, 1, anz, 2).getValues() : [];
    for (var i = z.length - 1; i >= 0; i--) {
      if (appEmail_(z[i][1]) !== email) continue;
      s.deleteRow(APP.R0 + i);
      cache.remove('sitz:' + z[i][0]);
      n++;
    }
    var alt = props.getProperty('uebTok:' + b.email);
    if (alt) { props.deleteProperty('ueb:' + alt); props.deleteProperty('uebTok:' + b.email); }
    if (typeof pushGeraeteSpeichern_ === 'function') pushGeraeteSpeichern_(b.email, []);
  } finally { lock.releaseLock(); }
  return { ok: true, anzahl: n, text: 'Du bist auf allen Geräten abgemeldet.' };
}

// ── 0.9.32: Anmeldung vom Browser in die Startbildschirm-App mitnehmen (Basti 18.12.) ──
// iPhone/iPad: die App am Home-Bildschirm hat einen eigenen Speicher und kennt die Anmeldung aus Safari nicht.
// Der Browser holt nach dem Login einen geheimen Übergabe-Code; die App bekommt ihn über die Startadresse (?ueb=…)
// und löst ihn einmal gegen eine eigene Sitzung ein. Ablage: Skripteigenschaft 'ueb:<sha256(Code)>' = {e, bis}.
var APP_UEB_TAGE = 7;   // 0.9.129: vorher 30

function appUebergabeErstellen_(b) {
  var props = PropertiesService.getScriptProperties(), jetzt = Date.now();
  var alt = props.getProperty('uebTok:' + b.email);
  if (alt) props.deleteProperty('ueb:' + alt);
  // abgelaufene Codes aufräumen
  var alle = props.getProperties();
  Object.keys(alle).forEach(function (k) {
    if (k.indexOf('ueb:') !== 0) return;
    try { if (JSON.parse(alle[k]).bis < jetzt) props.deleteProperty(k); } catch (x) { props.deleteProperty(k); }
  });
  var code = appZufallsToken_(), h = appHash_(code), bis = jetzt + APP_UEB_TAGE * 86400000;
  props.setProperty('ueb:' + h, JSON.stringify({ e: b.email, bis: bis }));
  props.setProperty('uebTok:' + b.email, h);
  return { ok: true, code: code, bis: new Date(bis).toISOString() };
}

function appUebergabeEinloesen_(code, geraet) {
  code = String(code || '').trim();
  if (!/^[A-Za-z0-9_-]{16,}$/.test(code)) return appFehler_('CODE', 'Bitte neu anmelden.');
  var props = PropertiesService.getScriptProperties(), h = appHash_(code), roh = props.getProperty('ueb:' + h);
  if (!roh) return appFehler_('CODE', 'Bitte neu anmelden.');
  props.deleteProperty('ueb:' + h);   // nur einmal gültig
  var x = JSON.parse(roh);
  if (props.getProperty('uebTok:' + x.e) === h) props.deleteProperty('uebTok:' + x.e);
  if (!x.e || x.bis < Date.now()) return appFehler_('CODE', 'Bitte neu anmelden.');
  var b = appBenutzer_(x.e);
  if (!b) return appFehler_('CODE', 'Bitte neu anmelden.');
  var sz = appSitzungAnlegen_(x.e, geraet);
  return { ok: true, token: sz.token, ablauf: sz.ablauf.toISOString(), benutzer: appProfil_(b) };
}

/** Prüft das Token und ruft fn(benutzer) auf. Sitzungen werden 10 Minuten zwischengespeichert. */
function appMitSitzung_(token, fn) {
  if (!token) return appFehler_('SITZUNG', 'Bitte neu anmelden.');
  var h = appHash_(String(token));
  var cache = CacheService.getScriptCache();
  var email = cache.get('sitz:' + h);
  // Gast nach der Anmeldung umgestellt (andere E-Mail): zwischengespeicherte Adresse verwerfen und neu lesen
  if (email && typeof appIstGast_ === 'function' && appIstGast_(email) && !appBenutzer_(email)) { cache.remove('sitz:' + h); email = null; }
  if (!email) {
    var s = appTab_(APP.TAB_SITZUNGEN), n = s.getLastRow() - APP.R0 + 1, jetzt = new Date();
    if (n > 0) {
      var z = s.getRange(APP.R0, 1, n, 5).getValues();
      for (var i = 0; i < z.length; i++) {
        if (z[i][0] !== h) continue;
        if (new Date(z[i][3]) < jetzt) break;
        email = z[i][1];
        // "Zuletzt aktiv" höchstens einmal je Tag schreiben
        if (jetzt - new Date(z[i][4]) > 86400000) s.getRange(APP.R0 + i, 5).setValue(jetzt);
        break;
      }
    }
    if (!email) return appFehler_('SITZUNG', 'Bitte neu anmelden.');
    cache.put('sitz:' + h, email, 600);
  }
  var b = appBenutzer_(email);
  if (!b) return appFehler_('SITZUNG', 'Kein Zugang mehr. Bitte beim Vorstand melden.');
  if (!b.fan && APP_ANSICHT === 'fan' && APP_FAN_SELBST.indexOf(APP_AKTION) >= 0) {   // 0.9.63 (Basti 23.12.): nur Admin und (0.9.77) einzeln Freigeschaltete
    if (!appFanFrei_(b)) return appFehler_('ROLLE', 'Die Fan-Ansicht ist nur für Fans.');
    b = appFanSelbst_(b);
    if (!b) return appFehler_('ROLLE', 'Dein Fan-Zugang ist gesperrt. Freigeben kannst du ihn in der Ansicht Obmann auf der Startseite bei „Fans“.');
  }
  if (b.fan && APP_FAN_AKTIONEN.indexOf(APP_AKTION) < 0) return appFehler_('ROLLE', 'Für Fans nicht verfügbar.');   // 0.9.49
  if (b.rollen.length === 1 && b.rollen[0] === 'gast' && APP_GAST_AKTIONEN.indexOf(APP_AKTION) < 0) return appFehler_('ROLLE', 'Als Schnupperer siehst du nur deine Trainings.');
  if (b.rollen.indexOf('vorstand') >= 0 && !appHatRolle_(b, 'obmann') && APP_ANSICHT === 'obmann' && APP_VORSTAND_LESEN.indexOf(APP_AKTION) >= 0) {
    b.rollen = b.rollen.concat(['obmann']); b.nurLesen = true;
  }
  // 0.9.8: Geschwister im Eltern-Zugang – in der Ansicht Mitglied handelt die App für das gewählte Kind
  if (APP_FUER && APP_ANSICHT === 'spieler' && typeof appKindWechseln_ === 'function') appKindWechseln_(b, APP_FUER);
  return fn(b);
}

// ───────────────────────────── Benutzer ─────────────────────────────

/** Aktiver Benutzer zur E-Mail aus dem Tab "App-Benutzer" oder null. */
function appBenutzer_(email) {
  if (typeof appIstFan_ === 'function' && appIstFan_(email)) return appFanBenutzer_(email);   // 0.9.49: Fans stehen nur im Tab „App-Fans“, nie in App-Benutzer
  var b = appBenutzerAus_(appBenutzerZeilen_(), email);
  // 0.9.62: im Cache nicht (aktiv) gefunden → im Sheet nachsehen, damit ein eben eingetragener Zugang sofort geht
  return b || (appVorratAn_() && APP_AKTION !== 'aufwaermen' ? appBenutzerAus_(appBenutzerZeilenLesen_(), email) : null);
}

/** Tab App-Benutzer als Zeilen (Spalten wie APP_KOPF_BENUTZER). */
function appBenutzerZeilenLesen_() {
  var s = appTab_(APP.TAB_BENUTZER), n = s.getLastRow() - APP.R0 + 1;
  return n <= 0 ? [] : s.getRange(APP.R0, 1, n, Math.min(APP_KOPF_BENUTZER.length, s.getMaxColumns())).getValues();
}
function appBenutzerZeilen_() { return appVorrat_('bn', appBenutzerZeilenLesen_); }

function appBenutzerAus_(z, email) {
  for (var i = 0; i < z.length; i++) {
    if (appEmail_(z[i][2]) !== email) continue;
    if (z[i][0] !== true) return null;
    var name = String(z[i][1]).trim();
    return {
      name: name,
      vorname: appVorname_(name),
      email: email,
      rollen: appListe_(z[i][3]).map(function (r) { return r.toLowerCase(); })
        .filter(function (r) { return APP_ROLLEN.indexOf(r) >= 0; }),
      trainerDatei: String(z[i][4]).trim(),
      kader: appListe_(z[i][5]),
      coTrainings: z[i][7] === true,
      spielt: appListe_(z[i][8]),
      mitgliedsId: String(z[i][9] || '').trim(),
      sichtbar: String(z[i][10] || '').trim() === APP_SICHTBAR_ALLE ? 'alle' : 'vorstand',
      unterschrift: String(z[i][11] || '').trim(),
      zeile: APP.R0 + i
    };
  }
  return null;
}

/** Was die App über den Benutzer erfährt (keine Datei-IDs). */
function appProfil_(b) {
  if (b.fan) return { name: b.name, vorname: b.vorname, email: '', rollen: ['fan'], kader: [], spielt: [], kinder: [], fan: true, lieblinge: b.fan.lieblinge, shop: appShopFrei_(b) };   // 0.9.49
  return { name: b.name, vorname: b.vorname, email: b.email, rollen: b.rollen, kader: b.kader, coTrainings: b.coTrainings, spielt: b.spielt,
    shop: appShopFrei_(b), shopArt: appShopArt_(b), fanFrei: appFanFrei_(b), hatTrainerdatei: !!b.trainerDatei, mitgliedsId: b.mitgliedsId || '', sichtbar: b.sichtbar || 'vorstand', hatUnterschrift: !!b.unterschrift,
    kinder: typeof appKinderVon_ === 'function' ? appKinderVon_(b) : [],
    wer: typeof appWer_ === 'function' ? appWer_(b.email) : '', eltern: appEltern_(b), einstiegFertig: !!appEinLesen_(b.email).fertig, widder: appWidder_(b),   // 0.9.91, 0.9.92
    inaktiv: typeof appKontoStatus_ === 'function' && b.mitgliedsId ? appKontoStatus_(b) === 'Inaktiv' : false,
    gesperrt: typeof appGesperrtInaktiv_ === 'function' && b.mitgliedsId ? appGesperrtInaktiv_(b) : false,
    reaktivWartet: typeof appReaktivWartet_ === 'function' && b.mitgliedsId ? appReaktivWartet_(b) : false };   // 0.9.47
}

/**
 * 0.9.92 (Basti 25.12.): Wer begrüßt am Ende der Einführung? Kinder und Damen die Widderdame ('w'), Herren der Widder ('m').
 * Geschlecht aus der Mitgliederliste (Spalte „Geschlecht“), sonst zählen reine Damenkader als weiblich. '' = nicht bekannt, die App zeigt beide.
 * Mama und Papa entscheidet die App selbst (Feld eltern).
 */
function appWidder_(b) {
  if (b.fan || !b.mitgliedsId || typeof appListe_ !== 'function') return '';
  var ids = appListe_(b.mitgliedsId), konto = appNorm_(b.kontoName || b.name), key = 'wid:' + appHash_(ids.join() + '|' + konto + '|' + appGen_()), cache = CacheService.getScriptCache(), c = cache.get(key);
  if (c) return c === '-' ? '' : c;
  var alle = appMitgliederAlle_(appDatei_()).liste.filter(function (m) { return ids.indexOf(m.id) >= 0; });
  var m = alle.filter(function (x) { return appNorm_(x.nachname + ' ' + x.vorname) === konto || appNorm_(x.vorname + ' ' + x.nachname) === konto; })[0] || alle[0];
  var w = m ? appWidderVon_(m, new Date()) : '';
  cache.put(key, w || '-', 600);
  return w;
}
function appWidderVon_(m, heute) {
  var t = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(String(m.geburtsdatum || '').trim()), jg = /\d{4}/.exec(String(m.jahrgang || '')), alter = null;
  if (t) alter = heute.getFullYear() - Number(t[3]) - (heute.getMonth() + 1 < Number(t[2]) || heute.getMonth() + 1 === Number(t[2]) && heute.getDate() < Number(t[1]) ? 1 : 0);
  else if (jg) alter = heute.getFullYear() - Number(jg[0]);
  if (alter === null ? (m.kader || []).some(function (k) { return /^(u\s*\d|mini|kleinfeld|kf)|\bLK$/i.test(k); }) : alter < 18) return 'w';
  var g = String(m.geschlecht || '').trim();
  if (/^(m|männlich|maennlich|male|mann|herr|bub|junge)(?![a-zäöü])/i.test(g)) return 'm';
  if (/^(w|f|weiblich|female|frau|dame|mädchen|maedchen)(?![a-zäöü])/i.test(g)) return 'w';
  return (m.kader || []).some(function (k) { return /^(2\s*ll\s*d|3\s*(ll\s*d|d\s*ll))/i.test(k); }) ? 'w' : '';
}

// 0.9.52 (Basti 22.12.): Der Fanshop ist nur für einzelne Personen freigeschaltet. Die Namen stehen in der Skripteigenschaft
// SHOP_FREI (mit Beistrich getrennt) und nicht im Code, weil das Repo öffentlich ist. Admins sehen den Shop immer, Fans erst mit dem Eintrag „Alle Fans“ (0.9.63).
/** Name als Wortliste: Reihenfolge, Groß-/Kleinschreibung und Umlaut-Schreibweise sind egal. */
function appShopWorte_(n) {
  return appNorm_(n).replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').split(/[^a-z0-9\u00c0-\u024f]+/).filter(Boolean);
}

function appShopListe_() { return appFreiListe_('SHOP_FREI'); }
/** Namensliste aus einer Skripteigenschaft, mit Beistrich getrennt. */
function appFreiListe_(eigenschaft) {
  return String(PropertiesService.getScriptProperties().getProperty(eigenschaft) || '').split(/[,;\n]+/)
    .map(function (n) { return n.trim(); }).filter(function (n) { return appShopWorte_(n).length >= 2; });   // nur Vor- UND Nachname zählt
}

/** Passt ein Eintrag der Liste zu einem Namen? Weitere Vornamen im Namen stören nicht. */
function appShopPasst_(eintrag, name) {
  var worte = appShopWorte_(name);
  return appShopWorte_(eintrag).every(function (w) { return worte.indexOf(w) >= 0; });
}

/** Alle Namen, für die ein Zugang steht: Konto, gewähltes Kind, verknüpfte Kinder. */
function appShopNamen_(b) {
  // 0.9.99: Mama/Papa mit nur einem Kind – der Zugang darf anders heißen als das Kind
  if (!b.fan && appListe_(b.mitgliedsId).length === 1 && appEltern_(b)) {
    var m = appMitgliederAlle_(appDatei_()).liste.filter(function (x) { return x.id === appListe_(b.mitgliedsId)[0]; })[0];
    return [b.kontoName, b.name, m ? m.nachname + ' ' + m.vorname : ''].filter(Boolean);
  }
  return [b.kontoName, b.name].concat((typeof appKinderVon_ === 'function' ? appKinderVon_(b) : []).map(function (k) { return k.name; })).filter(Boolean);
}

function appShopFrei_(b) {
  if (b.fan) return appShopListe_().some(function (e) { return appNorm_(e) === 'alle fans'; });
  if (b.rollen.indexOf('admin') >= 0) return true;
  var liste = appShopListe_();
  if (!liste.length) return false;
  var namen = appShopNamen_(b);
  return liste.some(function (e) { return namen.some(function (n) { return appShopPasst_(e, n); }); });
}

// ── 0.9.99 (Basti 25.12.): Kinder kaufen nichts, sie setzen Artikel auf die Wunschliste ──
// Kaufen darf nur, wer eine eigene E-Mail-Adresse hat UND mindestens 16 ist, dazu Elternteile, die der Obmann einmal freigegeben hat
// (0.9.102): „Mama“ oder „Papa“ könnte in der Einführung auch ein Kind mit eigener E-Mail-Adresse antippen. Kind-Zugänge per QR haben keine
// E-Mail und kaufen deshalb nie. Ist das Alter unbekannt, darf nur kaufen, wer im Verein eine Funktion hat (Trainer:in, Kassier, Obmann, Vorstand).
// WICHTIG: Bestellen gibt es noch nicht. Jede künftige Bestell-Aktion muss zuerst appShopKonto_(b).kauf prüfen, nicht nur die App.
// Wünsche: je Kind eine Skripteigenschaft „WUNSCH_<Mitglieds-ID>“ = [Artikelnummer, …].
var APP_SHOP_ALTER = 16, APP_WUNSCH_MAX = 30;

/** Sicher erreichtes Alter in Jahren; steht nur der Jahrgang da, zählt der letzte Tag des Jahres. null = unbekannt. */
function appAlterMindestens_(m, heute) {
  var t = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(String(m && m.geburtsdatum || '').trim()), jg = /\d{4}/.exec(String(m && m.jahrgang || ''));
  if (t) return heute.getFullYear() - Number(t[3]) - (heute.getMonth() + 1 < Number(t[2]) || heute.getMonth() + 1 === Number(t[2]) && heute.getDate() < Number(t[1]) ? 1 : 0);
  return jg ? heute.getFullYear() - Number(jg[0]) - 1 : null;
}

/** Was darf dieser Zugang im Shop? { kauf, eltern: Elternteil, noch nicht freigegeben, selbst: Mitglieds-ID für die eigene Wunschliste, kinder: [{ id, vorname }] mit Wünschen für diesen Zugang } */
function appShopKonto_(b) {
  var r = { kauf: false, eltern: false, selbst: '', kinder: [] };
  if (b.fan) return r;
  var ids = appListe_(b.mitgliedsId), konto = appNorm_(b.kontoName || b.name);
  var alle = ids.length ? appMitgliederAlle_(appDatei_()).liste.filter(function (m) { return ids.indexOf(m.id) >= 0; }) : [];
  var ich = alle.filter(function (m) { return appNorm_(m.nachname + ' ' + m.vorname) === konto || appNorm_(m.vorname + ' ' + m.nachname) === konto; })[0] || null;
  var funktion = ['admin', 'obmann', 'vorstand', 'kassier', 'trainer'].some(function (x) { return b.rollen.indexOf(x) >= 0; });
  if (!ich && !funktion && ids.length === 1) ich = alle[0] || null;   // Zugang heißt anders als das Mitglied; bei Trainer:innen kann das ihr Kind sein
  var eltern = appEltern_(b), eigene = eltern ? eltern.kinder.map(function (k) { return k.id; }) : [];
  if (String(b.email).indexOf('@' + APP_KIND_DOMAIN) < 0) {
    var alter = ich ? appAlterMindestens_(ich, new Date()) : null;
    r.kauf = (alter === null ? funktion : alter >= APP_SHOP_ALTER && eigene.indexOf(ich.id) < 0) || !!eltern && appEinLesen_(b.email).kauf === 'ok';
    r.eltern = !!eltern && !r.kauf;
  }
  if (r.kauf || r.eltern) r.kinder = alle.filter(function (m) { return eigene.indexOf(m.id) >= 0 || !ich || m.id !== ich.id; }).map(function (m) { return { id: m.id, vorname: m.vorname }; });
  else r.selbst = b.kindAktiv || (ich && ich.id) || ids[0] || '';
  return r;
}

var appShopArtVon_ = function (k) { return k.kauf ? 'kauf' : k.eltern ? 'eltern' : 'wunsch'; };
/** Für die App: 'kauf' = Warenkorb, 'eltern' = Warenkorb erst nach Freigabe durch den Obmann, 'wunsch' = nur Wunschliste, '' = kein Shop oder Fan-Zugang. Entschieden wird immer hier am Server. */
function appShopArt_(b) {
  if (b.fan || !appShopFrei_(b)) return '';
  var key = 'shopart:' + appHash_([b.email, b.kontoName || b.name, b.mitgliedsId, b.rollen.join(), JSON.stringify(appEltern_(b)), appEinLesen_(b.email).kauf || '', Utilities.formatDate(new Date(), 'Europe/Vienna', 'yyyy-MM-dd'), appGen_()].join('|'));
  var cache = CacheService.getScriptCache(), c = cache.get(key);
  if (!c) { c = appShopArtVon_(appShopKonto_(b)); cache.put(key, c, 600); }
  return c;
}

function appWunschLesen_(id) {
  try { var l = JSON.parse(PropertiesService.getScriptProperties().getProperty('WUNSCH_' + id) || '[]'); return Array.isArray(l) ? l : []; } catch (x) { return []; }
}
/** Kind: die eigene Liste. Eltern und wer kaufen darf: die Listen der verknüpften Kinder. */
function appWunschliste_(b, konto) {
  if (b.fan || !appShopFrei_(b)) return appFehler_('ROLLE', 'Der Fanshop ist für dich noch nicht freigeschaltet.');
  var k = konto || appShopKonto_(b);
  return k.kauf || k.eltern ? { ok: true, art: appShopArtVon_(k), freigabe: k.eltern ? appShopFreigabeStand_(b) : '', kinder: k.kinder.map(function (x) { return { id: x.id, vorname: x.vorname, artikel: appWunschLesen_(x.id) }; }) }
    : { ok: true, art: 'wunsch', artikel: k.selbst ? appWunschLesen_(k.selbst) : [] };
}
/** a.artikel auf die Wunschliste (a.an) oder herunter. Kinder nur auf der eigenen Liste; Elternteile (a.kind) können Wünsche nur entfernen. */
function appWunschSetzen_(b, a) {
  if (b.fan || !appShopFrei_(b)) return appFehler_('ROLLE', 'Der Fanshop ist für dich noch nicht freigeschaltet.');
  var artikel = String(a.artikel || '').trim().toUpperCase(), an = a.an === true, k = appShopKonto_(b), id = k.selbst;
  if (!/^[A-Z]{3}-\d{2}$/.test(artikel)) return appFehler_('EINGABE', 'Diesen Artikel gibt es nicht.');
  if (k.kauf || k.eltern) {
    id = String(a.kind || '').trim().toUpperCase();
    if (an || !k.kinder.some(function (x) { return x.id === id; })) return appFehler_('ROLLE', 'Das geht nur auf der Wunschliste deines Kindes.');
  }
  if (!id) return appFehler_('EINGABE', 'Für deinen Zugang fehlt die Mitgliedsnummer. Bitte melde dich beim Obmann.');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var l = appWunschLesen_(id).filter(function (x) { return x !== artikel; }), p = PropertiesService.getScriptProperties();
    if (an && l.length >= APP_WUNSCH_MAX) return appFehler_('EINGABE', 'Deine Wunschliste ist voll (' + APP_WUNSCH_MAX + ' Artikel). Nimm zuerst etwas herunter.');
    if (an) l.push(artikel);
    if (l.length) p.setProperty('WUNSCH_' + id, JSON.stringify(l)); else p.deleteProperty('WUNSCH_' + id);
  } finally { lock.releaseLock(); }
  return appWunschliste_(b, k);
}

// ── 0.9.102 (Basti 25.12.): Der Obmann gibt jedes Elternteil einmal zum Einkaufen frei ──
// Angefragt wird erst, wenn Mama oder Papa zum ersten Mal „In den Warenkorb“ tippt. Offene Anfragen stehen in der Skripteigenschaft
// SHOP_ANFRAGEN, die Entscheidung dauerhaft am Zugang (EIN_…: kauf = 'ok' | 'nein', kaufAm). Nach einem Nein geht eine neue Anfrage erst nach einer Woche.
var APP_SHOP_ANFRAGEN = 'SHOP_ANFRAGEN', APP_SHOP_ANFRAGEN_MAX = 40, APP_SHOP_NEIN_TAGE = 7;

function appShopFreigabeStand_(b) {
  var alle = appJsonProp_(APP_SHOP_ANFRAGEN), e = appEinLesen_(b.email);
  if (Object.keys(alle).some(function (k) { return alle[k].mail === b.email; })) return 'offen';
  return e.kauf === 'nein' && new Date() - new Date(e.kaufAm) < APP_SHOP_NEIN_TAGE * 864e5 ? 'nein' : '';
}
function appShopFreigabe_(b) {
  if (b.fan || !appShopFrei_(b)) return appFehler_('ROLLE', 'Der Fanshop ist für dich noch nicht freigeschaltet.');
  var k = appShopKonto_(b), eltern = appEltern_(b), neu = false;
  if (k.kauf) return appWunschliste_(b, k);
  if (!k.eltern) return appFehler_('ROLLE', 'Kaufen können nur Mama, Papa oder Mitglieder ab 16 mit eigener E-Mail-Adresse.');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var stand = appShopFreigabeStand_(b), alle = appJsonProp_(APP_SHOP_ANFRAGEN);
    if (stand === 'nein') return appFehler_('ROLLE', 'Der Obmann hat dich nicht freigegeben. Bitte melde dich direkt bei ihm.');
    if (!stand) {
      if (Object.keys(alle).length >= APP_SHOP_ANFRAGEN_MAX) return appFehler_('ZU_OFT', 'Gerade sind zu viele Anfragen offen. Bitte versuch es in ein paar Tagen nochmals.');
      alle[appZufallsToken_().slice(0, 12)] = { mail: b.email, wer: eltern.wer, kinder: eltern.kinder.map(function (x) { return x.id; }), am: appIso_(new Date()) };
      appJsonPropSetzen_(APP_SHOP_ANFRAGEN, alle);
      neu = true;
    }
  } finally { lock.releaseLock(); }
  if (neu) {
    var ids = eltern.kinder.map(function (x) { return x.id; }), jeKind = appMitgliederAlle_(SpreadsheetApp.openById(APP.OBMANN_ID)).liste.filter(function (m) { return ids.indexOf(m.id) >= 0; });
    appPushAn_(appObmannFuer_(jeKind.reduce(function (l, m) { return l.concat(m.kader); }, [])), { titel: 'Einkauf freigeben', text: 'Ein Elternteil möchte im Fanshop einkaufen. Bitte prüfen.', url: './#mitglieder', tag: 'shop-anfrage' });
  }
  return appWunschliste_(b, k);
}

/** Offene Freigaben für den Obmann: wer, E-Mail-Adresse und die Kinder mit Alter (soweit bekannt). */
function appShopAnfragen_(o) {
  var alle = appJsonProp_(APP_SHOP_ANFRAGEN), ids = Object.keys(alle);
  if (!ids.length) return [];
  var liste = appMitgliederAlle_(o).liste, heute = new Date();
  return ids.map(function (k) {
    var x = alle[k];
    return { id: k, mail: x.mail, wer: APP_ELTERN_NAME[x.wer] || 'Elternteil', am: x.am, kinder: (x.kinder || []).map(function (id) {
      var m = liste.filter(function (y) { return y.id === id; })[0];
      return m ? { kader: m.kader, name: m.vorname + ' ' + m.nachname, alter: /^\d/.test(String(m.geburtsdatum || '')) ? appAlterMindestens_(m, heute) : null } : { name: id, alter: null };
    }) };
  });
}
function appShopEntscheiden_(b, a) {
  if (!appHatRolle_(b, 'obmann') || b.nurLesen) return appFehler_('ROLLE', 'Nur für den Obmann.');
  var key = String(a.id || ''), lock = LockService.getScriptLock(), x;
  if (a.ja !== true && a.ja !== false) return appFehler_('EINGABE', 'Bitte Ja oder Nein wählen.');
  lock.waitLock(20000);
  try {
    var alle = appJsonProp_(APP_SHOP_ANFRAGEN);
    x = alle[key];
    if (!x) return appFehler_('STATUS', 'Diese Anfrage ist schon erledigt. Bitte neu laden.');
    var e = appEinLesen_(x.mail, true);
    e.kauf = a.ja ? 'ok' : 'nein'; e.kaufAm = appIso_(new Date());
    appJsonPropSetzen_(appEinKey_(x.mail), e);
    delete alle[key];
    appJsonPropSetzen_(APP_SHOP_ANFRAGEN, alle);
  } finally { lock.releaseLock(); }
  var wer = APP_ELTERN_NAME[x.wer] || 'Elternteil';
  appPushAn_([x.mail], a.ja ? { titel: 'Fanshop freigegeben', text: 'Der Obmann hat dich zum Einkaufen freigegeben.', url: './#fanshop', tag: 'shop-ok' }
    : { titel: 'Fanshop nicht freigegeben', text: 'Bitte melde dich kurz beim Obmann, dann klärt ihr das direkt.', url: './#fanshop', tag: 'shop-ok' });
  return { ok: true, text: a.ja ? wer + ' darf jetzt einkaufen.' : 'Nicht freigegeben.' };
}

// 0.9.77 (Basti 23.12.): Fan-Ansicht zum Testen für einzelne Mitglieder. Die Namen stehen wie beim Fanshop in einer Skripteigenschaft (FAN_FREI).
// Der eigene Fan-Zugang entsteht beim ersten Öffnen und folgt der Person selbst (appFanSelbst_ in Verein.gs).
function appFanFrei_(b) {
  if (b.fan) return false;
  return b.rollen.indexOf('admin') >= 0 || !!appEltern_(b) || appFreiListe_('FAN_FREI').some(function (e) { return appShopPasst_(e, b.kontoName || b.name); });
}

/** Im Editor ausführen, nachdem FAN_FREI eingetragen oder geändert wurde: zeigt im Protokoll, wer die Fan-Ansicht sieht, und übernimmt es sofort. */
function AppFanFreiPruefen() {
  var liste = appFreiListe_('FAN_FREI'), konten = appAlleBenutzer_().filter(function (u) { return u.aktiv; });
  var text = liste.map(function (e) {
    var treffer = konten.filter(function (u) { return appShopPasst_(e, u.name); });
    return (treffer.length ? '✓ ' : '✗ ') + e + ': ' + (treffer.length ? treffer.map(function (u) { return u.name; }).join(' · ') : 'kein aktiver App-Zugang mit diesem Namen');
  });
  if (!liste.length) text.push('FAN_FREI ist leer – die Fan-Ansicht sehen nur Admins.');
  appProfilCacheVerwerfen_();
  text.push('Übernommen. Wer die App offen hat, sieht die Änderung beim nächsten Start.');
  Logger.log(text.join('\n'));
  return text.join('\n');
}

/** Im Editor ausführen, nachdem SHOP_FREI eingetragen oder geändert wurde: zeigt im Protokoll, wer den Shop sieht, und übernimmt es sofort. */
function AppShopPruefen() {
  var liste = appShopListe_(), konten = appAlleBenutzer_().filter(function (u) { return u.aktiv; }), text = [];
  if (!liste.length) text.push('SHOP_FREI ist leer – den Shop sehen nur Admins.');
  liste.forEach(function (e) {
    var treffer = konten.filter(function (u) { return appShopNamen_(u).some(function (n) { return appShopPasst_(e, n); }); });
    text.push((treffer.length ? '✓ ' : '✗ ') + e + ': ' + (treffer.length ? treffer.map(function (u) { return u.name; }).join(' · ') : 'kein aktiver App-Zugang mit diesem Namen'));
  });
  appProfilCacheVerwerfen_();
  text.push('Übernommen. Wer die App offen hat, sieht die Änderung beim nächsten Start.');
  Logger.log(text.join('\n'));
  return text.join('\n');
}

/** Tab "Trainer" führt Namen als "Nachname Vorname" → Vorname = letztes Wort. */
function appVorname_(name) {
  var teile = String(name).trim().split(/\s+/);
  return teile.length > 1 ? teile[teile.length - 1] : teile[0];
}

// ───────────────────────────── Phase B: Lesen ─────────────────────────────

var APP_CACHE_SEK = 300;   // gelesene Daten 5 Minuten zwischenspeichern

/**
 * Termine ab heute (Standard 42 Tage) plus Rückblick der letzten APP_RUECKBLICK_TAGE Tage.
 * Obmann-Ansicht (alle=true): alle Termine. Trainer-Ansicht: Termine, in denen ich Haupttrainer:in, Vertretung
 * oder Assistenz bin, plus Termine der gewählten Kader, plus (wenn eingeschaltet) Co-Trainings.
 * Spieler-Ansicht (spieler=true): Termine der Kader, in denen ich spiele, mit meiner Zu-/Absage.
 * Jeder Termin bringt seine Trainer:innen mit Funktion mit; Einsätze (Vertretung, Assistenz) aus "App-Einsätze".
 */
function appTermine_(b, a) {
  var tage = Math.min(Math.max(Number(a.tage) || 42, 1), 120);
  if (a.bisEnde) { var sb = appSaisonBeginn_(appHeute_()); tage = Math.max(tage, Math.round((new Date(sb.getFullYear() + 1, 7, 31) - appHeute_()) / 86400000)); }   // 0.9.70: Zeitstrahl, bis 31. August
  var alle = !!a.alle && appHatRolle_(b, 'obmann');
  var spieler = !alle && !!a.spieler && appHatRolle_(b, 'spieler');
  var saison = !!a.saison;   // Rückblick ab 1. September statt 14 Tage
  var key = 'tm:' + appHash_(appGen_() + '|' + b.email + '|' + b.name + '|' + tage + '|' + alle + '|' + spieler + '|' + saison + '|' + b.kader.join(',') + '|' + b.coTrainings + '|' + b.spielt.join(','));
  var c = APP_AKTION === 'aufwaermen' ? null : appCacheLesen_(key);   // 0.9.62: Aufwärmen erneuert
  if (c) return c;

  var o = appDatei_();
  var heute = appHeute_(), bis = new Date(heute.getTime() + tage * 86400000);
  var ab14 = new Date(heute.getTime() - APP_RUECKBLICK_TAGE * 86400000);
  var ab = saison ? appSaisonBeginn_(heute) : ab14;
  if (ab > ab14) ab = ab14;
  var name = appNorm_(b.name);
  var funktionen = appBasis_('fk', function () { return appTrainingsFunktionen_(o); });   // 0.9.32: gemeinsam zwischengespeichert
  var einsaetze = appBasis_('es', function () { return appEinsaetze_(o); }), zusagen = appZusagenLesen_(o, saison);
  var kaderAlle = {};
  var rueckblick = [], pool = [];   // pool (0.9.104): alle, die irgendwo noch nicht geantwortet haben, je Person einmal
  var tmZeilen = appTabZeilen_(o, 'Termine', 17);
  var belegt = appBelegtFunktion_(tmZeilen, funktionen, einsaetze);
  var vertretung = !spieler && typeof appVertretungen_ === 'function' ? appVertretungen_(o) : null;   // 0.9.84
  var ferienVorlagen = typeof appFerienVorlagen_ === 'function' ? appFerienVorlagenVorrat_(o) : [];   // 0.9.59: Farbe aus dem Tab Trainings
  var mixedDarf = !spieler && typeof appMixedDarf_ === 'function' && appMixedDarf_(b);   // 0.9.108 (Basti 26.12.): alle Trainer:innen und der Obmann
  var reihen = mixedDarf ? appReihen_() : {};
  var archivZ = saison && typeof appArchivZeilen_ === 'function' ? appArchivZeilen_('Termine') : [];
  if (archivZ.length) {   // 0.9.38: „Alle Termine ab 1. September“ mit Archiv
    var archivIds = {};
    archivZ.forEach(function (z) { archivIds[z[0]] = true; });
    tmZeilen = archivZ.concat(tmZeilen.filter(function (z) { return !archivIds[z[0]]; }));
  }
  var termine = tmZeilen.map(function (z) {
    return { id: z[0], datum: appIsoAusDe_(z[1]), tag: z[2], beginn: z[3], ende: z[4], training: z[5], kader: z[6],
      ort: z[7], halle: z[8], haupt: z[9], weitere: z[10], status: z[11] || 'geplant', grund: z[12], hinweis: z[13], quelle: z[14], geaendertVon: z[15] };
  }).filter(function (t) {
    if (!t.datum) return false;
    if (/^Ferientraining/i.test(t.quelle)) { t.ferientraining = true; t.farbe = appFerienFarbe_(ferienVorlagen, t.training, t.kader); }   // 0.9.59
    if (t.status === 'entfällt' && /^Training gibt es /.test(t.grund)) return false;   // 0.9.112: außerhalb des Zeitraums einer Serie
    var mixedApp = mixedDarf && appTerminAusApp_(t.quelle), mixedMein = mixedApp && appMixedMeins_(b, t);   // in der App angelegt: selbst oder (Mixed) vom Mixed-Team
    var sp = appSpielerTraining_(t), ausApp = appTerminAusApp_(t.quelle), zusatz = APP_ZUSATZ_RE.test(t.quelle), regel = t.quelle === 'Regel';
    if (appNurKader_(t.training, t.tag, t.beginn, t.quelle)) t.nurKader = true;
    delete t.quelle;
    appListe_(t.kader).forEach(function (k) { kaderAlle[k] = true; });
    var d = appDatum_(t.datum);
    if (d < ab || d > bis) return false;
    var vergangen = d < heute;
    t.trainer = sp && ausApp ? appTrainerOhneFunktion_(t) : funktionen[appTrainingsSchluessel_(t.training, t.tag, t.beginn)] || appTrainerOhneFunktion_(t);
    // Haupttrainer:in steht im Termin selbst (kann von Hand geändert sein) → immer daraus
    var hauptAlle = appHauptAlle_(t.trainer, t.haupt);   // 0.9.125: bei Mixed auch mehrere
    t.trainer = hauptAlle.map(function (n) { return { funktion: 'Haupttrainer:in', name: n }; }).concat(t.trainer.filter(function (x) { return x.funktion !== 'Haupttrainer:in'; }))
      .filter(function (x) { return x.name; });
    if (sp) t.trainer.forEach(function (x) { x.funktion = 'Verantwortlich 🔑'; });   // 0.9.18: Schlüssel als Emoji (Basti)
    var e = einsaetze[t.id] || {};
    t.gefuehrtVon = e.gefuehrtVon || '';
    t.assistenz = e.assistenz || [];
    // 2. Trainer:in an diesem Tag: nur wer in der App eingetragen ist (0.9.54, Basti: keine Voreinstellung); der Plan ist bloß ein Hinweis („–“ = niemand)
    t.zweitGeplant = e.zweit === APP_ZWEIT_OHNE ? '' : (t.trainer.filter(function (x) { return x.funktion === APP_ZWEIT; })[0] || {}).name || '';
    if (!e.zweit && t.gefuehrtVon && appNorm_(t.gefuehrtVon) === appNorm_(t.zweitGeplant)) {   // leitet heute selbst
      t.zweitGeplant = ''; t.trainer = t.trainer.filter(function (x) { return x.funktion !== APP_ZWEIT; });
    }
    if (e.zweit) t.trainer = t.trainer.filter(function (x) { return x.funktion !== APP_ZWEIT; }).concat(e.zweit === APP_ZWEIT_OHNE ? [] : [{ funktion: APP_ZWEIT, name: e.zweit }]);
    t.zweit = e.zweit === APP_ZWEIT_OHNE ? '' : e.zweit || '';
    // 0.9.18: runde Köpfe (Profilbild, Spitzname) auch für Trainer:innen – Name → { k, n }
    if (typeof appTrainerKopf_ === 'function') {
      t.trainerKoepfe = {};
      t.trainer.map(function (x) { return x.name; }).concat([t.gefuehrtVon], t.assistenz).filter(String)
        .forEach(function (n) { var kp = appTrainerKopf_(n); if (kp) t.trainerKoepfe[n] = kp; });
    }
    t.leitung = t.gefuehrtVon || t.haupt;
    t.spielerTraining = sp;
    var ich = t.trainer.filter(function (x) { return appNorm_(x.name) === name; }).map(function (x) { return x.funktion; });
    var binHaupt = hauptAlle.some(function (n) { return appNorm_(n) === name; }), binErste = appNorm_(t.haupt) === name;
    var binLeitung = appNorm_(t.leitung) === name;
    var binErsatz = !!t.gefuehrtVon && appNorm_(t.gefuehrtVon) === name;
    var binAssistenz = t.assistenz.some(function (n) { return appNorm_(n) === name; });
    if (binErsatz) ich.push('Vertretung');
    if (binAssistenz) ich.push('Assistenz');
    var kaderTreffer = appListe_(t.kader).some(function (k) { return b.kader.indexOf(k) >= 0; });
    var spielTreffer = appTerminGruppen_(t).some(function (k) { return b.spielt.indexOf(k) >= 0; });
    t.grundAnzeige = sp && ich.length ? 'verantwortlich' : binHaupt ? 'haupt' : binErsatz ? 'ersatz' : binAssistenz ? 'assistenz'
      : ich.length && b.coTrainings ? 'co' : kaderTreffer || mixedMein ? 'kader' : '';
    // Obmann: alle; ist schon jemand dazu eingeteilt, bleibt ihm „Termin bearbeiten“
    if (mixedApp && !vergangen && (mixedMein || binHaupt || (sp && ich.length) || (appHatRolle_(b, 'obmann') && (zusatz ? !e.gefuehrtVon : !appFerienFest_(e, t.haupt))))) t.kannMixed = true;
    if (regel && mixedDarf && !vergangen) { var rh = reihen[appTrainingsSchluessel_(t.training, t.tag, t.beginn)]; if (rh && rh.von && (appHatRolle_(b, 'obmann') || appNorm_(rh.von) === name)) t.kannReihe = true; }   // 0.9.112: Serie wieder löschen
    t.meineFunktion = ich.join(', ');
    t.meins = spieler ? spielTreffer : !!t.grundAnzeige;
    var geplant = t.status === 'geplant';
    var offen = geplant && !vergangen && !spieler;
    var obmannDarf = alle && appHatRolle_(b, 'obmann') && !b.nurLesen;
    t.kannAbsagen = geplant && !vergangen && !t.gefuehrtVon && ((binHaupt && !spieler) || obmannDarf || (sp && ich.length > 0));   // Obmann: 0.9.75
    t.kannZuruecknehmen = !vergangen && t.status === 'abgesagt' && (obmannDarf || appNorm_(t.geaendertVon) === name);
    t.kannTrotzdem = !vergangen && !spieler && binErste && !sp && t.status === 'entfällt' && /^Feiertag/.test(t.grund);
    t.trotzdemGesetzt = !vergangen && !spieler && binErste && !sp && geplant && /^Findet trotz /.test(t.grund) && appNorm_(t.geaendertVon) === name;
    // 0.9.7: Vertretung auch rückwirkend (vergangene Trainings) – Haupttrainer:in oder Obmann (Ansicht Obmann)
    // 0.9.32: abgesagt/entfallen, aber doch durchgeführt – rückwirkend (heute oder früher), auch ohne Anmeldungen (Basti 18.12.)
    t.kannDurchfuehren = !spieler && (t.status === 'abgesagt' || t.status === 'entfällt') && d <= heute && (obmannDarf || binHaupt || (sp && ich.length > 0));
    t.kannErsatz = geplant && !spieler && !sp && (binHaupt || obmannDarf);
    t.kannZweit = t.kannErsatz;   // 0.9.53
    if (vertretung && !spieler && geplant && !t.gefuehrtVon && !sp && !vergangen && !appTerminBegonnen_(t)) {   // 0.9.84
      var vs = vertretung[t.id];
      if (vs && vs.status === 'offen') t.vertretungGesucht = { von: vs.von, text: vs.text };
      t.kannVertretung = binHaupt || obmannDarf;
    }
    t.kannBearbeiten = offen && !ausApp && (binHaupt || (sp && ich.length > 0));   // 0.9.75 (Basti 23.12.): Zeit und Ort des eigenen Ferientrainings; 0.9.142 (Basti 1.1.): auch Standardtrainings, einzeln oder alle künftigen
    t.kannErsatzEntfernen = geplant && !spieler && !!t.gefuehrtVon && (binHaupt || obmannDarf || appNorm_(e.geaendertVon) === name);
    t.kannAssistenz = !spieler && !sp && geplant && binLeitung && appTerminBegonnen_(t) && d >= ab14;
    if (t.kannErsatz || t.kannAssistenz) t.belegt = belegt(t);   // 0.9.53: wer zur selben Zeit ein anderes Training leitet
    // Zu-/Absagen: Spieler:in sieht die eigene Antwort, Trainer:innen/Obmann die Liste
    var zs = appZusagenVoll_(o, t, zusagen[t.id] || []);   // 0.9.67: samt automatischer Zusagen
    if (t.status === 'geplant') t.standard = appStandardFuer_(o, t);
    // 0.9.81 (Basti 24.12.): auch in der Traineransicht, wenn man in dieser Gruppe selbst spielt
    if (spieler || (!alle && spielTreffer && appHatRolle_(b, 'spieler'))) {
      var meine = appMeineAntwort_(zs, b);
      t.meineAntwort = meine ? meine.antwort : '';
      if (meine && meine.auto) t.meineAuto = true;
      t.meinKommentar = meine ? meine.kommentar : '';
      t.meinGrund = meine ? meine.grund : '';
      t.kannZusagen = !vergangen && t.status === 'geplant' && !appTerminBegonnen_(t);
      if (typeof appRegelInfo_ === 'function') appRegelInfo_(t, b, zs, zusagen);   // 0.9.14: Frist, Ampel, Min/Max
      // Ab diesem Zeitpunkt (ms) braucht die Absage einer angemeldeten Person einen Grund; die App prüft beim Tippen, der Server beim Speichern
      if (t.kannZusagen && t.beginn && !appIstNurGast_(b)) t.grundAb = Math.floor(Date.now() / 60000 + appAbsageGrundAb_(t) - appJetztMin_()) * 60000;
    }
    t.pflicht = appPflichtTraining_(t.training);   // 0.9.34
    if (zs.length && (alle || spieler || t.grundAnzeige)) t.zusagen = appZusagenListe_(zs, !spieler);
    // 0.9.47: Trainer:in dieses Trainings bzw. Obmann darf Zu-/Absagen umtragen (ab dem Rückblick von 14 Tagen)
    if (!spieler && geplant && d >= ab14 && (obmannDarf || binHaupt || binErsatz || binAssistenz || ich.length)) {
      var frei = appPool_(o, t, zs, t.standard, pool);   // 0.9.104
      if (frei && frei.length) t.pool = frei;
      if (zs.length || t.pool) t.kannUmtragen = true;
    }
    t.vergangen = vergangen;
    delete t.weitere;
    delete t.geaendertVon;
    var zeigen = alle || t.meins;
    if (vergangen) {
      // Rückblick: Obmann alles, Trainer:innen nur, wo sie geführt oder assistiert haben bzw. Assistenz eintragen können
      if (alle || (!spieler && (binLeitung || binAssistenz)) || (saison && t.meins)) rueckblick.push(t);
      return false;
    }
    return zeigen;
  });
  // Turniertage aus dem Jahreskalender
  var modus = alle ? 'obmann' : spieler ? 'spieler' : 'trainer';
  appTurniere_(o, b, ab, bis, einsaetze, modus).forEach(function (t) {
    // 0.9.8: Zu-/Absage auch für Turniere
    var zs = appZusagenVoll_(o, t, zusagen[t.id] || []);
    t.standard = appStandardFuer_(o, t);
    t.pflicht = appPflichtKader_(t.kader, o);   // 0.9.34: Turnier gilt als Pflicht, wenn ein Training dieses Kaders Begründung verlangt
    if (modus === 'spieler' || (modus === 'trainer' && b.spielt.indexOf(t.kader) >= 0 && appHatRolle_(b, 'spieler'))) {   // 0.9.81
      var meine = appMeineAntwort_(zs, b);
      t.meineAntwort = meine ? meine.antwort : '';
      if (meine && meine.auto) t.meineAuto = true;
      t.meinGrund = meine ? meine.grund : '';
      t.kannZusagen = !t.vergangen && appSpieltagDabei_(o, b, t.kader);
    }
    if (zs.length) t.zusagen = appZusagenListe_(zs, modus !== 'spieler');
    if (modus !== 'spieler' && appDatum_(t.datum) >= ab14 && ((modus === 'obmann' && !b.nurLesen) || t.grundAnzeige === 'haupt' || t.grundAnzeige === 'assistenz' || appNorm_(t.gefuehrtVon) === name)) {   // 0.9.47
      var frei = appPool_(o, t, zs, t.standard, pool);   // 0.9.104
      if (frei && frei.length) t.pool = frei;
      if (zs.length || t.pool) t.kannUmtragen = true;
    }
    if (!t.vergangen) termine.push(t);
    else if (modus === 'obmann' || (modus === 'trainer' && (t.kannAbsolviert || t.grundAnzeige === 'assistenz')) || (saison && t.meins)) rueckblick.push(t);
  });
  // Vereins-Veranstaltungen (Tab „App-News“, Art Veranstaltung) – für alle bzw. die genannten Kader
  appVeranstaltungsTermine_(o, b, ab, bis, modus, zusagen, pool).forEach(function (t) {
    if (!t.vergangen) termine.push(t);
    else if (modus === 'obmann' || saison) rueckblick.push(t);
  });
  // 0.9.8: Buffet-Dienste an Heimspieltagen (Verein.gs)
  appBuffetTermine_(o, b, ab, bis, modus).forEach(function (t) {
    if (!t.vergangen) termine.push(t);
    else if (modus === 'obmann' || saison) rueckblick.push(t);
  });
  if (typeof appAnfrageTermine_ === 'function') appAnfrageTermine_(o, b, bis, modus).forEach(function (t) { termine.push(t); });   // 0.9.113: wartet auf den Obmann, ausgegraut
  var sortieren = function (x, y) { return (x.datum + x.beginn).localeCompare(y.datum + y.beginn); };
  termine.sort(sortieren);
  rueckblick.sort(sortieren).reverse();

  var sperren = appTabZeilen_(o, 'Sperren', 5).map(function (z) {
    return { datum: appIsoAusDe_(z[0]), halle: z[1], von: z[2], bis: z[3], grund: z[4] };
  }).filter(function (s) { return s.datum && appDatum_(s.datum) >= heute && appDatum_(s.datum) <= bis; });

  var ferien = appTabZeilen_(o, 'Ferien', 3).map(function (z) {
    return { name: z[0], von: appIsoAusDe_(z[1]), bis: appIsoAusDe_(z[2]) };
  }).filter(function (f) { return f.von && f.bis && appDatum_(f.bis) >= heute && appDatum_(f.von) <= bis; });

  var r = { ok: true, alle: alle, spieler: spieler, saison: saison, rueckblickAb: appIso_(ab), von: appIso_(heute), bis: appIso_(bis), termine: termine, rueckblick: rueckblick,
    sperren: sperren, ferien: ferien,
    kaderListe: Object.keys(kaderAlle).sort(function (x, y) { return x.localeCompare(y, 'de'); }),
    auswahl: { kader: b.kader, coTrainings: b.coTrainings, spielt: b.spielt }, stand: new Date().toISOString() };
  if (pool.length) r.pool = pool.map(function (p) { return { k: p.k, n: p.n }; });
  if (!spieler && (appHatRolle_(b, 'trainer') || alle)) {
    r.trainerListe = appBasis_('td', function () { return appTrainerDateien_(o).liste; });
    var gruppen = appBasis_('tg', function () { return appTrainerGruppen_(o); });   // 0.9.54: wer steht wo zur Auswahl
    if (mixedDarf) {   // „+ Termin“, fragen (0.9.113): bezahlte Termine und Serien bestätigt der Obmann
      r.mixed = appMixedAuswahl_(o); r.mixed.fragen = !appHatRolle_(b, 'obmann');
      r.spieltag = appSpieltagAuswahl_(o, b);   // 0.9.120: „+ Termin“ fragt zuerst „Training“ oder „Spieltag“
      r.anfragen = appAnfragenListe_(o, b, modus === 'obmann');
    }
    if (typeof appTeameventDarf_ === 'function' && appTeameventDarf_(b)) r.teamevent = { bis: appIso_(appTeameventBis_()) };   // 0.9.78: „+ Teamevent“
    r.assistentenListe = gruppen.assistenten;
    r.ohneTraining = gruppen.ohne;
    r.trainerKoepfe = {};   // 0.9.53: Profilbilder für die Auswahl von Ersatz, 2. Trainer:in und Assistenz
    if (typeof appTrainerKopf_ === 'function') r.trainerListe.forEach(function (n) { var kp = appTrainerKopf_(n); if (kp) r.trainerKoepfe[n] = kp; });
  }
  appCacheSchreiben_(key, r);
  return r;
}

var APP_ZWEIT = '2. Trainer:in', APP_ZWEIT_OHNE = '–';

/**
 * 0.9.53: Wer leitet zur selben Zeit ein anderes geplantes Training (Haupttrainer:in bzw. Vertretung, 2. Trainer:in)?
 * zeilen = Tab „Termine“ als Anzeigewerte. Ergebnis: Funktion (t) → { Name: Training }.
 */
function appBelegtFunktion_(zeilen, funktionen, einsaetze) {
  var jeTag = null;
  return function (t) {
    if (!jeTag) {
      jeTag = {};
      zeilen.forEach(function (z) {
        if (!z[0] || (z[11] || 'geplant') !== 'geplant') return;
        var iso = appIsoAusDe_(z[1]), e = einsaetze[z[0]] || {};
        if (!iso) return;
        var alle = funktionen[appTrainingsSchluessel_(z[5], z[2], z[3])] || [], plan = alle.filter(function (x) { return x.funktion === APP_ZWEIT; }).map(function (x) { return x.name; });
        var zweit = e.zweit === APP_ZWEIT_OHNE ? [] : e.zweit ? [e.zweit] : plan, mit = appHauptAlle_(alle, z[9]).slice(1);
        (jeTag[iso] = jeTag[iso] || []).push({ id: z[0], von: appZeitText_(z[3]), bis: appZeitText_(z[4]), training: z[5], namen: [e.gefuehrtVon || z[9]].concat(mit, zweit).filter(String) });
      });
    }
    var von = appZeitText_(t.beginn), bis = appZeitText_(t.ende), r = {};
    (jeTag[t.datum] || []).forEach(function (x) { if (x.id !== t.id && x.von < bis && von < x.bis) x.namen.forEach(function (n) { r[n] = x.training; }); });
    return r;
  };
}

var APP_FUNKTIONEN = [
  ['Haupttrainer:in', 'Haupttrainer:in'], ['2.Trainer:in', '2. Trainer:in'], ['1.Ersatztrainer', 'Ersatztrainer:in'],
  ['Assistent 1', 'Assistent:in'], ['Assistent 2', 'Assistent:in']
];

/** Tab "Trainings" der Obmann-Datei: je Training/Tag/Beginn die Trainer:innen mit Funktion. */
function appTrainingsFunktionen_(o) {
  var s = o.getSheetByName('Trainings'), map = {};
  if (!s) return map;
  var v = s.getDataRange().getDisplayValues(), kz = -1;
  for (var i = 0; i < Math.min(v.length, 8); i++) if (v[i].indexOf('Haupttrainer:in') >= 0) { kz = i; break; }
  if (kz < 0) return map;
  var h = v[kz].map(function (x) { return String(x).trim(); }), c = function (n) { return h.indexOf(n); };
  v.slice(kz + 1).forEach(function (z) {
    if (c('Training') < 0 || !String(z[c('Training')]).trim()) return;
    var liste = [];
    APP_FUNKTIONEN.forEach(function (f) {
      var n = c(f[0]) >= 0 ? String(z[c(f[0])]).trim() : '';
      // 0.9.125: Bei Mixed können im Tab mehrere Haupttrainer:innen und 2. Trainer:innen stehen („A, B“)
      (f[0] === 'Haupttrainer:in' || f[0] === '2.Trainer:in' ? appListe_(n) : [n]).forEach(function (x) { if (x) liste.push({ funktion: f[1], name: x }); });
    });
    map[appTrainingsSchluessel_(z[c('Training')], z[c('Tag')], z[c('Beginn')])] = liste;
  });
  return map;
}

/**
 * 0.9.125 (Basti 27.12.): Mehrere Haupttrainer:innen bei Mixed. Im Tab Termine steht die erste in „Haupttrainer:in“ (an ihr hängen Vertretung und
 * Stunden), die übrigen unter „Weitere“. → alle Namen, die erste ist die aus dem Termin. plan = Eintrag aus appTrainingsFunktionen_.
 */
function appHauptAlle_(plan, haupt) {
  var weitere = (plan || []).filter(function (x) { return x.funktion === 'Haupttrainer:in'; }).slice(1).map(function (x) { return x.name; });
  return [String(haupt || '').trim()].concat(weitere.filter(function (n) { return appNorm_(n) !== appNorm_(haupt); })).filter(String);
}
/** Ist b bei dieser Termin-Zeile (w = Werte) Haupttrainer:in, allein oder gemeinsam mit anderen? */
function appIstHaupt_(o, w, b) {
  if (appNorm_(w[9]) === appNorm_(b.name)) return true;
  if (appTerminAusApp_(w[14])) return false;
  return appHauptAlle_(appTrainingsFunktionen_(o)[appTrainingsSchluessel_(w[5], w[2], appZeitText_(w[3]))], w[9]).some(function (n) { return appNorm_(n) === appNorm_(b.name); });
}

function appTrainingsSchluessel_(training, tag, beginn) {
  var m = String(beginn || '').match(/(\d{1,2})[:.](\d{2})/);
  return appNorm_(training) + '|' + String(tag || '').trim().slice(0, 2).toLowerCase() + '|' + (m ? ('0' + m[1]).slice(-2) + m[2] : '');
}

/** Ersatz, falls das Training im Tab "Trainings" nicht (mehr) gefunden wird: Weitere ohne genaue Funktion. */
function appTrainerOhneFunktion_(t) {
  return appListe_(t.weitere).map(function (n) { return { funktion: 'Co-Trainer:in', name: n }; });
}

/**
 * Eigene Auswahl speichern in der eigenen Zeile von "App-Benutzer": Kader (F) und Co-Trainings (H) für die
 * Trainer-Ansicht, "Spielt in" (I) für die Spieler-Ansicht. Nur mitgeschickte Teile werden geändert.
 */
function appEinstellungen_(b, a) {
  var o = SpreadsheetApp.openById(APP.OBMANN_ID);
  var bekannt = {};
  appZeilen_(o, 'Termine', 7).forEach(function (z) { bekannt[z[5]] = true; appListe_(z[6]).forEach(function (k) { bekannt[k] = true; }); });
  var nurBekannt = function (x) { return (Array.isArray(x) ? x : []).map(String).filter(function (k) { return bekannt[k]; }); };
  var trainerTeil = Array.isArray(a.kader), spielerTeil = Array.isArray(a.spielt);
  var kader = trainerTeil ? nurBekannt(a.kader) : b.kader, co = trainerTeil ? !!a.coTrainings : b.coTrainings;
  var spielt = spielerTeil ? nurBekannt(a.spielt) : b.spielt;
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var s = appTab_(APP.TAB_BENUTZER);
    appKopfSpalte_(s, 8, 'Co-Trainings');
    if (spielerTeil) appKopfSpalte_(s, 9, 'Spielt in');
    // Zeile erneut prüfen (könnte sich seit dem Lesen verschoben haben)
    if (appEmail_(s.getRange(b.zeile, 3).getValue()) !== b.email) return appFehler_('SERVER', 'Bitte nochmals versuchen.');
    if (trainerTeil) {
      s.getRange(b.zeile, 6).setValue(kader.join(', '));
      s.getRange(b.zeile, 8).insertCheckboxes().setValue(co);
    }
    if (spielerTeil) s.getRange(b.zeile, 9).setValue(spielt.join(', '));
  } finally {
    lock.releaseLock();
  }
  return { ok: true, auswahl: { kader: kader, coTrainings: co, spielt: spielt } };
}

/** Kopfzelle einer nachträglich ergänzten Spalte im Vereinslayout (legt die Spalte an, falls sie fehlt). */
function appKopfSpalte_(s, spalte, text) {
  if (s.getMaxColumns() < spalte) s.insertColumnsAfter(s.getMaxColumns(), spalte - s.getMaxColumns());
  if (String(s.getRange(2, spalte).getValue()).trim() === text) return;
  s.getRange(2, spalte).setValue(text).setBackground(APP.FARBE.gruen).setFontColor('#FFFFFF').setFontWeight('bold')
    .setFontFamily('Calibri').setFontSize(10).setHorizontalAlignment('center');
  s.getRange(1, spalte).setBackground(APP.FARBE.schwarz);
}


/** Monatszeilen (3–14) aus dem Tab Gesamtübersicht einer Trainerdatei. */
function appPraeMonate_(s) {
  var w = s.getRange(1, 1, 15, Math.min(s.getLastColumn(), 40)).getDisplayValues();
  var kopf = w[1].map(function (x) { return String(x).trim(); });
  var sp = function (n) { return kopf.indexOf(n); };
  var saison = String(w[0][0]).trim();                       // z. B. 2026/27
  var startJahr = Number(saison.slice(0, 4)) || appHeute_().getFullYear();

  // Kader-Spaltenpaare: Zeile 1 Name, Zeile 2 "Trainings" | "Stunden"
  var kader = [];
  for (var k = 3; k < kopf.length - 1; k++) {
    if (kopf[k] === 'Trainings' && kopf[k + 1] === 'Stunden' && String(w[0][k]).trim() && String(w[0][k]).trim() !== 'Trainings') {
      kader.push({ name: String(w[0][k]).trim(), i: k });
    }
  }
  var ja = function (x) { return String(x).toUpperCase() === 'TRUE'; };
  var monate = [];
  for (var z = 2; z < 14; z++) {
    var r = w[z], nr = Number(r[0]);
    if (!nr) continue;
    monate.push({
      nr: nr, jahr: nr >= 9 ? startJahr : startJahr + 1, name: r[1],
      stunden: r[sp('Gesamtstunden')], einheiten: r[sp('Einheiten')], trainingstage: r[sp('Trainingstage')],
      turniertage: r[sp('Turniertage')], turnierbetrag: r[sp('Turnierbetrag')], lohn: r[sp('Lohn/Monat')],
      gesendet: ja(r[sp('gesendet')]), freigegeben: ja(r[sp('freigegeben')]), ueberwiesen: ja(r[sp('Überwiesen')]),
      status: String(r[sp('Status')] || '').replace(/^[–-]$/, ''),
      kader: kader.map(function (kd) { return { name: kd.name, trainings: r[kd.i], stunden: r[kd.i + 1] }; })
        .filter(function (kd) { return Number(kd.trainings) > 0; })
    });
  }
  return { w: w, sp: sp, saison: saison, monate: monate };
}

/** Stunden, Lohn und PRAE-Status je Monat aus der eigenen Trainerdatei (Tab Gesamtübersicht, Zeilen 3–14). */
function appPrae_(b) {
  if (!b.trainerDatei) return appFehler_('KEINE_DATEI', 'Für dich ist keine Trainerdatei hinterlegt.');
  var key = 'pr:' + appHash_(b.email);
  var c = appCacheLesen_(key);
  if (c) return c;

  var t = SpreadsheetApp.openById(b.trainerDatei);
  var s = t.getSheetByName('Gesamtübersicht');
  if (!s) return appFehler_('DATEI', 'Tab „Gesamtübersicht“ in deiner Trainerdatei nicht gefunden.');
  if (typeof appFerienMarkenSelbst_ === 'function') appFerienMarkenSelbst_(b, t);   // 0.9.75
  var m0 = appPraeMonate_(s), w = m0.w, sp = m0.sp, monate = m0.monate;
  var summe = w[14];
  var erg = { ok: true, saison: m0.saison, monate: monate,
    summe: { stunden: summe[sp('Gesamtstunden')], lohn: summe[sp('Lohn/Monat')], turnierbetrag: summe[sp('Turnierbetrag')] },
    stand: new Date().toISOString() };

  var ue = t.getSheetByName('Übermittlungen');
  if (ue && ue.getLastRow() >= 2) {
    var h = ue.getRange(1, 1, 1, ue.getLastColumn()).getDisplayValues()[0];
    var zeilen = ue.getRange(2, 1, ue.getLastRow() - 1, ue.getLastColumn()).getDisplayValues();
    var col = function (n) { return h.indexOf(n); };
    erg.uebermittlungen = zeilen.filter(function (r) { return r[0]; }).map(function (r) {
      return { jahr: Number(r[col('Jahr')]), monat: Number(r[col('Monat')]), status: r[col('Status')], am: r[col('Übermittelt am')],
        summe: r[col('Summe')], begruendung: r[col('Begründung')], ueberwiesenAm: r[col('Überwiesen am')] };
    });
  }
  // 0.9.131: Nach dem Saisonwechsel fehlen in der Datei die Monate der vorigen Saison. Was davon noch nicht überwiesen ist (immer der August), kommt aus der Sicherung.
  try {
    var heute = appHeute_(), alt = appStundenDatei_(t, new Date(appSaisonBeginn_(heute).getTime() - 864e5));
    if (alt !== t) {
      var a0 = appPraeMonate_(alt.getSheetByName('Gesamtübersicht'));
      var offen = a0.monate.filter(function (m) {
        var u = (erg.uebermittlungen || []).filter(function (x) { return x.jahr === m.jahr && x.monat === m.nr; })[0];
        m.ueberwiesen = !!(u && String(u.ueberwiesenAm || '').trim()); m.status = m.ueberwiesen ? 'überwiesen' : u ? u.status : '';
        m.gesendet = !!u && u.status !== APP_ST.ZURUECK; m.freigegeben = !!u && u.status === APP_ST.FREI;
        return m.status || appZahlAnzeige_(m.lohn) > 0 ? !m.ueberwiesen || (m.nr === 8 && heute.getMonth() >= 8 && heute.getMonth() < 10) : false;
      });
      if (offen.length) erg.vorsaison = { saison: a0.saison, monate: offen };
    }
  } catch (x) { console.error('PRAE Vorsaison: ' + (x && x.message || x)); }
  // 0.9.47: bisher geleistet, genau bis gestern (abgeschlossene Monate + gehaltene Tage des laufenden Monats)
  try { var bis = appPraeBisher_(t, b, monate); if (bis) erg.bisher = bis; } catch (x) { console.error('PRAE bisher: ' + (x && x.message || x)); }
  appCacheSchreiben_(key, erg);
  return erg;
}

/** Zahl aus einer Anzeige: "1.234,50 €" → 1234.5 */
function appZahlAnzeige_(x) {
  if (typeof x === 'number') return x;
  return Number(String(x || '').replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.')) || 0;
}
/** Stunden aus einer Anzeige: "10:30" → 10.5, "10,5" → 10.5 */
function appStundenAnzeige_(x) {
  if (typeof x === 'number') return x;
  var m = String(x || '').match(/(\d+):(\d{2})/);
  return m ? Number(m[1]) + Number(m[2]) / 60 : appZahlAnzeige_(x);
}

/**
 * 0.9.47: Stunden und Ertrag bis gestern. Der laufende Monat kommt aus der Monatsansicht der Trainerdatei; die muss dafür
 * kurz auf den Monat gestellt werden – deshalb eigener Zwischenspeicher (3 h, eigene Änderungen verwerfen ihn).
 * null = gerade nicht ermittelbar (z. B. Datei in Benutzung) → die App zeigt dann die abgeschlossenen Monate.
 */
function appPraeBisher_(ss, b, monate) {
  var heute = appHeute_(), jahr = heute.getFullYear(), monat = heute.getMonth() + 1;
  var stunden = 0, lohn = 0, laufend = false;
  monate.forEach(function (m) {
    if (m.jahr === jahr && m.nr === monat) laufend = true;
    if (m.jahr * 12 + m.nr >= jahr * 12 + monat) return;
    stunden += appStundenAnzeige_(m.stunden); lohn += appZahlAnzeige_(m.lohn);
  });
  if (laufend && heute.getDate() > 1) {
    var key = 'prb:' + appHash_(b.email), tag = appIso_(heute), c = appCacheLesen_(key);
    if (!c || c.tag !== tag) {
      var lock = LockService.getScriptLock();
      if (!lock.tryLock(4000)) return null;
      try { var liste = appPraeSnapshot_(ss, monat, jahr, true).liste; } finally { lock.releaseLock(); }
      c = { tag: tag, stunden: 0, lohn: 0 };
      liste.forEach(function (x) { if (x.datum < tag) { c.stunden += x.stunden; c.lohn += x.betrag; } });
      appCacheSchreiben_(key, c, 10800);
    }
    stunden += c.stunden; lohn += c.lohn;
  }
  return { stunden: Math.round(stunden * 100) / 100, lohn: Math.round(lohn * 100) / 100, bis: appIso_(heute) };
}

/** Obmann: PRAE-Matrix (Tab Eingang + Trainer) und Budget-Kennzahlen (Obmann-Gesamtübersicht). */
function appObmann_(b) {
  if (!appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Nur für Obmann / Vorstand.');
  var c = appCacheLesen_('obm');
  if (c) return c;
  var o = SpreadsheetApp.openById(APP.OBMANN_ID);

  // Trainer:innen mit Datei
  var tr = o.getSheetByName(APP.TAB_TRAINER).getDataRange().getDisplayValues();
  var trainer = tr.slice(1).filter(function (r) { return r[0] === 'Aktiv' && String(r[5]).trim(); })
    .map(function (r) { return String(r[3]).trim(); });

  // Einreichungen: letzte Zeile je Trainer:in und Monat gilt
  var ein = o.getSheetByName('Eingang'), eintraege = {};
  if (ein && ein.getLastRow() >= 2) {
    var h = ein.getRange(1, 1, 1, ein.getLastColumn()).getDisplayValues()[0];
    var col = function (n) { return h.indexOf(n); };
    ein.getRange(2, 1, ein.getLastRow() - 1, ein.getLastColumn()).getDisplayValues().forEach(function (r) {
      var n = String(r[col('Trainer:in')]).trim();
      if (!n) return;
      if (trainer.indexOf(n) < 0) trainer.push(n);
      eintraege[n + '|' + Number(r[col('Jahr')]) + '-' + Number(r[col('Monat')])] =
        { status: r[col('Status')], summe: r[col('Summe')], am: r[col('Übermittelt am')], begruendung: r[col('Begründung')] };
    });
  }

  // Saisonmonate September bis aktueller Monat
  var heute = appHeute_(), sj = heute.getMonth() >= 8 ? heute.getFullYear() : heute.getFullYear() - 1;
  var monate = [];
  for (var i = 0; i < 12; i++) {
    var d = new Date(sj, 8 + i, 1);
    if (d > heute) break;
    monate.push({ jahr: d.getFullYear(), monat: d.getMonth() + 1, key: d.getFullYear() + '-' + (d.getMonth() + 1) });
  }
  if (typeof appSaisonAltMonate_ === 'function') monate = monate.concat(appSaisonAltMonate_(Object.keys(eintraege).map(function (k) { return { key: k.split('|').pop(), status: eintraege[k].status }; })));
  var matrix = trainer.map(function (n) {
    var zellen = {};
    monate.forEach(function (m) { if (eintraege[n + '|' + m.key]) zellen[m.key] = eintraege[n + '|' + m.key]; });
    return { name: n, zellen: zellen };
  });

  // Budget: Monatstabelle (Kopf "Monat") und SOLL/IST (Kopf "Gruppe") per Überschrift suchen
  var g = o.getSheetByName('Obmann-Gesamtübersicht'), budget = { monate: [], gruppen: [] };
  if (g) {
    var w = g.getRange(1, 1, Math.min(g.getLastRow(), 60), 9).getDisplayValues();
    var zM = -1, zG = -1;
    w.forEach(function (r, j) { if (r[1] === 'Monat' && zM < 0) zM = j; if (r[1] === 'Gruppe' && zG < 0) zG = j; });
    if (zM >= 0) for (var a = zM + 1; a < w.length && w[a][0] && !/Summe/i.test(w[a][1]); a++) {
      budget.monate.push({ monat: w[a][1], stunden: w[a][2], trainerkosten: w[a][3] });
    }
    if (zG >= 0) for (var e = zG + 1; e < w.length && w[e][1]; e++) {
      var r = w[e];
      var zeile = { gruppe: r[1], sollEin: r[2], sollAus: r[3], saldoSoll: r[4], istEin: r[5], istAus: r[6], saldoIst: r[7], abw: r[8] };
      if (/^Summe/i.test(r[1])) { budget.summe = zeile; break; }
      budget.gruppen.push(zeile);
    }
    budget.stand = String(w[1][2] || '').trim();
  }

  var erg = { ok: true, monate: monate, trainer: matrix, budget: budget, stand: new Date().toISOString() };
  appCacheSchreiben_('obm', erg);
  return erg;
}

// ── Hilfen Phase B ──

function appHatRolle_(b, r) { return b.rollen.indexOf(r) >= 0 || (r !== 'gast' && r !== 'fan' && b.rollen.indexOf('admin') >= 0); }

/** Datenzeilen ab Zeile 3 als Anzeigewerte (Vereinslayout). */
function appZeilen_(o, name, spalten) {
  var s = o.getSheetByName(name);
  if (!s || s.getLastRow() < APP.R0) return [];
  return s.getRange(APP.R0, 1, s.getLastRow() - APP.R0 + 1, spalten).getDisplayValues()
    .map(function (z) { return z.map(function (x) { return String(x).trim(); }); })
    .map(function (z) { if (name === 'Termine' && z.length > 6) z[6] = appKaderText_(z[6]); else if (name === 'App-Spieltage' && z.length > 2) z[2] = appKaderText_(z[2]); return z; });   // 0.9.117
}

function appHeute_() {
  var t = Utilities.formatDate(new Date(), 'Europe/Vienna', 'yyyy-MM-dd');
  return appDatum_(t);
}

function appDatum_(iso) {
  var p = String(iso).split('-');
  return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
}

function appIso_(d) {
  return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
}

/** "14.12.2026" oder "Mo. 14.12.2026" → "2026-12-14"; sonst "". */
function appIsoAusDe_(t) {
  var m = String(t || '').match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : '';
}

function appNorm_(n) { return String(n || '').trim().toLowerCase().replace(/\s+/g, ' '); }

// 0.9.32 (Ladezeiten): große Antworten (Obmann „alle“, ganze Saison) passten nicht in einen Cache-Eintrag (100 KB) und
// wurden deshalb bei JEDEM Aufruf neu aus den Sheets gerechnet. Jetzt: gzip + Base64, bei Bedarf auf mehrere Einträge verteilt.
function appCacheLesen_(key) {
  var c = CacheService.getScriptCache(), roh = c.get(key);
  if (!roh) return null;
  try {
    if (roh.charAt(0) !== 'Z') return JSON.parse(roh);
    var m = /^Z(\d+)\|/.exec(roh), n = Number(m[1]), teile = [roh.slice(m[0].length)];
    if (n > 1) {
      var ks = []; for (var i = 1; i < n; i++) ks.push(key + '#' + i);
      var g = c.getAll(ks);
      for (var k = 0; k < ks.length; k++) { if (!g[ks[k]]) return null; teile.push(g[ks[k]]); }
    }
    var blob = Utilities.newBlob(Utilities.base64Decode(teile.join('')), 'application/x-gzip');
    return JSON.parse(Utilities.ungzip(blob).getDataAsString());
  } catch (x) { return null; }
}

function appCacheSchreiben_(key, obj, sek) {
  var t = JSON.stringify(obj), c = CacheService.getScriptCache(), dauer = sek || (APP_AKTION === 'aufwaermen' ? APP_AUFWAERM_CACHE_SEK : APP_CACHE_SEK);
  if (t.length < 20000) { c.put(key, t, dauer); return; }
  try {
    var z = Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(t, 'application/json')).getBytes());
    var STUECK = 90000, n = Math.ceil(z.length / STUECK);
    if (n > 10) return;
    if (n > 1) {
      var w = {};
      for (var i = 1; i < n; i++) w[key + '#' + i] = z.slice(i * STUECK, (i + 1) * STUECK);
      c.putAll(w, dauer);
    }
    c.put(key, 'Z' + n + '|' + z.slice(0, STUECK), dauer);
  } catch (x) {
    if (t.length < 95000) c.put(key, t, dauer);
  }
}

// 0.9.32: gemeinsame Grunddaten für alle Benutzer:innen (Tab Termine, Trainings-Funktionen, Einsätze, Trainerliste).
// Bisher las JEDE Person nach jeder Änderung irgendwo alles neu aus den Sheets. Jetzt liest das nur die erste Anfrage,
// alle weiteren nehmen die Grunddaten aus dem Cache. Eigener Zähler 'bgen': Zu-/Absagen, Chat, Fahrten, Profilbild
// u. ä. ändern diese Grunddaten nicht und machen sie deshalb nicht ungültig.
var APP_MEMO = {};
var APP_BASIS_UNBERUEHRT = ['chatSenden', 'chatLoeschen', 'fahrtSpeichern', 'fahrtMitfahren', 'fahrtLoeschen', 'profilBild', 'bildZustimmung', 'spitzname',
  'pushAnmelden', 'pushAbmelden', 'trikotWahl', 'trikotNummer', 'trikotBezahlt', 'trikotMelden', 'trikotBestand', 'trikotVariante', 'trikotBild',
  'praeVorschau', 'praeUebermitteln', 'belegHochladen', 'werSetzen', 'einstiegAnfrage', 'einstiegFertig'];
// 0.9.55 (Basti 22.12., Ladezeiten): Diese Aktionen ändern nur einen Teil der Grunddaten – alles andere bleibt im Cache.
// 0.9.62: dazu alles, was seither in den Grunddaten steht (Kürzel siehe appVorrat_-Aufrufe).
var APP_BASIS_NUR = { terminErsatz: ['es', 'tm', 'vt'], ersatzEntfernen: ['es', 'tm', 'vt'], vertretungZusagen: ['es', 'tm', 'vt'], vertretungSuchen: ['vt'], praeUebermitteln: ['ap'], zweitTrainer: ['es'], assistenz: ['es'], ferienSpeichern: ['es', 'tm'], ferienSerie: ['es', 'tm'], ferienLoeschen: ['es', 'tm'],
  zusage: ['zu'], zusageSetzen: ['zu'], zusageStandard: ['zu'], buffetSpeichern: ['bu'], buffetLoeschen: ['bu'], newsSpeichern: ['nw'], newsLoeschen: ['nw'], teameventSpeichern: ['nw'], teameventLoeschen: ['nw'],
  unterschriftSpeichern: ['bn'], campAnmelden: ['ma'], campSpeichern: [], campAusschreiben: [], zahlungMelden: ['zm'], beitrittSetzen: ['be'], einstiegKind: ['bn'], einstiegEntscheiden: ['bn'] };
var APP_BASIS_EIGEN = ['es', 'tm', 'zu', 'bu', 'nw', 'bn', 'ma', 'zm', 'vt', 'ap', 'be'];   // haben einen eigenen Zähler; 'bgen' verwirft alle
var APP_VORRAT_SEK = 900;   // Grunddaten: das Aufwärmen erneuert sie alle 10 Minuten, 15 Minuten nur als Reserve

/** Alle Zähler mit einem Zugriff, VOR dem Lesen der Daten: Ändert sich dazwischen etwas, landet das Gelesene unter dem alten Stand. */
function appZaehler_() {
  if (!APP_MEMO['#z']) {
    var c = CacheService.getScriptCache(), ks = ['gen', 'bgen'].concat(APP_BASIS_EIGEN.map(function (n) { return 'bgen:' + n; })), z = {};
    var da = typeof c.getAll === 'function' ? c.getAll(ks) || {} : null;
    ks.forEach(function (k) { z[k] = (da ? da[k] : c.get(k)) || ''; });   // fehlende Zähler lässt getAll weg
    APP_MEMO['#z'] = z;
  }
  return APP_MEMO['#z'];
}
function appBasisGen_(name) {
  var z = appZaehler_();
  return (z.bgen || '0') + (APP_BASIS_EIGEN.indexOf(name) >= 0 ? '|' + (z['bgen:' + name] || '0') : '');
}
function appBasis_(name, fn) {
  if (APP_MEMO.hasOwnProperty(name)) return APP_MEMO[name];
  var key = 'b:' + name + ':' + appBasisGen_(name), c = APP_AKTION === 'aufwaermen' ? null : appCacheLesen_(key);   // 0.9.62: Aufwärmen liest immer neu, sonst läuft der Cache zwischen zwei Läufen ab
  if (!c) { c = { v: fn() }; appCacheSchreiben_(key, c, APP_VORRAT_SEK); }
  APP_MEMO[name] = c.v;
  return c.v;
}

// ── 0.9.62 (Basti 23.12., Ladezeiten): Grunddaten für lesende Aktionen ──
// Benutzer, Memberlist, Jahreskalender, Buffet, Zu-/Absagen, News … werden je Anfrage höchstens einmal und meist gar nicht mehr aus dem
// Sheet gelesen. Änderungen aus der App gelten sofort (appNachAktion_), direkt im Sheet geänderte Daten nach spätestens etwa 10 Minuten.
function appVorratAn_() { return APP_AKTION === 'aufwaermen' || APP_VORRAT_LESEN.indexOf(APP_AKTION) >= 0 || APP_MEMO['#lesen'] === true; }   // #lesen: „ich“ nach der Zugangsprüfung

/** Grunddaten „name“ (nur JSON-taugliche Werte). Schreibende Aktionen lesen immer frisch. Liefert eine eigene Kopie, die verändert werden darf. */
function appVorrat_(name, fn) {
  return appVorratAn_() ? JSON.parse(JSON.stringify(appBasis_(name, fn))) : fn();
}

/** Zwischenergebnis nur für diese Anfrage merken (nur beim Lesen; Ergebnis nicht verändern). */
function appMerken_(name, fn) {
  if (!appVorratAn_()) return fn();
  if (!APP_MEMO.hasOwnProperty('m:' + name)) APP_MEMO['m:' + name] = fn();
  return APP_MEMO['m:' + name];
}

/** Obmann-Datei erst öffnen, wenn wirklich etwas daraus gelesen wird. */
function appDatei_() {
  var o = null, auf = function () { return o || (o = SpreadsheetApp.openById(APP.OBMANN_ID)); };
  return { getSheetByName: function (n) { return auf().getSheetByName(n); }, getSheets: function () { return auf().getSheets(); },
    getRangeByName: function (n) { return auf().getRangeByName(n); }, insertSheet: function (n) { return auf().insertSheet(n); }, getId: function () { return APP.OBMANN_ID; } };
}

/** Anzeige-Zeilen der Tabs Termine, Sperren und Ferien. */
var APP_VORRAT_TABS = { Termine: ['tm', 17], Sperren: ['sp', 5], Ferien: ['fr', 3] };
function appTabZeilen_(o, name, spalten) {
  if (!appVorratAn_()) return appZeilen_(o, name, spalten);
  var t = APP_VORRAT_TABS[name];
  return appBasis_(t[0], function () { return appZeilen_(o, name, t[1]); }).map(function (z) { return z.slice(0, spalten); });
}

/** Wie appZeilenWerte_, aber aus den Grunddaten (Datumswerte überstehen den Cache). */
function appTabWerte_(kuerzel, lesen) {
  if (!appVorratAn_()) return lesen();
  return appBasis_(kuerzel, function () {
    return lesen().map(function (z) { return z.map(function (x) { return x instanceof Date ? { ms: x.getTime() } : x; }); });
  }).map(function (z) { return z.map(function (x) { return x && typeof x === 'object' ? new Date(x.ms) : x; }); });
}

/**
 * 0.9.55 (Basti 22.12.): denselben Bereich aus vielen Trainerdateien GLEICHZEITIG lesen (Google Sheets API) statt jede Datei
 * nacheinander zu öffnen – das hat bei Bankdaten, Belegen und PRAE-Freigaben 22 bis 29 Sekunden gedauert.
 * dateien = { Schlüssel: Datei-ID }, bereich z. B. "Stammdaten!A1:B30" → { Schlüssel: Zeilen }, jede Zeile = [{ v: Wert, f: Formel, l: Link }].
 * Fehlt das Blatt, sind es 0 Zeilen. Nicht gelesene Dateien fehlen im Ergebnis – der Aufrufer öffnet sie dann wie früher.
 */
function appDateienLesen_(dateien, bereich, spalten) {
  var out = {}, ks = Object.keys(dateien);
  if (!ks.length) return out;
  try {
    var kopf = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() };
    var teil = '?ranges=' + encodeURIComponent(bereich) + '&fields=' + encodeURIComponent('sheets(data(rowData(values(effectiveValue,userEnteredValue(formulaValue),hyperlink))))');
    UrlFetchApp.fetchAll(ks.map(function (k) {
      return { url: 'https://sheets.googleapis.com/v4/spreadsheets/' + encodeURIComponent(dateien[k]) + teil, headers: kopf, muteHttpExceptions: true };
    })).forEach(function (r, i) {
      try {
        var code = r.getResponseCode(), text = r.getContentText();
        if (code === 400 && /Unable to parse range/i.test(text)) { out[ks[i]] = []; return; }
        if (code !== 200) { console.log('Sheets API ' + code); return; }
        var blatt = (JSON.parse(text).sheets || [])[0], daten = ((blatt || {}).data || [])[0] || {};
        out[ks[i]] = (daten.rowData || []).map(function (z) {
          var zellen = (z.values || []).map(function (c) {
            var e = c.effectiveValue || {};
            return { v: 'numberValue' in e ? e.numberValue : 'stringValue' in e ? e.stringValue : 'boolValue' in e ? e.boolValue : '', f: (c.userEnteredValue || {}).formulaValue || '', l: c.hyperlink || '' };
          });
          while (zellen.length < spalten) zellen.push({ v: '', f: '', l: '' });
          return zellen;
        });
      } catch (x) { console.log('Sheets API: ' + x); }
    });
  } catch (x) { console.log('Sheets API nicht erreichbar: ' + x); }
  return out;
}

/** Datumszahl der Sheets API (Tage seit 30.12.1899) → Date, sonst null. */
function appSerienDatum_(v) {
  if (typeof v !== 'number' || v < 30000 || v > 80000) return null;
  var tage = Math.floor(v);
  return new Date(1899, 11, 30 + tage, 0, 0, Math.round((v - tage) * 86400));
}

/** Messung je Anfrage (ms) – die langsamsten landen in der Skripteigenschaft LANGSAM (Menü › App-Info › Serverdiagnose). */
function appLangsamMerken_(aktion, ansicht, ms) {
  if (ms < 4000) return;
  try {
    var p = PropertiesService.getScriptProperties(), l = JSON.parse(p.getProperty('LANGSAM') || '[]');
    l.unshift({ am: new Date().toISOString(), aktion: aktion, ansicht: ansicht || '', ms: ms });
    p.setProperty('LANGSAM', JSON.stringify(l.slice(0, 30)));
  } catch (x) { /* egal */ }
}

// ── 0.9.37 (Basti 19.12.): Aufwärmen – alle 10 Minuten (Trigger, siehe AppTriggerEinrichten in Verein.gs) die
// Zwischenspeicher füllen, damit niemand auf einen „kalten“ Server trifft. 0.9.62: Es wird immer neu gelesen. Vorher fand jeder zweite Lauf
// die Einträge noch vor, ließ sie stehen, und kurz danach liefen sie ab: rund 9 von 20 Minuten war der Server kalt.
// Kontingent: Trigger dürfen im Gmail-Konto zusammen ca. 90 Minuten am Tag laufen → je Lauf höchstens APP_AUFWAERM_SEK.
var APP_AUFWAERM_SEK = 20;          // Zeitbudget je Lauf
var APP_AUFWAERM_RUHE = ['23:00', '05:00'];   // 0.9.62: nachts nicht – jeder Lauf liest jetzt wirklich neu, das spart Kontingent
var APP_AUFWAERM_TAGE = 14;         // nur wer in den letzten 14 Tagen die App benutzt hat
var APP_AUFWAERM_CACHE_SEK = 900;   // vom Aufwärmen gefüllte Einträge leben bis nach dem nächsten Lauf

/** Alle gemeinsamen Grunddaten einlesen – zuerst die, die jede Anfrage braucht. */
function appGrunddaten_() {
  var o = appDatei_();
  appZaehler_();
  appBenutzerZeilen_();
  appBasis_('fk', function () { return appTrainingsFunktionen_(o); });
  appBasis_('es', function () { return appEinsaetze_(o); });
  appTabZeilen_(o, 'Termine', 1);
  appZusagenLesen_(o);
  var mitglieder = appMitgliederAlle_(o);
  if (mitglieder.da) appBasis_('kn', function () { return appKaderNamen_(o, mitglieder); });
  appJkDaten_(o);
  appTabZeilen_(o, 'Sperren', 1); appTabZeilen_(o, 'Ferien', 1);
  if (typeof appNewsLesen_ === 'function') {   // Verein.gs
    appBuffetLesen_(o); appNewsLesen_(o); appBeitraege_(o); appZahlungMeldungen_(o); appBeitritte_(o); appMixedTeam_(); appMixedVorlagen_(o); appFerienVorlagenVorrat_(o);
    appArchivZeilen_('Termine'); appArchivZeilen_('Zusagen');
    appVertretungen_(o); appSperrInfo_(o); appSperrenUngeprueft_(o); appPraeEingang_(o); appPraeAusApp_(o);   // 0.9.84
  }
  appBasis_('td', function () { return appTrainerDateien_(o).liste; });
  appBasis_('tg', function () { return appTrainerGruppen_(o); });
}
/** Hat sich seit dem Einlesen ein Zähler geändert? */
function appStandNeu_() {
  var alt = appZaehler_(), c = CacheService.getScriptCache();
  return Object.keys(alt).some(function (k) { return alt[k] !== (c.get(k) || ''); });
}

function AppAufwaermen() {
  var start = Date.now(), out = { grunddaten: false, personen: 0, termine: 0, profile: 0, abgebrochen: false, ms: 0 };
  var uhr = Utilities.formatDate(new Date(), 'Europe/Vienna', 'HH:mm');
  if (uhr >= APP_AUFWAERM_RUHE[0] || uhr < APP_AUFWAERM_RUHE[1]) { out.ruhe = true; return out; }
  APP_AKTION = 'aufwaermen'; APP_MEMO = {}; APP_FUER = '';
  var zeitUm = function () { return Date.now() - start > APP_AUFWAERM_SEK * 1000; };
  try {
    appGrunddaten_();
    out.grunddaten = true;
    var emails = appAufwaermPersonen_();
    out.personen = emails.length;
    for (var i = 0; i < emails.length; i++) {
      if (zeitUm()) { out.abgebrochen = true; break; }
      if (appStandNeu_()) { APP_MEMO = {}; appGrunddaten_(); }   // inzwischen hat jemand etwas geändert
      var b = appBenutzer_(emails[i]);
      if (!b || (b.rollen.length === 1 && b.rollen[0] === 'gast')) continue;
      // die Ansichten, die die App beim Start/Vorladen abfragt (gleiche Parameter = gleicher Cache-Schlüssel)
      var ansichten = [];
      if (appHatRolle_(b, 'obmann')) ansichten.push(['obmann', { tage: 70, alle: true }]);
      if (appHatRolle_(b, 'trainer')) ansichten.push(['trainer', { tage: 70 }]);
      if (appHatRolle_(b, 'spieler')) ansichten.push(['spieler', { tage: 70, spieler: true }]);
      for (var k = 0; k < ansichten.length && !zeitUm(); k++) {
        APP_ANSICHT = ansichten[k][0];
        appTermine_(b, ansichten[k][1]); out.termine++;
      }
      if (appHatRolle_(b, 'spieler') && !zeitUm()) { APP_ANSICHT = 'spieler'; appMeinProfil_(b); out.profile++; }
    }
  } catch (x) {
    out.fehler = String(x && x.message || x);
  }
  APP_AKTION = ''; APP_MEMO = {};
  out.ms = Date.now() - start;
  if (out.fehler || out.abgebrochen) Logger.log(JSON.stringify(out));
  return out;
}

/** E-Mails mit einer Sitzung, die in den letzten APP_AUFWAERM_TAGE Tagen benutzt wurde – zuletzt aktive zuerst. */
function appAufwaermPersonen_() {
  var s = appTab_(APP.TAB_SITZUNGEN), n = s.getLastRow() - APP.R0 + 1;
  if (n <= 0) return [];
  var grenze = Date.now() - APP_AUFWAERM_TAGE * 86400000, jetzt = new Date(), zuletzt = {};
  s.getRange(APP.R0, 1, n, 5).getValues().forEach(function (z) {
    var e = appEmail_(z[1]), t = new Date(z[4]).getTime();
    if (!e || !(t >= grenze) || new Date(z[3]) < jetzt) return;   // abgelaufene Sitzungen zählen nicht
    if (!zuletzt[e] || t > zuletzt[e]) zuletzt[e] = t;
  });
  return Object.keys(zuletzt).sort(function (a, b) { return zuletzt[b] - zuletzt[a]; });
}

/** Zwischenspeicher leeren, z. B. nach Änderungen im Sheet (im Editor ausführen). */
function AppCacheLeeren() {
  CacheService.getScriptCache().remove('obm');
  Logger.log('Obmann-Cache geleert; persönliche Daten laufen nach höchstens 5 Minuten ab.');
}

// ───────────────────────────── Phase C: Trainer schreibend ─────────────────────────────
//
// Schreibt in die eigene Trainerdatei (Personal Calender, Gruppenblätter, Rechnungen, Übermittlungen)
// und in den Tab "Termine" der Obmann-Datei. Logik wie die Knöpfe der Trainerdatei (Freigabe.gs,
// PRAE.gs, Rechnungen.gs); dort greifen die Sperren per onEdit, hier werden sie selbst geprüft.

var APP_PC = 'Personal Calender';
var APP_PC_R0 = 3;            // Personal Calender: Zeile 3 = 1. September
var APP_GR_R0 = 15;           // Gruppenblätter: Zeile 15 = 1. September
var APP_SONDER = { zusatz: { spalte: 2, name: 'Zusatztraining' }, turnier: { spalte: 3, name: 'Turnier' }, ausfall: { spalte: 4, name: 'Urlaub/Ausfall' } };
var APP_ST = { UEB: 'übermittelt', FREI: 'freigegeben', ZURUECK: 'zurückgewiesen' };
var APP_LIVE_MARKER = 'Hilfsspalte Monatsansicht';
var APP_RECH_MAX_TAG = 120;
var APP_BELEG_ORDNER = 'PRAE Rechnungen';
var APP_BELEG_MAX = 10 * 1024 * 1024;   // 10 MB
var APP_MONATE = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
// Stammdaten der Trainerdatei: Feldnamen in Spalte A (wie STAMM_FELDER in Freigabe.gs)
var APP_STAMM = { name: 'Familien- und Vorname', iban: 'IBAN', obmannMails: 'Obmann-E-Mails (mit Komma getrennt)' };

/** Übersicht für die Seite "Eingaben": Gruppen, Sondertage rund um heute, Belege, gesperrte Monate. */
function appEingaben_(b) {
  // 0.9.105: 5 Minuten gemerkt; jede Änderung aus der App setzt „gen“ hoch und verwirft es. Gesperrte Monate prüft das Speichern immer frisch.
  var key = 'ein:' + appHash_([appGen_(), b.email, b.trainerDatei, appIso_(appHeute_())].join('|'));
  var c = appHatRolle_(b, 'trainer') && b.trainerDatei ? appCacheLesen_(key) : null;
  if (c) return c;
  var t = appTrainerdatei_(b);
  if (!t.ok) return t;
  var ss = t.ss, heute = appHeute_();
  var von = new Date(heute.getTime() - 31 * 86400000), bis = new Date(heute.getTime() + 150 * 86400000);
  var pc = ss.getSheetByName(APP_PC);
  var sondertage = [], freiTage = [];
  var gk = appGruppenKalender_(ss), alt = appStundenDatei_(ss, von);   // 0.9.131: im September auch die Sondertage vom August
  (alt === ss ? [pc] : [alt.getSheetByName(APP_PC), pc]).forEach(function (pc) { if (pc) pc.getRange(APP_PC_R0, 1, 366, 5).getValues().forEach(function (z, i) {
    if (!(z[0] instanceof Date) || z[0] < von || z[0] > bis) return;
    ['zusatz', 'turnier', 'ausfall'].forEach(function (art) {
      var text = String(z[APP_SONDER[art].spalte - 1] || '').trim();
      if (art === 'ausfall') text = appOhneFerien_(text);   // 0.9.59: Ferien trägt die App ein, nichts zum Entfernen
      if (text) sondertage.push({ datum: appIso_(z[0]), art: art, text: text });
    });
    // Urlaub/Ausfall oder Feiertag ab heute: Trainings des Tages mit Haken "Training trotzdem"
    var urlaub = appOhneFerien_(z[3]), feiertag = String(z[4] || '').trim();
    if ((!urlaub && !feiertag) || z[0] < heute) return;
    var trainings = [];
    Object.keys(gk).forEach(function (g) {
      var w = gk[g].werte[i], d = gk[g].anzeige[i];
      if (!w || !(w[0] instanceof Date) || appIso_(w[0]) !== appIso_(z[0]) || !d[0] || !d[1]) return;
      trainings.push({ gruppe: g, beginn: appZeitText_(d[0]), ende: appZeitText_(d[1]), trotzdem: w[9] === true });
    });
    if (trainings.length) freiTage.push({ datum: appIso_(z[0]), grund: [feiertag ? 'Feiertag: ' + feiertag : '', urlaub].filter(String).join(' · '), trainings: trainings });
  }); });
  var belege = [];
  var rs = ss.getSheetByName('Rechnungen');
  if (rs && rs.getLastRow() >= 2) {
    var n = rs.getLastRow() - 1, w = rs.getRange(2, 1, n, 3).getValues(), f = rs.getRange(2, 4, n, 1).getFormulas();
    w.forEach(function (z, i) {
      if (!(z[0] instanceof Date) || z[0] < new Date(heute.getTime() - 400 * 86400000)) return;
      var m = String(f[i][0]).match(/HYPERLINK\("([^"]+)"/);
      belege.push({ datum: appIso_(z[0]), betrag: Math.round(Number(z[1]) * 100) / 100, text: String(z[2] || ''), url: m ? m[1] : '' });
    });
    belege.sort(function (x, y) { return y.datum.localeCompare(x.datum); });
    belege = belege.slice(0, 30);
  }
  var erg = { ok: true, gruppen: Object.keys(gk), sondertage: sondertage, freiTage: freiTage, belege: belege,
    gesperrt: appGesperrteMonate_(ss), stand: new Date().toISOString() };
  appCacheSchreiben_(key, erg);
  return erg;
}

/** Sondertag in den Personal Calender eintragen; Zusatztraining auch mit Zeiten ins Gruppenblatt. */
function appSondertag_(b, a) {
  var art = APP_SONDER[a.art] ? a.art : '';
  if (!art) return appFehler_('EINGABE', 'Bitte die Art wählen.');
  if (art === 'turnier') return appFehler_('ROLLE', 'Turniertage trägt der Obmann im Jahreskalender ein. Du bestätigst sie unter Termine.');
  var datum = appIsoDatum_(a.datum);
  if (!datum) return appFehler_('EINGABE', 'Bitte ein gültiges Datum wählen.');
  var text = String(a.text || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  var t = appTrainerdatei_(b);
  if (!t.ok) return t;
  var ss = t.ss;
  if (appMonatGesperrt_(ss, datum)) return appFehler_('GESPERRT', 'Dieser Monat ist bereits übermittelt und gesperrt.');
  ss = appStundenDatei_(ss, datum);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var pc = ss.getSheetByName(APP_PC);
    var zeile = appKalenderZeile_(pc, APP_PC_R0, datum);
    if (!zeile) return appFehler_('EINGABE', 'Das Datum liegt nicht in der Saison dieser Trainerdatei.');
    if (art === 'zusatz') {
      var gruppe = String(a.gruppe || '');
      if (APP_FERIEN_MARKE_RE.test(String(pc.getRange(zeile, APP_SONDER.ausfall.spalte).getValue()))) return appFehler_('EINGABE', 'In den Ferien zählen nur Ferientrainings. Die trägt der Obmann im Ferienplan ein.');
      if (appGruppen_(ss).indexOf(gruppe) < 0) return appFehler_('EINGABE', 'Bitte die Gruppe wählen.');
      var von = appZeitAnteil_(a.beginn), ende = appZeitAnteil_(a.ende);
      if (von === null || ende === null || ende <= von) return appFehler_('EINGABE', 'Bitte Beginn und spätere Ende-Zeit eintragen (hh:mm).');
      var gb = ss.getSheetByName(gruppe);
      var gz = appKalenderZeile_(gb, APP_GR_R0, datum);
      if (!gz) return appFehler_('EINGABE', 'Datum im Gruppenblatt nicht gefunden.');
      var alt = gb.getRange(gz, 2, 1, 2).getDisplayValues()[0];
      if (alt[0] || alt[1]) return appFehler_('BELEGT', gruppe + ' hat an diesem Tag schon ein Training (' + alt[0] + '–' + alt[1] + '). Bitte in der Trainerdatei ändern.');
      gb.getRange(gz, 2, 1, 2).setValues([[von, ende]]);
      text = gruppe + ' ' + appZeitText_(a.beginn) + '–' + appZeitText_(a.ende) + (text ? ': ' + text : '');
    } else if (!text) {
      return appFehler_('EINGABE', 'Bitte eine kurze Beschreibung eintragen.');
    }
    var zelle = pc.getRange(zeile, APP_SONDER[art].spalte);
    var bisher = String(zelle.getValue() || '').trim();
    zelle.setValue(bisher ? bisher + ' · ' + text : text);
  } finally {
    lock.releaseLock();
  }
  appCacheNachSchreiben_(b);
  return { ok: true, text: APP_SONDER[art].name + ' eingetragen.' };
}

/** Sondertag-Zelle leeren; bei Zusatztrainings die damit eingetragenen Zeiten im Gruppenblatt mit. */
function appSondertagEntfernen_(b, a) {
  var art = APP_SONDER[a.art] ? a.art : '';
  var datum = appIsoDatum_(a.datum);
  if (!art || !datum) return appFehler_('EINGABE', 'Ungültige Angabe.');
  if (art === 'turnier') return appFehler_('ROLLE', 'Turniertage ändert nur der Obmann.');
  var t = appTrainerdatei_(b);
  if (!t.ok) return t;
  var ss = t.ss;
  if (appMonatGesperrt_(ss, datum)) return appFehler_('GESPERRT', 'Dieser Monat ist bereits übermittelt und gesperrt.');
  ss = appStundenDatei_(ss, datum);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var pc = ss.getSheetByName(APP_PC);
    var zeile = appKalenderZeile_(pc, APP_PC_R0, datum);
    if (!zeile) return appFehler_('EINGABE', 'Datum nicht gefunden.');
    var zelle = pc.getRange(zeile, APP_SONDER[art].spalte), text = String(zelle.getValue() || '');
    if (art === 'zusatz') {
      var gruppen = appGruppen_(ss), re = /(\S[^·:]*?) (\d{1,2}:\d{2})–(\d{1,2}:\d{2})/g, m;
      while ((m = re.exec(text))) {
        var g = m[1].trim();
        if (gruppen.indexOf(g) < 0) continue;
        var gb = ss.getSheetByName(g), gz = appKalenderZeile_(gb, APP_GR_R0, datum);
        if (!gz) continue;
        var z = gb.getRange(gz, 2, 1, 2).getDisplayValues()[0];
        if (appZeitText_(z[0]) === appZeitText_(m[2]) && appZeitText_(z[1]) === appZeitText_(m[3])) gb.getRange(gz, 2, 1, 2).clearContent();
      }
    }
    var ferien = art === 'ausfall' ? text.split(' · ').filter(function (x) { return APP_FERIEN_MARKE_RE.test(x); }).join(' · ') : '';
    if (ferien) zelle.setValue(ferien); else zelle.clearContent();
  } finally {
    lock.releaseLock();
  }
  appCacheNachSchreiben_(b);
  return { ok: true, text: 'Entfernt.' };
}

/** Eigenes Training (Haupttrainer:in) absagen: Status, Grund, geändert von/am im Tab Termine. */
function appTerminAbsagen_(b, a) {
  var grund = String(a.grund || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  if (!grund) return appFehler_('EINGABE', 'Bitte einen Grund angeben.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), s = o.getSheetByName('Termine');
  var obmann = appHatRolle_(b, 'obmann') && !b.nurLesen && String(a.ansicht || '') === 'obmann';   // 0.9.75
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  var t, es = null;
  try {
    var r = appTerminZeile_(s, a.id);
    if (!r) return appFehler_('EINGABE', 'Termin nicht gefunden. Bitte neu laden.');
    t = r.werte;
    if (!obmann && !appDarfAbsagen_(o, t, b)) return appFehler_('ROLLE', 'Absagen kann nur die Haupttrainerin bzw. der Haupttrainer oder der Obmann.');
    if (String(t[11] || 'geplant') !== 'geplant') return appFehler_('STATUS', 'Dieser Termin ist bereits ' + t[11] + '.');
    es = appEinsaetze_(o)[String(t[0]).trim()];
    if (es && es.gefuehrtVon) return appFehler_('STATUS', 'Es ist eine Vertretung eingetragen. Bitte zuerst die Vertretung entfernen.');
    if (!(t[1] instanceof Date) || t[1] < appHeute_()) return appFehler_('STATUS', 'Vergangene Termine können nicht abgesagt werden.');
    s.getRange(r.zeile, 12, 1, 2).setValues([['abgesagt', grund]]);
    s.getRange(r.zeile, 16, 1, 2).setValues([[b.name, new Date()]]);
  } finally {
    lock.releaseLock();
  }
  // 0.9.75 (Basti 23.12.): Die Trainerdateien laufen immer mit dem Plan mit, bei allen, die das Training leiten oder begleiten
  var hinweis = '', selbst = appNorm_(t[9]) === appNorm_(b.name);
  if (selbst && b.trainerDatei && !appSpielerTraining_({ training: t[5], kader: t[6], halle: t[8], quelle: t[14] })) hinweis = appAusfallVermerken_(b, t[1], t[3], t[4], 'Abgesagt: ' + t[5] + ' – ' + grund, t);
  t = t.slice(); t[12] = grund;
  appPlanSofort_(o, t, es, 'aus');
  appCacheNachSchreiben_(b);
  if (typeof appPushEreignis_ === 'function') appPushEreignis_('absage', { b: b, t: t, einsatz: es, grund: grund });   // Push.gs
  return { ok: true, text: 'Training abgesagt.' + (hinweis ? ' ' + hinweis : '') };
}

/** 0.9.75: Ausfall gleich in die Trainerdateien; klappt es nicht, holt es der Abgleich (appPlanAbgleich_) nach. */
function appPlanSofort_(o, w, e, art) {
  if (typeof appPlanAusfall_ !== 'function' || !(w[1] instanceof Date) || appSpielerTraining_({ training: w[5], kader: w[6], halle: w[8], quelle: w[14] })) return;
  try { appPlanAusfall_(appTrainerDateien_(o), { w: w, art: art }, e); } catch (x) { console.error('Trainerdateien: ' + (x && x.message || x)); }
}

/** Absage zurücknehmen (eigene; Obmann jede): Status wieder "geplant", Vermerk weg; TermineErzeugen übernimmt die Zeile wieder. */
function appTerminZuruecknehmen_(b, a) {
  var obmann = appHatRolle_(b, 'obmann') && !b.nurLesen && String(a.ansicht || '') === 'obmann';
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), s = o.getSheetByName('Termine');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  var t;
  try {
    var r = appTerminZeile_(s, a.id);
    if (!r) return appFehler_('EINGABE', 'Termin nicht gefunden. Bitte neu laden.');
    t = r.werte;
    if (t[11] !== 'abgesagt' || !(obmann || appNorm_(t[15]) === appNorm_(b.name))) return appFehler_('ROLLE', 'Nur eigene Absagen können zurückgenommen werden.');
    var belegt = appFerienKonflikt_(o, t, appFerienPersonen_(t[9], appEinsaetze_(o)[String(t[0]).trim()]));
    if (belegt) return appFehler_('BELEGT', belegt);
    s.getRange(r.zeile, 12, 1, 2).setValues([['geplant', '']]);
    if (!appTerminEigen_(t)) s.getRange(r.zeile, 16, 1, 2).clearContent();   // 0.9.59: in der App angelegte Trainings brauchen „geändert von“, sonst löscht es TermineErzeugen
  } finally {
    lock.releaseLock();
  }
  if (b.trainerDatei && t[1] instanceof Date && appNorm_(t[9]) === appNorm_(b.name)) appAusfallEntfernen_(b, t[1], 'Abgesagt: ' + t[5], t);
  appPlanSofort_(o, t, appEinsaetze_(o)[String(t[0]).trim()], 'an');
  appCacheNachSchreiben_(b);
  return { ok: true, text: 'Absage zurückgenommen.' };
}

/** PRAE eines Monats: Vorschau (nur lesen) – Summe, Einsatztage, Rechnungen, Warnungen. */
function appPraeVorschau_(b, a) {
  // 0.9.47 (Basti 21.12.): Vorschau geht auch im laufenden und in künftigen Monaten; „tage“ sagt je Tag, ob er schon gehalten ist
  var p = appPraePruefen_(b, a, true);
  if (!p.ok) return p;
  if (typeof appFerienMarkenSelbst_ === 'function') appFerienMarkenSelbst_(b, p.ss);   // 0.9.75
  var lock = LockService.getScriptLock(), snap, ferienNamen = {};
  try { if (typeof appFerienNamen_ === 'function') ferienNamen = appFerienNamen_(appDatei_(), b.name); } catch (x) { console.error('Ferientrainings in der PRAE: ' + (x && x.message || x)); }
  lock.waitLock(30000);
  try { snap = appPraeSnapshot_(p.ss, p.monat, p.jahr, true, p.kal); } finally { lock.releaseLock(); }
  var heute = appIso_(appHeute_()), bisher = 0;
  var tage = snap.liste.map(function (x) {
    var fertig = x.datum < heute;
    if (fertig) bisher += x.betrag;
    var gruppen = x.gruppen.map(function (g) {   // „Kleinfeld 2:00“ → „Ferientraining KF 2:00“
      var i = g.lastIndexOf(' '), n = ferienNamen[x.datum + '|' + g.slice(0, i)];
      return n ? n.join(' + ') + g.slice(i) : g;
    });
    return { datum: x.datum, gruppen: gruppen, turnier: x.turnier, stunden: x.stunden, betrag: x.betrag, fertig: fertig };
  });
  var warnungen = appPraeWarnungen_(snap, p.status);
  if (p.hinweis) warnungen.push(p.hinweis);
  return { ok: true, jahr: p.jahr, monat: p.monat, summe: snap.summe, einsatztage: snap.einsatztage, rechnungen: snap.rechnungen.length, warnungen: warnungen,
    tage: tage, bisher: Math.round(bisher * 100) / 100, belege: snap.rechnungen.map(function (r) { return { datum: r.datum, betrag: r.betrag, text: r.text }; }), uebermittelbar: !p.zuFrueh };
}

/** PRAE übermitteln wie der Knopf in der Trainerdatei: Snapshot in "Übermittlungen", Mail an die Obmann-Adressen. */
function appPraeUebermitteln_(b, a) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var p = appPraePruefen_(b, a);
    if (!p.ok) return p;
    var ss = p.ss, jahr = p.jahr, monat = p.monat;
    var snap = appPraeSnapshot_(ss, monat, jahr, false, p.kal);
    var s = appUebBlatt_(ss);
    var zeile = p.status.zeile || s.getLastRow() + 1;
    s.getRange(zeile, 1, 1, 9).setValues([[jahr, monat, APP_ST.UEB, new Date(), snap.summe, JSON.stringify(snap), '', '', '']]);
    var titel = 'PRAE ' + APP_MONATE[monat - 1] + ' ' + jahr;
    if ((Number(snap.summe) || 0) === 0) {           // 0 € → nichts zu verrechnen: sofort erledigt
      var jetzt = new Date();
      s.getRange(zeile, 3).setValue(APP_ST.FREI);
      s.getRange(zeile, 8, 1, 3).setValues([['automatisch (0 €)', jetzt, jetzt]]);
      appCacheNachSchreiben_(b);
      return { ok: true, text: '0 € – nichts zu verrechnen. ' + titel + ' ist damit erledigt.' };
    }
    if (p.kal !== ss) appEingangVorsaison_(b.name, jahr, monat, snap.summe, ss.getId());   // 0.9.131
    var pdfHinweis = '';
    try { if (typeof appPraeEinreichungPdf_ === 'function') pdfHinweis = appPraeEinreichungPdf_(b, ss, snap, jahr, monat); } catch (x) { console.error('PRAE-PDF: ' + (x && x.stack || x)); pdfHinweis = ' (Formular-PDF konnte nicht erstellt werden – der Obmann erstellt es beim Freigeben.)'; }
    var obm = appListe_(appStamm_(ss, APP_STAMM.obmannMails)).map(appEmail_).filter(String);
    snap.rechnungen.forEach(function (r) {
      var id = (r.url.match(/[-\w]{25,}/) || [])[0];
      if (id) obm.forEach(function (e) { try { DriveApp.getFileById(id).addViewer(e); } catch (x) { } });
    });
    if (obm.length) {
      try {
        MailApp.sendEmail({
          to: obm.join(','), name: APP.ABSENDER,
          subject: 'PRAE übermittelt: ' + snap.name + ' · ' + APP_MONATE[monat - 1] + ' ' + jahr,
          body: snap.name + ' hat die PRAE für ' + APP_MONATE[monat - 1] + ' ' + jahr + ' über die Vereinsapp übermittelt.\n\nSumme: ' +
            appEuro_(snap.summe) + '\nEinsatztage: ' + snap.einsatztage +
            (snap.rechnungen.length ? '\nRechnungen: ' + snap.rechnungen.map(function (r) { return r.datum + ' ' + appEuro_(r.betrag) + ' ' + r.text; }).join('; ') : '') +
            '\n\nBitte in der Obmann-Datei auf „Aktualisieren“ klicken und den Monat freigeben oder zurückweisen.'
        });
      } catch (x) { console.log('Mail: ' + x); }
    }
    appCacheNachSchreiben_(b);
    if (typeof appPushEreignis_ === 'function') appPushEreignis_('prae', { b: b, titel: titel, summe: snap.summe });   // Push.gs
    return { ok: true, text: titel + ' übermittelt. Der Monat ist jetzt gesperrt.' + pdfHinweis };
  } finally {
    lock.releaseLock();
  }
}

/** 0.9.129: Passt der Dateianfang zum angegebenen Typ? (Der Typ allein kommt vom Gerät und sagt nichts.) */
function appDateiPasst_(bytes, mime) {
  var kopf = '';
  for (var i = 0; i < Math.min(bytes.length, 1024); i++) kopf += String.fromCharCode(bytes[i] & 255);
  var iso = kopf.slice(4, 8) === 'ftyp' && /^(hei|hev|mif1|msf1|avif)/.test(kopf.slice(8, 12));
  if (mime === 'application/pdf') return kopf.indexOf('%PDF-') >= 0;
  // Handys geben Fotos gelegentlich unter falschem Bildtyp weiter: Hauptsache, es ist wirklich ein Bild
  if (/^image\//.test(mime)) return iso || kopf.slice(0, 3) === '\xff\xd8\xff' || kopf.slice(0, 4) === '\x89PNG' || kopf.slice(0, 4) === 'GIF8' || (kopf.slice(0, 4) === 'RIFF' && kopf.slice(8, 12) === 'WEBP');
  return false;
}

/** Beleg (PDF/Foto) ins Vereins-Drive legen und im Tab "Rechnungen" der Trainerdatei eintragen. */
function appBelegHochladen_(b, a) {
  var datum = appIsoDatum_(a.datum);
  var betrag = Number(String(a.betrag || '').replace(/\s|€/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
  if (!datum || !(betrag > 0)) return appFehler_('EINGABE', 'Bitte Datum und Betrag prüfen.');
  var mime = String(a.mime || '');
  if (!/^(application\/pdf|image\/(jpeg|png|webp|heic|heif))$/.test(mime)) return appFehler_('EINGABE', 'Nur PDF oder Foto (JPG, PNG).');
  var bytes;
  try { bytes = Utilities.base64Decode(String(a.daten || '')); } catch (x) { return appFehler_('EINGABE', 'Datei konnte nicht gelesen werden.'); }
  if (!bytes.length || bytes.length > APP_BELEG_MAX) return appFehler_('EINGABE', 'Die Datei darf höchstens 10 MB groß sein.');
  if (!appDateiPasst_(bytes, mime)) return appFehler_('EINGABE', 'Die Datei ist kein lesbares PDF oder Foto.');
  var t = appTrainerdatei_(b);
  if (!t.ok) return t;
  var ss = t.ss;
  if (appMonatGesperrt_(ss, datum)) return appFehler_('GESPERRT', 'Dieser Monat ist bereits übermittelt und gesperrt.');
  var text = String(a.text || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  var name = appIso_(datum) + '_' + String(a.name || 'Beleg').replace(/[^\wÄÖÜäöüß.\- ]+/g, '_').slice(-80);
  var ordner = appOrdner_(appOrdner_(null, APP_BELEG_ORDNER), b.name);
  var datei = ordner.createFile(Utilities.newBlob(bytes, mime, name));
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var rs = appRechnungsBlatt_(ss);
    var link = '=HYPERLINK("' + datei.getUrl() + '";"' + name.replace(/"/g, '') + '")';
    rs.appendRow([datum, Math.round(betrag * 100) / 100, appOhneFormel_(text), link, new Date(), 'über die Vereinsapp hochgeladen']);
  } finally {
    lock.releaseLock();
  }
  appCacheNachSchreiben_(b);
  return { ok: true, text: 'Beleg gespeichert: ' + appEuro_(betrag) + ' am ' + Utilities.formatDate(datum, 'Europe/Vienna', 'dd.MM.yyyy') + '.' };
}

// ── Hilfen Phase C ──

/** Trainings der Trainerdatei an einem Tag: Gruppen mit Beginn/Ende, Haken "Training trotzdem" (J), zählt (Dauer > 0). */
function appTagTrainings_(ss, datum) {
  var out = [];
  appGruppen_(ss).forEach(function (g) {
    var gb = ss.getSheetByName(g), z = appKalenderZeile_(gb, APP_GR_R0, datum);
    if (!z) return;
    var w = gb.getRange(z, 1, 1, 10).getValues()[0], d = gb.getRange(z, 2, 1, 2).getDisplayValues()[0];
    if (!d[0] || !d[1]) return;
    out.push({ gruppe: g, zeile: z, beginn: appZeitText_(d[0]), ende: appEndeText_(d[1]), trotzdem: w[9] === true, zaehlt: Number(w[3]) > 0 });
  });
  return out;
}

/** Alle Gruppenblätter lesen (für die Übersicht): Gruppe → { werte, anzeige }. 0.9.105: ein Abruf über die Sheets API statt zwei je Gruppe; klappt der nicht, wie früher. */
function appGruppenKalender_(ss) {
  var m = {}, gruppen = appGruppen_(ss);
  if (!gruppen.length) return m;
  try { return appGruppenKalenderApi_(ss.getId(), gruppen); } catch (x) { console.log('Gruppenblätter einzeln: ' + (x && x.message || x)); }
  gruppen.forEach(function (g) {
    var gb = ss.getSheetByName(g);
    m[g] = { werte: gb.getRange(APP_GR_R0, 1, 366, 10).getValues(), anzeige: gb.getRange(APP_GR_R0, 2, 366, 2).getDisplayValues() };
  });
  return m;
}
function appGruppenKalenderApi_(id, gruppen) {
  var antwort = Sheets.Spreadsheets.Values.batchGet(id, { valueRenderOption: 'UNFORMATTED_VALUE', dateTimeRenderOption: 'SERIAL_NUMBER',
    ranges: gruppen.map(function (g) { return "'" + g.replace(/'/g, "''") + "'!A" + APP_GR_R0 + ':J' + (APP_GR_R0 + 365); }) }).valueRanges;
  if (!antwort || antwort.length !== gruppen.length) throw new Error('unvollständig');
  var zeit = function (v) {   // Tagesanteil → „18:30“, Text bleibt Text
    if (typeof v !== 'number') return v === undefined || v === null ? '' : String(v);
    var min = Math.round((v - Math.floor(v)) * 1440) % 1440;
    return ('0' + Math.floor(min / 60)).slice(-2) + ':' + ('0' + min % 60).slice(-2);
  };
  var m = {};
  gruppen.forEach(function (g, i) {
    var zeilen = antwort[i].values || [];
    if (!zeilen.some(function (z) { return appSerienDatum_(z[0]); })) throw new Error('kein Datum in ' + g);
    m[g] = { werte: zeilen.map(function (z) { return [appSerienDatum_(z[0]) || ''].concat(z.slice(1)); }), anzeige: zeilen.map(function (z) { return [zeit(z[1]), zeit(z[2])]; }) };
  });
  return m;
}

/**
 * "Training trotzdem" (Spalte J im Gruppenblatt) setzen oder entfernen – Entscheidung der Trainerin / des Trainers.
 * Aufruf mit { datum, gruppe, wert } (Eingaben) oder { id, wert } (Feiertags-Termin aus "Termine", Gruppe über gleiche Zeiten).
 * Bei einem Feiertags-Termin, in dem ich Haupttrainer:in bin, wird der Status im Tab Termine mitgezogen.
 */
function appTrotzdem_(b, a) {
  var wert = !!a.wert;
  var t = appTrainerdatei_(b);
  if (!t.ok) return t;
  var ss = t.ss, o = SpreadsheetApp.openById(APP.OBMANN_ID), tm = o.getSheetByName('Termine');
  var datum = null, gruppe = String(a.gruppe || ''), termin = null;
  if (a.id) {
    termin = appTerminZeile_(tm, a.id);
    if (!termin) return appFehler_('EINGABE', 'Termin nicht gefunden. Bitte neu laden.');
    if (appNorm_(termin.werte[9]) !== appNorm_(b.name)) return appFehler_('ROLLE', 'Nur die Haupttrainerin bzw. der Haupttrainer entscheidet.');
    datum = termin.werte[1];
    if (!(datum instanceof Date)) return appFehler_('EINGABE', 'Termin ohne Datum.');
  } else {
    datum = appIsoDatum_(a.datum);
    if (!datum) return appFehler_('EINGABE', 'Ungültiges Datum.');
  }
  if (datum < appHeute_()) return appFehler_('STATUS', 'Vergangene Tage bitte in der Trainerdatei ändern.');
  if (appMonatGesperrt_(ss, datum)) return appFehler_('GESPERRT', 'Dieser Monat ist bereits übermittelt und gesperrt.');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  var hinweis = '';
  try {
    var tag = appTagTrainings_(ss, datum);
    var g = termin
      ? tag.filter(function (x) { return x.beginn === appZeitText_(termin.werte[3]) && x.ende === appZeitText_(termin.werte[4]); })[0]
      : tag.filter(function (x) { return x.gruppe === gruppe; })[0];
    if (g) ss.getSheetByName(g.gruppe).getRange(g.zeile, 10).setValue(wert);
    else if (!termin) return appFehler_('EINGABE', 'An diesem Tag hat ' + (gruppe || 'die Gruppe') + ' in deiner Trainerdatei kein Training.');
    else hinweis = ' Deine Trainerdatei hat zu diesen Zeiten kein Training – Stunden bitte dort prüfen.';
    // Feiertags-Termin im Tab Termine nachziehen
    if (!termin && g) {
      var w = tm && tm.getLastRow() >= APP.R0 ? tm.getRange(APP.R0, 1, tm.getLastRow() - APP.R0 + 1, 17).getValues() : [];
      for (var i = 0; i < w.length; i++) {
        if (w[i][1] instanceof Date && appIso_(w[i][1]) === appIso_(datum) && appNorm_(w[i][9]) === appNorm_(b.name)
          && appZeitText_(w[i][3]) === g.beginn && appZeitText_(w[i][4]) === g.ende) { termin = { zeile: APP.R0 + i, werte: w[i] }; break; }
      }
    }
    if (termin) {
      var st = String(termin.werte[11]), gr = String(termin.werte[12]);
      if (wert && st === 'entfällt' && /^Feiertag/.test(gr)) {
        tm.getRange(termin.zeile, 12, 1, 2).setValues([['geplant', 'Findet trotz ' + gr + ' statt']]);
        tm.getRange(termin.zeile, 16, 1, 2).setValues([[b.name, new Date()]]);
      } else if (!wert && st === 'geplant' && /^Findet trotz /.test(gr) && appNorm_(termin.werte[15]) === appNorm_(b.name)) {
        tm.getRange(termin.zeile, 12, 1, 2).setValues([['entfällt', gr.replace(/^Findet trotz /, '').replace(/ statt$/, '')]]);
        tm.getRange(termin.zeile, 16, 1, 2).clearContent();
      }
    }
  } finally {
    lock.releaseLock();
  }
  appCacheNachSchreiben_(b);
  return { ok: true, text: (wert ? 'Training findet trotzdem statt.' : 'Training fällt aus (kein Haken „Training trotzdem“).') + hinweis };
}


function appTrainerdatei_(b) {
  if (!appHatRolle_(b, 'trainer')) return appFehler_('ROLLE', 'Nur für Trainer:innen.');
  if (!b.trainerDatei) return appFehler_('KEINE_DATEI', 'Für dich ist keine Trainerdatei hinterlegt.');
  try { return { ok: true, ss: SpreadsheetApp.openById(b.trainerDatei) }; }
  catch (x) { return appFehler_('DATEI', 'Deine Trainerdatei ist nicht erreichbar.'); }
}

/** Gruppen der Trainerdatei = Gruppenspalten der Gesamtübersicht (Zeile 1 Name, Zeile 2 "Trainings"), die als Blatt existieren. */
function appGruppen_(ss) {
  var g = ss.getSheetByName('Gesamtübersicht');
  if (!g) return [];
  var w = g.getRange(1, 1, 2, Math.min(g.getLastColumn(), 40)).getDisplayValues(), out = [];
  for (var k = 3; k < w[1].length - 1; k++) {
    var n = String(w[0][k]).trim();
    if (w[1][k] === 'Trainings' && w[1][k + 1] === 'Stunden' && n && n !== 'Trainings' && ss.getSheetByName(n)) out.push(n);
  }
  return out;
}

/** Zeile des Datums in einem Kalenderblatt (Spalte A = Datum ab Zeile r0) oder 0. */
function appKalenderZeile_(blatt, r0, datum) {
  if (!blatt) return 0;
  var erster = blatt.getRange(r0, 1).getValue();
  if (!(erster instanceof Date)) return 0;
  var start = new Date(erster.getFullYear(), erster.getMonth(), erster.getDate());
  var diff = Math.round((datum - start) / 86400000);
  if (diff < 0 || diff > 365) return 0;
  var z = r0 + diff, wert = blatt.getRange(z, 1).getValue();
  return wert instanceof Date && appIso_(wert) === appIso_(datum) ? z : 0;
}

function appUebStatus_(ss, jahr, monat) {
  var s = ss.getSheetByName('Übermittlungen');
  if (!s || s.getLastRow() < 2) return { zeile: 0, status: '' };
  var w = s.getRange(2, 1, s.getLastRow() - 1, 7).getValues();
  for (var i = 0; i < w.length; i++) if (Number(w[i][0]) === jahr && Number(w[i][1]) === monat) {
    return { zeile: i + 2, status: String(w[i][2]), begruendung: String(w[i][6] || '') };
  }
  return { zeile: 0, status: '' };
}

/** 0.9.131: Datei mit den Stunden dieses Tages. Tage der vorigen Saison stehen nach dem 1.9. in der Sicherung (Verein.gs, appSaisonAlt_). */
function appStundenDatei_(ss, datum) { return typeof appSaisonAlt_ === 'function' && appSaisonAlt_(ss, datum) || ss; }

function appMonatGesperrt_(ss, datum) {
  var st = appUebStatus_(ss, datum.getFullYear(), datum.getMonth() + 1).status;
  return st === APP_ST.UEB || st === APP_ST.FREI;
}

function appGesperrteMonate_(ss) {
  var s = ss.getSheetByName('Übermittlungen'), out = [];
  if (!s || s.getLastRow() < 2) return out;
  s.getRange(2, 1, s.getLastRow() - 1, 3).getValues().forEach(function (z) {
    if (z[2] === APP_ST.UEB || z[2] === APP_ST.FREI) out.push(Number(z[0]) + '-' + Number(z[1]));
  });
  return out;
}

function appUebBlatt_(ss) {
  var s = ss.getSheetByName('Übermittlungen');
  if (!s) {
    s = ss.insertSheet('Übermittlungen');
    s.getRange('A1:I1').setValues([['Jahr', 'Monat', 'Status', 'Übermittelt am', 'Summe', 'Daten', 'Begründung', 'Bearbeitet von', 'Bearbeitet am']])
      .setFontWeight('bold').setBackground('#12603E').setFontColor('#FFFFFF');
    s.setFrozenRows(1);
    s.getRange('D2:D500').setNumberFormat('dd.MM.yyyy HH:mm'); s.getRange('I2:I500').setNumberFormat('dd.MM.yyyy HH:mm');
    s.getRange('E2:E500').setNumberFormat('#,##0.00 "€"');
    s.setColumnWidth(6, 120);
  }
  return s;
}

function appRechnungsBlatt_(ss) {
  var s = ss.getSheetByName('Rechnungen');
  if (!s) {
    s = ss.insertSheet('Rechnungen');
    s.getRange('A1:F1').setValues([['Datum', 'Betrag', 'Beschreibung', 'Datei', 'Hochgeladen am', 'Erkannter Text (Auszug)']])
      .setFontWeight('bold').setBackground('#12603E').setFontColor('#FFFFFF');
    s.setFrozenRows(1);
    s.getRange('A2:A1000').setNumberFormat('dd.MM.yyyy');
    s.getRange('B2:B1000').setNumberFormat('#,##0.00 "€"');
    s.getRange('E2:E1000').setNumberFormat('dd.MM.yyyy HH:mm');
    [95, 90, 260, 220, 130, 320].forEach(function (w, i) { s.setColumnWidth(i + 1, w); });
  }
  return s;
}

function appStamm_(ss, feld) {
  var s = ss.getSheetByName('Stammdaten');
  if (!s) return '';
  var w = s.getRange(1, 1, Math.min(Math.max(s.getLastRow(), 1), 30), 2).getValues();
  for (var i = 0; i < w.length; i++) if (String(w[i][0]).trim() === feld) return w[i][1];
  return '';
}

/** Saisonjahr eines Monats wie praeJahr_ in PRAE.gs. */
function appPraeJahr_(ss, monat) {
  var s = Number(ss.getSheetByName(APP_PC).getRange('A1').getValue());
  if (s > 2000) return monat >= 9 ? s : s + 1;
  var g = Number(ss.getSheetByName('Gesamtübersicht').getRange('A18').getValue());
  return g > 2000 ? g : new Date().getFullYear();
}

function appPraePruefen_(b, a, vorschau) {
  var monat = Number(a.monat), jahr = Number(a.jahr);
  if (!(monat >= 1 && monat <= 12)) return appFehler_('EINGABE', 'Ungültiger Monat.');
  var t = appTrainerdatei_(b);
  if (!t.ok) return t;
  var ss = t.ss;
  var kal = ss;
  if (appPraeJahr_(ss, monat) !== jahr) { kal = appStundenDatei_(ss, new Date(jahr, monat - 1, 1)); if (kal === ss) return appFehler_('EINGABE', 'Monat gehört nicht zur Saison deiner Trainerdatei.'); }
  var titel = APP_MONATE[monat - 1] + ' ' + jahr;
  var zuFrueh = new Date() < new Date(jahr, monat, 1);
  if (zuFrueh && !vorschau) return appFehler_('ZU_FRUEH', 'Übermitteln ist erst ab dem 1. des Folgemonats möglich.');
  var st = appUebStatus_(ss, jahr, monat);
  if (st.status === APP_ST.UEB) return appFehler_('STATUS', titel + ' wurde bereits übermittelt und wartet auf die Kontrolle durch den Obmann.');
  if (st.status === APP_ST.FREI) return appFehler_('STATUS', titel + ' ist bereits freigegeben.');
  var hinweis = '';
  if (typeof appBankUebernehmen_ === 'function') appBankUebernehmen_(b, ss);   // 0.9.65: im Profil eingetragen, bevor es die Trainerdatei gab
  var ohneName = !appStamm_(ss, APP_STAMM.name), ohneIban = !appStamm_(ss, APP_STAMM.iban);
  if (ohneName || ohneIban) {
    hinweis = [ohneIban ? 'Bitte zuerst im Profil in der Karte „Bankdaten“ deine IBAN eintragen.' : '',
      ohneName ? 'Bitte zuerst in der Trainerdatei im Blatt „Stammdaten“ deinen Namen eintragen.' : ''].filter(Boolean).join(' ');
    if (!vorschau) return appFehler_('STAMMDATEN', hinweis);
  }
  return { ok: true, ss: ss, kal: kal, jahr: jahr, monat: monat, status: st, zuFrueh: zuFrueh, hinweis: hinweis };
}

function appPraeWarnungen_(snap, st) {
  var w = [];
  if (snap.summe > 720) w.push('Die Monatssumme liegt über 720 €.');
  if ((Number(snap.summe) || 0) === 0) w.push('Keine Stunden in diesem Monat (0 €). Der Monat wird nach dem Übermitteln automatisch als erledigt markiert.');
  if (snap.rest > 0) w.push(appEuro_(snap.rest) + ' der Rechnungen passen nicht in freie Tagesfelder.');
  Object.keys(snap.tage).forEach(function (t) { if (snap.tage[t] > APP_RECH_MAX_TAG) w.push('Tag ' + t + ': ' + appEuro_(snap.tage[t]) + ' (über Tageshöchstsatz 120 €).'); });
  if (st && st.status === APP_ST.ZURUECK) w.push('Letzte Zurückweisung: ' + st.begruendung);
  return w;
}

/**
 * Snapshot wie uebSnapshot_ (Freigabe.gs) + praeTagesbetraege_ (PRAE.gs): Monatsansicht der Gesamtübersicht
 * kurz auf den Monat stellen, Tagesbeträge und Zeilen lesen, Auswahl zurückstellen; Rechnungen verteilen.
 */
function appPraeSnapshot_(ss, monat, jahr, mitListe, kal) {   // mitListe (0.9.47): zusätzlich „liste“ je Tag, nur für Vorschau/Stand – nicht im gespeicherten Schnappschuss
  // kal (0.9.131): Datei mit den Stunden, falls der Monat in der Sicherung der vorigen Saison steht
  var g = (kal || ss).getSheetByName('Gesamtübersicht');
  var hc = appLiveSpalte_(g);
  if (!hc) throw new Error('Hilfsspalte der Monatsansicht nicht gefunden.');
  var zelle = g.getRange(22, hc), vorher = zelle.getValue();
  var kopf, werte, anzeige;
  zelle.setValue(monat);
  SpreadsheetApp.flush();
  try {
    var k = g.getRange(23, 1, 1, Math.min(g.getMaxColumns(), 30)).getDisplayValues()[0].map(function (x) { return String(x).trim(); });
    var iBetrag = k.lastIndexOf('Betrag'), iTurnier = k.indexOf('Turnier');
    if (iBetrag < 0 || iTurnier < 0) throw new Error('Monatsansicht: Spalten „Turnier“/„Betrag“ nicht gefunden.');
    kopf = k.slice(0, iBetrag + 1);
    werte = g.getRange(24, 1, 40, kopf.length).getValues();
    anzeige = g.getRange(24, 1, 40, kopf.length).getDisplayValues();
  } finally {
    if (String(vorher) !== String(monat)) { zelle.setValue(vorher); SpreadsheetApp.flush(); }
  }
  var leer = function (w) { return !w || /^[\s0:,.€-]*$/.test(w); };
  var gruppen = [], turniere = [], tage = {}, liste = [], iStd = kopf.lastIndexOf('Stunden');
  werte.forEach(function (z, zi) {
    var d = appPraeDatum_(z[0]);
    if (!d || d.getMonth() + 1 !== monat || d.getFullYear() !== jahr) return;
    for (var i = 1; i < iTurnier; i++) if (!leer(anzeige[zi][i]) && kopf[i] && gruppen.indexOf(kopf[i]) < 0) gruppen.push(kopf[i]);
    var tu = leer(anzeige[zi][iTurnier]) ? '' : anzeige[zi][iTurnier].trim();
    if (tu && turniere.indexOf(tu) < 0) turniere.push(tu);
    var betrag = Number(z[iBetrag]) || 0;
    if (betrag) tage[d.getDate()] = Math.round(((tage[d.getDate()] || 0) + betrag) * 100) / 100;
    if (mitListe) {
      var g1 = [], std = 0;
      for (var q = 1; q < iTurnier; q++) if (!leer(anzeige[zi][q]) && kopf[q] && !/^(stunden|rechnungen?)$/i.test(kopf[q])) { g1.push(kopf[q] + ' ' + anzeige[zi][q].trim()); std += appStundenAnzeige_(anzeige[zi][q]); }
      if (iStd > 0 && !leer(anzeige[zi][iStd])) std = appStundenAnzeige_(anzeige[zi][iStd]);
      if (g1.length || tu || betrag) liste.push({ datum: appIso_(d), gruppen: g1, turnier: tu, stunden: Math.round(std * 100) / 100, betrag: Math.round(betrag * 100) / 100 });
    }
  });
  var zweck = [];
  if (gruppen.length) zweck.push('Kurskosten ' + gruppen.join(', '));
  if (turniere.length) zweck.push('Turnier (' + turniere.join(', ') + ')');
  zweck = zweck.join('\n');
  var einsatztage = Object.keys(tage).length;
  var zeilen = anzeige.filter(function (z) { return z[0] && !/^Keine/.test(z[0]); });

  var rech = [], rs = ss.getSheetByName('Rechnungen');
  if (rs && rs.getLastRow() >= 2) {
    var n = rs.getLastRow() - 1, rw = rs.getRange(2, 1, n, 3).getValues(), rf = rs.getRange(2, 4, n, 1).getFormulas();
    rw.forEach(function (z, i) {
      if (z[0] instanceof Date && z[0].getMonth() + 1 === monat && z[0].getFullYear() === jahr && Number(z[1]) > 0) {
        var m = String(rf[i][0]).match(/HYPERLINK\("([^"]+)"/);
        rech.push({ datum: Utilities.formatDate(z[0], 'Europe/Vienna', 'dd.MM.yyyy'), betrag: Math.round(Number(z[1]) * 100) / 100,
          text: String(z[2] || ''), url: m ? m[1] : '' });
      }
    });
  }
  var verteilung = appRechnungenVerteilen_(tage, rech, monat, jahr);
  if (rech.length) zweck = (zweck ? zweck + '\n' : '') + 'Rechnungen: ' + rech.map(function (r) { return r.text || appEuro_(r.betrag); }).join(', ');
  var summe = Math.round(Object.keys(tage).reduce(function (s, t) { return s + tage[t]; }, 0) * 100) / 100;
  var snap = { name: String(appStamm_(ss, APP_STAMM.name) || ''), jahr: jahr, monat: monat, kopf: kopf, zeilen: zeilen, tage: tage,
    zweck: zweck, summe: summe, rechnungen: rech, einsatztage: einsatztage, rest: verteilung.rest };
  if (mitListe) snap.liste = liste;
  return snap;
}

/** Wie praeRechnungenVerteilen_: Rechnungssumme auf Tage ohne Einsatz verteilen (max. 120 € je Tag). Ändert "tage". */
function appRechnungenVerteilen_(tage, rech, monat, jahr) {
  var rest = Math.round(rech.reduce(function (s, r) { return s + r.betrag; }, 0) * 100) / 100;
  var tageImMonat = new Date(jahr, monat, 0).getDate();
  for (var t = 1; t <= tageImMonat && rest > 0.001; t++) {
    if (tage[t]) continue;
    var b = Math.min(APP_RECH_MAX_TAG, rest);
    tage[t] = Math.round(b * 100) / 100;
    rest = Math.round((rest - b) * 100) / 100;
  }
  return { rest: rest };
}

function appLiveSpalte_(g) {
  var max = g.getMaxColumns();
  if (max <= 30) return 0;
  var notizen = g.getRange(1, 31, 1, max - 30).getNotes()[0];
  for (var i = notizen.length - 1; i >= 0; i--) if (String(notizen[i]).indexOf(APP_LIVE_MARKER) === 0) return 31 + i;
  return 0;
}

function appPraeDatum_(w) {
  if (w instanceof Date) return w;
  var m = String(w).match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  return m ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])) : null;
}

/** 0.9.59: Ist diese Termin-Zeile (Werte A–Q, Spalte O = Quelle) ein Ferientraining? */
function appTerminFerien_(w) { return /^Ferientraining/i.test(String(w[14] || '').trim()); }
/** 0.9.60/0.9.108: In der App angelegtes Mixed-Training oder Hobby Kraiwiesen (Quelle) – ohne Stunden, weil beide 0 € haben. */
var APP_MIXED_RE = /^(Mixed-Training|Hobby-Training \(App\))/i;
/** In der App angelegt (Ferien- oder Mixed-Training)? „geändert von“ darf dort nie geleert werden, sonst löscht TermineErzeugen die Zeile. */
function appTerminEigen_(w) { return appTerminFerien_(w) || appTerminAusApp_(w[14]); }
/** 0.9.112 (Basti 27.12.): einzelnes Training eines anderen Kaders über „+ Termin“ – wie Mixed selbst angelegt, aber mit Stunden (PRAE). */
var APP_ZUSATZ_RE = /^Training \(App\)/i;
function appTerminAusApp_(quelle) { var q = String(quelle || '').trim(); return APP_MIXED_RE.test(q) || APP_ZUSATZ_RE.test(q); }
/**
 * 0.9.128 (Basti 27.12.): Über „+ Termin“ angelegte Termine und Serien gelten nur für die angehakten Kader. Sonst zählt auch der Name des Trainings als Gruppe:
 * „Hobby Mixed“ nur für 2LL Mixed stand sonst bei allen, die Hobby Mixed spielen.
 */
function appNurKader_(training, tag, beginn, quelle) {
  if (appTerminAusApp_(quelle)) return true;
  if (String(quelle || '').trim() !== 'Regel' || typeof appReihen_ !== 'function') return false;
  var r = (APP_MEMO._reihen = APP_MEMO._reihen || appReihen_())[appTrainingsSchluessel_(training, tag, beginn)];
  return !!(r && r.von);
}
/** Gruppen, deren Mitglieder zu einem Training gehören. t = { kader, training, nurKader }. */
function appTerminGruppen_(t) { return appListe_(t.kader).concat(t.nurKader ? [] : [String(t.training || '').trim()]).filter(String); }
/** Tage außerhalb des Zeitraums einer Serie bzw. dort ausgelassene Tage: kein Ausfall, dort war nie ein Training geplant. */
var APP_REIHE_AUS_RE = /^(Training gibt es |Nicht in der Serie: )/;

// 0.9.59 (Basti 23.12.): In den Ferien zählen nur Ferientrainings. Je Ferientag steht im Personal Calender (Urlaub/Ausfälle)
// „Ferien: <Name>“ – damit sind die Regelzeiten aller Gruppen dieses Tages null. Ein Ferientraining schreibt seine Zeiten ins
// passende Gruppenblatt und zählt per Haken „Training trotzdem“. Je Tag gibt es dort nur eine Zeile; bei mehreren Ferientrainings
// steht der früheste Beginn und ein Ende, das die Summe der Stunden ergibt. Die echten Zeiten und die Regelzeit davor stehen in der
// Notiz der Beginn-Zelle, daraus wird die Zeile bei jeder Änderung neu berechnet.
var APP_FERIEN_MARKE_RE = /^Ferien: /;
function appOhneFerien_(text) { return String(text || '').split(' · ').filter(function (x) { return x.trim() && !APP_FERIEN_MARKE_RE.test(x.trim()); }).join(' · ').trim(); }

/** Gruppenblatt eines Ferientrainings: das Regeltraining (Tab Trainings), mit dem es die meisten Kader gemeinsam hat. */
function appFerienGruppe_(kader, gruppen) {
  var s = SpreadsheetApp.openById(APP.OBMANN_ID).getSheetByName('Trainings');
  if (!s) return '';
  var v = s.getDataRange().getDisplayValues(), kz = -1;
  for (var i = 0; i < Math.min(v.length, 8); i++) if (v[i].indexOf('Haupttrainer:in') >= 0) { kz = i; break; }
  if (kz < 0) return '';
  var it = v[kz].indexOf('Training'), ik = v[kz].indexOf('Kader'), soll = appListe_(kader).map(appNorm_), beste = '', punkte = 0;
  if (it < 0 || ik < 0) return '';
  v.slice(kz + 1).forEach(function (z) {
    var name = String(z[it]).trim();
    if (gruppen.indexOf(name) < 0) return;
    var n = appListe_(z[ik]).filter(function (k) { return soll.indexOf(appNorm_(k)) >= 0; }).length;
    if (n > punkte) { punkte = n; beste = name; }
  });
  return beste;
}

/** Wer bei diesem Termin im Einsatz ist: Leitung (Vertretung oder Haupttrainer:in), 2. Trainer:in, Assistenz. e = Eintrag aus App-Einsätze. */
function appFerienPersonen_(haupt, e) {
  return [(e && e.gefuehrtVon) || String(haupt || '').trim()].concat(e && e.zweit && e.zweit !== APP_ZWEIT_OHNE ? [e.zweit] : [], (e && e.assistenz) || []).filter(String);
}

/**
 * Basti 23.12.: Beliebig viele Ferientrainings, auch gleichzeitig – aber eine Trainer:in nie in zwei, eine Halle nie für zwei, und
 * derselbe Ferienkader nur einmal (weitere Trainer:innen kommen dort als 2. Trainer:in/Assistenz dazu). → Text, sonst ''.
 * w = Termin-Zeile (geplant), personen = zu prüfende Namen, nurPersonen = Halle und Kader nicht prüfen.
 */
function appFerienKonflikt_(o, w, personen, nurPersonen) {
  if (!appTerminFerien_(w) || !(w[1] instanceof Date)) return '';
  var s = o.getSheetByName('Termine'), iso = appIso_(w[1]), von = appZeitText_(w[3]), bis = appZeitText_(w[4]), einsaetze = appEinsaetze_(o), text = '';
  if (!s || s.getLastRow() < APP.R0) return '';
  s.getRange(APP.R0, 1, s.getLastRow() - APP.R0 + 1, 17).getValues().some(function (x) {
    if (!appTerminFerien_(x) || String(x[0]).trim() === String(w[0]).trim() || !(x[1] instanceof Date) || appIso_(x[1]) !== iso || String(x[11] || 'geplant') !== 'geplant') return false;
    if (!(appZeitText_(x[3]) < bis && von < appZeitText_(x[4]))) return false;
    var was = x[5] + ' (' + appZeitText_(x[3]) + '–' + appZeitText_(x[4]) + ')', dort = appFerienPersonen_(x[9], einsaetze[String(x[0]).trim()]).map(appNorm_);
    var wer = personen.filter(function (n) { return dort.indexOf(appNorm_(n)) >= 0; })[0];
    if (!nurPersonen && appNorm_(x[5]) === appNorm_(w[5]) && appNorm_(x[6]) === appNorm_(w[6])) text = was + ' ist zu dieser Zeit schon eingetragen. Weitere Trainer:innen gibt dort die Haupttrainerin bzw. der Haupttrainer im Termin an.';
    else if (wer) text = wer + ' ist zu dieser Zeit schon bei ' + was + ' eingeteilt.';
    else if (!nurPersonen && String(x[8]).trim() && String(x[8]).trim() === String(w[8]).trim()) text = 'In dieser Halle ist zu dieser Zeit schon ' + was + '.';
    return !!text;
  });
  return text;
}

function appTerminZeile_(s, id) {
  id = String(id || '').trim();
  if (!s || !id || s.getLastRow() < APP.R0) return null;
  var w = s.getRange(APP.R0, 1, s.getLastRow() - APP.R0 + 1, 17).getValues();
  for (var i = 0; i < w.length; i++) if (String(w[i][0]).trim() === id) return { zeile: APP.R0 + i, werte: w[i] };
  return null;
}

/**
 * Absage in der Stundenliste: Vermerk im Personal Calender (Spalte Urlaub/Ausfälle). Der gilt in der Trainerdatei
 * für alle Gruppen des Tages – außer "Training trotzdem" (Spalte J) ist angehakt. Darum: abgesagte Gruppe (gleiche
 * Zeiten) Haken weg, die anderen Gruppen, die an dem Tag bisher Stunden hatten, bekommen den Haken und zählen weiter.
 */
function appAusfallVermerken_(b, datum, beginn, ende, text, w, nurGruppen) {   // nurGruppen (0.9.75): nur diese Gruppenblätter (2. Trainer:in, Assistenz)
  if (w && APP_MIXED_RE.test(String(w[14] || ''))) return '';   // 0.9.60: ohne Stunden
  try {
    var ss = SpreadsheetApp.openById(b.trainerDatei);
    if (appMonatGesperrt_(ss, datum)) return 'Stundenliste nicht geändert: Monat ist bereits übermittelt.';
    ss = appStundenDatei_(ss, datum);
    var pc = ss.getSheetByName(APP_PC), z = appKalenderZeile_(pc, APP_PC_R0, datum);
    if (!z) return 'Stundenliste nicht geändert: Datum nicht in deiner Trainerdatei.';
    if (w && appTerminFerien_(w)) {   // 0.9.59: nur dieses Ferientraining herausnehmen, andere am selben Tag zählen weiter
      if (!appFerienZeitAendern_(ss, w, false)) return 'Stundenliste nicht geändert: Ferientraining in deiner Trainerdatei nicht gefunden.';
      var cf = pc.getRange(z, APP_SONDER.ausfall.spalte), af = String(cf.getValue() || '').trim();
      cf.setValue(af ? af + ' · ' + text : text);
      return 'In deiner Stundenliste als Ausfall vermerkt.';
    }
    var tag = appTagTrainings_(ss, datum);
    var treffer = tag.filter(function (g) { return g.beginn === appZeitText_(beginn) && g.ende === appZeitText_(ende) && (!nurGruppen || nurGruppen.indexOf(appNorm_(g.gruppe)) >= 0); });
    if (!treffer.length) return 'Stundenliste nicht geändert: Training mit diesen Zeiten in deiner Trainerdatei nicht gefunden.';
    var andere = [];
    tag.forEach(function (g) {
      var gb = ss.getSheetByName(g.gruppe);
      if (treffer.indexOf(g) >= 0) { if (g.trotzdem) gb.getRange(g.zeile, 10).setValue(false); }
      else if (g.zaehlt && !g.trotzdem) { gb.getRange(g.zeile, 10).setValue(true); andere.push(g.gruppe); }
    });
    var c = pc.getRange(z, APP_SONDER.ausfall.spalte), alt = String(c.getValue() || '').trim();
    c.setValue(alt ? alt + ' · ' + text : text);
    return 'In deiner Stundenliste als Ausfall vermerkt' + (andere.length ? ' (' + andere.join(', ') + ' an diesem Tag bleibt: „Training trotzdem“ angehakt).' : '.');
  } catch (x) {
    console.log('Ausfall: ' + x);
    return 'Stundenliste nicht geändert (Trainerdatei nicht erreichbar).';
  }
}

/** w = Termin-Zeile: Die Zeit eines Ferientrainings wurde beim Ausfall aus dem Gruppenblatt genommen – hier kommt sie zurück. */
function appAusfallEntfernen_(b, datum, anfang, w) {
  try {
    var ss = SpreadsheetApp.openById(b.trainerDatei);
    if (appMonatGesperrt_(ss, datum)) return;
    ss = appStundenDatei_(ss, datum);
    var pc = ss.getSheetByName(APP_PC), z = appKalenderZeile_(pc, APP_PC_R0, datum);
    if (!z) return;
    var c = pc.getRange(z, APP_SONDER.ausfall.spalte);
    var teile = String(c.getValue() || '').split(' · ').filter(function (x) { return x.trim() && x.indexOf(anfang) !== 0; });
    if (teile.length) c.setValue(teile.join(' · ')); else c.clearContent();
    if (w && appTerminFerien_(w)) appFerienZeitAendern_(ss, w, true);
  } catch (x) { console.log('Ausfall entfernen: ' + x); }
}

function appOrdner_(eltern, name) {
  var it = eltern ? eltern.getFoldersByName(name) : DriveApp.getFoldersByName(name);
  if (it.hasNext()) return it.next();
  return eltern ? eltern.createFolder(name) : DriveApp.createFolder(name);
}

function appIsoDatum_(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return null;
  var d = appDatum_(iso);
  return isNaN(d.getTime()) || appIso_(d) !== iso ? null : d;
}

/** "18:00" → Tagesanteil (wie uhrzeit_ in Code.gs); ungültig → null. */
function appZeitAnteil_(t) {
  var m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '').trim());
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  return (Number(m[1]) * 60 + Number(m[2])) / 1440;
}

/** Ende im Gruppenblatt: Mitternacht steht dort als 00:00. */
function appEndeText_(t) { var x = appZeitText_(t); return x === '00:00' ? '24:00' : x; }
/** Ende als Tagesanteil, 24:00 = 1. */
function appEndeAnteil_(t) { return appZeitText_(t) === '24:00' ? 1 : appZeitAnteil_(t); }

function appZeitText_(t) {
  var m = /(\d{1,2}):(\d{2})/.exec(String(t || ''));
  return m ? ('0' + m[1]).slice(-2) + ':' + m[2] : '';
}

function appEuro_(x) { return Number(x).toFixed(2).replace('.', ',') + ' €'; }

/** Nach jedem Schreiben: eigene PRAE-Daten, Termine (alle) und Obmann-Übersicht neu lesen. */
function appCacheNachSchreiben_(b) {
  var c = CacheService.getScriptCache();
  c.removeAll(['pr:' + appHash_(b.email), 'prb:' + appHash_(b.email), 'obm']);
  try { SpreadsheetApp.flush(); } catch (x) { /* egal */ }   // 0.9.62: erst schreiben, dann verwerfen – sonst merkt sich eine gleichzeitige Anfrage den alten Stand
  var ks = ['gen'];
  if (APP_BASIS_NUR[APP_AKTION]) APP_BASIS_NUR[APP_AKTION].forEach(function (n) { ks.push('bgen:' + n); });   // 0.9.55
  else if (APP_BASIS_UNBERUEHRT.indexOf(APP_AKTION) < 0) ks.push('bgen');   // 0.9.32
  appZaehlerNeu_(ks);
  APP_MEMO = {};
}

function appGen_() { return (appVorratAn_() ? appZaehler_().gen : CacheService.getScriptCache().get('gen')) || '0'; }


// ───────────────────────────── Einsätze: Vertretung, Assistenz, Zu-/Absagen ─────────────────────────────
//
// Wer ein Training tatsächlich geführt hat (Vertretung) und wer assistiert hat, steht im Tab "App-Einsätze"
// der Obmann-Datei (eine Zeile je Termin-ID). Die Stunden dafür kommen in die Trainerdatei der jeweiligen
// Person: Beginn/Ende im Gruppenblatt des Trainings (nur wenn dort leer), welche Zellen die App selbst
// geschrieben hat, steht in der Spalte "Stunden eingetragen" – nur diese werden beim Zurücknehmen wieder geleert.
// Zu-/Absagen der Spieler:innen stehen im Tab "App-Zusagen".
// Trainings mit APP_SPIELER_RE (Hobby Kraiwiesen) haben keine Trainer:innen im Nachwuchs-Sinn, sondern
// Verantwortliche mit Hallenschlüssel: dürfen absagen, keine Vertretung/Assistenz/PRAE.
// 0.9.111 (Basti 27.12.): ebenso Mixed-Trainings aus der App, bei denen Trainer:innen mit Schlüssel angehakt sind (Quelle „Mixed-Training (App, Schlüssel) · …“).

var APP_RUECKBLICK_TAGE = 14;

/** 1. September der laufenden Saison (ab September neue Saison). */
function appSaisonBeginn_(heute) {
  return new Date(heute.getMonth() >= 8 ? heute.getFullYear() : heute.getFullYear() - 1, 8, 1);
}
var APP_SPIELER_RE = /kraiwies/i;      // Tab-Name ist „Hobby Kraiwiesn“
var APP_TAB_EINSATZ = 'App-Einsätze';
var APP_KOPF_EINSATZ = ['Termin-ID', 'Datum', 'Training', 'Geplant (Haupttrainer:in)', 'Geführt von', 'Assistenz 1', 'Assistenz 2', 'Geändert von', 'Geändert am', 'Stunden eingetragen', '2. Trainer:in', 'Assistenz 3'];   // 2. Trainer:in seit 0.9.53, Assistenz 3 seit 0.9.54
var APP_ASSISTENZ_MAX = 3;
var APP_TAB_ZUSAGEN = 'App-Zusagen';
var APP_KOPF_ZUSAGEN = ['Termin-ID', 'Datum', 'Training', 'Name', 'E-Mail', 'Antwort', 'Kommentar', 'Zeitpunkt', 'Grund', 'Spätmeldung'];   // Grund seit 0.9.8, Spätmeldung seit 0.9.14

// Ebenso Mixed in der VS Kraiwiesen laut Tab „Trainings“: Haupttrainer:in, 2. Trainer:in und Ersatz dort sind die mit Schlüssel.
var APP_KEY_RE = /^Mixed-Training \(App, Schlüssel\)/i;
// 0.9.116: Trainieren Hobby Kraiwiesen und z. B. U13 gemeinsam unter dem Namen des anderen Trainings, ist es ein normales Training mit Haupttrainer:in
function appNurHobby_(kader) { return APP_SPIELER_RE.test(String(kader || '')) && appListe_(kader).every(function (k) { return APP_SPIELER_RE.test(k) || /mixed/i.test(k); }); }
function appSpielerTraining_(t) { return APP_SPIELER_RE.test(String(t.training || '')) || appNurHobby_(t.kader) || APP_KEY_RE.test(String(t.quelle || ''))
  || (String(t.halle || '').trim().toUpperCase() === 'VSK' && /^(?!ferien).*mixed/i.test(String(t.training || '')) && !APP_MIXED_RE.test(String(t.quelle || ''))); }

/** Hat der Termin (t.datum ISO, t.beginn "hh:mm") schon begonnen? Uhrzeit in Wien. */
function appTerminBegonnen_(t) {
  var heute = appIso_(appHeute_());
  if (t.datum !== heute) return t.datum < heute;
  return Utilities.formatDate(new Date(), 'Europe/Vienna', 'HH:mm') >= appZeitText_(t.beginn);
}

/** 0.9.105: Tab „Trainer“ nur einmal lesen, und nur die Spalten A bis F (die übrigen Angaben kommen nicht in den Zwischenspeicher). */
function appTrainerZeilen_(o) {
  return appVorrat_('tr', function () {
    var s = o.getSheetByName(APP.TAB_TRAINER);
    return s ? s.getDataRange().getDisplayValues().slice(1).map(function (z) { return z.slice(0, 6); }) : [];
  });
}

/** Aktive Trainer:innen aus dem Tab "Trainer": Name (Spalte D) und Trainerdatei-ID (Spalte F). */
function appTrainerDateien_(o) {
  var namen = {}, dateien = {};
  appTrainerZeilen_(o).forEach(function (r) {
    var n = String(r[3] || '').trim();
    if (r[0] !== 'Aktiv' || !n) return;
    namen[appNorm_(n)] = n;
    if (String(r[5] || '').trim()) dateien[appNorm_(n)] = String(r[5]).trim();
  });
  var liste = Object.keys(namen).map(function (k) { return namen[k]; }).sort(function (x, y) { return x.localeCompare(y, 'de'); });
  return { namen: namen, dateien: dateien, liste: liste };
}

/**
 * 0.9.54 (Basti 22.12.): Als Assistenz stehen nur die Assistent:innen zur Wahl – aktive Zeilen im Tab „Trainer“ mit der
 * Trainer-Rolle „Assistent“ (im Sheet auch „Assitent“ geschrieben). „ohne“ = aktiv, aber ohne Trainer-Rolle („---“, z. B. Kassier).
 */
function appTrainerGruppen_(o) {
  var r = { assistenten: [], ohne: [] };
  appTrainerZeilen_(o).forEach(function (z) {
    var n = String(z[3] || '').trim(), rolle = String(z[2] || '').trim();
    if (z[0] !== 'Aktiv' || !n) return;
    if (/^ass?is?tent/i.test(rolle)) r.assistenten.push(n);
    else if (/^[-–—]+$/.test(rolle)) r.ohne.push(n);
  });
  return r;
}

function appEinsaetze_(o) {
  var m = {};
  appZeilenWerte_(o, APP_TAB_EINSATZ, APP_KOPF_EINSATZ.length).forEach(function (z, i) {
    var id = String(z[0]).trim();
    if (!id) return;
    var stunden = [];
    try { stunden = JSON.parse(z[9] || '[]'); } catch (x) { stunden = []; }
    m[id] = { zeile: APP.R0 + i, gefuehrtVon: String(z[4] || '').trim(), assistenz: [z[5], z[6], z[11]].map(function (x) { return String(x || '').trim(); }).filter(String),
      geaendertVon: String(z[7] || '').trim(), datum: z[1], haupt: String(z[3] || '').trim(), stunden: stunden, zweit: String(z[10] || '').trim() };
  });
  return m;
}

function appZusagenLesen_(o, mitArchiv) {
  var m = {};
  // 0.9.38: Saison-Auswertungen lesen die archivierten Zusagen mit (zeile 0 = im Archiv, nie zurückschreiben)
  var alt = mitArchiv && typeof appArchivZeilen_ === 'function' ? appArchivZeilen_('Zusagen') : [];
  alt.concat(appTabWerte_('zu', function () { return appZeilenWerte_(o, APP_TAB_ZUSAGEN, APP_KOPF_ZUSAGEN.length); })).forEach(function (z, j) {
    var i = j - alt.length;
    var id = String(z[0]).trim(), antwort = String(z[5] || '').trim();
    if (!id) return;
    if (antwort !== 'zu' && antwort !== 'ab') antwort = '';
    (m[id] = m[id] || []).push({ zeile: i >= 0 ? APP.R0 + i : 0, name: String(z[3]).trim(), email: String(z[4]).trim(), antwort: antwort, kommentar: String(z[6] || ''),
      grund: antwort === 'ab' ? String(z[8] || '').trim() : '', zeit: z[7], training: String(z[2] || '').trim(), spaet: z[9] === true || String(z[9]).toUpperCase() === 'TRUE' });
  });
  Object.keys(m).forEach(function (id) {
    m[id] = appZusagenEinmal_(m[id]).filter(function (x) { return x.antwort; });   // erst danach filtern: eine zurückgenommene Antwort hebt auch die ältere auf
    if (!m[id].length) delete m[id];
  });
  return m;
}

/**
 * 0.9.148 (Basti 2.1.): Jede Person steht je Termin nur einmal da. Nach einem E-Mail-Wechsel (oder mit eigenem Zugang neben dem der Eltern)
 * gab es zwei Zeilen mit demselben Namen und verschiedener Adresse. Es gilt die neuere. Echte Namensgleiche bleiben getrennt.
 */
function appZusagenEinmal_(l) {
  var je = {}, weg = [];
  l.forEach(function (x) {
    var k = appNameKey_(x.name), alt = je[k];
    if (!k || (typeof appIstGast_ === 'function' && appIstGast_(x.email))) return;
    if (!alt) { je[k] = x; return; }
    if (appEmail_(alt.email) !== appEmail_(x.email) && !appMitgliedNachName_(x.name)) return;
    var neuer = appZeitMs_(x.zeit) >= appZeitMs_(alt.zeit);
    weg.push(neuer ? alt : x);
    if (neuer) je[k] = x;
  });
  return weg.length ? l.filter(function (x) { return weg.indexOf(x) < 0; }) : l;
}

function appNameKey_(n) { return appNorm_(n).split(' ').filter(String).sort().join(' '); }
function appZeitMs_(x) { var t = x instanceof Date ? x.getTime() : Date.parse(String(x || '')); return isNaN(t) ? 0 : t; }

/** Mitglieds-ID zu einem Namen, aber nur wenn er in der Mitgliederliste genau einmal vorkommt (sonst ''). */
function appMitgliedNachName_(name) {
  if (!APP_MEMO._nameId) {
    var m = {};
    try {
      appMitgliederAlle_(appDatei_()).liste.forEach(function (x) { var k = appNameKey_(x.nachname + ' ' + x.vorname); m[k] = k in m ? '' : x.id; });
    } catch (e) { console.error('Namen: ' + (e && e.message || e)); m = {}; }   // Memberlist nicht lesbar: nur gleiche E-Mail zählt
    APP_MEMO._nameId = m;
  }
  return APP_MEMO._nameId[appNameKey_(name)] || '';
}

/** Datenzeilen ab Zeile 3 als echte Werte; fehlender Tab → []. */
function appZeilenWerte_(o, name, spalten) {
  var s = o.getSheetByName(name);
  if (!s || s.getLastRow() < APP.R0) return [];
  var n = Math.min(spalten, s.getMaxColumns());
  var w = s.getRange(APP.R0, 1, s.getLastRow() - APP.R0 + 1, n).getValues();
  if (n < spalten) w.forEach(function (z) { while (z.length < spalten) z.push(''); });   // ältere Tabs ohne neue Spalte
  return w;
}

function appEinsatzTab_(o) {
  var s = o.getSheetByName(APP_TAB_EINSATZ), n = APP_KOPF_EINSATZ.length;
  if (!s) return appBlatt_(o, APP_TAB_EINSATZ, 'Wer Trainings tatsächlich geführt bzw. assistiert hat (aus der App)',
    APP_KOPF_EINSATZ, [110, 95, 180, 180, 180, 160, 160, 160, 130, 260, 160, 160]);
  // Neue Spalten nachrüsten: „2. Trainer:in“ (0.9.53), „Assistenz 3“ (0.9.54)
  if (s.getMaxColumns() < n) s.insertColumnsAfter(s.getMaxColumns(), n - s.getMaxColumns());
  for (var c = 11; c <= n; c++) if (String(s.getRange(APP.R0 - 1, c).getValue()) !== APP_KOPF_EINSATZ[c - 1]) s.getRange(APP.R0 - 1, c).setValue(APP_KOPF_EINSATZ[c - 1]);
  return s;
}

function appZusagenTab_(o) {
  var s = o.getSheetByName(APP_TAB_ZUSAGEN);
  if (!s) return appBlatt_(o, APP_TAB_ZUSAGEN, 'Zu- und Absagen der Spieler:innen (aus der App)',
    APP_KOPF_ZUSAGEN, [110, 95, 180, 180, 220, 80, 220, 130, 110, 100]);
  // 0.9.8: Spalte „Grund“ an bestehende Tabs anhängen (gleiches Layout wie die Spalte davor)
  var n = APP_KOPF_ZUSAGEN.length;
  if (s.getMaxColumns() < n) s.insertColumnsAfter(s.getMaxColumns(), n - s.getMaxColumns());
  if (String(s.getRange(2, n).getValue()) !== APP_KOPF_ZUSAGEN[n - 1]) {
    try {
      s.getRange(1, n - 1, Math.max(s.getMaxRows(), 2), 1).copyTo(s.getRange(1, n, Math.max(s.getMaxRows(), 2), 1), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
      s.setColumnWidth(n, 110);
    } catch (x) { console.error('Zusagen-Layout: ' + x); }
    s.getRange(2, n).setValue(APP_KOPF_ZUSAGEN[n - 1]);
  }
  return s;
}

/** Zeile in "App-Einsätze" anlegen oder ändern. w = Werte der Termin-Zeile. */
function appEinsatzSchreiben_(o, id, w, e, von) {
  var s = appEinsatzTab_(o), alt = appEinsaetze_(o)[id];
  var zeile = alt ? alt.zeile : Math.max(s.getLastRow() + 1, APP.R0);
  var ass = (e.assistenz || []).concat(['', '', '']).slice(0, APP_ASSISTENZ_MAX);
  s.getRange(zeile, 1, 1, APP_KOPF_EINSATZ.length).setValues([[id, w[1], w[5], w[9], e.gefuehrtVon || '', ass[0], ass[1], von, new Date(),
    (e.stunden || []).length ? JSON.stringify(e.stunden) : '', e.zweit === undefined ? (alt ? alt.zweit : '') : e.zweit, ass[2]]]);   // nicht mitgegeben = 2. Trainer:in bleibt
}

/**
 * Gruppenblatt eines Termins in einer (fremden) Trainerdatei: zuerst über die Datei der Haupttrainerin bzw. des
 * Haupttrainers (gleiche Zeiten an dem Tag), sonst Training- bzw. Kadername als Blattname.
 */
function appGruppeFuerTermin_(td, w, datum, beginn, ende, ziel) {
  var gruppen = appGruppen_(ziel);
  if (appTerminFerien_(w)) return appFerienGruppe_(w[6], gruppen);
  var hauptId = td.dateien[appNorm_(w[9])];
  if (hauptId) {
    try {
      var hs = SpreadsheetApp.openById(hauptId);
      var g = appTagTrainings_(hs, datum).filter(function (x) { return x.beginn === beginn && x.ende === ende; })[0];
      if (g && gruppen.indexOf(g.gruppe) >= 0) return g.gruppe;
    } catch (x) { console.log('Hauptdatei: ' + x); }
  }
  var namen = [String(w[5] || '').trim()].concat(appListe_(w[6]));
  for (var i = 0; i < namen.length; i++) if (gruppen.indexOf(namen[i]) >= 0) return namen[i];
  return '';
}

/** Ferientrainings eines Tages im Gruppenblatt: { liste: ['09:00–11:00', …], alt: Regelzeit davor, selbst: eigene Zeit der Trainer:in }. */
function appFerienZeiten_(gb, gz) {
  var m = /^Ferientrainings: ([^\n]+)(?:\nRegelzeit: (\S+))?/.exec(String(gb.getRange(gz, 2).getNote() || ''));
  if (m) return { liste: m[1].split(', '), alt: m[2] || '' };
  var d = gb.getRange(gz, 2, 1, 2).getDisplayValues()[0], von = appZeitText_(d[0]), bis = appEndeText_(d[1]), zeit = von && bis ? von + '–' + bis : '';
  if (zeit && gb.getRange(gz, 10).getValue() === true) return { liste: [zeit], alt: '', selbst: true };   // zählt weiter mit
  return { liste: [], alt: zeit };
}

function appFerienZeitenSchreiben_(gb, gz, f) {
  var min = function (t) { return Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)); }, zelle = gb.getRange(gz, 2), bereich = gb.getRange(gz, 2, 1, 2);
  if (!f.liste.length) {
    var a = f.alt ? f.alt.split('–') : null;
    if (a) bereich.setValues([[appZeitAnteil_(a[0]), appEndeAnteil_(a[1])]]); else bereich.clearContent();
    gb.getRange(gz, 10).setValue(false);
    zelle.setNote('');
    return;
  }
  f.liste.sort();
  var start = min(f.liste[0]), summe = 0, ende = 0;
  f.liste.forEach(function (x) {   // gleichzeitige Trainings zählen nicht doppelt
    var v = Math.max(min(x.split('–')[0]), ende), b = min(x.split('–')[1]);
    if (b > v) { summe += b - v; ende = b; }
  });
  bereich.setValues([[start / 1440, (start + summe) / 1440]]);
  gb.getRange(gz, 10).setValue(true);
  zelle.setNote('Ferientrainings: ' + f.liste.join(', ') + (f.alt ? '\nRegelzeit: ' + f.alt : ''));
}

function appFerienZeitWeg_(gb, gz, beginn, ende) {
  var f = appFerienZeiten_(gb, gz), i = f.selbst ? -1 : f.liste.indexOf(beginn + '–' + ende);
  if (i < 0) return false;
  f.liste.splice(i, 1);
  appFerienZeitenSchreiben_(gb, gz, f);
  return true;
}

/** Zeit eines Ferientrainings (w = Termin-Zeile) im Gruppenblatt wieder dazunehmen (dazu) oder herausnehmen → gefunden? */
function appFerienZeitAendern_(ss, w, dazu) {
  if (appSpielerTraining_({ training: w[5], kader: w[6], halle: w[8], quelle: w[14] })) return false;   // 0.9.60: Hobby Kraiwiesen ohne Stunden
  var gb = ss.getSheetByName(appFerienGruppe_(w[6], appGruppen_(ss)) || '-'), gz = appKalenderZeile_(gb, APP_GR_R0, w[1]);
  if (!gz) return false;
  var beginn = appZeitText_(w[3]), ende = appZeitText_(w[4]);
  if (!dazu) return appFerienZeitWeg_(gb, gz, beginn, ende);
  var f = appFerienZeiten_(gb, gz);
  if (f.liste.indexOf(beginn + '–' + ende) < 0) { f.liste.push(beginn + '–' + ende); appFerienZeitenSchreiben_(gb, gz, f); }
  return true;
}

/** Stunden eines geänderten Ferientrainings umtragen (alt/neu = Termin-Zeilen) → neue Liste „Stunden eingetragen“. */
function appFerienStundenNeu_(td, e, alt, neu, hinweise) {
  if (appSpielerTraining_({ training: neu[5], kader: neu[6] })) {   // 0.9.60: Hobby Kraiwiesen hat Verantwortliche, keine Stunden/PRAE
    if (alt && e) appStundenZurueck_(td, e.stunden, e.stunden.map(function (s) { return s.name; }), alt[1], hinweise);
    return [];
  }
  var bisher = e ? e.stunden : [], ohne = [], namen = [neu[9]], vertreten = !!(e && e.gefuehrtVon);
  bisher.forEach(function (s) { if (appNorm_(s.name) !== appNorm_(alt[9]) && appNorm_(s.name) !== appNorm_(neu[9])) namen.push(s.name); });
  if (alt) appStundenZurueck_(td, bisher, bisher.map(function (s) { return s.name; }), alt[1], hinweise);
  namen.forEach(function (n, i) {
    if (!i && vertreten) return;   // die Vertretung bekommt die Stunden, nicht die Haupttrainer:in
    var st = appStundenFuer_(td, n, neu, neu[1], appZeitText_(neu[3]), appZeitText_(neu[4]));
    if (st.text) hinweise.push(st.text);
    if (st.eintrag) ohne.push(st.eintrag);
  });
  return ohne;
}

/** Beginn/Ende ins Gruppenblatt schreiben, wenn dort leer. Liegt Urlaub/Feiertag am Tag, zählt es per "Training trotzdem". */
function appStundenEintragen_(ss, gruppe, datum, beginn, ende, ferien) {
  if (appMonatGesperrt_(ss, datum)) return { ok: false, text: 'Monat ist bereits übermittelt' };
  ss = appStundenDatei_(ss, datum);
  var gb = ss.getSheetByName(gruppe), gz = appKalenderZeile_(gb, APP_GR_R0, datum);
  if (!gz) return { ok: false, text: 'Datum im Blatt ' + gruppe + ' nicht gefunden' };
  var d = gb.getRange(gz, 2, 1, 2).getDisplayValues()[0];
  if (ferien) {
    var f = appFerienZeiten_(gb, gz);
    if (f.selbst && f.liste[0] === beginn + '–' + ende) return { ok: true, eingetragen: false };   // von der Trainer:in selbst eingetragen und angehakt
    f.liste.push(beginn + '–' + ende);
    appFerienZeitenSchreiben_(gb, gz, f);
    return { ok: true, eingetragen: true, j: true, ferien: true };
  }
  if (d[0] || d[1]) {
    if (appZeitText_(d[0]) === beginn && appZeitText_(d[1]) === ende) return { ok: true, eingetragen: false };
    return { ok: false, text: gruppe + ' hat dort schon ' + appZeitText_(d[0]) + '–' + appZeitText_(d[1]) };
  }
  gb.getRange(gz, 2, 1, 2).setValues([[appZeitAnteil_(beginn), appZeitAnteil_(ende)]]);
  var hi = gb.getRange(gz, 8, 1, 3).getValues()[0], j = false;
  if ((String(hi[0] || '').trim() || String(hi[1] || '').trim()) && hi[2] !== true) { gb.getRange(gz, 10).setValue(true); j = true; }
  return { ok: true, eingetragen: true, j: j };
}

/** Stunden für eine Person eintragen; Ergebnis: Eintrag für "Stunden eingetragen" und/oder Hinweis. */
function appStundenFuer_(td, person, w, datum, beginn, ende) {
  if (APP_MIXED_RE.test(String(w[14] || ''))) return { eintrag: null, text: '' };   // 0.9.60: ohne Stunden
  var id = td.dateien[appNorm_(person)];
  if (!id) return { text: person + ' hat keine Trainerdatei – Stunden nicht eingetragen.' };
  var ss;
  try { ss = SpreadsheetApp.openById(id); } catch (x) { return { text: 'Trainerdatei von ' + person + ' nicht erreichbar – Stunden nicht eingetragen.' }; }
  var gruppe = appGruppeFuerTermin_(td, w, datum, beginn, ende, ss);
  if (!gruppe) return { text: 'In der Trainerdatei von ' + person + ' gibt es kein passendes Gruppenblatt – Stunden bitte dort eintragen.' };
  var r = appStundenEintragen_(ss, gruppe, datum, beginn, ende, appTerminFerien_(w));
  if (!r.ok) return { text: 'Stunden für ' + person + ' nicht eingetragen (' + r.text + ').' };
  var eintrag = r.eingetragen ? { name: person, gruppe: gruppe, beginn: beginn, ende: ende, j: r.j } : null;
  if (r.ferien) eintrag.ferien = true;
  return { eintrag: eintrag, text: '' };
}

/** Von der App eingetragene Stunden der genannten Personen wieder entfernen; gibt die übrigen Einträge zurück. */
function appStundenZurueck_(td, stunden, namen, datum, hinweise) {
  var weg = namen.map(appNorm_);
  return (stunden || []).filter(function (e) {
    if (weg.indexOf(appNorm_(e.name)) < 0) return true;
    try {
      var ss = SpreadsheetApp.openById(td.dateien[appNorm_(e.name)]);
      if (appMonatGesperrt_(ss, datum)) { hinweise.push('Stunden von ' + e.name + ' bleiben (Monat bereits übermittelt).'); return false; }
      ss = appStundenDatei_(ss, datum);
      var gb = ss.getSheetByName(e.gruppe), gz = appKalenderZeile_(gb, APP_GR_R0, datum);
      if (!gz) return false;
      if (e.ferien) { appFerienZeitWeg_(gb, gz, e.beginn, e.ende); return false; }
      var d = gb.getRange(gz, 2, 1, 2).getDisplayValues()[0];
      if (appZeitText_(d[0]) === e.beginn && appZeitText_(d[1]) === e.ende) {
        gb.getRange(gz, 2, 1, 2).clearContent();
        if (e.j) gb.getRange(gz, 10).setValue(false);
      }
    } catch (x) { hinweise.push('Stunden von ' + e.name + ' bitte in deren Trainerdatei prüfen.'); }
    return false;
  });
}

function appTerminDaten_(w) {
  return { id: String(w[0]), datum: w[1] instanceof Date ? appIso_(w[1]) : '', beginn: appZeitText_(w[3]), ende: appZeitText_(w[4]), training: w[5], kader: w[6], halle: w[8], quelle: w[14],
    nurKader: appNurKader_(w[5], w[2], appZeitText_(w[3]), w[14]) };
}

/** Haupttrainer:in trägt eine Vertretung ein (oder ändert sie). Termin bleibt geplant. */
function appTerminErsatz_(b, a, uebernahme) {   // uebernahme (0.9.84): nur aus appVertretungZusagen_, bekommt { w, von, hinweise } zurück
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), tm = o.getSheetByName('Termine'), td = appTrainerDateien_(o);
  var ersatz = td.namen[appNorm_(a.ersatz)];
  if (!ersatz) return appFehler_('EINGABE', 'Bitte eine Person aus der Liste wählen.');
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  var w, hinweise = [], alt;
  try {
    var r = appTerminZeile_(tm, a.id);
    if (!r) return appFehler_('EINGABE', 'Termin nicht gefunden. Bitte neu laden.');
    w = r.werte;
    var t = appTerminDaten_(w);
    var obmannDarf = appHatRolle_(b, 'obmann') && !b.nurLesen;
    if (!uebernahme && !obmannDarf && !appIstHaupt_(o, w, b)) return appFehler_('ROLLE', 'Die Vertretung trägt die Haupttrainerin bzw. der Haupttrainer (oder der Obmann) ein.');
    if (appSpielerTraining_(t)) return appFehler_('EINGABE', 'Bei diesem Training gibt es keine Vertretung.');
    if (String(w[11] || 'geplant') !== 'geplant') return appFehler_('STATUS', 'Dieser Termin ist ' + w[11] + '.');
    if (!t.datum) return appFehler_('STATUS', 'Termin ohne Datum.');
    if (appNorm_(ersatz) === appNorm_(w[9])) return appFehler_('EINGABE', 'Das ist die geplante Haupttrainerin bzw. der geplante Haupttrainer.');
    alt = appEinsaetze_(o)[t.id] || { assistenz: [], stunden: [] };
    if (uebernahme) {
      t.haupt = String(w[9] || '').trim();
      var nein = appVertretungPruefen_(o, b, t, alt);
      if (nein) return nein;
    }
    if (appNorm_(alt.gefuehrtVon) === appNorm_(ersatz)) return { ok: true, text: ersatz + ' ist bereits als Vertretung eingetragen.' };
    var belegt = appFerienKonflikt_(o, w, [ersatz], true);
    if (belegt) return appFehler_('BELEGT', belegt);
    var stunden = alt.gefuehrtVon ? appStundenZurueck_(td, alt.stunden, [alt.gefuehrtVon], w[1], hinweise) : (alt.stunden || []);
    var neu = appStundenFuer_(td, ersatz, w, w[1], t.beginn, t.ende);
    if (neu.eintrag) stunden.push(neu.eintrag);
    if (neu.text) hinweise.push(neu.text);
    // Übernimmt die eingetragene 2. Trainerin bzw. der 2. Trainer, ist diese Stelle an dem Tag wieder frei
    var zweit = alt.zweit && appNorm_(alt.zweit) === appNorm_(ersatz) ? '' : alt.zweit || '';
    appEinsatzSchreiben_(o, t.id, w, { gefuehrtVon: ersatz, assistenz: alt.assistenz.filter(function (n) { return appNorm_(n) !== appNorm_(ersatz); }), stunden: stunden, zweit: zweit }, b.name);
    tm.getRange(r.zeile, 16, 1, 2).setValues([[b.name, new Date()]]);
    var gesucht = typeof appVertretungErledigt_ === 'function' ? appVertretungErledigt_(o, w, ersatz) : '';   // 0.9.84
    if (uebernahme) { uebernahme.w = w; uebernahme.von = gesucht; }
  } finally {
    lock.releaseLock();
  }
  // Ausfall immer in der Trainerdatei der geplanten Haupttrainer:in vermerken (auch wenn der Obmann einträgt)
  var hauptDatei = td.dateien[appNorm_(w[9])];
  if (hauptDatei) {
    var haupt = { trainerDatei: hauptDatei };
    if (alt.gefuehrtVon) appAusfallEntfernen_(haupt, w[1], 'Vertretung: ' + w[5]);
    var h = appAusfallVermerken_(haupt, w[1], w[3], w[4], 'Vertretung: ' + w[5] + ' – ' + ersatz, w);
    if (h) hinweise.unshift(appNorm_(w[9]) === appNorm_(b.name) ? h : h.replace('deiner Trainerdatei', 'der Trainerdatei von ' + w[9]));
  }
  appCacheNachSchreiben_(b);
  if (uebernahme) uebernahme.hinweise = hinweise.join(' ');
  return { ok: true, text: ersatz + ' als Vertretung eingetragen (statt ' + w[9] + ').' + (hinweise.length ? ' ' + hinweise.join(' ') : '') };
}

/** Vertretung wieder entfernen: Haupttrainer:in übernimmt wieder. */
function appErsatzEntfernen_(b, a) {
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), tm = o.getSheetByName('Termine'), td = appTrainerDateien_(o);
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  var w, hinweise = [];
  try {
    var r = appTerminZeile_(tm, a.id);
    if (!r) return appFehler_('EINGABE', 'Termin nicht gefunden. Bitte neu laden.');
    w = r.werte;
    var t = appTerminDaten_(w), alt = appEinsaetze_(o)[t.id];
    if (!alt || !alt.gefuehrtVon) return appFehler_('STATUS', 'Keine Vertretung eingetragen.');
    if (appNorm_(alt.geaendertVon) !== appNorm_(b.name) && !(appHatRolle_(b, 'obmann') && !b.nurLesen) && !appIstHaupt_(o, w, b))
      return appFehler_('ROLLE', 'Nur die Haupttrainerin bzw. der Haupttrainer (oder der Obmann).');
    var belegt = appFerienKonflikt_(o, w, [String(w[9])], true);
    if (belegt) return appFehler_('BELEGT', belegt);
    var stunden = appStundenZurueck_(td, alt.stunden, [alt.gefuehrtVon], w[1], hinweise);
    appEinsatzSchreiben_(o, t.id, w, { gefuehrtVon: '', assistenz: alt.assistenz, stunden: stunden }, b.name);
    if (!appTerminEigen_(w) && String(w[11]) === 'geplant' && !/^Findet trotz /.test(String(w[12])) && (appNorm_(w[15]) === appNorm_(b.name) || appHatRolle_(b, 'obmann'))) tm.getRange(r.zeile, 16, 1, 2).clearContent();
  } finally {
    lock.releaseLock();
  }
  var hauptDatei = td.dateien[appNorm_(w[9])];
  if (hauptDatei) appAusfallEntfernen_({ trainerDatei: hauptDatei }, w[1], 'Vertretung: ' + w[5], w);
  var wieder = typeof appVertretungWiederOffen_ === 'function' ? appVertretungWiederOffen_(o, b, w, alt.gefuehrtVon) : '';   // 0.9.84
  appCacheNachSchreiben_(b);
  return { ok: true, text: 'Vertretung entfernt.' + wieder + (hinweise.length ? ' ' + hinweise.join(' ') : '') };
}

/** 2. Trainer:in laut Tab „Trainings“ für eine Termin-Zeile (w = Werte). */
function appZweitGeplant_(o, w) {
  var f = appTrainingsFunktionen_(o)[appTrainingsSchluessel_(w[5], w[2], appZeitText_(w[3]))] || [];
  return (f.filter(function (x) { return x.funktion === APP_ZWEIT; })[0] || {}).name || '';
}

/**
 * 0.9.53 (Basti 22.12.): 2. Trainer:in für diesen Tag eintragen, wechseln (a.name) oder entfernen (a.name leer).
 * Gleiche Regeln und Stundenlogik wie bei der Vertretung: Haupttrainer:in oder Obmann, Stunden kommen in die Trainerdatei der
 * eingetragenen Person; wer laut Plan 2. Trainer:in wäre und durch jemand anderen ersetzt wird, bekommt den Ausfall vermerkt.
 * 0.9.54 (Basti 22.12.): nichts voreingestellt – ohne Eintrag bleibt der Plan (und die Trainerdatei) unberührt. Jede Trainer:in ist
 * wählbar, auch wer zur selben Zeit ein anderes Training leitet (dann mit Hinweis).
 */
function appZweitTrainer_(b, a) {
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), tm = o.getSheetByName('Termine'), td = appTrainerDateien_(o);
  var neu = String(a.name || '').trim() ? td.namen[appNorm_(a.name)] : '';
  if (neu === undefined) return appFehler_('EINGABE', 'Bitte eine Person aus der Liste wählen.');
  var lock = LockService.getScriptLock(), w, plan, vorher, bisher, hinweise = [];
  lock.waitLock(30000);
  try {
    var r = appTerminZeile_(tm, a.id);
    if (!r) return appFehler_('EINGABE', 'Termin nicht gefunden. Bitte neu laden.');
    w = r.werte;
    var t = appTerminDaten_(w), einsaetze = appEinsaetze_(o), alt = einsaetze[t.id] || { gefuehrtVon: '', assistenz: [], stunden: [], zweit: '' };
    if (!(appHatRolle_(b, 'obmann') && !b.nurLesen) && !appIstHaupt_(o, w, b)) return appFehler_('ROLLE', 'Das trägt die Haupttrainerin bzw. der Haupttrainer (oder der Obmann) ein.');
    if (appSpielerTraining_(t)) return appFehler_('EINGABE', 'Bei diesem Training gibt es keine 2. Trainer:in.');
    if (String(w[11] || 'geplant') !== 'geplant') return appFehler_('STATUS', 'Dieser Termin ist ' + w[11] + '.');
    if (!t.datum) return appFehler_('STATUS', 'Termin ohne Datum.');
    plan = appZweitGeplant_(o, w);
    vorher = alt.zweit; bisher = vorher === APP_ZWEIT_OHNE ? '' : vorher || '';
    if (appNorm_(bisher) === appNorm_(neu)) return { ok: true, text: neu ? neu + ' ist bereits als 2. Trainer:in eingetragen.' : 'Keine 2. Trainer:in eingetragen.' };
    if (neu) {
      if (appNorm_(neu) === appNorm_(alt.gefuehrtVon || w[9])) return appFehler_('EINGABE', neu + ' leitet dieses Training schon.');
      var belegt = appFerienKonflikt_(o, w, [neu], true);
      if (belegt) return appFehler_('BELEGT', belegt);
      if (alt.assistenz.some(function (n) { return appNorm_(n) === appNorm_(neu); })) return appFehler_('EINGABE', neu + ' ist hier schon als Assistenz eingetragen.');
      var belegt = appBelegtFunktion_(appZeilen_(o, 'Termine', 17), appTrainingsFunktionen_(o), einsaetze)(t), wo = Object.keys(belegt).filter(function (n) { return appNorm_(n) === appNorm_(neu); })[0];
      if (wo) hinweise.push('Achtung: ' + neu + ' leitet zur selben Zeit ' + belegt[wo] + '.');
    }
    var stunden = bisher ? appStundenZurueck_(td, alt.stunden, [bisher], w[1], hinweise) : (alt.stunden || []);
    if (neu && appNorm_(neu) !== appNorm_(plan)) {   // wer im Plan steht, hat die Stunden schon in der eigenen Trainerdatei
      var s = appStundenFuer_(td, neu, w, w[1], t.beginn, t.ende);
      if (s.eintrag) stunden.push(s.eintrag);
      if (s.text) hinweise.push(s.text);
    }
    appEinsatzSchreiben_(o, t.id, w, { gefuehrtVon: alt.gefuehrtVon, assistenz: alt.assistenz, stunden: stunden,
      zweit: neu }, b.name);
  } finally {
    lock.releaseLock();
  }
  var planDatei = plan ? td.dateien[appNorm_(plan)] : '', art = '2. Trainer:in: ' + w[5];
  if (planDatei) {
    var person = { trainerDatei: planDatei };
    var ersetzt = function (n) { return !!n && appNorm_(n) !== appNorm_(plan); };   // „–“ (0.9.53: bewusst niemand) zählt auch
    if (ersetzt(vorher) && !ersetzt(neu)) appAusfallEntfernen_(person, w[1], art);
    else if (!ersetzt(vorher) && ersetzt(neu)) {
      var h = appAusfallVermerken_(person, w[1], w[3], w[4], art + ' – ' + neu);
      if (h) hinweise.unshift(plan + ': ' + h.replace(/deine[rm]? (Stundenliste|Trainerdatei)/g, 'der $1'));
    }
  }
  appCacheNachSchreiben_(b);
  return { ok: true, zweit: neu, text: (neu ? neu + ' als 2. Trainer:in eingetragen.' : '2. Trainer:in entfernt.') + (hinweise.length ? ' ' + hinweise.join(' ') : '') };
}

/** Wer das Training geführt hat, trägt bis zu 3 Assistent:innen ein; deren Stunden kommen in ihre Trainerdatei. */
function appAssistenz_(b, a) {
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), tm = o.getSheetByName('Termine'), td = appTrainerDateien_(o);
  var namen = [], ungueltig = false;
  (Array.isArray(a.namen) ? a.namen : []).forEach(function (n) {
    var x = td.namen[appNorm_(n)];
    if (!x) ungueltig = true; else if (namen.indexOf(x) < 0) namen.push(x);
  });
  if (ungueltig) return appFehler_('EINGABE', 'Bitte nur Personen aus der Liste wählen.');
  if (namen.length > APP_ASSISTENZ_MAX) return appFehler_('EINGABE', 'Höchstens ' + APP_ASSISTENZ_MAX + ' Assistent:innen.');
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  var hinweise = [];
  try {
    var r = appTerminZeile_(tm, a.id);
    if (!r) return appFehler_('EINGABE', 'Termin nicht gefunden. Bitte neu laden.');
    var w = r.werte, t = appTerminDaten_(w);
    var alt = appEinsaetze_(o)[t.id] || { gefuehrtVon: '', assistenz: [], stunden: [] };
    var leitung = alt.gefuehrtVon || String(w[9]);
    if (appNorm_(leitung) !== appNorm_(b.name)) return appFehler_('ROLLE', 'Assistenz trägt ein, wer das Training geführt hat.');
    if (appSpielerTraining_(t)) return appFehler_('EINGABE', 'Bei diesem Training gibt es keine Assistenz.');
    if (String(w[11] || 'geplant') !== 'geplant') return appFehler_('STATUS', 'Dieser Termin ist ' + w[11] + '.');
    if (!t.datum || !appTerminBegonnen_(t)) return appFehler_('ZU_FRUEH', 'Assistenz kann erst ab Trainingsbeginn eingetragen werden.');
    if (appDatum_(t.datum) < new Date(appHeute_().getTime() - APP_RUECKBLICK_TAGE * 86400000)) return appFehler_('STATUS', 'Dieser Termin liegt zu weit zurück. Bitte in der Trainerdatei eintragen.');
    if (namen.some(function (n) { return appNorm_(n) === appNorm_(leitung); })) return appFehler_('EINGABE', 'Du führst das Training selbst.');
    var zweit = alt.zweit === APP_ZWEIT_OHNE ? '' : alt.zweit;
    if (zweit && namen.some(function (n) { return appNorm_(n) === appNorm_(zweit); })) return appFehler_('EINGABE', zweit + ' ist hier schon 2. Trainer:in.');
    var weg = alt.assistenz.filter(function (n) { return namen.indexOf(n) < 0; });
    var dazu = namen.filter(function (n) { return alt.assistenz.indexOf(n) < 0; });
    var erlaubt = appTrainerGruppen_(o).assistenten, falsch = erlaubt.length ? dazu.filter(function (n) { return erlaubt.indexOf(n) < 0; }) : [];
    if (falsch.length) return appFehler_('EINGABE', falsch.join(', ') + ' hat im Tab „Trainer“ nicht die Rolle Assistent.');
    var belegt = dazu.length ? appFerienKonflikt_(o, w, dazu, true) : '';
    if (belegt) return appFehler_('BELEGT', belegt);
    var stunden = appStundenZurueck_(td, alt.stunden, weg, w[1], hinweise);
    dazu.forEach(function (n) {
      var e = appStundenFuer_(td, n, w, w[1], t.beginn, t.ende);
      if (e.eintrag) stunden.push(e.eintrag);
      if (e.text) hinweise.push(e.text);
    });
    appEinsatzSchreiben_(o, t.id, w, { gefuehrtVon: alt.gefuehrtVon, assistenz: namen, stunden: stunden }, b.name);
  } finally {
    lock.releaseLock();
  }
  appCacheNachSchreiben_(b);
  return { ok: true, assistenz: namen, text: (namen.length ? 'Assistenz: ' + namen.join(', ') + '.' : 'Keine Assistenz eingetragen.') + (hinweise.length ? ' ' + hinweise.join(' ') : '') };
}

/** Spieler:in sagt zu ("zu"), ab ("ab") oder nimmt die Antwort zurück (""). 0.9.8: a.grund (krank/verletzt/…), Turniere (ID T|…). */
function appZusage_(b, a) {
  if (!appHatRolle_(b, 'spieler') && !appHatRolle_(b, 'gast')) return appFehler_('ROLLE', 'Nur für Spieler:innen.');
  var antwort = a.antwort === 'zu' || a.antwort === 'ab' ? a.antwort : '';
  var kommentar = String(a.kommentar || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  var grund = antwort === 'ab' && APP_ABSAGE_GRUENDE[a.grund] ? String(a.grund) : '';
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), tm = o.getSheetByName('Termine');
  if (/^V\|/.test(String(a.id || ''))) return appZusageVeranstaltung_(o, b, a, antwort, kommentar, grund);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var id, datumText, titel, kader, termin = null, spaet = false, ampelText = '';
    if (/^T\|/.test(String(a.id || ''))) {
      // Turnier aus dem Jahreskalender: ID T|<ISO>|<Kader>
      var teile = String(a.id).split('|'), iso = teile[1], k = teile.slice(2).join('|');
      var j = appJkDaten_(o).filter(function (x) { return appIso_(x.d) === iso && appListe_(x.kader).indexOf(k) >= 0; })[0];
      if (!j) return appFehler_('EINGABE', 'Turnier nicht gefunden. Bitte neu laden.');
      if (!appSpieltagDabei_(o, b, k)) return appFehler_('ROLLE', 'Du bist für diesen Kader nicht eingetragen.');
      if (iso < appIso_(appHeute_())) return appFehler_('STATUS', 'Das Turnier ist schon vorbei.');
      id = String(a.id); datumText = appDeText_(j.d); titel = 'Turnier' + (j.bezeichnung ? ': ' + j.bezeichnung : ''); kader = k;
    } else {
      var r = appTerminZeile_(tm, a.id);
      if (!r) return appFehler_('EINGABE', 'Termin nicht gefunden. Bitte neu laden.');
      var w = r.werte, t = appTerminDaten_(w);
      var passt = appTerminGruppen_(t).some(function (x) { return b.spielt.indexOf(x) >= 0; });
      if (!passt) return appFehler_('ROLLE', 'Du bist für diese Gruppe nicht eingetragen.');
      if (String(w[11] || 'geplant') !== 'geplant') return appFehler_('STATUS', 'Dieser Termin ist ' + w[11] + '.');
      if (!t.datum || appTerminBegonnen_(t)) return appFehler_('STATUS', 'Das Training hat schon begonnen.');
      id = t.id; datumText = w[1]; titel = w[5]; kader = t.kader;
      t.haupt = String(w[9] || '').trim();
      termin = t;
    }
    // 0.9.67: Gilt automatisch „zugesagt“, ist das Zurücknehmen einer Absage wieder eine Zusage (mit Frist und Maximum)
    var standard = appStandardFuer_(o, termin || { id: id, datum: String(a.id).split('|')[1], beginn: '', kader: kader });
    // Absage nur mit Grund, „Sonstiges“ mit Text – 0.9.34: entscheidet die Haupttrainer:in je Training (Trainingsregel „grund“)
    if (antwort === 'ab' && (termin ? appPflichtTraining_(termin.training) : appPflichtKader_(kader, o)) && !appIstNurGast_(b)) {
      if (!grund) return appFehler_('EINGABE', 'Bitte einen Grund für die Absage wählen.');
      if (grund === 'sonstiges' && !kommentar) return appFehler_('EINGABE', 'Bitte kurz schreiben, warum du nicht kommen kannst.');
    }
    var s = appZusagenTab_(o), zeile = 0, alteZeile = null;
    appZeilenWerte_(o, APP_TAB_ZUSAGEN, APP_KOPF_ZUSAGEN.length).forEach(function (z, i) {
      if (String(z[0]).trim() === id && appMeineZeile_(z[4], z[3], b) && (!alteZeile || appZeitMs_(z[7]) >= appZeitMs_(alteZeile[7]))) { zeile = APP.R0 + i; alteZeile = z; }
    });
    var alteAntwort = alteZeile ? String(alteZeile[5]) : '';
    if (termin && !appIstNurGast_(b) && appSpaeteAbsage_(termin, antwort, alteAntwort, alteZeile ? String(alteZeile[8] || '').trim() : '', standard)) {
      if (!grund) return appFehler_('GRUND', 'In den letzten ' + APP_ABSAGE_GRUND_STUNDEN + ' Stunden vor dem Training brauchen wir eine Begründung. Bitte sag mit Grund ab.');
      if (grund === 'sonstiges' && !kommentar) return appFehler_('GRUND', 'Bitte kurz schreiben, warum du nicht kommen kannst (Absage in den letzten ' + APP_ABSAGE_GRUND_STUNDEN + ' Stunden).');
    }
    if (!antwort && standard === 'zu' && alteAntwort === 'ab') antwort = 'zu';
    // 0.9.14: Trainingsregeln der Haupttrainer:in (Anmeldefrist/Ampel, Maximum)
    var warAuto = standard === 'zu' && alteAntwort !== 'zu' && alteAntwort !== 'ab';   // schon automatisch dabei: weder Spätmeldung noch „voll“
    if (termin && antwort === 'zu' && !warAuto && typeof appRegelPruefen_ === 'function') {
      var pr = appRegelPruefen_(o, b, termin, alteZeile);
      if (pr.fehler) return appFehler_(pr.code || 'STATUS', pr.fehler);
      spaet = pr.spaet; ampelText = pr.text || '';
    }
    if (!zeile) zeile = Math.max(s.getLastRow() + 1, APP.R0);
    s.getRange(zeile, 1, 1, APP_KOPF_ZUSAGEN.length).setValues([[id, datumText, appOhneFormel_(titel), appOhneFormel_(b.name), b.email, antwort, antwort ? appOhneFormel_(kommentar) : '', new Date(), grund, spaet]]);
  } finally {
    lock.releaseLock();
  }
  appCacheNachSchreiben_(b);
  if (!antwort && standard === 'zu') return { ok: true, antwort: 'zu', auto: true, text: 'Antwort zurückgenommen. Es gilt wieder automatisch: zugesagt.' };
  return { ok: true, antwort: antwort, spaet: spaet, text: antwort === 'zu' ? 'Zugesagt.' + (ampelText ? ' ' + ampelText : '') : antwort === 'ab' ? 'Abgesagt' + (grund ? ' (' + APP_ABSAGE_GRUENDE[grund] + ')' : '') + '.' : 'Antwort zurückgenommen.' };
}

/**
 * Gehört eine Zusage-Zeile dieser Person? Gleicher Name UND gleiche E-Mail (Geschwister teilen sich die Eltern-Adresse).
 * 0.9.148: Andere E-Mail (Adresse gewechselt) zählt nur, wenn der Name einmalig ist und die Mitglieds-ID zu diesem Zugang gehört.
 */
function appMeineZeile_(email, name, b) {
  if (appNameKey_(name) !== appNameKey_(b.name)) return false;
  if (appEmail_(email) === b.email) return true;
  if (typeof appIstGast_ === 'function' && (appIstGast_(email) || appIstGast_(b.email))) return false;
  var id = appMitgliedNachName_(name);
  return !!id && (b.kindAktiv ? b.kindAktiv === id : appListe_(b.mitgliedsId).indexOf(id) >= 0);
}

function appIstNurGast_(b) { return b.rollen.length === 1 && b.rollen[0] === 'gast'; }

/** Zu-/Absage zu einer Vereins-Veranstaltung (ID „V|<News-ID>“). */
function appZusageVeranstaltung_(o, b, a, antwort, kommentar, grund) {
  var nid = String(a.id).slice(2);
  var n = appNewsLesen_(o).filter(function (x) { return x.id === nid && x.art === 'veranstaltung'; })[0];
  if (!n) return appFehler_('EINGABE', 'Termin nicht gefunden. Bitte neu laden.');
  if (!appNewsFuer_(n, b, 'spieler')) return appFehler_('ROLLE', 'Diese Veranstaltung ist nicht für deine Gruppe.');
  if (appTerminBegonnen_({ datum: n.datum, beginn: n.von })) return appFehler_('STATUS', 'Die Veranstaltung hat schon begonnen.');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var s = appZusagenTab_(o), zeile = 0;
    appZeilenWerte_(o, APP_TAB_ZUSAGEN, APP_KOPF_ZUSAGEN.length).forEach(function (z, i) {
      if (String(z[0]).trim() === a.id && appMeineZeile_(z[4], z[3], b)) zeile = APP.R0 + i;
    });
    if (!zeile) zeile = Math.max(s.getLastRow() + 1, APP.R0);
    s.getRange(zeile, 1, 1, APP_KOPF_ZUSAGEN.length).setValues([[a.id, appDeText_(appDatum_(n.datum)), appOhneFormel_(n.titel), appOhneFormel_(b.name), b.email, antwort, antwort ? appOhneFormel_(kommentar) : '', new Date(), grund, false]]);
  } finally {
    lock.releaseLock();
  }
  appCacheNachSchreiben_(b);
  return { ok: true, antwort: antwort, text: antwort === 'zu' ? 'Zugesagt.' : antwort === 'ab' ? 'Abgesagt' + (grund ? ' (' + APP_ABSAGE_GRUENDE[grund] + ')' : '') + '.' : 'Antwort zurückgenommen.' };
}

var APP_ABSAGE_GRUENDE = { krank: 'Krank', verletzt: 'Verletzt', schule: 'Schule / Arbeit', urlaub: 'Urlaub / Familie', sonstiges: 'Sonstiges' };

/** Zu-/Absagen für die Anzeige; Trainer:innen/Obmann sehen bei Absagen den Grund. */
function appZusagenListe_(zs, mitGrund) {
  var ab = zs.filter(function (x) { return x.antwort === 'ab'; });
  var r = { zu: zs.filter(function (x) { return x.antwort === 'zu'; }).map(function (x) { return x.name; }), ab: ab.map(function (x) { return x.name; }) };
  if (mitGrund) r.abText = ab.map(function (x) {
    var g = [APP_ABSAGE_GRUENDE[x.grund] || '', x.kommentar].filter(String).join(': ');
    return x.name + (g ? ' (' + g + ')' : '');
  });
  // 0.9.15: Köpfe (Profilbild-Schlüssel, Spitzname oder Vorname) für die runde Bilderliste
  if (typeof appPersonKopf_ === 'function') r.koepfe = zs.map(function (x) {
    if (!x.h) return appPersonKopf_(x.email, x.name, x.antwort);
    return { k: x.h, n: appSpitznamenAlle_()[x.h] || x.vorname || appVorname_(x.name), a: x.antwort, auto: 1 };
  });
  return r;
}

/**
 * 0.9.34 (Basti 18.12.): Die Vereinsregel „Abmeldepflicht mit Begründung“ (Leistungskader + Walters Gruppe) ist weg.
 * Ob eine Absage begründet werden muss, legt die Haupttrainer:in je Training fest (Trainingsregel grund: true/false,
 * abgefragt bei der Ersteinrichtung). Die alte Liste dient nur noch als Vorschlag im Dialog.
 */
var APP_PFLICHT_VORSCHLAG = ['U14 LK', 'U16 LK', '3LLD LK', 'U18 T1', 'U20', '2LLD'];
function appPflichtVorschlag_(kader) {
  var norm = function (k) { return String(k).replace(/\s+/g, '').toLowerCase(); }, l = APP_PFLICHT_VORSCHLAG.map(norm);
  return appListe_(kader).some(function (k) { return l.indexOf(norm(k)) >= 0; });
}
/** Absage nur mit Begründung (und An-/Abmeldepflicht) für dieses Training? */
function appPflichtTraining_(training) {
  var r = typeof appRegeln_ === 'function' ? appRegeln_()[String(training || '').trim()] : null;
  return !!(r && r.grund === true);
}
/** Kader-Anzeige (Anwesenheit): mindestens ein Training dieses Kaders verlangt eine Begründung. */
function appPflichtKader_(kader, o) {
  var regeln = typeof appRegeln_ === 'function' ? appRegeln_() : {}, mit = Object.keys(regeln).filter(function (k) { return regeln[k] && regeln[k].grund === true; });
  if (!mit.length) return false;
  var ks = appListe_(kader);
  return appTermineRoh_(o || appDatei_()).some(function (t) {
    return mit.indexOf(String(t.training).trim()) >= 0 && appListe_(t.kader).some(function (k) { return ks.indexOf(k) >= 0; });
  });
}

/**
 * Basti 24.12.: Wer für ein Training angemeldet war (selbst oder automatisch) und in den letzten 12 Stunden davor absagt, braucht einen
 * Grund – in allen Kadern, zusätzlich zur Trainingsregel „grund“. Eine Zusage still zurückzunehmen zählt als Absage, außer sie gilt
 * danach automatisch weiter. Der Grund einer Absage lässt sich ändern, aber nicht mehr löschen.
 */
var APP_ABSAGE_GRUND_STUNDEN = 12;
function appAbsageGrundAb_(t) { return appWienMin_(t.datum, t.beginn) - APP_ABSAGE_GRUND_STUNDEN * 60; }
function appSpaeteAbsage_(t, antwort, alteAntwort, alterGrund, standard) {
  if (antwort === 'zu' || !t.beginn || appJetztMin_() < appAbsageGrundAb_(t)) return false;
  if (alteAntwort === 'ab') return antwort === 'ab' && !!alterGrund;
  if (standard === 'zu') return antwort === 'ab';
  return alteAntwort === 'zu';
}

/** Darf absagen: Haupttrainer:in (bei mehreren jede); bei Spieler-Trainings (Kraiwiesen) alle eingetragenen Verantwortlichen. */
function appDarfAbsagen_(o, w, b) {
  if (appIstHaupt_(o, w, b)) return true;
  if (!appSpielerTraining_({ training: w[5], kader: w[6], halle: w[8], quelle: w[14] })) return false;
  var tagKurz = String(w[2] || '').trim();
  var f = appTerminAusApp_(w[14]) ? [] : appTrainingsFunktionen_(o)[appTrainingsSchluessel_(w[5], tagKurz, appZeitText_(w[3]))] || [];
  return f.concat(appListe_(w[10]).map(function (n) { return { name: n }; }))
    .some(function (x) { return appNorm_(x.name) === appNorm_(b.name); });
}


// ───────────────────────────── Hallensperren (Obmann) ─────────────────────────────
//
// Tab "Sperren" (Datum, Halle, Von, Bis, Grund, Quelle, Eingetragen am) – dieselbe Quelle wie TermineErzeugen.
// Ganztägige Sperren aus dem Jahreskalender (JK-Daten Spalte D) werden nur angezeigt.
// "Abhaken" = geprüft: Präfix in der Spalte Quelle (keine neue Spalte, TermineEinrichten würde sie löschen).
// Nach jeder Änderung werden die Termine des Tages wie in TermineErzeugen nachgezogen (nur Zeilen ohne "geändert von").

var APP_HALLEN = ['VSE', 'MSE', 'VSK'];
var APP_GEPRUEFT = '✓ geprüft';

function appSperrenListe_(b) {
  if (!appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Nur für Obmann / Vorstand.');
  var o = appDatei_(), heute = appHeute_(), bis = new Date(heute.getTime() + 180 * 86400000);
  var sperren = appSperrenZeilen_(o).filter(function (s) { return s.d >= heute && s.d <= bis; }).map(function (s) {
    return { zeile: s.zeile, datum: appIso_(s.d), halle: s.halle, von: s.von, bis: s.bis, grund: s.grund, quelle: s.quelle.replace(/^✓ geprüft[^·]*· ?/, ''),
      geprueft: s.quelle.indexOf(APP_GEPRUEFT) === 0, ausMail: /E-Mail/.test(s.quelle) };
  });
  var jk = appJkDaten_(o).filter(function (j) { return j.hallen.length && j.d >= heute && j.d <= bis; })
    .map(function (j) { return { datum: appIso_(j.d), hallen: j.hallen }; });
  return { ok: true, folgen: !b.nurLesen && typeof appSperrFolgen_ === 'function' ? appSperrFolgen_(o) : [], sperren: sperren, jahreskalender: jk, hallen: APP_HALLEN, stand: new Date().toISOString() };
}

function appSperrenZeilen_(o) {
  return appZeilenWerte_(o, 'Sperren', 7).map(function (z, i) {
    var d = z[0] instanceof Date ? new Date(z[0].getFullYear(), z[0].getMonth(), z[0].getDate()) : appPraeDatum_(z[0]);
    return { zeile: APP.R0 + i, d: d, halle: String(z[1] || '').trim().toUpperCase(), von: appZeitText_(z[2]), bis: appZeitText_(z[3]),
      grund: String(z[4] || ''), quelle: String(z[5] || '') };
  }).filter(function (s) { return s.d && s.halle; });
}

/** JK-Daten: Zeile je Tag – Datum, Turnier-Kader, Bezeichnung, Halle gesperrt (ganzer Tag). */
function appJkDaten_(o) {   // 0.9.62: beim Lesen aus den Grunddaten (Datum als Text gespeichert)
  if (!appVorratAn_()) return appJkDatenLesen_(o);
  return appVorrat_('jk', function () { return appJkDatenLesen_(o).map(function (j) { j.d = appIso_(j.d); return j; }); })
    .map(function (j) { j.d = appDatum_(j.d); return j; });
}
function appJkDatenLesen_(o) {
  var s = o.getSheetByName('JK-Daten');
  if (!s || s.getLastRow() < 2) return [];
  var jk = s.getRange(2, 1, s.getLastRow() - 1, 4).getDisplayValues().map(function (z) {
    var iso = appIsoAusDe_(z[0]);
    var sp = String(z[3] || '');
    var bez = String(z[2] || '').trim();
    return { d: iso ? appDatum_(iso) : null, kader: String(appKaderText_(z[1]) || '').trim(), bezeichnung: bez,
      hallen: /alle/i.test(sp) ? APP_HALLEN.slice() : APP_HALLEN.filter(function (h) { return sp.indexOf(h) >= 0; }),
      ort: typeof appSpieltagOrt_ === 'function' ? appSpieltagOrt_(bez) : '', quelle: 'jk' };
  }).filter(function (j) { return j.d; });
  // 0.9.16: Spieltage aus der Turnierplanung der App (Tab „App-Spieltage“) – gleicher Aufbau, Ort als eigenes Feld
  return typeof appSpieltageApp_ === 'function' ? appSpieltageApp_(o, jk) : jk;
}

/** Neue Sperre(n) anlegen oder eine bestehende ändern (Zeit begrenzen, Grund). Von/Bis leer = ganzer Tag. */
function appSperreSpeichern_(b, a) {
  if (!appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Nur für Obmann / Vorstand.');
  var datum = appIsoDatum_(a.datum);
  if (!datum) return appFehler_('EINGABE', 'Bitte ein gültiges Datum wählen.');
  if (datum < appHeute_()) return appFehler_('EINGABE', 'Vergangene Tage bitte nicht mehr ändern.');
  var von = String(a.von || '').trim(), bis = String(a.bis || '').trim();
  if ((von && appZeitAnteil_(von) === null) || (bis && appZeitAnteil_(bis) === null)) return appFehler_('EINGABE', 'Zeiten bitte als hh:mm.');
  if (von && bis && appZeitAnteil_(bis) <= appZeitAnteil_(von)) return appFehler_('EINGABE', '„Bis“ muss nach „Von“ liegen.');
  var grund = String(a.grund || '').replace(/\s+/g, ' ').trim().slice(0, 150);
  var hallen = (Array.isArray(a.hallen) ? a.hallen : [a.halle]).map(function (h) { return String(h || '').toUpperCase(); })
    .filter(function (h) { return APP_HALLEN.indexOf(h) >= 0; });
  if (!hallen.length) return appFehler_('EINGABE', 'Bitte mindestens eine Halle wählen.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), s = o.getSheetByName('Sperren');
  if (!s) return appFehler_('DATEI', 'Tab „Sperren“ fehlt in der Obmann-Datei.');
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  var tage = [datum];
  try {
    von = von ? appZeitText_(von) : ''; bis = bis ? appZeitText_(bis) : '';
    if (a.zeile) {
      var alt = appSperrenZeilen_(o).filter(function (x) { return x.zeile === Number(a.zeile); })[0];
      if (!alt || appIso_(alt.d) !== String(a.altDatum || appIso_(alt.d)) || alt.halle !== String(a.altHalle || alt.halle)) return appFehler_('EINGABE', 'Sperre nicht gefunden. Bitte neu laden.');
      tage.push(alt.d);
      s.getRange(alt.zeile, 1, 1, 5).setValues([[datum, hallen[0], von, bis, grund]]);
    } else {
      var start = Math.max(s.getLastRow() + 1, APP.R0);
      s.getRange(start, 1, hallen.length, 7).setValues(hallen.map(function (h) {
        return [datum, h, von, bis, grund, APP_GEPRUEFT + ' (' + b.vorname + ') · App: ' + b.name, new Date()];
      }));
    }
  } finally {
    lock.releaseLock();
  }
  var n = appSperrenAufTermineTage_(o, tage);
  appCacheNachSchreiben_(b);
  return { ok: true, folgen: typeof appSperrFolgenTage_ === 'function' ? appSperrFolgenTage_(o, tage) : [], text: (a.zeile ? 'Sperre geändert.' : hallen.length + ' Sperre(n) eingetragen.') + (n ? ' ' + n + ' Termin(e) angepasst.' : '') };
}

function appSperreLoeschen_(b, a) {
  if (!appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Nur für Obmann / Vorstand.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), s = o.getSheetByName('Sperren');
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  var alt;
  try {
    alt = appSperrenZeilen_(o).filter(function (x) { return x.zeile === Number(a.zeile); })[0];
    if (!alt || appIso_(alt.d) !== String(a.datum) || alt.halle !== String(a.halle)) return appFehler_('EINGABE', 'Sperre nicht gefunden. Bitte neu laden.');
    s.deleteRow(alt.zeile);
  } finally {
    lock.releaseLock();
  }
  var n = appSperrenAufTermine_(o, alt.d);
  appCacheNachSchreiben_(b);
  return { ok: true, folgen: typeof appSperrFolgenTage_ === 'function' ? appSperrFolgenTage_(o, [alt.d]) : [], text: 'Sperre entfernt.' + (n ? ' ' + n + ' Termin(e) wieder geplant.' : '') };
}

/** Abhaken: Sperre als geprüft markieren (oder wieder offen). */
function appSperrePruefen_(b, a) {
  if (!appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Nur für Obmann / Vorstand.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), s = o.getSheetByName('Sperren');
  var alt = appSperrenZeilen_(o).filter(function (x) { return x.zeile === Number(a.zeile); })[0];
  if (!alt || appIso_(alt.d) !== String(a.datum) || alt.halle !== String(a.halle)) return appFehler_('EINGABE', 'Sperre nicht gefunden. Bitte neu laden.');
  var rein = alt.quelle.replace(/^✓ geprüft[^·]*· ?/, '');
  s.getRange(alt.zeile, 6).setValue(a.wert ? APP_GEPRUEFT + ' (' + b.vorname + ') · ' + rein : rein);
  return { ok: true, text: a.wert ? 'Als geprüft abgehakt.' : 'Wieder offen.' };
}

/** Termine eines Tages an die Sperren anpassen – Regel wie TermineErzeugen; manuell geänderte Zeilen bleiben. */
function appSperrenAufTermine_(o, d) { return appSperrenAufTermineTage_(o, [d]); }

/** Wie oben für mehrere Tage auf einmal (Termine, Sperren und JK-Daten werden nur einmal gelesen). */
function appSperrenAufTermineTage_(o, tage) {
  var tm = o.getSheetByName('Termine');
  if (!tm || tm.getLastRow() < APP.R0 || !tage.length) return 0;
  var isos = {};
  tage.forEach(function (d) { isos[appIso_(d)] = true; });
  var sperrenAlle = appSperrenZeilen_(o), ganzJe = {};
  appJkDaten_(o).forEach(function (j) { var i = appIso_(j.d); if (isos[i]) ganzJe[i] = j.hallen; });
  var w = tm.getRange(APP.R0, 1, tm.getLastRow() - APP.R0 + 1, 17).getValues(), n = 0;
  var min = function (t) { var m = /(\d{1,2}):(\d{2})/.exec(t || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
  w.forEach(function (z, i) {
    if (!(z[1] instanceof Date)) return;
    // 0.9.59: Ferientrainings tragen immer „geändert von“ und richten sich trotzdem nach den Sperren – außer der Obmann hat sie freigegeben
    if (String(z[15] || '').trim() && (!appTerminEigen_(z) || /^Freigegeben trotz Hallensperre/.test(String(z[12] || '')))) return;
    var iso = appIso_(z[1]);
    if (!isos[iso]) return;
    var ganz = ganzJe[iso] || [];
    var sperren = sperrenAlle.filter(function (s) { return appIso_(s.d) === iso; });
    var halle = String(z[8] || '').trim().toUpperCase(), st = String(z[11] || 'geplant'), gr = String(z[12] || '');
    var vonSperre = st === 'entfällt' && /^(Sperre |Halle gesperrt \()/.test(gr);
    if (st !== 'geplant' && !vonSperre) return;
    var b0 = min(appZeitText_(z[3])), e0 = min(appZeitText_(z[4])), neu = '';
    if (ganz.indexOf(halle) >= 0) neu = 'Halle gesperrt (' + halle + ')';
    else sperren.some(function (s) {
      if (s.halle !== halle) return false;
      if ((!s.von && !s.bis) || (b0 < min(s.bis || '23:59') && e0 > min(s.von || '00:00'))) {
        neu = 'Sperre ' + halle + (s.von ? ' ' + s.von + '–' + s.bis : '') + (s.grund ? ': ' + s.grund : '');
        return true;
      }
      return false;
    });
    if (neu && (st !== 'entfällt' || gr !== neu)) { tm.getRange(APP.R0 + i, 12, 1, 2).setValues([['entfällt', neu]]); n++; }
    else if (!neu && vonSperre) { tm.getRange(APP.R0 + i, 12, 1, 2).setValues([['geplant', '']]); n++; }
  });
  return n;
}

// ───────────────────────────── Turniertage ─────────────────────────────
//
// Turniere stehen im Jahreskalender (JK-Daten: Kader + Bezeichnung) und werden nur dort vom Obmann gepflegt.
// Die Haupttrainerin / der Haupttrainer des Kaders bestätigt in der App „absolviert“ und wählt bis zu 2 Assistent:innen;
// dann kommt der Turniertag in den Personal Calender (Spalte C) der jeweiligen Trainerdatei → PRAE-Turnierpauschale.
// Festgehalten in "App-Einsätze" mit ID T|<Datum>|<Kader>.

function appTurnierId_(iso, kader) { return 'T|' + iso + '|' + kader; }

/** Haupttrainer:innen je Kader (aus allen Terminen). */
function appKaderHaupt_(o) {
  return appMerken_('kh', function () {
    var m = {};
    appTabZeilen_(o, 'Termine', 10).forEach(function (z) {
      if (!z[9]) return;
      appListe_(z[6]).forEach(function (k) { (m[k] = m[k] || []).indexOf(z[9]) < 0 && m[k].push(z[9]); });
    });
    return m;
  });
}

/** Turniere im Zeitraum als Termin-Objekte (für appTermine_). */
function appTurniere_(o, b, ab, bis, einsaetze, modus) {
  var haupt = appKaderHaupt_(o), name = appNorm_(b.name), heute = appHeute_(), out = [];
  appJkDaten_(o).forEach(function (j) {
    if (!j.kader || j.d < ab || j.d > bis) return;
    appListe_(j.kader).forEach(function (k) {
      var iso = appIso_(j.d), id = appTurnierId_(iso, k), e = einsaetze[id] || {}, ort = j.ort || appSpieltagOrt_(j.bezeichnung);
      var hl = haupt[k] || [];
      var binHaupt = hl.some(function (n) { return appNorm_(n) === name; });
      var binAss = (e.assistenz || []).some(function (n) { return appNorm_(n) === name; });
      var binLeitung = appNorm_(e.gefuehrtVon) === name;
      var meins = modus === 'obmann' || (modus === 'spieler' ? b.spielt.indexOf(k) >= 0 : binHaupt || binAss || binLeitung || b.kader.indexOf(k) >= 0);
      if (!meins) return;
      var vergangen = j.d < heute;
      out.push({ id: id, typ: 'turnier', datum: iso, tag: '', beginn: j.beginn || '', ende: j.beginn || '', training: appSpieltagTitel_(j, appIstHeimOrt_(ort)),
        kader: k, ort: ort, treffpunkt: j.treffpunkt || '', gegner: j.gegner || '', halle: '', haupt: hl.join(', '), status: 'geplant', grund: '', hinweis: '',
        trainer: hl.map(function (n) { return { funktion: 'Haupttrainer:in', name: n }; }),
        gefuehrtVon: e.gefuehrtVon || '', assistenz: e.assistenz || [], absolviert: !!e.gefuehrtVon,
        leitung: e.gefuehrtVon || '', meins: true, vergangen: vergangen,
        grundAnzeige: binHaupt ? 'haupt' : binAss ? 'assistenz' : modus === 'trainer' ? 'kader' : '',
        meineFunktion: binAss ? 'Assistenz' : '', spieltag: modus !== 'spieler' && !vergangen && j.app && appSpieltagAenderbar_(o, b, j.app) ? j.app : undefined,   // 0.9.120: ✏️ im Termin
        kannAbsolviert: modus === 'trainer' && (binHaupt || binLeitung) && j.d <= heute && j.d >= new Date(heute.getTime() - APP_RUECKBLICK_TAGE * 86400000) });
    });
  });
  return out;
}

/** Turnier bestätigen (absolviert + Assistenz) oder Bestätigung zurücknehmen. */
function appTurnierAbsolviert_(b, a) {
  var teile = String(a.id || '').split('|');
  if (teile.length !== 3 || teile[0] !== 'T') return appFehler_('EINGABE', 'Turnier nicht gefunden.');
  var datum = appIsoDatum_(teile[1]), kader = teile[2];
  if (!datum) return appFehler_('EINGABE', 'Turnier nicht gefunden.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), td = appTrainerDateien_(o);
  var j = appJkDaten_(o).filter(function (x) { return appIso_(x.d) === teile[1] && appListe_(x.kader).indexOf(kader) >= 0; })[0];
  if (!j) return appFehler_('EINGABE', 'Turnier steht nicht (mehr) im Jahreskalender.');
  var es = appEinsaetze_(o), alt = es[a.id] || { gefuehrtVon: '', assistenz: [], stunden: [] };
  var hl = appKaderHaupt_(o)[kader] || [];
  var darf = hl.concat([alt.gefuehrtVon]).some(function (n) { return n && appNorm_(n) === appNorm_(b.name); });
  if (!darf) return appFehler_('ROLLE', 'Bestätigen kann die Haupttrainerin bzw. der Haupttrainer des Kaders.');
  var heute = appHeute_();
  if (datum > heute) return appFehler_('ZU_FRUEH', 'Erst am Turniertag oder danach bestätigen.');
  if (datum < new Date(heute.getTime() - APP_RUECKBLICK_TAGE * 86400000)) return appFehler_('STATUS', 'Liegt zu weit zurück. Bitte beim Obmann melden.');
  var namen = [], ungueltig = false;
  (Array.isArray(a.namen) ? a.namen : []).forEach(function (n) { var x = td.namen[appNorm_(n)]; if (!x) ungueltig = true; else if (namen.indexOf(x) < 0 && appNorm_(x) !== appNorm_(b.name)) namen.push(x); });
  if (ungueltig) return appFehler_('EINGABE', 'Bitte nur Personen aus der Liste wählen.');
  if (namen.length > 2) return appFehler_('EINGABE', 'Höchstens 2 Assistent:innen.');
  var leitung = a.absolviert ? (alt.gefuehrtVon || b.name) : '';
  var personen = a.absolviert ? [leitung].concat(namen) : [];
  var text = 'Turnier: ' + (j.bezeichnung || 'Turnier') + ' (' + kader + ')';
  var hinweise = [];
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var bleiben = [];
    (alt.stunden || []).forEach(function (e) {
      if (personen.some(function (p) { return appNorm_(p) === appNorm_(e.name); })) { bleiben.push(e); return; }
      var h = appTurniertagEntfernen_(td, e.name, datum, e.turnier);
      if (h) hinweise.push(h);
    });
    personen.forEach(function (p) {
      if (bleiben.some(function (e) { return appNorm_(e.name) === appNorm_(p); })) return;
      var r = appTurniertagEintragen_(td, p, datum, text);
      if (r.eintrag) bleiben.push(r.eintrag);
      if (r.text) hinweise.push(r.text);
    });
    appEinsatzSchreiben_(o, a.id, [a.id, datum, '', '', '', text, kader, '', '', hl.join(', ')],
      { gefuehrtVon: leitung, assistenz: a.absolviert ? namen : [], stunden: bleiben }, b.name);
  } finally {
    lock.releaseLock();
  }
  appCacheNachSchreiben_(b);
  return { ok: true, text: (a.absolviert ? 'Turnier bestätigt' + (namen.length ? ', Assistenz: ' + namen.join(', ') : '') + '.' : 'Bestätigung zurückgenommen.')
    + (hinweise.length ? ' ' + hinweise.join(' ') : '') };
}

function appTurniertagEintragen_(td, person, datum, text) {
  var id = td.dateien[appNorm_(person)];
  if (!id) return { text: person + ' hat keine Trainerdatei – Turniertag nicht eingetragen.' };
  try {
    var ss = SpreadsheetApp.openById(id);
    if (appMonatGesperrt_(ss, datum)) return { text: 'Turniertag für ' + person + ' nicht eingetragen (Monat bereits übermittelt).' };
    ss = appStundenDatei_(ss, datum);
    var pc = ss.getSheetByName(APP_PC), z = appKalenderZeile_(pc, APP_PC_R0, datum);
    if (!z) return { text: 'Turniertag für ' + person + ' nicht eingetragen (Datum nicht in der Trainerdatei).' };
    var c = pc.getRange(z, APP_SONDER.turnier.spalte), alt = String(c.getValue() || '').trim();
    if (alt) return { eintrag: null, text: '' };              // Tag zählt schon als Turniertag
    c.setValue(text);
    return { eintrag: { name: person, turnier: text } };
  } catch (x) { return { text: 'Trainerdatei von ' + person + ' nicht erreichbar.' }; }
}

function appTurniertagEntfernen_(td, person, datum, text) {
  try {
    var ss = SpreadsheetApp.openById(td.dateien[appNorm_(person)]);
    if (appMonatGesperrt_(ss, datum)) return 'Turniertag von ' + person + ' bleibt (Monat bereits übermittelt).';
    ss = appStundenDatei_(ss, datum);
    var pc = ss.getSheetByName(APP_PC), z = appKalenderZeile_(pc, APP_PC_R0, datum);
    if (!z) return '';
    var c = pc.getRange(z, APP_SONDER.turnier.spalte);
    if (String(c.getValue() || '').trim() === text) c.clearContent();
    return '';
  } catch (x) { return 'Turniertag von ' + person + ' bitte in deren Trainerdatei prüfen.'; }
}

// ───────────────────────────── Mitglieder, Kader, E-Mail-Verteiler ─────────────────────────────
//
// Quelle: Tab "Memberlist …" (Kopfzeile mit Vorname/Kader, darunter Mitglieder). Obmann sieht alles,
// Trainer:innen nur Mitglieder ihrer Kader und nur Name, Geburtsdatum, Jahrgang, Telefon (Bastis Vorgabe 14.12.).

var APP_ML_FELDER = { status: 'Status', vorname: 'Vorname', nachname: 'Nachname', jahrgang: 'Jahrgang', geburtsdatum: 'Geburts datum',
  kader: 'Kader', mobil: 'Mobilnummer', email: 'E-Mail', ort: 'Ort', plz: 'PLZ', strasse: 'Straße / Hausnummer', sonder: 'Sonder regelung',
  sem1: '1. · Sep–Feb', sem2: '2. · Mär–Aug', camp: 'Camp angemeldet', campAnz: 'Camp Anzahlung bezahlt', campRest: 'Camp Rest bezahlt',
  id: 'Mitglieds-ID', klubraum: 'Klubraum', pdf: 'Anmeldung PDF',
  // 0.9.2: Saisonkarten / Zusatz als Checkbox-Spalten (Kopf beginnt mit diesem Text, z. B. „Saisonkarte Mixed – 180 €“)
  saisonSenior: 'Saisonkarte Senior Hobby', saisonJunior: 'Saisonkarte Junior Hobby', saisonMixed: 'Saisonkarte Mixed', liga: 'Zusatzpaket Ligabeitrag',
  geschlecht: 'Geschlecht' };   // 0.9.32: optional (Mixedliga-Zusatz)
var APP_ML_PRAEFIX = ['saisonSenior', 'saisonJunior', 'saisonMixed', 'liga'];
// Köpfe dürfen auch die Namen aus der Finanzen-Tabelle tragen (z. B. „Ligagebühr Mixed (LL) – 20 €“)
var APP_ML_RE = { saisonSenior: /^saisonkarte\s+senior/i, saisonJunior: /^saisonkarte\s+junior/i, saisonMixed: /^saisonkarte\s+mixed/i, liga: /^(zusatzpaket\s+)?liga/i };
var APP_ML_TRAINER = ['vorname', 'nachname', 'jahrgang', 'geburtsdatum', 'mobil', 'kader', 'id'];   // id für den Kind-QR (0.9.8)

function appMemberBlatt_(o) {
  var s = o.getSheets().filter(function (x) { return /^Memberlist/i.test(x.getName()); })[0];
  if (!s) return null;
  var kopf = s.getRange(1, 1, Math.min(10, s.getLastRow()), Math.min(30, s.getLastColumn())).getDisplayValues(), kz = -1;
  for (var i = 0; i < kopf.length; i++) if (kopf[i].indexOf('Vorname') >= 0 && kopf[i].indexOf('Kader') >= 0) { kz = i; break; }
  if (kz < 0) return null;
  var norm = function (t) { return String(t).replace(/\s+/g, ' ').trim(); };
  var h = kopf[kz].map(norm), sp = {};
  Object.keys(APP_ML_FELDER).forEach(function (k) {
    var name = norm(APP_ML_FELDER[k]);
    sp[k] = h.indexOf(name);
    if (sp[k] < 0 && APP_ML_PRAEFIX.indexOf(k) >= 0) sp[k] = h.findIndex(function (x) { return x.indexOf(name) === 0; });
    if (sp[k] < 0 && APP_ML_RE[k]) sp[k] = h.findIndex(function (x) { return APP_ML_RE[k].test(x); });
  });
  return { s: s, r0: kz + 2, sp: sp, n: h.length };
}

/** Alle Mitglieder (aktiv, mit Namen) als Objekte mit allen Feldern. */
function appMitgliederAlle_(o) {
  if (!appVorratAn_()) return appMitgliederAlleLesen_(o);
  var v = appVorrat_('ma', function () { var r = appMitgliederAlleLesen_(o); return { da: r.da, liste: r.liste }; });   // 0.9.62: gemeinsam zwischengespeichert
  return { liste: v.liste, da: v.da, get m() { return v.da ? appMemberBlatt_(o) : null; } };   // das Blatt selbst nur, wenn es jemand braucht
}

function appMitgliederAlleLesen_(o) {
  var m = appMemberBlatt_(o);
  if (!m || m.s.getLastRow() < m.r0) return { liste: [], m: m, da: !!m };
  var n = m.s.getLastRow() - m.r0 + 1;
  var w = m.s.getRange(m.r0, 1, n, m.n).getValues(), d = m.s.getRange(m.r0, 1, n, m.n).getDisplayValues();
  var liste = [];
  w.forEach(function (z, i) {
    var f = function (k) { return m.sp[k] >= 0 ? d[i][m.sp[k]] : ''; };
    var b = function (k) { return m.sp[k] >= 0 ? z[m.sp[k]] === true : false; };
    if (!f('vorname') && !f('nachname')) return;
    if (f('vorname') === 'Vorname') return;
    liste.push({ zeile: m.r0 + i, id: f('id'), status: f('status'), vorname: f('vorname'), nachname: f('nachname'), jahrgang: f('jahrgang'),
      geburtsdatum: f('geburtsdatum'), kader: appListe_(f('kader')), mobil: f('mobil'), email: f('email'), ort: f('ort'), plz: f('plz'),
      strasse: f('strasse'), sonder: b('sonder'), sem1: b('sem1'), sem2: b('sem2'), camp: b('camp'), campAnz: b('campAnz'), campRest: b('campRest'),
      saisonSenior: m.sp.saisonSenior >= 0 ? b('saisonSenior') : null, saisonJunior: m.sp.saisonJunior >= 0 ? b('saisonJunior') : null,
      saisonMixed: m.sp.saisonMixed >= 0 ? b('saisonMixed') : null, liga: m.sp.liga >= 0 ? b('liga') : null,
      klubraum: b('klubraum'), geschlecht: f('geschlecht') });
  });
  return { liste: liste, m: m, da: true };
}

/** Kader, die eine Trainerin / ein Trainer sieht: alle Kader der Trainings, in denen sie/er eingetragen ist, plus gewählte. */
function appMeineKader_(o, b) {
  var name = appNorm_(b.name), k = {};
  b.kader.forEach(function (x) { k[x] = true; });
  var funktionen = appVorrat_('fk', function () { return appTrainingsFunktionen_(o); });
  appTabZeilen_(o, 'Termine', 11).forEach(function (z) {
    var tr = (funktionen[appTrainingsSchluessel_(z[5], z[2], z[3])] || []).map(function (x) { return x.name; }).concat([z[9]], appListe_(z[10]));
    if (tr.some(function (n) { return appNorm_(n) === name; })) appListe_(z[6]).forEach(function (x) { k[x] = true; });
  });
  return k;
}

function appMitglieder_(b, a) {
  var obmann = appHatRolle_(b, 'obmann') && a.ansicht !== 'trainer';
  if (!obmann && !appHatRolle_(b, 'trainer')) return appFehler_('ROLLE', 'Nur für Trainer:innen und Obmann.');
  var o = appDatei_();
  var alle = appMitgliederAlle_(o);
  if (!alle.da) return appFehler_('DATEI', 'Mitgliederliste nicht gefunden.');
  var aktiv = alle.liste.filter(function (x) { return x.status === 'Aktiv'; });
  aktiv.forEach(function (x) { x.kader = appOhnePlatzhalter_(x.kader); });   // 0.9.114: „Kein aktiver Kader“ zählt als nicht zugewiesen
  var erlaubt = obmann ? null : appMeineKader_(o, b);
  var zaehler = {};
  aktiv.forEach(function (x) { x.kader.forEach(function (k) { if (!erlaubt || erlaubt[k]) zaehler[k] = (zaehler[k] || 0) + 1; }); });
  var kaderListe = Object.keys(zaehler).sort(function (x, y) { return x.localeCompare(y, 'de', { numeric: true }); })
    .map(function (k) { return { name: k, anzahl: zaehler[k] }; });
  var r = { ok: true, obmann: obmann, kaderListe: kaderListe, stand: new Date().toISOString() };
  if (obmann) r.ohneKader = aktiv.filter(function (x) { return !x.kader.length; }).length;
  if (obmann) r.kaderAlle = appVorrat_('kn', function () { return appKaderNamen_(o, alle); });
  if (obmann) { try { r.anmeldungen = appAnmeldungenOffen_(o); } catch (x) { console.error('anmeldungen: ' + (x && x.stack || x)); r.anmeldungen = []; } }   // 0.9.115
  var vorschlag = obmann ? appJsonProp_('KADER_VORSCHLAG') : {};
  if (obmann) { try { r.reaktiviert = appReaktiviert_(o); } catch (x) { r.reaktiviert = []; } }
  if (obmann) { try { r.elternAnfragen = appElternAnfragen_(o); } catch (x) { r.elternAnfragen = []; } }   // 0.9.91
  if (obmann) { try { r.shopAnfragen = appShopAnfragen_(o); } catch (x) { r.shopAnfragen = []; } }   // 0.9.102
  if (obmann) { try { r.zahlungenOffen = appZahlungenOffen_(o, alle); } catch (x) { console.error('zahlungenOffen: ' + (x && x.stack || x)); r.zahlungenOffen = []; } }
  if (obmann) { r.camp = appCampEinstellungen_(); r.campFreigegeben = r.camp.freigegeben; r.campAngemeldet = aktiv.filter(function (x) { return x.camp; }).length; }
  var kader = String(a.kader || '');
  if (kader) {
    if (!zaehler[kader] && !(obmann && kader === '–')) return appFehler_('ROLLE', 'Diesen Kader siehst du nicht.');
    r.kader = kader;
  }
  // 0.9.114 (Basti 27.12.): Der Obmann bekommt mit alle: true alle aktiven Mitglieder auf einmal, die App gliedert sie nach Kadern.
  if (obmann && a.alle === true && !kader) r.alle = true;
  if (kader || r.alle) {
    var tarife = obmann ? appBeitraege_(o) : null, meld = obmann ? appZahlungMeldungen_(o) : {};
    var inApp = null;   // 0.9.143 (Basti 1.1.): wer war schon angemeldet? Nur für den Obmann, nicht für den lesenden Vorstand
    if (obmann && !b.nurLesen) { try { inApp = appEinstiegIds_(); } catch (x) { console.error('inApp: ' + (x && x.stack || x)); } }
    r.mitglieder = aktiv.filter(function (x) { return r.alle ? true : kader === '–' ? !x.kader.length : x.kader.indexOf(kader) >= 0; })
      .sort(function (x, y) { return (x.nachname + x.vorname).localeCompare(y.nachname + y.vorname, 'de'); })
      .map(function (x) {
        var kopf = typeof appKopfNachId_ === 'function' ? appKopfNachId_(x.id, aktiv) : null;   // 0.9.34
        if (obmann) { x.karte = appKarteZahlung_(appBeitragKarte_(o, x, tarife), x.id, meld); x.kopf = kopf; x.beitritt = appBeitrittVon_(o, x.id); if (inApp) x.inApp = !!inApp[x.id]; if (!x.kader.length && vorschlag[x.id]) x.kaderVorschlag = vorschlag[x.id]; return x; }
        var t = { kopf: kopf };
        if (!kopf) t.ohneMail = !appEmail_(x.email);   // 0.9.107: nur ob die E-Mail fehlt, nicht die Adresse
        APP_ML_TRAINER.forEach(function (k) { t[k] = x[k]; });
        return t;
      });
  }
  return r;
}

/**
 * 0.9.10: Alle Kadernamen für die Auswahl beim Bearbeiten. Vorrang: Auswahlliste (Datenvalidierung) der Kader-Spalte,
 * dazu Tab „Kader“ (Spalte A) und alle Kader, die schon in der Mitgliederliste stehen.
 */
function appKaderNamen_(o, alle) {
  var k = {};
  var dazu = function (t) { appListe_(t).forEach(function (x) { if (x && x !== 'Kader' && x.length <= 40) k[x] = true; }); };
  try {
    var m = alle.m, dv = m && m.sp.kader >= 0 ? m.s.getRange(m.r0, m.sp.kader + 1).getDataValidation() : null;
    if (dv) {
      var typ = dv.getCriteriaType(), w = dv.getCriteriaValues();
      if (typ === SpreadsheetApp.DataValidationCriteria.VALUE_IN_LIST) (w[0] || []).forEach(dazu);
      if (typ === SpreadsheetApp.DataValidationCriteria.VALUE_IN_RANGE && w[0]) w[0].getDisplayValues().forEach(function (z) { z.forEach(dazu); });
    }
  } catch (x) { console.error('kaderNamen dv: ' + (x && x.message || x)); }
  try {
    var t = o.getSheetByName('Kader');
    if (t && t.getLastRow() > 1) t.getRange(1, 1, t.getLastRow(), 1).getDisplayValues().forEach(function (z) { dazu(z[0]); });
  } catch (x) { console.error('kaderNamen tab: ' + (x && x.message || x)); }
  (alle.liste || []).forEach(function (x) { x.kader.forEach(function (n) { k[n] = true; }); });
  try { Object.keys(appBekannteKader_(o)).forEach(function (n) { k[n] = true; }); } catch (x) {}   // Kader aus den Terminen (Zusagen)
  return Object.keys(k).sort(function (x, y) { return x.localeCompare(y, 'de', { numeric: true }); });
}

/**
 * 0.9.10: Obmann bearbeitet ein Mitglied (Name, Geburtsdatum, Kontakt, Adresse, Kader, Status) direkt in der Mitgliederliste.
 * Nur geänderte Zellen, Zellen mit Formel bleiben unangetastet, Telefon als Text. Vorstand ist nur lesend (Aktion nicht in APP_VORSTAND_LESEN).
 */
function appMitgliedSpeichern_(b, a) {
  if (!appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Nur für den Obmann.');
  var vorname = appText_(a.vorname, 60), nachname = appText_(a.nachname, 60);
  if (!vorname || !nachname) return appFehler_('EINGABE', 'Vor- und Nachname dürfen nicht leer sein.');
  var mobilEin = String(a.mobil || '').trim(), mobil = mobilEin ? appTelefon_(mobilEin) : '';
  var mailEin = String(a.email || '').trim(), email = mailEin ? appEmail_(mailEin) : '';
  var geb = null, gebEin = String(a.geburtsdatum || '').trim();
  if (gebEin) {
    var mi = /^(\d{4})-(\d{2})-(\d{2})$/.exec(gebEin);
    geb = mi ? new Date(Number(mi[1]), Number(mi[2]) - 1, Number(mi[3]), 12) : appDeDatum_(gebEin);
    if (!geb || isNaN(geb.getTime()) || geb.getFullYear() < 1920 || geb > new Date()) return appFehler_('EINGABE', 'Das Geburtsdatum sieht ungültig aus.');
  }
  var kader = (Array.isArray(a.kader) ? a.kader : appListe_(a.kader)).map(function (x) { return appText_(x, 40); }).filter(String);
  kader = kader.filter(function (x, i) { return kader.indexOf(x) === i; });
  var status = a.status === 'Inaktiv' ? 'Inaktiv' : 'Aktiv';
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), m = appMemberBlatt_(o);
  if (!m) return appFehler_('DATEI', 'Mitgliederliste nicht gefunden.');
  var lock = LockService.getScriptLock(), fehler = [], geaendert = [], kaderAlt = [];
  lock.waitLock(20000);
  try {
    var z = Number(a.zeile);
    if (!(z >= m.r0) || z > m.s.getLastRow()) return appFehler_('EINGABE', 'Mitglied nicht gefunden.');
    var bereich = m.s.getRange(z, 1, 1, m.n), d = bereich.getDisplayValues()[0], fo = bereich.getFormulas()[0];
    var passt = a.id ? d[m.sp.id] === String(a.id) : (d[m.sp.vorname] === String(a.vornameAlt || '') && d[m.sp.nachname] === String(a.nachnameAlt || ''));
    if (!passt) return appFehler_('EINGABE', 'Mitgliederliste hat sich geändert. Bitte neu laden.');
    // Telefon/E-Mail nur prüfen, wenn sie geändert wurden (alte Einträge im Sheet dürfen unsauber bleiben)
    var mobUnver = m.sp.mobil >= 0 && mobilEin === String(d[m.sp.mobil] || '').trim();
    var mailUnver = m.sp.email >= 0 && mailEin === String(d[m.sp.email] || '').trim();
    if (mobilEin && !mobil && !mobUnver) return appFehler_('EINGABE', 'Die Telefonnummer sieht ungültig aus.');
    if (mailEin && !email && !mailUnver) return appFehler_('EINGABE', 'Die E-Mail-Adresse sieht ungültig aus.');
    var setz = function (k, wert, vergleich, name) {
      var sp = m.sp[k];
      if (sp < 0 || fo[sp]) return;                              // Spalte fehlt oder Formel → nicht anfassen
      if (String(vergleich) === String(d[sp] || '')) return;     // unverändert
      try { m.s.getRange(z, sp + 1).setValue(wert); geaendert.push(name); }
      catch (err) { fehler.push(name); console.error('mitgliedSpeichern ' + k + ': ' + (err && err.message || err)); }
    };
    setz('vorname', vorname, vorname, 'Vorname');
    setz('nachname', nachname, nachname, 'Nachname');
    var gebText = geb ? Utilities.formatDate(geb, 'Europe/Vienna', 'dd.MM.yyyy') : '';
    var gebAlt = appDeDatum_(d[m.sp.geburtsdatum]);
    var gebGleich = gebAlt && geb ? Utilities.formatDate(gebAlt, 'Europe/Vienna', 'dd.MM.yyyy') === gebText : !geb && !d[m.sp.geburtsdatum];
    if (!gebGleich) setz('geburtsdatum', geb || '', '\u0000', 'Geburtsdatum');
    if (!gebGleich && geb) setz('jahrgang', geb.getFullYear(), String(geb.getFullYear()), 'Jahrgang');
    var mobAlt = appTelefon_(d[m.sp.mobil]) || d[m.sp.mobil];
    if (!mobUnver && String(mobil) !== String(mobAlt || '')) setz('mobil', mobil ? "'" + mobil : '', '\u0000', 'Telefon');
    if (!mailUnver && email !== String(d[m.sp.email] || '').trim().toLowerCase()) setz('email', email, '\u0000', 'E-Mail');
    setz('strasse', appText_(a.strasse, 80), appText_(a.strasse, 80), 'Straße');
    setz('plz', String(a.plz || '').replace(/\D/g, '').slice(0, 5), String(a.plz || '').replace(/\D/g, '').slice(0, 5), 'PLZ');
    setz('ort', appText_(a.ort, 60), appText_(a.ort, 60), 'Ort');
    var mailAlt = appEmail_(d[m.sp.email]);
    kaderAlt = appListe_(d[m.sp.kader]);
    if (kaderAlt.join('|') !== kader.join('|')) setz('kader', kader.join(', '), '\u0000', 'Kader');
    setz('status', status, status, 'Status');
  } finally {
    lock.releaseLock();
  }
  if (geaendert.indexOf('Kader') >= 0 && a.id) appKaderNachziehen_(o, { id: String(a.id), vorname: vorname, status: status }, kaderAlt, kader);
  // E-Mail geändert → App-Zugang (App-Benutzer Spalte C) mit dieser Mitglieds-ID und der alten Adresse umstellen,
  // damit die Anmeldung mit der neuen Adresse klappt. Gibt es die neue Adresse schon als Zugang, wird nichts überschrieben.
  var hinweis = '';
  if (geaendert.indexOf('E-Mail') >= 0 && a.id && mailAlt && email) {
    try {
      var nutzer = appAlleBenutzer_();
      if (nutzer.some(function (u) { return u.email === email; })) hinweis = ' App-Zugang mit ' + email + ' gibt es schon – alter Zugang bleibt, bitte im Tab App-Benutzer zusammenführen.';
      else nutzer.forEach(function (u) {
        if (u.email !== mailAlt || appListe_(u.mitgliedsId).indexOf(String(a.id)) < 0) return;
        appTab_(APP.TAB_BENUTZER).getRange(u.zeile, 3).setValue(email);
        appEinstiegUmzug_(mailAlt, email);   // 0.9.139
        hinweis = ' App-Zugang auf die neue Adresse umgestellt.';
      });
    } catch (x) { console.error('mitgliedSpeichern mail: ' + (x && x.message || x)); hinweis = ' App-Zugang bitte im Tab App-Benutzer prüfen.'; }
  }
  try { appZaehlerNeu_(['gen', 'bgen']); } catch (x) {}
  if (fehler.length) return { ok: false, fehler: 'SPEICHERN', text: 'Nicht gespeichert: ' + fehler.join(', ') + (geaendert.length ? ' (gespeichert: ' + geaendert.join(', ') + ')' : '') + '.' };
  return { ok: true, text: (geaendert.length ? 'Gespeichert: ' + geaendert.join(', ') + '.' : 'Keine Änderung.') + hinweis, geaendert: geaendert };
}

/** Kader ohne den Platzhalter „Kein aktiver Kader“ aus der Mitgliederliste. */
function appOhnePlatzhalter_(kader) { return (kader || []).filter(function (k) { return !APP_KEIN_KADER_RE.test(k); }); }

/**
 * Nach einer Kaderänderung: „Spielt in“ (Spalte I) aller App-Zugänge mit dieser Mitglieds-ID anpassen und den neuen Kader informieren.
 * 0.9.114: Nur was der Obmann geändert hat, kommt dazu oder fällt weg. Kader der Geschwister und selbst gewählte Kader (Trainer:innen,
 * die zusätzlich wo mitspielen, Regel 0.9.44) bleiben stehen.
 */
function appKaderNachziehen_(o, m, alt, neu) {
  var dazu = neu.filter(function (k) { return alt.indexOf(k) < 0; }), weg = alt.filter(function (k) { return neu.indexOf(k) < 0; });
  try {
    var proId = {};
    appMitgliederAlle_(o).liste.forEach(function (x) { if (x.id) proId[x.id] = x.kader; });
    appAlleBenutzer_().forEach(function (u) {
      var ids = appListe_(u.mitgliedsId);
      if (ids.indexOf(m.id) < 0) return;
      var andere = [];
      ids.forEach(function (id) { if (id !== m.id) andere = andere.concat(proId[id] || []); });
      var soll = u.spielt.filter(function (k) { return weg.indexOf(k) < 0 || andere.indexOf(k) >= 0; });
      neu.forEach(function (k) { if (soll.indexOf(k) < 0) soll.push(k); });
      if (soll.join('|') !== u.spielt.join('|')) appTab_(APP.TAB_BENUTZER).getRange(u.zeile, 9).setValue(soll.join(', '));
    });
  } catch (x) { console.error('kaderNachziehen: ' + (x && x.message || x)); }
  if (m.status === 'Aktiv' && dazu.length && typeof appKaderZugang_ === 'function') appKaderZugang_(o, [{ id: m.id, vorname: m.vorname, kader: dazu }]);   // 0.9.47
}

/**
 * 0.9.114 (Basti 27.12.): Obmann stellt den Kader eines Mitglieds um, ohne die übrigen Stammdaten anzufassen.
 * a: id (oder zeile + vorname + nachname, solange es keine Mitglieds-ID gibt), kader, vorher (was die App angezeigt hat: Wurde die
 * Mitgliederliste inzwischen geändert, wird nichts überschrieben). Leerer Kader = nicht zugewiesen.
 */
function appKaderSetzen_(b, a) {
  if (!appHatRolle_(b, 'obmann') || b.nurLesen) return appFehler_('ROLLE', 'Nur für den Obmann.');
  if (!Array.isArray(a.kader) || !Array.isArray(a.vorher)) return appFehler_('EINGABE', 'Kader fehlt.');
  var kader = appOhnePlatzhalter_(a.kader.map(function (x) { return appText_(x, 40); }).filter(String));
  kader = kader.filter(function (x, i) { return kader.indexOf(x) === i; });
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), bl = appMemberBlatt_(o), id = String(a.id || '').trim(), m, alt;
  if (!bl || bl.sp.kader < 0) return appFehler_('DATEI', 'Mitgliederliste nicht gefunden.');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    m = appMitgliederAlle_(o).liste.filter(function (x) {
      return id ? x.id === id : !x.id && x.zeile === Number(a.zeile) && x.vorname === String(a.vorname || '') && x.nachname === String(a.nachname || '');
    })[0];
    if (!m || m.status !== 'Aktiv') return appFehler_('STAND', 'Die Mitgliederliste hat sich geändert. Bitte noch einmal ansehen.');
    alt = appOhnePlatzhalter_(m.kader);
    if (alt.slice().sort().join('|') !== a.vorher.map(String).sort().join('|')) return appFehler_('STAND', 'Der Kader von ' + m.vorname + ' wurde inzwischen geändert (' + (alt.join(', ') || 'nicht zugewiesen') + '). Bitte noch einmal ansehen.');
    if (alt.join('|') !== kader.join('|')) {
      var zelle = bl.s.getRange(m.zeile, bl.sp.kader + 1);
      if (zelle.getFormulas()[0][0]) return appFehler_('SPEICHERN', 'In der Mitgliederliste steht beim Kader eine Formel. Bitte dort ändern.');
      zelle.setValue(kader.join(', '));
    }
  } finally {
    lock.releaseLock();
  }
  if (id) {
    appKaderNachziehen_(o, { id: id, vorname: m.vorname, status: m.status }, alt, kader);
    if (kader.length) { var re = appJsonProp_('REAKTIV'); if (re[id]) { delete re[id]; appJsonPropSetzen_('REAKTIV', re); } }
  }
  return { ok: true, kader: kader, text: m.vorname + ' ' + m.nachname + (kader.length ? ' ist jetzt in ' + kader.join(', ') + '.' : ' ist jetzt keinem Kader zugewiesen.') };
}

/** Obmann: Beitrag bezahlt (1. / 2. Semester) in der Mitgliederliste abhaken. */
function appMitgliedBezahlt_(b, a) {
  if (!appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Nur für Obmann / Vorstand.');
  var namen = { sem1: '1. Semester', sem2: '2. Semester', saisonSenior: 'Saisonkarte Senior Hobby', saisonJunior: 'Saisonkarte Junior Hobby',
    saisonMixed: 'Saisonkarte Mixed', liga: 'Ligabeitrag', campAnz: 'Camp-Anzahlung', campRest: 'Camp-Restbetrag' };
  var feld = namen[a.feld] ? a.feld : '';
  if (!feld) return appFehler_('EINGABE', 'Ungültiges Feld.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), m = appMemberBlatt_(o);
  if (!m || m.sp[feld] < 0) return appFehler_('DATEI', 'Spalte in der Mitgliederliste nicht gefunden.');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var z = Number(a.zeile);
    if (!(z >= m.r0)) return appFehler_('EINGABE', 'Mitglied nicht gefunden.');
    var d = m.s.getRange(z, 1, 1, m.n).getDisplayValues()[0];
    var passt = a.id ? d[m.sp.id] === String(a.id) : (d[m.sp.vorname] === String(a.vorname) && d[m.sp.nachname] === String(a.nachname));
    if (!passt) return appFehler_('EINGABE', 'Mitgliederliste hat sich geändert. Bitte neu laden.');
    m.s.getRange(z, m.sp[feld] + 1).setValue(!!a.wert);
  } finally {
    lock.releaseLock();
  }
  return { ok: true, text: namen[feld] + (a.wert ? ' als bezahlt markiert.' : ' wieder offen.') };
}

/** E-Mail-Verteiler: aktive Mitglieder je Kader mit gültiger, eindeutiger Adresse. */
function appVerteilerAdressen_(o) {
  var m = { 'all Members': {} };
  appMitgliederAlle_(o).liste.forEach(function (x) {
    if (x.status !== 'Aktiv') return;
    var e = appEmail_(x.email);
    m['all Members'][e || ('–' + x.zeile)] = !!e;
    x.kader.forEach(function (k) { m[k] = m[k] || {}; m[k][e || ('–' + x.zeile)] = !!e; });
  });
  return m;
}

function appVerteiler_(b) {
  if (!appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Nur für Obmann / Vorstand.');
  var m = appVerteilerAdressen_(SpreadsheetApp.openById(APP.OBMANN_ID));
  var liste = Object.keys(m).sort(function (x, y) { return x === 'all Members' ? -1 : y === 'all Members' ? 1 : x.localeCompare(y, 'de', { numeric: true }); })
    .map(function (k) {
      var a = Object.keys(m[k]);
      return { kader: k, mitglieder: a.length, mitMail: a.filter(function (e) { return m[k][e]; }).length };
    });
  return { ok: true, verteiler: liste, stand: new Date().toISOString() };
}

/** Entwurf(e) im Vereins-Gmail: An = Vereinsadresse, Mitglieder in BCC, je Entwurf höchstens 49. Es wird nichts gesendet. */
function appVerteilerEntwurf_(b, a) {
  if (!appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Nur für Obmann / Vorstand.');
  var betreff = String(a.betreff || '').trim().slice(0, 150), text = String(a.text || '').slice(0, 20000);
  if (!betreff) return appFehler_('EINGABE', 'Bitte einen Betreff eingeben.');
  var m = appVerteilerAdressen_(SpreadsheetApp.openById(APP.OBMANN_ID))[String(a.kader || '')];
  if (!m) return appFehler_('EINGABE', 'Verteiler nicht gefunden.');
  var adressen = Object.keys(m).filter(function (e) { return m[e]; });
  if (!adressen.length) return appFehler_('EINGABE', 'Keine gültigen Adressen in diesem Verteiler.');
  var an = Session.getEffectiveUser().getEmail();
  var teile = [];
  for (var i = 0; i < adressen.length; i += 49) teile.push(adressen.slice(i, i + 49));
  teile.forEach(function (bcc, n) {
    GmailApp.createDraft(an, betreff + (teile.length > 1 ? ' (' + (n + 1) + '/' + teile.length + ')' : ''), text, { bcc: bcc.join(','), name: APP.ABSENDER });
  });
  return { ok: true, text: teile.length + ' Entwurf' + (teile.length > 1 ? 'e' : '') + ' mit ' + adressen.length + ' Adressen im Vereins-Gmail erstellt. Bitte dort prüfen und selbst senden.' };
}


// ───────────────────────────── Einrichtung ─────────────────────────────

/** Einmalig: Tabs anlegen und Pilot-Benutzer aus dem Tab "Trainer" eintragen. Bestehende Zeilen bleiben. */
function AppEinrichten() {
  var o = SpreadsheetApp.openById(APP.OBMANN_ID);
  var b = appBlatt_(o, APP.TAB_BENUTZER, 'Wer sich in der App anmelden darf · Rollen: Obmann, Vorstand (Obmann lesen), Trainer, Spieler, Kassier, Admin',
    APP_KOPF_BENUTZER, [60, 200, 240, 160, 200, 200, 240, 100, 200, 100, 130, 200]);
  var s = appBlatt_(o, APP.TAB_SITZUNGEN, 'Angemeldete Geräte (nur Hash, kein Klartext)',
    APP_KOPF_SITZUNGEN, [260, 240, 140, 140, 140, 260]);
  s.getRange(APP.R0, 3, s.getMaxRows() - 2, 3).setNumberFormat('dd.mm.yyyy hh:mm');
  s.hideSheet();

  var vorhanden = {};
  if (b.getLastRow() >= APP.R0) {
    b.getRange(APP.R0, 3, b.getLastRow() - APP.R0 + 1, 1).getValues()
      .forEach(function (r) { vorhanden[appEmail_(r[0])] = true; });
  }
  var t = o.getSheetByName(APP.TAB_TRAINER);
  var tz = t.getRange(1, 1, t.getLastRow(), 6).getDisplayValues();   // Status, Funktion, Rolle, Name, E-Mail, Datei-ID
  var neu = [];
  APP.PILOT.forEach(function (p) {
    tz.forEach(function (r) {
      var mail = appEmail_(r[4]);
      if (r[3].indexOf(p.name) < 0 || (mail && vorhanden[mail])) return;
      if (!mail) { Logger.log('Keine lesbare E-Mail für ' + r[3] + ' (Personen-Chip?) → bitte im Tab App-Benutzer selbst eintragen'); return; }
      vorhanden[mail] = true;
      neu.push([true, r[3].trim(), mail, p.rollen, r[5].trim(), '', 'Pilot Phase A', false, '', '', '', '']);
    });
  });
  if (neu.length) {
    var start = Math.max(b.getLastRow() + 1, APP.R0);
    b.getRange(start, 1, neu.length, APP_KOPF_BENUTZER.length).setValues(neu);
  }
  var last = Math.max(b.getLastRow() - APP.R0 + 1, 1);
  b.getRange(APP.R0, 1, last, 1).insertCheckboxes().setHorizontalAlignment('center');
  b.getRange(APP.R0, 4, last, 1).setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(['Trainer', 'Obmann', 'Spieler', 'Obmann, Trainer', 'Trainer, Spieler', 'Obmann, Trainer, Spieler', 'Kassier', 'Obmann, Trainer, Spieler, Kassier', 'Obmann, Trainer, Spieler, Admin', 'Vorstand, Trainer, Spieler', 'Vorstand, Trainer, Spieler, Buffet'], true).setAllowInvalid(true).build());
  b.getRange(APP.R0, 11, last, 1).setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList([APP_SICHTBAR_VORSTAND, APP_SICHTBAR_ALLE], true).setAllowInvalid(true).build());
  appEinsatzTab_(o);
  appZusagenTab_(o);
  if (typeof appVereinEinrichten_ === 'function') appVereinEinrichten_(o);   // Verein.gs: App-Einladungen, App-PRAE
  var msg = 'App-Tabs bereit. Neu eingetragen: ' + (neu.map(function (r) { return r[1] + ' <' + r[2] + '>'; }).join(', ') || 'niemand');
  Logger.log(msg);
  return msg;
}

/** Prüfung ohne Mailversand: Tabs lesbar, Pilot-Benutzer gefunden, Hash/Code/Token funktionieren. */
function AppTest() {
  var o = SpreadsheetApp.openById(APP.OBMANN_ID);
  [APP.TAB_BENUTZER, APP.TAB_SITZUNGEN].forEach(function (n) {
    if (!o.getSheetByName(n)) throw new Error('Tab fehlt: ' + n + ' → zuerst AppEinrichten ausführen');
  });
  var s = appTab_(APP.TAB_BENUTZER), z = s.getRange(APP.R0, 1, Math.max(s.getLastRow() - APP.R0 + 1, 1), 3).getValues();
  z.forEach(function (r) {
    if (!r[2]) return;
    var b = appBenutzer_(appEmail_(r[2]));
    Logger.log(r[1] + ' → ' + (b ? 'aktiv, Rollen: ' + b.rollen.join(', ') + ', Trainerdatei: ' + (b.trainerDatei ? 'ja' : 'nein') : 'inaktiv'));
  });
  Logger.log('Beispielcode: ' + appZufallsCode_() + ' · Token-Länge: ' + appZufallsToken_().length
    + ' · Mail-Kontingent heute: ' + MailApp.getRemainingDailyQuota());
  Logger.log('Unbekannte Adresse → ' + JSON.stringify(appVerarbeiten_({ aktion: 'ich', token: 'falsch' })));
}

// ───────────────────────────── Hilfen ─────────────────────────────

function appTab_(name) {
  var s = SpreadsheetApp.openById(APP.OBMANN_ID).getSheetByName(name);
  if (!s) throw new Error('Tab fehlt: ' + name);
  return s;
}

function appAbgelaufeneEntfernen_(s, jetzt) {
  var n = s.getLastRow() - APP.R0 + 1;
  if (n <= 0) return;
  var z = s.getRange(APP.R0, 4, n, 1).getValues();
  for (var i = z.length - 1; i >= 0; i--) if (z[i][0] && new Date(z[i][0]) < jetzt) s.deleteRow(APP.R0 + i);
}

function appEmail_(x) {
  var e = String(x || '').trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : '';
}

function appListe_(x) {
  var l = String(x || '').split(/[,;]/).map(function (t) { return t.trim(); }).filter(String);
  return l.some(appKaderAlt_) ? appKaderNeu_(l) : l;
}

// 0.9.117 (Basti 27.12.): Der Kader „3DLL“ war ein Tippfehler und heißt „3LLD“. Steht irgendwo noch der alte Name, liest ihn die App als 3LLD.
// Nur der Kadername allein zählt: „3DLL U15LK“ ist die Bezeichnung eines Spieltags und bleibt.
// 0.9.138 (Basti 29.12.): Ebenso gibt es keinen Kader „U18 LK“, er heißt „3LLD LK“ (eigenes Team, nicht dasselbe wie „3LLD“).
var APP_KADER_ALT = [[/^3\s*DLL$/i, '3LLD'], [/^U\s*18\s*LK$/i, '3LLD LK']];
/** Neuer Name, wenn k ein alter Kadername ist, sonst ''. */
function appKaderAlt_(k) {
  var x = APP_KADER_ALT.filter(function (p) { return p[0].test(String(k).trim()); })[0];
  return x ? x[1] : '';
}
/** Kaderliste mit dem richtigen Namen, ohne Doppelte. */
function appKaderNeu_(liste) {
  return liste.map(function (k) { return appKaderAlt_(k) || k; }).filter(function (k, i, l) { return l.indexOf(k) === i; });
}
/** Zellentext „3DLL, U18 T2“ → „3LLD, U18 T2“; ohne den alten Namen unverändert. */
function appKaderText_(x) {
  return String(x || '').split(/[,;]/).some(appKaderAlt_) ? appListe_(x).join(', ') : x;
}

function appHash_(text) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(text), Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}

/** 6 Ziffern aus einer Zufalls-UUID (v4, kryptografisch erzeugt). */
function appZufallsCode_() {
  var hex = Utilities.getUuid().replace(/-/g, '').slice(0, 12);
  return ('000000' + (parseInt(hex, 16) % 1000000)).slice(-6);
}

function appZufallsToken_() {
  return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
}

function appHtml_(t) {
  return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
}

function appFehler_(code, text) {
  return { ok: false, fehler: code, text: text };
}

function appJson_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Tab im Vereinslayout: Zeile 1 Titel schwarz/gold, Zeile 2 Kopf grün/weiß, Daten ab Zeile 3. Daten bleiben erhalten. */
function appBlatt_(o, name, untertitel, kopf, breiten) {
  var F = APP.FARBE, s = o.getSheetByName(name);
  if (!s) s = o.insertSheet(name, o.getSheets().length);
  if (s.getMaxColumns() < kopf.length) s.insertColumnsAfter(s.getMaxColumns(), kopf.length - s.getMaxColumns());
  if (s.getMaxColumns() > kopf.length) s.deleteColumns(kopf.length + 1, s.getMaxColumns() - kopf.length);
  s.getRange(1, 1, 1, kopf.length).clearContent().setBackground(F.schwarz);
  s.getRange(1, 1).setValue('USC Eugendorf · ' + name).setFontColor(F.gold).setFontWeight('bold').setFontSize(14).setFontFamily('Calibri');
  s.getRange(1, 3).setValue(untertitel).setFontColor('#FFFFFF').setFontSize(10).setFontFamily('Calibri');
  s.setRowHeight(1, 40); s.setRowHeight(2, 30);
  s.getRange(1, 1, 1, kopf.length).setVerticalAlignment('middle')
    .setBorder(null, null, true, null, null, null, F.gold, SpreadsheetApp.BorderStyle.SOLID_THICK);
  s.getRange(2, 1, 1, kopf.length).setValues([kopf]).setBackground(F.gruen).setFontColor('#FFFFFF').setFontWeight('bold')
    .setFontFamily('Calibri').setFontSize(10).setHorizontalAlignment('center').setVerticalAlignment('middle');
  s.setFrozenRows(2);
  s.setHiddenGridlines(true);
  s.setTabColor(F.gruen);
  breiten.forEach(function (w, i) { s.setColumnWidth(i + 1, w); });
  s.getRange(APP.R0, 1, Math.max(s.getMaxRows() - 2, 1), kopf.length).setFontFamily('Calibri').setFontSize(10).setVerticalAlignment('middle');
  return s;
}

// ───────────────────────────── Kalender-Abo (.ics) ─────────────────────────────
// Jede Person bekommt einen eigenen, geheimen Abo-Link (doGet ?ics=<Abo-Token>). Der Link zeigt
// dieselben Termine wie die App (eigene Trainings, 120 Tage) und gilt, bis ein neuer erzeugt wird.
// Ablage in den Skripteigenschaften: 'icsTok:<email>' = Token, 'ics:<sha256(Token)>' = E-Mail.

var APP_ICS_TAGE = 120;

/** Liefert (oder erneuert mit neu=true) den persönlichen Abo-Token. */
function appKalenderAbo_(b, neu) {
  var props = PropertiesService.getScriptProperties();
  var alt = props.getProperty('icsTok:' + b.email);
  var kaderListe = [];
  if (!b.fan) try { kaderListe = Object.keys(appBekannteKader_(SpreadsheetApp.openById(APP.OBMANN_ID))).sort(function (x, y) { return x.localeCompare(y, 'de', { numeric: true }); }); } catch (x) {}
  if (alt && !neu) return { ok: true, abo: alt, kaderListe: kaderListe, spielt: b.spielt, trainer: appHatRolle_(b, 'trainer') };
  if (alt) props.deleteProperty('ics:' + appHash_(alt));
  var tok = appZufallsToken_();
  props.setProperty('icsTok:' + b.email, tok);
  props.setProperty('ics:' + appHash_(tok), b.email);
  return { ok: true, abo: tok, neu: true, kaderListe: kaderListe, spielt: b.spielt, trainer: appHatRolle_(b, 'trainer') };
}

function appIcsAntwort_(tok, p) {
  return ContentService.createTextOutput(appIcsText_(tok, p || {})).setMimeType(ContentService.MimeType.ICAL);
}

/** Hallenkürzel weg (Basti 15.12.): „VS Eugendorf (VSE)“ / „VS Kraiwiesen · VSK“ → nur der Name. */
function appIcsOrt_(ort, adresse) {
  var o = String(ort || '').replace(/\s*\((VSE|MSE|VSK)\)\s*/g, ' ').replace(/\s*[·,-]\s*(VSE|MSE|VSK)\b/g, '').trim();
  if (!o && /^(VSE|MSE|VSK)$/.test(String(adresse || ''))) return APP_HALLEN_NAME_ICS[adresse] || '';
  return [o, adresse && !/^(VSE|MSE|VSK)$/.test(adresse) ? adresse : ''].filter(String).join(', ');
}
var APP_HALLEN_NAME_ICS = { VSE: 'VS Eugendorf', MSE: 'MS Eugendorf', VSK: 'VS Kraiwiesen' };

/**
 * Kalendertext zum Abo-Token; unbekannter/gesperrter Token → leerer Kalender (verrät nichts).
 * 0.9.13 (Basti 15./16.12.): stündlich aktualisieren, Anzahl Zu-/Absagen (ohne Namen), Link direkt in den Termin der App,
 * Erinnerung 2 Tage vorher. Auswahl per Parameter art: meine (Standard) | kader (alle Trainings der Kader k) |
 * spieltage (alle Spieltage der Kader k) | heimspiele (nur Spieltage, an denen eine eigene Halle gesperrt ist).
 */
function appIcsText_(tok, p) {
  p = p || {};
  var email = tok.length >= 32 ? PropertiesService.getScriptProperties().getProperty('ics:' + appHash_(tok)) : null;
  var b = email ? appBenutzer_(email) : null;
  var art = /^(kader|spieltage|heimspiele)$/.test(String(p.art || '')) ? String(p.art) : 'meine';
  var kader = appListe_(p.k).slice(0, 12), fan = !!(b && b.fan);
  if (fan) {   // 0.9.63: Fans bekommen nur Spiele, und nur die der Kader, denen sie folgen – egal, was im Link steht
    if (art !== 'heimspiele') art = 'spieltage';
    kader = appFanAlleKader_(appFanFolgt_(SpreadsheetApp.openById(APP.OBMANN_ID), b.fan.id));
    if (!kader.length) kader = b.fan.lieblinge.length ? b.fan.lieblinge : ['–'];
  }
  var termine = [], spieltage = [], zusagen = {};
  if (b) {
    var o = SpreadsheetApp.openById(APP.OBMANN_ID);
    if (!fan) try { zusagen = appZusagenLesen_(o); } catch (x) { zusagen = {}; }
    var heute = appHeute_(), ab = new Date(heute.getTime() - 14 * 864e5), bis = new Date(heute.getTime() + APP_ICS_TAGE * 864e5);
    if (art === 'meine') {
      termine = appTermine_(b, { tage: APP_ICS_TAGE, spieler: !appHatRolle_(b, 'trainer') && appHatRolle_(b, 'spieler') }).termine.filter(function (t) { return t.status !== 'angefragt'; });
    } else if (art === 'kader') {
      appZeilen_(o, 'Termine', 15).forEach(function (z) {
        var iso = appIsoAusDe_(z[1]);
        if (!iso || appDatum_(iso) < ab || appDatum_(iso) > bis) return;
        var nurKader = appNurKader_(z[5], z[2], appZeitText_(z[3]), z[14]);
        if (!appTerminGruppen_({ training: z[5], kader: z[6], nurKader: nurKader }).some(function (k) { return kader.indexOf(k) >= 0; })) return;
        termine.push({ id: z[0], datum: iso, beginn: appZeitText_(z[3]), ende: appZeitText_(z[4]), training: z[5], kader: z[6], nurKader: nurKader, ort: z[7], halle: z[8],
          status: z[11] || 'geplant', grund: z[12], hinweis: z[13], haupt: z[9], trainer: z[9] ? [{ funktion: 'Haupttrainer:in', name: z[9] }] : [] });
      });
    } else {
      appJkDaten_(o).forEach(function (j) {
        if (!j.kader || j.d < ab || j.d > bis) return;
        // Basti 17.12.: Heimspiel nur, wenn als Ort VS oder MS Eugendorf angegeben ist (nicht, weil eine Halle gesperrt ist)
        var ort = j.ort || appSpieltagOrt_(j.bezeichnung), heim = appIstHeimOrt_(ort);
        if (art === 'heimspiele' && !heim) return;
        appListe_(j.kader).forEach(function (k) {
          if (kader.length && kader.indexOf(k) < 0) return;
          spieltage.push({ id: appTurnierId_(appIso_(j.d), k), datum: appIso_(j.d), kader: k, bezeichnung: j.bezeichnung,
            heim: heim, ort: ort, hallen: j.hallen, beginn: j.beginn || '', treffpunkt: j.treffpunkt || '', gegner: j.gegner || '' });
        });
      });
    }
  }
  var stempel = appIcsZeitUtc_(new Date());
  var name = art === 'meine' ? 'USCE Trainings' : art === 'kader' ? 'USCE ' + kader.join(', ') : (art === 'heimspiele' ? 'USCE Heimspiele ' : 'USCE Spieltage ') + kader.join(', ');
  var z = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//USC Eugendorf Volleyball//Vereinsapp//DE', 'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH', 'X-WR-CALNAME:' + appIcsText_esc_(name), 'X-WR-TIMEZONE:Europe/Vienna',
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H'].concat(APP_ICS_VTIMEZONE);
  var link = function (id) { return APP.APP_URL + '#termine/' + encodeURIComponent(id); };
  var anzahl = function (t) {
    var zs = zusagen[t.id] || [];
    try { zs = appZusagenVoll_(o, t, zs); } catch (x) { console.error('Kalender: ' + (x && x.message || x)); }
    var zu = zs.filter(function (x) { return x.antwort === 'zu'; }).length, abs = zs.filter(function (x) { return x.antwort === 'ab'; }).length;
    return zu + (zu === 1 ? ' Zusage' : ' Zusagen') + ', ' + abs + (abs === 1 ? ' Absage' : ' Absagen');
  };
  termine.forEach(function (t) {
    if (t.status === 'entfällt' && /^Ferien: /.test(t.grund || '')) return;   // 0.9.73 (Basti 23.12.): Standardtrainings in den Ferien nicht anzeigen
    var von = appIcsLokal_(t.datum, t.beginn), bis = appIcsLokal_(t.datum, t.ende || t.beginn);
    if (!von) return;
    var aus = t.status !== 'geplant';
    var beschr = [anzahl(t)].concat((t.trainer || []).map(function (x) { return x.funktion + ': ' + x.name; }));
    if (t.grund) beschr.unshift((aus ? 'Status: ' + t.status + ' – ' : '') + t.grund);
    if (t.treffpunkt) beschr.push('Treffpunkt: ' + t.treffpunkt);
    if (t.hinweis) beschr.push('Hinweis: ' + t.hinweis);
    if (t.id) beschr.push('Zu-/Absagen in der App: ' + link(t.id));
    z.push('BEGIN:VEVENT', 'UID:' + appIcsText_esc_(t.id || (t.datum + t.beginn + t.training)) + '@usce-app', 'DTSTAMP:' + stempel,
      'DTSTART;TZID=Europe/Vienna:' + von, 'DTEND;TZID=Europe/Vienna:' + (bis && bis > von ? bis : von),
      'SUMMARY:' + appIcsText_esc_((aus ? 'ENTFÄLLT: ' : '') + (t.training || 'Training')),
      'LOCATION:' + appIcsText_esc_(appIcsOrt_(t.ort, t.adresse || t.halle)),
      'DESCRIPTION:' + appIcsText_esc_(beschr.join('\n')),
      'STATUS:' + (aus ? 'CANCELLED' : 'CONFIRMED'));
    if (t.id) z.push('URL:' + link(t.id));
    if (!aus) z.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-P2D', 'DESCRIPTION:' + appIcsText_esc_('Zu- oder absagen: ' + (t.training || 'Training')), 'END:VALARM');
    z.push('END:VEVENT');
  });
  spieltage.forEach(function (t) {
    var d = t.datum.replace(/-/g, ''), n = new Date(appDatum_(t.datum).getTime() + 864e5);
    z.push('BEGIN:VEVENT', 'UID:' + appIcsText_esc_(t.id) + '@usce-app', 'DTSTAMP:' + stempel,
      'DTSTART;VALUE=DATE:' + d, 'DTEND;VALUE=DATE:' + appIso_(n).replace(/-/g, ''),
      'SUMMARY:' + appIcsText_esc_((t.heim ? 'Heimspiel ' : 'Spieltag ') + t.kader + (t.gegner ? ' gegen ' + t.gegner : '') + (t.bezeichnung && !/^(turnier|spieltag)$/i.test(t.bezeichnung) ? ': ' + t.bezeichnung : '')),
      'LOCATION:' + appIcsText_esc_(t.ort || ''),
      'DESCRIPTION:' + appIcsText_esc_(fan ? (t.beginn ? 'Beginn: ' + t.beginn + '\n' : '') + 'In der App: ' + APP.APP_URL + '#spieltage' : (t.beginn ? 'Beginn: ' + t.beginn + '\n' : '') + (t.treffpunkt ? 'Treffpunkt: ' + t.treffpunkt + '\n' : '') + 'In der App: ' + link(t.id)),
      'URL:' + (fan ? APP.APP_URL + '#spieltage' : link(t.id)), 'TRANSP:TRANSPARENT', 'END:VEVENT');
  });
  z.push('END:VCALENDAR');
  return z.map(appIcsFalten_).join('\r\n') + '\r\n';
}

var APP_ICS_VTIMEZONE = ['BEGIN:VTIMEZONE', 'TZID:Europe/Vienna',
  'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
  'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
  'END:VTIMEZONE'];

/** '2026-12-14' + '18:00' → '20261214T180000' (Ortszeit Wien) */
function appIcsLokal_(iso, zeit) {
  var m = /^(\d{1,2}):(\d{2})/.exec(String(zeit || ''));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '') || !m) return '';
  if (m[1] === '24') return iso.replace(/-/g, '') + 'T235900';   // 0.9.59: Ferientraining bis Mitternacht
  return iso.replace(/-/g, '') + 'T' + ('0' + m[1]).slice(-2) + m[2] + '00';
}

function appIcsZeitUtc_(d) {
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

function appIcsText_esc_(t) {
  return String(t == null ? '' : t).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Zeilen länger als 75 Zeichen falten (RFC 5545). */
function appIcsFalten_(zeile) {
  if (zeile.length <= 74) return zeile;
  var teile = [zeile.slice(0, 74)];
  for (var i = 74; i < zeile.length; i += 73) teile.push(' ' + zeile.slice(i, i + 73));
  return teile.join('\r\n');
}


// ───────────── 0.9.14: Ort eines Spieltags (Basti 17.12.) ─────────────
// Heimspiel = Ort VS Eugendorf oder MS Eugendorf. Der Ort steht (bis zur Turnierplanung) in der Bezeichnung im Jahreskalender,
// z. B. „Turnier MS Eugendorf“ oder „Oberndorf Stadthalle“.
var APP_SPIELORTE = ['VS Eugendorf', 'MS Eugendorf', 'Oberndorf Stadthalle', 'BG Seekirchen', 'MS Henndorf', 'MS Mondsee', 'PSV Sportzentrum Rif',
  'Zell am See', 'Schwarzach', 'Adnet', 'Tamsweg', 'Bischofshofen', 'Braunau'];
var APP_HEIM_RE = /\b(VS|MS|Volksschule|Mittelschule)\s*Eugendorf\b|\b(VSE|MSE)\b/i;

function appSpieltagOrt_(text) {
  text = String(text || '');
  var m = /(?:^|\s)(?:@|in|Ort:)\s*(.+)$/i.exec(text);
  for (var i = 0; i < APP_SPIELORTE.length; i++) if (appNorm_(text).indexOf(appNorm_(APP_SPIELORTE[i])) >= 0) return APP_SPIELORTE[i];
  if (/\bVSE\b/.test(text)) return 'VS Eugendorf';
  if (/\bMSE\b/.test(text)) return 'MS Eugendorf';
  return m ? m[1].trim() : '';
}
function appIstHeimOrt_(ort) { return APP_HEIM_RE.test(String(ort || '')); }


// ───────────── 0.9.43: Feedback aus der Fußzeile (Basti 19.12.) ─────────────
// Absender wählbar (eigenes Profil oder anonym), Betreff, formatierter Text (beliebig lang), Bilder.
// Geht als E-Mail an das Vereinspostfach (= Konto, unter dem die API läuft). Andere Adresse: Skripteigenschaft FEEDBACK_AN.
// Anonym heißt: Die Mail enthält weder Name noch E-Mail-Adresse, es wird nichts dazu gespeichert.
var APP_FB = { BETREFF_MAX: 150, BILDER_MAX: 10, BILD_MAX: 4 * 1024 * 1024, BILDER_GESAMT: 18 * 1024 * 1024, TEXT_MAX: 2000000, KOERPER_MAX: 150000,
  PRO_STUNDE: 10 };
var APP_FB_TAGS = { b: 'b', strong: 'b', i: 'i', em: 'i', u: 'u', s: 's', strike: 's', del: 's', ul: 'ul', ol: 'ol', li: 'li', p: 'p', div: 'div',
  br: 'br', blockquote: 'blockquote', h3: 'h3', h4: 'h3', h2: 'h3' };

/** Nur einfache Formatierung durchlassen (keine Attribute, keine Links, keine Skripte); Text bleibt maskiert. */
function appFbHtmlSauber_(html) {
  var s = String(html || '').replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|head|title|iframe|object|svg|math|template)\b[\s\S]*?<\/\1\s*>/gi, '');
  return s.replace(/<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>|[<>]/g, function (m, zu, tag) {
    if (!tag) return m === '<' ? '&lt;' : '&gt;';
    var t = APP_FB_TAGS[tag.toLowerCase()];
    if (!t) return '';
    if (t === 'br') return zu ? '' : '<br>';
    return '<' + (zu ? '/' : '') + t + '>';
  }).replace(/&(?!(?:[a-zA-Z]{2,8}|#\d{1,6}|#x[0-9a-fA-F]{1,6});)/g, '&amp;');
}

function appFbAn_() {
  var an = String(PropertiesService.getScriptProperties().getProperty('FEEDBACK_AN') || '').trim();
  if (!an) { try { an = Session.getEffectiveUser().getEmail(); } catch (x) { an = ''; } }
  return an || 'usce.volleyball@gmail.com';
}

function appFeedback_(b, a) {
  var anonym = a.anonym === true;
  var betreff = String(a.betreff || '').replace(/\s+/g, ' ').trim();
  var text = String(a.text || '').trim();
  var bilder = Array.isArray(a.bilder) ? a.bilder : [];
  if (!betreff) return appFehler_('EINGABE', 'Bitte einen Betreff eingeben.');
  if (betreff.length > APP_FB.BETREFF_MAX) return appFehler_('EINGABE', 'Der Betreff ist zu lang (höchstens ' + APP_FB.BETREFF_MAX + ' Zeichen).');
  if (!text && !bilder.length) return appFehler_('EINGABE', 'Bitte schreib eine Nachricht oder füge ein Bild hinzu.');
  if (String(a.html || '').length > APP_FB.TEXT_MAX) return appFehler_('EINGABE', 'Die Nachricht ist zu lang. Bitte auf zwei Nachrichten aufteilen.');
  if (bilder.length > APP_FB.BILDER_MAX) return appFehler_('EINGABE', 'Höchstens ' + APP_FB.BILDER_MAX + ' Bilder je Nachricht.');

  // Schutz vor versehentlichem Mehrfachsenden (zählt je Konto, nur kurzlebig im Cache – auch bei anonym nichts Dauerhaftes)
  var cache = CacheService.getScriptCache(), ck = 'fb:' + appHash_(b.email).slice(0, 16), n = Number(cache.get(ck) || 0);
  if (n >= APP_FB.PRO_STUNDE) return appFehler_('ZUVIEL', 'Du hast in der letzten Stunde schon ' + n + ' Nachrichten geschickt. Bitte später nochmals.');

  var anhang = [], inline = {}, gesamt = 0, bildHtml = [];
  for (var i = 0; i < bilder.length; i++) {
    var x = bilder[i] || {}, mime = String(x.mime || ''), daten = String(x.daten || '');
    if (!/^image\/(jpeg|png|webp|gif)$/.test(mime) || !/^[A-Za-z0-9+\/=]+$/.test(daten)) return appFehler_('EINGABE', 'Bild ' + (i + 1) + ' ist nicht lesbar (bitte JPG oder PNG).');
    var groesse = Math.floor(daten.length * 3 / 4);
    if (groesse > APP_FB.BILD_MAX) return appFehler_('EINGABE', 'Bild ' + (i + 1) + ' ist zu groß.');
    gesamt += groesse;
    if (gesamt > APP_FB.BILDER_GESAMT) return appFehler_('EINGABE', 'Die Bilder sind zusammen zu groß. Bitte weniger Bilder anhängen.');
    var endung = mime.split('/')[1].replace('jpeg', 'jpg');
    var name = 'Bild-' + (i + 1) + '.' + endung;
    var blob = Utilities.newBlob(Utilities.base64Decode(daten), mime, name);
    inline['bild' + i] = blob;
    bildHtml.push('<p style="margin:12px 0 4px;color:#555;font-size:12px">' + appHtml_(name) + '</p><img src="cid:bild' + i
      + '" alt="' + appHtml_(name) + '" style="max-width:100%;height:auto;border:1px solid #ddd;border-radius:6px">');
  }

  var inhalt = appFbHtmlSauber_(a.html) || ('<p>' + appHtml_(text).replace(/\n/g, '<br>') + '</p>');
  var zeit = Utilities.formatDate(new Date(), 'Europe/Vienna', 'dd.MM.yyyy HH:mm');
  var info = [['Von', anonym ? 'Anonym' : appHtml_(b.name || '') + ' &lt;' + appHtml_(b.email) + '&gt;'], ['Gesendet', zeit],
    ['App-Version', appHtml_(String(a.version || '').slice(0, 20))], ['Reiter', appHtml_(String(a.seite || '').slice(0, 40))],
    ['Gerät', appHtml_(String(a.geraet || '').slice(0, 40))]].filter(function (z) { return z[1]; });
  var kopf = '<table style="border-collapse:collapse;font-size:13px;color:#333;margin-bottom:14px">' + info.map(function (z) {
    return '<tr><td style="padding:2px 12px 2px 0;color:#777">' + z[0] + '</td><td style="padding:2px 0">' + z[1] + '</td></tr>';
  }).join('') + '</table>';
  var rahmen = function (mitte) {
    return '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#111">'
      + '<div style="border-bottom:3px solid #D5AE49;padding-bottom:6px;margin-bottom:12px;font-weight:bold;font-size:16px">App-Feedback: ' + appHtml_(betreff) + '</div>'
      + kopf + mitte + bildHtml.join('') + '</div>';
  };
  var html = rahmen('<div style="border-left:3px solid #2E7D32;padding:4px 0 4px 12px">' + inhalt + '</div>');
  var klartext = 'App-Feedback: ' + betreff + '\nVon: ' + (anonym ? 'Anonym' : (b.name || '') + ' <' + b.email + '>') + '\nGesendet: ' + zeit + '\n\n' + text;
  if (html.length > APP_FB.KOERPER_MAX) {   // Mail-Text ist bei Apps Script begrenzt → lange Nachricht als Anhang
    anhang.push(Utilities.newBlob('<!DOCTYPE html><meta charset="utf-8"><title>' + appHtml_(betreff) + '</title>' + rahmen(inhalt), 'text/html', 'Feedback.html'));
    html = rahmen('<p><b>Die Nachricht ist sehr lang und hängt vollständig als „Feedback.html“ an.</b></p>');
    klartext = klartext.slice(0, 20000) + '\n\n[… vollständig im Anhang Feedback.html]';
  }
  if (MailApp.getRemainingDailyQuota() < 1) return appFehler_('KONTINGENT', 'Der Verein kann heute keine Mails mehr senden. Bitte morgen nochmals versuchen.');
  var mail = { to: appFbAn_(), subject: 'App-Feedback: ' + betreff + (anonym ? ' (anonym)' : ' · ' + (b.name || b.email)),
    body: klartext, htmlBody: html, name: APP.ABSENDER + ' · Feedback' };
  if (bildHtml.length) mail.inlineImages = inline;
  if (anhang.length) mail.attachments = anhang;
  if (!anonym && b.email) mail.replyTo = b.email;
  MailApp.sendEmail(mail);
  cache.put(ck, String(n + 1), 3600);
  return { ok: true, text: 'Deine Nachricht ist beim Verein angekommen' + (anonym ? ' (anonym).' : '.') };
}
