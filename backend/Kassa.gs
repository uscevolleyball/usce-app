/**
 * USCE App API – Kassier-Ansicht und Obmann-Kassa (0.9.4). Eigene Datei im Skript „USCE App API“.
 *
 *  - PRAE-Raster der Saison (Tab Eingang); nur die Rolle „Kassier“ hakt freigegebene PRAE als überwiesen ab
 *    (einzeln oder „Alle überweisen“ je Monat) → Trainerdatei „Übermittlungen“ Spalte J, Eingang-Status, App-PRAE,
 *    Push/Mail an Trainer:in und Obmann (wie der Kassier-Knopf aus 0.8).
 *  - Alle PRAE-PDFs eines Monats als ZIP, Belege (Tab „Rechnungen“ der Trainerdateien) je Person, Bankdaten
 *    (Stammdaten der Trainerdateien: IBAN/BIC), Budget & SOLL/IST (Tab Obmann-Gesamtübersicht, nur lesen).
 *  - Buchungen (0.9.5): Obmann stellt einen Antrag (Tab „App-Anträge“), der Kassier bestätigt oder lehnt ab; erst die
 *    Bestätigung schreibt in die Buchungstabelle der Gruppe im Tab Finanzen (erweiterter Dienst „Google Sheets API“).
 *    Beleg im Vereins-Drive „Kassa Belege/<Jahr>/<MM Monat>“. Direkt buchen darf nur Admin.
 *  - Export Monat/Saison als CSV und Beleg-ZIP, Camp-Zahlungen (Spalten Camp Anzahlung/Rest der Memberlist).
 *  - Obmann: offene Mitgliedsbeiträge (laut Finanzen-Tarif, fällige Posten) + Erinnerungsmail: Vorschau in der App, gesendet erst mit „Senden“.
 * Lesen dürfen Kassier und Obmann; Anträge bestätigen und PRAE als überwiesen abhaken nur der Kassier, Camp-Zahlungen abhaken nur der Obmann (Admin alles).
 */

var APP_KASSA_BELEG_ORDNER = 'Kassa Belege';
var APP_KASSA_ZIP_MAX = 45 * 1024 * 1024;
var APP_FIN_TAB = 'Finanzen';
var APP_FIN_OHNE = /trainergehalt|mitgliedsbeitr|camp/i;   // diese Gruppen werden aus PRAE/Memberlist befüllt

function appKassaLesen_(b) { return appHatRolle_(b, 'kassier') || appHatRolle_(b, 'obmann'); }
// Basti 15.12. (0.9.5): Obmann und Vize sehen die Kassier-Ansicht nur an; schreiben darf nur der Kassier (Admin hat jede Rolle).
function appKassaSchreiben_(b) { return appHatRolle_(b, 'kassier'); }   // 0.9.5: Obmann/Vize nur ansehen (Basti); Admin hat jede Rolle
function appKassaUeberweisenDarf_(b) { return appHatRolle_(b, 'kassier'); }
function appKassaRolleFehler_() { return appFehler_('ROLLE', 'Nur für Kassier und Obmann.'); }

/** Monate der laufenden Saison (September bis August). */
function appSaisonMonate_() {
  var heute = appHeute_(), sj = heute.getMonth() >= 8 ? heute.getFullYear() : heute.getFullYear() - 1, m = [];
  for (var i = 0; i < 12; i++) {
    var d = new Date(sj, 8 + i, 1);
    m.push({ jahr: d.getFullYear(), monat: d.getMonth() + 1, key: d.getFullYear() + '-' + (d.getMonth() + 1), name: APP_MONATE[d.getMonth()] });
  }
  return m;
}

