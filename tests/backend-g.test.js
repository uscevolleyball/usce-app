// Aufruf: node tests/backend-g.test.js backend/App.gs backend/Verein.gs backend/Kassa.gs
// 0.9.4: Kassier-Ansicht (Kassa), Buchung, Export, Camp-Zahlungen, offene Mitgliedsbeiträge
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
    ['Aktiv', 'Kassier', '---', 'Kassa Karl', 'karl@example.org', '', 'Kassier', 'Kassa Karl']]),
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
const zeileVon = (bl, fn) => bl.z.findIndex(z => z && fn(z)) + 1;

// 0.9.96: Liste nur mit Namen, Bankdaten je Person einzeln (wie die App beim Aufklappen)
const bankAntwort = () => {
  const kz = obmann['Trainer'].z.find((z) => z[3] === 'Kassa Karl'); kz[5] = 'DATEI-K';   // auch mit Trainerdatei gehört der Kassier nicht in die Liste
  const a = call({ aktion: 'kassaBank', token: karl });
  assert.ok(a.ok && a.personen.length, JSON.stringify(a)); assert.ok(a.personen.every((p) => /^name(,k)?$/.test(Object.keys(p).join()) && (!p.k || /^[0-9a-f]{24}$/.test(p.k))), 'Liste ohne Bankdaten'); assert.ok(a.personen.some((p) => p.k), 'Schlüssel zum Profilbild (0.9.98)'); assert.ok(!a.personen.some((p) => p.name === 'Kassa Karl') && call({ aktion: 'kassaBank', token: karl, name: 'Kassa Karl' }).fehler === 'EINGABE', 'Kassier ohne Trainer-Rolle steht nicht in der Liste (0.9.98)');
  kz[5] = '';
  return { ok: true, liste: a.personen.map((p) => { const d = call({ aktion: 'kassaBank', token: karl, name: p.name }); assert.ok(d.ok, JSON.stringify(d)); return { name: d.name, kontoinhaber: d.inhaber, bank: d.bank, iban: d.iban, bic: d.bic }; }) };
};
const eingang = (n, m) => obmann['Eingang'].z.find(z => z[0] === n && z[2] === m);
// Rollen
assert.strictEqual(call({ aktion: 'kassa', token: toni }).fehler, 'ROLLE');
assert.strictEqual(call({ aktion: 'kassaBank', token: sepp }).fehler, 'ROLLE');
let r = call({ aktion: 'kassa', token: basti });
assert.ok(r.ok, JSON.stringify(r));
assert.strictEqual(r.kannUeberweisen, false, 'Obmann liest nur');
assert.strictEqual(r.monate.length, 12); assert.strictEqual(r.monate[0].monat, 9);
const seb = r.trainer.find(t => t.name === 'Ibertsberger Sebastian');
assert.deepStrictEqual(seb.zellen['2026-10'], { status: 'freigegeben', summe: 557.5 });
assert.deepStrictEqual(seb.zellen['2026-9'], { status: 'überwiesen', summe: 400 });
assert.deepStrictEqual(r.budget.gruppen.kopf.slice(0, 3), ['Gruppe', 'SOLL Einnahmen', 'SOLL Ausgaben']);
assert.strictEqual(r.budget.gruppen.zeilen.length, 2); assert.strictEqual(r.budget.gruppen.summe[0], 'Summe Verein');
assert.deepStrictEqual(r.budget.monate.kopf, ['Monat', 'Gesamtstunden', 'Trainerkosten (lt. Kalender)', 'Sponsoren']);
assert.strictEqual(r.budget.monate.summe[0], 'Summe Saison'); assert.ok(/^Stand/.test(r.budget.stand));
{ const rk = call({ aktion: "kassa", token: karl }); assert.strictEqual(rk.kannUeberweisen, true, JSON.stringify(rk).slice(0, 300)); }
assert.strictEqual(call({ aktion: 'kassaUeberweisen', token: basti, liste: [{ name: 'Bammer Philipp', jahr: 2026, monat: 10 }] }).fehler, 'ROLLE', 'Obmann hakt nicht ab');

// Überweisen
mails.length = 0; pushes.length = 0;
r = call({ aktion: 'kassaUeberweisen', token: karl, liste: [{ name: 'Ibertsberger Sebastian', jahr: 2026, monat: 10 }, { name: 'Bammer Philipp', jahr: 2026, monat: 10 },
  { name: 'Ibertsberger Sebastian', jahr: 2026, monat: 11 }, { name: 'Ibertsberger Sebastian', jahr: 2026, monat: 9 }] });
