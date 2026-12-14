/**
 * USCE Vereinsapp – Schnittstelle (Apps-Script-Web-App im Vereinskonto)
 *
 * Eigenständiges Skriptprojekt "USCE App API" im Konto usce.volleyball@gmail.com.
 * Bereitstellen als Web-App: Ausführen als "Ich", Zugriff "Jeder".
 * Die App (GitHub Pages) schickt POST-Anfragen mit JSON im Text (Content-Type text/plain,
 * damit der Browser keine CORS-Vorabanfrage stellt).
 *
 * Phase A: Login per Einmalcode, Sitzungen, Benutzerprofil mit Rollen.
 * Daten liegen in der Obmann-Datei: Tabs "App-Benutzer" (sichtbar) und "App-Sitzungen" (ausgeblendet).
 * Bestehende Tabs werden nur gelesen.
 *
 * Einmalig im Editor ausführen: AppEinrichten (legt Tabs an, trägt Pilot-Benutzer ein).
 * Prüfen ohne Mailversand: AppTest.
 */

var APP = {
  VERSION: '0.2.0',
  OBMANN_ID: '19Y8WkWG_3q2gkTK2r_5xdyY40YGnw3jGu3Sb8MopUdc',
  TAB_BENUTZER: 'App-Benutzer',
  TAB_SITZUNGEN: 'App-Sitzungen',
  TAB_TRAINER: 'Trainer',
  R0: 3,                       // Daten ab Zeile 3 (Zeile 1 Titel, Zeile 2 Kopf)
  CODE_MINUTEN: 10,
  CODE_VERSUCHE: 5,
  CODES_PRO_STUNDE: 5,
  SITZUNG_TAGE: 180,
  ABSENDER: 'USC Eugendorf Volleyball',
  APP_URL: 'https://uscevolleyball.github.io/usce-app/',
  PILOT: [                     // Namensteil im Tab "Trainer" → Rollen
    { name: 'Ibertsberger', rollen: 'Obmann, Trainer' },
    { name: 'Bammer', rollen: 'Obmann, Trainer' }
  ],
  FARBE: { schwarz: '#000000', gold: '#D5AE49', gruen: '#2E7D32' }
};

var APP_KOPF_BENUTZER = ['Aktiv', 'Name', 'E-Mail', 'Rollen', 'Trainerdatei-ID', 'Kader', 'Notiz'];
var APP_KOPF_SITZUNGEN = ['Token-Hash', 'E-Mail', 'Erstellt', 'Läuft ab', 'Zuletzt aktiv', 'Gerät'];

// ───────────────────────────── Einstieg ─────────────────────────────

function doGet() {
  return appJson_({ ok: true, dienst: 'USCE App API', version: APP.VERSION });
}

function doPost(e) {
  var anfrage;
  try {
    anfrage = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return appJson_(appFehler_('ANFRAGE', 'Ungültige Anfrage.'));
  }
  try {
    return appJson_(appVerarbeiten_(anfrage));
  } catch (err) {
    console.error('Fehler bei ' + anfrage.aktion + ': ' + (err && err.stack || err));
    return appJson_(appFehler_('SERVER', 'Interner Fehler. Bitte später nochmals versuchen.'));
  }
}

/** Verteilt eine Anfrage auf die Aktion. Getrennt von doPost, damit es ohne Web-App testbar ist. */
function appVerarbeiten_(a) {
  switch (a.aktion) {
    case 'codeAnfordern': return appCodeAnfordern_(a.email);
    case 'codePruefen':   return appCodePruefen_(a.email, a.code, a.geraet);
    case 'ich':           return appMitSitzung_(a.token, function (b) { return { ok: true, benutzer: appProfil_(b) }; });
    case 'abmelden':      return appAbmelden_(a.token);
    case 'status':        return { ok: true, version: APP.VERSION };
    default:              return appFehler_('AKTION', 'Unbekannte Aktion.');
  }
}

