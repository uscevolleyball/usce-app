// Aufruf: node tests/backend-q.test.js backend/App.gs backend/Verein.gs backend/Kassa.gs
// 0.9.48: Finanzen je Gruppe (Aufbau wie im echten Tab „Finanzen“), Einträge App → Sheet, Sheet → App
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), assert = require('assert');
const src = process.argv.slice(2).map(f => fs.readFileSync(f, 'utf8')).join('\n');

const bilderAlle = [];
function blatt(zeilen, extra = {}) {
  const b = { z: zeilen, notizen: {}, rich: {}, bilder: [],
    getLastRow() { let n = this.z.length; while (n > 0 && (this.z[n - 1] || []).every(v => v === '' || v == null)) n--; return n; },
    getLastColumn() { return Math.max(1, ...this.z.map(r => (r || []).length)); },
    getMaxColumns() { return extra.maxSpalten || 26; }, getMaxRows() { return 1000; },
    getDataRange() { return this.getRange(1, 1, this.getLastRow(), this.getLastColumn()); },
    zelle(r, c) { return ((this.z[r - 1] || [])[c - 1]) ?? ''; },
    setze(r, c, v) { while (this.z.length < r) this.z.push([]); this.z[r - 1] = this.z[r - 1] || []; this.z[r - 1][c - 1] = v; },
    getRange(r, c, nr = 1, nc = 1) {
      if (typeof r === 'string') {
        const m = r.match(/^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?/); const sp = x => x.split('').reduce((s, ch) => s * 26 + ch.charCodeAt(0) - 64, 0);
        c = sp(m[1]); r = Number(m[2]); nr = m[3] ? Number(m[4]) - r + 1 : 1; nc = m[3] ? sp(m[3]) - c + 1 : 1;
      }
      const self = this; const rg = {
        getValues() { const o = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) row.push(self.zelle(r + i, c + j)); o.push(row); } return o; },
        getDisplayValues() { return this.getValues().map(x => x.map(v => v === true ? 'TRUE' : v === false ? 'FALSE' : v instanceof Date ? de(v) : String(v))); },
        getValue() { return self.zelle(r, c); }, getDisplayValue() { return this.getDisplayValues()[0][0]; },
        setValue(v) { self.setze(r, c, v); return rg; },
        setValues(w) { w.forEach((row, i) => row.forEach((v, j) => self.setze(r + i, c + j, v))); return rg; },
        clearContent() { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) self.setze(r + i, c + j, ''); return rg; },
        setNote(t) { self.notizen[r + '|' + c] = t; return rg; },
        setRichTextValue(v) { self.rich[r + '|' + c] = v; self.setze(r, c, v.text); return rg; },
        getRichTextValue() { return { getLinkUrl: () => (self.rich[r + '|' + c] || {}).link || null }; },
        getFormulaR1C1() { return ''; }, getFormulas() { return this.getValues().map(x => x.map(v => typeof v === 'string' && v[0] === '=' ? v : '')); }, getDataValidation() { return extra.validierung ? {} : null; },
        insertCheckboxes() { return rg; }, setBackground() { return rg; }, setFontColor() { return rg; }, setFontWeight() { return rg; },
        setFontFamily() { return rg; }, setFontSize() { return rg; }, setHorizontalAlignment() { return rg; }, setNumberFormat() { return rg; },
        setWrap() { return rg; }, setVerticalAlignment() { return rg; }, setDataValidation() { return rg; }, setBorder() { return rg; },
      }; return rg;
    },
    deleteRow(r) { this.z.splice(r - 1, 1); },
    insertRowAfter(r) { this.z.splice(r, 0, []); },
    insertColumnsAfter() {}, getName() { return this.name; }, getSheetId() { return 77; }, getRowHeight() { return 20; },
    appendRow(row) { this.z.length = this.getLastRow(); this.z.push(row.slice()); },
    getImages() { return this.bilder; },
    insertImage(blob, c, r, x, y) { const self = this; const bi = { blob, c, r, x, y, titel: '', setWidth() { return bi; }, setHeight(h) { bi.h = h; return bi; },
      setAltTextTitle(t) { bi.titel = t; return bi; }, getAltTextTitle() { return bi.titel; }, remove() { self.bilder.splice(self.bilder.indexOf(bi), 1); } };
      this.bilder.push(bi); bilderAlle.push(bi); return bi; },
  };
  return b;
}
const de = d => String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + d.getFullYear();
const wt = d => ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][d.getDay()] + '. ' + de(d);
const heute = new Date(); heute.setHours(0, 0, 0, 0);
const plus = n => new Date(heute.getTime() + n * 86400000);
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

const T = ['Titel'], K = ['Kopf'];
const snap = { name: 'Ibertsberger Sebastian', tage: { 3: 40, 10: 52.5 }, zweck: 'Kurskosten Kleinfeld', summe: 92.5, einsatztage: 2, rechnungen: [] };
const trainerdatei = (name) => ({
  'PRAE': blatt([]), 'Stammdaten': blatt([['Feld', 'Wert'], ['Familien- und Vorname', name]]),
  'Übermittlungen': blatt([['Jahr', 'Monat', 'Status', 'Übermittelt am', 'Summe', 'Daten', 'Begründung', 'Bearbeitet von', 'Bearbeitet am', 'Überwiesen am']]),
});
const S = trainerdatei('Ibertsberger Sebastian'), P = trainerdatei('Bammer Philipp');
S['Übermittlungen'].z.push([2026, 11, 'übermittelt', new Date(2026, 11, 2), 92.5, JSON.stringify(snap), '', '', '', '']);
S['Übermittlungen'].z.push([2026, 10, 'freigegeben', new Date(2026, 10, 2), 557.5, JSON.stringify(snap), '', 'x', new Date(), new Date()]);
P['Übermittlungen'].z.push([2026, 11, 'übermittelt', new Date(2026, 11, 3), 0, JSON.stringify(Object.assign({}, snap, { name: 'Bammer Philipp' })), '', '', '', '']);