assert.ok(r.ok, JSON.stringify(r));
assert.strictEqual(eingang('Ibertsberger Sebastian', 10)[3], 'überwiesen'); assert.strictEqual(eingang('Bammer Philipp', 10)[3], 'überwiesen');
assert.strictEqual(eingang('Ibertsberger Sebastian', 11)[3], 'übermittelt', 'übermittelt bleibt');
assert.ok(S['Übermittlungen'].z[2][9] instanceof Date, 'Trainerdatei Spalte J'); assert.ok(P['Übermittlungen'].z[2][9] instanceof Date);
assert.ok(/2 als überwiesen/.test(r.text) && /November 2026: Status „übermittelt“/.test(r.text), r.text);
assert.deepStrictEqual(mails.map(m => m.to).sort(), ['basti@example.org', 'basti@example.org', 'philipp@example.org', 'philipp@example.org'], 'Trainer:in + Obmann');
assert.ok(pushes.some(p => p.titel === 'PRAE überwiesen (2)'));
mails.length = 0;
r = call({ aktion: 'kassaUeberweisen', token: karl, liste: [{ name: 'Bammer Philipp', jahr: 2026, monat: 10 }] });
assert.ok(r.ok && /Nichts Neues/.test(r.text) && mails.length === 0, 'doppelt = nichts');

// Push an Kassier bei Freigabe
pushes.length = 0;
ctx.appKassaFreigabePush_(ctx.SpreadsheetApp.openById('19Y8WkWG_3q2gkTK2r_5xdyY40YGnw3jGu3Sb8MopUdc'), 'Bammer Philipp', 2026, 11, 120);
assert.deepStrictEqual(pushes[0].an, ['karl@example.org']); assert.ok(/Bammer Philipp · November 2026 · 120,00 €/.test(pushes[0].text));

// PDFs: gespeichertes PDF (App-PRAE) wird genommen, kaputte Übermittlung landet bei fehler
const pdf = ctx.DriveApp.getRootFolder().createFile(blobVon([37, 80], 'application/pdf', 'x.pdf'));
ctx.appPraeZeileSchreiben_(ctx.SpreadsheetApp.openById('19Y8WkWG_3q2gkTK2r_5xdyY40YGnw3jGu3Sb8MopUdc'), 'Ibertsberger Sebastian', 'basti@example.org', 2026, 10, { 'Status': 'freigegeben', 'PDF (Datei-ID)': pdf.getId() });
r = call({ aktion: 'kassaPdfs', token: basti, jahr: 2026, monat: 10 });
assert.ok(r.ok, JSON.stringify(r));
assert.strictEqual(r.anzahl, 1); assert.deepStrictEqual(r.fehler, ['Bammer Philipp']);
assert.strictEqual(JSON.stringify(zips[zips.length - 1]), JSON.stringify(['10.2026_PRAE_Ibertsberger_Sebastian.pdf']));
assert.strictEqual(call({ aktion: 'kassaPdfs', token: basti, jahr: 2026, monat: 12 }).fehler, 'STATUS');

// Belege je Person
r = call({ aktion: 'kassaBelege', token: karl });
const pb = r.personen.find(p => p.name === 'Ibertsberger Sebastian');
assert.strictEqual(pb.belege.length, 1, 'nur letzte 13 Monate'); assert.strictEqual(pb.belege[0].id, 'BELEG_SEBASTIAN_0001');
r = call({ aktion: 'kassaBeleg', token: karl, name: 'Ibertsberger Sebastian', id: 'BELEG_SEBASTIAN_0001' });
assert.ok(r.ok && r.daten && r.mime === 'application/pdf', JSON.stringify(r));
assert.strictEqual(call({ aktion: 'kassaBeleg', token: karl, name: 'Ibertsberger Sebastian', id: 'FREMDE_DATEI_0000000000' }).fehler, 'EINGABE', 'nur Belege der Person');
r = call({ aktion: 'kassaBeleg', token: karl, name: 'Ibertsberger Sebastian' });
assert.ok(r.ok && r.zip && r.anzahl === 1);

// Bankdaten
r = bankAntwort();
const bs = r.liste.find(p => p.name === 'Ibertsberger Sebastian');
assert.strictEqual(bs.iban, 'AT611904300234573201'); assert.strictEqual(bs.bic, 'BKAUATWW');
assert.strictEqual(r.liste.find(p => p.name === 'Bammer Philipp').iban, '');
assert.strictEqual(bs.kontoinhaber, 'Sebastian Ibertsberger', 'Kontoinhaber = Name des Zugangs');

