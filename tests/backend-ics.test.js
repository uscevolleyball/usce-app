// Aufruf: node tests/backend-ics.test.js backend/App.gs
// Kalender-Abo: Abo-Token und .ics-Inhalt
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), assert = require('assert');
const src = process.argv.slice(2).map(f => fs.readFileSync(f, 'utf8')).join('\n');

function blatt(zeilen) {
  return { z: zeilen,
    getLastRow() { let n = this.z.length; while (n > 0 && this.z[n-1].every(v => v === '' || v == null)) n--; return n; },
    getLastColumn() { return Math.max(...this.z.map(r => r.length)); }, getMaxColumns() { return 26; },
    getMaxRows() { return 1000; },
    getDataRange() { return this.getRange(1, 1, this.getLastRow(), this.getLastColumn()); },
    getRange(r, c, nr = 1, nc = 1) { const self = this; return {
      getValues() { const o = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) row.push((self.z[r-1+i]||[])[c-1+j] ?? ''); o.push(row);} return o; },
      getDisplayValues() { return this.getValues().map(r => r.map(v => v === true ? 'TRUE' : v === false ? 'FALSE' : String(v))); },
      getValue() { return (self.z[r-1]||[])[c-1] ?? ''; },
      setValue(v) { while (self.z.length < r) self.z.push([]); self.z[r-1][c-1] = v; return this; },
      insertCheckboxes() { return this; }, setBackground() { return this; }, setFontColor() { return this; }, setFontWeight() { return this; },
      setFontFamily() { return this; }, setFontSize() { return this; }, setHorizontalAlignment() { return this; },
    }; },
    appendRow(row) { this.z.length = this.getLastRow(); this.z.push(row.slice()); },
    deleteRow(r) { this.z.splice(r-1, 1); },
  };
}
const de = d => ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + d.getFullYear();
const heute = new Date(); heute.setHours(0, 0, 0, 0);
const plus = n => new Date(heute.getTime() + n * 86400000);
const T = ['Titel'], K = ['Kopf'];

