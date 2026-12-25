// Aufruf: node tests/backend-y.test.js backend/App.gs backend/Verein.gs backend/Kassa.gs
// 0.9.91 (Basti 25.12.): Erster Einstieg – Mama/Papa nennt das Kind, Abgleich nur über die eigene E-Mail, Fan-Verknüpfung, Anfrage an den Obmann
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
let ok = 0;
const pruef = (c, m) => { assert(c, m); ok++; };
const BN = obmann['App-Benutzer'], MLT = obmann['Memberlist Saison 26/27'];
const ml = (vor, nach, kader, mail, id, status) => { const z = MLT.z[5].slice(); z[0] = status || 'Aktiv'; z[2] = vor; z[3] = nach; z[6] = kader; z[8] = mail;
  const sp = MLT.z[5].indexOf('M0007'); z[sp] = id; MLT.z.push(z); };
ml('Lena', 'Größl', 'Kleinfeld', 'mutter@example.org', 'M0201'); ml('Paul', 'Größl', 'U18', 'mutter@example.org', 'M0202'); ml('Fritz', 'Größl', 'U18', 'vater@example.org', 'M0203');
ml('Sophie', 'Schulz', 'U18', 'bern@example.org', 'M0204');
const bn = (name, mail, rollen, spielt, ids) => BN.z.push([true, name, mail, rollen, '', '', '', false, spielt, ids, '', '']);
bn('Größl Lena', 'mutter@example.org', 'Spieler', 'Kleinfeld, U18', 'M0201');   // M0202 fehlt noch (Abgleich läuft stündlich)
bn('Größl Fritz', 'vater@example.org', 'Spieler', 'U18', 'M0203');
bn('Schulz Bernhard', 'bern@example.org', 'Trainer, Spieler', 'Kleinfeld', 'M0001');
bn('Obfrau Olga', 'olga@example.org', 'Obmann', '', '');
const mutter = sitzung('mutter@example.org'), vater = sitzung('vater@example.org'), bern = sitzung('bern@example.org'), olga = sitzung('olga@example.org');
const zeile = (mail) => BN.z.find((z) => z[2] === mail), fans = () => (obmann['App-Fans'] ? obmann['App-Fans'].z.slice(2) : []).filter((z) => z && z[1]);
let r = call({ aktion: 'ich', token: mutter });
pruef(r.ok && !r.benutzer.eltern && !r.benutzer.fanFrei && r.benutzer.wer === '' && !r.benutzer.einstiegFertig, 'vorher: normales Mitglied');
pruef(!call({ aktion: 'fan', token: mutter, ansicht: 'fan' }).ok, 'vorher keine Fan-Ansicht');
pruef(!call({ aktion: 'einstiegKind', token: mutter, wer: 'kind', name: 'Lena' }).ok && !call({ aktion: 'einstiegKind', token: mutter, wer: 'mama', name: ' ' }).ok, 'ohne Mama/Papa oder Namen nichts');
// Fremde Kinder: gleiche Antwort, egal ob es sie gibt
const fremd = call({ aktion: 'einstiegKind', token: mutter, wer: 'mama', name: 'Fritz Größl' }), nie = call({ aktion: 'einstiegKind', token: mutter, wer: 'mama', name: 'Xaver Niemand' });
delete fremd.ms; delete nie.ms;
pruef(fremd.ok && fremd.treffer === null && JSON.stringify(fremd) === JSON.stringify(nie), 'fremdes Kind: kein Treffer und nicht unterscheidbar');
pruef(!call({ aktion: 'einstiegKind', token: mutter, wer: 'mama', id: 'M0203' }).treffer && !call({ aktion: 'einstiegKind', token: mutter, wer: 'mama', name: 'Größl' }).treffer, 'fremde ID und Nachname allein zählen nicht');
pruef(!fans().length && zeile('mutter@example.org')[9] === 'M0201', 'dabei nichts geschrieben');
// Eigenes Kind, Tippfehler und Umlaut-Schreibweise
r = call({ aktion: 'einstiegKind', token: mutter, wer: 'mama', name: 'groessl  Lean' });
pruef(r.ok && r.treffer.id === 'M0201' && r.treffer.kader.join() === 'Kleinfeld', 'Treffer mit Tippfehler und oe');
pruef(r.weitere.length === 1 && r.weitere[0].vorname === 'Paul', 'Geschwister mit gleicher E-Mail angeboten');
pruef(r.benutzer.wer === 'eltern' && r.benutzer.fanFrei && r.benutzer.eltern.name === 'Mama' && r.benutzer.eltern.kinder[0].vorname === 'Lena', 'Profil: Mama von Lena');
pruef(fans().length === 1 && fans()[0][2] === 'Mama' && fans()[0][4] === 'Größl Lena' && fans()[0][8] === 'Aktiv', 'Mama ist Fan von Lena ' + JSON.stringify(fans()));
r = call({ aktion: 'einstiegKind', token: mutter, wer: 'mama', id: 'M0202' });
pruef(r.treffer.vorname === 'Paul' && !r.weitere.length && zeile('mutter@example.org')[9] === 'M0201, M0202' && r.benutzer.kinder.length === 2, 'Paul dazu, ID ergänzt');
call({ aktion: 'einstiegKind', token: mutter, wer: 'mama', name: 'Lena' });
pruef(fans().length === 2 && fans()[1][8] === 'Folgt' && fans()[1][1] === fans()[0][1], 'folgt beiden, nichts doppelt');
r = call({ aktion: 'fan', token: mutter, ansicht: 'fan' });
pruef(r.ok && r.name === 'Mama' && r.folgt.map((f) => f.name + ':' + f.kader.join('/')).join() === 'Lena:Kleinfeld,Paul:U18', 'Fan-Ansicht: je Kind der eigene Kader ' + JSON.stringify(r.folgt));
r = call({ aktion: 'profil', token: mutter, ansicht: 'spieler', fuer: 'M0202' });
pruef(r.ok && r.vorname === 'Paul' && r.kindQrIds.slice().sort().join() === 'M0201,M0202', 'Kinderprofil wie ein Mitglied, QR für beide ' + r.kindQrIds);
pruef(call({ aktion: 'kindQr', token: mutter, id: 'M0201' }).ok && !call({ aktion: 'kindQr', token: mutter, id: 'M0203' }).ok, 'QR nur für eigene Kinder');
// Trainer:in mit Kind: behält alles, folgt dem Kind
r = call({ aktion: 'einstiegKind', token: bern, wer: 'papa', name: 'Sophie Schulz' });
pruef(r.treffer.id === 'M0204' && zeile('bern@example.org')[9] === 'M0001, M0204' && r.benutzer.rollen.length === 2 && fans().some((z) => z[2] === 'Papa' && z[4] === 'Schulz Sophie'), 'Trainer: Kind verknüpft, Rollen bleiben');
// Anfrage an den Obmann
pushes.length = 0;
pruef(!call({ aktion: 'einstiegAnfrage', token: vater, wer: 'papa', name: 'Lena' }).ok, 'Anfrage braucht den ganzen Namen');
pruef(call({ aktion: 'einstiegAnfrage', token: vater, wer: 'papa', name: 'Lena Größl' }).ok && call({ aktion: 'einstiegAnfrage', token: vater, wer: 'papa', name: 'lena größl' }).ok, 'Anfrage geht durch');
pruef(pushes.length === 1 && pushes[0].an.includes('olga@example.org') && !/Lena/.test(pushes[0].text), 'eine Nachricht an den Obmann, ohne Namen');
call({ aktion: 'einstiegAnfrage', token: vater, wer: 'papa', name: 'A Bcd' }); call({ aktion: 'einstiegAnfrage', token: vater, wer: 'papa', name: 'B Cde' });
pruef(call({ aktion: 'einstiegAnfrage', token: vater, wer: 'papa', name: 'C Def' }).fehler === 'ZU_OFT', 'höchstens drei offene Anfragen');
r = call({ aktion: 'mitglieder', token: olga, ansicht: 'obmann' });
const an = r.elternAnfragen.find((x) => x.kind === 'Lena Größl');
pruef(r.elternAnfragen.length === 3 && an.wer === 'Papa' && an.vorschlaege.length === 1 && an.vorschlaege[0].id === 'M0201', 'Obmann sieht Anfrage mit Vorschlag');
pruef(call({ aktion: 'news', token: olga, ansicht: 'obmann', aufgaben: true }).aufgaben.some((x) => x.art === 'eltern' && x.anzahl === 3), 'steht in „Zu erledigen“');
pruef(!call({ aktion: 'mitglieder', token: bern, ansicht: 'trainer' }).elternAnfragen, 'Trainer sieht keine Anfragen');
pruef(!call({ aktion: 'einstiegEntscheiden', token: vater, id: an.id, mitglied: 'M0201' }).ok && zeile('vater@example.org')[9] === 'M0203', 'nur der Obmann entscheidet');
pruef(!call({ aktion: 'einstiegEntscheiden', token: olga, ansicht: 'obmann', id: an.id, mitglied: 'M9999' }).ok, 'unbekannte ID abgelehnt');
pushes.length = 0;
pruef(call({ aktion: 'einstiegEntscheiden', token: olga, ansicht: 'obmann', id: an.id, mitglied: 'M0201' }).ok && zeile('vater@example.org')[9] === 'M0203, M0201' && pushes[0].an.join() === 'vater@example.org', 'bestätigt: verknüpft und verständigt');
r = call({ aktion: 'ich', token: vater });
pruef(ctx.appEinLesen_('vater@example.org', true).kauf === 'ok', 'vom Obmann bestätigt: darf auch einkaufen (0.9.102)');
pruef(r.benutzer.eltern.name === 'Papa' && r.benutzer.eltern.kinder.length === 1 && r.benutzer.fanFrei, 'Papa hat jetzt die Fan-Ansicht');
const rest = call({ aktion: 'mitglieder', token: olga, ansicht: 'obmann' }).elternAnfragen;
pruef(rest.length === 2 && call({ aktion: 'einstiegEntscheiden', token: olga, ansicht: 'obmann', id: rest[0].id, ablehnen: true }).ok && call({ aktion: 'einstiegEntscheiden', token: olga, ansicht: 'obmann', id: rest[0].id, ablehnen: true }).fehler === 'STATUS', 'ablehnen, zweimal geht nicht');
// Abschluss, zurück auf „mir selbst“, getrennte Verknüpfung, alter Eintrag
pruef(call({ aktion: 'einstiegFertig', token: mutter }).ok && call({ aktion: 'ich', token: mutter }).benutzer.einstiegFertig, 'Abschluss gilt für alle Geräte');
zeile('vater@example.org')[9] = 'M0203'; call({ aktion: 'neuLesen', token: olga });
pruef(!call({ aktion: 'ich', token: vater }).benutzer.eltern, 'Verknüpfung im Sheet entfernt → Fan-Ansicht weg');
r = call({ aktion: 'werSetzen', token: mutter, wer: 'kind' });
pruef(r.wer === 'kind' && !r.benutzer.eltern && !r.benutzer.fanFrei && r.benutzer.einstiegFertig, '„Mir selbst“ nimmt die Fan-Ansicht zurück');
props.WER = JSON.stringify({ 'uwe@example.org': { wer: 'eltern' } });
pruef(ctx.appWer_('uwe@example.org') === 'eltern', 'frühere Antworten gelten weiter');
// 0.9.92: Kinder und Damen → Widderdame, Herren → Widder, sonst beide
const wv = (m) => ctx.appWidderVon_(m, new Date(2026, 11, 25));
pruef(wv({ geburtsdatum: '26.12.2008', geschlecht: 'm' }) === 'w' && wv({ geburtsdatum: '25.12.2008', geschlecht: 'm' }) === 'm', 'Bub unter 18 → Widderdame, ab dem 18. Geburtstag Widder');
pruef(wv({ jahrgang: '1990', geschlecht: 'männlich', kader: ['2LL Mixed'] }) === 'm' && wv({ jahrgang: '1990', geschlecht: 'Frau', kader: ['2LL Mixed'] }) === 'w' && wv({ jahrgang: '1990', geschlecht: 'Mädchen' }) === 'w', 'Erwachsene nach Geschlecht');
pruef(wv({ jahrgang: '1990', kader: ['2LLD'] }) === 'w' && wv({ jahrgang: '1990', kader: ['2LL Mixed'] }) === '' && wv({ kader: ['U13'] }) === 'w' && wv({}) === '', 'ohne Geschlecht: Damenkader weiblich, Mixed offen');
pruef(typeof call({ aktion: 'ich', token: mutter }).benutzer.widder === 'string', 'Profil liefert den Widder mit');
console.log('backend-y: ' + ok + ' Prüfungen ok');
