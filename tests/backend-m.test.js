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
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const TM = obmann['Termine'];
TM.z.push(['k7', plus(9), 'Mo', '19:00', '21:00', 'Hobby Kraiwiesn', 'Hobby Kraiwiesn', 'VS Kraiwiesen', 'VSK', '', '', 'geplant', '', '', 'Regel', '', '']);
TM.z.push(['k8', plus(16), 'Mo', '19:00', '21:00', 'Hobby Kraiwiesn', 'Hobby Kraiwiesn', 'VS Kraiwiesen', 'VSK', '', '', 'entfällt', 'Ferien', '', 'Regel', '', '']);
TM.z.push(['k9', plus(17), 'Di', '19:00', '21:00', 'Hobby Kraiwiesn', 'Hobby Kraiwiesn', 'VS Kraiwiesen', 'VSK', '', '', 'geplant', '', '', 'Regel', '', '']);
const zeile = id => TM.z.find(r => r[0] === id);
const ob = { aktion: 'terminBearbeiten', ansicht: 'obmann' };
let r = call(Object.assign({}, ob, { token: toni, id: 'k6', ort: 'VS Eugendorf', beginn: '19:00', ende: '21:00' }));
ok(!r.ok && r.fehler === 'ROLLE', 'Trainer ohne Obmann darf nicht bearbeiten');
r = call(Object.assign({}, ob, { token: basti, id: 'k6', ort: 'VS Kraiwiesen', beginn: '19:00', ende: '21:00' }));
ok(!r.ok && /nichts geändert/.test(r.text), 'ohne Änderung → Hinweis');
r = call(Object.assign({}, ob, { token: basti, id: 'k6', ort: 'VS Kraiwiesen', beginn: '20:00', ende: '19:00' }));
ok(!r.ok && /Ende/.test(r.text), 'Ende vor Beginn abgelehnt');
r = call(Object.assign({}, ob, { token: basti, id: 'k6', ort: 'VS Kraiwiesen', beginn: '19:00', ende: '21:00', haupt: 'Niemand Fremd' }));
ok(!r.ok && /Liste/.test(r.text), 'unbekannte Haupttrainer:in abgelehnt');
r = call(Object.assign({}, ob, { token: basti, id: 'k6', ort: 'VS Eugendorf', beginn: '19:30', ende: '21:30', zukunft: true, vorschau: true }));
ok(r.ok && r.vorschau && r.anzahl === 3 && /Ort → VS Eugendorf/.test(r.was) && /Beginn → 19:30/.test(r.was), 'Vorschau zählt diesen + 2 künftige (gleicher Wochentag, gleiche Uhrzeit) ' + JSON.stringify(r));
ok(zeile('k6')[7] === 'VS Kraiwiesen', 'Vorschau ändert nichts');
r = call(Object.assign({}, ob, { token: basti, id: 'k6', ort: 'VS Eugendorf', beginn: '19:30', ende: '21:30', zukunft: true }));
ok(!r.ok && /bestätigen/.test(r.text), 'künftige ohne „sicher“ abgelehnt');
r = call(Object.assign({}, ob, { token: basti, id: 'k6', ort: 'VS Eugendorf', beginn: '19:30', ende: '21:30', zukunft: true, sicher: true }));
ok(r.ok && r.anzahl === 3, 'künftige geändert: ' + r.text);
ok(['k6', 'k7', 'k8'].every(id => zeile(id)[7] === 'VS Eugendorf' && zeile(id)[8] === 'VSE' && zeile(id)[3] === '19:30' && zeile(id)[4] === '21:30' && zeile(id)[15] === 'Ibertsberger Sebastian'), 'Ort, Halle, Zeit + „geändert von“ in allen 3');
ok(zeile('k5')[7] === 'VS Kraiwiesen' && zeile('k9')[7] === 'VS Kraiwiesen', 'vergangene und anderer Wochentag unverändert');
r = call(Object.assign({}, ob, { token: basti, id: 'v1', ort: 'VS Eugendorf', beginn: '18:00', ende: '20:00', haupt: 'Bammer Philipp' }));
ok(r.ok && r.anzahl === 1 && zeile('v1')[9] === 'Bammer Philipp' && zeile('v2')[9] === 'Ibertsberger Sebastian', 'Einzeln: nur Haupttrainer:in dieses Termins');
r = call(Object.assign({}, ob, { token: basti, id: 'v2', ort: 'Turnhalle Seekirchen', beginn: '18:00', ende: '20:00' }));
ok(r.ok && zeile('v2')[8] === '', 'fremder Ort → Halle leer');