const obmann = {
  'App-Benutzer': blatt([T, K,
    [true, 'Ibertsberger Sebastian', 'basti@example.org', 'Obmann, Trainer', 'DATEI-S', '', ''],
    [true, 'Trainer Tom', 'tom@example.org', 'Trainer', '', 'U18', '']]),
  'App-Sitzungen': blatt([T, K]),
  'Termine': blatt([T, K,
    ['t-alt', de(plus(-1)), 'Mo', '18:00', '20:00', 'Kleinfeld', 'Kleinfeld', 'VS Eugendorf', 'VSE', 'Ibertsberger Sebastian', '', 'geplant', '', '', 'Regel', '', ''],
    ['t1', de(plus(0)), 'Mo', '18:00', '20:00', 'Kleinfeld', 'Kleinfeld', 'VS Eugendorf', 'VSE', 'Ibertsberger Sebastian', '', 'geplant', '', '', 'Regel', '', ''],
    ['t2', de(plus(1)), 'Di', '17:00', '19:00', 'U18', 'U18', 'MS Eugendorf', 'MSE', 'Zöschg Jakob', 'Ibertsberger  Sebastian', 'entfällt', 'Halle gesperrt (MSE)', '', 'Regel', '', ''],
    ['t3', de(plus(2)), 'Mi', '19:00', '21:00', 'Hobby Mixed', 'Hobby Mixed', 'VS Kraiwiesen', 'VSK', 'Schmied Walter', '', 'geplant', '', 'Turnier', 'Regel', '', ''],
    ['t4', de(plus(60)), 'Mi', '19:00', '21:00', 'Kleinfeld', 'Kleinfeld', 'VS Eugendorf', 'VSE', 'Ibertsberger Sebastian', '', 'geplant', '', '', 'Regel', '', '']]),
  'Trainings': blatt([['USC Eugendorf · Trainings'], [],
    ['Tag', 'Training', 'Kader', 'Beginn', 'Ende', 'Ort', 'Haupttrainer:in', '2.Trainer:in', '1.Ersatztrainer', 'Assistent 1', 'Assistent 2'],
    ['Dienstag', 'U18', 'U18', '17:00:00', '19:00:00', 'MS Eugendorf', 'Zöschg Jakob', 'Ibertsberger Sebastian', 'Bammer Philipp', '', ''],
    ['Montag', 'Kleinfeld', 'Kleinfeld', '18:00', '20:00', 'VS Eugendorf', 'Ibertsberger Sebastian', '', '', 'Auer Michael', '']]),
  'Sperren': blatt([T, K, [de(plus(1)), 'MSE', '', '', 'Weihnachtsfeier', 'Mail', ''], [de(plus(-3)), 'VSE', '', '', 'alt', '', '']]),
  'Ferien': blatt([T, K, ['Weihnachtsferien', de(plus(5)), de(plus(20)), 'API'], ['Sommerferien', de(plus(200)), de(plus(260)), 'API']]),
  'Trainer': blatt([['Status', 'Rolle', 'Trainer-Rolle', 'Trainer:in', 'E-Mail', 'Datei-ID'],
    ['Aktiv', 'Obmann', 'Instruktor', 'Bammer Philipp', 'p@x.at', 'D1'],
    ['Aktiv', 'Vize Obmann', 'Übungsleiter', 'Ibertsberger Sebastian', 'Sebastian Ibertsberger', 'DATEI-S'],
    ['Inaktiv', '', '', 'Alt Anna', '', 'D3'], ['Aktiv', '', '', 'Ohne Datei', '', '']]),
  'Eingang': blatt([['Trainer:in', 'Jahr', 'Monat', 'Status', 'Übermittelt am', 'Summe', 'Begründung', 'Bearbeitet von', 'Bearbeitet am', 'Datei-ID'],
    ['Ibertsberger Sebastian', 2026, 9, 'übermittelt', '05.12.2026', '92,5', '', '', '', 'DATEI-S'],
    ['Ibertsberger Sebastian', 2026, 9, 'freigegeben', '06.12.2026', '92,5', '', '', '', 'DATEI-S'],
    ['Bammer Philipp', 2026, 10, 'zurückgewiesen', '07.12.2026', '300', 'Turnier fehlt', '', '', 'D1']]),
  'Obmann-Gesamtübersicht': blatt([
    ['2026/27', 'Budget'], ['', '', 'Stand: 05.12.2026 18:24'], [], [], ['Nr', 'Monat', 'Gesamtstunden', 'Trainerkosten'],
    ['1', 'September 2026', '162:30', '1.661,25 €'], ['2', 'Oktober 2026', '205:00', '2.037,50 €'], ['', 'Summe Saison', '367:30', '3.698,75 €'],
    [], ['', 'Gruppe', 'SOLL Einnahmen', 'SOLL Ausgaben', 'Saldo SOLL', 'IST Einnahmen', 'IST Ausgaben', 'Saldo IST', 'Abweichung'],
    ['', 'Trainergehalt', '0,00 €', '19.743,75 €', '-19.743,75 €', '0,00 €', '557,50 €', '-557,50 €', '19.186,25 €'],
    ['', 'Mitgliedsbeitrag', '41.560,00 €', '0,00 €', '41.560,00 €', '21.350,00 €', '0,00 €', '21.350,00 €', '-20.210,00 €'],
    ['', 'Summe Verein', '41.560,00 €', '19.743,75 €', '21.816,25 €', '21.350,00 €', '557,50 €', '20.792,50 €', '-1.023,75 €']]),
};
// Trainerdatei: Zeile 1 Kader-Namen, Zeile 2 Kopf, Zeilen 3–14 Monate, Zeile 15 Summe
const kopf = ['', 'Monat', 'Gesamtstunden', 'Trainings', 'Stunden', 'Trainings', 'Stunden', 'Einheiten', 'Trainingstage', 'Turniertage', 'Turnierbetrag', 'Lohn/Monat', 'gesendet', 'freigegeben', 'Überwiesen', 'Status'];
const z1 = ['2026/27', '', 'USC', 'Kleinfeld', '', 'U18', '', 'Trainings', '', 'Turniere', '', 'Abrechnung', 'PRAE', '', '', ''];
const namen = ['September', 'Oktober', 'November', 'Dezember', 'Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August'];
const monatsZeilen = namen.map((n, i) => [String([9, 10, 11, 12, 1, 2, 3, 4, 5, 6, 7, 8][i]), n, i < 2 ? '10:00' : '0:00', i === 0 ? '5' : '0', i === 0 ? '10:00' : '0:00', '0', '0:00', '5', '5', i === 1 ? '2' : '0', i === 1 ? '100,00 €' : '0,00 €', i < 2 ? '92,50 €' : '0,00 €', i === 0, i === 0, false, i === 0 ? 'freigegeben' : '–']);
const trainerDatei = {
  'Gesamtübersicht': blatt([z1, kopf, ...monatsZeilen, ['Jahres-End-Summe', '', '20:00', '', '', '', '', '', '', '', '100,00 €', '185,00 €']]),
  'Übermittlungen': blatt([['Jahr', 'Monat', 'Status', 'Übermittelt am', 'Summe', 'Daten', 'Begründung', 'Bearbeitet von', 'Bearbeitet am', 'Überwiesen am'],
    [2026, 9, 'übermittelt', '05.12.2026 12:25', '92,50 €', '{}', '', '', '', '']]),
};
const dateien = { 'DATEI-S': trainerDatei };
const cache = new Map(); const props = new Map();
const ctx = {
  console, JSON, Date, Math, String, Number, parseInt,
  CacheService: { getScriptCache: () => ({ get: k => cache.get(k) ?? null, put: (k, v) => cache.set(k, v), remove: k => cache.delete(k) }) },
  SpreadsheetApp: { openById: id => { const d = dateien[id] || obmann; return { getSheetByName: n => d[n] || null }; } },
  Utilities: { DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 },
    computeDigest: (a, t) => [...crypto.createHash('sha256').update(t, 'utf8').digest()].map(b => b > 127 ? b - 256 : b),
    getUuid: () => crypto.randomUUID(),
    formatDate: (d, tz, f) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d) },
  MailApp: { sendEmail() {} },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  ContentService: { MimeType: { JSON: 'json', ICAL: 'ical' }, createTextOutput: t => ({ t, setMimeType(m) { this.m = m; return this; } }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props.has(k) ? props.get(k) : null, setProperty: (k, v) => props.set(k, String(v)), deleteProperty: k => props.delete(k) }) },
};
vm.createContext(ctx); vm.runInContext(src, ctx);
const call = a => JSON.parse(JSON.stringify(ctx.appVerarbeiten_(a)));
const sitzung = (email) => { const t = 'tok-' + email; obmann['App-Sitzungen'].appendRow([ctx.appHash_(t), email, new Date(), plus(10), new Date(), '']); return t; };
const basti = sitzung('basti@example.org'), tom = sitzung('tom@example.org');