/** Tab Eingang: letzte Zeile je Trainer:in und Monat. */
function appKassaEingang_(o) {
  var s = o.getSheetByName('Eingang'), m = {};
  if (!s || s.getLastRow() < 2) return m;
  var h = s.getRange(1, 1, 1, s.getLastColumn()).getDisplayValues()[0].map(function (x) { return String(x).trim(); });
  var col = function (n, fb) { var i = h.indexOf(n); return i >= 0 ? i : fb; };
  var cN = col('Trainer:in', 0), cJ = col('Jahr', 1), cM = col('Monat', 2), cS = col('Status', 3), cSu = col('Summe', 5);
  s.getRange(2, 1, s.getLastRow() - 1, s.getLastColumn()).getValues().forEach(function (r, i) {
    var n = String(r[cN] || '').trim(), j = Number(r[cJ]), mo = Number(r[cM]);
    if (!n || !j || !mo) return;
    var summe = typeof r[cSu] === 'number' ? r[cSu] : Number(String(r[cSu] || '').replace(/\s|€/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')) || 0;
    m[appNorm_(n) + '|' + j + '-' + mo] = { zeile: i + 2, name: n, jahr: j, monat: mo, status: String(r[cS] || '').trim(), summe: Math.round(summe * 100) / 100 };
  });
  return m;
}

/** Budget-Tabellen der Obmann-Gesamtübersicht (Kopf „Monat“ bzw. „Gruppe“ in Spalte B), alle Spalten. */
function appKassaBudget_(o) {
  var g = o.getSheetByName('Obmann-Gesamtübersicht'), r = { monate: null, gruppen: null, stand: '' };
  if (!g) return r;
  var w = g.getRange(1, 1, Math.min(Math.max(g.getLastRow(), 1), 70), Math.min(Math.max(g.getLastColumn(), 2), 30)).getDisplayValues();
  var norm = function (t) { return String(t || '').replace(/\s+/g, ' ').trim(); };
  var tabelle = function (kopfText) {
    var z = -1;
    for (var i = 0; i < w.length; i++) if (norm(w[i][1]) === kopfText) { z = i; break; }
    if (z < 0) return null;
    var sp = [];
    for (var c = 1; c < w[z].length; c++) { if (norm(w[z][c])) sp.push(c); else if (sp.length && c > sp[sp.length - 1] + 1) break; }
    var t = { kopf: sp.map(function (c) { return norm(w[z][c]); }), zeilen: [], summe: null };
    for (var a = z + 1; a < w.length && norm(w[a][1]); a++) {
      var zeile = sp.map(function (c) { return norm(w[a][c]); });
      if (/^Summe/i.test(norm(w[a][1]))) { t.summe = zeile; break; }
      t.zeilen.push(zeile);
    }
    return t;
  };
  r.monate = tabelle('Monat');
  r.gruppen = tabelle('Gruppe');
  for (var i = 0; i < Math.min(4, w.length); i++) w[i].forEach(function (x) { if (/^Stand/i.test(norm(x))) r.stand = norm(x); });
  return r;
}

/** Kassa-Übersicht: PRAE-Raster der Saison, offene Überweisungen, Budget. */
function appKassa_(b, a) {
  if (!appKassaLesen_(b)) return appKassaRolleFehler_();
  var c = a && a.neu ? null : appCacheLesen_('kassa');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), erg;
  if (c) erg = c;
  else {
    var td = appTrainerDateien_(o), ein = appKassaEingang_(o), monate = appSaisonMonate_(), namen = td.liste.slice();
    Object.keys(ein).forEach(function (k) { if (namen.indexOf(ein[k].name) < 0 && !td.namen[appNorm_(ein[k].name)]) namen.push(ein[k].name); });
    var trainer = namen.map(function (n) {
      var zellen = {};
      monate.forEach(function (m) { var e = ein[appNorm_(n) + '|' + m.key]; if (e) zellen[m.key] = { status: e.status, summe: e.summe }; });
      return { name: n, zellen: zellen };
    });
    erg = { ok: true, monate: monate, trainer: trainer, budget: appKassaBudget_(o), stand: new Date().toISOString() };
    appCacheSchreiben_('kassa', erg);
  }
  erg.kannUeberweisen = appKassaUeberweisenDarf_(b);
  return erg;
}

/** Kassier: freigegebene PRAE als überwiesen markieren (a.liste = [{name, jahr, monat}], höchstens 40). */
function appKassaUeberweisen_(b, a) {
  if (!appKassaUeberweisenDarf_(b)) return appFehler_('ROLLE', 'Überweisungen hakt nur der Kassier ab.');
  var liste = (Array.isArray(a.liste) ? a.liste : []).slice(0, 40);
  if (!liste.length) return appFehler_('EINGABE', 'Nichts ausgewählt.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), jetzt = new Date(), erledigt = [], fehler = [];
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var ein = appKassaEingang_(o), app = appPraeZeilen_(o);
    liste.forEach(function (x) {
      var jahr = Number(x.jahr), monat = Number(x.monat), name = String(x.name || '');
      var e = ein[appNorm_(name) + '|' + jahr + '-' + monat], titel = name + ' · ' + (APP_MONATE[monat - 1] || '?') + ' ' + jahr;
      if (!e) { fehler.push(titel + ': nicht gefunden'); return; }
      if (e.status === APP_ST_UEBERW) { erledigt.push({ name: e.name, jahr: jahr, monat: monat, summe: e.summe, schon: true }); return; }
      if (e.status !== APP_ST.FREI) { fehler.push(titel + ': Status „' + e.status + '“'); return; }
      var t = appTrainerZu_(o, e.name);
      if (t) {
        try {
          var ss = SpreadsheetApp.openById(t.id), st = appUebStatus_(ss, jahr, monat);
          if (st.zeile && st.status === APP_ST.FREI && !String(appUebBlatt_(ss).getRange(st.zeile, 10).getValue()).trim()) {
            appUebBlatt_(ss).getRange(st.zeile, 10).setValue(jetzt).setNumberFormat('dd.MM.yyyy HH:mm');
          }
        } catch (err) { fehler.push(titel + ': Trainerdatei nicht erreichbar'); return; }
      }
      o.getSheetByName('Eingang').getRange(e.zeile, 4).setValue(APP_ST_UEBERW);
      var ap = app.filter(function (p) { return appNorm_(p.name) === appNorm_(e.name) && p.jahr === jahr && p.monat === monat; })[0];
      if (ap) { appPraeTab_(o).getRange(ap.zeile, 5).setValue(APP_ST_UEBERW); appPraeTab_(o).getRange(ap.zeile, 14).setValue(jetzt); }
      erledigt.push({ name: e.name, jahr: jahr, monat: monat, summe: e.summe, email: t ? t.email : '' });
    });
  } finally {
    lock.releaseLock();
  }
  var neu = erledigt.filter(function (x) { return !x.schon; });
  neu.forEach(function (x) {
    if (!x.email) return;
    var titel = APP_MONATE[x.monat - 1] + ' ' + x.jahr;
    appPushAn_([x.email], { titel: 'PRAE überwiesen', text: titel + ' · ' + appEuro_(x.summe), url: './#prae', tag: 'prae-' + x.jahr + '-' + x.monat });
    try {
      MailApp.sendEmail({ to: x.email, name: APP.ABSENDER, subject: 'PRAE überwiesen: ' + titel,
        body: 'Hallo ' + appVorname_(x.name) + ',\n\ndeine PRAE für ' + titel + ' (' + appEuro_(x.summe) + ') wurde vom Kassier überwiesen.\n\nUSC Eugendorf Volleyball' });
    } catch (err) { console.log('Mail: ' + err); }
  });
  if (neu.length) {
    var summe = neu.reduce(function (s, x) { return s + x.summe; }, 0);
    var zeilen = neu.map(function (x) { return '• ' + x.name + ' · ' + APP_MONATE[x.monat - 1] + ' ' + x.jahr + ' · ' + appEuro_(x.summe); });
    appPushAn_(appObmannMails_(), { titel: 'PRAE überwiesen (' + neu.length + ')', text: neu.length === 1 ? zeilen[0].slice(2) : appEuro_(summe) + ' gesamt', url: './#obmann', tag: 'prae-ueberwiesen' });
    appObmannMails_().forEach(function (m) {
      try {
        MailApp.sendEmail({ to: m, name: APP.ABSENDER, subject: 'PRAE überwiesen: ' + neu.length + ' · ' + appEuro_(summe),
          body: 'Der Kassier (' + b.name + ') hat überwiesen:\n\n' + zeilen.join('\n') + '\n\nSumme: ' + appEuro_(summe) + '\n\nUSC Eugendorf Volleyball' });
      } catch (err) { console.log('Mail: ' + err); }
    });
  }
  ['kassa', 'praefrei', 'obm'].forEach(function (k) { CacheService.getScriptCache().remove(k); });
  CacheService.getScriptCache().put('gen', Date.now() + '-' + Math.random().toString(36).slice(2), 21600);
  return { ok: true, erledigt: erledigt.map(function (x) { return { name: x.name, jahr: x.jahr, monat: x.monat }; }), fehler: fehler,
    text: (neu.length ? neu.length + ' als überwiesen markiert.' : 'Nichts Neues markiert.') + (fehler.length ? ' Nicht möglich: ' + fehler.join('; ') : '') };
}

/** Push an den Kassier, wenn der Obmann eine PRAE in der App freigibt (Aufruf aus appPraeEntscheiden_). */
function appKassaFreigabePush_(o, name, jahr, monat, summe) {
  var empf = appAlleBenutzer_().filter(function (u) { return u.aktiv && u.rollen.indexOf('kassier') >= 0; }).map(function (u) { return u.email; });
  var k = appKassier_(o);
  if (k && k.mail) empf.push(k.mail);
  appPushAn_(empf, { titel: 'PRAE zur Überweisung', text: name + ' · ' + APP_MONATE[monat - 1] + ' ' + jahr + ' · ' + appEuro_(summe), url: './#kassa', tag: 'kassa-offen' });
  CacheService.getScriptCache().remove('kassa');
}

/** PRAE-Formular (PDF) einer Trainerin / eines Trainers für einen Monat: gespeichertes PDF oder neu erzeugt (mit Unterschriften). */
function appKassaPraePdf_(o, name, jahr, monat, app, benutzer) {
  var ap = app.filter(function (p) { return appNorm_(p.name) === appNorm_(name) && p.jahr === jahr && p.monat === monat && p.pdf; })[0];
  if (ap) { try { return DriveApp.getFileById(ap.pdf).getBlob(); } catch (x) { /* neu erzeugen */ } }
  var t = appTrainerZu_(o, name);
  if (!t) return null;
  var ss = SpreadsheetApp.openById(t.id), st = appUebStatus_(ss, jahr, monat);
  if (!st.zeile) return null;
  var z = appUebBlatt_(ss).getRange(st.zeile, 1, 1, 10).getValues()[0], snap;
  try { snap = JSON.parse(z[5] || '{}'); } catch (x) { return null; }
  var von = appEmail_(z[7]), obm = benutzer.filter(function (u) { return von && u.email === von; })[0];
  var sigV = obm ? appAlleBenutzerUnterschrift_(obm.zeile) : '';
  var blob = appPraeFormularPdf_(ss, snap, monat, jahr, appUnterschriftBlob_(t.unterschrift), appUnterschriftBlob_(sigV), snap.name || t.name);
  try {   // für das nächste Mal ablegen
    var ordner = appPraeOrdner_(jahr, monat), alt = ordner.getFilesByName(blob.getName());
    while (alt.hasNext()) alt.next().setTrashed(true);
    var f = ordner.createFile(blob);
    appPraeZeileSchreiben_(o, t.name, t.email, jahr, monat, { 'Status': st.status, 'Summe': Number(z[4]) || 0, 'PDF (Datei-ID)': f.getId() });
    return f.getBlob();
  } catch (x) { return blob; }
}

/** Alle PRAE-PDFs eines Monats (freigegeben/überwiesen) als ZIP (Base64). */
function appKassaPdfs_(b, a) {
  if (!appKassaLesen_(b)) return appKassaRolleFehler_();
  var jahr = Number(a.jahr), monat = Number(a.monat);
  if (!jahr || !(monat >= 1 && monat <= 12)) return appFehler_('EINGABE', 'Monat fehlt.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), ein = appKassaEingang_(o), app = appPraeZeilen_(o), benutzer = appAlleBenutzer_();
  var faellig = Object.keys(ein).map(function (k) { return ein[k]; }).filter(function (e) {
    return e.jahr === jahr && e.monat === monat && (e.status === APP_ST.FREI || e.status === APP_ST_UEBERW);
  });
  if (!faellig.length) return appFehler_('STATUS', 'Für ' + APP_MONATE[monat - 1] + ' ' + jahr + ' gibt es keine freigegebenen PRAE.');
  var blobs = [], fehler = [], gross = 0, start = Date.now();
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    faellig.forEach(function (e) {
      if (Date.now() - start > 270000) { fehler.push(e.name + ' (Zeit)'); return; }
      try {
        var bl = appKassaPraePdf_(o, e.name, jahr, monat, app, benutzer);
        if (!bl) { fehler.push(e.name); return; }
        gross += bl.getBytes().length;
        if (gross > APP_KASSA_ZIP_MAX) { fehler.push(e.name + ' (zu groß)'); return; }
        blobs.push(bl.setName(('0' + monat).slice(-2) + '.' + jahr + '_PRAE_' + e.name.replace(/[^\wÄÖÜäöüß-]+/g, '_') + '.pdf'));
      } catch (x) { fehler.push(e.name); }
    });
  } finally {
    lock.releaseLock();
  }
  if (!blobs.length) return appFehler_('DATEI', 'Keine PDFs erzeugt.' + (fehler.length ? ' Problem bei: ' + fehler.join(', ') : ''));
  var zip = Utilities.zip(blobs, 'PRAE_' + jahr + '-' + ('0' + monat).slice(-2) + '_' + APP_MONATE[monat - 1] + '.zip');
  return { ok: true, name: zip.getName(), zip: Utilities.base64Encode(zip.getBytes()), anzahl: blobs.length, fehler: fehler };
}

/** Drive-Datei-ID aus einem Link. */
function appDateiId_(url) {
  var m = String(url || '').match(/\/d\/([\w-]{20,})/) || String(url || '').match(/[?&]id=([\w-]{20,})/);
  return m ? m[1] : '';
}

/** Belege (Tab „Rechnungen“) aller Trainerdateien der letzten 13 Monate, je Person. */
function appKassaBelegeLesen_(o) {
  var c = appCacheLesen_('kassabelege');
  if (c) return c;
  var td = appTrainerDateien_(o), grenze = new Date(appHeute_().getTime() - 400 * 86400000), personen = [], fehler = [];
  Object.keys(td.dateien).forEach(function (k) {
    try {
      var rs = SpreadsheetApp.openById(td.dateien[k]).getSheetByName('Rechnungen'), belege = [];
      if (rs && rs.getLastRow() >= 2) {
        var n = rs.getLastRow() - 1, w = rs.getRange(2, 1, n, 3).getValues(), f = rs.getRange(2, 4, n, 1).getFormulas();
        w.forEach(function (z, i) {
          if (!(z[0] instanceof Date) || z[0] < grenze) return;
          var m = String(f[i][0]).match(/HYPERLINK\("([^"]+)"/), url = m ? m[1] : '';
          belege.push({ datum: appIso_(z[0]), betrag: Math.round(Number(z[1]) * 100) / 100, text: String(z[2] || ''), url: url, id: appDateiId_(url) });
        });
      }
      belege.sort(function (x, y) { return y.datum.localeCompare(x.datum); });
      personen.push({ name: td.namen[k], belege: belege });
    } catch (x) { fehler.push(td.namen[k]); }
  });
  personen.sort(function (x, y) { return x.name.localeCompare(y.name, 'de'); });
  var r = { ok: true, personen: personen, fehler: fehler, stand: new Date().toISOString() };
  appCacheSchreiben_('kassabelege', r);
  return r;
}

function appKassaBelege_(b, a) {
  if (!appKassaLesen_(b)) return appKassaRolleFehler_();
  if (a && a.neu) CacheService.getScriptCache().remove('kassabelege');
  return appKassaBelegeLesen_(SpreadsheetApp.openById(APP.OBMANN_ID));
}

/** Beleg(e) einer Person herunterladen: a.id = ein Beleg, sonst alle (optional a.monat = "JJJJ-MM") als ZIP. */
function appKassaBeleg_(b, a) {
  if (!appKassaLesen_(b)) return appKassaRolleFehler_();
  var r = appKassaBelegeLesen_(SpreadsheetApp.openById(APP.OBMANN_ID));
  var p = r.personen.filter(function (x) { return appNorm_(x.name) === appNorm_(a.name); })[0];
  if (!p) return appFehler_('EINGABE', 'Person nicht gefunden.');
  var belege = p.belege.filter(function (x) { return x.id && (a.id ? x.id === String(a.id) : !a.monat || x.datum.slice(0, 7) === String(a.monat)); });
  if (!belege.length) return appFehler_('EINGABE', a.id ? 'Beleg nicht gefunden.' : 'Keine herunterladbaren Belege.');
  var blobs = [], fehler = [], gross = 0;
  belege.forEach(function (x) {
    try {
      var bl = DriveApp.getFileById(x.id).getBlob();
      gross += bl.getBytes().length;
      if (gross > APP_KASSA_ZIP_MAX) { fehler.push(x.datum); return; }
      blobs.push(bl.setName(x.datum + '_' + appEuro_(x.betrag).replace(/\s|€/g, '') + 'EUR_' + bl.getName()));
    } catch (err) { fehler.push(x.datum + ' ' + (x.text || '')); }
  });
  if (!blobs.length) return appFehler_('DATEI', 'Kein Zugriff auf die Datei(en). Bitte über den Link öffnen.');
  if (a.id) return { ok: true, name: blobs[0].getName(), mime: blobs[0].getContentType(), daten: Utilities.base64Encode(blobs[0].getBytes()) };
  var zip = Utilities.zip(blobs, 'Belege_' + p.name.replace(/[^\wÄÖÜäöüß-]+/g, '_') + (a.monat ? '_' + a.monat : '') + '.zip');
  return { ok: true, name: zip.getName(), zip: Utilities.base64Encode(zip.getBytes()), anzahl: blobs.length, fehler: fehler };
}

/** Bankdaten aus den Stammdaten der Trainerdateien (nur Kassier/Obmann, nicht gecacht). */
function appKassaBank_(b) {
  if (!appKassaLesen_(b)) return appKassaRolleFehler_();
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), td = appTrainerDateien_(o), liste = [], fehler = [];
  Object.keys(td.dateien).forEach(function (k) {
    try {
      var ss = SpreadsheetApp.openById(td.dateien[k]);
      liste.push({ name: td.namen[k], kontoinhaber: String(appStamm_(ss, APP_STAMM.name) || td.namen[k]).trim(),
        iban: String(appStamm_(ss, 'IBAN') || '').replace(/\s+/g, '').toUpperCase(), bic: String(appStamm_(ss, 'BIC') || '').replace(/\s+/g, '').toUpperCase() });
    } catch (x) { fehler.push(td.namen[k]); }
  });
  liste.sort(function (x, y) { return x.name.localeCompare(y.name, 'de'); });
  return { ok: true, liste: liste, fehler: fehler, konto: appKonto_(o), stand: new Date().toISOString() };
}

