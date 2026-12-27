// Aufruf: node tests/backend-i.test.js backend/App.gs backend/Verein.gs backend/Kassa.gs
// 0.9.8: Abmeldepflicht mit Grund, Turnier-Zusagen, Anwesenheit, Buffet-Schichtplan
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

// ── Fixtures 0.9.8 ──
const TM = obmann['Termine'].z, BEN = obmann['App-Benutzer'], ZU = obmann['App-Zusagen'], JK = obmann['JK-Daten'];
const lk = (id, d, training = 'Leistungskader') => [id, d, 'Mo', '17:00', '19:00', training, 'U14 LK, U16 LK', 'MS Eugendorf', 'MSE', 'Bammer Philipp', '', 'geplant', '', '', 'Regel', '', ''];
TM.push(lk('lk0', plus(-6)), lk('lk1', plus(-2)), lk('lk2', plus(1)), lk('lk3', plus(3)), lk('f1', plus(-4), 'Ferientraining U14'));
BEN.z.push([true, 'Lang Lena', 'lena@example.org', 'Spieler', '', '', '', false, 'U14 LK', '', '', '']);
BEN.z.push([true, 'Moser Max', 'max@example.org', 'Spieler', '', '', '', false, 'U14 LK', 'M0011, M0012', '', '']);
BEN.z.push([true, 'Brunthaler Marianne', 'marianne@example.org', 'Vorstand, Trainer, Spieler, Buffet', '', '', '', false, '', '', '', '']);
ML.z.push(['Aktiv', true, 'Lena', 'Lang', 2012, '', 'U14 LK', '', 'lena@example.org', '', '', '', '', false, false, false, false, false, 'M0010', '']);
ML.z.push(['Aktiv', true, 'Max', 'Moser', 2012, '', 'U14 LK', '', 'max@example.org', '', '', '', '', false, false, false, false, false, 'M0011', '']);
ML.z.push(['Aktiv', true, 'Mia', 'Moser', 2013, '', 'U14 LK', '', 'max@example.org', '', '', '', '', false, false, false, false, false, 'M0012', '']);
ML.z.push(['Aktiv', true, 'Ulli', 'Ulrich', 2010, '', 'U16 LK', '', 'ulli@example.org', '', '', '', '', false, false, false, false, false, 'M0013', '']);   // 0.9.40: anderes Team im selben Training
const jkZeile = d => JK.z.findIndex(r => r[0] === wt(d));
JK.z[jkZeile(plus(-1))] = [wt(plus(-1)), 'U14 LK', 'Cup', ''];
JK.z[jkZeile(plus(5))] = [wt(plus(5)), 'U14 LK', 'Turnier', ''];
JK.z[jkZeile(plus(12))] = [wt(plus(12)), 'Kleinfeld', 'EUG2', ''];
// vergangene Antworten (8 Spalten wie der bestehende Tab)
ZU.z.push(['lk1', de(plus(-2)), 'Leistungskader', 'Lang Lena', 'lena@example.org', 'zu', '', new Date()]);
ZU.z.push(['lk1', de(plus(-2)), 'Leistungskader', 'Moser Max', 'max@example.org', 'ab', '', new Date(), 'krank']);
ZU.z.push(['lk1', de(plus(-2)), 'Leistungskader', 'Ulrich Ulli', 'ulli@example.org', 'zu', '', new Date()]);
ZU.z.push(['lk1', de(plus(-2)), 'Leistungskader', 'Gast Gerda', 'gerda@example.org', 'zu', '', new Date()]);   // ohne Memberlist, gemeinsames Training
ZU.z.push(['f1', de(plus(-4)), 'Ferientraining U14', 'Lang Lena', 'lena@example.org', 'zu', '', new Date()]);
ZU.z.push(['T|' + iso(plus(-1)) + '|U14 LK', de(plus(-1)), 'Turnier: Cup', 'Lang Lena', 'lena@example.org', 'zu', '', new Date()]);
const lena = sitzung('lena@example.org'), max = sitzung('max@example.org'), marianne = sitzung('marianne@example.org');
let r, ok = 0;
const pruef = (bed, text) => { assert.ok(bed, text); ok++; };