// ───────────────────────────── Login ─────────────────────────────

function appCodeAnfordern_(email) {
  email = appEmail_(email);
  if (!email) return appFehler_('EMAIL', 'Bitte eine gültige E-Mail-Adresse eingeben.');

  var cache = CacheService.getScriptCache();
  var rateKey = 'rate:' + appHash_(email);
  var anzahl = Number(cache.get(rateKey) || 0);
  if (anzahl >= APP.CODES_PRO_STUNDE) {
    return appFehler_('ZU_OFT', 'Zu viele Codes angefordert. Bitte in einer Stunde nochmals versuchen.');
  }
  cache.put(rateKey, String(anzahl + 1), 3600);

  var b = appBenutzer_(email);
  // Gleiche Antwort für bekannte und unbekannte Adressen: verrät nicht, wer Zugang hat.
  var antwort = { ok: true, minuten: APP.CODE_MINUTEN };
  if (!b) return antwort;

  var code = appZufallsCode_();
  cache.put('code:' + appHash_(email), JSON.stringify({ h: appHash_(email + '|' + code), n: 0 }), APP.CODE_MINUTEN * 60);

  var text = 'Hallo ' + b.vorname + ',\n\n'
    + 'dein Anmeldecode für die USCE Vereinsapp lautet: ' + code + '\n\n'
    + 'Der Code gilt ' + APP.CODE_MINUTEN + ' Minuten. Wenn du keinen Code angefordert hast, '
    + 'kannst du diese Mail ignorieren.\n\nUSC Eugendorf Volleyball';
  var html = '<div style="font-family:Arial,sans-serif;font-size:15px;color:#111">'
    + '<p>Hallo ' + appHtml_(b.vorname) + ',</p>'
    + '<p>dein Anmeldecode für die USCE Vereinsapp:</p>'
    + '<p style="font-size:28px;font-weight:bold;letter-spacing:6px;color:#000;background:#D5AE49;'
    + 'display:inline-block;padding:8px 16px;border-radius:8px">' + code + '</p>'
    + '<p>Der Code gilt ' + APP.CODE_MINUTEN + ' Minuten. Wenn du keinen Code angefordert hast, '
    + 'kannst du diese Mail ignorieren.</p><p>USC Eugendorf Volleyball</p></div>';
  MailApp.sendEmail({ to: email, subject: 'Dein Anmeldecode: ' + code, body: text, htmlBody: html, name: APP.ABSENDER });
  return antwort;
}

function appCodePruefen_(email, code, geraet) {
  email = appEmail_(email);
  code = String(code || '').replace(/\D/g, '');
  if (!email || code.length !== 6) return appFehler_('CODE', 'Code ungültig oder abgelaufen.');

  var cache = CacheService.getScriptCache();
  var key = 'code:' + appHash_(email);
  var roh = cache.get(key);
  if (!roh) return appFehler_('CODE', 'Code ungültig oder abgelaufen.');
  var eintrag = JSON.parse(roh);

  if (eintrag.h !== appHash_(email + '|' + code)) {
    eintrag.n++;
    if (eintrag.n >= APP.CODE_VERSUCHE) cache.remove(key);
    else cache.put(key, JSON.stringify(eintrag), APP.CODE_MINUTEN * 60);
    return appFehler_('CODE', eintrag.n >= APP.CODE_VERSUCHE
      ? 'Zu viele Fehlversuche. Bitte einen neuen Code anfordern.'
      : 'Code falsch. Noch ' + (APP.CODE_VERSUCHE - eintrag.n) + ' Versuche.');
  }
  cache.remove(key);

  var b = appBenutzer_(email);
  if (!b) return appFehler_('CODE', 'Code ungültig oder abgelaufen.');

  var token = appZufallsToken_();
  var jetzt = new Date();
  var ablauf = new Date(jetzt.getTime() + APP.SITZUNG_TAGE * 86400000);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var s = appTab_(APP.TAB_SITZUNGEN);
    appAbgelaufeneEntfernen_(s, jetzt);
    s.appendRow([appHash_(token), email, jetzt, ablauf, jetzt, String(geraet || '').slice(0, 120)]);
  } finally {
    lock.releaseLock();
  }
  return { ok: true, token: token, ablauf: ablauf.toISOString(), benutzer: appProfil_(b) };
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