// Jahreskalender: zeigt den Monat von plus(10); Woche mit Kopfzeile 8, Kästchen 12–14
const jkTag = plus(10);
const jkAnsicht = blatt([['USC Eugendorf · Jahreskalender'], [], [], [], [], ['Turniere · ' + ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'][jkTag.getMonth()] + ' ' + jkTag.getFullYear()],
  [], [], [], [], [], [], [], []], { validierung: true });
jkAnsicht.setze(8, 3, ['Mo.', 'Di.'][0] + ' ' + String(jkTag.getDate()).padStart(2, '0') + '.' + String(jkTag.getMonth() + 1).padStart(2, '0') + '.');
jkAnsicht.setze(12, 3, false); jkAnsicht.setze(13, 3, false); jkAnsicht.setze(14, 3, false);
jkAnsicht.setze(12, 8, 'VS Eugendorf gesperrt'); jkAnsicht.setze(13, 8, 'MS Eugendorf gesperrt'); jkAnsicht.setze(14, 8, 'VS Kraiwiesen gesperrt');

const jkDaten = [['Datum', 'Kader', 'Bezeichnung', 'Halle gesperrt']];
for (let i = -3; i < 40; i++) jkDaten.push([wt(plus(i)), '', '', '']);

const obmann = {
  'App-Benutzer': blatt([T, K,
    [true, 'Ibertsberger Sebastian', 'basti@example.org', 'Obmann, Trainer, Spieler', 'DATEI-S', '', '', false, 'Hobby Kraiwiesn', '', '', ''],
    [true, 'Bammer Philipp', 'philipp@example.org', 'Obmann, Trainer', 'DATEI-P', '', '', false, '', '', '', ''],
    [true, 'Huber Sepp', 'sepp@example.org', 'Spieler', '', '', '', false, 'Hobby Kraiwiesn', '', 'alle Mitglieder', ''],
    [true, 'Trainer Toni', 'toni@example.org', 'Trainer', '', '', '', false, '', '', '', '']]),
  'App-Sitzungen': blatt([T, K]),
  'Trainer': blatt([['Status', 'Funktion', 'Rolle', 'Name', 'E-Mail', 'Datei-ID', 'Vereinsvorstand-Rolle', 'Trainer:in'],
    ['Aktiv', '', '', 'Ibertsberger Sebastian', '', 'DATEI-S', '', ''], ['Aktiv', '', '', 'Bammer Philipp', '', 'DATEI-P', '', ''],
    ['Aktiv', '', '', 'Kassa Karl', 'karl@example.org', '', 'Kassier', 'Kassa Karl']]),
  'Termine': blatt([T, K,
    ['k1', plus(-9), 'Mo', '19:00', '21:00', 'Hobby Kraiwiesn', 'Hobby Kraiwiesn', 'VS Kraiwiesen', 'VSK', '', '', 'geplant', '', '', 'Regel', '', ''],
    ['k2', plus(-7), 'Mo', '19:00', '21:00', 'Hobby Kraiwiesn', 'Hobby Kraiwiesn', 'VS Kraiwiesen', 'VSK', '', '', 'geplant', '', '', 'Regel', '', ''],
    ['k3', plus(-5), 'Mo', '19:00', '21:00', 'Hobby Kraiwiesn', 'Hobby Kraiwiesn', 'VS Kraiwiesen', 'VSK', '', '', 'entfällt', 'Feiertag', '', 'Regel', '', ''],
    ['k4', plus(-3), 'Mo', '19:00', '21:00', 'Hobby Kraiwiesn', 'Hobby Kraiwiesn', 'VS Kraiwiesen', 'VSK', '', '', 'geplant', '', '', 'Regel', '', ''],
    ['k5', plus(-1), 'Mo', '19:00', '21:00', 'Hobby Kraiwiesn', 'Hobby Kraiwiesn', 'VS Kraiwiesen', 'VSK', '', '', 'geplant', '', '', 'Regel', '', ''],
    ['k6', plus(2), 'Mo', '19:00', '21:00', 'Hobby Kraiwiesn', 'Hobby Kraiwiesn', 'VS Kraiwiesen', 'VSK', '', '', 'geplant', '', '', 'Regel', '', ''],
    ['v1', plus(10), 'Mo', '18:00', '20:00', 'Kleinfeld', 'Kleinfeld', 'VS Eugendorf', 'VSE', 'Ibertsberger Sebastian', '', 'geplant', '', '', 'Regel', '', ''],
    ['v2', plus(11), 'Di', '18:00', '20:00', 'Kleinfeld', 'Kleinfeld', 'VS Eugendorf', 'VSE', 'Ibertsberger Sebastian', '', 'geplant', '', '', 'Regel', '', ''],
    ['v3', plus(12), 'Mi', '18:00', '20:00', 'Kleinfeld', 'Kleinfeld', 'VS Eugendorf', 'VSE', 'Ibertsberger Sebastian', '', 'geplant', '', '', 'Regel', '', ''],
    ['m1', plus(11), 'Di', '18:00', '20:00', 'U18', 'U18', 'MS Eugendorf', 'MSE', 'Bammer Philipp', '', 'geplant', '', '', 'Regel', '', '']]),
  'Trainings': blatt([[], [], ['Tag', 'Training', 'Beginn', 'Haupttrainer:in']]),
  'Sperren': blatt([T, K]), 'Ferien': blatt([T, K]),
  'JK-Daten': blatt(jkDaten), 'Jahreskalender': jkAnsicht,
  'Listen': blatt([['Kader'], ['Kleinfeld'], ['U18'], ['Hobby Kraiwiesn'], ['1LL Mixed']]),
  'Finanzen': blatt([['USC'], [], [], [], [], ['Trainer:in', '', '', '', 'Beitrag', '', 'Art', '', '', '', '', 'Kader'],
    ['', '', '', '', 'Semester Kleinfeld', 140, 'Semester', '', '', '', '', 'Kleinfeld, U12'],
    ['', '', '', '', 'Semesterbeitrag Großfeld', 160, 'Semester', '', '', '', '', 'U18'],
    ['', '', '', '', 'Saisonkarte Mixed', 180, 'Saison', '', '', '', '', '1LL Mixed, Hobby Mixed'],
    ['', '', '', '', 'Saisonkarte Senior Hobby', 120, 'Saison', '', '', '', '', 'Hobby Kraiwiesn'],
    ['', '', '', '', 'Ligagebühr Mixed (LL)', 20, 'Zusatz', '', '', '', '', '1LL Mixed']]),
  'Eingang': blatt([['Trainer:in', 'Jahr', 'Monat', 'Status', 'Datum', 'Summe', 'Begründung', 'Bearbeitet von', 'Bearbeitet am', 'Datei-ID'],
    ['Ibertsberger Sebastian', 2026, 11, 'übermittelt', '', 92.5, '', '', '', 'DATEI-S']]),
  'Memberlist Saison 26/27': blatt([['USC EUGENDORF'], [''], [''],
    ['Status', 'Klubraum', 'Vorname', 'Nachname', 'Jahrgang', 'Geburts datum', 'Kader', 'Mobilnummer', 'E-Mail', 'Ort', 'PLZ', 'Straße / Hausnummer', 'Sonder regelung', '1. · Sep–Feb', '2. · Mär–Aug', 'Camp angemeldet', 'Camp Anzahlung bezahlt', 'Camp Rest bezahlt', 'Mitglieds-ID', 'Anmeldung PDF'],
    ['Aktiv', true, 'Anna', 'Berger', 2014, '01.02.2014', 'Kleinfeld', '0660 1', 'anna@example.org', 'Eugendorf', '5301', 'Weg 1', '', true, false, false, false, false, 'M0001', ''],
    ['Aktiv', true, 'Uwe', 'Ulm', 2008, '03.04.2008', 'U18', '0660 3', 'uwe@example.org', 'Salzburg', '5020', 'Weg 3', '', true, false, false, false, false, 'M0007', ''],
    ['Aktiv', true, 'Ida', 'Iller', 2014, '', 'Kleinfeld', '', 'ida@example.org', '', '', '', '', false, false, false, false, false, 'M0002', '']]),
  'App-Einsätze': blatt([T, K]), 'App-Zusagen': blatt([T, K]),
};
const dateien = { 'DATEI-S': S, 'DATEI-P': P };
const cache = new Map(), entwuerfe = [], mails = [], drive = {}, props = {};
let dateiNr = 0;
const neueDatei = (blob, ordner) => { const id = 'F' + (++dateiNr); const f = { id, blob, ordner, trashed: false, getId: () => id, getUrl: () => 'https://drive/' + id,
  getName: () => blob.name, setTrashed(t) { f.trashed = t; }, isTrashed: () => f.trashed, setSharing() {}, getBlob: () => blob }; drive[id] = f; return f; };
const ordner = (name, eltern) => { const o = { name, pfad: (eltern ? eltern.pfad + '/' : '') + name, kinder: {},
  getFoldersByName(n) { const k = o.kinder[n]; return { hasNext: () => !!k && !this.g, next() { this.g = 1; return k; } }; },
  createFolder(n) { return (o.kinder[n] = ordner(n, o)); },
  createFile(blob) { return neueDatei(blob, o.pfad); }, getFiles() { const l = Object.values(drive).filter(f => f.ordner === o.pfad && !f.trashed); let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; },
  getFilesByName(n) { const l = Object.values(drive).filter(f => f.ordner === o.pfad && f.getName() === n && !f.trashed); let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; } }; return o; };
const wurzel = ordner('');
const blobVon = (bytes, typ, name) => ({ bytes, typ, name, getContentType() { return this.typ; }, getBytes() { return this.bytes; }, getName() { return this.name; }, setName(n) { this.name = n; return this; } });
const ctx = {
  console, JSON, Date, Math, String, Number, parseInt, isNaN, Object, Array, RegExp, Logger: { log() {} },
  CacheService: { getScriptCache: () => ({ get: k => cache.get(k) ?? null, put: (k, v) => cache.set(k, v), remove: k => cache.delete(k), removeAll: ks => ks.forEach(k => cache.delete(k)) }) },
  SpreadsheetApp: { flush() {}, BorderStyle: { SOLID_THICK: 1 }, newDataValidation: () => { const v = { requireValueInList: () => v, setAllowInvalid: () => v, build: () => v }; return v; },
    newRichTextValue: () => { const v = { setText(t) { v.text = t; return v; }, setLinkUrl(l) { v.link = l; return v; }, build: () => v }; return v; },
    openById: id => { const d = dateien[id] || (id === '19Y8WkWG_3q2gkTK2r_5xdyY40YGnw3jGu3Sb8MopUdc' ? obmann : null); if (!d) throw new Error('nicht da');
      return { getId: () => id, getSheetByName: n => d[n] || null, getSheets: () => Object.keys(d).map(n => Object.assign(d[n], { name: n })),
        insertSheet(n) { d[n] = blatt([]); d[n].name = n; Object.assign(d[n], { setFrozenRows() {}, setHiddenGridlines() {}, setTabColor() {}, setColumnWidth() {}, setRowHeight() {}, deleteColumns() {}, getMaxColumns: () => 15 }); return d[n]; },
        getRangeByName: n => n === 'MB_Einst' ? { getDisplayValues: () => [['Kontoinhaber', 'USC Eugendorf Volleyball'], ['IBAN', 'AT00 1111']] } : null }; } },
  Utilities: { DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 },
    computeDigest: (a, t) => [...crypto.createHash('sha256').update(t, 'utf8').digest()].map(b => b > 127 ? b - 256 : b),
    getUuid: () => crypto.randomUUID(),
    base64Encode: b => Buffer.from(b.map ? b.map(x => x & 255) : b).toString('base64'),
    base64Decode: s => [...Buffer.from(s, 'base64')].map(b => b > 127 ? b - 256 : b),
    newBlob: (bytes, typ, name) => blobVon(bytes, typ, name),
    formatDate: (d, tz, f) => f === 'HH:mm' ? '12:00' : f === 'dd.MM.' ? de(d).slice(0, 6) : /dd\.MM\.yyyy/.test(f) ? de(d) : new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d) },
  GmailApp: { createDraft: (an, betreff, text, opt) => entwuerfe.push({ an, betreff, text }) },
  MailApp: { sendEmail: m => mails.push(m) },
  DriveApp: { getRootFolder: () => wurzel, getFileById: id => { if (!drive[id]) throw new Error('weg'); return drive[id]; },
    getFilesByName: n => { const l = Object.values(drive).filter(f => f.getName() === n); let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; },
    Access: { PRIVATE: 1 }, Permission: { NONE: 1 } },
  UrlFetchApp: { fetch: (url) => ({ getResponseCode: () => 200, getBlob: () => blobVon([37, 80, 68, 70], 'application/pdf', 'export.pdf'), url }) },
  ScriptApp: { getOAuthToken: () => 'tok', getService: () => ({ getUrl: () => 'https://script.example/exec' }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
  HtmlService: { createHtmlOutput: h => ({ h, setTitle() { return this; }, addMetaTag() { return this; } }) },
  Session: { getEffectiveUser: () => ({ getEmail: () => 'verein@example.org' }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ t, setMimeType() { return this; } }) },
};
// ── Zusatz-Fixtures 0.9.4 ──
obmann['App-Benutzer'].z.push([true, 'Kassa Karl', 'karl@example.org', 'Kassier', '', '', '', false, '', '', '', '']);
obmann['App-Benutzer'].z.push([true, 'Rechte Rita', 'rita@example.org', 'Vorstand, Trainer, Spieler', '', '', '', false, '', '', '', '']);
obmann['Eingang'].z.push(['Ibertsberger Sebastian', 2026, 9, 'überwiesen', '', 400, '', '', '', 'DATEI-S']);
obmann['Eingang'].z.push(['Ibertsberger Sebastian', 2026, 10, 'freigegeben', '', 557.5, '', '', '', 'DATEI-S']);
obmann['Eingang'].z.push(['Bammer Philipp', 2026, 10, 'freigegeben', '', 300, '', '', '', 'DATEI-P']);
S['Übermittlungen'].z[2][9] = '';
P['Übermittlungen'].z.push([2026, 10, 'freigegeben', new Date(2026, 10, 3), 300, '{kaputt', '', 'philipp@example.org', new Date(), '']);
S['Stammdaten'].z.push(['IBAN', 'AT61 1904 3002 3457 3201'], ['BIC', 'bkauatww']);
S['Rechnungen'] = blatt([['Datum', 'Betrag', 'Text', 'Beleg'], [plus(-20), 35.9, 'Bälle', '=HYPERLINK("https://drive.google.com/file/d/BELEG_SEBASTIAN_0001/view";"b.pdf")'],
  [plus(-500), 10, 'alt', '']]);