// 1) Abmeldepflicht – 0.9.34: nicht mehr per Vereinsregel, sondern Trainingsregel „grund: true“ der Haupttrainer:in
props.TRAININGSREGELN = JSON.stringify({ 'Leistungskader': { min: 2, frist: 0, spaet: 3, grund: true } });
// 1) Abmeldepflicht
r = call({ aktion: 'zusage', token: lena, id: 'lk2', antwort: 'ab' });
pruef(r.fehler === 'EINGABE' && /Grund/.test(r.text), 'Pflicht: Absage ohne Grund abgelehnt');
r = call({ aktion: 'zusage', token: lena, id: 'lk2', antwort: 'ab', grund: 'sonstiges' });
pruef(r.fehler === 'EINGABE', 'Sonstiges braucht Text');
r = call({ aktion: 'zusage', token: lena, id: 'lk2', antwort: 'ab', grund: 'krank', kommentar: 'Fieber' });
pruef(r.ok && /Krank/.test(r.text), 'Absage mit Grund ok: ' + r.text);
const zeileLena = ZU.z.find(z => z[0] === 'lk2');
pruef(zeileLena[8] === 'krank' && zeileLena[6] === 'Fieber', 'Grund in Spalte I');
r = call({ aktion: 'zusage', token: sepp, id: 'k6', antwort: 'ab' });
pruef(r.ok, 'ohne Pflicht: Absage ohne Grund ok');
// 2) News: Haupttrainer:in sieht die Absage, Spieler:in die offene Pflicht-Antwort
r = call({ aktion: 'news', token: philipp, ansicht: 'trainer' });
const abs = r.news.filter(n => n.art === 'absage');
pruef(abs.length === 1 && abs[0].titel === 'Absage: Lang Lena' && /Krank: Fieber/.test(abs[0].text) && abs[0].termin === 'lk2' && r.news[0].art === 'absage', 'Absage-News oben: ' + JSON.stringify(abs));
r = call({ aktion: 'news', token: toni, ansicht: 'trainer' });
pruef(!r.news.some(n => n.art === 'absage'), 'andere Trainer:innen sehen keine Absage');
r = call({ aktion: 'news', token: max, ansicht: 'spieler' });
const pf = r.news.filter(n => n.art === 'pflicht').map(n => n.termin);
pruef(pf.join() === 'lk2,lk3', 'Pflicht-Hinweise für offene Trainings: ' + pf);
r = call({ aktion: 'news', token: lena, ansicht: 'spieler' });
pruef(r.news.filter(n => n.art === 'pflicht').map(n => n.termin).join() === 'lk3', 'beantwortete Trainings ohne Hinweis');
// 3) Termine: Pflicht-Flag, eigener Grund, Turnier-Zusage
r = call({ aktion: 'termine', token: lena, spieler: true, tage: 30 });
const t2 = r.termine.find(t => t.id === 'lk2'), tu = r.termine.find(t => t.id === 'T|' + iso(plus(5)) + '|U14 LK');
pruef(t2.pflicht && t2.meinGrund === 'krank' && t2.meineAntwort === 'ab', 'Termin mit Pflicht + Grund');
pruef(tu && tu.kannZusagen && tu.pflicht, 'Turnier zusagbar');
r = call({ aktion: 'zusage', token: lena, id: tu.id, antwort: 'ab' });
pruef(r.fehler === 'EINGABE', 'Turnier-Absage im Pflichtkader braucht Grund');
r = call({ aktion: 'zusage', token: lena, id: tu.id, antwort: 'zu' });
pruef(r.ok, 'Turnier zugesagt');
r = call({ aktion: 'zusage', token: sepp, id: tu.id, antwort: 'zu' });
pruef(r.fehler === 'ROLLE', 'fremder Kader darf nicht zusagen');
r = call({ aktion: 'zusage', token: lena, id: 'T|' + iso(plus(-1)) + '|U14 LK', antwort: 'zu' });
pruef(r.fehler === 'STATUS', 'vergangenes Turnier gesperrt');
r = call({ aktion: 'termine', token: philipp, tage: 30 });
const t2p = r.termine.find(t => t.id === 'lk2');
pruef(t2p.zusagen && t2p.zusagen.abText[0] === 'Lang Lena (Krank: Fieber)', 'Trainer sieht Grund: ' + JSON.stringify(t2p.zusagen));
// 4) Anwesenheit
r = call({ aktion: 'anwesenheit', token: philipp, ansicht: 'trainer' });
pruef(r.ok && r.kaderListe.some(k => k.name === 'U14 LK' && k.pflicht), 'Kaderliste Trainer: ' + JSON.stringify(r.kaderListe));
r = call({ aktion: 'anwesenheit', token: philipp, ansicht: 'trainer', kader: 'U14 LK' });
pruef(r.trainings === 2 && r.turniere === 1, 'zählt 2 Trainings (ohne Ferien, ohne Zukunft) und 1 Turnier: ' + r.trainings + '/' + r.turniere);
const P_ = n => r.personen.find(p => p.name === n);
pruef(JSON.stringify(P_('Lena Lang').tr) === '[1,0,0,1]' && JSON.stringify(P_('Lena Lang').tu) === '[1,0,0,0]', 'Lena: ' + JSON.stringify(P_('Lena Lang')));
pruef(JSON.stringify(P_('Max Moser').tr) === '[0,1,0,1]', 'Max krank: ' + JSON.stringify(P_('Max Moser')));
pruef(JSON.stringify(P_('Mia Moser').tr) === '[0,0,0,2]', 'Mia ohne Rückmeldung: ' + JSON.stringify(P_('Mia Moser')));
pruef(r.personen[0].name === 'Lena Lang', 'sortiert nach Teilnahme');
// 0.9.40: Verlauf je Person mit Absagegrund, neueste zuerst
const vMax = P_('Max Moser').verlauf.filter(v => v.f === 'tr');
pruef(vMax.length === 2 && vMax.some(v => v.a === 1 && /^Krank/.test(v.g)) && vMax.some(v => v.a === 3) && vMax[0].d >= vMax[1].d, 'Verlauf Max: ' + JSON.stringify(vMax));
pruef(P_('Lena Lang').verlauf.some(v => v.f === 'tu' && v.a === 0), 'Verlauf Lena enthält Turnier');
pruef(!r.personen.some(p => p.ohneListe || /Ulli|Gerda/.test(p.name)), 'nur Spieler:innen des Teams (U16 LK und Gast aus gemeinsamem Training nicht): ' + r.personen.map(p => p.name).join(', '));
// 0.9.58: alle Kader in einer Antwort, gleiche Zahlen wie einzeln
const einzeln = r, alleK = call({ aktion: 'anwesenheit', token: philipp, ansicht: 'trainer', alle: true });
pruef(alleK.ok && Object.keys(alleK.alle).join() === alleK.kaderListe.map(k => k.name).join(), 'alle Kader der Liste in einer Antwort: ' + Object.keys(alleK.alle));
{ const e = alleK.alle['U14 LK'], zahl = p => [p.name, p.tr, p.tu]; pruef(JSON.stringify(e.personen.map(zahl)) === JSON.stringify(einzeln.personen.map(zahl)) && e.trainings === 2 && e.turniere === 1 && e.termine.length === 3, 'gleiche Zahlen wie einzeln');
  const max = e.personen.find(p => p.name === 'Max Moser'); pruef(max.v.some(v => v[1] === 1 && /^Krank/.test(v[2])), 'Absagegrund dabei'); }