// 0.9.65: Trainer:innen tragen ihre Bankdaten im Profil ein, lesen darf sie nur der Kassier
{
  const bank = (email) => bankAntwort().liste.find((p) => p.name === email);
  const PropsAlle = () => Object.keys(props).filter((k) => /^BANK_/.test(k) && props[k]), eigene = PropsAlle();
  assert.strictEqual(call({ aktion: 'kassaBank', token: philipp }).fehler, 'ROLLE', 'Obmann sieht keine Bankdaten');
  assert.strictEqual(call({ aktion: 'kassaBank', token: basti }).fehler, 'ROLLE', 'Obmann/Trainer sieht keine fremden Bankdaten');
  assert.strictEqual(call({ aktion: 'kassaBank', token: basti, ansicht: 'kassier' }).fehler, 'ROLLE', 'auch nicht über die Kassier-Ansicht');
  assert.strictEqual(call({ aktion: 'kassaBank', token: basti, ansicht: 'kassier', name: 'Bammer Philipp' }).fehler, 'ROLLE', 'auch nicht einzeln'); assert.strictEqual(call({ aktion: 'kassaBank', token: karl, name: 'Gibt Es Nicht' }).fehler, 'EINGABE');
  assert.strictEqual(call({ aktion: 'bankdaten', token: sepp }).fehler, 'ROLLE'); assert.strictEqual(call({ aktion: 'bankdatenSpeichern', token: sepp, bank: 'X', iban: 'AT611904300234573201' }).fehler, 'ROLLE', 'Spieler nicht');
  let x = call({ aktion: 'bankdaten', token: basti });
  assert.deepStrictEqual(x, { ok: true, inhaber: 'Sebastian Ibertsberger', bank: '', iban: 'AT611904300234573201', bic: 'BKAUATWW' }, 'bisherige Stammdaten vorausgefüllt');
  const sp = (d) => call(Object.assign({ aktion: 'bankdatenSpeichern', token: basti }, d));
  assert.strictEqual(sp({ bank: 'Testbank', iban: 'AT611904300234573202' }).fehler, 'EINGABE', 'Prüfziffer'); assert.strictEqual(sp({ bank: 'Testbank', iban: 'AT6119043002345732' }).fehler, 'EINGABE', 'zu kurz');
  assert.strictEqual(sp({ iban: 'AT611904300234573201' }).fehler, 'EINGABE', 'Bank fehlt'); assert.strictEqual(sp({ bank: 'T', iban: 'AT611904300234573201', bic: 'XX' }).fehler, 'EINGABE', 'BIC falsch');
  assert.strictEqual(S['Stammdaten'].zelle(3, 2), 'AT61 1904 3002 3457 3201', 'Fehler ändern nichts');
  assert.ok(sp({ bank: '=Testbank', iban: 'de89 3704 0044 0532 0130 00', bic: 'cobadeff' }).ok);
  assert.deepStrictEqual(S['Stammdaten'].z.slice(2, 5), [['IBAN', 'DE89370400440532013000'], ['BIC', 'COBADEFF'], ['Name der Bank', 'Testbank']], 'steht in der Trainerdatei');
  assert.ok(sp({ bank: 'Testbank', iban: 'AT611904300234573201', bic: '' }).ok, 'BIC freiwillig'); assert.strictEqual(S['Stammdaten'].z.length, 5, 'keine zweite Zeile');
  assert.deepStrictEqual(bank('Ibertsberger Sebastian'), { name: 'Ibertsberger Sebastian', kontoinhaber: 'Sebastian Ibertsberger', bank: 'Testbank', iban: 'AT611904300234573201', bic: '' });
  assert.deepStrictEqual(PropsAlle(), eigene, 'mit Trainerdatei keine Zwischenablage');
  // neu als Trainer:in, noch ohne Trainerdatei: Karte geht sofort, Daten wandern später in die Datei
  const zs = zeileVon(B, (z) => z[2] === 'sepp@example.org'), rolle = B.zelle(zs, 4), datei = B.zelle(zs, 5), name = B.zelle(zs, 2);
  B.setze(zs, 4, 'Spieler, Trainer'); B.setze(zs, 5, ''); assert.ok(call({ aktion: 'neuLesen', token: basti }).ok);
  assert.strictEqual(bank(name).iban, '', 'steht sofort in der Liste');
  assert.ok(call({ aktion: 'bankdatenSpeichern', token: sepp, bank: 'Seppbank', iban: 'AT611904300234573201' }).ok);
  assert.strictEqual(call({ aktion: 'bankdaten', token: sepp }).bank, 'Seppbank'); assert.strictEqual(bank(name).iban, 'AT611904300234573201');
  const neu = blatt([['Feld', 'Wert'], ['Familien- und Vorname', name], ['IBAN', ''], ['BIC', '']]);
  ctx.appBankUebernehmen_({ email: 'sepp@example.org' }, { getSheetByName: () => neu });
  assert.strictEqual(neu.zelle(3, 2), 'AT611904300234573201'); assert.strictEqual(call({ aktion: 'bankdaten', token: sepp }).iban, '', 'Zwischenablage geleert');
  // alles leer = löschen
  assert.ok(call({ aktion: 'bankdatenSpeichern', token: sepp, bank: 'Seppbank', iban: 'AT611904300234573201' }).ok); assert.ok(/gelöscht/.test(call({ aktion: 'bankdatenSpeichern', token: sepp }).text));
  assert.strictEqual(call({ aktion: 'bankdaten', token: sepp }).iban, '');
  B.setze(zs, 4, rolle); B.setze(zs, 5, datei); call({ aktion: 'neuLesen', token: basti });
  ['person', 'profil', 'ich'].forEach((k) => assert.ok(!JSON.stringify(call({ aktion: k, token: basti })).includes('AT611904300234573201'), k + ' ohne Bankdaten'));
}