// ── Finanzen: Buchungstabellen (Sheets-Tabellen, gelesen über den erweiterten Dienst „Google Sheets API“) ──

/** Buchungstabellen im Tab Finanzen: Gruppe, Zeilen, Spalten (Datum, Bezeichnung, Einnahmen, Ausgaben, Notiz). */
function appFinBuchungstabellen_(o) {
  if (typeof Sheets === 'undefined' || !Sheets.Spreadsheets) throw new Error('DIENST');
  var meta = Sheets.Spreadsheets.get(APP.OBMANN_ID, { fields: 'sheets(properties(sheetId,title),tables(tableId,name,range,columnProperties(columnIndex,columnName)))' });
  var sh = (meta.sheets || []).filter(function (x) { return x.properties.title === APP_FIN_TAB; })[0];
  if (!sh) return [];
  var s = o.getSheetByName(APP_FIN_TAB), spA = s.getRange(1, 1, s.getLastRow(), 1).getValues();
  var gruppen = {};
  try { appKassaBudget_(o).gruppen.zeilen.forEach(function (z) { gruppen[z[0]] = true; }); } catch (x) { /* ohne Liste */ }
  var out = [];
  (sh.tables || []).forEach(function (t) {
    var cols = (t.columnProperties || []).map(function (c) { return { i: c.columnIndex || 0, name: String(c.columnName || '').trim() }; });
    var find = function (re) { var c = cols.filter(function (x) { return re.test(x.name); })[0]; return c ? c.i : -1; };
    var sp = { datum: find(/^datum$/i), ein: find(/^einnahme/i), aus: find(/^ausgabe/i), notiz: find(/^notiz|^bemerkung|^beleg/i) };
    if (sp.datum < 0 || (sp.ein < 0 && sp.aus < 0)) return;
    sp.bez = cols.filter(function (x) { return x.i !== sp.datum && x.i !== sp.ein && x.i !== sp.aus; }).map(function (x) { return x.i; })[0];
    var r = t.range, kopfZeile = (r.startRowIndex || 0) + 1, gruppe = '';
    for (var z = kopfZeile - 1; z >= 1 && !gruppe; z--) { var v = String(spA[z - 1][0] || '').trim(); if (gruppen[v]) gruppe = v; }
    gruppe = gruppe || t.name;
    if (APP_FIN_OHNE.test(gruppe)) return;
    out.push({ gruppe: gruppe, tableId: t.tableId, sheetId: sh.properties.sheetId, spalte0: (r.startColumnIndex || 0) + 1,
      kopfZeile: kopfZeile, ende: r.endRowIndex || kopfZeile, spalten: cols, sp: sp, bezName: sp.bez !== undefined ? (cols.filter(function (x) { return x.i === sp.bez; })[0] || {}).name : '' });
  });
  return out;
}

