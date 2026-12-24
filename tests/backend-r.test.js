// Aufruf: node tests/backend-r.test.js backend/App.gs backend/Verein.gs backend/Kassa.gs
// 0.9.49: Fan-Zugang (nur Team-Ebene, einmaliger Code, sperrbar) und Instagram (Abholen, Token verlängern, nie protokollieren)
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
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => { delete props[k]; }, getProperties: () => Object.assign({}, props) }) },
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


let ok = 0; const pruef = (c, m) => { assert(c, m); ok++; };
const neu = () => cache.clear();
const EMB = 'basti@example.org|philipp@example.org|sepp@example.org|Huber|Bammer|Ibertsberger|Ulm|Berger'.split('|');
// ── Fans ──
obmann['JK-Daten'].z.splice(2, 0, [wt(plus(3)), 'U18, Kleinfeld', 'Turnier MS Eugendorf', '']);
let r = call({ aktion: 'fanQr', token: sepp }); pruef(r.ok && /#fan=[a-f0-9]{64}$/.test(r.link), JSON.stringify(r));
const code = r.link.split('#fan=')[1], FT = obmann['App-Fans'];
pruef(!JSON.stringify(FT.z).includes(code), 'Code nur als Hash im Sheet');
r = call({ aktion: 'fanPruefen', code }); pruef(r.ok && r.von === 'Sepp' && r.kaderListe.includes('U18') && !JSON.stringify(r).includes('Huber'), JSON.stringify(r));
pruef(call({ aktion: 'schnupperPruefen', code }).fehler === 'EINLADUNG' && call({ aktion: 'einladungPruefen', code }).fehler === 'EINLADUNG', 'Fan-Code gilt nur für Fans');
pruef(!call({ aktion: 'fanEinloesen', code, name: ' ' }).ok, 'Name nötig');
r = call({ aktion: 'fanEinloesen', code, name: '=Oma', kader: ['U18', 'Gibt es nicht', 'U18'], geraet: 'x' });
pruef(r.ok && r.benutzer.fan && r.benutzer.rollen.join() === 'fan' && r.benutzer.lieblinge.join() === 'U18' && r.benutzer.email === '', JSON.stringify(r));
const fan = r.token; pruef(FT.z[2][1] === 'F0001' && FT.z[2][2] === ' =Oma' && FT.z[2][3] === 'sepp@example.org' && FT.z[2][0] === '', 'zugeordnet, Text keine Formel, Code gelöscht');
pruef(!obmann['App-Benutzer'].z.some(z => /fan\.usce/.test(String(z[2]))), 'steht nicht in App-Benutzer');
pruef(!call({ aktion: 'fanEinloesen', code, name: 'Zweiter' }).ok, 'nur einmal gültig');
pruef(pushes.length === 1 && pushes[0].an.join() === 'sepp@example.org', 'nur die einladende Person wird informiert');
r = call({ aktion: 'fan', token: fan }); const tx = JSON.stringify(r);
pruef(r.ok && r.spieltage.some(x => x.kader.join() === 'U18,Kleinfeld' && x.heim) && r.lieblinge.join() === 'Hobby Kraiwiesn' && r.folgt.length === 1, tx);   // 0.9.63: Kader der Person, der man folgt
pruef(!EMB.some(e => tx.includes(e)), 'keine Namen/Adressen');
pruef(Object.keys(r.spieltage[0]).sort().join() === 'beginn,bezeichnung,datum,heim,kader,live,ort', 'nur Team-Felder ' + Object.keys(r.spieltage[0]));
// alles andere ist gesperrt – jede Aktion aus dem Verteiler
const alle = [...new Set([...src.matchAll(/case '(\w+)':\s*return appMitSitzung_/g)].map(m => m[1]))];
const darf = ['ich', 'abmelden', 'uebergabe', 'fan', 'fanKader', 'fanFolgen', 'fanEntfolgen', 'fanAustreten', 'kalenderAbo', 'instagram', 'instaBild', 'profilBild'];
const offen = alle.filter(a => !darf.includes(a)).filter(a => ['spieler', 'trainer', 'obmann', 'kassier', ''].some(an => call({ aktion: a, token: fan, ansicht: an }).fehler !== 'ROLLE'));
pruef(alle.length > 100 && !offen.length, alle.length + ' Aktionen, offen: ' + offen);
pruef(call({ aktion: 'gast', token: sepp }).fehler === 'ROLLE' && call({ aktion: 'fan', token: basti }).fehler === 'ROLLE', 'Mitglieder sind keine Fans');
pruef(call({ aktion: 'ich', token: fan }).benutzer.fan === true, 'ich');
r = call({ aktion: 'fanKader', token: fan, kader: ['Kleinfeld'] }); pruef(r.ok && FT.z[2][9] === 'Kleinfeld', 'Lieblingskader');
// Foto des Fans: nur mit Zustimmung, sichtbar über die Fan-Liste des einladenden Mitglieds, beim Austritt gelöscht
const FOTO = 'data:image/jpeg;base64,' + Buffer.from('fanfoto').toString('base64');
pruef(!call({ aktion: 'profilBild', token: fan, bild: FOTO }).ok, 'Foto nur mit Zustimmung');
r = call({ aktion: 'profilBild', token: fan, bild: FOTO, zustimmung: true }); pruef(r.ok && call({ aktion: 'fan', token: fan }).bild === FOTO && call({ aktion: 'fan', token: fan }).von === 'Sepp', 'Foto gespeichert ' + JSON.stringify(r));
const fk = call({ aktion: 'fanListe', token: sepp }).liste[0].k; pruef(/^[0-9a-f]{24}$/.test(fk) && call({ aktion: 'bilder', token: sepp, keys: [fk] }).bilder[fk] === FOTO, 'Mitglied sieht das Foto');
pruef(call({ aktion: 'bilder', token: fan, keys: [fk] }).fehler === 'ROLLE', 'Fans fragen keine Bilder ab');
r = call({ aktion: 'uebergabe', token: fan }); const ue = call({ aktion: 'uebergabeEinloesen', code: r.code }); pruef(ue.ok && ue.benutzer.fan, 'Startbildschirm-Übergabe ' + JSON.stringify(ue));
// Listen und Sperren
pruef(call({ aktion: 'fanListe', token: sepp }).liste.length === 1 && call({ aktion: 'fanListe', token: toni }).liste.length === 0 && call({ aktion: 'fanListe', token: basti, ansicht: 'trainer' }).liste.length === 0, 'nur eigene');
r = call({ aktion: 'fanListe', token: philipp, ansicht: 'obmann' }); pruef(r.alle && r.liste[0].von === 'Huber Sepp', 'Obmann sieht alle');
r = call({ aktion: 'fanListe', token: rita, ansicht: 'obmann' }); pruef(r.alle && !r.kannAendern, 'Vorstand liest nur');
pruef(!call({ aktion: 'fanStatus', token: toni, id: 'F0001', art: 'sperren' }).ok && !call({ aktion: 'fanStatus', token: rita, ansicht: 'obmann', id: 'F0001', art: 'sperren' }).ok, 'Fremde können nicht sperren');
pruef(call({ aktion: 'fanStatus', token: sepp, id: 'F0001', art: 'sperren' }).ok && call({ aktion: 'fan', token: fan }).fehler === 'SITZUNG', 'gesperrt = sofort draußen');
pruef(!call({ aktion: 'fanStatus', token: sepp, id: 'F0001', art: 'entsperren' }).ok && call({ aktion: 'fanStatus', token: philipp, id: 'F0001', art: 'entsperren' }).ok && call({ aktion: 'fan', token: fan }).ok, 'nur Obmann gibt frei');
pruef(!call({ aktion: 'fanStatus', token: sepp, id: 'F0001', art: 'loeschen' }).ok && call({ aktion: 'fanAustreten', token: fan }).ok && call({ aktion: 'fan', token: fan }).fehler === 'SITZUNG' && !FT.z[2], 'Austritt löscht alles');
pruef(!call({ aktion: 'bilder', token: sepp, keys: [fk] }).bilder[fk], 'Austritt löscht auch das Foto');
r = call({ aktion: 'fanQr', token: basti }); r = call({ aktion: 'fanEinloesen', code: r.link.split('=')[1], name: 'Opa' });
pruef(FT.z[2][1] === 'F0002' && call({ aktion: 'fan', token: fan }).fehler === 'SITZUNG', 'Nummer wird nie neu vergeben');
pruef(call({ aktion: 'fanStatus', token: philipp, id: 'F0002', art: 'loeschen' }).ok, 'Obmann löscht');
for (let i = 0; i < 25; i++) pruef(call({ aktion: 'fanQr', token: toni }).ok, 'Code ' + i);
pruef(call({ aktion: 'fanListe', token: toni }).liste.length === 25, 'kein Limit (Basti 22.12.)');
r = call({ aktion: 'fanListe', token: toni }).liste[0]; pruef(r.status === 'Offen' && call({ aktion: 'fanStatus', token: toni, id: r.id, art: 'zurueckziehen' }).ok && call({ aktion: 'fanQr', token: toni }).ok, 'zurückziehen');
FT.z.slice(2).forEach(z => { z[6] = plus(-1); }); pruef(call({ aktion: 'fanQr', token: toni }).ok && FT.z.slice(2).filter(z => z[8]).length === 1, 'abgelaufene aufgeräumt');
// ── 0.9.63: mehreren Personen folgen, eigener Fan-Zugang des Admins, Kalender-Abo nur mit Spielen ──
FT.z.splice(2); B.z.find(z => z[2] === 'sepp@example.org')[8] = 'Hobby Kraiwiesn, U18'; B.z.find(z => z[2] === 'toni@example.org')[8] = 'Kleinfeld'; neu();
const qr = tk => call({ aktion: 'fanQr', token: tk }).link.split('=')[1];
const kaderVon = m => call({ aktion: 'ich', token: m }).benutzer;
r = call({ aktion: 'fanEinloesen', code: qr(sepp), name: 'Tante' }); const f3 = r.token; pruef(r.ok && r.benutzer.shop === false, 'Zugang, Shop zu ' + JSON.stringify(r));
r = call({ aktion: 'fan', token: f3 }); pruef(r.folgt.length === 1 && r.folgt[0].name === 'Sepp' && r.folgt[0].erste && r.folgt[0].kader.join() === kaderVon(sepp).spielt.join() && r.lieblinge.join() === r.folgt[0].kader.join(), JSON.stringify(r.folgt));
pushes.length = 0; const c2 = qr(toni); r = call({ aktion: 'fanFolgen', token: f3, code: c2 }); pruef(r.ok && /Toni/.test(r.text) && pushes.length === 1 && pushes[0].an.join() === 'toni@example.org', JSON.stringify(r));
pruef(!call({ aktion: 'fanFolgen', token: f3, code: c2 }).ok, 'Code nur einmal gültig');
const c3 = qr(sepp); r = call({ aktion: 'fanFolgen', token: f3, code: c3 }); pruef(!r.ok && /folgst du schon/.test(r.text), 'nicht doppelt folgen ' + JSON.stringify(r)); pruef(call({ aktion: 'fanPruefen', code: c3 }).ok, 'Code dabei nicht verbraucht');
r = call({ aktion: 'fan', token: f3 }); pruef(r.folgt.length === 2 && r.folgt[1].name === 'Toni' && !r.folgt[1].erste && kaderVon(toni).spielt.every(k => r.lieblinge.includes(k)), 'zwei Personen ' + JSON.stringify(r.folgt));
pruef(!EMB.concat('toni@example.org').some(e => JSON.stringify(r).includes(e)), 'keine Nachnamen und Adressen');
pruef(call({ aktion: 'fanFolgen', token: sepp, code: c3 }).fehler === 'ROLLE' && call({ aktion: 'fanFolgen', token: sepp, code: c3, ansicht: 'fan' }).fehler === 'ROLLE' && call({ aktion: 'fan', token: philipp, ansicht: 'fan' }).fehler === 'ROLLE', 'Fan-Ansicht nur für Fans und Admin');
// Fan-Liste der zweiten Person: sieht den Fan, entfernt nur die eigene Verknüpfung
r = call({ aktion: 'fanListe', token: toni }).liste.filter(x => x.status === 'Folgt'); pruef(r.length === 1 && r[0].name === 'Tante' && /^F\d{4,}-[0-9a-f]{12}$/.test(r[0].id), JSON.stringify(r));
pruef(!call({ aktion: 'fanStatus', token: sepp, id: r[0].id, art: 'entfernen' }).ok && !call({ aktion: 'fanStatus', token: toni, id: r[0].id, art: 'sperren' }).ok && call({ aktion: 'fanStatus', token: toni, id: r[0].id, art: 'entfernen' }).ok && call({ aktion: 'fan', token: f3 }).folgt.length === 1, 'nur die eigene Verknüpfung');
pruef(call({ aktion: 'fanFolgen', token: f3, code: qr(toni) }).ok, 'wieder folgen'); r = call({ aktion: 'fan', token: f3 }).folgt;
pruef(!call({ aktion: 'fanEntfolgen', token: f3, id: r[0].id }).ok && call({ aktion: 'fanEntfolgen', token: f3, id: r[1].id }).ok && call({ aktion: 'fan', token: f3 }).folgt.length === 1, 'entfolgen, die erste Person bleibt');
// Kalender-Abo
r = call({ aktion: 'kalenderAbo', token: f3 }); const abo = [0, r.abo]; pruef(r.ok && abo[1].length >= 32, JSON.stringify(r)); pruef(!(r.kaderListe || []).length, 'keine Kaderliste');
for (const p of [{}, { art: 'meine' }, { art: 'kader', k: '2LLD' }, { art: 'spieltage', k: '2LLD' }]) {
  neu(); const ics = String(ctx.appIcsText_(abo[1], p)), n = (ics.match(/BEGIN:VEVENT/g) || []).length;
  pruef(n >= 1 && (ics.match(/#spieltage/g) || []).length >= n && !/#termine/.test(ics) && !/Training/i.test(ics.replace(/X-WR[^\n]*/g, '')), JSON.stringify(p) + ' nur Spiele, ' + n + '\n' + ics.slice(0, 900));
}
// eigener Fan-Zugang des Admins
B.z.find(z => z[2] === 'basti@example.org')[3] += ', Admin'; neu();
const vorZ = FT.z.length; r = call({ aktion: 'fan', token: basti, ansicht: 'fan' }); pruef(r.ok && r.selbst && r.folgt.length === 1 && FT.z.length === vorZ + 1, JSON.stringify(r).slice(0, 300));
call({ aktion: 'fan', token: basti, ansicht: 'fan' }); pruef(FT.z.length === vorZ + 1, 'nur einmal angelegt');
pushes.length = 0; pruef(call({ aktion: 'fanFolgen', token: basti, ansicht: 'fan', code: qr(sepp) }).ok && !pushes.length && call({ aktion: 'fan', token: basti, ansicht: 'fan' }).folgt.length === 2, 'Admin folgt weiteren');
pruef(call({ aktion: 'ich', token: basti, ansicht: 'fan' }).benutzer.rollen.includes('admin') && call({ aktion: 'fan', token: basti, ansicht: 'spieler' }).fehler === 'ROLLE', 'sonst bleibt alles beim Mitglied');
r = call({ aktion: 'kalenderAbo', token: basti, ansicht: 'fan' }); const n2 = call({ aktion: 'kalenderAbo', token: basti, ansicht: 'spieler' }); pruef(r.ok && n2.ok && JSON.stringify(r) !== JSON.stringify(n2), 'eigenes Abo neben dem Mitglieds-Abo');
// 0.9.77: einzelne Mitglieder per FAN_FREI freischalten; der eigene Zugang entsteht beim ersten Öffnen und folgt der Person selbst
{ const ich = (tk) => call({ aktion: 'ich', token: tk }).benutzer, zeile = B.z.find(z => z[2] === 'toni@example.org'), vor = FT.z.length;
  pruef(!ich(toni).fanFrei && ich(basti).fanFrei && !('fanFrei' in ich(f3)), 'ohne Liste nur Admin'); props.FAN_FREI = String(zeile[1]).split(' ').reverse().join(' ') + ', Gibts Nicht';
  const text = ctx.AppFanFreiPruefen(); pruef(text.includes('✓') && text.includes(zeile[1]) && /✗ Gibts Nicht/.test(text), text); neu();
  pruef(ich(toni).fanFrei === true && !ich(sepp).fanFrei && !ich(toni).rollen.includes('admin'), 'nur Toni, ohne Admin-Rechte');
  r = call({ aktion: 'fan', token: toni, ansicht: 'fan' }); pruef(r.ok && r.selbst && r.folgt.length === 1 && r.folgt[0].name === 'Toni' && FT.z.length === vor + 1, 'Toni folgt sich selbst ' + JSON.stringify(r.folgt));
  pruef(call({ aktion: 'fan', token: sepp, ansicht: 'fan' }).fehler === 'ROLLE', 'andere weiterhin nicht');
  delete props.FAN_FREI; ctx.AppFanFreiPruefen(); neu(); pruef(!ich(toni).fanFrei && call({ aktion: 'fan', token: toni, ansicht: 'fan' }).fehler === 'ROLLE', 'wieder entzogen'); FT.z.splice(FT.z.length - 1, 1); }
// Freigabe „Alle Fans“ und Austritt
const shopAlt = props.SHOP_FREI; props.SHOP_FREI = 'Alle Fans'; neu(); delete ctx.APP_MEMO._shop; pruef(call({ aktion: 'ich', token: f3 }).benutzer.shop === true && call({ aktion: 'ich', token: sepp }).benutzer.shop !== true, 'Fanshop nur mit Freigabe „Alle Fans“');
if (shopAlt === undefined) delete props.SHOP_FREI; else props.SHOP_FREI = shopAlt; neu();
pruef(call({ aktion: 'fanFolgen', token: f3, code: qr(toni) }).ok, 'folgt'); const idF = FT.z.find(z => z[2] === 'Tante')[1]; pruef(call({ aktion: 'fanAustreten', token: f3 }).ok && !FT.z.some(z => z[1] === idF) && !/BEGIN:VEVENT/.test(String(ctx.appIcsText_(abo[1], {}) || '')), 'Austritt löscht alle Verknüpfungen und das Abo');
FT.z.splice(2);
// ── Instagram ──
const TOK = 'IGAAgeheim123', prot = []; ctx.console = { error: t => prot.push(String(t)), log: t => prot.push(String(t)) }; ctx.Logger.log = t => prot.push(String(t));
let web = [], antwort; const tag = 864e5, post = (id, tage, x) => Object.assign({ id, caption: 'Text ' + id, media_type: 'IMAGE', media_url: 'https://cdn/' + id, permalink: 'https://www.instagram.com/p/' + id + '/', timestamp: new Date(Date.now() - tage * tag).toISOString().replace(/\.\d+Z/, '+0000') }, x);
let POSTS = [post('17900000000000001', 1, { caption: '3:0 Sieg! '.repeat(30) }), post('17900000000000002', 2, { media_type: 'VIDEO', media_url: 'https://cdn/video', thumbnail_url: 'https://cdn/vorschau' }), post('17900000000000003', 30, { caption: '=SUMME(1)' })];
ctx.UrlFetchApp.fetch = url => { web.push(url); const g = antwort && antwort(url); const j = o => ({ getResponseCode: () => o.code || 200, getContentText: () => JSON.stringify(o.d) });
  if (g) return j(g); if (/refresh_access_token/.test(url)) return j({ d: { access_token: TOK + 'NEU', expires_in: 5183944 } }); if (/graph\.instagram/.test(url)) return j({ d: { data: /\/stories\?/.test(url) ? [] : POSTS } });
  return { getResponseCode: () => 200, getBlob: () => blobVon([1, 2, 3], 'image/jpeg', 'x') }; };
r = call({ aktion: 'instagram', token: sepp }); pruef(r.ok && !r.beitraege.length && !('einrichtung' in r), 'vor der Einrichtung leer');
pruef(call({ aktion: 'instagram', token: philipp, ansicht: 'obmann' }).einrichtung.token === false && !ctx.appInstaFaellig_() && !web.length, 'ohne Token kein Abruf');
pruef(/INSTAGRAM_TOKEN/.test(ctx.AppInstagramJetzt()), 'Hinweis ohne Token');
props.INSTAGRAM_TOKEN = ' ' + TOK + ' '; pruef(ctx.appInstaFaellig_(), 'fällig');
pruef(/3 Beiträge, davon 3 neu/.test(ctx.AppInstagramJetzt()), 'abgeholt ' + prot); pruef(!ctx.appInstaFaellig_(), 'erst in einer Stunde wieder');
pruef(web.includes('https://cdn/vorschau') && !web.includes('https://cdn/video'), 'Video: Vorschaubild'); const IT = obmann['App-Instagram'];
pruef(IT.z[2][1] === '17900000000000001' && IT.z[4][4] === ' =SUMME(1)' && IT.z[2][6], 'Tab');
r = call({ aktion: 'instagram', token: sepp }); pruef(r.beitraege.length === 3 && r.beitraege[0].id === '17900000000000001' && r.beitraege[2].text === '=SUMME(1)' && r.beitraege[1].art === 'Video', JSON.stringify(r).slice(0, 300));
pruef(call({ aktion: 'instaBild', token: sepp, id: '17900000000000001' }).bild === 'data:image/jpeg;base64,AQID' && !call({ aktion: 'instaBild', token: sepp, id: IT.z[2][6] }).ok, 'Bild nur über Beitrags-ID');
r = call({ aktion: 'news', token: sepp, ansicht: 'spieler' }).news.filter(n => n.art === 'insta'); pruef(r.length === 1 && r[0].id === 'IG|17900000000000001' && r[0].link === '#instagram' && !r[0].insta, 'nur ein Hinweis auf den neuesten Beitrag ' + JSON.stringify(r).slice(0, 200));
// ausblenden, gelöschte Beiträge, neuer Lauf lädt Bilder nicht nochmals
IT.z[3][0] = false; const altBild = IT.z[4][6]; web = []; POSTS = [post('17900000000000004', 0)].concat(POSTS.slice(0, 2)); neu(); r = ctx.appInstaAbholen_();
pruef(r.gesamt === 3 && r.entfernt === 1 && drive[altBild].trashed && web.length === 2 && !IT.z[5], 'gespiegelt ' + JSON.stringify(r) + web.length);
r = call({ aktion: 'instagram', token: sepp }).beitraege.map(x => x.id.slice(-1)).join(); pruef(r === '4,1' && !call({ aktion: 'instaBild', token: sepp, id: '17900000000000002' }).ok, 'ausgeblendet bleibt ausgeblendet ' + r);
POSTS = []; pruef(ctx.appInstaAbholen_().gesamt === 3 && IT.z.length === 5, 'leere Antwort löscht nichts');
// Token verlängern
let st = JSON.parse(props.INSTAGRAM_STAND); st.erneuert -= 8 * tag; props.INSTAGRAM_STAND = JSON.stringify(st); ctx.appInstaAbholen_(); pruef(props.INSTAGRAM_TOKEN === TOK + 'NEU' && JSON.parse(props.INSTAGRAM_STAND).bis > Date.now() + 59 * tag, 'wöchentlich verlängert');
// Fehler: Token abgelaufen → einmal Nachricht an den Obmann, Token nie im Protokoll
pushes.length = 0; antwort = () => ({ code: 400, d: { error: { code: 190, message: 'expired access_token=' + props.INSTAGRAM_TOKEN } } });
for (let i = 0; i < 2; i++) pruef(/^Fehler/.test(ctx.AppInstagramJetzt()), 'Fehler gemeldet'); pruef(pushes.length === 1, 'nur eine Nachricht ' + pushes.length);
pruef(call({ aktion: 'instagram', token: sepp }).beitraege.length === 2 && call({ aktion: 'instagram', token: philipp, ansicht: 'obmann' }).einrichtung.fehler, 'Beiträge bleiben, Obmann sieht den Fehler');
antwort = null; const altF = ctx.UrlFetchApp.fetch; ctx.UrlFetchApp.fetch = u => { throw new Error('DNS error: ' + u); }; ctx.AppInstagramJetzt(); props.ML_ABGLEICH_AM = String(Date.now()); st = JSON.parse(props.INSTAGRAM_STAND); st.versuch = 0; props.INSTAGRAM_STAND = JSON.stringify(st); ctx.AppViertelstunde(); ctx.UrlFetchApp.fetch = altF;
// 0.9.51: neue Meta-Apps (Unified Login) – anderer Server, Konto-ID suchen, Ablauf prüfen
const T2 = 'EAAneu456'; let STORYS = { d: { data: [] } }, konten = [{ id: '999', username: 'basti_ib' }, { id: '17841400000000001', username: 'usc_eugendorf_volleyball' }], bis = 0;
antwort = u => { const x = new URL(u); if (x.hostname !== 'graph.facebook.com') return null; if (x.searchParams.get('access_token') !== T2) return { code: 400, d: { error: { code: 190, message: 'x' } } };
  if (/debug_token$/.test(x.pathname)) return { d: { data: { is_valid: true, expires_at: bis } } }; if (/me\/assigned_instagram_accounts$/.test(x.pathname)) return { d: { data: konten } };
  if (/\/17841400000000001\/stories$/.test(x.pathname)) return STORYS;
  return /^\/v[\d.]+\/17841400000000001\/media$/.test(x.pathname) ? { d: { data: POSTS } } : { code: 400, d: { error: { code: 100, message: 'falsch ' + x.pathname } } }; };
props.INSTAGRAM_TOKEN = T2; web = []; pushes.length = 0; r = ctx.AppInstagramJetzt(); pruef(/Alles in Ordnung/.test(r) && /läuft nicht ab/.test(r) && !web.some(u => /graph\.instagram/.test(u)), 'Unified Login ' + r);
web = []; ctx.AppInstagramJetzt(); pruef(web.filter(u => /graph\.facebook/.test(u) && !/\/stories\?/.test(u)).length === 1 && !pushes.length, 'Konto und Ablauf gemerkt');
bis = Math.floor((Date.now() + 5 * tag) / 1000); st = JSON.parse(props.INSTAGRAM_STAND); st.geprueft = 0; props.INSTAGRAM_STAND = JSON.stringify(st); r = ctx.AppInstagramJetzt(); ctx.AppInstagramJetzt(); pruef(/gilt bis \d/.test(r) && pushes.length === 1, 'Warnung vor Ablauf, einmal ' + r + pushes.length);
// 0.9.82: Storys – 24 Stunden, Bilder über die App, Fehler stören die Beiträge nicht
{ const story = (id, std, x) => post(id, std / 24, Object.assign({ caption: undefined, permalink: 'https://www.instagram.com/stories/usc_eugendorf_volleyball/' + id }, x)), hol = () => call({ aktion: 'instagram', token: sepp }).storys, P = () => JSON.parse(props.INSTAGRAM_STORYS);
  STORYS = { d: { data: [story('18000000000000002', 1, { media_type: 'VIDEO', media_url: 'https://cdn/svideo', thumbnail_url: 'https://cdn/svor' }), story('18000000000000001', 5), story('18000000000000003', 2, { media_type: 'VIDEO', media_url: undefined, permalink: 'https://evil.example/x' }), story('18000000000000009', 25)] } }; web = [];
  r = ctx.AppInstagramJetzt(); pruef(/Storys: 3 aktiv/.test(r), r);
  let l = hol(); pruef(l.map(x => x.id.slice(-1) + x.art + x.bild).join() === '1Bildtrue,3Videofalse,2Videotrue' && /^https:\/\/www\.instagram\.com\/stories\//.test(l[1].link), 'älteste zuerst, abgelaufene weg ' + JSON.stringify(l));
  pruef(web.includes('https://cdn/svor') && !web.includes('https://cdn/svideo'), 'Video nur als Vorschaubild');
  pruef(call({ aktion: 'instaBild', token: sepp, id: '18000000000000001' }).ok && !call({ aktion: 'instaBild', token: sepp, id: '18000000000000003' }).ok, 'Story-Bild über die App');
  const datei = P().liste.find(x => /1$/.test(x.id)).bild; pruef(!ctx.appInstaStorysFaellig_(), 'erst in 15 Minuten wieder');
  web = []; ctx.appInstaStorysAbholen_(); pruef(!web.includes('https://cdn/18000000000000001'), 'Bild nicht nochmals geladen');
  STORYS = { code: 400, d: { error: { code: 10, message: 'permission access_token=' + T2 } } }; r = ctx.AppInstagramJetzt();
  pruef(/Alles in Ordnung.*Storys gehen noch nicht/.test(r) && hol().length === 3 && /permission/.test(call({ aktion: 'instagram', token: philipp, ansicht: 'obmann' }).einrichtung.storys) && !('einrichtung' in call({ aktion: 'instagram', token: sepp })), 'fehlende Berechtigung: Storys bleiben bis zum Ablauf, nur der Obmann sieht den Fehler ' + r);
  let s = P(); s.versuch -= 20 * 60000; props.INSTAGRAM_STORYS = JSON.stringify(s); pruef(!ctx.appInstaStorysFaellig_(), 'nach Fehler nur stündlich'); s.versuch -= 60 * 60000; props.INSTAGRAM_STORYS = JSON.stringify(s); pruef(ctx.appInstaStorysFaellig_(), 'danach wieder');
  s.liste.forEach(x => { x.zeit = new Date(Date.now() - 25 * 3600000).toISOString(); }); props.INSTAGRAM_STORYS = JSON.stringify(s); pruef(!hol().length && !call({ aktion: 'instaBild', token: sepp, id: '18000000000000001' }).ok, 'nach 24 Stunden auch ohne neuen Abruf weg');
  STORYS = { d: { data: [] } }; ctx.appInstaStorysAbholen_(); pruef(!P().liste.length && !P().fehler && drive[datei].trashed, 'Bild im Papierkorb');
  pruef(!JSON.stringify(props.INSTAGRAM_STORYS).includes(T2), 'Token nicht gespeichert'); }
konten = [{ id: '999', username: 'basti_ib' }]; delete props.INSTAGRAM_STAND; pruef(/gehört nicht zu @usc_eug/.test(ctx.AppInstagramJetzt()), 'falsches Konto erkannt'); konten = []; pruef(/keinen Zugriff/.test(ctx.AppInstagramJetzt()), 'kein Konto');
antwort = null; ctx.UrlFetchApp.fetch = u => { throw new Error('DNS error: ' + u); }; ctx.AppInstagramJetzt(); ctx.UrlFetchApp.fetch = altF; pruef(!prot.concat(props.INSTAGRAM_STAND, JSON.stringify(obmann)).join().includes(T2), 'neues Token steht nirgends');
pruef(prot.length > 3 && !prot.concat(props.INSTAGRAM_STAND, JSON.stringify(obmann)).join().includes(TOK), 'Token steht nirgends: ' + prot.join('|').slice(0, 300));
// 0.9.52: Fanshop nur für Personen aus SHOP_FREI (Fantasienamen)
{ const P = (n, x) => Object.assign({ name: n, rollen: ['spieler'], mitgliedsId: '' }, x), frei = b => ctx.appShopFrei_(b);
  delete props.SHOP_FREI; pruef(!frei(P('Müller Eva')) && !frei(P('Obfrau Olga', { rollen: ['obmann', 'trainer'] })) && frei(P('X Y', { rollen: ['admin'] })), 'leer: nur Admin');
  props.SHOP_FREI = 'Eva Müller, Gößl Tom;\nAnna Berger, Huber';
  pruef(frei(P('Müller Eva')) && frei(P('MUELLER  eva Maria')) && frei(P('Tom Goessl')) && frei(P('Berger Anna')), 'Reihenfolge, Umlaute, Zweitname egal');
  pruef(!frei(P('Müller Evamaria')) && !frei(P('Müller Tom')) && !frei(P('Huber Sepp')) && !frei(P('Berger')) && !frei(P('')), 'nur ganze Namen, Nachname allein zählt nicht');
  pruef(!frei({ fan: {}, name: 'Müller Eva', rollen: ['fan'] }) && ctx.appProfil_({ fan: {}, name: 'Müller Eva', rollen: ['fan'] }).shop === false, 'Fans nie über den Namen');
  pruef(frei(P('Müller Kind', { kontoName: 'Müller Eva' })), 'Elternteil in der Kind-Ansicht');
  const altK = ctx.appKinderVon_, altB = ctx.appAlleBenutzer_; ctx.appKinderVon_ = b => b.zwei ? [{ name: 'Berger Anna' }, { name: 'Berger Leo' }] : [];
  pruef(frei(P('Berger Ute', { zwei: true })) && !frei(P('Berger Ute')), 'Zugang eines Elternteils zählt über verknüpfte Kinder');
  ctx.appAlleBenutzer_ = () => [P('Müller Eva', { aktiv: true }), P('Gößl Tom', { aktiv: false })]; const t = ctx.AppShopPruefen();
  pruef(/✓ Eva Müller: Müller Eva/.test(t) && /✗ Gößl Tom: kein/.test(t) && /✗ Anna Berger/.test(t), 'Prüffunktion ' + t);
  ctx.appKinderVon_ = altK; ctx.appAlleBenutzer_ = altB; delete props.SHOP_FREI; }
console.log('backend-r: ' + ok + ' Prüfungen ok');