// 0.9.55: Sheets-API-Attrappe – liest die Trainerdateien „gleichzeitig“; openById auf Trainerdateien wird gezählt
function sheetsApi(ctx, nurFehler) {
  const o = ctx.SpreadsheetApp.openById.bind(ctx.SpreadsheetApp), z = { einzeln: 0, aufrufe: 0, zurueck: () => { ctx.SpreadsheetApp.openById = o; delete ctx.UrlFetchApp.fetchAll; } };
  ctx.SpreadsheetApp.openById = (id) => { if (id !== '19Y8WkWG_3q2gkTK2r_5xdyY40YGnw3jGu3Sb8MopUdc') z.einzeln++; return o(id); };
  ctx.UrlFetchApp.fetchAll = (l) => l.map((q) => {
    z.aufrufe++;
    const antw = (code, d) => ({ getResponseCode: () => code, getContentText: () => JSON.stringify(d) });
    if (nurFehler) return antw(429, {});
    const id = decodeURIComponent(/spreadsheets\/([^?]+)/.exec(q.url)[1]), [blatt, von] = decodeURIComponent(/ranges=([^&]+)/.exec(q.url)[1]).split('!'), ab = Number(/\d+/.exec(von)[0]);
    let s; try { s = o(id).getSheetByName(blatt); } catch (x) { return antw(404, {}); }
    if (!s) return antw(400, { error: { message: 'Unable to parse range: ' + blatt } });
    const n = s.getLastRow() - ab + 1; if (n < 1) return antw(200, { sheets: [{ data: [{}] }] });
    const w = s.getRange(ab, 1, n, Math.min(s.getLastColumn(), 10)).getValues(), f = s.getRange(ab, 1, n, Math.min(s.getLastColumn(), 10)).getFormulas ? s.getRange(ab, 1, n, Math.min(s.getLastColumn(), 10)).getFormulas() : [];
    const zelle = (v, fo) => { const c = {}; if (v && typeof v.getTime === 'function') c.effectiveValue = { numberValue: Math.round((Date.UTC(v.getFullYear(), v.getMonth(), v.getDate(), v.getHours(), v.getMinutes(), v.getSeconds()) - Date.UTC(1899, 11, 30)) / 1000) / 86400 }; else if (typeof v === 'number') c.effectiveValue = { numberValue: v }; else if (typeof v === 'boolean') c.effectiveValue = { boolValue: v }; else if (v !== '' && v != null) c.effectiveValue = { stringValue: String(v) }; if (fo) c.userEnteredValue = { formulaValue: fo }; return c; };
    return antw(200, { sheets: [{ data: [{ rowData: w.map((r, i) => ({ values: r.map((v, j) => zelle(v, (f[i] || [])[j])) })) }] }] });
  });
  return z;
}
const ohneStand = (r) => JSON.stringify(Object.assign({}, r, { stand: '' })).replace(/(T\d\d:\d\d:\d\d)\.\d{3}Z/g, '$1Z');
{
  const belegeAlt = ohneStand(call({ aktion: 'kassaBelege', token: karl, neu: true }));
  let z = sheetsApi(ctx);
  assert.strictEqual(ohneStand(call({ aktion: 'kassaBelege', token: karl, neu: true })), belegeAlt, 'Belege gleich wie beim Einzellesen');
  assert.ok(z.aufrufe >= 1 && z.einzeln === 0, 'keine Trainerdatei einzeln geöffnet: ' + z.einzeln); z.zurueck();
  z = sheetsApi(ctx, true);
  assert.strictEqual(ohneStand(call({ aktion: 'kassaBelege', token: karl, neu: true })), belegeAlt, 'Sheets API überlastet → wie früher');
  assert.ok(z.einzeln > 0); z.zurueck();
}

// Buchung
r = call({ aktion: 'kassaGruppen', token: karl });
assert.deepStrictEqual(r.gruppen.map(({ gruppe, bezeichnung, einnahmen, ausgaben, ausTeile, felder }) => ({ gruppe, bezeichnung, einnahmen, ausgaben, ausTeile, felder: felder.map(f => f.name) })),
  [{ gruppe: 'Sponsoren', bezeichnung: 'Sponsor / Firma', einnahmen: true, ausgaben: true, ausTeile: false, felder: ['Art', 'Status'] }], JSON.stringify(r));