obmann['Obmann-Gesamtübersicht'] = blatt([['2026/27'], ['', '', 'Stand: 05.12.2026 18:24'], [], ['Budget'],
  ['Nr', 'Monat', 'Gesamtstunden', 'Trainerkosten (lt. Kalender)', 'Sponsoren'], [1, 'September 2026', '162:30', '1.661,25 €', '0,00 €'],
  ['', 'Summe Saison', '1943:00', '19.743,75 €', '0,00 €'], [],
  ['', 'Gruppe', 'SOLL Einnahmen', 'SOLL Ausgaben', 'Saldo SOLL', 'IST Einnahmen', 'IST Ausgaben', 'Saldo IST', 'Abweichung IST – SOLL'],
  ['', 'Trainergehalt', '0,00 €', '19.743,75 €', '-19.743,75 €', '0,00 €', '557,50 €', '-557,50 €', '19.186,25 €'],
  ['', 'Sponsoren', '0,00 €', '0,00 €', '0,00 €', '0,00 €', '0,00 €', '0,00 €', '0,00 €'],
  ['', 'Summe Verein', '41.560,00 €', '19.743,75 €', '21.816,25 €', '21.350,00 €', '557,50 €', '20.792,50 €', '-1.023,75 €']]);
const FIN = obmann['Finanzen'];
while (FIN.z.length < 19) FIN.z.push([]);
FIN.z.push(['Sponsoren'], ['Dauerhafte und einmalige Sponsoren.'], ['Datum', 'Sponsor / Firma', 'Art', 'Einnahmen €', 'Ausgaben €', 'Status', 'Notiz'],
  [new Date(2026, 9, 5), 'Bäcker', 'einmalig', 500, '', 'bezahlt', ''], ['', '', '', '', '', '', '']);
