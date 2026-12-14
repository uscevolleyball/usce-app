/**
 * USCE Vereinsapp – Schnittstelle (Apps-Script-Web-App im Vereinskonto)
 *
 * Eigenständiges Skriptprojekt "USCE App API" im Konto usce.volleyball@gmail.com.
 * Bereitstellen als Web-App: Ausführen als "Ich", Zugriff "Jeder".
 * Die App (GitHub Pages) schickt POST-Anfragen mit JSON im Text (Content-Type text/plain,
 * damit der Browser keine CORS-Vorabanfrage stellt).
 *
 * Phase A: Login per Einmalcode, Sitzungen, Benutzerprofil mit Rollen.
 * Phase B: nur lesend – Termine/Sperren/Ferien, Stunden und PRAE (Trainerdatei), Obmann-Übersicht.
 * Daten liegen in der Obmann-Datei: Tabs "App-Benutzer" (sichtbar) und "App-Sitzungen" (ausgeblendet).
 * Bestehende Tabs werden nur gelesen.
 *
 * Einmalig im Editor ausführen: AppEinrichten (legt Tabs an, trägt Pilot-Benutzer ein).
 * Prüfen ohne Mailversand: AppTest.
 */

var APP = {
  VERSION: '0.4.0',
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

var APP_KOPF_BENUTZER = ['Aktiv', 'Name', 'E-Mail', 'Rollen', 'Trainerdatei-ID', 'Kader', 'Notiz', 'Co-Trainings'];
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
    case 'termine':       return appMitSitzung_(a.token, function (b) { return appTermine_(b, a); });
    case 'prae':          return appMitSitzung_(a.token, function (b) { return appPrae_(b); });
    case 'obmann':        return appMitSitzung_(a.token, function (b) { return appObmann_(b); });
    case 'einstellungen': return appMitSitzung_(a.token, function (b) { return appEinstellungen_(b, a); });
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
      kader: appListe_(z[i][5]),
      coTrainings: z[i][7] === true,
      zeile: APP.R0 + i
    };
  }
  return null;
}

/** Was die App über den Benutzer erfährt (keine Datei-IDs). */
function appProfil_(b) {
  return { name: b.name, vorname: b.vorname, email: b.email, rollen: b.rollen, kader: b.kader, coTrainings: b.coTrainings, hatTrainerdatei: !!b.trainerDatei };
}

/** Tab "Trainer" führt Namen als "Nachname Vorname" → Vorname = letztes Wort. */
function appVorname_(name) {
  var teile = String(name).trim().split(/\s+/);
  return teile.length > 1 ? teile[teile.length - 1] : teile[0];
}

// ───────────────────────────── Phase B: Lesen ─────────────────────────────

var APP_CACHE_SEK = 300;   // gelesene Daten 5 Minuten zwischenspeichern

/**
 * Termine ab heute (Standard 42 Tage).
 * Obmann-Ansicht (alle=true): alle Termine. Trainer-Ansicht: Termine, in denen ich Haupttrainer:in bin,
 * plus Termine der Kader, die ich gewählt habe, plus (wenn eingeschaltet) Termine, in denen ich
 * 2. Trainer:in, Ersatz oder Assistent:in bin. Jeder Termin bringt seine Trainer:innen mit Funktion mit.
 */
function appTermine_(b, a) {
  var tage = Math.min(Math.max(Number(a.tage) || 42, 1), 120);
  var alle = !!a.alle && appHatRolle_(b, 'obmann');
  var key = 'tm:' + appHash_(b.email + '|' + tage + '|' + alle + '|' + b.kader.join(',') + '|' + b.coTrainings);
  var c = appCacheLesen_(key);
  if (c) return c;

  var o = SpreadsheetApp.openById(APP.OBMANN_ID);
  var heute = appHeute_(), bis = new Date(heute.getTime() + tage * 86400000);
  var name = appNorm_(b.name);
  var funktionen = appTrainingsFunktionen_(o);
  var kaderAlle = {};
  var termine = appZeilen_(o, 'Termine', 17).map(function (z) {
    return { id: z[0], datum: appIsoAusDe_(z[1]), tag: z[2], beginn: z[3], ende: z[4], training: z[5], kader: z[6],
      ort: z[7], halle: z[8], haupt: z[9], weitere: z[10], status: z[11] || 'geplant', grund: z[12], hinweis: z[13] };
  }).filter(function (t) {
    if (!t.datum) return false;
    appListe_(t.kader).forEach(function (k) { kaderAlle[k] = true; });
    var d = appDatum_(t.datum);
    if (d < heute || d > bis) return false;
    t.trainer = funktionen[appTrainingsSchluessel_(t.training, t.tag, t.beginn)] || appTrainerOhneFunktion_(t);
    // Haupttrainer:in steht im Termin selbst (kann von Hand geändert sein) → immer daraus
    t.trainer = [{ funktion: 'Haupttrainer:in', name: t.haupt }].concat(t.trainer.filter(function (x) { return x.funktion !== 'Haupttrainer:in'; }))
      .filter(function (x) { return x.name; });
    var ich = t.trainer.filter(function (x) { return appNorm_(x.name) === name; }).map(function (x) { return x.funktion; });
    var kaderTreffer = appListe_(t.kader).some(function (k) { return b.kader.indexOf(k) >= 0; });
    t.grundAnzeige = ich.indexOf('Haupttrainer:in') >= 0 ? 'haupt' : ich.length && b.coTrainings ? 'co' : kaderTreffer ? 'kader' : '';
    t.meineFunktion = ich.join(', ');
    t.meins = !!t.grundAnzeige;
    delete t.weitere;
    return alle || t.meins;
  });
  termine.sort(function (x, y) { return (x.datum + x.beginn).localeCompare(y.datum + y.beginn); });

  var sperren = appZeilen_(o, 'Sperren', 5).map(function (z) {
    return { datum: appIsoAusDe_(z[0]), halle: z[1], von: z[2], bis: z[3], grund: z[4] };
  }).filter(function (s) { return s.datum && appDatum_(s.datum) >= heute && appDatum_(s.datum) <= bis; });

  var ferien = appZeilen_(o, 'Ferien', 3).map(function (z) {
    return { name: z[0], von: appIsoAusDe_(z[1]), bis: appIsoAusDe_(z[2]) };
  }).filter(function (f) { return f.von && f.bis && appDatum_(f.bis) >= heute && appDatum_(f.von) <= bis; });

  var r = { ok: true, alle: alle, von: appIso_(heute), bis: appIso_(bis), termine: termine, sperren: sperren, ferien: ferien,
    kaderListe: Object.keys(kaderAlle).sort(function (x, y) { return x.localeCompare(y, 'de'); }),
    auswahl: { kader: b.kader, coTrainings: b.coTrainings }, stand: new Date().toISOString() };
  appCacheSchreiben_(key, r);
  return r;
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
      if (n) liste.push({ funktion: f[1], name: n });
    });
    map[appTrainingsSchluessel_(z[c('Training')], z[c('Tag')], z[c('Beginn')])] = liste;
  });
  return map;
}