function appKassaGruppen_(b) {
  if (!appKassaLesen_(b)) return appKassaRolleFehler_();
  try {
    var t = appFinBuchungstabellen_(SpreadsheetApp.openById(APP.OBMANN_ID));
    return { ok: true, gruppen: t.map(function (x) { return { gruppe: x.gruppe, bezeichnung: x.bezName || 'Bezeichnung', einnahmen: x.sp.ein >= 0, ausgaben: x.sp.aus >= 0 }; }) };
  } catch (e) {
    if (String(e.message) === 'DIENST') return appFehler_('DIENST', 'Im Skript „USCE App API“ fehlt der Dienst „Google Sheets API“ (Editor → Dienste + → Google Sheets API).');
    throw e;
  }
}

/** Eingaben einer Buchung/eines Antrags prüfen → {datum, betrag, art, bez, notiz} oder Fehlerobjekt (mit .fehler). */
function appBuchungDaten_(a) {
  var datum = appIsoDatum_(a.datum);
  var betrag = Number(String(a.betrag || '').replace(/\s|€/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
  var art = a.art === 'einnahme' ? 'einnahme' : a.art === 'ausgabe' ? 'ausgabe' : '';
  var bez = appText_(a.bezeichnung, 120), notiz = appText_(a.notiz, 300);
  if (!datum || !(betrag > 0) || !art || !bez) return appFehler_('EINGABE', 'Bitte Gruppe, Datum, Bezeichnung, Einnahme/Ausgabe und Betrag angeben.');
  return { datum: datum, betrag: Math.round(betrag * 100) / 100, art: art, bez: bez, notiz: notiz };
}

/** Buchungstabelle der Gruppe (oder Fehlerobjekt). */
function appBuchungTabelle_(o, gruppe, art) {
  var tabellen;
  try { tabellen = appFinBuchungstabellen_(o); } catch (e) {
    if (String(e.message) === 'DIENST') return appFehler_('DIENST', 'Im Skript „USCE App API“ fehlt der Dienst „Google Sheets API“.');
    throw e;
  }
  var t = tabellen.filter(function (x) { return x.gruppe === String(gruppe || ''); })[0];
  if (!t) return appFehler_('EINGABE', 'Gruppe nicht gefunden.');
  if ((art === 'einnahme' ? t.sp.ein : t.sp.aus) < 0) return appFehler_('EINGABE', 'Diese Gruppe hat keine Spalte für ' + (art === 'einnahme' ? 'Einnahmen' : 'Ausgaben') + '.');
  return t;
}

/** Beleg (base64) im Vereins-Drive „Kassa Belege/<Jahr>/<MM Monat>“ ablegen → Datei, null (kein Beleg) oder Fehlerobjekt. */
function appBuchungBeleg_(a, d, gruppe) {
  if (!a.daten) return null;
  var mime = String(a.mime || '');
  if (!/^(application\/pdf|image\/(jpeg|png|webp|heic|heif))$/.test(mime)) return appFehler_('EINGABE', 'Beleg nur als PDF oder Foto (JPG, PNG).');
  var bytes;
  try { bytes = Utilities.base64Decode(String(a.daten)); } catch (x) { return appFehler_('EINGABE', 'Beleg konnte nicht gelesen werden.'); }
  if (!bytes.length || bytes.length > APP_BELEG_MAX) return appFehler_('EINGABE', 'Der Beleg darf höchstens 10 MB groß sein.');
  var ordner = appOrdner_(appOrdner_(appOrdner_(null, APP_KASSA_BELEG_ORDNER), String(d.datum.getFullYear())), ('0' + (d.datum.getMonth() + 1)).slice(-2) + ' ' + APP_MONATE[d.datum.getMonth()]);
  var dname = appIso_(d.datum) + '_' + gruppe.replace(/[^\wÄÖÜäöüß-]+/g, '_') + '_' + d.bez.replace(/[^\wÄÖÜäöüß-]+/g, '_').slice(0, 40) + '_' + String(a.name || 'Beleg').replace(/[^\wÄÖÜäöüß.\-]+/g, '_').slice(-40);
  return ordner.createFile(Utilities.newBlob(bytes, mime, dname));
}

/** Zeile in die Buchungstabelle t schreiben (erste leere Zeile, sonst Tabelle verlängern) → Zeilennummer. Aufrufer hält das Lock. */
function appFinEintragen_(o, t, d, notizText, belegUrl) {
  var s = o.getSheetByName(APP_FIN_TAB), werte = {}, zeile;
  werte[t.sp.datum] = d.datum;
  if (t.sp.bez !== undefined) werte[t.sp.bez] = d.bez;
  werte[d.art === 'einnahme' ? t.sp.ein : t.sp.aus] = d.betrag;
  if (t.sp.notiz >= 0) werte[t.sp.notiz] = notizText;
  var n = t.ende - t.kopfZeile;
  if (n > 0) {
    var w = s.getRange(t.kopfZeile + 1, t.spalte0, n, t.spalten.length).getValues();
    for (var i = 0; i < w.length && !zeile; i++) {
      var leer = [t.sp.datum, t.sp.bez, t.sp.ein, t.sp.aus].every(function (c) { return c === undefined || c < 0 || w[i][c] === '' || w[i][c] === null; });
      if (leer) zeile = t.kopfZeile + 1 + i;
    }
  }
  if (!zeile) {
    Sheets.Spreadsheets.batchUpdate({ requests: [{ appendCells: { sheetId: t.sheetId, tableId: t.tableId, rows: [{ values: [{}] }], fields: 'userEnteredValue' } }] }, APP.OBMANN_ID);
    zeile = t.ende + 1;
  }
  Object.keys(werte).forEach(function (c) { s.getRange(zeile, t.spalte0 + Number(c)).setValue(werte[c]); });
  if (belegUrl && t.sp.notiz >= 0) {
    var txt = notizText + ' · Beleg';
    s.getRange(zeile, t.spalte0 + t.sp.notiz).setRichTextValue(SpreadsheetApp.newRichTextValue().setText(txt)
      .setLinkUrl(txt.length - 5, txt.length, belegUrl).build());
  }
  return zeile;
}

/** Direkt buchen: nur Admin (Basti 15.12.: Obmann stellt Anträge, Kassier bestätigt). */
function appKassaBuchung_(b, a) {
  if (!appHatRolle_(b, 'admin')) return appFehler_('ROLLE', 'Buchungen laufen über einen Antrag des Obmanns, den der Kassier bestätigt.');
  var d = appBuchungDaten_(a);
  if (d.fehler) return d;
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), t = appBuchungTabelle_(o, a.gruppe, d.art);
  if (t.fehler) return t;
  var beleg = appBuchungBeleg_(a, d, t.gruppe);
  if (beleg && beleg.fehler) return beleg;
  var notizText = [d.notiz, 'erfasst von ' + b.name].filter(String).join(' · ');
  var lock = LockService.getScriptLock(), zeile;
  lock.waitLock(30000);
  try { zeile = appFinEintragen_(o, t, d, notizText, beleg ? beleg.getUrl() : ''); } finally { lock.releaseLock(); }
  return { ok: true, text: (d.art === 'einnahme' ? 'Einnahme' : 'Ausgabe') + ' ' + appEuro_(d.betrag) + ' bei ' + t.gruppe + ' erfasst (Finanzen, Zeile ' + zeile + ').' +
    (beleg && t.sp.notiz < 0 ? ' Beleg liegt im Vereins-Drive (' + APP_KASSA_BELEG_ORDNER + ').' : '') };
}

// ── Anträge (0.9.5): Obmann beantragt, Kassier bestätigt → erst dann Buchung in Finanzen ──

var APP_TAB_ANTRAEGE = 'App-Anträge';
var APP_KOPF_ANTRAEGE = ['ID', 'Status', 'Gruppe', 'Art', 'Datum', 'Bezeichnung', 'Betrag €', 'Notiz', 'Beleg',
  'Beantragt von', 'E-Mail', 'Beantragt am', 'Entschieden von', 'Entschieden am', 'Kommentar Kassier', 'Finanzen-Zeile'];
var APP_ANTRAG_ST = { OFFEN: 'Offen', JA: 'Bestätigt', NEIN: 'Abgelehnt', ZURUECK: 'Zurückgezogen' };
var APP_ANTRAG_TAGE = 90;   // erledigte Anträge so lange in der App zeigen

function appAntraegeTab_(o) {
  return o.getSheetByName(APP_TAB_ANTRAEGE) || appBlatt_(o, APP_TAB_ANTRAEGE, 'Buchungsanträge des Obmanns · gebucht wird erst nach Bestätigung durch den Kassier',
    APP_KOPF_ANTRAEGE, [70, 100, 150, 80, 95, 220, 90, 220, 90, 150, 190, 130, 150, 130, 240, 100]);
}

function appAntraegeLesen_(o) {
  var s = appAntraegeTab_(o), n = s.getLastRow() - APP.R0 + 1;
  if (n <= 0) return { s: s, liste: [] };
  var w = s.getRange(APP.R0, 1, n, APP_KOPF_ANTRAEGE.length).getValues();
  return { s: s, liste: w.map(function (z, i) {
    var dt = function (v) { return v instanceof Date ? v.toISOString() : String(v || ''); };
    return { zeile: APP.R0 + i, id: String(z[0] || ''), status: String(z[1] || ''), gruppe: String(z[2] || ''), art: String(z[3] || '').toLowerCase(),
      datum: z[4] instanceof Date ? appIso_(z[4]) : String(z[4] || ''), bezeichnung: String(z[5] || ''), betrag: Number(z[6]) || 0, notiz: String(z[7] || ''),
      beleg: String(z[8] || ''), von: String(z[9] || ''), email: appEmail_(z[10]), am: dt(z[11]), entschiedenVon: String(z[12] || ''), entschiedenAm: dt(z[13]),
      kommentar: String(z[14] || ''), finanzZeile: z[15] === '' ? '' : Number(z[15]) };
  }).filter(function (x) { return x.id; }) };
}

function appKassierMails_() {
  return appAlleBenutzer_().filter(function (u) { return u.aktiv && u.rollen.indexOf('kassier') >= 0; }).map(function (u) { return u.email; });
}

/** Obmann (oder Admin): Antrag stellen. Beleg wird gleich abgelegt, die Buchung erst nach Bestätigung. */
function appAntragStellen_(b, a) {
  if (!appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Anträge stellt der Obmann.');
  var d = appBuchungDaten_(a);
  if (d.fehler) return d;
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), t = appBuchungTabelle_(o, a.gruppe, d.art);
  if (t.fehler) return t;
  var beleg = appBuchungBeleg_(a, d, t.gruppe);
  if (beleg && beleg.fehler) return beleg;
  var lock = LockService.getScriptLock(), id;
  lock.waitLock(30000);
  try {
    var al = appAntraegeLesen_(o), max = 0;
    al.liste.forEach(function (x) { var m = /^A(\d+)$/.exec(x.id); if (m) max = Math.max(max, Number(m[1])); });
    id = 'A' + ('000' + (max + 1)).slice(-4);
    var z = al.s.getLastRow() < APP.R0 ? APP.R0 : al.s.getLastRow() + 1;
    al.s.getRange(z, 1, 1, APP_KOPF_ANTRAEGE.length).setValues([[id, APP_ANTRAG_ST.OFFEN, t.gruppe, d.art === 'einnahme' ? 'Einnahme' : 'Ausgabe', d.datum, d.bez,
      d.betrag, d.notiz, beleg ? beleg.getUrl() : '', b.name, b.email, new Date(), '', '', '', '']]);
    al.s.getRange(z, 5).setNumberFormat('dd.MM.yyyy');
    al.s.getRange(z, 7).setNumberFormat('#,##0.00 €');
    al.s.getRange(z, 12).setNumberFormat('dd.MM.yyyy HH:mm');
  } finally { lock.releaseLock(); }
  appPushAn_(appKassierMails_(), { titel: 'Neuer Antrag ' + id, text: b.name + ': ' + (d.art === 'einnahme' ? 'Einnahme' : 'Ausgabe') + ' ' + appEuro_(d.betrag) + ' · ' + t.gruppe + ' · ' + d.bez, url: './#kassa/antraege', tag: 'antrag' });
  return { ok: true, id: id, text: 'Antrag ' + id + ' gestellt (' + appEuro_(d.betrag) + ', ' + t.gruppe + '). Gebucht wird, sobald der Kassier bestätigt.' };
}

/** Liste für Obmann/Vize und Kassier. */
function appAntraege_(b) {
  if (!appKassaLesen_(b)) return appKassaRolleFehler_();
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), grenze = Date.now() - APP_ANTRAG_TAGE * 864e5;
  var liste = appAntraegeLesen_(o).liste.filter(function (x) { return x.status === APP_ANTRAG_ST.OFFEN || !x.entschiedenAm || new Date(x.entschiedenAm).getTime() >= grenze; })
    .map(function (x) { var y = {}; Object.keys(x).forEach(function (k) { if (k !== 'zeile' && k !== 'email') y[k] = x[k]; }); y.eigener = x.email === b.email; return y; })
    .sort(function (x, y) { return (x.status === APP_ANTRAG_ST.OFFEN ? 0 : 1) - (y.status === APP_ANTRAG_ST.OFFEN ? 0 : 1) || (y.am > x.am ? 1 : y.am < x.am ? -1 : 0); });
  return { ok: true, liste: liste, kannEntscheiden: appHatRolle_(b, 'kassier'), kannStellen: appHatRolle_(b, 'obmann') && !b.nurLesen, stand: new Date().toISOString() };
}