// ── Trainerdateien, Tab Trainings, neue IDs ──
const sj = heute.getMonth() >= 8 ? heute.getFullYear() : heute.getFullYear() - 1, start = new Date(sj, 8, 1);
const kal = () => { const z = []; for (let i = 0; i < 366; i++) z[14 + i] = [new Date(start.getTime() + i * 86400000)]; return z; };
const grZ = d => 15 + Math.round((d - start) / 86400000);
const GU = () => blatt([['2026/27', '', 'USC', 'Kleinfeld', ''], ['', 'Monat', 'Gesamtstunden', 'Trainings', 'Stunden']]);
S['Gesamtübersicht'] = GU(); S['Kleinfeld'] = blatt(kal());
P['Gesamtübersicht'] = GU(); P['Kleinfeld'] = blatt(kal());
S['Übermittlungen'].z = S['Übermittlungen'].z.filter(z => z[1] !== 10); P['Übermittlungen'].z = P['Übermittlungen'].z.filter(z => z[1] !== 10);   // Oktober offen, November übermittelt
const fT = [3, 10, 17, 45];
fT.forEach(n => { S['Kleinfeld'].setze(grZ(plus(n)), 2, '17:00'); S['Kleinfeld'].setze(grZ(plus(n)), 3, '19:00'); });
fT.forEach((n, i) => TM.z.push(['2026-x' + i + '_Kleinfeld_1700', plus(n), 'Do', '17:00', '19:00', 'Kleinfeld', 'Kleinfeld', 'VS Eugendorf', 'VSE', 'Ibertsberger Sebastian', '', 'geplant', '', '', 'Regel', '', '']));
obmann['Trainings'] = blatt([[], [], ['Tag', 'Training', 'Kader', 'Beginn', 'Ende', 'Ort', 'Haupttrainer:in'], ['Donnerstag', 'Kleinfeld', 'Kleinfeld', '17:00', '19:00', 'VS Eugendorf', 'Ibertsberger Sebastian']]);
obmann['App-Zusagen'].z.push(['2026-x1_Kleinfeld_1700', plus(10), 'Kleinfeld', 'Huber Sepp', 'sepp@example.org', 'zu', '', new Date(), '', false]);
const f = i => zeile('2026-x' + i + '_Kleinfeld_1700');
const nah = (v, h) => Math.abs(Number(v) - h / 24) < 1e-9;

r = call(Object.assign({}, ob, { token: basti, id: '2026-x0_Kleinfeld_1700', ort: 'VS Eugendorf', beginn: '17:30', ende: '19:00' }));
ok(r.ok && nah(S['Kleinfeld'].zelle(grZ(plus(3)), 2), 17.5), 'einzeln: Beginn auch im Gruppenblatt der Haupttrainer:in ' + r.text);
ok(S['Kleinfeld'].zelle(grZ(plus(10)), 2) === '17:00', 'einzeln: andere Tage im Gruppenblatt unverändert');
ok(f(0)[15] === 'Ibertsberger Sebastian' && obmann['Trainings'].zelle(4, 4) === '17:00', 'einzeln: Termin markiert, Tab Trainings unverändert');

r = call(Object.assign({}, ob, { token: basti, id: '2026-x1_Kleinfeld_1700', ort: 'VS Eugendorf', beginn: '17:15', ende: '19:00', haupt: 'Bammer Philipp', zukunft: true, vorschau: true }));
ok(r.ok && r.anzahl === 3 && r.trainings === true && r.dateien.includes('Ibertsberger Sebastian') && r.dateien.includes('Bammer Philipp'), 'Vorschau nennt Trainerdateien + Tab Trainings ' + JSON.stringify(r));
ok(r.hinweise.some(h => /11\.2026 von Ibertsberger Sebastian/.test(h)) && r.hinweise.some(h => /11\.2026 von Bammer Philipp/.test(h)), 'Vorschau warnt vor übermittelten PRAE-Monaten');
r = call(Object.assign({}, ob, { token: basti, id: '2026-x1_Kleinfeld_1700', ort: 'VS Eugendorf', beginn: '17:15', ende: '19:00', haupt: 'Bammer Philipp', zukunft: true, sicher: true }));
ok(r.ok && r.anzahl === 3, 'künftige mit neuer Haupttrainer:in: ' + r.text);
ok([10, 17].every(n => S['Kleinfeld'].zelle(grZ(plus(n)), 2) === '' && nah(P['Kleinfeld'].zelle(grZ(plus(n)), 2), 17.25) && nah(P['Kleinfeld'].zelle(grZ(plus(n)), 3), 19)), 'Stunden von Sebastian zu Philipp verschoben');
ok(S['Kleinfeld'].zelle(grZ(plus(45)), 2) === '17:00' && P['Kleinfeld'].zelle(grZ(plus(45)), 2) === '', 'übermittelter Monat bleibt unangetastet');
ok(obmann['Trainings'].zelle(4, 4) === '17:15' && obmann['Trainings'].zelle(4, 7) === 'Bammer Philipp', 'Tab Trainings angepasst');
const neu1 = zeile('2026-x1_Kleinfeld_1715');
ok(neu1 && neu1[9] === 'Bammer Philipp' && neu1[15] === '' && !zeile('2026-x1_Kleinfeld_1700'), 'Termin-ID auf neue Beginnzeit, nicht als „geändert“ markiert (Sperren wirken weiter)');
ok(obmann['App-Zusagen'].z.some(z => z[0] === '2026-x1_Kleinfeld_1715'), 'Zusage hängt an der neuen ID');