FIN.z.push([], ['Trainingscamp 2027'], ['', 'Anzahlung pro Teilnehmer:in', '100 €'], ['', 'Restzahlung pro Teilnehmer:in', '250 €']);
const ML = obmann['Memberlist Saison 26/27'];
ML.z[4][15] = true;   // Anna Camp angemeldet
const sheetsReq = [], FIN_ENDE = { n: 24 };
FIN.insertRowBefore = function (z) { this.z.splice(z - 1, 0, []); FIN_ENDE.n++; };
ctx.Sheets = { Spreadsheets: {
  get: () => ({ sheets: [{ properties: { sheetId: 5, title: 'Finanzen' }, tables: [
    { tableId: 't1', name: 'Sponsoren_Buchungen', range: { startRowIndex: 21, get endRowIndex() { return FIN_ENDE.n; }, startColumnIndex: 0 },
      columnProperties: ['Datum', 'Sponsor / Firma', 'Art', 'Einnahmen €', 'Ausgaben €', 'Status', 'Notiz'].map((n, i) => ({ columnIndex: i, columnName: n })) },
    { tableId: 't0', name: 'Trainergehalt_x', range: { startRowIndex: 2, endRowIndex: 4, startColumnIndex: 0 },
      columnProperties: ['Datum', 'Text', 'Einnahmen €', 'Ausgaben €'].map((n, i) => ({ columnIndex: i, columnName: n })) }] }] }),
  batchUpdate: (req) => { sheetsReq.push(req); FIN.z.push(['', '', '', '', '', '', '']); return {}; } } };