r = call({ aktion: 'anwesenheit', token: toni, ansicht: 'trainer', alle: true }); pruef(r.ok && !r.alle['U14 LK'], 'fremder Kader fehlt auch bei „alle“');
r = call({ aktion: 'anwesenheit', token: toni, ansicht: 'trainer', kader: 'U14 LK' });
pruef(r.fehler === 'ROLLE', 'fremder Kader gesperrt');
r = call({ aktion: 'anwesenheit', token: rita, ansicht: 'obmann', kader: 'Kleinfeld' });
pruef(r.ok && r.obmann, 'Vorstand liest Anwesenheit in der Obmann-Ansicht');
r = call({ aktion: 'anwesenheit', token: sepp, ansicht: 'spieler' });
pruef(r.fehler === 'ROLLE', 'Spieler:innen nicht');
// 5) Buffet
r = call({ aktion: 'buffet', token: marianne, ansicht: 'trainer' });
pruef(r.ok && r.orga && /Hallenaufbau/.test(r.vorlage.dienste) && r.turniere[iso(plus(12))].indexOf('Kleinfeld') >= 0, 'Orga bekommt Vorlage + Turniere');
const vorlage = r.vorlage;
r = call({ aktion: 'buffetSpeichern', token: marianne, datum: iso(plus(12)), team: 'Kleinfeld', anlass: 'Heimturnier', halle: 'VSE', dienste: vorlage.dienste, bring: vorlage.bring });
pruef(r.fehler === 'EINGABE' && /eigenes Turnier/.test(r.text), 'Team mit eigenem Turnier abgelehnt');
r = call({ aktion: 'buffetSpeichern', token: marianne, datum: iso(plus(12)), team: 'U14 LK', anlass: 'Turnier 3DLL', halle: 'VSE', dienste: 'vier Leute', bring: '' });
pruef(r.fehler === 'EINGABE' && /Nicht verstanden/.test(r.text), 'Zeilenformat geprüft');
r = call({ aktion: 'buffetSpeichern', token: rita, ansicht: 'obmann', datum: iso(plus(12)), team: 'U14 LK', dienste: vorlage.dienste });
pruef(r.fehler === 'ROLLE', 'Vorstand ohne Buffet-Rolle darf nicht anlegen');
r = call({ aktion: 'buffetSpeichern', token: marianne, datum: iso(plus(12)), team: 'U14 LK', anlass: 'Turnier 3DLL', halle: 'VSE', dienste: vorlage.dienste, bring: vorlage.bring });
pruef(r.ok && r.id === 'B0001', 'Buffet angelegt: ' + r.text);
r = call({ aktion: 'buffet', token: lena, ansicht: 'spieler' });
const bf = r.buffets[0];
pruef(r.buffets.length === 1 && bf.kannEintragen && bf.posten.length === 10 && !r.orga && !bf.kader, 'Spielerin sieht Plan ohne Kaderliste');
r = call({ aktion: 'buffetSpeichern', token: lena, art: 'eintragen', id: 'B0001', posten: 'Hallenaufbau · 09:00–10:00', name: 'Lena Lang' });
pruef(r.ok, 'selbst eingetragen: ' + r.text);
r = call({ aktion: 'buffetSpeichern', token: lena, art: 'eintragen', id: 'B0001', posten: 'Hallenaufbau · 09:00–10:00', name: 'Lena Lang' });
pruef(r.fehler === 'EINGABE', 'doppelt nicht');
r = call({ aktion: 'buffetSpeichern', token: lena, art: 'eintragen', id: 'B0001', posten: 'Bringen: Kuchen', name: 'Lena Lang', notiz: 'Cakepops' });
pruef(r.ok, 'Bringliste mit Notiz');
r = call({ aktion: 'buffetSpeichern', token: toni, art: 'eintragen', id: 'B0001', posten: 'Crepes · 10:00–Schluss', name: 'Toni' });
pruef(r.fehler === 'ROLLE', 'andere Teams nicht');
r = call({ aktion: 'buffetSpeichern', token: lena, art: 'eintragen', id: 'B0001', posten: 'Crepes · 10:00–Schluss', name: 'Lena Lang' });
r = call({ aktion: 'buffetSpeichern', token: max, art: 'eintragen', id: 'B0001', posten: 'Crepes · 10:00–Schluss', name: 'Max Moser' });
pruef(r.fehler === 'VOLL', '1x Crepes ist voll');
r = call({ aktion: 'termine', token: lena, spieler: true, tage: 30 });
const bt = r.termine.find(t => t.id === 'B|B0001');
pruef(bt && bt.typ === 'buffet' && bt.beginn === '09:00' && /Eingeteilt: Lena Lang: Hallenaufbau/.test(bt.hinweis), 'Kalendereintrag: ' + JSON.stringify(bt && bt.hinweis));
r = call({ aktion: 'news', token: max, ansicht: 'spieler' });
pruef(r.news.some(n => n.art === 'buffet' && n.buffet === 'B0001'), 'Startseiten-Hinweis fürs Team');
r = call({ aktion: 'news', token: toni, ansicht: 'trainer' });
pruef(!r.news.some(n => n.art === 'buffet'), 'fremdes Team ohne Hinweis');
r = call({ aktion: 'buffetSpeichern', token: sepp, art: 'zufall', id: 'B0001' });
pruef(r.fehler === 'ROLLE', 'Zufall nur Orga');
r = call({ aktion: 'buffetSpeichern', token: marianne, art: 'zufall', id: 'B0001' });
pruef(r.ok && r.anzahl === 2, 'Zufall: Max + Mia eingeteilt (Lena steht schon): ' + r.text);
r = call({ aktion: 'buffet', token: marianne, ansicht: 'trainer' });
const ersatz = r.buffets[0].posten.find(p => p.name === 'Ersatz');
pruef(ersatz.eintraege.length === 0 && r.buffets[0].kader.length === 3, 'Ersatz bleibt leer, Orga sieht Kader');
r = call({ aktion: 'buffet', token: max, ansicht: 'spieler' });
const maxE = r.buffets[0].posten.flatMap(p => p.eintraege).filter(e => e.meins).map(e => e.name).sort();
pruef(maxE.join() === 'Max Moser,Mia Moser', 'Eltern-Zugang sieht beide Kinder als eigene: ' + maxE);
r = call({ aktion: 'buffetSpeichern', token: max, art: 'austragen', id: 'B0001', posten: 'Hallenaufbau · 09:00–10:00', name: 'Lena Lang' });
pruef(r.fehler === 'ROLLE', 'fremde Einträge nicht austragen');
r = call({ aktion: 'buffetSpeichern', token: lena, art: 'austragen', id: 'B0001', posten: 'Bringen: Kuchen', name: 'Lena Lang' });
pruef(r.ok, 'selbst ausgetragen');
r = call({ aktion: 'buffetLoeschen', token: marianne, id: 'B0001' });
pruef(r.ok && obmann['App-Buffet'].getLastRow() === 2 && obmann['App-Buffet-Einträge'].getLastRow() === 2, 'Löschen räumt Einträge weg');
pruef(mails.length === 0, 'keine Mails');