// 0.9.5: Buchung nur über Antrag (Obmann) + Bestätigung (Kassier); direkt buchen nur Admin
assert.strictEqual(call({ aktion: 'kassaBuchung', token: karl, gruppe: 'Sponsoren', datum: '2026-12-01', betrag: '50', art: 'einnahme', bezeichnung: 'X' }).fehler, 'ROLLE', 'Kassier bucht nicht direkt');
assert.strictEqual(call({ aktion: 'kassaBuchung', token: basti, gruppe: 'Sponsoren', datum: '2026-12-01', betrag: '50', art: 'einnahme', bezeichnung: 'X' }).fehler, 'ROLLE', 'Obmann bucht nicht direkt');
assert.strictEqual(call({ aktion: 'antragStellen', token: karl, gruppe: 'Sponsoren', datum: '2026-12-01', betrag: '50', art: 'einnahme', bezeichnung: 'X' }).fehler, 'ROLLE', 'Kassier stellt keine Anträge');
assert.strictEqual(call({ aktion: 'antragStellen', token: basti, gruppe: 'Sponsoren', datum: '2026-12-01', betrag: '0', art: 'einnahme', bezeichnung: 'X' }).fehler, 'EINGABE');
assert.strictEqual(call({ aktion: 'antragStellen', token: basti, gruppe: 'Gibtsnicht', datum: '2026-12-01', betrag: '5', art: 'einnahme', bezeichnung: 'X' }).fehler, 'EINGABE');
pushes.length = 0;
r = call({ aktion: 'antragStellen', token: basti, gruppe: 'Sponsoren', datum: '2026-12-01', betrag: '1.250,50', art: 'einnahme', bezeichnung: 'Raiffeisen', notiz: 'Dressen',
  name: 'foto.jpg', mime: 'image/jpeg', daten: Buffer.from([255, 216, 255, 224]).toString('base64') });
assert.ok(r.ok && r.id === 'A0001', JSON.stringify(r));
assert.ok(!FIN.zelle(24, 2), 'vor Bestätigung nichts gebucht');
assert.ok(pushes.some(p => p.an.includes('karl@example.org') && /Neuer Antrag A0001/.test(p.titel)), JSON.stringify(pushes));
assert.ok(Object.values(drive).some(f => (f.ordner || '').endsWith('Kassa Belege/2026/12 Dezember')), 'Beleg im Drive');
r = call({ aktion: 'antraege', token: karl });
assert.ok(r.ok && r.kannEntscheiden && !r.kannStellen && r.liste.length === 1 && r.liste[0].status === 'Offen' && r.liste[0].betrag === 1250.5, JSON.stringify(r));
assert.strictEqual(r.liste[0].email, undefined, 'keine E-Mail in der Liste');
r = call({ aktion: 'antraege', token: basti });
assert.ok(r.ok && !r.kannEntscheiden && r.kannStellen && r.liste[0].eigener, JSON.stringify(r));
assert.strictEqual(call({ aktion: 'antraege', token: toni }).fehler, 'ROLLE');
assert.strictEqual(call({ aktion: 'antragEntscheiden', token: basti, id: 'A0001', entscheidung: 'ja' }).fehler, 'ROLLE', 'Obmann bestätigt nicht selbst');
pushes.length = 0;
r = call({ aktion: 'antragEntscheiden', token: karl, id: 'A0001', entscheidung: 'ja' });
assert.ok(r.ok && /Zeile 24/.test(r.text), JSON.stringify(r));
assert.strictEqual(FIN.zelle(24, 2), 'Raiffeisen'); assert.strictEqual(FIN.zelle(24, 4), 1250.5); assert.strictEqual(FIN.zelle(24, 5), '');
assert.ok(FIN.zelle(24, 1) instanceof Date); assert.ok(/Dressen · Antrag A0001 von .* · bestätigt von Kassa Karl · Beleg/.test(FIN.zelle(24, 7)), FIN.zelle(24, 7));
assert.ok(pushes.some(p => p.an.includes('basti@example.org') && p.titel === 'Antrag bestätigt'), JSON.stringify(pushes));
assert.strictEqual(call({ aktion: 'antragEntscheiden', token: karl, id: 'A0001', entscheidung: 'ja' }).fehler, 'STATUS', 'nicht doppelt buchen');
r = call({ aktion: 'antragStellen', token: basti, gruppe: 'Sponsoren', datum: '2026-12-02', betrag: '20', art: 'ausgabe', bezeichnung: 'Blumen' });
assert.strictEqual(r.id, 'A0002');
r = call({ aktion: 'antragEntscheiden', token: karl, id: 'A0002', entscheidung: 'ja', kommentar: 'passt' });
// 0.9.48: volle Tabelle → Zeile VOR der letzten einfügen, damit Summen und SOLL/IST-Formeln mitwachsen
assert.ok(r.ok && /Zeile 24/.test(r.text) && FIN_ENDE.n === 25, 'Tabelle verlängert: ' + r.text);
assert.strictEqual(FIN.zelle(24, 5), 20); assert.strictEqual(FIN.zelle(25, 2), 'Raiffeisen');
r = call({ aktion: 'antragStellen', token: basti, gruppe: 'Sponsoren', datum: '2026-12-03', betrag: '900', art: 'ausgabe', bezeichnung: 'Bus Turnier' });
assert.strictEqual(call({ aktion: 'antragEntscheiden', token: karl, id: 'A0003', entscheidung: 'nein' }).fehler, 'EINGABE', 'Ablehnung braucht Kommentar');
pushes.length = 0;
assert.ok(call({ aktion: 'antragEntscheiden', token: karl, id: 'A0003', entscheidung: 'nein', kommentar: 'zu teuer, reden wir' }).ok);
assert.ok(pushes.some(p => p.titel === 'Antrag abgelehnt' && /zu teuer/.test(p.text)));
assert.ok(!FIN.zelle(26, 2), 'Abgelehnt wird nicht gebucht');
r = call({ aktion: 'antragStellen', token: basti, gruppe: 'Sponsoren', datum: '2026-12-04', betrag: '30', art: 'ausgabe', bezeichnung: 'Pokale' });
assert.strictEqual(call({ aktion: 'antragEntscheiden', token: karl, id: 'A0004', entscheidung: 'zurueck' }).fehler, 'ROLLE');
assert.ok(call({ aktion: 'antragEntscheiden', token: basti, id: 'A0004', entscheidung: 'zurueck' }).ok);
r = call({ aktion: 'antraege', token: karl });
assert.deepStrictEqual(r.liste.map(x => x.id + ':' + x.status).sort(), ['A0001:Bestätigt', 'A0002:Bestätigt', 'A0003:Abgelehnt', 'A0004:Zurückgezogen']);
assert.strictEqual(r.liste.find(x => x.id === 'A0003').kommentar, 'zu teuer, reden wir');
const sp0 = ctx.Sheets; ctx.Sheets = undefined;
assert.strictEqual(call({ aktion: 'kassaGruppen', token: karl }).fehler, 'DIENST'); ctx.Sheets = sp0;