ctx.DriveApp.getFoldersByName = n => wurzel.getFoldersByName(n); ctx.DriveApp.createFolder = n => wurzel.createFolder(n);
const zips = [];
ctx.Utilities.zip = (blobs, name) => { zips.push(blobs.map(b => b.getName())); return blobVon([80, 75, 3, 4], 'application/zip', name); };
drive['BELEG_SEBASTIAN_0001'] = { getBlob: () => blobVon([1, 2], 'application/pdf', 'b.pdf'), getId: () => 'BELEG_SEBASTIAN_0001' };
vm.createContext(ctx); vm.runInContext(src, ctx);
// Push mitschreiben
const pushes = [];
ctx.pushKonto_ = () => ({}); ctx.pushAnPersonen_ = (e, n) => pushes.push({ an: e.slice().sort(), titel: n.titel, text: n.text });
const call = a => JSON.parse(JSON.stringify(ctx.appVerarbeiten_(a)));
const sitzung = (email) => { const t = 'tok-' + email; obmann['App-Sitzungen'].appendRow([ctx.appHash_(t), email, new Date(), plus(10), new Date(), '']); return t; };
const basti = sitzung('basti@example.org'), philipp = sitzung('philipp@example.org'), sepp = sitzung('sepp@example.org'), toni = sitzung('toni@example.org'), karl = sitzung('karl@example.org'), rita = sitzung('rita@example.org');
const B = obmann['App-Benutzer'], EIN = () => obmann['App-Einladungen'];

const eingang = (n, m) => obmann['Eingang'].z.find(z => z[0] === n && z[2] === m);
// ── Finanzen-Tab wie im echten Sheet: Monatstabelle, Buchungstabelle, berechnete Spalten, Camp ohne Tabelle ──
FIN.z.length = FIN.z.findIndex(z => z[0] === 'Sponsoren');   // Trainersätze und Beitragstabelle bleiben
const MON12 = ['Sep 26', 'Okt 26', 'Nov 26', 'Dez 26', 'Jän 27', 'Feb 27', 'Mär 27', 'Apr 27', 'Mai 27', 'Jun 27', 'Jul 27', 'Aug 27'];
const TAB = [];
const fzeile = (n) => FIN.z.length + (n || 0);
const block = (name, text, spalten, leer, soll) => {
  FIN.z.push([name], [text], ['', 'SOLL / IST je Monat'], ['Position'].concat(MON12, 'Summe'), ['SOLL Einnahmen'].concat(soll || []), ['SOLL Ausgaben'], ['IST Einnahmen', 0, 500], ['IST Ausgaben'], ['Saldo SOLL'], ['Saldo IST'], ['Abweichung IST – SOLL']);
  if (!spalten) return;
  FIN.z.push(['', 'Buchungen (IST)'], spalten);
  const t = { kopf: fzeile(), ende: fzeile(leer.length), spalten }; TAB.push(t);
  leer.forEach(z => FIN.z.push(z.slice())); FIN.z.push(['Summe'], []);
};
block('Trainergehalt', '', null);
FIN.z.splice(FIN.z.findIndex(z => z[0] === 'Trainergehalt') + 1, 1);   // Trainergehalt hat keine Beschreibung
FIN.z.push([]);
block('Sponsoren', 'Dauerhafte und einmalige Sponsoren.', ['Datum', 'Sponsor / Firma', 'Art', 'Einnahmen €', 'Ausgaben €', 'Status', 'Notiz'], [[new Date(2026, 9, 5), 'Bäcker', 'einmalig', 500, '', 'bezahlt', 'Brot · Beleg'], ['', '', '', '', '', '', '']], [100, 0, 50]);
block('Förderungen', 'Gemeinde, Land.', ['Datum Auszahlung', 'Fördergeber', 'Zweck', 'beantragt am', 'beantragt €', 'Einnahmen €', 'Ausgaben €', 'Notiz'], [['', 'Land', 'Jugend', new Date(2026, 8, 1), 800, '', '', ''], ['', '', '', '', '', '', '', '']]);
const FO = '=IF(COUNTA(D1:F1)=0,"",SUM(D1:F1))';
block('Turniere & Fahrten', 'Startgelder.', ['Datum', 'Turnier / Ziel', 'Mannschaft', 'Startgeld €', 'Fahrt €', 'Übernachtung €', 'Einnahmen €', 'Ausgaben €', 'Notiz'], [['', '', '', '', '', '', '', FO, ''], ['', '', '', '', '', '', '', FO, '']]);
FIN.z.push(['Trainingscamp 2027'], ['Beträge nur hier eintragen.'], ['', 'Ort', 'Lignano', '', '', 'Teilnehmer:innen', 12], ['', '', '', '', '', 'Ausgaben Camp', '=SUM(C1:C99)'], [], ['', 'Ausgaben Camp'], ['Datum', 'Posten', 'Ausgaben €', 'Notiz']);
const CAMPKOPF = fzeile();
FIN.zelle(CAMPKOPF - 3, 7); FIN.setze(CAMPKOPF - 3, 7, '=SUM(C' + (CAMPKOPF + 1) + ':C' + (CAMPKOPF + 2) + ')');
// berechnete Zellen: Wert statt Formeltext, Formeln getrennt
const altRange = FIN.getRange.bind(FIN);
FIN.getRange = function (r, c, nr, nc) {
  const g = altRange(r, c, nr, nc), werte = g.getValues.bind(g);
  g.getFormulas = () => werte().map(x => x.map(v => typeof v === 'string' && v[0] === '=' ? v : ''));
  g.getValues = () => werte().map((x, i) => x.map(v => (typeof v === 'string' && v[0] === '=') ? (/COUNTA/.test(v) ? ([4, 5, 6].map(k => FIN.zelle(r + i, k)).some(y => y !== '') ? [4, 5, 6].reduce((s, k) => s + (Number(FIN.zelle(r + i, k)) || 0), 0) : '') : 0) : v));
  const setze = g.setValue.bind(g);
  g.setValue = (v) => { if (FIN.verboten && FIN.verboten(r, c, v)) throw new Error('Datenüberprüfung'); return setze(v); };
  g.copyTo = (ziel) => { ziel.setValue(FIN.zelle(r, c)); };
  g.getRichTextValues = () => werte().map(x => x.map(v => ({ getRuns: () => [{ getLinkUrl: () => (/Beleg$/.test(v) ? 'https://drive.google.com/file/d/X/view' : null) }] })));
  g.getDataValidations = () => werte().map((x, i) => x.map((v, j) => (r + i === TAB[0].kopf + 1 && c + j === 3 ? { getCriteriaType: () => 'VALUE_IN_LIST', getCriteriaValues: () => [['dauerhaft', 'einmalig'], true] } : null)));
  return g;
};
FIN.insertRowBefore = function (z) { this.z.splice(z - 1, 0, []); TAB.forEach(t => { if (z > t.kopf && z <= t.ende) t.ende++; else if (z <= t.kopf) { t.kopf++; t.ende++; } }); };
obmann['Obmann-Gesamtübersicht'] = blatt([['2026/27'], [], ['Gruppe', '', 'SOLL Einnahmen', 'SOLL Ausgaben', 'Saldo SOLL', 'IST Einnahmen', 'IST Ausgaben', 'Saldo IST', 'Abweichung IST – SOLL']]
  .concat(['Trainergehalt', 'Sponsoren', 'Förderungen', 'Turniere & Fahrten', 'Summe Verein'].map(n => [n, '', '0,00 €', '0,00 €', '0,00 €', '0,00 €', '0,00 €', '0,00 €', '0,00 €'])));
