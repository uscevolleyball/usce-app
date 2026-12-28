// Aufruf: node tests/backend-h.test.js backend/App.gs backend/Verein.gs backend/Kassa.gs
// 0.9.5: Schnupperer (Kader-QR, Gastzugang, Zählung, Anmeldung in der App)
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
  getName: () => blob.name, setName(n) { blob.name = n; return f; }, setTrashed(t) { f.trashed = t; }, isTrashed: () => f.trashed, setSharing() {}, getBlob: () => blob }; drive[id] = f; return f; };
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
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => { delete props[k]; }, getProperties: () => Object.assign({}, props) }) },
  HtmlService: { createHtmlOutput: h => ({ h, setTitle() { return this; }, addMetaTag() { return this; } }) },
  Session: { getEffectiveUser: () => ({ getEmail: () => 'verein@example.org' }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ t, setMimeType() { return this; } }) },
};
// ── Zusatz-Fixtures 0.9.4 ──
obmann['App-Benutzer'].z.push([true, 'Kassa Karl', 'karl@example.org', 'Kassier', '', '', '', false, '', '', '', '']);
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
const basti = sitzung('basti@example.org'), philipp = sitzung('philipp@example.org'), sepp = sitzung('sepp@example.org'), toni = sitzung('toni@example.org'), karl = sitzung('karl@example.org');
const B = obmann['App-Benutzer'], EIN = () => obmann['App-Einladungen'];
const zeileVon = (bl, fn) => bl.z.findIndex(z => z && fn(z)) + 1;

// ── Fixtures Schnupperer: vergangene Kleinfeld-Trainings ──
const TM = obmann['Termine'];
[-8, -6, -4, -2].forEach((n, i) => TM.z.push(['p' + (i + 1), plus(n), 'Mo', '18:00', '20:00', 'Kleinfeld', 'Kleinfeld', 'VS Eugendorf', 'VSE', 'Ibertsberger Sebastian', '', 'geplant', '', '', 'Regel', '', '']));
TM.z.push(['p5', plus(-1), 'Mo', '18:00', '20:00', 'Kleinfeld', 'Kleinfeld', 'VS Eugendorf', 'VSE', 'Ibertsberger Sebastian', '', 'entfällt', 'Halle', '', 'Regel', '', '']);
const ZU = obmann['App-Zusagen'];
const gastAnzeige = (tok) => call({ aktion: 'gast', token: tok });

