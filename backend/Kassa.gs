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
 * Lesen dürfen Kassier und Obmann (Bankdaten seit 0.9.65 nur der Kassier); Anträge bestätigen und PRAE als überwiesen abhaken nur der Kassier, Camp-Zahlungen abhaken nur der Obmann (Admin alles).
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

/** 0.9.131: Monate der vorigen Saison, die noch auf Obmann oder Kassier warten (im September immer der August). l = [{ key: 'jahr-monat', status }] */
function appSaisonAltMonate_(l) {
  var ab = appSaisonBeginn_(appHeute_()), da = {}, h = appHeute_().getMonth();
  l.forEach(function (x) {
    var p = x.key.split('-'), d = new Date(Number(p[0]), Number(p[1]) - 1, 1);
    if (d < ab && (x.status === APP_ST.UEB || x.status === APP_ST.FREI || (d.getMonth() === 7 && (h === 8 || h === 9) && ab.getFullYear() === d.getFullYear()))) da[x.key] = d;
  });
  return Object.keys(da).sort(function (x, y) { return da[x] - da[y]; }).map(function (k) { return { jahr: da[k].getFullYear(), monat: da[k].getMonth() + 1, key: k, name: APP_MONATE[da[k].getMonth()], vor: true }; });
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
  // 0.9.87: „Monat“ steht in Spalte B, „Gruppe“ (A:B verbunden) in Spalte A – beide Spalten absuchen
  var tabelle = function (kopfText) {
    var z = -1, s0 = 1;
    for (var i = 0; i < w.length && z < 0; i++) for (var q = 0; q < 2; q++) if (norm(w[i][q]) === kopfText) { z = i; s0 = q; break; }
    if (z < 0) return null;
    var sp = [];
    for (var c = s0; c < w[z].length; c++) { if (norm(w[z][c])) sp.push(c); else if (sp.length && c > sp[sp.length - 1] + 1) break; }
    var t = { kopf: sp.map(function (c) { return norm(w[z][c]); }), zeilen: [], summe: null };
    for (var a = z + 1; a < w.length && norm(w[a][s0]); a++) {
      var zeile = sp.map(function (c) { return norm(w[a][c]); });
      if (/^Summe/i.test(norm(w[a][s0]))) { t.summe = zeile; break; }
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
    var td = appTrainerDateien_(o), ein = appKassaEingang_(o), monate = appSaisonMonate_().concat(appSaisonAltMonate_(Object.keys(ein).map(function (k) { return { key: k.split('|').pop(), status: ein[k].status }; }))), namen = td.liste.slice();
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
  appZaehlerNeu_(['gen', 'bgen']);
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
  var gelesen = appDateienLesen_(td.dateien, 'Rechnungen!A2:D', 4);   // 0.9.55: alle Trainerdateien gleichzeitig
  Object.keys(td.dateien).forEach(function (k) {
    try {
      if (gelesen[k]) {
        personen.push({ name: td.namen[k], belege: gelesen[k].map(function (z) {
          var d = appSerienDatum_(z[0].v), m = z[3].f.match(/HYPERLINK\("([^"]+)"/), url = m ? m[1] : z[3].f ? z[3].l : '';
          return d && d >= grenze ? { datum: appIso_(d), betrag: Math.round(Number(z[1].v) * 100) / 100, text: String(z[2].v || ''), url: url, id: appDateiId_(url) } : null;
        }).filter(Boolean).sort(function (x, y) { return y.datum.localeCompare(x.datum); }) });
        return;
      }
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

/**
 * Bankdaten der Trainer:innen, nur für den Kassier (0.9.65), nie gecacht.
 * 0.9.96 (Basti 25.12.): Ohne a.name nur die Liste der aktiven Trainer:innen, mit a.name die Karte „Bankdaten“ dieser einen Person – gelesen auf demselben
 * Weg wie im Profil (appBankdaten_). Die frühere Sammelabfrage über alle Trainerdateien wurde am Server fertig, kam aber nie am Handy an.
 */
function appKassaBank_(b, a) {
  if (!appHatRolle_(b, 'kassier')) return appFehler_('ROLLE', 'Bankdaten sieht nur der Kassier.');
  var o = appDatei_(), leute = appBankLeute_(o);   // 0.9.105: Datei nur öffnen, wenn der Vorrat nicht reicht
  if (!a || !a.name) return { ok: true, liste: [], personen: leute.map(appBankKopf_), konto: appKonto_(o), stand: new Date().toISOString() };   // liste: [] = ältere App-Stände stürzen nicht ab
  var p = leute.filter(function (x) { return appNorm_(x.name) === appNorm_(a.name); })[0];
  if (!p) return appFehler_('EINGABE', 'Person nicht gefunden.');
  var d = p.email ? appBankAblage_(p.email) : null, stammName = '';
  if (p.datei && (!d || !p.zugang)) {
    var zeilen;
    try { zeilen = appBankZeilen_(SpreadsheetApp.openById(p.datei).getSheetByName('Stammdaten')); }
    catch (x) { return appFehler_('DATEI', 'Die Trainerdatei ist nicht erreichbar.'); }
    d = d || appBankAusZeilen_(zeilen);
    stammName = (zeilen.filter(function (x) { return String(x[0]).trim() === APP_STAMM.name; })[0] || [])[1];
  }
  d = d || {};
  return { ok: true, name: p.name, inhaber: p.zugang ? appKontoinhaber_(p.zugang) : String(stammName || p.name).trim(), bank: d.bank || '', iban: d.iban || '', bic: d.bic || '' };
}

/** 0.9.98 (Basti 25.12.): Listeneintrag mit Schlüssel zum Profilbild (k, nur mit App-Zugang); das Bild selbst holt die App über die Aktion „bilder“. */
function appBankKopf_(x) {
  return x.zugang ? { name: x.name, k: appKeyHash_(appPersonKey_(x.email, x.zugang)) } : { name: x.name };
}

/** Wer in der Liste steht: aktive Zeilen im Tab „Trainer“ mit Trainerdatei und aktive Zugänge mit der Rolle Trainer. 0.9.98 (Basti 25.12.): ohne Personen mit Trainer-Rolle „---“ (z. B. der Kassier). → [{ name, email, zugang, datei }] */
function appBankLeute_(o) {
  var td = appTrainerDateien_(o), dabei = {}, liste = [];
  var leute = appAlleBenutzer_().filter(function (u) { return u.aktiv && (u.rollen.indexOf('trainer') >= 0 || u.trainerDatei); });
  Object.keys(td.dateien).forEach(function (k) {
    var u = leute.filter(function (x) { return appNorm_(x.name) === k || x.trainerDatei === td.dateien[k]; })[0];
    if (u) dabei[u.email] = true;
    liste.push({ name: td.namen[k], email: u ? u.email : '', zugang: u ? u.name : '', datei: td.dateien[k] });
  });
  leute.forEach(function (u) {
    if (dabei[u.email] || u.rollen.indexOf('trainer') < 0) return;
    dabei[u.email] = true;
    liste.push({ name: u.name, email: u.email, zugang: u.name, datei: u.trainerDatei });
  });
  var ohne = appTrainerGruppen_(o).ohne.map(appNorm_);
  return liste.filter(function (x) { return ohne.indexOf(appNorm_(x.name)) < 0; }).sort(function (x, y) { return x.name.localeCompare(y.name, 'de'); });
}

// ── Finanzen: Buchungstabellen (Sheets-Tabellen, gelesen über den erweiterten Dienst „Google Sheets API“) ──

/** Buchungstabellen im Tab Finanzen: Gruppe, Zeilen, Spalten (Datum, Bezeichnung, Einnahmen, Ausgaben, Notiz). */
function appFinBuchungstabellen_(o, budget) {
  if (typeof Sheets === 'undefined' || !Sheets.Spreadsheets) throw new Error('DIENST');
  var meta = Sheets.Spreadsheets.get(APP.OBMANN_ID, { fields: 'sheets(properties(sheetId,title),tables(tableId,name,range,columnProperties(columnIndex,columnName,dataValidationRule)))' });
  var sh = (meta.sheets || []).filter(function (x) { return x.properties.title === APP_FIN_TAB; })[0];
  if (!sh) return [];
  var s = o.getSheetByName(APP_FIN_TAB), spA = s.getRange(1, 1, s.getLastRow(), Math.min(s.getLastColumn(), 16)).getValues();
  var fA = s.getRange(1, 1, s.getLastRow(), Math.min(s.getLastColumn(), 16)).getFormulas();   // 0.9.48: berechnete Spalten (z. B. Ausgaben = Startgeld + Fahrt + Übernachtung)
  var gruppen = {};
  try { (budget || appKassaBudget_(o)).gruppen.zeilen.forEach(function (z) { gruppen[z[0]] = true; }); } catch (x) { /* ohne Liste */ }
  var out = [];
  (sh.tables || []).forEach(function (t) {
    var cols = (t.columnProperties || []).map(function (c) { return { i: c.columnIndex || 0, name: String(c.columnName || '').trim(), optionen: appFinRegelWerte_(c.dataValidationRule) }; });
    var find = function (re) { var c = cols.filter(function (x) { return re.test(x.name); })[0]; return c ? c.i : -1; };
    var sp = { datum: find(/^datum/i), ein: find(/^einnahme/i), aus: find(/^ausgabe/i), notiz: find(/^notiz|^bemerkung|^beleg/i) };
    if (sp.datum < 0 || (sp.ein < 0 && sp.aus < 0)) return;
    sp.bez = cols.filter(function (x) { return x.i !== sp.datum && x.i !== sp.ein && x.i !== sp.aus; }).map(function (x) { return x.i; })[0];
    var r = t.range, kopfZeile = (r.startRowIndex || 0) + 1, gruppe = '';
    for (var z = kopfZeile - 1; z >= 1 && !gruppe; z--) { var v = String(spA[z - 1][0] || '').trim(); if (gruppen[v]) gruppe = v; }
    gruppe = gruppe || t.name;
    if (APP_FIN_OHNE.test(gruppe)) return;
    var spalte0 = (r.startColumnIndex || 0) + 1, formel = {};
    (fA[kopfZeile] || []).forEach(function (x, i) { if (x && i >= spalte0 - 1 && i < spalte0 - 1 + cols.length) formel[i - spalte0 + 1] = true; });
    out.push({ gruppe: gruppe, formel: formel, tableId: t.tableId, sheetId: sh.properties.sheetId, spalte0: (r.startColumnIndex || 0) + 1,
      kopfZeile: kopfZeile, ende: r.endRowIndex || kopfZeile, spalten: cols, sp: sp, bezName: sp.bez !== undefined ? (cols.filter(function (x) { return x.i === sp.bez; })[0] || {}).name : '' });
  });
  var camp = appFinCampTabelle_(s, spA, fA, sh.properties.sheetId);
  if (camp) out.push(camp);
  return out;
}

/** Auswahlwerte aus einer Tabellen-Spaltenregel der Sheets API (nur feste Listen). */
function appFinRegelWerte_(regel) {
  var w = regel && regel.condition && regel.condition.type === 'ONE_OF_LIST' ? regel.condition.values || [] : [];
  return w.map(function (x) { return String(x.userEnteredValue || ''); }).filter(String);
}

/** „Ausgaben Camp“ (0.9.48) ist keine Sheets-Tabelle: Kopf Datum/Posten/Ausgaben/Notiz unter der Überschrift Trainingscamp, Ende laut Summenformel. */
function appFinCampTabelle_(s, w, f, sheetId) {
  var titel = '', kopf = 0, ende = 0;
  for (var i = 0; i < w.length; i++) {
    var a = String(w[i][0] || '').trim();
    if (/^Trainingscamp/i.test(a)) titel = a;
    if (!titel) continue;
    for (var c = 0; c + 1 < w[i].length; c++) if (/^Ausgaben Camp$/i.test(String(w[i][c]).trim())) { var m = /:\$?[A-Z]+\$?(\d+)/.exec(f[i][c + 1] || ''); if (m) ende = Number(m[1]); }
    if (/^Datum/i.test(a) && w[i].some(function (x) { return /^Ausgaben/i.test(String(x).trim()); })) { kopf = i + 1; break; }
  }
  if (!kopf) return null;
  var cols = [];
  for (var k = 0; k < w[kopf - 1].length && String(w[kopf - 1][k]).trim(); k++) cols.push({ i: k, name: String(w[kopf - 1][k]).trim(), optionen: [] });
  var find = function (re) { var x = cols.filter(function (y) { return re.test(y.name); })[0]; return x ? x.i : -1; };
  var sp = { datum: 0, ein: find(/^einnahme/i), aus: find(/^ausgabe/i), notiz: find(/^notiz|^bemerkung/i) };
  sp.bez = cols.filter(function (x) { return x.i !== sp.datum && x.i !== sp.ein && x.i !== sp.aus; }).map(function (x) { return x.i; })[0];
  if (!(ende > kopf)) ende = kopf + 12;
  return { gruppe: titel, formel: {}, tableId: '', sheetId: sheetId, spalte0: 1, kopfZeile: kopf, ende: ende, spalten: cols, sp: sp, bezName: sp.bez !== undefined ? cols[sp.bez].name : '', camp: true };
}

/** Zusätzliche Felder einer Buchungstabelle (alles außer Datum, Bezeichnung, Einnahmen, Ausgaben, Notiz und berechneten Spalten). */
function appFinFelder_(t) {
  return t.spalten.filter(function (c) { return [t.sp.datum, t.sp.bez, t.sp.ein, t.sp.aus, t.sp.notiz].indexOf(c.i) < 0 && !t.formel[c.i]; }).map(function (c) {
    var typ = c.optionen && c.optionen.length ? 'wahl' : /€/.test(c.name) ? 'zahl' : /^bezahlt$/i.test(c.name) ? 'haken' : /(^| )am$/i.test(c.name) ? 'datum' : 'text';
    return { i: c.i, name: c.name, typ: typ, optionen: c.optionen || [], teil: !!t.formel[t.sp.aus] && /€/.test(c.name) };   // teil = daraus rechnet das Sheet die Ausgaben
  });
}

/** Auswahllisten der Zellen (Datenüberprüfung) in die Spalten übernehmen – eine Abfrage für alle Tabellen. */
function appFinOptionen_(o, tabellen) {
  if (!tabellen.length) return tabellen;
  try {
    var s = o.getSheetByName(APP_FIN_TAB), v = s.getRange(1, 1, s.getLastRow(), Math.min(s.getLastColumn(), 16)).getDataValidations();
    tabellen.forEach(function (t) {
      t.spalten.forEach(function (c) {
        var r = (v[t.kopfZeile] || [])[t.spalte0 - 1 + c.i];
        if (!r || (c.optionen && c.optionen.length)) return;
        var art = String(r.getCriteriaType()), w = r.getCriteriaValues();
        if (/VALUE_IN_LIST/.test(art)) c.optionen = (w[0] || []).map(String);
        else if (/VALUE_IN_RANGE/.test(art)) { try { w[0].getDisplayValues().forEach(function (z) { z.forEach(function (x) { if (String(x).trim()) c.optionen.push(String(x).trim()); }); }); } catch (x) { /* Bezug kaputt → freies Feld */ } }
      });
    });
  } catch (e) { /* ohne Auswahllisten */ }
  return tabellen;
}

/** a.extras = {Spaltenname: Wert} prüfen → {werte: {Spaltenindex: Wert}, klar: {Name: Wert}, teile: Summe der Teilbeträge} oder Fehlerobjekt. */
function appFinExtras_(t, extras) {
  var r = { werte: {}, klar: {}, teile: 0 }, e = extras && typeof extras === 'object' ? extras : {}, felder = appFinFelder_(t);
  for (var j = 0; j < felder.length; j++) {
    var f = felder[j], x = Object.prototype.hasOwnProperty.call(e, f.name) ? e[f.name] : '', wert;
    if (x === '' || x === null || x === undefined || x === false) continue;
    if (f.typ === 'zahl') {
      wert = Number(String(x).replace(/\s|€/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
      if (!(wert >= 0)) return appFehler_('EINGABE', 'Bitte bei „' + f.name + '“ einen Betrag eingeben.');
      wert = Math.round(wert * 100) / 100;
      if (f.teil) r.teile += wert;
    } else if (f.typ === 'datum') {
      wert = appIsoDatum_(x);
      if (!wert) return appFehler_('EINGABE', 'Bitte bei „' + f.name + '“ ein Datum eingeben.');
    } else if (f.typ === 'haken') wert = true;
    else {
      wert = appText_(x, 120);
      if (/^[=+@-]/.test(wert)) wert = "'" + wert;   // nie als Formel eintragen
      if (/^\d+([.,]\d+)?$/.test(wert)) wert = Number(wert.replace(',', '.'));
    }
    r.werte[f.i] = wert; r.klar[f.name] = f.typ === 'datum' ? appIso_(wert) : wert;
  }
  r.teile = Math.round(r.teile * 100) / 100;
  return r;
}

/** Angaben + Zusatzfelder für Tabelle t; rechnet das Sheet die Ausgaben selbst, zählt die Summe der Teilbeträge. */
function appBuchungMitExtras_(t, a) {
  var x = appFinExtras_(t, a.extras);
  if (x.fehler) return x;
  var teile = a.art === 'ausgabe' && t.formel[t.sp.aus];
  if (teile && !(x.teile > 0)) return appFehler_('EINGABE', 'Bitte ' + appFinFelder_(t).filter(function (f) { return f.teil; }).map(function (f) { return f.name.replace(/\s*€/, ''); }).join(', ') + ' ausfüllen – daraus rechnet das Sheet die Ausgaben.');
  var d = appBuchungDaten_(teile ? Object.assign({}, a, { betrag: String(x.teile).replace('.', ',') }) : a);
  if (!d.fehler) { d.extras = x.werte; d.klar = x.klar; }
  return d;
}

function appKassaGruppen_(b) {
  if (!appKassaLesen_(b)) return appKassaRolleFehler_();
  try {
    var o = SpreadsheetApp.openById(APP.OBMANN_ID), t = appFinOptionen_(o, appFinBuchungstabellen_(o));
    return { ok: true, gruppen: t.map(function (x) { return { gruppe: x.gruppe, bezeichnung: x.bezName || 'Bezeichnung', einnahmen: x.sp.ein >= 0, ausgaben: x.sp.aus >= 0,
      ausTeile: !!x.formel[x.sp.aus], felder: appFinFelder_(x) }; }) };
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
  if (!appDateiPasst_(bytes, mime)) return appFehler_('EINGABE', 'Der Beleg ist kein lesbares PDF oder Foto.');
  var ordner = appOrdner_(appOrdner_(appOrdner_(null, APP_KASSA_BELEG_ORDNER), String(d.datum.getFullYear())), ('0' + (d.datum.getMonth() + 1)).slice(-2) + ' ' + APP_MONATE[d.datum.getMonth()]);
  var dname = appIso_(d.datum) + '_' + gruppe.replace(/[^\wÄÖÜäöüß-]+/g, '_') + '_' + d.bez.replace(/[^\wÄÖÜäöüß-]+/g, '_').slice(0, 40) + '_' + String(a.name || 'Beleg').replace(/[^\wÄÖÜäöüß.\-]+/g, '_').slice(-40);
  return ordner.createFile(Utilities.newBlob(bytes, mime, dname));
}

/**
 * Zeile in die Buchungstabelle t schreiben → Zeilennummer. Aufrufer hält das Lock.
 * Erste leere Zeile; ist die Tabelle voll, wird VOR der letzten Zeile eingefügt (0.9.48) – nur so wachsen die Summen und SOLL/IST-Formeln mit.
 * Berechnete Spalten bleiben unangetastet. d.extras = {Spaltenindex: Wert}.
 */
function appFinEintragen_(o, t, d, notizText, belegUrl) {
  var s = o.getSheetByName(APP_FIN_TAB), werte = {}, zeile, betragSp = d.art === 'einnahme' ? t.sp.ein : t.sp.aus;
  var extras = d.extras || {}, formel = t.formel || {};
  werte[t.sp.datum] = d.datum;
  if (t.sp.bez !== undefined) werte[t.sp.bez] = /^[=+@-]/.test(d.bez) ? "'" + d.bez : d.bez;
  if (!formel[betragSp]) werte[betragSp] = d.betrag;
  else {
    var teile = appFinFelder_(t).filter(function (f) { return f.teil; });
    if (!teile.some(function (f) { return extras[f.i] > 0; }) && teile.length) {   // älterer Antrag ohne Aufteilung
      extras = Object.assign({}, extras); extras[teile[0].i] = d.betrag;
      notizText = [notizText, 'ohne Aufteilung beantragt'].filter(String).join(' · ');
    }
  }
  if (/^[=+@-]/.test(notizText)) notizText = "'" + notizText;
  var n = t.ende - t.kopfZeile;
  if (n > 0) {
    var w = s.getRange(t.kopfZeile + 1, t.spalte0, n, t.spalten.length).getValues();
    for (var i = 0; i < w.length && !zeile; i++) {
      var leer = [t.sp.datum, t.sp.bez, t.sp.ein, t.sp.aus].every(function (c) { return c === undefined || c < 0 || w[i][c] === '' || w[i][c] === null; });
      if (leer) zeile = t.kopfZeile + 1 + i;
    }
    if (!zeile) {
      s.insertRowBefore(t.ende);
      zeile = t.ende;
      Object.keys(formel).forEach(function (c) { s.getRange(zeile + 1, t.spalte0 + Number(c)).copyTo(s.getRange(zeile, t.spalte0 + Number(c)), { formulasOnly: true }); });
    }
  } else {
    Sheets.Spreadsheets.batchUpdate({ requests: [{ appendCells: { sheetId: t.sheetId, tableId: t.tableId, rows: [{ values: [{}] }], fields: 'userEnteredValue' } }] }, APP.OBMANN_ID);
    zeile = t.ende + 1;
  }
  Object.keys(werte).forEach(function (c) { s.getRange(zeile, t.spalte0 + Number(c)).setValue(werte[c]); });
  var nicht = [];
  Object.keys(extras).forEach(function (c) {
    if (formel[c]) return;
    try { s.getRange(zeile, t.spalte0 + Number(c)).setValue(extras[c]); } catch (x) {   // Auswahlliste im Sheet lässt den Wert nicht zu → in die Notiz
      var sp = t.spalten.filter(function (y) { return y.i === Number(c); })[0];
      nicht.push((sp ? sp.name + ': ' : '') + extras[c]);
    }
  });
  notizText = [notizText].concat(nicht).filter(String).join(' · ');
  if (t.sp.notiz >= 0) {
    var ziel = s.getRange(zeile, t.spalte0 + t.sp.notiz);
    if (belegUrl) {
      var txt = notizText + ' · Beleg';
      ziel.setRichTextValue(SpreadsheetApp.newRichTextValue().setText(txt).setLinkUrl(txt.length - 5, txt.length, belegUrl).build());
    } else ziel.setValue(notizText);
  }
  return zeile;
}

// ── 0.9.53 (Basti 22.12.): Einträge in der App ändern und löschen (nur Admin, wie das direkte Eintragen) ──

var APP_TAB_FINPROT = 'App-Finanzprotokoll';
var APP_KOPF_FINPROT = ['Zeit', 'Gruppe', 'Zeile', 'Aktion', 'Vorher', 'Nachher', 'Geändert von'];

/** Prüfsumme einer Buchungszeile (ohne berechnete Spalten) – schützt davor, eine inzwischen verschobene oder geänderte Zeile zu treffen. */
function appFinPruef_(t, zeile) {
  return appHash_(JSON.stringify(t.spalten.map(function (c, i) { return t.formel[i] ? '' : zeile[i] === undefined || zeile[i] === null ? '' : zeile[i]; }))).slice(0, 16);
}

/** Zeile zu a.gruppe/a.zeile/a.pruef → { t, s, werte } oder Fehlerobjekt. Aufrufer hält das Lock. */
function appFinZeileHolen_(o, a) {
  var tabellen;
  try { tabellen = appFinBuchungstabellen_(o); } catch (e) {
    if (String(e.message) === 'DIENST') return appFehler_('DIENST', 'Im Skript „USCE App API“ fehlt der Dienst „Google Sheets API“.');
    throw e;
  }
  var t = tabellen.filter(function (x) { return x.gruppe === String(a.gruppe || ''); })[0], z = Number(a.zeile);
  if (!t) return appFehler_('EINGABE', 'Gruppe nicht gefunden.');
  if (!(z > t.kopfZeile && z <= t.ende) || z !== Math.floor(z)) return appFehler_('STATUS', 'Der Eintrag wurde verschoben – bitte neu laden.');
  var s = o.getSheetByName(APP_FIN_TAB), werte = s.getRange(z, t.spalte0, 1, t.spalten.length).getValues()[0];
  if (appFinPruef_(t, werte) !== String(a.pruef || '')) return appFehler_('STATUS', 'Der Eintrag wurde inzwischen geändert – bitte neu laden.');
  return { t: t, s: s, zeile: z, werte: werte };
}

function appFinProtokoll_(o, x, aktion, nachher, von) {
  var p = o.getSheetByName(APP_TAB_FINPROT) || appBlatt_(o, APP_TAB_FINPROT, 'In der App geänderte und gelöschte Einträge des Tabs „Finanzen“', APP_KOPF_FINPROT, [130, 180, 60, 90, 360, 360, 180]);
  var text = function (werte) { return x.t.spalten.map(function (c, i) { var v = werte[i]; return v === '' || v === null || v === undefined || v === false ? '' : c.name + ': ' + (v instanceof Date ? appIso_(v) : v === true ? 'ja' : v); }).filter(String).join(' · '); };
  p.getRange(Math.max(p.getLastRow() + 1, APP.R0), 1, 1, APP_KOPF_FINPROT.length).setValues([[new Date(), x.t.gruppe, x.zeile, aktion, text(x.werte), nachher ? text(nachher) : '', von]]);
}

/** Inhalt einer Buchungszeile leeren. Die Zeile bleibt stehen (Summen- und SOLL/IST-Bereiche bleiben gleich) und wird beim nächsten Eintrag wieder verwendet. */
function appKassaBuchungLoeschen_(b, a) {
  if (!appHatRolle_(b, 'admin') || b.nurLesen) return appFehler_('ROLLE', 'Löschen darf nur der Admin.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), lock = LockService.getScriptLock(), x;
  lock.waitLock(30000);
  try {
    x = appFinZeileHolen_(o, a);
    if (x.fehler) return x;
    appFinProtokoll_(o, x, 'gelöscht', null, b.name);   // zuerst protokollieren, dann leeren
    x.t.spalten.forEach(function (c, i) {
      if (x.t.formel[i] || x.werte[i] === '') return;
      var r = x.s.getRange(x.zeile, x.t.spalte0 + i);
      if (typeof x.werte[i] === 'boolean') r.setValue(false); else r.clearContent();
    });
  } finally { lock.releaseLock(); }
  CacheService.getScriptCache().remove('kassa');   // 0.9.55: Budget beim Kassier stimmt sofort
  return { ok: true, text: 'Eintrag gelöscht.' };
}

/** a = { gruppe, zeile, pruef, datum, bezeichnung, ein, aus, extras, notiz }: alle Felder der Zeile wie im Sheet, leer = leeren. */
function appKassaBuchungAendern_(b, a) {
  if (!appHatRolle_(b, 'admin') || b.nurLesen) return appFehler_('ROLLE', 'Ändern darf nur der Admin.');
  var zahl = function (v) { return String(v == null ? '' : v).trim() === '' ? '' : Math.round(Number(String(v).replace(/\s|€/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')) * 100) / 100; };
  var datum = appIsoDatum_(a.datum), bez = appText_(a.bezeichnung, 120), notiz = appText_(a.notiz, 300), ein = zahl(a.ein), aus = zahl(a.aus);
  if (!datum || !bez) return appFehler_('EINGABE', 'Bitte Datum und Bezeichnung angeben.');
  if ((ein !== '' && !(ein >= 0)) || (aus !== '' && !(aus >= 0))) return appFehler_('EINGABE', 'Bitte gültige Beträge eingeben.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), lock = LockService.getScriptLock(), x;
  lock.waitLock(30000);
  try {
    x = appFinZeileHolen_(o, a);
    if (x.fehler) return x;
    var t = x.t, ex = appFinExtras_(t, a.extras);
    if (ex.fehler) return ex;
    if (t.sp.ein < 0) ein = '';
    if (t.sp.aus < 0 || t.formel[t.sp.aus]) aus = '';
    if (!(ein > 0) && !(aus > 0) && !(ex.teile > 0)) return appFehler_('EINGABE', 'Bitte einen Betrag angeben.');
    var text = function (v) { return /^[=+@-]/.test(v) ? "'" + v : v; };
    var neu = x.werte.slice(), setzen = function (c, v) { if (c === undefined || c < 0 || t.formel[c]) return; neu[c] = v; };
    setzen(t.sp.datum, datum); setzen(t.sp.bez, bez); setzen(t.sp.ein, ein); setzen(t.sp.aus, aus);
    appFinFelder_(t).forEach(function (f) { setzen(f.i, f.i in ex.werte ? ex.werte[f.i] : f.typ === 'haken' ? false : ''); });
    var gleich = function (p, q) { return p instanceof Date && q instanceof Date ? appIso_(p) === appIso_(q) : p === q || (p === '' && q === false) || (p === false && q === ''); };
    var ziel = function (c) { return x.s.getRange(x.zeile, t.spalte0 + c); }, notizAlt = t.sp.notiz >= 0 ? String(x.werte[t.sp.notiz] || '') : '', link = '';
    if (/Beleg$/.test(notizAlt)) try { (ziel(t.sp.notiz).getRichTextValue().getRuns() || []).forEach(function (q) { link = q.getLinkUrl() || link; }); } catch (e) { /* ohne Link */ }
    if (t.sp.notiz >= 0) neu[t.sp.notiz] = link ? [notiz, 'Beleg'].filter(String).join(' · ') : notiz;
    appFinProtokoll_(o, x, 'geändert', neu, b.name);
    neu.forEach(function (v, c) {
      if (t.formel[c] || gleich(v, x.werte[c])) return;
      if (c === t.sp.notiz && link) ziel(c).setRichTextValue(SpreadsheetApp.newRichTextValue().setText(v).setLinkUrl(v.length - 5, v.length, link).build());
      else if (v === '') ziel(c).clearContent();
      else ziel(c).setValue(typeof v === 'string' ? text(v) : v);
    });
  } finally { lock.releaseLock(); }
  CacheService.getScriptCache().remove('kassa');
  return { ok: true, text: 'Eintrag geändert.' };
}

/** Direkt buchen: nur Admin (Basti 15.12.: Obmann stellt Anträge, Kassier bestätigt). */
function appKassaBuchung_(b, a) {
  if (!appHatRolle_(b, 'admin')) return appFehler_('ROLLE', 'Buchungen laufen über einen Antrag des Obmanns, den der Kassier bestätigt.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), t = appBuchungTabelle_(o, a.gruppe, a.art);
  if (t.fehler) return t;
  var d = appBuchungMitExtras_(t, a);
  if (d.fehler) return d;
  var beleg = appBuchungBeleg_(a, d, t.gruppe);
  if (beleg && beleg.fehler) return beleg;
  var notizText = [d.notiz, 'erfasst von ' + b.name].filter(String).join(' · ');
  var lock = LockService.getScriptLock(), zeile;
  lock.waitLock(30000);
  try { zeile = appFinEintragen_(o, t, d, notizText, beleg ? beleg.getUrl() : ''); } finally { lock.releaseLock(); }
  CacheService.getScriptCache().remove('kassa');
  return { ok: true, text: (d.art === 'einnahme' ? 'Einnahme' : 'Ausgabe') + ' ' + appEuro_(d.betrag) + ' bei ' + t.gruppe + ' erfasst (Finanzen, Zeile ' + zeile + ').' +
    (beleg && t.sp.notiz < 0 ? ' Beleg liegt im Vereins-Drive (' + APP_KASSA_BELEG_ORDNER + ').' : '') };
}

// ── Anträge (0.9.5): Obmann beantragt, Kassier bestätigt → erst dann Buchung in Finanzen ──

var APP_TAB_ANTRAEGE = 'App-Anträge';
var APP_KOPF_ANTRAEGE = ['ID', 'Status', 'Gruppe', 'Art', 'Datum', 'Bezeichnung', 'Betrag €', 'Notiz', 'Beleg',
  'Beantragt von', 'E-Mail', 'Beantragt am', 'Entschieden von', 'Entschieden am', 'Kommentar Kassier', 'Finanzen-Zeile', 'Zusatzfelder'];
var APP_ANTRAG_ST = { OFFEN: 'Offen', JA: 'Bestätigt', NEIN: 'Abgelehnt', ZURUECK: 'Zurückgezogen' };
var APP_ANTRAG_TAGE = 90;   // erledigte Anträge so lange in der App zeigen

function appAntraegeTab_(o) {
  var s = o.getSheetByName(APP_TAB_ANTRAEGE);
  if (s) {   // 0.9.48: Spalte „Zusatzfelder“ nachrüsten
    var n = APP_KOPF_ANTRAEGE.length;
    if (s.getMaxColumns() < n) s.insertColumnsAfter(s.getMaxColumns(), n - s.getMaxColumns());
    var k = s.getRange(APP.R0 - 1, n);
    if (!String(k.getValue() || '')) k.setValue(APP_KOPF_ANTRAEGE[n - 1]);
    return s;
  }
  return appBlatt_(o, APP_TAB_ANTRAEGE, 'Buchungsanträge des Obmanns · gebucht wird erst nach Bestätigung durch den Kassier',
    APP_KOPF_ANTRAEGE, [70, 100, 150, 80, 95, 220, 90, 220, 90, 150, 190, 130, 150, 130, 240, 100, 200]);
}

function appExtrasLesen_(t) { try { return JSON.parse(String(t || '{}')) || {}; } catch (x) { return {}; } }

function appAntraegeLesen_(o) {
  var s = appAntraegeTab_(o), n = s.getLastRow() - APP.R0 + 1;
  if (n <= 0) return { s: s, liste: [] };
  var w = s.getRange(APP.R0, 1, n, APP_KOPF_ANTRAEGE.length).getValues();
  return { s: s, liste: w.map(function (z, i) {
    var dt = function (v) { return v instanceof Date ? v.toISOString() : String(v || ''); };
    return { zeile: APP.R0 + i, id: String(z[0] || ''), status: String(z[1] || ''), gruppe: String(z[2] || ''), art: String(z[3] || '').toLowerCase(),
      datum: z[4] instanceof Date ? appIso_(z[4]) : String(z[4] || ''), bezeichnung: String(z[5] || ''), betrag: Number(z[6]) || 0, notiz: String(z[7] || ''),
      beleg: String(z[8] || ''), von: String(z[9] || ''), email: appEmail_(z[10]), am: dt(z[11]), entschiedenVon: String(z[12] || ''), entschiedenAm: dt(z[13]),
      kommentar: String(z[14] || ''), finanzZeile: z[15] === '' ? '' : Number(z[15]), extras: appExtrasLesen_(z[16]) };
  }).filter(function (x) { return x.id; }) };
}

function appKassierMails_() {
  return appAlleBenutzer_().filter(function (u) { return u.aktiv && u.rollen.indexOf('kassier') >= 0; }).map(function (u) { return u.email; });
}

/** Obmann (oder Admin): Antrag stellen. Beleg wird gleich abgelegt, die Buchung erst nach Bestätigung. */
function appAntragStellen_(b, a) {
  if (!appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Anträge stellt der Obmann.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), t = appBuchungTabelle_(o, a.gruppe, a.art);
  if (t.fehler) return t;
  var d = appBuchungMitExtras_(t, a);
  if (d.fehler) return d;
  var beleg = appBuchungBeleg_(a, d, t.gruppe);
  if (beleg && beleg.fehler) return beleg;
  var lock = LockService.getScriptLock(), id;
  lock.waitLock(30000);
  try {
    var al = appAntraegeLesen_(o), max = 0;
    al.liste.forEach(function (x) { var m = /^A(\d+)$/.exec(x.id); if (m) max = Math.max(max, Number(m[1])); });
    id = 'A' + ('000' + (max + 1)).slice(-4);
    var z = al.s.getLastRow() < APP.R0 ? APP.R0 : al.s.getLastRow() + 1;
    al.s.getRange(z, 1, 1, APP_KOPF_ANTRAEGE.length).setValues([[id, APP_ANTRAG_ST.OFFEN, t.gruppe, d.art === 'einnahme' ? 'Einnahme' : 'Ausgabe', d.datum, appOhneFormel_(d.bez),
      d.betrag, appOhneFormel_(d.notiz), beleg ? beleg.getUrl() : '', b.name, b.email, new Date(), '', '', '', '', Object.keys(d.klar).length ? JSON.stringify(d.klar) : '']]);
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
      var ex = appFinExtras_(t, x.extras);
      if (!ex.fehler) d.extras = ex.werte;
      var notizText = [x.notiz, 'Antrag ' + x.id + ' von ' + x.von, 'bestätigt von ' + b.name, kommentar].filter(String).join(' · ');
      zeile = appFinEintragen_(o, t, d, notizText, x.beleg);
    }
    var st = ent === 'ja' ? APP_ANTRAG_ST.JA : ent === 'nein' ? APP_ANTRAG_ST.NEIN : APP_ANTRAG_ST.ZURUECK;
    al.s.getRange(x.zeile, 2).setValue(st);
    al.s.getRange(x.zeile, 13, 1, 4).setValues([[b.name, new Date(), appOhneFormel_(kommentar), zeile]]);
    al.s.getRange(x.zeile, 14).setNumberFormat('dd.MM.yyyy HH:mm');
  } finally { lock.releaseLock(); }
  var kurz = x.id + ' · ' + appEuro_(x.betrag) + ' · ' + x.bezeichnung;
  if (ent === 'ja') {
    appPushAn_([x.email], { titel: 'Antrag bestätigt', text: kurz + ' ist gebucht (' + x.gruppe + ').', url: './#finanzen', tag: 'antrag' });
    return { ok: true, text: 'Antrag ' + x.id + ' bestätigt und in Finanzen gebucht (' + x.gruppe + ', Zeile ' + zeile + ').' };
  }
  if (ent === 'nein') {
    appPushAn_([x.email], { titel: 'Antrag abgelehnt', text: kurz + ' – ' + kommentar, url: './#finanzen', tag: 'antrag' });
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
function appKassaCampDarf_(b) { return appHatRolle_(b, 'obmann') && !b.nurLesen; }   // Basti 15.12.: Camp-Zahlungen hakt der Obmann ab, Kassier sieht nur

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
      .map(function (z) { return { text: k.art === 'saison' && z.text === 'Ganze Saison' ? k.tarif : z.text, betrag: z.betrag, feld: z.feld }; });
    if (!posten.length) return null;
    return { id: x.id, zeile: x.zeile, name: x.vorname + ' ' + x.nachname, vorname: x.vorname, nachname: x.nachname, kader: x.kader.join(', '), email: appEmail_(x.email), mobil: x.mobil || '',   // 0.9.87: für „Nachricht senden“
      posten: posten, offen: Math.round(posten.reduce(function (s, p) { return s + p.betrag; }, 0) * 100) / 100 };
  }).filter(Boolean).sort(function (x, y) { return x.name.localeCompare(y.name, 'de'); });
}

function appBeitraegeOffen_(b) {
  if (!appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Nur für Obmann / Vorstand.');
  var liste = appBeitraegeOffenListe_(SpreadsheetApp.openById(APP.OBMANN_ID));
  return { ok: true, kannAbhaken: !b.nurLesen, liste: liste.map(function (x) { var y = Object.assign({}, x); y.hatEmail = !!x.email; delete y.email; return y; }), reminder: appBeitragReminderStand_(),
    summe: Math.round(liste.reduce(function (s, x) { return s + x.offen; }, 0) * 100) / 100, stand: new Date().toISOString() };
}

// 0.9.123 (Basti 27.12.): Die Beiträge von Mixed und Hobby betreut der zuständige Obmann selbst. Sind dort viele offen, schickt ihm der andere
// Obmann aus „Offene Mitgliedsbeiträge“ eine Push-Erinnerung. Höchstens einmal am Tag, gemerkt nur bei tatsächlich verschickter Nachricht.
var APP_REMINDER_PROP = 'BEITRAG_REMINDER';
function appBeitragReminderStand_() { var x = appJsonProp_(APP_REMINDER_PROP); return x.am ? { am: x.am, von: x.von, heute: x.am.slice(0, 10) === appIso_(appHeute_()) } : null; }

function appBeitragReminder_(b) {
  if (!appHatRolle_(b, 'obmann') || b.nurLesen) return appFehler_('ROLLE', 'Nur für den Obmann.');
  var liste = appBeitraegeOffenListe_(SpreadsheetApp.openById(APP.OBMANN_ID)).filter(function (x) { return appListe_(x.kader).some(function (k) { return appKaderBereich_(k) === 'mixed'; }); });
  if (!liste.length) return appFehler_('STATUS', 'Bei Mixed und Hobby ist gerade kein Beitrag offen.');
  var z = appZustaendig_(), an = z.je.mixed.filter(function (e) { return e !== b.email; });
  if (!an.length) return appFehler_('STATUS', 'Für Mixed und Hobby bist du selbst zuständig.');
  var namen = z.obleute.filter(function (u) { return an.indexOf(u.email) >= 0; }).map(function (u) { return u.name.split(' ').pop(); }).join(' und ');
  if (typeof pushKonto_ !== 'function' || !pushKonto_()) return appFehler_('PUSH', 'Nachrichten sind noch nicht eingerichtet.');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var stand = appBeitragReminderStand_();
    if (stand && stand.heute) return appFehler_('STATUS', 'Heute wurde schon erinnert (' + stand.am.slice(11) + ' Uhr). Morgen geht es wieder.');
    var summe = liste.reduce(function (s, x) { return s + x.offen; }, 0), r;
    try {
      r = pushAnPersonen_(an, { titel: 'Offene Mitgliedsbeiträge', text: 'Bei Mixed und Hobby ' + (liste.length === 1 ? 'ist noch 1 Mitglied' : 'sind noch ' + liste.length + ' Mitglieder') + ' offen, zusammen ' + appEuro_(summe) + '. Erinnerung von ' + b.name.split(' ').pop() + '.',
        url: './#fin-beitrag/mixed', tag: 'beitrag-reminder' });
    } catch (x) { console.error('Reminder: ' + (x && x.stack || x)); r = { gesendet: 0, fehler: 1 }; }
    if (!r.gesendet) return appFehler_('PUSH', r.fehler ? 'Die Nachricht konnte nicht zugestellt werden. Bitte später nochmals versuchen.' : 'Bei ' + namen + ' sind keine Benachrichtigungen eingeschaltet.');
    appJsonPropSetzen_(APP_REMINDER_PROP, { am: Utilities.formatDate(new Date(), 'Europe/Vienna', "yyyy-MM-dd'T'HH:mm"), von: b.name });
  } finally { lock.releaseLock(); }
  return { ok: true, text: 'Erinnerung an ' + namen + ' geschickt.', reminder: appBeitragReminderStand_() };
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
  for (var i = kopf; i < w.length && String(w[i][0]).trim() && String(w[i][0]).trim().length <= 40; i++) z.push(i + 1);   // 0.9.137: der Erklärtext direkt darunter ist kein Kader
  return z;
}

/** Rolle „Trainer“ (0.9.131): Zeile unter der letzten Rolle anlegen, falls sie fehlt, und die Satz-Formeln daneben bis dorthin erweitern (sie suchen in $A$4:$C$8). Es wird nie eine Zeile eingefügt, sonst verrutschen die Tabellen daneben. → Zeile oder 0 (kein Platz) */
function appGehaltRolle_(o, name) {
  var ort = appGehaltOrt_(o); if (!ort) return 0;
  var block = appGehaltBlock_(ort.w, ort.rolleKopf), da = block.filter(function (z) { return appNorm_(ort.w[z - 1][0]) === appNorm_(name); })[0];
  if (da) return da;
  var erste = ort.rolleKopf + 1, z = ort.rolleKopf + block.length + 1, leer = function (n) { return (ort.w[n - 1] || []).slice(0, 3).join('').trim() === ''; };
  if (!block.length || !leer(z) || !leer(z + 1)) return 0;   // darunter muss eine Leerzeile bleiben, sonst zählt der Kopf „Kader“ zu den Rollen
  if (ort.trainerKopf) {
    var r = ort.s.getRange(ort.trainerKopf + 1, ort.trainerSpalte, Math.min(60, ort.s.getMaxRows() - ort.trainerKopf), ort.w[0].length - ort.trainerSpalte + 1), re = new RegExp('(\\$A\\$' + erste + ':\\$C\\$)(\\d+)', 'g');
    var f = r.getFormulas(), zahl = 0, neu = f.map(function (zeile) { return zeile.map(function (x) { var y = x.replace(re, function (ganz, a, n) { return Number(n) < z ? a + z : ganz; }); if (y !== x) zahl++; return y !== x ? y : ''; }); });
    neu.forEach(function (zeile, i) {   // je Zeile zusammenhängende Stücke in einem Schreibvorgang
      for (var c = 0; c < zeile.length; c++) { if (!zeile[c]) continue; var e = c; while (e < zeile.length && zeile[e]) e++; ort.s.getRange(ort.trainerKopf + 1 + i, ort.trainerSpalte + c, 1, e - c).setFormulas([zeile.slice(c, e)]); c = e; }
    });
    if (!zahl) console.log('Rolle ' + name + ': keine Satz-Formel zum Erweitern gefunden');
  }
  try { ort.s.getRange(z - 1, 1, 1, 3).copyFormatToRange(ort.s, 1, 3, z, z); } catch (x) { console.log('Format: ' + x); }
  ort.s.getRange(z, 1, 1, 3).setValues([[name, 0, 0]]);
  SpreadsheetApp.flush();
  return z;
}

// ── 0.9.137 (Basti 29.12.): Bonus für KF+ ──
// KF+ ist keine eigene Gruppe in den Trainerdateien, seine Stunden stehen im Blatt „Kleinfeld“. Den Zuschlag rechnet deshalb die App dazu:
// welche Stunden KF+ waren, sagt der Tab Termine (Kader nur KF+). Übermittelte Monate bleiben, wie sie übermittelt wurden.
var APP_KFPLUS = 'KF+', APP_KFPLUS_BONUS = 5;
function appIstKfPlus_(kader) { var l = appListe_(kader); return l.length > 0 && l.every(function (k) { return /^kf\s*\+$/i.test(k); }); }

/** Bonus und Haken „bezahlt“ je Kader; KF+ gilt mit 5 €, solange es im Tab Finanzen noch keine Zeile hat. → { norm. Name: { bonus, bezahlt } } oder null */
function appKaderBonus_(o) {
  var ort = appGehaltOrt_(o); if (!ort) return null;
  var m = {}; m[appNorm_(APP_KFPLUS)] = { bonus: APP_KFPLUS_BONUS, bezahlt: true };
  appGehaltBlock_(ort.w, ort.kaderKopf).forEach(function (z) {
    var w = ort.s.getRange(z, 2, 1, 2).getValues()[0];
    m[appNorm_(ort.w[z - 1][0])] = { bonus: typeof w[0] === 'number' ? w[0] : appZahlAnzeige_(w[0]), bezahlt: w[1] === true };
  });
  return m;
}

/** Zeile „KF+“ unter dem letzten Kader anlegen, falls sie fehlt. Keine Zeile einfügen, sonst verrutschen die Tabellen daneben; die Satz-Formeln brauchen sie nicht. → Zeile oder 0 (kein Platz) */
function appGehaltKfPlus_(ort) {
  var block = appGehaltBlock_(ort.w, ort.kaderKopf), da = block.filter(function (z) { return appIstKfPlus_(ort.w[z - 1][0]); })[0];
  if (da) return da;
  var z = ort.kaderKopf + block.length + 1;
  if (!block.length || (ort.w[z - 1] || []).slice(0, 3).join('').trim() !== '') return 0;
  try { ort.s.getRange(z - 1, 1, 1, 3).copyTo(ort.s.getRange(z, 1, 1, 3)); } catch (x) { console.log('Format: ' + x); }   // mit Kästchen für „bezahlt“
  ort.s.getRange(z, 1, 1, 3).setValues([[APP_KFPLUS, APP_KFPLUS_BONUS, true]]);
  return z;
}

/**
 * Zuschlag je Tag für KF+-Stunden einer Trainerdatei (kal = Datei mit den Stunden). → { '2026-12-02': { gruppe, stunden, betrag, ganz } }
 * Zählt nur, was im Gruppenblatt wirklich Stunden hat; Urlaub, Ausfall und Ferien sind dort schon null.
 */
function appKfPlusTage_(kal, name) {
  var o = appDatei_(), satz = appKaderBonus_(o), out = {};
  if (!satz) return out;
  var gruppen = appGruppen_(kal), plus = satz[appNorm_(APP_KFPLUS)], ziel = {}, tage = {};
  var gruppe = function (training, kader) {
    if (gruppen.indexOf(training) >= 0) return training;
    var k = training + '|' + kader; if (!ziel.hasOwnProperty(k)) ziel[k] = appFerienGruppe_(kader, gruppen);
    return ziel[k];
  };
  var archiv = appArchivZeilen_('Termine'), ids = {};
  archiv.forEach(function (z) { ids[z[0]] = true; });
  archiv.concat(appTabZeilen_(o, 'Termine', 17).filter(function (z) { return !ids[z[0]]; })).forEach(function (z) {
    var iso = appIsoAusDe_(z[1]); if (iso) (tage[iso] = tage[iso] || []).push(z);
  });
  var kfTage = Object.keys(tage).filter(function (iso) { return tage[iso].some(function (z) { return appIstKfPlus_(z[6]); }); });
  // Standardzeiten für Tage, die im Tab Termine (noch) nicht vorkommen, z. B. vor November 2026
  var v = appTrainingsTab_(o), kz = -1, regeln = [];
  for (var i = 0; i < Math.min(v.length, 8); i++) if (v[i].indexOf('Haupttrainer:in') >= 0) { kz = i; break; }
  if (kz >= 0) {
    var h = v[kz].map(function (x) { return String(x).trim(); }), s = function (z, n) { var c = h.indexOf(n); return c < 0 ? '' : String(z[c]).trim(); };
    v.slice(kz + 1).forEach(function (z) {
      var wt = APP_WOCHENTAGE.indexOf(s(z, 'Tag'));
      if (wt >= 0 && appIstKfPlus_(s(z, 'Kader'))) regeln.push({ wt: wt, gruppe: gruppe(s(z, 'Training'), s(z, 'Kader')), von: appZeitText_(s(z, 'Beginn')), bis: appZeitText_(s(z, 'Ende')) });
    });
  }
  if (!kfTage.length && !regeln.length) return out;
  var betroffen = {}, einsaetze = null, ich = appNorm_(name);
  regeln.forEach(function (r) { if (r.gruppe) betroffen[r.gruppe] = true; });
  kfTage.forEach(function (iso) { tage[iso].forEach(function (z) { if (appIstKfPlus_(z[6])) { var g = gruppe(z[5], z[6]); if (g) betroffen[g] = true; } }); });
  var g0 = kal.getSheetByName('Gesamtübersicht').getRange(17, 1, 2, 30).getValues();
  Object.keys(betroffen).forEach(function (g) {
    var alt = satz[appNorm_(g)] || { bonus: 0 }, sp = g0[0].map(function (x) { return String(x).trim(); }).indexOf(g);
    // „bezahlt“ aus: der normale Satz der Gruppe fällt für diese Stunden weg
    var jeStunde = plus.bezahlt ? plus.bonus - alt.bonus : -(sp > 0 ? Number(g0[1][sp]) || 0 : 0);
    if (!jeStunde) return;
    var blatt = kal.getSheetByName(g), datum = blatt.getRange(APP_GR_R0, 1, 366, 1).getValues(), zeit = blatt.getRange(APP_GR_R0, 2, 366, 3).getDisplayValues();
    datum.forEach(function (d, n) {
      if (!(d[0] instanceof Date)) return;
      var std = appStundenAnzeige_(zeit[n][2]); if (!(std > 0)) return;
      var iso = appIso_(d[0]), von = appZeitText_(zeit[n][0]), bis = appZeitText_(zeit[n][1]), kf = 0;
      var alle = tage[iso] || [], plusT = alle.filter(function (z) { return (z[11] || 'geplant') === 'geplant' && appIstKfPlus_(z[6]) && gruppe(z[5], z[6]) === g; });
      if (!plusT.length) {
        if (alle.some(function (z) { return z[5] === g || appIstKfPlus_(z[6]); })) return;   // der Plan kennt den Tag: kein KF+ oder abgesagt
        if (regeln.some(function (r) { return r.gruppe === g && r.wt === d[0].getDay() && r.von === von && r.bis === bis; })) kf = std;
      } else {
        var genau = plusT.some(function (z) { return appZeitText_(z[3]) === von && appZeitText_(z[4]) === bis; });
        if (genau || !alle.some(function (z) { return (z[11] || 'geplant') === 'geplant' && !appIstKfPlus_(z[6]) && gruppe(z[5], z[6]) === g; })) kf = std;
        else {   // am selben Tag auch ein anderes Training derselben Gruppe: nur die KF+-Zeit, und nur wenn die Person dort eingeteilt ist
          einsaetze = einsaetze || appEinsaetze_(o);
          plusT.forEach(function (z) {
            if (appFerienPersonen_(z[9], einsaetze[z[0]]).concat(appListe_(z[10])).some(function (p) { return appNorm_(p) === ich; })) kf += Math.max(0, (appMinuten_(z[4]) - appMinuten_(z[3])) / 60);
          });
          kf = Math.min(kf, std);
        }
      }
      if (kf > 0) out[iso] = { gruppe: g, stunden: kf, betrag: Math.round(kf * jeStunde * 100) / 100, ganz: kf === std };
    });
  });
  return out;
}

/** Monatsliste der Stunden: Zuschlag zum Lohn dazu. Übermittelte Monate nehmen den Betrag aus der Übermittlung (0, wenn es ihn damals nicht gab). → Summe der Zuschläge */
function appKfPlusMonate_(kal, name, monate, uebermittelt) {
  var tage = appKfPlusTage_(kal, name), summe = 0;
  monate.forEach(function (m) {
    var u = uebermittelt[m.jahr + '-' + m.nr], plus = 0, k = m.jahr + '-' + ('0' + m.nr).slice(-2);
    if (u !== undefined) plus = u; else Object.keys(tage).forEach(function (t) { if (t.slice(0, 7) === k) plus += tage[t].betrag; });
    if (!plus) return;
    m.lohn = appLohnPlus_(m.lohn, plus); summe += plus;
  });
  return summe;
}
/** Betrag in einer Anzeige erhöhen, Schreibweise bleibt: „260,00 €“ + 40 → „300,00 €“ */
function appLohnPlus_(anzeige, plus) {
  var t = String(anzeige == null ? '' : anzeige), m = t.match(/[\d.]*\d(,\d+)?/), n = Math.round((appZahlAnzeige_(t) + plus) * 100) / 100;
  var teile = (m && !m[1] && n % 1 === 0 ? String(n) : n.toFixed(2)).split('.');
  if (/[€,]/.test(t)) teile[0] = teile[0].replace(/\B(?=(\d{3})+$)/g, '.');
  var z = teile.join(',');
  return m ? t.replace(m[0], z) : z;
}

function appTrainergehalt_(b) {
  if (!appHatRolle_(b, 'obmann')) return appFehler_('ROLLE', 'Nur für Obmann / Vorstand.');
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), ort = appGehaltOrt_(o);
  if (!ort) return appFehler_('DATEI', 'Im Tab Finanzen fehlen die Tabellen „Trainer-Rolle / Stundensatz“ bzw. „Kader / Bonus“.');
  var zahl = function (z, c) { var v = ort.s.getRange(z, c).getValue(); return typeof v === 'number' ? v : Number(String(v).replace(/[^\d,.-]/g, '').replace(',', '.')) || 0; };
  var rollen = appGehaltBlock_(ort.w, ort.rolleKopf).map(function (z) { return { zeile: z, rolle: ort.w[z - 1][0].trim(), stundensatz: zahl(z, 2), turniertag: zahl(z, 3) }; });
  if (!rollen.some(function (x) { return appNorm_(x.rolle) === 'trainer'; })) rollen.push({ zeile: 0, rolle: 'Trainer', stundensatz: 0, turniertag: 0 });   // 0.9.131: noch ohne Zeile im Sheet, die erste Änderung legt sie an
  var kader = appGehaltBlock_(ort.w, ort.kaderKopf).map(function (z) { return { zeile: z, kader: ort.w[z - 1][0].trim(), bonus: zahl(z, 2), bezahlt: ort.s.getRange(z, 3).getValue() === true }; });
  // 0.9.137: KF+ steht zwischen Kleinfeld und Leistungskader; ohne Zeile im Sheet mit dem Startwert, die erste Änderung legt sie an
  var kf = kader.filter(function (x) { return appIstKfPlus_(x.kader); })[0] || { zeile: 0, kader: APP_KFPLUS, bonus: APP_KFPLUS_BONUS, bezahlt: true };
  kader = kader.filter(function (x) { return x !== kf; });
  var nach = kader.map(function (x) { return appNorm_(x.kader); }).indexOf('kleinfeld');
  kader.splice(nach < 0 ? kader.length : nach + 1, 0, kf);
  var trainer = null;
  if (ort.trainerKopf) {
    var k = ort.w[ort.trainerKopf - 1].slice(ort.trainerSpalte - 1), ende = k.length;
    for (var c = 0; c < k.length; c++) if (!String(k[c]).trim()) { ende = c; break; }
    var zeilen = [];
    for (var i = ort.trainerKopf; i < ort.w.length && String(ort.w[i][ort.trainerSpalte - 1]).trim(); i++) zeilen.push(ort.w[i].slice(ort.trainerSpalte - 1, ort.trainerSpalte - 1 + ende));
    var kopf = k.slice(0, ende), ik = kopf.map(appNorm_).indexOf('kleinfeld'), ir = kopf.map(appNorm_).indexOf('trainer-rolle');
    if (ik > 0 && ir > 0) {   // 0.9.137: Satz für KF+ = Rolle + Bonus, gleiche Schreibweise wie die Spalte Kleinfeld
      kopf.splice(ik + 1, 0, APP_KFPLUS);
      zeilen = zeilen.map(function (z) {
        var ro = rollen.filter(function (x) { return appNorm_(x.rolle) === appNorm_(z[ir]); })[0], neu = z.slice();
        neu.splice(ik + 1, 0, appLohnPlus_(z[ik], (kf.bezahlt ? (ro ? ro.stundensatz : 0) + kf.bonus : 0) - appZahlAnzeige_(z[ik])));
        return neu;
      });
    }
    trainer = { kopf: kopf, zeilen: zeilen };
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
  var anlegen = art === 'rolle' && !z && String(a.name || '').trim() === 'Trainer';
  var anlegenKf = art === 'kader' && !z && appIstKfPlus_(a.name);   // 0.9.137
  if (!anlegen && !anlegenKf && (appGehaltBlock_(ort.w, art === 'rolle' ? ort.rolleKopf : ort.kaderKopf).indexOf(z) < 0 || ort.w[z - 1][0].trim() !== String(a.name || '').trim()))
    return appFehler_('STATUS', 'Die Tabelle hat sich geändert – bitte neu laden.');
  var wert;
  if (a.feld === 'bezahlt') wert = !!a.wert;
  else {
    wert = Number(String(a.wert == null ? '' : a.wert).replace(/\s|€|\+/g, '').replace(',', '.'));
    if (isNaN(wert) || wert < 0 || wert > 500 || String(a.wert).trim() === '') return appFehler_('EINGABE', 'Bitte einen Betrag zwischen 0 und 500 € eingeben.');
    wert = Math.round(wert * 100) / 100;
  }
  if (anlegen) {
    z = appGehaltRolle_(o, 'Trainer');
    if (!z) return appFehler_('DATEI', 'Im Tab Finanzen ist unter den Rollen kein Platz für „Trainer“. Dort müssen über der Tabelle „Kader“ zwei Zeilen frei sein.');
  }
  if (anlegenKf) {
    z = appGehaltKfPlus_(ort);
    if (!z) return appFehler_('DATEI', 'Im Tab Finanzen ist unter der Tabelle „Kader / Bonus“ keine Zeile für KF+ frei.');
  }
  var r = ort.s.getRange(z, c);
  if (String(r.getFormulas()[0][0] || '')) return appFehler_('STATUS', 'Dieses Feld ist eine Formel und wird im Sheet berechnet.');
  r.setValue(wert);
  var feldName = { stundensatz: 'Stundensatz', turniertag: 'Turniertag', bonus: 'Bonus / h', bezahlt: 'bezahlt' }[a.feld];
  return { ok: true, text: String(a.name).trim() + ': ' + feldName + ' = ' + (a.feld === 'bezahlt' ? (wert ? 'ja' : 'nein') : appEuro_(wert)) + ' gespeichert. ' + (art === 'kader' && appIstKfPlus_(a.name) ? 'Gilt für alle PRAE, die noch nicht übermittelt sind.' : 'Die Trainerdateien übernehmen das automatisch.') };
}

// ── 0.9.48 (Basti 19.12.): Finanzen des Obmanns – ein Reiter je Gruppe, Einträge in beide Richtungen ──
// Quelle ist immer der Tab „Finanzen“: Was dort steht, zeigt die App; was die App einträgt, landet dort (Admin direkt, Obmann als Antrag an den Kassier).

/** Alles für die Finanz-Reiter in einer Antwort: SOLL/IST je Gruppe und Monat, Buchungen, PRAE-Posten, Camp-Stand. */
function appFinanzen_(b) {
  if (!appKassaLesen_(b)) return appKassaRolleFehler_();
  var o = SpreadsheetApp.openById(APP.OBMANN_ID), s = o.getSheetByName(APP_FIN_TAB);
  if (!s) return appFehler_('DATEI', 'Tab „Finanzen“ nicht gefunden.');
  var budget = appKassaBudget_(o), hinweis = '', tabellen = [];
  try { tabellen = appFinBuchungstabellen_(o, budget); } catch (e) {
    if (String(e.message) !== 'DIENST') throw e;
    hinweis = 'Im Skript „USCE App API“ fehlt der Dienst „Google Sheets API“ – Buchungen können nicht gelesen werden.';
  }
  var w = s.getRange(1, 1, s.getLastRow(), Math.min(s.getLastColumn(), 16)).getValues(), je = {}, liste = [];
  var text = function (v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); };
  var zahl = function (v) { return typeof v === 'number' ? Math.round(v * 100) / 100 : 0; };
  var gruppe = function (name) { if (!je[name]) { je[name] = { gruppe: name, text: '', monate: [], summe: null, buchungen: [], eintragen: false }; liste.push(je[name]); } return je[name]; };
  ((budget.gruppen || {}).zeilen || []).forEach(function (z) { gruppe(z[0]); });

  var aktuell = null, felder = { 'SOLL Einnahmen': 'sollEin', 'SOLL Ausgaben': 'sollAus', 'IST Einnahmen': 'istEin', 'IST Ausgaben': 'istAus' };
  w.forEach(function (z, i) {
    var a = text(z[0]);
    if (je[a]) { aktuell = je[a]; var unten = text((w[i + 1] || [])[0]); if (/\s.*\s|\.$/.test(unten) && !text((w[i + 1] || [])[1])) aktuell.text = unten; return; }
    if (/^Trainingscamp/i.test(a)) { aktuell = gruppe(a); aktuell.camp = true; return; }
    if (!aktuell) return;
    if (a === 'Position' && !aktuell.monate.length) {
      for (var c = 1; c < z.length && text(z[c]) && !/^Summe/i.test(text(z[c])); c++) aktuell.monate.push({ name: z[c] instanceof Date ? APP_MONATE[z[c].getMonth()].slice(0, 3) + ' ' + String(z[c].getFullYear()).slice(2) : text(z[c]), sollEin: 0, sollAus: 0, istEin: 0, istAus: 0 });
      return;
    }
    if (felder[a] && aktuell.monate.length) aktuell.monate.forEach(function (m, n) { m[felder[a]] = zahl(z[n + 1]); });
    if (aktuell.camp) for (var k = 4; k + 1 < z.length; k++) if (/^(Teilnehmer:innen|Anzahlung bezahlt|Restzahlung bezahlt|Einnahmen erhalten|noch offen|Ausgaben Camp)/i.test(text(z[k])) && text(z[k + 1]) !== '') {
      (aktuell.stand = aktuell.stand || []).push({ name: text(z[k]), wert: z[k + 1] });
    }
  });
  liste.forEach(function (g) {
    if (!g.monate.length) return;
    g.summe = g.monate.reduce(function (x, m) { ['sollEin', 'sollAus', 'istEin', 'istAus'].forEach(function (f) { x[f] = Math.round((x[f] + m[f]) * 100) / 100; }); return x; }, { sollEin: 0, sollAus: 0, istEin: 0, istAus: 0 });
  });

  var admin = appHatRolle_(b, 'admin') && !b.nurLesen;
  if (admin) appFinOptionen_(o, tabellen);
  tabellen.forEach(function (t) {
    var g = gruppe(t.gruppe), links = null;
    g.eintragen = true;
    // 0.9.53: Spalten der Liste – die App zeigt damit jede Zeile als Karte mit allen Angaben
    g.form = { bezeichnung: t.bezName || 'Bezeichnung', ein: t.sp.ein >= 0, aus: t.sp.aus >= 0, ausTeile: !!t.formel[t.sp.aus], notiz: t.sp.notiz >= 0, felder: appFinFelder_(t) };
    for (var z = t.kopfZeile; z < Math.min(t.ende, w.length); z++) {
      var r = w[z].slice(t.spalte0 - 1), v = function (c) { return c === undefined || c < 0 ? '' : r[c]; };
      var d = v(t.sp.datum), ein = v(t.sp.ein), aus = v(t.sp.aus), bez = text(v(t.sp.bez));
      if (d === '' && !bez && ein === '' && aus === '') continue;
      var notiz = text(v(t.sp.notiz)), link = '';
      if (/Beleg$/.test(notiz)) {
        if (!links) { try { links = s.getRange(t.kopfZeile + 1, t.spalte0 + t.sp.notiz, t.ende - t.kopfZeile, 1).getRichTextValues(); } catch (x) { links = []; } }
        try { (links[z - t.kopfZeile][0].getRuns() || []).forEach(function (q) { link = q.getLinkUrl() || link; }); } catch (x) { /* ohne Link */ }
      }
      var roh = {};
      if (admin) appFinFelder_(t).forEach(function (f) {   // 0.9.53: Werte zum Bearbeiten
        var x = r[f.i];
        if (x === '' || x === null || x === undefined || x === false) return;
        roh[f.name] = x instanceof Date ? appIso_(x) : typeof x === 'number' ? String(x).replace('.', ',') : x;
      });
      g.buchungen.push({ pruef: admin ? appFinPruef_(t, r) : '', roh: roh, zeile: z + 1, datum: d instanceof Date ? appIso_(d) : text(d), bez: bez, ein: zahl(ein), aus: zahl(aus), notiz: notiz.replace(/( · )?Beleg$/, link ? '' : '$&'), beleg: /^https:\/\//.test(link) ? link : '',
        extras: t.spalten.filter(function (c) { return [t.sp.datum, t.sp.bez, t.sp.ein, t.sp.aus, t.sp.notiz].indexOf(c.i) < 0; }).map(function (c) {
          var x = r[c.i];
          if (x === '' || x === false || x === null || x === undefined) return null;
          return { name: c.name.replace(/\s*€$/, ''), wert: x === true ? 'ja' : x instanceof Date ? appIso_(x) : typeof x === 'number' && /€/.test(c.name) ? appEuro_(x) : text(x) };
        }).filter(Boolean) });
    }
  });

  var ein = appKassaEingang_(o), prae = Object.keys(ein).map(function (k) { var x = ein[k]; return { name: x.name, jahr: x.jahr, monat: x.monat, status: x.status, summe: x.summe }; })
    .filter(function (x) { return x.status; }).sort(function (x, y) { return y.jahr - x.jahr || y.monat - x.monat || x.name.localeCompare(y.name, 'de'); });
  return { ok: true, gruppen: liste, budget: budget, prae: prae, hinweis: hinweis, kannDirekt: appHatRolle_(b, 'admin') && !b.nurLesen, kannBeantragen: appHatRolle_(b, 'obmann') && !b.nurLesen,
    sheet: 'https://docs.google.com/spreadsheets/d/' + APP.OBMANN_ID + '/edit#gid=' + s.getSheetId(), stand: new Date().toISOString() };
}