ctx.Sheets.Spreadsheets.get = () => ({ sheets: [{ properties: { sheetId: 5, title: 'Finanzen' }, tables: TAB.map((t, i) => ({ tableId: 't' + i, name: 'Buchungen_' + i,
  range: { startRowIndex: t.kopf - 1, endRowIndex: t.ende, startColumnIndex: 0 }, columnProperties: t.spalten.map((n, j) => ({ columnIndex: j, columnName: n })) })) }] });
let ok = 0;
const pruef = (c, m) => { assert.ok(c, m); ok++; };
const fin = (token) => call({ aktion: 'finanzen', token: token || basti, ansicht: 'obmann' });
const G = (r, n) => r.gruppen.find(x => x.gruppe === n);

// Rechte
pruef(fin(toni).fehler === 'ROLLE' && fin(sepp).fehler === 'ROLLE', 'Trainer:in und Mitglied sehen keine Finanzen');
let r = fin(rita); pruef(r.ok && !r.kannBeantragen && !r.kannDirekt, 'Vorstand nur ansehen');
pruef(call({ aktion: 'kassaCamp', token: rita, ansicht: 'obmann' }).kannSetzen === false, 'Vorstand hakt Camp nicht ab');
pruef(call({ aktion: 'antragStellen', token: rita, ansicht: 'obmann', gruppe: 'Sponsoren' }).fehler === 'ROLLE', 'Vorstand stellt keine Anträge');

// Lesen: Sheet → App
r = fin(); pruef(r.ok && r.kannBeantragen && !r.kannDirekt, 'Obmann beantragt: ' + JSON.stringify(r).slice(0, 200));
pruef(r.gruppen.map(x => x.gruppe).join() === 'Trainergehalt,Sponsoren,Förderungen,Turniere & Fahrten,Trainingscamp 2027', r.gruppen.map(x => x.gruppe).join());
let s = G(r, 'Sponsoren');
pruef(s.text === 'Dauerhafte und einmalige Sponsoren.' && s.monate.length === 12 && s.monate[0].sollEin === 100 && s.summe.sollEin === 150 && s.summe.istEin === 500, JSON.stringify(s.summe));
pruef(s.buchungen.length === 1 && s.buchungen[0].datum === '2026-10-05' && s.buchungen[0].ein === 500 && s.buchungen[0].notiz === 'Brot' && /^https/.test(s.buchungen[0].beleg), JSON.stringify(s.buchungen));
pruef(s.buchungen[0].extras.map(x => x.name + '=' + x.wert).join() === 'Art=einmalig,Status=bezahlt', JSON.stringify(s.buchungen[0].extras));
pruef(G(r, 'Förderungen').eintragen && G(r, 'Förderungen').buchungen[0].bez === 'Land' && G(r, 'Förderungen').buchungen[0].datum === '', '„Datum Auszahlung“ wird erkannt');
pruef(G(r, 'Turniere & Fahrten').buchungen.length === 0, 'leere berechnete Zeilen zählen nicht');
pruef(!G(r, 'Trainergehalt').eintragen && r.prae.some(x => x.status === 'überwiesen') && r.prae.some(x => x.status === 'freigegeben'), 'PRAE-Posten');
const camp = G(r, 'Trainingscamp 2027'); pruef(camp.camp && camp.eintragen && camp.stand[0].wert === 12, JSON.stringify(camp));