// Export
r = call({ aktion: 'kassaExport', token: basti, art: 'saison' });
assert.ok(r.ok && r.csv.charCodeAt(0) === 0xfeff, JSON.stringify(r).slice(0, 200));
const zl = r.csv.slice(1).split('\r\n');
assert.strictEqual(zl[0], 'Art;Datum;Gruppe;Bezeichnung;Einnahmen €;Ausgaben €;Status;Notiz');
assert.ok(zl.includes('PRAE;Oktober 2026;Trainergehalt;Bammer Philipp;;300,00;überwiesen;'), zl.join('\n'));
assert.ok(zl.some(z => /^Buchung;05\.10\.2026;Sponsoren;Bäcker;500,00;;bezahlt;$/.test(z)), zl.join('\n'));
assert.ok(zl.some(z => /^Buchung;01\.12\.2026;Sponsoren;Raiffeisen;1250,50;/.test(z)));
r = call({ aktion: 'kassaExport', token: basti, art: 'monat', jahr: 2026, monat: 10 });
assert.ok(!/Raiffeisen/.test(r.csv) && /Bäcker/.test(r.csv));
r = call({ aktion: 'kassaExport', token: basti, art: 'saison', belege: true });
assert.ok(r.ok && r.anzahl >= 2, JSON.stringify(r).slice(0, 300));

// Camp
r = call({ aktion: 'kassaCamp', token: karl });
assert.deepStrictEqual(r.liste.map(x => x.name), ['Anna Berger']); assert.strictEqual(r.eckdaten.anzahlung, '100 €'); assert.strictEqual(r.kannSetzen, false, 'Kassier sieht Camp nur');
assert.strictEqual(call({ aktion: 'kassaCamp', token: basti }).kannSetzen, true, 'Obmann hakt Camp ab');
assert.strictEqual(call({ aktion: 'kassaCampSetzen', token: toni, id: 'M0001', feld: 'anzahlung', wert: true }).fehler, 'ROLLE');
assert.strictEqual(call({ aktion: 'kassaCampSetzen', token: karl, id: 'M0001', feld: 'anzahlung', wert: true }).fehler, 'ROLLE', 'Kassier hakt Camp nicht ab');
assert.strictEqual(call({ aktion: 'kassaCampSetzen', token: basti, id: 'M0002', feld: 'anzahlung', wert: true }).fehler, 'EINGABE', 'nicht angemeldet');
assert.ok(call({ aktion: 'kassaCampSetzen', token: basti, id: 'M0001', feld: 'anzahlung', wert: true }).ok);
assert.strictEqual(ML.zelle(5, 17), true);