// Abo-Token: gleich bleibend, nur mit Sitzung, erneuerbar
assert.strictEqual(call({ aktion: 'kalenderAbo', token: 'falsch' }).fehler, 'SITZUNG');
let r = call({ aktion: 'kalenderAbo', token: basti });
assert.ok(r.ok && r.abo.length === 64 && r.neu, JSON.stringify(r));
const abo1 = r.abo;
assert.strictEqual(call({ aktion: 'kalenderAbo', token: basti }).abo, abo1, 'zweiter Abruf liefert denselben Link');
assert.ok([...props.keys()].includes('ics:' + ctx.appHash_(abo1)), 'Abo-Token als Hash zuordenbar');

// Kalendertext
let ics = ctx.doGet({ parameter: { ics: abo1 } });
assert.strictEqual(ics.m, 'ical');
let t = ics.t;
assert.ok(t.startsWith('BEGIN:VCALENDAR\r\n') && t.endsWith('END:VCALENDAR\r\n'));
assert.ok(t.includes('BEGIN:VTIMEZONE') && t.includes('X-WR-CALNAME:USCE Trainings'));
const ev = t.split('BEGIN:VEVENT').length - 1;
assert.strictEqual(ev, 2, 'eigene Trainings in 120 Tagen (t1 und t4), nicht gestern, nicht fremde: ' + ev);
const iso = d => d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2);
assert.ok(t.includes('DTSTART;TZID=Europe/Vienna:' + iso(heute) + 'T180000'));
assert.ok(t.includes('DTEND;TZID=Europe/Vienna:' + iso(heute) + 'T200000'));
assert.ok(t.includes('UID:t1@usce-app') && t.includes('SUMMARY:Kleinfeld') && t.includes('LOCATION:VS Eugendorf\r\n') && !/LOCATION:[^\r]*VSE/.test(t), 'Ort ohne Hallenkürzel');
assert.ok(t.includes('REFRESH-INTERVAL;VALUE=DURATION:PT1H'), 'stündlich');
assert.ok(t.includes('TRIGGER:-P2D') && t.includes('URL:https://uscevolleyball.github.io/usce-app/#termine/t1'), 'Erinnerung 2 Tage + Link in den Termin');
assert.ok(/0 Zusagen\\, 0 Absagen/.test(t), 'Anzahl Zu-/Absagen');
assert.ok(t.includes('Haupttrainer:in: Ibertsberger Sebastian'));
assert.ok(t.split('\r\n').every(z => z.length <= 75), 'Zeilen gefaltet');
assert.ok(!t.includes('DATEI-S'), 'keine Datei-IDs');

