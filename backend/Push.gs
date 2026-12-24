/**
 * USCE Vereinsapp – Push-Nachrichten über Firebase Cloud Messaging (FCM HTTP v1)
 *
 * Zweite Datei im Skriptprojekt "USCE App API" (neben App.gs).
 * Einrichtung (einmalig, im Vereinskonto):
 *   Projekteinstellungen › Skripteigenschaften › FCM_DIENSTKONTO = gesamter Inhalt der
 *   Dienstkonto-JSON-Datei aus der Firebase-Konsole (Projekteinstellungen › Dienstkonten).
 *   Danach PushTest im Editor ausführen.
 *
 * Gerätetokens liegen in den Skripteigenschaften unter "push:<email>" (JSON-Liste).
 * Gesendet wird bei:
 *   - Training abgesagt  → Obmann-Rollen + Trainer:innen des Termins + alle, die in dieser Gruppe spielen (samt Eltern und Schnupperern)
 *   - Antwort fehlt      → Mitglieder ohne Zu-/Absage, am Nachmittag vor der Anmeldefrist (appZusageErinnern_ in Verein.gs)
 *   - PRAE übermittelt   → Obmann-Rollen
 * Die auslösende Person selbst bekommt keine Nachricht.
 */

var PUSH = {
  PROP_KONTO: 'FCM_DIENSTKONTO',
  MAX_GERAETE: 6,
  SCOPE: 'https://www.googleapis.com/auth/firebase.messaging',
  TOKEN_URL: 'https://oauth2.googleapis.com/token'
};

// ───────────────────────────── Aktionen aus der App ─────────────────────────────

/** Gerät für Push anmelden (oder Token erneuern). */
function appPushAnmelden_(b, a) {
  var fcm = String(a.fcm || '').trim();
  if (!/^[\w:\-]{20,4096}$/.test(fcm)) return appFehler_('EINGABE', 'Ungültiges Gerätetoken.');
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var liste = pushGeraete_(b.email).filter(function (g) { return g.t !== fcm; });
    liste.unshift({ t: fcm, g: String(a.geraet || '').slice(0, 60), z: new Date().toISOString() });
    pushGeraeteSpeichern_(b.email, liste.slice(0, PUSH.MAX_GERAETE));
  } finally {
    lock.releaseLock();
  }
  return { ok: true, aktiv: true, eingerichtet: !!pushKonto_() };
}

/** Gerät abmelden. */
function appPushAbmelden_(b, a) {
  var fcm = String(a.fcm || '').trim();
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    pushGeraeteSpeichern_(b.email, pushGeraete_(b.email).filter(function (g) { return g.t !== fcm; }));
  } finally {
    lock.releaseLock();
  }
  return { ok: true, aktiv: false };
}

/** Testnachricht an die eigenen Geräte. */
function appPushTest_(b) {
  if (!pushKonto_()) return appFehler_('PUSH', 'Push ist auf dem Server noch nicht eingerichtet.');
  var n = pushAnPersonen_([b.email], { titel: 'USCE App', text: 'Testnachricht – Benachrichtigungen funktionieren.', url: './#start', tag: 'test' });
  if (!n.gesendet) return appFehler_('PUSH', 'Kein angemeldetes Gerät erreicht. Benachrichtigungen bitte neu einschalten.');
  return { ok: true, text: 'Testnachricht an ' + n.gesendet + (n.gesendet === 1 ? ' Gerät' : ' Geräte') + ' geschickt.' };
}

// ───────────────────────────── Ereignisse ─────────────────────────────

/**
 * Wird aus App.gs aufgerufen. Fehler dürfen die eigentliche Aktion nie stören.
 * art 'absage': d = { b, t (Zeile aus Tab Termine), einsatz (optional), grund }
 * art 'prae':   d = { b, titel, summe }
 */
function appPushEreignis_(art, d) {
  try {
    if (!pushKonto_()) return;
    var alle = pushAlleBenutzer_(), an = {}, ich = d.b.email;
    var obmann = function () { alle.forEach(function (u) { if (u.rollen.indexOf('obmann') >= 0) an[u.email] = true; }); };

    if (art === 'absage') {
      // 0.9.84: Mitglieder stehen in „Spielt in“, nicht in „Kader“ – gemeinsame Suche in Verein.gs
      var t = d.t, wen = appBetroffene_(appDatei_()).termin(t, d.einsatz);
      obmann();
      wen.trainer.concat(wen.spieler).forEach(function (e) { an[e] = true; });
      delete an[ich];
      var datum = t[1] instanceof Date ? Utilities.formatDate(t[1], 'Europe/Vienna', 'dd.MM.') : String(t[1]);
      pushAnPersonen_(Object.keys(an), {
        titel: 'Training abgesagt: ' + t[5],
        text: t[2] + ' ' + datum + ', ' + appZeitText_(t[3]) + ' – ' + d.grund + ' (' + d.b.vorname + ')',
        url: './#termine', tag: 'termin-' + t[0]
      });
    } else if (art === 'prae') {
      obmann();
      delete an[ich];
      pushAnPersonen_(Object.keys(an), {
        titel: 'PRAE übermittelt', text: d.b.name + ': ' + d.titel + ', ' + appEuro_(d.summe),
        url: './#obmann', tag: 'prae-' + d.b.email
      });
    }
  } catch (err) {
    console.error('Push (' + art + '): ' + (err && err.stack || err));
  }
}

// ───────────────────────────── Versand ─────────────────────────────

