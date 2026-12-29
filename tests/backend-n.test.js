// Aufruf: node tests/backend-i.test.js backend/App.gs backend/Verein.gs backend/Kassa.gs
// 0.9.20: Trikots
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
        setWrap() { return rg; }, setVerticalAlignment() { return rg; }, setDataValidation() { return rg; }, setBorder() { return rg; }, copyTo() { return rg; },
      }; return rg;
    },
    deleteRow(r) { this.z.splice(r - 1, 1); },
    insertRowAfter(r) { this.z.splice(r, 0, []); },
    insertColumnsAfter() {}, setColumnWidth() {}, getName() { return this.name; }, getSheetId() { return 77; }, getRowHeight() { return 20; },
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
    ['', '', '', '', 'Semesterbeitrag Großfeld', 160, 'Semester', '', '', '', '', 'U18, U14 LK'],
    ['', '', '', '', 'Saisonkarte Mixed', 180, 'Saison', '', '', '', '', '1LL Mixed, Hobby Mixed'],
    ['', '', '', '', 'Saisonkarte Senior Hobby', 120, 'Saison', '', '', '', '', 'Hobby Kraiwiesn'],
    ['', '', '', '', 'Ligagebühr Mixed (LL)', 20, 'Zusatz', '', '', '', '', '1LL Mixed'],
    ['', '', '', '', 'Trikot', 35, 'Einmalig', '', '', '', '', '']]),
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
const sheetsReq = [];
ctx.Sheets = { Spreadsheets: {
  get: () => ({ sheets: [{ properties: { sheetId: 5, title: 'Finanzen' }, tables: [
    { tableId: 't1', name: 'Sponsoren_Buchungen', range: { startRowIndex: 21, endRowIndex: 24, startColumnIndex: 0 },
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
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
// ───────── 0.9.20 Trikots ─────────
obmann['App-Benutzer'].z.push([true, 'Berger Anna', 'anna@example.org', 'Spieler', '', '', '', false, 'Kleinfeld', 'M0001', '', '']);
obmann['App-Benutzer'].z.push([true, 'Iller Ida', 'ida@example.org', 'Spieler', '', '', '', false, 'Kleinfeld', 'M0002', '', '']);
const anna = sitzung('anna@example.org'), ida = sitzung('ida@example.org');
const PNG = 'data:image/png;base64,' + Buffer.from('bild').toString('base64');
const T2 = (a) => call(Object.assign({ ansicht: 'obmann', token: basti }, a));
let r = call({ aktion: 'trikot', token: basti, ansicht: 'obmann' });
ok(r.ok && r.gruppen.length === 8 && r.gruppen[1].name === 'Kleinfeld' && r.darfVerwalten, 'Start: Gruppen Minivolleys + Kleinfeld, Obmann darf verwalten');
ok(r.gruppen.slice(2).map(g => g.id + ':' + g.name + ':' + g.kader.join('/') + ':' + g.bis).join() === 'G3:Leistungskader:U14 LK/U16 LK/3LLD LK:39,G4:U18:U16 T1/U18 T2:39,G5:2LLD:U18 T1/U20/2LLD:99,G6:3LLD:3LLD:99,G7:1LL Mixed:1LL Mixed:99,G8:2LL Mixed:2LL Mixed:99', '0.9.26: Gruppen nach Trainings ergänzt ' + r.gruppen.map(g => g.name).join());
ok(JSON.parse(props.TRIKOT).ergaenzt === 'erg-0.9.26', '0.9.26: Ergänzung gespeichert (nur einmal)');
// 0.9.28: nur Kader-Spalte, ausgeblendete Kader fehlen (direkt im Sheet geändert → 0.9.62: „Daten neu laden“)
const neuLesen = () => call({ aktion: 'neuLesen', token: basti });
obmann['Termine'].z.push(['a1', plus(13), 'Do', '17:00', '18:00', 'Anfängertraining', 'Anfänger', 'VS Eugendorf', 'VSE', '', '', 'geplant', '', '', 'Regel', '', '']);
obmann['Termine'].z.push(['x1', plus(13), 'Do', '20:00', '22:00', 'Mixedliga', '1LL Mixed, Hobby Mixed', 'MS Eugendorf', 'MSE', '', '', 'geplant', '', '', 'Regel', '', '']);
obmann['Termine'].z.push(['x2', plus(14), 'Fr', '20:00', '22:00', 'Leistungskader', '', 'MS Eugendorf', 'MSE', '', '', 'geplant', '', '', 'Regel', '', '']);
neuLesen();
r = call({ aktion: 'trikot', token: basti, ansicht: 'obmann' });
ok(r.kaderAlle.indexOf('Anfänger') >= 0 && r.kaderAlle.indexOf('Hobby Mixed') >= 0 && r.kaderAlle.indexOf('Anfängertraining') < 0 && r.kaderAlle.indexOf('Mixedliga') < 0, '0.9.28: nur Kader, keine Trainingsnamen: ' + r.kaderAlle.join());
ok(r.kaderAlle.indexOf('Leistungskader') >= 0, '0.9.28: Trainingsname nur, wenn kein Kader eingetragen');
ok(r.kaderAusgeblendet.join() === 'U12', '0.9.28: vorbelegte Ausblendung, 0.9.117: Mixed hat jetzt eine Trikot-Gruppe');
r = call({ aktion: 'trikotAusblenden', token: rita, ansicht: 'obmann', kader: 'Anfänger' });
ok(!r.ok, '0.9.28: Vorstand darf nicht ausblenden');
r = T2({ aktion: 'trikotAusblenden', kader: 'Anfänger' });
r = call({ aktion: 'trikot', token: basti, ansicht: 'obmann' });
ok(r.kaderAlle.indexOf('Anfänger') < 0 && r.kaderAusgeblendet.indexOf('Anfänger') >= 0, '0.9.28: Obmann blendet aus');
r = T2({ aktion: 'trikotAusblenden', kader: '1LL Mixed', aus: false });
r = call({ aktion: 'trikot', token: basti, ansicht: 'obmann' });
ok(r.kaderAlle.indexOf('1LL Mixed') >= 0 && r.kaderAusgeblendet.indexOf('1LL Mixed') < 0, '0.9.28: wieder einblenden');
r = T2({ aktion: 'trikotGruppe', id: 'G2', name: 'Kleinfeld', kader: ['Kleinfeld', 'U13'], von: 1, bis: 39, ersatzVon: 40, ersatzBis: 59, groessen: '128, 140, 152', design: ['toni@example.org', 'fremd@x.at'] });
ok(r.ok, 'Gruppe Kleinfeld geändert: ' + r.text);
r = T2({ aktion: 'trikotGruppe', name: 'Test U18', kader: ['U13'], von: 1, bis: 99 });
ok(!r.ok && /anderen Trikot-Gruppe/.test(r.text), 'Kader doppelt in zwei Gruppen abgelehnt');
r = T2({ aktion: 'trikotGruppe', name: 'Test U18', kader: ['U18'], von: 1, bis: 39, ersatzVon: 30, ersatzBis: 59 });
ok(!r.ok && /außerhalb/.test(r.text), 'Ersatzbereich überlappend abgelehnt');
r = T2({ aktion: 'trikotGruppe', name: 'Test U18', kader: ['U18'], von: 1, bis: 99 });
ok(r.ok && r.id === 'G9', '2LLD-artige Gruppe 1–99 ohne Ersatz');
let e = JSON.parse(props.TRIKOT);
ok(e.gruppen[1].design.join() === 'toni@example.org' && e.gruppen[1].groessen.join() === '128,140,152', 'Design-Freischaltung nur für bekannte Benutzer, Größen gespeichert');
// Sponsoren
r = T2({ aktion: 'trikotSponsor', name: 'Bäcker Huber', bild: PNG });
ok(r.ok && JSON.parse(props.TRIKOT).sponsoren[0].pflicht === true, 'Sponsor hochgeladen, standardmäßig Pflicht');
r = call({ aktion: 'trikotSponsor', token: toni, ansicht: 'trainer', name: 'X', bild: PNG });
ok(!r.ok && r.fehler === 'ROLLE', 'Trainer:in darf keine Sponsoren anlegen');
// Varianten
r = T2({ aktion: 'trikotVariante', gruppe: 'G2', name: 'Heim schwarz', bild: PNG });
ok(r.ok && /freigegeben/.test(r.text), 'Obmann-Variante sofort frei');
r = T2({ aktion: 'trikotVariante', gruppe: 'G2', name: 'Kaputt', bild: 'data:text/plain;base64,AAA' });
ok(!r.ok, 'kein Bild → abgelehnt');
r = call({ aktion: 'trikotVariante', token: philipp, ansicht: 'trainer', gruppe: 'G2', name: 'P', bild: PNG, sponsorenOk: true });
ok(!r.ok && r.fehler === 'ROLLE', 'nicht freigeschaltete Trainer:in darf kein Design hochladen');
r = call({ aktion: 'trikotVariante', token: toni, ansicht: 'trainer', gruppe: 'G2', name: 'Toni Gold', bild: PNG });
ok(!r.ok && /Pflicht-Sponsoren/.test(r.text), 'Antrag ohne Sponsoren-Bestätigung abgelehnt');
pushes.length = 0;
r = call({ aktion: 'trikotVariante', token: toni, ansicht: 'trainer', gruppe: 'G2', name: 'Toni Gold', bild: PNG, sponsorenOk: true });
ok(r.ok && /Antrag/.test(r.text) && pushes.some(p => /Trikot-Antrag/.test(p.titel)), 'freigeschaltete Trainer:in → Antrag + Push an Obmann');
const antragId = r.id;
r = call({ aktion: 'trikot', token: anna, ansicht: 'spieler' });
ok(r.ok && r.karten.length === 1 && r.karten[0].gruppen[0].varianten.length === 1, 'Mitglied sieht nur freigegebene Varianten');
r = T2({ aktion: 'trikotEntscheiden', id: antragId, entscheidung: 'ab' });
ok(!r.ok && /Grund/.test(r.text), 'Ablehnen ohne Grund nicht möglich');
r = T2({ aktion: 'trikotEntscheiden', id: antragId, entscheidung: 'frei' });
ok(r.ok && JSON.parse(props.TRIKOT).varianten.filter(v => v.status === 'frei').length === 2, 'Antrag freigegeben');
r = call({ aktion: 'trikotBild', token: anna, id: JSON.parse(props.TRIKOT).varianten[0].bild });
ok(r.ok && /^data:image\/png;base64,/.test(r.bild), 'Bild über die API lesbar');
r = call({ aktion: 'trikotBild', token: anna, id: 'BELEG_SEBASTIAN_0001' });
ok(!r.ok, 'fremde Drive-Datei nicht über trikotBild lesbar');
// Wahl Mitglied
const v1 = JSON.parse(props.TRIKOT).varianten[0].id;
r = call({ aktion: 'trikotWahl', token: anna, id: 'M0001', gruppe: 'G2', nummer: 7, stimme: v1 });
ok(!r.ok && /Größe/.test(r.text), 'Größe ist Pflicht, wenn vorgegeben');
r = call({ aktion: 'trikotWahl', token: anna, id: 'M0001', gruppe: 'G2', nummer: 7, stimme: v1, groesse: '140' });
ok(r.ok && /Nummer 7/.test(r.text), 'Anna wählt Nummer 7, Größe, Stimme');
r = call({ aktion: 'trikotWahl', token: ida, id: 'M0002', gruppe: 'G2', nummer: 7, groesse: '128' });
ok(!r.ok && /schon vergeben/.test(r.text), 'Nummer je Gruppe nur einmal');
r = call({ aktion: 'trikotWahl', token: ida, id: 'M0002', gruppe: 'G2', nummer: 45, groesse: '128' });
ok(!r.ok && /Ersatz/.test(r.text), 'Ersatznummer kann Mitglied nicht selbst wählen');
r = call({ aktion: 'trikotWahl', token: ida, id: 'M0001', gruppe: 'G2', nummer: 8, groesse: '128' });
ok(!r.ok && /gehört nicht/.test(r.text), 'fremde Karte abgelehnt');
r = call({ aktion: 'trikot', token: ida, ansicht: 'spieler' });
ok(r.karten[0].gruppen[0].belegt.join() === '7' && r.karten[0].gruppen[0].stimmen[v1] === 1, 'Ida sieht 7 belegt und den Stimmenstand');
// Obmann/Trainer vergeben Ersatz
r = call({ aktion: 'trikotNummer', token: philipp, ansicht: 'trainer', gruppe: 'G2', id: 'M0002', nummer: 45 });
ok(!r.ok && r.fehler === 'ROLLE', 'Trainer:in nur für eigene Kader');
r = call({ aktion: 'trikotNummer', token: basti, ansicht: 'trainer', gruppe: 'G2', id: 'M0002', nummer: 45 });
ok(r.ok && /Ersatz/.test(r.text), 'Haupttrainer:in vergibt Ersatznummer 45');
r = call({ aktion: 'trikotWahl', token: ida, id: 'M0002', gruppe: 'G2', nummer: 9, groesse: '128' });
ok(!r.ok && /Ersatz-Nummer ändert nur/.test(r.text), 'Mitglied kann Ersatznummer nicht selbst ändern');
r = call({ aktion: 'trikotWahl', token: ida, id: 'M0002', gruppe: 'G2', nummer: 45, groesse: '128', stimme: v1 });
ok(r.ok, 'Mitglied mit Ersatznummer kann Größe/Stimme speichern');
r = T2({ aktion: 'trikotNummer', gruppe: 'G9', id: 'M0007', nummer: 77 });
ok(r.ok && /77/.test(r.text), 'U18-Gruppe 1–99: Nummer 77');
r = call({ aktion: 'trikot', token: basti, ansicht: 'obmann' });
const kf = r.gruppen.find(g => g.id === 'G2');
ok(kf.mitglieder.map(m => m.id + ':' + m.nummer + (m.ersatz ? 'E' : '')).join() === 'M0001:7,M0002:45E' && kf.stimmen[v1] === 2, 'Obmann sieht Nummern + Stimmen: ' + kf.mitglieder.map(m => m.id + ':' + m.nummer).join());
ok(obmann['App-Trikots'] && obmann['App-Trikots'].getLastRow() === 5, 'Tab App-Trikots mit 3 Zeilen');
r = call({ aktion: 'trikot', token: rita, ansicht: 'obmann' });
ok(r.ok && !r.darfVerwalten && !r.darfNummern, 'Vorstand liest nur');
r = call({ aktion: 'trikotGruppe', token: rita, ansicht: 'obmann', name: 'X', kader: ['Y'] });
ok(!r.ok, 'Vorstand darf keine Gruppe anlegen');
// Varianten-Grenze 4
['A', 'B'].forEach(n => T2({ aktion: 'trikotVariante', gruppe: 'G2', name: n, bild: PNG }));
r = T2({ aktion: 'trikotVariante', gruppe: 'G2', name: 'C', bild: PNG });
ok(!r.ok && /Höchstens 4/.test(r.text), 'höchstens 4 Varianten je Gruppe');
r = call({ aktion: 'trikotVariante', token: toni, ansicht: 'trainer', loeschen: true, id: v1 });
ok(!r.ok, 'Trainer:in kann freigegebene Variante nicht löschen');
r = T2({ aktion: 'trikotVariante', loeschen: true, id: v1 });
ok(r.ok && JSON.parse(props.TRIKOT).varianten.length === 3, 'Obmann entfernt Variante');
// Hobby ohne Nummern (Basti 17.12.)
r = T2({ aktion: 'trikotGruppe', name: 'Hobby', kader: ['Hobby Kraiwiesn'], ohneNummern: true });
ok(r.ok, 'Gruppe ohne Nummern angelegt');
r = call({ aktion: 'trikot', token: sepp, ansicht: 'spieler' });
r = T2({ aktion: 'trikotNummer', gruppe: r.ok && JSON.parse(props.TRIKOT).gruppen.find(g => g.name === 'Hobby').id, id: 'M0001', nummer: 3 });
ok(!r.ok, 'keine Nummer in Gruppe ohne Nummern');
ok(JSON.parse(props.TRIKOT).gruppen.find(g => g.name === 'Hobby').ohneNummern === true, 'ohneNummern gespeichert');
// ───────── 0.9.74 (Basti 23.12.): vorhandenes Trikot übermitteln, Obmann bestätigt ─────────
const zeileTr = (id, g) => obmann['App-Trikots'].z.find(z => z && z[0] === id && z[2] === g);
const G2 = 'G2', setzeTr = (id, g, nr, bez) => { const z = zeileTr(id, g); z[3] = nr; z[4] = false; z[9] = bez; };
const profil = (t) => call({ aktion: 'profil', token: t, ansicht: 'spieler' });
ok(zeileTr('M0001', G2)[9] === 'Offen', '0.9.74: gewählte Nummer gilt nicht mehr von selbst als bezahlt');
ok(zeileTr('M0002', G2)[9] === 'Angefragt', '0.9.74: Nummer von Trainer:in bei bisherigem Mitglied wartet auf den Obmann');
ok(zeileTr('M0007', 'G9')[9] === 'Bestand', '0.9.74: Nummer vom Obmann ist zugleich bestätigt');
r = profil(anna);
ok(r.trikotInfo && !r.trikotInfo.bezahlt && !r.trikotInfo.antrag && r.trikotInfo.nummer === 7 && r.trikotInfo.gruppen.length === 1 && r.trikotInfo.gruppen[0].id === G2, 'Profil: offen, Trikot zur Meldung angeboten ' + JSON.stringify(r.trikotInfo));
pushes.length = 0;
r = call({ aktion: 'trikotMelden', token: anna, id: 'M0001', gruppe: G2, nummer: '' });
ok(!r.ok && /Nummer/.test(r.text), 'ohne Nummer abgelehnt');
r = call({ aktion: 'trikotMelden', token: anna, id: 'M0002', gruppe: G2, nummer: 8 });
ok(!r.ok && /gehört nicht/.test(r.text), 'fremde Karte abgelehnt');
r = call({ aktion: 'trikotMelden', token: anna, id: 'M0001', gruppe: G2, nummer: 45 });
ok(!r.ok && /schon vergeben/.test(r.text), 'vergebene Nummer abgelehnt');
r = call({ aktion: 'trikotMelden', token: anna, id: 'M0001', gruppe: G2, nummer: 12 });
ok(r.ok && zeileTr('M0001', G2)[3] === 12 && zeileTr('M0001', G2)[9] === 'Angefragt' && zeileTr('M0001', G2)[6] === '140', 'übermittelt: Angefragt, Größe bleibt');
ok(pushes.length === 1 && /Trikot bestätigen/.test(pushes[0].titel) && pushes[0].an.indexOf('anna@example.org') < 0, 'Push nur an den Obmann');
call({ aktion: 'trikotMelden', token: anna, id: 'M0001', gruppe: G2, nummer: 12 });
ok(pushes.length === 1, 'zweimal übermitteln → kein zweiter Push');
r = profil(anna);
ok(r.trikotInfo.antrag && r.trikotInfo.nummer === 12 && !r.trikotInfo.bezahlt, 'Profil: wartet auf Bestätigung, nicht bezahlt');
r = call({ aktion: 'trikot', token: basti, ansicht: 'obmann' });
ok(r.bestaetigen.map(x => x.id + ':' + x.nummer).sort().join() === 'M0001:12,M0002:45', 'Obmann sieht beide offenen Bestätigungen');
ok(r.gruppen.find(g => g.id === G2).mitglieder.every(m => m.antrag && !m.bezahlt), 'Nummernliste: wartet');
r = call({ aktion: 'trikot', token: basti, ansicht: 'trainer' });
ok(r.ok && r.bestaetigen === undefined, 'Trainer:in bekommt keine Bestätigungsliste');
r = call({ aktion: 'news', token: basti, ansicht: 'obmann' });
ok(r.news.some(n => /^TB\|/.test(n.id) && /2 Trikots/.test(n.titel) && n.link === '#trikot'), 'News beim Obmann');
r = call({ aktion: 'news', token: anna, ansicht: 'spieler' });
ok(!r.news.some(n => /^TB\|/.test(n.id)), 'keine Trikot-News beim Mitglied');
for (const [t, an, wer] of [[anna, 'obmann', 'Mitglied'], [rita, 'obmann', 'Vorstand'], [toni, 'trainer', 'Trainer:in'], [basti, 'trainer', 'Obmann in Trainer-Ansicht']]) {
  r = call({ aktion: 'trikotBestand', token: t, ansicht: an, id: 'M0001', gruppe: G2, nummer: 12, wert: true });
  ok(!r.ok && zeileTr('M0001', G2)[9] === 'Angefragt', wer + ' darf nicht bestätigen');
}
r = T2({ aktion: 'trikotBestand', id: 'M0001', gruppe: G2, nummer: 11, wert: true });
ok(!r.ok && /inzwischen geändert/.test(r.text), 'veraltete Nummer wird nicht bestätigt');
pushes.length = 0;
r = T2({ aktion: 'trikotBestand', id: 'M0001', gruppe: G2, nummer: 12, wert: true });
ok(r.ok && zeileTr('M0001', G2)[9] === 'Bestand' && pushes.length === 1 && pushes[0].an.join() === 'anna@example.org', 'Obmann bestätigt, Mitglied bekommt Push');
ok(profil(anna).trikotInfo.bezahlt === 'bestand', 'Profil: bestätigt = bezahlt');
r = T2({ aktion: 'trikotBestand', id: 'M0001', gruppe: G2, nummer: 12, wert: false });
ok(!r.ok && zeileTr('M0001', G2)[9] === 'Bestand', 'erledigte Meldung nicht nochmal entscheidbar');
r = call({ aktion: 'trikotMelden', token: anna, id: 'M0001', gruppe: G2, nummer: 13 });
ok(!r.ok && /schon bestätigt/.test(r.text), 'bestätigtes Trikot nicht nochmal melden');
r = call({ aktion: 'trikotWahl', token: anna, id: 'M0001', gruppe: G2, nummer: 12, groesse: '152' });
ok(r.ok && zeileTr('M0001', G2)[9] === 'Bestand', 'Größe ändern lässt die Bestätigung stehen');
r = call({ aktion: 'trikotWahl', token: anna, id: 'M0001', gruppe: G2, nummer: 14, groesse: '152' });
ok(r.ok && zeileTr('M0001', G2)[9] === 'Angefragt' && /bestätigen/.test(r.text), 'andere Nummer → Obmann muss neu bestätigen');
r = T2({ aktion: 'trikotBestand', id: 'M0001', gruppe: G2, nummer: 14, wert: false });
ok(r.ok && zeileTr('M0001', G2)[9] === 'Abgelehnt' && zeileTr('M0001', G2)[3] === 14, 'abgelehnt, Nummer bleibt eingetragen');
r = profil(anna);
ok(r.trikotInfo.abgelehnt && !r.trikotInfo.bezahlt && !r.trikotInfo.antrag, 'Profil: nicht bestätigt');
ok(call({ aktion: 'trikotMelden', token: anna, id: 'M0001', gruppe: G2, nummer: 14 }).ok, 'nach Ablehnung neu übermitteln');
r = T2({ aktion: 'trikotBezahlt', id: 'M0001', gruppe: G2, wert: true });
ok(r.ok && zeileTr('M0001', G2)[9] === 'Ja', 'Obmann kann stattdessen „bezahlt“ setzen');
setzeTr('M0001', G2, 7, ''); neuLesen();
ok(profil(anna).trikotInfo.bezahlt === 'bestand', 'alte Einträge ohne Vermerk bleiben bezahlt');
call({ aktion: 'trikotWahl', token: anna, id: 'M0001', gruppe: G2, nummer: 7, groesse: '152' });
ok(zeileTr('M0001', G2)[9] === 'Bestand', 'alter Eintrag bleibt beim Speichern bezahlt');
r = call({ aktion: 'trikotNummer', token: basti, ansicht: 'trainer', gruppe: G2, id: 'M0002', nummer: '' });
ok(r.ok && zeileTr('M0002', G2)[9] === '', 'Nummer freigegeben → keine offene Bestätigung');
// Kader ohne Trikot-Gruppe bzw. ohne Nummern: Meldung trotzdem möglich
const e74 = JSON.parse(props.TRIKOT); e74.gruppen = e74.gruppen.filter(g => g.id !== G2); const alt74 = props.TRIKOT; props.TRIKOT = JSON.stringify(e74); neuLesen();
r = call({ aktion: 'trikotMelden', token: ida, id: 'M0002', gruppe: '', nummer: 100 });
ok(!r.ok && /1 bis 99/.test(r.text), 'ohne Gruppe: 1 bis 99');
r = call({ aktion: 'trikotMelden', token: ida, id: 'M0002', gruppe: '', nummer: 23 });
ok(r.ok && zeileTr('M0002', '–') && zeileTr('M0002', '–')[3] === 23, 'ohne Trikot-Gruppe übermittelt');
r = T2({ aktion: 'trikotBestand', id: 'M0002', gruppe: '–', nummer: 23, wert: true });
ok(r.ok && profil(ida).trikotInfo.bezahlt === 'bestand' && profil(ida).trikotInfo.nummer === 23, 'ohne Trikot-Gruppe bestätigt');
props.TRIKOT = alt74;
// Neue Mitglieder brauchen ein neues Trikot
props.EINTRITT = JSON.stringify({ M0001: '2027-02-01' }); ctx.appEintrittCache_ = null; neuLesen();
r = call({ aktion: 'trikotMelden', token: anna, id: 'M0001', gruppe: G2, nummer: 9 });
ok(!r.ok && /neues Trikot/.test(r.text), 'neues Mitglied kann kein vorhandenes Trikot melden');
// ───────── 0.9.117 (Basti 27.12.): Kader 3DLL heißt 3LLD, Damen + Mixed = zwei Trikots ─────────
{
  const sp = props.TRIKOT, je = (x) => JSON.parse(JSON.stringify(x));
  // alte Einstellungen: beide Namen in der Gruppe, Mixed ausgeblendet → eine Karte 3LLD, Mixed neu und sichtbar
  props.TRIKOT = JSON.stringify({ gruppen: [{ id: 'G6', name: '3LLD', kader: ['3DLL', '3LLD'], von: 1, bis: 99 }], varianten: [], sponsoren: [], nr: 6, ergaenzt: 'erg-0.9.26', ausblenden: ['1LL Mixed', '2LL Mixed', 'U12'] });
  let e = je(ctx.appTrikotEinst_());
  ok(e.gruppen.map(g => g.id + ':' + g.kader.join('/')).join() === 'G6:3LLD,G7:1LL Mixed,G8:2LL Mixed' && e.ausblenden.join() === 'U12', '0.9.117: 3DLL verschwunden, je Mixed-Team eine Gruppe ergänzt ' + JSON.stringify(e.gruppen));
  // Obmann löscht die Mixed-Gruppe → kommt nicht wieder; steckt Mixed schon wo drin, bleibt es dort
  e.gruppen.length = 1; props.TRIKOT = JSON.stringify(e);
  ok(ctx.appTrikotEinst_().gruppen.length === 1, 'gelöschte Mixed-Gruppe bleibt weg');
  props.TRIKOT = JSON.stringify({ gruppen: [{ id: 'G1', name: 'X', kader: ['1LL Mixed', '2LL Mixed'], von: 1, bis: 9 }], varianten: [], sponsoren: [], nr: 1, ergaenzt: 'erg-0.9.26', ausblenden: [] });
  ok(ctx.appTrikotEinst_().gruppen.length === 1, 'vorhandene Mixed-Gruppe wird nicht verdoppelt');
  const eg = { gruppen: [{ id: 'A', kader: ['U20', '2LLD'] }, { id: 'B', kader: ['1LL Mixed'] }, { id: 'E', kader: ['2LL Mixed'] }, { id: 'C', kader: ['Kleinfeld'] }, { id: 'D', kader: ['U14 LK'] }] };
  const zwei = (k) => ctx.appTrikotMehrere_(eg, k).map(g => g.id).join();
  ok(zwei(['1LL Mixed', 'U20', '2LLD']) === 'A,B' && zwei(['2LLD', 'U20']) === '' && zwei(['1LL Mixed', 'Hobby Mixed']) === '' && zwei(['Kleinfeld', 'U14 LK']) === '' && zwei(['1LL Mixed', '2LL Mixed']) === 'B,E' && zwei(['3LLD', '2LL Mixed']) === '' && zwei(['2LLD', '1LL Mixed', '2LL Mixed']) === 'A,B,E', 'mehrere Trikots nur bei mehreren Teams aus Damen und Mixed');
  props.TRIKOT = sp;
  // ganzer Weg: Ida spielt 3LLD und 2LL Mixed
  const ml = obmann[Object.keys(obmann).find(n => /^Memberlist/.test(n))], z = ml.z.find(x => x && x.indexOf('M0002') >= 0), kopf = ml.z.find(x => x && x.indexOf('Vorname') >= 0), ki = kopf.indexOf('Kader'), alt = z[ki];
  z[ki] = '3DLL, 2LL Mixed'; neuLesen();
  let i = profil(ida).trikotInfo;
  const ids = i.liste.map(t => t.id);
  ok(i.liste.map(t => t.name).join() === '3LLD,2LL Mixed' && i.liste.every(t => !t.nummer && !t.bezahlt), 'Profil: beide Trikots, noch ohne Nummer ' + JSON.stringify(i.liste));
  r = T2({ aktion: 'trikotNummer', gruppe: ids[0], id: 'M0002', nummer: 9 }); ok(r.ok, r.text);
  r = call({ aktion: 'trikotMelden', token: ida, id: 'M0002', gruppe: ids[1], nummer: 21 });
  ok(r.ok, 'zweites Trikot meldbar, obwohl das erste bestätigt ist: ' + r.text);
  i = profil(ida).trikotInfo.liste;
  ok(i[0].nummer === 9 && i[0].bezahlt === 'bestand' && i[1].nummer === 21 && i[1].antrag && !i[1].bezahlt, 'jedes Trikot mit eigenem Stand ' + JSON.stringify(i));
  r = call({ aktion: 'trikotMelden', token: ida, id: 'M0002', gruppe: ids[0], nummer: 10 }); ok(!r.ok && /schon bestätigt/.test(r.text), 'bestätigtes Trikot nicht nochmal meldbar');
  r = call({ aktion: 'trikot', token: ida, ansicht: 'spieler' }); ok(r.karten[0].gruppen.map(g => g.name + g.nummer).join() === '3LLD9,2LL Mixed21', 'je Trikot eine eigene Auswahl');
  r = call({ aktion: 'trikot', token: basti, ansicht: 'obmann' });
  const m3 = r.gruppen.find(g => g.id === ids[0]).mitglieder.find(m => m.id === 'M0002');
  ok(m3 && m3.trikots.map(t => t.name + t.nummer).join() === '3LLD9,2LL Mixed21', 'Obmann sieht beide Trikots');
  ok(r.gruppen.flatMap(g => g.mitglieder).filter(m => m.id !== 'M0002').every(m => !m.trikots.length), 'alle anderen unverändert');
  // Aufräumen im Sheet: nur Kadernamen, einmalig
  const T = obmann['Termine'], B = obmann['App-Benutzer'];
  T.z.push(['d1', plus(20), 'Di', '20:00', '22:00', '3LLD', '3DLL', 'VS Eugendorf', 'VSE', '', '', 'geplant', '', '', 'Regel', '', '']);
  B.z.push([true, 'Damen Dora', 'dora@example.org', 'Spieler', '', '', '', false, '3DLL, 2LL Mixed', '', '', '']);
  delete props.KADER_NAMEN;
  T.z.push(['d2', plus(21), 'Mi', '17:00', '19:00', 'Leistungskader', 'U14 LK, U16 LK, U18 LK', 'VS Eugendorf', 'VSE', '', '', 'geplant', '', '', 'Regel', '', '']);
  const vorher = z[ki]; z[ki] = 'U16 LK, U18 LK';
  ok(ctx.appKaderUmbenennen_() >= 2 && T.z.find(x => x && x[0] === 'd1')[6] === '3LLD' && B.z.find(x => x && x[2] === 'dora@example.org')[8] === '3LLD, 2LL Mixed' && props.KADER_NAMEN, 'Termine und App-Benutzer umbenannt');
  // 0.9.138 (Basti 29.12.): U18 LK heißt 3LLD LK und bleibt ein eigenes Team neben 3LLD
  ok(T.z.find(x => x && x[0] === 'd2')[6] === 'U14 LK, U16 LK, 3LLD LK' && z[ki] === 'U16 LK, 3LLD LK', 'U18 LK in Termine und Memberlist umbenannt: ' + z[ki]);
  z[ki] = vorher;
  ok(ctx.appListe_('U16 LK, U18 LK, 3LLD LK, 3LLD').join() === 'U16 LK,3LLD LK,3LLD' && ctx.appListe_('U18 T1, U18').join() === 'U18 T1,U18', 'U18 LK wird als 3LLD LK gelesen, 3LLD und U18 bleiben');
  props.TRIKOT = JSON.stringify({ gruppen: [{ id: 'G3', name: 'Leistungskader', kader: ['U14 LK', 'U16 LK', 'U18 LK'], von: 1, bis: 39 }], varianten: [], sponsoren: [], nr: 3, ergaenzt: 'erg-0.9.26', ergMixed: true, ausblenden: [] });
  ok(ctx.appTrikotEinst_().gruppen[0].kader.join() === 'U14 LK,U16 LK,3LLD LK', 'gespeicherte Trikot-Gruppe Leistungskader mit neuem Namen');
  props.TRIKOT = sp;
  T.z.find(x => x && x[0] === 'd1')[6] = '3DLL'; ok(ctx.appKaderUmbenennen_() === 0, 'läuft nur einmal'); neuLesen();
  ok(je(ctx.appZeilen_(ctx.SpreadsheetApp.openById('19Y8WkWG_3q2gkTK2r_5xdyY40YGnw3jGu3Sb8MopUdc'), 'Termine', 7)).find(x => x[0] === 'd1')[6] === '3LLD', 'alter Name in Termine wird als 3LLD gelesen');
  ok(ctx.appKaderText_('3DLL U15LK') === '3DLL U15LK' && ctx.appListe_('3DLL, 3LLD, U20').join() === '3LLD,U20', 'Spieltag-Bezeichnung bleibt, keine Doppelten');
  z[ki] = alt; neuLesen();
}