// Felder und Auswahllisten
r = call({ aktion: 'kassaGruppen', token: basti });
const feld = (g, n) => r.gruppen.find(x => x.gruppe === g).felder.find(f => f.name === n);
pruef(feld('Sponsoren', 'Art').typ === 'wahl' && feld('Sponsoren', 'Art').optionen.join() === 'dauerhaft,einmalig', JSON.stringify(feld('Sponsoren', 'Art')));
pruef(r.gruppen.find(x => x.gruppe === 'Turniere & Fahrten').ausTeile && feld('Turniere & Fahrten', 'Fahrt €').teil && !feld('Förderungen', 'beantragt €').teil, 'Teilbeträge');
pruef(feld('Förderungen', 'beantragt am').typ === 'datum', 'Datumsfeld');

// App → Sheet: Admin direkt
BEN_ADMIN: { const z = obmann['App-Benutzer'].z.find(x => x[2] === 'basti@example.org'); z[3] += ', Admin'; cache.clear(); }
const buche = (d) => call(Object.assign({ aktion: 'kassaBuchung', token: basti, ansicht: 'obmann', datum: '2026-12-01' }, d));
pruef(fin().kannDirekt, 'Admin bucht direkt');
r = buche({ gruppe: 'Turniere & Fahrten', art: 'ausgabe', bezeichnung: 'Linz', betrag: '' });
pruef(r.fehler === 'EINGABE' && /Startgeld, Fahrt, Übernachtung/.test(r.text), r.text);
r = buche({ gruppe: 'Turniere & Fahrten', art: 'ausgabe', bezeichnung: 'Linz', betrag: '999', extras: { 'Startgeld €': '40', 'Fahrt €': '120,50', Mannschaft: 'U14' } });
pruef(r.ok && /160,50/.test(r.text), JSON.stringify(r));
let z = TAB[2].kopf + 1;
pruef(FIN.zelle(z, 8) === FO && FIN.zelle(z, 4) === 40 && FIN.zelle(z, 5) === 120.5 && FIN.zelle(z, 3) === 'U14', 'Formel bleibt, Teilbeträge stehen');
s = G(fin(), 'Turniere & Fahrten'); pruef(s.buchungen.length === 1 && s.buchungen[0].aus === 160.5, JSON.stringify(s.buchungen));
r = buche({ gruppe: 'Turniere & Fahrten', art: 'ausgabe', bezeichnung: 'Wien', extras: { 'Fahrt €': '10' } }); pruef(r.ok, 'zweite Zeile');
r = buche({ gruppe: 'Turniere & Fahrten', art: 'ausgabe', bezeichnung: 'Graz', extras: { 'Fahrt €': '20' } });
pruef(r.ok && TAB[2].ende - TAB[2].kopf === 3 && FIN.zelle(TAB[2].kopf + 2, 2) === 'Graz' && FIN.zelle(TAB[2].kopf + 2, 8) === FO, 'volle Tabelle wächst samt Formel: ' + JSON.stringify(r));
pruef(FIN.zelle(TAB[2].ende + 1, 1) === 'Summe', 'Summenzeile bleibt darunter');
r = buche({ gruppe: 'Sponsoren', art: 'einnahme', bezeichnung: '=HYPERLINK("x")', betrag: '50', extras: { Art: 'einmalig', Status: '=1+1', Unbekannt: 'x' } });
z = TAB[0].kopf + 2;
pruef(r.ok && FIN.zelle(z, 2)[0] === "'" && FIN.zelle(z, 6)[0] === "'", 'nie als Formel eingetragen');
pruef(buche({ gruppe: 'Förderungen', art: 'einnahme', bezeichnung: 'Gemeinde', betrag: '300', extras: { 'beantragt am': 'quatsch' } }).fehler === 'EINGABE', 'falsches Datum abgelehnt');
FIN.verboten = (zz, c, v) => c === 3 && v === 'Halle';
r = buche({ gruppe: 'Förderungen', art: 'einnahme', bezeichnung: 'Gemeinde', betrag: '300', notiz: 'Jahr', extras: { Zweck: 'Halle', 'beantragt €': '400' } });
z = TAB[1].kopf + 2; pruef(r.ok && FIN.zelle(z, 6) === 300 && FIN.zelle(z, 5) === 400 && /Zweck: Halle/.test(FIN.zelle(z, 8)), 'gesperrter Wert landet in der Notiz: ' + FIN.zelle(z, 8));
FIN.verboten = null;
['Bus', 'Essen', 'Eis'].forEach(n => pruef(buche({ gruppe: 'Trainingscamp 2027', art: 'ausgabe', bezeichnung: n, betrag: '10' }).ok, 'Camp ' + n));
pruef(buche({ gruppe: 'Trainingscamp 2027', art: 'einnahme', bezeichnung: 'X', betrag: '10' }).fehler === 'EINGABE', 'Camp: keine Einnahmen-Spalte');

