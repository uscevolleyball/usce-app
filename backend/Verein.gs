/**
 * USCE Vereinsapp – 0.8.0 (eigene Datei im Skript "USCE App API", neben App.gs und Push.gs)
 *
 *  1. Einladung per QR-Code: Trainer:in / Obmann erzeugt einen Einmal-Link. Wer ihn öffnet, trägt Name, E-Mail und
 *     Telefon ein und ist sofort als Spieler:in angemeldet (keine SMS, kein Code). Die einladende Person bekommt eine
 *     Benachrichtigung, um den Kader zuzuordnen.
 *  2. Probetrainings: gezählt werden Zusagen zu vergangenen, nicht entfallenen Trainings. Nach dem 4. legt
 *     AppTaeglich einen Gmail-Entwurf (Beitrag laut Tab Finanzen, Konto aus MB_Einst) an und erinnert Obmann + Einladende.
 *  3. Mitgliedskarte: eigene Daten ansehen/ändern (Telefon, Adresse), Sichtbarkeit (Standard Trainer:innen + Obmann,
 *     „alle Mitglieder“ zeigt anderen nur Name + Kader).
 *  4. Anmeldung: Formular in der App (offizielles PDF wird im Browser ausgefüllt) oder vom Obmann aus einer PDF
 *     übernommen → neue Zeile in der Mitgliederliste mit Mitglieds-ID, PDF privat im Vereins-Drive.
 *  5. Hallensperren über die 3 Jahreskalender-Kästchen (JK-Daten Spalte D + sichtbarer Monat), Termine werden
 *     nachgezogen; am ersten und letzten Sperrtag kann der Obmann einzelne Trainings freigeben.
 *  6. Unterschrift je Trainer:in (PNG im Vereins-Drive) → beim Übermitteln aufs PRAE-Formular.
 *  7. Phase D: Obmann sieht das Formular, gibt frei (mit eigener Unterschrift) oder weist zurück. Freigabe → PDF per
 *     Mail an den Kassier mit Knopf „erledigt“ (Web-App-Seite) → Benachrichtigung an Obmann und Trainer:in.
 */

var APP_TAB_EINLADUNG = 'App-Einladungen';
var APP_KOPF_EINLADUNG = ['Token-Hash', 'Erstellt', 'Läuft ab', 'Eingeladen von (E-Mail)', 'Eingeladen von', 'Name', 'E-Mail', 'Mobil',
  'Geburtsdatum', 'Kader', 'Eingelöst am', 'Status', 'Probetrainings', 'Zahlungsmail-Entwurf am', 'Erinnert am'];
var APP_EINLADUNG_TAGE = 7;
var APP_PROBE_ANZAHL = 4;
var APP_PROBE_ST = { OFFEN: 'offen', PROBE: 'Probetraining', ZAHLUNG: 'Zahlungsmail', MITGLIED: 'Mitglied', BEENDET: 'beendet',
  QR: 'Schnupper-QR', ANMELDUNG: 'Anmeldung offen' };
// 0.9.5 Schnupperer: ein QR-Code je Kader (mehrfach nutzbar, 60 Tage). Wer ihn scannt, ist Gast nur mit Vor- und Nachname
// (Gast-ID G0001 …, intern als Adresse g0001@gast.usce.invalid – .invalid ist nie zustellbar). Zusagen zu vergangenen,
// nicht entfallenen Trainings zählen als Anwesenheit; nach 4 bleibt nur noch die Anmeldung in der App.
var APP_SCHNUPPER_TAGE = 60;
var APP_GAST_DOMAIN = 'gast.usce.invalid';
function appIstGast_(email) { return new RegExp('@' + APP_GAST_DOMAIN.replace(/\./g, '\\.') + '$').test(String(email || '')); }
function appGastId_(email) { return appIstGast_(email) ? String(email).split('@')[0].toUpperCase() : ''; }

var APP_TAB_PRAE = 'App-PRAE';
var APP_KOPF_PRAE = ['Trainer:in', 'E-Mail', 'Jahr', 'Monat', 'Status', 'Summe', 'PDF (Datei-ID)', 'Übermittelt am', 'Entschieden von',
  'Entschieden am', 'Begründung', 'An Kassier am', 'Kassier-Token-Hash', 'Erledigt am'];
var APP_ST_UEBERW = 'überwiesen';

var APP_ANMELDE_VORLAGE = 'USC_Eugendorf_Nachwuchs_Anmeldung.pdf';
var APP_ANMELDE_ORDNER = 'USC Anmeldungen';
var APP_UNTERSCHRIFT_ORDNER = 'App Unterschriften';
var APP_PRAE_ORDNER = 'PRAE';
var APP_HALLEN_LABEL = { VSE: /VS\s*Eugendorf/i, MSE: /MS\s*Eugendorf/i, VSK: /VS\s*Kraiwiesen/i };


// ───────────────────────────── Einrichtung ─────────────────────────────

function appVereinEinrichten_(o) {
  var e = appEinladungTab_(o);
  e.getRange(APP.R0, 2, Math.max(e.getMaxRows() - 2, 1), 2).setNumberFormat('dd.MM.yyyy HH:mm');
  e.getRange(APP.R0, 11, Math.max(e.getMaxRows() - 2, 1), 1).setNumberFormat('dd.MM.yyyy HH:mm');
  e.getRange(APP.R0, 14, Math.max(e.getMaxRows() - 2, 1), 2).setNumberFormat('dd.MM.yyyy');
  var p = appPraeTab_(o);
  p.getRange(APP.R0, 8, Math.max(p.getMaxRows() - 2, 1), 1).setNumberFormat('dd.MM.yyyy HH:mm');
  p.getRange(APP.R0, 10, Math.max(p.getMaxRows() - 2, 1), 1).setNumberFormat('dd.MM.yyyy HH:mm');
  p.getRange(APP.R0, 12, Math.max(p.getMaxRows() - 2, 1), 1).setNumberFormat('dd.MM.yyyy HH:mm');
  p.getRange(APP.R0, 14, Math.max(p.getMaxRows() - 2, 1), 1).setNumberFormat('dd.MM.yyyy HH:mm');
  p.getRange(APP.R0, 6, Math.max(p.getMaxRows() - 2, 1), 1).setNumberFormat('#,##0.00 "€"');
}

function appEinladungTab_(o) {
  return o.getSheetByName(APP_TAB_EINLADUNG) || appBlatt_(o, APP_TAB_EINLADUNG, 'QR-Einladungen und Probetrainings (aus der App)',
    APP_KOPF_EINLADUNG, [200, 120, 120, 200, 160, 180, 200, 120, 100, 160, 120, 110, 100, 120, 100]);
}

function appPraeTab_(o) {
  return o.getSheetByName(APP_TAB_PRAE) || appBlatt_(o, APP_TAB_PRAE, 'PRAE aus der App: Formular-PDF, Freigabe, Kassier',
    APP_KOPF_PRAE, [180, 200, 60, 60, 110, 90, 200, 120, 160, 120, 220, 120, 200, 120]);
}

/** Täglich (Trigger von AppTriggerEinrichten): Probetrainings prüfen, Entwürfe anlegen, erinnern. */
function AppTaeglich() {
  var r = appProbetrainingsPruefen_();
  try { r.spieltAbgleich = appSpieltAbgleich_(false).geaendert; } catch (x) { console.error('Spielt-Abgleich: ' + (x && x.message || x)); }   // 0.9.42
  try { r.ferienStunden = appFerienMarken_(false).tage; } catch (x) { console.error('Ferien in den Trainerdateien: ' + (x && x.message || x)); }   // 0.9.59
  try { r.saisonArchiv = appSaisonArchiv_(); } catch (x) { console.error('Saison-Archiv: ' + (x && x.message || x)); }   // 0.9.131
  try { appSaisonAusloeser_(); } catch (x) { console.error('Saison-Auslöser: ' + (x && x.message || x)); }   // 0.9.131
  try { r.praeErinnert = appPraeErinnern_(); } catch (x) { console.error('PRAE-Erinnerung: ' + (x && x.message || x)); }   // 0.9.47
  try { r.geloescht = appAlteDatenLoeschen_(false).gesamt; } catch (x) { console.error('Alte Daten löschen: ' + (x && x.message || x)); }   // 0.9.141
  Logger.log(JSON.stringify(r));
  return r;
}

// ───────────── 0.9.42: „Spielt in“ der App-Zugänge an die Memberlist angleichen ─────────────
// Basti ändert Kader/Teams direkt in der Memberlist. Die App merkt sich je Zugang, wo jemand spielt (App-Benutzer Spalte I);
// bisher wurde das nur bei Änderungen über die App nachgezogen. Regel: Kader aus der Memberlist (aller verknüpften
// Mitglieds-IDs, Geschwister vereinigt) kommen dazu; Memberlist-Kader, die keines der Mitglieder mehr hat, fallen weg.
// Selbst gewählte Einträge, die in der Memberlist gar nicht als Kader vorkommen (z. B. Trainingsnamen), bleiben.

/** Nur anzeigen, was sich ändern würde (Ausführungsprotokoll). */
function AppSpieltVorschau() { var r = appSpieltAbgleich_(true); Logger.log(JSON.stringify(r, null, 1)); return r; }
/** Jetzt angleichen (läuft ab 0.9.42 auch täglich um 7 Uhr in AppTaeglich mit). */
function AppSpieltAbgleichen() { var r = appSpieltAbgleich_(false); Logger.log(JSON.stringify(r, null, 1)); return r; }

function appSpieltAbgleich_(vorschau) {
  var o = SpreadsheetApp.openById(APP.OBMANN_ID);
  var ml = appMitgliederAlle_(o).liste, proId = {}, mlKader = {};
  ml.forEach(function (x) {
    x.kader = x.kader.filter(function (k) { return !APP_KEIN_KADER_RE.test(k); });   // 0.9.44: Platzhalter ist kein Kader
    x.kader.forEach(function (k) { mlKader[k] = true; }); if (x.id) proId[x.id] = x;
  });
  var out = { vorschau: !!vorschau, geaendert: 0, aenderungen: [] }, zugaenge = [];
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var s = appTab_(APP.TAB_BENUTZER);
    appAlleBenutzer_().forEach(function (u) {
      var ids = appListe_(u.mitgliedsId).filter(function (id) { return proId[id]; });
      if (!ids.length) return;   // ohne Memberlist-Verknüpfung nichts anfassen
      var soll = [];
      ids.forEach(function (id) { proId[id].kader.forEach(function (k) { if (soll.indexOf(k) < 0) soll.push(k); }); });
      // 0.9.44 (Basti 19.12.): bei Zugängen mit weiterer Rolle (Trainer, Obmann, Vorstand, Kassier …) nur ergänzen, nichts
      // entfernen – dort sind zusätzliche Kader selbst gewählt (z. B. Basti spielt Mixed, steht in der Memberlist nur bei Hobby Kraiwiesn).
      var nurErgaenzen = u.rollen.some(function (r) { return r !== 'spieler'; });
      var neu = u.spielt.filter(function (k) { return nurErgaenzen || !mlKader[k] || soll.indexOf(k) >= 0; });
      soll.forEach(function (k) { if (neu.indexOf(k) < 0) neu.push(k); });
      if (neu.join('|') === u.spielt.join('|')) return;
      out.geaendert++;
      out.aenderungen.push(u.name + ': ' + (u.spielt.join(', ') || '–') + ' → ' + (neu.join(', ') || '–'));
      if (!vorschau) s.getRange(u.zeile, 9).setValue(neu.join(', '));
      var dazu = neu.filter(function (k) { return u.spielt.indexOf(k) < 0; });   // 0.9.47: im Sheet geänderte Kader melden
      if (dazu.length) ids.forEach(function (id) {
        var x = proId[id], ks = x.kader.filter(function (k) { return dazu.indexOf(k) >= 0; });
        if (ks.length && x.status === 'Aktiv') zugaenge.push({ id: id, vorname: x.vorname, kader: ks });
      });
    });
    if (!vorschau && out.geaendert) {
      var c = CacheService.getScriptCache(), g = Date.now() + '-spielt';
      SpreadsheetApp.flush(); ['gen', 'bgen', 'pfgen'].forEach(function (k) { c.put(k, g, 21600); });
      APP_MEMO = {};
    }
  } finally {
    lock.releaseLock();
  }
  if (!vorschau && zugaenge.length) appKaderZugang_(o, zugaenge);
  return out;
}

/** Einmalig im Vereinskonto ausführen: AppTaeglich (7 Uhr), ab 0.9.14 AppViertelstunde (Mindestteilnehmer), ab 0.9.37 AppAufwaermen. */
function AppTriggerEinrichten() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (['AppTaeglich', 'AppViertelstunde', 'AppAufwaermen'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('AppTaeglich').timeBased().everyDays(1).atHour(7).inTimezone('Europe/Vienna').create();
  ScriptApp.newTrigger('AppViertelstunde').timeBased().everyMinutes(15).create();
  ScriptApp.newTrigger('AppAufwaermen').timeBased().everyMinutes(10).create();   // 0.9.37 (App.gs)
  return 'Trigger eingerichtet: AppTaeglich (täglich 7 Uhr), AppViertelstunde (alle 15 Minuten), AppAufwaermen (alle 10 Minuten).';
}


// ───────────────────────────── Push-Hilfe ─────────────────────────────

/** Push an Personen (E-Mails); Fehler stören die eigentliche Aktion nie. */
function appPushAn_(emails, n) {
  try {
    if (typeof pushKonto_ !== 'function' || !pushKonto_()) return;
    var liste = (emails || []).map(appEmail_).filter(String).filter(function (e, i, a) { return a.indexOf(e) === i; });
    if (liste.length) pushAnPersonen_(liste, n);
  } catch (err) {
    console.error('Push: ' + (err && err.stack || err));
  }
}

/** Alle aktiven App-Benutzer (für Empfänger-Suche). */
function appAlleBenutzer_(frisch) {
  return (frisch ? appBenutzerZeilenLesen_() : appBenutzerZeilen_()).map(function (z, i) {
    return { aktiv: z[0] === true, name: String(z[1] || '').trim(), email: appEmail_(z[2]),
      rollen: appListe_(z[3]).map(function (r) { return r.toLowerCase(); }), trainerDatei: String(z[4] || '').trim(),
      kader: appListe_(z[5]), spielt: appListe_(z[8]), mitgliedsId: String(z[9] || '').trim(), sichtbar: String(z[10] || '').trim(), zeile: APP.R0 + i };
  });
}

/**
 * 0.9.82 (Basti 24.12.): Wen betrifft ein Training? Gemeinsame Suche für alle Nachrichten zu Trainings (Hallensperren, Absagen).
 * Mitglieder stehen in Spalte „Spielt in“ (I), nicht in „Kader“ (F, gewählte Kader der Trainer:innen). Liest die Listen nur einmal:
 *   var suche = appBetroffene_(o); suche.termin(w, einsatz) → { spieler: [E-Mails], trainer: [E-Mails] }, ohne Überschneidung.
 * w = Zeile aus dem Tab Termine, einsatz = Eintrag aus appEinsaetze_ (optional: Vertretung, 2. Trainer:in, Assistenz).
 */
function appBetroffene_(o) {
  var alle = appAlleBenutzer_().filter(function (u) { return u.aktiv && u.email; }), jeId = {};
  // Eltern-Zugang mit mehreren Kindern: Kader jedes Kindes aus der Memberlist
  if (alle.some(function (u) { return appListe_(u.mitgliedsId).length > 1; })) appMitgliederAlle_(o).liste.forEach(function (m) { if (m.status !== 'Inaktiv') jeId[m.id] = m.kader; });
  var spielt = function (u, ks) {
    var ids = appListe_(u.mitgliedsId), meine = ids.length > 1 ? ids.reduce(function (l, id) { return l.concat(jeId[id] || []); }, u.spielt) : u.spielt;
    return ks.some(function (k) { return meine.indexOf(k) >= 0; });
  };
  return { alle: alle, spielt: spielt, termin: function (w, einsatz) {
    var e = einsatz || {}, kader = appListe_(w[6]), gruppen = appTerminGruppen_({ training: w[5], kader: w[6], nurKader: appNurKader_(w[5], w[2], appZeitText_(w[3]), w[14]) }), r = { spieler: [], trainer: [] };
    var namen = [w[9], e.gefuehrtVon, e.zweit].concat(appListe_(w[10]), e.assistenz || []).filter(String).map(appNorm_);
    alle.forEach(function (u) {
      if (namen.indexOf(appNorm_(u.name)) >= 0 || (u.rollen.indexOf('trainer') >= 0 && u.kader.some(function (k) { return kader.indexOf(k) >= 0; }))) r.trainer.push(u.email);
      else if (!(u.rollen.length === 1 && u.rollen[0] === 'fan') && spielt(u, gruppen)) r.spieler.push(u.email);
    });
    return r;
  } };
}

function appObmannMails_() {
  return appAlleBenutzer_().filter(function (u) { return u.aktiv && u.rollen.indexOf('obmann') >= 0; }).map(function (u) { return u.email; });
}

// ── 0.9.119 (Basti 27.12.): Bestätigungen gehen an den zuständigen Obmann ──
// Philipp (Obmann) betreut Nachwuchs und Damen, Basti (Vize) Mixed und Hobby. Sehen und bestätigen dürfen weiterhin beide alles.
// Der Bereich eines Kaders kommt aus appKaderBereich_, dieselbe Aufteilung wie im Reiter Mitglieder.
// Geändert wird das in der App: Menü › Benachrichtigungen. Skripteigenschaft ZUSTAENDIG = { bereich: [E-Mails] }.
var APP_ZUST_BEREICHE = { nachwuchs: 'Nachwuchs', erwachsen: 'Damen', mixed: 'Mixed, Hobby' };

/** Bereich eines Kaders: 'nachwuchs' | 'erwachsen' (Damen) | 'herren' | 'mixed' (samt Hobby Kraiwiesen) | 'weitere'.
 *  Muss gleich bleiben wie mgBereichVon in mitglieder.js, tests/backend-zustaendig prüft das. */
function appKaderBereich_(kader) {
  var k = String(kader || '').trim(), u = /^U\s?(\d{1,2})(?!\d)/i.exec(k);
  if (/mixed|kraiwies/i.test(k)) return 'mixed';
  if (/herren|\bLL\s?H\b|\dLLH\b/i.test(k)) return 'herren';
  if (u) return Number(u[1]) <= 18 ? 'nachwuchs' : 'erwachsen';
  if (/mini|kleinfeld|^KF\b|anfänger|hobby\s?kids|\bLK$/i.test(k)) return 'nachwuchs';   // 0.9.138: „3LLD LK“ gehört zum Leistungskader
  if (/damen|LLD\b|\dDLL\b/i.test(k)) return 'erwachsen';
  return 'weitere';
}

/** → { obleute: [{ email, name }], je: { nachwuchs: [E-Mails], erwachsen: […], mixed: […] } }. Ein Bereich ohne aktive Person geht an alle. */
function appZustaendig_() {
  var o = appAlleBenutzer_().filter(function (u) { return u.aktiv && u.email && u.rollen.indexOf('obmann') >= 0; });
  var mails = function (l) { return l.map(function (u) { return u.email; }); }, alle = mails(o), wahl = appJsonProp_('ZUSTAENDIG'), je = {};
  // Ohne eigene Einstellung: Mixed und Hobby an den Obmann mit der Rolle Admin (Basti), alles andere an die übrigen
  var admin = mails(o.filter(function (u) { return u.rollen.indexOf('admin') >= 0; })), rest = alle.filter(function (e) { return admin.indexOf(e) < 0; });
  Object.keys(APP_ZUST_BEREICHE).forEach(function (k) {
    var l = (Array.isArray(wahl[k]) ? wahl[k] : k === 'mixed' ? admin : rest).filter(function (e) { return alle.indexOf(e) >= 0; });
    je[k] = l.length ? l : alle;
  });
  return { obleute: o.map(function (u) { return { email: u.email, name: u.name }; }), je: je };
}

/** Wer bekommt die Nachricht zu diesen Kadern? Mehrere Bereiche → alle Zuständigen. Ohne (bekannten) Kader → alle Obleute. */
function appObmannFuer_(kader, zust) {
  var z = zust || appZustaendig_(), alle = z.obleute.map(function (u) { return u.email; }), an = [];
  var l = appListe_(Array.isArray(kader) ? kader.join(',') : kader).filter(function (k) { return !APP_KEIN_KADER_RE.test(k); });
  if (!l.length) return alle;
  for (var i = 0; i < l.length; i++) {
    var je = z.je[appKaderBereich_(l[i])];
    if (!je) return alle;
    an = an.concat(je);
  }
  return an.filter(function (e, j) { return an.indexOf(e) === j; });
}

// ── 0.9.123 (Basti 27.12.): Die Ansicht Obmann hat zwei Bereiche: 'damen' (Nachwuchs und Damen, Philipp) und 'mixed' (Mixed und Hobby, Basti) ──
/** Gehört etwas mit diesen Kadern in den Bereich? Ohne (bekannten) Kader in beide. Gleich wie bereichPasst in bereich.js. */
function appBereichPasst_(kader, bereich) {
  var l = appListe_(Array.isArray(kader) ? kader.join(',') : kader).filter(function (k) { return !APP_KEIN_KADER_RE.test(k); });
  return !l.length || l.some(function (k) {
    var b = appKaderBereich_(k);
    return b === 'mixed' ? bereich === 'mixed' : b === 'nachwuchs' || b === 'erwachsen' ? bereich === 'damen' : true;
  });
}

/** Menü › Benachrichtigungen (nur Obleute): Zuständigkeit lesen, mit a.bereich und a.mails ändern. */
function appZustaendigkeit_(b, a) {
  if (!appHatRolle_(b, 'obmann') || b.nurLesen) return appFehler_('ROLLE', 'Nur für den Obmann.');
  var bereich = String(a.bereich || '');
  if (bereich) {
    if (!APP_ZUST_BEREICHE.hasOwnProperty(bereich)) return appFehler_('EINGABE', 'Diesen Bereich gibt es nicht.');
    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      var alle = appZustaendig_().obleute.map(function (u) { return u.email; });
      var neu = (Array.isArray(a.mails) ? a.mails : []).map(appEmail_).filter(function (e, i, l) { return alle.indexOf(e) >= 0 && l.indexOf(e) === i; });
      if (!neu.length) return appFehler_('EINGABE', 'Mindestens eine Person muss zuständig sein.');
      var wahl = appJsonProp_('ZUSTAENDIG');
      wahl[bereich] = neu;
      appJsonPropSetzen_('ZUSTAENDIG', wahl);
    } finally { lock.releaseLock(); }
  }
  var z = appZustaendig_();
  return { ok: true, obleute: z.obleute, bereiche: Object.keys(APP_ZUST_BEREICHE).map(function (k) { return { id: k, name: APP_ZUST_BEREICHE[k], mails: z.je[k] }; }) };
}


// ───────────────────────────── 1. Einladung per QR-Code ─────────────────────────────

function appBekannteKader_(o) {
  var k = {};
  appTabZeilen_(o, 'Termine', 7).forEach(function (z) { if (z[5]) k[z[5]] = true; appListe_(z[6]).forEach(function (x) { k[x] = true; }); });
  return k;
}

function appEinladungErstellen_(b, a) {
  if (!appHatRolle_(b, 'trainer') && !appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Nur Trainer:innen und Obmann können einladen.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID);
  var bekannt = appBekannteKader_(o);
  var kader = (Array.isArray(a.kader) ? a.kader : appListe_(a.kader)).map(String).filter(function (k) { return bekannt[k]; });
  var schnupper = a.art === 'schnupper';
  // 0.9.115 (Basti 27.12.): Trainer:innen laden nur zum Schnuppern ein, die persönliche Einladung ist Sache des Obmanns
  if (!schnupper && (!appHatRolle_(b, 'obmann') || b.nurLesen)) return appFehler_('ROLLE', 'Persönlich lädt nur der Obmann ein. Als Trainer:in nimmst du den Schnupper-QR.');
  if (schnupper && kader.length !== 1) return appFehler_('EINGABE', 'Bitte genau einen Kader wählen.');
  var token = appZufallsToken_(), jetzt = new Date(), ablauf = new Date(jetzt.getTime() + (schnupper ? APP_SCHNUPPER_TAGE : APP_EINLADUNG_TAGE) * 86400000);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var s = appEinladungTab_(o);
    // abgelaufene, nie eingelöste Einladungen aufräumen
    appFamAufraeumen_();
    var w = appZeilenWerte_(o, APP_TAB_EINLADUNG, APP_KOPF_EINLADUNG.length);
    for (var i = w.length - 1; i >= 0; i--) {
      if (!w[i][10] && w[i][2] instanceof Date && w[i][2] < jetzt) s.deleteRow(APP.R0 + i);
    }
    var z = Math.max(s.getLastRow() + 1, APP.R0);
    s.getRange(z, 1, 1, APP_KOPF_EINLADUNG.length).setValues([[appHash_(token), jetzt, ablauf, b.email, b.name, '', '', '', '', kader.join(', '),
      '', schnupper ? APP_PROBE_ST.QR : APP_PROBE_ST.OFFEN, '', '', '']]);
  } finally {
    lock.releaseLock();
  }
  if (schnupper) return { ok: true, art: 'schnupper', link: APP.APP_URL + '#schnupper=' + token, gueltigBis: ablauf.toISOString(), kader: kader,
    text: 'Schnupper-QR für ' + kader[0] + ' erstellt. Er gilt für beliebig viele Kinder, ' + APP_SCHNUPPER_TAGE + ' Tage.' };
  return { ok: true, link: APP.APP_URL + '#einladung=' + token, gueltigBis: ablauf.toISOString(), kader: kader,
    text: 'Einladung erstellt. Der Code gilt einmal und ' + APP_EINLADUNG_TAGE + ' Tage.' };
}

/** Einladung zum Token (offen, nicht abgelaufen) oder null. */
function appEinladungZeile_(o, code, status) {
  code = String(code || '').replace(/[^a-f0-9]/gi, '');
  if (code.length < 32) return null;
  var h = appHash_(code), jetzt = new Date();
  var w = appZeilenWerte_(o, APP_TAB_EINLADUNG, APP_KOPF_EINLADUNG.length);
  for (var i = 0; i < w.length; i++) {
    if (w[i][0] !== h) continue;
    if (w[i][10] || !(w[i][2] instanceof Date) || w[i][2] < jetzt) return null;
    if (String(w[i][11]) !== (status || APP_PROBE_ST.OFFEN)) return null;
    return { zeile: APP.R0 + i, w: w[i] };
  }
  return null;
}

/** 0.9.129: 60 Versuche in 10 Minuten je Code, nicht mehr für alle zusammen. Erraten lässt sich ein Code nicht (über 200 Bit Zufall). */
function appEinladungRate_(code) {
  return appZaehlerFrei_('einl:' + appHash_(String(code || '')).slice(0, 24), 60, 600);
}

function appEinladungPruefen_(a) {
  if (!appEinladungRate_(a.code)) return appFehler_('ZU_OFT', 'Zu viele Versuche. Bitte in ein paar Minuten nochmals.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID);
  var e = appEinladungZeile_(o, a.code);
  if (!e) return appFehler_('EINLADUNG', 'Diese Einladung ist ungültig, schon verwendet oder abgelaufen. Bitte um einen neuen QR-Code.');
  var f = appJsonProp_(appFamKey_(a.code));
  return { ok: true, von: appVorname_(e.w[4]), kader: appListe_(e.w[9]), familie: f.st ? { st: f.st, email: f.mail } : null };
}

// ── 0.9.130 (Basti 28.12.): Persönliche Einladung ──
// Jede E-Mail-Adresse wird mit einem Code bestätigt, bevor der Zugang entsteht. Gehört sie schon jemandem (Zugang oder aktives Mitglied),
// fragt die App nach: eigene Adresse → Code, Elternteil oder Kind → die Person mit dieser Adresse bestätigt per Mail-Link, sonst ist die
// Adresse für diese Einladung 24 Stunden gesperrt. Die normale Anmeldung mit dieser Adresse bleibt davon unberührt.
// Ablage je Einladung in der Skripteigenschaft EINF_<Hash>: { st: wartet | ja | nein, mail, t (Hash des Mail-Links), wer, vor, nach, mobil, geb, n, bis, sperre: { Adress-Hash: bis } }
var APP_FAM_SPERRE_H = 24, APP_FAM_ANFRAGEN = 3, APP_FAM_CODES = 6;
var APP_FAM_WER = { eltern: 'ein Elternteil von dir', kind: 'dein Kind' };

function appFamKey_(code) { return 'EINF_' + appHash_(String(code || '').replace(/[^a-f0-9]/gi, '')).slice(0, 24); }
function appFamMail_(email) { return appHash_(email).slice(0, 16); }
/** Eintrag unter Sperre ändern; f bekommt den frischen Stand. */
function appFamAendern_(key, f) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { var x = appJsonProp_(key), aus = f(x); appJsonPropSetzen_(key, x); return aus; } finally { lock.releaseLock(); }
}
/** Einträge zu abgelaufenen Einladungen löschen. */
function appFamAufraeumen_() {
  var p = PropertiesService.getScriptProperties(), alle = p.getProperties(), jetzt = Date.now();
  Object.keys(alle).forEach(function (k) {
    if (k.indexOf('EINF_') !== 0) return;
    try { if (!(JSON.parse(alle[k]).bis > jetzt)) p.deleteProperty(k); } catch (x) { p.deleteProperty(k); }
  });
}
function appFamSperren_(x, email, bis) {
  x.bis = bis;
  x.sperre = x.sperre || {};
  x.sperre[appFamMail_(email)] = Date.now() + APP_FAM_SPERRE_H * 3600000;
}
function appFamGesperrt_() {
  return appFehler_('GESPERRT', 'Diese E-Mail-Adresse ist für deine Einladung 24 Stunden gesperrt. Mit deiner eigenen Adresse kannst du dich sofort eintragen.');
}

/** Bitte um Bestätigung an die Person, der die Adresse gehört. */
function appFamAnfragen_(key, e, d) {
  var token = key.slice(5) + appZufallsToken_(), bis = e.w[2].getTime();
  var zuOft = appCodesVoll_();
  if (zuOft) return zuOft;
  var fehler = appFamAendern_(key, function (x) {
    if ((x.n || 0) >= APP_FAM_ANFRAGEN) return appFehler_('ZU_OFT', 'Für diese Einladung wurde schon mehrmals angefragt. Bitte melde dich beim Obmann.');
    x.n = (x.n || 0) + 1; x.st = 'wartet'; x.t = appHash_(token); x.mail = d.email; x.wer = d.wer; x.vor = d.vor; x.nach = d.nach; x.mobil = d.mobil; x.geb = d.geb; x.bis = bis;
    return null;
  });
  if (fehler) return fehler;
  appZaehlerFrei_('rate:gesamt', APP.CODES_GESAMT_STUNDE, 3600);
  var link = APP.APP_URL + '#familie=' + token, wer = d.vor + ' ' + d.nach, frist = Utilities.formatDate(e.w[2], 'Europe/Vienna', 'dd.MM.yyyy');
  MailApp.sendEmail({ to: d.email, name: APP.ABSENDER, subject: 'Bitte bestätigen: Zugang für ' + wer,
    body: 'Hallo,\n\n' + wer + ' möchte sich in der USCE Vereinsapp anmelden, hat dabei deine E-Mail-Adresse angegeben und sagt, ' + APP_FAM_WER[d.wer] + ' zu sein.\n\n'
      + 'Stimmt das? Hier bestätigst du es oder lehnst ab:\n' + link + '\n\n'
      + 'Der Link gilt bis ' + frist + '. Ohne deine Bestätigung passiert nichts. Deinen eigenen Zugang sieht die Person auch danach nicht.\n\nUSC Eugendorf Volleyball' });
  appPushAn_([d.email], { titel: 'Bitte bestätigen: ' + wer, text: 'Schau in deine E-Mails, dort bestätigst du den Zugang.', url: './#start', tag: 'familie' });
  return { ok: true, familie: { st: 'wartet', email: d.email } };
}

/** Anfrage zum Link aus der Mail: { key, x } oder null. */
function appFamZumLink_(link) {
  link = String(link || '');
  if (!/^[a-f0-9]{56,120}$/.test(link)) return null;
  var key = 'EINF_' + link.slice(0, 24), x = appJsonProp_(key);
  return x.t && x.t === appHash_(link) && x.bis > Date.now() ? { key: key, x: x } : null;
}
function appFamiliePruefen_(link) {
  var f = appFamZumLink_(link);
  if (!f) return appFehler_('LINK', 'Dieser Link ist ungültig, abgelaufen oder schon erledigt.');
  return { ok: true, name: f.x.vor + ' ' + f.x.nach, wer: f.x.wer, st: f.x.st };
}
function appFamilieAntwort_(link, ja) {
  var f = appFamZumLink_(link), alt = appFehler_('LINK', 'Dieser Link ist ungültig, abgelaufen oder schon erledigt.');
  if (!f) return alt;
  return appFamAendern_(f.key, function (x) {
    if (x.t !== appHash_(String(link)) || x.st !== 'wartet') return alt;
    x.st = ja ? 'ja' : 'nein';
    if (!ja) { appFamSperren_(x, x.mail, x.bis); delete x.t; }
    return { ok: true, text: ja ? 'Danke, bestätigt. ' + x.vor + ' kommt jetzt in die App.' : 'Abgelehnt. Mit dieser Einladung entsteht kein Zugang über deine Adresse.' };
  });
}

/**
 * Einladung einlösen. Schritte (die App ruft je Schritt nochmals auf):
 *  1. Angaben ohne mailCode → Code an die Adresse (CODE_NOETIG) oder VERGEBEN, wenn sie schon jemandem gehört
 *  2. a.familie: eigene | eltern | kind | nein beantwortet die Rückfrage zu VERGEBEN
 *  3. a.mailCode → Zugang; a.fertig → Zugang nach der Bestätigung durch die Familie
 */
function appEinladungEinloesen_(a) {
  if (!appEinladungRate_(a.code)) return appFehler_('ZU_OFT', 'Zu viele Versuche. Bitte in ein paar Minuten nochmals.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), key = appFamKey_(a.code);
  if (a.fertig === true) return appEinladungFertig_(o, a, key);
  var vor = appText_(a.vorname, 40), nach = appText_(a.nachname, 40);
  var email = appEmail_(a.email), mobil = appTelefon_(a.mobil);
  var geb = String(a.geburtsdatum || '').trim() ? appDeDatum_(a.geburtsdatum) : null;
  if (!vor || !nach) return appFehler_('EINGABE', 'Bitte Vor- und Nachnamen eingeben.');
  if (!email || /\.invalid$/.test(email)) return appFehler_('EINGABE', 'Bitte eine gültige E-Mail-Adresse eingeben.');
  if (String(a.mobil || '').trim() && !mobil) return appFehler_('EINGABE', 'Die Telefonnummer sieht ungültig aus.');
  if (String(a.geburtsdatum || '').trim() && !geb) return appFehler_('EINGABE', 'Geburtsdatum bitte als TT.MM.JJJJ.');
  var e = appEinladungZeile_(o, a.code);
  if (!e) return appFehler_('EINLADUNG', 'Diese Einladung ist ungültig, schon verwendet oder abgelaufen. Bitte um einen neuen QR-Code.');
  if (((appJsonProp_(key).sperre || {})[appFamMail_(email)] || 0) > Date.now()) return appFamGesperrt_();

  var zugang = appAlleBenutzer_().some(function (u) { return u.email === email; }), mitglied = appEinladungMitglied_(o, email), wahl = String(a.familie || '');
  if (zugang || mitglied) {
    if (wahl === 'nein') { appFamAendern_(key, function (x) { appFamSperren_(x, email, e.w[2].getTime()); }); return appFamGesperrt_(); }
    if (APP_FAM_WER[wahl]) return appFamAnfragen_(key, e, { email: email, wer: wahl, vor: vor, nach: nach, mobil: mobil, geb: geb ? Utilities.formatDate(geb, 'Europe/Vienna', 'dd.MM.yyyy') : '' });
    if (wahl !== 'eigene') return appFehler_('VERGEBEN', 'Diese E-Mail-Adresse ist bereits vergeben.');
    if (zugang) return appFehler_('VORHANDEN', 'Mit dieser E-Mail-Adresse gibt es schon einen Zugang. Bitte normal mit E-Mail-Code anmelden.');
  }
  var ck = 'ecode:' + key + ':' + appHash_(email), mc = String(a.mailCode || '').replace(/\D/g, '');
  if (!mc) {
    var zuOft = appCodesVoll_();   // je Einladung begrenzt, nicht je Adresse: sonst könnte eine Einladung die normale Anmeldung der Person ausbremsen
    if (zuOft) return zuOft;
    if (!appZaehlerFrei_('ecodes:' + key, APP_FAM_CODES, 21600)) return appFehler_('ZU_OFT', 'Zu viele Codes für diese Einladung. Bitte in ein paar Stunden nochmals versuchen.');
    appCodeSenden_(email, vor, ck);
    return appFehler_('CODE_NOETIG', 'Wir haben einen Code an ' + email + ' geschickt. Er gilt ' + APP.CODE_MINUTEN + ' Minuten. Schau auch im Spam-Ordner nach.');
  }
  var falsch = appCodeFalsch_(email, mc, ck);
  if (falsch) return falsch;
  return appEinladungZugang_(o, a, key, { email: email, vor: vor, nach: nach, mobil: mobil, geb: geb });
}

/** Aktives Mitglied mit dieser E-Mail-Adresse oder null. */
function appEinladungMitglied_(o, email) {
  return appMitgliederAlle_(o).liste.filter(function (x) { return x.status === 'Aktiv' && appEmail_(x.email) === email; })[0] || null;
}

/**
 * Nach der Bestätigung durch Elternteil oder Kind: eigener Zugang ohne E-Mail. Steht die Person mit genau diesem Namen unter der
 * bestätigten Adresse in der Mitgliederliste, bekommt sie den Zugang dieses Mitglieds (wie beim QR-Zugang), sonst einen Gast-Zugang.
 */
function appEinladungFertig_(o, a, key) {
  var x = appJsonProp_(key);
  if (x.st !== 'ja' || !(x.bis > Date.now())) return appFehler_('WARTET', 'Die Bestätigung fehlt noch.');
  var name = appNorm_(x.nach + ' ' + x.vor);
  var m = appMitgliederAlle_(o).liste.filter(function (y) { return y.id && y.status === 'Aktiv' && appEmail_(y.email) === x.mail && appNorm_(y.nachname + ' ' + y.vorname) === name; })[0] || null;
  return appEinladungZugang_(o, a, key, { email: m ? m.id.toLowerCase() + '@' + APP_KIND_DOMAIN : '', vor: x.vor, nach: x.nach, mobil: x.mobil, geb: x.geb ? appDeDatum_(x.geb) : null, mitglied: m, familie: x.mail });
}

/** Zugang anlegen, Einladung verbrauchen, anmelden. d.email leer = Gast-Zugang. */
function appEinladungZugang_(o, a, key, d) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  var e, kader, mitglied, email = d.email, name = d.nach + ' ' + d.vor, gast = !email;
  try {
    e = appEinladungZeile_(o, a.code);
    if (!e) return appFehler_('EINLADUNG', 'Diese Einladung ist ungültig, schon verwendet oder abgelaufen. Bitte um einen neuen QR-Code.');
    if (gast) email = appGastNeu_();
    var vorhanden = appAlleBenutzer_().filter(function (u) { return u.email === email; })[0];
    if (vorhanden && !d.familie) return appFehler_('VORHANDEN', 'Mit dieser E-Mail-Adresse gibt es schon einen Zugang. Bitte normal mit E-Mail-Code anmelden.');
    if (vorhanden && !appBenutzer_(email)) return appFehler_('ROLLE', 'Dieser Zugang ist gesperrt. Bitte beim Obmann melden.');
    kader = appListe_(e.w[9]);
    // schon Mitglied? (gleiche, mit Code bestätigte E-Mail in der Mitgliederliste) → verknüpfen
    mitglied = d.familie ? d.mitglied : appEinladungMitglied_(o, email);
    if (mitglied && (d.familie || !kader.length)) kader = mitglied.kader;
    if (!vorhanden) {
      var s = appTab_(APP.TAB_BENUTZER);
      var z = Math.max(s.getLastRow() + 1, APP.R0);
      appKopfSpalte_(s, 12, APP_KOPF_BENUTZER[11]);
      appKopfSpalte_(s, 11, APP_KOPF_BENUTZER[10]);
      appKopfSpalte_(s, 10, APP_KOPF_BENUTZER[9]);
      s.getRange(z, 1, 1, APP_KOPF_BENUTZER.length).setValues([[true, name, email, gast ? 'Gast' : 'Spieler', '', '',
        (mitglied ? 'Mitglied' : 'Probetraining') + ' · eingeladen von ' + e.w[4] + ' am ' + Utilities.formatDate(new Date(), 'Europe/Vienna', 'dd.MM.yyyy')
          + (d.familie ? ' · bestätigt von ' + d.familie : ''),
        false, kader.join(', '), mitglied ? mitglied.id : '', APP_SICHTBAR_VORSTAND, '']]);
      s.getRange(z, 1).insertCheckboxes();
      s.getRange(z, 8).insertCheckboxes();
    }
    appEinladungTab_(o).getRange(e.zeile, 6, 1, 7).setValues([[name, email, d.mobil ? "'" + d.mobil : '', d.geb || '', kader.join(', '), new Date(),
      mitglied ? APP_PROBE_ST.MITGLIED : APP_PROBE_ST.PROBE]]);
    PropertiesService.getScriptProperties().deleteProperty(key);
    appZaehlerNeu_(['gen', 'bgen']);
  } finally {
    lock.releaseLock();
  }
  var sz = appSitzungAnlegen_(email, a.geraet);
  var b = appBenutzer_(email);
  appPushAn_([e.w[3]], {
    titel: 'Neu in der App: ' + d.vor + ' ' + d.nach,
    text: mitglied ? 'Bereits Mitglied (' + mitglied.kader.join(', ') + ').' : kader.length ? 'Probetraining in ' + kader.join(', ') + '.' : 'Bitte einen Kader zuordnen.',
    url: './#kader', tag: 'einladung-' + email
  });
  appNeuAnmeldung_(d.vor + ' ' + d.nach, mitglied ? 'Mitglied, neu in der App (' + mitglied.kader.join(', ') + ')' : 'Probetraining' + (kader.length ? ' in ' + kader.join(', ') : ' – noch ohne Kader') + ' · eingeladen von ' + e.w[4], [e.w[3]], mitglied ? mitglied.kader : kader);
  return { ok: true, token: sz.token, ablauf: sz.ablauf.toISOString(), benutzer: appProfil_(b),
    text: 'Willkommen, ' + d.vor + '!' + (kader.length ? '' : ' Deine Trainerin / dein Trainer ordnet dich gleich einer Gruppe zu.') };
}


// ───────────────────────────── 1b. Schnupperer (Gast per Kader-QR) ─────────────────────────────

function appSchnupperPruefen_(a) {
  if (!appEinladungRate_(a.code)) return appFehler_('ZU_OFT', 'Zu viele Versuche. Bitte in ein paar Minuten nochmals.');
  var e = appEinladungZeile_(SpreadsheetApp.openById(APP.OBMANN_ID), a.code, APP_PROBE_ST.QR);
  if (!e) return appFehler_('EINLADUNG', 'Dieser QR-Code ist ungültig oder abgelaufen. Bitte um einen neuen.');
  return { ok: true, von: appVorname_(e.w[4]), kader: appListe_(e.w[9]), anzahl: APP_PROBE_ANZAHL };
}

/** Nächste freie Gast-ID (G0001 …) aus den Adressen im Tab App-Benutzer. */
function appGastNeu_() {
  var max = 0;
  appAlleBenutzer_().forEach(function (u) { var m = /^g(\d+)@/.exec(u.email); if (m && appIstGast_(u.email)) max = Math.max(max, Number(m[1])); });
  return 'g' + ('000' + (max + 1)).slice(-4) + '@' + APP_GAST_DOMAIN;
}

function appSchnupperEinloesen_(a) {
  if (!appEinladungRate_(a.code)) return appFehler_('ZU_OFT', 'Zu viele Versuche. Bitte in ein paar Minuten nochmals.');
  var vor = appText_(a.vorname, 40), nach = appText_(a.nachname, 40);
  if (!vor || !nach) return appFehler_('EINGABE', 'Bitte Vor- und Nachnamen eingeben.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID);
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  var e, kader, email, name = nach + ' ' + vor, jetzt = new Date();
  try {
    e = appEinladungZeile_(o, a.code, APP_PROBE_ST.QR);
    if (!e) return appFehler_('EINLADUNG', 'Dieser QR-Code ist ungültig oder abgelaufen. Bitte um einen neuen.');
    kader = appListe_(e.w[9]);
    email = appGastNeu_();
    var s = appTab_(APP.TAB_BENUTZER);
    var z = Math.max(s.getLastRow() + 1, APP.R0);
    s.getRange(z, 1, 1, APP_KOPF_BENUTZER.length).setValues([[true, name, email, 'Gast', '', '',
      'Schnupperer ' + appGastId_(email) + ' · QR von ' + e.w[4] + ' am ' + Utilities.formatDate(jetzt, 'Europe/Vienna', 'dd.MM.yyyy'),
      false, kader.join(', '), '', APP_SICHTBAR_VORSTAND, '']]);
    s.getRange(z, 1).insertCheckboxes();
    s.getRange(z, 8).insertCheckboxes();
    var t = appEinladungTab_(o), zt = Math.max(t.getLastRow() + 1, APP.R0);
    t.getRange(zt, 1, 1, APP_KOPF_EINLADUNG.length).setValues([['', jetzt, e.w[2], e.w[3], e.w[4], name, email, '', '', kader.join(', '),
      jetzt, APP_PROBE_ST.PROBE, 0, '', '']]);
  } finally {
    lock.releaseLock();
  }
  var sz = appSitzungAnlegen_(email, a.geraet);
  var b = appBenutzer_(email);
  appPushAn_([e.w[3]], { titel: 'Schnupperer: ' + vor + ' ' + nach, text: kader.join(', ') + ' · ' + appGastId_(email), url: './#kader', tag: 'schnupper-' + email });
  appNeuAnmeldung_(vor + ' ' + nach, 'Schnuppert in ' + kader.join(', ') + ' · QR von ' + e.w[4], [e.w[3]], kader);
  return { ok: true, token: sz.token, ablauf: sz.ablauf.toISOString(), benutzer: appProfil_(b),
    text: 'Willkommen, ' + vor + '! Sag bei den nächsten Trainings zu oder ab.' };
}

/** Gast-Startseite: Stand der Schnuppertrainings und die nächsten 4 Trainings des Kaders (mit Zu-/Absage). */
function appGast_(b) {
  if (!appHatRolle_(b, 'gast')) return appFehler_('ROLLE', 'Nur für Schnupperer.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID);
  var besucht = appProbeZaehlen_(o)[b.email] || 0;
  var als = JSON.parse(JSON.stringify(b));
  als.rollen = ['spieler'];
  var r = appTermine_(als, { spieler: true, tage: 70 });
  var termine = (r.termine || []).filter(function (t) { return t.meins && t.status !== 'angefragt' && t.typ !== 'turnier' && !/^V\|/.test(String(t.id)); }).slice(0, APP_PROBE_ANZAHL);
  var stand = appAnmeldungStand_(o, b.email);   // 0.9.115: { status: offen | abgelehnt }
  var offenAntwort = termine.filter(function (t) { return t.kannZusagen && !t.meineAntwort; }).length;
  return { ok: true, gastId: appGastId_(b.email), kader: b.spielt, besucht: besucht, anzahl: APP_PROBE_ANZAHL,
    anmeldung: besucht >= APP_PROBE_ANZAHL, frage: appErwachsenenKader_(b.spielt), anfrage: stand, termine: termine, offenAntwort: offenAntwort, stand: new Date().toISOString() };
}

/**
 * Nach der Anmeldung: Gast-Zugang auf die echte E-Mail umstellen (Sitzungen, Zusagen, Einladung).
 * Gibt es die E-Mail schon (Geschwister/Eltern mit Zugang): Mitglieds-ID dort anhängen, Gast-Zugang beenden.
 * Die Sitzung geht dann NICHT auf das bestehende Konto über (sonst könnte man fremde Konten per Adresse übernehmen) –
 * die Person meldet sich mit dem E-Mail-Code an, der an diese Adresse geht. → Rückgabe null
 */
function appGastUmstellen_(o, b, mail, id, kader, einl) {
  var s = appTab_(APP.TAB_BENUTZER);
  var vorhanden = appAlleBenutzer_().filter(function (u) { return u.email === mail; })[0];
  if (vorhanden) {
    var ids = appListe_(s.getRange(vorhanden.zeile, 10).getValue());
    if (ids.indexOf(id) < 0) ids.push(id);
    s.getRange(vorhanden.zeile, 10).setValue(ids.join(', '));
    var sp = appListe_(s.getRange(vorhanden.zeile, 9).getValue());
    kader.forEach(function (k) { if (sp.indexOf(k) < 0) sp.push(k); });
    s.getRange(vorhanden.zeile, 9).setValue(sp.join(', '));
    var rl = appListe_(s.getRange(vorhanden.zeile, 4).getValue());
    if (!rl.some(function (r) { return /^spieler$/i.test(r); })) { rl.push('Spieler'); s.getRange(vorhanden.zeile, 4).setValue(rl.join(', ')); }
    s.getRange(b.zeile, 1).setValue(false);
    s.getRange(b.zeile, 7).setValue(String(s.getRange(b.zeile, 7).getValue()) + ' · angemeldet als ' + id + ', Zugang ' + mail);
    // Gast-Sitzungen beenden
    var sz = appTab_(APP.TAB_SITZUNGEN);
    for (var i = sz.getLastRow(); i >= APP.R0; i--) { if (appEmail_(sz.getRange(i, 2).getValue()) === b.email) sz.deleteRow(i); }
  } else {
    s.getRange(b.zeile, 3, 1, 2).setValues([[mail, 'Spieler']]);
    s.getRange(b.zeile, 9).setValue(kader.join(', '));   // 0.9.115: leer, bis der Obmann den Kader zuweist
    s.getRange(b.zeile, 10).setValue(id);
    s.getRange(b.zeile, 7).setValue(String(s.getRange(b.zeile, 7).getValue()) + ' · angemeldet als ' + id);
  }
  var tausch = function (blatt, spalte) {
    if (!blatt || blatt.getLastRow() < APP.R0) return;
    var r = blatt.getRange(APP.R0, spalte, blatt.getLastRow() - APP.R0 + 1, 1), w = r.getValues(), neu = false;
    w.forEach(function (z) { if (appEmail_(z[0]) === b.email) { z[0] = mail; neu = true; } });
    if (neu) r.setValues(w);
  };
  if (!vorhanden) tausch(appTab_(APP.TAB_SITZUNGEN), 2);
  tausch(o.getSheetByName(APP_TAB_ZUSAGEN), 5);
  if (einl) appEinladungTab_(o).getRange(einl.zeile, 7, 1, 6).setValues([[mail, einl.mobil, einl.geb || '', (kader.length ? kader : einl.kader).join(', '), einl.eingeloest || new Date(), APP_PROBE_ST.MITGLIED]]);
  appZaehlerNeu_(['gen', 'bgen']);
  return vorhanden ? null : appBenutzer_(mail);
}


// ───────────────────────────── 2. Probetrainings ─────────────────────────────

/** Zusagen zu vergangenen, nicht entfallenen Trainings je E-Mail (nur Trainings, keine Turniere). */
function appProbeZaehlen_(o) {
  var heute = appHeute_(), status = {}, zaehler = {};
  appTabZeilen_(o, 'Termine', 12).forEach(function (z) { status[z[0]] = z[11] || 'geplant'; });
  appZeilenWerte_(o, APP_TAB_ZUSAGEN, APP_KOPF_ZUSAGEN.length).forEach(function (z) {
    var d = z[1] instanceof Date ? new Date(z[1].getFullYear(), z[1].getMonth(), z[1].getDate()) : null;
    if (!d || d >= heute || String(z[5]).trim() !== 'zu') return;
    if ((status[String(z[0]).trim()] || 'geplant') !== 'geplant') return;
    var e = appEmail_(z[4]);
    if (e) zaehler[e] = (zaehler[e] || 0) + 1;
  });
  return zaehler;
}

function appEinladungenLesen_(o) {
  return appZeilenWerte_(o, APP_TAB_EINLADUNG, APP_KOPF_EINLADUNG.length).map(function (z, i) {
    return { zeile: APP.R0 + i, erstellt: z[1], ablauf: z[2], vonMail: appEmail_(z[3]), von: String(z[4] || ''), name: String(z[5] || ''),
      email: appEmail_(z[6]), mobil: String(z[7] || ''), geb: z[8], kader: appListe_(z[9]), eingeloest: z[10], status: String(z[11] || ''),
      entwurf: z[13], erinnert: z[14] };
  });
}

function appProbeListe_(b) {
  var obmann = appHatRolle_(b, 'obmann');
  if (!obmann && !appHatRolle_(b, 'trainer')) return appFehler_('ROLLE', 'Nur für Trainer:innen und Obmann.');
  var o = appDatei_(), jetzt = new Date();
  var zaehler = appProbeZaehlen_(o);
  var liste = appEinladungenLesen_(o).filter(function (x) {
    if (!obmann && x.vonMail !== b.email) return false;
    if (x.status === APP_PROBE_ST.OFFEN || x.status === APP_PROBE_ST.QR) return x.ablauf instanceof Date && x.ablauf >= jetzt;
    return x.status !== APP_PROBE_ST.BEENDET;
  }).map(function (x) {
    var gast = appIstGast_(x.email);
    return { name: x.name, email: gast ? '' : x.email, gastId: appGastId_(x.email), schluessel: x.email, mobil: x.mobil, kader: x.kader, status: x.status, von: x.von, eigene: x.vonMail === b.email,
      erstellt: x.erstellt instanceof Date ? x.erstellt.toISOString() : '',
      eingeloest: x.eingeloest instanceof Date ? x.eingeloest.toISOString() : '', gueltigBis: x.ablauf instanceof Date ? x.ablauf.toISOString() : '',
      probetrainings: x.email ? (zaehler[x.email] || 0) : 0, gast: gast, entwurf: x.entwurf instanceof Date ? x.entwurf.toISOString() : '' };
  }).reverse();
  var kader = Object.keys(appBekannteKader_(o)).sort(function (x, y) { return x.localeCompare(y, 'de', { numeric: true }); });
  return { ok: true, liste: liste, kaderListe: kader, anzahl: APP_PROBE_ANZAHL, stand: new Date().toISOString() };
}

/** Kader zuordnen (einladende Person oder Obmann) → „Spielt in“ der Person und Einladung. */
function appProbeKader_(b, a) {
  var obmann = appHatRolle_(b, 'obmann');
  if (!obmann && !appHatRolle_(b, 'trainer')) return appFehler_('ROLLE', 'Nur für Trainer:innen und Obmann.');
  var email = appEmail_(a.email);
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), bekannt = appBekannteKader_(o);
  var kader = (Array.isArray(a.kader) ? a.kader : []).map(String).filter(function (k) { return bekannt[k]; });
  if (!kader.length) return appFehler_('EINGABE', 'Bitte mindestens einen Kader wählen.');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var e = appEinladungenLesen_(o).filter(function (x) { return x.email === email && x.status !== APP_PROBE_ST.BEENDET; })[0];
    if (!e) return appFehler_('EINGABE', 'Person nicht gefunden. Bitte neu laden.');
    if (!obmann && e.vonMail !== b.email) return appFehler_('ROLLE', 'Das kann nur, wer eingeladen hat, oder der Obmann.');
    var u = appAlleBenutzer_().filter(function (x) { return x.email === email; })[0];
    if (!u) return appFehler_('EINGABE', 'Kein App-Zugang zu dieser Person gefunden.');
    appTab_(APP.TAB_BENUTZER).getRange(u.zeile, 9).setValue(kader.join(', '));
    appEinladungTab_(o).getRange(e.zeile, 10).setValue(kader.join(', '));
  } finally {
    lock.releaseLock();
  }
  appZaehlerNeu_(['gen', 'bgen']);
  appPushAn_([email], { titel: 'Deine Trainingsgruppe', text: 'Du bist jetzt in ' + kader.join(', ') + ' eingetragen. Unter Termine siehst du die Trainings.', url: './#termine', tag: 'kader' });
  return { ok: true, text: 'Kader zugeordnet: ' + kader.join(', ') + '.' };
}

/** Obmann oder Einladende:r beendet ein Probetraining (Zugang wird deaktiviert) oder löscht eine offene Einladung. */
function appProbeBeenden_(b, a) {
  var obmann = appHatRolle_(b, 'obmann');
  if (!obmann && !appHatRolle_(b, 'trainer')) return appFehler_('ROLLE', 'Nur für Trainer:innen und Obmann.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), email = appEmail_(a.email);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var alle = appEinladungenLesen_(o);
    var e = email ? alle.filter(function (x) { return x.email === email && x.status !== APP_PROBE_ST.BEENDET; })[0]
      : alle.filter(function (x) { return (x.status === APP_PROBE_ST.OFFEN || x.status === APP_PROBE_ST.QR) && x.erstellt instanceof Date && x.erstellt.toISOString() === String(a.erstellt || ''); })[0];
    if (!e) return appFehler_('EINGABE', 'Eintrag nicht gefunden. Bitte neu laden.');
    if (!obmann && e.vonMail !== b.email) return appFehler_('ROLLE', 'Das kann nur, wer eingeladen hat, oder der Obmann.');
    if (e.status === APP_PROBE_ST.MITGLIED) return appFehler_('STATUS', 'Diese Person ist schon Mitglied.');
    if (e.status === APP_PROBE_ST.OFFEN || e.status === APP_PROBE_ST.QR) { appEinladungTab_(o).deleteRow(e.zeile); return { ok: true, text: e.status === APP_PROBE_ST.QR ? 'Schnupper-QR gelöscht. Wer schon drin ist, bleibt.' : 'Einladung gelöscht.' }; }
    var anm = appAnmeldungVon_(o, email);   // 0.9.115
    if (anm && anm.status === 'offen') return appFehler_('STATUS', 'Hier wartet eine Anmeldung auf den Obmann. Bitte zuerst dort bestätigen oder ablehnen (Reiter Mitglieder).');
    appEinladungTab_(o).getRange(e.zeile, 12).setValue(APP_PROBE_ST.BEENDET);
    var u = appAlleBenutzer_().filter(function (x) { return x.email === email; })[0];
    if (u && (u.rollen.join(',') === 'spieler' || u.rollen.join(',') === 'gast')) appTab_(APP.TAB_BENUTZER).getRange(u.zeile, 1).setValue(false);
  } finally {
    lock.releaseLock();
  }
  return { ok: true, text: 'Probetraining beendet, der App-Zugang ist deaktiviert.' };
}

/** Täglich: nach dem 4. Probetraining Gmail-Entwurf + Erinnerung; nach 7 Tagen ohne Anmeldung nochmals erinnern. */
function appProbetrainingsPruefen_() {
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), zaehler = appProbeZaehlen_(o), heute = appHeute_();
  var s = appEinladungTab_(o), out = { entwuerfe: 0, erinnerungen: 0 };
  var zust = appZustaendig_(), wartet = {};
  appAnmeldungen_(o).forEach(function (x) { if (x.status === 'offen') wartet[x.zugang] = true; });   // 0.9.115: schon eingereicht, der Obmann ist dran
  appEinladungenLesen_(o).forEach(function (x) {
    if (!x.email) return;
    var n = zaehler[x.email] || 0, obmann = appObmannFuer_(x.kader, zust);
    s.getRange(x.zeile, 13).setValue(n);
    if (appIstGast_(x.email)) {
      // Schnupperer: keine Zahlungsmail (keine E-Mail) – die App zeigt nur noch die Anmeldung
      if (x.status === APP_PROBE_ST.PROBE && n >= APP_PROBE_ANZAHL) {
        s.getRange(x.zeile, 12).setValue(APP_PROBE_ST.ANMELDUNG);
        s.getRange(x.zeile, 14).setValue(heute);
        out.entwuerfe++;
        appPushAn_([x.email], { titel: 'Schön, dass du dabei warst!', text: appErwachsenenKader_(x.kader) ? 'Möchtest du Mitglied werden? Antworte kurz in der App.' : 'Nach ' + n + ' Schnuppertrainings: Bitte jetzt die Anmeldung in der App ausfüllen.', url: './', tag: 'gast-anmeldung' });
        appPushAn_(obmann.concat([x.vonMail]), { titel: 'Schnuppern vorbei: ' + x.name,
          text: n + ' Trainings. Die Anmeldung ist in der App freigeschaltet.', url: './#kader', tag: 'probe-' + x.email });
      } else if (x.status === APP_PROBE_ST.ANMELDUNG && x.entwurf instanceof Date && !(x.erinnert instanceof Date) && !wartet[x.email] && heute - x.entwurf >= 7 * 86400000) {
        s.getRange(x.zeile, 15).setValue(heute);
        out.erinnerungen++;
        appPushAn_(obmann.concat([x.vonMail]), { titel: 'Erinnerung: ' + x.name, text: 'Seit einer Woche fertig geschnuppert, aber noch nicht angemeldet.', url: './#kader', tag: 'probe-' + x.email });
      }
      return;
    }
    if (x.status === APP_PROBE_ST.PROBE && n >= APP_PROBE_ANZAHL && !(x.entwurf instanceof Date)) {
      var beitrag = appBeitragFuer_(o, x.kader);
      appZahlungsEntwurf_(o, x, beitrag);
      s.getRange(x.zeile, 12).setValue(APP_PROBE_ST.ZAHLUNG);
      s.getRange(x.zeile, 14).setValue(heute);
      out.entwuerfe++;
      appPushAn_(obmann.concat([x.vonMail]), { titel: 'Probetrainings vorbei: ' + x.name,
        text: n + ' Trainings. Zahlungsmail liegt als Entwurf im Vereins-Gmail – bitte prüfen und senden.', url: './#kader', tag: 'probe-' + x.email });
    } else if (x.status === APP_PROBE_ST.ZAHLUNG && x.entwurf instanceof Date && !(x.erinnert instanceof Date) && !wartet[x.email] && heute - x.entwurf >= 7 * 86400000) {
      s.getRange(x.zeile, 15).setValue(heute);
      out.erinnerungen++;
      appPushAn_(obmann.concat([x.vonMail]), { titel: 'Erinnerung: ' + x.name,
        text: 'Seit einer Woche Zahlungsmail, aber noch keine Anmeldung in der Mitgliederliste.', url: './#kader', tag: 'probe-' + x.email });
    }
  });
  return out;
}

/** Beiträge aus dem Tab Finanzen (Kopf „Beitrag … Art … Kader“): teuerster Beitrag der Kader + passende Zusätze. */
function appBeitraege_(o) {
  // 0.9.36: je Anfrage nur einmal lesen (das Profil las Finanzen bis zu 3× + je Familienmitglied)
  if (APP_MEMO.hasOwnProperty('_beitraege')) return APP_MEMO._beitraege;
  return (APP_MEMO._beitraege = appVorrat_('bt', function () { return appBeitraegeLesen_(o); }));
}

function appBeitraegeLesen_(o) {
  var f = o.getSheetByName('Finanzen');
  if (!f) return [];
  var w = f.getRange(1, 1, Math.min(f.getLastRow(), 80), Math.min(f.getLastColumn(), 16)).getValues();
  var kz = -1, cB = -1, cA = -1, cK = -1;
  for (var i = 0; i < w.length && kz < 0; i++) {
    var h = w[i].map(function (x) { return String(x).trim(); });
    if (h.indexOf('Beitrag') >= 0 && h.indexOf('Art') >= 0 && h.indexOf('Kader') >= 0) { kz = i; cB = h.indexOf('Beitrag'); cA = h.indexOf('Art'); cK = h.indexOf('Kader'); }
  }
  if (kz < 0) return [];
  var out = [];
  for (var r = kz + 1; r < w.length; r++) {
    var text = String(w[r][cB] || '').trim();
    if (!text) break;
    out.push({ text: text, betrag: Number(w[r][cB + 1]) || 0, art: String(w[r][cA] || '').trim(), kader: appListe_(w[r][cK]) });
  }
  return out;
}

/**
 * Tarifregel (Basti 15.12.): Gehört jemand zu einem Kader mit Semester-Tarif (z. B. 2LLD/3LLD + Mixed), gilt der teuerste
 * Semester-Tarif (Großfeld); nur sonst gilt eine Saisonkarte (nur Mixed → Mixed, Hobby Kraiwiesn → Senior Hobby).
 * Zusatz (Ligabeitrag) kommt für die genannten Kader dazu.
 */
function appTarifWahl_(alle, kader, geschlecht) {
  var sem = null, saison = null, zusatz = [];
  var befreit = appMixedZusatzBefreit_(kader, geschlecht);
  alle.forEach(function (x) {
    if (/trikot|camp/i.test(x.text)) return;   // 0.9.12: Trikot/Camp sind keine Mitgliedsbeiträge
    var treffer = x.kader.filter(function (k) { return kader.indexOf(k) >= 0; });
    if (!treffer.length) return;
    if (/zusatz/i.test(x.art)) {
      // 0.9.32: Mixedliga-Zusatz entfällt für Mädels, die schon in 2LLD/3LLD/U20/U18 spielen (Basti 18.12.)
      if (befreit && treffer.every(function (k) { return /mixed/i.test(k); })) return;
      zusatz.push(x);
    }
    else if (/saison/i.test(x.art)) { if (!saison || x.betrag > saison.betrag) saison = x; }
    else if (!sem || x.betrag > sem.betrag) sem = x;
  });
  return { haupt: sem || saison, zusatz: zusatz };
}

/**
 * 0.9.32 (Basti 18.12.): Wer in 1LLD, 2LLD, 3LLD, U20 oder U18 spielt und zusätzlich Mixed, zahlt den
 * Mixedliga-Zusatz (+20 €) nicht – gilt für Mädels. Reine Mixed-Spieler:innen und männliche Spieler zahlen ihn weiter.
 * Geschlecht kommt aus einer Spalte „Geschlecht“ der Mitgliederliste, falls vorhanden (m/männlich → zahlt);
 * ohne diese Spalte zählt allein der Damen-/Nachwuchskader (Annahme: diese Kader sind Mädchen-/Damenteams).
 */
var APP_MIXED_BEFREIT_RE = /^([12]\s*ll\s*d|3\s*(ll\s*d|d\s*ll)|u\s*20|u\s*18)/i;
function appMixedZusatzBefreit_(kader, geschlecht) {
  if (/^(m|männlich|maennlich|male|herr|bub|junge)\b/i.test(String(geschlecht || '').trim())) return false;
  return (kader || []).some(function (k) { return APP_MIXED_BEFREIT_RE.test(String(k).trim()); });
}

function appBeitragFuer_(o, kader, geschlecht) {
  var w = appTarifWahl_(appBeitraege_(o), kader, geschlecht);
  var posten = (w.haupt ? [w.haupt] : []).concat(w.zusatz);
  return { posten: posten, summe: Math.round(posten.reduce(function (s, x) { return s + x.betrag; }, 0) * 100) / 100 };
}

/** Spalte der Mitgliederliste, in der eine Saisonkarte / ein Zusatz abgehakt wird. */
function appTarifFeld_(text) {
  if (/senior/i.test(text)) return 'saisonSenior';
  if (/junior|kids/i.test(text)) return 'saisonJunior';
  if (/liga/i.test(text)) return 'liga';
  if (/mixed/i.test(text)) return 'saisonMixed';
  return '';
}

/**
 * Beitrag für eine Mitgliedskarte: nur was diese Person betrifft.
 * Semester → zwei Zeilen (Spalten „1. · Sep–Feb“ / „2. · Mär–Aug“), Saisonkarte → eine Zeile (eigene Spalte,
 * fehlt sie: bezahlt wenn ein Semester abgehakt), Zusatz → eigene Zeile (Spalte „Zusatzpaket Ligabeitrag“).
 * Sonderregelung (Checkbox, Trainer:innen laut Finanzen) = beitragsfrei.
 */
function appBeitragKarte_(o, m, tarife) {
  var w = appTarifWahl_(tarife || appBeitraege_(o), m.kader, m.geschlecht), haupt = w.haupt;
  var sonder = m.sonder === true || m.sonder === 'TRUE';
  var zeilen = [], art = '';
  var z = function (text, betrag, feld, bezahlt) { return { text: text, betrag: sonder ? 0 : betrag, standard: betrag, feld: feld, bezahlt: sonder ? null : bezahlt }; };
  if (haupt) {
    if (/saison/i.test(haupt.art)) {
      art = 'saison';
      var f = appTarifFeld_(haupt.text), wert = f ? m[f] : null;
      zeilen.push(z('Ganze Saison', haupt.betrag, wert === null || wert === undefined ? 'sem1' : f, wert === null || wert === undefined ? !!(m.sem1 || m.sem2) : !!wert));
    } else {
      art = 'semester';
      zeilen.push(z('1. Semester (Sep–Feb)', haupt.betrag, 'sem1', !!m.sem1));
      zeilen.push(z('2. Semester (Mär–Aug)', haupt.betrag, 'sem2', !!m.sem2));
    }
  }
  w.zusatz.forEach(function (x) {
    var f = appTarifFeld_(x.text), wert = f ? m[f] : null;
    zeilen.push(z(x.text, x.betrag, wert === null || wert === undefined ? '' : f, wert === null || wert === undefined ? null : !!wert));
  });
  var offen = sonder ? 0 : zeilen.reduce(function (s, r) { return s + (r.bezahlt === true ? 0 : r.betrag); }, 0);
  return { art: art, tarif: haupt ? haupt.text : '', zeilen: zeilen, sonder: sonder, offen: Math.round(offen * 100) / 100 };
}

/** Kontodaten aus dem benannten Bereich MB_Einst (Schlüssel | Wert). */
function appKonto_(o) {
  var r = o.getRangeByName('MB_Einst'), k = {};
  if (r) r.getDisplayValues().forEach(function (z) { if (String(z[0]).trim()) k[String(z[0]).trim()] = String(z[1] || '').trim(); });
  return { inhaber: k['Kontoinhaber'] || 'USC Eugendorf, Sektion Volleyball', iban: k['IBAN'] || '', bic: k['BIC'] || '' };
}

/** Gmail-Entwurf im Vereinskonto (nichts wird gesendet). */
function appZahlungsEntwurf_(o, x, beitrag) {
  var vor = appVorname_(x.name), konto = appKonto_(o);
  var zeilen = beitrag.posten.length
    ? beitrag.posten.map(function (p) { return '   • ' + p.text + ': ' + appEuro_(p.betrag); }).concat(beitrag.posten.length > 1 ? ['   Summe: ' + appEuro_(beitrag.summe)] : [])
    : ['   • Beitrag je nach Trainingsgruppe (bitte ergänzen)'];
  var text = ['Hallo ' + vor + ',', '',
    'schön, dass du beim USC Eugendorf Volleyball mittrainierst! Deine ' + APP_PROBE_ANZAHL + ' Probetrainings sind vorbei.',
    'Wenn du weiter dabei sein möchtest, bitten wir dich um zwei Dinge:', '',
    '1. Anmeldung ausfüllen: in der Vereinsapp unter „Mein Profil“ → „Anmeldung ausfüllen“',
    '   ' + APP.APP_URL, '',
    '2. Mitgliedsbeitrag überweisen:'].concat(zeilen, ['',
    '   Empfänger: ' + konto.inhaber, '   IBAN: ' + (konto.iban || '(bitte ergänzen)'),
    '   Verwendungszweck: Mitgliedsbeitrag ' + vor + ' ' + x.name.split(' ')[0] + (x.kader.length ? ' (' + x.kader.join(', ') + ')' : ''), '',
    'Bei Fragen melde dich gerne bei deiner Trainerin / deinem Trainer oder per Antwort auf diese Mail.', '',
    'Liebe Grüße', 'USC Eugendorf Volleyball']).join('\n');
  GmailApp.createDraft(x.email, 'Willkommen beim USC Eugendorf – Anmeldung und Mitgliedsbeitrag', text, { name: APP.ABSENDER });
}


// ───────────────────────────── 3. Mitgliedskarte / Selbsteintrag / Team ─────────────────────────────

/** Eigene Zeile der Mitgliederliste: über Mitglieds-ID, sonst eindeutige E-Mail. */
function appMeinMitglied_(o, b) {
  var alle = appMitgliederAlle_(o);
  var ids = appListe_(b.mitgliedsId);   // Familien: mehrere IDs mit Komma, die erste ist die eigene Karte
  var meine = ids.map(function (id) { return alle.liste.filter(function (x) { return x.id === id; })[0]; }).filter(Boolean);
  var m = meine[0] || null;
  if (!m) {
    var gleich = alle.liste.filter(function (x) { return x.status === 'Aktiv' && appEmail_(x.email) === b.email; });
    if (gleich.length === 1) m = gleich[0];
  }
  return { m: m, get blatt() { return alle.m; }, weitere: meine.slice(1) };
}

// 0.9.36 (Basti 19.12.: „Profil laden dauert sehr lange“): fertiges Profil 10 Minuten je Person (und Kind) im Cache.
// Ungültig, sobald irgendwer etwas ändert, das ein Profil betreffen kann (Zähler 'pfgen', siehe appVerarbeiten_).
// Direkte Änderungen in der Memberlist/Finanzen (im Sheet) zeigt das Profil spätestens nach 10 Minuten.
var APP_PROFIL_SEK = 600;
function appMeinProfil_(b) {
  var key = 'pf:' + appHash_(b.email + '|' + APP_FUER).slice(0, 24) + ':' + (CacheService.getScriptCache().get('pfgen') || '0');
  var c = APP_AKTION === 'aufwaermen' ? null : appCacheLesen_(key);   // 0.9.62: Aufwärmen erneuert
  if (c && c.ok) return c;
  var p = appMeinProfilLesen_(b);
  if (p && p.ok) appCacheSchreiben_(key, p, APP_PROFIL_SEK);
  return p;
}

function appMeinProfilLesen_(b) {
  var o = appDatei_();
  var r = appMeinMitglied_(o, b), m = r.m;
  var e = appEinladungenLesen_(o).filter(function (x) { return x.email === b.email && x.status !== APP_PROBE_ST.BEENDET; })[0] || null;
  var kader = m ? m.kader : b.spielt;
  var p = { ok: true, name: b.name, email: b.email, sichtbar: b.sichtbar, mitglied: !!m, rollen: b.rollen, spielt: b.spielt,
    beitrag: appBeitragFuer_(o, kader, m ? m.geschlecht : ""), konto: m || e ? appKonto_(o) : null };
  var tarife = appBeitraege_(o);
  var meld = m ? appZahlungMeldungen_(o) : {};
  if (m) { p.beitritt = appBeitrittVon_(o, m.id); p.karte = appKarteZahlung_(appBeitragKarte_(o, m, tarife), m.id, meld); p.camp = appCampInfo_(m); p.trikot = appTrikot_(o, tarife); }
  var trWahlen = m ? appTrikotWahlen_(o) : [];
  var trEinst = m ? appTrikotEinst_() : null;
  if (m) p.trikotInfo = appTrikotInfo_(m.id, trWahlen, appTrikotGruppenVon_(trEinst, m.kader), appTrikotMehrere_(trEinst, m.kader));   // 0.9.32
  var ce = appCampEinstellungen_();
  p.campFreigegeben = ce.freigegeben;
  if (ce.freigegeben) p.campDaten = { titel: appCampTitel_(ce), plaetze: ce.plaetze, bis: ce.bis, info: appCampZeile_(ce) };
  if (m) {
    ['id', 'vorname', 'nachname', 'geburtsdatum', 'jahrgang', 'mobil', 'strasse', 'plz', 'ort', 'kader', 'sem1', 'sem2'].forEach(function (k) { p[k] = m[k]; });
    p.email = m.email || b.email;
  } else {
    var teile = b.name.split(/\s+/);
    p.vorname = appVorname_(b.name); p.nachname = teile.length > 1 ? teile.slice(0, -1).join(' ') : '';
    p.mobil = e ? e.mobil.replace(/^'/, '') : ''; p.geburtsdatum = e && e.geb instanceof Date ? Utilities.formatDate(e.geb, 'Europe/Vienna', 'dd.MM.yyyy') : '';
    p.kader = b.spielt;
  }
  // 0.9.15: Profilbild + Spitzname der Person, für die der Zugang gerade handelt (bei Eltern: das gewählte Kind)
  try { var pkey = appPersonKey_(b.email, b.name); p.personKey = appKeyHash_(pkey); p.spitzname = appSpitzname_(pkey); p.bild = appBildLesen_(pkey); p.bildZustimmung = !!p.bild || !!PropertiesService.getScriptProperties().getProperty('PBZ_' + p.personKey); appSocialStart_(b, p.personKey); p.social = appSocialLesen_(p.personKey); } catch (x) { console.error('Profilbild: ' + x); }
  p.weitere = (r.weitere || []).map(function (x) {
    return { id: x.id, vorname: x.vorname, nachname: x.nachname, geburtsdatum: x.geburtsdatum, beitritt: appBeitrittVon_(o, x.id), kader: x.kader, sem1: x.sem1, sem2: x.sem2,
      beitrag: appBeitragFuer_(o, x.kader, x.geschlecht), karte: appKarteZahlung_(appBeitragKarte_(o, x, tarife), x.id, meld), camp: appCampInfo_(x),
      trikotInfo: appTrikotInfo_(x.id, trWahlen, trEinst ? appTrikotGruppenVon_(trEinst, x.kader) : [], trEinst ? appTrikotMehrere_(trEinst, x.kader) : []) };
  });
  // 0.9.11: Eltern-Zugang (2+ IDs): QR-Zugang für jedes Familienmitglied außer der Person, der der Zugang gehört
  var famIds = appListe_(b.mitgliedsId), eltern = appWer_(b.email) === 'eltern';
  if (famIds.length > 1) {
    var konto = appNorm_(b.kontoName || b.name), alleM = [m].concat(r.weitere || []).filter(Boolean);
    var elt = appEltern_(b), eigene = elt ? elt.kinder.map(function (k) { return k.id; }) : [];   // 0.9.91: bestätigte Kinder immer, auch wenn der Zugang so heißt
    p.kindQrIds = alleM.filter(function (x) { return x.id && (eigene.indexOf(x.id) >= 0 || appNorm_(x.nachname + ' ' + x.vorname) !== konto && appNorm_(x.vorname + ' ' + x.nachname) !== konto); })
      .map(function (x) { return x.id; });
  }
  // 0.9.18: Wer sich als Elternteil gemeldet hat, darf auch für ein einzelnes Kind (Zugang = Karte des Kindes) einen QR-Zugang erstellen
  if (eltern && m && m.id && !(p.kindQrIds || []).length) p.kindQrIds = [m].concat(r.weitere || []).filter(function (x) { return x && x.id; }).map(function (x) { return x.id; });
  if (e) p.probe = { status: e.status, anzahl: appProbeZaehlen_(o)[b.email] || 0, von: APP_PROBE_ANZAHL, eingeladenVon: e.von };
  p.anfrage = !m && appHatRolle_(b, 'spieler') ? appAnmeldungStand_(o, b.email) : null;   // 0.9.115
  p.mitgliedFrage = !m && appErwachsenenKader_(b.spielt);
  p.anmeldungOffen = !m && appHatRolle_(b, 'spieler') && !(p.anfrage && p.anfrage.status === 'offen');
  return p;
}

/** Eigene Daten ändern: Telefon, Adresse (Mitgliederliste bzw. Einladung) und Sichtbarkeit (App-Benutzer). */
function appProfilSpeichern_(b, a) {
  var o = SpreadsheetApp.openById(APP.OBMANN_ID);
  var mobil = String(a.mobil || '').trim() ? appTelefon_(a.mobil) : '';
  if (String(a.mobil || '').trim() && !mobil) return appFehler_('EINGABE', 'Die Telefonnummer sieht ungültig aus.');
  var plz = String(a.plz || '').replace(/\D/g, '').slice(0, 5);
  var strasse = appText_(a.strasse, 80), ort = appText_(a.ort, 60);
  var sichtbar = a.sichtbar === 'alle' ? APP_SICHTBAR_ALLE : APP_SICHTBAR_VORSTAND;
  var lock = LockService.getScriptLock(), fehler = [];
  lock.waitLock(20000);
  try {
    var r = appMeinMitglied_(o, b), m = r.m, bl = r.blatt;
    if (m && bl) {
      // Nur geänderte Felder schreiben, kein setNumberFormat (Tabelle „Mitgliederliste“ hat typisierte Spalten).
      // Telefon mit Apostroph, damit „+43…“ Text bleibt. Jede Zelle einzeln abgesichert.
      var setz = function (k, v, alt, name) {
        if (bl.sp[k] < 0 || String(v) === String(alt || '')) return;
        try { bl.s.getRange(m.zeile, bl.sp[k] + 1).setValue(v); }
        catch (err) { fehler.push(name); console.error('profilSpeichern ' + k + ': ' + (err && err.message || err)); }
      };
      setz('mobil', mobil ? "'" + mobil : '', appTelefon_(m.mobil) ? "'" + appTelefon_(m.mobil) : m.mobil, 'Handynummer');
      setz('strasse', strasse, m.strasse, 'Straße');
      setz('plz', plz, String(m.plz || '').replace(/\D/g, ''), 'PLZ');
      setz('ort', ort, m.ort, 'Ort');
      if (!b.mitgliedsId && m.id) appTab_(APP.TAB_BENUTZER).getRange(b.zeile, 10).setValue(m.id);
    } else {
      var e = appEinladungenLesen_(o).filter(function (x) { return x.email === b.email && x.status !== APP_PROBE_ST.BEENDET; })[0];
      if (e) appEinladungTab_(o).getRange(e.zeile, 8).setValue(mobil ? "'" + mobil : '');
    }
    var s = appTab_(APP.TAB_BENUTZER);
    appKopfSpalte_(s, 11, APP_KOPF_BENUTZER[10]);
    s.getRange(b.zeile, 11).setValue(sichtbar);
  } finally {
    lock.releaseLock();
  }
  if (fehler && fehler.length) return { ok: false, fehler: 'SPEICHERN', text: 'Nicht gespeichert: ' + fehler.join(', ') + '. Bitte dem Obmann melden.' };
  return { ok: true, text: 'Gespeichert.' };
}

/** Spieler:innen der eigenen Gruppen, die „alle Mitglieder“ gewählt haben: nur Name und Kader. */
function appTeam_(b) {
  var meine = b.spielt.concat(b.kader);
  if (!meine.length) return { ok: true, gruppen: [] };
  var gruppen = {};
  appAlleBenutzer_().forEach(function (u) {
    if (!u.aktiv || u.sichtbar !== APP_SICHTBAR_ALLE || u.email === b.email) return;
    u.spielt.forEach(function (k) { if (meine.indexOf(k) >= 0) (gruppen[k] = gruppen[k] || []).push(appVorname_(u.name) + ' ' + u.name.split(/\s+/).slice(0, -1).join(' ')); });
  });
  return { ok: true, gruppen: Object.keys(gruppen).sort().map(function (k) { return { kader: k, namen: gruppen[k].sort() }; }) };
}


// ───────────────────────────── 4. Anmeldung ─────────────────────────────

/** Offizielles Anmelde-PDF (Vorlage im Vereins-Drive) als Base64 – die App füllt es im Browser aus. */
function appAnmeldeVorlage_(b) {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty('ANMELDE_VORLAGE_ID'), f = null;
  if (id) { try { f = DriveApp.getFileById(id); } catch (x) { f = null; } }
  if (!f) {
    var it = DriveApp.getFilesByName(APP_ANMELDE_VORLAGE);
    while (it.hasNext()) { var k = it.next(); if (!k.isTrashed()) { f = k; break; } }
    if (f) p.setProperty('ANMELDE_VORLAGE_ID', f.getId());
  }
  if (!f) return { ok: true, vorlage: '' };
  return { ok: true, vorlage: Utilities.base64Encode(f.getBlob().getBytes()), name: APP_ANMELDE_VORLAGE };
}

/**
 * Neue Zeile in der Mitgliederliste (wie mlPdfEintragen in der Obmann-Datei) + PDF privat im Ordner „USC Anmeldungen“.
 * a.selbst = true: Spieler:in meldet sich selbst an (Kader aus „Spielt in“/Einladung). Das ist seit 0.9.115 nur eine Anfrage,
 * eingetragen wird erst mit der Bestätigung durch den Obmann (appAnmeldungEntscheiden_). Sonst nur Obmann, gilt sofort.
 */
function appAnmeldungAnlegen_(b, a) {
  var selbst = !!a.selbst, gast = selbst && appHatRolle_(b, 'gast') && appIstGast_(b.email);
  if (selbst && !gast && !appHatRolle_(b, 'spieler')) return appFehler_('ROLLE', 'Nur für Spieler:innen.');
  if (gast && !appEmail_(a.email)) return appFehler_('EINGABE', 'Bitte eine E-Mail-Adresse angeben – damit meldest du dich künftig in der App an.');
  if (!selbst && !appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Anmeldungen übernimmt der Obmann.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID);
  var d = { vor: appText_(a.vorname, 40), nach: appText_(a.nachname, 40), mail: appEmail_(a.email), str: appText_(a.strasse, 80),
    plz: String(a.plz || '').replace(/\D/g, '').slice(0, 5), ort: appText_(a.ort, 60), notiz: String(a.notiz || '').slice(0, 3000) };
  if (!d.vor || !d.nach) return appFehler_('EINGABE', 'Vor- und Nachname sind Pflichtfelder.');
  var geb = String(a.geburtsdatum || '').trim() ? appDeDatum_(a.geburtsdatum) : null;
  if (String(a.geburtsdatum || '').trim() && !geb) return appFehler_('EINGABE', 'Geburtsdatum bitte als TT.MM.JJJJ.');
  if (String(a.email || '').trim() && !d.mail) return appFehler_('EINGABE', 'Die E-Mail-Adresse sieht ungültig aus.');
  var tel = String(a.mobil || '').trim() ? appTelefon_(a.mobil) : '';
  if (String(a.mobil || '').trim() && !tel) return appFehler_('EINGABE', 'Die Telefonnummer sieht ungültig aus.');
  var pdf = String(a.pdf || '');
  if (pdf.length > 7 * 1024 * 1024) return appFehler_('EINGABE', 'Die PDF ist zu groß (max. 5 MB).');
  if (pdf) {   // 0.9.129: wirklich eine PDF?
    var kopfPdf = null;
    try { kopfPdf = Utilities.base64Decode(pdf.slice(0, 1024)); } catch (x) { kopfPdf = null; }
    if (!kopfPdf || !appDateiPasst_(kopfPdf, 'application/pdf')) return appFehler_('EINGABE', 'Das Formular ist keine lesbare PDF.');
  }
  var listen = o.getSheetByName('Listen');
  var erlaubt = listen ? listen.getRange('A2:A80').getDisplayValues().map(function (z) { return String(z[0]).trim(); }).filter(String) : [];
  var einl = null;
  var kader = (Array.isArray(a.kader) ? a.kader : appListe_(a.kader)).map(String).map(function (k) { return k.trim(); }).filter(String);
  if (selbst) {
    if (b.mitgliedsId) return appFehler_('STATUS', 'Du stehst schon in der Mitgliederliste.');
    einl = appEinladungenLesen_(o).filter(function (x) { return x.email === b.email && x.status !== APP_PROBE_ST.BEENDET; })[0] || null;
    // 0.9.115: Kader und Schnuppertrainings zählt der Server, nicht die App. Ohne passenden Kader wählt ihn der Obmann.
    kader = b.spielt.length ? b.spielt : einl ? einl.kader : [];
    if (a.frage) {   // Erwachsene bei Mixed und Hobby Kraiwiesen: kein Formular, nur „Ja, ich möchte Mitglied werden“
      if (!appErwachsenenKader_(kader)) return appFehler_('EINGABE', 'Für diesen Kader bitte das Anmeldeformular ausfüllen.');
      geb = einl && einl.geb instanceof Date ? einl.geb : null;
      var h = appHeute_();
      if (a.erwachsen !== true || (geb && geb > new Date(h.getFullYear() - 18, h.getMonth(), h.getDate()))) return appFehler_('EINGABE', 'Unter 18 bitte das Anmeldeformular ausfüllen.');
      if (!tel && einl && einl.mobil) tel = String(einl.mobil).replace(/^'/, '');
      d.frage = true; d.notiz = 'Ohne Formular: 18 oder älter (selbst bestätigt), möchte Mitglied werden.'; pdf = '';
    }
    kader = kader.filter(function (k) { return !erlaubt.length || erlaubt.indexOf(k) >= 0; });
    if (!d.mail && !gast) d.mail = b.email;
    var besucht = gast ? appProbeZaehlen_(o)[b.email] || 0 : 0;
    if (gast && besucht < APP_PROBE_ANZAHL) return appFehler_('STATUS', 'Die Anmeldung geht nach ' + APP_PROBE_ANZAHL + ' Schnuppertrainings auf. Bisher sind es ' + besucht + '.');
    return appAnmeldungAnfragen_(o, b, d, geb, tel, kader, pdf, einl);
  }
  var falsch = kader.filter(function (k) { return erlaubt.length && erlaubt.indexOf(k) < 0; });
  if (!kader.length) return appFehler_('EINGABE', 'Bitte mindestens einen Kader wählen.');
  if (falsch.length) return appFehler_('EINGABE', 'Unbekannter Kader: ' + falsch.join(', '));
  var lock = LockService.getScriptLock(), r;
  lock.waitLock(30000);
  try {
    r = appAnmeldungEintragen_(o, d, geb, tel, kader, ' (übernommen von ' + b.name + ')', pdf ? function (name) { return appAnmeldePdfDatei_(pdf, name); } : null);
    if (!r.ok) return r;
    if (d.mail) {
      // App-Zugang einer Probe-Person mit gleicher E-Mail verknüpfen
      var u = appAlleBenutzer_().filter(function (x) { return x.email === d.mail && !x.mitgliedsId; })[0];
      if (u) appTab_(APP.TAB_BENUTZER).getRange(u.zeile, 10).setValue(r.id);
      var e2 = appEinladungenLesen_(o).filter(function (x) { return x.email === d.mail && x.status !== APP_PROBE_ST.BEENDET; })[0];
      if (e2) appEinladungTab_(o).getRange(e2.zeile, 12).setValue(APP_PROBE_ST.MITGLIED);
    }
  } finally {
    lock.releaseLock();
  }
  // 0.9.44: vom Obmann übernommene Anmeldung mit E-Mail bekommt sofort Mitgliedskarte + App-Zugang (es wird nichts gesendet)
  if (d.mail) { try { appKartenKern_(true); } catch (x) { console.error('anmeldung zugang: ' + (x && x.message || x)); } }
  appKaderZugang_(o, [{ id: r.id, vorname: d.vor, kader: kader }]);   // 0.9.47
  return { ok: true, id: r.id, zeile: r.zeile, text: d.vor + ' ' + d.nach + ' ist jetzt in der Mitgliederliste (' + r.id + ', ' + kader.join(', ') + ').' + (r.link ? ' Die Anmeldung liegt als PDF im Vereins-Drive.' : '') };
}

/** PDF (Base64) privat im Ordner „USC Anmeldungen“ ablegen. */
function appAnmeldePdfDatei_(pdf, name) {
  var f = appOrdner_(DriveApp.getRootFolder(), APP_ANMELDE_ORDNER).createFile(Utilities.newBlob(Utilities.base64Decode(pdf), 'application/pdf', name));
  try { f.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE); } catch (x) { }
  return f;
}
function appAnmeldePdfName_(vorne, d) { return vorne + ' ' + (d.vor + ' ' + d.nach).replace(/[\\/:*?"<>|]/g, '') + '.pdf'; }

/** Steht die Person schon in der Mitgliederliste (gleicher Name, Geburtsdatum gleich oder unbekannt)? */
function appAnmeldungDoppelt_(liste, d, gebText) {
  return liste.filter(function (x) {
    return appNorm_(x.vorname) === appNorm_(d.vor) && appNorm_(x.nachname) === appNorm_(d.nach) && (!gebText || !x.geburtsdatum || x.geburtsdatum === gebText);
  })[0] || null;
}
function appAnmeldungDoppeltFehler_(d, x) { return appFehler_('VORHANDEN', d.vor + ' ' + d.nach + ' steht schon in der Mitgliederliste' + (x.id ? ' (' + x.id + ')' : '') + '.'); }

/** Zeile, Mitglieds-ID, PDF und Notiz in der Mitgliederliste (läuft unter der Sperre des Aufrufers). pdfDatei(name) → Datei oder null. */
function appAnmeldungEintragen_(o, d, geb, tel, kader, woher, pdfDatei) {
  var alle = appMitgliederAlle_(o), bl = alle.m, link = '';
  if (!bl) return appFehler_('DATEI', 'Mitgliederliste nicht gefunden.');
  var doppelt = appAnmeldungDoppelt_(alle.liste, d, geb ? Utilities.formatDate(geb, 'Europe/Vienna', 'dd.MM.yyyy') : '');
  if (doppelt) return appAnmeldungDoppeltFehler_(d, doppelt);
  var zeile = appMemberZeileEinfuegen_(bl, alle.liste, { vor: d.vor, nach: d.nach, geb: geb, kader: kader.join(', '), tel: tel, mail: d.mail, ort: d.ort, str: d.str, plz: d.plz });
  var id = appMitgliedsIdVergeben_(bl, zeile), heute = Utilities.formatDate(new Date(), 'Europe/Vienna', 'dd.MM.yyyy');
  appEintrittMerken_(id);
  appBeitrittAuto_(o, [{ id: id, vorname: d.vor, nachname: d.nach }]);   // 0.9.118
  var f = pdfDatei ? pdfDatei(appAnmeldePdfName_('Anmeldung ' + id, d)) : null;
  if (f) {
    link = f.getUrl();
    if (bl.sp.pdf >= 0) bl.s.getRange(zeile, bl.sp.pdf + 1).setRichTextValue(SpreadsheetApp.newRichTextValue().setText('📄 PDF ' + heute).setLinkUrl(link).build());
  }
  bl.s.getRange(zeile, bl.sp.vorname + 1).setNote('Anmeldung über die App am ' + heute + woher + '\n' + d.notiz + (link ? '\nPDF: ' + link : ''));
  return { ok: true, id: id, zeile: zeile, link: link };
}

// ── 0.9.115 (Basti 27.12.): Mitglied wird man erst, wenn der Obmann die Anmeldung bestätigt ──
// Das Formular in der App legt nur eine Zeile im Tab App-Anmeldungen an. Erst mit der Bestätigung entstehen Mitgliederzeile, Mitglieds-ID
// und die Verknüpfung mit einem bestehenden Zugang (z. B. Mama). Danach wird die Zeile gelöscht, die Daten stehen dann in der Mitgliederliste.
// Den Kader weist der Obmann danach zu. Bei einer Ablehnung bleiben nur Name und Zugang stehen, das PDF kommt in den Papierkorb. Schnuppern selbst braucht keine Bestätigung.
var APP_TAB_ANMELDUNG = 'App-Anmeldungen';
var APP_KOPF_ANMELDUNG = ['Anmelde-ID', 'Eingereicht am', 'Status', 'Zugang', 'Name', 'Daten'];

/** Alle Anfragen: [{ zeile, id, am, status: 'offen' | 'abgelehnt', zugang, name, d }]. */
function appAnmeldungen_(o) {
  return appTabWerte_('am', function () { return appZeilenWerte_(o, APP_TAB_ANMELDUNG, APP_KOPF_ANMELDUNG.length); }).map(function (z, i) {
    var d = null;
    try { d = JSON.parse(String(z[5] || '')); } catch (x) { d = null; }
    return { zeile: APP.R0 + i, id: String(z[0]).trim(), am: z[1], status: String(z[2]).trim(), zugang: appEmail_(z[3]), name: String(z[4]).trim(), d: d };
  }).filter(function (x) { return x.id && x.d; });
}
function appAnmeldungVon_(o, email) { return appAnmeldungen_(o).filter(function (x) { return x.zugang === email; })[0] || null; }
function appAnmeldungZeile_(o, werte) {
  appIdZeileSchreiben_(o, APP_TAB_ANMELDUNG, 'Anmeldungen aus der App, die auf den Obmann warten (Bestätigen nur in der App)', APP_KOPF_ANMELDUNG, [130, 130, 100, 240, 200, 420], werte);
}
/** Für Gast-Seite und Profil: { status, am } der eigenen Anmeldung oder null. */
function appAnmeldungStand_(o, email) {
  var x = appAnmeldungVon_(o, email);
  return x ? { status: x.status, am: x.am instanceof Date ? appIso_(x.am) : '' } : null;
}

/** Anmeldung einreichen. Nochmals abgeschickt (z. B. nach einer Ablehnung) ersetzt sie die alte desselben Zugangs. */
function appAnmeldungAnfragen_(o, b, d, geb, tel, kader, pdf, einl) {
  var gebText = geb ? Utilities.formatDate(geb, 'Europe/Vienna', 'dd.MM.yyyy') : '', lock = LockService.getScriptLock(), id;
  lock.waitLock(30000);
  try {
    var alle = appMitgliederAlle_(o), doppelt = appAnmeldungDoppelt_(alle.liste, d, gebText), alt = appAnmeldungVon_(o, b.email);
    if (!alle.m) return appFehler_('DATEI', 'Mitgliederliste nicht gefunden.');
    if (doppelt) return appAnmeldungDoppeltFehler_(d, doppelt);
    if (alt && alt.status === 'offen') return appFehler_('STATUS', 'Deine Anmeldung ist schon beim Obmann. Sobald er sie bestätigt, geht es weiter.');
    id = alt ? alt.id : 'AN' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase();
    var f = pdf ? appAnmeldePdfDatei_(pdf, appAnmeldePdfName_('Anmeldung offen', d)) : null;
    appAnmeldungZeile_(o, [id, new Date(), 'offen', b.email, d.nach + ' ' + d.vor, JSON.stringify({ vor: d.vor, nach: d.nach, geb: gebText, tel: tel, mail: d.mail, str: d.str, plz: d.plz, ort: d.ort,
      notiz: d.notiz, kader: kader, frage: d.frage ? 1 : undefined, pdf: f ? f.getId() : '' })]);
  } finally {
    lock.releaseLock();
  }
  var von = einl ? [einl.vonMail] : [], obmann = appObmannFuer_(kader);
  appPushAn_(obmann, { titel: (d.frage ? 'Möchte Mitglied werden: ' : 'Anmeldung bestätigen: ') + d.vor + ' ' + d.nach, text: (kader.length ? kader.join(', ') + '. ' : '') + 'Bitte prüfen, erst danach ist das Kind oder die Person Mitglied.', url: './#mitglieder', tag: 'anmeldung-' + id });
  appPushAn_(von.filter(function (e) { return obmann.indexOf(e) < 0 && e !== b.email; }), { titel: (d.frage ? 'Möchte Mitglied werden: ' : 'Anmeldung eingereicht: ') + d.vor + ' ' + d.nach, text: 'Sie wartet auf die Bestätigung vom Obmann.', url: './#kader', tag: 'anmeldung-' + id });
  return { ok: true, wartet: true, email: d.mail, text: 'Danke! ' + (d.frage ? 'Deine Anfrage' : 'Die Anmeldung von ' + d.vor) + ' ist beim Obmann. Sobald er sie bestätigt, geht es in der App weiter.' };
}

/** Offene Anmeldungen für den Obmann, mit Hinweis auf Mitglieder und Zugänge unter derselben E-Mail-Adresse. */
function appAnmeldungenOffen_(o) {
  var offen = appAnmeldungen_(o).filter(function (x) { return x.status === 'offen'; });
  if (!offen.length) return [];
  var liste = appMitgliederAlle_(o).liste, nutzer = appAlleBenutzer_(), einl = appEinladungenLesen_(o);
  return offen.map(function (x) {
    var d = x.d, konto = d.mail && d.mail !== x.zugang ? nutzer.filter(function (u) { return u.email === d.mail; })[0] : null, e = einl.filter(function (y) { return y.email === x.zugang && y.status !== APP_PROBE_ST.BEENDET; })[0], doppelt = appAnmeldungDoppelt_(liste, d, d.geb);
    return { id: x.id, am: x.am instanceof Date ? appIso_(x.am) : '', vorname: d.vor, nachname: d.nach, geburtsdatum: d.geb, kader: d.kader || [], mobil: d.tel, email: d.mail,
      adresse: [d.str, [d.plz, d.ort].filter(String).join(' ')].filter(String).join(', '), notiz: d.notiz, frage: !!d.frage, pdf: !!d.pdf, eingeladenVon: e ? e.von : '', konto: konto ? konto.name : '',
      familie: d.mail ? liste.filter(function (m) { return appEmail_(m.email) === d.mail; }).map(function (m) { return m.vorname + ' ' + m.nachname + (m.status === 'Inaktiv' ? ' (inaktiv)' : ''); }) : [],
      doppelt: doppelt ? doppelt.id || 'ohne ID' : '' };
  });
}

/** Formular einer offenen Anmeldung ansehen (nur Obmann). */
function appAnmeldungPdf_(b, a) {
  if (!appHatRolle_(b, 'obmann') || b.nurLesen) return appFehler_('ROLLE', 'Nur für den Obmann.');
  var x = appAnmeldungen_(SpreadsheetApp.openById(APP.OBMANN_ID)).filter(function (y) { return y.id === String(a.id || '') && y.status === 'offen'; })[0];
  if (!x || !x.d.pdf) return appFehler_('EINGABE', 'Kein Formular gefunden. Bitte neu laden.');
  try { return { ok: true, name: appAnmeldePdfName_('Anmeldung', x.d), pdf: Utilities.base64Encode(DriveApp.getFileById(x.d.pdf).getBlob().getBytes()) }; }
  catch (err) { return appFehler_('DATEI', 'Das Formular liegt nicht mehr im Vereins-Drive.'); }
}

/** Gruppen für Erwachsene (Mixed, Hobby Kraiwiesen): dort nur die Frage, ob man Mitglied werden will (Basti 27.12.). Unter 18 gilt auch dort das Formular. */
function appErwachsenenKader_(kader) { return !!(kader || []).length && kader.every(function (k) { return /mixed|hobby/i.test(k); }); }

/**
 * a: id, ablehnen (true = nicht bestätigen). Nach dem Formular kommt der Kader als eigene Aufgabe („Nicht zugewiesen“), der aus dem QR-Code wird
 * vorgeschlagen. Erwachsene (d.frage) kommen mit der Bestätigung gleich in den Kader, in dem sie geschnuppert haben.
 */
function appAnmeldungEntscheiden_(b, a) {
  if (!appHatRolle_(b, 'obmann') || b.nurLesen) return appFehler_('ROLLE', 'Anmeldungen bestätigt nur der Obmann.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID);
  var lock = LockService.getScriptLock(), x, d, r, von = '', neuB = null, konto = false, direkt = [];
  lock.waitLock(30000);
  try {
    x = appAnmeldungen_(o).filter(function (y) { return y.id === String(a.id || ''); })[0];
    if (!x || x.status !== 'offen') return appFehler_('STATUS', 'Diese Anmeldung ist schon erledigt. Bitte neu laden.');
    d = x.d;
    if (d.frage) direkt = d.kader || [];
    if (a.ablehnen) {
      if (d.pdf) { try { DriveApp.getFileById(d.pdf).setTrashed(true); } catch (err) { console.error('anmeldung pdf: ' + (err && err.message || err)); } }
      appAnmeldungZeile_(o, [x.id, x.am, 'abgelehnt', x.zugang, x.name, JSON.stringify({ vor: d.vor, nach: d.nach })]);
    } else {
      r = appAnmeldungEintragen_(o, d, d.geb ? appDeDatum_(d.geb) : null, d.tel, direkt, ' (selbst, bestätigt von ' + b.name + ')', d.pdf ? function (name) {
        try { var f = DriveApp.getFileById(d.pdf); f.setName(name); return f; } catch (err) { console.error('anmeldung pdf: ' + (err && err.message || err)); return null; }
      } : null);
      if (!r.ok) return r;
      appTab_(APP_TAB_ANMELDUNG).deleteRow(x.zeile);   // gleich danach: Bricht der Rest ab, kann niemand doppelt bestätigen
      if (!direkt.length) appKaderVorschlagMerken_(o, r.id, d.kader || []);
      var u = appAlleBenutzer_().filter(function (y) { return y.email === x.zugang; })[0];
      var einl = appEinladungenLesen_(o).filter(function (y) { return y.email === x.zugang && y.status !== APP_PROBE_ST.BEENDET; })[0] || null;
      von = einl ? einl.vonMail : '';
      if (u && appIstGast_(u.email)) {
        neuB = appGastUmstellen_(o, u, d.mail, r.id, direkt, einl);
        konto = !neuB;
      } else if (u) {
        var s = appTab_(APP.TAB_BENUTZER);
        s.getRange(u.zeile, 10).setValue(appListe_(u.mitgliedsId).concat([r.id]).join(', '));
        if (!direkt.length && u.rollen.join() === 'spieler' && !appListe_(u.mitgliedsId).length) s.getRange(u.zeile, 9).setValue('');   // Kader vom Schnuppern; Geschwister und Trainer:innen behalten ihre
        if (einl) appEinladungTab_(o).getRange(einl.zeile, 12).setValue(APP_PROBE_ST.MITGLIED);
      }
    }
  } finally {
    lock.releaseLock();
  }
  if (neuB) appEinstiegUmzug_(x.zugang, d.mail);   // 0.9.139
  if (a.ablehnen) {
    appPushAn_([x.zugang], { titel: 'Anmeldung nicht bestätigt', text: 'Bitte melde dich kurz beim Obmann, dann klärt ihr das direkt.', url: './', tag: 'anmeldung-' + x.id });
    return { ok: true, text: 'Abgelehnt. ' + d.vor + ' ' + d.nach + ' steht nicht in der Mitgliederliste.' };
  }
  if (d.mail) { try { appKartenKern_(true); } catch (err) { console.error('anmeldung zugang: ' + (err && err.message || err)); } }
  appPushAn_([x.zugang, d.mail], { titel: 'Willkommen im Verein!', text: 'Die Anmeldung von ' + d.vor + ' ist bestätigt' + (direkt.length ? ' (' + direkt.join(', ') + ').' : '. Der Obmann teilt jetzt noch den Kader zu.') + (konto ? ' Bitte mit ' + d.mail + ' in der App anmelden.' : ''), url: './', tag: 'anmeldung-' + x.id });
  if (appIstGast_(x.zugang)) appPushUmziehen_(x.zugang, neuB ? neuB.email : '');
  appNeuAnmeldung_(d.vor + ' ' + d.nach, 'Neues Mitglied · ' + (direkt.length ? direkt.join(', ') + ' · ' : '') + r.id + '. Steht jetzt in der Mitgliederliste' + (direkt.length ? '.' : ', der Kader wird noch zugewiesen.'), [b.email, von], direkt.length ? direkt : d.kader);
  if (von && appObmannMails_().indexOf(von) < 0) appPushAn_([von], { titel: 'Neues Mitglied: ' + d.vor + ' ' + d.nach, text: direkt.length ? direkt.join(', ') + '. Der Obmann hat die Anmeldung bestätigt.' : 'Der Obmann hat die Anmeldung bestätigt und teilt noch den Kader zu.', url: './#kader', tag: 'anmeldung-' + x.id });
  if (direkt.length) appKaderZugang_(o, [{ id: r.id, vorname: d.vor, kader: direkt }]);
  return { ok: true, id: r.id, kader: direkt, text: d.vor + ' ' + d.nach + ' ist jetzt Mitglied (' + r.id + (direkt.length ? ', ' + direkt.join(', ') + ').' : '). Bitte noch den Kader zuweisen.') + (konto ? ' Verknüpft mit dem Zugang ' + d.mail + '.' : '') };
}

/** Kader aus QR-Code/Einladung für die Zuweisung merken ({ Mitglieds-ID: [Kader] }). Wer schon einen Kader hat, fällt dabei heraus. */
function appKaderVorschlagMerken_(o, id, kader) {
  var v = appJsonProp_('KADER_VORSCHLAG'), ohne = {};
  appOhneKader_(o).forEach(function (m) { ohne[m.id] = true; });
  Object.keys(v).forEach(function (k) { if (!ohne[k]) delete v[k]; });
  if (kader.length) v[id] = kader;
  appJsonPropSetzen_('KADER_VORSCHLAG', v);
}
/** Aktive Mitglieder ohne Kader („Nicht zugewiesen“), ohne offene Reaktivierungen. */
function appOhneKader_(o) {
  var re = appJsonProp_('REAKTIV');
  return appMitgliederAlle_(o).liste.filter(function (m) { return m.status === 'Aktiv' && !appOhnePlatzhalter_(m.kader).length && !re[m.id]; });
}

/** Angemeldete Geräte des Gast-Zugangs auf die neue Adresse übertragen. Ohne neue Adresse (es gab schon einen Zugang) nur abmelden. */
function appPushUmziehen_(alt, neu) {
  if (typeof pushGeraete_ !== 'function') return;
  try {
    var g = pushGeraete_(alt);
    if (!g.length) return;
    if (neu) pushGeraeteSpeichern_(neu, g);
    pushGeraeteSpeichern_(alt, []);
  } catch (x) { console.error('Push umziehen: ' + (x && x.message || x)); }
}

/** Port von mlZeileEinfuegen_: Zeile nach dem letzten Mitglied mit gleichem (erstem) Kader einfügen. */
function appMemberZeileEinfuegen_(bl, liste, a) {
  var k1 = a.kader.split(',')[0].trim(), ziel = 0, letzte = 0;
  liste.forEach(function (x) {
    letzte = Math.max(letzte, x.zeile);
    if (x.kader.join(', ') === a.kader || x.kader[0] === k1) ziel = Math.max(ziel, x.zeile);
  });
  if (!ziel) liste.forEach(function (x) { if (x.kader.indexOf(k1) >= 0) ziel = Math.max(ziel, x.zeile); });
  if (!ziel) ziel = letzte || bl.r0 - 1;
  var s = bl.s, sp = bl.sp, neu = ziel + 1;
  s.insertRowAfter(ziel);
  var set = function (k, v, text) { if (sp[k] >= 0 && v !== '' && v != null) { var c = s.getRange(neu, sp[k] + 1); if (text) c.setNumberFormat('@'); c.setValue(appOhneFormel_(v)); } };
  set('status', 'Aktiv'); set('vorname', a.vor); set('nachname', a.nach);
  if (sp.geburtsdatum >= 0 && a.geb) s.getRange(neu, sp.geburtsdatum + 1).setValue(a.geb);
  if (sp.jahrgang >= 0 && ziel >= bl.r0) {
    var f = s.getRange(ziel, sp.jahrgang + 1).getFormulaR1C1();
    if (f) s.getRange(neu, sp.jahrgang + 1).setFormulaR1C1(f); else if (a.geb) s.getRange(neu, sp.jahrgang + 1).setValue(a.geb.getFullYear());
  } else if (sp.jahrgang >= 0 && a.geb) s.getRange(neu, sp.jahrgang + 1).setValue(a.geb.getFullYear());
  set('kader', a.kader);
  set('mobil', a.tel, true);
  if (sp.email >= 0 && a.mail) s.getRange(neu, sp.email + 1).setRichTextValue(SpreadsheetApp.newRichTextValue().setText(a.mail).setLinkUrl('mailto:' + a.mail).build());
  set('plz', a.plz, true); set('ort', a.ort); set('strasse', a.str);
  return neu;
}

/** Fehlende Mitglieds-ID (M0001 …) für die Zeile vergeben – wie mlIdsVergeben_. */
function appMitgliedsIdVergeben_(bl, zeile) {
  if (bl.sp.id < 0) return '';
  var s = bl.s, n = s.getLastRow() - bl.r0 + 1, max = 0;
  s.getRange(bl.r0, bl.sp.id + 1, n, 1).getValues().forEach(function (z) { var m = String(z[0]).match(/^M(\d+)$/); if (m) max = Math.max(max, Number(m[1])); });
  var alt = String(s.getRange(zeile, bl.sp.id + 1).getValue()).trim();
  if (alt) return alt;
  var id = 'M' + ('000' + (max + 1)).slice(-4);
  s.getRange(zeile, bl.sp.id + 1).setValue(id);
  return id;
}


// ───────────────────────────── 5. Hallensperren über den Jahreskalender ─────────────────────────────

/** Monat (a.monat = 'JJJJ-MM') mit gesperrten Hallen je Tag + Freigabeliste (erster/letzter Sperrtag, 120 Tage). */
function appJkHallen_(b, a) {
  if (!appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Nur für Obmann / Vorstand.');
  var o = appDatei_(), heute = appHeute_();
  var m = /^(\d{4})-(\d{2})$/.exec(String(a.monat || '')) || [0, heute.getFullYear(), heute.getMonth() + 1];
  var jahr = Number(m[1]), monat = Number(m[2]);
  var jk = appJkDaten_(o), je = {};
  jk.forEach(function (j) { je[appIso_(j.d)] = j.hallen; });
  var tage = [];
  for (var d = new Date(jahr, monat - 1, 1); d.getMonth() === monat - 1; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
    var iso = appIso_(d);
    tage.push({ datum: iso, hallen: je[iso] || [], imKalender: je.hasOwnProperty(iso) });
  }
  return { ok: true, monat: jahr + '-' + ('0' + monat).slice(-2), tage: tage, hallen: APP_HALLEN, freigaben: appJkFreigaben_(o, jk, heute), stand: new Date().toISOString() };
}

/** Sperrblöcke je Halle ab heute; am ersten und letzten Tag die Trainings dieser Halle (Freigabe durch Obmann). */
function appJkFreigaben_(o, jk, heute) {
  var bis = new Date(heute.getTime() + 120 * 86400000), ganz = {};
  jk.forEach(function (j) { if (j.d >= new Date(heute.getTime() - 86400000) && j.d <= bis) j.hallen.forEach(function (h) { (ganz[h] = ganz[h] || {})[appIso_(j.d)] = true; }); });
  var randTage = {};   // iso|halle → 'erster' | 'letzter' | 'einziger'
  Object.keys(ganz).forEach(function (h) {
    Object.keys(ganz[h]).forEach(function (iso) {
      var d = appDatum_(iso), vor = appIso_(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1)), nach = appIso_(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1));
      var erster = !ganz[h][vor], letzter = !ganz[h][nach];
      if ((erster || letzter) && d >= heute) randTage[iso + '|' + h] = erster && letzter ? 'einziger' : erster ? 'erster' : 'letzter';
    });
  });
  var out = {};
  appTabZeilen_(o, 'Termine', 17).forEach(function (z) {
    var iso = appIsoAusDe_(z[1]), halle = String(z[8] || '').toUpperCase(), rolle = randTage[iso + '|' + halle];
    if (!rolle) return;
    var st = z[11] || 'geplant', gr = z[12] || '';
    var frei = st === 'geplant' && /^Freigegeben trotz Hallensperre/.test(gr);
    if (st !== 'geplant' && !/^Halle gesperrt \(/.test(gr)) return;
    if (st === 'geplant' && !frei) return;
    var k = iso + '|' + halle;
    (out[k] = out[k] || { datum: iso, halle: halle, rolle: rolle, termine: [] }).termine.push({ id: z[0], training: z[5], beginn: z[3], ende: z[4], freigegeben: frei });
  });
  return Object.keys(out).sort().map(function (k) { return out[k]; });
}

/** Kästchen setzen/entfernen für einen Zeitraum (a.von, a.bis ISO, a.hallen, a.wert) → JK-Daten D, sichtbarer Monat, Termine. */
function appJkHalleSetzen_(b, a) {
  if (!appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Nur für Obmann / Vorstand.');
  var von = appIsoDatum_(a.von), bis = appIsoDatum_(a.bis || a.von);
  if (!von || !bis || bis < von) return appFehler_('EINGABE', 'Bitte einen gültigen Zeitraum wählen.');
  if ((bis - von) / 86400000 > 120) return appFehler_('EINGABE', 'Höchstens 120 Tage auf einmal.');
  if (bis < appHeute_()) return appFehler_('EINGABE', 'Vergangene Tage bitte nicht mehr ändern.');
  var hallen = (Array.isArray(a.hallen) ? a.hallen : [a.halle]).map(function (h) { return String(h || '').toUpperCase(); })
    .filter(function (h) { return APP_HALLEN.indexOf(h) >= 0; });
  if (!hallen.length) return appFehler_('EINGABE', 'Bitte mindestens eine Halle wählen.');
  var wert = !!a.wert;
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), s = o.getSheetByName('JK-Daten');
  if (!s || s.getLastRow() < 2) return appFehler_('DATEI', 'Tab „JK-Daten“ fehlt in der Obmann-Datei.');
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  var geaendert = [], neuJe = {};
  try {
    var n = s.getLastRow() - 1;
    var datum = s.getRange(2, 1, n, 1).getDisplayValues(), spalteD = s.getRange(2, 4, n, 1).getValues();
    datum.forEach(function (z, i) {
      var iso = appIsoAusDe_(z[0]);
      if (!iso) return;
      var d = appDatum_(iso);
      if (d < von || d > bis) return;
      var alt = String(spalteD[i][0] || ''), liste = /alle/i.test(alt) ? APP_HALLEN.slice() : APP_HALLEN.filter(function (h) { return alt.indexOf(h) >= 0; });
      var neu = APP_HALLEN.filter(function (h) { return hallen.indexOf(h) >= 0 ? wert : liste.indexOf(h) >= 0; });
      if (neu.join() === liste.join()) return;
      spalteD[i][0] = neu.join(', ');
      geaendert.push(d);
      neuJe[iso] = neu;
    });
    if (geaendert.length) {
      s.getRange(2, 4, n, 1).setValues(spalteD);
      try { appJkAnsichtNachziehen_(o, neuJe); } catch (x) { console.error('JK-Ansicht: ' + x); }
    }
  } finally {
    lock.releaseLock();
  }
  var t = geaendert.length ? appSperrenAufTermineTage_(o, geaendert) : 0;
  appCacheNachSchreiben_(b);
  return { ok: true, tage: geaendert.length, folgen: geaendert.length ? appSperrFolgenTage_(o, geaendert) : [], text: geaendert.length
    ? geaendert.length + ' Tag(e) ' + (wert ? 'gesperrt' : 'freigegeben') + ' (' + hallen.join(', ') + ').' + (t ? ' ' + t + ' Termin(e) angepasst.' : '')
    : 'Keine Änderung – war schon so.' };
}

/** Wenn der Jahreskalender gerade einen betroffenen Monat zeigt: die Kästchen dort mitsetzen (sonst lädt er sie beim Monatswechsel). */
function appJkAnsichtNachziehen_(o, neuJe) {
  var s = o.getSheetByName('Jahreskalender');
  if (!s) return 0;
  var zeilen = Math.min(s.getLastRow(), 60), w = s.getRange(1, 1, zeilen, 8).getDisplayValues(), n = 0;
  var titel = w.slice(0, 8).map(function (z) { return z.join(' '); }).join(' ');
  Object.keys(neuJe).forEach(function (iso) {
    var d = appDatum_(iso);
    if (titel.indexOf(APP_MONATE[d.getMonth()] + ' ' + d.getFullYear()) < 0 && titel.indexOf(APP_MONATE[d.getMonth()]) < 0) return;
    var such = ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.';
    for (var r = 6; r < zeilen; r++) for (var c = 0; c < 7; c++) {
      if (!new RegExp(such.replace(/\./g, '\\.') + '$').test(String(w[r][c]).trim())) continue;
      APP_HALLEN.forEach(function (h) {
        for (var k = r + 1; k <= Math.min(r + 7, zeilen - 1); k++) if (APP_HALLEN_LABEL[h].test(w[k][7])) {
          var zelle = s.getRange(k + 1, c + 1);
          if (zelle.getDataValidation() || typeof zelle.getValue() === 'boolean') { zelle.setValue(neuJe[iso].indexOf(h) >= 0); n++; }
          break;
        }
      });
      return;
    }
  });
  return n;
}

/** Obmann gibt ein Training am ersten/letzten Sperrtag frei (oder nimmt die Freigabe zurück). */
function appTerminFreigeben_(b, a) {
  if (!appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Nur für Obmann / Vorstand.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), tm = o.getSheetByName('Termine');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  var w, datum;
  try {
    var r = appTerminZeile_(tm, a.id);
    if (!r) return appFehler_('EINGABE', 'Termin nicht gefunden. Bitte neu laden.');
    w = r.werte;
    datum = w[1] instanceof Date ? w[1] : null;
    if (!datum || datum < appHeute_()) return appFehler_('EINGABE', 'Vergangene Termine bitte nicht mehr ändern.');
    var st = String(w[11] || 'geplant'), gr = String(w[12] || '');
    if (a.wert) {
      if (!(st === 'entfällt' && /^Halle gesperrt \(/.test(gr))) return appFehler_('STATUS', 'Dieser Termin ist nicht wegen einer Hallensperre entfallen.');
      tm.getRange(r.zeile, 12, 1, 2).setValues([['geplant', 'Freigegeben trotz Hallensperre (Obmann)']]);
      tm.getRange(r.zeile, 16, 1, 2).setValues([[b.name, new Date()]]);
    } else {
      if (!/^Freigegeben trotz Hallensperre/.test(gr)) return appFehler_('STATUS', 'Dieser Termin wurde nicht freigegeben.');
      tm.getRange(r.zeile, 12, 1, 2).setValues([['geplant', '']]);
      if (!appTerminEigen_(w)) tm.getRange(r.zeile, 16, 1, 2).clearContent();   // 0.9.59
    }
  } finally {
    lock.releaseLock();
  }
  if (!a.wert) appSperrenAufTermine_(o, datum);
  appCacheNachSchreiben_(b);
  var alleHaupt = appHauptAlle_(appTerminAusApp_(w[14]) ? [] : appTrainingsFunktionen_(o)[appTrainingsSchluessel_(w[5], w[2], appZeitText_(w[3]))], w[9]).map(appNorm_);
  var haupt = appAlleBenutzer_().filter(function (u) { return u.aktiv && alleHaupt.indexOf(appNorm_(u.name)) >= 0; }).map(function (u) { return u.email; });
  if (a.wert) appPushAn_(haupt, { titel: 'Training findet statt: ' + w[5], text: Utilities.formatDate(datum, 'Europe/Vienna', 'dd.MM.') + ' ' + appZeitText_(w[3]) +
    ' – trotz Hallensperre vom Obmann freigegeben.', url: './#termine', tag: 'termin-' + w[0] });
  return { ok: true, text: a.wert ? 'Training freigegeben – es findet statt.' : 'Freigabe zurückgenommen.' };
}


// ───────────────────────────── 6. Unterschrift ─────────────────────────────

function appUnterschrift_(b) {
  if (!b.unterschrift) return { ok: true, vorhanden: false };
  try {
    return { ok: true, vorhanden: true, png: Utilities.base64Encode(DriveApp.getFileById(b.unterschrift).getBlob().getBytes()) };
  } catch (x) {
    return { ok: true, vorhanden: false };
  }
}

/** PNG (Base64, ohne data:-Präfix) speichern bzw. mit a.loeschen entfernen. */
function appUnterschriftSpeichern_(b, a) {
  if (!appHatRolle_(b, 'trainer') && !appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Nur für Trainer:innen und Obmann.');
  var s = appTab_(APP.TAB_BENUTZER);
  appKopfSpalte_(s, 12, APP_KOPF_BENUTZER[11]);
  if (b.unterschrift) { try { DriveApp.getFileById(b.unterschrift).setTrashed(true); } catch (x) { } }
  if (a.loeschen) { s.getRange(b.zeile, 12).clearContent(); return { ok: true, text: 'Unterschrift gelöscht.' }; }
  var roh = String(a.png || '').replace(/^data:image\/png;base64,/, '');
  if (!roh || roh.length > 300000) return appFehler_('EINGABE', 'Unterschrift fehlt oder ist zu groß.');
  var bytes = Utilities.base64Decode(roh);
  if (!(bytes[0] === -119 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71)) return appFehler_('EINGABE', 'Ungültiges Bild.');
  var f = appOrdner_(DriveApp.getRootFolder(), APP_UNTERSCHRIFT_ORDNER).createFile(Utilities.newBlob(bytes, 'image/png', 'Unterschrift ' + b.name + '.png'));
  try { f.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE); } catch (x) { }
  s.getRange(b.zeile, 12).setValue(f.getId());
  return { ok: true, text: 'Unterschrift gespeichert. Sie kommt ab jetzt automatisch aufs PRAE-Formular.' };
}

function appUnterschriftBlob_(dateiId) {
  if (!dateiId) return null;
  try { return DriveApp.getFileById(dateiId).getBlob(); } catch (x) { return null; }
}


// ───────────────────────────── 6b. Bankdaten der Trainer:innen (0.9.65, Basti 23.12.) ─────────────────────────────
// Eingetragen im eigenen Profil, gelesen nur vom Kassier (appKassaBank_). Gespeichert in den Stammdaten der eigenen Trainerdatei, weil das
// PRAE-Formular die IBAN von dort nimmt. Solange es noch keine Trainerdatei gibt: Skripteigenschaft BANK_<Hash>, sie wandert später hinein.
// Bankdaten nie cachen und nie ins Protokoll schreiben.

var APP_BANK_FELDER = [['iban', 'IBAN'], ['bic', 'BIC'], ['bank', 'Name der Bank']];

function appBankKey_(email) { return 'BANK_' + appHash_('bank|' + appEmail_(email)).slice(0, 24); }

/** Zwischenablage einer Person (alle = PropertiesService…getProperties(), damit der Kassier nicht je Person einmal liest) → { iban, bic, bank } oder null. */
function appBankAblage_(email, alle) {
  var k = appBankKey_(email), t = alle ? alle[k] : PropertiesService.getScriptProperties().getProperty(k);
  if (!t) return null;
  try { return JSON.parse(t); } catch (x) { return null; }
}

/** Felder aus Zeilen [Bezeichnung, Wert] der Stammdaten. */
function appBankAusZeilen_(zeilen) {
  var d = { iban: '', bic: '', bank: '' };
  APP_BANK_FELDER.forEach(function (f) {
    var z = zeilen.filter(function (x) { return String(x[0]).trim() === f[1]; })[0], w = z ? String(z[1] === undefined ? '' : z[1]).trim() : '';
    d[f[0]] = f[0] === 'bank' ? w : w.replace(/\s+/g, '').toUpperCase();
  });
  return d;
}

/** Spalten A:B der ersten 30 Zeilen (so weit das Blatt reicht). */
function appBankZeilen_(s) {
  return s ? s.getRange(1, 1, typeof s.getMaxRows === 'function' ? Math.min(s.getMaxRows(), 30) : 30, 2).getValues() : [];
}

function appBankAusDatei_(ss) {
  return appBankAusZeilen_(appBankZeilen_(ss.getSheetByName('Stammdaten')));
}

/** In die Stammdaten schreiben; „Name der Bank“ bekommt beim ersten Mal die nächste freie Zeile. → true, wenn alles drinsteht */
function appBankInDatei_(ss, d) {
  var s = ss.getSheetByName('Stammdaten');
  if (!s) return false;
  var w = appBankZeilen_(s);
  return APP_BANK_FELDER.every(function (f) {
    var i, neu = -1;
    for (i = 0; i < w.length; i++) if (String(w[i][0]).trim() === f[1]) break;
    if (i === w.length) {
      if (!d[f[0]]) return true;
      for (i = 1; i < w.length; i++) if (!String(w[i][0]).trim() && !String(w[i][1]).trim()) { neu = i; break; }
      if (neu < 0) return false;
      s.getRange(i + 1, 1).setValue(f[1]);
      s.getRange(i + 1, 2).setNumberFormat('@');
      w[i][0] = f[1];
    }
    if (String(w[i][1]) !== d[f[0]]) s.getRange(i + 1, 2).setValue(d[f[0]]);
    return true;
  });
}

function appBankAblageWeg_(email) {
  var p = PropertiesService.getScriptProperties(), k = appBankKey_(email);
  if (!p.getProperty(k)) return;
  if (typeof p.deleteProperty === 'function') p.deleteProperty(k); else p.setProperty(k, '');
}

/** Zwischenablage in die inzwischen vorhandene Trainerdatei übernehmen. */
function appBankUebernehmen_(b, ss) {
  var d = appBankAblage_(b.email);
  if (d && appBankInDatei_(ss, d)) appBankAblageWeg_(b.email);
}

/** Prüfziffer einer IBAN (ISO 7064, Modulo 97); Österreich hat immer 20 Stellen. */
function appIbanOk_(iban) {
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban) || (/^AT/.test(iban) && !/^AT\d{18}$/.test(iban))) return false;
  var t = (iban.slice(4) + iban.slice(0, 4)).replace(/[A-Z]/g, function (c) { return String(c.charCodeAt(0) - 55); }), rest = 0;
  for (var i = 0; i < t.length; i++) rest = (rest * 10 + Number(t.charAt(i))) % 97;
  return rest === 1;
}

/** Kontoinhaber:in = Name des Zugangs als „Vorname Nachname“. Bei mehr als zwei Namensteilen ist die Grenze unklar → Schreibweise lassen. */
function appKontoinhaber_(name) {
  var t = String(name || '').trim().split(/\s+/);
  return t.length === 2 ? t[1] + ' ' + t[0] : t.join(' ');
}

/** Eigene Bankdaten (immer die des Zugangs, auch wenn im Profil gerade ein Kind gewählt ist). */
function appBankdaten_(b) {
  if (!appHatRolle_(b, 'trainer')) return appFehler_('ROLLE', 'Nur für Trainer:innen.');
  var d = appBankAblage_(b.email);
  if (!d && b.trainerDatei) {
    var t = appTrainerdatei_(b);
    if (!t.ok) return t;
    d = appBankAusDatei_(t.ss);
  }
  d = d || {};
  return { ok: true, inhaber: appKontoinhaber_(b.kontoName || b.name), bank: d.bank || '', iban: d.iban || '', bic: d.bic || '' };
}

/** a.bank, a.iban, a.bic (freiwillig). Alles leer = löschen. */
function appBankdatenSpeichern_(b, a) {
  if (!appHatRolle_(b, 'trainer')) return appFehler_('ROLLE', 'Nur für Trainer:innen.');
  var d = { iban: String(a.iban || '').replace(/\s+/g, '').toUpperCase(), bic: String(a.bic || '').replace(/\s+/g, '').toUpperCase(),
    bank: String(a.bank || '').replace(/\s+/g, ' ').replace(/^[=＝+＋\-–@\s]+/, '').trim().slice(0, 80) };
  var weg = !d.iban && !d.bic && !d.bank;
  if (!weg) {
    if (!d.bank) return appFehler_('EINGABE', 'Bitte den Namen der Bank eintragen.');
    if (!appIbanOk_(d.iban)) return appFehler_('EINGABE', 'Diese IBAN stimmt nicht. Bitte noch einmal prüfen.');
    if (d.bic && !/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(d.bic)) return appFehler_('EINGABE', 'Der BIC hat 8 oder 11 Zeichen. Bitte noch einmal prüfen oder leer lassen.');
  }
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var inDatei = false;
    if (b.trainerDatei) {
      var t = appTrainerdatei_(b);
      if (!t.ok) return t;
      inDatei = appBankInDatei_(t.ss, d);
    }
    if (inDatei || weg) appBankAblageWeg_(b.email);
    else PropertiesService.getScriptProperties().setProperty(appBankKey_(b.email), JSON.stringify(d));
  } finally { lock.releaseLock(); }
  return { ok: true, text: weg ? 'Bankdaten gelöscht.' : 'Bankdaten gespeichert.' };
}

// ───────────────────────────── 7. PRAE-Formular, Phase D, Kassier ─────────────────────────────

var APP_PRAE_BLATT = 'PRAE';

/** Zelle für Tag t im PRAE-Formular (wie praeTagZelle_). */
function appPraeTagZelle_(tag) {
  if (tag === 31) return 'C15';
  var sp = ['C', 'F', 'I', 'L', 'O', 'R', 'U', 'X', 'AA', 'AD'];
  return sp[(tag - 1) % 10] + (12 + Math.floor((tag - 1) / 10));
}

function appPraeZahlwort_(n) {
  var e = ['null', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf', 'dreizehn', 'vierzehn', 'fünfzehn', 'sechzehn', 'siebzehn', 'achtzehn', 'neunzehn'];
  var z = ['', '', 'zwanzig', 'dreißig', 'vierzig', 'fünfzig', 'sechzig', 'siebzig', 'achtzig', 'neunzig'];
  if (n === 0) return 'null';
  var s = '';
  if (n >= 1000) { var t = Math.floor(n / 1000); s += (t === 1 ? 'ein' : appPraeZahlwort_(t)) + 'tausend'; n %= 1000; }
  if (n >= 100) { var h = Math.floor(n / 100); s += (h === 1 ? (s ? 'ein' : '') : e[h]) + 'hundert'; n %= 100; }
  if (n > 0) {
    if (n < 20) s += e[n];
    else { var r = n % 10; s += (r ? (r === 1 ? 'ein' : e[r]) + 'und' : '') + z[Math.floor(n / 10)]; }
  }
  return s;
}

function appPraeInWorten_(betrag) {
  var euro = Math.floor(betrag + 1e-9), cent = Math.round((betrag - euro) * 100);
  var text = appPraeZahlwort_(euro);
  if (cent) text += ' ' + appPraeZahlwort_(cent).replace(/^./, function (c) { return c.toUpperCase(); });
  return text.replace(/^./, function (c) { return c.toUpperCase(); });
}

/** Bild so einfügen, dass es unten an Zeile „zeileUnten“ abschließt (Spalte „spalte“). */
function appBildUeberZeile_(blatt, blob, spalte, zeileUnten, breite, hoehe) {
  var r = zeileUnten, summe = blatt.getRowHeight(r);
  while (summe < hoehe && r > 1) { r--; summe += blatt.getRowHeight(r); }
  var bild = blatt.insertImage(blob, spalte, r, 4, Math.max(0, Math.round(summe - hoehe)));
  bild.setWidth(breite).setHeight(hoehe).setAltTextTitle('App-Unterschrift');
  return bild;
}

/**
 * PRAE-Formular der Trainerdatei aus dem Snapshot füllen (wie praeFormularFuellen_), Unterschriften einsetzen
 * (Empfänger:in über P39, Verein über O46), als PDF exportieren, Bilder wieder entfernen.
 */
function appPraeFormularPdf_(ss, snap, monat, jahr, sigTrainer, sigVerein, name) {
  var blatt = ss.getSheetByName(APP_PRAE_BLATT);
  if (!blatt) throw new Error('Blatt „PRAE“ fehlt in der Trainerdatei.');
  var tage = {};
  Object.keys(snap.tage || {}).forEach(function (k) { tage[Number(k)] = snap.tage[k]; });
  for (var t = 1; t <= 31; t++) blatt.getRange(appPraeTagZelle_(t)).setValue(tage[t] || '');
  var summe = Object.keys(tage).reduce(function (s, k) { return s + tage[k]; }, 0);
  var letzter = new Date(jahr, monat, 0), zweck = String(snap.zweck || ''), zl = zweck.length;
  blatt.getRange('B11').setValue(APP_MONATE[monat - 1]);
  blatt.getRange('K11').setValue(jahr);
  blatt.getRange('T11').setValue(zweck).setWrap(true).setVerticalAlignment('middle').setFontSize(zl <= 45 ? 9 : zl <= 70 ? 8 : zl <= 100 ? 7 : 6);
  blatt.getRange('L5').setNumberFormat('dd.MM.yyyy');
  blatt.getRange('B18').setValue(appPraeInWorten_(summe));
  blatt.getRange('A38').setValue(letzter).setNumberFormat('dd.MM.yyyy');
  blatt.getRange('A45').setValue(letzter).setNumberFormat('dd.MM.yyyy');
  blatt.getImages().forEach(function (b) { if (b.getAltTextTitle() === 'App-Unterschrift') b.remove(); });
  // 17.12. (Basti): alte, von Hand eingefügte Unterschrift-Bilder im Unterschriftsbereich (Zeilen 30–47) lagen im PDF unter
  // der neuen. Für den Export auf 1×1 px verkleinern und danach wiederherstellen – die Trainerdatei bleibt unverändert.
  var versteckt = [];
  blatt.getImages().forEach(function (b) {
    try {
      var z = b.getAnchorCell().getRow();
      if (z < 30 || z > 47) return;
      versteckt.push({ b: b, w: b.getWidth(), h: b.getHeight() });
      b.setWidth(1).setHeight(1);
    } catch (x) { console.error('PRAE altes Bild: ' + (x && x.message || x)); }
  });
  var bilder = [];
  try {
    if (sigTrainer) bilder.push(appBildUeberZeile_(blatt, sigTrainer, 16, 38, 170, 44));
    if (sigVerein) bilder.push(appBildUeberZeile_(blatt, sigVerein, 15, 45, 170, 44));
    SpreadsheetApp.flush();
    var url = 'https://docs.google.com/spreadsheets/d/' + ss.getId() + '/export?format=pdf&gid=' + blatt.getSheetId() +
      '&size=A4&portrait=true&fitw=true&gridlines=false&printnotes=false&sheetnames=false&printtitle=false&pagenum=UNDEFINED' +
      '&top_margin=0.4&bottom_margin=0.4&left_margin=0.9&right_margin=0.9&horizontal_alignment=CENTER&r1=0&c1=0&r2=78&c2=31';
    var antwort = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    if (antwort.getResponseCode() !== 200) throw new Error('PDF-Export fehlgeschlagen (' + antwort.getResponseCode() + ')');
    return antwort.getBlob().setName(('0' + monat).slice(-2) + '.' + jahr + '_PRAE_' + String(name).replace(/[^\wäöüÄÖÜß -]/g, '').replace(/\s+/g, '_') + '.pdf');
  } finally {
    bilder.forEach(function (b) { try { b.remove(); } catch (x) { } });
    versteckt.forEach(function (v) { try { v.b.setWidth(v.w).setHeight(v.h); } catch (x) { } });
  }
}

/** Ordner PRAE/JJJJ/MM Monat im Vereins-Drive (wie die Postfach-Automatik). */
function appPraeOrdner_(jahr, monat) {
  var p = appOrdner_(DriveApp.getRootFolder(), APP_PRAE_ORDNER);
  var j = appOrdner_(p, String(jahr));
  return appOrdner_(j, ('0' + monat).slice(-2) + ' ' + APP_MONATE[monat - 1]);
}

function appPraeZeilen_(o) {
  return appZeilenWerte_(o, APP_TAB_PRAE, APP_KOPF_PRAE.length).map(function (z, i) {
    return { zeile: APP.R0 + i, name: String(z[0] || ''), email: appEmail_(z[1]), jahr: Number(z[2]), monat: Number(z[3]), status: String(z[4] || ''),
      summe: Number(z[5]) || 0, pdf: String(z[6] || ''), uebermittelt: z[7], von: String(z[8] || ''), am: z[9], grund: String(z[10] || ''),
      kassierAm: z[11], tokenHash: String(z[12] || ''), erledigt: z[13] };
  });
}

function appPraeZeileSchreiben_(o, name, email, jahr, monat, werte) {
  var s = appPraeTab_(o);
  var alt = appPraeZeilen_(o).filter(function (x) { return appNorm_(x.name) === appNorm_(name) && x.jahr === jahr && x.monat === monat; })[0];
  var z = alt ? alt.zeile : Math.max(s.getLastRow() + 1, APP.R0);
  if (!alt) s.getRange(z, 1, 1, 4).setValues([[name, email || '', jahr, monat]]);
  Object.keys(werte).forEach(function (k) { s.getRange(z, APP_KOPF_PRAE.indexOf(k) + 1).setValue(werte[k]); });
  return z;
}

/** Beim Übermitteln (App): Formular-PDF mit Unterschrift der Trainerin / des Trainers ablegen. → Hinweistext */
function appPraeEinreichungPdf_(b, ss, snap, jahr, monat) {
  var sig = appUnterschriftBlob_(b.unterschrift);
  var pdf = appPraeFormularPdf_(ss, snap, monat, jahr, sig, null, snap.name || b.name);
  var ordner = appPraeOrdner_(jahr, monat);
  var name = pdf.getName().replace(/\.pdf$/, '_eingereicht.pdf');
  var alt = ordner.getFilesByName(name);
  while (alt.hasNext()) alt.next().setTrashed(true);
  var f = ordner.createFile(pdf.setName(name));
  var o = SpreadsheetApp.openById(APP.OBMANN_ID);
  appPraeZeileSchreiben_(o, b.name, b.email, jahr, monat, { 'Status': APP_ST.UEB, 'Summe': snap.summe, 'PDF (Datei-ID)': f.getId(),
    'Übermittelt am': new Date(), 'Entschieden von': '', 'Entschieden am': '', 'Begründung': '', 'An Kassier am': '', 'Kassier-Token-Hash': '', 'Erledigt am': '' });
  return sig ? '' : ' Hinweis: Du hast noch keine Unterschrift hinterlegt – das Formular ist unsigniert (Profil, ganz unten: Meine Unterschrift).';
}

/** Obmann: alle übermittelten PRAE (offen) + Entscheidungen der letzten 3 Monate aus den Trainerdateien. */
function appPraeFreigaben_(b, a) {
  if (!appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Nur für Obmann / Vorstand.');
  var c = a.neu ? null : appCacheLesen_('praefrei');
  if (c) return c;
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), td = appTrainerDateien_(o), app = appPraeZeilen_(o);
  var grenze = new Date(); grenze.setMonth(grenze.getMonth() - 3);
  var liste = [], fehler = [], gelesen = appDateienLesen_(td.dateien, 'Übermittlungen!A2:J', 10);   // 0.9.55: alle Trainerdateien gleichzeitig
  Object.keys(td.dateien).forEach(function (k) {
    var name = td.namen[k];
    try {
      var zeilen;
      if (gelesen[k]) zeilen = gelesen[k].map(function (z) { return z.map(function (c, i) { return i === 3 || i === 9 ? appSerienDatum_(c.v) || c.v : c.v; }); });
      else {
        var s = SpreadsheetApp.openById(td.dateien[k]).getSheetByName('Übermittlungen');
        if (!s || s.getLastRow() < 2) return;
        zeilen = s.getRange(2, 1, s.getLastRow() - 1, 10).getValues();
      }
      zeilen.forEach(function (z) {
        var st = String(z[2] || ''), jahr = Number(z[0]), monat = Number(z[1]);
        if (!st || !jahr) return;
        if (st !== APP_ST.UEB && !(new Date(jahr, monat, 1) >= grenze)) return;
        var snap = {};
        try { snap = JSON.parse(z[5] || '{}'); } catch (x) { snap = {}; }
        var ap = app.filter(function (x) { return appNorm_(x.name) === k && x.jahr === jahr && x.monat === monat; })[0];
        liste.push({ name: name, jahr: jahr, monat: monat, status: z[9] ? APP_ST_UEBERW : st, summe: Number(z[4]) || 0,
          am: z[3] instanceof Date ? z[3].toISOString() : '', einsatztage: snap.einsatztage || Object.keys(snap.tage || {}).length,
          zweck: snap.zweck || '', rechnungen: (snap.rechnungen || []).length, begruendung: String(z[6] || ''),
          entschiedenVon: String(z[7] || ''), ueberwiesenAm: z[9] instanceof Date ? z[9].toISOString() : '',
          kassierAm: ap && ap.kassierAm instanceof Date ? ap.kassierAm.toISOString() : '', pdf: !!(ap && ap.pdf) });
      });
    } catch (x) { fehler.push(name); }
  });
  liste.sort(function (x, y) { return (x.status === APP_ST.UEB ? 0 : 1) - (y.status === APP_ST.UEB ? 0 : 1) || (y.jahr * 12 + y.monat) - (x.jahr * 12 + x.monat) || x.name.localeCompare(y.name, 'de'); });
  var r = { ok: true, liste: liste, fehler: fehler, kassier: !!appKassier_(o), stand: new Date().toISOString() };
  appCacheSchreiben_('praefrei', r);
  return r;
}

function appTrainerZu_(o, name) {
  var td = appTrainerDateien_(o), k = appNorm_(name);
  if (!td.dateien[k]) return null;
  var u = appAlleBenutzer_().filter(function (x) { return x.aktiv && (appNorm_(x.name) === k || x.trainerDatei === td.dateien[k]); })[0];
  return { name: td.namen[k], id: td.dateien[k], email: u ? u.email : '', unterschrift: u ? appAlleBenutzerUnterschrift_(u.zeile) : '' };
}

function appAlleBenutzerUnterschrift_(zeile) {
  var s = appTab_(APP.TAB_BENUTZER);
  return s.getMaxColumns() >= 12 ? String(s.getRange(zeile, 12).getValue() || '').trim() : '';
}

/** Formular als PDF (Base64) ansehen: Obmann jedes, Trainer:in das eigene. */
function appPraePdfAnsehen_(b, a) {
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), jahr = Number(a.jahr), monat = Number(a.monat);
  var name = appHatRolle_(b, 'obmann') && a.name ? String(a.name) : b.name;
  var t = appTrainerZu_(o, name);
  if (!t) return appFehler_('EINGABE', 'Trainerdatei nicht gefunden.');
  var ap = appPraeZeilen_(o).filter(function (x) { return appNorm_(x.name) === appNorm_(t.name) && x.jahr === jahr && x.monat === monat; })[0];
  var blob = null;
  if (ap && ap.pdf) { try { blob = DriveApp.getFileById(ap.pdf).getBlob(); } catch (x) { blob = null; } }
  if (!blob) {
    var ss = SpreadsheetApp.openById(t.id), st = appUebStatus_(ss, jahr, monat);
    if (!st.zeile) return appFehler_('STATUS', 'Für diesen Monat liegt keine Übermittlung vor.');
    var daten = appUebBlatt_(ss).getRange(st.zeile, 6).getValue(), snap;
    try { snap = JSON.parse(daten || '{}'); } catch (x) { return appFehler_('DATEI', 'Übermittlung ist beschädigt.'); }
    var lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try { blob = appPraeFormularPdf_(ss, snap, monat, jahr, appUnterschriftBlob_(t.unterschrift), null, snap.name || t.name); }
    finally { lock.releaseLock(); }
  }
  return { ok: true, name: blob.getName(), pdf: Utilities.base64Encode(blob.getBytes()) };
}

/** Kassier aus dem Tab Trainer (Spalte „Vereinsvorstand-Rolle“ = Kassier); Skripteigenschaft KASSIER_MAIL hat Vorrang (Test). */
function appKassier_(o) {
  var p = appEmail_(PropertiesService.getScriptProperties().getProperty('KASSIER_MAIL'));
  if (p) return { mail: p, name: 'Kassier' };
  var s = o.getSheetByName(APP.TAB_TRAINER);
  if (!s) return null;
  var r = s.getDataRange(), w = r.getDisplayValues(), v = r.getValues();
  for (var i = 0; i < w.length; i++) {
    var k = w[i].map(function (x) { return String(x).trim(); }), cr = k.indexOf('Vereinsvorstand-Rolle'), cm = k.indexOf('E-Mail'), cn = k.indexOf('Trainer:in');
    if (cr < 0 || cm < 0) continue;
    for (var j = i + 1; j < w.length; j++) {
      if (String(w[j][cr]).trim() !== 'Kassier') continue;
      var mail = appEmail_(v[j][cm]) || appEmail_(w[j][cm]);
      if (!mail) { try { mail = appEmail_(String(s.getRange(j + 1, cm + 1).getRichTextValue().getLinkUrl() || '').replace(/^mailto:/, '')); } catch (x) { } }
      if (mail) return { mail: mail, name: cn >= 0 ? String(w[j][cn]).trim() : 'Kassier' };
    }
    return null;
  }
  return null;
}

/** Obmann: freigeben (mit eigener Unterschrift, PDF an Kassier) oder zurückweisen (Begründung Pflicht). */
function appPraeEntscheiden_(b, a) {
  if (!appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Nur für Obmann / Vorstand.');
  var neu = a.neu === APP_ST.FREI ? APP_ST.FREI : a.neu === APP_ST.ZURUECK ? APP_ST.ZURUECK : '';
  if (!neu) return appFehler_('EINGABE', 'Ungültige Entscheidung.');
  var grund = String(a.grund || '').replace(/\s+/g, ' ').trim().slice(0, 500);
  if (neu === APP_ST.ZURUECK && !grund) return appFehler_('EINGABE', 'Bitte eine Begründung für die Trainerin / den Trainer eingeben.');
  var jahr = Number(a.jahr), monat = Number(a.monat);
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), t = appTrainerZu_(o, a.name);
  if (!t) return appFehler_('EINGABE', 'Trainerdatei nicht gefunden.');
  var titel = t.name + ' · ' + APP_MONATE[monat - 1] + ' ' + jahr;
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  var st, ss, u, snap = {}, summe = 0, kassierText = '';
  try {
    ss = SpreadsheetApp.openById(t.id);
    st = appUebStatus_(ss, jahr, monat);
    u = appUebBlatt_(ss);
    if (st.status !== APP_ST.UEB && !(neu === APP_ST.ZURUECK && st.status === APP_ST.FREI)) return appFehler_('STATUS', titel + ': Status ist „' + (st.status || 'nicht übermittelt') + '“.');
    if (String(u.getRange(st.zeile, 10).getValue()).trim()) return appFehler_('STATUS', titel + ' ist bereits überwiesen.');
    summe = Number(u.getRange(st.zeile, 5).getValue()) || 0;
    try { snap = JSON.parse(u.getRange(st.zeile, 6).getValue() || '{}'); } catch (x) { snap = {}; }
    u.getRange(st.zeile, 3).setValue(neu);
    u.getRange(st.zeile, 7, 1, 3).setValues([[grund, b.email, new Date()]]);
    appEingangSetzen_(o, t.name, jahr, monat, neu, grund, b.email);
    var werte = { 'Status': neu, 'Summe': summe, 'Entschieden von': b.name, 'Entschieden am': new Date(), 'Begründung': grund };
    if (neu === APP_ST.FREI && summe > 0) {
      var pdf = appPraeFormularPdf_(ss, snap, monat, jahr, appUnterschriftBlob_(t.unterschrift), appUnterschriftBlob_(b.unterschrift), snap.name || t.name);
      var ordner = appPraeOrdner_(jahr, monat), alt = ordner.getFilesByName(pdf.getName());
      while (alt.hasNext()) alt.next().setTrashed(true);
      var f = ordner.createFile(pdf);
      werte['PDF (Datei-ID)'] = f.getId();
      var k = appKassier_(o);
      if (k) {
        var token = appZufallsToken_();
        appKassierMail_(k, t.name, jahr, monat, summe, f.getBlob(), token);
        werte['An Kassier am'] = new Date();
        werte['Kassier-Token-Hash'] = appHash_(token);
        kassierText = ' Formular ging an ' + k.name + '.';
        if (typeof appKassaFreigabePush_ === 'function') { try { appKassaFreigabePush_(o, t.name, jahr, monat, summe); } catch (x) { console.log('Kassa-Push: ' + x); } }
      } else kassierText = ' Kein Kassier mit E-Mail im Tab „Trainer“ – PDF liegt im Vereins-Drive (PRAE/' + jahr + ').';
    }
    appPraeZeileSchreiben_(o, t.name, t.email, jahr, monat, werte);
  } finally {
    lock.releaseLock();
  }
  if (t.email) {
    try {
      MailApp.sendEmail({ to: t.email, name: APP.ABSENDER, subject: 'PRAE ' + APP_MONATE[monat - 1] + ' ' + jahr + ': ' + neu,
        body: 'Hallo ' + appVorname_(t.name) + ',\n\ndeine PRAE für ' + APP_MONATE[monat - 1] + ' ' + jahr + ' wurde ' + neu + '.' +
          (grund ? '\n\nBegründung: ' + grund + '\n\nDer Monat ist wieder freigeschaltet. Bitte korrigieren und erneut übermitteln.' : '\n\nSumme: ' + appEuro_(summe)) +
          '\n\nUSC Eugendorf Volleyball' });
    } catch (x) { console.log('Mail: ' + x); }
    appPushAn_([t.email], { titel: 'PRAE ' + neu, text: APP_MONATE[monat - 1] + ' ' + jahr + (grund ? ': ' + grund : ', ' + appEuro_(summe)), url: './#prae', tag: 'prae-' + jahr + '-' + monat });
  }
  CacheService.getScriptCache().remove('praefrei');
  appCacheNachSchreiben_(b);
  return { ok: true, text: titel + ' ' + neu + '.' + kassierText };
}

/** Zeile im Tab Eingang der Obmann-Datei mitziehen (sonst erst beim nächsten „Aktualisieren“). */
function appEingangSetzen_(o, name, jahr, monat, status, grund, von) {
  var s = o.getSheetByName('Eingang');
  if (!s || s.getLastRow() < 2) return;
  var w = s.getRange(2, 1, s.getLastRow() - 1, 4).getValues();
  for (var i = w.length - 1; i >= 0; i--) {
    if (appNorm_(w[i][0]) === appNorm_(name) && Number(w[i][1]) === jahr && Number(w[i][2]) === monat) {
      s.getRange(i + 2, 4).setValue(status);
      if (grund !== null) s.getRange(i + 2, 7, 1, 3).setValues([[grund || '', von || '', new Date()]]);
      return;
    }
  }
}

function appKassierUrl_(token) {
  return APP.APP_URL + 'kassier.html#' + token;   // hinter dem #: steht in keinem Serverprotokoll
}

function appKassierMail_(k, name, jahr, monat, summe, pdf, token) {
  var link = appKassierUrl_(token), titel = APP_MONATE[monat - 1] + ' ' + jahr;
  var text = 'Hallo ' + String(k.name).split(' ').slice(-1)[0] + ',\n\nder Obmann hat die PRAE von ' + name + ' für ' + titel + ' freigegeben.\n\n' +
    'Betrag: ' + appEuro_(summe) + '\nFormular: im Anhang\n\nNach der Überweisung bitte hier auf „erledigt“ tippen:\n' + link +
    '\n\nLiebe Grüße\nUSC Eugendorf Volleyball';
  var html = '<div style="font-family:Arial,sans-serif;font-size:15px;color:#111"><p>Hallo ' + appHtml_(String(k.name).split(' ').slice(-1)[0]) + ',</p>' +
    '<p>der Obmann hat die PRAE von <b>' + appHtml_(name) + '</b> für <b>' + titel + '</b> freigegeben.</p>' +
    '<p>Betrag: <b>' + appEuro_(summe) + '</b><br>Formular: im Anhang</p>' +
    '<p><a href="' + link + '" style="display:inline-block;background:#2E7D32;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:bold">' +
    'Überweisung erledigt</a></p><p style="color:#666;font-size:13px">Der Knopf öffnet eine Seite, auf der du die Überweisung bestätigst. ' +
    'Obmann und Trainer:in werden dann benachrichtigt.</p><p>Liebe Grüße<br>USC Eugendorf Volleyball</p></div>';
  MailApp.sendEmail({ to: k.mail, name: APP.ABSENDER, subject: 'PRAE zur Überweisung: ' + name + ' · ' + titel + ' · ' + appEuro_(summe),
    body: text, htmlBody: html, attachments: [pdf] });
}

/**
 * 0.9.129: Die Seite für den Kassier ist kassier.html auf GitHub Pages und spricht wie die App nur über doPost mit dem Server.
 * FESTE REGEL: In diesem Projekt kein HtmlService verwenden (tests/backend-sicherheit prüft das).
 */
function appKassierInfo_(token) {
  var info = appKassierEintrag_(token);
  if (!info) return appFehler_('LINK', 'Dieser Link ist ungültig oder abgelaufen.');
  return { ok: true, name: info.name, titel: info.titel, summe: appEuro_(info.summe), erledigt: info.erledigt };
}

/** Links aus älteren Mails (exec?kassier=…): nur noch der Hinweis auf die neue Seite. */
function appKassierUmzug_(token) {
  return ContentService.createTextOutput('Diese Seite ist umgezogen. Bitte diese Adresse kopieren und im Browser öffnen:\n\n' + appKassierUrl_(token.replace(/[^a-f0-9]/gi, '').slice(0, 80)))
    .setMimeType(ContentService.MimeType.TEXT);
}

var APP_KASSIER_TAGE = 60;   // so lange gilt der Link aus der Mail (0.9.129: vorher 180)
function appKassierEintrag_(token) {
  token = String(token || '').replace(/[^a-f0-9]/gi, '');
  if (token.length < 32) return null;
  var h = appHash_(token), o = SpreadsheetApp.openById(APP.OBMANN_ID);
  var p = appPraeZeilen_(o).filter(function (x) { return x.tokenHash === h; })[0];
  if (!p) return null;
  if (p.kassierAm instanceof Date && new Date() - p.kassierAm > APP_KASSIER_TAGE * 86400000) return null;
  return { o: o, p: p, name: p.name, summe: p.summe, titel: APP_MONATE[p.monat - 1] + ' ' + p.jahr,
    erledigt: p.erledigt instanceof Date ? Utilities.formatDate(p.erledigt, 'Europe/Vienna', 'dd.MM.yyyy HH:mm') : '' };
}

/** Knopf „Überweisung erledigt“ auf kassier.html. */
function appKassierErledigt_(token) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  var info;
  try {
    info = appKassierEintrag_(token);
    if (!info) return appFehler_('LINK', 'Dieser Link ist ungültig oder abgelaufen.');
    if (info.erledigt) return { ok: true, text: 'Bereits bestätigt (' + info.erledigt + ').' };
    var o = info.o, p = info.p, t = appTrainerZu_(o, p.name), jetzt = new Date();
    if (t) {
      var ss = SpreadsheetApp.openById(t.id), st = appUebStatus_(ss, p.jahr, p.monat);
      if (st.zeile && st.status === APP_ST.FREI) appUebBlatt_(ss).getRange(st.zeile, 10).setValue(jetzt).setNumberFormat('dd.MM.yyyy HH:mm');
    }
    appEingangSetzen_(o, p.name, p.jahr, p.monat, APP_ST_UEBERW, null, '');
    appPraeTab_(o).getRange(p.zeile, 5).setValue(APP_ST_UEBERW);
    appPraeTab_(o).getRange(p.zeile, 14).setValue(jetzt);
  } finally {
    lock.releaseLock();
  }
  var empf = appObmannMails_().concat(info.p.email ? [info.p.email] : []);
  appPushAn_(empf, { titel: 'PRAE überwiesen', text: info.name + ' · ' + info.titel + ' · ' + appEuro_(info.summe), url: './#prae', tag: 'prae-ueberwiesen' });
  empf.filter(function (e, i, a) { return e && a.indexOf(e) === i; }).forEach(function (e) {
    try {
      MailApp.sendEmail({ to: e, name: APP.ABSENDER, subject: 'PRAE überwiesen: ' + info.name + ' · ' + info.titel,
        body: 'Der Kassier hat die PRAE von ' + info.name + ' für ' + info.titel + ' (' + appEuro_(info.summe) + ') als überwiesen bestätigt.\n\nUSC Eugendorf Volleyball' });
    } catch (x) { console.log('Mail: ' + x); }
  });
  CacheService.getScriptCache().remove('praefrei');
  appZaehlerNeu_(['gen', 'bgen']);
  return { ok: true, text: '✓ Danke! Als überwiesen bestätigt. Obmann und ' + appVorname_(info.name) + ' sind informiert.' };
}


// ───────────────────────────── Hilfen ─────────────────────────────

function appText_(x, max) { return appOhneFormel_(String(x || '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max || 100)); }   // 0.9.129: nie eine Formel

/** TT.MM.JJJJ → Date (nur plausible Geburtsdaten / Daten). */
function appDeDatum_(t) {
  var m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(String(t || '').trim());
  if (!m) return null;
  var d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  if (d.getDate() !== Number(m[1]) || d.getMonth() !== Number(m[2]) - 1 || d.getFullYear() < 1920 || d > new Date()) return null;
  return d;
}

/** Telefonnummer normalisieren (+43 …) oder '' bei Unsinn. */
function appTelefon_(t) {
  var s = String(t || '').replace(/[^\d+]/g, '');
  if (/^00/.test(s)) s = '+' + s.slice(2);
  if (/^0/.test(s)) s = '+43' + s.slice(1);
  return /^\+\d{8,15}$/.test(s) ? s : '';
}


// ───────────────────────────── 9. Mitgliederkarten aus der Mitgliederliste ─────────────────────────────

/**
 * Obmann: für alle aktiven Mitglieder der Memberlist eine Mitgliedskarte anlegen.
 * – fehlende Mitglieds-IDs vergeben (Memberlist, Spalte „Mitglieds-ID“)
 * – je E-Mail-Adresse ein App-Zugang mit Rolle Spieler, „Spielt in“ = Kader, Mitglieds-ID(s). Geschwister mit gleicher Adresse: ein Eltern-Zugang,
 *   in dem die App je Kind umschaltet (0.9.8); eigener Zugang je Kind per Kind-QR möglich
 * – bestehende Zugänge ohne Mitglieds-ID werden verknüpft
 * Es wird nichts gesendet; anmelden können sich die Mitglieder dann mit E-Mail-Code. a.ausfuehren = false → nur Vorschau.
 */
function appKartenAnlegen_(b, a) {
  if (!appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Nur für Obmann / Vorstand.');
  var los = !!a.ausfuehren && !b.nurLesen;
  // 0.9.44: gleich mit abgleichen – geänderte E-Mail zuerst (sonst entstünde ein zweiter Zugang), danach „Spielt in“
  var ma = null;
  try { ma = appMailAbgleich_(los); } catch (x) { console.error('kartenAnlegen mail: ' + (x && x.message || x)); }
  var r = appKartenKern_(los);
  if (!r.ok) return r;
  try {
    var sp = appSpieltAbgleich_(!los);
    if (sp.geaendert) r.text += ' ' + sp.geaendert + '× „Spielt in“ an die Mitgliederliste ' + (los ? 'angepasst' : 'anzupassen') + '.';
    r.spielt = sp.geaendert;
  } catch (x) { console.error('kartenAnlegen spielt: ' + (x && x.message || x)); }
  if (ma) { if (ma.text) r.text += ' ' + ma.text + '.'; r.mail = ma.neu.length; }
  return r;
}

/** Kern von „Mitgliederkarten anlegen“ (ohne Rollenprüfung) – auch für den stündlichen Abgleich. los = false → nur zählen. */
function appKartenKern_(los) {
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), bl = appMemberBlatt_(o);
  if (!bl) return appFehler_('DATEI', 'Tab „Memberlist…“ nicht gefunden.');
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    // 0.9.13 (Basti 16.12.): auch Inaktive bekommen ID und Zugang – sie sehen in der App nur „Reaktivieren“
    var aktiv = appMitgliederAlle_(o).liste.filter(function (x) { return x.status === 'Aktiv' || x.status === 'Inaktiv'; });
    // 1) Mitglieds-IDs
    var ohneId = aktiv.filter(function (x) { return !x.id; });
    if (los && ohneId.length && bl.sp.id >= 0) {
      var n = bl.s.getLastRow() - bl.r0 + 1, spalte = bl.s.getRange(bl.r0, bl.sp.id + 1, n, 1), w = spalte.getValues(), max = 0;
      w.forEach(function (z) { var m = String(z[0]).match(/^M(\d+)$/); if (m) max = Math.max(max, Number(m[1])); });
      ohneId.forEach(function (x) { x.id = 'M' + ('000' + (++max)).slice(-4); w[x.zeile - bl.r0][0] = x.id; });
      spalte.setValues(w);
      appBeitrittAuto_(o, ohneId.filter(function (x) { return x.status === 'Aktiv'; }));   // 0.9.118: von Hand im Sheet ergänzte neue Mitglieder
    }
    // 2) App-Zugänge je E-Mail
    var gruppen = {}, ohneMail = [];
    aktiv.forEach(function (x) {
      var e = appEmail_(x.email);
      if (!e) { ohneMail.push(x.nachname + ' ' + x.vorname); return; }
      (gruppen[e] = gruppen[e] || []).push(x);
    });
    var benutzer = {};
    appAlleBenutzer_().forEach(function (u) { if (u.email) benutzer[u.email] = u; });
    var neu = [], verknuepft = 0, familien = 0, heute = Utilities.formatDate(new Date(), 'Europe/Vienna', 'dd.MM.yyyy');
    var s = appTab_(APP.TAB_BENUTZER);
    Object.keys(gruppen).sort().forEach(function (email) {
      var g = gruppen[email], kader = [];
      g.forEach(function (x) { x.kader.forEach(function (k) { if (kader.indexOf(k) < 0 && !APP_KEIN_KADER_RE.test(k)) kader.push(k); }); });
      var ids = g.map(function (x) { return x.id; }).filter(String).join(', ');
      if (g.length > 1) familien++;
      var u = benutzer[email];
      if (u) {
        // bestehende Zugänge: fehlende IDs mit gleicher E-Mail (Geschwister / Eltern) hinten anhängen
        var hat = appListe_(u.mitgliedsId), fehlt = appListe_(ids).filter(function (id) { return hat.indexOf(id) < 0; });
        if (!fehlt.length) return;
        verknuepft++;
        if (!los) return;
        s.getRange(u.zeile, 10).setValue(hat.concat(fehlt).join(', '));
        if (u.rollen.indexOf('spieler') >= 0 && !u.spielt.length) s.getRange(u.zeile, 9).setValue(kader.join(', '));
        return;
      }
      neu.push([true, g[0].nachname + ' ' + g[0].vorname, email, 'Spieler', '', '',
        'Mitgliedskarte aus Mitgliederliste ' + heute + (g.every(function (x) { return x.status === 'Inaktiv'; }) ? ' · inaktiv' : '') + (g.length > 1 ? ' · gleiche E-Mail: ' + g.map(function (x) { return x.vorname; }).join(', ') : ''),
        false, kader.join(', '), ids, APP_SICHTBAR_VORSTAND, '']);
    });
    if (los && neu.length) {
      appKopfSpalte_(s, 12, APP_KOPF_BENUTZER[11]);
      appKopfSpalte_(s, 11, APP_KOPF_BENUTZER[10]);
      appKopfSpalte_(s, 10, APP_KOPF_BENUTZER[9]);
      var z = Math.max(s.getLastRow() + 1, APP.R0);
      s.getRange(z, 1, neu.length, APP_KOPF_BENUTZER.length).setValues(neu);
      s.getRange(z, 1, neu.length, 1).insertCheckboxes();
      s.getRange(z, 8, neu.length, 1).insertCheckboxes();
    }
    if (los) appZaehlerNeu_(['gen', 'bgen']);
    var inaktivN = aktiv.filter(function (x) { return x.status === 'Inaktiv'; }).length;
    var r = { ok: true, vorschau: !los, aktiv: aktiv.length, inaktiv: inaktivN, idsNeu: ohneId.length, neu: neu.length, verknuepft: verknuepft, familien: familien,
      ohneMail: ohneMail.length, ohneMailNamen: ohneMail.slice(0, 30) };
    r.text = (los ? 'Erledigt: ' : 'Vorschau: ') + (aktiv.length - inaktivN) + ' aktive + ' + inaktivN + ' inaktive Mitglieder · ' + ohneId.length + ' neue Mitglieds-IDs · ' + neu.length + ' neue App-Zugänge'
      + (verknuepft ? ' · ' + verknuepft + ' bestehende Zugänge verknüpft' : '') + (familien ? ' · ' + familien + '× gleiche E-Mail (ein Eltern-Zugang, jedes Kind sagt über den Umschalter selbst zu/ab)' : '')
      + (ohneMail.length ? ' · ' + ohneMail.length + ' ohne E-Mail (nur ID, kein Zugang)' : '') + '.' + (los ? ' Es wurde nichts gesendet.' : '');
    return r;
  } finally {
    lock.releaseLock();
  }
}


// ───────────── 0.9.44: Mitgliederliste → App-Benutzer automatisch (Basti 19.12.) ─────────────
// Wer direkt im Sheet in der Memberlist ergänzt oder geändert wird, landet ohne Knopfdruck in der App. Stündlich aus AppViertelstunde:
//  1. neue Mitglieder (Aktiv/Inaktiv) → Mitglieds-ID + App-Zugang (wie „Mitgliederkarten anlegen“, es wird nichts gesendet)
//  2. „Spielt in“ an die Memberlist-Kader angleichen (appSpieltAbgleich_ aus 0.9.42, vorher nur täglich)
//  3. E-Mail in der Memberlist geändert → Zugang mit der alten Adresse auf die neue umstellen (nur wenn die neue noch frei ist).
//     Alte Adresse je Mitglieds-ID merkt sich die Skripteigenschaft ML_MAILS (JSON {id: E-Mail}); beim ersten Lauf wird nur gemerkt.

var APP_KEIN_KADER_RE = /^kein\s+aktiver\s+kader$/i;
var APP_ABGLEICH_MIN = 60;

function appAbgleichFaellig_() {
  var p = PropertiesService.getScriptProperties(), alt = Number(p.getProperty('ML_ABGLEICH_AM') || 0);
  if (Date.now() - alt < (APP_ABGLEICH_MIN - 1) * 60000) return false;
  p.setProperty('ML_ABGLEICH_AM', String(Date.now()));
  return true;
}

/** Stündlich (AppViertelstunde), auch von Hand im Editor ausführbar. Es wird nichts gesendet. */
function AppMitgliederAbgleich() {
  var out = {};
  APP_AKTION = 'abgleich'; APP_MEMO = {};   // frisch lesen (kein Vorrat aus dem Aufwärmen)
  out.mail = appMailAbgleich_(true);   // zuerst: sonst legt Schritt 1 für die neue Adresse einen zweiten Zugang an
  var k = appKartenKern_(true);
  out.karten = k.ok ? { idsNeu: k.idsNeu, neu: k.neu, verknuepft: k.verknuepft } : k;
  try { out.zusagen = appZusagenMail_(); } catch (x) { out.zusagen = 'Fehler: ' + (x && x.message || x); }   // 0.9.148
  try { out.spielt = appSpieltAbgleich_(false).geaendert; } catch (x) { out.spielt = 'Fehler: ' + (x && x.message || x); }
  try { out.ferienKader = appFerienKaderAbgleich_(); } catch (x) { out.ferienKader = 'Fehler: ' + (x && x.message || x); }   // 0.9.69
  try { out.mixed = appMixedVerknuepfen_(); } catch (x) { out.mixed = 'Fehler: ' + (x && x.message || x); }   // 0.9.111
  Logger.log(JSON.stringify(out));
  return out;
}

/**
 * 0.9.148 (Basti 2.1.): Zu-/Absagen unter einer Adresse, die zu keinem Zugang mehr gehört, auf den heutigen Zugang der Person umstellen
 * (sonst gehen Nachrichten an die alte Adresse). Nur bei einmaligem Namen und genau einem eigenen Zugang. → Anzahl Zeilen
 */
function appZusagenMail_() {
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), n = 0, lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var da = {}, zugang = {};
    appAlleBenutzer_().forEach(function (u) {
      if (!u.email) return;
      da[u.email] = true;
      var ids = appListe_(u.mitgliedsId);
      if (u.aktiv && ids.length === 1) (zugang[ids[0]] = zugang[ids[0]] || []).push(u);
    });
    var s = o.getSheetByName(APP_TAB_ZUSAGEN);
    appZeilenWerte_(o, APP_TAB_ZUSAGEN, APP_KOPF_ZUSAGEN.length).forEach(function (z, i) {
      var alt = appEmail_(z[4]);
      if (!alt || da[alt] || appIstGast_(alt)) return;
      var l = (zugang[appMitgliedNachName_(z[3])] || []).filter(function (u) { return appNameKey_(u.name) === appNameKey_(z[3]); });
      if (l.length !== 1) return;
      s.getRange(APP.R0 + i, 5).setValue(l[0].email);
      n++;
    });
    if (n) appZaehlerNeu_(['gen', 'bgen']);
  } finally {
    lock.releaseLock();
  }
  return n;
}

/** E-Mail-Änderungen aus der Memberlist in App-Benutzer Spalte C übernehmen. los = false → nur zählen. */
function appMailAbgleich_(los) {
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), ml = {};
  appMitgliederAlle_(o).liste.forEach(function (x) {
    if (x.id && (x.status === 'Aktiv' || x.status === 'Inaktiv') && appEmail_(x.email)) ml[x.id] = appEmail_(x.email);
  });
  var stand = appJsonProp_('ML_MAILS'), ersterLauf = !Object.keys(stand).length;
  var neu = [], konflikt = [];
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var s = appTab_(APP.TAB_BENUTZER), nutzer = appAlleBenutzer_(), mails = {};
    nutzer.forEach(function (u) { if (u.email) mails[u.email] = true; });
    nutzer.forEach(function (u) {
      if (!u.email || appIstGast_(u.email) || /@kind\.usce\.invalid$/.test(u.email)) return;
      var id = appListe_(u.mitgliedsId)[0], alt = stand[id], jetzt = ml[id];   // maßgeblich: eigene (erste) Karte des Zugangs
      if (!alt || !jetzt || alt === jetzt || u.email !== alt) return;
      if (mails[jetzt]) { konflikt.push(u.name + ' → ' + jetzt); return; }
      neu.push(u.name + ': ' + alt + ' → ' + jetzt);
      mails[jetzt] = true;
      if (los) s.getRange(u.zeile, 3).setValue(jetzt);
    });
    if (los) {
      appJsonPropSetzen_('ML_MAILS', ml);
      if (neu.length) appZaehlerNeu_(['gen', 'bgen']);
    }
  } finally {
    lock.releaseLock();
  }
  var teile = [];
  if (neu.length) teile.push(neu.length + '× App-Zugang auf die neue E-Mail aus der Mitgliederliste umgestellt');
  if (konflikt.length) teile.push(konflikt.length + '× neue E-Mail hat schon einen eigenen Zugang, bitte im Tab App-Benutzer zusammenführen: ' + konflikt.join(' · '));
  return { ok: true, ersterLauf: ersterLauf, neu: neu, konflikt: konflikt, text: teile.join(' · ') };
}


// ───────────────────────────── 11. Familie verknüpfen (Obmann) ─────────────────────────────

/**
 * Verknüpft zwei Mitgliedskarten (z. B. Papa ↔ Tochter) über App-Benutzer Spalte J:
 * Wer Karte A als eigene hat, bekommt B dazu, und umgekehrt (nur wo ein App-Zugang existiert).
 * Eigene Karte = erste ID in J, sonst die eindeutige aktive Zeile mit gleicher E-Mail. a.trennen entfernt die Verknüpfung.
 */
function appFamilieVerknuepfen_(b, a) {
  if (!appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Nur für Obmann / Vorstand.');
  var id1 = String(a.id1 || '').trim().toUpperCase(), id2 = String(a.id2 || '').trim().toUpperCase();
  if (!/^M\d+$/.test(id1) || !/^M\d+$/.test(id2) || id1 === id2) return appFehler_('EINGABE', 'Bitte zwei verschiedene Mitglieds-IDs angeben (z. B. M0012).');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), liste = appMitgliederAlle_(o).liste;
  var m1 = liste.filter(function (x) { return x.id === id1; })[0], m2 = liste.filter(function (x) { return x.id === id2; })[0];
  if (!m1 || !m2) return appFehler_('EINGABE', 'Mitglieds-ID ' + (!m1 ? id1 : id2) + ' steht nicht in der Mitgliederliste.');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var s = appTab_(APP.TAB_BENUTZER), geaendert = [];
    appAlleBenutzer_().forEach(function (u) {
      var ids = appListe_(u.mitgliedsId), eigen = ids[0];
      if (!eigen) {
        var gleich = liste.filter(function (x) { return x.status === 'Aktiv' && x.id && appEmail_(x.email) === u.email; });
        if (gleich.length === 1) { eigen = gleich[0].id; ids = [eigen]; }
      }
      var ander = eigen === id1 ? id2 : eigen === id2 ? id1 : '';
      if (!ander) return;
      var neu = a.trennen ? ids.filter(function (x) { return x !== ander; }) : ids.indexOf(ander) < 0 ? ids.concat([ander]) : ids;
      if (neu.join(', ') === appListe_(u.mitgliedsId).join(', ')) return;
      s.getRange(u.zeile, 10).setValue(neu.join(', '));
      geaendert.push(u.name);
    });
    if (!geaendert.length) {
      return { ok: true, geaendert: 0, text: a.trennen ? 'Es gab keine Verknüpfung zu entfernen.'
        : 'Keine Änderung: Entweder sind die Karten schon verknüpft oder keine der beiden Personen hat einen eigenen App-Zugang.' };
    }
    appZaehlerNeu_(['gen', 'bgen']);
    var n = function (x) { return x.vorname + ' ' + x.nachname; };
    return { ok: true, geaendert: geaendert.length,
      text: (a.trennen ? 'Verknüpfung entfernt: ' : 'Verknüpft: ') + n(m1) + ' ↔ ' + n(m2) + '. Geändert bei: ' + geaendert.join(', ') + '.' };
  } finally {
    lock.releaseLock();
  }
}


// ───────────────────────────── 12. Camp 2027 ─────────────────────────────
// Vorerst gesperrt (Skripteigenschaft CAMP_FREIGABE). Anmelden nur für Turnierkader (Basti 15.12.):
// Minis, Kleinfeld, U16 (alle), U18 (alle), U20, 2LLD, 3LLD. Zahlung über QR-Codes (camp/anzahlung.png, camp/restbetrag.png im Web).

// 0.9.47 (Basti 21.12.): alle Turnierkader dürfen mitfahren (Minis, Kleinfeld, alle U-Kader, 2LLD, 3LLD) – Hobby, Mixed und das Fördertraining KF+ nicht
var APP_CAMP_RE = /^(?!.*(hobby|mixed))(mini|kleinfeld|u\s*\d{2}|[23]\s*(ll\s*d|d\s*ll))/i;

/**
 * Camp-Einstellungen (Skripteigenschaft CAMP, JSON): freigegeben, plaetze, bis (Anmeldeschluss), info (alt, bis 0.9.87) und seit 0.9.88
 * von/tagBis (erster/letzter Tag), ort, kader, trainer (Namen), anKader/anTrainer (schon benachrichtigt), am (ausgeschrieben am).
 * Die Nachricht steht wegen der Größengrenze je Eigenschaft extra in CAMP_TEXT. Alle Tage als JJJJ-MM-TT.
 */
function appCampEinstellungen_() {
  var p = PropertiesService.getScriptProperties(), roh = p.getProperty('CAMP'), e = {};
  try { e = roh ? JSON.parse(roh) : {}; } catch (err) { e = {}; }
  if (e.freigegeben === undefined) e.freigegeben = p.getProperty('CAMP_FREIGABE') === 'ja';
  var l = function (x) { return Array.isArray(x) ? x.map(String) : []; }, t = function (x) { return String(x || ''); };
  return { freigegeben: !!e.freigegeben, plaetze: Number(e.plaetze) || 0, bis: t(e.bis), info: t(e.info), von: t(e.von), tagBis: t(e.tagBis), ort: t(e.ort),
    kader: appKaderNeu_(l(e.kader)), trainer: l(e.trainer), anKader: appKaderNeu_(l(e.anKader)), anTrainer: l(e.anTrainer), am: t(e.am) };
}

function appCampText_() { return PropertiesService.getScriptProperties().getProperty('CAMP_TEXT') || ''; }
function appCampTitel_(e) { return 'Camp ' + (e.von ? e.von.slice(0, 4) : '2027'); }
/** „Di 06.07.2027 – Sa 10.07.2027“ */
function appCampWann_(e) {
  if (!e.von) return '';
  var tag = function (iso) { var d = appDatum_(iso); return ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][d.getDay()] + ' ' + appDeText_(d); };
  return tag(e.von) + (e.tagBis && e.tagBis !== e.von ? ' – ' + tag(e.tagBis) : '');
}
/** Eine Zeile für Profil und Startseite; ohne Zeitraum gilt die alte Kurzinfo. */
function appCampZeile_(e) { return [appCampWann_(e), e.ort].filter(String).join(' · ') || e.info; }

function appCampFreigegeben_() { return appCampEinstellungen_().freigegeben; }

function appCampStand_(o, e) {
  var n = appMitgliederAlle_(o).liste.filter(function (x) { return x.status === 'Aktiv' && x.camp; }).length;
  var heute = Utilities.formatDate(new Date(), 'Europe/Vienna', 'yyyy-MM-dd');
  return { angemeldet: n, frei: e.plaetze ? Math.max(0, e.plaetze - n) : null, vorbei: !!(e.bis && e.bis < heute) };
}

function appCampInfo_(m) {
  if (!APP_MEMO._campKader) APP_MEMO._campKader = appCampEinstellungen_().kader;   // 0.9.88: vom Obmann gewählte Kader, sonst alle Turnierkader
  var wahl = APP_MEMO._campKader;
  return { berechtigt: m.kader.some(function (k) { k = String(k).trim(); return wahl.length ? wahl.indexOf(k) >= 0 : APP_CAMP_RE.test(k); }),
    angemeldet: !!m.camp, anzahlung: !!m.campAnz, rest: !!m.campRest };
}

/** Obmann: Camp-Anmeldung freigeben/sperren, Plätze, Anmeldeschluss und Kurzinfo festlegen. */
function appCampFreigabe_(b, a) {
  if (!appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Nur für Obmann / Vorstand.');
  var e = appCampEinstellungen_();
  if (a.wert !== undefined) e.freigegeben = !!a.wert;
  if (a.plaetze !== undefined) e.plaetze = Math.max(0, Math.min(500, Math.floor(Number(a.plaetze) || 0)));
  if (a.bis !== undefined) e.bis = /^\d{4}-\d{2}-\d{2}$/.test(String(a.bis)) ? String(a.bis) : '';
  if (a.info !== undefined) e.info = appText_(a.info, 300);
  if (e.freigegeben && (!e.plaetze || !e.bis)) return appFehler_('EINGABE', 'Zum Freigeben bitte Anzahl Plätze und Anmeldeschluss angeben.');
  PropertiesService.getScriptProperties().setProperty('CAMP', JSON.stringify(e));
  return { ok: true, freigegeben: e.freigegeben, camp: e, text: e.freigegeben ? 'Camp-Anmeldung ist für Mitglieder freigegeben.' : 'Gespeichert. Camp-Anmeldung ist gesperrt.' };
}

/** Hinweis für die Startseite: nur wenn freigegeben und eine eigene/verknüpfte Karte in einem gewählten Kader ist – oder man das Camp betreut. */
function appCampHinweis_(b) {
  var e = appCampEinstellungen_(), nichts = { ok: true, camp: null };
  if (!e.freigegeben || (e.tagBis && e.tagBis < appIso_(appHeute_()))) return nichts;
  var trainer = APP_ANSICHT === 'trainer', karten = [], o = appDatei_();
  if (trainer) {
    if (!appHatRolle_(b, 'trainer') || !e.trainer.some(function (n) { return appNorm_(n) === appNorm_(b.name); })) return nichts;
  } else {
    var r = appMeinMitglied_(o, b);
    karten = [r.m].concat(r.weitere || []).filter(function (x) { return x && appCampInfo_(x).berechtigt; })
      .map(function (x) { return { id: x.id, vorname: x.vorname, angemeldet: !!x.camp }; });
    if (!karten.length) return nichts;
  }
  var st = appCampStand_(o, e);
  return { ok: true, camp: { titel: appCampTitel_(e), plaetze: e.plaetze, frei: st.frei, bis: e.bis, info: appCampZeile_(e), text: appCampText_(), trainer: e.trainer,
    betreut: trainer, vorbei: st.vorbei, karten: karten } };
}

// ── 0.9.88 (Basti 25.12.): Der Obmann legt das Camp in der App an und schreibt es aus ──
// Obmann → Beiträge & Camp → Camp. Die gewählten Kader ergeben den Verteiler (aktive Mitglieder der Memberlist), Trainer:innen wählt er extra.
// „Ausschreiben“ öffnet die Anmeldung und verständigt per E-Mail (Vereinspostfach, Mitglieder in BCC) und Push. Jede Person nur einmal:
// Kommen später Kader oder Trainer:innen dazu, geht die Nachricht nur an sie.
// Google erlaubt im kostenlosen Konto rund 100 Empfänger am Tag, und die Anmeldecodes der App zählen mit. Was heute nicht mehr geht,
// wartet in der Skripteigenschaft CAMP_POST und geht über AppViertelstunde von selbst raus, sobald wieder Platz ist.

var APP_CAMP_RESERVE = 25;   // so viele E-Mails am Tag bleiben für Anmeldecodes frei

function appCampDarf_(b) { return appHatRolle_(b, 'obmann') && !b.nurLesen; }

function appCampTrainer_() {
  return appAlleBenutzer_().filter(function (u) { return u.aktiv && u.email && u.name && u.rollen.indexOf('trainer') >= 0; });
}

/** Aktive Mitglieder je Kader: { Kader: { E-Mail oder „–Zeile“: hat Adresse } } */
function appCampVerteiler_(o) {
  var v = appVerteilerAdressen_(o), r = {};
  Object.keys(v).forEach(function (k) { if (k !== 'all Members' && !APP_KEIN_KADER_RE.test(k)) r[k] = v[k]; });
  return r;
}

/** Alles für das Erstellen-Feld. Adressen verlassen den Server nicht: je Kader nur Nummern, damit die App doppelte Personen einmal zählt. */
function appCampPlan_(b) {
  if (!appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Nur für Obmann / Vorstand.');
  var o = appDatei_(), e = appCampEinstellungen_(), v = appCampVerteiler_(o), nr = {}, n = 0;
  var nummer = function (x) { if (nr[x] === undefined) nr[x] = n++; return nr[x]; };
  e.text = appCampText_();
  return { ok: true, camp: e, titel: appCampTitel_(e), kannSchreiben: appCampDarf_(b), angemeldet: appCampStand_(o, e).angemeldet, wartet: appCampPostLesen_().length,
    kaderListe: Object.keys(v).sort(function (x, y) { return x.localeCompare(y, 'de', { numeric: true }); }).map(function (k) {
      var alle = Object.keys(v[k]);
      return { name: k, vorschlag: APP_CAMP_RE.test(k), mail: alle.filter(function (x) { return v[k][x]; }).map(nummer), ohne: alle.filter(function (x) { return !v[k][x]; }).map(nummer) };
    }),
    trainerListe: appCampTrainer_().map(function (u) { return u.name; }).sort(function (x, y) { return x.localeCompare(y, 'de'); }), stand: new Date().toISOString() };
}

/** Eingaben prüfen und speichern. → Fehlerantwort oder { e } */
function appCampSetzen_(o, a, ausschreiben) {
  var e = appCampEinstellungen_(), heute = appIso_(appHeute_()), tag = function (x) { var d = x ? appIsoDatum_(x) : null; return d ? appIso_(d) : ''; };
  var f = function (t) { return appFehler_('EINGABE', t); };
  var von = tag(a.von), tagBis = tag(a.tagBis) || von, bis = tag(a.bis), text = String(a.text || '').replace(/\r\n?/g, '\n').trim();
  if ((a.von && !von) || (a.tagBis && !tag(a.tagBis)) || (a.bis && !bis)) return f('Ein Datum ist ungültig.');
  if (von && tagBis < von) return f('Der letzte Tag liegt vor dem ersten Tag.');
  if (von && bis && bis > von) return f('Der Anmeldeschluss muss vor dem Camp liegen.');
  if (text.length > 2500) return f('Die Nachricht ist zu lang (höchstens 2500 Zeichen).');
  var v = appCampVerteiler_(o), namen = {}, einmal = function (x, i, l) { return l.indexOf(x) === i; };
  appCampTrainer_().forEach(function (u) { namen[u.name] = true; });
  // Ein neues Camp nach dem Ende des alten: Anmeldung zu, alle dürfen wieder verständigt werden
  if (e.tagBis && e.tagBis < heute && von > e.tagBis) { e.freigegeben = false; e.anKader = []; e.anTrainer = []; e.am = ''; }
  e.von = von; e.tagBis = tagBis; e.bis = bis; e.info = '';
  e.ort = appText_(a.ort, 120); e.plaetze = Math.max(0, Math.min(500, Math.floor(Number(a.plaetze) || 0)));
  e.kader = (Array.isArray(a.kader) ? a.kader : []).map(String).filter(function (k) { return Object.prototype.hasOwnProperty.call(v, k); }).filter(einmal);
  e.trainer = (Array.isArray(a.trainer) ? a.trainer : []).map(String).filter(function (n) { return namen[n] === true; }).filter(einmal);
  if (ausschreiben || e.freigegeben) {
    if (!von) return f('Bitte angeben, wann das Camp ist.');
    if (von < heute && ausschreiben) return f('Das Camp liegt in der Vergangenheit.');
    if (!e.ort) return f('Bitte angeben, wo das Camp ist.');
    if (!e.plaetze) return f('Bitte angeben, wie viele sich anmelden können.');
    if (!bis) return f('Bitte den Anmeldeschluss angeben.');
    if (bis < heute && ausschreiben) return f('Der Anmeldeschluss ist schon vorbei.');
    if (!e.kader.length) return f('Bitte mindestens einen Kader wählen.');
    if (!text) return f('Bitte eine Nachricht schreiben.');
  }
  return { e: e, text: text, v: v };
}
function appCampSichern_(e, text) {
  var p = PropertiesService.getScriptProperties();
  p.setProperty('CAMP', JSON.stringify(e));
  if (text !== undefined) p.setProperty('CAMP_TEXT', text);
  delete APP_MEMO._campKader;
}

/** Speichern ohne Nachricht; a.offen = false schließt die Anmeldung, true öffnet sie wieder (nur nach dem Ausschreiben). */
function appCampSpeichern_(b, a) {
  if (!appCampDarf_(b)) return appFehler_('ROLLE', 'Das Camp legt der Obmann an.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), lock = LockService.getScriptLock(), r;
  lock.waitLock(20000);
  try {
    if (a.offen !== undefined) {
      var e = appCampEinstellungen_();
      if (a.offen && !e.am) return appFehler_('STATUS', 'Das Camp ist noch nicht ausgeschrieben.');
      e.freigegeben = !!a.offen;
      appCampSichern_(e);
      return { ok: true, text: e.freigegeben ? 'Die Anmeldung ist wieder offen.' : 'Die Anmeldung ist geschlossen. Bestehende Anmeldungen bleiben.' };
    }
    r = appCampSetzen_(o, a, false);
    if (!r.e) return r;
    appCampSichern_(r.e, r.text);
  } finally {
    lock.releaseLock();
  }
  return { ok: true, text: r.e.freigegeben ? 'Gespeichert. In der App sehen es alle sofort, eine neue Nachricht geht nicht raus.' : 'Entwurf gespeichert. Noch sieht ihn niemand.' };
}

/** Speichern, Anmeldung öffnen und alle verständigen, die noch keine Nachricht haben. */
function appCampAusschreiben_(b, a) {
  if (!appCampDarf_(b)) return appFehler_('ROLLE', 'Das Camp schreibt der Obmann aus.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), lock = LockService.getScriptLock(), e, schon, neu, post, n = { m: 0, t: 0 };
  lock.waitLock(20000);
  try {
    var r = appCampSetzen_(o, a, true);
    if (!r.e) return r;
    e = r.e; schon = { kader: e.anKader, trainer: e.anTrainer };
    neu = { kader: e.kader.filter(function (k) { return schon.kader.indexOf(k) < 0; }), trainer: e.trainer.filter(function (x) { return schon.trainer.indexOf(x) < 0; }) };
    var hat = {}, liste = [], trainer = appCampTrainer_();
    var dazu = function (art, mail) { if (!mail || hat[mail]) return; hat[mail] = true; liste.push([art, mail]); n[art]++; };
    trainer.forEach(function (u) { if (schon.trainer.indexOf(u.name) >= 0) hat[u.email] = true; });
    trainer.forEach(function (u) { if (neu.trainer.indexOf(u.name) >= 0) dazu('t', u.email); });
    schon.kader.forEach(function (k) { Object.keys(r.v[k] || {}).forEach(function (x) { hat[x] = true; }); });
    neu.kader.forEach(function (k) { Object.keys(r.v[k]).forEach(function (x) { if (r.v[k][x]) dazu('m', x); }); });
    // Erst vormerken, dann senden: Bricht etwas ab oder tippt jemand doppelt, bekommt trotzdem niemand zwei Nachrichten
    post = appCampPostLesen_().concat(liste);
    appCampPostSetzen_(post);
    e.freigegeben = true; e.am = e.am || new Date().toISOString();
    e.anKader = schon.kader.concat(neu.kader); e.anTrainer = schon.trainer.concat(neu.trainer);
    appCampSichern_(e, r.text);
  } finally {
    lock.releaseLock();
  }
  if (!neu.kader.length && !neu.trainer.length) return { ok: true, text: 'Gespeichert, die Anmeldung ist offen. Alle Gewählten haben die Nachricht schon bekommen.' };
  var rest = post.length;
  try { rest = appCampPostSenden_().offen; } catch (x) { console.error('Camp-Mails: ' + (x && x.stack || x)); }
  appCampPush_(o, b, e, neu, schon);
  return { ok: true, wartet: rest, text: 'Das Camp ist ausgeschrieben, die Anmeldung ist offen. Verteiler: ' + n.m + ' Mitglieder-Adressen, ' + n.t + ' Trainer:innen.' +
    (rest ? ' ' + rest + ' E-Mails warten noch, weil Google nur eine begrenzte Zahl am Tag erlaubt. Sie gehen von selbst raus, sobald wieder Platz ist.' : '') };
}

/** Push an Mitglieder der neuen Kader und an neu gewählte Trainer:innen; Fehler stören das Ausschreiben nie. */
function appCampPush_(o, b, e, neu, schon) {
  try {
    if (typeof pushKonto_ !== 'function' || !pushKonto_()) return;
    var suche = appBetroffene_(o), an = { m: [], t: [] };
    suche.alle.forEach(function (u) {
      if (u.email === b.email) return;
      if (u.rollen.indexOf('trainer') >= 0 && neu.trainer.indexOf(u.name) >= 0) { an.t.push(u.email); return; }
      if (u.rollen.length === 1 && (u.rollen[0] === 'gast' || u.rollen[0] === 'fan')) return;
      if (suche.spielt(u, neu.kader) && !suche.spielt(u, schon.kader)) an.m.push(u.email);
    });
    var titel = appCampTitel_(e), zeile = appCampZeile_(e), n = { url: './#start', tag: 'camp-' + e.von };
    appPushAn_(an.m, { titel: titel + ': Anmeldung offen', text: zeile + '. Anmeldung bis ' + appDeText_(appDatum_(e.bis)) + '.', url: n.url, tag: n.tag });
    appPushAn_(an.t, { titel: 'Du betreust das ' + titel, text: zeile, url: n.url, tag: n.tag });
  } catch (x) { console.error('Camp-Push: ' + (x && x.stack || x)); }
}

// Warteschlange: Liste aus [Art, E-Mail], Art 'm' = Mitglied, 't' = Trainer:in; auf mehrere Eigenschaften verteilt (Grenze 9 KB je Eigenschaft)
function appCampPostLesen_() {
  var p = PropertiesService.getScriptProperties(), l = [];
  for (var i = 0; i < 10; i++) {
    var roh = p.getProperty('CAMP_POST' + i);
    if (!roh) break;
    try { l = l.concat(JSON.parse(roh)); } catch (x) { console.error('CAMP_POST' + i + ' unlesbar'); }
  }
  return l;
}
function appCampPostSetzen_(l) {
  var p = PropertiesService.getScriptProperties();
  for (var i = 0; i < 10; i++) {
    var teil = l.slice(i * 100, i * 100 + 100);
    if (teil.length) p.setProperty('CAMP_POST' + i, JSON.stringify(teil)); else p.deleteProperty('CAMP_POST' + i);
  }
}

function appCampMailText_(e, art) {
  return (art === 't' ? 'Du bist als Trainer:in für das ' + appCampTitel_(e) + ' eingetragen. Diese Nachricht ging an die Mitglieder:\n\n' : '') + appCampText_() +
    '\n\nWann: ' + appCampWann_(e) + '\nWo: ' + e.ort + '\nPlätze: ' + e.plaetze + '\nAnmeldung bis: ' + appDeText_(appDatum_(e.bis)) + '\nFür: ' + e.kader.join(', ') +
    (e.trainer.length ? '\nTrainer:innen: ' + e.trainer.join(', ') : '') +
    (art === 't' ? '' : '\n\nAnmelden kannst du dich bzw. dein Kind in der Vereinsapp unter Profil:\n' + APP.APP_URL + '#profil');
}

/** Sendet, was wartet, soweit das Tageskontingent reicht. → { gesendet, offen } */
function appCampPostSenden_() {
  var lock = LockService.getScriptLock(), gesendet = 0;
  lock.waitLock(20000);
  try {
    var post = appCampPostLesen_(), e = appCampEinstellungen_();
    if (!post.length) return { gesendet: 0, offen: 0 };
    if (e.bis && e.bis < appIso_(appHeute_())) { appCampPostSetzen_([]); return { gesendet: 0, offen: 0 }; }   // Anmeldeschluss vorbei: nichts mehr nachschicken
    if (!e.freigegeben) return { gesendet: 0, offen: post.length };   // geschlossen: wartet, bis der Obmann wieder öffnet
    var platz = MailApp.getRemainingDailyQuota() - APP_CAMP_RESERVE, an = Session.getEffectiveUser().getEmail();
    while (post.length && platz >= 2) {
      var art = post[0][0], bcc = [], rest = [];   // eine Mail = Vereinsadresse + höchstens 49 in BCC, je Art getrennt
      post.forEach(function (x) { if (x[0] === art && bcc.length < Math.min(49, platz - 1)) bcc.push(x[1]); else rest.push(x); });
      appCampPostSetzen_(rest);
      try {
        MailApp.sendEmail({ to: an, bcc: bcc.join(','), subject: appCampTitel_(e) + ': ' + (art === 't' ? 'Du bist als Trainer:in dabei' : 'Anmeldung offen'), body: appCampMailText_(e, art), name: APP.ABSENDER });
      } catch (x) {
        appCampPostSetzen_(post);
        console.error('Camp-Mail: ' + (x && x.stack || x));
        break;
      }
      post = rest; gesendet += bcc.length; platz -= bcc.length + 1;
    }
    return { gesendet: gesendet, offen: post.length };
  } finally {
    lock.releaseLock();
  }
}

/** Mitglied meldet sich (oder ein Familienmitglied) zum Camp an bzw. ab: Spalte „Camp angemeldet“. */
function appCampAnmelden_(b, a) {
  if (!appCampFreigegeben_()) return appFehler_('GESPERRT', 'Die Camp-Anmeldung ist noch nicht freigegeben.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), r = appMeinMitglied_(o, b);
  var x = [r.m].concat(r.weitere || []).filter(function (y) { return y && y.id && y.id === String(a.id || ''); })[0];
  if (!x) return appFehler_('ROLLE', 'Diese Mitgliedskarte gehört nicht zu deinem Zugang.');
  if (!appCampInfo_(x).berechtigt) return appFehler_('ROLLE', 'Das Camp ist für diesen Kader nicht ausgeschrieben.');
  if (x.campAnz && !a.wert) return appFehler_('STATUS', 'Die Anzahlung ist schon verbucht. Abmelden bitte beim Obmann.');
  var e = appCampEinstellungen_(), st = appCampStand_(o, e);
  if (a.wert && !x.camp) {
    if (st.vorbei) return appFehler_('STATUS', 'Der Anmeldeschluss ist vorbei.');
    if (st.frei === 0) return appFehler_('STATUS', 'Das Camp ist leider ausgebucht.');
  }
  var bl = r.blatt;
  if (!bl || bl.sp.camp < 0) return appFehler_('DATEI', 'Spalte „Camp angemeldet“ nicht gefunden.');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    bl.s.getRange(x.zeile, bl.sp.camp + 1).setValue(!!a.wert);
  } finally {
    lock.releaseLock();
  }
  return { ok: true, text: x.vorname + (a.wert ? ' ist fürs Camp angemeldet.' : ' ist vom Camp abgemeldet.') };
}


// ───────────────────────────── 10. Spieler:innen-Ansicht selbst einschalten ─────────────────────────────

/** Trainer:in/Obmann schaltet für sich die Rolle Spieler ein (a.wert) oder aus. Danach in „Wo ich spiele“ die Gruppe wählen. */
function appSpielerRolle_(b, a) {
  var an = a.wert !== false;
  if (!an && !appHatRolle_(b, 'obmann') && !appHatRolle_(b, 'trainer')) return appFehler_('ROLLE', 'Die Spieler-Ansicht ist deine einzige Ansicht.');
  var rollen = b.rollen.filter(function (r) { return r !== 'spieler'; });
  if (an) rollen.push('spieler');
  var name = { obmann: 'Obmann', trainer: 'Trainer', spieler: 'Spieler' };
  appTab_(APP.TAB_BENUTZER).getRange(b.zeile, 4).setValue(rollen.map(function (r) { return name[r] || r; }).join(', '));
  appZaehlerNeu_(['gen', 'bgen']);
  return { ok: true, benutzer: appProfil_(appBenutzer_(b.email)),
    text: an ? 'Spieler-Ansicht eingeschaltet. Wähle unter Termine, wo du spielst.' : 'Spieler-Ansicht ausgeschaltet.' };
}


// ───────────────────────────── 13. News und Vereins-Veranstaltungen (0.9.3) ─────────────────────────────
//
// Tab „App-News“ in der Obmann-Datei, eine Zeile je Eintrag:
//   Art „Veranstaltung“ = Termin für alle (oder bestimmte Kader): steht im Kalender, in den Terminen und in den News,
//   Art „Info“ = nur News auf der Startseite (bis „Anzeigen bis“),
//   Art „Teamevent“ (0.9.78) = Veranstaltung, die Trainer:innen selbst für einen oder mehrere Kader anlegen (Titel = Beschreibung).
// Dazu kommen automatisch Hallensperren und Ferien der nächsten 14 Tage.

var APP_TAB_NEWS = 'App-News';
var APP_KOPF_NEWS = ['ID', 'Art', 'Titel', 'Datum', 'Von', 'Bis', 'Ort', 'Adresse', 'Beschreibung', 'Für', 'Anzeigen bis', 'Erstellt von', 'Erstellt am'];
var APP_NEWS_TAGE = 14;            // Sperren/Ferien so weit im Voraus als News
var APP_NEWS_VERANSTALTUNG = 30;   // Veranstaltungen so weit im Voraus als News (im Kalender immer)

function appNewsTab_(o) {
  // Fehlt der Tab oder das Vereinslayout (z. B. von Hand angelegt), wird Kopf/Layout gesetzt; Datenzeilen bleiben.
  var s = o.getSheetByName(APP_TAB_NEWS);
  if (s && String(s.getRange(1, 1).getValue()) === 'USC Eugendorf · ' + APP_TAB_NEWS) return s;
  return appBlatt_(o, APP_TAB_NEWS, 'News und Vereins-Veranstaltungen für die App (Art: Veranstaltung oder Info; Für: alle oder Kader mit Komma)',
    APP_KOPF_NEWS, [70, 110, 240, 95, 60, 60, 180, 220, 320, 160, 95, 170, 130]);
}

/** Datum aus Zelle (Date oder Text) → ISO; Uhrzeit (Date oder Text) → "HH:mm". */
function appZelleIso_(v) {
  if (v instanceof Date) return appIso_(v);
  var t = String(v || '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : appIsoAusDe_(t);
}
function appZelleZeit_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, 'Europe/Vienna', 'HH:mm');
  return appZeitText_(v);
}

function appNewsLesen_(o) { return appVorrat_('nw', function () { return appNewsFrisch_(o); }); }   // 0.9.62
function appNewsFrisch_(o) {
  return appZeilenWerte_(o, APP_TAB_NEWS, APP_KOPF_NEWS.length).map(function (z, i) {
    var fuer = String(z[9] || '').trim(), team = /^teamevent/i.test(String(z[1]).trim()), titel = String(z[2] || '').trim();
    return { zeile: APP.R0 + i, id: String(z[0] || '').trim(), art: /^info/i.test(String(z[1])) ? 'info' : 'veranstaltung',
      team: team, beschreibung: team ? titel : '', erstelltVon: String(z[11] || '').trim(),
      titel: team && titel ? 'Teamevent: ' + titel : titel, datum: appZelleIso_(z[3]), von: appZelleZeit_(z[4]), bis: appZelleZeit_(z[5]),
      ort: String(z[6] || '').trim(), adresse: String(z[7] || '').trim(), text: String(z[8] || '').trim(),
      alle: !fuer || /^alle/i.test(fuer), kader: /^alle/i.test(fuer) ? [] : appListe_(fuer), anzeigenBis: appZelleIso_(z[10]) };
  }).filter(function (n) { return n.id && n.titel && (n.datum || n.art === 'info'); });
}

/** Betrifft der Eintrag diese Person in dieser Ansicht? Obmann sieht alles. */
function appNewsFuer_(n, b, modus) {
  if (n.alle || modus === 'obmann') return true;
  if (n.team && modus === 'trainer' && appNorm_(n.erstelltVon) === appNorm_(b.name)) return true;   // 0.9.78: das selbst angelegte Teamevent, auch für fremde Kader
  var meine = modus === 'spieler' ? b.spielt : b.kader.concat(b.spielt);
  return n.kader.some(function (k) { return meine.indexOf(k) >= 0; });
}

/** Veranstaltungen als Termine (für appTermine_ und den Kalender-Abo). */
function appVeranstaltungsTermine_(o, b, ab, bis, modus, zusagen, pool) {
  var heute = appHeute_();
  return appNewsLesen_(o).filter(function (n) {
    if (n.art !== 'veranstaltung') return false;
    var d = appDatum_(n.datum);
    if (d < ab || d > bis) return false;
    // 0.9.109: Haupttrainer:innen der gewählten Kader sehen das Teamevent auch, wenn sie den Kader nicht unter „Meine Trainings“ ausgewählt haben (eingeladen werden sie ohnehin)
    return appNewsFuer_(n, b, modus) || (n.team && modus === 'trainer' && appTeameventUmtragen_(o, n, b));
  }).map(function (n) {
    var t = { id: 'V|' + n.id, typ: 'verein', datum: n.datum, tag: '', beginn: n.von, ende: n.bis || n.von, training: n.titel,
      kader: n.alle ? 'Alle' : n.kader.join(', '), ort: n.ort, adresse: n.adresse, halle: '', haupt: '', status: 'geplant', grund: '',
      hinweis: n.text, trainer: [], gefuehrtVon: '', assistenz: [], leitung: '', meins: true, grundAnzeige: '', meineFunktion: '' };
    t.vergangen = appDatum_(n.datum) < heute;
    if (n.team) {   // 0.9.78
      t.teamevent = n.beschreibung;
      if (modus !== 'spieler' && !t.vergangen && appTeameventMeins_(n, b)) t.kannTeamevent = true;
    }
    var zs = zusagen[t.id] || [];
    if (modus === 'spieler' || (modus === 'trainer' && appHatRolle_(b, 'spieler') && appNewsFuer_(n, b, 'spieler'))) {   // 0.9.81: Traineransicht nur, wenn man selbst dazugehört
      var meine = zs.filter(function (x) { return appMeineZeile_(x.email, x.name, b); })[0];
      t.meineAntwort = meine ? meine.antwort : '';
      t.meinKommentar = meine ? meine.kommentar : '';
      t.meinGrund = meine ? meine.grund : '';
      t.kannZusagen = !t.vergangen && !appTerminBegonnen_(t);
    }
    if (zs.length) t.zusagen = appZusagenListe_(zs, modus !== 'spieler');   // 0.9.81: Köpfe wie bei Trainings
    // 0.9.109 (Basti 26.12.): Teamevents wie Trainings – alle aus den gewählten Kadern ohne Antwort, von dort eintragen
    if (n.team && pool && modus !== 'spieler' && appDatum_(n.datum).getTime() >= heute.getTime() - APP_RUECKBLICK_TAGE * 86400000 && appTeameventUmtragen_(o, n, b)) {
      var frei = appPool_(o, t, zs, '', pool);
      if (frei && frei.length) t.pool = frei;
      if (zs.length || t.pool) t.kannUmtragen = true;
    }
    return t;
  });
}

/** Startseite: News der nächsten Tage (Veranstaltungen, Infos, Hallensperren, Ferien). a.ansicht = spieler/trainer/obmann */
function appNews_(b, a) {
  var modus = a.ansicht === 'obmann' && appHatRolle_(b, 'obmann') ? 'obmann' : a.ansicht === 'spieler' && appHatRolle_(b, 'spieler') ? 'spieler' : 'trainer';
  var o = appDatei_(), heute = appHeute_(), hIso = appIso_(heute);
  var grenze = appIso_(new Date(heute.getTime() + APP_NEWS_TAGE * 86400000));
  var grenzeV = appIso_(new Date(heute.getTime() + APP_NEWS_VERANSTALTUNG * 86400000));
  var liste = [];
  if (modus === 'obmann') appVorrat_('nt', function () { if (o.getSheetByName(APP_TAB_NEWS)) appNewsTab_(o); return true; });   // Kopf/Layout nur ab und zu prüfen
  appNewsLesen_(o).forEach(function (n) {
    if (!appNewsFuer_(n, b, modus)) return;
    var bisIso = n.anzeigenBis || n.datum || '';
    if (n.art === 'veranstaltung' ? (n.datum < hIso || n.datum > grenzeV) : (bisIso && bisIso < hIso)) return;
    liste.push({ id: n.id, art: n.art, team: n.team, titel: n.titel, datum: n.datum, von: n.von, bis: n.bis, ort: n.ort, adresse: n.adresse, text: n.text,
      fuer: n.alle ? 'Alle' : n.kader.join(', '), termin: n.art === 'veranstaltung' ? 'V|' + n.id : '', sortierung: n.datum || hIso });
  });
  // Hallensperren (zusammengefasst je Tag und Halle)
  var sperren = {};
  appTabZeilen_(o, 'Sperren', 5).forEach(function (z) {
    var d = appIsoAusDe_(z[0]);
    if (!d || d < hIso || d > grenze) return;
    var k = d + '|' + z[1];
    if (!sperren[k]) sperren[k] = { datum: d, halle: z[1], von: z[2], bis: z[3], grund: z[4] };
  });
  Object.keys(sperren).forEach(function (k) {
    var s = sperren[k];
    liste.push({ id: 'S|' + k, art: 'sperre', titel: 'Halle gesperrt: ' + (APP_HALLEN_NAME[s.halle] || s.halle), datum: s.datum,
      von: appZeitText_(s.von), bis: appZeitText_(s.bis), text: String(s.grund || '').replace(/^Sperre\s+\S+\s+[\d:–-]+:\s*/, ''), sortierung: s.datum });
  });
  appTabZeilen_(o, 'Ferien', 3).forEach(function (z) {
    var von = appIsoAusDe_(z[1]), bis = appIsoAusDe_(z[2]);
    if (!von || !bis || bis < hIso || von > grenze) return;
    liste.push({ id: 'F|' + von, art: 'ferien', titel: z[0], datum: von, datumBis: bis, text: 'Ferientrainings statt Regeltraining', sortierung: von < hIso ? hIso : von });
  });
  // 0.9.8: Absagen (Haupttrainer:in), offene Pflicht-Antworten, Buffet-Dienste
  var neu098 = appNews098_(o, b, modus), oben = neu098.filter(function (n) { return n.art === 'absage' || n.art === 'pflicht'; });
  liste = liste.concat(neu098.filter(function (n) { return oben.indexOf(n) < 0; }));
  liste.sort(function (x, y) { return String(x.sortierung).localeCompare(String(y.sortierung)); });
  try { liste = appInstaNews_(o).concat(liste); } catch (x) { console.error('Instagram-News: ' + appInstaOhneToken_(x && x.message || x)); }   // 0.9.49
  liste = oben.concat(liste);
  // 0.9.7: eigene PRAE-Stände (übermittelt, freigegeben/zurückgewiesen, überwiesen) je 7 Tage, ganz oben – nur Ansicht Trainer:in
  if (modus === 'trainer' && appHatRolle_(b, 'trainer')) liste = appPraeNews_(o, b).concat(liste);
  // 0.9.12: gemeldete Zahlungen ganz oben für den Obmann (bis er sie bestätigt)
  if (modus === 'spieler') { try { liste = appBeitragErinnerung_(o, b).concat(liste); } catch (x) { console.error('Beitrag-Erinnerung: ' + (x && x.stack || x)); } }
  try { liste = appKaderNeuNews_(o, b, modus).concat(liste); } catch (x) { console.error('Kader-News: ' + (x && x.stack || x)); }   // 0.9.47
  if (modus === 'obmann') { try { liste = appObmannInfoNews_().concat(liste); } catch (x) { console.error('Info-News: ' + (x && x.stack || x)); } }
  if (modus === 'obmann') { try { liste = appEinstiegNews_().concat(liste); } catch (x) { console.error('Einstieg-News: ' + (x && x.stack || x)); } }   // 0.9.139
  var aufgaben = modus === 'obmann' && a.aufgaben && !b.nurLesen;   // 0.9.84: stehen dann in „Zu erledigen“ statt in den News (ältere App-Versionen fragen nicht danach)
  if (modus === 'obmann' && !aufgaben) { try { liste = appReaktivNews_(o).concat(liste); } catch (x) { console.error('Reaktiv-News: ' + (x && x.stack || x)); } }
  if (modus === 'obmann' && !aufgaben) { try { liste = appZahlungNews_(o).concat(liste); } catch (x) { console.error('Zahlung-News: ' + (x && x.stack || x)); } }
  if (modus === 'obmann' && !aufgaben) { try { liste = appTrikotNews_(o).concat(liste); } catch (x) { console.error('Trikot-News: ' + (x && x.stack || x)); } }   // 0.9.74
  try { liste = appLiveNews_(o).concat(liste); } catch (x) { console.error('Live-News: ' + (x && x.stack || x)); }   // 0.9.16
  var r = { ok: true, news: liste.slice(0, 20), darfBearbeiten: modus === 'obmann' };
  if (aufgaben) {
    var roh = appAufgabenRoh_(o);
    r.aufgaben = appAufgabenListe_(roh);
    r.aufgabenJe = { damen: appAufgabenListe_(roh, 'damen'), mixed: appAufgabenListe_(roh, 'mixed') };   // 0.9.123
  }
  if (modus === 'trainer') { try { var vt = appVertretungFuer_(o, b); if (vt.length) r.vertretung = vt; } catch (x) { console.error('Vertretung: ' + (x && x.stack || x)); } }
  if (r.darfBearbeiten) r.kaderListe = Object.keys(appBekannteKader_(o)).sort(function (x, y) { return x.localeCompare(y, 'de'); });
  return r;
}

var APP_PRAE_NEWS_TAGE = 7;

/** PRAE-Meldungen der angemeldeten Person aus App-PRAE: jede Stufe bleibt 7 Tage im Feed. */
function appPraeNews_(o, b) {
  if (!o.getSheetByName(APP_TAB_PRAE)) return [];
  var jetzt = Date.now(), out = [];
  var dt = function (v) { var d = v instanceof Date ? v : (v ? new Date(v) : null); return d && !isNaN(d.getTime()) ? d : null; };
  appPraeZeilen_(o).forEach(function (x) {
    if (appNorm_(x.name) !== appNorm_(b.name) && !(x.email && x.email === b.email)) return;
    var mon = APP_MONATE[x.monat - 1] + ' ' + x.jahr, summe = x.summe ? appEuro_(x.summe) : '';
    var stufen = [
      { d: dt(x.uebermittelt), art: 'übermittelt', titel: 'PRAE ' + mon + ' übermittelt', text: [summe, 'wartet auf die Freigabe durch den Obmann'].filter(String).join(' · ') },
      { d: dt(x.am), art: /zurück/i.test(x.status) ? 'zurückgewiesen' : 'freigegeben',
        titel: 'PRAE ' + mon + (/zurück/i.test(x.status) ? ' zurückgewiesen' : ' freigegeben'),
        text: /zurück/i.test(x.status) ? (x.grund || 'Bitte korrigieren und neu übermitteln.') : [summe, 'geht an den Kassier'].filter(String).join(' · ') },
      { d: dt(x.erledigt), art: 'überwiesen', titel: 'PRAE ' + mon + ' überwiesen', text: summe }
    ];
    stufen.forEach(function (st, i) {
      if (!st.d || jetzt - st.d.getTime() > APP_PRAE_NEWS_TAGE * 864e5 || st.d.getTime() > jetzt + 864e5) return;
      if (i === 1 && !/freigegeben|zurück|überwiesen/i.test(x.status)) return;   // Entscheidung wieder offen (neu übermittelt)
      out.push({ id: 'P|' + x.jahr + '-' + x.monat + '|' + i, art: 'prae', stufe: st.art, titel: st.titel, datum: appIso_(st.d), text: st.text, sortierung: '', zeit: st.d.getTime() });
    });
  });
  out.sort(function (x, y) { return y.zeit - x.zeit; });
  out.forEach(function (n) { delete n.zeit; });
  return out;
}

var APP_HALLEN_NAME = { VSE: 'VS Eugendorf', MSE: 'MS Eugendorf', VSK: 'VS Kraiwiesen' };

/** Obmann: News bzw. Veranstaltung anlegen oder ändern (a.id gesetzt = ändern). */
function appNewsSpeichern_(b, a) {
  if (!appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Nur für den Obmann.');
  var art = a.art === 'info' ? 'Info' : 'Veranstaltung';
  var titel = String(a.titel || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  var datum = appIsoDatum_(a.datum), von = appZeitText_(a.von), bis = appZeitText_(a.bis);
  var anzeigenBis = a.anzeigenBis ? appIsoDatum_(a.anzeigenBis) : null;
  if (!titel) return appFehler_('EINGABE', 'Bitte einen Titel eingeben.');
  if (art === 'Veranstaltung' && (!datum || !von)) return appFehler_('EINGABE', 'Eine Veranstaltung braucht Datum und Beginn.');
  if (a.datum && !datum) return appFehler_('EINGABE', 'Datum ungültig.');
  if (a.anzeigenBis && !anzeigenBis) return appFehler_('EINGABE', '„Anzeigen bis“ ungültig.');
  if (von && bis && bis < von) return appFehler_('EINGABE', 'Das Ende liegt vor dem Beginn.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID);
  var bekannt = appBekannteKader_(o);
  var kader = Array.isArray(a.kader) ? a.kader.filter(function (k) { return bekannt[k]; }) : [];
  var fuer = a.alle !== false || !kader.length ? 'alle' : kader.join(', ');
  var s = appNewsTab_(o), lock = LockService.getScriptLock(), id;
  lock.waitLock(20000);
  try {
    var alt = a.id ? appNewsLesen_(o).filter(function (n) { return n.id === String(a.id); })[0] : null;
    if (a.id && !alt) return appFehler_('EINGABE', 'Eintrag nicht gefunden. Bitte neu laden.');
    if (alt && alt.team) return appFehler_('EINGABE', 'Teamevents änderst du im Termin mit dem Stift.');   // 0.9.78
    id = alt ? alt.id : 'N' + Utilities.getUuid().replace(/-/g, '').slice(0, 7);
    var zeile = alt ? alt.zeile : Math.max(s.getLastRow() + 1, APP.R0);
    var w = [id, art, titel, datum ? appDeText_(datum) : '', von, bis, String(a.ort || '').trim().slice(0, 80), String(a.adresse || '').trim().slice(0, 120),
      String(a.text || '').trim().slice(0, 600), fuer, anzeigenBis ? appDeText_(anzeigenBis) : '', b.name, new Date()];
    s.getRange(zeile, 1, 1, 11).setNumberFormat('@');   // Datum/Uhrzeit als Text, so wie eingegeben
    s.getRange(zeile, 1, 1, w.length).setValues([w]);
  } finally {
    lock.releaseLock();
  }
  appCacheNachSchreiben_(b);
  return { ok: true, id: id, text: (art === 'Info' ? 'News' : 'Veranstaltung') + (a.id ? ' geändert.' : ' angelegt.') };
}

/** Obmann: Eintrag löschen (Zeile leeren und entfernen). */
function appNewsLoeschen_(b, a) {
  if (!appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Nur für den Obmann.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), s = o.getSheetByName(APP_TAB_NEWS);
  var n = appNewsLesen_(o).filter(function (x) { return x.id === String(a.id || ''); })[0];
  if (!s || !n) return appFehler_('EINGABE', 'Eintrag nicht gefunden.');
  s.deleteRow(n.zeile);
  appCacheNachSchreiben_(b);
  return { ok: true, text: '„' + n.titel + '“ gelöscht.' };
}

// ── 0.9.78 (Basti 24.12.): Teamevents – alle Trainer:innen legen Termine wie „Weihnachtsfeier“ für einen oder mehrere Kader an ──
// Zeile im Tab App-News mit Art „Teamevent“. Kalender, Zu-/Absagen, Chat, News und Kalender-Abo laufen wie bei Veranstaltungen.
// Ändern und löschen: wer es angelegt hat, und der Obmann. Keine Stunden, keine Hallenprüfung (Ort ist freier Text).

function appTeameventDarf_(b) { return !b.nurLesen && (appHatRolle_(b, 'trainer') || appHatRolle_(b, 'obmann')); }
function appTeameventMeins_(n, b) { return appTeameventDarf_(b) && (appHatRolle_(b, 'obmann') || appNorm_(n.erstelltVon) === appNorm_(b.name)); }

/** 0.9.109: Zu-/Absagen anderer eintragen darf, wer das Teamevent angelegt hat, der Obmann und die Haupttrainer:innen der gewählten Kader. */
function appTeameventUmtragen_(o, n, b) {
  if (!appTeameventDarf_(b)) return false;
  if (appTeameventMeins_(n, b)) return true;
  var haupt = appKaderHaupt_(o), name = appNorm_(b.name);
  return n.kader.some(function (k) { return (haupt[k] || []).some(function (x) { return appNorm_(x) === name; }); });
}

/** Letzter wählbarer Tag: so weit zeigt der Kalender (31. August, mindestens 42 Tage). */
function appTeameventBis_() {
  var h = appHeute_(), ende = new Date(appSaisonBeginn_(h).getFullYear() + 1, 7, 31), min = new Date(h.getFullYear(), h.getMonth(), h.getDate() + 42);
  return ende > min ? ende : min;
}

/** a: id (leer = neu), beschreibung, datum, beginn, ende (optional), ort (optional), kader (Liste, mindestens einer). */
function appTeameventSpeichern_(b, a) {
  if (!appTeameventDarf_(b)) return appFehler_('ROLLE', 'Teamevents legen nur Trainer:innen und der Obmann an.');
  var text = String(a.beschreibung || '').replace(/\s+/g, ' ').trim().slice(0, 80), ort = String(a.ort || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  var datum = appIsoDatum_(a.datum), gueltig = /^([01]?\d|2[0-3]):[0-5]\d$/, von = gueltig.test(a.beginn) ? appZeitText_(a.beginn) : '', bis = gueltig.test(a.ende) ? appZeitText_(a.ende) : '';
  if (!text) return appFehler_('EINGABE', 'Bitte eine Beschreibung eingeben, z. B. Weihnachtsfeier.');
  if (!datum) return appFehler_('EINGABE', 'Bitte einen Tag wählen.');
  if (datum < appHeute_()) return appFehler_('EINGABE', 'Dieser Tag ist schon vorbei.');
  if (datum > appTeameventBis_()) return appFehler_('EINGABE', 'Teamevents gehen bis ' + appDeText_(appTeameventBis_()) + '.');
  if (!von) return appFehler_('EINGABE', 'Bitte den Beginn angeben.');
  if (a.ende && !bis) return appFehler_('EINGABE', 'Das Ende ist ungültig.');
  if (bis && bis <= von) return appFehler_('EINGABE', 'Das Ende muss nach dem Beginn liegen. Geht es über Mitternacht, lass das Ende leer.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), s = appNewsTab_(o), lock = LockService.getScriptLock(), id;
  lock.waitLock(20000);
  try {
    var alt = a.id ? appNewsLesen_(o).filter(function (n) { return n.team && n.id === String(a.id).replace(/^V\|/, ''); })[0] : null;
    if (a.id && !alt) return appFehler_('EINGABE', 'Teamevent nicht gefunden. Bitte neu laden.');
    var fehler = alt && appTeameventFest_(alt, b);
    if (fehler) return fehler;
    var bekannt = {}, kader = [];
    appTabZeilen_(o, 'Termine', 7).forEach(function (z) { appListe_(z[6]).forEach(function (k) { bekannt[k] = true; }); });
    if (alt) alt.kader.forEach(function (k) { bekannt[k] = true; });
    (Array.isArray(a.kader) ? a.kader : []).map(String).forEach(function (k) { if (bekannt[k] === true && kader.indexOf(k) < 0) kader.push(k); });
    if (!kader.length) return appFehler_('EINGABE', 'Bitte mindestens einen Kader wählen.');
    id = alt ? alt.id : 'N' + Utilities.getUuid().replace(/-/g, '').slice(0, 7);
    var zeile = alt ? alt.zeile : Math.max(s.getLastRow() + 1, APP.R0);
    if (zeile > s.getMaxRows()) s.insertRowsAfter(s.getMaxRows(), 20);
    var w = [id, 'Teamevent', text, appDeText_(datum), von, bis, ort, '', '', kader.join(', '), '', alt ? alt.erstelltVon : b.name, new Date()];
    s.getRange(zeile, 1, 1, 11).setNumberFormat('@');
    s.getRange(zeile, 1, 1, w.length).setValues([w]);
  } finally {
    lock.releaseLock();
  }
  appCacheNachSchreiben_(b);
  var neue = alt ? kader.filter(function (k) { return alt.kader.indexOf(k) < 0; }) : kader;
  if (neue.length) appTeameventEinladen_(o, b, { id: id, text: text, datum: datum, von: von, bis: bis, ort: ort }, neue, alt ? alt.kader : []);
  return { ok: true, id: 'V|' + id, text: 'Teamevent ' + (a.id ? 'geändert.' : 'angelegt.') };
}

/**
 * 0.9.79 (Basti 24.12.): Einladung als Push an Mitglieder und Haupttrainer:innen der Kader. Wer über schonDa (Kader von vorher)
 * bereits eingeladen ist, bekommt keine zweite Nachricht, die anlegende Person gar keine.
 */
function appTeameventEinladen_(o, b, t, kader, schonDa) {
  try {
    if (typeof pushKonto_ !== 'function' || !pushKonto_()) return;
    var suche = appBetroffene_(o), alle = suche.alle.filter(function (u) { return u.email !== b.email; }), haupt = appKaderHaupt_(o);
    var mitglied = function (u, ks) { return !(u.rollen.length === 1 && u.rollen[0] === 'gast') && suche.spielt(u, ks); };   // Schnupperer sehen nur Trainings
    var leitet = function (u, ks) { return ks.some(function (k) { return (haupt[k] || []).some(function (n) { return appNorm_(n) === appNorm_(u.name); }); }); };
    var an = { spieler: [], trainer: [] };
    alle.forEach(function (u) {
      if (mitglied(u, schonDa) || leitet(u, schonDa)) return;
      if (mitglied(u, kader)) an.spieler.push(u.email); else if (leitet(u, kader)) an.trainer.push(u.email);
    });
    var wann = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][t.datum.getDay()] + ', ' + appDeText_(t.datum).slice(0, 6) + (t.bis ? ' ' + t.von + '–' + t.bis : ' ab ' + t.von);
    var info = [wann, t.ort, 'von ' + b.name].filter(String).join(' · ');
    var n = { titel: 'Einladung zum Teamevent: ' + t.text, url: './#termine/' + encodeURIComponent('V|' + t.id), tag: 'teamevent-' + t.id };
    appPushAn_(an.spieler, { titel: n.titel, text: info + '. Bitte in der App zu- oder absagen.', url: n.url, tag: n.tag });
    appPushAn_(an.trainer, { titel: n.titel, text: info + ' · für ' + kader.join(', '), url: n.url, tag: n.tag });
  } catch (x) { console.error('Teamevent-Einladung: ' + (x && x.stack || x)); }
}

/** Darf diese Person das Teamevent noch ändern/löschen? → Fehlerantwort oder null. */
function appTeameventFest_(n, b) {
  if (!appTeameventMeins_(n, b)) return appFehler_('ROLLE', 'Das darf nur, wer das Teamevent angelegt hat, oder der Obmann.');
  if (appDatum_(n.datum) < appHeute_()) return appFehler_('STATUS', 'Vergangene Teamevents bleiben, wie sie sind.');
  return null;
}

function appTeameventLoeschen_(b, a) {
  if (!appTeameventDarf_(b)) return appFehler_('ROLLE', 'Teamevents löschen nur Trainer:innen und der Obmann.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var n = appNewsLesen_(o).filter(function (x) { return x.team && x.id === String(a.id || '').replace(/^V\|/, ''); })[0];
    if (!n) return appFehler_('EINGABE', 'Teamevent nicht gefunden. Bitte neu laden.');
    var fehler = appTeameventFest_(n, b);
    if (fehler) return fehler;
    o.getSheetByName(APP_TAB_NEWS).deleteRow(n.zeile);
  } finally {
    lock.releaseLock();
  }
  appCacheNachSchreiben_(b);
  return { ok: true, text: 'Teamevent gelöscht.' };
}

function appDeText_(d) {
  return ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + d.getFullYear();
}


// ═════════════════════════════ 0.9.8 Anwesenheit, Abmeldepflicht, Buffet-Schichtplan ═════════════════════════════
//
// Abmeldepflicht: Kader laut appPflichtKader_ (App.gs). Absage braucht dort einen Grund; die Haupttrainer:in
// (bzw. die Vertretung) sieht jede Absage auf der Startseite, bis das Training vorbei ist.
// Anwesenheit: je Kader seit 1. September, nur stattgefundene Trainings (Status geplant, keine Ferientrainings),
// gezählt aus den Zu-/Absagen: zugesagt = teilgenommen, abgesagt „Krank“ = krank, sonst abgesagt = abwesend,
// keine Antwort = ohne Rückmeldung (zählt als abwesend). Turniere aus dem Jahreskalender genauso.
// Buffet (Marianne, Rolle „Buffet“, oder Obmann): Heimspieltag mit Team ohne eigenes Turnier, Dienste mit Plätzen
// und Zeitfenster, Bringliste. Kids/Eltern tragen sich selbst ein, „Zufällig auffüllen“ teilt freie Dienstplätze
// aus dem Kader zu. Tabs „App-Buffet“ (ein Heimspiel je Zeile) und „App-Buffet-Einträge“ (eine Person je Zeile).

var APP_NEWS_ABSAGE_TAGE = 14;
var APP_NEWS_PFLICHT_TAGE = 7;

/** Start-News 0.9.8: Absagen (Haupttrainer:in), offene Pflicht-Antworten (Spieler:in), Buffet-Dienste. */
function appNews098_(o, b, modus) {
  var out = [];
  try {
    if (modus === 'trainer' && appHatRolle_(b, 'trainer')) out = out.concat(appAbsageNews_(o, b));
    if (modus === 'spieler') out = out.concat(appPflichtOffenNews_(o, b));
    out = out.concat(appBuffetNews_(o, b, modus));
  } catch (x) { console.error('News 0.9.8: ' + (x && x.stack || x)); }
  return out;
}

/** Trainingszeilen aus „Termine“ als Objekte (Spalten wie appTermine_). */
function appTermineRoh_(o, mitArchiv) {
  // 0.9.33: je Anfrage nur einmal lesen (die News riefen das bis zu 3× auf); nach dem Schreiben leert appCacheNachSchreiben_ APP_MEMO
  var mk = mitArchiv ? '_rohA' : '_roh';
  if (APP_MEMO.hasOwnProperty(mk)) return APP_MEMO[mk];
  var zeilen = appTabZeilen_(o, 'Termine', 15);
  var alt = mitArchiv ? appArchivZeilen_('Termine') : [];   // 0.9.38: Saison-Auswertungen mit Archiv (Archiv gewinnt bei gleicher ID)
  if (alt.length) {
    var ids = {};
    alt.forEach(function (z) { ids[z[0]] = true; });
    zeilen = alt.concat(zeilen.filter(function (z) { return !ids[z[0]]; }));
  }
  var funktionen = appVorrat_('fk', function () { return appTrainingsFunktionen_(o); });   // 0.9.125: mehrere Haupttrainer:innen
  return (APP_MEMO[mk] = zeilen.map(function (z) {
    return { id: z[0], datum: appIsoAusDe_(z[1]), tag: z[2], beginn: appZeitText_(z[3]), ende: appZeitText_(z[4]), training: z[5], kader: z[6], nurKader: appNurKader_(z[5], z[2], appZeitText_(z[3]), z[14]),
      haupt: z[9], hauptAlle: appTerminAusApp_(z[14]) ? [z[9]].filter(String) : appHauptAlle_(funktionen[appTrainingsSchluessel_(z[5], z[2], z[3])], z[9]), status: z[11] || 'geplant', ferien: APP_FERIEN_RE.test(z[14] || ''), mixedApp: APP_MIXED_RE.test(z[14] || ''), halle: z[8], quelle: APP_KEY_RE.test(z[14] || '') ? APP_KEY_QUELLE : APP_MIXED_RE.test(z[14] || '') ? APP_MIXED_QUELLE : '' };
  }).filter(function (t) { return t.id && t.datum; }));
}

/** Ist das Training schon vorbei (Ende erreicht)? */
function appTerminVorbei_(t) {
  var h = appIso_(appHeute_());
  if (t.datum !== h) return t.datum < h;
  return Utilities.formatDate(new Date(), 'Europe/Vienna', 'HH:mm') >= (t.ende || '23:59');
}

function appAbsageNews_(o, b) {
  var hIso = appIso_(appHeute_()), grenze = appIso_(new Date(appHeute_().getTime() + APP_NEWS_ABSAGE_TAGE * 864e5));
  var name = appNorm_(b.name), einsaetze = appEinsaetze_(o), zusagen = appZusagenLesen_(o), out = [];
  appTermineRoh_(o).forEach(function (t) {
    if (t.datum < hIso || t.datum > grenze || t.status !== 'geplant' || !appPflichtTraining_(t.training) || appTerminVorbei_(t)) return;
    var e = einsaetze[t.id] || {}, leitung = e.gefuehrtVon || t.haupt;
    if (appNorm_(leitung) !== name && t.hauptAlle.map(appNorm_).indexOf(name) < 0) return;
    (zusagen[t.id] || []).filter(function (x) { return x.antwort === 'ab'; }).forEach(function (x) {
      var g = [APP_ABSAGE_GRUENDE[x.grund] || '', x.kommentar].filter(String).join(': ');
      out.push({ id: 'A|' + t.id + '|' + x.email, art: 'absage', titel: 'Absage: ' + x.name, datum: t.datum, von: t.beginn, bis: t.ende,
        text: t.training + (g ? ' · ' + g : ''), termin: t.id, sortierung: '' });
    });
  });
  return out.sort(function (x, y) { return (x.datum + x.von).localeCompare(y.datum + y.von); });
}

/** Wird bei diesem Training an eine fehlende Antwort erinnert? → { pflicht, regel } oder null. Gilt für die Startseite und die Push-Erinnerung. */
function appFragtNachAntwort_(o, t) {
  if (t.status !== 'geplant' || appTerminBegonnen_(t)) return null;
  var pflicht = appPflichtTraining_(t.training), regel = appRegelFuer_(t.training), standard = appStandardFuer_(o, t);
  if (regel && regel.erinnerung === false && !pflicht) return null;   // 0.9.34: Haupttrainer:in will keine Erinnerung
  if (standard === 'zu' || (!pflicht && !regel && !standard)) return null;   // 0.9.67: 'zu' gilt automatisch als zugesagt
  return { pflicht: pflicht, regel: regel };
}

function appPflichtOffenNews_(o, b) {
  if (!b.spielt.length) return [];
  var hIso = appIso_(appHeute_()), grenze = appIso_(new Date(appHeute_().getTime() + APP_NEWS_PFLICHT_TAGE * 864e5));
  var grenze2 = appIso_(new Date(appHeute_().getTime() + 2 * 864e5));
  var zusagen = appZusagenLesen_(o), out = [];
  appTermineRoh_(o).forEach(function (t) {
    // 0.9.14: auch Trainings mit Anmeldefrist (Trainingsregel), dort ab 2 Tage vorher
    if (t.datum < hIso || t.datum > grenze) return;   // 0.9.33: erst billig filtern
    var f = appFragtNachAntwort_(o, t);
    if (!f) return;
    var pflicht = f.pflicht, regel = f.regel;
    if (!pflicht && t.datum > grenze2) return;
    if (!appTerminGruppen_(t).some(function (k) { return b.spielt.indexOf(k) >= 0; })) return;
    if ((zusagen[t.id] || []).some(function (x) { return appMeineZeile_(x.email, x.name, b); })) return;
    var frist = regel && Number(regel.frist) ? ' Anmeldefrist: ' + appMinText_(appWienMin_(t.datum, t.beginn) - Number(regel.frist) * 60) + ', danach zählt eine Zusage als Spätmeldung.' : '';
    out.push({ id: 'Z|' + t.id, art: 'pflicht', titel: 'Bitte zu- oder absagen: ' + t.training, datum: t.datum, von: t.beginn, bis: t.ende,
      text: (pflicht ? 'In deinem Kader gilt An-/Abmeldepflicht. Bei einer Absage bitte den Grund angeben.' : 'Damit das Training stattfindet, braucht es genug Anmeldungen.') + frist, termin: t.id, sortierung: '' });
  });
  return out.sort(function (x, y) { return (x.datum + x.von).localeCompare(y.datum + y.von); });
}

// ───────────── Anwesenheit ─────────────

function appNamensSchluessel_(n) { return appNorm_(n).split(' ').filter(String).sort().join(' '); }

/** Anwesenheit je Kader (Trainings + Turniere seit Saisonbeginn). Trainer:in: eigene Kader, Obmann: alle. */
function appAnwesenheit_(b, a) {
  var obmann = a.ansicht === 'obmann' && appHatRolle_(b, 'obmann');
  if (!obmann && !appHatRolle_(b, 'trainer')) return appFehler_('ROLLE', 'Nur für Trainer:innen und Obmann.');
  var o = appDatei_();
  var aktiv = appMitgliederAlle_(o).liste.filter(function (x) { return x.status === 'Aktiv'; });
  var erlaubt = null;
  if (!obmann) {
    erlaubt = appMeineKader_(o, b);
    var hk = appKaderHaupt_(o);
    Object.keys(hk).forEach(function (k) { if (hk[k].some(function (n) { return appNorm_(n) === appNorm_(b.name); })) erlaubt[k] = true; });
  }
  var zaehler = {};
  aktiv.forEach(function (x) { x.kader.forEach(function (k) { if (!erlaubt || erlaubt[k]) zaehler[k] = (zaehler[k] || 0) + 1; }); });
  var kaderListe = Object.keys(zaehler).sort(function (x, y) { return x.localeCompare(y, 'de', { numeric: true }); })
    .map(function (k) { return { name: k, anzahl: zaehler[k], pflicht: appPflichtKader_(k, o) }; });
  var r = { ok: true, obmann: obmann, kaderListe: kaderListe, stand: new Date().toISOString() };
  var kader = String(a.kader || '');
  if (!kader && !a.alle) return r;
  if (kader && !zaehler[kader]) return appFehler_('ROLLE', 'Diesen Kader siehst du nicht.');
  var heute = appHeute_(), daten = { ab: appIso_(appSaisonBeginn_(heute)), heute: appIso_(heute), aktiv: aktiv, zusagen: appZusagenLesen_(o, true), jk: appJkDaten_(o), o: o };
  // Basti 23.12.: Trainings in den Ferien zählen bei der Anwesenheit nicht – auch Hobby Kraiwiesen und selbst angelegte Mixed-Trainings
  var ferienTage = appTabZeilen_(o, 'Ferien', 3).map(function (z) { return { von: appIsoAusDe_(z[1]), bis: appIsoAusDe_(z[2]) }; }).filter(function (f) { return f.von && f.bis; });
  daten.trainings = appTermineRoh_(o, true).filter(function (t) {   // 0.9.38: ganze Saison inkl. Archiv
    return t.datum >= daten.ab && t.status === 'geplant' && !t.ferien && !APP_FERIEN_RE.test(t.training) && !(t.mixedApp && ferienTage.some(function (f) { return t.datum >= f.von && t.datum <= f.bis; })) && appTerminVorbei_(t);
  }).sort(function (x, y) { return (x.datum + x.beginn).localeCompare(y.datum + y.beginn); });
  aktiv.forEach(function (x) { x.anw = { s: appNamensSchluessel_(x.vorname + ' ' + x.nachname), e: appEmail_(x.email) }; });
  r.seit = daten.ab;
  // 0.9.58 (Basti 22.12.): alle Kader in einer Antwort – die App wechselt dann ohne weitere Anfrage
  if (a.alle) {
    r.alle = {};
    kaderListe.forEach(function (k) { r.alle[k.name] = appAnwesenheitKader_(daten, k.name); });
    return r;
  }
  r.kader = kader;
  r.pflicht = appPflichtKader_(kader, o);
  var e = appAnwesenheitKader_(daten, kader);
  ['trainings', 'turniere', 'letztesTraining', 'letztesTurnier'].forEach(function (f) { r[f] = e[f]; });
  r.personen = e.personen.map(function (p) {   // Fassung für Apps vor 0.9.58: Verlauf ausgeschrieben, neueste zuerst
    var mit = {};
    p.v.forEach(function (x) { mit[x[0]] = x; });
    var verlauf = [];
    for (var i = e.termine.length - 1; i >= p.ab; i--) {
      var t = e.termine[i], x = mit[i] || [i, 3, '', 0];
      verlauf.push({ d: t[1], b: t[2], f: t[0], n: t[3], a: x[1], g: x[2], s: !!x[3] });
    }
    return { name: p.name, tr: p.tr, tu: p.tu, ohneListe: p.ohneListe, kopf: p.kopf,
      verlauf: verlauf.sort(function (x, y) { return (y.d + y.b).localeCompare(x.d + x.b); }) };
  });
  return r;
}

/**
 * Auswertung eines Kaders. termine = [Feld (tr/tu), Datum, Beginn, Name] (erst Trainings, dann Turniere). Je Person v = nur die Antworten
 * [Nummer des Termins, Art (0 zugesagt, 1 krank, 2 abgesagt), Grund, spät]; alles ab Termin „ab“ ohne Eintrag = keine Antwort.
 */
function appAnwesenheitKader_(d, kader) {
  var trainings = d.trainings.filter(function (t) { return appListe_(t.kader).indexOf(kader) >= 0; });
  var turniere = d.jk.filter(function (j) { var x = appIso_(j.d); return x >= d.ab && x < d.heute && appListe_(j.kader).indexOf(kader) >= 0; })
    .map(function (j) { return { id: appTurnierId_(appIso_(j.d), kader), datum: appIso_(j.d), kader: kader, titel: j.bezeichnung || 'Turnier' }; });
  // Personen: aktive Mitglieder des Kaders; Antworten über Namen, sonst über die E-Mail (Eltern-Zugang)
  var personen = [], nachName = {}, nachMail = {}, anderswo = {}, termine = [];
  var dazu = function (p, s, e) {
    p.schluessel = s; p.tr = [0, 0, 0, 0]; p.tu = [0, 0, 0, 0]; p.v = []; p.ab = termine.length;
    personen.push(p);
    if (!nachName[s]) nachName[s] = p;
    if (e && !nachMail[e]) nachMail[e] = p;
    return p;
  };
  d.aktiv.forEach(function (x) {
    if (x.kader.indexOf(kader) >= 0) { dazu({ name: x.vorname + ' ' + x.nachname, kopf: appKopfNachId_(x.id, d.aktiv) }, x.anw.s, x.anw.e); return; }
    // 0.9.40 (Basti 19.12.): Nur wer dem gewählten Team zugeordnet ist. Wer im selben Training mittrainiert, aber in der
    // Memberlist einem anderen Kader angehört (z. B. 2LLD in Walters Training mit U18 T1), zählt hier nicht mit.
    anderswo['n:' + x.anw.s] = true;
    if (x.anw.e) anderswo['e:' + x.anw.e] = true;
  });
  var finden = function (z, t) {
    if (z.anwS === undefined) { z.anwS = appNamensSchluessel_(z.name); z.anwE = appEmail_(z.email); }
    var s = z.anwS, e = z.anwE, p = nachName[s] || (e && nachMail[e]);
    if (p) return p;
    if (anderswo['n:' + s] || (e && anderswo['e:' + e])) return null;   // gehört zu einem anderen Team
    if (t && appListe_(t.kader).length > 1) return null;                // gemeinsames Training: ohne Memberlist nicht zuordenbar
    // z. B. Erwachsene mit App-Zugang, die (noch) nicht in der Memberlist stehen (nur bei Trainings dieses einen Teams)
    return dazu({ name: z.name, ohneListe: true }, s, e);
  };
  var zaehlen = function (liste, feld) {
    liste.forEach(function (t) {
      var gesehen = {}, nr = termine.length;
      // 0.9.67: automatische Zusagen zählen als teilgenommen
      appZusagenVoll_(d.o, t, d.zusagen[t.id] || []).forEach(function (z) {
        var p = finden(z, feld === 'tr' ? t : null);
        if (!p || gesehen[p.schluessel]) return;
        gesehen[p.schluessel] = true;
        var i = z.antwort === 'zu' ? 0 : z.grund === 'krank' ? 1 : 2;
        p[feld][i]++;
        p.v.push([nr, i, i ? [APP_ABSAGE_GRUENDE[z.grund] || '', String(z.kommentar || '').trim()].filter(String).join(': ') : '', z.spaet ? 1 : 0]);
      });
      personen.forEach(function (p) { if (!gesehen[p.schluessel]) p[feld][3]++; });
      termine.push([feld, t.datum, t.beginn || '', t.training || t.titel || '']);
    });
  };
  zaehlen(trainings, 'tr');
  zaehlen(turniere, 'tu');
  return { trainings: trainings.length, turniere: turniere.length, letztesTraining: trainings.length ? trainings[trainings.length - 1].datum : '',
    letztesTurnier: turniere.length ? turniere[turniere.length - 1].datum : '', termine: termine,
    // Personen ohne Memberlist-Eintrag nur zeigen, wenn sie überhaupt geantwortet haben
    personen: personen.filter(function (p) { return !p.ohneListe || p.tr[3] < trainings.length || p.tu[3] < turniere.length; }).map(function (p) {
      return { name: p.name, tr: p.tr, tu: p.tu, ohneListe: !!p.ohneListe, kopf: p.kopf || null, ab: p.ab, v: p.v };
    }).sort(function (x, y) { return (y.tr[0] - x.tr[0]) || (y.tu[0] - x.tu[0]) || x.name.localeCompare(y.name, 'de'); }) };
}

// ───────────── Buffet-Schichtplan ─────────────

var APP_TAB_BUFFET = 'App-Buffet';
var APP_KOPF_BUFFET = ['ID', 'Datum', 'Anlass', 'Halle', 'Team', 'Dienste', 'Bringliste', 'Info', 'Erstellt von', 'Geändert am'];
var APP_TAB_BUFFET_E = 'App-Buffet-Einträge';
var APP_KOPF_BUFFET_E = ['Buffet-ID', 'Posten', 'Name', 'Notiz', 'E-Mail', 'Eingetragen von', 'Eingetragen am', 'Zufällig'];
// Vorlage nach Mariannes Buffeteinteilung (Kleinfeld 2026/27)
var APP_BUFFET_DIENSTE = ['4x Hallenaufbau | 09:00–10:00', '1x Bar und Kassa | 10:00–Schluss', '1x Crepes | 10:00–Schluss', '2x Pizzaiolo | 10:00–Schluss',
  '1x Elternteil | 09:30–14:00', '1x Elternteil | 14:00–Schluss', '4x Abbau | Ende Turnier–Schluss', '3x Ersatz'];
var APP_BUFFET_BRING = ['3x Kuchen', '3x Salat'];

function appBuffetOrga_(b) { return appHatRolle_(b, 'buffet') || (appHatRolle_(b, 'obmann') && !b.nurLesen); }

function appBuffetTab_(o) {
  return o.getSheetByName(APP_TAB_BUFFET) || appBlatt_(o, APP_TAB_BUFFET, 'Buffet-Schichtplan Heimspiele (aus der App). Dienste/Bringliste: eine Zeile je Posten, z. B. „4x Hallenaufbau | 09:00–10:00“',
    APP_KOPF_BUFFET, [70, 95, 220, 70, 110, 300, 160, 240, 150, 130]);
}
function appBuffetEintragTab_(o) {
  return o.getSheetByName(APP_TAB_BUFFET_E) || appBlatt_(o, APP_TAB_BUFFET_E, 'Wer welchen Buffet-Dienst übernimmt bzw. was mitbringt (aus der App)',
    APP_KOPF_BUFFET_E, [80, 240, 200, 180, 220, 160, 130, 80]);
}

/** „4x Hallenaufbau | 09:00–10:00“ → { anzahl, name, zeit, posten } */
function appBuffetPosten_(zeile, art) {
  var m = String(zeile || '').trim().match(/^(\d{1,2})\s*[x×]\s*([^|]+?)\s*(?:\|\s*(.*))?$/i);
  if (!m) return null;
  var name = m[2].trim().slice(0, 40), zeit = String(m[3] || '').trim().slice(0, 40);
  return { art: art, anzahl: Math.min(Math.max(Number(m[1]), 1), 20), name: name, zeit: zeit, posten: (art === 'bring' ? 'Bringen: ' : '') + name + (zeit ? ' · ' + zeit : '') };
}

function appBuffetLesen_(o) { return appVorrat_('bu', function () { return appBuffetFrisch_(o); }); }   // 0.9.62
function appBuffetFrisch_(o) {
  var eintraege = {};
  appZeilenWerte_(o, APP_TAB_BUFFET_E, APP_KOPF_BUFFET_E.length).forEach(function (z, i) {
    var id = String(z[0] || '').trim();
    if (!id || !String(z[2] || '').trim()) return;
    (eintraege[id] = eintraege[id] || []).push({ zeile: APP.R0 + i, posten: String(z[1]).trim(), name: String(z[2]).trim(), notiz: String(z[3] || '').trim(),
      email: appEmail_(z[4]), zufall: z[7] === true || /^(ja|true)$/i.test(String(z[7])) });
  });
  return appZeilenWerte_(o, APP_TAB_BUFFET, APP_KOPF_BUFFET.length).map(function (z, i) {
    var id = String(z[0] || '').trim(), datum = appZelleIso_(z[1]);
    if (!id || !datum) return null;
    var es = eintraege[id] || [];
    var posten = String(z[5] || '').split(/\n/).map(function (x) { return appBuffetPosten_(x, 'dienst'); })
      .concat(String(z[6] || '').split(/\n/).map(function (x) { return appBuffetPosten_(x, 'bring'); })).filter(Boolean);
    posten.forEach(function (p) {
      p.eintraege = es.filter(function (e) { return e.posten === p.posten; }).map(function (e) { return { name: e.name, notiz: e.notiz, email: e.email, zufall: e.zufall }; });
      p.frei = Math.max(p.anzahl - p.eintraege.length, 0);
    });
    return { zeile: APP.R0 + i, id: id, datum: datum, anlass: String(z[2] || '').trim(), halle: String(z[3] || '').trim().toUpperCase(), team: String(z[4] || '').trim(),
      info: String(z[7] || '').trim(), posten: posten, dienste: String(z[5] || ''), bring: String(z[6] || '') };
  }).filter(Boolean);
}

/** Namen, unter denen diese Person eingetragen sein kann: eigener Name + Kinder mit derselben E-Mail. */
function appBuffetMeineNamen_(o, b) {
  var s = {};
  s[appNamensSchluessel_(b.name)] = true;
  appMitgliederAlle_(o).liste.forEach(function (x) { if (appEmail_(x.email) === b.email) s[appNamensSchluessel_(x.vorname + ' ' + x.nachname)] = true; });
  return s;
}

function appBuffetBetrifft_(x, b, modus, kaderHaupt) {
  if (modus === 'obmann' || appHatRolle_(b, 'buffet')) return true;
  if (b.spielt.indexOf(x.team) >= 0) return true;
  if (modus === 'trainer') return b.kader.indexOf(x.team) >= 0 || (kaderHaupt[x.team] || []).some(function (n) { return appNorm_(n) === appNorm_(b.name); });
  return false;
}

/** Erste Uhrzeit im Schichtplan (für den Kalender). */
function appBuffetZeiten_(x) {
  var zeiten = [];
  x.posten.forEach(function (p) { (p.zeit.match(/\d{1,2}:\d{2}/g) || []).forEach(function (t) { zeiten.push(appZeitText_(t)); }); });
  zeiten.sort();
  return { von: zeiten[0] || '', bis: zeiten.length > 1 ? zeiten[zeiten.length - 1] : '' };
}

function appBuffetTermine_(o, b, ab, bis, modus) {
  var plan = appBuffetLesen_(o);
  if (!plan.length) return [];
  var heute = appHeute_(), kh = appKaderHaupt_(o), meine = null;
  return plan.filter(function (x) {
    var d = appDatum_(x.datum);
    return d >= ab && d <= bis && appBuffetBetrifft_(x, b, modus, kh);
  }).map(function (x) {
    if (!meine) meine = appBuffetMeineNamen_(o, b);
    var z = appBuffetZeiten_(x), ich = [];
    x.posten.forEach(function (p) { p.eintraege.forEach(function (e) { if (meine[appNamensSchluessel_(e.name)] || e.email === b.email) ich.push(e.name + ': ' + p.name + (p.zeit ? ' (' + p.zeit + ')' : '')); }); });
    var frei = x.posten.filter(function (p) { return p.art === 'dienst' && !/ersatz/i.test(p.name); }).reduce(function (s, p) { return s + p.frei; }, 0);
    return { id: 'B|' + x.id, typ: 'buffet', datum: x.datum, tag: '', beginn: z.von, ende: z.bis || z.von, training: 'Buffet: ' + (x.anlass || 'Heimspiel'),
      kader: x.team, ort: APP_HALLEN_NAME[x.halle] || x.halle, adresse: '', halle: '', haupt: '', status: 'geplant', grund: '',
      hinweis: (ich.length ? 'Eingeteilt: ' + ich.join(' · ') + '. ' : '') + (frei ? 'Noch ' + frei + ' Dienstplätze frei.' : 'Alle Dienste besetzt.'),
      trainer: [], gefuehrtVon: '', assistenz: [], leitung: '', meins: true, grundAnzeige: '', meineFunktion: '', vergangen: appDatum_(x.datum) < heute, buffet: x.id };
  });
}

function appBuffetNews_(o, b, modus) {
  var hIso = appIso_(appHeute_()), grenze = appIso_(new Date(appHeute_().getTime() + 30 * 864e5));
  return appBuffetTermine_(o, b, appDatum_(hIso), appDatum_(grenze), modus).map(function (t) {
    return { id: 'BN|' + t.buffet, art: 'buffet', titel: 'Buffet-Dienst ' + t.kader + (t.training.length > 8 ? ' · ' + t.training.slice(8) : ''), datum: t.datum,
      von: t.beginn, bis: t.ende !== t.beginn ? t.ende : '', ort: t.ort, text: t.hinweis, buffet: t.buffet, sortierung: t.datum };
  });
}

/** Schichtpläne für die Seite „Buffet“: Orga sieht alle (auch vergangene 30 Tage), sonst nur die eigenen Teams. */
function appBuffet_(b, a) {
  var o = appDatei_(), orga = appBuffetOrga_(b);
  var modus = a.ansicht === 'obmann' && appHatRolle_(b, 'obmann') ? 'obmann' : a.ansicht === 'spieler' ? 'spieler' : 'trainer';
  var heute = appHeute_(), ab = appIso_(new Date(heute.getTime() - 30 * 864e5)), hIso = appIso_(heute), kh = appKaderHaupt_(o);
  var meine = appBuffetMeineNamen_(o, b);
  var liste = appBuffetLesen_(o).filter(function (x) {
    return x.datum >= (orga || modus === 'obmann' ? ab : hIso) && (orga || appBuffetBetrifft_(x, b, modus, kh));
  });
  var mitglieder = null;
  liste.forEach(function (x) {
    x.vergangen = x.datum < hIso;
    x.kannEintragen = !x.vergangen && (orga || b.spielt.indexOf(x.team) >= 0);
    x.posten.forEach(function (p) {
      p.eintraege.forEach(function (e) {
        e.meins = e.email === b.email || !!meine[appNamensSchluessel_(e.name)];
        e.kannAustragen = !x.vergangen && (orga || e.email === b.email);
        delete e.email;
      });
    });
    if (orga) {
      mitglieder = mitglieder || appMitgliederAlle_(o).liste.filter(function (m) { return m.status === 'Aktiv'; });
      x.kader = mitglieder.filter(function (m) { return m.kader.indexOf(x.team) >= 0; }).map(function (m) { return m.vorname + ' ' + m.nachname; })
        .sort(function (p, q) { return p.localeCompare(q, 'de'); });
    }
    delete x.zeile;
  });
  liste.sort(function (x, y) { return x.datum.localeCompare(y.datum); });
  var r = { ok: true, orga: orga, buffets: liste, meinName: b.name, stand: new Date().toISOString() };
  // Namen zum Eintragen: eigener Name und Kinder mit derselben E-Mail
  var namen = [b.name];
  appMitgliederAlle_(o).liste.forEach(function (x) { if (x.status === 'Aktiv' && appEmail_(x.email) === b.email) namen.push(x.vorname + ' ' + x.nachname); });
  r.namen = namen.filter(function (n, i) { return namen.indexOf(n) === i; });
  if (orga) {
    r.kaderListe = Object.keys(appBekannteKader_(o)).sort(function (x, y) { return x.localeCompare(y, 'de', { numeric: true }); });
    // Turniere je Tag (Teams mit eigenem Turnier können nicht Buffet machen)
    r.turniere = {};
    appJkDaten_(o).forEach(function (j) { var d = appIso_(j.d); if (d >= hIso && j.kader) r.turniere[d] = (r.turniere[d] || []).concat(appListe_(j.kader)); });
    r.vorlage = { dienste: APP_BUFFET_DIENSTE.join('\n'), bring: APP_BUFFET_BRING.join('\n') };
    // 0.9.16: Heimspiele aus der Turnierplanung als Auswahl (Datum, Anlass, Halle)
    r.heimspiele = [];
    appJkDaten_(o).forEach(function (j) {
      var d = appIso_(j.d), ort = j.ort || appSpieltagOrt_(j.bezeichnung);
      if (d >= hIso && j.kader && appIstHeimOrt_(ort)) r.heimspiele.push({ datum: d, anlass: 'Heimspiel ' + j.kader + (j.bezeichnung ? ': ' + j.bezeichnung : ''), halle: /MS|Mittelschule|MSE/i.test(ort) ? 'MSE' : 'VSE', kader: appListe_(j.kader) });
    });
  }
  return r;
}

/** Hat das Team an diesem Tag ein eigenes Turnier? (auch „U14“ im Kalender für „U14 LK“) */
function appBuffetTeamBelegt_(o, iso, team) {
  var t = appNorm_(team);
  return appJkDaten_(o).some(function (j) {
    return appIso_(j.d) === iso && appListe_(j.kader).some(function (k) { k = appNorm_(k); return k === t || /^u/.test(k) && t.indexOf(k + ' ') === 0; });   // 0.9.138: nicht „3LLD“ für „3LLD LK“
  });
}

function appBuffetText_(t) {
  return String(t || '').split(/\n/).map(function (z) { return z.replace(/\s+/g, ' ').trim(); }).filter(String).slice(0, 20).join('\n');
}

/** Heimspiel anlegen/ändern (Orga) – a.aktion: speichern (Standard), eintragen, austragen, zufall. */
function appBuffetSpeichern_(b, a) {
  if (a.art === 'eintragen' || a.art === 'austragen') return appBuffetEintragen_(b, a);
  if (a.art === 'zufall') return appBuffetZufall_(b, a);
  if (!appBuffetOrga_(b)) return appFehler_('ROLLE', 'Den Buffet-Plan legen Marianne bzw. der Obmann an.');
  var datum = appIsoDatum_(a.datum);
  if (!datum) return appFehler_('EINGABE', 'Bitte ein gültiges Datum wählen.');
  if (datum < appHeute_()) return appFehler_('EINGABE', 'Das Datum liegt in der Vergangenheit.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), iso = appIso_(datum);
  var team = String(a.team || '').trim();
  if (!appBekannteKader_(o)[team]) return appFehler_('EINGABE', 'Bitte ein Team aus der Liste wählen.');
  if (appBuffetTeamBelegt_(o, iso, team)) return appFehler_('EINGABE', team + ' hat an diesem Tag ein eigenes Turnier. Bitte ein anderes Team wählen.');
  var dienste = appBuffetText_(a.dienste), bring = appBuffetText_(a.bring);
  var falsch = dienste.split('\n').concat(bring.split('\n')).filter(function (z) { return z && !appBuffetPosten_(z, 'dienst'); });
  if (falsch.length) return appFehler_('EINGABE', 'Bitte je Zeile „Anzahl x Dienst | Zeit“ schreiben, z. B. „4x Hallenaufbau | 09:00–10:00“. Nicht verstanden: ' + falsch[0]);
  if (!dienste) return appFehler_('EINGABE', 'Bitte mindestens einen Dienst eintragen.');
  var halle = String(a.halle || '').toUpperCase();
  if (halle && APP_HALLEN.indexOf(halle) < 0) halle = '';
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var s = appBuffetTab_(o), alle = appBuffetLesen_(o), id = String(a.id || ''), zeile = 0;
    if (id) {
      var alt = alle.filter(function (x) { return x.id === id; })[0];
      if (!alt) return appFehler_('EINGABE', 'Buffet nicht gefunden. Bitte neu laden.');
      zeile = alt.zeile;
    } else {
      var max = 0;
      appZeilenWerte_(o, APP_TAB_BUFFET, 1).forEach(function (z) { var m = String(z[0]).match(/^B(\d+)$/); if (m) max = Math.max(max, Number(m[1])); });
      id = 'B' + ('000' + (max + 1)).slice(-4);
      zeile = Math.max(s.getLastRow() + 1, APP.R0);
    }
    s.getRange(zeile, 1, 1, APP_KOPF_BUFFET.length).setValues([[id, datum, String(a.anlass || '').trim().slice(0, 80), halle, team, dienste, bring,
      String(a.info || '').trim().slice(0, 400), b.name, new Date()]]);
    s.getRange(zeile, 2).setNumberFormat('dd.MM.yyyy');
    s.getRange(zeile, 6, 1, 2).setWrap(true);
    appBuffetEintragTab_(o);
  } finally {
    lock.releaseLock();
  }
  appCacheNachSchreiben_(b);
  return { ok: true, id: id, text: 'Buffet gespeichert. ' + team + ' sieht den Schichtplan jetzt in Terminen und auf der Startseite.' };
}

function appBuffetLoeschen_(b, a) {
  if (!appBuffetOrga_(b)) return appFehler_('ROLLE', 'Löschen können Marianne bzw. der Obmann.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var x = appBuffetLesen_(o).filter(function (y) { return y.id === String(a.id || ''); })[0];
    if (!x) return appFehler_('EINGABE', 'Buffet nicht gefunden.');
    var e = o.getSheetByName(APP_TAB_BUFFET_E);
    if (e) appZeilenWerte_(o, APP_TAB_BUFFET_E, 1).map(function (z, i) { return String(z[0]).trim() === x.id ? APP.R0 + i : 0; })
      .filter(Boolean).reverse().forEach(function (z) { e.deleteRow(z); });
    o.getSheetByName(APP_TAB_BUFFET).deleteRow(x.zeile);
  } finally {
    lock.releaseLock();
  }
  appCacheNachSchreiben_(b);
  return { ok: true, text: 'Buffet gelöscht.' };
}

/** Selbst eintragen / austragen. a.id, a.posten, a.name (frei, z. B. „Mia + Alina“), a.notiz (z. B. Cakepops). */
function appBuffetEintragen_(b, a) {
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), orga = appBuffetOrga_(b);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var x = appBuffetLesen_(o).filter(function (y) { return y.id === String(a.id || ''); })[0];
    if (!x) return appFehler_('EINGABE', 'Buffet nicht gefunden. Bitte neu laden.');
    if (x.datum < appIso_(appHeute_())) return appFehler_('STATUS', 'Das Heimspiel ist schon vorbei.');
    if (!orga && b.spielt.indexOf(x.team) < 0) return appFehler_('ROLLE', 'Eintragen kann sich das Team ' + x.team + '.');
    var p = x.posten.filter(function (q) { return q.posten === String(a.posten || ''); })[0];
    if (!p) return appFehler_('EINGABE', 'Diesen Dienst gibt es nicht mehr. Bitte neu laden.');
    var s = appBuffetEintragTab_(o);
    var name = String(a.name || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    if (a.art === 'austragen') {
      var z = appZeilenWerte_(o, APP_TAB_BUFFET_E, APP_KOPF_BUFFET_E.length).map(function (w, i) { return { w: w, zeile: APP.R0 + i }; }).filter(function (y) {
        return String(y.w[0]).trim() === x.id && String(y.w[1]).trim() === p.posten && String(y.w[2]).trim() === name;
      })[0];
      if (!z) return appFehler_('EINGABE', 'Eintrag nicht gefunden. Bitte neu laden.');
      if (!orga && appEmail_(z.w[4]) !== b.email) return appFehler_('ROLLE', 'Austragen kann nur, wer sich eingetragen hat (oder Marianne).');
      s.deleteRow(z.zeile);
      appCacheNachSchreiben_(b);
      return { ok: true, text: name + ' ausgetragen.' };
    }
    if (!name) return appFehler_('EINGABE', 'Bitte einen Namen angeben.');
    if (p.frei <= 0) return appFehler_('VOLL', p.name + ' ist schon voll. Bitte einen anderen Dienst wählen.');
    if (p.eintraege.some(function (e) { return appNorm_(e.name) === appNorm_(name); })) return appFehler_('EINGABE', name + ' steht hier schon.');
    s.appendRow([x.id, p.posten, appOhneFormel_(name), appOhneFormel_(String(a.notiz || '').trim().slice(0, 60)), b.email, appOhneFormel_(b.name), new Date(), false]);
  } finally {
    lock.releaseLock();
  }
  appCacheNachSchreiben_(b);
  return { ok: true, text: name + ' eingetragen: ' + p.name + (p.zeit ? ' (' + p.zeit + ')' : '') + '.' };
}

/** Orga: freie Dienstplätze (ohne „Ersatz“ und Bringliste) zufällig mit Kids aus dem Team befüllen. */
function appBuffetZufall_(b, a) {
  if (!appBuffetOrga_(b)) return appFehler_('ROLLE', 'Zufällig einteilen können Marianne bzw. der Obmann.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), neu = [];
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var x = appBuffetLesen_(o).filter(function (y) { return y.id === String(a.id || ''); })[0];
    if (!x) return appFehler_('EINGABE', 'Buffet nicht gefunden. Bitte neu laden.');
    var schon = {};
    x.posten.forEach(function (p) { p.eintraege.forEach(function (e) { appListe_(e.name.replace(/\s*[\/+&]\s*|\s+und\s+/g, ',')).forEach(function (n) { schon[appNamensSchluessel_(n)] = true; }); }); });
    var pool = appMitgliederAlle_(o).liste.filter(function (m) { return m.status === 'Aktiv' && m.kader.indexOf(x.team) >= 0; })
      .map(function (m) { return { name: m.vorname + ' ' + m.nachname, email: appEmail_(m.email) }; })
      .filter(function (m) { return !schon[appNamensSchluessel_(m.name)]; });
    for (var i = pool.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
    var s = appBuffetEintragTab_(o), jetzt = new Date();
    x.posten.forEach(function (p) {
      if (p.art !== 'dienst' || /ersatz/i.test(p.name)) return;
      for (var k = 0; k < p.frei && pool.length; k++) {
        var m = pool.shift();
        neu.push([x.id, p.posten, m.name, '', m.email, b.name + ' (zufällig)', jetzt, true]);
      }
    });
    if (neu.length) s.getRange(Math.max(s.getLastRow() + 1, APP.R0), 1, neu.length, APP_KOPF_BUFFET_E.length).setValues(neu);
    var rest = x.posten.filter(function (p) { return p.art === 'dienst' && !/ersatz/i.test(p.name); }).reduce(function (q, p) { return q + p.frei; }, 0) - neu.length;
    appCacheNachSchreiben_(b);
    return { ok: true, anzahl: neu.length, text: neu.length ? neu.length + ' Plätze zufällig aus ' + x.team + ' befüllt' + (rest > 0 ? ', ' + rest + ' bleiben frei (zu wenige Kids im Kader).' : '.') : 'Keine freien Plätze oder keine Kids mehr übrig.' };
  } finally {
    lock.releaseLock();
  }
}

// ───────────── Geschwister: Umschalter im Eltern-Zugang + eigener QR-Zugang je Kind (Basti 15.12.: „Beides“) ─────────────
//
// Eltern-Zugang: App-Benutzer Spalte J hat mehrere Mitglieds-IDs. Die App zeigt in der Ansicht Mitglied einen Umschalter
// und schickt die gewählte ID als „fuer“ mit. Dann handelt der Zugang mit Name und Kadern dieses Kindes (Zusagen,
// Buffet, Mitgliedskarte). Zusagen werden je E-Mail UND Name gespeichert, Geschwister überschreiben sich nicht.
// Eigener QR-Zugang: Obmann oder Trainer:in des Kaders erzeugt je Kind einen einmaligen QR-Code (30 Tage). Wer ihn
// scannt, ist als dieses Kind angemeldet – ohne E-Mail (intern m0012@kind.usce.invalid, nie zustellbar).

var APP_KIND_DOMAIN = 'kind.usce.invalid';
var APP_KIND_QR_TAGE = 30;
var APP_KIND_ST = 'Kind-QR';

/** Kinder eines Eltern-Zugangs (nur bei 2+ Mitglieds-IDs): [{ id, name, vorname, kader }] – 10 min zwischengespeichert. */
function appKinderVon_(b) {
  var ids = appListe_(b.mitgliedsId);
  if (ids.length < 2) return [];
  var key = 'kinder:' + appHash_(ids.slice().sort().join(',') + '|' + appGen_());
  var c = appCacheLesen_(key);
  if (c) return c;
  var liste = appMitgliederAlle_(appDatei_()).liste;
  var r = ids.map(function (id) {
    var m = liste.filter(function (x) { return x.id === id; })[0];
    return m ? { id: id, name: m.nachname + ' ' + m.vorname, vorname: m.vorname, kader: m.kader, status: m.status } : null;
  }).filter(Boolean);
  CacheService.getScriptCache().put(key, JSON.stringify(r), 180);   // 0.9.105: kurz, die Memberlist dahinter ist selbst schon bis zu 10 Minuten vorgehalten
  return r;
}

/** Zugang handelt für das gewählte Kind (nur IDs aus Spalte J dieses Zugangs). */
function appKindWechseln_(b, id) {
  var ids = appListe_(b.mitgliedsId);
  if (ids.length < 2 || ids.indexOf(id) < 0) return;
  var k = appKinderVon_(b).filter(function (x) { return x.id === id; })[0];
  if (!k) return;
  b.kontoName = b.kontoName || b.name;   // 0.9.11: Name des Zugangs (Elternteil) merken – für Kind-QR im Profil
  b.name = k.name;
  b.vorname = k.vorname;
  if (k.kader.length) b.spielt = k.kader;
  b.mitgliedsId = [id].concat(ids.filter(function (x) { return x !== id; })).join(', ');
  b.kindAktiv = id;
}

// ── Wem gehört der Zugang? (0.9.18, erweitert 0.9.91 Basti 25.12.: Mama, Papa oder ich selbst) ──
// Je Zugang eine eigene Skripteigenschaft „EIN_<Hash der E-Mail>“ = { wer: mama|papa|eltern|kind, kinder: { Mitglieds-ID: Vorname }, am, fertig }.
// Früher standen alle gemeinsam in WER; eine Eigenschaft fasst nur 9 KB, das reicht nicht für alle Mitglieder. WER wird nur noch gelesen.
var APP_ELTERN_NAME = { mama: 'Mama', papa: 'Papa', eltern: 'Elternteil' };

function appEinKey_(email) { return 'EIN_' + appHash_(appEmail_(email)).slice(0, 24); }
/** Je Anfrage nur einmal lesen; frisch = am Vorrat vorbei. */
function appEinLesen_(email, frisch) {
  var k = appEinKey_(email), m = '#' + k;
  if (frisch || !APP_MEMO[m]) APP_MEMO[m] = appJsonProp_(k);
  return APP_MEMO[m];
}
/** Eintrag ändern (unter Sperre): f bekommt den alten Stand und ändert ihn. */
function appEinAendern_(email, f) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var e = appEinLesen_(email, true);
    f(e);
    e.am = Utilities.formatDate(new Date(), 'Europe/Vienna', 'yyyy-MM-dd');
    appJsonPropSetzen_(appEinKey_(email), e);
    return e;
  } finally { lock.releaseLock(); }
}

/** 'eltern' | 'kind' | '' */
function appWer_(email) {
  var wer = appEinLesen_(email).wer || (appJsonProp_('WER')[appEmail_(email)] || {}).wer || '';
  return APP_ELTERN_NAME[wer] ? 'eltern' : wer;
}

/** Bestätigtes Elternteil: { wer, name, kinder: [{ id, vorname }] } oder null. Es zählen nur Kinder, die (noch) mit dem Zugang verknüpft sind. */
function appEltern_(b) {
  if (!b || b.fan || !b.email || !b.mitgliedsId) return null;
  var e = appEinLesen_(b.email), ids = appListe_(b.mitgliedsId);
  if (!APP_ELTERN_NAME[e.wer]) return null;
  var kinder = Object.keys(e.kinder || {}).filter(function (id) { return ids.indexOf(id) >= 0; }).map(function (id) { return { id: id, vorname: e.kinder[id] }; });
  return kinder.length ? { wer: e.wer, name: APP_ELTERN_NAME[e.wer], kinder: kinder } : null;
}

function appWerSetzen_(b, a) {
  var wer = String(a.wer || '');
  if (wer !== 'kind' && !APP_ELTERN_NAME[wer]) return appFehler_('EINGABE', 'Bitte Elternteil oder Kind wählen.');
  if (String(b.email).indexOf('@' + APP_KIND_DOMAIN) > 0) wer = 'kind';
  appEinAendern_(b.email, function (e) { e.wer = wer; if (wer === 'kind') delete e.kinder; });
  return { ok: true, wer: appWer_(b.email), benutzer: appProfil_(b) };
}

// ── 0.9.91 (Basti 25.12.): Erster Einstieg – Elternteil nennt den Namen des Kindes ──
// Geprüft wird nur gegen Mitglieder, die unter GENAU dieser E-Mail-Adresse stehen (oder schon mit dem Zugang verknüpft sind). Alles andere
// bekommt immer dieselbe Antwort: So lässt sich weder ein fremdes Kind verknüpfen noch herausfinden, wer im Verein ist.

var APP_EIN_ANFRAGEN = 'EIN_ANFRAGEN', APP_EIN_MAX = 30, APP_EIN_JE_ZUGANG = 3;

/** Höchstens ein Buchstabe falsch, fehlend, zu viel oder zwei benachbarte vertauscht. */
function appFastGleich_(x, y) {
  if (x === y) return true;
  if (Math.min(x.length, y.length) < 4 || Math.abs(x.length - y.length) > 1) return false;
  var i = 0; while (i < x.length && x[i] === y[i]) i++;
  var rx = x.slice(i), ry = y.slice(i);
  return rx.slice(1) === ry.slice(1) || rx.slice(1) === ry || rx === ry.slice(1) || (rx[0] === ry[1] && rx[1] === ry[0] && rx.slice(2) === ry.slice(2));
}
/** Mitglieder, zu denen der eingegebene Name passt: erst genau, sonst mit kleinem Tippfehler. Der Vorname muss dabei sein. */
function appNamenTreffer_(liste, name) {
  var worte = appShopWorte_(name);
  if (!worte.length) return [];
  var suche = function (gleich) {
    return liste.filter(function (m) {
      var vor = appShopWorte_(m.vorname), alle = vor.concat(appShopWorte_(m.nachname)), da = function (l) { return function (w) { return l.some(function (x) { return gleich(x, w); }); }; };
      return worte.every(da(alle)) && worte.some(da(vor));
    });
  };
  var genau = suche(function (x, y) { return x === y; });
  return genau.length ? genau : suche(appFastGleich_);
}

/** Aktive Mitglieder, die zu diesem Zugang gehören: verknüpft oder mit derselben E-Mail in der Mitgliederliste. */
function appEinKandidaten_(o, u) {
  var ids = appListe_(u.mitgliedsId);
  return appMitgliederAlle_(o).liste.filter(function (m) { return m.id && m.status === 'Aktiv' && (ids.indexOf(m.id) >= 0 || appEmail_(m.email) === u.email); });
}
function appEinZugang_(b) {
  if (b.fan || !b.mitgliedsId || !appHatRolle_(b, 'spieler') || String(b.email).indexOf('@' + APP_KIND_DOMAIN) > 0) return null;
  return appAlleBenutzer_(true).filter(function (x) { return x.aktiv && x.email === b.email; })[0] || null;
}

/** Kind fest mit dem Elternteil verknüpfen: Mitglieds-ID am Zugang, Vermerk als Elternteil, Fan des Kindes. → frisches Profil */
function appElternVerknuepfen_(email, m, wer) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var u = appAlleBenutzer_(true).filter(function (x) { return x.aktiv && x.email === email; })[0];
    if (!u) return null;
    var ids = appListe_(u.mitgliedsId);
    if (ids.indexOf(m.id) < 0) appTab_(APP.TAB_BENUTZER).getRange(u.zeile, 10).setValue(ids.concat([m.id]).join(', '));
  } finally { lock.releaseLock(); }
  appEinAendern_(email, function (e) { e.wer = wer; e.kinder = e.kinder || {}; e.kinder[m.id] = m.vorname; });
  appZaehlerNeu_(['gen', 'bgen:bn']);
  APP_MEMO = {};
  var b = appBenutzerAus_(appBenutzerZeilenLesen_(), email);
  if (b) appElternFan_(b, m);
  return b;
}
/** Das Elternteil folgt seinem Kind als Fan (eigener Fan-Zugang entsteht dabei). */
function appElternFan_(b, m) {
  var fan = appFanSelbst_(b), name = m.nachname + ' ' + m.vorname, o = SpreadsheetApp.openById(APP.OBMANN_ID);
  if (!fan) return;   // vom Obmann gesperrt
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (appFanZeilen_(o).some(function (x) { return x.id === fan.fan.id && x.mail === b.email && appNorm_(x.von) === appNorm_(name); })) return;
    var s = appFanTab_(o), jetzt = new Date();
    s.getRange(Math.max(s.getLastRow() + 1, APP.R0), 1, 1, APP_KOPF_FANS.length).setValues([['', fan.fan.id, appFanText_(fan.name), b.email, name, jetzt, jetzt, jetzt, APP_FAN_ST.FOLGT, '', '']]);
  } finally { lock.releaseLock(); }
}

/** Elternteil nennt sein Kind (name) oder tippt ein Geschwister an (id). */
function appEinstiegKind_(b, a) {
  var wer = String(a.wer || ''), name = appText_(a.name, 60), id = String(a.id || '').trim().toUpperCase();
  if (wer !== 'mama' && wer !== 'papa') return appFehler_('EINGABE', 'Bitte zuerst Mama oder Papa wählen.');
  if (!name && !id) return appFehler_('EINGABE', 'Bitte den Namen deines Kindes eingeben.');
  var u = appEinZugang_(b);
  if (!u) return appFehler_('ROLLE', 'Das geht nur mit einem Mitgliederzugang.');
  var kand = appEinKandidaten_(SpreadsheetApp.openById(APP.OBMANN_ID), u);
  var m = id ? kand.filter(function (x) { return x.id === id; })[0] : appNamenTreffer_(kand, name)[0];
  if (!m) return { ok: true, treffer: null, text: 'Unter deiner E-Mail-Adresse finde ich kein Mitglied mit diesem Namen.' };
  var neu = appElternVerknuepfen_(b.email, m, wer);
  if (!neu) return appFehler_('SITZUNG', 'Kein Zugang mehr. Bitte beim Vorstand melden.');
  var el = appEltern_(neu), schon = el ? el.kinder.map(function (k) { return k.id; }) : [], konto = appNorm_(u.name);
  return { ok: true, treffer: { id: m.id, vorname: m.vorname, nachname: m.nachname, kader: m.kader }, benutzer: appProfil_(neu),
    weitere: kand.filter(function (x) { return schon.indexOf(x.id) < 0 && !(u.rollen.length > 1 && appNorm_(x.nachname + ' ' + x.vorname) === konto); }).map(function (x) { return { id: x.id, vorname: x.vorname }; }) };
}

/** Name passt zu keinem Mitglied unter dieser Adresse → der Obmann prüft und verknüpft von Hand. */
function appEinstiegAnfrage_(b, a) {
  var wer = String(a.wer || ''), name = appText_(a.name, 60);
  if (wer !== 'mama' && wer !== 'papa') return appFehler_('EINGABE', 'Bitte zuerst Mama oder Papa wählen.');
  if (appShopWorte_(name).length < 2) return appFehler_('EINGABE', 'Bitte Vor- und Nachnamen eingeben, damit der Obmann dein Kind findet.');
  if (!appEinZugang_(b)) return appFehler_('ROLLE', 'Das geht nur mit einem Mitgliederzugang.');
  var lock = LockService.getScriptLock(), neu = false;
  lock.waitLock(20000);
  try {
    var alle = appJsonProp_(APP_EIN_ANFRAGEN), meine = Object.keys(alle).filter(function (k) { return alle[k].mail === b.email; });
    if (!meine.some(function (k) { return appNorm_(alle[k].kind) === appNorm_(name); })) {
      if (meine.length >= APP_EIN_JE_ZUGANG || Object.keys(alle).length >= APP_EIN_MAX) return appFehler_('ZU_OFT', 'Gerade sind zu viele Anfragen offen. Bitte melde dich direkt beim Obmann.');
      alle[appZufallsToken_().slice(0, 12)] = { mail: b.email, konto: b.kontoName || b.name, wer: wer, kind: name, am: appIso_(new Date()) };
      appJsonPropSetzen_(APP_EIN_ANFRAGEN, alle);
      neu = true;
    }
  } finally { lock.releaseLock(); }
  if (neu) appPushAn_(appObmannMails_(), { titel: 'Elternteil bestätigen', text: APP_ELTERN_NAME[wer] + ' möchte mit einem Kind verknüpft werden. Bitte prüfen.', url: './#mitglieder', tag: 'eltern-anfrage' });
  return { ok: true, text: 'Deine Anfrage ist beim Obmann. Sobald er sie bestätigt, siehst du dein Kind in der App.' };
}

/** Offene Anfragen mit Vorschlägen aus der Mitgliederliste (nur Ansicht Obmann). */
function appElternAnfragen_(o) {
  var alle = appJsonProp_(APP_EIN_ANFRAGEN), ids = Object.keys(alle);
  if (!ids.length) return [];
  var aktiv = appMitgliederAlle_(o).liste.filter(function (m) { return m.id && m.status === 'Aktiv'; });
  var kurz = function (m) { return { id: m.id, name: m.nachname + ' ' + m.vorname, kader: m.kader }; };
  return ids.map(function (k) {
    var x = alle[k];
    return { id: k, mail: x.mail, konto: x.konto, wer: APP_ELTERN_NAME[x.wer] || '', kind: x.kind, am: x.am, vorschlaege: appNamenTreffer_(aktiv, x.kind).slice(0, 8).map(kurz) };
  });
}
function appEinstiegEntscheiden_(b, a) {
  if (!appHatRolle_(b, 'obmann') || b.nurLesen) return appFehler_('ROLLE', 'Nur für den Obmann.');
  var key = String(a.id || ''), x = appJsonProp_(APP_EIN_ANFRAGEN)[key], m = null;
  if (!x) return appFehler_('STATUS', 'Diese Anfrage ist schon erledigt. Bitte neu laden.');
  if (!a.ablehnen) {
    var id = String(a.mitglied || '').trim().toUpperCase();
    m = appMitgliederAlle_(SpreadsheetApp.openById(APP.OBMANN_ID)).liste.filter(function (y) { return y.id && y.id === id && y.status === 'Aktiv'; })[0];
    if (!m) return appFehler_('EINGABE', 'Bitte das Kind auswählen oder eine gültige Mitglieds-ID eingeben.');
    if (!appElternVerknuepfen_(x.mail, m, x.wer)) return appFehler_('EINGABE', 'Der Zugang ' + x.mail + ' ist nicht mehr aktiv.');
  }
  if (m) appEinAendern_(x.mail, function (e) { e.kauf = 'ok'; e.kaufAm = appIso_(new Date()); });   // 0.9.102: vom Obmann geprüft, darf auch im Fanshop einkaufen
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { var alle = appJsonProp_(APP_EIN_ANFRAGEN); delete alle[key]; appJsonPropSetzen_(APP_EIN_ANFRAGEN, alle); } finally { lock.releaseLock(); }
  appPushAn_([x.mail], m ? { titel: m.vorname + ' ist verknüpft', text: 'Du siehst jetzt Termine und Spiele von ' + m.vorname + ' in der App.', url: './#start', tag: 'eltern-ok' }
    : { titel: 'Verknüpfung nicht bestätigt', text: 'Bitte melde dich kurz beim Obmann, dann klärt ihr das direkt.', url: './#start', tag: 'eltern-ok' });
  return { ok: true, text: m ? x.wer.charAt(0).toUpperCase() + x.wer.slice(1) + ' ist jetzt mit ' + m.vorname + ' ' + m.nachname + ' verknüpft.' : 'Anfrage abgelehnt.' };
}

/** Einführung abgeschlossen: Auf weiteren Geräten kommt sie nicht noch einmal. */
function appEinstiegFertig_(b) {
  appEinAendern_(b.email, function (e) { e.fertig = 1; });
  return { ok: true };
}

/** Obmann / Trainer:in: einmaliger QR-Zugang für ein Kind (Mitglieds-ID). */
function appKindQr_(b, a) {
  var obmann = appHatRolle_(b, 'obmann') && !b.nurLesen;
  var id = String(a.id || '').trim().toUpperCase();
  // 0.9.11: Eltern-Zugang mit mehreren Mitglieds-IDs darf für die eigenen Kinder einen QR-Zugang erstellen
  var familie = appListe_(b.mitgliedsId), eigenesKind = (familie.length > 1 || appWer_(b.email) === 'eltern') && familie.indexOf(id) >= 0;
  if (!obmann && !eigenesKind && !appHatRolle_(b, 'trainer')) return appFehler_('ROLLE', 'Nur Trainer:innen, Obmann oder Eltern der Familie.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID);
  var m = appMitgliederAlle_(o).liste.filter(function (x) { return x.status === 'Aktiv' && x.id === id; })[0];
  if (!m) return appFehler_('EINGABE', 'Mitglied ' + id + ' nicht gefunden (Mitglieds-ID fehlt?).');
  if (!obmann && !eigenesKind) {
    var meine = appMeineKader_(o, b);
    if (!m.kader.some(function (k) { return meine[k]; })) return appFehler_('ROLLE', 'QR-Zugänge nur für Kids deiner Kader.');
  }
  var email = id.toLowerCase() + '@' + APP_KIND_DOMAIN, name = m.nachname + ' ' + m.vorname;
  var token = appZufallsToken_(), jetzt = new Date(), ablauf = new Date(jetzt.getTime() + APP_KIND_QR_TAGE * 864e5);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var s = appEinladungTab_(o), w = appZeilenWerte_(o, APP_TAB_EINLADUNG, APP_KOPF_EINLADUNG.length);
    // ältere, nicht eingelöste QR-Codes dieses Kindes ungültig machen
    for (var i = w.length - 1; i >= 0; i--) if (String(w[i][11]) === APP_KIND_ST && appEmail_(w[i][6]) === email && !w[i][10]) s.deleteRow(APP.R0 + i);
    var z = Math.max(s.getLastRow() + 1, APP.R0);
    s.getRange(z, 1, 1, APP_KOPF_EINLADUNG.length).setValues([[appHash_(token), jetzt, ablauf, b.email, b.name, name, email, '', '', m.kader.join(', '),
      '', APP_KIND_ST, '', '', '']]);
  } finally {
    lock.releaseLock();
  }
  return { ok: true, art: 'kind', link: APP.APP_URL + '#kind=' + token, gueltigBis: ablauf.toISOString(),
    text: 'Eigener Zugang für ' + m.vorname + ' ' + m.nachname + ': einmal scannen (gilt ' + APP_KIND_QR_TAGE + ' Tage), dann ist ' + m.vorname + ' auf dem Handy angemeldet.' };
}

/** QR-Code einlösen: Zugang des Kindes anlegen (falls noch nicht da) und anmelden. */
function appKindEinloesen_(a) {
  if (!appEinladungRate_(a.code)) return appFehler_('ZU_OFT', 'Zu viele Versuche. Bitte in ein paar Minuten nochmals.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), email, vor;
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var e = appEinladungZeile_(o, a.code, APP_KIND_ST);
    if (!e) return appFehler_('EINLADUNG', 'Dieser QR-Code ist ungültig, schon verwendet oder abgelaufen. Bitte um einen neuen.');
    email = appEmail_(e.w[6]);
    var name = String(e.w[5]).trim(), id = email.split('@')[0].toUpperCase();
    vor = appVorname_(name);
    var u = appAlleBenutzer_().filter(function (x) { return x.email === email; })[0];
    var s = appTab_(APP.TAB_BENUTZER);
    if (!u) {
      appKopfSpalte_(s, 12, APP_KOPF_BENUTZER[11]);
      appKopfSpalte_(s, 11, APP_KOPF_BENUTZER[10]);
      appKopfSpalte_(s, 10, APP_KOPF_BENUTZER[9]);
      var z = Math.max(s.getLastRow() + 1, APP.R0);
      s.getRange(z, 1, 1, APP_KOPF_BENUTZER.length).setValues([[true, name, email, 'Spieler', '', '',
        'Eigener QR-Zugang (Kind) · von ' + e.w[4] + ' am ' + Utilities.formatDate(new Date(), 'Europe/Vienna', 'dd.MM.yyyy'),
        false, e.w[9], id, APP_SICHTBAR_VORSTAND, '']]);
      s.getRange(z, 1).insertCheckboxes();
      s.getRange(z, 8).insertCheckboxes();
    } else if (!appBenutzer_(email)) {
      return appFehler_('ROLLE', 'Dieser Zugang ist gesperrt. Bitte beim Obmann melden.');
    }
    appEinladungTab_(o).getRange(e.zeile, 11, 1, 2).setValues([[new Date(), APP_PROBE_ST.MITGLIED]]);
    appZaehlerNeu_(['gen', 'bgen']);
  } finally {
    lock.releaseLock();
  }
  var sz = appSitzungAnlegen_(email, a.geraet);
  return { ok: true, token: sz.token, ablauf: sz.ablauf.toISOString(), benutzer: appProfil_(appBenutzer_(email)), text: 'Hallo ' + vor + '! Du bist angemeldet.' };
}


// ───────────── 0.9.12: Zahlungen – Fälligkeit, Meldung durch Mitglied, Bestätigung durch Obmann ─────────────
//
// Basti 16.12.: Mitglied hakt „habe bezahlt“ je Kartenzeile an → Obmann bekommt eine News (+ Push) und bestätigt mit
// seinem eigenen Haken (= Haken in der Mitgliederliste). Bestätigt ist eine Zahlung erst, wenn beide Haken gesetzt sind.
// Bestand: Haken, die der Obmann schon vor 0.9.12 gesetzt hat (ohne Meldung), gelten weiter als bezahlt.

var APP_TAB_ZAHLUNG = 'App-Zahlungen';
var APP_KOPF_ZAHLUNG = ['Gemeldet am', 'Mitglieds-ID', 'Name', 'Feld', 'Bezeichnung', 'Betrag €', 'Gemeldet von', 'Status'];
var APP_ZAHLUNG_FAELLIG_TAGE = 14;
var APP_TRIKOT_PREIS = 40;            // Basti 17.12.: 40 € je Trikot (gilt, solange in Finanzen keine Zeile „Trikot“ steht)   // 2 Wochen nach Semesterbeginn (1.9. bzw. 1.3.)

function appZahlungTab_(o) {
  return o.getSheetByName(APP_TAB_ZAHLUNG) || appBlatt_(o, APP_TAB_ZAHLUNG, 'Zahlungen, die Mitglieder in der App als bezahlt gemeldet haben (Obmann bestätigt per Haken in der Mitgliederliste)',
    APP_KOPF_ZAHLUNG, [130, 95, 200, 110, 220, 80, 220, 110]);
}

/** Aktuelle Meldungen je „ID|Feld“ (letzte Zeile zählt; Status Gemeldet oder Zurückgezogen). */
function appZahlungMeldungen_(o) { return appVorrat_('zm', function () { return appZahlungMeldungenFrisch_(o); }); }   // 0.9.62
function appZahlungMeldungenFrisch_(o) {
  var s = o.getSheetByName(APP_TAB_ZAHLUNG), out = {}, ab = appSaisonBeginn_(appHeute_());
  if (!s || s.getLastRow() < APP.R0) return out;
  s.getRange(APP.R0, 1, s.getLastRow() - APP.R0 + 1, APP_KOPF_ZAHLUNG.length).getValues().forEach(function (z, i) {
    var id = String(z[1] || '').trim(), feld = String(z[3] || '').trim();
    if (!id || !feld) return;
    var am = z[0] instanceof Date ? z[0] : (z[0] ? new Date(z[0]) : null);
    if (am && am < ab) return;   // 0.9.131: Meldung aus einer früheren Saison, die Beiträge sind seit 1.9. wieder offen
    out[id + '|' + feld] = { id: id, name: String(z[2] || ''), feld: feld, text: String(z[4] || ''), betrag: Number(z[5]) || 0, von: String(z[6] || ''),
      am: am && !isNaN(am.getTime()) ? appIso_(am) : '', aktiv: !/zur(ü|ue)ck/i.test(String(z[7] || '')), zeile: APP.R0 + i };
  });
  return out;
}

/** Saisonbeginn (Jahr des 1.9.) für ein Datum. */
function appSaisonJahr_(d) { d = d || appHeute_(); return d.getMonth() >= 8 ? d.getFullYear() : d.getFullYear() - 1; }

/** Fälligkeit einer Kartenzeile: 2. Semester → 1.3. + 14 Tage, alles andere → 1.9. + 14 Tage der laufenden Saison. */
function appZahlungFaellig_(feld) {
  var j = appSaisonJahr_();
  var start = feld === 'sem2' ? new Date(j + 1, 2, 1, 12) : new Date(j, 8, 1, 12);
  return appIso_(new Date(start.getTime() + APP_ZAHLUNG_FAELLIG_TAGE * 864e5));
}

// Eintrittsregel (Basti 17.12.): sobald das Anmeldeformular eingeht, ist die Zahlungsfrist 2 Wochen.
// Eingangsdatum je Mitglieds-ID in der Skripteigenschaft EINTRITT (JSON {"M0201":"2026-12-17"}), gesetzt beim Anlegen über die App.
var appEintrittCache_ = null;
function appEintritte_() {
  if (appEintrittCache_) return appEintrittCache_;
  try { appEintrittCache_ = JSON.parse(PropertiesService.getScriptProperties().getProperty('EINTRITT') || '{}') || {}; } catch (x) { appEintrittCache_ = {}; }
  return appEintrittCache_;
}
function appEintrittMerken_(id, iso) {
  if (!id) return;
  try {
    var p = PropertiesService.getScriptProperties(), e = JSON.parse(p.getProperty('EINTRITT') || '{}') || {};
    e[id] = iso || appIso_(appHeute_());
    p.setProperty('EINTRITT', JSON.stringify(e));
    appEintrittCache_ = e;
  } catch (x) { console.error('Eintritt merken: ' + (x && x.message || x)); }
}

/** Ergänzt die Zeilen einer Beitragskarte um Fälligkeit und Meldung des Mitglieds. */
function appKarteZahlung_(karte, id, meld) {
  if (!karte) return karte;
  var ein = id ? appEintritte_()[id] : '';
  var einFrist = ein ? appIso_(new Date(appDatum_(ein).getTime() + APP_ZAHLUNG_FAELLIG_TAGE * 864e5)) : '';
  karte.zeilen.forEach(function (z) {
    if (!z.feld) return;
    z.faellig = appZahlungFaellig_(z.feld);
    if (einFrist && einFrist > z.faellig) z.faellig = einFrist;   // später eingetreten: 2 Wochen ab Anmeldung
    var x = id && meld[id + '|' + z.feld];
    z.gemeldet = x && x.aktiv ? (x.am || true) : '';
  });
  return karte;
}

/** Mitglied (oder Elternteil für ein Familienmitglied): „habe bezahlt“ melden bzw. zurücknehmen. */
function appZahlungMelden_(b, a) {
  var o = SpreadsheetApp.openById(APP.OBMANN_ID);
  var r = appMeinMitglied_(o, b), meine = [r.m].concat(r.weitere || []).filter(Boolean);
  var m = meine.filter(function (x) { return x.id && x.id === String(a.id || ''); })[0];
  if (!m) return appFehler_('ROLLE', 'Diese Mitgliedskarte gehört nicht zu deinem Zugang.');
  var karte = appBeitragKarte_(o, m), z = karte.zeilen.filter(function (x) { return x.feld && x.feld === String(a.feld || ''); })[0];
  if (!z || karte.sonder) return appFehler_('EINGABE', 'Für diese Karte ist keine Zahlung vorgesehen.');
  var name = m.vorname + ' ' + m.nachname, s = appZahlungTab_(o), meld = appZahlungMeldungen_(o)[m.id + '|' + z.feld];
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (a.wert) {
      if (z.bezahlt === true) return { ok: true, text: 'Schon vom Obmann bestätigt – danke!' };
      if (meld && meld.aktiv) return { ok: true, text: 'Schon gemeldet.' };
      s.appendRow([new Date(), m.id, name, z.feld, (karte.tarif && z.feld !== 'liga' ? karte.tarif + ' · ' : '') + z.text, z.betrag, b.email, 'Gemeldet']);
    } else {
      if (z.bezahlt === true) return appFehler_('EINGABE', 'Der Obmann hat die Zahlung schon bestätigt.');
      if (meld && meld.aktiv) s.getRange(meld.zeile, 8).setValue('Zurückgezogen');
    }
  } finally {
    lock.releaseLock();
  }
  if (a.wert) appPushAn_(appObmannFuer_(m.kader), { titel: 'Zahlung gemeldet: ' + name, text: z.text + ' · ' + appEuro_(z.betrag) + ' – bitte prüfen', url: './#mitglieder', tag: 'zahlung-' + m.id + '-' + z.feld });
  return { ok: true, gemeldet: !!a.wert, text: a.wert ? 'Danke! Der Obmann prüft die Zahlung und bestätigt sie.' : 'Meldung zurückgenommen.' };
}

/** Offene Meldungen (Mitglied hat gemeldet, Obmann-Haken fehlt) – für News und Mitglieder-Seite des Obmanns. */
function appZahlungenOffen_(o, alle) {
  var meld = appZahlungMeldungen_(o), keys = Object.keys(meld).filter(function (k) { return meld[k].aktiv; });
  if (!keys.length) return [];
  alle = alle || appMitgliederAlle_(o);
  var proId = {}, tarife = appBeitraege_(o), out = [];
  alle.liste.forEach(function (x) { if (x.id) proId[x.id] = x; });
  keys.forEach(function (k) {
    var x = meld[k], m = proId[x.id];
    if (!m) return;
    var z = appBeitragKarte_(o, m, tarife).zeilen.filter(function (y) { return y.feld === x.feld; })[0];
    if (!z || z.bezahlt === true) return;
    out.push({ zeile: m.zeile, id: m.id, vorname: m.vorname, nachname: m.nachname, kader: m.kader, feld: x.feld, text: x.text || z.text, betrag: z.betrag, am: x.am });
  });
  return out.sort(function (p, q) { return String(p.am).localeCompare(String(q.am)); });
}

function appZahlungNews_(o) {
  return appZahlungenOffen_(o).map(function (x) {
    return { id: 'ZM|' + x.id + '|' + x.feld, art: 'zahlung', titel: 'Zahlung gemeldet: ' + x.vorname + ' ' + x.nachname, datum: x.am,
      text: x.text + ' · ' + appEuro_(x.betrag) + ' – bitte prüfen und bestätigen', link: '#mitglieder', sortierung: '' };
  });
}

/** Obmann: alle aktiven Mitglieder mit Beitragszeilen für den Kontoauszug-Abgleich (CSV bleibt am Gerät). */
function appZahlungAbgleich_(b, a) {
  if (!appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Nur für den Obmann.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), alle = appMitgliederAlle_(o), tarife = appBeitraege_(o);
  return { ok: true, mitglieder: alle.liste.filter(function (x) { return x.status === 'Aktiv' && x.zeile; }).map(function (x) {
    var k = appBeitragKarte_(o, x, tarife);
    return { zeile: x.zeile, id: x.id, vorname: x.vorname, nachname: x.nachname, kader: x.kader, tarif: k.tarif, sonder: k.sonder,
      zeilen: k.zeilen.filter(function (z) { return z.feld; }).map(function (z) { return { feld: z.feld, text: z.text, betrag: z.betrag, bezahlt: z.bezahlt }; }) };
  }) };
}

/** Trikot-Preis aus der Tariftabelle in Finanzen (Zeile, deren Text „Trikot“ enthält), sonst ohne Betrag. */
/** 0.9.32: Trikotstatus einer Karte fürs Profil: neu (ab Stichtag eingetreten), Nummer, bezahlt (Bestand/Ja). */
/** 0.9.117: Stand eines einzelnen Trikots (Mitglied + Trikot-Gruppe). */
function appTrikotStand_(id, wahlen, g) {
  var w = wahlen.filter(function (x) { return x.id === id && x.gruppe === g.id; })[0] || null, bez = w ? appTrikotBezahlt_(id, w) : '';
  return { id: g.id, name: g.name, nummer: w ? w.nummer : 0, ersatz: !!(w && w.ersatz), ohneNummern: !!g.ohneNummern, bezahlt: bez,
    antrag: !bez && appTrikotWartet_(w), abgelehnt: !bez && !!w && /^abgelehnt$/i.test(w.bezahlt) };
}
function appTrikotInfo_(id, wahlen, gruppen, mehrere) {
  var eigene = (wahlen || []).filter(function (w) { return w.id === id; });
  var mitNr = eigene.filter(function (w) { return w.nummer; })[0] || eigene[0] || null;
  var bez = eigene.map(function (w) { return appTrikotBezahlt_(id, w); }).filter(String)[0] || '';
  // 0.9.74: gemeldetes Trikot wartet auf den Obmann (antrag) oder wurde nicht bestätigt (abgelehnt)
  var antrag = eigene.filter(function (w) { return appTrikotWartet_(w); })[0];
  if (antrag) mitNr = antrag;
  return { neu: appTrikotNeuesMitglied_(id), nummer: mitNr ? mitNr.nummer : 0, bezahlt: bez, stichtag: APP_TRIKOT_STICHTAG, gruppe: mitNr ? mitNr.gruppe : '',
    antrag: !bez && !!antrag, abgelehnt: !bez && !antrag && eigene.some(function (w) { return /^abgelehnt$/i.test(w.bezahlt); }), gruppen: appTrikotMeldeGruppen_(gruppen || []),
    liste: (mehrere || []).map(function (g) { return appTrikotStand_(id, eigene, g); }) };
}

function appTrikot_(o, tarife) {
  var t = (tarife || appBeitraege_(o)).filter(function (x) { return /trikot/i.test(x.text); })[0];
  return t ? { text: t.text, betrag: t.betrag } : { text: 'Trikot', betrag: APP_TRIKOT_PREIS };
}

/**
 * Erinnerung (Basti 17.12.): offene Beiträge der eigenen Karte(n) ab 7 Tage vor Fälligkeit oben im Newsfeed der Startseite,
 * bis das Mitglied „Ich habe bezahlt“ meldet oder der Obmann abhakt. Kein Mail-/Push-Versand.
 */
var APP_BEITRAG_VORLAUF = 7;
function appBeitragErinnerung_(o, b) {
  var r = appMeinMitglied_(o, b), karten = [r.m].concat(r.weitere || []).filter(function (x) { return x && x.id; });
  if (!karten.length) return [];
  var meld = appZahlungMeldungen_(o), tarife = appBeitraege_(o), hIso = appIso_(appHeute_());
  var grenze = appIso_(new Date(appHeute_().getTime() + APP_BEITRAG_VORLAUF * 864e5)), out = [];
  karten.forEach(function (m) {
    var k = appKarteZahlung_(appBeitragKarte_(o, m, tarife), m.id, meld);
    if (k.sonder) return;
    k.zeilen.forEach(function (z) {
      if (!z.feld || z.bezahlt !== false || z.gemeldet || !z.faellig || z.faellig > grenze) return;
      var vorbei = z.faellig < hIso;
      out.push({ id: 'BE|' + m.id + '|' + z.feld, art: 'beitrag', titel: (vorbei ? 'Mitgliedsbeitrag überfällig: ' : 'Mitgliedsbeitrag fällig: ') + m.vorname,
        datum: z.faellig, text: z.text + ' · ' + appEuro_(z.betrag) + (vorbei ? ' – fällig seit ' : ' – fällig am ') + appDeText_(appDatum_(z.faellig)) + '. Zahlen und „Ich habe bezahlt“ im Profil.',
        link: '#profil', sortierung: '' });
    });
  });
  return out;
}


// ───────────── 0.9.13: Inaktiv setzen / Reaktivieren (Basti 16.12.) ─────────────
// Profil → „Inaktiv setzen“: Mitgliederliste Status = Inaktiv. Wer nur Mitglied ist (keine Trainer-/Obmann-Rolle), sieht dann nur
// die Startseite mit „Reaktivieren“. Reaktivieren → Status Aktiv, News + Push an den Obmann; er weist den Kader zu (alter Kader
// vorgeschlagen) oder lässt den Eintrag offen. Merkliste in den Skripteigenschaften INAKTIV / REAKTIV (JSON je Mitglieds-ID).

function appJsonProp_(k) { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(k) || '{}') || {}; } catch (x) { return {}; } }
function appJsonPropSetzen_(k, v) { PropertiesService.getScriptProperties().setProperty(k, JSON.stringify(v)); if (k === 'TRAININGSREGELN') delete APP_MEMO._regeln; }

/** Status der Karte, für die der Zugang gerade handelt (erste ID in Spalte J). */
function appKontoStatus_(b) {
  var id = appListe_(b.mitgliedsId)[0];
  if (!id) return '';
  var key = 'kst:' + appHash_(id + '|' + appGen_()), c = CacheService.getScriptCache().get(key);
  if (c) return c === '-' ? '' : c;
  var m = appMitgliederAlle_(appDatei_()).liste.filter(function (x) { return x.id === id; })[0];
  var st = m ? m.status : '';
  CacheService.getScriptCache().put(key, st || '-', 180);   // 0.9.105: kurz, die Memberlist dahinter ist selbst schon bis zu 10 Minuten vorgehalten
  return st;
}

/** Nur-Mitglied (keine weitere Rolle) mit inaktiver Karte → App gesperrt bis auf „Reaktivieren“. */
function appGesperrtInaktiv_(b) {
  var andere = b.rollen.some(function (r) { return r !== 'spieler'; });
  if (andere) return false;
  var ids = appListe_(b.mitgliedsId);
  if (ids.length > 1) {   // Familie: gesperrt erst, wenn alle Karten inaktiv sind
    var k = appKinderVon_(b);
    return k.length > 0 && k.every(function (x) { return x.status === 'Inaktiv'; });
  }
  return appKontoStatus_(b) === 'Inaktiv';
}

function appStatusSchreiben_(o, id, status) {
  var bl = appMemberBlatt_(o);
  if (!bl || bl.sp.status < 0 || bl.sp.id < 0) throw new Error('Mitgliederliste nicht gefunden.');
  var m = appMitgliederAlle_(o).liste.filter(function (x) { return x.id === id; })[0];
  if (!m) return null;
  bl.s.getRange(m.zeile, bl.sp.status + 1).setValue(status);
  try { appZaehlerNeu_(['gen', 'bgen']); } catch (x) {}
  return m;
}

function appInaktivSetzen_(b, a) {
  var id = appListe_(b.mitgliedsId)[0];
  if (!id) return appFehler_('EINGABE', 'Für diesen Zugang gibt es keine Mitgliedskarte.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), lock = LockService.getScriptLock(), m;
  lock.waitLock(20000);
  try {
    m = appStatusSchreiben_(o, id, 'Inaktiv');
    if (!m) return appFehler_('EINGABE', 'Mitgliedskarte ' + id + ' nicht gefunden.');
    var ina = appJsonProp_('INAKTIV'); ina[id] = { am: appIso_(appHeute_()), kader: m.kader };
    appJsonPropSetzen_('INAKTIV', ina);
    var re = appJsonProp_('REAKTIV'); delete re[id]; appJsonPropSetzen_('REAKTIV', re);
  } finally { lock.releaseLock(); }
  appObmannInfo_({ art: 'inaktiv', kader: m.kader, titel: 'Inaktiv gemeldet: ' + m.vorname + ' ' + m.nachname, text: (m.kader.length ? 'Bisher ' + m.kader.join(', ') + '. ' : '') + 'Selbst in der App umgestellt.', tag: 'inaktiv-' + id }, [b.email]);   // 0.9.47
  return { ok: true, text: 'Du bist jetzt inaktiv. Zum Wiederkommen auf der Startseite „Reaktivieren“ tippen.', gesperrt: appGesperrtInaktiv_(b) || b.rollen.length === 1 };
}

function appReaktivieren_(b, a) {
  var id = appListe_(b.mitgliedsId)[0];
  if (!id) return appFehler_('EINGABE', 'Für diesen Zugang gibt es keine Mitgliedskarte.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), lock = LockService.getScriptLock(), m, schon = false, alt = [];
  lock.waitLock(20000);
  try {
    m = appMitgliederAlle_(o).liste.filter(function (x) { return x.id === id; })[0];
    if (!m) return appFehler_('EINGABE', 'Mitgliedskarte ' + id + ' nicht gefunden.');
    if (m.status !== 'Inaktiv') return appFehler_('STATUS', 'Du bist schon aktiv. Bitte die App neu laden.');
    var ina = appJsonProp_('INAKTIV'), re = appJsonProp_('REAKTIV');
    schon = !!(re[id] && re[id].wartet);
    // 0.9.47 (Basti 21.12.): erst der Obmann stellt wieder auf „Aktiv“ – bis dahin bleibt die Karte inaktiv und die App gesperrt
    if (!schon) {
      re[id] = { am: appIso_(appHeute_()), name: m.vorname + ' ' + m.nachname, kaderAlt: (ina[id] && ina[id].kader && ina[id].kader.length) ? ina[id].kader : m.kader, wartet: true };
      alt = re[id].kaderAlt;
      appJsonPropSetzen_('REAKTIV', re);
    }
  } finally { lock.releaseLock(); }
  if (!schon) appPushAn_(appObmannFuer_(alt), { titel: 'Möchte wieder mitmachen: ' + m.vorname + ' ' + m.nachname, text: 'Bitte Reaktivierung bestätigen und Kader zuweisen.', url: './#mitglieder', tag: 'reaktiv-' + id });
  return { ok: true, wartet: true, text: 'Danke! Der Obmann hat deine Anfrage bekommen. Sobald er sie bestätigt, siehst du wieder alles.' };
}

/** 0.9.47: Wartet die Karte, für die der Zugang gerade handelt, auf die Bestätigung der Reaktivierung? */
function appReaktivWartet_(b) {
  var id = appListe_(b.mitgliedsId)[0], re = id ? appJsonProp_('REAKTIV')[id] : null;
  return !!(re && re.wartet) && appKontoStatus_(b) === 'Inaktiv';
}

/** Offene Reaktivierungen für den Obmann (News + Mitglieder-Seite). */
function appReaktiviert_(o) {
  var re = appJsonProp_('REAKTIV'), ids = Object.keys(re);
  if (!ids.length) return [];
  var liste = appMitgliederAlle_(o).liste;
  return ids.map(function (id) {
    var m = liste.filter(function (x) { return x.id === id; })[0];
    if (!m || (re[id].wartet && m.status !== 'Inaktiv')) return null;   // schon direkt im Sheet auf Aktiv gestellt
    return { id: id, zeile: m.zeile, vorname: m.vorname, nachname: m.nachname, kader: m.kader, kaderAlt: re[id].kaderAlt || [], am: re[id].am, wartet: !!re[id].wartet };
  }).filter(Boolean);
}

function appReaktivNews_(o) {
  return appReaktiviert_(o).map(function (x) {
    return { id: 'RA|' + x.id, art: 'reaktiv', titel: (x.wartet ? 'Reaktivierung bestätigen: ' : 'Reaktiviert: ') + x.vorname + ' ' + x.nachname, datum: x.am,
      text: (x.wartet ? 'Bestätigen und Kader zuweisen' : 'Kader zuweisen') + (x.kaderAlt.length ? ' (vorher: ' + x.kaderAlt.join(', ') + ')' : ''), link: '#mitglieder', sortierung: '' };
  });
}

/** Obmann weist nach der Reaktivierung den Kader zu (Mitgliederliste + „Spielt in“ der Zugänge). */
function appReaktivZuweisen_(b, a) {
  if (!appHatRolle_(b, 'obmann') || b.nurLesen) return appFehler_('ROLLE', 'Nur für den Obmann.');
  var id = String(a.id || '').trim().toUpperCase();
  var kader = (Array.isArray(a.kader) ? a.kader : appListe_(a.kader)).map(function (x) { return appText_(x, 40); }).filter(String);
  if (!kader.length && !a.ablehnen) return appFehler_('EINGABE', 'Bitte mindestens einen Kader wählen.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), bl = appMemberBlatt_(o);
  var m = appMitgliederAlle_(o).liste.filter(function (x) { return x.id === id; })[0];
  if (!bl || !m) return appFehler_('EINGABE', 'Mitglied ' + id + ' nicht gefunden.');
  // 0.9.47: Reaktivierung bestätigen (Status „Aktiv“) oder ablehnen (Karte bleibt inaktiv)
  var re = appJsonProp_('REAKTIV'), wartet = !!(re[id] && re[id].wartet), mails = [];
  appAlleBenutzer_().forEach(function (u) { if (u.aktiv && appListe_(u.mitgliedsId).indexOf(id) >= 0) mails.push(u.email); });
  if (a.ablehnen) {
    if (!wartet) return appFehler_('STATUS', 'Hier wartet keine Reaktivierung. Bitte neu laden.');
    delete re[id]; appJsonPropSetzen_('REAKTIV', re);
    appPushAn_(mails, { titel: 'Reaktivierung nicht bestätigt', text: 'Bitte melde dich kurz beim Obmann, dann klärt ihr das direkt.', url: './#start', tag: 'reaktiv-' + id });
    appGenNeu_();
    return { ok: true, text: m.vorname + ' ' + m.nachname + ' bleibt inaktiv.' };
  }
  var kaderVorher = wartet ? [] : m.kader;
  if (wartet) {
    if (m.status === 'Inaktiv') appStatusSchreiben_(o, id, 'Aktiv');
    var ina = appJsonProp_('INAKTIV'); delete ina[id]; appJsonPropSetzen_('INAKTIV', ina);
  }
  bl.s.getRange(m.zeile, bl.sp.kader + 1).setValue(kader.join(', '));
  try {
    appAlleBenutzer_().forEach(function (u) {
      var ids = appListe_(u.mitgliedsId);
      if (ids.indexOf(id) < 0) return;
      var neu = u.spielt.slice();
      kader.forEach(function (k) { if (neu.indexOf(k) < 0) neu.push(k); });
      if (ids[0] === id && ids.length === 1) neu = kader.slice();
      appTab_(APP.TAB_BENUTZER).getRange(u.zeile, 9).setValue(neu.join(', '));
    });
  } catch (x) { console.error('reaktivZuweisen spielt: ' + (x && x.message || x)); }
  delete re[id]; appJsonPropSetzen_('REAKTIV', re);
  appGenNeu_();
  if (wartet) appPushAn_(mails, { titel: 'Willkommen zurück!', text: m.vorname + ' ist wieder aktiv in ' + kader.join(', ') + '. Unter Termine siehst du die Trainings.', url: './#termine', tag: 'reaktiv-' + id });
  appKaderZugang_(o, [{ id: id, vorname: m.vorname, kader: kader.filter(function (k) { return kaderVorher.indexOf(k) < 0; }) }]);
  return { ok: true, text: m.vorname + ' ' + m.nachname + ' ist jetzt in ' + kader.join(', ') + '.' };
}

/**
 * 0.9.13: Obmann – Zugänge prüfen (nur lesen): passt App-Benutzer zur Mitgliederliste?
 * Meldet IDs ohne Zugang, Zugänge mit unbekannten IDs, IDs in mehreren Zugängen, Kind-QR-Zugänge, doppelte E-Mails,
 * Mitglieder ohne ID und Zugänge mit ausgeschaltetem Aktiv-Haken (die sich nicht anmelden und daher nicht reaktivieren können).
 */
function appZugaengePruefen_(b) {
  if (!appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Nur für den Obmann.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), ml = appMitgliederAlle_(o).liste, nutzer = appAlleBenutzer_();
  var proId = {}, mlId = {};
  ml.forEach(function (x) { if (x.id) mlId[x.id] = x; });
  nutzer.forEach(function (u) { appListe_(u.mitgliedsId).forEach(function (id) { (proId[id] = proId[id] || []).push(u); }); });
  var name = function (x) { return x.nachname + ' ' + x.vorname + ' (' + x.id + ')'; };
  var mails = {};
  nutzer.forEach(function (u) { if (u.email) (mails[u.email] = mails[u.email] || []).push(u.name); });
  var r = {
    ohneZugang: ml.filter(function (x) { return x.id && (x.status === 'Aktiv' || x.status === 'Inaktiv') && !proId[x.id] && appEmail_(x.email); }).map(name),
    ohneId: ml.filter(function (x) { return !x.id && (x.status === 'Aktiv' || x.status === 'Inaktiv'); }).map(function (x) { return x.nachname + ' ' + x.vorname; }),
    unbekannteId: nutzer.filter(function (u) { return appListe_(u.mitgliedsId).some(function (id) { return !mlId[id]; }); })
      .map(function (u) { return u.name + ': ' + appListe_(u.mitgliedsId).filter(function (id) { return !mlId[id]; }).join(', '); }),
    mehrfach: Object.keys(proId).filter(function (id) { return proId[id].length > 1; })
      .map(function (id) { return id + (mlId[id] ? ' ' + mlId[id].vorname + ' ' + mlId[id].nachname : '') + ': ' + proId[id].map(function (u) { return u.name; }).join(' · '); }),
    kindZugang: nutzer.filter(function (u) { return /@kind\.usce\.invalid$/.test(u.email); }).map(function (u) { return u.name + ' (' + u.email.split('@')[0].toUpperCase() + ')'; }),
    gleicheMail: Object.keys(mails).filter(function (e) { return mails[e].length > 1; }).map(function (e) { return e + ': ' + mails[e].join(' · '); }),
    hakenAus: nutzer.filter(function (u) { return !u.aktiv && u.email && appListe_(u.mitgliedsId).some(function (id) { return mlId[id]; }); })
      .map(function (u) { var m = mlId[appListe_(u.mitgliedsId)[0]]; return u.name + (m ? ' · ' + m.status : ''); })
  };
  r.ok = true;
  r.summe = Object.keys(r).filter(function (k) { return Array.isArray(r[k]); }).reduce(function (s, k) { return s + r[k].length; }, 0);
  return r;
}


// ───────────── 0.9.14: Trainingsregeln, Ampel, Mindestteilnehmer (Basti 16.12.) ─────────────
// Jede Haupttrainerin / jeder Haupttrainer legt je Training fest: Mindestteilnehmer (Pflicht), Maximum (optional),
// Anmeldefrist in Stunden vor Beginn (Standard 24) und erlaubte Spätmeldungen je Semester (Standard 3).
// Gespeichert in der Skripteigenschaft TRAININGSREGELN (JSON je Trainingsname aus Spalte F im Tab „Termine“).
// Spätmeldung = Zusage nach der Frist; sie wird in „App-Zusagen“ Spalte J markiert. Sind die Spätmeldungen aufgebraucht,
// ist nach der Frist keine Zusage mehr möglich (Ampel rot). AppViertelstunde prüft 1 h vor Beginn das Minimum und
// sagt das Training ab (Push an Zusagen + Haupttrainer:in), wenn zu wenige zugesagt haben und „automatisch absagen“ an ist.

var APP_REGEL_FRIST = 24, APP_REGEL_SPAET = 3, APP_MINDEST_VORLAUF = 60;

// 0.9.33: je Anfrage nur EINMAL aus den Skripteigenschaften lesen. Vorher las jede Zeile im Tab Termine die Regeln neu
// (Ansicht Mitglied: News 17–44 s, Termine 12–18 s laut Messung vom 18.12.).
function appRegeln_() {
  if (!APP_MEMO.hasOwnProperty('_regeln')) APP_MEMO._regeln = appJsonProp_('TRAININGSREGELN');
  return APP_MEMO._regeln;
}
function appRegelFuer_(training) { var r = appRegeln_()[String(training || '').trim()]; return r && r.min ? r : null; }

/** Minuten seit 1970 für ein Wiener Datum + Uhrzeit (beide Seiten gleich gerechnet, Zeitzone kürzt sich heraus). */
function appWienMin_(iso, hm) {
  var p = String(iso).split('-'), z = /(\d{1,2}):(\d{2})/.exec(String(hm || '')) || [0, 0, 0];
  return Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2]), Number(z[1]), Number(z[2])) / 60000;
}
function appJetztMin_() { return appWienMin_(appIso_(appHeute_()), Utilities.formatDate(new Date(), 'Europe/Vienna', 'HH:mm')); }
function appMinText_(min) {
  var d = new Date(min * 60000);
  return ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][d.getUTCDay()] + ' ' + ('0' + d.getUTCDate()).slice(-2) + '.' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '. '
    + ('0' + d.getUTCHours()).slice(-2) + ':' + ('0' + d.getUTCMinutes()).slice(-2);
}

/** Beginn des laufenden Semesters (1.9. bzw. 1.3.). */
function appSemesterBeginn_(d) {
  d = d || appHeute_();
  var m = d.getMonth();
  return m >= 8 ? new Date(d.getFullYear(), 8, 1) : m < 2 ? new Date(d.getFullYear() - 1, 8, 1) : new Date(d.getFullYear(), 2, 1);
}

/** Spätmeldungen der Person für dieses Training im laufenden Semester (ohne den Termin ohneId). */
function appSpaetBenutzt_(zusagen, b, training, ohneId) {
  var ab = appSemesterBeginn_(), n = 0, tr = appNorm_(training);
  Object.keys(zusagen).forEach(function (id) {
    if (id === ohneId) return;
    zusagen[id].forEach(function (x) {
      if (!x.spaet || x.antwort !== 'zu' || appNorm_(x.training) !== tr || !appMeineZeile_(x.email, x.name, b)) return;
      if (x.zeit instanceof Date && x.zeit < ab) return;
      n++;
    });
  });
  // 0.9.38: archivierte Spätmeldungen dieses Semesters zählen mit
  appArchivSpaet_().forEach(function (x) {
    if (appNorm_(x.training) !== tr || Date.parse(x.zeit) < ab.getTime() || !appMeineZeile_(x.email, x.name, b)) return;
    n++;
  });
  return n;
}

/** Zusage gegen die Regel prüfen. t = Termin (id, datum ISO, beginn, training). → { spaet, text } oder { fehler } */
function appRegelPruefen_(o, b, t, alteZeile) {
  var r = appRegelFuer_(t.training);
  if (!r) return { spaet: false };
  var schonZu = alteZeile && String(alteZeile[5]) === 'zu';
  var zusagen = appZusagenLesen_(o), zs = zusagen[t.id] || [];
  zs = appZusagenVoll_(o, t, zs);   // 0.9.67
  if (schonZu) return { spaet: alteZeile[9] === true || String(alteZeile[9]).toUpperCase() === 'TRUE' };
  if (r.max) {
    var zu = zs.filter(function (x) { return x.antwort === 'zu' && !appMeineZeile_(x.email, x.name, b); }).length;
    if (zu >= r.max) return { fehler: 'Das Training ist voll (höchstens ' + r.max + ' Teilnehmer:innen).' };
  }
  var frist = Number(r.frist) || 0;
  if (frist <= 0 || appIstNurGast_(b)) return { spaet: false };
  var fristMin = appWienMin_(t.datum, t.beginn) - frist * 60;
  if (appJetztMin_() <= fristMin) return { spaet: false };
  var limit = r.spaet === 0 ? 0 : Number(r.spaet) || 0, benutzt = appSpaetBenutzt_(zusagen, b, t.training, t.id);
  if (benutzt >= limit) return { fehler: 'Die Anmeldefrist (' + frist + ' h vor Beginn) ist vorbei' + (limit ? ' und deine ' + limit + ' Spätmeldungen in diesem Semester sind aufgebraucht' : '') + '. Bitte melde dich direkt bei deiner Trainerin bzw. deinem Trainer.' };
  var rest = limit - benutzt - 1;
  return { spaet: true, text: 'Spätmeldung ' + (benutzt + 1) + ' von ' + limit + ' in diesem Semester. ' + (rest > 0 ? 'Noch ' + rest + ' übrig.' : 'Achtung: Beim nächsten Mal ist nach der Frist keine Nachmeldung mehr möglich.') };
}

/** Anzeige im Termin (Ansicht Mitglied): Frist, Ampel, Min/Max, Anzahl Zusagen. */
function appRegelInfo_(t, b, zs, zusagen) {
  var r = appRegelFuer_(t.training);
  if (!r) return;
  var zu = zs.filter(function (x) { return x.antwort === 'zu'; }).length;
  t.regel = { min: r.min, max: r.max || 0, frist: Number(r.frist) || 0, zu: zu };
  if (r.max && zu >= r.max && t.meineAntwort !== 'zu') t.voll = true;
  if (!t.regel.frist || appIstNurGast_(b)) return;
  var fristMin = appWienMin_(t.datum, t.beginn) - t.regel.frist * 60, limit = Number(r.spaet) || 0;
  t.fristText = appMinText_(fristMin);
  t.nachFrist = appJetztMin_() > fristMin;
  var benutzt = appSpaetBenutzt_(zusagen, b, t.training, t.id);
  t.ampel = { benutzt: benutzt, limit: limit, farbe: benutzt >= limit ? 'rot' : benutzt >= limit - 1 ? 'gelb' : 'gruen' };
  t.spaetGesperrt = t.nachFrist && benutzt >= limit && t.meineAntwort !== 'zu';
}

/** Trainings, in denen ich Haupttrainer:in bin (ab heute); Ansicht Obmann: alle. */
function appRegelTrainings_(o, b, alle) {
  var hIso = appIso_(appHeute_()), name = appNorm_(b.name), m = {};
  appTermineRoh_(o).forEach(function (t) {
    if (t.datum < hIso || !t.training) return;
    if (!alle && t.hauptAlle.map(appNorm_).indexOf(name) < 0) return;
    var e = m[t.training] = m[t.training] || { training: String(t.training), kader: {}, haupt: {} };
    appListe_(t.kader).forEach(function (k) { e.kader[k] = true; });
    t.hauptAlle.forEach(function (n) { e.haupt[n] = true; });
  });
  return Object.keys(m).sort(function (x, y) { return x.localeCompare(y, 'de'); }).map(function (k) {
    return { training: k, kader: Object.keys(m[k].kader), haupt: Object.keys(m[k].haupt) };
  });
}

function appTrainingsRegeln_(b, a) {
  var alle = a.ansicht === 'obmann' && appHatRolle_(b, 'obmann');
  if (!alle && !appHatRolle_(b, 'trainer')) return appFehler_('ROLLE', 'Nur für Trainer:innen.');
  var o = appDatei_(), regeln = appRegeln_();
  var liste = appRegelTrainings_(o, b, alle).map(function (x) {
    x.regel = regeln[x.training] && regeln[x.training].min ? regeln[x.training] : null;
    x.vorschlagGrund = appPflichtVorschlag_(x.kader);   // 0.9.34: früher Vereinsregel, jetzt nur Vorschlag
    return x;
  });
  var eigene = alle ? appRegelTrainings_(o, b, false).map(function (x) { return x.training; }) : liste.map(function (x) { return x.training; });
  // 0.9.34: offen, solange Minimum ODER die Frage „Absage nur mit Begründung?“ fehlt → Ersteinrichtung fragt nach
  return { ok: true, trainings: liste, offen: liste.filter(function (x) { return (!x.regel || typeof x.regel.grund !== 'boolean') && eigene.indexOf(x.training) >= 0; }).map(function (x) { return x.training; }),
    haupttrainer: eigene.length > 0, zusageStandard: appStandardVon_(b.name),   // 0.9.67
    darfAlle: alle && !b.nurLesen, standard: { frist: APP_REGEL_FRIST, spaet: APP_REGEL_SPAET } };
}

function appTrainingsRegelSpeichern_(b, a) {
  var alle = a.ansicht === 'obmann' && appHatRolle_(b, 'obmann') && !b.nurLesen;
  if (!alle && !appHatRolle_(b, 'trainer')) return appFehler_('ROLLE', 'Nur für Trainer:innen.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), training = String(a.training || '').trim();
  var meine = appRegelTrainings_(o, b, alle).map(function (x) { return x.training; });
  if (!training || meine.indexOf(training) < 0) return appFehler_('ROLLE', 'Regeln stellt die Haupttrainerin bzw. der Haupttrainer des Trainings ein.');
  var ganz = function (x) { return String(x === undefined || x === null ? '' : x).trim() === '' ? null : Math.round(Number(x)); };
  var min = ganz(a.min), max = ganz(a.max), frist = ganz(a.frist), spaet = ganz(a.spaet);
  if (!(min >= 1 && min <= 60)) return appFehler_('EINGABE', 'Bitte die Mindestteilnehmerzahl angeben (1–60).');
  if (max !== null && (isNaN(max) || max < min || max > 99)) return appFehler_('EINGABE', 'Das Maximum muss leer oder mindestens so groß wie das Minimum sein.');
  if (frist === null) frist = APP_REGEL_FRIST;
  if (isNaN(frist) || frist < 0 || frist > 168) return appFehler_('EINGABE', 'Anmeldefrist: 0 bis 168 Stunden.');
  if (spaet === null) spaet = APP_REGEL_SPAET;
  if (isNaN(spaet) || spaet < 0 || spaet > 20) return appFehler_('EINGABE', 'Spätmeldungen: 0 bis 20 je Semester.');
  var ja = function (x) { return x === true || x === 'true' || x === 'ja'; }, nein = function (x) { return x === false || x === 'false' || x === 'nein'; };
  if (!ja(a.grund) && !nein(a.grund)) return appFehler_('EINGABE', 'Bitte wählen, ob eine Absage begründet werden muss.');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var regeln = appRegeln_();
    regeln[training] = { min: min, max: max || 0, frist: frist, spaet: spaet, auto: a.auto !== false && a.auto !== 'false',
      grund: ja(a.grund), erinnerung: !nein(a.erinnerung), von: b.name, am: appIso_(appHeute_()) };
    appJsonPropSetzen_('TRAININGSREGELN', regeln);
  } finally {
    lock.releaseLock();
  }
  appCacheNachSchreiben_(b);
  return { ok: true, text: 'Gespeichert: ' + training + ' · mind. ' + min + (max ? ', höchstens ' + max : '') + ' · Frist ' + frist + ' h · ' + spaet + ' Spätmeldungen je Semester · Absage ' + (ja(a.grund) ? 'nur mit Begründung' : 'ohne Begründung') + '.' };
}

// ───────────── 0.9.67 (Basti 23.12.): „Zusagen“ oder „Absagen“ – was ohne eigene Antwort gilt ─────────────
// Jede Haupttrainerin / jeder Haupttrainer wählt einmal für alle eigenen Termine: 'offen' = der Kader muss aktiv ZUSAGEN (bis dahin bleibt
// jede:r uneingetragen, eine Absage braucht je nach Trainingsregel einen Grund), 'zu' = der Kader muss aktiv ABSAGEN (bis dahin gilt jede:r als zugesagt).
// Es werden keine Zeilen in „App-Zusagen“ angelegt: Die automatische Zusage wird beim Lesen ergänzt. Damit gilt sie auch für neu erstellte
// Termine und für Neuzugänge, und eigene Antworten bleiben beim Umschalten erhalten.
// Skripteigenschaft ZUSAGE_STANDARD: { '<Name klein>': [{ ab: 'JJJJ-MM-TT HH:MM', m: 'zu'|'offen' }, …] }. Es zählt der Eintrag, der zu Beginn des
// Termins galt – Vergangenes ändert sich beim Umschalten nie.

function appStandardAlle_() {
  if (!APP_MEMO.hasOwnProperty('_std')) APP_MEMO._std = appJsonProp_('ZUSAGE_STANDARD');
  return APP_MEMO._std;
}

/** Aktuelle Wahl einer Haupttrainerin / eines Haupttrainers: 'zu', 'offen' oder '' (noch nicht gewählt). */
function appStandardVon_(name) {
  var l = appStandardAlle_()[appNorm_(name)] || [];
  return l.length ? l[l.length - 1].m : '';
}

/** Was ohne eigene Antwort gilt: 'zu' (zugesagt), 'offen' (uneingetragen) oder '' (nicht gewählt). t = { id, datum (ISO), beginn, haupt, kader }. Turnier: Haupttrainer:innen des Kaders. */
function appStandardFuer_(o, t) {
  var alle = appStandardAlle_();
  if (!Object.keys(alle).length || !t.datum) return '';
  var turnier = /^T\|/.test(String(t.id)), wann = t.datum + ' ' + (turnier ? '00:00' : appZeitText_(t.beginn) || '00:00'), r = [];
  if (turnier && !APP_MEMO._stdHaupt) APP_MEMO._stdHaupt = appKaderHaupt_(o);
  (turnier ? APP_MEMO._stdHaupt[t.kader] || [] : [t.haupt]).forEach(function (n) {
    var g = (alle[appNorm_(n)] || []).filter(function (x) { return x.ab <= wann; }).pop();
    if (g && r.indexOf(g.m) < 0) r.push(g.m);
  });
  return r.length === 1 ? r[0] : '';   // mehrere Haupttrainer:innen mit verschiedener Wahl: keine Automatik
}

/**
 * 0.9.127 (Basti 27.12.): Sonderregel nur für diese Mitglieds-IDs. Bei Trainings zählt „Wo ich spiele“ wie bei allen, an Spieltagen dagegen nur der
 * Kader aus der Mitgliederliste: Basti trainiert bei den Mixed-Teams mit, gehört aber nicht zum Team.
 */
var APP_SPIELTAG_NUR_LISTE = ['M0063'];

/** Gehört diese Person am Spieltag des Kaders k zum Team? Alle anderen: wie eingetragen. */
function appSpieltagDabei_(o, b, k) {
  if (b.spielt.indexOf(k) < 0) return false;
  var id = appListe_(b.mitgliedsId)[0];
  if (APP_SPIELTAG_NUR_LISTE.indexOf(id) < 0) return true;
  return appMitgliederAlle_(o).liste.some(function (m) { return m.id === id && m.kader.indexOf(k) >= 0; });
}

/**
 * Alle, für die eine automatische Antwort in Frage kommt: aktive Mitglieder laut Memberlist und App-Zugänge ohne Memberlist-Eintrag.
 * name/email sind dieselben, unter denen die Person selbst antwortet (Eltern mit mehreren Kindern: „Nachname Vorname“ des Kindes).
 */
function appStandardPersonen_(o) {
  if (APP_MEMO._stdP) return APP_MEMO._stdP;
  var zugang = {}, bekannt = {}, out = [], neu = {};
  var ml = appMitgliederAlle_(o).liste;
  ml.forEach(function (m) { if (m.id) bekannt[m.id] = true; });
  var dazu = function (name, vorname, email, kader, id, namen) {
    out.push({ mid: id, name: name, vorname: vorname, email: email, h: appKeyHash_(appPersonKey_(email, name)), kader: kader, s: namen.map(appNamensSchluessel_) });
  };
  appAlleBenutzer_().forEach(function (u) {
    if (!u.aktiv || !u.email) return;
    var ids = appListe_(u.mitgliedsId).filter(function (id) { return bekannt[id]; });
    ids.forEach(function (id) { (zugang[id] = zugang[id] || []).push({ u: u, allein: appListe_(u.mitgliedsId).length === 1 }); });
    if (!ids.length && u.rollen.indexOf('spieler') >= 0 && u.spielt.length) dazu(u.name, appVorname_(u.name), u.email, u.spielt, '', [u.name]);
  });
  ml.forEach(function (m) {
    if (m.status !== 'Aktiv') return;
    var name = m.nachname + ' ' + m.vorname, z = (m.id && zugang[m.id]) || [], einzel = z.filter(function (x) { return x.allein; })[0], kader = m.kader.slice();
    if (einzel) einzel.u.spielt.forEach(function (k) { if (kader.indexOf(k) < 0) kader.push(k); });
    kader = kader.filter(function (k) { return !APP_KEIN_KADER_RE.test(k); });
    if (!kader.length) return;
    dazu(einzel ? einzel.u.name : name, m.vorname, einzel ? einzel.u.email : z.length ? z[0].u.email : appEmail_(m.email), kader, m.id, einzel ? [name, einzel.u.name] : [name]);
    if (APP_SPIELTAG_NUR_LISTE.indexOf(m.id) >= 0) out[out.length - 1].spieltag = m.kader;   // 0.9.127
  });
  appListProp_('KADER_NEU').forEach(function (x) { neu[x.id + '|' + x.k] = x.am; });
  APP_MEMO._stdNeu = neu;
  return (APP_MEMO._stdP = out);
}

/** Alle aus dem Kader dieses Termins, die nicht selbst geantwortet haben (Einträge aus appStandardPersonen_). */
function appOhneAntwort_(o, t, zs) {
  var turnier = /^T\|/.test(String(t.id)), ks = turnier ? appListe_(t.kader) : appTerminGruppen_(t);
  var alle = appStandardPersonen_(o), merk = APP_MEMO._stdJe = APP_MEMO._stdJe || {}, key = (turnier ? 'T|' : '') + ks.join('|'), da = {};
  // Neu im Kader: erst ab dem Tag, an dem die Person dazugekommen ist (ab = '' heißt: war immer dabei)
  if (!merk[key]) merk[key] = alle.map(function (p) {
    var ab = (turnier && p.spieltag || p.kader).filter(function (k) { return ks.indexOf(k) >= 0; }).map(function (k) { return APP_MEMO._stdNeu[p.mid + '|' + k] || ''; }).sort();
    return ab.length ? { p: p, ab: ab[0] } : null;
  }).filter(Boolean);
  zs.forEach(function (x) { da[appNamensSchluessel_(x.name)] = true; });
  return merk[key].filter(function (x) { return x.ab <= t.datum && !x.p.s.some(function (s) { return da[s]; }); }).map(function (x) { return x.p; });
}

/**
 * 0.9.104 (Basti 25.12.): Wer aus dem Kader hat noch nicht geantwortet? Nur für Trainer:innen dieses Termins und den Obmann, die von dort aus
 * eintragen können. Jede Person steht einmal in pool ({ k, n } wie bei den Köpfen), zurück kommen nur die Nummern – sonst würde die Antwort riesig.
 * null = es gilt automatisch „zugesagt“, dann stehen alle schon bei den Zusagen.
 */
function appPool_(o, t, zs, std, pool) {
  if (std === 'zu' || pool.aus) return null;
  var nr = pool.nr = pool.nr || {}, spitz = appSpitznamenAlle_(), l;
  try { l = appOhneAntwort_(o, t, zs); } catch (x) {   // Memberlist nicht lesbar: Termine trotzdem zeigen, nur ohne diese Liste
    console.error('Kader ohne Antwort: ' + (x && x.message || x)); pool.aus = true; return null;
  }
  return l.map(function (p) {
    if (!(p.h in nr)) nr[p.h] = pool.push({ k: p.h, n: spitz[p.h] || p.vorname || appVorname_(p.name) }) - 1;
    return nr[p.h];
  });
}

/** Zu-/Absagen eines Termins samt automatischer Antworten ({ …, auto: true, h }) für alle, die nicht selbst geantwortet haben. */
function appZusagenVoll_(o, t, zs) {
  if (t.status && t.status !== 'geplant') return zs;
  var std = appStandardFuer_(o, t);
  if (std !== 'zu') return zs;
  var out = zs.slice();
  appOhneAntwort_(o, t, zs).forEach(function (p) {
    out.push({ zeile: 0, name: p.name, vorname: p.vorname, email: p.email, antwort: 'zu', kommentar: '', grund: '', zeit: '', training: String(t.training || ''), spaet: false, auto: true, h: p.h, mid: p.mid });
  });
  return out;
}

/** Antwort dieser Person aus appZusagenVoll_: eigene Zeile, sonst die automatische (auch wenn das Mitglied mehrere Zugänge hat). */
function appMeineAntwort_(zs, b) {
  var id = b.kindAktiv || (appListe_(b.mitgliedsId).length === 1 ? appListe_(b.mitgliedsId)[0] : '');
  return zs.filter(function (x) { return appMeineZeile_(x.email, x.name, b); })[0] || (id && zs.filter(function (x) { return x.auto && x.mid === id; })[0]) || null;
}

/** Haupttrainer:in legt fest, was ohne eigene Antwort gilt: a.m = 'offen' (Kader muss zusagen) oder 'zu' (Kader muss absagen). */
function appZusageStandardSpeichern_(b, a) {
  if (!appHatRolle_(b, 'trainer')) return appFehler_('ROLLE', 'Nur für Trainer:innen.');
  var m = a.m === 'zu' || a.m === 'offen' ? a.m : '';
  if (!m) return appFehler_('EINGABE', 'Bitte „Zusagen“ oder „Absagen“ wählen.');
  if (!appRegelTrainings_(SpreadsheetApp.openById(APP.OBMANN_ID), b, false).length) return appFehler_('ROLLE', 'Das stellt die Haupttrainerin bzw. der Haupttrainer ein.');
  var lock = LockService.getScriptLock(), jetzt = appIso_(appHeute_()) + ' ' + Utilities.formatDate(new Date(), 'Europe/Vienna', 'HH:mm');
  lock.waitLock(20000);
  try {
    delete APP_MEMO._std;
    var alle = appStandardAlle_(), k = appNorm_(b.name), l = alle[k] || [];
    if (!l.length || l[l.length - 1].m !== m) {
      l = l.filter(function (x) { return x.ab !== jetzt; });
      if (!l.length || l[l.length - 1].m !== m) l.push({ ab: jetzt, m: m });
      alle[k] = l.slice(-30);
      appJsonPropSetzen_('ZUSAGE_STANDARD', alle);
    }
  } finally {
    lock.releaseLock();
  }
  appCacheNachSchreiben_(b);
  return { ok: true, m: m, text: m === 'zu' ? 'Gespeichert: Alle gelten als zugesagt, bis sie absagen.' : 'Gespeichert: Alle bleiben uneingetragen, bis sie zu- oder absagen.' };
}

/** Alle 15 Minuten (Trigger von AppTriggerEinrichten): Mindestteilnehmer 1 h vor Beginn prüfen. */
function AppViertelstunde() {
  try { if (appSaisonFaellig_()) return { saison: appSaisonWechsel_() }; } catch (x) { console.error('Saisonwechsel: ' + (x && x.stack || x)); }   // 0.9.131: in dieser Zeit nichts anderes an den Dateien ändern
  try { appEinstiegEinrichten_(); } catch (x) { console.error('Einstieg einrichten: ' + (x && x.stack || x)); }   // 0.9.139
  try { appKaderUmbenennen_(); } catch (x) { console.error('Kader umbenennen: ' + (x && x.stack || x)); }   // 0.9.117, 0.9.138
  var r = appMindestPruefen_();
  if (r.abgesagt.length) Logger.log(JSON.stringify(r));
  try { r.erinnert = appZusageErinnern_(); } catch (x) { console.error('Zusage-Erinnerung: ' + (x && x.stack || x)); }   // 0.9.85
  try { if (PropertiesService.getScriptProperties().getProperty('CAMP_POST0')) r.camp = appCampPostSenden_(); } catch (x) { console.error('Camp-Mails: ' + (x && x.stack || x)); }   // 0.9.88
  try { if (appInstaFaellig_()) r.instagram = appInstaAbholen_(); } catch (x) { console.error('Instagram: ' + appInstaOhneToken_(x && x.message || x)); }   // 0.9.49
  try { if (appInstaStorysFaellig_()) r.storys = appInstaStorysAbholen_(); } catch (x) { console.error('Instagram-Storys: ' + appInstaOhneToken_(x && x.message || x)); }   // 0.9.82
  try { r.plan = appPlanAbgleich_(false); } catch (x) { console.error('Plan ↔ Trainerdateien: ' + (x && x.stack || x)); }   // 0.9.75
  try { r.saisonplan = appSaisonErinnern_(); } catch (x) { console.error('Saisonplan-Erinnerung: ' + (x && x.stack || x)); }   // 0.9.131
  // 0.9.44: einmal pro Stunde Mitgliederliste ↔ App-Benutzer abgleichen (Fehler stören die Mindest-Prüfung nicht)
  try { if (appAbgleichFaellig_()) r.abgleich = AppMitgliederAbgleich(); } catch (x) { console.error('Abgleich: ' + (x && x.stack || x)); }
  return r;
}

// ───────────── 0.9.117 (Basti 27.12.): Kader „3DLL“ heißt „3LLD“ ─────────────
// Lesen kann die App beide Namen (appListe_). Diese Funktion räumt einmalig die Zellen auf, damit auch Formeln und Filter im Sheet stimmen:
// Termine (Kader), App-Benutzer (Kader, Spielt in) und die Beitragstabelle im Tab Finanzen (Kader). Geändert werden nur betroffene Zellen.
// 0.9.138 (Basti 29.12.): „U18 LK“ heißt „3LLD LK“. Dazu auch Trainings, Memberlist, E-Mail-Verteiler, App-Spieltage, App-Einladungen, App-Saisonplan und JK-Daten,
// jeweils die Spalte „Kader“ laut Kopfzeile. Im Sheet am 29.12. schon von Hand umbenannt, die Funktion fängt Nachzügler ab.
// Skripteigenschaft KADER_NAMEN = erledigt am. Zum Wiederholen die Eigenschaft löschen.
/** → Anzahl der geänderten Zellen. */
function appKaderUmbenennen_() {
  var p = PropertiesService.getScriptProperties();
  if (p.getProperty('KADER_NAMEN')) return 0;
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), n = 0;
  var spalte = function (s, abZeile, nr) {
    if (!s || s.getLastRow() < abZeile) return;
    s.getRange(abZeile, nr, s.getLastRow() - abZeile + 1, 1).getValues().forEach(function (z, i) {
      var neu = appKaderText_(z[0]);
      if (neu !== z[0]) { s.getRange(abZeile + i, nr).setValue(neu); n++; }
    });
  };
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    spalte(o.getSheetByName('Termine'), APP.R0, 7);
    spalte(o.getSheetByName(APP.TAB_BENUTZER), APP.R0, 6);
    spalte(o.getSheetByName(APP.TAB_BENUTZER), APP.R0, 9);
    var f = o.getSheetByName('Finanzen');
    if (f) f.getRange(1, 1, Math.min(f.getLastRow(), 80), Math.min(f.getLastColumn(), 16)).getValues().some(function (z, i) {
      var h = z.map(function (x) { return String(x).trim(); });
      if (h.indexOf('Beitrag') < 0 || h.indexOf('Art') < 0 || h.indexOf('Kader') < 0) return false;
      spalte(f, i + 2, h.indexOf('Kader') + 1);
      return true;
    });
    // 0.9.138: Spalte „Kader“ laut Kopfzeile (in den ersten 8 Zeilen)
    o.getSheets().forEach(function (s) {
      if (!/^(Memberlist.*|Trainings|E-Mail-Verteiler|App-Spieltage|App-Einladungen|App-Saisonplan|JK-Daten)$/.test(s.getName()) || !s.getLastRow()) return;
      s.getRange(1, 1, Math.min(s.getLastRow(), 8), s.getLastColumn()).getValues().some(function (z, i) {
        var k = z.map(function (x) { return String(x).trim(); }).indexOf('Kader');
        if (k < 0) return false;
        spalte(s, i + 2, k + 1);
        return true;
      });
    });
    SpreadsheetApp.flush();
    p.setProperty('KADER_NAMEN', appIso_(appHeute_()));
  } finally {
    lock.releaseLock();
  }
  if (n) { appZaehlerNeu_(['gen', 'bgen', 'pfgen']); APP_MEMO = {}; }
  return n;
}

// ───────────── 0.9.85 (Basti 24.12.): Push-Erinnerung an alle, die noch nicht geantwortet haben ─────────────
// Einmal am Tag beim ersten Lauf ab 16 Uhr, nie nach 20 Uhr. Dran ist ein Training, wenn seine Anmeldefrist bis zum nächsten Tag 17 Uhr
// abläuft (mindestens 12 Stunden vor Beginn, damit niemand erst kurz davor erinnert wird). Erinnert wird, wo auch die Startseite erinnert.
// Skripteigenschaft ZUSAGE_ERINNERT: { tag: letzter Lauf, ids: { Termin-ID: Termindatum } } – je Termin nur eine Erinnerung.
var APP_ERINNERN_AB = 16 * 60, APP_ERINNERN_BIS = 20 * 60, APP_ERINNERN_VORLAUF = 12;

/** → Anzahl der erinnerten Zugänge. */
function appZusageErinnern_() {
  var hIso = appIso_(appHeute_()), tag = appWienMin_(hIso, '00:00'), jetzt = appJetztMin_();
  if (jetzt < tag + APP_ERINNERN_AB || jetzt >= tag + APP_ERINNERN_BIS) return 0;
  if (typeof pushKonto_ !== 'function' || !pushKonto_()) return 0;
  var stand = appJsonProp_('ZUSAGE_ERINNERT'), ids = {};
  if (stand.tag === hIso) return 0;
  Object.keys(stand.ids || {}).forEach(function (id) { if (stand.ids[id] >= hIso) ids[id] = stand.ids[id]; });
  var o = appDatei_(), zusagen = appZusagenLesen_(o), faellig = [];
  appTermineRoh_(o).forEach(function (t) {
    if (t.datum < hIso || ids[t.id]) return;
    var beginn = appWienMin_(t.datum, t.beginn);
    if (beginn > tag + 10 * 1440) return;   // die längste Frist sind 7 Tage: erst billig filtern
    var f = appFragtNachAntwort_(o, t);
    if (!f) return;
    var frist = f.regel ? Number(f.regel.frist) || 0 : 0, ende = beginn - Math.max(frist, APP_ERINNERN_VORLAUF) * 60;
    if (ende <= jetzt || ende > tag + 1440 + 17 * 60) return;
    ids[t.id] = t.datum;
    faellig.push({ t: t, beginn: beginn, bis: frist ? beginn - frist * 60 : 0 });
  });
  appJsonPropSetzen_('ZUSAGE_ERINNERT', { tag: hIso, ids: ids });   // vor dem Senden: lieber keine als zwei Erinnerungen
  if (!faellig.length) return 0;
  faellig.sort(function (x, y) { return x.beginn - y.beginn; });

  // Wer fehlt: je Person (Geschwister getrennt), geschickt an jeden Zugang, der diese Person verwaltet
  var jeMail = {}, zugaenge = appAlleBenutzer_().filter(function (u) { return u.aktiv && u.email; });
  faellig.forEach(function (f) {
    var gruppen = appTerminGruppen_(f.t), da = {};
    (zusagen[f.t.id] || []).forEach(function (x) { if (x.antwort) da[appNamensSchluessel_(x.name)] = true; });
    appStandardPersonen_(o).forEach(function (p) {
      if (p.s.some(function (s) { return da[s]; })) return;
      if (!p.kader.some(function (k) { var am = APP_MEMO._stdNeu[p.mid + '|' + k]; return gruppen.indexOf(k) >= 0 && (!am || am <= f.t.datum); })) return;
      zugaenge.forEach(function (u) {
        var meine = appListe_(u.mitgliedsId);
        if (p.mid ? meine.indexOf(p.mid) < 0 : u.email !== p.email) return;
        (jeMail[u.email] = jeMail[u.email] || []).push({ f: f, wer: meine.length > 1 ? p.vorname + ': ' : '' });
      });
    });
  });
  var gleiche = {};   // gleicher Text → eine Sendung
  Object.keys(jeMail).forEach(function (mail) {
    var l = jeMail[mail], zeile = function (x) { return x.wer + x.f.t.training + ', ' + appMinText_(x.f.beginn); }, erster = l[0].f, n;
    if (l.length === 1) n = { titel: 'Kommst du zum Training?', url: './#termine/' + encodeURIComponent(erster.t.id),
      text: zeile(l[0]) + '. Bitte ' + (erster.bis ? 'bis ' + appMinText_(erster.bis) + ' ' : '') + 'zu- oder absagen.' };
    else n = { titel: 'Bitte noch antworten: ' + l.length + ' Trainings', text: l.map(zeile).join(' · '), url: './#start' };
    n.tag = 'antwort-' + hIso;
    var k = JSON.stringify(n);
    (gleiche[k] = gleiche[k] || { n: n, an: [] }).an.push(mail);
  });
  Object.keys(gleiche).forEach(function (k) { appPushAn_(gleiche[k].an, gleiche[k].n); });
  return Object.keys(jeMail).length;
}

// 0.9.30 (Basti 18.12.): automatische Absage AUS, solange nicht alle Kader in der App sind (nur Hobby Kraiwiesen live,
// Rest läuft über Klubraum). Wieder einschalten nur auf Bastis Wunsch: Skripteigenschaft MINDEST_AUTO = an.
function appMindestAutoAn_() {
  try { return String(PropertiesService.getScriptProperties().getProperty('MINDEST_AUTO') || '').toLowerCase() === 'an'; } catch (x) { return false; }
}

function appMindestPruefen_() {
  var regeln = appRegeln_(), out = { geprueft: 0, abgesagt: [], aus: !appMindestAutoAn_() };
  if (out.aus) return out;
  if (!Object.keys(regeln).length) return out;
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), tm = o.getSheetByName('Termine'), hIso = appIso_(appHeute_()), jetzt = appJetztMin_();
  var erledigt = appJsonProp_('MINDEST_GEPRUEFT'), neuErledigt = {};
  Object.keys(erledigt).forEach(function (id) { if (erledigt[id] >= hIso) neuErledigt[id] = erledigt[id]; });   // nur heute behalten
  var zusagen = appZusagenLesen_(o), benutzer = null;
  appTermineRoh_(o).forEach(function (t) {
    if (t.datum !== hIso || t.status !== 'geplant' || neuErledigt[t.id]) return;
    var r = regeln[String(t.training || '').trim()];
    if (!r || !r.min || r.auto === false) return;
    var bis = appWienMin_(t.datum, t.beginn) - jetzt;
    if (bis <= 0 || bis > APP_MINDEST_VORLAUF) return;
    neuErledigt[t.id] = hIso;
    out.geprueft++;
    var zu = appZusagenVoll_(o, t, zusagen[t.id] || []).filter(function (x) { return x.antwort === 'zu'; });
    if (zu.length >= r.min) return;
    var grund = 'Zu wenige Anmeldungen (' + zu.length + ' von mindestens ' + r.min + ')';
    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    var w;
    try {
      var z = appTerminZeile_(tm, t.id);
      if (!z || String(z.werte[11] || 'geplant') !== 'geplant') return;
      w = z.werte;
      tm.getRange(z.zeile, 12, 1, 2).setValues([['abgesagt', grund]]);
      tm.getRange(z.zeile, 16, 1, 2).setValues([['App (Mindestteilnehmer)', new Date()]]);
    } finally {
      lock.releaseLock();
    }
    benutzer = benutzer || appAlleBenutzer_();
    var ht = benutzer.filter(function (u) { return u.aktiv && t.haupt && appNorm_(u.name) === appNorm_(t.haupt); })[0];
    if (ht && ht.trainerDatei && !appSpielerTraining_(t) && w[1] instanceof Date)
      appAusfallVermerken_({ trainerDatei: ht.trainerDatei }, w[1], w[3], w[4], 'Ausgefallen (zu wenige Anmeldungen): ' + t.training, w);
    var leitung = benutzer.filter(function (u) { return u.aktiv && t.hauptAlle.map(appNorm_).indexOf(appNorm_(u.name)) >= 0; }).map(function (u) { return u.email; });
    appPushAn_(zu.map(function (x) { return x.email; }).concat(leitung), {
      titel: 'Training fällt aus: ' + t.training,
      text: appDeText_(appDatum_(t.datum)) + ', ' + t.beginn + ' – ' + grund + '.',
      url: './#termine/' + encodeURIComponent(t.id), tag: 'termin-' + t.id
    });
    out.abgesagt.push({ id: t.id, training: t.training, zu: zu.length, min: r.min });
  });
  appJsonPropSetzen_('MINDEST_GEPRUEFT', neuErledigt);
  if (out.abgesagt.length) appZaehlerNeu_(['gen', 'bgen']);
  return out;
}



// ───────────── 0.9.15: Profilbild, Spitzname, Köpfe in der Zu-/Absage-Liste (Basti 15.12.) ─────────────
// Bild: im Gerät auf 256×256 JPEG verkleinert, im Vereins-Drive „App Profilbilder“ (privat, nie freigegeben) abgelegt
// und nur über die API an angemeldete Mitglieder ausgeliefert. Upload nur mit Zustimmung (bei Kindern: Elternteil).
// Schlüssel je Person = E-Mail|Name (Geschwister teilen sich die Eltern-Adresse). Skripteigenschaften PB_<hash> (Datei-ID)
// und SN_<hash> (Spitzname). Gäste sehen keine Bilder.

var APP_BILD_ORDNER = 'App Profilbilder', APP_BILD_MAX = 90000, APP_SPITZNAME_MAX = 20;
var APP_SN_ALLE = null;

function appPersonKey_(email, name) { return appEmail_(email) + '|' + appNorm_(name); }
function appKeyHash_(k) { return appHash_(k).slice(0, 24); }

function appSpitznamenAlle_() {
  if (APP_SN_ALLE) return APP_SN_ALLE;
  var alle = {}, props = {};
  try { var pr = PropertiesService.getScriptProperties(); props = typeof pr.getProperties === 'function' ? pr.getProperties() : {}; } catch (x) { props = {}; }
  Object.keys(props).forEach(function (k) { if (k.indexOf('SN_') === 0) alle[k.slice(3)] = props[k]; });
  return (APP_SN_ALLE = alle);
}
function appSpitzname_(key) { return appSpitznamenAlle_()[appKeyHash_(key)] || ''; }

/** { k: Schlüssel-Hash, n: Spitzname oder Vorname, a: zu|ab } */
function appPersonKopf_(email, name, antwort) {
  var k = appPersonKey_(email, name), h = appKeyHash_(k);
  return { k: h, n: appSpitznamenAlle_()[h] || appVorname_(String(name || '').trim()), a: antwort || '' };
}

/**
 * 0.9.34 (Basti 18.12.): Kopf (Profilbild + Spitz-/Vorname, Tipp → Profil) für ein Mitglied per Mitglieds-ID.
 * Gleicher Schlüssel wie appPerson_: eigener Zugang (Name des Zugangs) oder Eltern-Zugang mit „Nachname Vorname“.
 * Mitglieder ohne App-Zugang bekommen null (nur Anfangsbuchstabe, kein Link). Je Anfrage einmal aufgebaut.
 */
function appKopfNachId_(id, liste) {
  if (!APP_MEMO._koepfeId) {
    var karte = {}, mm = {};
    (liste || appMitgliederAlle_(appDatei_()).liste).forEach(function (m) { if (m.id) mm[m.id] = m; });
    appAlleBenutzer_().forEach(function (u) {
      if (!u.aktiv || !u.email) return;
      appListe_(u.mitgliedsId).forEach(function (mid) {
        var m = mm[mid];
        if (!m || karte[mid]) return;
        var nn = appNorm_(u.name), eigen = nn === appNorm_(m.nachname + ' ' + m.vorname) || nn === appNorm_(m.vorname + ' ' + m.nachname);
        var h = appKeyHash_(appPersonKey_(u.email, eigen ? u.name : m.nachname + ' ' + m.vorname));
        karte[mid] = { k: h, n: appSpitznamenAlle_()[h] || m.vorname };
      });
    });
    APP_MEMO._koepfeId = karte;
  }
  return APP_MEMO._koepfeId[id] || null;
}

/** 0.9.18: Kopf einer Trainerin / eines Trainers (Name wie im Tab Trainer) – E-Mail aus App-Benutzer, gemerkt je Aufruf. */
var APP_TRAINER_KOEPFE = null;
function appTrainerKopf_(name) {
  if (!APP_TRAINER_KOEPFE) {
    APP_TRAINER_KOEPFE = { mail: {}, kopf: {} };
    appAlleBenutzer_().forEach(function (u) { if (u.aktiv && u.email && u.name) APP_TRAINER_KOEPFE.mail[appNorm_(u.name)] = { email: u.email, name: u.name }; });
  }
  var nn = appNorm_(name);
  if (nn in APP_TRAINER_KOEPFE.kopf) return APP_TRAINER_KOEPFE.kopf[nn];
  var u = APP_TRAINER_KOEPFE.mail[nn], kp = null;
  if (u) { var h = appKeyHash_(appPersonKey_(u.email, u.name)); kp = { k: h, n: appSpitznamenAlle_()[h] || appVorname_(u.name) }; }
  APP_TRAINER_KOEPFE.kopf[nn] = kp;
  return kp;
}

/**
 * 0.9.18: Profil einer Person aus den Zu-/Absage-Köpfen (a.k = Schlüssel-Hash).
 * Sichtbarkeit: Obmann/Vorstand (Ansicht Obmann) alles; Trainer:in (Ansicht Trainer:in) bei eigenen Kadern
 * Geburtsdatum + Telefon; Mitglieder Name + Kader nur, wenn die Person „alle Mitglieder“ gewählt hat, sonst nur Vor-/Spitzname.
 */
function appPerson_(b, a) {
  if (appIstNurGast_(b)) return appFehler_('ROLLE', 'Für Gäste nicht möglich.');
  var h = String(a.k || '');
  if (!/^[0-9a-f]{24}$/.test(h)) return appFehler_('EINGABE', 'Unbekannte Person.');
  var o = appDatei_(), alle = appAlleBenutzer_(), treffer = null, mliste = null;
  alle.some(function (u) { if (u.email && appKeyHash_(appPersonKey_(u.email, u.name)) === h) { treffer = { u: u, name: u.name }; return true; } return false; });
  if (!treffer) {
    mliste = appMitgliederAlle_(o).liste;
    alle.some(function (u) {
      return appListe_(u.mitgliedsId).some(function (id) {
        var m = mliste.filter(function (x) { return x.id === id; })[0];
        if (!m) return false;
        var n1 = m.nachname + ' ' + m.vorname;
        if (appKeyHash_(appPersonKey_(u.email, n1)) === h) { treffer = { u: u, name: n1, m: m }; return true; }
        return false;
      });
    });
  }
  if (!treffer) return appFehler_('EINGABE', 'Diese Person ist nicht (mehr) in der App.');
  var u = treffer.u, name = treffer.name;
  if (!treffer.m) {
    mliste = mliste || appMitgliederAlle_(o).liste;
    var ids = appListe_(u.mitgliedsId), nn = appNorm_(name);
    treffer.m = mliste.filter(function (x) { return ids.indexOf(x.id) >= 0 && (appNorm_(x.nachname + ' ' + x.vorname) === nn || appNorm_(x.vorname + ' ' + x.nachname) === nn); })[0]
      || (ids.length === 1 ? mliste.filter(function (x) { return x.id === ids[0]; })[0] : null);
  }
  var m = treffer.m, kader = m ? m.kader : u.spielt;
  var ansicht = String(a.ansicht || ''), stufe = 'mitglied';
  if (ansicht === 'obmann' && (appHatRolle_(b, 'obmann') || appHatRolle_(b, 'vorstand'))) stufe = 'obmann';
  else if (ansicht === 'trainer' && appHatRolle_(b, 'trainer')) {
    var meine = appMeineKader_(o, b);
    if (kader.some(function (k) { return meine[k]; })) stufe = 'trainer';
  }
  var teile = name.split(/\s+/), vor = m ? m.vorname : appVorname_(name), nach = m ? m.nachname : teile.slice(0, -1).join(' ');
  var p = { ok: true, k: h, anzeige: appSpitznamenAlle_()[h] || vor, stufe: stufe, ich: u.email === b.email && appNorm_(name) === appNorm_(b.name),
    trainer: u.rollen.indexOf('trainer') >= 0 };
  var offen = stufe !== 'mitglied' || u.sichtbar === APP_SICHTBAR_ALLE || p.ich;
  if (offen) { p.vorname = vor; p.nachname = nach; p.kader = kader; p.social = appSocialLesen_(h); }   // 0.9.47: Social Media folgt derselben Einstellung
  else p.hinweis = 'Mehr sehen nur Trainer:innen und der Obmann (Einstellung im Profil dieser Person).';
  if (stufe === 'trainer' || stufe === 'obmann') { p.geburtsdatum = m ? (m.geburtsdatum || m.jahrgang) : ''; p.mobil = m ? m.mobil : ''; }
  if (stufe === 'obmann') {
    p.email = (m && m.email) || (u.email.indexOf('.invalid') > 0 ? '' : u.email);
    p.adresse = m ? [m.strasse, [m.plz, m.ort].filter(String).join(' ')].filter(String).join(', ') : '';
    p.id = m ? m.id : ''; p.status = m ? m.status : '';
  }
  return p;
}

function appSpitznameSetzen_(b, a) {
  if (appIstNurGast_(b)) return appFehler_('ROLLE', 'Für Gäste nicht möglich.');
  var t = String(a.spitzname || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, APP_SPITZNAME_MAX);
  var h = appKeyHash_(appPersonKey_(b.email, b.name)), pr = PropertiesService.getScriptProperties();
  if (t) pr.setProperty('SN_' + h, t); else if (typeof pr.deleteProperty === 'function') pr.deleteProperty('SN_' + h); else pr.setProperty('SN_' + h, '');
  APP_SN_ALLE = null;
  appCacheNachSchreiben_(b);
  return { ok: true, spitzname: t, text: t ? 'Spitzname gespeichert: ' + t : 'Spitzname entfernt – angezeigt wird dein Vorname.' };
}

function appBildLesen_(key) {
  var h = appKeyHash_(key), c = CacheService.getScriptCache(), hit = c.get('pb:' + h);
  if (hit !== null && hit !== undefined) return hit || '';
  var id = PropertiesService.getScriptProperties().getProperty('PB_' + h), url = '';
  if (id) {
    try { var bl = DriveApp.getFileById(id).getBlob(); url = 'data:' + bl.getContentType() + ';base64,' + Utilities.base64Encode(bl.getBytes()); }
    catch (x) { url = ''; }
  }
  try { c.put('pb:' + h, url, 21600); } catch (x) { }
  return url;
}

/** Foto einer Person löschen (Datei, Verweis, Zwischenspeicher); h = Schlüssel-Hash. */
function appBildEntfernen_(h) {
  var pr = PropertiesService.getScriptProperties(), id = pr.getProperty('PB_' + h);
  if (id) { try { DriveApp.getFileById(id).setTrashed(true); } catch (x) { } }
  if (typeof pr.deleteProperty === 'function') pr.deleteProperty('PB_' + h); else pr.setProperty('PB_' + h, '');
  CacheService.getScriptCache().put('pb:' + h, '', 21600);
}

/**
 * 0.9.74 (Basti 23.12.): Zustimmung „Bild darf sichtbar sein“ bleibt gespeichert (PBZ_<Hash> = Datum), auch ohne Bild.
 * Zurückziehen entfernt auch das Bild – ohne Zustimmung darf es nicht sichtbar bleiben.
 */
function appBildZustimmung_(b, a) {
  if (appIstNurGast_(b)) return appFehler_('ROLLE', 'Für Gäste nicht möglich.');
  var h = appKeyHash_(appPersonKey_(b.email, b.name)), pr = PropertiesService.getScriptProperties(), ja = a.wert === true;
  if (ja) pr.setProperty('PBZ_' + h, appIso_(appHeute_()));
  else {
    if (pr.getProperty('PB_' + h)) appBildEntfernen_(h);
    if (typeof pr.deleteProperty === 'function') pr.deleteProperty('PBZ_' + h); else pr.setProperty('PBZ_' + h, '');
  }
  appCacheNachSchreiben_(b);
  return { ok: true, wert: ja, text: ja ? 'Zustimmung gespeichert.' : 'Zustimmung zurückgezogen, dein Bild ist nicht mehr sichtbar.' };
}

function appProfilBild_(b, a) {
  if (appIstNurGast_(b)) return appFehler_('ROLLE', 'Für Gäste nicht möglich.');
  var key = appPersonKey_(b.email, b.name), h = appKeyHash_(key), pr = PropertiesService.getScriptProperties();
  var altId = pr.getProperty('PB_' + h);
  if (a.entfernen) {
    appBildEntfernen_(h);
    appCacheNachSchreiben_(b);
    return { ok: true, bild: '', text: 'Profilbild entfernt.' };
  }
  if (a.zustimmung !== true) return appFehler_('EINGABE', 'Bitte bestätige, dass das Bild in der App für Vereinsmitglieder sichtbar sein darf.');
  var m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+\/=]+)$/.exec(String(a.bild || ''));
  if (!m) return appFehler_('EINGABE', 'Bild nicht lesbar. Bitte ein Foto (JPG/PNG) wählen.');
  if (m[2].length > APP_BILD_MAX * 4 / 3) return appFehler_('EINGABE', 'Bild zu groß. Bitte ein anderes Foto wählen.');
  var blob = Utilities.newBlob(Utilities.base64Decode(m[2]), 'image/' + m[1], h + '.' + (m[1] === 'jpeg' ? 'jpg' : m[1]));
  var f = appOrdner_(null, APP_BILD_ORDNER).createFile(blob);
  pr.setProperty('PB_' + h, f.getId());
  pr.setProperty('PBZ_' + h, appIso_(appHeute_()));   // 0.9.74
  if (altId && altId !== f.getId()) { try { DriveApp.getFileById(altId).setTrashed(true); } catch (x) { } }
  var url = 'data:image/' + m[1] + ';base64,' + m[2];
  try { CacheService.getScriptCache().put('pb:' + h, url, 21600); } catch (x) { }
  appCacheNachSchreiben_(b);
  return { ok: true, bild: url, text: 'Profilbild gespeichert.' };
}

/** Bilder zu Schlüsseln (aus der Zu-/Absage-Liste), höchstens 40 je Aufruf; nur angemeldete Mitglieder. */
function appBilder_(b, a) {
  if (appIstNurGast_(b)) return { ok: true, bilder: {} };
  var keys = (Array.isArray(a.keys) ? a.keys : []).map(String).filter(function (k) { return /^[0-9a-f]{24}$/.test(k); }).slice(0, 40);
  var pr = PropertiesService.getScriptProperties(), c = CacheService.getScriptCache(), out = {};
  keys.forEach(function (h) {
    var hit = c.get('pb:' + h);
    if (hit === null || hit === undefined) {
      var id = pr.getProperty('PB_' + h);
      hit = '';
      if (id) { try { var bl = DriveApp.getFileById(id).getBlob(); hit = 'data:' + bl.getContentType() + ';base64,' + Utilities.base64Encode(bl.getBytes()); } catch (x) { } }
      try { c.put('pb:' + h, hit, 21600); } catch (x) { }
    }
    if (hit) out[h] = hit;
  });
  return { ok: true, bilder: out };
}


// ───────────── 0.9.16: Turnierplanung, Events, Livestream, Chat und Fahrgemeinschaft je Termin ─────────────
// Spieltage: Jahreskalender (JK-Daten, pflegt der Obmann in der Datei) + Tab „App-Spieltage“ (Obmann und Haupttrainer:innen
// für ihre Kader in der App). Heimspiel = Ort VS/MS Eugendorf. Livestream-Links (YouTube) je Spieltag in der Skripteigenschaft
// LIVESTREAMS; sie erscheinen im Newsfeed und in der Bibliothek (Seite Live). Chat: Tab „App-Chat“. Fahrgemeinschaften: Tab „App-Fahrten“.

var APP_TAB_SPIELTAG = 'App-Spieltage';
var APP_KOPF_SPIELTAG = ['ID', 'Datum', 'Kader', 'Bezeichnung', 'Ort', 'Beginn', 'Eingetragen von', 'Eingetragen am', 'Treffpunkt', 'Gegner'];
var APP_TAB_CHAT = 'App-Chat';
var APP_KOPF_CHAT = ['Termin-ID', 'Zeit', 'Name', 'E-Mail', 'Text', 'Gelöscht'];
var APP_TAB_FAHRT = 'App-Fahrten';
var APP_KOPF_FAHRT = ['ID', 'Termin-ID', 'Fahrer:in', 'E-Mail', 'Abfahrt', 'Hinfahrt', 'Rückfahrt', 'Plätze', 'Treffpunkt', 'Beschreibung', 'Mitfahrer (JSON)', 'Erstellt am'];
var APP_YOUTUBE_RE = /^https:\/\/(www\.|m\.)?(youtube\.com\/(watch\?v=|live\/|embed\/)|youtu\.be\/)[\w\-?=&#.%\/]+$/i;

function appSpieltagTab_(o) {
  var s = o.getSheetByName(APP_TAB_SPIELTAG);
  if (s && s.getMaxColumns() >= APP_KOPF_SPIELTAG.length) return s;   // vor 0.9.120 ohne Treffpunkt und Gegner: appBlatt_ ergänzt die Spalten, die Zeilen bleiben
  return appBlatt_(o, APP_TAB_SPIELTAG, 'Spieltage aus der App (Obmann, Trainer:innen)', APP_KOPF_SPIELTAG, [80, 100, 200, 220, 200, 70, 180, 130, 180, 160]);
}

/**
 * JK-Liste um die App-Spieltage ergänzen. Steht ein Kader am selben Tag schon im Jahreskalender, bleibt es EIN Spieltag: Ort, Beginn, Treffpunkt und Gegner
 * aus der App kommen dort dazu (0.9.120, vorher nur der Ort). j.app = der ganze Eintrag aus dem Tab „App-Spieltage“ zum Ändern.
 */
function appSpieltageApp_(o, jk) {
  var out = jk.slice(), text = function (w) { return w instanceof Date ? appZeitText_(w) : String(w == null ? '' : w).trim(); };
  appZeilenWerte_(o, APP_TAB_SPIELTAG, APP_KOPF_SPIELTAG.length).forEach(function (z, i) {
    var id = String(z[0] || '').trim(), d = z[1] instanceof Date ? z[1] : (appIsoDatum_(String(z[1])) || null);
    if (!id || !d) return;
    var iso = appIso_(d), app = { id: id, datum: iso, kader: appListe_(z[2]), bezeichnung: String(z[3] || '').trim(), ort: String(z[4] || '').trim(), beginn: appZeitText_(z[5]),
      von: String(z[6] || '').trim(), treffpunkt: text(z[8]), gegner: text(z[9]) };
    var dazu = function (j) { ['ort', 'beginn', 'treffpunkt', 'gegner'].forEach(function (f) { if (app[f]) j[f] = app[f]; }); j.app = app; return j; };
    var kader = app.kader.slice();
    jk.forEach(function (j) {
      if (appIso_(j.d) !== iso) return;
      var alle = appListe_(j.kader), da = alle.filter(function (k) { return kader.indexOf(k) >= 0; }), rest = alle.filter(function (k) { return da.indexOf(k) < 0; });
      if (!da.length) return;
      kader = kader.filter(function (k) { return da.indexOf(k) < 0; });
      if (!rest.length) { dazu(j); return; }
      j.kader = rest.join(', ');   // nur ein Teil der Kader dieser Zeile: eigener Eintrag, die Hallensperre bleibt bei der Zeile
      out.push(dazu({ d: j.d, kader: da.join(', '), bezeichnung: j.bezeichnung, hallen: [], ort: j.ort, quelle: 'jk' }));
    });
    if (kader.length) out.push(dazu({ d: new Date(d.getFullYear(), d.getMonth(), d.getDate()), kader: kader.join(', '), bezeichnung: app.bezeichnung, hallen: [], ort: '', beginn: '', quelle: 'app', sid: id, zeile: APP.R0 + i, von: app.von }));
  });
  return out;
}

/** Überschrift im Kalender: „Heimspiel gegen X: Landesliga“; reine Einträge aus dem Jahreskalender bleiben „Turnier: …“. */
function appSpieltagTitel_(j, heim) {
  var bez = j.bezeichnung && !/^(turnier|spieltag)$/i.test(j.bezeichnung) ? ': ' + j.bezeichnung : '';
  return (j.app || j.quelle === 'app' ? (heim ? 'Heimspiel' : 'Auswärtsspiel') + (j.gegner ? ' gegen ' + j.gegner : '') : 'Turnier') + bez;
}

function appLiveLinks_() { return appJsonProp_('LIVESTREAMS'); }
function appLiveSchluessel_(iso, kader) { return iso + '|' + kader; }

/** Darf b Spieltage für diesen Kader eintragen? Obmann (schreibend) alle, Haupttrainer:innen ihre Kader. */
function appDarfSpieltag_(o, b, kaderListe, alle) {
  if (alle && appHatRolle_(b, 'obmann') && !b.nurLesen) return true;
  if (!appHatRolle_(b, 'trainer')) return false;
  var haupt = appKaderHaupt_(o), name = appNorm_(b.name);
  return kaderListe.length > 0 && kaderListe.every(function (k) { return (haupt[k] || []).some(function (n) { return appNorm_(n) === name; }); });
}

function appMeineHauptKader_(o, b) {
  var haupt = appKaderHaupt_(o), name = appNorm_(b.name);
  return Object.keys(haupt).filter(function (k) { return haupt[k].some(function (n) { return appNorm_(n) === name; }); });
}

/** Alle Spieltage der Saison (Monatsansicht in der App). */
function appSpieltage_(b, a) {
  var o = appDatei_(), alle = a.ansicht === 'obmann' && appHatRolle_(b, 'obmann');
  var ab = appSaisonBeginn_(appHeute_()), bis = new Date(ab.getFullYear() + 1, 7, 31), live = appLiveLinks_();
  // 0.9.32: Ansicht Mitglied sieht alle Spieltage nur lesend (Basti 18.12.)
  var hauptK = a.ansicht === 'spieler' ? [] : appMeineHauptKader_(o, b), obmannDarf = alle && !b.nurLesen, darf = a.ansicht !== 'spieler' && appMixedDarf_(b);
  // 0.9.47: Buffetdienst direkt beim Heimspiel (Obmann/Buffet-Orga teilt von hier aus ein)
  var buffets = {}, orga = appBuffetOrga_(b);
  appBuffetLesen_(o).forEach(function (x) { (buffets[x.datum] = buffets[x.datum] || []).push({ id: x.id, team: x.team }); });
  var liste = appJkDaten_(o).filter(function (j) { return j.kader && j.d >= ab && j.d <= bis; }).map(function (j) {
    var iso = appIso_(j.d), ort = j.ort || appSpieltagOrt_(j.bezeichnung), kader = appListe_(j.kader);
    var links = {};
    kader.forEach(function (k) { var u = live[appLiveSchluessel_(iso, k)]; if (u) links[k] = u; });
    var meins = kader.some(function (k) { return hauptK.indexOf(k) >= 0; });
    return { id: j.sid || ('JK|' + iso), quelle: j.quelle, datum: iso, kader: kader, bezeichnung: j.bezeichnung, ort: ort, beginn: j.beginn || '',
      treffpunkt: j.treffpunkt || '', gegner: j.gegner || '', heim: appIstHeimOrt_(ort), buffet: appIstHeimOrt_(ort) ? buffets[iso] || [] : [], live: links, von: j.von || '',
      app: darf && j.app && appSpieltagAenderbar_(o, b, j.app) ? j.app : null, darfAendern: !!(darf && j.app && appSpieltagAenderbar_(o, b, j.app)), darfLive: obmannDarf || meins };
  }).sort(function (x, y) { return (x.datum + x.beginn).localeCompare(y.datum + y.beginn); });
  var wahl = darf ? appSpieltagAuswahl_(o, b) : null;
  return { ok: true, spieltage: liste, darfEintragen: darf, auswahl: wahl, kaderWahl: wahl ? wahl.kader : [], orte: APP_SPIELORTE /* beide für Geräte mit der App vor 0.9.120 */, buffetOrga: orga, stand: new Date().toISOString() };
}

/** 0.9.120 (Basti 27.12.): Darf b diesen eingetragenen Spieltag ändern oder löschen? Obmann, Haupttrainer:innen der Kader und wer ihn eingetragen hat. */
function appSpieltagAenderbar_(o, b, app) {
  if (b.nurLesen) return false;
  return appHatRolle_(b, 'obmann') || (appHatRolle_(b, 'trainer') && (appNorm_(app.von) === appNorm_(b.name) || appDarfSpieltag_(o, b, app.kader, false)));
}
/** Wie bei „+ Termin“ (0.9.113): Spieltage bezahlter Kader bestätigt der Obmann, nur Mixed, Hobby und unbezahlte Kader gelten sofort. */
function appSpieltagFragt_(vorlagen, kader) {
  return kader.some(function (k) {
    var l = vorlagen.filter(function (v) { return v.kader.indexOf(k) >= 0; });
    return !l.length || (!l.some(function (v) { return v.frei; }) && l.some(function (v) { return v.bezahlt; }));
  });
}
/** Auswahl fürs Formular: Kader aus dem Tab Trainings, fragen = diese Kader bestätigt der Obmann. */
function appSpieltagAuswahl_(o, b) {
  var vorlagen = appMixedVorlagen_(o), kader = [];
  vorlagen.forEach(function (v) { v.kader.forEach(function (k) { if (kader.indexOf(k) < 0) kader.push(k); }); });
  return { kader: kader, orte: APP_SPIELORTE.filter(function (x) { return !appIstHeimOrt_(x); }), bis: appIso_(appTeameventBis_()),
    fragen: appHatRolle_(b, 'obmann') ? [] : kader.filter(function (k) { return appSpieltagFragt_(vorlagen, [k]); }) };
}
/** Trainings, die an einem Heimspieltag in derselben Halle stehen: nur ein Hinweis, der Obmann sagt sie bei Bedarf ab. */
function appSpieltagHalle_(o, iso, ort) {
  var halle = /\b(MS|MSE|Mittelschule)\b/i.test(ort) ? 'MSE' : 'VSE';
  if (!appIstHeimOrt_(ort)) return '';
  var l = appZeilen_(o, 'Termine', 12).filter(function (z) { return appIsoAusDe_(z[1]) === iso && String(z[8]).trim().toUpperCase() === halle && (z[11] || 'geplant') === 'geplant'; })
    .map(function (z) { return z[5] + ' ' + appZeitText_(z[3]) + '–' + appZeitText_(z[4]); });
  return l.length ? 'An diesem Tag steht in dieser Halle auch: ' + l.join(', ') + '.' : '';
}

/**
 * a: id (leer = neu), datum, kader, ort, beginn, treffpunkt („09:00, Parkplatz“), gegner, bezeichnung. Immer einmalig, keine Serie (Basti).
 * Seit 0.9.120 wie „+ Termin“: alle Trainer:innen, bei bezahlten Kadern als Anfrage an den Obmann. fuer = Name der anfragenden Person bei der Bestätigung.
 */
function appSpieltagSpeichern_(b, a, fuer) {
  if (!appMixedDarf_(b)) return appFehler_('ROLLE', 'Spieltage tragen nur Trainer:innen und der Obmann ein.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), obmann = appHatRolle_(b, 'obmann'), d = appIsoDatum_(a.datum);
  var sauber = function (t, n) { return String(t || '').replace(/\s+/g, ' ').trim().slice(0, n); };
  if (!d) return appFehler_('EINGABE', 'Bitte ein gültiges Datum wählen.');
  if (!obmann && d < appHeute_()) return appFehler_('EINGABE', 'Dieser Tag ist schon vorbei.');
  if (d > appTeameventBis_()) return appFehler_('EINGABE', 'Spieltage gehen bis ' + appDeText_(appTeameventBis_()) + '.');
  var bekannt = appBekannteKader_(o), vorlagen = appMixedVorlagen_(o);
  vorlagen.forEach(function (v) { v.kader.forEach(function (k) { bekannt[k] = true; }); });
  var kader = (Array.isArray(a.kader) ? a.kader : appListe_(a.kader)).map(String).filter(function (k, i, l) { return bekannt[k] && l.indexOf(k) === i; });
  if (!kader.length) return appFehler_('EINGABE', 'Bitte mindestens einen Kader wählen.');
  var ort = sauber(a.ort, 80);
  if (!ort) return appFehler_('EINGABE', 'Bitte den Ort angeben (z. B. MS Eugendorf, Oberndorf Stadthalle).');
  var bez = sauber(a.bezeichnung, 80) || 'Spieltag', treff = sauber(a.treffpunkt, 90), gegner = sauber(a.gegner, 60), beginn = String(a.beginn || '').trim(), zeit = /^([01]?\d|2[0-3]):[0-5]\d$/;
  if (beginn && !zeit.test(beginn)) return appFehler_('EINGABE', 'Beginn bitte als hh:mm.');
  var treffZeit = (/^\d{1,2}:\d{2}/.exec(treff) || [''])[0];
  if (treffZeit && (!zeit.test(treffZeit) || (beginn && appMinuten_(treffZeit) > appMinuten_(beginn)))) return appFehler_('EINGABE', 'Der Treffpunkt muss vor dem Spielbeginn liegen.');
  var iso = appIso_(d), heim = appIstHeimOrt_(ort), id = String(a.id || '').trim(), imJk = false, halle = appSpieltagHalle_(o, iso, ort);
  var s = appSpieltagTab_(o), lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var zeilen = appZeilenWerte_(o, APP_TAB_SPIELTAG, APP_KOPF_SPIELTAG.length), zeile = 0, alt = null, von = fuer || b.name, doppelt = '';
    var tag = function (z) { return z[1] instanceof Date ? appIso_(z[1]) : String(z[1]).trim(); };
    zeilen.forEach(function (z, i) {
      if (id && String(z[0]).trim() === id) { zeile = APP.R0 + i; alt = z; return; }
      if (String(z[0]).trim() && tag(z) === iso) doppelt = doppelt || appListe_(z[2]).filter(function (k) { return kader.indexOf(k) >= 0; })[0] || '';
    });
    if (id && !zeile) return appFehler_('EINGABE', 'Spieltag nicht gefunden. Bitte neu laden.');
    if (alt && !appSpieltagAenderbar_(o, b, { von: String(alt[6]).trim(), kader: appListe_(alt[2]) })) return appFehler_('ROLLE', 'Ändern können nur der Obmann, die Haupttrainer:innen des Kaders und wer den Spieltag eingetragen hat.');
    if (doppelt) return appFehler_('BELEGT', doppelt + ' hat an diesem Tag schon einen Spieltag. Bitte den vorhandenen ändern.');
    if (!obmann && appSpieltagFragt_(vorlagen, kader.concat(alt ? appListe_(alt[2]) : []))) {
      var wartet = appAnfragen_(o).filter(function (x) { return appAnfrageOffen_(x) && x.art === 'spieltag' && x.d.datum === iso && !(id && x.d.id === id) && x.d.kader.some(function (k) { return kader.indexOf(k) >= 0; }); })[0];
      if (wartet) return appFehler_('BELEGT', 'Für diesen Kader wartet an diesem Tag schon ein Spieltag auf die Bestätigung vom Obmann.');
      return appAnfrageSchreiben_(o, b, 'spieltag', { id: id, training: appSpieltagTitel_({ quelle: 'app', gegner: gegner, bezeichnung: bez }, heim), kader: kader, datum: iso, beginn: beginn, ende: '', halle: '', haupt: '', personen: [],
        ort: ort, treffpunkt: treff, gegner: gegner, bezeichnung: bez, hinweis: halle, bisher: alt ? appTagKurz_(appIsoDatum_(tag(alt))) + (appZeitText_(alt[5]) ? ' ' + appZeitText_(alt[5]) : '') + ', ' + alt[4] : '' });
    }
    if (id) von = String(alt[6]).trim() || von;
    else {
      var n = zeilen.reduce(function (m, z) { var x = /^S(\d+)$/.exec(String(z[0]).trim()); return x ? Math.max(m, Number(x[1])) : m; }, 0) + 1;
      id = 'S' + ('000' + n).slice(-4);
      zeile = Math.max(s.getLastRow() + 1, APP.R0);
    }
    if (zeile > s.getMaxRows()) s.insertRowsAfter(s.getMaxRows(), 20);
    s.getRange(zeile, 9, 1, 2).setNumberFormat('@');   // „09:00“ bleibt Text
    s.getRange(zeile, 1, 1, APP_KOPF_SPIELTAG.length).setValues([[id, d, kader.join(', '), bez, ort, beginn, von, new Date(), treff, gegner]]);
    if (alt && tag(alt) !== iso) {   // Zu-/Absagen und Chat ziehen mit um
      var um = {};
      appListe_(alt[2]).forEach(function (k) { if (kader.indexOf(k) >= 0) um[appTurnierId_(tag(alt), k)] = appTurnierId_(iso, k); });
      appTerminIdsUmstellen_(o, um);
    }
    imJk = appJkDatenLesen_(o).some(function (j) { return j.quelle === 'jk' && j.app && j.app.id === id; });
  } finally {
    lock.releaseLock();
  }
  appCacheNachSchreiben_(b);
  return { ok: true, id: id, termin: appTurnierId_(iso, kader[0]), heim: heim, hinweise: halle ? [halle] : [], text: 'Spieltag gespeichert' + (heim ? ' – Heimspiel, erscheint bei Events und im Buffet.' : '.')
    + (imJk ? ' Er steht schon im Jahreskalender, deine Angaben sind dort ergänzt.' : '') };
}

function appSpieltagLoeschen_(b, a) {
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), s = o.getSheetByName(APP_TAB_SPIELTAG), id = String(a.id || '').trim();
  if (!s || !id) return appFehler_('EINGABE', 'Spieltag nicht gefunden.');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var zeilen = appZeilenWerte_(o, APP_TAB_SPIELTAG, APP_KOPF_SPIELTAG.length), i = -1;
    zeilen.forEach(function (z, k) { if (String(z[0]).trim() === id) i = k; });
    if (i < 0) return appFehler_('EINGABE', 'Spieltag nicht gefunden.');
    if (!appSpieltagAenderbar_(o, b, { von: String(zeilen[i][6]).trim(), kader: appListe_(zeilen[i][2]) })) return appFehler_('ROLLE', 'Löschen können nur der Obmann, die Haupttrainer:innen des Kaders und wer den Spieltag eingetragen hat.');
    s.deleteRow(APP.R0 + i);
  } finally {
    lock.releaseLock();
  }
  appCacheNachSchreiben_(b);
  return { ok: true, text: 'Spieltag gelöscht.' };
}

/** YouTube-Link zu einem Spieltag (je Kader) setzen oder entfernen. */
function appLivestreamSetzen_(b, a) {
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), iso = String(a.datum || ''), k = String(a.kader || '').trim();
  var url = String(a.url || '').trim();
  if (!appIsoDatum_(iso) || !k) return appFehler_('EINGABE', 'Spieltag fehlt.');
  if (url && !APP_YOUTUBE_RE.test(url)) return appFehler_('EINGABE', 'Bitte einen YouTube-Link einfügen (https://youtube.com/… oder https://youtu.be/…).');
  var obmannDarf = a.ansicht === 'obmann' && appHatRolle_(b, 'obmann') && !b.nurLesen;
  if (!obmannDarf && appMeineHauptKader_(o, b).indexOf(k) < 0) return appFehler_('ROLLE', 'Den Livestream tragen Obmann oder Haupttrainer:in des Kaders ein.');
  var ok = appJkDaten_(o).some(function (j) { return appIso_(j.d) === iso && appListe_(j.kader).indexOf(k) >= 0; });
  if (!ok) return appFehler_('EINGABE', 'Spieltag nicht gefunden.');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var l = appLiveLinks_();
    if (url) l[appLiveSchluessel_(iso, k)] = url; else delete l[appLiveSchluessel_(iso, k)];
    appJsonPropSetzen_('LIVESTREAMS', l);
  } finally {
    lock.releaseLock();
  }
  appCacheNachSchreiben_(b);
  return { ok: true, text: url ? 'Livestream gespeichert – erscheint im Newsfeed und auf der Seite Live.' : 'Livestream entfernt.' };
}

/** Events (alle Ansichten): Heimspiele und Vereins-Veranstaltungen der nächsten 120 Tage; Live: alle Übertragungen der Saison. */
function appEvents_(b, a) {
  var o = appDatei_(), hIso = appIso_(appHeute_()), bis = appIso_(new Date(appHeute_().getTime() + 120 * 864e5));
  var live = appLiveLinks_(), events = [], bibliothek = [];
  var buffets = {};   // 0.9.47: eingeteilter Buffetdienst je Heimspieltag
  appBuffetLesen_(o).forEach(function (x) { (buffets[x.datum] = buffets[x.datum] || []).push({ id: x.id, team: x.team }); });
  appJkDaten_(o).forEach(function (j) {
    if (!j.kader) return;
    var iso = appIso_(j.d), ort = j.ort || appSpieltagOrt_(j.bezeichnung), heim = appIstHeimOrt_(ort);
    appListe_(j.kader).forEach(function (k) {
      var u = live[appLiveSchluessel_(iso, k)];
      if (u) bibliothek.push({ datum: iso, kader: k, bezeichnung: j.bezeichnung, ort: ort, url: u, heim: heim });
    });
    if (heim && iso >= hIso && iso <= bis) {
      var links = {};
      appListe_(j.kader).forEach(function (k) { if (live[appLiveSchluessel_(iso, k)]) links[k] = live[appLiveSchluessel_(iso, k)]; });
      events.push({ art: 'heimspiel', datum: iso, beginn: j.beginn || '', titel: 'Heimspiel ' + j.kader + (j.gegner ? ' gegen ' + j.gegner : '') + (j.bezeichnung && !/^(turnier|spieltag)$/i.test(j.bezeichnung) ? ': ' + j.bezeichnung : ''),
        ort: ort, kader: appListe_(j.kader), live: links, buffet: buffets[iso] || [], termin: appTurnierId_(iso, appListe_(j.kader)[0]) });
    }
  });
  appNewsLesen_(o).forEach(function (n) {
    if (n.art !== 'veranstaltung' || !n.datum || n.datum < hIso || n.datum > bis) return;
    if (n.team && !appNewsFuer_(n, b, appHatRolle_(b, 'obmann') ? 'obmann' : 'trainer')) return;   // 0.9.78: Teamevents nur für die eigenen Kader
    events.push({ art: 'veranstaltung', datum: n.datum, beginn: n.von || '', titel: n.titel, ort: n.ort || '', text: n.text || '', termin: 'V|' + n.id, fuer: n.alle ? 'Alle' : n.kader.join(', ') });
  });
  events.sort(function (x, y) { return (x.datum + x.beginn).localeCompare(y.datum + y.beginn); });
  bibliothek.sort(function (x, y) { return y.datum.localeCompare(x.datum); });
  return { ok: true, events: events, live: bibliothek, heute: hIso, buffetOrga: appBuffetOrga_(b) };
}

/** News: Livestream am Spieltag (Vortag bis Folgetag) – für alle. */
function appLiveNews_(o) {
  var live = appLiveLinks_(), h = appHeute_(), von = appIso_(new Date(h.getTime() - 864e5)), bis = appIso_(new Date(h.getTime() + 864e5)), out = [];
  Object.keys(live).forEach(function (key) {
    var teile = key.split('|'), iso = teile[0], k = teile.slice(1).join('|');
    if (iso < von || iso > bis) return;
    out.push({ id: 'L|' + key, art: 'live', titel: (iso < appIso_(h) ? 'Livestream zum Nachsehen: ' : 'Livestream: ') + k, datum: iso,
      text: 'Auf YouTube ansehen', url: live[key], link: '#live', sortierung: '' });
  });
  return out;
}

// ── Chat und Fahrgemeinschaft je Termin ──

function appChatTab_(o) {
  return o.getSheetByName(APP_TAB_CHAT) || appBlatt_(o, APP_TAB_CHAT, 'Chat je Termin (aus der App)', APP_KOPF_CHAT, [140, 130, 180, 220, 420, 80]);
}
function appFahrtTab_(o) {
  return o.getSheetByName(APP_TAB_FAHRT) || appBlatt_(o, APP_TAB_FAHRT, 'Fahrgemeinschaften je Termin (aus der App)', APP_KOPF_FAHRT,
    [70, 140, 180, 220, 130, 70, 70, 60, 180, 260, 300, 130]);
}

function appTerminIdGueltig_(id) { return /^[\w|:.\- äöüÄÖÜß]{2,80}$/.test(String(id || '')); }

/**
 * 0.9.129: Chat und Fahrgemeinschaft nur zu Terminen, die die Person auch in ihrer eigenen Terminliste hat. Obmann und Vorstand sehen alle.
 * Zuerst der schnelle Blick in den Tab Termine (eigenes Team), sonst entscheidet dieselbe Liste, die die App anzeigt.
 */
function appTerminDarf_(b, id) {
  if (appHatRolle_(b, 'obmann') || b.rollen.indexOf('vorstand') >= 0) return true;
  var z = appTabZeilen_(appDatei_(), 'Termine', 17).filter(function (w) { return String(w[0]).trim() === id; })[0];
  if (z && appHatRolle_(b, 'spieler') && appListe_(z[6]).some(function (k) { return b.spielt.indexOf(k) >= 0; })) return true;
  if (z && [z[9], z[10]].some(function (x) { return appListe_(x).some(function (n) { return appNorm_(n) === appNorm_(b.name); }); })) return true;
  if (z && appHatRolle_(b, 'trainer') && appListe_(z[6]).some(function (k) { return b.kader.indexOf(k) >= 0; })) return true;
  return [{ spieler: true }, {}].some(function (wie) {
    if (wie.spieler && !appHatRolle_(b, 'spieler')) return false;
    var r = appTermine_(b, { spieler: !!wie.spieler, saison: true, bisEnde: true });
    return !!(r && r.ok) && r.termine.concat(r.rueckblick).some(function (t) { return t.id === id; });
  });
}
function appTerminFremd_() { return appFehler_('ROLLE', 'Chat und Fahrgemeinschaft sind nur für die Beteiligten dieses Termins.'); }

function appTerminExtras_(b, a) {
  if (appIstNurGast_(b)) return { ok: true, chat: [], fahrten: [] };
  var id = String(a.id || '').trim();
  if (!appTerminIdGueltig_(id)) return appFehler_('EINGABE', 'Termin fehlt.');
  if (!appTerminDarf_(b, id)) return appTerminFremd_();
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), ich = appPersonKey_(b.email, b.name), obm = appHatRolle_(b, 'obmann') && !b.nurLesen;
  var chat = [];
  appZeilenWerte_(o, APP_TAB_CHAT, APP_KOPF_CHAT.length).forEach(function (z, i) {
    if (String(z[0]).trim() !== id || z[5] === true) return;
    var kopf = appPersonKopf_(z[3], z[2], '');
    chat.push({ zeile: APP.R0 + i, zeit: z[1] instanceof Date ? z[1].toISOString() : String(z[1]), name: kopf.n, voll: String(z[2]), k: kopf.k, text: String(z[4]),
      meins: appPersonKey_(z[3], z[2]) === ich, darfLoeschen: obm || appPersonKey_(z[3], z[2]) === ich });
  });
  var fahrten = appFahrtenLesen_(o).filter(function (f) { return f.termin === id; }).map(function (f) {
    var mf = f.mit.map(function (m) { return { name: appPersonKopf_(m.email, m.name, '').n, ich: appPersonKey_(m.email, m.name) === ich }; });
    return { id: f.id, fahrer: appPersonKopf_(f.email, f.fahrer, '').n, fahrerVoll: f.fahrer, abfahrt: f.abfahrt, hin: f.hin, rueck: f.rueck, plaetze: f.plaetze,
      frei: Math.max(0, f.plaetze - f.mit.length), treffpunkt: f.treffpunkt, text: f.text, mitfahrer: mf, meine: appPersonKey_(f.email, f.fahrer) === ich,
      binDabei: mf.some(function (m) { return m.ich; }) };
  });
  return { ok: true, chat: chat.slice(-100), fahrten: fahrten };
}

function appChatSenden_(b, a) {
  if (appIstNurGast_(b)) return appFehler_('ROLLE', 'Für Gäste nicht möglich.');
  var id = String(a.id || '').trim(), text = String(a.text || '').replace(/\s+/g, ' ').trim().slice(0, 500);
  if (!appTerminIdGueltig_(id)) return appFehler_('EINGABE', 'Termin fehlt.');
  if (!text) return appFehler_('EINGABE', 'Bitte eine Nachricht schreiben.');
  if (!appTerminDarf_(b, id)) return appTerminFremd_();
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), s = appChatTab_(o);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { s.getRange(Math.max(s.getLastRow() + 1, APP.R0), 1, 1, APP_KOPF_CHAT.length).setValues([[id, new Date(), appOhneFormel_(b.name), b.email, appOhneFormel_(text), false]]); }
  finally { lock.releaseLock(); }
  return { ok: true, text: 'Gesendet.' };
}

function appChatLoeschen_(b, a) {
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), s = o.getSheetByName(APP_TAB_CHAT), zeile = Number(a.zeile);
  if (!s || !(zeile >= APP.R0) || zeile > s.getLastRow()) return appFehler_('EINGABE', 'Nachricht nicht gefunden.');
  var z = s.getRange(zeile, 1, 1, APP_KOPF_CHAT.length).getValues()[0];
  if (String(z[0]).trim() !== String(a.id || '').trim()) return appFehler_('EINGABE', 'Nachricht nicht gefunden. Bitte neu laden.');
  var obm = appHatRolle_(b, 'obmann') && !b.nurLesen;
  if (!obm && appPersonKey_(z[3], z[2]) !== appPersonKey_(b.email, b.name)) return appFehler_('ROLLE', 'Nur eigene Nachrichten.');
  s.getRange(zeile, 6).setValue(true);
  return { ok: true, text: 'Nachricht gelöscht.' };
}

function appFahrtenLesen_(o) {
  return appZeilenWerte_(o, APP_TAB_FAHRT, APP_KOPF_FAHRT.length).map(function (z, i) {
    var mit = [];
    try { mit = JSON.parse(z[10] || '[]') || []; } catch (x) { mit = []; }
    return { zeile: APP.R0 + i, id: String(z[0]).trim(), termin: String(z[1]).trim(), fahrer: String(z[2]).trim(), email: String(z[3]).trim(),
      abfahrt: z[4] instanceof Date ? Utilities.formatDate(z[4], 'Europe/Vienna', "yyyy-MM-dd'T'HH:mm") : String(z[4] || ''),
      hin: z[5] === true, rueck: z[6] === true, plaetze: Number(z[7]) || 0, treffpunkt: String(z[8] || ''), text: String(z[9] || ''), mit: mit };
  }).filter(function (f) { return f.id; });
}

function appFahrtSpeichern_(b, a) {
  if (appIstNurGast_(b)) return appFehler_('ROLLE', 'Für Gäste nicht möglich.');
  var id = String(a.termin || '').trim();
  if (!appTerminIdGueltig_(id)) return appFehler_('EINGABE', 'Termin fehlt.');
  var abfahrt = String(a.abfahrt || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(abfahrt)) return appFehler_('EINGABE', 'Bitte Datum und Uhrzeit der Abfahrt angeben.');
  var hin = a.hin === true, rueck = a.rueck === true, plaetze = Math.round(Number(a.plaetze));
  if (!hin && !rueck) return appFehler_('EINGABE', 'Bitte Hinfahrt und/oder Rückfahrt anhaken.');
  if (!(plaetze >= 1 && plaetze <= 8)) return appFehler_('EINGABE', 'Freie Plätze: 1 bis 8.');
  var treff = String(a.treffpunkt || '').replace(/\s+/g, ' ').trim().slice(0, 100), text = String(a.text || '').replace(/\s+/g, ' ').trim().slice(0, 300);
  if (!treff) return appFehler_('EINGABE', 'Bitte einen Treffpunkt angeben.');
  if (!appTerminDarf_(b, id)) return appTerminFremd_();
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), s = appFahrtTab_(o), lock = LockService.getScriptLock();
  lock.waitLock(20000);
  var fid;
  try {
    var alle = appFahrtenLesen_(o);
    var n = alle.reduce(function (m, f) { var x = /^F(\d+)$/.exec(f.id); return x ? Math.max(m, Number(x[1])) : m; }, 0) + 1;
    fid = 'F' + ('000' + n).slice(-4);
    s.getRange(Math.max(s.getLastRow() + 1, APP.R0), 1, 1, APP_KOPF_FAHRT.length).setValues([[fid, id, appOhneFormel_(b.name), b.email, abfahrt.replace('T', ' '), hin, rueck, plaetze, appOhneFormel_(treff), appOhneFormel_(text), '[]', new Date()]]);
  } finally {
    lock.releaseLock();
  }
  return { ok: true, id: fid, text: 'Fahrgemeinschaft angelegt – du bist als Fahrer:in eingetragen.' };
}

function appFahrtMitfahren_(b, a) {
  if (appIstNurGast_(b)) return appFehler_('ROLLE', 'Für Gäste nicht möglich.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), s = appFahrtTab_(o), lock = LockService.getScriptLock(), ich = appPersonKey_(b.email, b.name), f, dabei;
  lock.waitLock(20000);
  try {
    f = appFahrtenLesen_(o).filter(function (x) { return x.id === String(a.fid || '').trim(); })[0];
    if (!f) return appFehler_('EINGABE', 'Fahrgemeinschaft nicht gefunden. Bitte neu laden.');
    if (!appTerminDarf_(b, f.termin)) return appTerminFremd_();
    if (appPersonKey_(f.email, f.fahrer) === ich) return appFehler_('EINGABE', 'Du bist die Fahrerin bzw. der Fahrer.');
    var mit = f.mit.filter(function (m) { return appPersonKey_(m.email, m.name) !== ich; });
    dabei = a.an !== false;
    if (dabei) {
      if (mit.length >= f.plaetze) return appFehler_('STATUS', 'Leider kein Platz mehr frei.');
      mit.push({ name: b.name, email: b.email });
    }
    s.getRange(f.zeile, 11).setValue(JSON.stringify(mit));
  } finally {
    lock.releaseLock();
  }
  appPushAn_([f.email], { titel: dabei ? 'Mitfahrer:in: ' + b.vorname : 'Abgemeldet: ' + b.vorname, text: 'Fahrgemeinschaft ' + f.abfahrt.replace('T', ' ') + ' ab ' + f.treffpunkt,
    url: './#termine/' + encodeURIComponent(f.termin), tag: 'fahrt-' + f.id });
  return { ok: true, text: dabei ? 'Du fährst mit.' : 'Abgemeldet.' };
}

function appFahrtLoeschen_(b, a) {
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), s = o.getSheetByName(APP_TAB_FAHRT);
  var f = s ? appFahrtenLesen_(o).filter(function (x) { return x.id === String(a.fid || '').trim(); })[0] : null;
  if (!f) return appFehler_('EINGABE', 'Fahrgemeinschaft nicht gefunden.');
  var obm = appHatRolle_(b, 'obmann') && !b.nurLesen;
  if (!obm && appPersonKey_(f.email, f.fahrer) !== appPersonKey_(b.email, b.name)) return appFehler_('ROLLE', 'Nur die Fahrerin bzw. der Fahrer.');
  s.deleteRow(f.zeile);
  appPushAn_(f.mit.map(function (m) { return m.email; }), { titel: 'Fahrgemeinschaft abgesagt', text: f.fahrer + ': ' + f.abfahrt.replace('T', ' ') + ' ab ' + f.treffpunkt,
    url: './#termine/' + encodeURIComponent(f.termin), tag: 'fahrt-' + f.id });
  return { ok: true, text: 'Fahrgemeinschaft gelöscht.' };
}

// ── 0.9.18: Obmann bearbeitet einen Termin (Ort, Uhrzeit, Haupttrainer:in) – einzeln oder auch alle künftigen ──

var APP_HALLE_AUS_ORT = { 'VS Eugendorf': 'VSE', 'MS Eugendorf': 'MSE', 'VS Kraiwiesen': 'VSK' };

function appHalleAusOrt_(ort) {
  ort = String(ort || '').trim();
  if (/^(VSE|MSE|VSK)$/.test(ort)) return ort;
  for (var k in APP_HALLEN_LABEL) if (APP_HALLEN_LABEL[k].test(ort)) return k;
  return '';
}

/**
 * a: id, ort, beginn, ende, haupt, zukunft (true = auch alle künftigen Termine desselben Trainings am selben Wochentag
 * mit derselben Beginnzeit), vorschau (nur prüfen und Folgen auflisten), sicher (Pflicht bei zukunft).
 *
 * Es ändert sich überall mit:
 *  - Tab Termine (einzeln: Zeile bekommt „geändert von/am“, damit TermineErzeugen sie behält;
 *    künftige: auch die Zeile im Tab Trainings, die Termin-IDs werden auf die neue Beginnzeit umgestellt – samt Zusagen,
 *    Einsätzen, Chat und Fahrgemeinschaften –, damit TermineErzeugen dieselben Zeilen erzeugt und Sperren weiter wirken)
 *  - Trainerdateien: Beginn/Ende im Gruppenblatt bei allen Trainer:innen des Termins, die dort dieselben Zeiten haben;
 *    bei neuer Haupttrainer:in Stunden bei der bisherigen entfernen und bei der neuen eintragen.
 * Grenze: übermittelte oder freigegebene PRAE-Monate werden in den Trainerdateien nicht angefasst (Hinweis).
 *
 * 0.9.142 (Basti 1.1.): Haupttrainer:innen ändern Ort und Zeit ihrer eigenen kommenden Trainings, einzeln oder alle künftigen. Bezahlte Kader und
 * alle Serien gehen wie beim Anlegen zuerst als Anfrage an den Obmann (0.9.113). fuer = Name der anfragenden Person, wenn der Obmann bestätigt.
 */
function appTerminBearbeiten_(b, a, fuer) {
  var obmann = appHatRolle_(b, 'obmann') && !b.nurLesen;   // sonst nur eigene, kommende Trainings (Ort, Zeit)
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), tm = o.getSheetByName('Termine');
  if (!tm) return appFehler_('EINGABE', 'Tab „Termine“ fehlt.');
  var ort = String(a.ort || '').trim().slice(0, 60), beginn = appZeitText_(a.beginn), ende = appZeitText_(a.ende);
  if (!ort) return appFehler_('EINGABE', 'Bitte einen Ort angeben.');
  if (!beginn || !ende) return appFehler_('EINGABE', 'Bitte Beginn und Ende angeben (z. B. 18:00).');
  if (ende === '00:00') ende = '24:00';   // Uhrzeitfeld zeigt Mitternacht als 00:00
  if (ende <= beginn) return appFehler_('EINGABE', 'Das Ende muss nach dem Beginn liegen.');
  var td = appTrainerDateien_(o), haupt = '';
  if (obmann && String(a.haupt || '').trim()) {
    haupt = td.namen[appNorm_(a.haupt)];
    if (!haupt) return appFehler_('EINGABE', 'Bitte eine Trainerin oder einen Trainer aus der Liste wählen.');
  }
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  var hinweise = [], ziel = [], was = '', trainingsOk = false, neueIds = {};
  try {
    if (tm.getLastRow() < APP.R0) return appFehler_('EINGABE', 'Termin nicht gefunden. Bitte neu laden.');
    var alle = tm.getRange(APP.R0, 1, tm.getLastRow() - APP.R0 + 1, 17).getValues();
    var idx = -1;
    for (var i = 0; i < alle.length; i++) if (String(alle[i][0]).trim() === String(a.id || '').trim()) { idx = i; break; }
    if (idx < 0) return appFehler_('EINGABE', 'Termin nicht gefunden. Bitte neu laden.');
    var w = alle[idx], d0 = w[1] instanceof Date ? w[1] : null;
    if (!obmann) {
      if (appTerminAusApp_(w[14]) || !appDarfAbsagen_(o, w, b)) return appFehler_('ROLLE', 'Diesen Termin ändern nur die Haupttrainerin bzw. der Haupttrainer und der Obmann.');
      if (!d0 || d0 < appHeute_()) return appFehler_('STATUS', 'Vergangene Trainings bleiben, wie sie sind.');
      if (!appTerminFerien_(w) && (appMinuten_(beginn) < APP_FERIEN_VON || appMinuten_(ende) > APP_FERIEN_BIS)) return appFehler_('EINGABE', 'Trainings gehen nur zwischen 8 und 24 Uhr.');
    }
    if ((!obmann || (fuer && !a.zukunft)) && String(w[11] || 'geplant') !== 'geplant') return appFehler_('STATUS', 'Dieser Termin ist ' + w[11] + '. Bitte zuerst zurücknehmen.');
    if (appTerminFerien_(w) && a.zukunft) return appFehler_('STATUS', 'Ferientrainings werden einzeln im Reiter „Ferienplan“ geändert.');   // 0.9.59
    if (!d0) return appFehler_('STATUS', 'Termin ohne Datum.');
    // 0.9.32: vergangene Termine einzeln bearbeitbar (Basti 18.12.); übermittelte PRAE-Monate bleiben unangetastet (appStundenPlan_)
    if (d0 < appHeute_() && a.zukunft) return appFehler_('STATUS', 'Vergangene Termine nur einzeln ändern („Nur diesen Termin“).');
    var aend = {};
    if (ort !== String(w[7] || '').trim()) aend.ort = ort;
    if (beginn !== appZeitText_(w[3])) aend.beginn = beginn;
    if (ende !== appZeitText_(w[4])) aend.ende = ende;
    if (haupt && appNorm_(haupt) !== appNorm_(w[9])) aend.haupt = haupt;
    var felder = Object.keys(aend);
    if (!felder.length) return appFehler_('EINGABE', 'Es wurde nichts geändert.');
    ziel = [idx];
    var b0 = appZeitText_(w[3]);
    if (a.zukunft) alle.forEach(function (z, j) {
      if (j === idx || !(z[1] instanceof Date) || z[1] <= d0) return;
      if (String(z[5]) === String(w[5]) && String(z[2]) === String(w[2]) && appZeitText_(z[3]) === b0) ziel.push(j);
    });
    var name = { ort: 'Ort', beginn: 'Beginn', ende: 'Ende', haupt: 'Haupttrainer:in' };
    was = felder.map(function (f) { return name[f] + ' → ' + aend[f]; }).join(', ');

    var einsaetze = appEinsaetze_(o);
    if (appTerminFerien_(w) && d0 >= appHeute_()) {   // 0.9.75: dieselben Regeln wie im Ferienplan
      if (appMinuten_(beginn) < APP_FERIEN_VON || appMinuten_(ende) > APP_FERIEN_BIS) return appFehler_('EINGABE', 'Ferientrainings gehen nur zwischen 8 und 24 Uhr.');
      var neu = w.slice(), nh = aend.ort ? appHalleAusOrt_(ort) : String(w[8] || '').trim();
      neu[3] = beginn; neu[4] = ende; neu[8] = nh; if (aend.haupt) neu[9] = aend.haupt;
      var gesperrt = nh ? appHalleGesperrt_(appSperrenZeilen_(o), appJkDaten_(o), appIso_(d0), nh, appMinuten_(beginn), appMinuten_(ende)) : '';
      if (gesperrt) return appFehler_('EINGABE', ort + ' ist an diesem Tag ' + gesperrt + '. Bitte andere Halle oder Zeit wählen.');
      var belegt = appFerienKonflikt_(o, neu, appFerienPersonen_(neu[9], einsaetze[String(w[0]).trim()]));
      if (belegt) return appFehler_('BELEGT', belegt);
      var zu = (aend.beginn || aend.ende) ? (appZusagenLesen_(o)[String(w[0]).trim()] || []).length : 0;
      if (zu) hinweise.push(zu + (zu === 1 ? ' Zu-/Absage stammt' : ' Zu-/Absagen stammen') + ' noch von der alten Uhrzeit – bitte die Gruppe informieren.');
    }

    // Vertretung eingetragen? Dann zuerst dort entfernen (sonst passen Stunden und Ausfallvermerk nicht mehr)
    if (aend.haupt) {
      var mitV = ziel.filter(function (j) { var e = einsaetze[String(alle[j][0])]; return e && e.gefuehrtVon; });
      if (mitV.length) return appFehler_('EINGABE', 'Am ' + appTagText_(alle[mitV[0]][1]) + ' ist eine Vertretung eingetragen. Bitte die Vertretung dort zuerst entfernen.');
    }

    // 0.9.142: Haupttrainer:in ändert ein Standardtraining
    if (!obmann && !appTerminFerien_(w)) {
      var geplant = ziel.filter(function (j) { return String(alle[j][11] || 'geplant') === 'geplant'; }), stoert = appTerminStoert_(o, alle, ziel, geplant, aend, einsaetze);
      if (stoert.length && stoert.length === geplant.length) return appFehler_('BELEGT', stoert[0].text + (a.zukunft && stoert.length > 1 ? ' Das betrifft alle ' + stoert.length + ' Termine.' : ''));
      if (stoert.length) hinweise.push('An ' + (stoert.length === 1 ? 'einem Tag' : stoert.length + ' Tagen') + ' gibt es ein Problem: ' + stoert.slice(0, 5).map(function (x) { return appTagText_(x.datum) + ': ' + x.text; }).join(' ') + (stoert.length > 5 ? ' Und weitere.' : ''));
      var vorlage = appMixedVorlagen_(o).filter(function (v) { return appNorm_(v.training) === appNorm_(w[5]); })[0], bezahlt = !vorlage || !!vorlage.bezahlt;
      if (bezahlt || a.zukunft) {
        if (a.vorschau) return { ok: true, vorschau: true, anfrage: true, anzahl: geplant.length, was: was, dateien: [], trainings: false, hinweise: hinweise };
        if (a.zukunft && a.sicher !== true) return appFehler_('EINGABE', 'Bitte die Änderung künftiger Termine ausdrücklich bestätigen.');
        geplant.sort(function (x, y) { return alle[x][1] - alle[y][1]; });
        var tage = geplant.map(function (j) { return appIso_(alle[j][1]); }), z0 = !!a.zukunft;
        return appAnfrageSchreiben_(o, b, 'aendern', { id: String(w[0]).trim(), regel: true, zukunft: z0, ids: z0 ? geplant.map(function (j) { return String(alle[j][0]).trim(); }) : undefined, tage: z0 ? tage : undefined, bis: z0 ? tage[tage.length - 1] : undefined, anzahl: z0 ? tage.length : undefined,
          training: String(w[5]), kader: appListe_(w[6]), datum: appIso_(d0), beginn: beginn, ende: ende, beginnAlt: b0, ort: ort, halle: aend.ort ? appHalleAusOrt_(ort) : String(w[8] || '').trim(), haupt: String(w[9] || '').trim(), personen: [], bezahlt: bezahlt, hinweis: hinweise.join(' '),
          bisher: appTagKurz_(d0) + (z0 ? ' und alle künftigen' : '') + ', ' + b0 + '–' + appZeitText_(w[4]) + ', ' + w[7] });
      }
    }

    // Tab Trainings (nur bei „künftige“)
    var tr = a.zukunft ? appTrainingsZeile_(o, w) : null;
    trainingsOk = !!tr;
    if (a.zukunft && !tr) hinweise.push('Im Tab Trainings wurde „' + w[5] + '“ am ' + w[2] + ' um ' + b0 + ' nicht gefunden – dort bitte selbst ändern; die Termine bleiben als „geändert“ markiert.');

    // Trainerdateien planen
    var ferienStunden = appTerminFerien_(w) && (aend.beginn || aend.ende || aend.haupt);   // 0.9.59: eigene Rechnung, siehe appFerienStundenNeu_
    var plan = !ferienStunden && (aend.beginn || aend.ende || aend.haupt) ? appStundenPlan_(td, ziel.map(function (j) { return alle[j]; }), aend, einsaetze) : { schritte: [], hinweise: [] };
    hinweise = hinweise.concat(plan.hinweise);
    if (a.vorschau) {
      var dateien = {}; plan.schritte.forEach(function (x) { dateien[x.person] = true; });
      return { ok: true, vorschau: true, anzahl: ziel.length, was: was, dateien: Object.keys(dateien), trainings: trainingsOk, hinweise: hinweise };
    }
    if (a.zukunft && a.sicher !== true) return appFehler_('EINGABE', 'Bitte die Änderung künftiger Termine ausdrücklich bestätigen.');

    // 1) Trainerdateien
    plan.schritte.forEach(function (x) {
      try {
        var r = x.blatt.getRange(x.zeile, 2, 1, 2);
        if (x.art === 'weg') r.clearContent();
        else r.setValues([[appZeitAnteil_(x.beginn), appZeitAnteil_(x.ende)]]);
      } catch (e) { hinweise.push('Trainerdatei von ' + x.person + ' (' + x.gruppe + ', ' + x.datum + '): nicht geändert – bitte dort prüfen.'); }
    });
    // 2) Tab Trainings
    if (tr) {
      try {
        if (aend.beginn && tr.c.beginn >= 0) tr.blatt.getRange(tr.zeile, tr.c.beginn + 1).setValue(aend.beginn);
        if (aend.ende && tr.c.ende >= 0) tr.blatt.getRange(tr.zeile, tr.c.ende + 1).setValue(aend.ende);
        if (aend.ort && tr.c.ort >= 0) tr.blatt.getRange(tr.zeile, tr.c.ort + 1).setValue(aend.ort);
        if (aend.haupt && tr.c.haupt >= 0) {   // 0.9.125: weitere Haupttrainer:innen der Zeile bleiben
          var hz = tr.blatt.getRange(tr.zeile, tr.c.haupt + 1), mit = appListe_(hz.getDisplayValue()).slice(1).filter(function (n) { return appNorm_(n) !== appNorm_(aend.haupt); });
          hz.setValue([aend.haupt].concat(mit).join(', '));
        }
      } catch (e) { trainingsOk = false; hinweise.push('Tab Trainings konnte nicht geändert werden (' + e.message + ') – bitte dort selbst ändern.'); }
    }
    if (trainingsOk && aend.beginn) {   // 0.9.112: Zeitraum einer Serie läuft mit
      var rh = appReihen_(), rk = appTrainingsSchluessel_(w[5], w[2], b0);
      if (rh[rk]) { rh[appTrainingsSchluessel_(w[5], w[2], aend.beginn)] = rh[rk]; delete rh[rk]; appJsonPropSetzen_('TRAINING_REIHEN', rh); delete APP_MEMO._reihen; }
    }
    // 3) Tab Termine (+ neue IDs, wenn sich die Beginnzeit über den Tab Trainings ändert)
    var jetzt = new Date();
    ziel.forEach(function (j) {
      var z = alle[j].slice(), altId = String(z[0]);
      if (aend.beginn) z[3] = aend.beginn;
      if (aend.ende) z[4] = aend.ende;
      if (aend.ort) { z[7] = aend.ort; z[8] = appHalleAusOrt_(aend.ort); }
      if (aend.haupt) z[9] = aend.haupt;
      if (ferienStunden) {
        var fe = einsaetze[altId], fs = appFerienStundenNeu_(td, fe, alle[j], z, hinweise);
        if (fe || fs.length) appEinsatzSchreiben_(o, altId, z, { gefuehrtVon: fe ? fe.gefuehrtVon : '', assistenz: fe ? fe.assistenz : [], stunden: fs }, b.name);
      }
      if (trainingsOk) {
        var suffix = '_' + appZeitText_(alle[j][3]).replace(':', '');
        if (aend.beginn && altId.slice(-suffix.length) === suffix) { z[0] = altId.slice(0, -suffix.length) + '_' + aend.beginn.replace(':', ''); neueIds[altId] = z[0]; }
      } else { z[15] = fuer || b.name; z[16] = jetzt; }
      tm.getRange(APP.R0 + j, 4, 1, 2).setNumberFormat('@');
      tm.getRange(APP.R0 + j, 1, 1, 17).setValues([z]);
    });
    if (Object.keys(neueIds).length) appTerminIdsUmstellen_(o, neueIds);
  } finally {
    lock.releaseLock();
  }
  appCacheNachSchreiben_(b);
  var text = ziel.length === 1 ? 'Termin geändert: ' + was + '.' : ziel.length + ' Termine geändert (dieser und ' + (ziel.length - 1) + ' künftige): ' + was + '.';
  if (trainingsOk) text += ' Tab Trainings ist angepasst.';
  if (hinweise.length) text += ' ' + hinweise.join(' ');
  return { ok: true, text: text, anzahl: ziel.length, id: neueIds[String(a.id).trim()] || String(a.id).trim() };
}

/**
 * 0.9.142: Welche Termine (pruefen = Indizes in alle) stoßen mit neuer Zeit oder Halle an eine Sperre, eine belegte Halle, einen Kader oder eine Person?
 * Was sich schon vorher überschnitten hat (z. B. zwei Gruppen teilen sich die Halle), zählt nicht. mit = alle Termine, die mitwandern. → [{ datum, text }]
 */
function appTerminStoert_(o, alle, mit, pruefen, aend, einsaetze) {
  var sperren = appSperrenZeilen_(o), jk = appJkDaten_(o), out = [], jeTag = {};
  alle.forEach(function (z, j) {
    if (mit.indexOf(j) >= 0 || !(z[1] instanceof Date) || String(z[11] || 'geplant') !== 'geplant') return;
    var k = appIso_(z[1]);
    (jeTag[k] = jeTag[k] || []).push(z);
  });
  var zeit = function (z) { return [appMinuten_(appZeitText_(z[3])), appMinuten_(appZeitText_(z[4]))]; }, halle = function (z) { return String(z[8] || '').trim().toUpperCase(); };
  pruefen.forEach(function (j) {
    var w = alle[j], iso = appIso_(w[1]), alt = zeit(w), neu = [aend.beginn ? appMinuten_(aend.beginn) : alt[0], aend.ende ? appMinuten_(aend.ende) : alt[1]];
    var h0 = halle(w), h = aend.ort ? appHalleAusOrt_(aend.ort) : h0, text = '', zu = h ? appHalleGesperrt_(sperren, jk, iso, h, neu[0], neu[1]) : '';
    if (zu) text = (APP_HALLEN_NAME[h] || h) + ' ist ' + zu + '.';
    else (jeTag[iso] || []).some(function (x) {
      var t = zeit(x);
      if (!(t[0] < neu[1] && neu[0] < t[1])) return false;
      var schon = t[0] < alt[1] && alt[0] < t[1], was = x[5] + ' (' + appZeitText_(x[3]) + '–' + appZeitText_(x[4]) + ')';
      if (h && halle(x) === h && !(schon && h === h0)) text = 'In dieser Halle ist zu dieser Zeit schon ' + was + '.';
      else if (!schon) {
        var wer = appMixedBelegt_(x, einsaetze, appFerienPersonen_(w[9], einsaetze[String(w[0]).trim()]))[0];
        if (wer) text = wer + ' ist zu dieser Zeit schon bei ' + was + ' eingeteilt.';
        else if (appListe_(x[6]).some(function (k) { return appListe_(w[6]).indexOf(k) >= 0; })) text = 'Dieser Kader hat zu dieser Zeit schon ' + was + '.';
      }
      return !!text;
    });
    if (text) out.push({ datum: w[1], text: text });
  });
  return out;
}

/**
 * 0.9.32: Abgesagten/entfallenen Termin rückwirkend als durchgeführt markieren (Basti 18.12.: Training fand statt,
 * obwohl sich niemand anmelden konnte). Status → „geplant“ (= hat stattgefunden), Grund „Durchgeführt (nachgetragen)“,
 * „geändert von“ gesetzt, damit TermineErzeugen die Zeile behält. Ausfall-Vermerke in den Trainerdateien werden entfernt
 * (nicht in übermittelten Monaten). Erlaubt: Obmann (Ansicht Obmann) oder Haupttrainer:in bzw. Verantwortliche.
 */
function appTerminDurchgefuehrt_(b, a) {
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), s = o.getSheetByName('Termine');
  if (!s) return appFehler_('EINGABE', 'Tab „Termine“ fehlt.');
  var obmann = appHatRolle_(b, 'obmann') && !b.nurLesen && String(a.ansicht || '') === 'obmann';
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  var t;
  try {
    var r = appTerminZeile_(s, a.id);
    if (!r) return appFehler_('EINGABE', 'Termin nicht gefunden. Bitte neu laden.');
    t = r.werte;
    if (!obmann && !appDarfAbsagen_(o, t, b)) return appFehler_('ROLLE', 'Nur Obmann oder Haupttrainer:in des Trainings.');
    var st = String(t[11] || 'geplant');
    if (st !== 'abgesagt' && st !== 'entfällt') return appFehler_('STATUS', 'Dieser Termin ist nicht abgesagt.');
    if (!(t[1] instanceof Date) || t[1] > appHeute_()) return appFehler_('STATUS', 'Nur für heutige oder vergangene Termine – künftige Absagen bitte zurücknehmen.');
    s.getRange(r.zeile, 12, 1, 2).setValues([['geplant', 'Durchgeführt (nachgetragen von ' + b.name + ')']]);
    s.getRange(r.zeile, 16, 1, 2).setValues([[b.name, new Date()]]);
  } finally {
    lock.releaseLock();
  }
  if (!appSpielerTraining_({ training: t[5], kader: t[6], halle: t[8], quelle: t[14] })) appNachtragStunden_(o, t);
  appCacheNachSchreiben_(b);
  return { ok: true, text: 'Als durchgeführt eingetragen.' };
}

var APP_AUSFALL_VERMERKE = ['Abgesagt: ', 'Ausgefallen (zu wenige Anmeldungen): '];

/**
 * 0.9.149 (Basti 2.1.): Nachgetragenes Training zählt wieder in den Trainerdateien aller, bei denen sein Ausfall vermerkt ist.
 * Bleibt am selben Tag der Vermerk eines anderen Trainings stehen, bekommt dieses den Haken „Training trotzdem“ (J) – sonst
 * streicht der fremde Vermerk es mit. Eigene Einträge (Urlaub …), Ferien und Feiertage bleiben Entscheidung der Trainer:in.
 */
function appNachtragStunden_(o, w) {
  var td = appTrainerDateien_(o), e = appEinsaetze_(o)[String(w[0]).trim()], name = String(w[5] || '').trim(), gesehen = {};
  var leitung = (e && e.gefuehrtVon) || String(w[9] || '').trim(), gruppen = [name].concat(appListe_(w[6])).map(appNorm_);
  appFerienPersonen_(w[9], e).concat(appListe_(w[10])).forEach(function (p) {
    var k = appNorm_(p), id = td.dateien[k];
    if (!k || !id || gesehen[k] || (e && e.gefuehrtVon && k === appNorm_(w[9]))) return;
    gesehen[k] = true;
    try {
      if (!appAusfallSteht_(id, w[1], name)) return;
      APP_AUSFALL_VERMERKE.forEach(function (v) { appAusfallEntfernen_({ trainerDatei: id }, w[1], v + name, w); });
      if (!appTerminFerien_(w)) appNachtragHaken_(id, w, k === appNorm_(leitung) ? null : gruppen);
    } catch (x) { console.error('Nachtragen ' + p + ': ' + (x && x.message || x)); }
  });
}

/** Haken J setzen, wenn in Spalte „Urlaub/Ausfälle“ nur noch Vermerke der App zu anderen Trainings stehen. */
function appNachtragHaken_(dateiId, w, nurGruppen) {
  var ss = SpreadsheetApp.openById(dateiId);
  if (appMonatGesperrt_(ss, w[1])) return;
  ss = appStundenDatei_(ss, w[1]);
  var pc = ss.getSheetByName(APP_PC), z = appKalenderZeile_(pc, APP_PC_R0, w[1]);
  if (!z) return;
  var rest = String(pc.getRange(z, APP_SONDER.ausfall.spalte).getValue() || '').split(' · ').filter(function (x) { return x.trim(); });
  if (!rest.length || !rest.every(function (x) { return /^(Abgesagt|Ausgefallen \(zu wenige Anmeldungen\)|Vertretung|2\. Trainer:in): /.test(x.trim()); })) return;
  if (String(pc.getRange(z, 5).getValue() || '').trim()) return;   // Feiertag
  appTagTrainings_(ss, w[1]).forEach(function (g) {
    if (g.beginn === appZeitText_(w[3]) && g.ende === appZeitText_(w[4]) && !g.trotzdem && (!nurGruppen || nurGruppen.indexOf(appNorm_(g.gruppe)) >= 0))
      ss.getSheetByName(g.gruppe).getRange(g.zeile, 10).setValue(true);
  });
}

function appTagText_(d) { return d instanceof Date ? ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + d.getFullYear() : String(d || ''); }

/** Zeile im Tab Trainings: gleiches Training, gleicher Wochentag, gleiche Beginnzeit. */
function appTrainingsZeile_(o, w) {
  var s = o.getSheetByName('Trainings');
  if (!s) return null;
  var v = s.getDataRange().getDisplayValues(), kz = -1;
  for (var i = 0; i < Math.min(v.length, 8); i++) if (v[i].indexOf('Haupttrainer:in') >= 0) { kz = i; break; }
  if (kz < 0) return null;
  var h = v[kz].map(function (x) { return String(x).trim(); });
  var c = { tag: h.indexOf('Tag'), training: h.indexOf('Training'), beginn: h.indexOf('Beginn'), ende: h.indexOf('Ende'), ort: h.indexOf('Ort'), haupt: h.indexOf('Haupttrainer:in') };
  if (c.training < 0 || c.tag < 0 || c.beginn < 0) return null;
  var tag = String(w[2] || '').trim().slice(0, 2).toLowerCase(), b0 = appZeitText_(w[3]);
  for (var r = kz + 1; r < v.length; r++) {
    if (appNorm_(v[r][c.training]) === appNorm_(w[5]) && String(v[r][c.tag]).trim().slice(0, 2).toLowerCase() === tag && appZeitText_(v[r][c.beginn]) === b0)
      return { blatt: s, zeile: r + 1, c: c };
  }
  return null;
}

/**
 * Was sich in den Trainerdateien ändern muss. Je Termin:
 *  - neue Zeit: bei allen Personen des Termins (Haupt, Weitere, Assistenz), deren Gruppenblatt am Tag die alte Zeit hat
 *  - neue Haupttrainer:in: bei der bisherigen die Zeit entfernen, bei der neuen eintragen (leeres Feld) – sonst Hinweis
 * Übermittelte/freigegebene Monate werden übersprungen (Hinweis).
 */
function appStundenPlan_(td, zeilen, aend, einsaetze) {
  var dateien = {}, schritte = [], hinweise = [], gesperrtGemeldet = {};
  var datei = function (person) {
    var k = appNorm_(person);
    if (dateien.hasOwnProperty(k)) return dateien[k];
    dateien[k] = null;
    var id = td.dateien[k];
    if (!id) return null;
    try {
      var ss = SpreadsheetApp.openById(id), gruppen = {};
      appGruppen_(ss).forEach(function (g) {
        var gb = ss.getSheetByName(g), werte = gb.getRange(APP_GR_R0, 1, 366, 1).getValues(), anz = gb.getRange(APP_GR_R0, 2, 366, 2).getDisplayValues(), tage = {};
        werte.forEach(function (x, i) { if (x[0] instanceof Date) tage[appIso_(x[0])] = i; });
        gruppen[g] = { blatt: gb, tage: tage, anz: anz };
      });
      dateien[k] = { ss: ss, person: td.namen[k] || person, gruppen: gruppen, gesperrt: {} };
    } catch (x) { hinweise.push('Trainerdatei von ' + person + ' nicht erreichbar – Stunden dort bitte selbst ändern.'); }
    return dateien[k];
  };
  var gesperrt = function (f, datum) {
    var m = datum.getFullYear() + '-' + (datum.getMonth() + 1);
    if (!f.gesperrt.hasOwnProperty(m)) f.gesperrt[m] = appMonatGesperrt_(f.ss, datum);
    if (f.gesperrt[m] && !gesperrtGemeldet[f.person + m]) {
      gesperrtGemeldet[f.person + m] = true;
      hinweise.push('PRAE ' + ('0' + (datum.getMonth() + 1)).slice(-2) + '.' + datum.getFullYear() + ' von ' + f.person + ' ist schon übermittelt – dort nichts geändert.');
    }
    return f.gesperrt[m];
  };
  var finden = function (f, iso, beginn, ende) {
    for (var g in f.gruppen) {
      var G = f.gruppen[g], i = G.tage[iso];
      if (i == null) continue;
      if (appZeitText_(G.anz[i][0]) === beginn && appZeitText_(G.anz[i][1]) === ende) return { gruppe: g, zeile: APP_GR_R0 + i, blatt: G.blatt };
    }
    return null;
  };
  zeilen.forEach(function (z) {
    var datum = z[1], iso = appIso_(datum), ob = appZeitText_(z[3]), oe = appZeitText_(z[4]);
    var nb = aend.beginn || ob, ne = aend.ende || oe;
    var e = einsaetze[String(z[0])] || {};
    var personen = [z[9]].concat(appListe_(z[10]), e.gefuehrtVon ? [e.gefuehrtVon] : [], e.assistenz || [], e.zweit && e.zweit !== APP_ZWEIT_OHNE ? [e.zweit] : []).filter(String);
    var gesehen = {}, gruppeHaupt = '';
    personen.forEach(function (p) {
      if (gesehen[appNorm_(p)]) return; gesehen[appNorm_(p)] = true;
      var f = datei(p); if (!f) return;
      var g = finden(f, iso, ob, oe);
      if (!g) return;
      if (appNorm_(p) === appNorm_(z[9])) gruppeHaupt = g.gruppe;
      var weg = aend.haupt && appNorm_(p) === appNorm_(z[9]) && appNorm_(aend.haupt) !== appNorm_(p);
      if (!weg && nb === ob && ne === oe) return;
      if (gesperrt(f, datum)) return;
      schritte.push({ person: f.person, gruppe: g.gruppe, blatt: g.blatt, zeile: g.zeile, datum: appTagText_(datum), art: weg ? 'weg' : 'zeit', beginn: nb, ende: ne });
    });
    if (aend.haupt && !gesehen[appNorm_(aend.haupt)] && appNorm_(aend.haupt) !== appNorm_(z[9])) {
      var f = datei(aend.haupt);
      if (!f) { if (!td.dateien[appNorm_(aend.haupt)]) hinweise.push(aend.haupt + ' hat keine Trainerdatei – Stunden nicht eingetragen.'); return; }
      var namen = [gruppeHaupt, String(z[5] || '').trim()].concat(appListe_(z[6])).filter(String), ng = '';
      for (var i = 0; i < namen.length; i++) if (f.gruppen[namen[i]]) { ng = namen[i]; break; }
      if (!ng) { hinweise.push('In der Trainerdatei von ' + f.person + ' gibt es kein Gruppenblatt für „' + z[5] + '“ – Stunden dort bitte selbst eintragen.'); return; }
      var G = f.gruppen[ng], ix = G.tage[iso];
      if (ix == null || gesperrt(f, datum)) return;
      var ab = appZeitText_(G.anz[ix][0]), ae = appZeitText_(G.anz[ix][1]);
      if (ab || ae) { if (ab !== nb || ae !== ne) hinweise.push(f.person + ' hat am ' + appTagText_(datum) + ' in „' + ng + '“ schon ' + ab + '–' + ae + ' – nicht überschrieben.'); return; }
      schritte.push({ person: f.person, gruppe: ng, blatt: G.blatt, zeile: APP_GR_R0 + ix, datum: appTagText_(datum), art: 'neu', beginn: nb, ende: ne });
    }
  });
  return { schritte: schritte, hinweise: hinweise };
}

// ── 0.9.59 (Basti 23.12.): Ferienplan – der Obmann plant Ferientrainings in der App ──
//
// Vorlagen (Name, Kader, Haupttrainer:in, Ort, Farbe) = Zeilen „Ferientraining …“ im Tab Trainings, Ferien = Tab Ferien.
// Jeder Eintrag ist eine Zeile im Tab Termine: Quelle „Ferientraining (<Ferien>)“, „geändert von“ gefüllt – dadurch behält
// TermineErzeugen sie. Diese Spalte darf bei solchen Zeilen nie geleert werden (appTerminFerien_), sonst löscht der
// nächste Nachtlauf das Training. Gesetzliche Feiertage sowie 24.12., 31.12. und Rupertitag (wie im Vereinskalender) sind gesperrt,
// außer für Erwachsenengruppen (appFeiertagOffen_).

var APP_FERIEN_RE = /^Ferientraining/i;
var APP_FERIEN_VON = 8 * 60, APP_FERIEN_BIS = 24 * 60;

/** Feiertage eines Jahres: { '2026-12-25': 'Christtag', … } (Österreich + Vereinstage). */
function appFeiertage_(jahr) {
  var a = jahr % 19, b = Math.floor(jahr / 100), c = jahr % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  var h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  var monat = Math.floor((h + l - 7 * m + 114) / 31), tag = (h + l - 7 * m + 114) % 31 + 1, r = {};
  [['01-01', 'Neujahr'], ['01-06', 'Heilige Drei Könige'], ['05-01', 'Staatsfeiertag'], ['08-15', 'Mariä Himmelfahrt'], ['09-24', 'Rupertitag'], ['10-26', 'Nationalfeiertag'],
    ['11-01', 'Allerheiligen'], ['12-08', 'Mariä Empfängnis'], ['12-24', 'Heiliger Abend'], ['12-25', 'Christtag'], ['12-26', 'Stefanitag'], ['12-31', 'Silvester']]
    .forEach(function (x) { r[jahr + '-' + x[0]] = x[1]; });
  [[0, 'Ostersonntag'], [1, 'Ostermontag'], [39, 'Christi Himmelfahrt'], [49, 'Pfingstsonntag'], [50, 'Pfingstmontag'], [60, 'Fronleichnam']]
    .forEach(function (x) { r[appIso_(new Date(jahr, monat - 1, tag + x[0]))] = x[1]; });
  return r;
}
/** Einzelne Feiertage, an denen trotzdem trainiert werden darf (Basti 26.12.2026: nur dieser Stefanitag). */
var APP_FEIERTAG_FREI = ['2026-12-26'];
function appFeiertag_(iso) { return APP_FEIERTAG_FREI.indexOf(String(iso)) >= 0 ? '' : appFeiertage_(Number(String(iso).slice(0, 4)))[iso] || ''; }
var APP_FEIERTAG_KADER_RE = /^(U\s?20|[123]\s?LLD|[12]\s?LL Mixed|Hobby Mixed|Hobby Kraiwies\S*)$/i;
/**
 * 0.9.126, Liste 0.9.128 (Basti 27.12.): Nur U20, 2LLD, 3LLD (und 1LLD, sobald es ihn gibt), 1LL Mixed, 2LL Mixed, Hobby Mixed und Hobby Kraiwiesen dürfen einzelne Termine auch an Feiertagen
 * eintragen, über „+ Termin“ (auch wenn der Feiertag in den Ferien liegt) und im Ferienplan. Jeder Kader des Termins muss dazugehören. Serien und reguläre Trainings lassen Feiertage weiter aus.
 */
function appFeiertagOffen_(kader) {
  var l = Array.isArray(kader) ? kader : appListe_(kader);
  return !!l.length && l.every(function (k) { return APP_FEIERTAG_KADER_RE.test(String(k).trim()); });
}

/** Laufende und kommende Ferien aus dem Tab Ferien. */
function appFerienListe_(o) {
  var heute = appIso_(appHeute_());
  return appTabZeilen_(o, 'Ferien', 3).map(function (z) { return { name: z[0], von: appIsoAusDe_(z[1]), bis: appIsoAusDe_(z[2]) }; })
    .filter(function (f) { return f.name && f.von && f.bis && f.von <= f.bis && f.bis >= heute; })
    .sort(function (x, y) { return x.von.localeCompare(y.von); });
}

/** Tab Trainings als Text, beim Lesen je Anfrage nur einmal (Vorlagen für Ferien sowie Mixed/Hobby). */
function appTrainingsTab_(o) { return appMerken_('tt', function () { var s = o.getSheetByName('Trainings'); return s ? s.getDataRange().getDisplayValues() : []; }); }

/** Ferientrainings laut Tab Trainings, dazu Hobby Kraiwiesen (0.9.60, Basti 23.12.: Obmann trägt es in den Ferien ein). Der Name allein muss nicht eindeutig sein → Schlüssel = Training + Kader. */
function appFerienVorlagenVorrat_(o) { return appVorrat_('fv', function () { return appFerienVorlagen_(o); }); }   // 0.9.62
function appFerienVorlagen_(o) {
  var v = appTrainingsTab_(o), kz = -1;
  for (var i = 0; i < Math.min(v.length, 8); i++) if (v[i].indexOf('Haupttrainer:in') >= 0) { kz = i; break; }
  if (kz < 0) return [];
  var h = v[kz].map(function (x) { return String(x).trim(); });
  var gesehen = {};
  return v.slice(kz + 1).map(function (z) {
    var g = function (n) { var j = h.indexOf(n); return j < 0 ? '' : String(z[j]).trim(); }, farbe = g('Farbe'), haupt = appListe_(g('Haupttrainer:in'));
    var x = { training: g('Training'), kader: g('Kader'), haupt: haupt[0] || '', ort: g('Ort'), halle: appHalleAusOrt_(g('Ort')), farbe: /^#[0-9a-f]{6}$/i.test(farbe) ? farbe : '' };
    if (x.training && appSpielerTraining_(x)) x.weitere = haupt.slice(1).concat(appListe_(g('2.Trainer:in')), appListe_(g('1.Ersatztrainer')));   // Verantwortliche mit Schlüssel
    return x;
  }).filter(function (x) {
    if (!x.weitere) return APP_FERIEN_RE.test(x.training);
    var k = appNorm_(x.training) + '|' + appNorm_(x.kader), neu = !gesehen[k];
    gesehen[k] = true;
    return neu;
  });
}

/** Farbe eines Ferientrainings: gleiche Vorlage, sonst (Kader wurde geändert) gleicher Name. */
function appFerienFarbe_(vorlagen, training, kader) {
  var t = appNorm_(training), k = appNorm_(kader), gleich = vorlagen.filter(function (v) { return appNorm_(v.training) === t; });
  return ((gleich.filter(function (v) { return appNorm_(v.kader) === k; })[0] || gleich[0]) || {}).farbe || '';
}

function appMinuten_(t) { var m = /^(\d{2}):(\d{2})$/.exec(appZeitText_(t)); return m ? Number(m[1]) * 60 + Number(m[2]) : null; }

/** Sperrt etwas diese Halle zu dieser Zeit? → Text, sonst ''. sperren = appSperrenZeilen_, jk = appJkDaten_. */
function appHalleGesperrt_(sperren, jk, iso, halle, von, bis) {
  if (jk.some(function (j) { return appIso_(j.d) === iso && j.hallen.indexOf(halle) >= 0; })) return 'ganztägig gesperrt (Jahreskalender)';
  var s = sperren.filter(function (x) {
    return x.halle === halle && appIso_(x.d) === iso && ((!x.von && !x.bis) || (von < appMinuten_(x.bis || '23:59') && bis > appMinuten_(x.von || '00:00')));
  })[0];
  return s ? 'gesperrt' + (s.von ? ' ' + s.von + '–' + s.bis : '') + (s.grund ? ': ' + s.grund : '') : '';
}

function appFerienplan_(b) {
  if (!appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Nur für Obmann / Vorstand.');
  var key = 'fe:' + appHash_(appGen_() + '|' + appIso_(appHeute_()) + '|' + !!b.nurLesen), c = appCacheLesen_(key);
  if (c) return c;
  var o = appDatei_(), ferien = appFerienListe_(o), vorlagen = appFerienVorlagen_(o);
  var drin = function (iso) { return ferien.some(function (f) { return iso >= f.von && iso <= f.bis; }); };
  ferien.forEach(function (f) {
    f.feiertage = {};
    for (var d = appDatum_(f.von), i = 0; appIso_(d) <= f.bis && i < 120; i++, d.setDate(d.getDate() + 1)) { var n = appFeiertag_(appIso_(d)); if (n) f.feiertage[appIso_(d)] = n; }
  });
  vorlagen.forEach(function (v) { if (appFeiertagOffen_(v.kader)) v.feiertagOffen = true; });
  var termine = [], andere = [], einsaetze = appEinsaetze_(o);
  appTabZeilen_(o, 'Termine', 17).forEach(function (z) {
    var iso = appIsoAusDe_(z[1]);
    if (!iso || !drin(iso)) return;
    var t = { id: z[0], datum: iso, beginn: appZeitText_(z[3]), ende: appZeitText_(z[4]), training: z[5], kader: z[6], ort: z[7], halle: z[8], haupt: z[9], status: z[11] || 'geplant', grund: z[12] };
    if (appTerminFerien_(z)) { t.farbe = appFerienFarbe_(vorlagen, t.training, t.kader); t.fest = appFerienFest_(einsaetze[t.id], t.haupt); t.personen = appFerienPersonen_(t.haupt, einsaetze[t.id]); termine.push(t); }
    else if (t.status === 'geplant') andere.push(t);   // z. B. Regeltraining, das der Obmann trotz Ferien stattfinden lässt
  });
  var sperren = appSperrenZeilen_(o).filter(function (s) { return drin(appIso_(s.d)); })
    .map(function (s) { return { datum: appIso_(s.d), halle: s.halle, von: s.von, bis: s.bis, grund: s.grund }; });
  appJkDaten_(o).forEach(function (j) { if (drin(appIso_(j.d))) j.hallen.forEach(function (h) { sperren.push({ datum: appIso_(j.d), halle: h, von: '', bis: '', grund: 'Jahreskalender' }); }); });
  var r = { ok: true, darf: !b.nurLesen, ferien: ferien, vorlagen: vorlagen, termine: termine, andere: andere, sperren: sperren,
    hallen: APP_HALLEN.map(function (h) { return { halle: h, name: APP_HALLEN_NAME[h] || h }; }), trainer: appTrainerDateien_(o).liste, stand: new Date().toISOString() };
  appCacheSchreiben_(key, r);
  return r;
}

/** Vertretung, Assistenz, 2. Trainer:in oder deren Stunden eingetragen? Dann nicht verschieben/löschen. Die Stunden der Haupttrainer:in wandern mit. */
function appFerienFest_(e, haupt) {
  return !!e && !!(e.gefuehrtVon || (e.assistenz || []).length || e.zweit || (e.stunden || []).some(function (s) { return appNorm_(s.name) !== appNorm_(haupt); }));
}

/**
 * 0.9.69 (Basti 23.12.): Eingeladen ist, wer im Kader der Vorlage (Tab Trainings) steht. Beim Eintragen wird der Kader in den Termin kopiert;
 * ändert ihn der Obmann später in der Vorlage, ziehen heutige und künftige Ferientrainings hier nach (stündlich und bei „Daten neu laden“).
 * Gibt es denselben Namen mit verschiedenen Kadern, bleibt der Termin, wie er ist. → Zahl der geänderten Termine
 */
function appFerienKaderAbgleich_() {
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), tm = o.getSheetByName('Termine'), soll = {}, n = 0;
  if (!tm) return 0;
  appFerienVorlagen_(o).forEach(function (v) {
    if (v.weitere) return;   // Hobby Kraiwiesen ist kein Ferientraining mit eigener Vorlage
    var k = appNorm_(v.training);
    soll[k] = k in soll && appNorm_(soll[k]) !== appNorm_(v.kader) ? '' : v.kader;
  });
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var letzte = tm.getLastRow(), heute = appHeute_();
    if (letzte < APP.R0) return 0;
    tm.getRange(APP.R0, 1, letzte - APP.R0 + 1, 17).getValues().forEach(function (w, i) {
      if (!appTerminFerien_(w) || !(w[1] instanceof Date) || w[1] < heute) return;
      var neu = soll[appNorm_(w[5])];
      if (!neu || appNorm_(neu) === appNorm_(w[6])) return;
      tm.getRange(APP.R0 + i, 7).setValue(neu);
      n++;
    });
  } finally { lock.releaseLock(); }
  if (n) appCacheNachSchreiben_({ email: '' });
  return n;
}

/** Nur anzeigen, was sich in den Trainerdateien ändern würde (Ausführungsprotokoll). */
function AppFerienStundenVorschau() { var r = appFerienMarken_(true); Logger.log(JSON.stringify(r, null, 1)); return r; }
/** Ferientage jetzt eintragen (läuft auch täglich um 7 Uhr in AppTaeglich mit). */
function AppFerienStunden() { var r = appFerienMarken_(false); Logger.log(JSON.stringify(r, null, 1)); return r; }

/**
 * In jeder Trainerdatei bei heutigen und künftigen Ferientagen „Ferien: <Name>“ in Urlaub/Ausfälle eintragen (nur leere Zellen, keine
 * Feiertage) und eigene Einträge entfernen, wenn der Tag nicht mehr in den Ferien liegt. Übermittelte Monate bleiben unverändert.
 */
function appFerienMarken_(vorschau) {
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), ferien = appFerienListe_(o), td = appTrainerDateien_(o), heute = appIso_(appHeute_());
  var out = { vorschau: !!vorschau, tage: 0, personen: [], fehler: [] };
  if (!ferien.length) return out;   // Tab leer oder nicht lesbar: nichts entfernen
  Object.keys(td.dateien).forEach(function (k) {
    var name = td.namen[k];
    try {
      var n = appFerienMarkenDatei_(SpreadsheetApp.openById(td.dateien[k]), ferien, vorschau);
      if (n) { out.tage += n; out.personen.push(name + ': ' + n); }
    } catch (x) { out.fehler.push(name + ': ' + (x && x.message || x)); }
  });
  if (out.tage && !vorschau) appCacheNachSchreiben_({ email: '' });
  return out;
}

/** Ferientage einer Trainerdatei → Anzahl geänderter Tage. */
function appFerienMarkenDatei_(ss, ferien, vorschau) {
  var pc = ss.getSheetByName(APP_PC), gesperrt = appGesperrteMonate_(ss), heute = appIso_(appHeute_()), n = 0, lauf = null;
  if (!pc) return 0;
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var schreiben = function () { if (lauf && !vorschau) pc.getRange(lauf.zeile, APP_SONDER.ausfall.spalte, lauf.werte.length, 1).setValues(lauf.werte); lauf = null; };
    pc.getRange(APP_PC_R0, 1, 366, 5).getValues().forEach(function (z, i) {
      var iso = z[0] instanceof Date ? appIso_(z[0]) : '', alt = String(z[3] || '').trim(), neu = alt;
      if (iso && iso >= heute && gesperrt.indexOf(z[0].getFullYear() + '-' + (z[0].getMonth() + 1)) < 0) {
        var f = ferien.filter(function (x) { return iso >= x.von && iso <= x.bis; })[0];
        if (!f) neu = appOhneFerien_(alt);
        else if (!alt && !String(z[4] || '').trim()) neu = 'Ferien: ' + f.name;
      }
      if (neu === alt) return schreiben();
      n++;
      if (!lauf) lauf = { zeile: APP_PC_R0 + i, werte: [] };
      lauf.werte.push([neu]);
    });
    schreiben();
  } finally { lock.releaseLock(); }
  return n;
}

/**
 * 0.9.75 (Basti 23.12.): vor jeder PRAE-Ansicht die Ferientage der eigenen Trainerdatei nachtragen. Sonst zählen Standardtrainings in den
 * Ferien mit, bis der tägliche Lauf um 7 Uhr war. Höchstens einmal je Tag und Ferienstand; ein Fehler hier hält die PRAE nicht auf.
 */
function appFerienMarkenSelbst_(b, ss) {
  try {
    var ferien = appFerienListe_(appDatei_());
    if (!ferien.length) return;
    var key = 'fmk:' + appHash_(b.email + '|' + appIso_(appHeute_()) + '|' + JSON.stringify(ferien));
    if (appCacheLesen_(key)) return;
    if (appFerienMarkenDatei_(ss, ferien, false)) { SpreadsheetApp.flush(); CacheService.getScriptCache().removeAll(['pr:' + appHash_(b.email), 'prb:' + appHash_(b.email)]); }
    appCacheSchreiben_(key, { ok: true }, 21600);
  } catch (x) { console.error('Ferientage vor der PRAE: ' + (x && x.message || x)); }
}

/** 0.9.75: Ferientrainings einer Person → { '2026-12-28|Kleinfeld': ['Ferientraining KF'] }, damit die PRAE-Vorschau sie beim Namen nennt statt nach dem Gruppenblatt. */
function appFerienNamen_(o, person) {
  var einsaetze = appEinsaetze_(o), out = {};
  appTabZeilen_(o, 'Termine', 17).forEach(function (z) {
    if (!appTerminFerien_(z) || String(z[11] || 'geplant') !== 'geplant') return;
    var e = einsaetze[String(z[0]).trim()];
    ((e && e.stunden) || []).forEach(function (x) {
      if (!x.ferien || appNorm_(x.name) !== appNorm_(person)) return;
      var k = appIsoAusDe_(z[1]) + '|' + x.gruppe;
      out[k] = (out[k] || []).filter(function (n) { return n !== z[5]; }).concat(z[5]);
    });
  });
  return out;
}

// ── 0.9.75 (Basti 23.12.): Trainerdateien laufen mit dem Plan mit, egal wo er geändert wurde (App, Hallensperre oder direkt im Tab Termine) ──

/** Nur anzeigen, was der Abgleich ändern würde (Ausführungsprotokoll). */
function AppPlanAbgleichVorschau() { var r = appPlanAbgleich_(true); Logger.log(JSON.stringify(r, null, 1)); return r; }

var APP_PLAN_TAGE = 60, APP_PLAN_MAX = 20;   // so weit voraus; höchstens so viele Termine je Lauf, der Rest folgt im nächsten

/**
 * Alle 15 Minuten, heute bis APP_PLAN_TAGE voraus (Vergangenes bleibt, wie es ist):
 *  - abgesagt/entfallen → Ausfallvermerk bei allen, die das Training leiten oder begleiten; wieder „geplant“ → Vermerk weg
 *  - Ferientraining direkt im Sheet eingetragen oder geändert → Stunden eintragen bzw. umtragen
 * Feiertage und „Ferien: …“ stehen schon als eigener Vermerk in den Trainerdateien. Trainerdateien werden nur geöffnet, wenn sich etwas geändert hat;
 * erledigte Termine stehen in der Skripteigenschaft PLAN_STAND (ID → „x“ = Ausfall vermerkt, sonst: Ferienstunden waren nicht möglich).
 */
function appPlanAbgleich_(vorschau) {
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), tm = o.getSheetByName('Termine'), out = { vorschau: !!vorschau, aenderungen: [], offen: 0 };
  if (!tm || tm.getLastRow() < APP.R0) return out;
  var stand = appJsonProp_('PLAN_STAND'), neu = {}, heute = appHeute_(), bis = new Date(heute.getTime() + APP_PLAN_TAGE * 86400000), arbeit = [], einsaetze = appEinsaetze_(o);
  tm.getRange(APP.R0, 1, tm.getLastRow() - APP.R0 + 1, 17).getValues().forEach(function (w) {
    var id = String(w[0]).trim(), st = String(w[11] || 'geplant'), ferien = appTerminFerien_(w);
    if (!id || !(w[1] instanceof Date) || w[1] < heute || w[1] > bis || appSpielerTraining_({ training: w[5], kader: w[6], halle: w[8], quelle: w[14] }) || APP_MIXED_RE.test(String(w[14] || ''))) return;
    if (stand[id]) neu[id] = stand[id];
    if (st === 'abgesagt' || st === 'entfällt') {
      if (stand[id] !== 'x' && !APP_REIHE_AUS_RE.test(String(w[12] || '')) && (ferien || !/^(Ferien: |Feiertag)/.test(String(w[12] || '')))) arbeit.push({ id: id, w: w, art: 'aus' });
    } else if (st === 'geplant') {
      if (stand[id] === 'x') { arbeit.push({ id: id, w: w, art: 'an' }); return; }
      var e = einsaetze[id], zeit = appZeitText_(w[3]) + '–' + appZeitText_(w[4]), wer = (e && e.gefuehrtVon) || String(w[9] || '').trim();
      if (!ferien || !wer) return;
      var s = ((e && e.stunden) || []).filter(function (x) { return appNorm_(x.name) === appNorm_(wer); })[0];
      if (s ? s.beginn + '–' + s.ende === zeit : (e && e.gefuehrtVon) || stand[id] === zeit + '|' + appNorm_(wer)) return;
      arbeit.push({ id: id, w: w, art: 'ferien', zeit: zeit + '|' + appNorm_(wer) });
    }
  });
  if (arbeit.length > APP_PLAN_MAX) { out.offen = arbeit.length - APP_PLAN_MAX; arbeit = arbeit.slice(0, APP_PLAN_MAX); }
  out.aenderungen = arbeit.map(function (a) { return appTagText_(a.w[1]) + ' ' + a.w[5] + ': ' + { aus: 'fällt aus', an: 'findet wieder statt', ferien: 'Ferienstunden' }[a.art]; });
  if (vorschau) return out;
  var td = arbeit.length ? appTrainerDateien_(o) : null;
  arbeit.forEach(function (a) {
    try {
      if (a.art === 'ferien') {
        var r = appPlanFerien_(o, td, a);
        if (r) delete neu[a.id]; else neu[a.id] = a.zeit;
      } else if (appPlanAusfall_(td, a, einsaetze[a.id])) { if (a.art === 'aus') neu[a.id] = 'x'; else delete neu[a.id]; }
    } catch (x) { console.error('Plan ' + a.id + ': ' + (x && x.message || x)); }   // nicht gemerkt → nächster Lauf versucht es wieder
  });
  if (JSON.stringify(neu) !== JSON.stringify(stand)) appJsonPropSetzen_('PLAN_STAND', neu);
  if (arbeit.length) appCacheNachSchreiben_({ email: '' });
  return out;
}

/** Ausfall eintragen (art „aus“) bzw. zurücknehmen → true, wenn alle Trainerdateien erreichbar waren. */
function appPlanAusfall_(td, a, e) {
  var w = a.w, alles = true, name = String(w[5] || '').trim(), gruppen = [name].concat(appListe_(w[6])).map(appNorm_);
  var leitung = (e && e.gefuehrtVon) || String(w[9] || '').trim(), gesehen = {};
  appFerienPersonen_(w[9], e).concat(appListe_(w[10])).forEach(function (p) {
    var k = appNorm_(p), id = td.dateien[k];
    if (!k || !id || gesehen[k] || (e && e.gefuehrtVon && k === appNorm_(w[9]))) return;   // vertreten: dort steht schon „Vertretung: …“
    gesehen[k] = true;
    var b = { trainerDatei: id };
    if (a.art === 'an') { ['Abgesagt: ', 'Ausgefallen (zu wenige Anmeldungen): '].forEach(function (t) { appAusfallEntfernen_(b, w[1], t + name, w); }); return; }
    if (appAusfallSteht_(id, w[1], name)) return;   // hat die App schon beim Absagen eingetragen
    var h = appAusfallVermerken_(b, w[1], w[3], w[4], 'Abgesagt: ' + name + (w[12] ? ' – ' + w[12] : ''), w, k === appNorm_(leitung) ? null : gruppen);
    if (/nicht erreichbar/.test(h)) alles = false;
  });
  return alles;
}

function appAusfallSteht_(dateiId, datum, name) {
  var pc = SpreadsheetApp.openById(dateiId).getSheetByName(APP_PC), z = appKalenderZeile_(pc, APP_PC_R0, datum);
  return !!z && String(pc.getRange(z, APP_SONDER.ausfall.spalte).getValue() || '').split(' · ').some(function (t) {
    var m = /^(Abgesagt|Ausgefallen \(zu wenige Anmeldungen\)): (.*)$/.exec(t.trim());
    return !!m && (m[2] === name || m[2].indexOf(name + ' – ') === 0);
  });
}

/** Stunden eines Ferientrainings, das im Sheet eingetragen oder geändert wurde → true, wenn die Leitung danach Stunden hat. */
function appPlanFerien_(o, td, a) {
  var w = a.w, lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var e = appEinsaetze_(o)[a.id], alt = null;
    if (e) { alt = w.slice(); if (e.datum instanceof Date) alt[1] = e.datum; if (e.haupt) alt[9] = e.haupt; }
    var f = appFerienListe_(o).filter(function (x) { return appIso_(w[1]) >= x.von && appIso_(w[1]) <= x.bis; })[0];
    if (f) appFerienMarke_(td, w[9], w[1], f.name);
    var hinweise = [], stunden = appFerienStundenNeu_(td, e, alt, w, hinweise);
    if (e || stunden.length) appEinsatzSchreiben_(o, a.id, w, { gefuehrtVon: e ? e.gefuehrtVon : '', assistenz: e ? e.assistenz : [], stunden: stunden }, 'App (Abgleich)');
    if (hinweise.length) console.log(a.id + ': ' + hinweise.join(' '));
    return stunden.length > 0;
  } finally { lock.releaseLock(); }
}

/** Den Ferientag in der Trainerdatei dieser Person sofort eintragen (sonst erst mit dem täglichen Lauf). */
function appFerienMarke_(td, person, datum, name) {
  var id = td.dateien[appNorm_(person)];
  if (!id) return;
  try {
    var ss = SpreadsheetApp.openById(id), pc = ss.getSheetByName(APP_PC), z = appKalenderZeile_(pc, APP_PC_R0, datum);
    if (!z || appMonatGesperrt_(ss, datum)) return;
    var c = pc.getRange(z, APP_SONDER.ausfall.spalte);
    if (!String(c.getValue() || '').trim()) c.setValue('Ferien: ' + name);
  } catch (x) { console.log('Ferientag: ' + x); }
}

var APP_SERIE_MAX = 10;   // Tage je Anfrage, damit die Antwort sicher vor dem Zeitlimit kommt; die App schickt längere Serien in Teilen

/**
 * 0.9.73 (Basti 23.12.): dasselbe Ferientraining an mehreren Tagen. a wie bei appFerienSpeichern_, statt datum aber tage: ['2026-12-28', …].
 * Jeder Tag wird einzeln geprüft; geht einer nicht (Feiertag, Halle gesperrt …), bleibt der Rest trotzdem. → eintraege: [{ datum, ok, id, text }]
 */
function appFerienSerie_(b, a) {
  if (!appHatRolle_(b, 'obmann') || b.nurLesen) return appFehler_('ROLLE', 'Ferientrainings plant nur der Obmann.');
  var tage = (Array.isArray(a.tage) ? a.tage : []).map(String).filter(function (t, i, l) { return l.indexOf(t) === i; }).sort();
  if (!tage.length || a.id) return appFehler_('EINGABE', 'Bitte mindestens einen Tag wählen.');
  if (tage.length > APP_SERIE_MAX) return appFehler_('EINGABE', 'Höchstens ' + APP_SERIE_MAX + ' Tage auf einmal.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID);
  var g = { o: o, ferien: appFerienListe_(o), vorlagen: appFerienVorlagen_(o), td: appTrainerDateien_(o), sperren: appSperrenZeilen_(o), jk: appJkDaten_(o) }, hinweise = [];
  var eintraege = tage.map(function (tag) {
    var r;
    try { r = appFerienSpeichern_(b, { training: a.training, kader: a.kader, datum: tag, beginn: a.beginn, ende: a.ende, halle: a.halle, haupt: a.haupt }, g); }
    catch (x) { console.error('Ferienserie ' + tag + ': ' + (x && x.message || x)); r = { ok: false, text: 'Das hat nicht geklappt.' }; }
    (r.hinweise || []).forEach(function (h) { hinweise.push(tag.slice(8) + '.' + tag.slice(5, 7) + '.: ' + h); });
    return { datum: tag, ok: !!r.ok, id: r.id || '', text: r.ok ? '' : r.text };
  });
  appCacheNachSchreiben_(b);
  var n = eintraege.filter(function (e) { return e.ok; }).length;
  return { ok: true, eintraege: eintraege, hinweise: hinweise, text: n + (n === 1 ? ' Ferientraining' : ' Ferientrainings') + ' eingetragen.' };
}

/** a: id (leer = neu), training, kader (Vorlage), datum, beginn, ende, halle, haupt. g = schon gelesene Daten einer Serie. */
function appFerienSpeichern_(b, a, g) {
  if (!appHatRolle_(b, 'obmann') || b.nurLesen) return appFehler_('ROLLE', 'Ferientrainings plant nur der Obmann.');
  var datum = appIsoDatum_(a.datum), iso = String(a.datum || ''), halle = String(a.halle || '').toUpperCase();
  if (!datum) return appFehler_('EINGABE', 'Bitte einen Tag wählen.');
  if (datum < appHeute_()) return appFehler_('EINGABE', 'Dieser Tag ist schon vorbei.');
  if (appFeiertag_(iso) && (g || !appFeiertagOffen_(a.kader))) return appFehler_('EINGABE', appFeiertag_(iso) + ' ist ein Feiertag – hier geht ' + (g ? 'keine Serie.' : 'ein Ferientraining nur für Erwachsenengruppen.'));   // g = Serie
  var gueltig = /^([01]?\d|2[0-4]):[0-5]\d$/, von = gueltig.test(a.beginn) ? appMinuten_(a.beginn) : null, bis = gueltig.test(a.ende) ? appMinuten_(a.ende) : null;
  if (bis === 0) bis = APP_FERIEN_BIS;   // Uhrzeitfeld zeigt Mitternacht als 00:00
  if (von == null || bis == null) return appFehler_('EINGABE', 'Bitte Beginn und Ende angeben (z. B. 18:00).');
  if (von < APP_FERIEN_VON || bis > APP_FERIEN_BIS) return appFehler_('EINGABE', 'Ferientrainings gehen nur zwischen 8 und 24 Uhr.');
  if (bis <= von) return appFehler_('EINGABE', 'Das Ende muss nach dem Beginn liegen.');
  var text = function (m) { return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + m % 60).slice(-2); }, beginn = text(von), ende = text(bis);
  if (APP_HALLEN.indexOf(halle) < 0) return appFehler_('EINGABE', 'Bitte eine Halle wählen.');
  var o = g ? g.o : SpreadsheetApp.openById(APP.OBMANN_ID), tm = o.getSheetByName('Termine');
  if (!tm) return appFehler_('EINGABE', 'Tab „Termine“ fehlt.');
  var ferien = (g ? g.ferien : appFerienListe_(o)).filter(function (f) { return iso >= f.von && iso <= f.bis; })[0];
  if (!ferien) return appFehler_('EINGABE', 'An diesem Tag sind keine Ferien.');
  var vorlage = (g ? g.vorlagen : appFerienVorlagen_(o)).filter(function (v) { return appNorm_(v.training) === appNorm_(a.training) && appNorm_(v.kader) === appNorm_(a.kader); })[0];
  var td = g ? g.td : appTrainerDateien_(o), haupt = td.namen[appNorm_(a.haupt)];
  if (!haupt) return appFehler_('EINGABE', 'Bitte die Haupttrainerin oder den Haupttrainer aus der Liste wählen.');
  var zu = appHalleGesperrt_(g ? g.sperren : appSperrenZeilen_(o), g ? g.jk : appJkDaten_(o), iso, halle, von, bis);
  if (zu) return appFehler_('EINGABE', (APP_HALLEN_NAME[halle] || halle) + ' ist an diesem Tag ' + zu + '. Bitte andere Halle oder Zeit wählen.');
  var hinweise = [], verdraengt = [], id = '', lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var letzte = tm.getLastRow(), alle = letzte < APP.R0 ? [] : tm.getRange(APP.R0, 1, letzte - APP.R0 + 1, 17).getValues(), idx = -1, altId = String(a.id || '').trim(), alt = null;
    if (altId) {
      for (var i = 0; i < alle.length; i++) if (String(alle[i][0]).trim() === altId) { idx = i; break; }
      if (idx < 0) return appFehler_('EINGABE', 'Ferientraining nicht gefunden. Bitte neu laden.');
      alt = alle[idx];
      var fehler = appFerienAenderbar_(o, alt, altId);
      if (fehler) return fehler;
      if (!vorlage && appNorm_(alt[5]) === appNorm_(a.training) && appNorm_(alt[6]) === appNorm_(a.kader)) vorlage = { training: alt[5], kader: alt[6], haupt: '', weitere: appListe_(alt[10]) };   // Vorlage im Sheet inzwischen geändert
    }
    if (!vorlage) return appFehler_('EINGABE', 'Bitte ein Ferientraining aus der Liste wählen.');
    var belegt = appFerienKonflikt_(o, [altId, datum, '', beginn, ende, vorlage.training, vorlage.kader, '', halle, haupt, '', '', '', '', 'Ferientraining'], [haupt]);
    if (belegt) return appFehler_('BELEGT', belegt);
    var ids = {}, kaderNeu = appListe_(vorlage.kader).map(appNorm_), alleE = null;
    alle.forEach(function (z, j) {
      if (j === idx || !String(z[0]).trim()) return;
      ids[String(z[0]).trim()] = true;
      if (!(z[1] instanceof Date) || appIso_(z[1]) !== iso || String(z[11] || 'geplant') !== 'geplant') return;
      if (!(appMinuten_(z[3]) < bis && von < appMinuten_(z[4]))) return;
      if (APP_MIXED_RE.test(String(z[14] || ''))) {   // 0.9.112 (Basti 27.12.): Ferientrainings haben Vorrang vor Mixed und Hobby Kraiwiesen
        alleE = alleE || appEinsaetze_(o);
        var ze = alleE[String(z[0]).trim()], wer = appFerienPersonen_(z[9], ze).slice(0, 1).concat(appSpielerTraining_({ training: z[5], kader: z[6], halle: z[8], quelle: z[14] }) ? appListe_(z[10]) : []);
        if (String(z[8]).trim().toUpperCase() !== halle && !wer.every(function (n) { return appNorm_(n) === appNorm_(haupt); }) && !appListe_(z[6]).some(function (k) { return kaderNeu.indexOf(appNorm_(k)) >= 0; })) return;
        verdraengt.push({ zeile: APP.R0 + j, t: z.slice(), einsatz: ze });
        return;
      }
      var wann = z[5] + ' (' + appZeitText_(z[3]) + '–' + appZeitText_(z[4]) + ')';
      if (String(z[8]).trim().toUpperCase() === halle) hinweise.push('Achtung: Gleichzeitig ist ' + wann + ' in derselben Halle.');
      if (appNorm_(z[9]) === appNorm_(haupt)) hinweise.push('Achtung: ' + haupt + ' leitet gleichzeitig ' + wann + '.');
    });
    var basis = iso + '_' + String(vorlage.training).replace(/[^A-Za-z0-9ÄÖÜäöüß]+/g, '') + '_' + beginn.replace(':', '');   // wie TermineErzeugen
    id = basis;
    for (var n = 2; ids[id]; n++) id = basis + '_' + n;
    var weitere = vorlage.weitere ? [vorlage.haupt].concat(vorlage.weitere).filter(function (n) { return n && appNorm_(n) !== appNorm_(haupt); }).join(', ') : '';
    var werte = [id, datum, ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][datum.getDay()], beginn, ende, vorlage.training, vorlage.kader, APP_HALLEN_NAME[halle] || halle, halle, haupt, weitere,
      'geplant', '', alt ? alt[13] : '', 'Ferientraining (' + ferien.name + ')', b.name, new Date()];
    var zeile = alt ? APP.R0 + idx : Math.max(letzte + 1, APP.R0);
    if (zeile > tm.getMaxRows()) tm.insertRowsAfter(tm.getMaxRows(), 20);
    tm.getRange(zeile, 2).setNumberFormat('dd.MM.yyyy');
    tm.getRange(zeile, 4, 1, 2).setNumberFormat('@');
    tm.getRange(zeile, 17).setNumberFormat('dd.MM.yyyy HH:mm');
    tm.getRange(zeile, 1, 1, 17).setValues([werte]);
    verdraengt.forEach(function (x) {
      x.grund = 'Ferientraining hat Vorrang: ' + vorlage.training + ' (' + beginn + '–' + ende + ')';
      tm.getRange(x.zeile, 12, 1, 2).setValues([['entfällt', x.grund]]);
      tm.getRange(x.zeile, 16, 1, 2).setValues([[b.name, new Date()]]);
      hinweise.push(x.t[5] + ' (' + appZeitText_(x.t[3]) + '–' + appZeitText_(x.t[4]) + ') entfällt dafür.');
    });
    // Stunden der Haupttrainer:in: bisherige zurück, neue eintragen
    var einsatz = alt ? appEinsaetze_(o)[altId] : null, vorher = einsatz ? einsatz.stunden : [], gleich = alt && id === altId && String(alt[11] || 'geplant') === 'geplant' && appZeitText_(alt[4]) === ende && appNorm_(alt[9]) === appNorm_(haupt);
    if (!gleich || !vorher.length) {
      appFerienMarke_(td, haupt, datum, ferien.name);
      var stunden = appFerienStundenNeu_(td, einsatz, alt, werte, hinweise);
      if (stunden.length || einsatz) appEinsatzSchreiben_(o, altId || id, werte, { gefuehrtVon: '', assistenz: [], stunden: stunden }, b.name);
    }
    if (alt && alt[11] === 'abgesagt' && td.dateien[appNorm_(alt[9])]) appAusfallEntfernen_({ trainerDatei: td.dateien[appNorm_(alt[9])] }, alt[1], 'Abgesagt: ' + alt[5]);
    if (alt && id !== altId) {
      var um = {}; um[altId] = id;
      appTerminIdsUmstellen_(o, um);
      var antworten = (appZusagenLesen_(o)[id] || []).length;
      if (antworten) hinweise.push(antworten + (antworten === 1 ? ' Zu-/Absage stammt' : ' Zu-/Absagen stammen') + ' noch vom alten Termin – bitte die Gruppe informieren.');
    }
  } finally {
    lock.releaseLock();
  }
  if (!g) appCacheNachSchreiben_(b);
  if (typeof appPushEreignis_ === 'function') verdraengt.forEach(function (x) { appPushEreignis_('absage', { b: b, t: x.t, einsatz: x.einsatz, grund: x.grund }); });
  return { ok: true, id: id, text: (a.id ? 'Ferientraining geändert.' : 'Ferientraining eingetragen.') + (hinweise.length ? ' ' + hinweise.join(' ') : ''), hinweise: hinweise };
}

/** Darf diese Zeile im Ferienplan geändert/gelöscht werden? → Fehlerantwort oder null. */
function appFerienAenderbar_(o, w, id) {
  if (!appTerminFerien_(w)) return appFehler_('EINGABE', 'Das ist kein Ferientraining.');
  if (!(w[1] instanceof Date) || w[1] < appHeute_()) return appFehler_('STATUS', 'Vergangene Ferientrainings bleiben, wie sie sind.');
  if (appFerienFest_(appEinsaetze_(o)[id], w[9])) return appFehler_('STATUS', 'Es ist schon eine Vertretung, ein 2. Trainer oder eine Assistenz eingetragen. Bitte zuerst im Termin entfernen.');
  return null;
}

function appFerienLoeschen_(b, a) {
  if (!appHatRolle_(b, 'obmann') || b.nurLesen) return appFehler_('ROLLE', 'Ferientrainings plant nur der Obmann.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), tm = o.getSheetByName('Termine'), lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var r = appTerminZeile_(tm, a.id);
    if (!r) return appFehler_('EINGABE', 'Ferientraining nicht gefunden. Bitte neu laden.');
    var fehler = appFerienAenderbar_(o, r.werte, String(r.werte[0]).trim());
    if (fehler) return fehler;
    var id = String(r.werte[0]).trim(), e = appEinsaetze_(o)[id], hinweise = [];
    var td = appTrainerDateien_(o), hd = td.dateien[appNorm_(r.werte[9])];
    if (hd && r.werte[11] === 'abgesagt') appAusfallEntfernen_({ trainerDatei: hd }, r.werte[1], 'Abgesagt: ' + r.werte[5]);
    if (e) {
      appStundenZurueck_(td, e.stunden, [r.werte[9]], r.werte[1], hinweise);
      o.getSheetByName(APP_TAB_EINSATZ).deleteRow(e.zeile);   // sonst hinge der Eintrag an einem späteren Training mit gleicher ID
    }
    tm.deleteRow(r.zeile);
  } finally {
    lock.releaseLock();
  }
  appCacheNachSchreiben_(b);
  return { ok: true, text: 'Ferientraining gelöscht.' + (hinweise.length ? ' ' + hinweise.join(' ') : '') };
}

// ── „+ Termin“: Trainings im Standardkalender selbst anlegen ──
//
// 0.9.112 (Basti 27.12.): alle Kader aus dem Tab Trainings. Ein einzelner Termin ist eine Zeile im Tab Termine, bei bezahlten Kadern (Quelle
// „Training (App) · <angelegt von>“) kommen die Stunden in die Trainerdateien. Eine Serie wird eine Zeile im Tab Trainings, siehe appReiheAnlegen_.
// Für Mixed und Hobby Kraiwiesen gilt:
// 0.9.108 (Basti 26.12.): Alle Trainer:innen und der Obmann dürfen das (bis 0.9.107 nur Mixed und nur fünf Personen). Vorlagen sind die
// Zeilen für Mixed und Hobby Kraiwiesen im Tab Trainings. Jeder Eintrag ist eine Zeile im Tab Termine; die Quelle (Spalte O) lautet
// „Mixed-Training (App) · <angelegt von>“ bzw. „Hobby-Training (App) · …“, „geändert von“ ist gefüllt, siehe appTerminEigen_. Keine Stunden (0 €).
// Ändern und löschen: wer es angelegt hat, die Haupttrainerin bzw. der Haupttrainer, der Obmann – und bei Mixed untereinander das
// Mixed-Team (Tab App-Benutzer, Spalte „Darf anlegen“ = „Mixed“; nicht im Code, das Repo ist öffentlich).
// Ferientrainings des Obmanns haben Vorrang: gleiche Halle, gleiche Person oder gleicher Kader zur selben Zeit wird abgelehnt;
// plant der Obmann später eines darüber, entfällt der Mixed- bzw. Hobby-Termin (appFerienSpeichern_).

var APP_ZUSATZ_QUELLE = 'Training (App)', APP_MIXED_QUELLE = 'Mixed-Training (App)', APP_KEY_QUELLE = 'Mixed-Training (App, Schlüssel)', APP_HOBBY_QUELLE = 'Hobby-Training (App)';

/** Das Mixed-Team (ändert seine App-Trainings gemeinsam): [{ name, email }]. */
function appMixedTeam_() {
  return appBasis_('mx', function () {
    var s = appTab_(APP.TAB_BENUTZER), v = s.getDataRange().getDisplayValues(), sp = (v[1] || []).map(function (x) { return String(x).trim(); }).indexOf('Darf anlegen');
    if (sp < 0) return [];
    var aktiv = {};
    appAlleBenutzer_(true).forEach(function (u) { if (u.aktiv && u.rollen.indexOf('trainer') >= 0) aktiv[u.zeile] = u; });   // frisch: die Zeilen müssen zur Spalte passen
    return v.map(function (z, i) { return { u: aktiv[i + 1], text: z[sp] }; })
      .filter(function (x) { return x.u && appListe_(x.text).some(function (t) { return appNorm_(t) === 'mixed'; }); })
      .map(function (x) { return { name: x.u.name, email: x.u.email }; });
  });
}
function appMixedDarf_(b) { return !b.nurLesen && (appHatRolle_(b, 'trainer') || appHatRolle_(b, 'obmann')); }
/** Selbst angelegt oder (nur Mixed) vom Mixed-Team? t = { training, kader, quelle, geaendertVon }. */
function appMixedMeins_(b, t) {
  var von = /·\s*(.+)$/.exec(String(t.quelle || ''));   // vor 0.9.108 stand der Name nur in „geändert von“
  if (appNorm_(von ? von[1] : t.geaendertVon) === appNorm_(b.name)) return true;
  return !APP_SPIELER_RE.test(t.training + ' ' + t.kader) && appMixedTeam_().some(function (x) { return x.email === b.email; });
}
/** Wer als Haupttrainer:in bzw. Verantwortliche:r zur Wahl steht: alle aktiven Trainer:innen, dazu die Personen aus den Vorlagen. */
function appMixedTrainer_(vorlagen) {
  var da = {}, out = [];
  appAlleBenutzer_().filter(function (u) { return u.aktiv && u.rollen.indexOf('trainer') >= 0; }).map(function (u) { return u.name; })
    .concat(vorlagen.reduce(function (l, v) { return l.concat(v.haupt, v.weitere || []); }, []))
    .forEach(function (n) { var k = appNorm_(n); if (k && !da[k]) { da[k] = true; out.push(n); } });
  return out.sort(function (x, y) { return x.localeCompare(y, 'de'); });
}

/**
 * 0.9.112 (Basti 27.12.): alle Trainings aus dem Tab Trainings (ohne Ferientrainings), jeder Name einmal mit allen seinen Kadern. bezahlt = Stundensatz über 0;
 * weitere = Verantwortliche mit Schlüssel (nur Hobby Kraiwiesen); frei = darf auch in den Ferien einzeln angelegt werden (Mixed, Hobby Kraiwiesen).
 */
function appMixedVorlagen_(o) { return appVorrat_('mv', function () { return appMixedVorlagenLesen_(o); }); }
function appMixedVorlagenLesen_(o) {
  var t = appTrainingsKopf_(appTrainingsTab_(o)), nach = {}, out = [];
  if (!t) return [];
  t.zeilen.forEach(function (z) {
    var g = t.wert(z), training = g('Training'), kader = appListe_(g('Kader')), k = appNorm_(training), x = nach[k];
    if (!training || !kader.length || APP_FERIEN_RE.test(training)) return;
    if (!x) {
      var hobby = appSpielerTraining_({ training: training, kader: g('Kader') }), haupt = appListe_(g('Haupttrainer:in'));
      x = nach[k] = { training: training, kader: [], halle: appHalleAusOrt_(g('Ort')), haupt: haupt[0] || '' };
      if (hobby) x.weitere = haupt.slice(1).concat(appListe_(g('2.Trainer:in')), appListe_(g('1.Ersatztrainer')));
      if (hobby || /mixed/i.test(training)) x.frei = true;
      else if (/[1-9]/.test(g('Stundensatz'))) x.bezahlt = true;
      out.push(x);
    }
    kader.forEach(function (n) { if (x.kader.indexOf(n) < 0) x.kader.push(n); });
  });
  return out;
}
/** Tab Trainings: Kopfzeile finden. v = Anzeige-Werte → { kz (0-basiert), spalte(name), zeilen, wert(zeile)(name) } oder null. */
function appTrainingsKopf_(v) {
  for (var i = 0; i < Math.min(v.length, 8); i++) if (v[i].some(function (x) { return String(x).trim() === 'Haupttrainer:in'; })) {
    var h = v[i].map(function (x) { return String(x).trim(); });
    return { kz: i, spalte: function (n) { return h.indexOf(n); }, zeilen: v.slice(i + 1),
      wert: function (z) { return function (n) { var j = h.indexOf(n); return j < 0 ? '' : String(z[j]).trim(); }; } };
  }
  return null;
}

/**
 * 0.9.111 (Basti 27.12.: „einheitliche Schiene“): Steht ein in der App angelegtes Mixed- oder Hobby-Training inzwischen auch im Tab „Trainings“ (gleiches Training,
 * gleicher Wochentag, gleiche Zeit, Halle und Kader), wird der Termin zum regulären Training dieser Zeile: Trainer:innen, Zeit und Ausfälle kommen
 * ab dann aus dem Sheet. Termin-ID und damit Zu-/Absagen bleiben. In den Ferien und an Feiertagen gibt es keine regulären Trainings, dort bleibt der App-Termin
 * bestehen und bekommt nur die Trainer:innen der Zeile. Läuft stündlich und bei „Daten neu laden“. → { verknuepft, ferien, vorher }
 * vorher: TermineErzeugen legt eine Zeile für die ganze Saison an, auch rückwirkend ab dem Vormonat. Tage vor dem Beginn und nach dem Ende einer Serie
 * (0.9.112, appReihen_) entfallen, sonst zählen sie in der Anwesenheit.
 */
function appMixedVerknuepfen_() {
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), tm = o.getSheetByName('Termine'), r = { verknuepft: 0, ferien: 0, vorher: 0 }, v = appTrainingsTab_(o), kz = -1, soll = {};
  if (!tm) return r;
  for (var i = 0; i < Math.min(v.length, 8); i++) if (v[i].indexOf('Haupttrainer:in') >= 0) { kz = i; break; }
  if (kz < 0) return r;
  var h = v[kz].map(function (x) { return String(x).trim(); }), key = function (training, tag, beginn, ende, halle, kader) {
    return [appTrainingsSchluessel_(training, tag, beginn), appZeitText_(ende), halle, appListe_(kader).map(appNorm_).sort().join(',')].join('|');
  };
  v.slice(kz + 1).forEach(function (z) {
    var g = function (n) { var j = h.indexOf(n); return j < 0 ? '' : String(z[j]).trim(); }, halle = appHalleAusOrt_(g('Ort'));
    if (!/mixed|kraiwies/i.test(g('Training')) || APP_FERIEN_RE.test(g('Training')) || !g('Tag') || !g('Beginn') || !g('Haupttrainer:in')) return;
    soll[key(g('Training'), g('Tag'), g('Beginn'), g('Ende'), halle, g('Kader'))] = { haupt: appListe_(g('Haupttrainer:in'))[0],
      weitere: ['2.Trainer:in', '1.Ersatztrainer', 'Assistent 1', 'Assistent 2'].reduce(function (l, n) { return l.concat(appListe_(g(n))); }, appListe_(g('Haupttrainer:in')).slice(1)) };   // wie tmTrainings_ in Termine.gs
  });
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var letzte = tm.getLastRow(), heute = appHeute_(), ferien = appFerienListe_(o), einsaetze = null, leer = [], reihen = appReihen_(), neu = false;
    if (letzte < APP.R0) return r;
    var alle = tm.getRange(APP.R0, 1, letzte - APP.R0 + 1, 17).getValues().map(function (w, i) {
      return { w: w, zeile: APP.R0 + i, r: appTrainingsSchluessel_(w[5], w[2], appZeitText_(w[3])), k: w[1] instanceof Date ? key(w[5], w[2], appZeitText_(w[3]), w[4], String(w[8]).trim().toUpperCase(), w[6]) : '' };
    });
    alle.filter(function (x) { return soll[x.k]; }).forEach(function (x) {
      var w = x.w, s = soll[x.k], id = String(w[0]).trim(), iso = appIso_(w[1]), q = String(w[14] || '').trim();
      if (!APP_MIXED_RE.test(q) || w[1] < heute || String(w[11] || 'geplant') !== 'geplant') return;
      if (id !== iso + '_' + String(w[5]).replace(/[^A-Za-z0-9ÄÖÜäöüß]+/g, '') + '_' + appZeitText_(w[3]).replace(':', '')) return;   // zusätzlicher Termin neben dem regulären
      var weitere = s.weitere.join(', ');
      if (appFeiertag_(iso) || ferien.some(function (f) { return iso >= f.von && iso <= f.bis; })) {   // als „Regel“ würde TermineErzeugen ihn wieder streichen
        var hobby = /^Hobby/i.test(q), von = /·\s*(.+)$/.exec(q), qNeu = hobby || !appSpielerTraining_({ training: w[5], kader: w[6], halle: w[8] }) ? q : APP_KEY_QUELLE + ' · ' + (von ? von[1] : String(w[15] || '').trim());
        if (w[9] === s.haupt && w[10] === weitere && q === qNeu) return;
        tm.getRange(x.zeile, 10, 1, 2).setValues([[s.haupt, weitere]]);
        tm.getRange(x.zeile, 15).setValue(qNeu);
        r.ferien++;
      } else {
        if (!reihen[x.r]) { reihen[x.r] = { ab: appIso_(heute) }; neu = true; }   // der App-Termin belegt die ID des regulären: Die Zeile im Tab Trainings ist also jünger als er
        tm.getRange(x.zeile, 10, 1, 2).setValues([[s.haupt, weitere]]);
        tm.getRange(x.zeile, 15, 1, 3).setValues([['Regel', '', '']]);   // ohne „geändert von“ führt TermineErzeugen die Zeile weiter
        r.verknuepft++;
      }
      einsaetze = einsaetze || appEinsaetze_(o);
      var e = einsaetze[id], da = [s.haupt].concat(s.weitere).map(appNorm_);   // Vertretung, die jetzt ohnehin eingetragen ist
      if (e && !e.stunden.length && [e.gefuehrtVon, e.zweit === APP_ZWEIT_OHNE ? '' : e.zweit].concat(e.assistenz).filter(String).every(function (n) { return da.indexOf(appNorm_(n)) >= 0; })) leer.push(e.zeile);
    });
    leer.sort(function (x, y) { return y - x; }).forEach(function (z) { o.getSheetByName(APP_TAB_EINSATZ).deleteRow(z); });
    if (neu) appJsonPropSetzen_('TRAINING_REIHEN', reihen);
    alle.forEach(function (x) {
      var rh = reihen[x.r], iso = x.w[1] instanceof Date ? appIso_(x.w[1]) : '';
      if (!rh || !iso || String(x.w[14]).trim() !== 'Regel' || String(x.w[11] || 'geplant') !== 'geplant' || !(iso < rh.ab || (rh.bis && iso > rh.bis))) return;
      tm.getRange(x.zeile, 12, 1, 2).setValues([['entfällt', 'Training gibt es ' + (iso < rh.ab ? 'erst seit ' + appDeText_(appDatum_(rh.ab)) : 'nur bis ' + appDeText_(appDatum_(rh.bis)))]]);
      tm.getRange(x.zeile, 16, 1, 2).setValues([['App (neues Training)', new Date()]]);
      r.vorher++;
    });
  } finally { lock.releaseLock(); }
  if (r.verknuepft || r.ferien || r.vorher) appCacheNachSchreiben_({ email: '' });
  return r;
}

/**
 * 0.9.116 (Basti 27.12.): Kader aus verschiedenen Trainings in einem Termin. → Vorlage für genau diese Kader oder null.
 * bezahlt, sobald einer der Kader bezahlt ist; frei (Ferien, 🔑) nur, wenn alle Mixed oder Hobby Kraiwiesen sind. Name und Verantwortliche kommen vom gewählten
 * Training; ist das Mixed bzw. Hobby oder unbezahlt und kommt ein anderer bzw. bezahlter Kader dazu, zählt dessen Training. Gleiche Regel wie mxKombi in ferien.js.
 */
function appMixedKombi_(vorlagen, training, wunsch) {
  var v = vorlagen.filter(function (x) { return x.training === String(training || ''); })[0];
  wunsch = wunsch.filter(function (k, i, l) { return l.indexOf(k) === i; });
  if (!v || !wunsch.length) return null;
  var je = wunsch.map(function (k) {   // zu welchem Training gehört der Kader?
    var l = [v].concat(vorlagen).filter(function (x) { return x.kader.indexOf(k) >= 0; });
    return l[0] === v ? v : l.filter(function (x) { return x.frei; })[0] || l.filter(function (x) { return x.bezahlt; })[0] || l[0];
  });
  if (je.some(function (x) { return !x; })) return null;
  var bezahlt = je.filter(function (x) { return x.bezahlt; })[0], fest = je.filter(function (x) { return !x.frei; })[0];
  if (bezahlt && !v.bezahlt) v = bezahlt; else if (fest && v.frei) v = fest;
  var r = { training: v.training, kader: v.kader.filter(function (k) { return wunsch.indexOf(k) >= 0; }).concat(wunsch.filter(function (k) { return v.kader.indexOf(k) < 0; })), halle: v.halle, haupt: v.haupt };
  if (v.weitere) r.weitere = v.weitere;
  if (bezahlt) r.bezahlt = true;
  if (!fest) r.frei = true;
  return r;
}


/** Was der Dialog in der App braucht. */
function appMixedAuswahl_(o) {
  var heute = appHeute_(), bis = appTeameventBis_(), feiertage = {};   // 0.9.110: bis Saisonende wie Teamevents (vorher 10 Wochen), damit Serien Platz haben
  for (var d = new Date(heute.getTime()); d <= bis; d.setDate(d.getDate() + 1)) { var n = appFeiertag_(appIso_(d)); if (n) feiertage[appIso_(d)] = n; }
  var vorlagen = appMixedVorlagen_(o);
  return { vorlagen: vorlagen, trainer: appMixedTrainer_(vorlagen), bis: appIso_(bis), feiertage: feiertage,
    feiertagOffen: vorlagen.reduce(function (l, v) { return l.concat(v.kader); }, []).filter(function (k, i, l) { return l.indexOf(k) === i && appFeiertagOffen_([k]); }), ferien: appFerienListe_(o),
    hallen: APP_HALLEN.map(function (h) { return { halle: h, name: APP_HALLEN_NAME[h] || h }; }) };
}

/**
 * 0.9.110 (Basti 26.12.): derselbe Termin an mehreren Tagen. a: art (mixed, sondertag, veranstaltung), daten (wie beim einzelnen Speichern, ohne
 * datum und id), tage ['2027-01-13', …]. Jeder Tag wird einzeln geprüft; geht einer nicht, bleiben die anderen. → eintraege: [{ datum, ok, id, text }]
 * Spieltage und Teamevents sind immer einmalig (Basti), Ferientrainings siehe appFerienSerie_. Rechte prüft die jeweilige Funktion.
 */
function appTerminSerie_(b, a) {
  var tage = (Array.isArray(a.tage) ? a.tage : []).map(String).filter(function (t, i, l) { return l.indexOf(t) === i; }).sort(), d = a.daten || {}, tun = null;
  if (!tage.length) return appFehler_('EINGABE', 'Bitte mindestens einen Tag wählen.');
  if (tage.length > APP_SERIE_MAX) return appFehler_('EINGABE', 'Höchstens ' + APP_SERIE_MAX + ' Tage auf einmal.');
  if (a.art === 'mixed') {   // nur noch ältere App-Versionen (seit 0.9.112: reiheAnlegen)
    var o = SpreadsheetApp.openById(APP.OBMANN_ID), g = { o: o, vorlagen: appMixedVorlagen_(o), sperren: appSperrenZeilen_(o), jk: appJkDaten_(o) };
    tun = function (x) { return appMixedSpeichern_(b, x, g); };
  } else if (a.art === 'sondertag') tun = function (x) { return appSondertag_(b, x); };
  else if (a.art === 'veranstaltung') tun = function (x) { x.art = 'veranstaltung'; return appNewsSpeichern_(b, x); };
  if (!tun) return appFehler_('EINGABE', 'Diese Termine lassen sich nicht wiederholen.');
  var eintraege = tage.map(function (tag) {
    var x = {}, r;
    Object.keys(d).forEach(function (k) { if (k !== 'id') x[k] = d[k]; });
    x.datum = tag;
    try { r = tun(x); } catch (f) { console.error('Serie ' + a.art + ' ' + tag + ': ' + (f && f.message || f)); r = { ok: false, text: 'Das hat nicht geklappt.' }; }
    return { datum: tag, ok: !!r.ok, id: r.id || '', text: r.ok ? '' : r.text };
  });
  appCacheNachSchreiben_(b);
  var n = eintraege.filter(function (e) { return e.ok; }).length;
  return { ok: true, eintraege: eintraege, text: n + (n === 1 ? ' Termin' : ' Termine') + ' eingetragen.' };
}

// ── 0.9.112 (Basti 27.12.): Serie über „+ Termin“ = neue Zeile im Tab Trainings ──
// Die Tage stehen sofort als reguläre Termine (Quelle „Regel“) im Tab Termine, danach führt sie TermineErzeugen jede Nacht weiter. In den Ferien und an
// Feiertagen entfallen sie wie jedes reguläre Training. Der Tab Trainings kennt keinen Zeitraum, darum stehen Beginn, Ende und wer die Serie
// angelegt hat in der Skripteigenschaft TRAINING_REIHEN: { 'training|wochentag|beginn': { ab, bis, von } }.
var APP_REIHE_FARBE = '#546E7A';   // Standardfarbe neuer Blöcke, im Sheet jederzeit änderbar
var APP_WOCHENTAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

function appReihen_() {
  var r = appJsonProp_('TRAINING_REIHEN'), alt = appJsonProp_('TRAINING_NEU_AB');   // bis 0.9.111: { 'training|tag|beginn|ende|halle|kader': ab }
  Object.keys(alt).forEach(function (k) { var kurz = k.split('|').slice(0, 3).join('|'); if (!r[kurz]) r[kurz] = { ab: alt[k] }; });
  return r;
}

/**
 * a: training, kader, beginn, ende, halle, haupt, personen (weitere Trainer:innen bzw. alle mit Schlüssel), von, bis, wochentage [0–6].
 * Trainer:innen stellen damit nur eine Anfrage (0.9.113). fuer = Name der anfragenden Person, wenn der Obmann bestätigt.
 */
function appReiheAnlegen_(b, a, fuer) {
  if (!appMixedDarf_(b)) return appFehler_('ROLLE', 'Trainings legen nur Trainer:innen und der Obmann an.');
  var ab = appIsoDatum_(a.von), bis = appIsoDatum_(a.bis), halle = String(a.halle || '').toUpperCase(), beginn = appZeitText_(a.beginn), ende = appZeitText_(a.ende);
  var tage = (Array.isArray(a.wochentage) ? a.wochentage : []).map(Number).filter(function (t, i, l) { return t >= 0 && t <= 6 && l.indexOf(t) === i; }).sort(function (x, y) { return (x + 6) % 7 - (y + 6) % 7; });
  if (!ab || !bis || bis < ab) return appFehler_('EINGABE', 'Bitte wählen, von wann bis wann wiederholt wird.');
  if (ab < appHeute_()) return appFehler_('EINGABE', 'Der erste Tag ist schon vorbei.');
  if (bis > appTeameventBis_()) return appFehler_('EINGABE', 'Trainings gehen bis ' + appDeText_(appTeameventBis_()) + '.');
  if (!tage.length) return appFehler_('EINGABE', 'Bitte mindestens einen Wochentag wählen.');
  var gueltig = /^([01]?\d|2[0-3]):[0-5]\d$/, von = gueltig.test(a.beginn) ? appMinuten_(beginn) : null, bisMin = gueltig.test(a.ende) ? appMinuten_(ende) : null;
  if (von == null || bisMin == null) return appFehler_('EINGABE', 'Bitte Beginn und Ende angeben (z. B. 20:00).');
  if (von < APP_FERIEN_VON) return appFehler_('EINGABE', 'Trainings gehen nur zwischen 8 und 24 Uhr.');
  if (bisMin <= von) return appFehler_('EINGABE', bisMin === 0 ? 'Eine Serie muss vor Mitternacht enden, z. B. 23:45.' : 'Das Ende muss nach dem Beginn liegen.');
  if (APP_HALLEN.indexOf(halle) < 0) return appFehler_('EINGABE', 'Bitte eine Halle wählen.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), tm = o.getSheetByName('Termine'), ts = o.getSheetByName('Trainings');
  if (!tm || !ts) return appFehler_('EINGABE', 'Tab „Termine“ oder „Trainings“ fehlt.');
  var vorlagen = appMixedVorlagen_(o), wunsch = (Array.isArray(a.kader) ? a.kader : []).map(String);
  var vorlage = appMixedKombi_(vorlagen, a.training, wunsch);
  if (!vorlage) return appFehler_('EINGABE', 'Bitte Training und Kader aus der Liste wählen.');
  var kader = vorlage.kader.join(', '), wahl = Array.isArray(a.personen) ? a.personen : [];
  var liste = appMixedTrainer_(vorlagen), personen = liste.filter(function (n) { return wahl.some(function (x) { return appNorm_(x) === appNorm_(n); }); });
  var haupt = liste.filter(function (n) { return appNorm_(n) === appNorm_(a.haupt); })[0];
  if (vorlage.frei && personen.length) haupt = vorlage.weitere && personen.indexOf(vorlage.haupt) >= 0 ? vorlage.haupt : personen[0];   // mit Schlüssel, alle gleichberechtigt
  if (!haupt || (vorlage.weitere && !personen.length)) return appFehler_('EINGABE', 'Bitte die Trainer:innen aus der Liste wählen.');
  var dazu = personen.filter(function (n) { return n !== haupt; }), felder = vorlage.frei ? ['2.Trainer:in', '1.Ersatztrainer', 'Assistent 1', 'Assistent 2'] : ['2.Trainer:in', 'Assistent 1', 'Assistent 2'];
  if (dazu.length > felder.length) return appFehler_('EINGABE', 'In einer Serie haben höchstens ' + (felder.length + 1) + ' Trainer:innen Platz.');
  var sperren = appSperrenZeilen_(o), jk = appJkDaten_(o), ferien = appFerienListe_(o), name = vorlage.training.replace(/[^A-Za-z0-9ÄÖÜäöüß]+/g, ''), wer = [haupt].concat(dazu);
  var zeilen = [], nicht = [], lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var t = appTrainingsKopf_(ts.getDataRange().getDisplayValues());
    if (!t || ['Tag', 'Training', 'Kader', 'Beginn', 'Ende', 'Ort'].some(function (n) { return t.spalte(n) < 0; })) return appFehler_('EINGABE', 'Im Tab „Trainings“ fehlt eine Spalte.');
    var vergeben = {}, satz = '';
    t.zeilen.forEach(function (z, i) {
      var g = t.wert(z);
      if (g('Tag')) vergeben[appTrainingsSchluessel_(g('Training'), g('Tag'), g('Beginn'))] = true;
      if (satz === '' && t.spalte('Stundensatz') >= 0 && appNorm_(g('Training')) === appNorm_(vorlage.training)) satz = ts.getRange(t.kz + 2 + i, t.spalte('Stundensatz') + 1).getValue();
    });
    var doppelt = tage.filter(function (w) { return vergeben[appTrainingsSchluessel_(vorlage.training, APP_WOCHENTAGE[w], beginn)]; })[0];
    if (doppelt !== undefined) return appFehler_('BELEGT', vorlage.training + ' steht am ' + APP_WOCHENTAGE[doppelt] + ' um ' + beginn + ' schon im Tab „Trainings“.');
    var letzte = tm.getLastRow(), ids = {}, nachTag = {}, einsaetze = appEinsaetze_(o);
    (letzte < APP.R0 ? [] : tm.getRange(APP.R0, 1, letzte - APP.R0 + 1, 17).getValues()).forEach(function (z) {
      ids[String(z[0]).trim()] = true;
      if (z[1] instanceof Date && z[1] >= ab && z[1] <= bis && String(z[11] || 'geplant') === 'geplant') (nachTag[appIso_(z[1])] = nachTag[appIso_(z[1])] || []).push(z);
    });
    var frei = {};
    for (var d = new Date(ab.getTime()); d <= bis; d.setDate(d.getDate() + 1)) {
      if (tage.indexOf(d.getDay()) < 0) continue;
      var iso = appIso_(d), id = iso + '_' + name + '_' + beginn.replace(':', ''), datum = new Date(d.getTime()), grund = '', fest = false;
      var f = ferien.filter(function (x) { return iso >= x.von && iso <= x.bis; })[0], zu = appHalleGesperrt_(sperren, jk, iso, halle, von, bisMin);
      if (f) grund = 'Ferien: ' + f.name; else if (appFeiertag_(iso)) grund = 'Feiertag: ' + appFeiertag_(iso); else if (zu) grund = 'Sperre ' + halle + ': ' + zu;
      else {
        var text = ids[id] ? 'Dieser Termin ist schon eingetragen.' : '';
        (nachTag[iso] || []).some(function (z) {
          if (text || !(appMinuten_(z[3]) < bisMin && von < appMinuten_(z[4]))) return !!text;
          var was = z[5] + ' (' + appZeitText_(z[3]) + '–' + appZeitText_(z[4]) + ')', dort = appMixedBelegt_(z, einsaetze, wer);
          if (String(z[8]).trim().toUpperCase() === halle) text = 'In dieser Halle ist schon ' + was + '.';
          else if (dort.length && (!vorlage.frei || dort.length === wer.length)) text = dort.join(', ') + ' ist schon bei ' + was + ' eingeteilt.';
          else if (appListe_(z[6]).some(function (k) { return wunsch.indexOf(k) >= 0; })) text = 'Dieser Kader hat schon ' + was + '.';
          return !!text;
        });
        if (text) { grund = 'Nicht in der Serie: ' + text; fest = true; nicht.push({ datum: iso, text: text }); }
      }
      if (!grund) frei[d.getDay()] = true;
      if (ids[id]) continue;
      zeilen.push([id, datum, APP_WOCHENTAGE[datum.getDay()].slice(0, 2), beginn, ende, vorlage.training, kader, APP_HALLEN_NAME[halle] || halle, halle, haupt, dazu.join(', '),
        grund ? 'entfällt' : 'geplant', grund, '', 'Regel', fest ? b.name : '', fest ? new Date() : '']);   // „geändert von“ nur, wo TermineErzeugen den Tag sonst wieder planen würde
    }
    var leer = tage.filter(function (w) { return !frei[w]; })[0];
    if (leer !== undefined) return appFehler_('BELEGT', 'Am ' + APP_WOCHENTAGE[leer] + ' ist in diesem Zeitraum kein Tag frei.' + (nicht.length ? ' ' + nicht[0].text : ''));
    if (!appHatRolle_(b, 'obmann')) {
      var anz = zeilen.filter(function (z) { return z[11] === 'geplant'; }).length, r = appAnfrageSchreiben_(o, b, 'reihe', { training: vorlage.training, kader: kader.split(', '), beginn: beginn, ende: ende, halle: halle, haupt: haupt, personen: vorlage.frei ? wer.filter(function (n) { return personen.indexOf(n) >= 0; }) : dazu,
        von: String(a.von), bis: String(a.bis), wochentage: tage, tage: zeilen.filter(function (z) { return z[11] === 'geplant'; }).map(function (z) { return appIso_(z[1]); }), anzahl: anz, bezahlt: !!vorlage.bezahlt });
      if (r.ok) r.nicht = nicht;
      return r;
    }
    // 1) Zeitraum merken, 2) Zeile(n) im Tab Trainings nach dem letzten Training desselben oder eines früheren Wochentags, 3) Termine
    var reihen = appReihen_();
    tage.forEach(function (w) { reihen[appTrainingsSchluessel_(vorlage.training, APP_WOCHENTAGE[w], beginn)] = { ab: String(a.von), bis: String(a.bis), von: fuer || b.name }; });
    appJsonPropSetzen_('TRAINING_REIHEN', reihen);
    tage.forEach(function (w) { appReiheZeile_(ts, w, { 'Stundensatz': satz === '' ? 0 : satz, 'Training': vorlage.training, 'Kader': kader, 'Haupttrainer:in': haupt, 'Beginn': beginn, 'Ende': ende,
      'Ort': APP_HALLEN_NAME[halle] || halle, 'Farbe': APP_REIHE_FARBE }, felder, dazu); });
    var r0 = Math.max(letzte + 1, APP.R0), fehlt = r0 + zeilen.length - 1 - tm.getMaxRows();
    if (fehlt > 0) tm.insertRowsAfter(tm.getMaxRows(), fehlt + 20);
    tm.getRange(r0, 2, zeilen.length, 1).setNumberFormat('dd.MM.yyyy');
    tm.getRange(r0, 4, zeilen.length, 2).setNumberFormat('@');
    tm.getRange(r0, 17, zeilen.length, 1).setNumberFormat('dd.MM.yyyy HH:mm');
    tm.getRange(r0, 1, zeilen.length, 17).setValues(zeilen);
  } finally { lock.releaseLock(); }
  var geplant = zeilen.filter(function (z) { return z[11] === 'geplant'; }), hinweise = vorlage.bezahlt ? appReiheStunden_(o, wer, geplant, true) : [];
  appCacheNachSchreiben_(b);
  return { ok: true, anzahl: geplant.length, erster: geplant.length ? appIso_(geplant[0][1]) : '', ersteId: geplant.length ? geplant[0][0] : '', nicht: nicht, hinweise: hinweise,
    text: geplant.length + (geplant.length === 1 ? ' Termin' : ' Termine') + ' eingetragen, neue Zeile im Tab „Trainings“.' };
}

/** Neue Zeile im Tab Trainings (Wochentag w = 0–6), werte nach Spaltenname. */
function appReiheZeile_(ts, w, werte, felder, dazu) {
  var t = appTrainingsKopf_(ts.getDataRange().getDisplayValues()), rang = function (x) { return (['so', 'mo', 'di', 'mi', 'do', 'fr', 'sa'].indexOf(String(x).trim().slice(0, 2).toLowerCase()) + 6) % 7; }, nach = 0;
  t.zeilen.forEach(function (z, i) { var tag = t.wert(z)('Tag'); if (tag && rang(tag) <= (w + 6) % 7) nach = i + 1; });
  var zeile = t.kz + 2 + nach;   // 1-basiert
  if (nach) ts.insertRowAfter(zeile - 1); else ts.insertRowBefore(zeile);   // übernimmt Format und Auswahllisten der Nachbarzeile
  werte.Tag = APP_WOCHENTAGE[w];
  felder.forEach(function (n, i) { if (dazu[i]) werte[n] = dazu[i]; });
  Object.keys(werte).forEach(function (n) { var c = t.spalte(n); if (c >= 0) ts.getRange(zeile, c + 1).setValue(werte[n]); });
  var f = t.spalte('Farbe');
  if (f >= 0) try { ts.getRange(zeile, f + 1).setBackground(werte.Farbe).setFontColor('#FFFFFF'); } catch (x) { console.log('Farbe: ' + x); }
}

/** Zeiten einer Serie in die Gruppenblätter der Trainer:innen schreiben (ein) oder wieder herausnehmen. zeilen = Termin-Zeilen. → Hinweise */
function appReiheStunden_(o, wer, zeilen, ein) {
  var td = appTrainerDateien_(o), hinweise = [];
  if (!zeilen.length) return hinweise;
  var beginn = appZeitText_(zeilen[0][3]), ende = appZeitText_(zeilen[0][4]), namen = [String(zeilen[0][5]).trim()].concat(appListe_(zeilen[0][6]));
  wer.forEach(function (person) {
    var datei = td.dateien[appNorm_(person)];
    if (!datei) { if (ein) hinweise.push(person + ' hat keine Trainerdatei – Stunden nicht eingetragen.'); return; }
    try {
      var ss = SpreadsheetApp.openById(datei), gruppen = appGruppen_(ss), gruppe = namen.filter(function (n) { return gruppen.indexOf(n) >= 0; })[0];
      if (!gruppe) { if (ein) hinweise.push('In der Trainerdatei von ' + person + ' gibt es kein Gruppenblatt für „' + namen[0] + '“ – Stunden bitte dort eintragen.'); return; }
      var gb = ss.getSheetByName(gruppe), gesperrt = appGesperrteMonate_(ss), nr = {}, zeiten = gb.getRange(APP_GR_R0, 2, 366, 2).getDisplayValues(), schon = [], zu = 0;
      gb.getRange(APP_GR_R0, 1, 366, 1).getValues().forEach(function (x, i) { if (x[0] instanceof Date) nr[appIso_(x[0])] = i; });
      zeilen.forEach(function (z) {
        var i = nr[appIso_(z[1])];
        if (i === undefined) return;
        if (gesperrt.indexOf(z[1].getFullYear() + '-' + (z[1].getMonth() + 1)) >= 0) { zu++; return; }
        var da = appZeitText_(zeiten[i][0]), daBis = appZeitText_(zeiten[i][1]), gleich = da === beginn && daBis === ende, zelle = gb.getRange(APP_GR_R0 + i, 2, 1, 2);
        if (!ein) { if (gleich) zelle.clearContent(); return; }
        if (!da && !daBis) zelle.setValues([[appZeitAnteil_(beginn), appZeitAnteil_(ende)]]);
        else if (!gleich) schon.push(appTagText_(z[1]).slice(0, 6));
      });
      if (schon.length) hinweise.push('Bei ' + person + ' stehen in „' + gruppe + '“ an ' + schon.length + (schon.length === 1 ? ' Tag' : ' Tagen') + ' schon andere Zeiten (' + schon.slice(0, 3).join(', ') + (schon.length > 3 ? ' …' : '') + '), diese Stunden bitte dort ergänzen.');
      if (zu) hinweise.push('PRAE von ' + person + ' ist teils schon übermittelt, dort nichts geändert.');
    } catch (x) { console.error('Serie Stunden ' + person + ': ' + (x && x.message || x)); hinweise.push('Trainerdatei von ' + person + ' nicht erreichbar – Stunden bitte dort prüfen.'); }
  });
  return hinweise;
}

/** Eine über die App angelegte Serie wieder entfernen (a.id = einer ihrer Termine): Zeile im Tab Trainings, alle Termine ab heute, Stunden. Vergangenes bleibt. */
function appReiheLoeschen_(b, a) {
  if (!appMixedDarf_(b)) return appFehler_('ROLLE', 'Trainings löschen nur Trainer:innen und der Obmann.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), tm = o.getSheetByName('Termine'), lock = LockService.getScriptLock(), weg = [], wer = [], n = 0, hinweise = [];
  lock.waitLock(30000);
  try {
    var r = appTerminZeile_(tm, a.id);
    if (!r) return appFehler_('EINGABE', 'Training nicht gefunden. Bitte neu laden.');
    var key = appTrainingsSchluessel_(r.werte[5], r.werte[2], appZeitText_(r.werte[3])), reihen = appReihen_(), rh = reihen[key], heute = appHeute_();
    if (String(r.werte[14]).trim() !== 'Regel' || !rh || !rh.von) return appFehler_('EINGABE', 'Das ist keine über die App angelegte Serie.');
    if (!appHatRolle_(b, 'obmann') && appNorm_(rh.von) !== appNorm_(b.name)) return appFehler_('ROLLE', 'Die Serie löscht nur, wer sie angelegt hat, oder der Obmann.');
    var einsaetze = appEinsaetze_(o), meine = tm.getRange(APP.R0, 1, tm.getLastRow() - APP.R0 + 1, 17).getValues().map(function (w, i) { return { w: w, zeile: APP.R0 + i }; })
      .filter(function (x) { return String(x.w[14]).trim() === 'Regel' && x.w[1] instanceof Date && appTrainingsSchluessel_(x.w[5], x.w[2], appZeitText_(x.w[3])) === key; });
    weg = meine.filter(function (x) { return x.w[1] >= heute; });
    var fest = weg.filter(function (x) { var e = einsaetze[String(x.w[0]).trim()]; return e && e.gefuehrtVon; })[0];
    if (fest) return appFehler_('STATUS', 'Am ' + appTagText_(fest.w[1]) + ' ist eine Vertretung eingetragen. Bitte zuerst dort entfernen.');
    var td = appTrainerDateien_(o), tz = appTrainingsZeile_(o, r.werte), leer = [];
    wer = [String(r.werte[9]).trim()].concat(appListe_(r.werte[10]));
    weg.forEach(function (x) {
      var e = einsaetze[String(x.w[0]).trim()];
      if (String(x.w[11]) === 'abgesagt') appPlanSofort_(o, x.w, e, 'an');
      if (e) { appStundenZurueck_(td, e.stunden, e.stunden.map(function (s) { return s.name; }), x.w[1], hinweise); leer.push(e.zeile); }
    });
    if (tz) tz.blatt.deleteRow(tz.zeile);
    meine.forEach(function (x) { if (x.w[1] < heute && !String(x.w[15]).trim()) tm.getRange(x.zeile, 16, 1, 2).setValues([[b.name, new Date()]]); });   // sonst nimmt TermineErzeugen auch Vergangenes heraus
    weg.slice().reverse().forEach(function (x) { tm.deleteRow(x.zeile); });
    leer.sort(function (x, y) { return y - x; }).forEach(function (z) { o.getSheetByName(APP_TAB_EINSATZ).deleteRow(z); });
    delete reihen[key];
    appJsonPropSetzen_('TRAINING_REIHEN', reihen);
    if (Object.keys(appJsonProp_('TRAINING_NEU_AB')).length) appJsonPropSetzen_('TRAINING_NEU_AB', {});   // steht jetzt vollständig in TRAINING_REIHEN
    n = weg.filter(function (x) { return String(x.w[11] || 'geplant') === 'geplant'; }).length;
  } finally { lock.releaseLock(); }
  if (!appSpielerTraining_({ training: weg.length ? weg[0].w[5] : '', kader: weg.length ? weg[0].w[6] : '' })) hinweise = hinweise.concat(appReiheStunden_(o, wer, weg.map(function (x) { return x.w; }), false));
  appCacheNachSchreiben_(b);
  return { ok: true, text: 'Serie gelöscht: ' + n + (n === 1 ? ' kommender Termin' : ' kommende Termine') + ' und die Zeile im Tab „Trainings“.' + (hinweise.length ? ' ' + hinweise.join(' ') : '') };
}

// ── 0.9.113 (Basti 27.12.): Der Obmann prüft und bestätigt bezahlte Termine und alle Serien ──
// Legt eine Trainerin oder ein Trainer so einen Termin an (oder ändert ihn), prüft die App wie bisher Halle, Ferien und Personen, schreibt aber nur eine
// Zeile in den Tab App-Terminanfragen. Erst mit der Bestätigung entstehen Termin, Stunden und bei Serien die Zeile im Tab Trainings; dabei wird
// alles noch einmal geprüft, weil inzwischen etwas dazugekommen sein kann. Einzelne Termine ohne Bezahlung (Mixed, Hobby Kraiwiesen) gelten sofort.
var APP_TAB_ANFRAGE = 'App-Terminanfragen';
var APP_KOPF_ANFRAGE = ['Anfrage-ID', 'Art', 'Erster Tag', 'Training', 'Kader', 'Zeit', 'Halle', 'Trainer:innen', 'Angefragt von', 'Zugang', 'Angefragt am', 'Status', 'Entschieden von', 'Entschieden am', 'Grund', 'Daten'];
var APP_ANFRAGE_ART = { neu: 'Einzelner Termin', aendern: 'Änderung', reihe: 'Serie', spieltag: 'Spieltag' };
var APP_ANFRAGE_TAGE = 7;   // so lange sieht die anfragende Person eine Ablehnung

/** Alle Anfragen: [{ id, art, wer, mail, am, status, entschieden, grund, d (Daten), werte }]. */
function appAnfragen_(o) {
  return appTabWerte_('ta', function () { return appZeilenWerte_(o, APP_TAB_ANFRAGE, APP_KOPF_ANFRAGE.length); }).map(function (z) {
    var d = null;
    try { d = JSON.parse(String(z[15] || '')); } catch (x) { d = null; }
    return { id: String(z[0]).trim(), art: d && d.art, wer: String(z[8]).trim(), mail: String(z[9]).trim(), am: z[10], status: String(z[11]).trim(), entschieden: z[13], grund: String(z[14] || '').trim(), d: d, werte: z };
  }).filter(function (x) { return x.id && x.d; });
}
/** Noch zu entscheiden? Ist der (letzte) Tag vorbei, erledigt sich die Anfrage von selbst. */
function appAnfrageOffen_(x) { return x.status === 'offen' && (x.d.bis || x.d.datum) >= appIso_(appHeute_()); }
function appAnfrageZeile_(o, werte) {
  appIdZeileSchreiben_(o, APP_TAB_ANFRAGE, 'Termine und Serien von Trainer:innen, die der Obmann in der App bestätigt', APP_KOPF_ANFRAGE, [110, 120, 95, 160, 160, 110, 110, 220, 160, 190, 130, 110, 160, 130, 220, 260], werte);
}
/** „Di, 13.04. 17:00–18:30, MS Eugendorf“ bzw. „Di ab 02.02. bis 09.03. …“ */
function appAnfrageText_(d) {
  var tage = d.wochentage ? d.wochentage.map(function (w) { return APP_WOCHENTAGE[w].slice(0, 2); }).join(' und ') + ' von ' + appDeText_(appDatum_(d.von)).slice(0, 6) + ' bis ' + appDeText_(appDatum_(d.bis)) : appTagKurz_(appDatum_(d.datum)) + (d.zukunft ? ' und alle künftigen' : '');
  if (d.art === 'spieltag') return tage + (d.beginn ? ' ' + d.beginn : '') + ', ' + d.ort;
  return tage + ', ' + d.beginn + '–' + d.ende + ', ' + (APP_HALLEN_NAME[d.halle] || d.halle);
}

/** Anfrage eintragen (läuft unter der Sperre des Aufrufers, der alles geprüft hat). melden = Nachricht an den Obmann, siehe appAnfrageMelden_. */
function appAnfrageSchreiben_(o, b, art, d) {
  var kern = function (x) { return JSON.stringify([x.id || '', x.training, x.beginn, x.datum || '', x.wochentage || '', x.wochentage ? '' : x.kader]); };
  var offen = appAnfragen_(o).filter(appAnfrageOffen_), selbe = d.id ? offen.filter(function (x) { return x.d.id === d.id && x.mail === b.email; })[0] : null;   // dieselbe Änderung nochmals: ersetzt die alte Anfrage
  if (!selbe && offen.some(function (x) { return d.id ? x.d.id === d.id : kern(x.d) === kern(d); })) return appFehler_('BELEGT', 'Für diesen Termin wartet schon eine Anfrage auf die Bestätigung vom Obmann.');
  d.art = art;
  var id = selbe ? selbe.id : 'TA' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase(), wer = [d.haupt].concat(d.personen).filter(function (n, i, l) { return n && l.indexOf(n) === i; });
  appAnfrageZeile_(o, [id, APP_ANFRAGE_ART[art], appDatum_(d.von || d.datum), d.training, d.kader.join(', '), d.beginn + (d.ende ? '–' + d.ende : ''), d.ort || APP_HALLEN_NAME[d.halle] || d.halle, wer.join(', '), b.name, b.email, new Date(), 'offen', '', '', '', JSON.stringify(d)]);
  return { ok: true, anfrage: id, text: 'Anfrage an den Obmann geschickt. Der Termin steht grau im Kalender, bis er ihn freigibt.',
    melden: { titel: (art === 'reihe' ? 'Serie' : art === 'aendern' ? 'Terminänderung' : art === 'spieltag' ? 'Spieltag' : 'Termin') + ' bestätigen: ' + (art === 'spieltag' ? d.kader.join(', ') + ', ' : '') + d.training, text: b.name + ' fragt an: ' + appAnfrageText_(d) + '. Bitte prüfen.', url: './#termine', tag: 'terminanfrage-' + id, kader: d.kader } };
}
/** Nach dem Speichern: Ist es eine Anfrage geworden, den Obmann benachrichtigen (außerhalb der Sperre). */
function appAnfrageMelden_(b, r) {
  if (!r || !r.melden) return r;
  var n = r.melden;
  delete r.melden;
  appCacheNachSchreiben_(b);
  appPushAn_(appObmannFuer_(n.kader), n);
  return r;
}

/** Für den Reiter Termine: der Obmann sieht alle offenen, alle anderen ihre eigenen Anfragen samt Ablehnungen der letzten Tage. */
function appAnfragenListe_(o, b, obmann) {
  var ab = new Date(appHeute_().getTime() - APP_ANFRAGE_TAGE * 86400000);
  return appAnfragen_(o).filter(function (x) {
    if (appAnfrageOffen_(x)) return obmann || x.mail === b.email;
    return !obmann && x.mail === b.email && x.status === 'abgelehnt' && x.entschieden instanceof Date && x.entschieden >= ab;
  }).map(function (x) {
    var d = x.d;
    return { id: x.id, art: x.art, training: d.training, kader: d.kader.join(', '), datum: d.datum || d.von, bis: d.bis || '', wochentage: d.wochentage || null, anzahl: d.anzahl || 0, beginn: d.beginn, ende: d.ende, ort: d.ort || APP_HALLEN_NAME[d.halle] || d.halle, treffpunkt: d.treffpunkt || '', hinweis: d.hinweis || '',
      trainer: String(x.werte[7]), bezahlt: !!d.bezahlt, bisher: d.bisher || '', zukunft: d.zukunft || undefined, wer: x.wer, status: x.status, grund: x.grund };
  }).sort(function (x, y) { return (x.datum + x.beginn).localeCompare(y.datum + y.beginn); });
}

/**
 * Angefragte Termine stehen schon im Kalender (Basti 27.12.), ausgegraut mit Siegel: status 'angefragt', ohne Zu-/Absage und Aktionen. Zu sehen beim Obmann, bei der
 * anfragenden Person, den eingetragenen Trainer:innen und den Kadern. Im Tab Termine und im Kalender-Abo stehen sie erst nach der Freigabe.
 */
function appAnfrageTermine_(o, b, bis, modus) {
  var out = [], heute = appIso_(appHeute_()), ende = appIso_(bis), ich = appNorm_(b.name);
  appAnfragen_(o).filter(appAnfrageOffen_).forEach(function (x) {
    var d = x.d, spiel = d.art === 'spieltag', ort = d.ort || APP_HALLEN_NAME[d.halle] || d.halle, wer = [d.haupt].concat(d.personen || []).filter(function (n, i, l) { return n && l.indexOf(n) === i; });
    var spielt = d.kader.some(function (k) { return b.spielt.indexOf(k) >= 0; });
    var meins = modus === 'spieler' ? spielt : x.mail === b.email || wer.some(function (n) { return appNorm_(n) === ich; }) || d.kader.some(function (k) { return b.kader.indexOf(k) >= 0; });
    if (modus !== 'obmann' && !meins) return;
    if (d.bisher && d.bisher === appAnfrageText_(d)) return;   // nur Kader oder Trainer:innen geändert: Der Termin steht schon dort
    (d.tage || [d.datum]).forEach(function (iso) {
      if (iso < heute || iso > ende) return;
      out.push({ id: 'ANF|' + x.id + '|' + iso, anfrage: x.id, datum: iso, tag: APP_WOCHENTAGE[appDatum_(iso).getDay()].slice(0, 2), beginn: d.beginn, ende: spiel ? d.beginn : d.ende, training: d.training, kader: d.kader.join(', '), ort: ort, halle: d.halle,
        haupt: d.haupt, leitung: d.haupt, gefuehrtVon: '', zweit: '', assistenz: [], trainer: wer.map(function (n, i) { return { funktion: i ? 'Trainer:in' : 'Haupttrainer:in', name: n }; }),
        typ: spiel ? 'turnier' : undefined, treffpunkt: d.treffpunkt || '', gegner: d.gegner || '', status: 'angefragt', grund: '', hinweis: '', grundAnzeige: 'kader', meineFunktion: '', meins: meins, vergangen: false });
    });
  });
  return out;
}

/** a: id, was ('ja' | 'nein' – Obmann, 'zurueck' – wer angefragt hat), grund (bei 'nein', freiwillig). */
function appAnfrageBearbeiten_(b, a) {
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), was = String(a.was || ''), grund = String(a.grund || '').replace(/\s+/g, ' ').trim().slice(0, 200), x = null;
  if (['ja', 'nein', 'zurueck'].indexOf(was) < 0) return appFehler_('EINGABE', 'Unbekannte Aktion.');
  if (was !== 'zurueck' && (!appHatRolle_(b, 'obmann') || b.nurLesen)) return appFehler_('ROLLE', 'Termine bestätigt nur der Obmann.');
  var holen = function () { return appAnfragen_(o).filter(function (y) { return y.id === String(a.id || ''); })[0]; };
  var pruefen = function () {
    if (!x || (was === 'zurueck' && x.mail !== b.email)) return appFehler_('EINGABE', 'Anfrage nicht gefunden. Bitte neu laden.');
    return appAnfrageOffen_(x) ? null : appFehler_('STATUS', x.status === 'offen' ? 'Dieser Termin ist schon vorbei.' : 'Diese Anfrage ist schon ' + x.status + '.');
  };
  var setzen = function (status) { var w = x.werte.slice(); w[11] = status; w[12] = b.name; w[13] = new Date(); w[14] = grund; appAnfrageZeile_(o, w); };
  var r = null, fehler, lock = LockService.getScriptLock();
  if (was === 'ja') {   // Das Eintragen sperrt selbst. Tippen zwei gleichzeitig, scheitert der zweite an „schon belegt“
    x = holen(); fehler = pruefen();
    if (fehler) return fehler;
    var d = JSON.parse(JSON.stringify(x.d)), heute = appIso_(appHeute_());
    if (d.von && d.von < heute) d.von = heute;   // Serie, deren erster Tag inzwischen vorbei ist
    if (d.zukunft) { var nr = d.tage.findIndex(function (t) { return t >= heute; }); d.id = d.ids[nr]; }   // erster Tag inzwischen vorbei: ab dem nächsten
    r = d.regel ? appTerminBearbeiten_(b, { id: d.id, ort: d.ort, beginn: d.beginn, ende: d.ende, zukunft: !!d.zukunft, sicher: true }, x.wer) : x.art === 'spieltag' ? appSpieltagSpeichern_(b, d, x.wer) : x.art === 'reihe' ? appReiheAnlegen_(b, d, x.wer) : appMixedSpeichern_(b, d, null, x.wer);
    if (!r.ok) return r;
  }
  lock.waitLock(20000);
  try {
    if (was !== 'ja') { x = holen(); fehler = pruefen(); if (fehler) return fehler; }
    setzen(was === 'ja' ? 'bestätigt' : was === 'nein' ? 'abgelehnt' : 'zurückgezogen');
  } finally { lock.releaseLock(); }
  if (r && r.termin) r.id = x.d.kader.length > 1 ? '' : r.termin;   // Spieltag: ein Termin je Kader, der Link passt nur bei einem
  appCacheNachSchreiben_(b);
  if (was === 'zurueck') return { ok: true, text: 'Anfrage zurückgezogen.' };
  if (was === 'ja') {   // Basti 27.12.: Erst mit der Freigabe erfährt es der betroffene Kader
    var an = appBetroffene_(o).termin(['', '', x.d.regel ? APP_WOCHENTAGE[appDatum_(x.d.datum).getDay()].slice(0, 2) : '', x.d.regel && !x.d.zukunft ? x.d.beginnAlt : x.d.beginn, '', x.d.training, x.d.kader.join(', '), '', '', x.d.haupt, (x.d.personen || []).join(', '), '', '', '', x.d.regel ? 'Regel' : APP_ZUSATZ_QUELLE]), neu = r.id || r.ersteId;
    appPushAn_(an.trainer.concat(an.spieler).filter(function (e) { return e !== b.email && e !== x.mail; }), { titel: (x.art === 'spieltag' ? (x.d.id ? 'Spieltag geändert: ' : 'Neuer Spieltag: ') : x.art === 'aendern' ? 'Termin geändert: ' : x.art === 'reihe' ? 'Neues Training: ' : 'Neuer Termin: ') + x.d.training,
      text: appAnfrageText_(x.d) + (x.d.treffpunkt ? ', Treffpunkt ' + x.d.treffpunkt : '') + (x.d.bisher ? ' (bisher ' + x.d.bisher + ')' : '') + '. Mehr dazu in der App unter Termine.', url: neu ? './#termine/' + encodeURIComponent(neu) : './#termine', tag: 'termin-neu-' + x.id });
  }
  if (x.mail !== b.email) appPushAn_([x.mail], { titel: (was === 'ja' ? 'Bestätigt: ' : 'Nicht bestätigt: ') + x.d.training, text: appAnfrageText_(x.d) + (was === 'ja' ? '. Der Termin ist eingetragen.' : grund ? '. Grund: ' + grund : '. Bitte melde dich beim Obmann.'),
    url: was === 'ja' && (r.id || r.ersteId) ? './#termine/' + encodeURIComponent(r.id || r.ersteId) : './#termine', tag: 'terminanfrage-' + x.id });
  return was === 'nein' ? { ok: true, text: 'Abgelehnt. ' + x.wer + ' wird benachrichtigt.' }
    : { ok: true, text: 'Bestätigt. ' + r.text, id: r.id || r.ersteId || '', anzahl: r.anzahl || 1, nicht: r.nicht || [], hinweise: r.hinweise || [], erster: r.erster || x.d.datum };
}

/**
 * a: id (leer = neu), training, kader (Liste, mindestens einer der Vorlage), datum, beginn, ende, halle, haupt.
 * Bei bezahlten Kadern stellen Trainer:innen damit nur eine Anfrage (0.9.113). fuer = Name der anfragenden Person, wenn der Obmann bestätigt.
 */
function appMixedSpeichern_(b, a, g, fuer) {   // g = schon gelesene Daten einer Serie
  if (!appMixedDarf_(b)) return appFehler_('ROLLE', 'Trainings legen nur Trainer:innen und der Obmann an.');
  var datum = appIsoDatum_(a.datum), iso = String(a.datum || ''), halle = String(a.halle || '').toUpperCase(), heute = appHeute_();
  if (!datum) return appFehler_('EINGABE', 'Bitte einen Tag wählen.');
  if (datum < heute) return appFehler_('EINGABE', 'Dieser Tag ist schon vorbei.');
  if (datum > appTeameventBis_()) return appFehler_('EINGABE', 'Trainings gehen bis ' + appDeText_(appTeameventBis_()) + '.');
  var gueltig = /^([01]?\d|2[0-4]):[0-5]\d$/, von = gueltig.test(a.beginn) ? appMinuten_(a.beginn) : null, bis = gueltig.test(a.ende) ? appMinuten_(a.ende) : null;
  if (bis === 0) bis = APP_FERIEN_BIS;
  if (von == null || bis == null) return appFehler_('EINGABE', 'Bitte Beginn und Ende angeben (z. B. 20:00).');
  if (von < APP_FERIEN_VON || bis > APP_FERIEN_BIS) return appFehler_('EINGABE', 'Trainings gehen nur zwischen 8 und 24 Uhr.');
  if (bis <= von) return appFehler_('EINGABE', 'Das Ende muss nach dem Beginn liegen.');
  if (APP_HALLEN.indexOf(halle) < 0) return appFehler_('EINGABE', 'Bitte eine Halle wählen.');
  var text = function (m) { return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + m % 60).slice(-2); }, beginn = text(von), ende = text(bis);
  var o = g ? g.o : SpreadsheetApp.openById(APP.OBMANN_ID), tm = o.getSheetByName('Termine');
  if (!tm) return appFehler_('EINGABE', 'Tab „Termine“ fehlt.');
  var wunsch = (Array.isArray(a.kader) ? a.kader : []).map(String);
  var vorlagen = g ? g.vorlagen : appMixedVorlagen_(o), vorlage = appMixedKombi_(vorlagen, a.training, wunsch);
  if (!vorlage) return appFehler_('EINGABE', 'Bitte Training und Kader aus der Liste wählen.');
  if (appFeiertag_(iso) && (g || !appFeiertagOffen_(vorlage.kader))) return appFehler_('EINGABE', appFeiertag_(iso) + ' ist ein Feiertag – hier geht ' + (g ? 'keine Serie.' : 'ein Training nur für Erwachsenengruppen.'));   // g = Serie
  // 0.9.112 (Basti 27.12.): In den Ferien trägt der Obmann Ferientrainings ein, nur Mixed und Hobby Kraiwiesen legen dort selbst Termine an
  // 0.9.128: an Feiertagen auch U20 und LLD (geprüft in der Zeile darüber)
  var ferien = vorlage.frei || appFeiertag_(iso) ? null : appFerienListe_(o).filter(function (f) { return iso >= f.von && iso <= f.bis; })[0];
  if (ferien) return appFehler_('EINGABE', 'An diesem Tag sind Ferien (' + ferien.name + '). Dafür trägt der Obmann Ferientrainings ein.');
  var kader = vorlage.kader.join(', ');
  var haupt = appMixedTrainer_(vorlagen).filter(function (n) { return appNorm_(n) === appNorm_(a.haupt); })[0];
  // 0.9.111 (Basti 27.12.): personen = Trainer:innen mit Schlüssel, alle gleichberechtigt; die erste steht in der Spalte „Haupttrainer:in“, die übrigen in „Weitere“
  var hobby = !!vorlage.weitere, liste = appMixedTrainer_(vorlagen), personen = null, dazu = null, td = null;   // dazu (0.9.112): weitere Trainer:innen neben der Haupttrainer:in
  if (!vorlage.frei) {
    dazu = liste.filter(function (n) { return appNorm_(n) !== appNorm_(haupt) && (Array.isArray(a.personen) ? a.personen : []).some(function (x) { return appNorm_(x) === appNorm_(n); }); });
    if (dazu.length > APP_ASSISTENZ_MAX + 1) return appFehler_('EINGABE', 'Höchstens ' + (APP_ASSISTENZ_MAX + 1) + ' weitere Trainer:innen.');
    td = appTrainerDateien_(o);
  } else if (Array.isArray(a.personen) && (a.personen.length || hobby)) {
    personen = liste.filter(function (n) { return a.personen.some(function (x) { return appNorm_(x) === appNorm_(n); }); });
    if (!personen.length || personen.length !== a.personen.length) return appFehler_('EINGABE', 'Bitte die Trainer:innen aus der Liste wählen.');
    if (hobby && personen.indexOf(vorlage.haupt) > 0) personen = [vorlage.haupt].concat(personen.filter(function (n) { return n !== vorlage.haupt; }));
    haupt = personen[0];
  }
  if (!haupt) return appFehler_('EINGABE', 'Bitte die Haupttrainerin oder den Haupttrainer aus der Liste wählen.');
  var zu = appHalleGesperrt_(g ? g.sperren : appSperrenZeilen_(o), g ? g.jk : appJkDaten_(o), iso, halle, von, bis);
  if (zu) return appFehler_('EINGABE', (APP_HALLEN_NAME[halle] || halle) + ' ist an diesem Tag ' + zu + '. Bitte andere Halle oder Zeit wählen.');
  var hinweis = '', id = '', lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var letzte = tm.getLastRow(), alle = letzte < APP.R0 ? [] : tm.getRange(APP.R0, 1, letzte - APP.R0 + 1, 17).getValues(), altId = String(a.id || '').trim(), idx = -1, einsaetze = appEinsaetze_(o);
    if (altId) {
      alle.some(function (z, i) { if (String(z[0]).trim() !== altId) return false; idx = i; return true; });
      if (idx < 0) return appFehler_('EINGABE', 'Training nicht gefunden. Bitte neu laden.');
      var fehler = appMixedAenderbar_(alle[idx], einsaetze[altId], b, personen);
      if (fehler) return fehler;
    }
    var weitere = personen ? personen.slice(1).join(', ') : hobby ? [vorlage.haupt].concat(vorlage.weitere).filter(function (n) { return n && appNorm_(n) !== appNorm_(haupt); }).join(', ') : '';
    var von0 = idx >= 0 && /·\s*(.+)$/.exec(String(alle[idx][14] || '')), ersteller = idx < 0 ? fuer || b.name : von0 ? von0[1] : String(alle[idx][15] || '').trim() || b.name;
    var ids = {}, belegt = '', wer = personen || [haupt].concat(dazu || []), beschaeftigt = {};
    alle.forEach(function (z, j) {
      if (j === idx || !String(z[0]).trim()) return;
      ids[String(z[0]).trim()] = true;
      if (belegt || !(z[1] instanceof Date) || appIso_(z[1]) !== iso || String(z[11] || 'geplant') !== 'geplant') return;
      if (!(appMinuten_(z[3]) < bis && von < appMinuten_(z[4]))) return;
      var was = z[5] + ' (' + appZeitText_(z[3]) + '–' + appZeitText_(z[4]) + ')';
      if (String(z[8]).trim().toUpperCase() === halle) belegt = 'In dieser Halle ist zu dieser Zeit schon ' + was + '.';
      else {
        appMixedBelegt_(z, einsaetze, wer).forEach(function (n) { beschaeftigt[n] = was; });
        if (dazu ? Object.keys(beschaeftigt).length : wer.every(function (n) { return beschaeftigt[n]; })) belegt = appMixedBelegtText_(wer, beschaeftigt);   // mit Schlüssel reicht eine freie Person
      }
      if (belegt) return;
      if (appListe_(z[6]).some(function (k) { return wunsch.indexOf(k) >= 0; })) belegt = 'Dieser Kader hat zu dieser Zeit schon ' + was + '.';
    });
    if (belegt) return appFehler_('BELEGT', belegt);
    if (vorlage.bezahlt && !appHatRolle_(b, 'obmann')) {
      if (g) return appFehler_('STATUS', 'Bezahlte Termine bestätigt der Obmann. Bitte die App schließen und neu öffnen.');
      return appAnfrageSchreiben_(o, b, altId ? 'aendern' : 'neu', { id: altId, training: vorlage.training, kader: kader.split(', '), datum: iso, beginn: beginn, ende: ende, halle: halle, haupt: haupt, personen: dazu, bezahlt: true,
        bisher: idx >= 0 ? appTagKurz_(alle[idx][1]) + ', ' + appZeitText_(alle[idx][3]) + '–' + appZeitText_(alle[idx][4]) + ', ' + alle[idx][7] : '' });
    }
    var basis = iso + '_' + vorlage.training.replace(/[^A-Za-z0-9ÄÖÜäöüß]+/g, '') + '_' + beginn.replace(':', '');   // wie TermineErzeugen
    id = basis;
    for (var n = 2; ids[id]; n++) id = basis + '_' + n;
    var zeile = idx >= 0 ? APP.R0 + idx : Math.max(letzte + 1, APP.R0);
    if (zeile > tm.getMaxRows()) tm.insertRowsAfter(tm.getMaxRows(), 20);
    tm.getRange(zeile, 2).setNumberFormat('dd.MM.yyyy');
    tm.getRange(zeile, 4, 1, 2).setNumberFormat('@');
    tm.getRange(zeile, 17).setNumberFormat('dd.MM.yyyy HH:mm');
    var werte = [id, datum, ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][datum.getDay()], beginn, ende, vorlage.training, kader, APP_HALLEN_NAME[halle] || halle, halle, haupt, weitere,
      'geplant', '', idx >= 0 ? alle[idx][13] : '', (!vorlage.frei ? APP_ZUSATZ_QUELLE : hobby ? APP_HOBBY_QUELLE : personen ? APP_KEY_QUELLE : APP_MIXED_QUELLE) + ' · ' + ersteller, b.name, new Date()], hinweise = [];
    var zusatzAlt = idx >= 0 && APP_ZUSATZ_RE.test(String(alle[idx][14] || ''));
    if (zusatzAlt) {
      if (String(alle[idx][11]) === 'abgesagt') appPlanSofort_(o, alle[idx], einsaetze[altId], 'an');
      if (einsaetze[altId]) appStundenZurueck_(td || appTrainerDateien_(o), einsaetze[altId].stunden, einsaetze[altId].stunden.map(function (s) { return s.name; }), alle[idx][1], hinweise);
    }
    tm.getRange(zeile, 1, 1, 17).setValues([werte]);
    if (idx >= 0 && id !== altId) {
      var um = {}; um[altId] = id;
      appTerminIdsUmstellen_(o, um);
      var antworten = (appZusagenLesen_(o)[id] || []).length;
      if (antworten) hinweis = ' ' + antworten + (antworten === 1 ? ' Zu-/Absage stammt' : ' Zu-/Absagen stammen') + ' noch vom alten Termin – bitte die Gruppe informieren.';
    }
    if (dazu) {
      var stunden = [];
      if (vorlage.bezahlt) [haupt].concat(dazu).forEach(function (n) {
        var st = appStundenFuer_(td, n, werte, datum, beginn, ende);
        if (st.text) hinweise.push(st.text);
        if (st.eintrag) stunden.push(st.eintrag);
      });
      if (dazu.length || stunden.length || einsaetze[altId]) appEinsatzSchreiben_(o, id, werte, { gefuehrtVon: '', zweit: dazu[0] || '', assistenz: dazu.slice(1), stunden: stunden }, b.name);
    }
    if (hinweise.length) hinweis += ' ' + hinweise.join(' ');
    var leer = idx >= 0 && (personen || (zusatzAlt && !dazu)) && einsaetze[altId] ? [einsaetze[altId].zeile] : [];   // Vertretung, die jetzt selbst mit Schlüssel eingetragen ist
    if (idx >= 0 && a.alle === true && !dazu) hinweis += appMixedAlle_(b, tm, alle, idx, einsaetze, personen, haupt, weitere, leer);
    leer.sort(function (x, y) { return y - x; }).forEach(function (x) { o.getSheetByName(APP_TAB_EINSATZ).deleteRow(x); });
  } finally {
    lock.releaseLock();
  }
  if (!g) appCacheNachSchreiben_(b);
  return { ok: true, id: id, text: (a.id ? 'Training geändert.' : 'Training eingetragen.') + hinweis };
}

/** Welche der Personen (wer) leiten oder begleiten das Training der Zeile z bzw. haben dort den Schlüssel? */
function appMixedBelegt_(z, einsaetze, wer) {
  var da = appFerienPersonen_(z[9], einsaetze[String(z[0]).trim()]).concat(APP_KEY_RE.test(String(z[14] || '')) ? appListe_(z[10]) : []).map(appNorm_);
  return wer.filter(function (n) { return da.indexOf(appNorm_(n)) >= 0; });
}
function appMixedBelegtText_(wer, beschaeftigt) {
  return wer.map(function (n) { return n + ' ist zu dieser Zeit schon bei ' + beschaeftigt[n] + ' eingeteilt.'; }).join(' ');
}

/**
 * 0.9.111 (Basti 27.12.): die Trainer:innen eines geänderten Termins auch bei allen anderen kommenden Terminen derselben Reihe eintragen (gleiches Training,
 * gleicher Wochentag, gleiche Zeit, Halle und Kader wie VOR der Änderung). Tag, Zeit und Ort bleiben dort. alle = Zeilen vor der Änderung, leer sammelt
 * überflüssige Einsatz-Zeilen. → Text für die Meldung
 */
function appMixedAlle_(b, tm, alle, idx, einsaetze, personen, haupt, weitere, leer) {
  var art = function (z) { return [z[5], z[6], String(z[8]).trim().toUpperCase(), appZeitText_(z[3]), appZeitText_(z[4]), z[1] instanceof Date ? z[1].getDay() : ''].join('|'); };
  var muster = art(alle[idx]), heute = appHeute_(), wer = personen || [haupt], n = 0, nicht = [];
  alle.forEach(function (z, i) {
    var id = String(z[0]).trim();
    if (i === idx || !id || !(z[1] instanceof Date) || z[1] < heute || !APP_MIXED_RE.test(String(z[14] || '')) || art(z) !== muster) return;
    var fehler = appMixedAenderbar_(z, einsaetze[id], b, personen), beschaeftigt = {};
    alle.forEach(function (y, j) {
      if (j === i || !(y[1] instanceof Date) || y[1].getTime() !== z[1].getTime() || String(y[11] || 'geplant') !== 'geplant' || !(appMinuten_(y[3]) < appMinuten_(z[4]) && appMinuten_(z[3]) < appMinuten_(y[4]))) return;
      appMixedBelegt_(y, einsaetze, wer).forEach(function (p) { beschaeftigt[p] = y[5]; });
    });
    var text = fehler ? fehler.text : wer.every(function (p) { return beschaeftigt[p]; }) ? appMixedBelegtText_(wer, beschaeftigt) : '';
    if (text) { nicht.push(appDeText_(z[1]) + ' (' + text + ')'); return; }
    var von = /·\s*(.+)$/.exec(String(z[14] || ''));
    tm.getRange(APP.R0 + i, 10, 1, 2).setValues([[haupt, weitere]]);
    tm.getRange(APP.R0 + i, 15, 1, 3).setValues([[(/^Hobby/i.test(String(z[14])) ? APP_HOBBY_QUELLE : personen ? APP_KEY_QUELLE : APP_MIXED_QUELLE) + ' · ' + (von ? von[1] : String(z[15] || '').trim() || b.name), b.name, new Date()]]);
    if (personen && einsaetze[id]) leer.push(einsaetze[id].zeile);
    n++;
  });
  return ' Trainer:innen auch bei ' + n + (n === 1 ? ' weiteren Termin' : ' weiteren Terminen') + ' übernommen.' + (nicht.length ? ' Nicht geändert: ' + nicht.join(', ') + '.' : '');
}

/**
 * Darf diese Person das in der App angelegte Training ändern/löschen? → Fehlerantwort oder null.
 * personen (0.9.111) = neue Trainer:innen mit Schlüssel: Ist nur eine von ihnen als Vertretung o. Ä. eingetragen, steht das der Änderung nicht im Weg.
 */
function appMixedAenderbar_(w, einsatz, b, personen) {
  if (!appTerminAusApp_(w[14])) return appFehler_('EINGABE', 'Das reguläre Training lässt sich hier nicht ändern.');
  var mitKey = appSpielerTraining_({ training: w[5], kader: w[6], halle: w[8], quelle: w[14] }) && appListe_(w[10]).some(function (n) { return appNorm_(n) === appNorm_(b.name); });
  if (!appHatRolle_(b, 'obmann') && appNorm_(w[9]) !== appNorm_(b.name) && !mitKey && !appMixedMeins_(b, { training: w[5], kader: w[6], quelle: w[14], geaendertVon: w[15] }))
    return appFehler_('ROLLE', 'Das ändert nur, wer es angelegt hat, die Haupttrainerin bzw. der Haupttrainer oder der Obmann.');
  if (!(w[1] instanceof Date) || w[1] < appHeute_()) return appFehler_('STATUS', 'Vergangene Trainings bleiben, wie sie sind.');
  var egal = personen && einsatz && !(einsatz.stunden || []).length && [einsatz.gefuehrtVon, einsatz.zweit === APP_ZWEIT_OHNE ? '' : einsatz.zweit].concat(einsatz.assistenz || []).filter(String)
    .every(function (n) { return personen.some(function (p) { return appNorm_(p) === appNorm_(n); }); });
  if (APP_ZUSATZ_RE.test(String(w[14] || ''))) return einsatz && einsatz.gefuehrtVon ? appFehler_('STATUS', 'Es ist schon eine Vertretung eingetragen. Bitte zuerst im Termin entfernen.') : null;   // 2. Trainer:in und Assistenz stehen im Formular
  if (!egal && appFerienFest_(einsatz, w[9])) return appFehler_('STATUS', 'Es ist schon eine Vertretung, ein 2. Trainer oder eine Assistenz eingetragen. Bitte zuerst im Termin entfernen.');
  return null;
}

function appMixedLoeschen_(b, a) {
  if (!appMixedDarf_(b)) return appFehler_('ROLLE', 'Trainings löschen nur Trainer:innen und der Obmann.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), tm = o.getSheetByName('Termine'), lock = LockService.getScriptLock(), hinweise = [];
  lock.waitLock(30000);
  try {
    var r = appTerminZeile_(tm, a.id);
    if (!r) return appFehler_('EINGABE', 'Training nicht gefunden. Bitte neu laden.');
    var e = appEinsaetze_(o)[String(r.werte[0]).trim()], fehler = appMixedAenderbar_(r.werte, e, b);
    if (fehler) return fehler;
    if (APP_ZUSATZ_RE.test(String(r.werte[14] || ''))) {
      if (String(r.werte[11]) === 'abgesagt') appPlanSofort_(o, r.werte, e, 'an');
      if (e) appStundenZurueck_(appTrainerDateien_(o), e.stunden, e.stunden.map(function (s) { return s.name; }), r.werte[1], hinweise);
    }
    if (e) o.getSheetByName(APP_TAB_EINSATZ).deleteRow(e.zeile);
    tm.deleteRow(r.zeile);
  } finally {
    lock.releaseLock();
  }
  appCacheNachSchreiben_(b);
  return { ok: true, text: 'Training gelöscht.' + (hinweise.length ? ' ' + hinweise.join(' ') : '') };
}

/** Termin-IDs in den App-Tabs umstellen (Zusagen, Einsätze, Chat, Fahrgemeinschaften). */
function appTerminIdsUmstellen_(o, neu) {
  [[APP_TAB_ZUSAGEN, 1], [APP_TAB_EINSATZ, 1], [APP_TAB_CHAT, 1], [APP_TAB_FAHRT, 2], [APP_TAB_VERTRETUNG, 1], [APP_TAB_SPERRINFO, 1]].forEach(function (t) {
    var s = o.getSheetByName(t[0]);
    if (!s || s.getLastRow() < APP.R0) return;
    var r = s.getRange(APP.R0, t[1], s.getLastRow() - APP.R0 + 1, 1), v = r.getValues(), n = 0;
    v.forEach(function (x) { var k = String(x[0]).trim(); if (neu[k]) { x[0] = neu[k]; n++; } });
    if (n) r.setValues(v);
  });
}


// ───────────── 0.9.20: Trikots (Basti 17.12.) ─────────────
// Obmann legt Trikot-Gruppen an (ein Trikot für mehrere Kader, z. B. Kleinfeld = U13, U14, U16 T2; Minivolleys eigenes),
// mit Nummernbereich (Standard 1–39, Ersatz 40–59 ohne Namensaufdruck; 2LLD/3LLD z. B. 1–99 ohne Ersatz) und optionalen Größen.
// Je Gruppe 2–4 freigegebene Varianten (Bilder). Mitglieder wählen im Profil Nummer (je Gruppe nur einmal), Größe (wenn
// vorgegeben) und stimmen für eine Variante; die Mehrheit entscheidet. Ersatznummern vergeben nur Obmann/Trainer:in.
// Sponsorenlogos lädt der Obmann hoch und markiert Pflicht-Sponsoren. Freigeschaltete Trainer:innen laden eigene Designs
// für ihre Gruppe hoch (Antrag, muss alle Pflicht-Sponsoren enthalten), der Obmann gibt frei oder lehnt mit Grund ab.
// Einstellungen: Skripteigenschaft TRIKOT (JSON). Bilder: Vereins-Drive „App Trikots“ (privat, nur über die API).
// Wahl je Mitglied und Gruppe: Tab „App-Trikots“ der Obmann-Datei.

var APP_TAB_TRIKOT = 'App-Trikots';
var APP_KOPF_TRIKOT = ['Mitglieds-ID', 'Name', 'Gruppe', 'Nummer', 'Ersatz', 'Stimme (Variante)', 'Größe', 'Geändert am', 'Geändert von', 'Trikot bezahlt'];
// 0.9.32 (Basti 18.12.): Nummern bisheriger Mitglieder = vorhandenes Trikot, gilt als bezahlt („Bestand“).
// Wer ab dem Stichtag eintritt (Skripteigenschaft EINTRITT, gesetzt beim Anlegen über die App), braucht ein neues Trikot.
var APP_TRIKOT_STICHTAG = '2027-01-01';
function appTrikotNeuesMitglied_(id) { var e = appEintritte_()[String(id || '')]; return !!e && String(e) >= APP_TRIKOT_STICHTAG; }
/** Bezahlt-Status einer Trikot-Zeile: 'bestand' | 'ja' | '' (offen). */
function appTrikotBezahlt_(id, w) {
  var v = String((w && w.bezahlt) || '').trim();
  if (/^ja$/i.test(v)) return 'ja';
  if (/^bestand$/i.test(v)) return 'bestand';
  if (/^(offen|angefragt|abgelehnt)$/i.test(v)) return '';   // offen gestellt oder (0.9.74) vom Obmann noch nicht bzw. nicht bestätigt
  return appTrikotNeuesMitglied_(id) ? '' : (w && w.nummer ? 'bestand' : '');
}
/** 0.9.74 (Basti 23.12.): Trikot ist gemeldet, der Obmann muss es noch bestätigen. */
function appTrikotWartet_(w) { return !!w && /^angefragt$/i.test(String(w.bezahlt || '').trim()); }
var APP_TRIKOT_OHNE = '–';   // Gruppe in App-Trikots für gemeldete Trikots von Mitgliedern, deren Kader keine Trikot-Gruppe hat
var APP_TRIKOT_ORDNER = 'App Trikots', APP_TRIKOT_BILD_MAX = 700000, APP_TRIKOT_MAX_VAR = 4;
var APP_TRIKOT_START = { gruppen: [
  { id: 'G1', name: 'Minivolleys', kader: ['Minivolleys'], von: 1, bis: 39, ersatzVon: 40, ersatzBis: 59, groessen: [], design: [] },
  { id: 'G2', name: 'Kleinfeld', kader: ['U13', 'U14', 'U16 T2'], von: 1, bis: 39, ersatzVon: 40, ersatzBis: 59, groessen: [], design: [] }],
  varianten: [], sponsoren: [], nr: 2 };
// 0.9.26 (Basti 18.12.): weitere Trikot-Gruppen nach den Trainings im Obmann-Tab „Trainings“ – werden einmalig ergänzt,
// sofern es noch keine Gruppe mit diesem Namen gibt und keiner der Kader schon in einer Gruppe steckt.
var APP_TRIKOT_ERGAENZT = 'erg-0.9.26';
var APP_TRIKOT_NEU = [
  { name: 'Leistungskader', kader: ['U14 LK', 'U16 LK', '3LLD LK'], von: 1, bis: 39, ersatzVon: 40, ersatzBis: 59 },
  { name: 'U18', kader: ['U16 T1', 'U18 T2'], von: 1, bis: 39, ersatzVon: 40, ersatzBis: 59 },
  { name: '2LLD', kader: ['U18 T1', 'U20', '2LLD'], von: 1, bis: 99, ersatzVon: 0, ersatzBis: 0 },
  { name: '3LLD', kader: ['3LLD'], von: 1, bis: 99, ersatzVon: 0, ersatzBis: 0 }];

var APP_TRIKOT_MIXED = ['1LL Mixed', '2LL Mixed'];   // 0.9.117 (Basti 27.12.): jedes Mixed-Team hat ein eigenes Trikot

function appTrikotEinst_() {
  var raw = PropertiesService.getScriptProperties().getProperty('TRIKOT'), e = null;
  try { e = raw ? JSON.parse(raw) : null; } catch (x) { e = null; }
  e = e || JSON.parse(JSON.stringify(APP_TRIKOT_START));
  ['gruppen', 'varianten', 'sponsoren'].forEach(function (k) { if (!Array.isArray(e[k])) e[k] = []; });
  e.nr = Number(e.nr) || 0;
  e.gruppen.forEach(function (g) { g.kader = appKaderNeu_(g.kader || []); });   // 0.9.117: 3DLL → 3LLD, 0.9.138: U18 LK → 3LLD LK
  if (!Array.isArray(e.ausblenden)) {
    e.ausblenden = APP_TRIKOT_AUSBLENDEN.slice();
    try { appTrikotSpeichernEinst_(e); } catch (x) { /* beim nächsten Speichern */ }
  }
  if (e.ergaenzt !== APP_TRIKOT_ERGAENZT) {
    var drin = {};
    e.gruppen.forEach(function (g) { drin[appNorm_(g.name)] = true; (g.kader || []).forEach(function (k) { drin['k|' + appNorm_(k)] = true; }); });
    APP_TRIKOT_NEU.forEach(function (n) {
      if (drin[appNorm_(n.name)] || n.kader.some(function (k) { return drin['k|' + appNorm_(k)]; })) return;
      e.gruppen.push({ id: appTrikotNeueId_(e, 'G'), name: n.name, kader: n.kader.slice(), von: n.von, bis: n.bis, ersatzVon: n.ersatzVon, ersatzBis: n.ersatzBis, groessen: [], design: [] });
    });
    e.ergaenzt = APP_TRIKOT_ERGAENZT;
    try { appTrikotSpeichernEinst_(e); } catch (x) { /* beim nächsten Speichern */ }
  }
  // 0.9.117: 1LL Mixed und 2LL Mixed bekommen je eine Trikot-Gruppe (einmalig; Kader, die schon in einer Gruppe stecken, bleiben dort)
  if (!e.ergMixed) {
    var frei = APP_TRIKOT_MIXED.filter(function (k) { return !appTrikotGruppenVon_(e, [k]).length; });
    frei.forEach(function (k) { e.gruppen.push({ id: appTrikotNeueId_(e, 'G'), name: k, kader: [k], von: 1, bis: 99, ersatzVon: 0, ersatzBis: 0, groessen: [], design: [] }); });
    e.ausblenden = e.ausblenden.filter(function (x) { return !frei.some(function (k) { return appNorm_(k) === appNorm_(x); }); });
    e.ergMixed = true;
    try { appTrikotSpeichernEinst_(e); } catch (x) { /* beim nächsten Speichern */ }
  }
  return e;
}
// 0.9.28 (Basti 18.12.): „Ohne Trikot-Gruppe“ zeigt nur echte Kader (Spalte Kader der Termine, keine Trainingsnamen).
// Kader ohne eigenes Trikot blendet der Obmann aus (e.ausblenden); einmalig vorbelegt mit Bastis Streichungen.
var APP_TRIKOT_AUSBLENDEN = ['1LL Mixed', '2LL Mixed', 'U12'];
function appTrikotKaderAlle_(o, e) {
  var k = {}, weg = {};
  (e.ausblenden || []).forEach(function (x) { weg[appNorm_(x)] = true; });
  appTabZeilen_(o, 'Termine', 7).forEach(function (z) {
    var liste = appListe_(z[6]);
    if (!liste.length && z[5]) liste = [String(z[5])];   // nur wenn kein Kader eingetragen ist
    liste.forEach(function (x) { x = String(x).trim(); if (x && !weg[appNorm_(x)]) k[x] = true; });
  });
  return Object.keys(k).sort(function (x, y) { return x.localeCompare(y, 'de', { numeric: true }); });
}

/** Obmann: Kader in „Ohne Trikot-Gruppe“ aus- oder wieder einblenden. */
function appTrikotAusblenden_(b, a) {
  if (!appTrikotObmann_(b, a)) return appFehler_('ROLLE', 'Nur der Obmann verwaltet Trikot-Gruppen.');
  var kader = String(a.kader || '').trim();
  if (!kader) return appFehler_('EINGABE', 'Kein Kader angegeben.');
  var e = appTrikotEinst_(), n = appNorm_(kader);
  e.ausblenden = e.ausblenden.filter(function (x) { return appNorm_(x) !== n; });
  if (a.aus !== false) e.ausblenden.push(kader);
  appTrikotSpeichernEinst_(e);
  return { ok: true, text: a.aus !== false ? '„' + kader + '“ ausgeblendet.' : '„' + kader + '“ wieder eingeblendet.' };
}

function appTrikotSpeichernEinst_(e) { PropertiesService.getScriptProperties().setProperty('TRIKOT', JSON.stringify(e)); }
function appTrikotNeueId_(e, p) { e.nr += 1; return p + e.nr; }

function appTrikotTab_(o) {
  var s = o.getSheetByName(APP_TAB_TRIKOT);
  if (!s) return appBlatt_(o, APP_TAB_TRIKOT, 'Trikotnummer, Größe und Stimme für die Trikot-Variante je Mitglied und Trikot-Gruppe (aus der App)',
    APP_KOPF_TRIKOT, [95, 200, 130, 70, 70, 160, 80, 130, 160, 110]);
  // 0.9.32: Spalte „Trikot bezahlt“ an bestehende Tabs anhängen (Layout der Spalte davor)
  var n = APP_KOPF_TRIKOT.length;
  if (s.getMaxColumns() < n) {
    s.insertColumnsAfter(s.getMaxColumns(), n - s.getMaxColumns());
    try { s.getRange(1, n - 1, Math.max(s.getMaxRows(), 2), 1).copyTo(s.getRange(1, n, Math.max(s.getMaxRows(), 2), 1), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false); s.setColumnWidth(n, 110); } catch (x) { console.error('Trikot-Layout: ' + x); }
  }
  if (String(s.getRange(2, n).getValue()) !== APP_KOPF_TRIKOT[n - 1]) s.getRange(2, n).setValue(APP_KOPF_TRIKOT[n - 1]);
  return s;
}

function appTrikotWahlen_(o) {
  var s = o.getSheetByName(APP_TAB_TRIKOT), out = [];
  if (!s || s.getLastRow() < APP.R0) return out;
  s.getRange(APP.R0, 1, s.getLastRow() - APP.R0 + 1, Math.min(APP_KOPF_TRIKOT.length, s.getMaxColumns())).getValues().forEach(function (z, i) {
    var id = String(z[0] || '').trim(), g = String(z[2] || '').trim();
    if (!id || !g) return;
    out.push({ id: id, name: String(z[1] || ''), gruppe: g, nummer: Number(z[3]) || 0, ersatz: z[4] === true || /^ja$/i.test(String(z[4])),
      stimme: String(z[5] || '').trim(), groesse: String(z[6] || '').trim(), bezahlt: String(z[9] || '').trim(), zeile: APP.R0 + i });
  });
  return out;
}

/** Zeile für Mitglied+Gruppe schreiben (felder: nummer, ersatz, stimme, groesse – nur gesetzte werden geändert). */
function appTrikotZeileSetzen_(o, m, gruppe, felder, von) {
  var s = appTrikotTab_(o), alt = appTrikotWahlen_(o).filter(function (w) { return w.id === m.id && w.gruppe === gruppe.id; })[0];
  var w = alt || { nummer: 0, ersatz: false, stimme: '', groesse: '', bezahlt: '' };
  Object.keys(felder).forEach(function (k) { w[k] = felder[k]; });
  var zeile = [m.id, m.nachname + ' ' + m.vorname, gruppe.id, w.nummer || '', !!w.ersatz, w.stimme || '', w.groesse || '', new Date(), von, w.bezahlt || ''];
  if (alt) s.getRange(alt.zeile, 1, 1, zeile.length).setValues([zeile]);
  else s.appendRow(zeile);
}

function appTrikotGruppenVon_(e, kader) {
  return e.gruppen.filter(function (g) { return g.kader.some(function (k) { return kader.some(function (x) { return appNorm_(x) === appNorm_(k); }); }); });
}

/**
 * 0.9.117 (Basti 27.12.): Wer in mehreren Teams mit eigenem Trikot spielt (Damen 1LLD, 2LLD, 3LLD und Mixed 1LL, 2LL), bekommt
 * eines je Team. → die Trikot-Gruppen dazu (Damen zuerst), bei nur einem Trikot [].
 */
var APP_DAMEN_RE = /^[123]\s*(ll\s*d|d\s*ll)/i;
function appTrikotMehrere_(e, kader) {
  var damen = appTrikotGruppenVon_(e, kader.filter(function (k) { return APP_DAMEN_RE.test(k); }));
  var mixed = appTrikotGruppenVon_(e, kader.filter(function (k) { return /mixed/i.test(k); })).filter(function (g) { return damen.indexOf(g) < 0; });
  var alle = damen.concat(mixed);
  return alle.length > 1 ? alle : [];
}

/** Belegte Nummern einer Gruppe (ohne die eigene Karte). */
function appTrikotBelegt_(wahlen, gid, ohneId) {
  var b = {};
  wahlen.forEach(function (w) { if (w.gruppe === gid && w.nummer && w.id !== ohneId) b[w.nummer] = w.id; });
  return b;
}

function appTrikotStimmen_(wahlen, gid) {
  var st = {};
  wahlen.forEach(function (w) { if (w.gruppe === gid && w.stimme) st[w.stimme] = (st[w.stimme] || 0) + 1; });
  return st;
}

function appTrikotVarianteOut_(v, mitAntrag) {
  var x = { id: v.id, gruppe: v.gruppe, name: v.name, bild: v.bild, status: v.status, vonName: v.vonName || '', am: v.am || '' };
  if (mitAntrag) { x.grund = v.grund || ''; x.sponsorenOk = !!v.sponsorenOk; }
  return x;
}

/** Ansicht Obmann/Trainer:in: Gruppen, Varianten, Sponsoren, Mitglieder je Gruppe; Ansicht Mitglied: eigene Karten. */
function appTrikot2_(b, a) {
  if (appIstNurGast_(b)) return appFehler_('ROLLE', 'Für Gäste nicht möglich.');
  var o = appDatei_(), e = appTrikotEinst_(), wahlen = appTrikotWahlen_(o);
  var sicht = String(a.ansicht || ''), obmann = sicht === 'obmann' && appHatRolle_(b, 'obmann'), trainer = sicht === 'trainer' && appHatRolle_(b, 'trainer');
  var pflicht = e.sponsoren.filter(function (s) { return s.pflicht; });
  var r = { ok: true, sponsoren: e.sponsoren, preis: appTrikot_(o).betrag };
  if (obmann || trainer) {
    var meine = trainer ? appMeineKader_(o, b) : null;
    var gruppen = obmann ? e.gruppen : e.gruppen.filter(function (g) { return g.kader.some(function (k) { return meine[k]; }); });
    var alle = appMitgliederAlle_(o).liste.filter(function (x) { return x.status === 'Aktiv'; });
    r.darfVerwalten = obmann && !b.nurLesen;
    r.darfNummern = (obmann && !b.nurLesen) || trainer;
    r.kaderAlle = appTrikotKaderAlle_(o, e);
    if (obmann) r.kaderAusgeblendet = e.ausblenden.slice().sort(function (x, y) { return x.localeCompare(y, 'de', { numeric: true }); });
    r.gruppen = gruppen.map(function (g) {
      var ids = {}, st = appTrikotStimmen_(wahlen, g.id);
      var mitglieder = alle.filter(function (m) { return appTrikotGruppenVon_({ gruppen: [g] }, m.kader).length; }).map(function (m) {
        ids[m.id] = true;
        var w = wahlen.filter(function (x) { return x.id === m.id && x.gruppe === g.id; })[0] || {};
        return { id: m.id, name: m.nachname + ' ' + m.vorname, vorname: m.vorname, kopf: appKopfNachId_(m.id, alle), kader: m.kader, nummer: w.nummer || 0, ersatz: !!w.ersatz, groesse: w.groesse || '', stimme: w.stimme || '',
          neu: appTrikotNeuesMitglied_(m.id), bezahlt: appTrikotBezahlt_(m.id, w), antrag: appTrikotWartet_(w),
          trikots: appTrikotMehrere_(e, m.kader).map(function (x) { var t = appTrikotStand_(m.id, wahlen, x); return { id: t.id, name: t.name, nummer: t.nummer }; }) };   // 0.9.117
      }).sort(function (x, y) { return (x.nummer || 999) - (y.nummer || 999) || x.name.localeCompare(y.name); });
      var darfDesign = obmann ? false : (g.design || []).indexOf(b.email) >= 0;
      return { id: g.id, name: g.name, kader: g.kader, von: g.von, bis: g.bis, ersatzVon: g.ersatzVon, ersatzBis: g.ersatzBis, groessen: g.groessen || [], ohneNummern: !!g.ohneNummern,
        design: obmann ? (g.design || []) : [], darfDesign: darfDesign, mitglieder: mitglieder, stimmen: st,
        varianten: e.varianten.filter(function (v) { return v.gruppe === g.id && (v.status === 'frei' || obmann || v.von === b.email); })
          .map(function (v) { return appTrikotVarianteOut_(v, true); }) };
    });
    if (obmann) r.trainer = appAlleBenutzer_().filter(function (u) { return u.aktiv && u.rollen.indexOf('trainer') >= 0; })
      .map(function (u) { return { email: u.email, name: u.name }; }).sort(function (x, y) { return x.name.localeCompare(y.name); });
    r.antraege = e.varianten.filter(function (v) { return v.status === 'antrag' && (obmann || v.von === b.email); }).length;
    r.pflicht = pflicht.map(function (s) { return s.name; });
    if (obmann) r.bestaetigen = appTrikotMeldungen_(e, wahlen, alle);   // 0.9.74
    return r;
  }
  // Mitglied: je eigener Karte (auch Geschwister) die passenden Gruppen
  var mm = appMeinMitglied_(o, b), karten = [mm.m].concat(mm.weitere || []).filter(function (x) { return x && x.id; });
  r.karten = karten.map(function (m) {
    return { id: m.id, vorname: m.vorname, gruppen: appTrikotGruppenVon_(e, m.kader).map(function (g) {
      var w = wahlen.filter(function (x) { return x.id === m.id && x.gruppe === g.id; })[0] || {};
      var belegt = appTrikotBelegt_(wahlen, g.id, m.id);
      return { id: g.id, name: g.name, von: g.von, bis: g.bis, groessen: g.groessen || [], ohneNummern: !!g.ohneNummern, belegt: Object.keys(belegt).map(Number),
        nummer: w.nummer || 0, ersatz: !!w.ersatz, groesse: w.groesse || '', stimme: w.stimme || '', stimmen: appTrikotStimmen_(wahlen, g.id),
        neu: appTrikotNeuesMitglied_(m.id), bezahlt: appTrikotBezahlt_(m.id, w),
        varianten: e.varianten.filter(function (v) { return v.gruppe === g.id && v.status === 'frei'; }).map(function (v) { return appTrikotVarianteOut_(v, false); }) };
    }) };
  }).filter(function (k) { return k.gruppen.length; });
  return r;
}

/** Bild einer Variante oder eines Sponsors (nur IDs aus den Trikot-Einstellungen). */
function appTrikotBild_(b, a) {
  if (appIstNurGast_(b)) return appFehler_('ROLLE', 'Für Gäste nicht möglich.');
  var e = appTrikotEinst_(), id = String(a.id || '');
  var bekannt = e.varianten.some(function (v) { return v.bild === id; }) || e.sponsoren.some(function (s) { return s.bild === id; });
  if (!id || !bekannt) return appFehler_('EINGABE', 'Unbekanntes Bild.');
  var c = CacheService.getScriptCache(), hit = c.get('tb:' + id);
  if (hit) return { ok: true, id: id, bild: hit };
  try {
    var bl = DriveApp.getFileById(id).getBlob(), url = 'data:' + bl.getContentType() + ';base64,' + Utilities.base64Encode(bl.getBytes());
    try { c.put('tb:' + id, url, 21600); } catch (x) { }
    return { ok: true, id: id, bild: url };
  } catch (x) { return appFehler_('DATEI', 'Bild nicht gefunden.'); }
}

function appTrikotBildAblegen_(bild, name) {
  var m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+\/=]+)$/.exec(String(bild || ''));
  if (!m) return null;
  if (m[2].length > APP_TRIKOT_BILD_MAX * 4 / 3) return 'gross';
  var blob = Utilities.newBlob(Utilities.base64Decode(m[2]), 'image/' + m[1], name + '.' + (m[1] === 'jpeg' ? 'jpg' : m[1]));
  var f = appOrdner_(null, APP_TRIKOT_ORDNER).createFile(blob);
  try { CacheService.getScriptCache().put('tb:' + f.getId(), 'data:image/' + m[1] + ';base64,' + m[2], 21600); } catch (x) { }
  return f.getId();
}
function appTrikotBildWeg_(id) { if (id) { try { DriveApp.getFileById(id).setTrashed(true); } catch (x) { } } }

function appTrikotObmann_(b, a) { return appHatRolle_(b, 'obmann') && !b.nurLesen && String(a.ansicht || 'obmann') === 'obmann'; }

/** Obmann: Gruppe anlegen/ändern/löschen. */
function appTrikotGruppe_(b, a) {
  if (!appTrikotObmann_(b, a)) return appFehler_('ROLLE', 'Nur der Obmann verwaltet Trikot-Gruppen.');
  var e = appTrikotEinst_(), g = e.gruppen.filter(function (x) { return x.id === a.id; })[0];
  if (a.loeschen) {
    if (!g) return appFehler_('EINGABE', 'Gruppe nicht gefunden.');
    e.gruppen = e.gruppen.filter(function (x) { return x.id !== g.id; });
    e.varianten.filter(function (v) { return v.gruppe === g.id; }).forEach(function (v) { appTrikotBildWeg_(v.bild); });
    e.varianten = e.varianten.filter(function (v) { return v.gruppe !== g.id; });
    appTrikotSpeichernEinst_(e);
    return { ok: true, text: 'Trikot-Gruppe „' + g.name + '“ entfernt (eingetragene Nummern bleiben im Tab ' + APP_TAB_TRIKOT + ').' };
  }
  var name = String(a.name || '').replace(/[<>]/g, '').trim().slice(0, 40);
  var kader = (Array.isArray(a.kader) ? a.kader : []).map(function (k) { return String(k).trim().slice(0, 40); }).filter(String);
  var zahl = function (x, d) { var n = Math.floor(Number(x)); return isNaN(n) || x === '' || x === null || x === undefined ? d : n; };
  var ohne = a.ohneNummern === true;   // z. B. Hobby (Basti 17.12.): Trikot als Fanartikel, keine Nummern
  var von = ohne ? 0 : zahl(a.von, 1), bis = ohne ? 0 : zahl(a.bis, 39), ev = ohne ? 0 : zahl(a.ersatzVon, 0), eb = ohne ? 0 : zahl(a.ersatzBis, 0);
  if (!name || !kader.length) return appFehler_('EINGABE', 'Bitte Namen und mindestens einen Kader angeben.');
  if (!ohne && bis < 1) return appFehler_('EINGABE', 'Nummernbereich ungültig – oder „ohne Nummern“ wählen.');
  if (von < 0 || bis > 99 || von > bis) return appFehler_('EINGABE', 'Nummernbereich ungültig (0–99).');
  if ((ev || eb) && (ev > eb || ev < 0 || eb > 99 || !(eb < von || ev > bis))) return appFehler_('EINGABE', 'Ersatz-Nummern müssen außerhalb des normalen Bereichs liegen (0–99).');
  var andere = e.gruppen.filter(function (x) { return !g || x.id !== g.id; });
  var doppelt = kader.filter(function (k) { return andere.some(function (x) { return x.kader.some(function (y) { return appNorm_(y) === appNorm_(k); }); }); });
  if (doppelt.length) return appFehler_('EINGABE', 'Schon in einer anderen Trikot-Gruppe: ' + doppelt.join(', '));
  var groessen = (Array.isArray(a.groessen) ? a.groessen : String(a.groessen || '').split(/[,;]/)).map(function (x) { return String(x).replace(/[<>]/g, '').trim().slice(0, 10); }).filter(String).slice(0, 20);
  var trainerMails = appAlleBenutzer_().map(function (u) { return u.email; });
  var design = (Array.isArray(a.design) ? a.design : []).map(appEmail_).filter(function (x) { return trainerMails.indexOf(x) >= 0; });
  if (!g) { g = { id: appTrikotNeueId_(e, 'G') }; e.gruppen.push(g); }
  g.name = name; g.kader = kader; g.von = von; g.bis = bis; g.ersatzVon = ev || 0; g.ersatzBis = eb || 0; g.groessen = groessen; g.design = design; g.ohneNummern = ohne;
  appTrikotSpeichernEinst_(e);
  return { ok: true, id: g.id, text: 'Trikot-Gruppe „' + name + '“ gespeichert.' };
}

/** Variante hochladen: Obmann direkt frei; freigeschaltete Trainer:in als Antrag (Pflicht-Sponsoren bestätigen). Löschen: Obmann oder eigener Antrag. */
function appTrikotVariante_(b, a) {
  if (appIstNurGast_(b)) return appFehler_('ROLLE', 'Für Gäste nicht möglich.');
  var e = appTrikotEinst_(), obmann = appTrikotObmann_(b, a);
  if (a.loeschen) {
    var v = e.varianten.filter(function (x) { return x.id === a.id; })[0];
    if (!v) return appFehler_('EINGABE', 'Variante nicht gefunden.');
    if (!obmann && !(v.von === b.email && v.status !== 'frei')) return appFehler_('ROLLE', 'Nur der Obmann entfernt freigegebene Varianten.');
    e.varianten = e.varianten.filter(function (x) { return x.id !== v.id; });
    appTrikotBildWeg_(v.bild);
    appTrikotSpeichernEinst_(e);
    return { ok: true, text: 'Variante „' + v.name + '“ entfernt.' };
  }
  var g = e.gruppen.filter(function (x) { return x.id === a.gruppe; })[0];
  if (!g) return appFehler_('EINGABE', 'Trikot-Gruppe nicht gefunden.');
  if (!obmann) {
    if (!appHatRolle_(b, 'trainer') || (g.design || []).indexOf(b.email) < 0) return appFehler_('ROLLE', 'Eigene Designs nur nach Freischaltung durch den Obmann.');
    var pflicht = e.sponsoren.filter(function (s) { return s.pflicht; });
    if (pflicht.length && a.sponsorenOk !== true) return appFehler_('EINGABE', 'Bitte bestätigen, dass alle Pflicht-Sponsoren auf dem Design sind: ' + pflicht.map(function (s) { return s.name; }).join(', '));
  }
  var frei = e.varianten.filter(function (x) { return x.gruppe === g.id && x.status === 'frei'; }).length;
  if (obmann && frei >= APP_TRIKOT_MAX_VAR) return appFehler_('EINGABE', 'Höchstens ' + APP_TRIKOT_MAX_VAR + ' Varianten je Gruppe – bitte zuerst eine entfernen.');
  var name = String(a.name || '').replace(/[<>]/g, '').trim().slice(0, 40) || 'Variante';
  var bild = appTrikotBildAblegen_(a.bild, 'Trikot ' + g.name + ' ' + name);
  if (bild === 'gross') return appFehler_('EINGABE', 'Bild zu groß. Bitte ein kleineres wählen.');
  if (!bild) return appFehler_('EINGABE', 'Bild nicht lesbar. Bitte JPG oder PNG wählen.');
  var v2 = { id: appTrikotNeueId_(e, 'V'), gruppe: g.id, name: name, bild: bild, status: obmann ? 'frei' : 'antrag', von: b.email, vonName: b.name,
    am: appIso_(appHeute_()), sponsorenOk: obmann ? true : a.sponsorenOk === true, grund: '' };
  e.varianten.push(v2);
  appTrikotSpeichernEinst_(e);
  if (!obmann) appPushAn_(appObmannFuer_(g.kader), { titel: 'Trikot-Antrag: ' + g.name, text: b.name + ' hat das Design „' + name + '“ zur Freigabe eingereicht.', link: '#trikot' });
  return { ok: true, id: v2.id, text: obmann ? 'Variante „' + name + '“ freigegeben.' : 'Design „' + name + '“ als Antrag an den Obmann geschickt.' };
}

/** Obmann: Antrag freigeben oder ablehnen (Grund Pflicht). */
function appTrikotEntscheiden_(b, a) {
  if (!appTrikotObmann_(b, a)) return appFehler_('ROLLE', 'Nur der Obmann gibt Trikot-Designs frei.');
  var e = appTrikotEinst_(), v = e.varianten.filter(function (x) { return x.id === a.id; })[0];
  if (!v || v.status !== 'antrag') return appFehler_('EINGABE', 'Kein offener Antrag.');
  var ja = a.entscheidung === 'frei', grund = String(a.grund || '').replace(/[<>]/g, '').trim().slice(0, 300);
  if (!ja && !grund) return appFehler_('EINGABE', 'Bitte einen Grund für die Ablehnung angeben.');
  if (ja && e.varianten.filter(function (x) { return x.gruppe === v.gruppe && x.status === 'frei'; }).length >= APP_TRIKOT_MAX_VAR)
    return appFehler_('EINGABE', 'Diese Gruppe hat schon ' + APP_TRIKOT_MAX_VAR + ' Varianten – bitte zuerst eine entfernen.');
  v.status = ja ? 'frei' : 'abgelehnt'; v.grund = grund;
  appTrikotSpeichernEinst_(e);
  appPushAn_([v.von], { titel: ja ? 'Trikot-Design freigegeben' : 'Trikot-Design abgelehnt', text: '„' + v.name + '“' + (ja ? ' steht jetzt zur Wahl.' : ': ' + grund), link: '#trikot' });
  return { ok: true, text: ja ? 'Design „' + v.name + '“ freigegeben.' : 'Design „' + v.name + '“ abgelehnt.' };
}

/** Obmann: Sponsorenlogo hochladen, Pflicht umschalten, entfernen. */
function appTrikotSponsor_(b, a) {
  if (!appTrikotObmann_(b, a)) return appFehler_('ROLLE', 'Nur der Obmann verwaltet Sponsoren.');
  var e = appTrikotEinst_(), s = e.sponsoren.filter(function (x) { return x.id === a.id; })[0];
  if (a.loeschen || a.pflicht !== undefined && s) {
    if (!s) return appFehler_('EINGABE', 'Sponsor nicht gefunden.');
    if (a.loeschen) { e.sponsoren = e.sponsoren.filter(function (x) { return x.id !== s.id; }); appTrikotBildWeg_(s.bild); }
    else s.pflicht = a.pflicht === true;
    appTrikotSpeichernEinst_(e);
    return { ok: true, text: a.loeschen ? 'Sponsor „' + s.name + '“ entfernt.' : (s.pflicht ? '„' + s.name + '“ muss aufs Trikot.' : '„' + s.name + '“ ist kein Pflicht-Sponsor mehr.') };
  }
  var name = String(a.name || '').replace(/[<>]/g, '').trim().slice(0, 40);
  if (!name) return appFehler_('EINGABE', 'Bitte den Namen des Sponsors angeben.');
  var bild = appTrikotBildAblegen_(a.bild, 'Sponsor ' + name);
  if (bild === 'gross') return appFehler_('EINGABE', 'Logo zu groß. Bitte ein kleineres wählen.');
  if (!bild) return appFehler_('EINGABE', 'Logo nicht lesbar. Bitte PNG oder JPG wählen.');
  e.sponsoren.push({ id: appTrikotNeueId_(e, 'S'), name: name, bild: bild, pflicht: a.pflicht !== false });
  appTrikotSpeichernEinst_(e);
  return { ok: true, text: 'Sponsor „' + name + '“ gespeichert.' };
}

function appTrikotNummerPruefen_(wahlen, g, id, nr, ersatzErlaubt) {
  if (!nr) return '';
  if (g.ohneNummern) return 'Für „' + g.name + '“ gibt es keine Trikotnummern.';
  var normal = nr >= g.von && nr <= g.bis, ersatz = g.ersatzVon && nr >= g.ersatzVon && nr <= g.ersatzBis;
  if (!normal && !ersatz) return 'Nummer ' + nr + ' liegt nicht im Bereich ' + g.von + '–' + g.bis + (g.ersatzVon ? ' (Ersatz ' + g.ersatzVon + '–' + g.ersatzBis + ')' : '') + '.';
  if (ersatz && !ersatzErlaubt) return 'Ersatz-Nummern (' + g.ersatzVon + '–' + g.ersatzBis + ') vergeben nur Obmann oder Trainer:in.';
  if (appTrikotBelegt_(wahlen, g.id, id)[nr]) return 'Nummer ' + nr + ' ist in „' + g.name + '“ schon vergeben.';
  return '';
}

/** Mitglied: Nummer, Größe, Stimme für eigene Karte (auch Geschwister). */
function appTrikotWahl_(b, a) {
  if (appIstNurGast_(b)) return appFehler_('ROLLE', 'Für Gäste nicht möglich.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), e = appTrikotEinst_(), mm = appMeinMitglied_(o, b);
  var m = [mm.m].concat(mm.weitere || []).filter(function (x) { return x && x.id === a.id; })[0];
  if (!m) return appFehler_('EINGABE', 'Diese Mitgliedskarte gehört nicht zu deinem Zugang.');
  var g = appTrikotGruppenVon_(e, m.kader).filter(function (x) { return x.id === a.gruppe; })[0];
  if (!g) return appFehler_('EINGABE', 'Für diesen Kader gibt es (noch) kein Trikot.');
  var lock = LockService.getScriptLock(), melden = false; lock.waitLock(20000);
  try {
    var wahlen = appTrikotWahlen_(o), alt = wahlen.filter(function (w) { return w.id === m.id && w.gruppe === g.id; })[0] || {};
    var nr = Math.floor(Number(a.nummer)) || 0;
    if (alt.ersatz && nr !== alt.nummer) return appFehler_('EINGABE', 'Deine Ersatz-Nummer ändert nur Obmann oder Trainer:in.');
    var f = alt.ersatz && nr === alt.nummer ? '' : appTrikotNummerPruefen_(wahlen, g, m.id, nr, false);
    if (f) return appFehler_('EINGABE', f);
    var gr = String(a.groesse || '').trim();
    if (g.groessen && g.groessen.length && gr && g.groessen.indexOf(gr) < 0) return appFehler_('EINGABE', 'Bitte eine Größe aus der Liste wählen.');
    if (g.groessen && g.groessen.length && !gr) return appFehler_('EINGABE', 'Bitte eine Größe wählen.');
    var st = String(a.stimme || '').trim();
    if (st && !e.varianten.some(function (v) { return v.id === st && v.gruppe === g.id && v.status === 'frei'; })) return appFehler_('EINGABE', 'Diese Variante steht nicht zur Wahl.');
    // 0.9.74 (Basti 23.12.): Eine gewählte Nummer gilt nicht mehr von selbst als vorhandenes Trikot. Neue Nummer statt einer bestätigten → Obmann bestätigt neu.
    var stand = appTrikotBezahlt_(m.id, alt), bez = alt.bezahlt || '';
    if (stand === 'bestand') bez = nr === alt.nummer ? 'Bestand' : nr ? 'Angefragt' : 'Offen';
    else if (stand !== 'ja' && nr !== (alt.nummer || 0)) bez = appTrikotWartet_(alt) && nr ? 'Angefragt' : 'Offen';
    melden = stand === 'bestand' && bez === 'Angefragt';
    appTrikotZeileSetzen_(o, m, g, { nummer: nr, ersatz: !!alt.ersatz && nr === alt.nummer, groesse: gr, stimme: st, bezahlt: bez }, b.name);
  } finally { lock.releaseLock(); }
  if (melden) appTrikotMeldungPush_(m, nr);
  return { ok: true, text: 'Trikot für ' + m.vorname + ' gespeichert' + (nr ? ' – Nummer ' + nr : '') + '.' + (melden ? ' Der Obmann muss die neue Nummer bestätigen.' : '') };
}

// ── 0.9.74 (Basti 23.12.): „Du hast schon ein Trikot“ – Mitglied übermittelt die Nummer, der Obmann bestätigt ──
// Spalte „Trikot bezahlt“: Angefragt → Bestand (bestätigt) oder Abgelehnt.

/** Trikot-Gruppen mit Nummern, in denen ein vorhandenes Trikot gemeldet werden kann; sonst die Gruppe ohne Nummern bzw. „ohne Gruppe“. */
function appTrikotMeldeGruppen_(gruppen) {
  var mit = gruppen.filter(function (g) { return !g.ohneNummern; });
  if (mit.length) return mit.map(function (g) { return { id: g.id, name: g.name, von: g.von, bis: Math.max(g.bis, g.ersatzBis || 0) }; });
  return [{ id: gruppen.length ? gruppen[0].id : APP_TRIKOT_OHNE, name: gruppen.length ? gruppen[0].name : '', von: 1, bis: 99, frei: true }];
}

function appTrikotMeldungPush_(m, nr) {
  appPushAn_(appObmannFuer_(m.kader), { titel: 'Trikot bestätigen: ' + m.vorname + ' ' + m.nachname, text: 'Hat schon ein Trikot mit Nummer ' + nr + '. Bitte bestätigen.', url: './#trikot', tag: 'trikot-' + m.id });
}

/** Mitglied (auch Elternteil für Geschwister): vorhandenes Trikot mit Nummer zur Bestätigung übermitteln. */
function appTrikotMelden_(b, a) {
  if (appIstNurGast_(b)) return appFehler_('ROLLE', 'Für Gäste nicht möglich.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), e = appTrikotEinst_(), mm = appMeinMitglied_(o, b);
  var m = [mm.m].concat(mm.weitere || []).filter(function (x) { return x && x.id && x.id === a.id; })[0];
  if (!m) return appFehler_('EINGABE', 'Diese Mitgliedskarte gehört nicht zu deinem Zugang.');
  if (appTrikotNeuesMitglied_(m.id)) return appFehler_('EINGABE', 'Neue Mitglieder brauchen ein neues Trikot.');
  var wahl = appTrikotMeldeGruppen_(appTrikotGruppenVon_(e, m.kader)), ziel = wahl.length === 1 ? wahl[0] : wahl.filter(function (x) { return x.id === a.gruppe; })[0];
  if (!ziel) return appFehler_('EINGABE', 'Bitte wählen, welches Trikot du hast.');
  var nr = Number(a.nummer);
  if (!nr || nr !== Math.floor(nr) || nr < 1) return appFehler_('EINGABE', 'Bitte die Nummer auf deinem Trikot eingeben.');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var wahlen = appTrikotWahlen_(o), eigene = wahlen.filter(function (w) { return w.id === m.id; }), alt = eigene.filter(function (w) { return w.gruppe === ziel.id; })[0] || {};
    // 0.9.117: Bei mehreren Trikots (Damen, Mixed) zählt nur das gemeldete
    if ((appTrikotMehrere_(e, m.kader).length ? eigene.filter(function (w) { return w.gruppe === ziel.id; }) : eigene).some(function (w) { return appTrikotBezahlt_(m.id, w); })) return appFehler_('EINGABE', 'Dein Trikot ist schon bestätigt oder bezahlt.');
    var g = e.gruppen.filter(function (x) { return x.id === ziel.id; })[0];
    var f = ziel.frei ? (nr > 99 ? 'Bitte eine Nummer von 1 bis 99 eingeben.' : '') : appTrikotNummerPruefen_(wahlen, g, m.id, nr, true);
    if (f) return appFehler_('EINGABE', f);
    if (appTrikotWartet_(alt) && alt.nummer === nr) return { ok: true, text: 'Schon übermittelt – der Obmann bestätigt dein Trikot.' };
    appTrikotZeileSetzen_(o, m, g || { id: APP_TRIKOT_OHNE }, { nummer: nr, ersatz: !!(g && !ziel.frei && g.ersatzVon && nr >= g.ersatzVon && nr <= g.ersatzBis), bezahlt: 'Angefragt' }, b.name);
  } finally { lock.releaseLock(); }
  appTrikotMeldungPush_(m, nr);
  return { ok: true, text: 'Übermittelt! Der Obmann bestätigt dein Trikot mit Nummer ' + nr + '.' };
}

/** Gemeldete Trikots, die auf den Obmann warten (nur aktive Mitglieder). */
function appTrikotMeldungen_(e, wahlen, alle) {
  return wahlen.filter(appTrikotWartet_).map(function (w) {
    var m = alle.filter(function (x) { return x.id === w.id && x.status === 'Aktiv'; })[0], g = e.gruppen.filter(function (x) { return x.id === w.gruppe; })[0];
    var team = m && g ? (g.kader || []).filter(function (k) { return m.kader.indexOf(k) !== -1; }) : [];   // 0.9.123: bei Damen und Mixed zählt das Team des Trikots
    return m ? { id: m.id, vorname: m.vorname, nachname: m.nachname, kader: m.kader, teamKader: team.length ? team : m.kader, gruppe: w.gruppe, gruppeName: g ? g.name : '', nummer: w.nummer } : null;
  }).filter(Boolean).sort(function (x, y) { return (x.nachname + x.vorname).localeCompare(y.nachname + y.vorname, 'de'); });
}

function appTrikotNews_(o) {
  var wahlen = appTrikotWahlen_(o);
  if (!wahlen.some(appTrikotWartet_)) return [];
  var l = appTrikotMeldungen_(appTrikotEinst_(), wahlen, appMitgliederAlle_(o).liste);
  if (!l.length) return [];
  return [{ id: 'TB|' + l.map(function (x) { return x.id + '-' + x.nummer; }).join('|').slice(0, 80), art: 'zahlung', titel: l.length === 1 ? 'Trikot bestätigen: ' + l[0].vorname + ' ' + l[0].nachname : l.length + ' Trikots bestätigen',
    datum: '', text: l.slice(0, 6).map(function (x) { return x.vorname + ' ' + x.nachname + ' (Nr. ' + x.nummer + ')'; }).join(', ') + (l.length > 6 ? ' und ' + (l.length - 6) + ' weitere' : ''), link: '#trikot', sortierung: '' }];
}

/** Obmann bestätigt ein gemeldetes Trikot (a.wert true) oder lehnt es ab. Die Nummer bleibt in beiden Fällen eingetragen. */
function appTrikotBestand_(b, a) {
  if (!appTrikotObmann_(b, a)) return appFehler_('ROLLE', 'Vorhandene Trikots bestätigt der Obmann.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), m = appMitgliederAlle_(o).liste.filter(function (x) { return x.id === a.id; })[0];
  if (!m) return appFehler_('EINGABE', 'Mitglied nicht gefunden.');
  var ja = a.wert === true, lock = LockService.getScriptLock(), w; lock.waitLock(20000);
  try {
    w = appTrikotWahlen_(o).filter(function (x) { return x.id === m.id && x.gruppe === a.gruppe; })[0];
    if (!appTrikotWartet_(w)) return appFehler_('EINGABE', 'Diese Meldung ist schon erledigt.');
    if (Number(a.nummer) !== w.nummer) return appFehler_('EINGABE', 'Die Nummer wurde inzwischen geändert (jetzt ' + w.nummer + '). Bitte neu laden.');
    appTrikotZeileSetzen_(o, m, { id: w.gruppe }, { bezahlt: ja ? 'Bestand' : 'Abgelehnt' }, b.name);
  } finally { lock.releaseLock(); }
  appPushAn_(appAlleBenutzer_().filter(function (u) { return u.aktiv && appListe_(u.mitgliedsId).indexOf(m.id) >= 0; }).map(function (u) { return u.email; }),
    { titel: ja ? 'Trikot bestätigt' : 'Trikot nicht bestätigt', text: m.vorname + ', Nummer ' + w.nummer + (ja ? ' ist bestätigt.' : ': Bitte melde dich beim Obmann.'), url: './#profil', tag: 'trikot-' + m.id });
  return { ok: true, text: 'Trikot ' + m.vorname + ' ' + m.nachname + (ja ? ' (Nr. ' + w.nummer + ') bestätigt.' : ' nicht bestätigt.') };
}

/** 0.9.32: Obmann hakt das Trikot eines neuen Mitglieds als bezahlt ab (oder nimmt es zurück). */
function appTrikotBezahltSetzen_(b, a) {
  if (!appTrikotObmann_(b, a)) return appFehler_('ROLLE', 'Trikotzahlungen hakt der Obmann ab.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), e = appTrikotEinst_(), g = e.gruppen.filter(function (x) { return x.id === a.gruppe; })[0];
  if (!g) return appFehler_('EINGABE', 'Trikot-Gruppe nicht gefunden.');
  var m = appMitgliederAlle_(o).liste.filter(function (x) { return x.id === a.id; })[0];
  if (!m) return appFehler_('EINGABE', 'Mitglied nicht gefunden.');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { appTrikotZeileSetzen_(o, m, g, { bezahlt: a.wert ? 'Ja' : 'Offen' }, b.name); } finally { lock.releaseLock(); }
  return { ok: true, text: 'Trikot ' + m.vorname + ' ' + m.nachname + (a.wert ? ': bezahlt.' : ': wieder offen.') };
}

/** Obmann/Trainer:in: Nummer (auch Ersatz) für ein Mitglied setzen oder freigeben. */
function appTrikotNummer_(b, a) {
  var obmann = appTrikotObmann_(b, a), trainer = String(a.ansicht || '') === 'trainer' && appHatRolle_(b, 'trainer');
  if (!obmann && !trainer) return appFehler_('ROLLE', 'Nur Obmann und Trainer:innen vergeben Nummern.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), e = appTrikotEinst_(), g = e.gruppen.filter(function (x) { return x.id === a.gruppe; })[0];
  if (!g) return appFehler_('EINGABE', 'Trikot-Gruppe nicht gefunden.');
  if (trainer && !obmann) {
    var meine = appMeineKader_(o, b);
    if (!g.kader.some(function (k) { return meine[k]; })) return appFehler_('ROLLE', 'Nur für deine Kader.');
  }
  var m = appMitgliederAlle_(o).liste.filter(function (x) { return x.id === a.id; })[0];
  if (!m || !appTrikotGruppenVon_({ gruppen: [g] }, m.kader).length) return appFehler_('EINGABE', 'Mitglied gehört nicht zu dieser Trikot-Gruppe.');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var nr = Math.floor(Number(a.nummer)) || 0, wahlen = appTrikotWahlen_(o), f = appTrikotNummerPruefen_(wahlen, g, m.id, nr, true);
    if (f) return appFehler_('EINGABE', f);
    var ersatz = !!(nr && g.ersatzVon && nr >= g.ersatzVon && nr <= g.ersatzBis);
    // 0.9.74: Trägt der Obmann die Nummer eines bisherigen Mitglieds ein, ist das zugleich die Bestätigung; bei Trainer:innen bestätigt der Obmann.
    var alt = wahlen.filter(function (w) { return w.id === m.id && w.gruppe === g.id; })[0] || {}, bez = alt.bezahlt || '';
    if (!nr && appTrikotWartet_(alt)) bez = '';
    else if (nr && !bez && !appTrikotNeuesMitglied_(m.id)) bez = obmann || alt.nummer ? 'Bestand' : 'Angefragt';
    appTrikotZeileSetzen_(o, m, g, { nummer: nr, ersatz: ersatz, bezahlt: bez }, b.name);
    return { ok: true, text: nr ? m.vorname + ' ' + m.nachname + ': Nummer ' + nr + (ersatz ? ' (Ersatz, ohne Namen)' : '') : 'Nummer von ' + m.vorname + ' ' + m.nachname + ' freigegeben.' };
  } finally { lock.releaseLock(); }
}


// ───────────────────────────── 0.9.38 Archiv (Basti 19.12.) ─────────────────────────────
//
// Aktueller Monat und Vormonat bleiben in der Obmann-Datei, alles davor wandert in die eigene Datei „USCE App Archiv“
// (Vereins-Drive, gleiche Tabs, ID in der Skripteigenschaft ARCHIV_ID). Der Alltag (Termine, News, Profil, Zusagen) liest
// dadurch deutlich weniger Zeilen. Saison-Auswertungen (Rückblick ab 1. September, Anwesenheit) lesen das Archiv mit
// (Basti-Entscheidung 19.12.); Spätmeldungen des laufenden Semesters merkt sich ARCHIV_SPAET, damit die Zählung stimmt.
// Nicht archiviert: Spieltage (JK-Daten/App-Spieltage, klein und ganzjährig gebraucht), PRAE-Tabs (klein, offene
// Monate dürfen nicht verschwinden), Trainerdateien.
//
// AppArchivVorschau – zählt nur · AppArchivieren – verschiebt · AppArchivZurueckholen – holt alles zurück
// AppArchivTriggerEinrichten – monatlich am 1. um ca. 3 Uhr
var APP_ARCHIV_NAME = 'USCE App Archiv';
// tab · datum: Spalte(n) mit dem Datum (0-basiert, erste gefüllte zählt) · id: Spalte, deren Text ein Datum JJJJ-MM-TT enthält
// · ref: Zeile folgt der archivierten ID eines anderen Tabs (Buffet-Einträge → Buffet) · loeschen: Zeilen einzeln löschen
// statt neu schreiben (Tabs mit Formaten/Prüfregeln aus der Obmann-Datei)
var APP_ARCHIV_TABS = [
  { tab: 'Termine', datum: [1], loeschen: true },
  { tab: 'App-Zusagen', datum: [1], id: 0 },
  { tab: 'App-Einsätze', datum: [1], id: 0 },
  { tab: 'App-Chat', id: 0 },
  { tab: 'App-Fahrten', id: 1 },
  { tab: 'Sperren', datum: [0], loeschen: true },
  { tab: 'App-News', datum: [10, 3] },
  { tab: 'App-Buffet', datum: [1], merke: 0 },
  { tab: 'App-Buffet-Einträge', ref: ['App-Buffet', 0] }
];

/** Erster Tag des Vormonats (ISO) – alles davor gehört ins Archiv. */
function appArchivGrenze_(heute) {
  heute = heute || appHeute_();
  return appIso_(new Date(heute.getFullYear(), heute.getMonth() - 1, 1));
}

/** Datum eines Zellwerts als ISO (Date, „TT.MM.JJJJ“ oder „JJJJ-MM-TT…“), sonst ''. */
function appArchivIso_(v) {
  if (v instanceof Date && !isNaN(v)) return Utilities.formatDate(v, 'Europe/Vienna', 'yyyy-MM-dd');
  var t = String(v || '').trim(), m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})/.exec(t);
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  m = /(\d{4}-\d{2}-\d{2})/.exec(t);
  return m ? m[1] : '';
}

/** Archiv-Datei (oder null, solange noch nie archiviert wurde). anlegen = beim ersten Lauf erstellen. */
/** 0.9.62: Archivzeilen (Termine als Anzeige-Text, Zusagen als Werte); ohne Archiv leer. Beim Lesen aus den Grunddaten, die Datei wird dann nicht geöffnet. */
function appArchivZeilen_(art) {
  if (art === 'Termine') return appVorrat_('at', function () { var a = appArchivDatei_(false); return a ? appZeilen_(a, 'Termine', 17) : []; });
  return appTabWerte_('az', function () { var a = appArchivDatei_(false); return a ? appZeilenWerte_(a, APP_TAB_ZUSAGEN, APP_KOPF_ZUSAGEN.length) : []; });
}

function appArchivDatei_(anlegen) {
  if (APP_MEMO.hasOwnProperty('_archiv') && (APP_MEMO._archiv || !anlegen)) return APP_MEMO._archiv;
  var p = PropertiesService.getScriptProperties(), id = p.getProperty('ARCHIV_ID'), a = null;
  if (id) { try { a = SpreadsheetApp.openById(id); } catch (x) { a = null; } }
  if (!a && anlegen) { a = SpreadsheetApp.create(APP_ARCHIV_NAME); p.setProperty('ARCHIV_ID', a.getId()); }
  APP_MEMO._archiv = a;
  return a;
}

/** Archiv-Tab mit den Kopfzeilen des Original-Tabs. */
function appArchivTab_(a, live, name) {
  var s = a.getSheetByName(name);
  if (s) return s;
  s = a.insertSheet(name);
  var n = Math.max(live.getLastColumn(), 1);
  s.getRange(1, 1, APP.R0 - 1, n).setValues(live.getRange(1, 1, APP.R0 - 1, n).getValues());
  s.getRange(1, 1, APP.R0 - 1, n).setFontWeight('bold');
  s.setFrozenRows(APP.R0 - 1);
  var leer = a.getSheetByName('Tabellenblatt1') || a.getSheetByName('Sheet1');
  if (leer && a.getSheets().length > 1 && leer.getLastRow() === 0) a.deleteSheet(leer);
  return s;
}

function AppArchivVorschau() { var r = appArchivieren_(true); Logger.log(JSON.stringify(r)); return r; }
function AppArchivieren() { var r = appArchivieren_(false); Logger.log(JSON.stringify(r)); return r; }

function AppArchivTriggerEinrichten() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'AppArchivieren') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('AppArchivieren').timeBased().onMonthDay(1).atHour(3).inTimezone('Europe/Vienna').create();
  return 'Trigger eingerichtet: AppArchivieren (monatlich am 1., ca. 3 Uhr).';
}

function appArchivieren_(vorschau, heute) {
  var grenze = appArchivGrenze_(heute), o = SpreadsheetApp.openById(APP.OBMANN_ID), out = { grenze: grenze, vorschau: !!vorschau, tabs: {} };
  var lock = LockService.getScriptLock();
  if (!vorschau) lock.waitLock(30000);
  try {
    var a = vorschau ? null : appArchivDatei_(true), gemerkt = {}, spaet = [];
    APP_ARCHIV_TABS.forEach(function (sp) {
      var s = o.getSheetByName(sp.tab);
      if (!s || s.getLastRow() < APP.R0) { out.tabs[sp.tab] = 0; return; }
      var n = s.getLastRow() - APP.R0 + 1, sp2 = s.getLastColumn();
      var w = s.getRange(APP.R0, 1, n, sp2).getValues(), raus = [], bleib = [];
      w.forEach(function (z, i) {
        var leer = z.every(function (x) { return x === '' || x === null; });
        var iso = '';
        (sp.datum || []).some(function (c) { iso = appArchivIso_(z[c]); return !!iso; });
        if (!iso && sp.id !== undefined) iso = appArchivIso_(z[sp.id]);
        var alt = !leer && (sp.ref ? !!(gemerkt[sp.ref[0]] || {})[String(z[sp.ref[1]]).trim()] : (iso && iso < grenze));
        if (alt) raus.push(i); else bleib.push(i);
      });
      out.tabs[sp.tab] = raus.length;
      if (sp.merke !== undefined) { gemerkt[sp.tab] = {}; raus.forEach(function (i) { gemerkt[sp.tab][String(w[i][sp.merke]).trim()] = true; }); }
      if (sp.tab === 'App-Zusagen') raus.forEach(function (i) { var z = w[i]; if ((z[9] === true || String(z[9]).toUpperCase() === 'TRUE') && String(z[5]).trim() === 'zu') spaet.push({ email: String(z[4] || '').trim(), name: String(z[3] || '').trim(), training: String(z[2] || '').trim(), zeit: z[7] instanceof Date ? z[7].toISOString() : String(z[7] || '') }); });
      if (vorschau || !raus.length) return;
      // 1. ins Archiv anhängen …
      var t = appArchivTab_(a, s, sp.tab), zeilen = raus.map(function (i) { return w[i]; });
      var ab = Math.max(t.getLastRow(), APP.R0 - 1) + 1, fehlt = ab + zeilen.length - 1 - t.getMaxRows();
      if (fehlt > 0) t.insertRowsAfter(t.getMaxRows(), fehlt);   // 0.9.141: neue Tabs haben nur 1000 Zeilen
      t.getRange(ab, 1, zeilen.length, sp2).setValues(zeilen);
      SpreadsheetApp.flush();
      // 2. … dann aus der Obmann-Datei entfernen
      if (sp.loeschen) {
        var laeufe = [];   // zusammenhängende Blöcke, von unten nach oben löschen
        raus.forEach(function (i) { var l = laeufe[laeufe.length - 1]; if (l && l[0] + l[1] === i) l[1]++; else laeufe.push([i, 1]); });
        laeufe.reverse().forEach(function (l) { s.deleteRows(APP.R0 + l[0], l[1]); });
      } else {
        var neu = bleib.map(function (i) { return w[i]; });
        if (neu.length) s.getRange(APP.R0, 1, neu.length, sp2).setValues(neu);
        s.getRange(APP.R0 + neu.length, 1, n - neu.length, sp2).clearContent();
      }
    });
    if (!vorschau) {
      appArchivSpaetMerken_(spaet);
      var c = CacheService.getScriptCache(), g = Date.now() + '-archiv';
      c.putAll({ gen: g, bgen: g, pfgen: g }, 21600);
      APP_MEMO = {};
      out.archiv = a ? a.getUrl() : '';
    }
    out.spaetmeldungen = spaet.length;
  } finally {
    if (!vorschau) lock.releaseLock();
  }
  return out;
}

// ── 0.9.141 (Basti 30.12.2026): Zu-/Absagen, Chat und Fahrgemeinschaften nach 1 Jahr endgültig löschen ──
// Läuft täglich in AppTaeglich: in der Obmann-Datei, in „USCE App Archiv“ und in den Sicherungen der Obmann-Datei vom Saisonwechsel.
// Es zählt das Datum des Termins (Termin-ID), ohne Datum der Zeitpunkt des Eintrags; Zeilen ganz ohne Datum bleiben stehen.
// Die Frist steht in der Datenschutzerklärung (Punkt 6). Saison-Auswertungen reichen höchstens bis zum letzten 1. September zurück und bleiben vollständig.
// AppLoeschVorschau – zählt nur, löscht nichts
var APP_LOESCH_TABS = [
  { tab: 'App-Zusagen', datum: [1, 0] },
  { tab: 'App-Chat', datum: [0, 1] },
  { tab: 'App-Fahrten', datum: [1, 11] }
];

function AppLoeschVorschau() { var r = appAlteDatenLoeschen_(true); Logger.log(JSON.stringify(r, null, 1)); return r; }

/** Heute vor einem Jahr (ISO): Alles davor wird gelöscht. */
function appLoeschGrenze_(heute) {
  heute = heute || appHeute_();
  return appIso_(new Date(heute.getFullYear() - 1, heute.getMonth(), heute.getDate()));
}

/** Dateien mit diesen Tabs: Obmann-Datei, Archiv, Sicherungen der letzten zwei Saisonwechsel (ältere sind dann schon geleert). */
function appLoeschDateien_(heute) {
  var l = [{ name: 'Obmann-Datei', id: APP.OBMANN_ID }], archiv = PropertiesService.getScriptProperties().getProperty('ARCHIV_ID'), j = appSaisonJahr_(heute);
  if (archiv) l.push({ name: 'Archiv', id: archiv });
  [j, j - 1].forEach(function (x) { var id = appSaisonStand_(x).obm; if (id && id !== APP.OBMANN_ID) l.push({ name: 'Sicherung ' + x, id: id }); });
  return l;
}

function appAlteDatenLoeschen_(vorschau, heute) {
  heute = heute || appHeute_();
  var grenze = appLoeschGrenze_(heute), out = { vorschau: !!vorschau, vor: grenze, gesamt: 0, dateien: {} }, lock = LockService.getScriptLock();
  if (!vorschau) lock.waitLock(30000);
  try {
    appLoeschDateien_(heute).forEach(function (f) {
      var e = out.dateien[f.name] = {};
      try {
        var d = SpreadsheetApp.openById(f.id);
        APP_LOESCH_TABS.forEach(function (sp) {
          var s = d.getSheetByName(sp.tab), n = s ? s.getLastRow() - APP.R0 + 1 : 0, laeufe = [], zahl = 0;
          if (n < 1) return;
          s.getRange(APP.R0, 1, n, Math.max.apply(null, sp.datum) + 1).getValues().forEach(function (z, i) {
            var iso = '';
            sp.datum.some(function (c) { iso = appArchivIso_(z[c]); return !!iso; });
            if (!iso || iso >= grenze) return;
            var l = laeufe[laeufe.length - 1]; zahl++;
            if (l && l[0] + l[1] === i) l[1]++; else laeufe.push([i, 1]);
          });
          e[sp.tab] = zahl; out.gesamt += zahl;
          if (vorschau || !zahl) return;
          if (s.getMaxRows() - zahl < APP.R0) s.insertRowsAfter(s.getMaxRows(), 1);   // Google lässt nicht alle Zeilen unter dem fixierten Kopf löschen
          laeufe.reverse().forEach(function (l) { s.deleteRows(APP.R0 + l[0], l[1]); });
        });
      } catch (x) { e.fehler = String(x && x.message || x); console.error('Alte Daten löschen, ' + f.name + ': ' + e.fehler); }   // die anderen Dateien trotzdem
    });
    if (!vorschau && out.gesamt) {
      SpreadsheetApp.flush();
      var g = Date.now() + '-geloescht';
      CacheService.getScriptCache().putAll({ gen: g, bgen: g, pfgen: g }, 21600);
      APP_MEMO = {};
    }
  } finally { if (!vorschau) lock.releaseLock(); }
  return out;
}

/** Spätmeldungen aus archivierten Zusagen, die noch im laufenden Semester zählen (Skripteigenschaft ARCHIV_SPAET). */
function appArchivSpaetMerken_(neu) {
  var ab = appSemesterBeginn_().getTime(), alt = appJsonProp_('ARCHIV_SPAET');
  var liste = (Array.isArray(alt) ? alt : []).concat(neu || []).filter(function (x) { var t = Date.parse(x.zeit); return !isNaN(t) && t >= ab; });
  PropertiesService.getScriptProperties().setProperty('ARCHIV_SPAET', JSON.stringify(liste));
}

function appArchivSpaet_() {
  if (!APP_MEMO.hasOwnProperty('_aspaet')) { var l = appJsonProp_('ARCHIV_SPAET'); APP_MEMO._aspaet = Array.isArray(l) ? l : []; }
  return APP_MEMO._aspaet;
}

/** Notfall/Rückgängig: alle Archivzeilen wieder in die Obmann-Datei (hinten angehängt), Archiv-Tabs danach leer. */
function AppArchivZurueckholen() {
  var a = appArchivDatei_(false), o = SpreadsheetApp.openById(APP.OBMANN_ID), out = {};
  if (!a) return 'Kein Archiv vorhanden.';
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    APP_ARCHIV_TABS.forEach(function (sp) {
      var t = a.getSheetByName(sp.tab), s = o.getSheetByName(sp.tab);
      if (!t || !s || t.getLastRow() < APP.R0) { out[sp.tab] = 0; return; }
      var n = t.getLastRow() - APP.R0 + 1, w = t.getRange(APP.R0, 1, n, t.getLastColumn()).getValues();
      s.getRange(Math.max(s.getLastRow(), APP.R0 - 1) + 1, 1, n, w[0].length).setValues(w);
      t.getRange(APP.R0, 1, n, w[0].length).clearContent();
      out[sp.tab] = n;
    });
    var c = CacheService.getScriptCache(), g = Date.now() + '-zurueck';
    c.putAll({ gen: g, bgen: g, pfgen: g }, 21600);
  } finally { lock.releaseLock(); }
  Logger.log(JSON.stringify(out));
  return out;
}

// ───────────────────────────── 0.9.47: Infos an Obmann und Kader, PRAE-Erinnerung, Umtragen, Social Media ─────────────────────────────

var APP_INFO_TAGE = 7;            // so lange stehen Neuanmeldungen, Inaktiv-Meldungen und Kaderzugänge auf der Startseite
var APP_TAB_PROTOKOLL = 'App-Protokoll';
var APP_KOPF_PROTOKOLL = ['Zeit', 'Termin-ID', 'Datum', 'Training', 'Spieler:in', 'Von', 'Nach', 'Grund', 'Geändert von'];

function appGenNeu_() {
  try { appZaehlerNeu_(['gen', 'bgen']); } catch (x) { /* Cache nicht erreichbar */ }
}

function appListProp_(k) {
  try { var l = JSON.parse(PropertiesService.getScriptProperties().getProperty(k) || '[]'); return Array.isArray(l) ? l : []; } catch (x) { return []; }
}
/** Nur Einträge der letzten Tage behalten; Skripteigenschaften fassen je Wert höchstens 9 KB. */
function appListPropSetzen_(k, l, max) {
  var ab = appIso_(new Date(appHeute_().getTime() - APP_INFO_TAGE * 86400000));
  l = l.filter(function (x) { return x.am >= ab; }).slice(-max);
  while (l.length && JSON.stringify(l).length > 8500) l.shift();
  PropertiesService.getScriptProperties().setProperty(k, JSON.stringify(l));
}

/** Info an die Obleute: Push an die Zuständigen für n.kader, ohne Kader an alle (außer an „schon“ = bereits informiert oder selbst ausgelöst) und 7 Tage auf der Startseite. */
function appObmannInfo_(n, schon) {
  try {
    var lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      var l = appListProp_('OBMANN_INFO');
      l.push({ am: appIso_(appHeute_()), art: n.art, titel: String(n.titel).slice(0, 90), text: String(n.text).slice(0, 160), id: n.tag });
      appListPropSetzen_('OBMANN_INFO', l, 30);
    } finally { lock.releaseLock(); }
    appGenNeu_();
    var weg = (schon || []).map(appEmail_);
    appPushAn_(appObmannFuer_(n.kader).filter(function (e) { return weg.indexOf(e) < 0; }), { titel: n.titel, text: n.text, url: './#mitglieder', tag: n.tag });
  } catch (x) { console.error('Obmann-Info: ' + (x && x.stack || x)); }   // die eigentliche Änderung ist schon gespeichert
}
function appNeuAnmeldung_(name, text, schon, kader) {
  appObmannInfo_({ art: 'anmeldung', kader: kader, titel: 'Neu angemeldet: ' + name, text: text, tag: 'neu-' + appHash_(name + '|' + text).slice(0, 12) }, schon);
}
function appObmannInfoNews_() {
  var ab = appIso_(new Date(appHeute_().getTime() - APP_INFO_TAGE * 86400000));
  return appListProp_('OBMANN_INFO').filter(function (x) { return x.am >= ab; }).reverse().map(function (x) {
    return { id: 'OI|' + x.id + '|' + x.am, art: x.art, titel: x.titel, datum: x.am, text: x.text, link: '#mitglieder', sortierung: '' };
  });
}

// ── 0.9.139 (Basti 29.12.): Wer ist neu in der App? ──
// Bei der ersten Anmeldung eines Zugangs steht 7 Tage lang ein Eintrag in den News des Obmanns, je Tag einer mit allen Namen (keine Push-Nachricht).
// Skripteigenschaft EINGESTIEGEN = gekürzte Hashes aller Zugänge, die schon einmal angemeldet waren: Abmelden und neu Anmelden zählt nicht nochmals.
// Skripteigenschaft EINSTIEGE = [{ am, l: [E-Mails] }]. Namen und Kader liest die Anzeige frisch aus App-Benutzer.
// Nicht dabei: Fans, und Schnupperer (die stehen schon mit „Neu angemeldet“ in den News).
var APP_EINSTIEG_AB = '2026-12-29';   // Start der Einladungen: Wer sich seither zum ersten Mal angemeldet hat, wird beim Einrichten nachgetragen

function appEinstiegZaehlt_(email) { return !!email && !appIstFan_(email) && !appIstGast_(email); }
function appEinstiegHash_(email) { return appHash_(appEmail_(email)).slice(0, 8); }
function appEinstiegBekannt_() { return String(PropertiesService.getScriptProperties().getProperty('EINGESTIEGEN') || '').split(',').filter(Boolean); }
function appEinstiegBekanntSetzen_(l) { PropertiesService.getScriptProperties().setProperty('EINGESTIEGEN', l.slice(-950).join(',') || '-'); }   // höchstens 9 KB je Eigenschaft

/** Einmalig: bisherige Zugänge aus den Sitzungen übernehmen, alle seit APP_EINSTIEG_AB als neu eintragen. Nur unter Sperre aufrufen. */
function appEinstiegAnfang_() {
  if (PropertiesService.getScriptProperties().getProperty('EINGESTIEGEN')) return false;
  var s = appTab_(APP.TAB_SITZUNGEN), n = s.getLastRow() - APP.R0 + 1, erst = {}, tage = {};
  (n > 0 ? s.getRange(APP.R0, 1, n, 3).getValues() : []).forEach(function (z) {
    var e = appEmail_(z[1]), t = new Date(z[2]);
    if (appEinstiegZaehlt_(e) && !isNaN(t) && (!erst[e] || t < erst[e])) erst[e] = t;
  });
  Object.keys(erst).sort(function (x, y) { return erst[x] - erst[y]; }).forEach(function (e) {
    var am = Utilities.formatDate(erst[e], 'Europe/Vienna', 'yyyy-MM-dd'), frueher = appEinLesen_(e).am;
    if (am < APP_EINSTIEG_AB || (frueher && frueher < APP_EINSTIEG_AB)) return;   // war schon vorher in der App und hat sich nur neu angemeldet
    (tage[am] = tage[am] || []).push(e);
  });
  appListPropSetzen_('EINSTIEGE', Object.keys(tage).sort().map(function (am) { return { am: am, l: tage[am] }; }), APP_INFO_TAGE + 1);
  appEinstiegBekanntSetzen_(Object.keys(erst).map(appEinstiegHash_));
  return true;
}
/** Aus AppViertelstunde, damit die Liste auch ohne neue Anmeldung gleich nach dem Einspielen da ist. */
function appEinstiegEinrichten_() {
  if (PropertiesService.getScriptProperties().getProperty('EINGESTIEGEN')) return false;
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return appEinstiegAnfang_(); } finally { lock.releaseLock(); }
}

/** Nach jeder neuen Sitzung: war das die erste? Ein Fehler hier darf die Anmeldung nie stören. */
function appEinstiegMerken_(email) {
  try {
    email = appEmail_(email);
    var h = appEinstiegHash_(email);
    if (!appEinstiegZaehlt_(email) || appEinstiegBekannt_().indexOf(h) >= 0) return;
    var lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      if (appEinstiegAnfang_()) return;   // hat die neue Sitzung schon mitgenommen
      var da = appEinstiegBekannt_();
      if (da.indexOf(h) >= 0) return;
      var l = appListProp_('EINSTIEGE'), am = Utilities.formatDate(new Date(), 'Europe/Vienna', 'yyyy-MM-dd'), tag = l.filter(function (x) { return x.am === am; })[0];
      if (!tag) l.push(tag = { am: am, l: [] });
      tag.l.push(email);
      appListPropSetzen_('EINSTIEGE', l, APP_INFO_TAGE + 1);
      appEinstiegBekanntSetzen_(da.concat(h));
    } finally { lock.releaseLock(); }
  } catch (x) { console.error('Einstieg merken: ' + (x && x.stack || x)); }
}

/** Der Zugang bekommt eine andere E-Mail: Wer schon in der App war (auch als Schnupperer), ist mit der neuen Adresse nicht neu. */
function appEinstiegUmzug_(alt, neu) {
  try {
    alt = appEmail_(alt); neu = appEmail_(neu);
    var lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      appEinstiegAnfang_();
      var da = appEinstiegBekannt_(), h = appEinstiegHash_(neu);
      if (!appIstGast_(alt) && da.indexOf(appEinstiegHash_(alt)) < 0) return;
      if (da.indexOf(h) < 0) appEinstiegBekanntSetzen_(da.concat(h));
      var l = appListProp_('EINSTIEGE');
      if (!l.some(function (x) { return x.l.indexOf(alt) >= 0; })) return;
      l.forEach(function (x) { x.l = x.l.map(function (e) { return e === alt ? neu : e; }); });
      appListPropSetzen_('EINSTIEGE', l, APP_INFO_TAGE + 1);
    } finally { lock.releaseLock(); }
  } catch (x) { console.error('Einstieg Umzug: ' + (x && x.stack || x)); }
}

/** 0.9.143: Mitglieds-IDs, zu denen sich schon jemand angemeldet hat ({ M0001: true }), auch über den Zugang der Eltern oder den eigenen QR-Code. null = noch nicht eingerichtet. */
function appEinstiegIds_() {
  if (!PropertiesService.getScriptProperties().getProperty('EINGESTIEGEN')) return null;
  var da = {}, ids = {};
  appEinstiegBekannt_().forEach(function (h) { da[h] = true; });
  appAlleBenutzer_().forEach(function (u) {
    if (u.aktiv && u.email && da[appEinstiegHash_(u.email)]) appListe_(u.mitgliedsId).forEach(function (id) { ids[id] = true; });
  });
  return ids;
}

/** Je Tag ein News-Eintrag. leute = [{ name, kader, trainer }], daraus baut die App die Liste (im Bereich Mixed nur die eigenen). titel/text für ältere App-Versionen. */
function appEinstiegNews_() {
  var ab = appIso_(new Date(appHeute_().getTime() - APP_INFO_TAGE * 86400000)), l = appListProp_('EINSTIEGE').filter(function (x) { return x.am >= ab; });
  if (!l.length) return [];
  var schon = appListProp_('OBMANN_INFO').map(function (x) { return x.titel; }), je = {};
  appAlleBenutzer_().forEach(function (u) { if (u.aktiv) je[u.email] = u; });
  return l.sort(function (x, y) { return x.am < y.am ? 1 : -1; }).map(function (x) {
    var leute = x.l.map(function (e) { return je[e]; }).filter(Boolean).map(function (u) {
      var w = u.name.split(/\s+/), trainer = u.rollen.indexOf('trainer') >= 0;
      return { name: w.slice(-1).concat(w.slice(0, -1)).join(' '), trainer: trainer, kader: appOhnePlatzhalter_(trainer && !u.spielt.length ? u.kader : u.spielt) };
    }).filter(function (p) { return schon.indexOf(('Neu angemeldet: ' + p.name).slice(0, 90)) < 0; })   // persönliche Einladung: steht schon in den News
      .sort(function (p, q) { return p.name.localeCompare(q.name, 'de'); });
    if (!leute.length) return null;
    return { id: 'EN|' + x.am, art: 'einstieg', titel: leute.length === 1 ? 'Neu in der App: ' + leute[0].name : leute.length + ' Personen neu in der App', datum: x.am,
      text: leute.length === 1 ? leute[0].kader.join(', ') : leute.map(function (p) { return p.name; }).join(', '), leute: leute, link: '#mitglieder', sortierung: '' };
  }).filter(Boolean);
}

/**
 * Neuzugänge im Kader: Mitglieder und Haupttrainer:innen des Kaders bekommen je Kader EINE Nachricht, nur mit Vornamen.
 * liste = [{ id, vorname, kader: [...] }]. Dieselbe Person im selben Kader wird innerhalb von 7 Tagen nur einmal gemeldet
 * (App-Änderung und täglicher Abgleich mit der Memberlist würden sonst doppelt melden).
 */
function appKaderZugang_(o, liste) {
  try {
    var jeKader = {}, heute = appIso_(appHeute_()), lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      var alt = appListProp_('KADER_NEU');
      liste.forEach(function (x) {
        (x.kader || []).forEach(function (k) {
          if (!x.id || APP_KEIN_KADER_RE.test(k) || alt.some(function (y) { return y.id === x.id && y.k === k; })) return;
          alt.push({ am: heute, id: x.id, k: k, v: String(x.vorname || '').slice(0, 30) });
          (jeKader[k] = jeKader[k] || []).push(x);
        });
      });
      if (!Object.keys(jeKader).length) return;
      appListPropSetzen_('KADER_NEU', alt, 100);
    } finally { lock.releaseLock(); }
    appGenNeu_();
    var alle = appAlleBenutzer_().filter(function (u) { return u.aktiv && u.email; }), haupt = appKaderHaupt_(o);
    Object.keys(jeKader).forEach(function (k) {
      var ids = jeKader[k].map(function (x) { return x.id; }), trainer = (haupt[k] || []).map(appNorm_);
      var an = alle.filter(function (u) {
        if (trainer.indexOf(appNorm_(u.name)) >= 0) return true;
        return u.spielt.indexOf(k) >= 0 && !appListe_(u.mitgliedsId).some(function (id) { return ids.indexOf(id) >= 0; });
      }).map(function (u) { return u.email; });
      appPushAn_(an, { titel: 'Neu im Kader ' + k, text: appNamenListe_(jeKader[k].map(function (x) { return x.vorname; })) + (ids.length > 1 ? ' sind' : ' ist') + ' jetzt dabei.',
        url: './#start', tag: 'kaderneu-' + k + '-' + heute });
    });
  } catch (x) { console.error('Kaderzugang: ' + (x && x.stack || x)); }
}
function appNamenListe_(n) { return n.length < 2 ? n.join('') : n.slice(0, 6).join(', ') + (n.length > 6 ? ' und ' + (n.length - 6) + ' weitere' : ''); }

function appKaderNeuNews_(o, b, modus) {
  if (modus === 'obmann') return [];   // der Obmann sieht die Anmeldung selbst
  var ab = appIso_(new Date(appHeute_().getTime() - APP_INFO_TAGE * 86400000)), eigene = appListe_(b.mitgliedsId), je = {};
  var l = appListProp_('KADER_NEU').filter(function (x) { return x.am >= ab; });
  if (!l.length) return [];
  var meine = modus === 'spieler' ? b.spielt : appMeineHauptKader_(o, b);
  l.forEach(function (x) {
    if (meine.indexOf(x.k) < 0 || (modus === 'spieler' && eigene.indexOf(x.id) >= 0)) return;
    var e = je[x.k] = je[x.k] || { am: x.am, namen: [] };
    if (x.am > e.am) e.am = x.am;
    e.namen.push(x.v);
  });
  return Object.keys(je).map(function (k) {
    return { id: 'KN|' + k + '|' + je[k].am + '|' + je[k].namen.length, art: 'kaderneu', titel: 'Neu im Kader ' + k, datum: je[k].am,
      text: appNamenListe_(je[k].namen) + (je[k].namen.length > 1 ? ' sind' : ' ist') + ' jetzt dabei.', sortierung: '' };
  });
}

/** Am 1. (spätestens 3., falls der Trigger ausfällt): Trainer:innen erinnern, die PRAE des Vormonats zu prüfen und zu übermitteln. */
function appPraeErinnern_() {
  var h = appHeute_();
  if (h.getDate() > 3) return 0;
  var vor = new Date(h.getFullYear(), h.getMonth() - 1, 1), jahr = vor.getFullYear(), monat = vor.getMonth() + 1, merk = jahr + '-' + monat;
  var p = PropertiesService.getScriptProperties();
  if (p.getProperty('PRAE_ERINNERT') === merk) return 0;
  p.setProperty('PRAE_ERINNERT', merk);
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), fertig = {};
  if (o.getSheetByName(APP_TAB_PRAE)) appPraeZeilen_(o).forEach(function (x) {
    if (Number(x.jahr) === jahr && Number(x.monat) === monat && !/zurück/i.test(x.status)) fertig[appNorm_(x.name)] = true;
  });
  var an = appAlleBenutzer_().filter(function (u) {
    return u.aktiv && u.trainerDatei && u.rollen.indexOf('trainer') >= 0 && !fertig[appNorm_(u.name)];
  }).map(function (u) { return u.email; });
  appPushAn_(an, { titel: 'PRAE ' + APP_MONATE[monat - 1] + ' ' + jahr, text: 'Der Monat ist abgeschlossen. Bitte kontrollieren und übermitteln.', url: './#prae', tag: 'prae-erinnerung-' + merk });
  return an.length;
}

/** Darf b beim Termin Zu-/Absagen anderer umtragen? w = Werte der Termin-Zeile. */
function appDarfUmtragen_(o, w, b) {
  if (appHatRolle_(b, 'obmann') && !b.nurLesen) return true;
  if (!appHatRolle_(b, 'trainer') && !appHatRolle_(b, 'spieler')) return false;
  var e = appEinsaetze_(o)[String(w[0]).trim()] || {}, name = appNorm_(b.name);
  var namen = [w[9], e.gefuehrtVon, e.zweit].concat(appListe_(w[10]), e.assistenz || [],
    (appTrainingsFunktionen_(o)[appTrainingsSchluessel_(w[5], String(w[2] || '').trim(), appZeitText_(w[3]))] || []).map(function (x) { return x.name; }));
  return namen.some(function (n) { return n && appNorm_(n) === name; });
}

/**
 * Trainer:in oder Obmann zieht eine Person von „Zusagen“ nach „Absagen“ oder zurück (Basti 21.12.).
 * 0.9.104 (Basti 25.12.): auch für Personen aus dem Kader, die noch nicht geantwortet haben (z. B. weil ein Elternteil Bescheid gibt),
 * und mit antwort 'offen' wieder zurück auf „noch keine Antwort“.
 * a = { id, k (Personen-Schlüssel aus koepfe bzw. pool), antwort: 'zu' | 'ab' | 'offen', grund }. Geht auch nach Trainingsbeginn (bis 14 Tage zurück),
 * weil oft erst in der Halle klar ist, wer da ist. Jede Änderung landet im Tab „App-Protokoll“ und die Person bekommt eine Nachricht.
 */
function appZusageSetzen_(b, a) {
  var antwort = a.antwort === 'zu' || a.antwort === 'ab' ? a.antwort : '', offen = a.antwort === 'offen', id = String(a.id || '').trim(), k = String(a.k || '');
  if ((!antwort && !offen) || !id || !/^[0-9a-f]{24}$/.test(k)) return appFehler_('EINGABE', 'Ungültige Angaben. Bitte neu laden.');
  var grund = antwort === 'ab' && APP_ABSAGE_GRUENDE[a.grund] ? String(a.grund) : '';
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), iso, titel, datumText, termin;
  if (/^T\|/.test(id)) {
    var teile = id.split('|'), kader = teile.slice(2).join('|'), e = appEinsaetze_(o)[id] || {}, name = appNorm_(b.name);
    iso = teile[1]; titel = 'Turnier ' + kader; termin = { id: id, datum: iso, beginn: '', kader: kader };
    var darf = (appHatRolle_(b, 'obmann') && !b.nurLesen) || (appKaderHaupt_(o)[kader] || []).concat([e.gefuehrtVon || ''], e.assistenz || [])
      .some(function (n) { return n && appNorm_(n) === name; });
    if (!darf) return appFehler_('ROLLE', 'Das können nur Trainer:innen dieses Kaders oder der Obmann.');
  } else if (/^V\|/.test(id)) {   // 0.9.109: Teamevent
    var n = appNewsLesen_(o).filter(function (x) { return x.team && 'V|' + x.id === id; })[0];
    if (!n) return appFehler_('EINGABE', 'Teamevent nicht gefunden. Bitte neu laden.');
    if (!appTeameventUmtragen_(o, n, b)) return appFehler_('ROLLE', 'Das können nur Trainer:innen dieser Kader oder der Obmann.');
    iso = n.datum; titel = n.titel; termin = { id: id, datum: iso, beginn: n.von, training: n.titel, kader: n.kader.join(', '), haupt: '' };
  } else {
    var t = appTerminZeile_(o.getSheetByName('Termine'), id);
    if (!t) return appFehler_('EINGABE', 'Termin nicht gefunden. Bitte neu laden.');
    if (!appDarfUmtragen_(o, t.werte, b)) return appFehler_('ROLLE', 'Das können nur Trainer:innen dieses Trainings oder der Obmann.');
    if (String(t.werte[11] || 'geplant') !== 'geplant') return appFehler_('STATUS', 'Dieser Termin ist ' + t.werte[11] + '.');
    termin = appTerminDaten_(t.werte); termin.haupt = String(t.werte[9] || '').trim();
    iso = termin.datum; titel = String(t.werte[5]);
  }
  if (!iso || iso < appIso_(new Date(appHeute_().getTime() - APP_RUECKBLICK_TAGE * 86400000))) return appFehler_('STATUS', 'Umtragen geht bis ' + APP_RUECKBLICK_TAGE + ' Tage nach dem Termin.');
  datumText = appDeText_(appDatum_(iso));
  var lock = LockService.getScriptLock(), z = null, zeile = 0, wort = { zu: 'Zusage', ab: 'Absage', '': 'keine Antwort' };
  lock.waitLock(20000);
  try {
    var s = appZusagenTab_(o);
    appZeilenWerte_(o, APP_TAB_ZUSAGEN, APP_KOPF_ZUSAGEN.length).forEach(function (x, i) {
      if (String(x[0]).trim() === id && appKeyHash_(appPersonKey_(x[4], String(x[3]).trim())) === k) { z = x; zeile = APP.R0 + i; }
    });
    var auto = !z || (z[5] !== 'zu' && z[5] !== 'ab');
    var std = appStandardFuer_(o, termin), zs = appZusagenLesen_(o)[id] || [];
    if (auto) {   // noch keine eigene Antwort: automatisch zugesagt (0.9.67) oder uneingetragen (0.9.104)
      var x = appOhneAntwort_(o, termin, zs).filter(function (y) { return y.h === k; })[0];
      if (!x) return appFehler_('EINGABE', 'Diese Person ist hier nicht (mehr) in der Liste. Bitte neu laden.');
      z = [id, datumText, titel, x.name, x.email, std === 'zu' ? 'zu' : '', '', '', '', false];
      if (!zeile) zeile = Math.max(s.getLastRow() + 1, APP.R0);
    }
    if (offen) {
      if (std === 'zu') return appFehler_('STATUS', 'Hier gilt jede:r ohne eigene Antwort automatisch als zugesagt.');
      if (!z[5]) return { ok: true, antwort: '', text: String(z[3]) + ' hat noch keine Antwort.' };
      // Schnuppergäste und Ehemalige stehen nicht im Kader: Ohne Antwort wären sie aus der Liste verschwunden
      if (!appOhneAntwort_(o, termin, zs.filter(function (y) { return y.zeile !== zeile; })).some(function (y) { return y.h === k; }))
        return appFehler_('STATUS', String(z[3]) + ' gehört nicht zum Kader und kann nur zu- oder abgesagt sein.');
    }
    if (z[5] === antwort) return { ok: true, antwort: antwort, text: String(z[3]) + ' steht schon bei den ' + (antwort === 'zu' ? 'Zusagen.' : 'Absagen.') };
    if (auto) s.getRange(zeile, 1, 1, 5).setValues([z.slice(0, 5)]);
    s.getRange(zeile, 6, 1, 5).setValues([[antwort, offen ? '' : (z[5] ? 'umgetragen' : 'eingetragen') + ' von ' + b.name, new Date(), grund, antwort === 'zu' && z[9] === true]]);
    var p = o.getSheetByName(APP_TAB_PROTOKOLL) || appBlatt_(o, APP_TAB_PROTOKOLL, 'Von Trainer:innen oder Obmann umgetragene Zu- und Absagen (aus der App)', APP_KOPF_PROTOKOLL, [130, 110, 95, 180, 180, 80, 80, 130, 180]);
    p.getRange(Math.max(p.getLastRow() + 1, APP.R0), 1, 1, APP_KOPF_PROTOKOLL.length).setValues([[new Date(), id, datumText, titel, String(z[3]),
      wort[z[5]] + (auto && z[5] ? ' (automatisch)' : ''), wort[antwort], grund ? APP_ABSAGE_GRUENDE[grund] : '', b.name]]);
  } finally {
    lock.releaseLock();
  }
  appCacheNachSchreiben_(b);
  var stand = { zu: 'zugesagt', ab: 'abgesagt', '': 'noch keine Antwort' }[antwort];
  if (z[4] && appEmail_(z[4]) !== b.email) appPushAn_([z[4]], { titel: titel + ' am ' + datumText, text: String(z[3]) + ' wurde von ' + b.name + ' auf „' + stand + '“ gestellt' + (grund ? ' (' + APP_ABSAGE_GRUENDE[grund] + ')' : '') + '.',
    url: './#termine', tag: 'umtragen-' + id });
  return { ok: true, antwort: antwort, text: String(z[3]) + ': ' + stand + (grund ? ' (' + APP_ABSAGE_GRUENDE[grund] + ')' : '') + '. Im Protokoll vermerkt.' };
}

// Social Media (Basti 21.12.): freiwillige Links im eigenen Profil. Nur bekannte Plattformen, ohne Tracking-Parameter; gespeichert je
// Person als Skripteigenschaft SM_<Schlüssel>. Sichtbar wie Name und Gruppe (Einstellung im Profil), Obmann und Trainer:innen immer.
var APP_SOCIAL = [
  { p: 'Instagram', re: /^instagram\.com$/ }, { p: 'TikTok', re: /^(vm\.)?tiktok\.com$/ }, { p: 'Facebook', re: /^(facebook\.com|fb\.com|fb\.me)$/ },
  { p: 'YouTube', re: /^(youtube\.com|youtu\.be)$/ }, { p: 'Snapchat', re: /^snapchat\.com$/ }, { p: 'X', re: /^(x\.com|twitter\.com)$/ },
  { p: 'Threads', re: /^threads\.(net|com)$/ }, { p: 'Twitch', re: /^twitch\.tv$/ }, { p: 'LinkedIn', re: /^([a-z]{2}\.)?linkedin\.com$/ }];

/** Link prüfen und bereinigen → { p, url } oder null. */
function appSocialLink_(roh) {
  var t = String(roh || '').trim();
  if (!t || t.length > 300) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(t)) t = 'https://' + t;
  var m = /^https?:\/\/([a-z0-9.-]+)(\/[^?#\s]*)?(?:\?([^#\s]*))?(?:#\S*)?$/i.exec(t);
  if (!m) return null;
  var host = m[1].toLowerCase().replace(/^(www|m|mobile)\./, ''), pfad = (m[2] || '').replace(/\/+$/, '');
  var pl = APP_SOCIAL.filter(function (x) { return x.re.test(host); })[0];
  if (!pl || pfad.length < 2 || !/^\/[\w.@~+%\/-]+$/.test(pfad)) return null;
  var fb = pl.p === 'Facebook' && /^\/profile\.php$/i.test(pfad) ? /(?:^|&)id=(\d+)/.exec(m[3] || '') : null;
  if (pl.p === 'Facebook' && /^\/profile\.php$/i.test(pfad) && !fb) return null;
  return { p: pl.p, url: 'https://' + (/^(vm\.|fb\.me|youtu\.be|x\.com|[a-z]{2}\.linkedin)/.test(host) ? '' : 'www.') + host + pfad + (fb ? '?id=' + fb[1] : '') };
}
function appSocialLesen_(h) {
  try { var l = JSON.parse(PropertiesService.getScriptProperties().getProperty('SM_' + h) || '[]'); return l.map(appSocialLink_).filter(Boolean); } catch (x) { return []; }
}
function appSocialSetzen_(b, a) {
  if (appIstNurGast_(b)) return appFehler_('ROLLE', 'Für Gäste nicht möglich.');
  var roh = (Array.isArray(a.links) ? a.links : []).map(function (x) { return String(x || '').trim(); }).filter(String);
  if (roh.length > 8) return appFehler_('EINGABE', 'Höchstens 8 Links.');
  var links = [];
  for (var i = 0; i < roh.length; i++) {
    var l = appSocialLink_(roh[i]);
    if (!l) return appFehler_('EINGABE', 'Diesen Link erkenne ich nicht: ' + roh[i].slice(0, 80) + ' – möglich sind ' + APP_SOCIAL.map(function (x) { return x.p; }).join(', ') + '. Bitte den ganzen Link zum Profil einfügen.');
    if (!links.some(function (x) { return x.url === l.url; })) links.push(l);
  }
  var key = 'SM_' + appKeyHash_(appPersonKey_(b.email, b.name)), pr = PropertiesService.getScriptProperties();
  if (links.length) pr.setProperty(key, JSON.stringify(links.map(function (x) { return x.url; })));
  else if (typeof pr.deleteProperty === 'function') pr.deleteProperty(key); else pr.setProperty(key, '[]');
  appCacheNachSchreiben_(b);
  return { ok: true, social: links, text: links.length ? 'Gespeichert: ' + links.map(function (x) { return x.p; }).join(', ') + '.' : 'Alle Social-Media-Links entfernt.' };
}
/** Einmalig: Bastis Instagram-Profil vorbelegen (von ihm so gewünscht). Danach zählt nur noch, was im Profil steht. */
function appSocialStart_(b, h) {
  if (appNorm_(b.name) !== appNorm_('Ibertsberger Sebastian')) return;
  var p = PropertiesService.getScriptProperties();
  if (p.getProperty('SOCIAL_START')) return;
  p.setProperty('SOCIAL_START', '1');
  if (!p.getProperty('SM_' + h)) p.setProperty('SM_' + h, JSON.stringify(['https://www.instagram.com/basti_ib']));
}

// ═════════════════════════════ 0.9.49 Fan-Zugang (Basti 19.12.) ═════════════════════════════
// Fans kommen nur mit einem Fan-QR eines Mitglieds herein (einmalig, 7 Tage). Sie stehen in einem eigenen Tab „App-Fans“ und NICHT in
// „App-Benutzer“ – damit tauchen sie in keiner Mitglieder-, Kader-, Mail- oder Push-Liste auf. Erlaubt sind nur APP_FAN_AKTIONEN (App.gs):
// Spieltage und Livestreams auf Team-Ebene, Instagram, Fanshop. Nie: Namen, Bilder, Chat, Fahrgemeinschaft, Anwesenheit, Social Media.

var APP_TAB_FANS = 'App-Fans', APP_FAN_DOMAIN = 'fan.usce.invalid', APP_FAN_TAGE = 7;
var APP_KOPF_FANS = ['Code (Hash)', 'Fan-ID', 'Name', 'Eingeladen von (E-Mail)', 'Eingeladen von', 'Erstellt', 'Gültig bis', 'Angemeldet am', 'Status', 'Lieblingskader', 'Gesperrt von'];
var APP_FAN_ST = { OFFEN: 'Offen', AKTIV: 'Aktiv', GESPERRT: 'Gesperrt', FOLGT: 'Folgt' };   // 0.9.63: Folgt = weiterer eingelöster Code desselben Fans (gleiche Fan-ID)

function appIstFan_(email) { return new RegExp('@' + APP_FAN_DOMAIN.replace(/\./g, '\\.') + '$').test(String(email || '')); }
function appFanMail_(id) { return String(id).toLowerCase() + '@' + APP_FAN_DOMAIN; }
function appFanTab_(o) {
  return o.getSheetByName(APP_TAB_FANS) || appBlatt_(o, APP_TAB_FANS, 'Fan-Zugänge per QR-Code (aus der App) – nur Team-Ebene',
    APP_KOPF_FANS, [160, 80, 160, 200, 160, 120, 120, 120, 90, 200, 160]);
}
function appFanZeilen_(o) {
  return appZeilenWerte_(o, APP_TAB_FANS, APP_KOPF_FANS.length).map(function (w, i) {
    return { zeile: APP.R0 + i, hash: String(w[0]), id: String(w[1]), name: String(w[2]).trim(), mail: appEmail_(w[3]), von: String(w[4]),
      erstellt: w[5], bis: w[6], seit: w[7], status: String(w[8]), kader: appListe_(w[9]) };
  });
}
/** Aktiver Fan zur internen Adresse f0001@… oder null (gesperrt/gelöscht = sofort draußen). */
function appFanBenutzer_(email) {
  var id = String(email).split('@')[0].toUpperCase();
  var f = appFanZeilen_(SpreadsheetApp.openById(APP.OBMANN_ID)).filter(function (x) { return x.id === id && x.status === APP_FAN_ST.AKTIV; })[0];
  if (!f) return null;
  return { name: f.name, vorname: f.name, email: email, rollen: ['fan'], trainerDatei: '', kader: [], coTrainings: false, spielt: [], mitgliedsId: '',
    sichtbar: APP_SICHTBAR_VORSTAND, unterschrift: '', zeile: 0, fan: { id: id, zeile: f.zeile, lieblinge: f.kader, von: appVorname_(f.von) } };
}
// ── 0.9.63 (Basti 23.12.): Ein Fan folgt Personen – jeder eingelöste Code ist eine davon. Im Kalender stehen die Spiele ihrer Kader. ──
/** Eindeutiger Schlüssel einer Zeile für die App: Fan-ID, bei weiteren Codes mit Zusatz, bei offenen der Anfang des Hashs. */
function appFanSchluessel_(x) {
  return x.status === APP_FAN_ST.FOLGT ? x.id + '-' + appFanFolgeId_(x) : x.id || x.hash.slice(0, 16);
}
function appFanFolgeId_(x) { return appHash_(x.mail + '|' + x.von).slice(0, 12); }
/** Kader der Person, die eingeladen hat (Eltern-Zugang: das Kind, für das der Code erstellt wurde; Trainer:innen: auch ihre Trainerkader). */
function appFanKaderVon_(x) {
  var b = x.mail && !appIstFan_(x.mail) ? appBenutzer_(x.mail) : null;
  if (!b) return [];
  // 0.9.91: reiner Eltern-Zugang heißt oft wie das erste Kind, „spielt“ enthält dann die Kader aller Geschwister → Kader aus der Mitgliederliste
  var kind = appNorm_(b.name) === appNorm_(x.von) && !(b.rollen.length === 1 && appEltern_(b)) ? null : appKinderVon_(b).filter(function (k) { return appNorm_(k.name) === appNorm_(x.von); })[0];
  var l = kind ? kind.kader : b.spielt.concat(appHatRolle_(b, 'trainer') ? b.kader : []);
  return l.filter(function (k, i) { return k && l.indexOf(k) === i; });
}
/** Wem folgt der Fan? Nur Vorname und Kader; „erste“ = damit kam er in die App. */
function appFanFolgt_(o, id) {
  return appFanZeilen_(o).filter(function (x) { return x.id === id && (x.status === APP_FAN_ST.AKTIV || x.status === APP_FAN_ST.FOLGT); }).map(function (x) {
    return { id: appFanFolgeId_(x), name: appVorname_(x.von), kader: appFanKaderVon_(x), erste: x.status === APP_FAN_ST.AKTIV };
  });
}
function appFanAlleKader_(folgt) {
  var l = [];
  folgt.forEach(function (f) { f.kader.forEach(function (k) { if (l.indexOf(k) < 0) l.push(k); }); });
  return l.sort(function (x, y) { return x.localeCompare(y, 'de', { numeric: true }); });
}
/** Neue Fan-ID: fortlaufend und nie doppelt vergeben – sonst würde eine alte Anmeldung nach dem Löschen zu einem anderen Fan passen. Nur unter Sperre aufrufen. */
function appFanNeueId_() {
  var p = PropertiesService.getScriptProperties(), nr = Number(p.getProperty('FAN_NR') || 0) + 1;
  p.setProperty('FAN_NR', String(nr));
  return 'F' + ('000' + nr).slice(-Math.max(4, String(nr).length));
}
/** Ansicht „Fan“ der App-Betreuung (Admin): eigener Fan-Zugang, der mit dem eigenen Profil verknüpft ist. Entsteht beim ersten Öffnen. null = gesperrt. */
function appFanSelbst_(b) {
  var key = appHash_(b.email).slice(0, 16), o = SpreadsheetApp.openById(APP.OBMANN_ID);
  var finde = function () { var id = appJsonProp_('FAN_SELBST')[key]; return id ? appFanZeilen_(o).filter(function (x) { return x.id === id && x.status !== APP_FAN_ST.FOLGT; })[0] : null; };
  var f = finde();
  if (!f) {
    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      f = finde();
      if (!f) {
        var s = appFanTab_(o), id = appFanNeueId_(), jetzt = new Date(), alle = appJsonProp_('FAN_SELBST');
        // 0.9.91: Mama/Papa folgt dem Kind, nicht sich selbst
        var el = appEltern_(b), kind = el && appMitgliederAlle_(o).liste.filter(function (m) { return m.id === el.kinder[0].id; })[0];
        s.getRange(Math.max(s.getLastRow() + 1, APP.R0), 1, 1, APP_KOPF_FANS.length).setValues([['', id, appFanText_(el ? el.name : b.vorname || b.name), b.email, kind ? kind.nachname + ' ' + kind.vorname : b.name, jetzt, jetzt, jetzt, APP_FAN_ST.AKTIV, '', '']]);
        alle[key] = id; appJsonPropSetzen_('FAN_SELBST', alle);
        f = finde();
      }
    } finally { lock.releaseLock(); }
  }
  var fan = f ? appFanBenutzer_(appFanMail_(f.id)) : null;
  if (fan) fan.fan.selbst = true;
  return fan;
}
/** Weiteren Fan-Code einlösen: Der Fan folgt damit noch jemandem. */
function appFanFolgen_(b, a) {
  if (!b.fan) return appFehler_('ROLLE', 'Nur für Fans.');
  if (!appEinladungRate_(a.code)) return appFehler_('ZU_OFT', 'Zu viele Versuche. Bitte in ein paar Minuten nochmals.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), lock = LockService.getScriptLock(), f;
  lock.waitLock(20000);
  try {
    f = appFanCode_(o, a.code);
    if (!f) return appFehler_('EINLADUNG', 'Dieser Fan-Code ist ungültig, abgelaufen oder schon verwendet. Bitte um einen neuen.');
    if (appFanZeilen_(o).some(function (x) { return x.id === b.fan.id && x.mail === f.mail && x.von === f.von; })) return appFehler_('EINGABE', appVorname_(f.von) + ' folgst du schon.');
    appFanTab_(o).getRange(f.zeile, 1, 1, APP_KOPF_FANS.length).setValues([['', b.fan.id, appFanText_(b.name), f.mail, f.von, f.erstellt, f.bis, new Date(), APP_FAN_ST.FOLGT, '', '']]);
  } finally { lock.releaseLock(); }
  if (!b.fan.selbst) appPushAn_([f.mail], { titel: 'Neuer Fan: ' + b.name, text: 'Hat deinen Fan-Code verwendet.', url: './#profil', tag: 'fan-' + b.fan.id });
  var kader = appFanKaderVon_(f);
  return { ok: true, text: 'Du folgst jetzt ' + appVorname_(f.von) + (kader.length ? ' (' + kader.join(', ') + ')' : '') + '.' };
}
/** Einer Person nicht mehr folgen. Die erste bleibt: Mit ihrem Code kam der Fan in die App. */
function appFanEntfolgen_(b, a) {
  if (!b.fan) return appFehler_('ROLLE', 'Nur für Fans.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var f = appFanZeilen_(o).filter(function (x) { return x.id === b.fan.id && x.status === APP_FAN_ST.FOLGT && appFanFolgeId_(x) === String(a.id || ''); })[0];
    if (!f) return appFehler_('EINGABE', 'Nicht gefunden – bitte neu laden.');
    appFanTab_(o).deleteRow(f.zeile);
    return { ok: true, text: 'Du folgst ' + appVorname_(f.von) + ' nicht mehr.' };
  } finally { lock.releaseLock(); }
}
function appFanDarfEinladen_(b) { return !b.fan && !appIstNurGast_(b) && !(b.mitgliedsId && appGesperrtInaktiv_(b)); }

/** Mitglied erstellt einen Fan-QR: gilt für eine Person und 7 Tage. Beliebig viele Fans und Codes je Mitglied (Basti 22.12.). */
function appFanQr_(b) {
  if (!appFanDarfEinladen_(b)) return appFehler_('ROLLE', 'Nur Vereinsmitglieder können Fans einladen.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), token = appZufallsToken_(), jetzt = new Date(), bis = new Date(jetzt.getTime() + APP_FAN_TAGE * 86400000);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var s = appFanTab_(o), zeilen = appFanZeilen_(o);
    for (var i = zeilen.length - 1; i >= 0; i--) {   // abgelaufene, nie benutzte Codes aufräumen
      if (zeilen[i].status === APP_FAN_ST.OFFEN && !(zeilen[i].bis instanceof Date && zeilen[i].bis >= jetzt)) { s.deleteRow(zeilen[i].zeile); zeilen.splice(i, 1); }
    }
    var z = Math.max(s.getLastRow() + 1, APP.R0);
    s.getRange(z, 1, 1, APP_KOPF_FANS.length).setValues([[appHash_(token), '', '', b.email, b.name, jetzt, bis, '', APP_FAN_ST.OFFEN, '', '']]);
  } finally { lock.releaseLock(); }
  return { ok: true, art: 'fan', link: APP.APP_URL + '#fan=' + token, gueltigBis: bis.toISOString(), text: 'Fan-Code erstellt. Er gilt für eine Person und ' + APP_FAN_TAGE + ' Tage.' };
}
function appFanCode_(o, code) {
  code = String(code || '').replace(/[^a-f0-9]/gi, '');
  if (code.length < 32) return null;
  var h = appHash_(code), jetzt = new Date();
  return appFanZeilen_(o).filter(function (x) { return x.hash === h && x.status === APP_FAN_ST.OFFEN && x.bis instanceof Date && x.bis >= jetzt; })[0] || null;
}
function appFanPruefen_(a) {
  if (!appEinladungRate_(a.code)) return appFehler_('ZU_OFT', 'Zu viele Versuche. Bitte in ein paar Minuten nochmals.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), f = appFanCode_(o, a.code);
  if (!f) return appFehler_('EINLADUNG', 'Dieser Fan-Code ist ungültig, abgelaufen oder schon verwendet. Bitte um einen neuen.');
  return { ok: true, von: appVorname_(f.von), kader: appFanKaderVon_(f), kaderListe: appFanKaderListe_(o) };
}
function appFanEinloesen_(a) {
  if (!appEinladungRate_(a.code)) return appFehler_('ZU_OFT', 'Zu viele Versuche. Bitte in ein paar Minuten nochmals.');
  var name = appText_(a.name, 40);
  if (!name) return appFehler_('EINGABE', 'Bitte einen Namen eingeben.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), lock = LockService.getScriptLock(), f, id;
  var kader = appFanKaderPruefen_(o, a.kader);
  lock.waitLock(30000);
  try {
    f = appFanCode_(o, a.code);
    if (!f) return appFehler_('EINLADUNG', 'Dieser Fan-Code ist ungültig, abgelaufen oder schon verwendet. Bitte um einen neuen.');
    id = appFanNeueId_();
    appFanTab_(o).getRange(f.zeile, 1, 1, APP_KOPF_FANS.length).setValues([['', id, appFanText_(name), f.mail, f.von, f.erstellt, f.bis, new Date(), APP_FAN_ST.AKTIV, kader.join(', '), '']]);
  } finally { lock.releaseLock(); }
  var mail = appFanMail_(id), sz = appSitzungAnlegen_(mail, a.geraet), b = appFanBenutzer_(mail);
  appPushAn_([f.mail], { titel: 'Neuer Fan: ' + name, text: 'Hat deinen Fan-Code verwendet.', url: './#profil', tag: 'fan-' + id });
  return { ok: true, token: sz.token, ablauf: sz.ablauf.toISOString(), benutzer: appProfil_(b), text: 'Willkommen, ' + name + '!' };
}
/** Text im Sheet nie als Formel. */
function appFanText_(t) { return appOhneFormel_(t); }
function appFanKaderListe_(o) { return Object.keys(appBekannteKader_(o)).sort(function (x, y) { return x.localeCompare(y, 'de', { numeric: true }); }); }
function appFanKaderPruefen_(o, wahl) {
  var da = appBekannteKader_(o);
  return (Array.isArray(wahl) ? wahl : []).map(String).filter(function (k, i, l) { return da[k] && l.indexOf(k) === i; }).slice(0, 30);
}

/** Alles für die Fan-Ansicht: Spieltage der Saison und Livestreams. Bewusst ohne Personen, interne IDs, Buffet und Vereinsfeste. */
function appFan_(b) {
  if (!b.fan) return appFehler_('ROLLE', 'Nur für Fans.');
  var hIso = appIso_(appHeute_()), key = 'fan:daten:' + hIso, d = appCacheLesen_(key);
  if (!d) {
    var o = SpreadsheetApp.openById(APP.OBMANN_ID), live = appLiveLinks_(), ab = appSaisonBeginn_(appHeute_()), bis = new Date(ab.getFullYear() + 1, 7, 31);
    d = { kaderListe: appFanKaderListe_(o), spieltage: appJkDaten_(o).filter(function (j) { return j.kader && j.d >= ab && j.d <= bis; }).map(function (j) {
      var iso = appIso_(j.d), ort = j.ort || appSpieltagOrt_(j.bezeichnung), kader = appListe_(j.kader), links = {};
      kader.forEach(function (k) { var u = live[appLiveSchluessel_(iso, k)]; if (u) links[k] = u; });
      return { datum: iso, beginn: j.beginn || '', kader: kader, bezeichnung: (j.gegner ? 'gegen ' + j.gegner + (/^(turnier|spieltag)?$/i.test(j.bezeichnung) ? '' : ' · ') : '') + (j.gegner && /^(turnier|spieltag)$/i.test(j.bezeichnung) ? '' : j.bezeichnung), ort: ort, heim: appIstHeimOrt_(ort), live: links };
    }).sort(function (x, y) { return (x.datum + x.beginn).localeCompare(y.datum + y.beginn); }) };
    appCacheSchreiben_(key, d, 300);
  }
  // 0.9.63: Lieblingskader = Kader der Personen, denen der Fan folgt; nur wenn dort nichts steht, gilt die frühere eigene Auswahl
  var folgt = appFanFolgt_(SpreadsheetApp.openById(APP.OBMANN_ID), b.fan.id), kader = appFanAlleKader_(folgt);
  return { ok: true, heute: hIso, kaderListe: d.kaderListe, spieltage: d.spieltage, lieblinge: kader.length ? kader : b.fan.lieblinge, folgt: folgt, selbst: !!b.fan.selbst, name: b.name, von: b.fan.von, bild: appBildLesen_(appPersonKey_(b.email, b.name)), stand: new Date().toISOString() };
}
function appFanKader_(b, a) {
  if (!b.fan) return appFehler_('ROLLE', 'Nur für Fans.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), kader = appFanKaderPruefen_(o, a.kader), lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var f = appFanZeilen_(o).filter(function (x) { return x.id === b.fan.id && x.status !== APP_FAN_ST.FOLGT; })[0];
    if (!f) return appFehler_('SITZUNG', 'Kein Zugang mehr.');
    appFanTab_(o).getRange(f.zeile, 10).setValue(kader.join(', '));
  } finally { lock.releaseLock(); }
  return { ok: true, lieblinge: kader, text: 'Gespeichert.' };
}
/** Fan löscht den eigenen Zugang samt Namen und Foto. */
function appFanAustreten_(b) {
  if (!b.fan) return appFehler_('ROLLE', 'Nur für Fans.');
  appFanEntfernen_(b.fan.id);
  return { ok: true, text: 'Dein Fan-Zugang ist gelöscht.' };
}
function appFanEntfernen_(id) {
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), lock = LockService.getScriptLock(), mail = appFanMail_(id), f;
  lock.waitLock(20000);
  try {
    var weg = appFanZeilen_(o).filter(function (x) { return x.id === id; });   // 0.9.63: samt allen weiteren Codes, von unten nach oben
    f = weg[0];
    weg.reverse().forEach(function (x) { appFanTab_(o).deleteRow(x.zeile); });
    var p = PropertiesService.getScriptProperties(), tok = p.getProperty('icsTok:' + mail);
    if (tok) { p.deleteProperty('ics:' + appHash_(tok)); p.deleteProperty('icsTok:' + mail); }
    var s = appTab_(APP.TAB_SITZUNGEN), n = s.getLastRow() - APP.R0 + 1;
    if (n > 0) {
      var w = s.getRange(APP.R0, 2, n, 1).getValues();
      for (var i = w.length - 1; i >= 0; i--) if (w[i][0] === mail) s.deleteRow(APP.R0 + i);
    }
  } finally { lock.releaseLock(); }
  if (f) appBildEntfernen_(appKeyHash_(appPersonKey_(mail, f.name)));
}
/** Eigene Fans und offene Codes; in der Ansicht Obmann alle (mit einladender Person). */
function appFanListe_(b, a) {
  if (!appFanDarfEinladen_(b)) return appFehler_('ROLLE', 'Nur für Vereinsmitglieder.');
  var alle = a.ansicht === 'obmann' && appHatRolle_(b, 'obmann'), jetzt = new Date();
  var liste = appFanZeilen_(SpreadsheetApp.openById(APP.OBMANN_ID)).filter(function (x) {
    return (alle || x.mail === b.email) && (x.status !== APP_FAN_ST.OFFEN || (x.bis instanceof Date && x.bis >= jetzt));
  }).map(function (x) {
    return { id: appFanSchluessel_(x), k: x.id ? appKeyHash_(appPersonKey_(appFanMail_(x.id), x.name)) : '', name: x.name, status: x.status, von: alle ? x.von : '', bis: x.bis instanceof Date ? x.bis.toISOString() : '', seit: x.seit instanceof Date ? x.seit.toISOString() : '' };
  });
  return { ok: true, alle: alle, liste: liste, kannAendern: !b.nurLesen, stand: new Date().toISOString() };
}
/** Sperren (eigene Fans; Obmann alle), entsperren und löschen (nur Obmann), offenen Code zurückziehen. */
function appFanStatus_(b, a) {
  if (!appFanDarfEinladen_(b)) return appFehler_('ROLLE', 'Nur für Vereinsmitglieder.');
  var obmann = appHatRolle_(b, 'obmann') && !b.nurLesen, id = String(a.id || ''), art = String(a.art || '');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID);
  var f = appFanZeilen_(o).filter(function (x) { return id && appFanSchluessel_(x) === id && (obmann || x.mail === b.email); })[0];
  if (!f) return appFehler_('EINGABE', 'Nicht gefunden – bitte neu laden.');
  if (art === 'loeschen' && f.id && f.status !== APP_FAN_ST.FOLGT) {
    if (!obmann) return appFehler_('ROLLE', 'Löschen kann nur der Obmann.');
    appFanEntfernen_(f.id);
    return { ok: true, text: f.name + ' gelöscht.' };
  }
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var s = appFanTab_(o);
    f = appFanZeilen_(o).filter(function (x) { return appFanSchluessel_(x) === id; })[0];
    if (!f) return appFehler_('EINGABE', 'Nicht gefunden – bitte neu laden.');
    if (art === 'zurueckziehen' && f.status === APP_FAN_ST.OFFEN) { s.deleteRow(f.zeile); return { ok: true, text: 'Fan-Code zurückgezogen.' }; }
    if (art === 'entfernen' && f.status === APP_FAN_ST.FOLGT) { s.deleteRow(f.zeile); return { ok: true, text: f.name + ' folgt ' + (f.mail === b.email ? 'dir' : appVorname_(f.von)) + ' nicht mehr.' }; }   // 0.9.63
    if (art === 'sperren' && f.status === APP_FAN_ST.AKTIV) {
      s.getRange(f.zeile, 9).setValue(APP_FAN_ST.GESPERRT); s.getRange(f.zeile, 11).setValue(b.name);
      return { ok: true, text: f.name + ' gesperrt.' };
    }
    if (art === 'entsperren' && f.status === APP_FAN_ST.GESPERRT) {
      if (!obmann) return appFehler_('ROLLE', 'Entsperren kann nur der Obmann.');
      s.getRange(f.zeile, 9).setValue(APP_FAN_ST.AKTIV); s.getRange(f.zeile, 11).setValue('');
      return { ok: true, text: f.name + ' ist wieder freigegeben.' };
    }
  } finally { lock.releaseLock(); }
  return appFehler_('EINGABE', 'Das geht bei diesem Eintrag nicht – bitte neu laden.');
}

// ═════════════════════════════ 0.9.49 Instagram (Basti 19.12.) ═════════════════════════════
// Offizielle Instagram API, zwei Arten von Token (am Anfang erkennbar): „Unified Login“ (neue Meta-Apps, graph.facebook.com, 0.9.51) und das
// ältere „Instagram Login“ (IG…, graph.instagram.com). Liest nur die eigenen Beiträge des Vereinskontos. Skripteigenschaft INSTAGRAM_TOKEN trägt
// Basti selbst ein (nie im Code oder Chat). Stündlich (AppViertelstunde) kommen die letzten 30 Beiträge in den Tab „App-Instagram“, die Bilder in den
// Vereins-Drive „App Instagram“ (privat; Geräte der Mitglieder und Fans reden dadurch nicht mit Meta). Der Tab spiegelt Instagram: Was dort gelöscht
// wird, verschwindet auch hier. Haken „Zeigen“ weg = in der App ausgeblendet. Das ältere Token gilt 60 Tage und wird wöchentlich verlängert.
// Das neue läuft in der Regel nicht ab; hat es doch ein Ablaufdatum, bekommt der Obmann 10 Tage vorher eine Nachricht.

var APP_TAB_INSTA = 'App-Instagram', APP_INSTA_ORDNER = 'App Instagram', APP_INSTA_API = 'https://graph.instagram.com/', APP_INSTA_API_NEU = 'https://graph.facebook.com/', APP_INSTA_KONTO = 'usc_eugendorf_volleyball', APP_INSTA_VERSION = 'v26.0';
var APP_KOPF_INSTA = ['Zeigen', 'ID', 'Zeit', 'Art', 'Text', 'Link', 'Bild (Datei-ID)'];
var APP_INSTA = { ANZAHL: 30, BILDER_JE_LAUF: 12, MINUTEN: 60, NEWS_TAGE: 3, ERNEUERN_TAGE: 7, WARNEN_TAGE: 10, STORYS: 20, STORY_MINUTEN: 15 };

function appInstaToken_() { return String(PropertiesService.getScriptProperties().getProperty('INSTAGRAM_TOKEN') || '').trim(); }
function appInstaUnified_() { return !/^IG/.test(appInstaToken_()); }
/** Fehlertexte von UrlFetchApp enthalten die Adresse samt Token – vor jedem Protokollieren entfernen. */
function appInstaOhneToken_(t) {
  var tok = appInstaToken_(); t = String(t);
  if (tok) t = t.split(tok).join('***');
  return t.replace(/(access|input)_token=[^&\s"']+/g, '$1_token=***');
}
function appInstaFaellig_() {
  if (!appInstaToken_()) return false;
  return Date.now() - Number(appJsonProp_('INSTAGRAM_STAND').versuch || 0) > (APP_INSTA.MINUTEN - 1) * 60000;
}
function appInstaHolen_(pfad, werte) {
  var q = Object.keys(werte).map(function (k) { return k + '=' + encodeURIComponent(werte[k]); }).concat('access_token=' + encodeURIComponent(appInstaToken_())).join('&');
  var r = UrlFetchApp.fetch((appInstaUnified_() ? APP_INSTA_API_NEU : APP_INSTA_API) + pfad + '?' + q, { muteHttpExceptions: true }), d = null;
  try { d = JSON.parse(r.getContentText()); } catch (x) { d = null; }
  if (r.getResponseCode() !== 200 || !d || d.error) {
    var e = new Error('Instagram meldet: ' + appInstaOhneToken_(d && d.error && d.error.message || 'HTTP ' + r.getResponseCode()).slice(0, 160));
    e.zugang = !!(d && d.error && Number(d.error.code) === 190);   // 190 = Token ungültig/abgelaufen
    throw e;
  }
  return d;
}

/** Unified Login: Das Token kennt mehrere Konten – die ID des Vereinskontos suchen (wird gemerkt). */
function appInstaKonto_() {
  var pfad = APP_INSTA_VERSION + '/me/assigned_instagram_accounts', l = appInstaHolen_(pfad, { fields: 'id,username' }).data || [];
  var k = l.filter(function (x) { return String(x.username || '').toLowerCase() === APP_INSTA_KONTO; })[0];
  if (!k && l.length === 1 && !l[0].username) k = l[0];
  if (!k || !/^\d+$/.test(String(k.id))) throw new Error(l.length ? 'Das Token gehört nicht zu @' + APP_INSTA_KONTO + '. Bitte bei Meta mit dem Vereinsaccount anmelden.' : 'Das Token hat keinen Zugriff auf ein Instagram-Konto. Bitte bei Meta neu erzeugen und dabei den Vereinsaccount freigeben.');
  return String(k.id);
}
/** Unified Login: Ablaufdatum (0 = läuft nicht ab, null = Meta verrät es nicht). */
function appInstaAblauf_() {
  try { var e = appInstaHolen_('debug_token', { input_token: appInstaToken_() }).data; return e && e.expires_at !== undefined ? Number(e.expires_at) * 1000 : null; }
  catch (x) { console.error('Instagram-Ablauf: ' + appInstaOhneToken_(x.message)); return null; }
}

/** Beiträge abholen. Fehler werden gemerkt; bei ungültigem Zugang bekommt der Obmann einmal eine Nachricht. */
function appInstaAbholen_() {
  var st = appJsonProp_('INSTAGRAM_STAND'), kennung = appHash_(appInstaToken_()).slice(0, 12), jetzt = Date.now();
  if (st.kennung !== kennung) st = { kennung: kennung, erneuert: jetzt };   // neues Token eingetragen
  st.versuch = jetzt;
  appJsonPropSetzen_('INSTAGRAM_STAND', st);
  try {
    var neu = appInstaUnified_();
    if (neu && jetzt - Number(st.geprueft || 0) > APP_INSTA.ERNEUERN_TAGE * 86400000) { st.geprueft = jetzt; st.bis = appInstaAblauf_(); }
    if (neu && st.bis && !st.gewarnt && st.bis - jetzt < APP_INSTA.WARNEN_TAGE * 86400000) {
      st.gewarnt = true;
      appObmannInfo_({ art: 'info', titel: 'Instagram-Zugang läuft ab', text: 'Am ' + Utilities.formatDate(new Date(st.bis), 'Europe/Vienna', 'dd.MM.yyyy') + ' endet der Zugang. Bitte ein neues Token eintragen (Anleitung).', tag: 'insta-zugang' });
    }
    if (neu && !st.konto) st.konto = appInstaKonto_();
    if (!neu && jetzt - Number(st.erneuert || 0) > APP_INSTA.ERNEUERN_TAGE * 86400000) {
      try {
        var t = appInstaHolen_('refresh_access_token', { grant_type: 'ig_refresh_token' });
        if (t.access_token) {
          PropertiesService.getScriptProperties().setProperty('INSTAGRAM_TOKEN', t.access_token);
          st.kennung = appHash_(String(t.access_token).trim()).slice(0, 12); st.erneuert = jetzt; st.bis = jetzt + Number(t.expires_in || 0) * 1000;
          appJsonPropSetzen_('INSTAGRAM_STAND', st);
        }
      } catch (x) { if (x.zugang) throw x; console.error('Instagram-Token verlängern: ' + appInstaOhneToken_(x.message)); }
    }
    var d = appInstaHolen_(APP_INSTA_VERSION + '/' + (neu ? st.konto : 'me') + '/media', { fields: 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp', limit: APP_INSTA.ANZAHL });
    var n = appInstaSpeichern_(Array.isArray(d.data) ? d.data : []);
    st.am = jetzt; st.anzahl = n.gesamt; delete st.fehler; delete st.gemeldet;
    appJsonPropSetzen_('INSTAGRAM_STAND', st);
    return n;
  } catch (x) {
    st.fehler = appInstaOhneToken_(x && x.message || x).slice(0, 200);
    var melden = x.zugang && !st.gemeldet;
    if (melden) st.gemeldet = true;
    appJsonPropSetzen_('INSTAGRAM_STAND', st);
    if (melden) appObmannInfo_({ art: 'info', titel: 'Instagram-Zugang erneuern', text: 'Instagram lässt die App nicht mehr lesen. Bitte ein neues Token eintragen (Anleitung).', tag: 'insta-zugang' });
    throw x;
  }
}
function appInstaTab_(o) {
  return o.getSheetByName(APP_TAB_INSTA) || appBlatt_(o, APP_TAB_INSTA, 'Beiträge vom Vereinskonto – Haken „Zeigen“ entfernen blendet einen Beitrag in der App aus',
    APP_KOPF_INSTA, [70, 160, 130, 130, 420, 240, 240]);
}
function appInstaZeilen_(o) {
  return appZeilenWerte_(o, APP_TAB_INSTA, APP_KOPF_INSTA.length).filter(function (w) { return w[1]; }).map(function (w) {
    return { zeigen: w[0] !== false, id: String(w[1]), zeit: w[2] instanceof Date ? w[2].toISOString() : String(w[2]), art: String(w[3]), text: String(w[4]).trim(), link: String(w[5]), bild: String(w[6]) };
  });
}
function appInstaSpeichern_(posts) {
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), alt = {}, bilder = 0, neu = 0;
  posts = posts.filter(function (p) { return p && /^\d+$/.test(String(p.id)) && /^https:\/\/(www\.)?instagram\.com\//.test(String(p.permalink || '')) && !isNaN(new Date(p.timestamp)); });
  if (!posts.length) return { gesamt: appInstaZeilen_(o).length, neu: 0 };   // leere Antwort: nichts anfassen
  appInstaZeilen_(o).forEach(function (z) { alt[z.id] = z; });
  // Bilder vor dem Sperren laden (dauert)
  var zeilen = posts.map(function (p) {
    var a = alt[p.id], bild = a ? a.bild : '', url = p.media_type === 'VIDEO' ? p.thumbnail_url : (p.media_url || p.thumbnail_url);
    if (!a) neu++;
    if (!bild && url && /^https:\/\//.test(url) && bilder < APP_INSTA.BILDER_JE_LAUF) {
      bilder++;
      try { bild = appInstaBildSichern_(String(p.id), url); } catch (x) { console.error('Instagram-Bild ' + p.id + ': ' + appInstaOhneToken_(x && x.message || x)); }
    }
    return [true, String(p.id), new Date(p.timestamp), p.media_type === 'VIDEO' ? 'Video' : p.media_type === 'CAROUSEL_ALBUM' ? 'Album' : 'Bild', appFanText_(String(p.caption || '').slice(0, 2200)), p.permalink, bild];
  });
  var weg = Object.keys(alt).filter(function (id) { return !posts.some(function (p) { return String(p.id) === id; }); });
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var s = appInstaTab_(o), da = {};
    appInstaZeilen_(o).forEach(function (z) { da[z.id] = z.zeigen; });   // Haken frisch lesen
    zeilen.forEach(function (z) { if (da[z[1]] === false) z[0] = false; });
    s.getRange(APP.R0, 2, zeilen.length, 1).setNumberFormat('@');   // 17-stellige IDs dürfen keine Zahl werden …
    s.getRange(APP.R0, 5, zeilen.length, 1).setNumberFormat('@');   // … und ein Text wie „3:0“ keine Uhrzeit
    var alteLaenge = s.getLastRow() - APP.R0 + 1;
    s.getRange(APP.R0, 1, zeilen.length, APP_KOPF_INSTA.length).setValues(zeilen);
    s.getRange(APP.R0, 1, zeilen.length, 1).insertCheckboxes();
    for (var i = alteLaenge; i > zeilen.length; i--) s.deleteRow(APP.R0 + i - 1);
  } finally { lock.releaseLock(); }
  weg.forEach(function (id) { if (alt[id].bild) try { DriveApp.getFileById(alt[id].bild).setTrashed(true); } catch (x) { /* schon weg */ } });
  CacheService.getScriptCache().remove('insta:liste');
  return { gesamt: zeilen.length, neu: neu, bilder: bilder, entfernt: weg.length };
}
function appInstaBildSichern_(id, url) {
  var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true }), bl = r.getBlob();
  if (r.getResponseCode() !== 200 || !/^image\//.test(bl.getContentType() || '')) throw new Error('nicht geladen (HTTP ' + r.getResponseCode() + ')');
  var it = DriveApp.getFoldersByName(APP_INSTA_ORDNER), ordner = it.hasNext() ? it.next() : DriveApp.createFolder(APP_INSTA_ORDNER);
  return ordner.createFile(bl.setName('instagram-' + id + '.jpg')).getId();
}
// ── 0.9.82 Storys (Basti 24.12.) ──
// Alle 15 Minuten die laufenden Storys des Vereinskontos. Sie gelten 24 Stunden, darum kein eigener Tab: die Liste steht in der Skripteigenschaft
// INSTAGRAM_STORYS { versuch, am, fehler, liste }, die Bilder liegen bis zum Ablauf im Ordner „App Instagram“ und kommen dann in den Papierkorb.
// Meta liefert keine Live-Videos und keine weitergeteilten Storys. Fehler hier (z. B. fehlende Berechtigung) stören die Beiträge nicht.
var APP_STORY_MS = 24 * 3600000;
function appInstaStorysFaellig_() {
  if (!appInstaToken_()) return false;
  var s = appJsonProp_('INSTAGRAM_STORYS');
  return Date.now() - Number(s.versuch || 0) > ((s.fehler ? APP_INSTA.MINUTEN : APP_INSTA.STORY_MINUTEN) - 1) * 60000;   // nach einem Fehler nur stündlich
}
function appInstaStorysAbholen_() {
  var alt = appJsonProp_('INSTAGRAM_STORYS'), st = appJsonProp_('INSTAGRAM_STAND'), jetzt = Date.now(), neu = appInstaUnified_(), bilder = 0;
  var liste = Array.isArray(alt.liste) ? alt.liste : [], fehler = '';
  if (neu && (!st.konto || st.kennung !== appHash_(appInstaToken_()).slice(0, 12))) return { gesamt: 0, wartet: true };   // Konto-ID kommt vom Abruf der Beiträge
  var da = {}; liste.forEach(function (z) { da[z.id] = z; });
  var frisch = liste;
  try {
    var d = appInstaHolen_(APP_INSTA_VERSION + '/' + (neu ? st.konto : 'me') + '/stories', { fields: 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp', limit: APP_INSTA.STORYS });
    if (!Array.isArray(d.data)) throw new Error('Instagram: unerwartete Antwort');
    frisch = d.data.filter(function (p) { return p && /^\d+$/.test(String(p.id)) && !isNaN(new Date(p.timestamp)); }).slice(0, APP_INSTA.STORYS).map(function (p) {
      var a = da[p.id], bild = a ? a.bild : '', url = p.media_type === 'VIDEO' ? p.thumbnail_url : (p.media_url || p.thumbnail_url);
      if (!bild && url && /^https:\/\//.test(url) && bilder < APP_INSTA.BILDER_JE_LAUF) {
        bilder++;
        try { bild = appInstaBildSichern_('story-' + p.id, url); } catch (x) { console.error('Instagram-Story ' + p.id + ': ' + appInstaOhneToken_(x && x.message || x)); }
      }
      return { id: String(p.id), zeit: new Date(p.timestamp).toISOString(), art: p.media_type === 'VIDEO' ? 'Video' : 'Bild', text: String(p.caption || '').slice(0, 120),
        link: /^https:\/\/(www\.)?instagram\.com\//.test(String(p.permalink || '')) ? String(p.permalink) : 'https://www.instagram.com/stories/' + APP_INSTA_KONTO + '/', bild: bild };
    });
  } catch (x) { fehler = appInstaOhneToken_(x && x.message || x).slice(0, 200); }
  var bleibt = frisch.filter(function (z) { return jetzt - Date.parse(z.zeit) < APP_STORY_MS; }), ids = bleibt.map(function (z) { return z.id; });
  var stand = { versuch: jetzt, am: fehler ? alt.am || 0 : jetzt, liste: bleibt };
  if (fehler) stand.fehler = fehler;
  appJsonPropSetzen_('INSTAGRAM_STORYS', stand);
  liste.concat(frisch).forEach(function (z) { if (z.bild && ids.indexOf(z.id) < 0) try { DriveApp.getFileById(z.bild).setTrashed(true); } catch (x) { /* schon weg */ } });
  if (fehler) throw new Error(fehler);
  return { gesamt: bleibt.length, bilder: bilder };
}
/** Laufende Storys, älteste zuerst (so spielt sie auch Instagram ab). */
function appInstaStorys_() {
  var l = appJsonProp_('INSTAGRAM_STORYS').liste;
  return (Array.isArray(l) ? l : []).filter(function (z) { return Date.now() - Date.parse(z.zeit) < APP_STORY_MS; }).sort(function (x, y) { return x.zeit.localeCompare(y.zeit); });
}
/** Sichtbare Beiträge, neueste zuerst (10 Minuten zwischengespeichert). */
function appInstaListe_(o) {
  var l = appCacheLesen_('insta:liste');
  if (!l) {
    l = appInstaZeilen_(o || SpreadsheetApp.openById(APP.OBMANN_ID)).filter(function (z) { return z.zeigen; }).sort(function (x, y) { return y.zeit.localeCompare(x.zeit); });
    appCacheSchreiben_('insta:liste', l, 600);
  }
  return l;
}
function appInstagram_(b, a) {
  if (appIstNurGast_(b)) return appFehler_('ROLLE', 'Für Gäste nicht möglich.');
  var r = { ok: true, beitraege: appInstaListe_().map(function (z) { return { id: z.id, zeit: z.zeit, art: z.art, text: z.text, link: z.link, bild: !!z.bild }; }), stand: new Date().toISOString(),
    storys: appInstaStorys_().map(function (z) { return { id: z.id, zeit: z.zeit, art: z.art, text: z.text, link: z.link, bild: !!z.bild }; }) };   // 0.9.82
  if (a.ansicht === 'obmann' && appHatRolle_(b, 'obmann')) {
    var st = appJsonProp_('INSTAGRAM_STAND');
    r.einrichtung = { token: !!appInstaToken_(), am: st.am ? new Date(st.am).toISOString() : '', fehler: st.fehler || '', storys: appJsonProp_('INSTAGRAM_STORYS').fehler || '' };
  }
  return r;
}
function appInstaBild_(b, a) {
  if (appIstNurGast_(b)) return appFehler_('ROLLE', 'Für Gäste nicht möglich.');
  var passt = function (x) { return x.id === String(a.id || '') && x.bild; }, z = appInstaStorys_().filter(passt)[0] || appInstaListe_().filter(passt)[0];
  if (!z) return appFehler_('EINGABE', 'Unbekanntes Bild.');
  try {
    var bl = DriveApp.getFileById(z.bild).getBlob(), by = bl.getBytes();
    if (by.length > 4000000) return appFehler_('DATEI', 'Bild zu groß.');
    return { ok: true, id: z.id, bild: 'data:' + bl.getContentType() + ';base64,' + Utilities.base64Encode(by) };
  } catch (x) { return appFehler_('DATEI', 'Bild nicht gefunden.'); }
}
/** 0.9.82 (Basti 24.12.): Auf Start nur noch EIN Hinweis auf den neuesten Beitrag, 3 Tage lang. Die Beiträge selbst stehen im Reiter Instagram. */
function appInstaNews_(o) {
  var ab = new Date(Date.now() - APP_INSTA.NEWS_TAGE * 86400000).toISOString();
  return appInstaListe_(o).filter(function (z) { return z.zeit >= ab; }).slice(0, 1).map(function (z) {
    return { id: 'IG|' + z.id, art: 'insta', titel: 'Neuer Beitrag auf Instagram', datum: appIso_(new Date(z.zeit)), text: 'Im Reiter Instagram ansehen', url: z.link, link: '#instagram', sortierung: '' };   // url: für Geräte mit älterer App-Version
  });
}
/** Im Editor ausführen: holt sofort ab und schreibt das Ergebnis ins Protokoll (ohne Token). */
function AppInstagramJetzt() {
  var t;
  if (!appInstaToken_()) t = 'Es fehlt die Skripteigenschaft INSTAGRAM_TOKEN (Projekteinstellungen → Skripteigenschaften).';
  else {
    try { var r = appInstaAbholen_(), st = appJsonProp_('INSTAGRAM_STAND'); t = 'Alles in Ordnung: ' + r.gesamt + ' Beiträge, davon ' + r.neu + ' neu. Ab jetzt läuft es stündlich von selbst.'
      + (st.bis ? ' Das Token gilt bis ' + Utilities.formatDate(new Date(st.bis), 'Europe/Vienna', 'dd.MM.yyyy') + '.' : st.bis === 0 ? ' Das Token läuft nicht ab.' : ''); }
    catch (x) { t = 'Fehler: ' + appInstaOhneToken_(x && x.message || x); }
    if (!/^Fehler/.test(t)) {   // 0.9.82
      try { t += ' Storys: ' + appInstaStorysAbholen_().gesamt + ' aktiv.'; }
      catch (x) { t += ' Storys gehen noch nicht: ' + appInstaOhneToken_(x && x.message || x); }
    }
  }
  Logger.log(t);
  return t;
}


// ═════════════════════════════ 0.9.84 (Basti 24.12.): Zu erledigen, Vertretung gesucht, Hallensperren mit Folgen ═════════════════════════════
//
// Vertretung: Die Haupttrainer:in (oder der Obmann) startet die Suche im Termin. Passende Trainer:innen bekommen eine Nachricht und
// sehen die Anfrage auf Start. Die erste Zusage wird über appTerminErsatz_ eingetragen (samt Stunden). Tab „App-Vertretung“, eine Zeile je Termin.
// Hallensperren: Nach dem Eintragen zeigt die App die betroffenen Trainings (appSperrFolgen_). Der Obmann verlegt sie in eine freie Halle
// oder lässt sie entfallen, ein Tipp benachrichtigt alle Betroffenen. Wer was schon weiß, steht im Tab „App-Sperreninfo“, eine Zeile je Termin –
// so gibt es keine doppelten Nachrichten, und Sperren aus E-Mails oder dem Sheet erscheinen unter „Zu erledigen“.

var APP_TAB_VERTRETUNG = 'App-Vertretung';
var APP_KOPF_VERTRETUNG = ['Termin-ID', 'Datum', 'Training', 'Gesucht von', 'Gesucht am', 'Nachricht', 'Status', 'Übernommen von', 'Übernommen am'];
var APP_TAB_SPERRINFO = 'App-Sperreninfo';
var APP_KOPF_SPERRINFO = ['Termin-ID', 'Datum', 'Training', 'Stand', 'Grund', 'Benachrichtigt am', 'Benachrichtigt von', 'Personen'];
var APP_AUFGABEN_TAGE = 14;
var APP_SPERRE_RE = /^(Sperre |Halle gesperrt \()/;
var APP_SPERRFOLGEN_MAX = 60;

function appTagKurz_(d) { return ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][d.getDay()] + ', ' + appDeText_(d).slice(0, 6); }

/** Zeile mit dieser Termin-ID überschreiben oder anhängen. */
function appIdZeileSchreiben_(o, tab, untertitel, kopf, breiten, werte) {
  var s = o.getSheetByName(tab) || appBlatt_(o, tab, untertitel, kopf, breiten), n = s.getLastRow() - APP.R0 + 1, zeile = 0;
  if (n > 0) s.getRange(APP.R0, 1, n, 1).getValues().forEach(function (z, i) { if (String(z[0]).trim() === String(werte[0])) zeile = APP.R0 + i; });
  zeile = zeile || Math.max(s.getLastRow() + 1, APP.R0);
  if (zeile > s.getMaxRows()) s.insertRowsAfter(s.getMaxRows(), 20);
  s.getRange(zeile, 1, 1, werte.length).setValues([werte]);
}

// ── Vertretung gesucht ──

/** Termin-ID → { von, am, text, status: 'offen' | 'übernommen' | 'zurückgezogen', wer }. */
function appVertretungen_(o) {
  var m = {};
  appTabWerte_('vt', function () { return appZeilenWerte_(o, APP_TAB_VERTRETUNG, APP_KOPF_VERTRETUNG.length); }).forEach(function (z) {
    var id = String(z[0]).trim();
    if (id) m[id] = { von: String(z[3] || '').trim(), am: z[4], text: String(z[5] || '').trim(), status: String(z[6] || '').trim(), wer: String(z[7] || '').trim() };
  });
  return m;
}
function appVertretungSchreiben_(o, w, x) {
  appIdZeileSchreiben_(o, APP_TAB_VERTRETUNG, 'Trainings, für die in der App eine Vertretung gesucht wurde', APP_KOPF_VERTRETUNG, [110, 95, 180, 180, 130, 300, 110, 180, 130],
    [String(w[0]).trim(), w[1], w[5], x.von, x.am, x.text || '', x.status, x.wer || '', x.wer ? new Date() : '']);
}

/** Offene Suchen für kommende Trainings: [{ id, datum, beginn, ende, training, kader, ort, haupt, von, text }]. */
function appVertretungOffen_(o) {
  var v = appVertretungen_(o), ids = Object.keys(v).filter(function (id) { return v[id].status === 'offen'; });
  if (!ids.length) return [];
  var es = appBasis_('es', function () { return appEinsaetze_(o); });
  return appTabZeilen_(o, 'Termine', 17).filter(function (z) {
    return ids.indexOf(z[0]) >= 0 && (z[11] || 'geplant') === 'geplant' && !(es[z[0]] && es[z[0]].gefuehrtVon) && appIsoAusDe_(z[1]) && !appTerminBegonnen_({ datum: appIsoAusDe_(z[1]), beginn: z[3] });
  }).map(function (z) {
    return { id: z[0], datum: appIsoAusDe_(z[1]), beginn: appZeitText_(z[3]), ende: appZeitText_(z[4]), training: z[5], kader: z[6], ort: z[7], haupt: z[9], von: v[z[0]].von, text: v[z[0]].text };
  }).sort(function (x, y) { return (x.datum + x.beginn).localeCompare(y.datum + y.beginn); });
}

/**
 * Wer kann einspringen? → Funktion (t) → Namen. Nicht: die geplante Leitung, wer zur selben Zeit ein anderes Training leitet,
 * reine Assistent:innen und Personen ohne Trainer-Rolle. t = { id, datum, beginn, ende, haupt }.
 */
function appVertretungPassend_(o) {
  var g = appVorrat_('tg', function () { return appTrainerGruppen_(o); }), nicht = g.assistenten.concat(g.ohne).map(appNorm_);
  var liste = appVorrat_('td', function () { return appTrainerDateien_(o).liste; }).filter(function (n) { return nicht.indexOf(appNorm_(n)) < 0; });
  var belegt = appBelegtFunktion_(appTabZeilen_(o, 'Termine', 17), appVorrat_('fk', function () { return appTrainingsFunktionen_(o); }), appVorrat_('es', function () { return appEinsaetze_(o); }));
  return function (t) {
    var weg = Object.keys(belegt(t)).concat([t.haupt]).map(appNorm_);
    return liste.filter(function (n) { return weg.indexOf(appNorm_(n)) < 0; });
  };
}

/** „Ich kann nicht“ (a.id, a.text) bzw. Suche beenden (a.aus). Haupttrainer:in oder Obmann. */
function appVertretungSuchen_(b, a) {
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), lock = LockService.getScriptLock(), w, t, text = String(a.text || '').replace(/\s+/g, ' ').trim().slice(0, 160);
  lock.waitLock(20000);
  try {
    var r = appTerminZeile_(o.getSheetByName('Termine'), a.id);
    if (!r) return appFehler_('EINGABE', 'Termin nicht gefunden. Bitte neu laden.');
    w = r.werte; t = appTerminDaten_(w); t.haupt = String(w[9] || '').trim();
    if (!(appHatRolle_(b, 'obmann') && !b.nurLesen) && !appIstHaupt_(o, w, b)) return appFehler_('ROLLE', 'Eine Vertretung sucht die Haupttrainerin bzw. der Haupttrainer (oder der Obmann).');
    var alt = appVertretungen_(o)[t.id];
    if (a.aus) {
      if (!alt || alt.status !== 'offen') return appFehler_('STATUS', 'Hier läuft keine Suche. Bitte neu laden.');
      alt.status = 'zurückgezogen'; appVertretungSchreiben_(o, w, alt);
      appCacheNachSchreiben_(b);
      return { ok: true, text: 'Suche beendet. ' + (t.haupt || 'Niemand') + (t.haupt ? ' leitet wie geplant.' : ' ist eingetragen.') };
    }
    if (appSpielerTraining_(t)) return appFehler_('EINGABE', 'Bei diesem Training gibt es keine Vertretung.');
    if (String(w[11] || 'geplant') !== 'geplant') return appFehler_('STATUS', 'Dieser Termin ist ' + w[11] + '.');
    if (!t.datum || appTerminBegonnen_(t)) return appFehler_('STATUS', 'Dieses Training hat schon begonnen.');
    if ((appEinsaetze_(o)[t.id] || {}).gefuehrtVon) return appFehler_('STATUS', 'Es ist schon eine Vertretung eingetragen.');
    if (alt && alt.status === 'offen') return { ok: true, text: 'Die Suche läuft schon.' };
    appVertretungSchreiben_(o, w, { von: b.name, am: new Date(), text: text, status: 'offen' });
  } finally {
    lock.releaseLock();
  }
  appCacheNachSchreiben_(b);
  var namen = appVertretungPassend_(o)(t).map(appNorm_), an = [], obmann = [];
  appAlleBenutzer_().forEach(function (u) {
    if (!u.aktiv || !u.email || u.email === b.email) return;
    if (u.rollen.indexOf('trainer') >= 0 && namen.indexOf(appNorm_(u.name)) >= 0) an.push(u.email);
    else if (u.rollen.indexOf('obmann') >= 0) obmann.push(u.email);
  });
  var wann = appTagKurz_(w[1]) + ' ' + t.beginn + '–' + t.ende, n = { titel: 'Vertretung gesucht: ' + t.training, url: './#start', tag: 'vertretung-' + t.id };
  n.text = [wann, String(w[7] || ''), t.haupt ? 'für ' + t.haupt : ''].filter(String).join(' · ') + (text ? '. ' + text : '');
  appPushAn_(an, { titel: n.titel, text: n.text + ' – in der App auf „Ich übernehme“ tippen.', url: n.url, tag: n.tag });
  appPushAn_(obmann, n);
  return { ok: true, gefragt: an.length, text: an.length ? 'Suche läuft. ' + an.length + (an.length === 1 ? ' Trainer:in wird gefragt.' : ' Trainer:innen werden gefragt.') + ' Bis jemand zusagt, bleibt das Training bei ' + (appNorm_(t.haupt) === appNorm_(b.name) ? 'dir' : t.haupt || 'niemandem') + '.'
    : 'Suche gespeichert, aber gerade hat keine passende Trainer:in einen App-Zugang. Bitte direkt anrufen.' };
}

/** „Ich übernehme“: die erste Zusage gilt. Eingetragen wird wie jede Vertretung, geprüft wird unter der Sperre in appTerminErsatz_. */
function appVertretungZusagen_(b, a) {
  if (!appHatRolle_(b, 'trainer')) return appFehler_('ROLLE', 'Einspringen können nur Trainer:innen.');
  var info = {}, r = appTerminErsatz_(b, { id: a.id, ersatz: b.name }, info);
  if (!r.ok || !info.w) return r;
  var w = info.w, wann = appTagKurz_(w[1]) + ' ' + appZeitText_(w[3]) + '–' + appZeitText_(w[4]), an = appObmannMails_();
  appAlleBenutzer_().forEach(function (u) { if (u.aktiv && [appNorm_(w[9]), appNorm_(info.von)].indexOf(appNorm_(u.name)) >= 0) an.push(u.email); });
  appPushAn_(an.filter(function (e) { return e !== b.email; }), { titel: 'Vertretung gefunden: ' + w[5], text: b.name + ' übernimmt am ' + wann + '.', url: './#termine/' + encodeURIComponent(w[0]), tag: 'vertretung-' + w[0] });
  return { ok: true, text: 'Danke, du übernimmst ' + w[5] + ' am ' + wann + '.' + (info.hinweise ? ' ' + info.hinweise : '') };
}

/** Darf b die offene Suche übernehmen? Nur innerhalb der Sperre von appTerminErsatz_ aufrufen. → Fehlerantwort oder null */
function appVertretungPruefen_(o, b, t, einsatz) {
  if (einsatz.gefuehrtVon) return appFehler_('STATUS', 'Schon erledigt: ' + einsatz.gefuehrtVon + ' übernimmt dieses Training.');
  var v = appVertretungen_(o)[t.id];
  if (!v || v.status !== 'offen') return appFehler_('STATUS', 'Diese Suche ist nicht mehr offen.');
  if (appTerminBegonnen_(t)) return appFehler_('STATUS', 'Dieses Training hat schon begonnen.');
  if (appVertretungPassend_(o)(t).map(appNorm_).indexOf(appNorm_(b.name)) < 0) return appFehler_('BELEGT', 'Das geht nicht: Du leitest zu dieser Zeit schon ein anderes Training oder bist nicht als Trainer:in eingetragen.');
  return null;
}

/** Nach dem Eintragen einer Vertretung (egal auf welchem Weg) ist die Suche erledigt. → wer gesucht hat */
function appVertretungErledigt_(o, w, wer) {
  var v = appVertretungen_(o)[String(w[0]).trim()];
  if (!v || v.status !== 'offen') return '';
  v.status = 'übernommen'; v.wer = wer; appVertretungSchreiben_(o, w, v);
  return v.von;
}

/** Wer über die Suche zugesagt hat, sagt wieder ab: Die Suche geht weiter, Haupttrainer:in und Obmann erfahren es. */
function appVertretungWiederOffen_(o, b, w, ersatz) {
  var v = appVertretungen_(o)[String(w[0]).trim()];
  if (!v || v.status !== 'übernommen' || appNorm_(v.wer) !== appNorm_(ersatz) || appNorm_(ersatz) !== appNorm_(b.name) || appTerminBegonnen_(appTerminDaten_(w))) return '';
  v.status = 'offen'; v.wer = ''; appVertretungSchreiben_(o, w, v);
  var an = appObmannMails_();
  appAlleBenutzer_().forEach(function (u) { if (u.aktiv && [appNorm_(w[9]), appNorm_(v.von)].indexOf(appNorm_(u.name)) >= 0) an.push(u.email); });
  appPushAn_(an.filter(function (e) { return e !== b.email; }), { titel: 'Doch keine Vertretung: ' + w[5], text: b.name + ' kann am ' + appTagKurz_(w[1]) + ' ' + appZeitText_(w[3]) + ' doch nicht. Die Suche ist wieder offen.', url: './#termine/' + encodeURIComponent(w[0]), tag: 'vertretung-' + w[0] });
  return ' Die Suche nach einer Vertretung ist wieder offen.';
}

/** Anfragen, die b annehmen kann (Start, Ansicht Trainer:in). */
function appVertretungFuer_(o, b) {
  if (b.nurLesen || !appHatRolle_(b, 'trainer')) return [];
  var offen = appVertretungOffen_(o).filter(function (t) { return appNorm_(t.haupt) !== appNorm_(b.name); });
  if (!offen.length) return [];
  var passend = appVertretungPassend_(o);
  return offen.filter(function (t) { return passend(t).map(appNorm_).indexOf(appNorm_(b.name)) >= 0; });
}

// ── Hallensperren mit Folgen ──

function appSperrInfo_(o) {
  var m = {};
  appTabWerte_('si', function () { return appZeilenWerte_(o, APP_TAB_SPERRINFO, APP_KOPF_SPERRINFO.length); }).forEach(function (z) { if (String(z[0]).trim()) m[String(z[0]).trim()] = String(z[3] || '').trim(); });
  return m;
}

/** Kommende Trainings, über die noch niemand Bescheid weiß. art 'aus' = entfällt wegen Sperre, 'an' = findet nach einer Absage-Nachricht doch statt. */
function appSperrFolgenRoh_(o) {
  var info = appSperrInfo_(o), hIso = appIso_(appHeute_());
  return appTabZeilen_(o, 'Termine', 17).map(function (z) {
    var iso = appIsoAusDe_(z[1]), st = z[11] || 'geplant';
    if (!z[0] || !iso || iso < hIso || appTerminBegonnen_({ datum: iso, beginn: z[3] })) return null;
    var art = st === 'entfällt' && APP_SPERRE_RE.test(z[12] || '') ? (info[z[0]] === 'entfällt' ? '' : 'aus') : st === 'geplant' && info[z[0]] === 'entfällt' ? 'an' : '';
    return art ? { id: z[0], art: art, datum: iso, beginn: appZeitText_(z[3]), ende: appZeitText_(z[4]), training: z[5], kader: z[6], ort: z[7], halle: String(z[8] || '').toUpperCase(), haupt: z[9], grund: z[12] || '' } : null;
  }).filter(Boolean).sort(function (x, y) { return (x.datum + x.beginn).localeCompare(y.datum + y.beginn); });
}

/** Welche Hallen sind für t frei (keine Sperre, kein anderes Training)? */
function appFreieHallen_(o) {
  var sperren = appSperrenZeilen_(o), jk = appJkDaten_(o), termine = appTabZeilen_(o, 'Termine', 17);
  return function (t) {
    var von = appMinuten_(t.beginn), bis = appMinuten_(t.ende);
    return APP_HALLEN.filter(function (h) {
      return h !== t.halle && !appHalleGesperrt_(sperren, jk, t.datum, h, von, bis) && !termine.some(function (z) {
        return z[0] !== t.id && (z[11] || 'geplant') === 'geplant' && String(z[8]).toUpperCase() === h && appIsoAusDe_(z[1]) === t.datum && appMinuten_(z[3]) < bis && von < appMinuten_(z[4]);
      });
    });
  };
}

/** Wie oben samt freien Hallen; tage (ISO → true) begrenzt auf die gerade geänderten Tage. */
function appSperrFolgen_(o, tage) {
  var l = appSperrFolgenRoh_(o).filter(function (t) { return !tage || tage[t.datum]; }), frei = l.length ? appFreieHallen_(o) : null;
  return l.slice(0, APP_SPERRFOLGEN_MAX).map(function (t) { t.frei = t.art === 'aus' ? frei(t) : []; return t; });
}
function appSperrFolgenTage_(o, daten) {
  var tage = {};
  daten.forEach(function (d) { tage[appIso_(d)] = true; });
  try { return appSperrFolgen_(o, tage); } catch (x) { console.error('Folgen der Sperre: ' + (x && x.stack || x)); return []; }
}

/**
 * Obmann entscheidet über die Folgen: a.termine = [{ id, art, halle }] – halle gesetzt = dorthin verlegen, sonst bleibt es dabei.
 * a.still = nur abhaken, ohne Nachricht. Jede Person bekommt eine Nachricht, auch wenn mehrere Trainings sie betreffen.
 */
function appSperrMelden_(b, a) {
  if (!appHatRolle_(b, 'obmann') || b.nurLesen) return appFehler_('ROLLE', 'Nur für den Obmann.');
  var wunsch = {};
  (Array.isArray(a.termine) ? a.termine : []).forEach(function (x) { if (x && x.id) wunsch[String(x.id)] = { art: String(x.art || ''), halle: String(x.halle || '').toUpperCase() }; });
  if (!Object.keys(wunsch).length) return appFehler_('EINGABE', 'Kein Training ausgewählt.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), tm = o.getSheetByName('Termine'), lock = LockService.getScriptLock(), arbeit = [], hinweise = [];
  lock.waitLock(30000);
  try {
    appSperrFolgenRoh_(o).forEach(function (t) {
      var x = wunsch[t.id];
      if (!x || x.art !== t.art) return;   // inzwischen anders oder schon gemeldet
      var r = appTerminZeile_(tm, t.id);
      if (!r) return;
      t.w = r.werte; t.stand = t.art === 'an' ? 'findet statt' : 'entfällt';
      if (t.art === 'aus' && x.halle) {
        if (appFreieHallen_(o)(t).indexOf(x.halle) < 0) { hinweise.push(t.training + ' am ' + appDeText_(appDatum_(t.datum)).slice(0, 6) + ' nicht verlegt: ' + (APP_HALLEN_NAME[x.halle] || x.halle) + ' ist nicht mehr frei.'); return; }
        t.stand = 'verlegt'; t.nach = APP_HALLEN_NAME[x.halle];
        tm.getRange(r.zeile, 8, 1, 2).setValues([[t.nach, x.halle]]);
        tm.getRange(r.zeile, 12, 1, 2).setValues([['geplant', 'Verlegt wegen Hallensperre (statt ' + (t.ort || t.halle) + ')']]);
        tm.getRange(r.zeile, 16, 1, 2).setValues([[b.name, new Date()]]);
        t.w = t.w.slice(); t.w[7] = t.nach; t.w[8] = x.halle;
        SpreadsheetApp.flush();
      }
      arbeit.push(t);
    });
    if (!arbeit.length) return appFehler_('STATUS', hinweise.join(' ') || 'Hier ist nichts mehr offen. Bitte neu laden.');
    var suche = appBetroffene_(o), es = appEinsaetze_(o), jetzt = new Date();
    arbeit.forEach(function (t) {
      var x = suche.termin(t.w, es[t.id]);
      t.an = x.spieler.concat(x.trainer).filter(function (e) { return e !== b.email; });
      appIdZeileSchreiben_(o, APP_TAB_SPERRINFO, 'Wer über Trainings mit Hallensperre schon Bescheid weiß (aus der App)', APP_KOPF_SPERRINFO, [110, 95, 180, 110, 260, 140, 180, 80],
        [t.id, t.w[1], t.training, t.stand, t.grund, a.still ? 'ohne Nachricht' : jetzt, b.name, a.still ? 0 : t.an.length]);
    });
  } finally {
    lock.releaseLock();
  }
  appCacheNachSchreiben_(b);
  // Trainerdateien sofort nachziehen; was nicht klappt, holt der Abgleich alle 15 Minuten nach (appPlanAbgleich_)
  arbeit.forEach(function (t) { if (t.stand === 'verlegt' && (appJsonProp_('PLAN_STAND')[t.id] === 'x')) appPlanSofort_(o, t.w, es[t.id], 'an'); });
  var personen = a.still ? 0 : appSperrPush_(arbeit), verlegt = arbeit.filter(function (t) { return t.stand === 'verlegt'; }).length;
  return { ok: true, personen: personen, text: [verlegt ? verlegt + (verlegt === 1 ? ' Training verlegt.' : ' Trainings verlegt.') : '',
    a.still ? 'Ohne Nachricht abgehakt.' : personen === 1 ? '1 Person wird benachrichtigt.' : personen + ' Personen werden benachrichtigt.'].concat(hinweise).filter(String).join(' ') };
}

/** Eine Nachricht je Person über alle betroffenen Trainings; gleiche Nachrichten gehen gemeinsam hinaus. → Anzahl Personen */
function appSperrPush_(arbeit) {
  var je = {}, gruppen = {};
  arbeit.forEach(function (t, i) { t.an.forEach(function (e) { (je[e] = je[e] || []).push(i); }); });
  Object.keys(je).forEach(function (e) { var k = je[e].join(','); (gruppen[k] = gruppen[k] || []).push(e); });
  Object.keys(gruppen).forEach(function (k) {
    var l = k.split(',').map(function (i) { return arbeit[Number(i)]; }), t = l[0], wann = function (x) { return appTagKurz_(appDatum_(x.datum)) + ' ' + x.beginn; };
    var n = { url: './#termine', tag: 'sperre-' + t.id };
    if (l.length === 1) {
      n.url += '/' + encodeURIComponent(t.id);
      n.titel = { 'entfällt': 'Training entfällt: ', verlegt: 'Training verlegt: ', 'findet statt': 'Training findet doch statt: ' }[t.stand] + t.training;
      n.text = wann(t) + '–' + t.ende + (t.stand === 'verlegt' ? ' · jetzt ' + t.nach + ' statt ' + t.ort : t.stand === 'entfällt' ? ' · ' + (t.ort || t.halle) + ' ist gesperrt' : ' · ' + t.ort);
    } else {
      n.titel = l.length + ' Trainings geändert (Hallensperre)';
      n.text = l.slice(0, 6).map(function (x) { return wann(x) + ' ' + x.training + (x.stand === 'verlegt' ? ' jetzt ' + x.nach : ' ' + x.stand); }).join(' · ') + (l.length > 6 ? ' · und ' + (l.length - 6) + ' weitere' : '');
    }
    appPushAn_(gruppen[k], n);
  });
  return Object.keys(je).length;
}

// ── Zu erledigen (Start, Ansicht Obmann) ──

/**
 * Offene PRAE: [{ name, jahr, monat }]. Übermittlungen aus der App stehen sofort in App-PRAE, solche aus dem Sheet (und Freigaben dort) nach dem
 * „Aktualisieren“ im Tab Eingang (letzte Zeile je Monat gilt). Zurückgewiesen im Eingang und wieder übermittelt in App-PRAE = neu eingereicht.
 */
function appPraeOffen_(o) {
  var m = {}, k = function (z) { return appNorm_(z[0]) + '|' + Number(z[1]) + '|' + Number(z[2]); };
  appPraeEingang_(o).forEach(function (z) { if (String(z[0]).trim()) m[k(z)] = { name: String(z[0]).trim(), jahr: Number(z[1]), monat: Number(z[2]), offen: z[3] === APP_ST.UEB, zu: /^(freigegeben|überwiesen)/.test(z[3]) }; });
  appPraeAusApp_(o).forEach(function (z) { var alt = m[k(z)]; m[k(z)] = { name: z[0], jahr: z[1], monat: z[2], offen: z[3] === APP_ST.UEB && !(alt && alt.zu) }; });
  return Object.keys(m).map(function (x) { return m[x]; }).filter(function (x) { return x.offen; });
}
function appPraeEingang_(o) {
  return appVorrat_('eg', function () {
    var s = o.getSheetByName('Eingang');
    return s && s.getLastRow() >= 2 ? s.getRange(2, 1, s.getLastRow() - 1, 4).getDisplayValues() : [];
  });
}
function appPraeAusApp_(o) { return appVorrat_('ap', function () { return appPraeZeilen_(o).map(function (x) { return [x.name, x.jahr, x.monat, x.status]; }); }); }
function appSperrenUngeprueft_(o) {
  return appVorrat_('sq', function () {
    return appSperrenZeilen_(o).filter(function (s) { return s.quelle.indexOf(APP_GEPRUEFT) !== 0; }).map(function (s) { return { d: appIso_(s.d), halle: s.halle }; });
  });
}

/** Rohdaten für „Zu erledigen“: [{ art, eins, viele, link, liste: [{ text, link, kader, nur }] }]. Ein Fehler in einem Punkt lässt die anderen stehen. */
function appAufgabenRoh_(o) {
  var out = [], bis = appIso_(new Date(appHeute_().getTime() + APP_AUFGABEN_TAGE * 86400000)), hIso = appIso_(appHeute_());
  var tag = function (t) { return t.training + ' (' + appTagKurz_(appDatum_(t.datum)) + ' ' + t.beginn + ')'; };
  var punkt = function (art, eins, viele, link, holen) {
    try { out.push({ art: art, eins: eins, viele: viele, link: link, liste: holen() }); }
    catch (x) { console.error('Aufgaben ' + art + ': ' + (x && x.stack || x)); }
  };
  punkt('anfrage', 'Termin bestätigen', 'Termine bestätigen', '#termine', function () {   // 0.9.113
    return appAnfragen_(o).filter(appAnfrageOffen_).map(function (x) { return { text: x.d.training + ' (' + appAnfrageText_(x.d) + ') von ' + x.wer, kader: x.d.kader }; });
  });
  var offen = [];
  punkt('vertretung', 'Vertretung gesucht', 'Vertretungen gesucht', '#termine', function () {
    offen = appVertretungOffen_(o);
    return offen.map(function (t) { return { text: tag(t), link: '#termine/' + encodeURIComponent(t.id), kader: t.kader }; });
  });
  punkt('leitung', 'Training ohne Leitung', 'Trainings ohne Leitung', '#termine', function () {
    var es = appBasis_('es', function () { return appEinsaetze_(o); });
    return appTermineRoh_(o).filter(function (t) {
      return t.datum >= hIso && t.datum <= bis && t.status === 'geplant' && !t.mixedApp && !t.haupt && !(es[t.id] && es[t.id].gefuehrtVon) && !appSpielerTraining_(t) && !appTerminBegonnen_(t) && !offen.some(function (x) { return x.id === t.id; });
    }).map(function (t) { return { text: tag(t), link: '#termine/' + encodeURIComponent(t.id), kader: t.kader }; });
  });
  punkt('sperre', 'Training wegen Hallensperre melden', 'Trainings wegen Hallensperre melden', '#hallen', function () {
    return appSperrFolgenRoh_(o).filter(function (t) { return t.datum <= bis; }).map(function (t) { return { text: tag(t), kader: t.kader }; });
  });
  punkt('mailsperre', 'Hallensperre prüfen', 'Hallensperren prüfen', '#hallen', function () {
    return appSperrenUngeprueft_(o).filter(function (s) { return s.d >= hIso; }).map(function (s) { return { text: s.halle + ' am ' + appTagKurz_(appDatum_(s.d)), nur: 'damen' }; });
  });
  punkt('prae', 'PRAE freigeben', 'PRAE freigeben', '#obmann', function () { return appPraeOffen_(o).map(function (x) { return { text: x.name + ' (' + APP_MONATE[x.monat - 1] + ')', nur: 'damen' }; }); });   // PRAE und Hallen bleiben im ersten Bereich
  punkt('zahlung', 'Zahlung bestätigen', 'Zahlungen bestätigen', '#mitglieder', function () { return appZahlungenOffen_(o).map(function (x) { return { text: x.vorname + ' ' + x.nachname + ' ' + appEuro_(x.betrag), kader: x.kader }; }); });
  punkt('anmeldung', 'Anmeldung bestätigen', 'Anmeldungen bestätigen', '#mitglieder', function () { return appAnmeldungenOffen_(o).map(function (x) { return { text: x.vorname + ' ' + x.nachname, kader: x.kader }; }); });   // 0.9.115
  punkt('kader', 'Kader zuweisen', 'Mitgliedern einen Kader zuweisen', '#mitglieder', function () { return appOhneKader_(o).map(function (x) { return { text: x.vorname + ' ' + x.nachname }; }); });   // 0.9.115
  punkt('reaktiv', 'Reaktivierung abschließen', 'Reaktivierungen abschließen', '#mitglieder', function () { return appReaktiviert_(o).map(function (x) { return { text: x.vorname + ' ' + x.nachname, kader: appOhnePlatzhalter_(x.kader).length ? x.kader : x.kaderAlt }; }); });
  punkt('eltern', 'Elternteil bestätigen', 'Eltern bestätigen', '#mitglieder', function () { return appElternAnfragen_(o).map(function (x) { return { text: x.wer + ' von ' + x.kind, kader: appKaderVon_(x.vorschlaege) }; }); });   // 0.9.91
  punkt('shop', 'Einkauf freigeben', 'Eltern zum Einkaufen freigeben', '#mitglieder', function () { return appShopAnfragen_(o).map(function (x) { return { text: x.wer + ' von ' + x.kinder.map(function (k) { return k.name; }).join(', '), kader: appKaderVon_(x.kinder) }; }); });   // 0.9.102
  punkt('trikot', 'Trikot bestätigen', 'Trikots bestätigen', '#trikot', function () {
    var w = appTrikotWahlen_(o);
    return w.some(appTrikotWartet_) ? appTrikotMeldungen_(appTrikotEinst_(), w, appMitgliederAlle_(o).liste).map(function (x) { return { text: x.vorname + ' ' + x.nachname + ' (Nr. ' + x.nummer + ')', kader: x.teamKader }; }) : [];
  });
  return out;
}
/** Kader aller Personen zusammen. Hat eine davon keinen, zählt der Eintrag für beide Bereiche. */
function appKaderVon_(personen) {
  var l = personen.map(function (p) { return p.kader || []; });
  return l.some(function (k) { return !k.length; }) ? [] : [].concat.apply([], l);
}

/** → [{ art, anzahl, titel, text, link }], nur was wirklich offen ist. bereich = 'damen' | 'mixed' | '' (alles). */
function appAufgabenListe_(roh, bereich) {
  return roh.map(function (p) {
    var l = p.liste.filter(function (x) { return !bereich || (x.nur ? x.nur === bereich : appBereichPasst_(x.kader, bereich)); }), t = l.map(function (x) { return x.text; });
    return l.length ? { art: p.art, anzahl: l.length, titel: l.length === 1 ? p.eins : l.length + ' ' + p.viele, link: l.length === 1 && l[0].link || p.link,
      text: t.slice(0, 3).join(', ') + (l.length > 3 ? ' und ' + (l.length - 3) + ' weitere' : '') } : null;
  }).filter(Boolean);
}
function appAufgaben_(o) { return appAufgabenListe_(appAufgabenRoh_(o)); }


// ───────────── 0.9.118 (Basti 27.12.): Beitrittsdatum – seit wann ist jemand im Verein? ─────────────
// Tab „App-Beitritt“, eine Zeile je Mitglieds-ID. Mitglieder tragen Jahr und (freiwillig) Monat im Profil ein, der Obmann kann alles ändern.
// Wer ab APP_BEITRITT_AB neu in die Mitgliederliste kommt, bekommt das Datum automatisch; das ändert nur mehr der Obmann.
// Bewusst getrennt von der Skripteigenschaft EINTRITT: Die steuert Zahlungsfrist und Trikot-Pflicht und darf sich durch Einträge hier nie ändern.
var APP_TAB_BEITRITT = 'App-Beitritt', APP_KOPF_BEITRITT = ['Mitglieds-ID', 'Name', 'Im Verein seit', 'Eingetragen von', 'Eingetragen am'];
var APP_BEITRITT_AB = '2027-01-01', APP_BEITRITT_AUTO = 'automatisch';

/** „2019“, „09.2019“, „05.01.2027“ (auch als echtes Datum im Sheet) ↔ „2019“, „2019-09“, „2027-01-05“; Unlesbares wird ''. */
function appBeitrittIso_(v) {
  if (v instanceof Date) return isNaN(v.getTime()) ? '' : appIso_(v);
  var t = /^(?:(?:(\d{1,2})\.)?(\d{1,2})\.)?(\d{4})$/.exec(String(v === null || v === undefined ? '' : v).replace(/^'/, '').replace(/\s/g, ''));
  return t ? t[3] + (t[2] ? '-' + ('0' + t[2]).slice(-2) : '') + (t[1] ? '-' + ('0' + t[1]).slice(-2) : '') : '';
}
function appBeitrittText_(iso) { return iso.split('-').reverse().join('.'); }

/** Alle Einträge { Mitglieds-ID: { wert, auto, zeile } }. */
function appBeitritte_(o) {
  return appVorrat_('be', function () {
    var s = o.getSheetByName(APP_TAB_BEITRITT), out = {};
    if (!s || s.getLastRow() < APP.R0) return out;
    s.getRange(APP.R0, 1, s.getLastRow() - APP.R0 + 1, 4).getValues().forEach(function (z, i) {
      var id = String(z[0] || '').trim();
      if (id) out[id] = { wert: appBeitrittIso_(z[2]), auto: String(z[3]) === APP_BEITRITT_AUTO, zeile: APP.R0 + i };
    });
    return out;
  });
}
/** Für die App: { wert, auto }. Fehlt der Eintrag, ist wert leer. Bei einem Lesefehler null, dann zeigt die App das Feld nicht. */
function appBeitrittVon_(o, id) {
  try { var x = id && appMerken_('be', function () { return appBeitritte_(o); })[id]; return x ? { wert: x.wert, auto: x.auto } : { wert: '', auto: false }; }
  catch (err) { console.error('beitritt: ' + (err && err.message || err)); return null; }
}

/** Eine Zeile schreiben (läuft unter der Sperre des Aufrufers). Als Text, sonst macht das Sheet aus „09.2019“ ein Datum. */
function appBeitrittSchreiben_(o, m, iso, von) {
  var alt = appBeitritte_(o)[m.id], s = o.getSheetByName(APP_TAB_BEITRITT);
  if (!s) s = appBlatt_(o, APP_TAB_BEITRITT, 'Seit wann im Verein. Kommt aus dem Profil in der App, ab 2027 bei neuen Mitgliedern automatisch.', APP_KOPF_BEITRITT, [110, 200, 120, 200, 130]);
  var zeile = [m.id, m.nachname + ' ' + m.vorname, iso ? "'" + appBeitrittText_(iso) : '', von, new Date()];
  s.getRange(alt ? alt.zeile : Math.max(s.getLastRow() + 1, APP.R0), 1, 1, zeile.length).setValues([zeile]);
}

/** Neue Mitglieder ab 1.1.2027: heutiges Datum, nur wo noch nichts steht. Ein Fehler hier darf die Anmeldung nie aufhalten. */
function appBeitrittAuto_(o, neue) {
  var heute = appIso_(appHeute_());
  if (heute < APP_BEITRITT_AB) return;
  neue.forEach(function (m) {
    try { if (m.id && !(appBeitritte_(o)[m.id] || {}).wert) appBeitrittSchreiben_(o, m, heute, APP_BEITRITT_AUTO); }
    catch (x) { console.error('beitritt automatisch: ' + (x && x.message || x)); }
  });
}

/** a.id, a.wert = „JJJJ“, „JJJJ-MM“, „JJJJ-MM-TT“ oder leer (löschen). Mitglied: eigene Karte und Familie; Obmann: alle. */
function appBeitrittSetzen_(b, a) {
  if (appIstNurGast_(b)) return appFehler_('ROLLE', 'Für Gäste nicht möglich.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), id = String(a.id || '').trim(), obmann = a.ansicht === 'obmann', m;
  if (obmann) {
    if (!appHatRolle_(b, 'obmann') || b.nurLesen) return appFehler_('ROLLE', 'Nur für den Obmann.');
    m = appMitgliederAlle_(o).liste.filter(function (x) { return id && x.id === id; })[0];
    if (!m) return appFehler_('EINGABE', 'Mitglied nicht gefunden. Bitte neu laden.');
  } else {
    var mm = appMeinMitglied_(o, b);
    m = [mm.m].concat(mm.weitere || []).filter(function (x) { return x && x.id && x.id === id; })[0];
    if (!m) return appFehler_('EINGABE', 'Diese Mitgliedskarte gehört nicht zu deinem Zugang.');
  }
  var wert = String(a.wert || '').trim(), heute = appIso_(appHeute_());
  if (wert) {
    var t = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(wert);
    if (!t || t[2] && (+t[2] < 1 || +t[2] > 12) || t[3] && appIso_(new Date(+t[1], +t[2] - 1, +t[3])) !== wert) return appFehler_('EINGABE', 'Das Datum ist ungültig.');
    if (wert > heute.slice(0, wert.length)) return appFehler_('EINGABE', 'Das Datum liegt in der Zukunft.');
    var geb = /\d{4}/.exec(String(m.geburtsdatum || '')) || /\d{4}/.exec(String(m.jahrgang || ''));
    if (+t[1] < (geb ? +geb[0] : 1940)) return appFehler_('EINGABE', geb ? 'Das wäre vor der Geburt.' : 'Das Jahr sieht falsch aus.');
  }
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var alt = appBeitritte_(o)[m.id];
    if (!obmann && alt && alt.auto && alt.wert) return appFehler_('EINGABE', 'Das Datum kommt aus der Anmeldung. Stimmt es nicht, melde dich beim Obmann.');
    if (alt || wert) appBeitrittSchreiben_(o, m, wert, b.name);
  } finally { lock.releaseLock(); }
  return { ok: true, beitritt: { wert: wert, auto: false }, text: wert ? 'Gespeichert.' : 'Eintrag entfernt.' };
}

// ───────────────────────────── 0.9.131 Saisonplan (Basti 29.12.) ─────────────────────────────
//
// Der Obmann plant die Standardwoche der NÄCHSTEN Saison (1.9. bis 31.8., wird aus dem Datum erkannt). Der Plan steht im Tab „App-Saisonplan“ der Obmann-Datei;
// bis zur ersten Änderung wird er aus dem Tab „Trainings“ gerechnet. Am 1.9. stellen sich die BESTEHENDEN Dateien selbst um (appSaisonWechsel_): zuerst eine
// vollständige Sicherung je Datei, dann Jahr, Plan, Trainer:innen, Trainingszeiten und Mitgliedsbeiträge. Der Plan gilt, wie er dann im Planer steht, auch ohne Haken „Plan überarbeitet“.
// PRAE-Übermittlungen, Eingang und Belege werden nicht geleert: Der August wird im September aus der Sicherung gerechnet (appSaisonAlt_) und läuft sonst wie immer.
// Stand je Saison: Skripteigenschaft SAISON_<Startjahr> = { trainer: { name: { an, rolle, neu, name, email } }, trainerAm, fertig: { am, von }, push, ordner, obm: Sicherung der Obmann-Datei,
// obmFertig, beitraege, dateien: { Datei-ID: { s: Sicherung, u: 1 umgestellt, f: Fehlversuche } }, neue: { name: Datei-ID }, am, hinweise, archiviert }.
var APP_TAB_SAISON = 'App-Saisonplan';
var APP_KOPF_SAISON = ['Saison', 'ID', 'Art', 'Training', 'Kader', 'Tag', 'Beginn', 'Ende', 'Halle', 'Haupttrainer:in', '2.Trainer:in', '1.Ersatztrainer', 'Assistent 1', 'Assistent 2', 'Farbe', 'Minuten', 'Stundensatz', 'Geändert von', 'Geändert am'];
var APP_SAISON_ROLLEN = ['Assistent', 'Gruppenleiter', 'Übungsleiter', 'Urgestein', 'Instruktor', 'Trainer'];
var APP_SAISON_AB = 2027;             // erster automatischer Wechsel: 1.9.2027
var APP_SAISON_LAUF = 210000;        // so lange beginnt ein Lauf neue Schritte (Apps Script bricht nach 6 Minuten ab), der nächste macht weiter
var APP_SAISON_VERSUCHE = 3;

/** Die Saison, die gerade geplant wird: { jahr, kurz: '27/28', lang: '2027/28', vor: '26/27', woche: erster Montag nach den Sommerferien }. */
function appSaisonNaechste_() {
  var j = appSaisonJahr_() + 1, z = function (n) { return ('0' + n % 100).slice(-2); };
  return { jahr: j, kurz: z(j) + '/' + z(j + 1), lang: j + '/' + z(j + 1), vor: z(j - 1) + '/' + z(j), woche: appIso_(appSaisonSchulbeginn_(j)) };
}
/** Salzburg: Das Schuljahr beginnt am zweiten Montag im September. */
function appSaisonSchulbeginn_(j) { var d = new Date(j, 8, 1); return new Date(j, 8, 1 + (8 - d.getDay()) % 7 + 7); }
function appSaisonKurz_(j) { return ('0' + j % 100).slice(-2) + '/' + ('0' + (j + 1) % 100).slice(-2); }
function appSaisonStand_(j) { var s = appJsonProp_('SAISON_' + j); s.trainer = s.trainer || {}; s.dateien = s.dateien || {}; s.neue = s.neue || {}; return s; }
function appSaisonStandSetzen_(j, s) { appJsonPropSetzen_('SAISON_' + j, s); }

/** Plan aus dem Tab „Trainings“ (ohne Ferientrainings). Die ID hängt nur am Inhalt, damit sie bis zur ersten Änderung gleich bleibt. */
function appSaisonAusTrainings_(o) {
  var t = appTrainingsKopf_(appTrainingsTab_(o)), n = {};
  if (!t) return [];
  return t.zeilen.map(function (z) {
    var g = t.wert(z), tag = APP_WOCHENTAGE.filter(function (w) { return g('Tag') && w.slice(0, 2).toLowerCase() === g('Tag').slice(0, 2).toLowerCase(); })[0], beginn = appZeitText_(g('Beginn')), ende = appZeitText_(g('Ende'));
    if (!g('Training') || !tag || APP_FERIEN_RE.test(g('Training'))) return null;
    var k = [g('Training'), g('Kader'), tag, beginn].join('|'), farbe = g('Farbe'), frei = /mixed/i.test(g('Training')) || appSpielerTraining_({ training: g('Training'), kader: g('Kader') });
    n[k] = (n[k] || 0) + 1;
    return { id: 't' + appHash_(k + '|' + n[k]).slice(0, 10), art: 'Training', training: g('Training'), kader: g('Kader'), tag: tag, beginn: beginn, ende: ende, halle: appHalleAusOrt_(g('Ort')), haupt: g('Haupttrainer:in'),
      zweit: g('2.Trainer:in'), ersatz: g('1.Ersatztrainer'), assi1: g('Assistent 1'), assi2: g('Assistent 2'), farbe: /^#[0-9a-f]{6}$/i.test(farbe) ? farbe : '', minuten: Math.max(15, (appMinuten_(ende) || 0) - (appMinuten_(beginn) || 0)), satz: frei ? '0' : '' };
  }).filter(Boolean);
}
function appSaisonZeile_(j, x, b) {
  return [j, x.id, x.art, x.training, x.kader, x.tag, x.beginn, x.ende, x.halle, x.haupt, x.zweit, x.ersatz, x.assi1, x.assi2, x.farbe, x.minuten, x.satz, b ? b.name : '', b ? new Date() : '']
    .map(function (v) { return appOhneFormel_(v); });
}
/** → { gespeichert, bloecke: [… mit zeile] } */
function appSaisonPlan_(o, j) {
  var s = o.getSheetByName(APP_TAB_SAISON), da = false, liste = [], vorher = [];
  if (s && s.getLastRow() >= APP.R0) s.getRange(APP.R0, 1, s.getLastRow() - APP.R0 + 1, APP_KOPF_SAISON.length).getDisplayValues().forEach(function (z, i) {
    var alt = Number(z[0]) === j - 1 && z[2] === 'Blocker';
    if (Number(z[0]) !== j && !alt) return;
    if (!alt) da = true;
    if (z[1] === '-') return;   // Merker: der Plan ist gespeichert, auch wenn kein Block mehr da ist
    (alt ? vorher : liste).push({ zeile: APP.R0 + i, id: z[1], art: z[2] || 'Training', training: z[3], kader: z[4], tag: z[5], beginn: appZeitText_(z[6]), ende: appZeitText_(z[7]), halle: z[8], haupt: z[9], zweit: z[10], ersatz: z[11], assi1: z[12], assi2: z[13],
      farbe: z[14], minuten: Number(z[15]) || 90, satz: z[16] });
  });
  return { gespeichert: da, bloecke: da ? liste : appSaisonAusTrainings_(o).concat(vorher) };   // Belegungen anderer Vereine wandern in den nächsten Plan mit
}

/** Aktive Trainer:innen (Tab Trainer, ohne Rolle „---“ wie der Kassier) mit der Auswahl für die neue Saison. Wer dort inaktiv ist, steht am Ende. */
function appSaisonTrainer_(o, stand) {
  var gesehen = {}, liste = appTrainerZeilen_(o).map(function (z) {
    var n = String(z[3] || '').trim(), k = appNorm_(n), rolle = appSaisonRolle_(z[2]), w = stand.trainer[k], aktiv = z[0] === 'Aktiv';
    if (!n || gesehen[k] || /^[-–—]+$/.test(String(z[2]).trim())) return null;
    gesehen[k] = true;
    return { name: n, aktiv: aktiv, rolle: rolle, an: w ? !!w.an : aktiv, neu: w && w.rolle ? w.rolle : rolle, datei: !!String(z[5] || '').trim() };
  }).filter(Boolean);
  Object.keys(stand.trainer).forEach(function (k) { var w = stand.trainer[k]; if (w.neu && !gesehen[k]) liste.push({ name: w.name, aktiv: true, rolle: w.rolle, an: !!w.an, neu: w.rolle, datei: false, dazu: true, email: w.email || '' }); });   // über „+“ dazugekommen
  return liste.sort(function (x, y) { return y.aktiv - x.aktiv || x.name.localeCompare(y.name, 'de'); });
}
/** Schreibweise im Sheet („Assitent“) → Name in der App. */
function appSaisonRolle_(r) { r = String(r || '').trim(); return /^ass?is?tent/i.test(r) ? 'Assistent' : APP_SAISON_ROLLEN.filter(function (x) { return appNorm_(x) === appNorm_(r); })[0] || r; }

function appSaisonplan_(b) {
  if (!appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Nur für Obmann / Vorstand.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), sa = appSaisonNaechste_(), st = appSaisonStand_(sa.jahr), plan = appSaisonPlan_(o, sa.jahr), trainer = appSaisonTrainer_(o, st);
  plan.bloecke.forEach(function (x) { delete x.zeile; });
  var alt = appSaisonStand_(sa.jahr - 1), mitglieder = [];   // Stand des letzten Wechsels
  try { if (!b.nurLesen) mitglieder = appMitgliederAlle_(o).liste.filter(function (m) { return m.status === 'Aktiv'; }).map(function (m) { return { v: m.vorname, n: m.nachname, e: appEmail_(m.email) || '' }; }); } catch (x) { console.error('Saisonplan, Mitglieder: ' + (x && x.message || x)); }
  return { ok: true, darf: !b.nurLesen, saison: sa, bloecke: plan.bloecke, gespeichert: plan.gespeichert, trainer: trainer, rollen: APP_SAISON_ROLLEN, trainerAm: st.trainerAm || '', fertig: st.fertig || null, mitglieder: mitglieder,
    hallen: APP_HALLEN.map(function (h) { return { halle: h, name: APP_HALLEN_NAME[h] || h }; }), wechsel: sa.jahr - 1 >= APP_SAISON_AB ? { kurz: sa.vor, am: alt.am || '', hinweise: alt.hinweise || [] } : null, stand: new Date().toISOString() };
}

function appSaisonDarf_(b) { return b.nurLesen || !appHatRolle_(b, 'obmann') ? appFehler_('ROLLE', 'Den Saisonplan ändert nur der Obmann.') : null; }

/** a.block = { id, art, training, kader, tag, beginn, ende, halle, haupt, farbe, minuten } – ohne tag liegt der Block im Zwischenlager. a.weg = löschen. a.jahr = Saison, für die geplant wird. */
function appSaisonBlock_(b, a) {
  var nein = appSaisonDarf_(b); if (nein) return nein;
  var x = a.block && typeof a.block === 'object' ? a.block : {}, sa = appSaisonNaechste_(), o = SpreadsheetApp.openById(APP.OBMANN_ID), lock = LockService.getScriptLock(), neu;
  if (Number(a.jahr) !== sa.jahr) return appFehler_('EINGABE', 'Inzwischen wird die Saison ' + sa.kurz + ' geplant. Bitte neu laden.');
  var id = String(x.id || ''), lager = !x.tag, von = appMinuten_(x.beginn), bis = appMinuten_(x.ende);
  if (!/^[a-z0-9]{4,20}$/i.test(id)) return appFehler_('EINGABE', 'Block nicht erkannt. Bitte neu laden.');
  if (!a.weg && !lager) {
    if (APP_WOCHENTAGE.indexOf(x.tag) < 0) return appFehler_('EINGABE', 'Bitte einen Wochentag wählen.');
    if (von == null || bis == null || von < 480 || bis > 1439 || bis - von < 15) return appFehler_('EINGABE', 'Das Ende muss nach dem Beginn liegen (zwischen 8 Uhr und Mitternacht).');
    if (APP_HALLEN.indexOf(x.halle) < 0) return appFehler_('EINGABE', 'Bitte eine Halle wählen.');
  }
  lock.waitLock(30000);
  try {
    var plan = appSaisonPlan_(o, sa.jahr), s = o.getSheetByName(APP_TAB_SAISON) || appBlatt_(o, APP_TAB_SAISON, 'Wochenplan der nächsten Saison (aus der App)', APP_KOPF_SAISON,
      [60, 100, 80, 160, 180, 90, 60, 60, 60, 180, 160, 200, 120, 120, 80, 60, 80, 150, 130]), n = APP_KOPF_SAISON.length;
    if (!plan.gespeichert) {   // erste Änderung: den ganzen Plan ablegen
      var r0 = Math.max(s.getLastRow() + 1, APP.R0), zeilen = [[sa.jahr, '-', 'Merker', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '']].concat(plan.bloecke.map(function (y) { return appSaisonZeile_(sa.jahr, y, null); }));
      var fehlt = r0 + zeilen.length + 40 - s.getMaxRows(); if (fehlt > 0) s.insertRowsAfter(s.getMaxRows(), fehlt);
      s.getRange(r0, 7, zeilen.length + 40, 2).setNumberFormat('@');
      s.getRange(r0, 1, zeilen.length, n).setValues(zeilen);
      plan.bloecke.forEach(function (y, i) { y.zeile = r0 + 1 + i; });
    }
    var alt = plan.bloecke.filter(function (y) { return y.id === id; })[0];
    if (a.weg) { if (alt) s.deleteRow(alt.zeile); return { ok: true, id: id, text: 'Block gelöscht.' }; }
    if (!alt && !a.neu) return appFehler_('EINGABE', 'Diesen Block gibt es nicht mehr. Bitte neu laden.');
    neu = alt || { id: id, zweit: '', ersatz: '', assi1: '', assi2: '', satz: '' };
    if (!alt) {
      neu.art = x.art === 'Blocker' ? 'Blocker' : 'Training'; neu.training = appText_(x.training, 60);
      neu.kader = neu.art === 'Blocker' ? '' : appText_(x.kader, 120); neu.farbe = /^#[0-9a-f]{6}$/i.test(x.farbe || '') ? x.farbe : '';
      if (neu.art === 'Training') {
        var wie = plan.bloecke.concat(appSaisonAusTrainings_(o)).filter(function (y) { return y.art === 'Training' && y.training === neu.training && y.kader === neu.kader; })[0];
        if (!wie) return appFehler_('EINGABE', 'Bitte ein Training aus der Liste wählen.');
        neu.satz = wie.satz; neu.farbe = wie.farbe;
      }
    } else if (neu.art === 'Blocker' && x.training) neu.training = appText_(x.training, 60);
    if (!neu.training) return appFehler_('EINGABE', 'Bitte einen Namen angeben.');
    if (neu.art === 'Training' && x.haupt !== undefined) {
      neu.haupt = appListe_(appText_(x.haupt, 200)).slice(0, 4).join(', ');
      ['zweit', 'ersatz', 'assi1', 'assi2'].forEach(function (f) { if (x[f] !== undefined) neu[f] = appListe_(appText_(x[f], 200)).slice(0, 4).join(', '); });   // „Zurück“ im Planer bringt auch diese wieder
      var wer = appListe_(neu.haupt).map(appNorm_); ['zweit', 'ersatz', 'assi1', 'assi2'].forEach(function (f) { neu[f] = appListe_(neu[f]).filter(function (p) { return wer.indexOf(appNorm_(p)) < 0; }).join(', '); });   // niemand doppelt
    }
    neu.haupt = neu.haupt || '';
    neu.minuten = lager ? Math.min(600, Math.max(15, Number(x.minuten) || neu.minuten || 90)) : bis - von;
    neu.tag = lager ? '' : x.tag; neu.beginn = lager ? '' : appZeitText_(x.beginn); neu.ende = lager ? '' : appZeitText_(x.ende); neu.halle = lager ? '' : x.halle;
    var z = alt ? alt.zeile : Math.max(s.getLastRow() + 1, APP.R0);
    if (z > s.getMaxRows()) s.insertRowsAfter(s.getMaxRows(), 20);
    s.getRange(z, 7, 1, 2).setNumberFormat('@');
    s.getRange(z, 1, 1, n).setValues([appSaisonZeile_(sa.jahr, neu, b)]);
  } finally { lock.releaseLock(); }
  delete neu.zeile;
  return { ok: true, block: neu, text: 'Gespeichert.' };
}

/** „Trainer übernehmen“: a.liste = [{ name, an, rolle, neu, email }]. Gilt ab 1.9. der neuen Saison. neu = über „+“ dazugekommen (Name wie im Tab „Trainer“: Nachname Vorname). */
function appSaisonTrainerSpeichern_(b, a) {
  var nein = appSaisonDarf_(b); if (nein) return nein;
  var sa = appSaisonNaechste_(), o = SpreadsheetApp.openById(APP.OBMANN_ID), lock = LockService.getScriptLock(), st, liste = Array.isArray(a.liste) ? a.liste.slice(0, 80) : [], an = 0;
  if (Number(a.jahr) !== sa.jahr) return appFehler_('EINGABE', 'Inzwischen wird die Saison ' + sa.kurz + ' geplant. Bitte neu laden.');
  lock.waitLock(30000);
  try {
    st = appSaisonStand_(sa.jahr);
    var falsch = '', da = {}, namen = {};
    appTrainerZeilen_(o).forEach(function (z) { if (String(z[3] || '').trim()) namen[appNorm_(z[3])] = true; });
    for (var i = 0; i < liste.length; i++) {
      var x = liste[i], n = x && x.neu ? appText_(x.name, 60) : '', k = appNorm_(n), mail = n ? appEmail_(x.email) : '';
      if (!n) continue;
      if (!/\S \S/.test(n) || /[,;|]/.test(n)) return appFehler_('EINGABE', 'Bitte Vor- und Nachname angeben.');
      if (namen[k]) return appFehler_('EINGABE', n + ' steht schon in der Liste.');
      if (String(x.email || '').trim() && !mail) return appFehler_('EINGABE', 'Die E-Mail-Adresse von ' + n + ' stimmt nicht.');
      if (!x.an) { delete st.trainer[k]; continue; }
      st.trainer[k] = { an: 1, rolle: x.rolle, neu: 1, name: n, email: mail };
    }
    appSaisonTrainer_(o, st).forEach(function (t) {
      var w = liste.filter(function (x) { return x && appNorm_(x.name) === appNorm_(t.name); })[0], k = appNorm_(t.name), alt = st.trainer[k] || {};
      if (!w) { if (t.an) an++; return; }
      if (w.an && APP_SAISON_ROLLEN.indexOf(w.rolle) < 0) falsch = falsch || t.name;
      st.trainer[k] = { an: w.an ? 1 : 0, rolle: APP_SAISON_ROLLEN.indexOf(w.rolle) >= 0 ? w.rolle : '' };
      if (alt.neu) { st.trainer[k].neu = 1; st.trainer[k].name = alt.name; st.trainer[k].email = alt.email; }
      if (w.an) an++;
    });
    if (falsch) return appFehler_('EINGABE', 'Bitte eine Rolle für ' + falsch + ' wählen.');
    if (!an) return appFehler_('EINGABE', 'Bitte mindestens eine Person anhaken.');
    st.trainerAm = new Date().toISOString();
    appSaisonStandSetzen_(sa.jahr, st);
  } finally { lock.releaseLock(); }
  return { ok: true, trainer: appSaisonTrainer_(o, st), text: an + ' Trainer:innen für ' + sa.kurz + ' übernommen. Das gilt ab 1.9.' + sa.jahr + '.' };
}

/** Haken „Plan überarbeitet“ setzen oder wegnehmen (a.wert). Mit Haken kommen keine Erinnerungen mehr; der Plan bleibt bis 31.8. änderbar. */
function appSaisonFertig_(b, a) {
  var nein = appSaisonDarf_(b); if (nein) return nein;
  var sa = appSaisonNaechste_(), lock = LockService.getScriptLock(), st;
  if (Number(a.jahr) !== sa.jahr) return appFehler_('EINGABE', 'Inzwischen wird die Saison ' + sa.kurz + ' geplant. Bitte neu laden.');
  lock.waitLock(30000);
  try { st = appSaisonStand_(sa.jahr); st.fertig = a.wert ? { am: new Date().toISOString(), von: b.name } : null; appSaisonStandSetzen_(sa.jahr, st); } finally { lock.releaseLock(); }
  return { ok: true, fertig: st.fertig, text: a.wert ? 'Der Plan für ' + sa.kurz + ' ist überarbeitet. Er gilt ab 1.9.' + sa.jahr + '.' : 'Haken entfernt.' };
}

/** Alle 15 Minuten geprüft: Ohne Haken bekommt der Obmann um 9 Uhr eine Nachricht, am 17.8. (zwei Wochen vor Saisonende) und vom 25. bis 31.8. täglich. */
function appSaisonErinnern_() {
  var h = appHeute_(), sa = appSaisonNaechste_(), tag = h.getDate(), std = Number(Utilities.formatDate(new Date(), 'Europe/Vienna', 'HH'));
  if (std >= 9 && std < 20 && sa.jahr > APP_SAISON_AB) {   // Ergebnis des Wechsels: nicht um Mitternacht melden
    var j = sa.jahr - 1, w = appSaisonStand_(j);
    if (w.melden) {
      delete w.melden; appSaisonStandSetzen_(j, w);
      var hi = (w.hinweise || []).length;
      appPushAn_(appObmannMails_(), w.am ? { titel: 'Saison ' + appSaisonKurz_(j) + ' ist bereit', text: 'Wochenplan und Trainer:innen sind übernommen, die Mitgliedsbeiträge stehen auf unbezahlt.' + (hi ? ' ' + (hi === 1 ? 'Ein Hinweis steht' : hi + ' Hinweise stehen') + ' im Saisonplan.' : ''), url: './#saison', tag: 'saisonwechsel-' + j }
        : { titel: 'Saisonwechsel ' + appSaisonKurz_(j) + ' hängt', text: 'Die Umstellung hat noch nicht geklappt. Die App versucht es täglich weiter. Bitte Basti Bescheid geben.', url: './#saison', tag: 'saisonwechsel-' + j });
    }
  }
  if (h.getMonth() !== 7 || !(tag === 17 || tag >= 25) || std < 9 || std > 11) return 0;
  var st = appSaisonStand_(sa.jahr), iso = appIso_(h), rest = 32 - tag;
  if (st.fertig || st.push === iso) return 0;
  st.push = iso; appSaisonStandSetzen_(sa.jahr, st);
  var z = appZustaendig_().je, an = z.nachwuchs.concat(z.erwachsen);
  appPushAn_(an, { titel: 'Saisonplan ' + sa.kurz + ' noch offen', text: (tag === 17 ? 'In zwei Wochen' : rest === 1 ? 'Morgen' : 'In ' + rest + ' Tagen') + ' beginnt die neue Saison. Bitte Wochenplan und Trainer:innen prüfen und „Plan überarbeitet“ anhaken. Sonst gilt der Plan, wie er jetzt ist.', url: './#saison', tag: 'saisonplan-' + sa.jahr });
  return an.length;
}

/** „2026/27“ → „2027/28“, „Sep 26“ → „Sep 27“, „2027“ → „2028“ … j = Startjahr der NEUEN Saison. */
function appSaisonText_(t, j) {
  var a = j - 1, z = function (n) { return ('0' + n % 100).slice(-2); }, A = String(a), B = String(j), re = new RegExp('(' + A + '|' + z(a) + ')(\\s?/\\s?)(' + B + '|' + z(j) + ')(?!\\d)|\\b(' + z(a) + z(j) + ')\\b|\\b(' + A + '|' + B + ')\\b|\\b((?:Sep|Okt|Nov|Dez|Jän|Jan|Feb|Mär|Apr|Mai|Jun|Jul|Aug)[a-zä]*\\.? )(' + z(a) + '|' + z(j) + ')(?!\\d)', 'g');
  return String(t).replace(re, function (ganz, x, sl, y, eng, jahr, monat, kurz) {
    if (sl) return (x.length === 4 ? B : z(j)) + sl + (y.length === 4 ? String(j + 1) : z(j + 1));
    if (eng) return z(j) + z(j + 1);
    if (jahr) return String(Number(jahr) + 1);
    return monat + z(Number(kurz) + 1);
  });
}
/** Feste Texte und Datumswerte der alten Saison um ein Jahr weiterstellen (Formeln bleiben). Gelesen wird aus der Sicherung, damit ein zweiter Lauf nichts doppelt weiterstellt. */
function appSaisonWeiter_(s, alt, zeilen, spalten, j) {
  zeilen = Math.min(zeilen, alt.getLastRow()); spalten = Math.min(spalten, alt.getLastColumn());
  if (zeilen < 1 || spalten < 1) return;
  var r = alt.getRange(1, 1, zeilen, spalten), w = r.getValues(), f = r.getFormulas(), jetzt = s.getRange(1, 1, zeilen, spalten).getValues(), ab = new Date(j - 1, 8, 1), bis = new Date(j, 7, 31, 23, 59);
  w.forEach(function (z, i) { z.forEach(function (v, c) {
    if (f[i][c] || v === '' || jetzt[i][c] === '') return;   // schon geleerte Buchungen bleiben leer
    var n = v;
    if (v instanceof Date) { if (v >= ab && v <= bis) n = v.getMonth() === 1 && v.getDate() >= 28 ? new Date(v.getFullYear() + 1, 2, 0) : new Date(v.getFullYear() + 1, v.getMonth(), v.getDate()); }
    else if (typeof v === 'string' && !/^Stand/.test(v)) n = appSaisonText_(v, j);
    if (n !== v) s.getRange(i + 1, c + 1).setValue(n);
  }); });
}

/** Inhalt eines Tabs ab einer Zeile leeren, Formatierung bleibt. */
function appSaisonLeeren_(ss, name, ab) {
  var s = ss.getSheetByName(name), n = s ? s.getLastRow() - ab + 1 : 0;
  if (n > 0) s.getRange(ab, 1, n, s.getLastColumn()).clearContent();
}

/** Schulferien Salzburg nach den gesetzlichen Regeln (Schulzeitgesetz). Semesterferien werden manchmal per Verordnung verlegt (2027 war das so) → Hinweis im Tab. */
function appSaisonFerien_(j) {
  var t = function (a, m, d) { return new Date(a, m, d); }, sommer = function (a) { var d = t(a, 6, 5); return t(a, 6, 5 + (6 - d.getDay() + 7) % 7); }, ostern = null, f = appFeiertage_(j + 1);
  Object.keys(f).forEach(function (k) { if (f[k] === 'Ostersonntag') ostern = appDatum_(k); });
  var feb = t(j + 1, 1, 1), semester = 1 + (8 - feb.getDay()) % 7 + 7, plus = function (d, n) { return t(d.getFullYear(), d.getMonth(), d.getDate() + n); }, regel = 'Regel laut Schulzeitgesetz';
  return [['Sommerferien', sommer(j), plus(appSaisonSchulbeginn_(j), -1), regel], ['Herbstferien', t(j, 9, 27), t(j, 9, 31), regel], ['Weihnachtsferien', t(j, 11, 24), t(j + 1, 0, 6), regel],
    ['Semesterferien', t(j + 1, 1, semester), t(j + 1, 1, semester + 5), regel + ' – BITTE PRÜFEN, kann verlegt werden'], ['Osterferien', plus(ostern, -8), plus(ostern, 1), regel], ['Pfingstferien', plus(ostern, 48), plus(ostern, 50), regel],
    ['Sommerferien', sommer(j + 1), plus(appSaisonSchulbeginn_(j + 1), -1), regel]];
}

/**
 * Obmann-Datei auf die neue Saison stellen: Beschriftungen, Jahre, Ferien, Buchungen und Beiträge. Mitglieder, Zugänge, Tarife, Termine, PRAE (Eingang, App-PRAE) und alle App-Tabs bleiben.
 * alt = Sicherung (Quelle aller alten Werte). FIN_JAHR kommt zuletzt und ist die Marke „umgestellt“.
 */
function appSaisonObmann_(ss, alt, j, st) {
  var s;
  [['Obmann-Gesamtübersicht', 40, 4], ['PRAE-Übersicht', 20, 4], ['Jahreskalender', 1, 8]].forEach(function (x) { var t = ss.getSheetByName(x[0]), q = alt.getSheetByName(x[0]); if (t && q) appSaisonWeiter_(t, q, x[1], x[2], j); });
  // Finanzen: zuerst die Buchungen leeren (Zeilen zwischen Kopf „Datum …“ und „Summe“, berechnete Spalten bleiben), dann Monate und Gültigkeiten weiterstellen
  if ((s = ss.getSheetByName('Finanzen'))) {
    var q = alt.getSheetByName('Finanzen'), sp = Math.min(s.getLastColumn(), 16), w = q.getRange(1, 1, q.getLastRow(), sp).getValues(), f = q.getRange(1, 1, q.getLastRow(), sp).getFormulas();
    for (var i = 1; i < w.length; i++) {
      if (!/^Datum/.test(String(w[i][0])) || !/Buchungen \(IST\)|Ausgaben Camp/.test(w[i - 1].join(' ') + (i > 1 ? ' ' + w[i - 2].join(' ') : ''))) continue;
      var bis = i + 1; while (bis < w.length && !/^(Summe|Trainingscamp)/.test(String(w[bis][0]).trim()) && bis - i <= 200) bis++;
      for (var c = 0; c < sp && String(w[i][c]).trim(); c++) {
        for (var a = i + 1; a < bis; a++) if (!f[a][c] && w[a][c] !== '' && w[a][c] !== false) s.getRange(a + 1, c + 1).setValue(w[a][c] === true ? false : '');
      }
      i = bis;
    }
    w.forEach(function (z, i) { if (/^IST (Einnahmen|Ausgaben)$/.test(String(z[0]).trim())) for (var c = 1; c < Math.min(sp, 13); c++) if (typeof z[c] === 'number' && z[c] && !f[i][c]) s.getRange(i + 1, c + 1).setValue(0); });   // fest eingetragene Ist-Werte der alten Saison
    SpreadsheetApp.flush();
    appSaisonWeiter_(s, q, q.getLastRow(), 13, j);
  }
  if ((s = ss.getSheetByName('JK-Daten'))) {
    var tage = []; for (var d = new Date(j, 8, 1); d <= new Date(j + 1, 7, 31); d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) tage.push([d, '', '', '']);
    var mehr = tage.length + 1 - s.getMaxRows(); if (mehr > 0) s.insertRowsAfter(s.getMaxRows(), mehr);
    s.getRange(2, 1, tage.length, 4).setValues(tage);
  }
  if ((s = ss.getSheetByName('Ferien'))) {   // nur ergänzen, was fehlt: Der Tab holt sich die amtlichen Termine selbst, und eigene Einträge bleiben
    var da = s.getLastRow() >= APP.R0 ? s.getRange(APP.R0, 1, s.getLastRow() - APP.R0 + 1, 3).getValues().filter(function (z) { return z[1] instanceof Date && z[2] instanceof Date; }) : [];
    var fehlt = appSaisonFerien_(j).filter(function (f) { return !da.some(function (z) { return z[1] <= f[2] && z[2] >= f[1]; }); });
    if (fehlt.length) { var r0 = Math.max(s.getLastRow() + 1, APP.R0), zu = r0 + fehlt.length - 1 - s.getMaxRows(); if (zu > 0) s.insertRowsAfter(s.getMaxRows(), zu); s.getRange(r0, 1, fehlt.length, 4).setValues(fehlt); }
  }
}

/** Mitgliedsbeiträge, Saisonkarten, Ligagebühr und Camp stehen ab 1.9. bei allen wieder auf unbezahlt. Läuft genau einmal (Stand „beitraege“). Der Tab behält seinen Namen, Skripte im Sheet kennen ihn so. → Anzahl der Haken */
function appSaisonBeitraege_(ss, alt, j) {
  var ist = function (x) { return /^Memberlist/i.test(x.getName()); }, s = ss.getSheets().filter(ist)[0], q = alt.getSheets().filter(ist)[0], weg = 0;
  if (!s || !q) return 0;
  var m = s.getRange(1, 1, Math.min(12, s.getLastRow()), s.getLastColumn()).getDisplayValues(), kz = -1;
  m.forEach(function (z, i) { if (kz < 0 && z.indexOf('Vorname') >= 0 && z.indexOf('Nachname') >= 0) kz = i; });
  if (kz < 0) throw new Error('Memberlist: Kopfzeile fehlt');
  if (kz > 0) appSaisonWeiter_(s, q, kz, s.getLastColumn(), j);
  if (s.getLastRow() > kz + 1) m[kz].forEach(function (h, c) {
    if (!/^[12]\. ·|^Saisonkarte|^Ligageb|^Camp /.test(h.replace(/\s+/g, ' '))) return;
    var r = s.getRange(kz + 2, c + 1, s.getLastRow() - kz - 1, 1), v = r.getValues(), f = r.getFormulas();
    if (f.some(function (z) { return z[0]; })) return;
    var n = v.filter(function (z) { return z[0] === true; }).length; weg += n;
    if (n) r.setValues(v.map(function (z) { return [z[0] === true ? false : z[0]]; }));
  });
  return weg;
}

/** Plan in den Tab „Trainings“: Die Standardwoche wird ersetzt, Ferientrainings darunter bleiben. → Anzahl */
function appSaisonTrainingsSchreiben_(ss, bloecke) {
  var s = ss.getSheetByName('Trainings'), t = appTrainingsKopf_(s.getDataRange().getDisplayValues()), rang = function (x) { return (APP_WOCHENTAGE.indexOf(x) + 6) % 7; };
  if (!t || t.spalte('Tag') < 0) throw new Error('Tab Trainings: Kopfzeile fehlt');
  var plan = bloecke.filter(function (x) { return x.art === 'Training' && x.tag; }).sort(function (x, y) { return rang(x.tag) - rang(y.tag) || x.beginn.localeCompare(y.beginn) || x.training.localeCompare(y.training, 'de'); });
  var erste = t.kz + 2, da = 0;   // 1-basiert
  t.zeilen.some(function (z) { if (!t.wert(z)('Tag') || APP_FERIEN_RE.test(t.wert(z)('Training'))) return true; da++; return false; });
  if (!plan.length || !da) throw new Error('Keine Trainings im Plan');
  var sSatz = t.spalte('Stundensatz'), formel = '';
  if (sSatz >= 0) s.getRange(erste, sSatz + 1, da, 1).getFormulasR1C1().some(function (z) { formel = z[0]; return !!formel; });
  if (plan.length > da) s.insertRowsAfter(erste + da - 1, plan.length - da);
  else if (plan.length < da) s.deleteRows(erste + plan.length, da - plan.length);
  var feld = { 'Tag': 'tag', 'Training': 'training', 'Kader': 'kader', 'Haupttrainer:in': 'haupt', '2.Trainer:in': 'zweit', '1.Ersatztrainer': 'ersatz', 'Assistent 1': 'assi1', 'Assistent 2': 'assi2', 'Beginn': 'beginn', 'Ende': 'ende', 'Farbe': 'farbe' };
  Object.keys(feld).forEach(function (n) { var c = t.spalte(n); if (c >= 0) s.getRange(erste, c + 1, plan.length, 1).setValues(plan.map(function (x) { return [x[feld[n]]]; })); });
  if (t.spalte('Ort') >= 0) s.getRange(erste, t.spalte('Ort') + 1, plan.length, 1).setValues(plan.map(function (x) { return [APP_HALLEN_NAME[x.halle] || x.halle]; }));
  if (sSatz >= 0) plan.forEach(function (x, i) { var c = s.getRange(erste + i, sSatz + 1); if (x.satz === '' && formel) c.setFormulaR1C1(formel); else c.setValue(Number(x.satz) || 0); });
  if (t.spalte('Farbe') >= 0) try { s.getRange(erste, t.spalte('Farbe') + 1, plan.length, 1).setBackgrounds(plan.map(function (x) { return [x.farbe || '#FFFFFF']; })); } catch (x) { console.log('Farben: ' + x); }
  return plan.length;
}

/** Tab „Trainer“ und „App-Benutzer“: Wer ab jetzt dabei ist, bekommt Status, Rolle und Zugang als Trainer:in; über „+“ Dazugekommene eine neue Zeile. Abgesetzte bleiben bis zur letzten PRAE (appSaisonAbsetzen_). → Hinweise */
function appSaisonTrainerSchreiben_(ss, st) {
  var s = ss.getSheetByName(APP.TAB_TRAINER), hinweise = [], sagen = function (t) { if (hinweise.indexOf(t) < 0) hinweise.push(t); }, da = {}, letzte = 1;
  var fin = ss.getSheetByName('Finanzen'), rollen = fin ? fin.getRange(4, 1, 7, 1).getDisplayValues().map(function (z) { return z[0].trim(); }) : [];
  var rolleSetzen = function (zeile, w, name) {
    var wort = rollen.filter(function (r) { return appSaisonRolle_(r) === w.rolle; })[0];
    if (!wort && w.rolle === 'Trainer' && appGehaltRolle_(ss, 'Trainer')) { rollen.push('Trainer'); wort = 'Trainer'; }   // neue Rolle, beginnt mit 0 €
    if (!wort) sagen('Für die Rolle „' + w.rolle + '“ gibt es im Tab „Finanzen“ noch keinen Stundensatz.');
    var feld = s.getRange(zeile, 3);
    try { feld.setValue(wort || w.rolle); SpreadsheetApp.flush(); return; } catch (x) { console.log('Rolle: ' + x); }
    try {   // Auswahlliste kennt die Rolle noch nicht: nur in dieser Zelle ergänzen, sonst verlieren die übrigen ihre Farben
      var regel = feld.getDataValidation(), werte = regel.getCriteriaValues()[0];
      feld.setDataValidation(regel.copy().requireValueInList(werte.concat(wort || w.rolle), true).build()).setValue(wort || w.rolle); SpreadsheetApp.flush();
    }
    catch (x) { sagen('Die Rolle „' + w.rolle + '“ nimmt der Tab „Trainer“ nicht an. Bitte dort in der Auswahlliste ergänzen und bei ' + name + ' setzen.'); }
  };
  s.getDataRange().getDisplayValues().forEach(function (z, i) {
    var k = appNorm_(z[3]), w = st.trainer[k];
    if (k) letzte = i + 1;
    if (!i || !k || da[k] || /^[-–—]+$/.test(z[2].trim())) return;
    da[k] = true;
    if (!w || !w.an) return;
    if (z[0] !== 'Aktiv') s.getRange(i + 1, 1).setValue('Aktiv');
    if (w.rolle && (appSaisonRolle_(z[2]) !== w.rolle || !rollen.some(function (r) { return appSaisonRolle_(r) === w.rolle; }))) rolleSetzen(i + 1, w, z[3]);
  });
  Object.keys(st.trainer).forEach(function (k) {
    var w = st.trainer[k];
    if (!w.neu || !w.an || da[k]) return;
    letzte++;
    if (letzte > s.getMaxRows()) s.insertRowsAfter(s.getMaxRows(), 5);
    if (letzte > 2) try { s.getRange(letzte - 1, 1, 1, 7).copyFormatToRange(s, 1, 7, letzte, letzte); } catch (x) { console.log('Format: ' + x); }
    s.getRange(letzte, 1).setValue('Aktiv'); s.getRange(letzte, 4, 1, 2).setValues([[appOhneFormel_(w.name), w.email || '']]);
    rolleSetzen(letzte, w, w.name);
  });
  appAlleBenutzer_(true).forEach(function (u) { if (u.rollen.indexOf('trainer') < 0) { var w = st.trainer[appNorm_(u.name)]; if (w && w.an) appTab_(APP.TAB_BENUTZER).getRange(u.zeile, 4).setValue(appSaisonRollenText_(u.zeile, true)); } });
  return hinweise;
}
/** Rollen aus App-Benutzer mit bzw. ohne „Trainer“, Schreibweise bleibt. */
function appSaisonRollenText_(zeile, mit) { var l = appListe_(appTab_(APP.TAB_BENUTZER).getRange(zeile, 4).getDisplayValue()).filter(function (r) { return !/^trainer$/i.test(r); }); return (mit ? l.concat('Trainer') : l).join(', '); }

/** Tab „Trainings-Import“ (Tarife und Trainings aus der Obmann-Datei) in festen Werten: Sonst rechnen alte Monate mit den neuen Sätzen, und in einer Kopie fehlt die Freigabe für IMPORTRANGE. Die Formeln stehen in der Notiz von A1. */
function appSaisonEinfrieren_(ss, werte) {
  var s = ss.getSheetByName('Trainings-Import'); if (!s) return;
  var formeln = []; s.getDataRange().getFormulas().forEach(function (z, i) { z.forEach(function (f, c) { if (f) formeln.push([i + 1, c + 1, f]); }); });
  if (!formeln.length) return;   // schon eingefroren
  var zeilen = werte.length + 5 - s.getMaxRows(), spalten = werte[0].length - s.getMaxColumns();
  if (zeilen > 0) s.insertRowsAfter(s.getMaxRows(), zeilen); if (spalten > 0) s.insertColumnsAfter(s.getMaxColumns(), spalten);
  s.getRange(1, 1).setNote(JSON.stringify(formeln));
  s.getDataRange().clearContent();
  s.getRange(1, 1, werte.length, werte[0].length).setValues(werte);
}
function appSaisonAuftauen_(ss) {
  var s = ss.getSheetByName('Trainings-Import'), n = s ? String(s.getRange(1, 1).getNote() || '') : '';
  if (n.charAt(0) !== '[') return;
  s.getDataRange().clearContent();
  JSON.parse(n).forEach(function (f) { s.getRange(f[0], f[1]).setFormula(f[2]); });
  s.getRange(1, 1).setNote('');
}

/** Trainerdatei auf die neue Saison stellen. alt = Sicherung. Stammdaten, Übermittlungen, Belege und Unterschrift bleiben. A1 im Personal Calender kommt zuletzt und ist die Marke „umgestellt“. → Trainings ohne passendes Gruppenblatt */
function appSaisonTrainerdatei_(ss, alt, j, person, bloecke, ferien) {
  var pc = ss.getSheetByName(APP_PC), apc = alt.getSheetByName(APP_PC), von = Number(apc.getRange(1, 1).getValue());
  if (!pc || !(von > 2000)) throw new Error('Tab „' + APP_PC + '“ passt nicht');
  appSaisonAuftauen_(ss);
  var tage = []; for (var d = new Date(j, 8, 1), i = 0; i < 366; i++, d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
    var iso = appIso_(d), f = d <= new Date(j + 1, 7, 31) && !appFeiertag_(iso) ? ferien.filter(function (x) { return iso >= x[1] && iso <= x[2]; })[0] : null;
    tage.push(['', '', f ? 'Ferien: ' + f[0] : '']);
  }
  pc.getRange(APP_PC_R0, 2, 366, 3).setValues(tage);
  appGruppen_(ss).forEach(function (n) {
    var g = ss.getSheetByName(n), q = alt.getSheetByName(n);
    if (q) [2, 4, 6].forEach(function (r) { var t = String(q.getRange(r, 1).getValue()), neu = t; for (var y = von + 1; y <= j; y++) neu = appSaisonText_(neu, y); if (t && neu !== t) g.getRange(r, 1).setValue(neu); });
    var jz = g.getRange(APP_GR_R0, 10, 366, 1), v = jz.getValues(); if (v.some(function (z) { return z[0] === true; })) jz.setValues(v.map(function () { return [false]; }));
    g.getRange(APP_GR_R0, 2, 366, 1).clearNote();   // Zeiten der Ferientrainings
  });
  var ohne = appSaisonZeiten_(ss, j, person, bloecke);
  SpreadsheetApp.flush();
  pc.getRange(1, 1).setValue(j);
  return ohne;
}
/** Trainingszeiten einer Person laut Plan in ihre Gruppenblätter, September bis Juni (wie bisher). Zählt für Haupttrainer:in, 2. Trainer:in und Assistenz. */
function appSaisonZeiten_(ss, j, person, bloecke) {
  var gruppen = appGruppen_(ss), nach = {}, k = appNorm_(person), ohne = [];
  gruppen.forEach(function (n) { nach[n] = {}; });
  bloecke.forEach(function (x) {
    if (x.art !== 'Training' || !x.tag || !appListe_([x.haupt, x.zweit, x.assi1, x.assi2].join(',')).some(function (n) { return appNorm_(n) === k; })) return;
    var g = [x.training].concat(appListe_(x.kader)).map(function (n) { return gruppen.filter(function (y) { return appNorm_(y) === appNorm_(n); })[0]; }).filter(Boolean)[0], w = APP_WOCHENTAGE.indexOf(x.tag);
    if (!g) { if (ohne.indexOf(x.training) < 0) ohne.push(x.training); return; }
    if (!nach[g][w]) nach[g][w] = [appZeitAnteil_(x.beginn), appZeitAnteil_(x.ende)];
    else if (ohne.indexOf(x.training) < 0) ohne.push(x.training + ' (' + x.tag + ', zweite Zeit)');
  });
  gruppen.forEach(function (n) {
    var zeilen = []; for (var i = 0; i < 366; i++) { var d = new Date(j, 8, 1 + i); zeilen.push(d < new Date(j + 1, 6, 1) && nach[n][d.getDay()] || ['', '']); }
    ss.getSheetByName(n).getRange(APP_GR_R0, 2, 366, 2).setValues(zeilen);
  });
  return ohne;
}

/** Neue Trainerdatei: Kopie einer schon umgestellten Datei ohne alles Persönliche. Klappt das Leeren nicht vollständig, kommt die Kopie in den Papierkorb. */
function appSaisonNeueDatei_(vorlageId, name, email, j, bloecke, ferien) {
  var quelle = DriveApp.getFileById(vorlageId), eltern = quelle.getParents(), titel = quelle.getName().replace(/[^·]*$/, ' ' + name).trim();
  var datei = eltern.hasNext() ? quelle.makeCopy(titel, eltern.next()) : quelle.makeCopy(titel), ohne;
  try {
    var ss = SpreadsheetApp.openById(datei.getId()), s = ss.getSheetByName('Stammdaten'), p = ss.getSheetByName(APP_PRAE_BLATT);
    if (!s) throw new Error('Tab „Stammdaten“ fehlt');
    s.getRange(1, 1, s.getLastRow(), 1).getDisplayValues().forEach(function (z, i) {
      var f = z[0].trim(); if (!i || !f || /^(Name des Vereins|Obmann-)/.test(f)) return;
      s.getRange(i + 1, 2).setValue(f === APP_STAMM.name ? name : f === 'E-Mail' ? email || '' : '');
    });
    ['Übermittlungen', 'Rechnungen'].forEach(function (n) { appSaisonLeeren_(ss, n, 2); });
    if (p) {
      p.getImages().forEach(function (b) { b.remove(); });   // Unterschrift
      for (var t = 1; t <= 31; t++) p.getRange(appPraeTagZelle_(t)).setValue('');
      ['T11', 'B18'].forEach(function (z) { p.getRange(z).setValue(''); });
    }
    ss.getSheets().forEach(function (x) { if (/^Sicherung /.test(x.getName())) ss.deleteSheet(x); });
    ohne = appSaisonTrainerdatei_(ss, ss, j, name, bloecke, ferien);
    SpreadsheetApp.flush();
  } catch (x) { datei.setTrashed(true); throw x; }
  return { id: datei.getId(), ohne: ohne };
}

/** Serien aus der App (TRAINING_REIHEN) gelten für die alte Saison: Zeitraum weg, „angelegt von“ bleibt, solange es das Training im neuen Plan gibt. */
function appSaisonReihen_(bloecke, j) {
  var alt = appReihen_(), neu = {}, ab = j + '-09-01', von = {};
  Object.keys(alt).forEach(function (k) { if (alt[k].ab >= ab) neu[k] = alt[k]; if (alt[k].von) von[k.split('|')[0]] = alt[k].von; });
  bloecke.forEach(function (x) { var k = appTrainingsSchluessel_(x.training, x.tag, x.beginn), w = von[k.split('|')[0]]; if (x.art === 'Training' && x.tag && !neu[k] && w) neu[k] = { ab: ab, von: w }; });
  appJsonPropSetzen_('TRAINING_REIHEN', neu); appJsonPropSetzen_('TRAINING_NEU_AB', {});
}

/** Ist ein Wechsel offen? Liest nur Eigenschaften, damit der Aufruf alle 15 Minuten nichts kostet. */
function appSaisonFaellig_() {
  var j = appSaisonJahr_();
  if (j < APP_SAISON_AB) return 0;
  var st = appSaisonStand_(j);
  return st.am || (st.aufgegeben && st.aufgegeben === appIso_(appHeute_())) ? 0 : j;
}

/** Eigener Auslöser um Mitternacht des 1.9.: Die Termine für September werden gleich danach neu gerechnet (TermineErzeugen, gegen 0:20). Kommt er nicht, übernimmt AppViertelstunde. */
function AppSaisonwechsel() { var r = appSaisonFaellig_() ? appSaisonWechsel_() : { nichts: true }; Logger.log(JSON.stringify(r)); return r; }
function appSaisonAusloeser_() {
  var h = appHeute_(), da = ScriptApp.getProjectTriggers().filter(function (t) { return t.getHandlerFunction() === 'AppSaisonwechsel'; });
  if (h.getMonth() === 7 && h.getDate() === 31 && h.getFullYear() >= APP_SAISON_AB) { if (!da.length) ScriptApp.newTrigger('AppSaisonwechsel').timeBased().at(new Date(h.getFullYear(), 8, 1, 0, 0, 30)).create(); }
  else da.forEach(function (t) { ScriptApp.deleteTrigger(t); });
}

/**
 * Saisonwechsel in den bestehenden Dateien. Jeder Schritt ist wiederholbar, weil alte Werte aus der Sicherung kommen und die Marke je Datei zuletzt gesetzt wird.
 * 1. Obmann-Datei sichern  2. Obmann-Datei umstellen  3. je Trainerdatei sichern und umstellen  4. neue Trainerdateien  5. fertig, Nachricht an den Obmann.
 */
function appSaisonWechsel_() {
  var anfang = Date.now(), j = appSaisonFaellig_(), lock = LockService.getScriptLock(), st;
  if (!j) return { nichts: true };
  lock.waitLock(20000);
  try {
    st = appSaisonStand_(j);
    if (st.laeuft && Date.now() - st.laeuft < 390000) return { laeuft: true };
    st.laeuft = Date.now(); appSaisonStandSetzen_(j, st);
  } finally { lock.releaseLock(); }
  var merken = function () { appSaisonStandSetzen_(j, st); }, dazu = function (l) { st.hinweise = (st.hinweise || []).concat(l).filter(function (x, i, y) { return y.indexOf(x) === i; }).slice(0, 15); };
  var zeit = function () { return Date.now() - anfang < APP_SAISON_LAUF; }, titel = 'Sicherung ' + (j - 1) + '/' + ('0' + j % 100).slice(-2) + ' · ';
  try {
    var o = SpreadsheetApp.openById(APP.OBMANN_ID), quelle = DriveApp.getFileById(APP.OBMANN_ID), fj = o.getRangeByName('FIN_JAHR'), marke = fj ? Number(fj.getValue()) : 0;
    if (!st.obmFertig && marke === j && st.beitraege) { st.obmFertig = 1; merken(); }   // Abbruch direkt nach der Marke
    if (!st.obmFertig && marke !== j - 1) throw new Error('FIN_JAHR ist ' + marke + ', erwartet ' + (j - 1));
    if (!st.ordner) { var eltern = quelle.getParents(); st.ordner = appOrdner_(eltern.hasNext() ? eltern.next() : null, 'Sicherung Saison ' + (j - 1) + '-' + ('0' + j % 100).slice(-2)).getId(); merken(); }
    var ordner = DriveApp.getFolderById(st.ordner);
    // Kopie anlegen oder eine schon angelegte wiederfinden (Abbruch direkt nach dem Kopieren)
    var sichern = function (f) { var n = titel + f.getName(), it = ordner.getFilesByName(n); return (it.hasNext() ? it.next() : f.makeCopy(n, ordner)).getId(); };

    if (!st.obm) { st.obm = sichern(quelle); merken(); }
    var alt = SpreadsheetApp.openById(st.obm), ferien = appSaisonFerien_(j).map(function (f) { return [f[0], appIso_(f[1]), appIso_(f[2])]; }), werte;
    var td = appTrainerDateienAusBlatt_(alt), fest = alt.getSheetByName('Trainings-Import');
    if (!fest) {   // Stand der Tarife vor der Umstellung, für alle Trainerdateien gleich
      Object.keys(td).some(function (k) {
        try { var x = SpreadsheetApp.openById(td[k]).getSheetByName('Trainings-Import'), w = x && x.getDataRange().getDisplayValues().length ? x.getDataRange().getValues() : null; if (w && w.length > 90 && !w.some(function (z) { return /^#(REF|ERROR|N\/A|NAME)/.test(String(z[0])); })) werte = w; } catch (x) { console.log('Tarife aus ' + k + ': ' + x); }
        return !!werte;
      });
      if (!werte) throw new Error('Trainings-Import ist in keiner Trainerdatei lesbar');
      fest = alt.insertSheet('Trainings-Import'); fest.getRange(1, 1, werte.length, werte[0].length).setValues(werte); SpreadsheetApp.flush();
    } else werte = fest.getDataRange().getValues();

    var plan = appSaisonPlan_(o, j), bloecke = plan.bloecke, trainer = appSaisonTrainer_(o, st);
    if (!st.obmFertig) {
      if (!st.beitraege) { st.bezahlt = appSaisonBeitraege_(o, alt, j); st.beitraege = 1; merken(); }
      appSaisonObmann_(o, alt, j, st);
      if (plan.gespeichert && bloecke.some(function (x) { return x.art === 'Training' && x.tag; })) appSaisonTrainingsSchreiben_(o, bloecke);
      appSaisonReihen_(bloecke, j);
      trainer.forEach(function (t) { var k = appNorm_(t.name); if (t.an && !t.dazu && !t.aktiv && !td[k]) st.trainer[k].datei = 1; });   // war inaktiv und hatte nie eine Datei
      merken();
      dazu(appSaisonTrainerSchreiben_(o, st));
      SpreadsheetApp.flush();
      fj.setValue(j); SpreadsheetApp.flush();
      var weg = {}; trainer.forEach(function (x) { if (!x.an) weg[appNorm_(x.name)] = x.name; });
      bloecke.forEach(function (x) { if (x.art === 'Training' && x.tag) appListe_(x.haupt).forEach(function (p) { if (weg[appNorm_(p)]) dazu([p + ' ist nicht mehr dabei, steht aber noch als Haupttrainer:in bei ' + x.training + ' (' + x.tag + ').']); }); });
      try { quelle.setName(appSaisonText_(alt.getName().replace(titel, ''), j)); } catch (x) { console.log('Name: ' + x); }
      st.obmFertig = 1; merken();
    }

    // Trainerdateien: Abgesetzte werden nur eingefroren, ihre Datei bleibt die der alten Saison
    var wer = trainer.filter(function (t) { return td[appNorm_(t.name)] && (t.an || t.aktiv); }), drin = {}; trainer.forEach(function (t) { drin[appNorm_(t.name)] = true; });
    appTrainerZeilen_(o).forEach(function (z) { var k = appNorm_(z[3]); if (z[0] === 'Aktiv' && td[k] && !drin[k]) { drin[k] = true; wer.push({ name: String(z[3]).trim(), an: true, aktiv: true }); } });   // ohne Trainer-Rolle, z. B. Kassier mit eigener Datei
    for (var i = 0; i < wer.length && zeit(); i++) {
      var t = wer[i], id = td[appNorm_(t.name)], e = st.dateien[id] = st.dateien[id] || {};
      if (e.u || (e.f || 0) >= APP_SAISON_VERSUCHE) continue;
      try {
        var ss = SpreadsheetApp.openById(id);
        if (!t.an) appSaisonEinfrieren_(ss, werte);
        else {
          if (Number(ss.getSheetByName(APP_PC).getRange(1, 1).getValue()) !== j) {
            if (!e.s) { e.s = sichern(DriveApp.getFileById(id)); merken(); }
            var kopie = SpreadsheetApp.openById(e.s); appSaisonEinfrieren_(kopie, werte); SpreadsheetApp.flush();
            var ohne = appSaisonTrainerdatei_(ss, kopie, j, t.name, bloecke, ferien);
            if (ohne.length) dazu([t.name + ': Zeiten bitte in der Trainerdatei ergänzen (' + ohne.join(', ') + ').']);
          }
          try { var na = DriveApp.getFileById(e.s).getName().replace(titel, ''), nn = appSaisonText_(na, j); if (nn !== na) DriveApp.getFileById(id).setName(nn); } catch (x) { console.log('Name: ' + x); }
        }
        SpreadsheetApp.flush(); e.u = t.an ? 1 : 2; delete e.f;
      } catch (x) { console.error('Saisonwechsel ' + t.name + ': ' + (x && x.stack || x)); e.f = (e.f || 0) + 1; if (e.f >= APP_SAISON_VERSUCHE) dazu(['Die Trainerdatei von ' + t.name + ' ließ sich nicht umstellen. Bitte Basti Bescheid geben.']); }
      merken();
    }
    var rest = wer.filter(function (t) { var e = st.dateien[td[appNorm_(t.name)]] || {}; return !e.u && (e.f || 0) < APP_SAISON_VERSUCHE; });
    if (rest.length) return { weiter: rest.length };

    // Neue Trainer:innen: Datei und Zugang
    var vorlage = wer.filter(function (t) { return (st.dateien[td[appNorm_(t.name)]] || {}).u === 1; })[0], neue = trainer.filter(function (t) { var w = st.trainer[appNorm_(t.name)] || {}; return t.an && !td[appNorm_(t.name)] && (w.neu || w.datei); });
    for (var q = 0; q < neue.length; q++) {
      var k = appNorm_(neue[q].name), w = st.trainer[k] || {};
      if (w.ok || (w.f || 0) >= APP_SAISON_VERSUCHE) continue;
      if (!zeit()) return { weiter: neue.length - q };
      try {
        if (!vorlage) throw new Error('keine Vorlage');
        if (!st.neue[k]) { var r = appSaisonNeueDatei_(td[appNorm_(vorlage.name)], neue[q].name, w.email, j, bloecke, ferien); st.neue[k] = r.id; merken(); if (r.ohne.length) dazu([neue[q].name + ': Zeiten bitte in der Trainerdatei ergänzen (' + r.ohne.join(', ') + ').']); }
        dazu(appSaisonZugang_(o, neue[q].name, w.email, st.neue[k]));
        dazu(['Neue Trainerdatei von ' + neue[q].name + ': im Tab „Trainings-Import“ einmal „Zugriff erlauben“ antippen, sonst fehlen die Stundensätze.']);
        w.ok = 1;
      } catch (x) { console.error('Neue Trainerdatei ' + neue[q].name + ': ' + (x && x.stack || x)); w.f = (w.f || 0) + 1; if (w.f < APP_SAISON_VERSUCHE) { merken(); return { weiter: 1 }; } dazu(['Für ' + neue[q].name + ' ließ sich keine Trainerdatei anlegen. Bitte Basti Bescheid geben.']); }
      st.trainer[k] = w; merken();
    }
    trainer.forEach(function (x) { if (!x.an) dazu([x.name + ' bleibt als Trainer:in eingetragen, bis die letzte PRAE erledigt ist (frühestens 1.10.).']); });
    st.am = new Date().toISOString(); delete st.fehler; delete st.aufgegeben; st.melden = 1; merken();
    appCacheNachSchreiben_({ email: '' }); appZaehlerNeu_(['gen', 'bgen']);
    try { CacheService.getScriptCache().removeAll(['kassa', 'obm', 'praefrei']); } catch (x) { console.log('Vorrat: ' + x); }
    return { fertig: true, hinweise: st.hinweise || [] };
  } catch (x) {
    console.error('Saisonwechsel: ' + (x && x.stack || x)); st.fehler = (st.fehler || 0) + 1;
    if (st.fehler % 4 === 0) st.aufgegeben = appIso_(appHeute_());   // morgen wieder
    if (st.fehler === 4) st.melden = 1;
    return { fehler: String(x && x.message || x) };
  } finally { st.laeuft = 0; merken(); }
}

/** Datei und App-Zugang einer neuen Trainerin / eines neuen Trainers eintragen. Verschickt nichts und gibt keine Datei frei. → Hinweise */
function appSaisonZugang_(o, name, email, id) {
  var s = o.getSheetByName(APP.TAB_TRAINER), k = appNorm_(name), zeile = 0, muster = '';
  s.getDataRange().getDisplayValues().forEach(function (z, i) { if (i && appNorm_(z[3]) === k && !zeile) zeile = i + 1; });
  s.getRange(1, 7, s.getLastRow(), 1).getFormulas().some(function (f) { muster = (/HYPERLINK\(\s*"[^"]*"\s*([;,])/.exec(f[0]) || [])[1] || ''; return !!muster; });
  if (zeile) { s.getRange(zeile, 6).setValue(id); s.getRange(zeile, 7).setFormula('=HYPERLINK("https://docs.google.com/spreadsheets/d/' + id + '/edit"' + (muster || ';') + '"Öffnen")'); }
  var alle = appAlleBenutzer_(true), bn = appTab_(APP.TAB_BENUTZER), u = alle.filter(function (x) { return appNorm_(x.name) === k; })[0], andere = email && alle.filter(function (x) { return x.email === appEmail_(email); })[0];
  if (u) { bn.getRange(u.zeile, 4).setValue(appSaisonRollenText_(u.zeile, true)); bn.getRange(u.zeile, 5).setValue(id); return u.aktiv ? [] : ['Der App-Zugang von ' + name + ' ist inaktiv. Bitte im Tab „App-Benutzer“ einschalten.']; }
  if (andere) return [name + ' hat noch keinen eigenen App-Zugang: Die E-Mail gehört schon zu ' + andere.name + '. Bitte im Tab „App-Benutzer“ klären.'];
  if (!appEmail_(email)) return [name + ' hat keine E-Mail hinterlegt und daher noch keinen App-Zugang.'];
  var z = Math.max(bn.getLastRow() + 1, APP.R0), neu = APP_KOPF_BENUTZER.map(function () { return ''; });
  if (z > bn.getMaxRows()) bn.insertRowsAfter(bn.getMaxRows(), 5);
  neu[0] = true; neu[1] = appOhneFormel_(name); neu[2] = appEmail_(email); neu[3] = 'Trainer'; neu[4] = id; neu[6] = 'Neu ab Saisonwechsel'; neu[7] = false;
  bn.getRange(z, 1, 1, neu.length).setValues([neu]); bn.getRange(z, 1).insertCheckboxes(); bn.getRange(z, 8).insertCheckboxes();
  return [];
}

/**
 * Datum aus der vorigen Saison → Sicherung der Trainerdatei, sonst null. Stunden vom August stehen nach dem Wechsel nur noch dort; Übermittlungen, Belege und Stammdaten bleiben in der laufenden Datei.
 * Vor der Umstellung und bei Abgesetzten (Datei bleibt in der alten Saison) ist es weiter die Datei selbst.
 */
function appSaisonAlt_(ss, datum) {
  var j = appSaisonJahr_();
  if (j < APP_SAISON_AB || !(datum instanceof Date) || datum >= new Date(j, 8, 1) || datum < new Date(j - 1, 8, 1)) return null;
  var e = appSaisonStand_(j).dateien[ss.getId()];
  return e && e.u === 1 && e.s ? SpreadsheetApp.openById(e.s) : null;
}

/** August der vorigen Saison sofort in den Tab „Eingang“ schreiben, damit Obmann und Kassier ihn nach dem Wechsel sicher sehen. Spalten wie dort: Trainer:in, Jahr, Monat, Status, Übermittelt am, Summe, Begründung, Bearbeitet von, Bearbeitet am, Datei-ID. */
function appEingangVorsaison_(name, jahr, monat, summe, dateiId) {
  var s = SpreadsheetApp.openById(APP.OBMANN_ID).getSheetByName('Eingang'), zeile = 0;
  if (!s) return;
  if (s.getLastRow() >= 2) s.getRange(2, 1, s.getLastRow() - 1, 3).getValues().forEach(function (z, i) { if (appNorm_(z[0]) === appNorm_(name) && Number(z[1]) === jahr && Number(z[2]) === monat) zeile = i + 2; });
  if (!zeile) { zeile = s.getLastRow() + 1; if (zeile > s.getMaxRows()) s.insertRowsAfter(s.getMaxRows(), 50); }
  s.getRange(zeile, 1, 1, 10).setValues([[name, jahr, monat, APP_ST.UEB, new Date(), summe, '', '', '', dateiId]]);
}

/** Täglich (AppTaeglich) ab 1. Oktober: Der Sicherungsordner wird zum Archiv, erledigte PRAE der alten Saison (auch der August) stehen auch in der gesicherten Obmann-Datei, und Abgesetzte verlieren die Trainerrolle, sobald nichts mehr offen ist. */
function appSaisonArchiv_() {
  var h = appHeute_(), j = appSaisonJahr_(h), st = appSaisonStand_(j), r = { nachgetragen: 0, abgesetzt: 0 };
  if (h < new Date(j, 9, 1) || !st.am || st.archiviert) return r;
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), alt = SpreadsheetApp.openById(st.obm), s = o.getSheetByName('Eingang'), q = alt.getSheetByName('Eingang'), offen = {}, ordner = DriveApp.getFolderById(st.ordner);
  if (ordner.getName().indexOf('Archiv') !== 0) ordner.setName('Archiv Saison ' + (j - 1) + '-' + ('0' + j % 100).slice(-2));
  if (s && q && s.getLastRow() >= 2) {   // im laufenden Tab bleiben die Zeilen stehen, sie tragen Jahr und Monat
    var sp = s.getLastColumn(), da = {}, key = function (z) { return appNorm_(z[0]) + '|' + Number(z[1]) + '|' + Number(z[2]); };
    if (q.getLastRow() >= 2) q.getRange(2, 1, q.getLastRow() - 1, 4).getValues().forEach(function (z, i) { da[key(z)] = { zeile: i + 2, st: z[3] }; });
    s.getRange(2, 1, s.getLastRow() - 1, sp).getValues().forEach(function (z) {
      var d = new Date(Number(z[1]), Number(z[2]) - 1, 1), x = da[key(z)];
      if (!String(z[0]).trim() || !(d < new Date(j, 8, 1)) || d < new Date(j - 1, 8, 1)) return;
      if (z[3] === APP_ST.UEB || z[3] === APP_ST.FREI) { offen[appNorm_(z[0])] = true; return; }   // wartet noch auf Obmann oder Kassier
      if (x && x.st === z[3]) return;
      var ziel = x ? x.zeile : q.getLastRow() + 1;
      if (ziel > q.getMaxRows()) q.insertRowsAfter(q.getMaxRows(), 20);
      q.getRange(ziel, 1, 1, sp).setValues([z]); da[key(z)] = { zeile: ziel, st: z[3] }; r.nachgetragen++;
    });
  }
  if (o.getSheetByName(APP_TAB_PRAE)) appPraeOffen_(o).forEach(function (x) { if (new Date(x.jahr, x.monat - 1, 1) < new Date(j, 8, 1)) offen[appNorm_(x.name)] = true; });
  var t = o.getSheetByName(APP.TAB_TRAINER), benutzer = appAlleBenutzer_(true), warten = 0;
  t.getDataRange().getDisplayValues().forEach(function (z, i) {
    var k = appNorm_(z[3]), w = st.trainer[k];
    if (!i || !k || !w || w.an || z[0] !== 'Aktiv' || /^[-–—]+$/.test(z[2].trim())) return;
    if (offen[k]) { warten++; return; }
    t.getRange(i + 1, 1).setValue('Inaktiv');
    benutzer.forEach(function (u) { if (appNorm_(u.name) === k && u.rollen.indexOf('trainer') >= 0) appTab_(APP.TAB_BENUTZER).getRange(u.zeile, 4).setValue(appSaisonRollenText_(u.zeile, false) || 'Spieler'); });
    if (z[5].trim()) try { DriveApp.getFileById(z[5].trim()).moveTo(ordner); } catch (x) { console.error('Saison-Archiv ' + z[3] + ': ' + (x && x.message || x)); }
    r.abgesetzt++;
  });
  if (r.abgesetzt) { appCacheNachSchreiben_({ email: '' }); appZaehlerNeu_(['gen', 'bgen']); }
  if (h >= new Date(j, 10, 1) && !warten && !Object.keys(offen).length) { st.archiviert = new Date().toISOString(); appSaisonStandSetzen_(j, st); }
  return r;
}
function appTrainerDateienAusBlatt_(ss) { var m = {}, s = ss.getSheetByName(APP.TAB_TRAINER); if (s) s.getDataRange().getDisplayValues().slice(1).forEach(function (z) { if (String(z[5] || '').trim()) m[appNorm_(z[3])] = String(z[5]).trim(); }); return m; }