// 1. QR erstellen
assert.strictEqual(call({ aktion: 'einladungErstellen', token: sepp, art: 'schnupper', kader: ['Kleinfeld'] }).fehler, 'ROLLE');
assert.strictEqual(call({ aktion: 'einladungErstellen', token: toni, art: 'schnupper', kader: [] }).fehler, 'EINGABE');
assert.strictEqual(call({ aktion: 'einladungErstellen', token: toni, art: 'schnupper', kader: ['Kleinfeld', 'U18'] }).fehler, 'EINGABE', 'genau ein Kader');
let r = call({ aktion: 'einladungErstellen', token: toni, art: 'schnupper', kader: ['Kleinfeld'] });
assert.ok(r.ok && /#schnupper=[a-f0-9]{32,}$/.test(r.link) && r.art === 'schnupper', JSON.stringify(r));
const qr = r.link.split('=')[1];
assert.ok(new Date(r.gueltigBis) - new Date() > 50 * 86400000, 'gilt ~60 Tage');

// 2. Prüfen: Schnupper-Code ist keine persönliche Einladung und umgekehrt
assert.strictEqual(call({ aktion: 'einladungPruefen', code: qr }).fehler, 'EINLADUNG');
r = call({ aktion: 'schnupperPruefen', code: qr });
assert.ok(r.ok && r.kader.join() === 'Kleinfeld' && r.anzahl === 4, JSON.stringify(r));
const pers = call({ aktion: 'einladungErstellen', token: basti, kader: ['Kleinfeld'] }).link.split('=')[1];
assert.strictEqual(call({ aktion: 'schnupperPruefen', code: pers }).fehler, 'EINLADUNG');

// 3. Einlösen: nur Name, mehrfach nutzbar
assert.strictEqual(call({ aktion: 'schnupperEinloesen', code: qr, vorname: 'Lena' }).fehler, 'EINGABE');
r = call({ aktion: 'schnupperEinloesen', code: qr, vorname: 'Lena', nachname: 'Gast', geraet: 'iPhone' });
assert.ok(r.ok && r.token, JSON.stringify(r));
assert.deepStrictEqual(r.benutzer.rollen, ['gast']);
assert.strictEqual(r.benutzer.email, 'g0001@gast.usce.invalid');
assert.deepStrictEqual(r.benutzer.spielt, ['Kleinfeld']);
const lena = r.token;
r = call({ aktion: 'schnupperEinloesen', code: qr, vorname: 'Max', nachname: 'Huber', geraet: 'Android' });
assert.ok(r.ok && r.benutzer.email === 'g0002@gast.usce.invalid', 'QR mehrfach nutzbar');
const max = r.token;
assert.ok(EIN().z.some(z => z[6] === 'g0001@gast.usce.invalid' && z[11] === 'Probetraining' && z[9] === 'Kleinfeld'), 'Eintrag in App-Einladungen');
assert.ok(EIN().z.some(z => z[11] === 'Schnupper-QR'), 'QR-Zeile bleibt');

// 4. Gast-Ansicht: nächste Trainings des Kaders (max. 4), keine fremden
r = gastAnzeige(lena);
assert.ok(r.ok, JSON.stringify(r));
assert.strictEqual(r.gastId, 'G0001'); assert.strictEqual(r.besucht, 0); assert.strictEqual(r.anmeldung, false);
assert.deepStrictEqual(r.termine.map(t => t.id), ['v1', 'v2', 'v3']);
assert.ok(r.termine.every(t => t.kannZusagen) && r.offenAntwort === 3);
assert.strictEqual(gastAnzeige(sepp).fehler, 'ROLLE', 'nur Gäste');

// 5. Zu-/Absage nur im eigenen Kader; sonst nichts
assert.ok(call({ aktion: 'zusage', token: lena, id: 'v1', antwort: 'zu' }).ok);
assert.strictEqual(call({ aktion: 'zusage', token: lena, id: 'm1', antwort: 'zu' }).fehler, 'ROLLE');
assert.strictEqual(gastAnzeige(lena).offenAntwort, 2);
['prae', 'obmann', 'profil', 'mitglieder', 'kassa', 'probeListe'].forEach(a => { const x = call({ aktion: a, token: lena }); assert.ok(!x.ok && ['ROLLE', 'KEINE_DATEI'].includes(x.fehler), a + ' ' + x.fehler); });

// 6. Kein Code-Mail an Gast-Adressen
const vorMails = mails.length;
assert.ok(call({ aktion: 'codeAnfordern', email: 'g0001@gast.usce.invalid' }).ok);
assert.strictEqual(mails.length, vorMails, 'keine Mail an .invalid');

// 7. Zählung: Zusagen zu vergangenen, stattgefundenen Trainings
const zusage = (id, d, mail, a) => ZU.z.push([id, d, 'Kleinfeld', 'Gast Lena', mail, a, '', new Date()]);
zusage('p1', plus(-8), 'g0001@gast.usce.invalid', 'zu'); zusage('p2', plus(-6), 'g0001@gast.usce.invalid', 'zu');
zusage('p3', plus(-4), 'g0001@gast.usce.invalid', 'ab'); zusage('p5', plus(-1), 'g0001@gast.usce.invalid', 'zu');
assert.strictEqual(gastAnzeige(lena).besucht, 2, 'Absage und entfallenes Training zählen nicht');
zusage('p4', plus(-2), 'g0001@gast.usce.invalid', 'zu'); zusage('p3', plus(-4), 'g0001@gast.usce.invalid', 'zu');
// 0.9.115: Der Server lässt die Anmeldung erst nach 4 Trainings zu
assert.strictEqual(call({ aktion: 'anmeldungAnlegen', token: max, selbst: true, vorname: 'Max', nachname: 'Huber', email: 'x@example.org' }).fehler, 'STATUS', 'zu früh');
r = gastAnzeige(lena);
assert.ok(r.besucht >= 4 && r.anmeldung, JSON.stringify(r));
const vorEntw = entwuerfe.length;
ctx.appProbetrainingsPruefen_();
assert.strictEqual(entwuerfe.length, vorEntw, 'keine Zahlungsmail für Gäste');
assert.ok(EIN().z.some(z => z[6] === 'g0001@gast.usce.invalid' && z[11] === 'Anmeldung offen'));
r = call({ aktion: 'probeListe', token: toni });
const lenaP = r.liste.find(p => p.gastId === 'G0001');
assert.ok(lenaP && lenaP.gast && lenaP.email === '' && lenaP.status === 'Anmeldung offen' && lenaP.probetrainings >= 4, JSON.stringify(lenaP));
assert.ok(r.liste.some(p => p.status === 'Schnupper-QR' && p.kader.join() === 'Kleinfeld'));

// 8. Anmeldung in der App → Mitglied mit echter E-Mail; Sitzung und Zusagen ziehen mit
const ml = obmann['Memberlist Saison 26/27'];
const anm = { aktion: 'anmeldungAnlegen', token: lena, selbst: true, vorname: 'Lena', nachname: 'Gast', geburtsdatum: '05.06.2015', strasse: 'Weg 9', plz: '5301', ort: 'Eugendorf' };
assert.strictEqual(call(anm).fehler, 'EINGABE', 'E-Mail Pflicht');
r = call(Object.assign({}, anm, { email: 'eltern.gast@example.org', pdf: Buffer.from('%PDF-1.4').toString('base64') }));
assert.ok(r.ok && r.wartet && !r.id && !r.benutzer, JSON.stringify(r));
assert.ok(!ml.z.some(z => z[2] === 'Lena'), 'noch nicht in der Mitgliederliste');
let ga = gastAnzeige(lena); assert.ok(ga.anfrage.status === 'offen' && ga.termine.length, 'bleibt Schnupperer');
const offene = () => call({ aktion: 'mitglieder', token: basti, ansicht: 'obmann' }).anmeldungen;
const geraete = { 'g0001@gast.usce.invalid': [{ t: 'geraet-lena' }] };
ctx.pushGeraete_ = (e) => geraete[e] || []; ctx.pushGeraeteSpeichern_ = (e, l) => { geraete[e] = l; };
r = call({ aktion: 'anmeldungEntscheiden', token: basti, id: offene()[0].id });
assert.ok(r.ok && /^M\d{4}$/.test(r.id), JSON.stringify(r));
assert.ok(B.z.some(z => z && z[2] === 'eltern.gast@example.org' && z[3] === 'Spieler' && z[8] === '' && z[9] === r.id));
assert.ok(call({ aktion: 'kaderSetzen', token: basti, ansicht: 'obmann', id: r.id, kader: ['Kleinfeld'], vorher: [] }).ok);
assert.ok(geraete['eltern.gast@example.org'].length === 1 && !geraete['g0001@gast.usce.invalid'].length, 'Benachrichtigungen ziehen mit um');
assert.ok(ml.z.some(z => z[2] === 'Lena' && z[3] === 'Gast' && z[6] === 'Kleinfeld' && z[18] === r.id), 'Zeile in der Mitgliederliste mit Kader aus dem QR');
r = call({ aktion: 'ich', token: lena });
assert.ok(r.ok && r.benutzer.email === 'eltern.gast@example.org', 'gleiche Sitzung, neuer Zugang');
assert.ok(!ZU.z.some(z => z && z[4] === 'g0001@gast.usce.invalid'), 'Zusagen umgeschrieben');
assert.ok(EIN().z.some(z => z[6] === 'eltern.gast@example.org' && z[11] === 'Mitglied'));
assert.strictEqual(call(Object.assign({}, anm, { email: 'eltern.gast@example.org' })).fehler, 'STATUS', 'kein Gast mehr, schon Mitglied');

// 9. Geschwister: E-Mail gibt es schon → an bestehenden Zugang anhängen
zusage('p1', plus(-8), 'g0002@gast.usce.invalid', 'zu'); zusage('p2', plus(-6), 'g0002@gast.usce.invalid', 'zu');
zusage('p3', plus(-4), 'g0002@gast.usce.invalid', 'zu'); zusage('p4', plus(-2), 'g0002@gast.usce.invalid', 'zu');
r = call(Object.assign({}, anm, { token: max, vorname: 'Max', nachname: 'Huber', email: 'sepp@example.org' }));
assert.ok(r.ok && r.wartet && r.email === 'sepp@example.org', JSON.stringify(r));
assert.ok(!String(B.z.find(z => z && z[2] === 'sepp@example.org')[8]).includes('Kleinfeld'), 'ohne Bestätigung keine Verknüpfung');
assert.ok(offene()[0].konto, 'Obmann sieht den bestehenden Zugang ' + JSON.stringify(offene()));
r = call({ aktion: 'anmeldungEntscheiden', token: basti, id: offene()[0].id });
assert.ok(r.ok && /Verknüpft mit dem Zugang sepp@example.org/.test(r.text), JSON.stringify(r));
assert.ok(call({ aktion: 'kaderSetzen', token: basti, ansicht: 'obmann', id: r.id, kader: ['Kleinfeld'], vorher: [] }).ok);
const seppZ = B.z.find(z => z && z[2] === 'sepp@example.org');
assert.ok(String(seppZ[9]).includes(r.id) && String(seppZ[8]).includes('Kleinfeld') && String(seppZ[8]).includes('Hobby Kraiwiesn'), JSON.stringify(seppZ));
assert.strictEqual(B.z.find(z => z && z[2] === 'g0002@gast.usce.invalid')[0], false, 'Gast-Zeile deaktiviert');
assert.strictEqual(call({ aktion: 'ich', token: max }).fehler, 'SITZUNG', 'Gast-Sitzung übernimmt NICHT das bestehende Konto');

// 10. QR löschen
const qrP = call({ aktion: 'probeListe', token: toni }).liste.find(p => p.status === 'Schnupper-QR');
assert.ok(call({ aktion: 'probeBeenden', token: toni, erstellt: qrP.erstellt }).ok);
assert.strictEqual(call({ aktion: 'schnupperPruefen', code: qr }).fehler, 'EINLADUNG', 'gelöschter QR gilt nicht mehr');

// 11. 0.9.115: Erwachsene bei Hobby Kraiwiesen: nur die Frage, bestätigt gleich im Schnupperkader
assert.strictEqual(call({ aktion: 'einladungErstellen', token: toni, kader: ['Hobby Kraiwiesn'] }).fehler, 'ROLLE', 'persönlich nur der Obmann');
r = call({ aktion: 'einladungErstellen', token: toni, art: 'schnupper', kader: ['Hobby Kraiwiesn'] }); assert.ok(r.ok, JSON.stringify(r));
const erw = call({ aktion: 'schnupperEinloesen', code: r.link.split('=')[1], vorname: 'Erna', nachname: 'Groß' }).token;
const gId = call({ aktion: 'ich', token: erw }).benutzer.email;
const frage = { aktion: 'anmeldungAnlegen', token: erw, selbst: true, frage: true, erwachsen: true, vorname: 'Erna', nachname: 'Groß', email: 'erna@example.org' };
assert.strictEqual(call(frage).fehler, 'STATUS', 'erst nach dem Schnuppern');
['p1', 'p2', 'p3', 'p4'].forEach((id, i) => ZU.z.push([id, plus(-8 + 2 * i), 'Hobby Kraiwiesn', 'Groß Erna', gId, 'zu', '', new Date()]));
r = gastAnzeige(erw); assert.ok(r.anmeldung && r.frage, JSON.stringify(r));
assert.strictEqual(call(Object.assign({}, frage, { erwachsen: false })).fehler, 'EINGABE', 'unter 18 nur mit Formular');
assert.strictEqual(call(Object.assign({}, frage, { email: '' })).fehler, 'EINGABE');
r = call(frage); assert.ok(r.ok && r.wartet, JSON.stringify(r));
let of = offene()[0]; assert.ok(of.frage && !of.pdf && of.kader.join() === 'Hobby Kraiwiesn', JSON.stringify(of));
assert.ok(!ml.z.some(z => z[2] === 'Erna'));
r = call({ aktion: 'anmeldungEntscheiden', token: basti, id: of.id });
assert.ok(r.ok && r.kader.join() === 'Hobby Kraiwiesn', JSON.stringify(r));
assert.ok(ml.z.some(z => z[2] === 'Erna' && z[6] === 'Hobby Kraiwiesn' && z[18] === r.id), 'gleich im Kader');
assert.ok(B.z.some(z => z && z[2] === 'erna@example.org' && z[3] === 'Spieler' && z[8] === 'Hobby Kraiwiesn' && z[9] === r.id));
assert.strictEqual(ctx.appErwachsenenKader_(['1LL Mixed']), true); assert.strictEqual(ctx.appErwachsenenKader_(['Kleinfeld', '1LL Mixed']), false); assert.strictEqual(ctx.appErwachsenenKader_([]), false);
// Nachwuchs kann das Formular nicht mit der Frage umgehen
r = call({ aktion: 'einladungErstellen', token: toni, art: 'schnupper', kader: ['Kleinfeld'] });
const kind = call({ aktion: 'schnupperEinloesen', code: r.link.split('=')[1], vorname: 'Kim', nachname: 'Klein' }).token;
assert.strictEqual(call(Object.assign({}, frage, { token: kind, vorname: 'Kim', nachname: 'Klein' })).fehler, 'EINGABE');

console.log('Backend 0.9.5 Schnupperer: alle Prüfungen bestanden');