/** Nachricht an alle Geräte der Personen. Ungültige Tokens werden entfernt. → { gesendet, fehler } */
function pushAnPersonen_(emails, n) {
  var ziele = [];
  emails.forEach(function (e) { pushGeraete_(e).forEach(function (g) { ziele.push({ email: e, t: g.t }); }); });
  if (!ziele.length) return { gesendet: 0, fehler: 0 };
  var konto = pushKonto_(), zugang = pushZugang_(konto);
  var url = 'https://fcm.googleapis.com/v1/projects/' + konto.project_id + '/messages:send';
  var daten = { titel: String(n.titel).slice(0, 120), text: String(n.text).slice(0, 400), url: n.url || './', tag: n.tag || '' };
  var anfragen = ziele.map(function (z) {
    return {
      url: url, method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + zugang },
      payload: JSON.stringify({ message: { token: z.t, data: daten,
        webpush: { headers: { Urgency: 'high', TTL: '86400' } } } })
    };
  });
  var antworten = UrlFetchApp.fetchAll(anfragen), ok = 0, weg = {};
  antworten.forEach(function (r, i) {
    var code = r.getResponseCode();
    if (code === 200) { ok++; return; }
    var text = r.getContentText();
    // Token gibt es nicht mehr (App gelöscht, Berechtigung entzogen)
    if (code === 404 || /UNREGISTERED|registration-token-not-registered/.test(text)) {
      (weg[ziele[i].email] = weg[ziele[i].email] || []).push(ziele[i].t);
    } else {
      console.error('FCM ' + code + ': ' + text.slice(0, 300));
    }
  });
  Object.keys(weg).forEach(function (e) {
    pushGeraeteSpeichern_(e, pushGeraete_(e).filter(function (g) { return weg[e].indexOf(g.t) < 0; }));
  });
  return { gesendet: ok, fehler: antworten.length - ok };
}

/** OAuth-Zugang für FCM aus dem Dienstkonto (JWT, 1 h gültig, 50 min im Cache). */
function pushZugang_(konto) {
  var cache = CacheService.getScriptCache(), c = cache.get('fcm:zugang');
  if (c) return c;
  var jetzt = Math.floor(Date.now() / 1000);
  var kopf = pushB64_(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  var inhalt = pushB64_(JSON.stringify({ iss: konto.client_email, scope: PUSH.SCOPE, aud: PUSH.TOKEN_URL, iat: jetzt, exp: jetzt + 3600 }));
  var signatur = pushB64_(Utilities.computeRsaSha256Signature(kopf + '.' + inhalt, konto.private_key));
  var r = UrlFetchApp.fetch(PUSH.TOKEN_URL, {
    method: 'post', muteHttpExceptions: true,
    payload: { grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: kopf + '.' + inhalt + '.' + signatur }
  });
  if (r.getResponseCode() !== 200) throw new Error('FCM-Anmeldung fehlgeschlagen: ' + r.getContentText().slice(0, 200));
  var zugang = JSON.parse(r.getContentText()).access_token;
  cache.put('fcm:zugang', zugang, 3000);
  return zugang;
}

function pushB64_(x) { return Utilities.base64EncodeWebSafe(x).replace(/=+$/, ''); }

/** Dienstkonto aus der Skripteigenschaft oder null. */
function pushKonto_() {
  var roh = PropertiesService.getScriptProperties().getProperty(PUSH.PROP_KONTO);
  if (!roh) return null;
  try {
    var k = JSON.parse(roh);
    return k.client_email && k.private_key && k.project_id ? k : null;
  } catch (e) {
    return null;
  }
}

// ───────────────────────────── Speicher ─────────────────────────────

function pushGeraete_(email) {
  var roh = PropertiesService.getScriptProperties().getProperty('push:' + email);
  try { return roh ? JSON.parse(roh) : []; } catch (e) { return []; }
}

function pushGeraeteSpeichern_(email, liste) {
  var p = PropertiesService.getScriptProperties();
  if (liste.length) p.setProperty('push:' + email, JSON.stringify(liste));
  else p.deleteProperty('push:' + email);
}

/** Alle aktiven App-Benutzer (Name, E-Mail, Rollen, Kader). */
function pushAlleBenutzer_() {
  var s = appTab_(APP.TAB_BENUTZER), n = s.getLastRow() - APP.R0 + 1;
  if (n <= 0) return [];
  return s.getRange(APP.R0, 1, n, APP_KOPF_BENUTZER.length).getValues()
    .filter(function (z) { return z[0] === true && appEmail_(z[2]); })
    .map(function (z) {
      return { name: String(z[1]).trim(), email: appEmail_(z[2]),
        rollen: appListe_(z[3]).map(function (r) { return r.toLowerCase(); }), kader: appListe_(z[5]) };
    });
}

// ───────────────────────────── Prüfen im Editor ─────────────────────────────

/** Im Editor ausführen: prüft Dienstkonto und FCM-Anmeldung, zeigt angemeldete Geräte. Sendet nichts. */
function PushTest() {
  var k = pushKonto_();
  if (!k) { console.log('FCM_DIENSTKONTO fehlt oder ist kein gültiges Dienstkonto-JSON.'); return; }
  console.log('Projekt: ' + k.project_id + ' · Dienstkonto: ' + k.client_email);
  CacheService.getScriptCache().remove('fcm:zugang');
  pushZugang_(k);
  console.log('FCM-Anmeldung ok.');
  var props = PropertiesService.getScriptProperties().getProperties();
  Object.keys(props).filter(function (x) { return x.indexOf('push:') === 0; }).forEach(function (x) {
    console.log(x.slice(5) + ': ' + JSON.parse(props[x]).length + ' Gerät(e)');
  });
}