// Vertretung eingetragen → Haupttrainer:in-Wechsel abgelehnt
obmann['App-Einsätze'] = obmann['App-Einsätze'] || blatt([T, K]);
obmann['App-Einsätze'].z.push(['v3', plus(12), 'Kleinfeld', 'Ibertsberger Sebastian', 'Bammer Philipp', '', '', 'x', new Date(), '']);
r = call(Object.assign({}, ob, { token: basti, id: 'v3', ort: 'VS Eugendorf', beginn: '18:00', ende: '20:00', haupt: 'Bammer Philipp' }));
ok(!r.ok && /Vertretung/.test(r.text), 'mit Vertretung kein Wechsel der Haupttrainer:in');
r = call(Object.assign({}, ob, { token: basti, id: 'k1', ort: 'VS Eugendorf', beginn: '19:00', ende: '21:00' }));
ok(r.ok, '0.9.32: vergangener Termin einzeln bearbeitbar ' + (r.text || ''));
r = call(Object.assign({}, ob, { token: basti, id: 'k1', ort: 'VS Eugendorf', beginn: '19:00', ende: '21:00', zukunft: true, sicher: true }));
ok(!r.ok && /einzeln/.test(r.text), '0.9.32: vergangener Termin nicht für alle künftigen');
// 0.9.32: abgesagter Termin → „Hat doch stattgefunden“
{ const k = TM.z.find(z => /^k1|Hobby Kraiwiesn/.test(z[0]) && z[1] instanceof Date && z[1] < new Date()) || zeile('k1');
  if (k) { k[11] = 'entfällt'; k[12] = 'App (Mindestteilnehmer)'; }
  const id = k ? k[0] : 'k1';
  r = call({ aktion: 'terminDurchgefuehrt', ansicht: 'obmann', token: basti, id });
  ok(r.ok && zeile(id)[11] === 'geplant' && /Durchgeführt/.test(zeile(id)[12]), '0.9.32: abgesagter Termin als durchgeführt ' + (r.text || ''));
  r = call({ aktion: 'terminDurchgefuehrt', ansicht: 'obmann', token: basti, id });
  ok(!r.ok && /nicht abgesagt/.test(r.text), '0.9.32: nicht abgesagter Termin abgelehnt'); }

// 0.9.18: Erstanmeldung „Elternteil oder Kind?“
r = call({ aktion: 'werSetzen', token: basti, wer: 'chef' });
ok(!r.ok, 'werSetzen: ungültige Wahl abgelehnt');
r = call({ aktion: 'werSetzen', token: basti, wer: 'eltern' });
ok(r.ok && r.wer === 'eltern' && r.benutzer.wer === 'eltern' && Object.keys(props).some(k => /^EIN_/.test(k) && /eltern/.test(props[k])), 'werSetzen: Elternteil gespeichert (ScriptProperty EIN_…)');
r = call({ aktion: 'ich', token: basti });
ok(r.ok && r.benutzer.wer === 'eltern', 'ich liefert die Wahl mit');

// 0.9.18: Profil einer Person aus den Köpfen – Sichtbarkeit je Ansicht
const hSepp = ctx.appKeyHash_(ctx.appPersonKey_('sepp@example.org', 'Huber Sepp')), hToni = ctx.appKeyHash_(ctx.appPersonKey_('toni@example.org', 'Trainer Toni'));
r = call({ aktion: 'person', token: rita, k: hSepp, ansicht: 'spieler' });
ok(r.ok && r.stufe === 'mitglied' && r.nachname === 'Huber' && !r.mobil && !r.email, 'Person als Mitglied: Name + Kader (alle Mitglieder), keine Kontaktdaten');
r = call({ aktion: 'person', token: sepp, k: hToni, ansicht: 'spieler' });
ok(r.ok && !r.nachname && r.anzeige === 'Toni' && /Trainer:innen und der Obmann/.test(r.hinweis), 'Person ohne Freigabe: nur Vorname + Hinweis');
r = call({ aktion: 'person', token: basti, k: hSepp, ansicht: 'obmann' });
ok(r.ok && r.stufe === 'obmann' && r.email === 'sepp@example.org', 'Person als Obmann: alle Stammdaten');
r = call({ aktion: 'person', token: sepp, k: hSepp, ansicht: 'obmann' });
ok(r.ok && r.stufe === 'mitglied' && r.ich, 'Ansicht Obmann ohne Obmann-Rolle bringt nichts extra');
r = call({ aktion: 'person', token: sepp, k: 'f'.repeat(24) });
ok(!r.ok, 'unbekannte Person abgelehnt');