// Antrag mit Zusatzfeldern → Kassier bestätigt
r = call({ aktion: 'antragStellen', token: philipp, ansicht: 'obmann', gruppe: 'Turniere & Fahrten', art: 'ausgabe', datum: '2026-12-05', bezeichnung: 'Salzburg', extras: { 'Startgeld €': '30', 'Übernachtung €': '70' } });
pruef(r.ok, JSON.stringify(r));
let l = call({ aktion: 'antraege', token: karl }).liste[0]; pruef(l.betrag === 100 && l.extras['Übernachtung €'] === 70, JSON.stringify(l));
r = call({ aktion: 'antragEntscheiden', token: karl, id: l.id, entscheidung: 'ja' }); pruef(r.ok, JSON.stringify(r));
s = G(fin(), 'Turniere & Fahrten').buchungen.find(x => x.bez === 'Salzburg'); pruef(s && s.aus === 100, 'nach Bestätigung im Sheet und in der App');
// ohne Sheets-Dienst bleibt die Übersicht lesbar
const sp = ctx.Sheets; ctx.Sheets = undefined; r = fin(); pruef(r.ok && /Google Sheets API/.test(r.hinweis) && G(r, 'Sponsoren').monate.length === 12, 'ohne Dienst'); ctx.Sheets = sp;
// Offene Beiträge mit Zeile und Feld zum Abhaken
r = call({ aktion: 'beitraegeOffen', token: philipp }); pruef(r.kannAbhaken && r.liste[0].zeile > 0 && r.liste[0].posten[0].feld === 'sem1', JSON.stringify(r.liste[0]));
const o0 = r.liste.length; pruef(call(Object.assign({ aktion: 'mitgliedBezahlt', token: philipp, feld: 'sem1', wert: true }, r.liste[0])).ok, 'abhaken');
{ const m0 = r.liste[0], k = ctx.appMeinProfil_({ mitgliedsId: m0.id, email: 'x@x.at', name: m0.name, rollen: ['spieler'], kader: [] }).karte; pruef(k && k.zeilen.find(x => x.feld === 'sem1').bezahlt === true, 'steht im Profil des Mitglieds als bezahlt: ' + JSON.stringify(k)); }
cache.clear();
pruef(call({ aktion: 'beitraegeOffen', token: philipp }).liste.length === o0 - 1, 'danach nicht mehr offen');
// ── 0.9.53: Einträge ändern und löschen ──
const ein = (g, bez) => G(fin(), g).buchungen.find(x => x.bez === bez);
let e = ein('Turniere & Fahrten', 'Linz'); const zl = e.zeile;
pruef(e.pruef.length === 16 && e.roh['Fahrt €'] === '120,5' && G(fin(), 'Turniere & Fahrten').form.ausTeile, JSON.stringify(e));
const kp = call({ aktion: 'finanzen', token: karl, ansicht: 'obmann' }); if (kp.ok) pruef(!G(kp, 'Turniere & Fahrten').buchungen.some(x => x.pruef), 'Prüfsumme nur für Admin');
const aend = (tk, d) => call(Object.assign({ aktion: 'kassaBuchungAendern', token: tk, gruppe: 'Turniere & Fahrten', zeile: e.zeile, pruef: e.pruef, datum: '2026-12-02', bezeichnung: 'Linz 2', ein: '', aus: '', notiz: 'neu', extras: { 'Startgeld €': '50', Mannschaft: 'U16' } }, d));
pruef(aend(philipp).fehler === 'ROLLE' && aend(karl).fehler === 'ROLLE', 'nur Admin ändert'); pruef(aend(basti, { pruef: 'x' }).fehler === 'STATUS', 'veraltete Karte'); pruef(aend(basti, { bezeichnung: '' }).fehler === 'EINGABE', 'Bezeichnung Pflicht'); pruef(aend(basti, { zeile: 1 }).fehler === 'STATUS', 'Zeile außerhalb');
r = aend(basti); pruef(r.ok, JSON.stringify(r)); pruef(FIN.zelle(zl, 8) === FO && FIN.zelle(zl, 4) === 50 && FIN.zelle(zl, 5) === '' && FIN.zelle(zl, 3) === 'U16' && FIN.zelle(zl, 2) === 'Linz 2', 'Zeile geändert, Formel bleibt');
pruef(aend(basti).fehler === 'STATUS', 'alte Prüfsumme gilt nicht mehr');
e = ein('Turniere & Fahrten', 'Linz 2'); pruef(e.aus === 50 && e.datum === '2026-12-02' && e.notiz === 'neu', JSON.stringify(e));
const weg = (tk, d) => call(Object.assign({ aktion: 'kassaBuchungLoeschen', token: tk, gruppe: 'Turniere & Fahrten', zeile: e.zeile, pruef: e.pruef }, d));
pruef(weg(philipp).fehler === 'ROLLE' && weg(karl).fehler === 'ROLLE', 'nur Admin löscht'); pruef(weg(basti, { pruef: '' }).fehler === 'STATUS', 'ohne Prüfsumme nicht'); pruef(!!ein('Turniere & Fahrten', 'Linz 2'), 'noch da');
const n0 = G(fin(), 'Turniere & Fahrten').buchungen.length; r = weg(basti); pruef(r.ok, JSON.stringify(r));
pruef(!ein('Turniere & Fahrten', 'Linz 2') && G(fin(), 'Turniere & Fahrten').buchungen.length === n0 - 1 && FIN.zelle(zl, 8) === FO && FIN.zelle(zl, 2) === '', 'gelöscht, Zeile und Formel bleiben');
const pr = obmann['App-Finanzprotokoll']; pruef(pr && pr.zelle(3, 4) === 'geändert' && pr.zelle(4, 4) === 'gelöscht' && /Linz 2/.test(pr.zelle(4, 5)) && pr.zelle(4, 7) === 'Ibertsberger Sebastian', 'Protokoll');
r = buche({ gruppe: 'Turniere & Fahrten', art: 'ausgabe', bezeichnung: 'Neu', extras: { 'Fahrt €': '5' } }); pruef(r.ok && FIN.zelle(zl, 2) === 'Neu', 'freie Zeile wird wieder verwendet');
console.log('backend-q: ' + ok + ' Prüfungen ok');