function appTrainingsSchluessel_(training, tag, beginn) {
  var m = String(beginn || '').match(/(\d{1,2})[:.](\d{2})/);
  return appNorm_(training) + '|' + String(tag || '').trim().slice(0, 2).toLowerCase() + '|' + (m ? ('0' + m[1]).slice(-2) + m[2] : '');
}

/** Ersatz, falls das Training im Tab "Trainings" nicht (mehr) gefunden wird: Weitere ohne genaue Funktion. */
function appTrainerOhneFunktion_(t) {
  return appListe_(t.weitere).map(function (n) { return { funktion: 'Co-Trainer:in', name: n }; });
}

/** Eigene Auswahl speichern: Kader (Spalte F) und Co-Trainings (Spalte H) in der eigenen Zeile von "App-Benutzer". */
function appEinstellungen_(b, a) {
  var o = SpreadsheetApp.openById(APP.OBMANN_ID);
  var bekannt = {};
  appZeilen_(o, 'Termine', 7).forEach(function (z) { appListe_(z[6]).forEach(function (k) { bekannt[k] = true; }); });
  var kader = (Array.isArray(a.kader) ? a.kader : []).map(String).filter(function (k) { return bekannt[k]; });
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var s = appTab_(APP.TAB_BENUTZER);
    if (String(s.getRange(2, 8).getValue()).trim() !== 'Co-Trainings') {
      s.getRange(2, 8).setValue('Co-Trainings').setBackground(APP.FARBE.gruen).setFontColor('#FFFFFF').setFontWeight('bold')
        .setFontFamily('Calibri').setFontSize(10).setHorizontalAlignment('center');
      s.getRange(1, 8).setBackground(APP.FARBE.schwarz);
    }
    // Zeile erneut prüfen (könnte sich seit dem Lesen verschoben haben)
    if (appEmail_(s.getRange(b.zeile, 3).getValue()) !== b.email) return appFehler_('SERVER', 'Bitte nochmals versuchen.');
    s.getRange(b.zeile, 6).setValue(kader.join(', '));
    s.getRange(b.zeile, 8).insertCheckboxes().setValue(!!a.coTrainings);
  } finally {
    lock.releaseLock();
  }
  return { ok: true, auswahl: { kader: kader, coTrainings: !!a.coTrainings } };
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
  var summe = w[14];
  var erg = { ok: true, saison: saison, monate: monate,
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
  appCacheSchreiben_(key, erg);
  return erg;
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

function appHatRolle_(b, r) { return b.rollen.indexOf(r) >= 0; }

/** Datenzeilen ab Zeile 3 als Anzeigewerte (Vereinslayout). */
function appZeilen_(o, name, spalten) {
  var s = o.getSheetByName(name);
  if (!s || s.getLastRow() < APP.R0) return [];
  return s.getRange(APP.R0, 1, s.getLastRow() - APP.R0 + 1, spalten).getDisplayValues()
    .map(function (z) { return z.map(function (x) { return String(x).trim(); }); });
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

function appCacheLesen_(key) {
  var c = CacheService.getScriptCache().get(key);
  return c ? JSON.parse(c) : null;
}

function appCacheSchreiben_(key, obj) {
  var t = JSON.stringify(obj);
  if (t.length < 95000) CacheService.getScriptCache().put(key, t, APP_CACHE_SEK);
}

/** Zwischenspeicher leeren, z. B. nach Änderungen im Sheet (im Editor ausführen). */
function AppCacheLeeren() {
  CacheService.getScriptCache().remove('obm');
  Logger.log('Obmann-Cache geleert; persönliche Daten laufen nach höchstens 5 Minuten ab.');
}

// ───────────────────────────── Einrichtung ─────────────────────────────

/** Einmalig: Tabs anlegen und Pilot-Benutzer aus dem Tab "Trainer" eintragen. Bestehende Zeilen bleiben. */
function AppEinrichten() {
  var o = SpreadsheetApp.openById(APP.OBMANN_ID);
  var b = appBlatt_(o, APP.TAB_BENUTZER, 'Wer sich in der App anmelden darf · Rollen: Obmann, Trainer',
    APP_KOPF_BENUTZER, [60, 200, 240, 140, 200, 200, 240, 100]);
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