// Offene Mitgliedsbeiträge (Obmann)
assert.strictEqual(call({ aktion: 'beitraegeOffen', token: karl }).fehler, 'ROLLE');
r = call({ aktion: 'beitraegeOffen', token: basti });
assert.deepStrictEqual(r.liste.map(x => [x.name, x.offen]), [['Ida Iller', 140]], JSON.stringify(r));
assert.strictEqual(r.liste[0].email, undefined, 'keine E-Mail-Adressen in der Antwort');
mails.length = 0;
r = call({ aktion: 'beitraegeVorschau', token: basti, ids: ['M0002'] });
assert.ok(r.ok && r.mails.length === 1, JSON.stringify(r));
assert.strictEqual(r.mails[0].an, 'ida@example.org'); assert.ok(/140,00 €/.test(r.mails[0].text) && /AT00 1111/.test(r.mails[0].text), r.mails[0].text);
assert.strictEqual(mails.length, 0, 'Vorschau sendet nichts');
assert.strictEqual(call({ aktion: 'beitraegeSenden', token: karl, ids: ['M0002'] }).fehler, 'ROLLE');
r = call({ aktion: 'beitraegeSenden', token: basti, ids: ['M0002'], text: 'Hallo Ida, bitte überweisen.' });
assert.ok(r.ok && mails.length === 1 && mails[0].to === 'ida@example.org' && mails[0].body === 'Hallo Ida, bitte überweisen.', JSON.stringify(mails));
assert.ok(call({ aktion: 'beitraegeVorschau', token: basti, ids: ['M0002'] }).mails[0].zuletzt, 'Datum der letzten Erinnerung');
assert.strictEqual(call({ aktion: 'beitraegeSenden', token: basti, ids: ['M0001'] }).fehler, 'STATUS', 'nichts offen → nichts senden');
// 0.9.5: Obmann hakt Camp ab, bucht aber nicht direkt
assert.ok(call({ aktion: 'kassa', token: basti }).ok, 'Obmann liest die Kassa');
assert.ok(call({ aktion: 'kassaCampSetzen', token: basti, id: 'M0001', feld: 'rest', wert: true }).ok);

// 0.9.5: Admin hat jede Rolle (inkl. überwiesen), Obmann nicht
assert.ok(ctx.appHatRolle_({ rollen: ['admin'] }, 'kassier') && ctx.appKassaUeberweisenDarf_({ rollen: ['admin'] }), 'Admin darf überweisen');
assert.ok(!ctx.appKassaUeberweisenDarf_({ rollen: ['obmann', 'trainer'] }) && ctx.appKassaLesen_({ rollen: ['obmann'] }), 'Obmann liest, hakt nicht ab');
assert.ok(ctx.APP_ROLLEN.indexOf('admin') >= 0, 'Rolle admin wird aus App-Benutzer gelesen');
// 0.9.6: Trainergehalt (Tab Finanzen)
[[2, 1, 'Trainer-Rolle'], [2, 2, 'Stundensatz'], [2, 3, 'Turniertag'], [3, 1, 'Instruktor'], [3, 2, 15], [3, 3, 50], [4, 1, 'Assitent'], [4, 2, 5], [4, 3, 25],
 [13, 1, 'Kader'], [13, 2, 'Bonus / h'], [13, 3, 'bezahlt'], [14, 1, 'Minivolleys'], [14, 2, 5], [14, 3, true], [15, 1, 'Hobby Mixed'], [15, 2, 0], [15, 3, false]].forEach(x => FIN.setze(x[0], x[1], x[2]));