// unbekannter oder alter Token → leerer Kalender
for (const x of ['', 'x'.repeat(64), 'kurz']) {
  const leer = ctx.appIcsText_(x);
  assert.ok(leer.includes('BEGIN:VCALENDAR') && !leer.includes('BEGIN:VEVENT'), 'leer für ' + x);
}
r = call({ aktion: 'kalenderAbo', token: basti, neu: true });
assert.ok(r.abo !== abo1);
assert.ok(!ctx.appIcsText_(abo1).includes('BEGIN:VEVENT'), 'alter Link nach Erneuern ohne Termine');
assert.ok(ctx.appIcsText_(r.abo).includes('BEGIN:VEVENT'), 'neuer Link funktioniert');

// gesperrte Person → leer
obmann['App-Benutzer'].z[2][0] = false;
assert.ok(!ctx.appIcsText_(r.abo).includes('BEGIN:VEVENT'), 'deaktivierte Person bekommt nichts');
obmann['App-Benutzer'].z[2][0] = true;

// 0.9.13: Auswahl – alle Trainings eines Kaders, Spieltage, Heimspiele
obmann['JK-Daten'] = blatt([['Datum', 'Kader', 'Bezeichnung', 'Halle gesperrt'], [de(plus(3)), 'Kleinfeld', 'Heimturnier MS Eugendorf', ''], [de(plus(9)), 'Kleinfeld, U18', 'Oberndorf Stadthalle', 'VSE']]);
const abo2 = call({ aktion: 'kalenderAbo', token: basti }).abo;
let k = ctx.doGet({ parameter: { ics: abo2, art: 'kader', k: 'U18' } }).t;
assert.ok(k.includes('X-WR-CALNAME:USCE U18') && /SUMMARY:(ENTFÄLLT: )?U18/.test(k) && !k.includes('SUMMARY:Kleinfeld'), 'Kader-Abo U18');
k = ctx.doGet({ parameter: { ics: abo2, art: 'spieltage', k: 'Kleinfeld' } }).t;
assert.strictEqual(k.split('BEGIN:VEVENT').length - 1, 2, 'Spieltage Kleinfeld');
assert.ok(k.includes('SUMMARY:Heimspiel Kleinfeld: Heimturnier MS Eugendorf') && k.includes('LOCATION:MS Eugendorf') && k.includes('SUMMARY:Spieltag Kleinfeld: Oberndorf Stadthalle') && k.includes('LOCATION:Oberndorf Stadthalle') && k.includes('DTSTART;VALUE=DATE:'), 'Heimspiel ganztägig');
k = ctx.doGet({ parameter: { ics: abo2, art: 'heimspiele', k: 'Kleinfeld' } }).t;
assert.strictEqual(k.split('BEGIN:VEVENT').length - 1, 1, 'nur Heimspiele');
r = call({ aktion: 'kalenderAbo', token: basti });
assert.ok(Array.isArray(r.kaderListe), 'Kaderliste fürs Abo');

// Sonderzeichen
assert.strictEqual(ctx.appIcsText_esc_('a,b;c\nd\\'), 'a\\,b\;c\\nd\\\\');
console.log('backend-ics: alle Tests bestanden');