/** Prüft das Token und ruft fn(benutzer) auf. Sitzungen werden 10 Minuten zwischengespeichert. */
function appMitSitzung_(token, fn) {
  if (!token) return appFehler_('SITZUNG', 'Bitte neu anmelden.');
  var h = appHash_(String(token));
  var cache = CacheService.getScriptCache();
  var email = cache.get('sitz:' + h);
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
  return fn(b);
}

// ───────────────────────────── Benutzer ─────────────────────────────

/** Aktiver Benutzer zur E-Mail aus dem Tab "App-Benutzer" oder null. */
function appBenutzer_(email) {
  var s = appTab_(APP.TAB_BENUTZER), n = s.getLastRow() - APP.R0 + 1;
  if (n <= 0) return null;
  var z = s.getRange(APP.R0, 1, n, APP_KOPF_BENUTZER.length).getValues();
  for (var i = 0; i < z.length; i++) {
    if (appEmail_(z[i][2]) !== email) continue;
    if (z[i][0] !== true) return null;
    var name = String(z[i][1]).trim();
    return {
      name: name,
      vorname: appVorname_(name),
      email: email,
      rollen: appListe_(z[i][3]).map(function (r) { return r.toLowerCase(); })
        .filter(function (r) { return r === 'obmann' || r === 'trainer'; }),
      trainerDatei: String(z[i][4]).trim(),
      kader: appListe_(z[i][5])
    };
  }
  return null;
}

/** Was die App über den Benutzer erfährt (keine Datei-IDs). */
function appProfil_(b) {
  return { name: b.name, vorname: b.vorname, email: b.email, rollen: b.rollen, kader: b.kader, hatTrainerdatei: !!b.trainerDatei };
}

/** Tab "Trainer" führt Namen als "Nachname Vorname" → Vorname = letztes Wort. */
function appVorname_(name) {
  var teile = String(name).trim().split(/\s+/);
  return teile.length > 1 ? teile[teile.length - 1] : teile[0];
}

// ───────────────────────────── Einrichtung ─────────────────────────────

/** Einmalig: Tabs anlegen und Pilot-Benutzer aus dem Tab "Trainer" eintragen. Bestehende Zeilen bleiben. */
function AppEinrichten() {
  var o = SpreadsheetApp.openById(APP.OBMANN_ID);
  var b = appBlatt_(o, APP.TAB_BENUTZER, 'Wer sich in der App anmelden darf · Rollen: Obmann, Trainer',
    APP_KOPF_BENUTZER, [60, 200, 240, 140, 200, 200, 240]);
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
      if (r[3].indexOf(p.name) < 0 || !mail || vorhanden[mail]) return;
      vorhanden[mail] = true;
      neu.push([true, r[3].trim(), mail, p.rollen, r[5].trim(), '', 'Pilot Phase A']);
    });
  });
  if (neu.length) {
    var start = Math.max(b.getLastRow() + 1, APP.R0);
    b.getRange(start, 1, neu.length, APP_KOPF_BENUTZER.length).setValues(neu);
  }
  var last = Math.max(b.getLastRow() - APP.R0 + 1, 1);
  b.getRange(APP.R0, 1, last, 1).insertCheckboxes().setHorizontalAlignment('center');
  b.getRange(APP.R0, 4, last, 1).setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(['Trainer', 'Obmann', 'Obmann, Trainer'], true).setAllowInvalid(true).build());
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
  return String(x || '').split(/[,;]/).map(function (t) { return t.trim(); }).filter(String);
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