r = call({ aktion: 'trainergehalt', token: basti });
assert.ok(r.ok && r.kannAendern, JSON.stringify(r));
assert.deepStrictEqual(r.rollen.map(x => [x.zeile, x.rolle, x.stundensatz, x.turniertag]), [[3, 'Instruktor', 15, 50], [4, 'Assitent', 5, 25], [0, 'Trainer', 0, 0]]);
assert.deepStrictEqual(r.kader.map(x => [x.kader, x.bonus, x.bezahlt]), [['Minivolleys', 5, true], ['Hobby Mixed', 0, false], ['KF+', 5, true]]);   // 0.9.137: KF+ immer dabei
assert.strictEqual(call({ aktion: 'trainergehalt', token: karl }).fehler, 'ROLLE');
assert.strictEqual(call({ aktion: 'trainergehaltSpeichern', token: basti, art: 'rolle', zeile: 3, name: 'Assitent', feld: 'stundensatz', wert: '20' }).fehler, 'STATUS', 'Name passt nicht zur Zeile');
assert.strictEqual(call({ aktion: 'trainergehaltSpeichern', token: basti, art: 'rolle', zeile: 3, name: 'Instruktor', feld: 'stundensatz', wert: 'abc' }).fehler, 'EINGABE');
r = call({ aktion: 'trainergehaltSpeichern', token: basti, art: 'rolle', zeile: 3, name: 'Instruktor', feld: 'stundensatz', wert: '17,50' });
assert.ok(r.ok && FIN.zelle(3, 2) === 17.5, JSON.stringify(r));
assert.ok(call({ aktion: 'trainergehaltSpeichern', token: basti, art: 'kader', zeile: 15, name: 'Hobby Mixed', feld: 'bezahlt', wert: true }).ok);
assert.strictEqual(FIN.zelle(15, 3), true);
r = call({ aktion: 'trainergehalt', token: rita, ansicht: 'obmann' });
assert.ok(r.ok && !r.kannAendern, 'Vorstand liest Trainergehalt');
assert.strictEqual(call({ aktion: 'trainergehaltSpeichern', token: rita, ansicht: 'obmann', art: 'kader', zeile: 15, name: 'Hobby Mixed', feld: 'bezahlt', wert: false }).fehler, 'ROLLE', 'Vorstand ändert nicht');

// 0.9.7: PRAE-Stände als News für die Trainer:in (7 Tage)
ctx.appPraeZeileSchreiben_(ctx.SpreadsheetApp.openById('19Y8WkWG_3q2gkTK2r_5xdyY40YGnw3jGu3Sb8MopUdc'), 'Ibertsberger Sebastian', 'basti@example.org', 2026, 11,
  { 'Status': 'freigegeben', 'Übermittelt am': new Date(Date.now() - 2 * 864e5), 'Entschieden am': new Date(Date.now() - 864e5) });
ctx.appPraeZeileSchreiben_(ctx.SpreadsheetApp.openById('19Y8WkWG_3q2gkTK2r_5xdyY40YGnw3jGu3Sb8MopUdc'), 'Ibertsberger Sebastian', 'basti@example.org', 2026, 9,
  { 'Status': 'überwiesen', 'Übermittelt am': new Date(Date.now() - 30 * 864e5), 'Entschieden am': new Date(Date.now() - 20 * 864e5), 'Erledigt am': new Date(Date.now() - 10 * 864e5) });
r = call({ aktion: 'news', token: basti, ansicht: 'trainer' });
const pn = r.news.filter(n => n.art === 'prae').map(n => n.titel);
assert.ok(pn.includes('PRAE November 2026 übermittelt') && pn.includes('PRAE November 2026 freigegeben'), JSON.stringify(pn));
assert.ok(!pn.some(t => /September/.test(t)), 'älter als 7 Tage verschwindet');
assert.strictEqual(r.news[0].art, 'prae', 'PRAE-Meldungen ganz oben');
assert.strictEqual(pn[0], 'PRAE November 2026 freigegeben', 'neueste zuerst');
assert.ok(!call({ aktion: 'news', token: basti, ansicht: 'obmann' }).news.some(n => n.art === 'prae'), 'nur Ansicht Trainer:in');

// 0.9.6: Vorstand sieht die Obmann-Ansicht nur
assert.ok(call({ aktion: 'beitraegeOffen', token: rita, ansicht: 'obmann' }).ok, 'Vorstand liest offene Beiträge');
r = call({ aktion: 'antraege', token: rita, ansicht: 'obmann' });
assert.ok(r.ok && !r.kannStellen && !r.kannEntscheiden, 'Vorstand liest Anträge, stellt keine');
assert.strictEqual(call({ aktion: 'beitraegeOffen', token: rita, ansicht: 'trainer' }).fehler, 'ROLLE', 'nur in der Ansicht Obmann');
assert.strictEqual(call({ aktion: 'beitraegeSenden', token: rita, ansicht: 'obmann', ids: ['M0002'] }).fehler, 'ROLLE', 'Vorstand sendet nicht');
assert.strictEqual(call({ aktion: 'antragStellen', token: rita, ansicht: 'obmann', gruppe: 'Sponsoren', datum: '2026-12-05', betrag: '5', art: 'ausgabe', bezeichnung: 'X' }).fehler, 'ROLLE', 'Vorstand stellt keine Anträge');
assert.strictEqual(call({ aktion: 'kassaCampSetzen', token: rita, ansicht: 'obmann', id: 'M0001', feld: 'rest', wert: false }).fehler, 'ROLLE');
assert.strictEqual(call({ aktion: 'kassa', token: rita, ansicht: 'obmann' }).fehler, 'ROLLE', 'keine Kassier-Ansicht');
console.log('Backend 0.9.4/0.9.5 Kassa: alle Prüfungen bestanden');