/** Kassier: a.id, a.entscheidung = 'ja' | 'nein', a.kommentar (bei „nein“ Pflicht). Obmann: a.entscheidung = 'zurueck' für eigene offene Anträge. */
function appAntragEntscheiden_(b, a) {
  var ent = String(a.entscheidung || ''), kommentar = appText_(a.kommentar, 300);
  if (['ja', 'nein', 'zurueck'].indexOf(ent) < 0) return appFehler_('EINGABE', 'Ungültige Entscheidung.');
  if (ent === 'zurueck' ? !appHatRolle_(b, 'obmann') : !appHatRolle_(b, 'kassier')) return appFehler_('ROLLE', ent === 'zurueck' ? 'Zurückziehen kann nur der Obmann.' : 'Anträge bestätigt der Kassier.');
  if (ent === 'nein' && !kommentar) return appFehler_('EINGABE', 'Bitte kurz begründen, warum der Antrag abgelehnt wird.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), lock = LockService.getScriptLock(), x, zeile = '', t = null;
  lock.waitLock(30000);
  try {
    var al = appAntraegeLesen_(o);
    x = al.liste.filter(function (y) { return y.id === String(a.id || ''); })[0];
    if (!x) return appFehler_('EINGABE', 'Antrag nicht gefunden.');
    if (x.status !== APP_ANTRAG_ST.OFFEN) return appFehler_('STATUS', 'Antrag ' + x.id + ' ist schon ' + x.status.toLowerCase() + '.');
    if (ent === 'zurueck' && x.email !== b.email && !appHatRolle_(b, 'admin')) return appFehler_('ROLLE', 'Nur eigene Anträge können zurückgezogen werden.');
    if (ent === 'ja') {
      var d = { datum: appIsoDatum_(x.datum), betrag: x.betrag, art: x.art === 'einnahme' ? 'einnahme' : 'ausgabe', bez: x.bezeichnung };
      if (!d.datum || !(d.betrag > 0)) return appFehler_('DATEI', 'Antrag ' + x.id + ' hat kein gültiges Datum oder keinen Betrag (Tab ' + APP_TAB_ANTRAEGE + ').');
      t = appBuchungTabelle_(o, x.gruppe, d.art);
      if (t.fehler) return t;
      var notizText = [x.notiz, 'Antrag ' + x.id + ' von ' + x.von, 'bestätigt von ' + b.name, kommentar].filter(String).join(' · ');
      zeile = appFinEintragen_(o, t, d, notizText, x.beleg);
    }
    var st = ent === 'ja' ? APP_ANTRAG_ST.JA : ent === 'nein' ? APP_ANTRAG_ST.NEIN : APP_ANTRAG_ST.ZURUECK;
    al.s.getRange(x.zeile, 2).setValue(st);
    al.s.getRange(x.zeile, 13, 1, 4).setValues([[b.name, new Date(), kommentar, zeile]]);
    al.s.getRange(x.zeile, 14).setNumberFormat('dd.MM.yyyy HH:mm');
  } finally { lock.releaseLock(); }
  var kurz = x.id + ' · ' + appEuro_(x.betrag) + ' · ' + x.bezeichnung;
  if (ent === 'ja') {
    appPushAn_([x.email], { titel: 'Antrag bestätigt', text: kurz + ' ist gebucht (' + x.gruppe + ').', url: './#obmann', tag: 'antrag' });
    return { ok: true, text: 'Antrag ' + x.id + ' bestätigt und in Finanzen gebucht (' + x.gruppe + ', Zeile ' + zeile + ').' };
  }
  if (ent === 'nein') {
    appPushAn_([x.email], { titel: 'Antrag abgelehnt', text: kurz + ' – ' + kommentar, url: './#obmann', tag: 'antrag' });
    return { ok: true, text: 'Antrag ' + x.id + ' abgelehnt. ' + x.von + ' bekommt eine Benachrichtigung.' };
  }
  appPushAn_(appKassierMails_(), { titel: 'Antrag zurückgezogen', text: kurz, url: './#kassa/antraege', tag: 'antrag' });
  return { ok: true, text: 'Antrag ' + x.id + ' zurückgezogen.' };
}

// ── Export ──

function appCsvFeld_(x) { var t = String(x == null ? '' : x); return /[;"\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; }
function appCsvZahl_(x) { return x === '' || x == null || isNaN(Number(x)) ? '' : Number(x).toFixed(2).replace('.', ','); }

/** Export: a.art 'monat' (a.jahr, a.monat) oder 'saison' → CSV (PRAE + Buchungen); mit a.belege → ZIP der Belege. */
function appKassaExport_(b, a) {
  if (!appKassaLesen_(b)) return appKassaRolleFehler_();
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), monate = appSaisonMonate_(), von, bis, titel;
  if (a.art === 'monat') {
    var j = Number(a.jahr), m = Number(a.monat);
    if (!j || !(m >= 1 && m <= 12)) return appFehler_('EINGABE', 'Monat fehlt.');
    von = new Date(j, m - 1, 1); bis = new Date(j, m, 1); titel = j + '-' + ('0' + m).slice(-2);
  } else {
    von = new Date(monate[0].jahr, 8, 1); bis = new Date(monate[0].jahr + 1, 8, 1); titel = 'Saison_' + monate[0].jahr + '-' + String(monate[0].jahr + 1).slice(-2);
  }
  var drin = function (d) { return d instanceof Date && d >= von && d < bis; };
  if (a.belege) {
    var blobs = [], fehler = [], gross = 0;
    var dazu = function (id, name) {
      try {
        var bl = DriveApp.getFileById(id).getBlob();
        gross += bl.getBytes().length;
        if (gross > APP_KASSA_ZIP_MAX) { fehler.push(name + ' (zu groß)'); return; }
        blobs.push(bl.setName(name + '_' + bl.getName()));
      } catch (x) { fehler.push(name); }
    };
    appKassaBelegeLesen_(o).personen.forEach(function (p) {
      p.belege.forEach(function (x) { if (x.id && drin(appIsoDatum_(x.datum))) dazu(x.id, 'PRAE-Belege/' + p.name.replace(/[^\wÄÖÜäöüß-]+/g, '_') + '/' + x.datum); });
    });
    try {
      var it = DriveApp.getFoldersByName(APP_KASSA_BELEG_ORDNER);
      if (it.hasNext()) {
        var basis = it.next();
        for (var d = new Date(von); d < bis; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
          var jo = basis.getFoldersByName(String(d.getFullYear()));
          if (!jo.hasNext()) continue;
          var mo = jo.next().getFoldersByName(('0' + (d.getMonth() + 1)).slice(-2) + ' ' + APP_MONATE[d.getMonth()]);
          if (!mo.hasNext()) continue;
          var fs = mo.next().getFiles();
          while (fs.hasNext()) { var f = fs.next(); dazu(f.getId(), 'Kassa-Belege'); }
        }
      }
    } catch (x) { fehler.push('Kassa Belege'); }
    if (!blobs.length) return appFehler_('STATUS', 'Keine Belege im Zeitraum.');
    var zip = Utilities.zip(blobs, 'Belege_' + titel + '.zip');
    return { ok: true, name: zip.getName(), zip: Utilities.base64Encode(zip.getBytes()), anzahl: blobs.length, fehler: fehler };
  }
  var zeilen = [['Art', 'Datum', 'Gruppe', 'Bezeichnung', 'Einnahmen €', 'Ausgaben €', 'Status', 'Notiz'].join(';')];
  var ein = appKassaEingang_(o);
  Object.keys(ein).map(function (k) { return ein[k]; }).filter(function (e) { return drin(new Date(e.jahr, e.monat - 1, 1)); })
    .sort(function (x, y) { return (x.jahr * 12 + x.monat) - (y.jahr * 12 + y.monat) || x.name.localeCompare(y.name, 'de'); })
    .forEach(function (e) {
      zeilen.push(['PRAE', APP_MONATE[e.monat - 1] + ' ' + e.jahr, 'Trainergehalt', e.name, '', appCsvZahl_(e.summe), e.status, ''].map(appCsvFeld_).join(';'));
    });
  var hinweis = '';
  try {
    var s = o.getSheetByName(APP_FIN_TAB);
    appFinBuchungstabellen_(o).forEach(function (t) {
      var n = t.ende - t.kopfZeile;
      if (n <= 0) return;
      var w = s.getRange(t.kopfZeile + 1, t.spalte0, n, t.spalten.length).getValues();
      var cS = (t.spalten.filter(function (c) { return /^status/i.test(c.name); })[0] || { i: -1 }).i;
      w.forEach(function (z) {
        if (!drin(z[t.sp.datum])) return;
        zeilen.push(['Buchung', Utilities.formatDate(z[t.sp.datum], 'Europe/Vienna', 'dd.MM.yyyy'), t.gruppe, t.sp.bez !== undefined ? z[t.sp.bez] : '',
          t.sp.ein >= 0 ? appCsvZahl_(z[t.sp.ein]) : '', t.sp.aus >= 0 ? appCsvZahl_(z[t.sp.aus]) : '', cS >= 0 ? z[cS] : '', t.sp.notiz >= 0 ? z[t.sp.notiz] : ''].map(appCsvFeld_).join(';'));
      });
    });
  } catch (e) { hinweis = String(e.message) === 'DIENST' ? ' Buchungen fehlen: Dienst „Google Sheets API“ ist nicht eingeschaltet.' : ' Buchungen konnten nicht gelesen werden.'; }
  return { ok: true, name: 'USCE_Kassa_' + titel + '.csv', csv: '﻿' + zeilen.join('\r\n'), zeilen: zeilen.length - 1, text: hinweis };
}

// ── Camp-Zahlungen ──

/** Eckdaten aus dem Tab Finanzen (Block Trainingscamp): Beschriftung in Spalte B, Wert in Spalte C. */
function appCampEckdaten_(o) {
  var s = o.getSheetByName(APP_FIN_TAB), e = {};
  if (!s) return e;
  var w = s.getRange(1, 1, s.getLastRow(), 4).getDisplayValues();
  var felder = { kosten: /^Kosten pro Teilnehmer/i, anzahlung: /^Anzahlung pro Teilnehmer/i, rest: /^Restzahlung pro Teilnehmer/i,
    anzahlungBis: /^Anzahlung fällig bis/i, restBis: /^Restzahlung fällig bis/i, ort: /^Ort$/i, zeitraum: /^Zeitraum$/i };
  var camp = false;
  w.forEach(function (z) {
    if (/Trainingscamp/i.test(z[0])) camp = true;
    if (!camp) return;
    Object.keys(felder).forEach(function (k) { if (!e[k] && felder[k].test(String(z[1]).trim())) e[k] = String(z[2] || '').trim(); });
  });
  return e;
}

function appKassaCamp_(b) {
  if (!appKassaLesen_(b)) return appKassaRolleFehler_();
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), e = appCampEinstellungen_();
  var liste = appMitgliederAlle_(o).liste.filter(function (x) { return x.status === 'Aktiv' && x.camp; }).map(function (x) {
    return { id: x.id, name: x.vorname + ' ' + x.nachname, kader: x.kader.join(', '), anzahlung: x.campAnz, rest: x.campRest };
  }).sort(function (x, y) { return x.name.localeCompare(y.name, 'de'); });
  return { ok: true, freigegeben: e.freigegeben, plaetze: e.plaetze, bis: e.bis, eckdaten: appCampEckdaten_(o), liste: liste,
    kannSetzen: appKassaCampDarf_(b), stand: new Date().toISOString() };
}

/** Obmann: Camp-Anzahlung / -Rest je Kind abhaken (Memberlist-Spalten). */
function appKassaCampDarf_(b) { return appHatRolle_(b, 'obmann'); }   // Basti 15.12.: Camp-Zahlungen hakt der Obmann ab, Kassier sieht nur

function appKassaCampSetzen_(b, a) {
  if (!appKassaCampDarf_(b)) return appFehler_('ROLLE', 'Camp-Zahlungen hakt der Obmann ab.');
  var feld = a.feld === 'rest' ? 'campRest' : a.feld === 'anzahlung' ? 'campAnz' : '';
  if (!feld) return appFehler_('EINGABE', 'Ungültiges Feld.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), alle = appMitgliederAlle_(o);
  var x = alle.liste.filter(function (y) { return y.id && y.id === String(a.id || ''); })[0];
  if (!x || !x.camp) return appFehler_('EINGABE', 'Camp-Anmeldung nicht gefunden.');
  if (alle.m.sp[feld] < 0) return appFehler_('DATEI', 'Spalte für die Camp-Zahlung nicht gefunden.');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { alle.m.s.getRange(x.zeile, alle.m.sp[feld] + 1).setValue(!!a.wert); } finally { lock.releaseLock(); }
  return { ok: true, text: x.vorname + ': ' + (feld === 'campAnz' ? 'Anzahlung' : 'Restzahlung') + (a.wert ? ' bezahlt.' : ' offen.') };
}

// ── Obmann: offene Mitgliedsbeiträge ──

/** Fällige, nicht abgehakte Posten je aktivem Mitglied (2. Semester erst ab März). */
function appBeitraegeOffenListe_(o) {
  var tarife = appBeitraege_(o), monat = appHeute_().getMonth() + 1, sem2Faellig = monat >= 3 && monat <= 8;
  return appMitgliederAlle_(o).liste.filter(function (x) { return x.status === 'Aktiv'; }).map(function (x) {
    var k = appBeitragKarte_(o, x, tarife);
    if (k.sonder) return null;
    var posten = k.zeilen.filter(function (z) { return z.bezahlt === false && z.betrag > 0 && (z.feld !== 'sem2' || sem2Faellig); })
      .map(function (z) { return { text: k.art === 'saison' && z.text === 'Ganze Saison' ? k.tarif : z.text, betrag: z.betrag }; });
    if (!posten.length) return null;
    return { id: x.id, name: x.vorname + ' ' + x.nachname, vorname: x.vorname, kader: x.kader.join(', '), email: appEmail_(x.email),
      posten: posten, offen: Math.round(posten.reduce(function (s, p) { return s + p.betrag; }, 0) * 100) / 100 };
  }).filter(Boolean).sort(function (x, y) { return x.name.localeCompare(y.name, 'de'); });
}

function appBeitraegeOffen_(b) {
  if (!appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Nur für Obmann / Vorstand.');
  var liste = appBeitraegeOffenListe_(SpreadsheetApp.openById(APP.OBMANN_ID));
  return { ok: true, liste: liste.map(function (x) { var y = Object.assign({}, x); y.hatEmail = !!x.email; delete y.email; return y; }),
    summe: Math.round(liste.reduce(function (s, x) { return s + x.offen; }, 0) * 100) / 100, stand: new Date().toISOString() };
}

/** Erinnerungsmails je E-Mail-Adresse (Geschwister zusammen); nichts wird gesendet. */
function appBeitraegeMails_(o, ids) {
  var liste = appBeitraegeOffenListe_(o).filter(function (x) { return !ids || !ids.length || ids.indexOf(x.id) >= 0; });
  var je = {}, konto = appKonto_(o), gesendet = appBeitraegeGesendet_();
  liste.filter(function (x) { return x.email; }).forEach(function (x) { (je[x.email] = je[x.email] || []).push(x); });
  return { ohne: liste.filter(function (x) { return !x.email; }).map(function (x) { return x.name; }), mails: Object.keys(je).map(function (mail) {
    var kids = je[mail], summe = kids.reduce(function (s, x) { return s + x.offen; }, 0), zeilen = [];
    kids.forEach(function (x) { x.posten.forEach(function (p) { zeilen.push('   • ' + (kids.length > 1 ? x.vorname + ': ' : '') + p.text + ': ' + appEuro_(p.betrag)); }); });
    if (zeilen.length > 1) zeilen.push('   Summe: ' + appEuro_(summe));
    var namen = kids.map(function (x) { return x.name; });
    var text = ['Hallo,', '', 'laut unserer Mitgliederliste ist für ' + namen.join(' und ') + ' noch folgender Mitgliedsbeitrag offen:', '']
      .concat(zeilen, ['', '   Empfänger: ' + konto.inhaber, '   IBAN: ' + (konto.iban || '(bitte ergänzen)'),
        '   Verwendungszweck: Mitgliedsbeitrag ' + namen.join(', '), '',
        'Falls du schon überwiesen hast, ist alles gut – dann bitte diese Mail einfach ignorieren.', '',
        'Liebe Grüße', 'USC Eugendorf Volleyball']).join('\n');
    return { an: mail, ids: kids.map(function (x) { return x.id; }), namen: namen, summe: Math.round(summe * 100) / 100,
      betreff: 'Erinnerung Mitgliedsbeitrag USC Eugendorf Volleyball', text: text, zuletzt: gesendet[mail] || '' };
  }) };
}

function appBeitraegeGesendet_() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('BEITRAG_ERINNERT') || '{}'); } catch (x) { return {}; }
}