// 6) Geschwister: Umschalter im Eltern-Zugang
r = call({ aktion: 'ich', token: max });
pruef(r.benutzer.kinder.map(k => k.vorname).join() === 'Max,Mia', 'Eltern-Zugang kennt beide Kinder');
r = call({ aktion: 'zusage', token: max, ansicht: 'spieler', fuer: 'M0012', id: 'lk3', antwort: 'zu' });
pruef(r.ok, 'Mia sagt zu');
r = call({ aktion: 'zusage', token: max, ansicht: 'spieler', fuer: 'M0011', id: 'lk3', antwort: 'ab', grund: 'schule' });
pruef(r.ok, 'Max sagt ab');
const lk3 = ZU.z.filter(z => z[0] === 'lk3');
pruef(lk3.length === 2 && lk3.some(z => z[3] === 'Moser Mia' && z[5] === 'zu') && lk3.some(z => z[3] === 'Moser Max' && z[5] === 'ab'), 'Geschwister überschreiben sich nicht');
r = call({ aktion: 'termine', token: max, ansicht: 'spieler', fuer: 'M0012', spieler: true, tage: 30 });
pruef(r.termine.find(t => t.id === 'lk3').meineAntwort === 'zu', 'Mia sieht ihre Zusage');
r = call({ aktion: 'termine', token: max, ansicht: 'spieler', fuer: 'M0011', spieler: true, tage: 30 });
pruef(r.termine.find(t => t.id === 'lk3').meineAntwort === 'ab', 'Max sieht seine Absage');
r = call({ aktion: 'zusage', token: max, ansicht: 'spieler', fuer: 'M0001', id: 'lk3', antwort: 'zu' });
pruef(r.ok && ZU.z.filter(z => z[0] === 'lk3' && z[3] === 'Moser Max' && z[5] === 'zu').length === 1, 'fremde ID wird ignoriert (bleibt Max)');
// 7) eigener QR-Zugang je Kind
r = call({ aktion: 'kindQr', token: toni, ansicht: 'trainer', id: 'M0012' });
pruef(r.fehler === 'ROLLE', 'fremder Kader: kein Kind-QR');
// 0.9.11: Eltern-Zugang erstellt den QR-Zugang selbst im Profil
r = call({ aktion: 'profil', token: max, ansicht: 'spieler' });
pruef(r.ok && JSON.stringify(r.kindQrIds) === '["M0012"]', 'Profil: QR-Knopf nur für Mia: ' + JSON.stringify(r.kindQrIds));
r = call({ aktion: 'profil', token: max, ansicht: 'spieler', fuer: 'M0012' });
pruef(r.ok && r.id === 'M0012' && JSON.stringify(r.kindQrIds) === '["M0012"]', 'auch nach Umschalten auf Mia: ' + JSON.stringify(r.kindQrIds));
r = call({ aktion: 'kindQr', token: max, ansicht: 'spieler', id: 'M0012' });
pruef(r.ok && /#kind=/.test(r.link), 'Eltern-Zugang: Kind-QR für eigenes Kind');
r = call({ aktion: 'kindQr', token: max, ansicht: 'spieler', id: 'M0001' });
pruef(r.fehler === 'ROLLE', 'Eltern-Zugang: kein QR für fremde Kinder');
r = call({ aktion: 'kindQr', token: philipp, ansicht: 'trainer', id: 'M0012' });
pruef(r.ok && /#kind=[a-f0-9]{32,}$/.test(r.link), 'Kind-QR erstellt');
const code = r.link.split('#kind=')[1];
r = call({ aktion: 'kindEinloesen', code, geraet: 'Test' });
pruef(r.ok && r.benutzer.email === 'm0012@kind.usce.invalid' && r.benutzer.spielt.join() === 'U14 LK' && r.benutzer.name === 'Moser Mia', 'Kind-QR eingelöst: ' + JSON.stringify(r.benutzer));
r = call({ aktion: 'kindEinloesen', code, geraet: 'Test' });
pruef(r.fehler === 'EINLADUNG', 'Kind-QR nur einmal');
const vorher = mails.length;
call({ aktion: 'codeAnfordern', email: 'm0012@kind.usce.invalid' });
pruef(mails.length === vorher, 'keine Mail an Kind-Adressen');
// 0.9.12: Zahlung melden (Mitglied) + bestätigen (Obmann), Fälligkeit, News, Abgleich-Daten
r = call({ aktion: 'profil', token: max, ansicht: 'spieler' });
const miaZ = (r.weitere[0].karte.zeilen || []).filter(z => z.feld && z.bezahlt === false);
pruef(miaZ.length && miaZ.every(z => /^\d{4}-\d{2}-(15|14)$/.test(z.faellig)) && miaZ.every(z => !z.gemeldet), 'Fälligkeit je Zeile: ' + JSON.stringify(miaZ.map(z => [z.feld, z.faellig])));
pruef(r.trikot && r.trikot.text, 'Trikot-Angabe im Profil');
const feldMia = miaZ[miaZ.length - 1].feld;
const pushVor = pushes.length;
props.ZUSTAENDIG = JSON.stringify({ nachwuchs: ['philipp@example.org'], erwachsen: ['philipp@example.org'], mixed: ['basti@example.org'] });   // 0.9.119
r = call({ aktion: 'zahlungMelden', token: max, ansicht: 'spieler', id: 'M0012', feld: feldMia, wert: true });
pruef(r.ok && r.gemeldet, 'Max meldet Zahlung für Mia: ' + JSON.stringify(r));
const ZT = obmann['App-Zahlungen'] || null;
pruef(pushes.length === pushVor + 1 && /Zahlung gemeldet: Mia Moser/.test(pushes[pushes.length - 1].titel), 'Push an Obmann');
pruef([...pushes[pushes.length - 1].an].join() === 'philipp@example.org', '0.9.119: Zahlung U14 LK nur an den Zuständigen ' + pushes[pushes.length - 1].an);
delete props.ZUSTAENDIG;
r = call({ aktion: 'zahlungMelden', token: max, ansicht: 'spieler', id: 'M0001', feld: 'sem1', wert: true });
pruef(r.fehler === 'ROLLE', 'fremde Karte kann nicht gemeldet werden');
r = call({ aktion: 'profil', token: max, ansicht: 'spieler' });
pruef(r.weitere[0].karte.zeilen.find(z => z.feld === feldMia).gemeldet, 'Profil zeigt Meldung');
r = call({ aktion: 'news', token: basti, ansicht: 'obmann' });
pruef(r.news[0] && r.news[0].art === 'zahlung' && /Mia Moser/.test(r.news[0].titel) && r.news[0].link === '#mitglieder', 'News oben für Obmann: ' + JSON.stringify(r.news[0]));
r = call({ aktion: 'news', token: max, ansicht: 'spieler' });
pruef(!r.news.some(n => n.art === 'zahlung'), 'Mitglied sieht keine Zahlungs-News');
r = call({ aktion: 'mitglieder', token: basti, ansicht: 'obmann', kader: 'U14 LK' });
pruef(r.zahlungenOffen.length === 1 && r.zahlungenOffen[0].id === 'M0012' && r.zahlungenOffen[0].feld === feldMia, 'Mitglieder: gemeldete Zahlung offen');
pruef(r.mitglieder.find(m => m.id === 'M0012').karte.zeilen.find(z => z.feld === feldMia).gemeldet, 'Mitgliedskarte (Obmann) zeigt Meldung');
const zMia = r.zahlungenOffen[0];
r = call({ aktion: 'mitgliedBezahlt', token: basti, ansicht: 'obmann', zeile: zMia.zeile, id: 'M0012', feld: feldMia, wert: true });
pruef(r.ok, 'Obmann bestätigt');
r = call({ aktion: 'mitglieder', token: basti, ansicht: 'obmann' });
pruef(r.zahlungenOffen.length === 0, 'nach Bestätigung nichts mehr offen');
r = call({ aktion: 'news', token: basti, ansicht: 'obmann' });
pruef(!r.news.some(n => n.art === 'zahlung'), 'News verschwindet nach Bestätigung');
r = call({ aktion: 'zahlungMelden', token: max, ansicht: 'spieler', id: 'M0012', feld: feldMia, wert: false });
pruef(r.fehler === 'EINGABE', 'bestätigte Zahlung kann das Mitglied nicht zurücknehmen');
r = call({ aktion: 'zahlungAbgleich', token: basti, ansicht: 'obmann' });
pruef(r.ok && r.mitglieder.some(m => m.id === 'M0012' && m.zeilen.find(z => z.feld === feldMia).bezahlt === true), 'Abgleich-Daten für Obmann');
r = call({ aktion: 'zahlungAbgleich', token: max, ansicht: 'spieler' });
pruef(r.fehler === 'ROLLE', 'Abgleich nur Obmann');
r = call({ aktion: 'news', token: max, ansicht: 'spieler' });
const be = r.news.filter(n => n.art === 'beitrag');
pruef(be.length >= 1 && be.every(n => n.link === '#profil' && /Mitgliedsbeitrag (fällig|überfällig)/.test(n.titel)) && !be.some(n => n.id === 'BE|M0012|' + feldMia), 'Beitrags-Erinnerung im Newsfeed (ohne bestätigte Zeile): ' + JSON.stringify(be.map(n => n.id)));
r = call({ aktion: 'news', token: basti, ansicht: 'obmann' });
pruef(!r.news.some(n => n.art === 'beitrag'), 'keine Beitrags-Erinnerung in der Obmann-Ansicht');
// 0.9.13: Inaktiv setzen / Reaktivieren
r = call({ aktion: 'inaktivSetzen', token: max, ansicht: 'spieler' });
pruef(r.ok && ML.z.find(z => z[18] === 'M0011')[0] === 'Inaktiv', 'Max inaktiv gesetzt');
pruef(/Inaktiv gemeldet: Max Moser/.test(pushes[pushes.length - 1].titel) && pushes[pushes.length - 1].an.includes('basti@example.org'), '0.9.47: Obmann erfährt von „inaktiv“');
pruef(call({ aktion: 'news', token: basti, ansicht: 'obmann' }).news.some(n => n.art === 'inaktiv' && /Max Moser/.test(n.titel)), '0.9.47: Inaktiv-Meldung auf der Startseite');
r = call({ aktion: 'ich', token: max });
pruef(r.benutzer.inaktiv && !r.benutzer.gesperrt, 'Familie mit aktiver Mia: Zugang nicht gesperrt: ' + JSON.stringify([r.benutzer.inaktiv, r.benutzer.gesperrt]));
ML.z.find(z => z[18] === 'M0012')[0] = 'Inaktiv'; ctx.CacheService.getScriptCache().put('gen', 'x' + Date.now(), 1); ctx.CacheService.getScriptCache().put('bgen', 'x' + Date.now(), 1);
r = call({ aktion: 'ich', token: max });
pruef(r.benutzer.gesperrt, 'alle Karten inaktiv → gesperrt');
ML.z.find(z => z[18] === 'M0012')[0] = 'Aktiv'; ctx.CacheService.getScriptCache().put('gen', 'y' + Date.now(), 1); ctx.CacheService.getScriptCache().put('bgen', 'y' + Date.now(), 1);
r = call({ aktion: 'reaktivieren', token: max, ansicht: 'spieler' });
pruef(r.ok && r.wartet && ML.z.find(z => z[18] === 'M0011')[0] === 'Inaktiv', '0.9.47: bleibt inaktiv, bis der Obmann bestätigt');
pruef(call({ aktion: 'ich', token: max }).benutzer.reaktivWartet === true, 'App weiß: wartet auf Bestätigung');
pruef(/Möchte wieder mitmachen: Max Moser/.test(pushes[pushes.length - 1].titel), 'Push an Obmann');
r = call({ aktion: 'news', token: basti, ansicht: 'obmann' });
pruef(r.news.some(n => n.art === 'reaktiv' && /Max Moser/.test(n.titel) && /U14 LK/.test(n.text)), 'News Reaktivierung mit altem Kader');
r = call({ aktion: 'mitglieder', token: basti, ansicht: 'obmann' });
pruef(r.reaktiviert.length === 1 && r.reaktiviert[0].wartet && r.reaktiviert[0].kaderAlt.join() === 'U14 LK', 'Mitglieder-Seite: Reaktivierte');
{ // zweites Tippen meldet nicht doppelt; ablehnen lässt die Karte inaktiv
  const n = pushes.length;
  pruef(call({ aktion: 'reaktivieren', token: max, ansicht: 'spieler' }).ok && pushes.length === n, 'erneut angefragt: keine zweite Nachricht');
  r = call({ aktion: 'reaktivZuweisen', token: basti, ansicht: 'obmann', id: 'M0011', ablehnen: true });
  pruef(r.ok && ML.z.find(z => z[18] === 'M0011')[0] === 'Inaktiv' && call({ aktion: 'ich', token: max }).benutzer.reaktivWartet === false, 'abgelehnt: bleibt inaktiv');
  pruef(pushes[pushes.length - 1].an.join() === 'max@example.org', 'Mitglied erfährt die Ablehnung');
  call({ aktion: 'reaktivieren', token: max, ansicht: 'spieler' });
}
r = call({ aktion: 'reaktivZuweisen', token: max, ansicht: 'spieler', id: 'M0011', kader: ['U16 LK'] });
pruef(r.fehler === 'ROLLE', 'Kader zuweisen nur Obmann');
r = call({ aktion: 'reaktivZuweisen', token: basti, ansicht: 'obmann', id: 'M0011', kader: ['U16 LK'] });
pruef(r.ok && ML.z.find(z => z[18] === 'M0011')[6] === 'U16 LK' && ML.z.find(z => z[18] === 'M0011')[0] === 'Aktiv', 'bestätigt: aktiv und Kader zugewiesen');
pruef(pushes.some(p => p.titel === 'Willkommen zurück!' && p.an.join() === 'max@example.org'), 'Mitglied erfährt die Bestätigung');
pruef(call({ aktion: 'ich', token: max }).benutzer.reaktivWartet === false, 'wartet nicht mehr');
r = call({ aktion: 'mitglieder', token: basti, ansicht: 'obmann' });
pruef(r.reaktiviert.length === 0, 'Eintrag erledigt');
ML.z.find(z => z[18] === 'M0011')[6] = 'U14 LK';
{ // 0.9.114: Obmann stellt den Kader um (nur die Kader-Spalte, „Spielt in“ zieht nach)
  const zM = () => ML.z.find(z => z[18] === 'M0011'), zB = BEN.z.find(z => String(z[9]).includes('M0011')), sp0 = zB[8], rolle0 = zB[3], id0 = zB[9], rest = () => JSON.stringify(zM().filter((v, i) => i !== 6)), rest0 = rest();
  const setz = (x) => call(Object.assign({ aktion: 'kaderSetzen', token: basti, ansicht: 'obmann', id: 'M0011', vorher: ['U14 LK'], kader: ['U16 LK'] }, x)), neuLesen = () => call({ aktion: 'neuLesen', token: basti, ansicht: 'obmann' });
  pruef(setz({ token: max }).fehler === 'ROLLE' && zM()[6] === 'U14 LK', 'Kader umstellen nur Obmann');
  pruef(setz({ vorher: ['U18'] }).fehler === 'STAND' && zM()[6] === 'U14 LK', 'inzwischen im Sheet geändert: nichts überschrieben');
  pruef(setz({ id: 'M9999' }).fehler === 'STAND' && setz({ kader: undefined }).fehler === 'EINGABE', 'unbekannte Person, fehlende Auswahl');
  zB[8] = 'U14 LK, Eigene Wahl'; neuLesen();
  r = setz({ kader: ['U16 LK', 'U18', 'U18'] });
  pruef(r.ok && zM()[6] === 'U16 LK, U18' && rest() === rest0, 'umgestellt, sonst nichts verändert: ' + JSON.stringify(r));
  const sp = zB[8].split(', ');
  pruef(sp.includes('Eigene Wahl') && sp.includes('U16 LK') && sp.includes('U18') && !(sp.includes('U14 LK') && !ML.z.some(z => String(zB[9]).includes(z[18]) && z[18] !== 'M0011' && String(z[6]).includes('U14 LK'))), '„Spielt in“ nachgezogen, selbst Gewähltes bleibt: ' + zB[8]);
  r = setz({ vorher: ['U18', 'U16 LK'], kader: [] });
  pruef(r.ok && zM()[6] === '' && /keinem Kader/.test(r.text), 'ohne Kader');
  r = call({ aktion: 'mitglieder', token: basti, ansicht: 'obmann', alle: true });
  const aktive = ML.z.filter(z => z[0] === 'Aktiv').length;
  pruef(r.alle && r.mitglieder.length === aktive && r.ohneKader >= 1 && r.mitglieder.find(m => m.id === 'M0011').kader.length === 0 && r.mitglieder.every(m => m.karte), 'alle Mitglieder auf einmal: ' + r.mitglieder.length);
  zM()[6] = 'Kein aktiver Kader'; neuLesen(); const n0 = r.ohneKader;
  r = call({ aktion: 'mitglieder', token: basti, ansicht: 'obmann', alle: true });
  pruef(r.ohneKader === n0 && !r.kaderListe.some(k => /kein aktiver/i.test(k.name)) && r.mitglieder.find(m => m.id === 'M0011').kader.length === 0, '„Kein aktiver Kader“ zählt als nicht zugewiesen');
  pruef(!call({ aktion: 'mitglieder', token: basti, ansicht: 'trainer', alle: true }).mitglieder, 'Trainer:innen bekommen nicht alle');
  pruef(setz({ vorher: [], kader: ['U14 LK'] }).ok && zM()[6] === 'U14 LK', 'aus „nicht zugewiesen“ zugeteilt');
  zB[8] = sp0; zB[3] = rolle0; zB[9] = id0; neuLesen();
}
{ // 0.9.118: Beitrittsdatum – Mitglied trägt selbst ein, Obmann ändert alles, neue Mitglieder ab 1.1.2027 automatisch
  const setz = (x) => call(Object.assign({ aktion: 'beitrittSetzen', token: max, ansicht: 'spieler', id: 'M0011', wert: '2019-09' }, x)), tab = () => obmann['App-Beitritt'];
  const beim = (id) => call({ aktion: 'mitglieder', token: basti, ansicht: 'obmann', alle: true }).mitglieder.find(m => m.id === id).beitritt;
  pruef(beim('M0011').wert === '' && call({ aktion: 'profil', token: max }).beitritt.wert === '', 'Beitritt: noch leer');
  pruef(setz({}).ok && tab().z[2][2] === "'09.2019" && beim('M0011').wert === '2019-09' && call({ aktion: 'profil', token: max }).beitritt.wert === '2019-09', 'Mitglied trägt Monat und Jahr ein: ' + JSON.stringify(tab() && tab().z));
  pruef(setz({ wert: '2020' }).ok && tab().z.length === 3 && beim('M0011').wert === '2020', 'ändern überschreibt die Zeile, nur Jahr genügt');
  pruef(['2999', '2019-13', '1900', 'abc', '2020-02-31'].every(w => setz({ wert: w }).fehler === 'EINGABE') && beim('M0011').wert === '2020', 'ungültige Angaben abgewiesen');
  const fremd = ML.z.find(z => z[0] === 'Aktiv' && /^M\d/.test(z[18]) && !String(BEN.z.find(q => String(q[9]).includes('M0011'))[9]).includes(z[18]))[18];
  pruef(setz({ id: fremd }).fehler === 'EINGABE' && setz({ ansicht: 'obmann' }).fehler === 'ROLLE', 'fremde Karte und Obmann-Weg gesperrt');
  pruef(setz({ token: basti, ansicht: 'obmann', id: fremd, wert: '2021-01' }).ok && beim(fremd).wert === '2021-01', 'Obmann trägt für andere ein');
  pruef(!('beitritt' in (call({ aktion: 'mitglieder', token: basti, ansicht: 'trainer', kader: 'U14 LK' }).mitglieder || [{}])[0]), 'Trainer:innen sehen es nicht');
  const o = ctx.SpreadsheetApp.openById(ctx.APP.OBMANN_ID), heuteAlt = ctx.appHeute_, neu = [{ id: 'M0011', vorname: 'x', nachname: 'y' }, { id: 'M0999', vorname: 'Neu', nachname: 'Person' }];
  ctx.appHeute_ = () => new Date(2026, 11, 31); ctx.appBeitrittAuto_(o, neu); pruef(!tab().z.some(z => z[0] === 'M0999'), 'vor 2027 nichts automatisch');
  ctx.appHeute_ = () => new Date(2027, 0, 5); ctx.appBeitrittAuto_(o, neu);
  pruef(tab().z.find(z => z[0] === 'M0999')[2] === "'05.01.2027" && beim('M0011').wert === '2020', 'ab 2027 automatisch, Vorhandenes bleibt');
  tab().z.find(z => z[0] === 'M0011')[3] = 'automatisch'; call({ aktion: 'neuLesen', token: basti, ansicht: 'obmann' });
  pruef(setz({ wert: '2018' }).fehler === 'EINGABE' && setz({ token: basti, ansicht: 'obmann', wert: '2018' }).ok && setz({ wert: '' }).ok, 'automatisches Datum ändert nur der Obmann');
  { // ganzer Weg: im Sheet ergänzt → stündlicher Abgleich vergibt ID und Datum; EINTRITT (Zahlungsfrist, Trikot) bleibt unberührt
    const e0 = props.EINTRITT, z = ML.z.find(q => q[18] === 'M0011').slice(); z[1 + 1] = 'Neu'; z[3] = 'Imsheet'; z[18] = ''; ML.z.push(z);
    ctx.appKartenKern_(true); const id = ML.z[ML.z.length - 1][18];
    pruef(/^M\d+/.test(id) && tab().z.find(q => q[0] === id)[2] === "'05.01.2027" && props.EINTRITT === e0, 'im Sheet ergänzt: ' + id);
    ML.z.pop();
  }
  ctx.appHeute_ = heuteAlt;
}
r = call({ aktion: 'zugaengePruefen', token: basti, ansicht: 'obmann' });
pruef(r.ok && Array.isArray(r.ohneZugang) && Array.isArray(r.mehrfach) && typeof r.summe === 'number', 'Zugänge prüfen: ' + JSON.stringify(r).slice(0, 200));
pruef(call({ aktion: 'zugaengePruefen', token: max, ansicht: 'spieler' }).fehler === 'ROLLE', 'Zugänge prüfen nur Obmann');
ctx.appEintrittMerken_('M0012', iso(plus(40)));
r = call({ aktion: 'profil', token: max, ansicht: 'spieler' });
pruef(r.weitere[0].karte.zeilen.filter(z => z.feld).every(z => z.faellig >= iso(plus(54))), 'Eintrittsregel: 2 Wochen ab Anmeldung, wenn später: ' + JSON.stringify(r.weitere[0].karte.zeilen.map(z => z.faellig)));
pruef(r.trikot.betrag === 35, 'Trikot-Preis aus Finanzen');
// 0.9.42: „Spielt in“ an die Memberlist angleichen (Basti ändert Kader direkt im Sheet)
{
  const zeileVon = (mail) => BEN.z.find(z => z[2] === mail);
  zeileVon('lena@example.org')[8] = 'U14 LK, Leistungskader'; zeileVon('lena@example.org')[9] = 'M0010';   // „Leistungskader“ = Trainingsname, selbst gewählt
  ML.z.find(z => z[18] === 'M0010')[6] = 'KF+';                          // Lena wechselt in die neue Gruppe
  ML.z.find(z => z[18] === 'M0011')[6] = 'KF+';                          // Max wechselt, Schwester Mia bleibt U14 LK
  ctx.CacheService.getScriptCache().put('gen', 'z' + Date.now(), 1); ctx.APP_MEMO = {};
  const vor = ctx.AppSpieltVorschau();
  pruef(vor.geaendert === 2 && zeileVon('lena@example.org')[8] === 'U14 LK, Leistungskader', 'Vorschau ändert nichts: ' + JSON.stringify(vor.aenderungen));
  ctx.AppSpieltAbgleichen();
  pruef(zeileVon('lena@example.org')[8] === 'Leistungskader, KF+', 'Lena: alter Kader weg, KF+ dazu, Trainingsname bleibt: ' + zeileVon('lena@example.org')[8]);
  pruef(zeileVon('max@example.org')[8] === 'U14 LK, KF+', 'Geschwister vereinigt, alter Kader U16 LK weg: ' + zeileVon('max@example.org')[8]);
  pruef(ctx.AppSpieltVorschau().geaendert === 0, 'zweiter Lauf ändert nichts');
  // 0.9.44: Zugang mit weiterer Rolle (Trainer/Obmann) – selbst gewählte Memberlist-Kader bleiben, fehlende kommen dazu
  const tr = BEN.z.find(z => z && /trainer|obmann/i.test(String(z[3])) && z[2]);
  const trId = ML.z.find(z => z && /^M\d+$/.test(String(z[18])) && String(z[6]) === 'U14 LK')[18];
  tr[9] = trId; tr[8] = 'KF+';
  ctx.AppSpieltAbgleichen();
  pruef(tr[8] === 'KF+, U14 LK', 'Trainer:in behält selbst gewählten Kader: ' + tr[8]);
  tr[9] = ''; tr[8] = '';
}
// ───────── 0.9.47 ─────────
{ // Kaderzugang: eine Nachricht je Kader, nur Vornamen, nicht an die Person selbst, nicht doppelt
  delete props.KADER_NEU; pushes.length = 0;
  const zeileVon = (mail) => BEN.z.find(z => z[2] === mail);
  zeileVon('sepp@example.org')[8] = 'KF+';
  const o = ctx.SpreadsheetApp.openById('19Y8WkWG_3q2gkTK2r_5xdyY40YGnw3jGu3Sb8MopUdc');
  ctx.appKaderZugang_(o, [{ id: 'M0011', vorname: 'Max', kader: ['KF+'] }, { id: 'M0077', vorname: 'Nina', kader: ['KF+'] }]);
  pruef(pushes.length === 1 && pushes[0].titel === 'Neu im Kader KF+' && pushes[0].text === 'Max, Nina sind jetzt dabei.', 'eine Nachricht je Kader: ' + JSON.stringify(pushes));
  pruef(pushes[0].an.includes('sepp@example.org') && !pushes[0].an.includes('max@example.org'), 'an den Kader, nicht an die Person selbst');
  ctx.appKaderZugang_(o, [{ id: 'M0011', vorname: 'Max', kader: ['KF+'] }]);
  pruef(pushes.length === 1, 'nicht doppelt');
  pruef(call({ aktion: 'news', token: sepp, ansicht: 'spieler' }).news.some(n => n.art === 'kaderneu' && /Max, Nina/.test(n.text)), 'steht 7 Tage auf der Startseite');
}
{ // Umtragen
  const ZU = obmann['App-Zusagen'], vorher = ZU.z.length;
  ZU.z.push(['v1', plus(10), 'Kleinfeld', 'Moser Max', 'max@example.org', 'zu', '', new Date(), '', true]);
  const k = ctx.appKeyHash_(ctx.appPersonKey_('max@example.org', 'Moser Max')), z = ZU.z[ZU.z.length - 1];
  ctx.CacheService.getScriptCache().put('gen', 'u1', 1); ctx.CacheService.getScriptCache().put('bgen', 'u1', 1);
  r = call({ aktion: 'termine', token: basti, ansicht: 'trainer' });
  pruef(r.termine.find(t => t.id === 'v1').kannUmtragen === true, 'Haupttrainer darf umtragen');
  r = call({ aktion: 'zusageSetzen', token: toni, ansicht: 'trainer', id: 'v1', k, antwort: 'ab' });
  pruef(r.fehler === 'ROLLE' && z[5] === 'zu', 'fremde Trainerin nicht');
  pruef(call({ aktion: 'zusageSetzen', token: rita, ansicht: 'obmann', id: 'v1', k, antwort: 'ab' }).fehler === 'ROLLE', 'Vorstand nur lesend');
  pruef(call({ aktion: 'zusageSetzen', token: max, ansicht: 'spieler', id: 'v1', k, antwort: 'ab' }).fehler === 'ROLLE', 'Mitglied nicht');
  pushes.length = 0;
  r = call({ aktion: 'zusageSetzen', token: basti, ansicht: 'trainer', id: 'v1', k, antwort: 'ab', grund: 'krank' });
  pruef(r.ok && z[5] === 'ab' && z[8] === 'krank' && z[6] === 'umgetragen von Ibertsberger Sebastian', 'umgetragen: ' + JSON.stringify(r));
  const pr = obmann['App-Protokoll'];
  pruef(pr && pr.z[2][4] === 'Moser Max' && pr.z[2][5] === 'Zusage' && pr.z[2][6] === 'Absage' && pr.z[2][8] === 'Ibertsberger Sebastian', 'protokolliert: ' + JSON.stringify(pr && pr.z[2]));
  pruef(pushes.length === 1 && pushes[0].an.join() === 'max@example.org' && /abgesagt/.test(pushes[0].text), 'Person wird verständigt');
  r = call({ aktion: 'zusageSetzen', token: philipp, ansicht: 'obmann', id: 'v1', k, antwort: 'zu' });
  pruef(r.ok && z[5] === 'zu' && z[8] === '' && pr.z.length === 4, 'Gegenrichtung durch Obmann');
  pruef(call({ aktion: 'zusageSetzen', token: basti, ansicht: 'trainer', id: 'v1', k: 'f'.repeat(24), antwort: 'ab' }).fehler === 'EINGABE', 'unbekannte Person');
  ZU.z.length = vorher;
}
{ // Social Media
  r = call({ aktion: 'social', token: sepp, ansicht: 'spieler', links: ['https://www.instagram.com/sepp.h/?igsh=abc&utm_source=qr', 'tiktok.com/@sepp', 'https://m.facebook.com/profile.php?id=123&ref=x'] });
  pruef(r.ok && r.social.map(x => x.url).join(' ') === 'https://www.instagram.com/sepp.h https://www.tiktok.com/@sepp https://www.facebook.com/profile.php?id=123', 'Links bereinigt: ' + JSON.stringify(r));
  ['https://evil.example/instagram.com/x', 'javascript:alert(1)', 'https://instagram.com.evil.example/x', 'https://instagram.com/', 'https://instagram.com/"><img>', 'https://instagram.com@evil.example/x'].forEach(l =>
    pruef(call({ aktion: 'social', token: sepp, ansicht: 'spieler', links: [l] }).fehler === 'EINGABE', 'abgelehnt: ' + l));
  pruef(call({ aktion: 'profil', token: sepp, ansicht: 'spieler' }).social.length === 3, 'im eigenen Profil');
  const k = ctx.appKeyHash_(ctx.appPersonKey_('sepp@example.org', 'Huber Sepp')), zs = BEN.z.find(z => z[2] === 'sepp@example.org');
  pruef(call({ aktion: 'person', token: max, ansicht: 'spieler', k }).social.length === 3, 'Mitglied sieht es bei „alle Mitglieder“');
  zs[10] = 'nur Trainer:innen und Obmann';
  pruef(call({ aktion: 'neuLesen', token: basti }).ok && call({ aktion: 'neuLesen', token: max }).fehler === 'ROLLE', '0.9.62: neu lesen nur für Obmann / Vorstand');
  r = call({ aktion: 'person', token: max, ansicht: 'spieler', k });
  pruef(r.ok && r.social === undefined, 'sonst für Mitglieder verborgen');
  pruef(call({ aktion: 'person', token: basti, ansicht: 'obmann', k }).social.length === 3, 'Obmann sieht es immer');
  r = call({ aktion: 'profil', token: basti, ansicht: 'spieler' });
  pruef(r.social.length === 1 && r.social[0].url === 'https://www.instagram.com/basti_ib', 'Bastis Link vorbelegt');
  call({ aktion: 'social', token: basti, ansicht: 'spieler', links: [] });
  pruef(call({ aktion: 'profil', token: basti, ansicht: 'spieler' }).social.length === 0, 'entfernt bleibt entfernt');
}
{ // Camp, Buffet beim Heimspiel, Neuanmeldung, PRAE-Erinnerung
  const darf = k => ctx.appCampInfo_({ kader: [k] }).berechtigt;
  pruef(['Minivolleys', 'Kleinfeld', 'U12', 'U13', 'U14 LK', 'U18 T1', 'U20', '2LLD', '3DLL'].every(darf), 'Turnierkader dürfen aufs Camp');
  pruef(!['KF+', 'Hobby Kraiwiesn', '1LL Mixed', 'Hobby Mixed'].some(darf), 'Hobby, Mixed, KF+ nicht');
  pruef(call({ aktion: 'spieltage', token: basti, ansicht: 'obmann' }).buffetOrga === true && call({ aktion: 'events', token: sepp, ansicht: 'spieler' }).buffetOrga === false, 'Buffet-Orga-Kennzeichen');
  pushes.length = 0; ctx.appNeuAnmeldung_('Nina Neu', 'Schnuppert in U14 LK', ['philipp@example.org']);
  pruef(pushes.length === 1 && pushes[0].an.includes('basti@example.org') && !pushes[0].an.includes('philipp@example.org'), 'Neuanmeldung an die übrigen Obleute');
  pruef(call({ aktion: 'news', token: basti, ansicht: 'obmann' }).news.some(n => n.art === 'anmeldung' && /Nina Neu/.test(n.titel)), 'Neuanmeldung in den Meldungen');
  const echt = ctx.appHeute_; pushes.length = 0; delete props.PRAE_ERINNERT;
  ctx.appHeute_ = () => new Date(2026, 0, 4); pruef(ctx.appPraeErinnern_() === 0, 'am 4. keine Erinnerung mehr');
  ctx.appHeute_ = () => new Date(2026, 0, 1); pruef(ctx.appPraeErinnern_() === 2 && /PRAE Dezember 2025/.test(pushes[0].titel), 'am 1.: ' + JSON.stringify(pushes));
  pruef(ctx.appPraeErinnern_() === 0 && pushes.length === 1, 'nur einmal je Monat');
  ctx.appHeute_ = echt;
}
console.log('backend-i: ' + ok + ' Prüfungen ok');