/** Obmann: Vorschau der Erinnerungen (Empfänger, Text) – gesendet wird erst mit „Senden“. */
function appBeitraegeVorschau_(b, a) {
  if (!appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Nur für Obmann / Vorstand.');
  var r = appBeitraegeMails_(SpreadsheetApp.openById(APP.OBMANN_ID), Array.isArray(a.ids) ? a.ids.map(String) : []);
  return { ok: true, mails: r.mails, ohneEmail: r.ohne };
}

/** Obmann drückt „Senden“: genau eine Erinnerung (Empfänger kommt vom Server, Text darf er anpassen). */
function appBeitraegeSenden_(b, a) {
  if (!appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Nur für Obmann / Vorstand.');
  var ids = Array.isArray(a.ids) ? a.ids.map(String) : [];
  if (!ids.length) return appFehler_('EINGABE', 'Niemand ausgewählt.');
  var m = appBeitraegeMails_(SpreadsheetApp.openById(APP.OBMANN_ID), ids).mails.filter(function (x) { return x.ids.join() === ids.join(); })[0];
  if (!m) return appFehler_('STATUS', 'Für diese Auswahl ist (mehr) nichts offen.');
  var text = String(a.text || '').replace(/\r/g, '').trim().slice(0, 5000) || m.text;
  MailApp.sendEmail({ to: m.an, name: APP.ABSENDER, subject: m.betreff, body: text });
  var g = appBeitraegeGesendet_();
  g[m.an] = Utilities.formatDate(new Date(), 'Europe/Vienna', 'dd.MM.yyyy');
  PropertiesService.getScriptProperties().setProperty('BEITRAG_ERINNERT', JSON.stringify(g));
  return { ok: true, text: 'Erinnerung an ' + m.an + ' gesendet (' + m.namen.join(', ') + ').' };
}

// ── Trainergehalt (0.9.6): Tabellen im Tab Finanzen lesen und aus der App ändern (Obmann) ──

/** Fundstellen im Tab Finanzen: Trainer-Rolle/Stundensatz/Turniertag, Kader/Bonus/bezahlt, Sätze je Trainer:in (berechnet). */
function appGehaltOrt_(o) {
  var s = o.getSheetByName(APP_FIN_TAB);
  if (!s) return null;
  var n = Math.min(s.getLastRow(), 80), w = s.getRange(1, 1, n, Math.min(s.getLastColumn(), 30)).getDisplayValues();
  var ort = { s: s, rolleKopf: 0, kaderKopf: 0, trainerKopf: 0, trainerSpalte: 0 };
  for (var i = 0; i < n; i++) {
    var a = String(w[i][0]).trim(), b = String(w[i][1]).trim();
    if (!ort.rolleKopf && /^trainer-?rolle$/i.test(a) && /stundensatz/i.test(b)) ort.rolleKopf = i + 1;
    if (!ort.kaderKopf && /^kader$/i.test(a) && /bonus/i.test(b)) ort.kaderKopf = i + 1;
    if (!ort.trainerKopf) for (var c = 2; c < w[i].length; c++) if (/^trainer:?in$/i.test(String(w[i][c]).trim())) { ort.trainerKopf = i + 1; ort.trainerSpalte = c + 1; break; }
  }
  ort.w = w;
  return ort.rolleKopf && ort.kaderKopf ? ort : null;
}

function appGehaltBlock_(w, kopf) {
  var z = [];
  for (var i = kopf; i < w.length && String(w[i][0]).trim(); i++) z.push(i + 1);
  return z;
}

function appTrainergehalt_(b) {
  if (!appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Nur für Obmann / Vorstand.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), ort = appGehaltOrt_(o);
  if (!ort) return appFehler_('DATEI', 'Im Tab Finanzen fehlen die Tabellen „Trainer-Rolle / Stundensatz“ bzw. „Kader / Bonus“.');
  var zahl = function (z, c) { var v = ort.s.getRange(z, c).getValue(); return typeof v === 'number' ? v : Number(String(v).replace(/[^\d,.-]/g, '').replace(',', '.')) || 0; };
  var rollen = appGehaltBlock_(ort.w, ort.rolleKopf).map(function (z) { return { zeile: z, rolle: ort.w[z - 1][0].trim(), stundensatz: zahl(z, 2), turniertag: zahl(z, 3) }; });
  var kader = appGehaltBlock_(ort.w, ort.kaderKopf).map(function (z) { return { zeile: z, kader: ort.w[z - 1][0].trim(), bonus: zahl(z, 2), bezahlt: ort.s.getRange(z, 3).getValue() === true }; });
  var trainer = null;
  if (ort.trainerKopf) {
    var k = ort.w[ort.trainerKopf - 1].slice(ort.trainerSpalte - 1), ende = k.length;
    for (var c = 0; c < k.length; c++) if (!String(k[c]).trim()) { ende = c; break; }
    var zeilen = [];
    for (var i = ort.trainerKopf; i < ort.w.length && String(ort.w[i][ort.trainerSpalte - 1]).trim(); i++) zeilen.push(ort.w[i].slice(ort.trainerSpalte - 1, ort.trainerSpalte - 1 + ende));
    trainer = { kopf: k.slice(0, ende), zeilen: zeilen };
  }
  return { ok: true, rollen: rollen, kader: kader, trainer: trainer, kannAendern: !b.nurLesen, stand: new Date().toISOString() };
}

/** a.art = 'rolle' (feld stundensatz|turniertag) oder 'kader' (feld bonus|bezahlt); a.zeile + a.name schützen vor verschobenen Zeilen. */
function appTrainergehaltSpeichern_(b, a) {
  if (!appHatRolle_(b, 'obmann') || b.nurLesen) return appFehler_('ROLLE', 'Ändern darf nur der Obmann.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), ort = appGehaltOrt_(o);
  if (!ort) return appFehler_('DATEI', 'Tabellen im Tab Finanzen nicht gefunden.');
  var art = a.art === 'kader' ? 'kader' : a.art === 'rolle' ? 'rolle' : '';
  var spalte = { rolle: { stundensatz: 2, turniertag: 3 }, kader: { bonus: 2, bezahlt: 3 } }[art] || {};
  var c = spalte[a.feld], z = Number(a.zeile);
  if (!art || !c) return appFehler_('EINGABE', 'Ungültiges Feld.');
  if (appGehaltBlock_(ort.w, art === 'rolle' ? ort.rolleKopf : ort.kaderKopf).indexOf(z) < 0 || ort.w[z - 1][0].trim() !== String(a.name || '').trim())
    return appFehler_('STATUS', 'Die Tabelle hat sich geändert – bitte neu laden.');
  var wert;
  if (a.feld === 'bezahlt') wert = !!a.wert;
  else {
    wert = Number(String(a.wert == null ? '' : a.wert).replace(/\s|€|\+/g, '').replace(',', '.'));
    if (isNaN(wert) || wert < 0 || wert > 500 || String(a.wert).trim() === '') return appFehler_('EINGABE', 'Bitte einen Betrag zwischen 0 und 500 € eingeben.');
    wert = Math.round(wert * 100) / 100;
  }
  var r = ort.s.getRange(z, c);
  if (String(r.getFormulas()[0][0] || '')) return appFehler_('STATUS', 'Dieses Feld ist eine Formel und wird im Sheet berechnet.');
  r.setValue(wert);
  var feldName = { stundensatz: 'Stundensatz', turniertag: 'Turniertag', bonus: 'Bonus / h', bezahlt: 'bezahlt' }[a.feld];
  return { ok: true, text: ort.w[z - 1][0].trim() + ': ' + feldName + ' = ' + (a.feld === 'bezahlt' ? (wert ? 'ja' : 'nein') : appEuro_(wert)) + ' gespeichert. Die Trainerdateien übernehmen das automatisch.' };
}
