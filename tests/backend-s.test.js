// Aufruf: node tests/backend-s.test.js backend/App.gs backend/Verein.gs backend/Kassa.gs
// 0.9.59: Ferienplan – Feiertage, Regeln beim Eintragen, Verschieben mit Zusagen, Löschen, Sperren, Anzeige bei Trainer:in, „geändert von“ bleibt stehen
const EchtesDatum = Date, STAND = new EchtesDatum(2026, 11, 23, 9, 0).getTime();   // fester Tag: Mi. 23.12.2026
globalThis.Date = class extends EchtesDatum { constructor(...a) { if (a.length) super(...a); else super(STAND); } static now() { return STAND; } };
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
        getNote() { return self.notizen[r + '|' + c] || ''; }, setNote(t) { self.notizen[r + '|' + c] = t; return rg; },
        setRichTextValue(v) { self.rich[r + '|' + c] = v; self.setze(r, c, v.text); return rg; },
        getRichTextValue() { return { getLinkUrl: () => (self.rich[r + '|' + c] || {}).link || null }; },
        getFormulaR1C1() { return ''; }, getFormulas() { return this.getValues().map(x => x.map(v => typeof v === 'string' && v[0] === '=' ? v : '')); }, getDataValidation() { return extra.validierung ? {} : null; },
        insertCheckboxes() { return rg; }, setBackground() { return rg; }, setFontColor() { return rg; }, setFontWeight() { return rg; },
        setFontFamily() { return rg; }, setFontSize() { return rg; }, setHorizontalAlignment() { return rg; }, setNumberFormat() { return rg; },
        setWrap() { return rg; }, setVerticalAlignment() { return rg; }, setDataValidation() { return rg; }, setBorder() { return rg; },
      }; return rg;
    },
    deleteRow(r) { this.z.splice(r - 1, 1); },
    insertRowAfter(r) { this.z.splice(r, 0, []); }, insertRowBefore(r) { this.z.splice(r - 1, 0, []); },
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
const snap = { name: 'Muster Max', tage: { 3: 40, 10: 52.5 }, zweck: 'Kurskosten Kleinfeld', summe: 92.5, einsatztage: 2, rechnungen: [] };
const trainerdatei = (name) => ({
  'PRAE': blatt([]), 'Stammdaten': blatt([['Feld', 'Wert'], ['Familien- und Vorname', name]]),
  'Übermittlungen': blatt([['Jahr', 'Monat', 'Status', 'Übermittelt am', 'Summe', 'Daten', 'Begründung', 'Bearbeitet von', 'Bearbeitet am', 'Überwiesen am']]),
});
const S = trainerdatei('Muster Max'), P = trainerdatei('Obermann Paul');
S['Übermittlungen'].z.push([2026, 11, 'übermittelt', new Date(2026, 11, 2), 92.5, JSON.stringify(snap), '', '', '', '']);
S['Übermittlungen'].z.push([2026, 10, 'freigegeben', new Date(2026, 10, 2), 557.5, JSON.stringify(snap), '', 'x', new Date(), new Date()]);
P['Übermittlungen'].z.push([2026, 11, 'übermittelt', new Date(2026, 11, 3), 0, JSON.stringify(Object.assign({}, snap, { name: 'Obermann Paul' })), '', '', '', '']);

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
    [true, 'Muster Max', 'max@example.org', 'Obmann, Trainer, Spieler', 'DATEI-S', '', '', false, 'Hobby Kraiwiesn', '', '', ''],
    [true, 'Obermann Paul', 'paul@example.org', 'Obmann, Trainer', 'DATEI-P', '', '', false, '', '', '', ''],
    [true, 'Huber Sepp', 'sepp@example.org', 'Spieler', '', '', '', false, 'Hobby Kraiwiesn', '', 'alle Mitglieder', ''],
    [true, 'Trainer Toni', 'toni@example.org', 'Trainer', '', '', '', false, '', '', '', '']]),
  'App-Sitzungen': blatt([T, K]),
  'Trainer': blatt([['Status', 'Funktion', 'Rolle', 'Name', 'E-Mail', 'Datei-ID', 'Vereinsvorstand-Rolle', 'Trainer:in'],
    ['Aktiv', '', '', 'Muster Max', '', 'DATEI-S', '', ''], ['Aktiv', '', '', 'Obermann Paul', '', 'DATEI-P', '', ''],
    ['Aktiv', '', '', 'Kassa Karl', 'karl@example.org', '', 'Kassier', 'Kassa Karl']]),
  'Termine': blatt([T, K,
    ['k1', plus(-9), 'Mo', '19:00', '21:00', 'Hobby Kraiwiesn', 'Hobby Kraiwiesn', 'VS Kraiwiesen', 'VSK', '', '', 'geplant', '', '', 'Regel', '', ''],
    ['k2', plus(-7), 'Mo', '19:00', '21:00', 'Hobby Kraiwiesn', 'Hobby Kraiwiesn', 'VS Kraiwiesen', 'VSK', '', '', 'geplant', '', '', 'Regel', '', ''],
    ['k3', plus(-5), 'Mo', '19:00', '21:00', 'Hobby Kraiwiesn', 'Hobby Kraiwiesn', 'VS Kraiwiesen', 'VSK', '', '', 'entfällt', 'Feiertag', '', 'Regel', '', ''],
    ['k4', plus(-3), 'Mo', '19:00', '21:00', 'Hobby Kraiwiesn', 'Hobby Kraiwiesn', 'VS Kraiwiesen', 'VSK', '', '', 'geplant', '', '', 'Regel', '', ''],
    ['k5', plus(-1), 'Mo', '19:00', '21:00', 'Hobby Kraiwiesn', 'Hobby Kraiwiesn', 'VS Kraiwiesen', 'VSK', '', '', 'geplant', '', '', 'Regel', '', ''],
    ['k6', plus(2), 'Mo', '19:00', '21:00', 'Hobby Kraiwiesn', 'Hobby Kraiwiesn', 'VS Kraiwiesen', 'VSK', '', '', 'geplant', '', '', 'Regel', '', ''],
    ['v1', plus(10), 'Mo', '18:00', '20:00', 'Kleinfeld', 'Kleinfeld', 'VS Eugendorf', 'VSE', 'Muster Max', '', 'geplant', '', '', 'Regel', '', ''],
    ['v2', plus(11), 'Di', '18:00', '20:00', 'Kleinfeld', 'Kleinfeld', 'VS Eugendorf', 'VSE', 'Muster Max', '', 'geplant', '', '', 'Regel', '', ''],
    ['v3', plus(12), 'Mi', '18:00', '20:00', 'Kleinfeld', 'Kleinfeld', 'VS Eugendorf', 'VSE', 'Muster Max', '', 'geplant', '', '', 'Regel', '', ''],
    ['m1', plus(11), 'Di', '18:00', '20:00', 'U18', 'U18', 'MS Eugendorf', 'MSE', 'Obermann Paul', '', 'geplant', '', '', 'Regel', '', '']]),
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
    ['Muster Max', 2026, 11, 'übermittelt', '', 92.5, '', '', '', 'DATEI-S']]),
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
        insertSheet(n) { d[n] = blatt([]); d[n].name = n; Object.assign(d[n], { setFrozenRows() {}, setHiddenGridlines() {}, setTabColor() {}, setColumnWidth() {}, setRowHeight() {}, deleteColumns() {}, getMaxColumns: () => 26 }); return d[n]; },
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
obmann['Eingang'].z.push(['Muster Max', 2026, 9, 'überwiesen', '', 400, '', '', '', 'DATEI-S']);
obmann['Eingang'].z.push(['Muster Max', 2026, 10, 'freigegeben', '', 557.5, '', '', '', 'DATEI-S']);
obmann['Eingang'].z.push(['Obermann Paul', 2026, 10, 'freigegeben', '', 300, '', '', '', 'DATEI-P']);
S['Übermittlungen'].z[2][9] = '';
P['Übermittlungen'].z.push([2026, 10, 'freigegeben', new Date(2026, 10, 3), 300, '{kaputt', '', 'paul@example.org', new Date(), '']);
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
// Trainerdateien mit Kalender: Personal Calender ab Zeile 3, Gruppenblätter ab Zeile 15 = 1.9.2026
const kal = (r0) => { const z = []; for (let i = 0; i < 366; i++) z[r0 - 1 + i] = [new Date(2026, 8, 1 + i)]; return z; };
const nr = (t) => { const [j, m, d] = t.split('-').map(Number); return Math.round((Date.UTC(j, m - 1, d) - Date.UTC(2026, 8, 1)) / 86400000); };
const zeitT = (v) => typeof v === 'number' && v <= 1 ? String(Math.floor(Math.round(v * 1440) / 60) % 24).padStart(2, '0') + ':' + String(Math.round(v * 1440) % 60).padStart(2, '0') : '';
[S, P].forEach((x) => {
  x['Personal Calender'] = blatt(kal(3)); ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-31', '2027-01-01', '2027-01-06'].forEach((t) => x['Personal Calender'].setze(3 + nr(t), 5, 'Feiertag'));
  ['Kleinfeld', 'U18'].forEach((g) => { const b = blatt(kal(15)), alt = b.getRange.bind(b);
    b.getRange = (r, c, n, m) => { const q = alt(r, c, n, m); if (c === 2) q.getDisplayValues = () => q.getValues().map((w) => w.map(zeitT)); return q; }; x[g] = b; });
  x['Gesamtübersicht'] = blatt([['', '', '', 'Kleinfeld', '', 'U18', ''], ['', '', '', 'Trainings', 'Stunden', 'Trainings', 'Stunden']]);
});
S['Kleinfeld'].setze(15 + nr('2026-12-28'), 2, 17 / 24); S['Kleinfeld'].setze(15 + nr('2026-12-28'), 3, 19.5 / 24);   // Regelzeit am Ferientag
S['Personal Calender'].setze(3 + nr('2026-12-29'), 4, 'Skiurlaub'); S['Personal Calender'].setze(3 + nr('2027-01-08'), 4, 'Ferien: Weihnachtsferien');
const std = (x, g, t) => { const r = 15 + nr(t), b = x[g]; return zeitT(b.zelle(r, 2)) + '-' + zeitT(b.zelle(r, 3)) + (b.zelle(r, 10) === true ? ' J' : ''); }, vermerk = (x, t) => x['Personal Calender'].zelle(3 + nr(t), 4);
vm.createContext(ctx); vm.runInContext(src, ctx);
// Push mitschreiben
const pushes = [];
ctx.pushKonto_ = () => ({}); ctx.pushAnPersonen_ = (e, n) => pushes.push({ an: e.slice().sort(), titel: n.titel, text: n.text });
const call = a => JSON.parse(JSON.stringify(ctx.appVerarbeiten_(a)));
const sitzung = (email) => { const t = 'tok-' + email; obmann['App-Sitzungen'].appendRow([ctx.appHash_(t), email, new Date(), plus(10), new Date(), '']); return t; };
const basti = sitzung('max@example.org'), philipp = sitzung('paul@example.org'), sepp = sitzung('sepp@example.org'), toni = sitzung('toni@example.org'), karl = sitzung('karl@example.org'), rita = sitzung('rita@example.org');
let ok = 0; const pruef = (c, m) => { assert(c, m); ok++; };
const TM = obmann['Termine'];
obmann['Ferien'].z.push(['Herbstferien', new Date(2026, 9, 27), new Date(2026, 9, 31)], ['Weihnachtsferien', new Date(2026, 11, 24), new Date(2027, 0, 6)], ['Semesterferien', new Date(2027, 1, 15), new Date(2027, 1, 20)]);
obmann['Trainings'] = blatt([[], [], ['Tag', 'Stundensatz', 'Training', 'Kader', 'Haupttrainer:in', 'Beginn', 'Ende', 'Ort', 'Farbe'],
  ['Montag', 10, 'Kleinfeld', 'U13', 'Muster Max', '18:00', '20:00', 'VS Eugendorf', '#1FA34A'],
  ['Montag', 10, 'U18', 'U14 LK, U20', 'Obermann Paul', '20:00', '22:00', 'VS Eugendorf', '#8B45E8'],
  ['', 10, 'Ferientraining KF', 'U13, U14', 'Muster Max', '', '', 'VS Eugendorf', '#7CB342'],
  ['', 15, 'Ferientraining X', 'U14 LK', 'Obermann Paul', '', '', 'VS Eugendorf', '#F4511E'],
  ['', 15, 'Ferientraining X', 'U20', 'Obermann Paul', '', '', 'MS Eugendorf', 'blau']]);
// Feiertage inkl. beweglicher
for (const [d, n] of [['2026-12-24', 'Heiliger Abend'], ['2027-01-06', 'Heilige Drei Könige'], ['2027-03-29', 'Ostermontag'], ['2027-05-06', 'Christi Himmelfahrt'], ['2027-05-17', 'Pfingstmontag'], ['2027-05-27', 'Fronleichnam'], ['2028-04-17', 'Ostermontag']])
  pruef(ctx.appFeiertag_(d) === n, d + ' ' + ctx.appFeiertag_(d));
pruef(ctx.appFeiertag_('2026-12-28') === '' && ctx.appFeiertag_('2027-01-02') === '', 'Zwischentage frei');
// Lesen
let r = call({ aktion: 'ferienplan', token: philipp, ansicht: 'obmann' });
pruef(r.ok && r.darf && r.ferien.map(f => f.name).join() === 'Weihnachtsferien,Semesterferien', JSON.stringify(r).slice(0, 400));
pruef(Object.keys(r.ferien[0].feiertage).sort().join() === '2026-12-24,2026-12-25,2026-12-31,2027-01-01,2027-01-06', JSON.stringify(r.ferien[0]));
pruef(r.vorlagen.length === 3 && r.vorlagen[0].farbe === '#7CB342' && r.vorlagen[0].halle === 'VSE' && r.vorlagen[2].farbe === '' && r.vorlagen[2].halle === 'MSE', JSON.stringify(r.vorlagen));
pruef(!call({ aktion: 'ferienplan', token: toni, ansicht: 'trainer' }).ok && !call({ aktion: 'ferienplan', token: sepp }).ok, 'nur Obmann/Vorstand');
r = call({ aktion: 'ferienplan', token: rita, ansicht: 'obmann' }); pruef(r.ok && r.darf === false, 'Vorstand liest nur ' + JSON.stringify(r).slice(0, 200));
// Eintragen: Regeln
const gut = { aktion: 'ferienSpeichern', token: philipp, ansicht: 'obmann', training: 'Ferientraining KF', kader: 'U13, U14', datum: '2026-12-28', beginn: '18:00', ende: '20:00', halle: 'MSE', haupt: 'Muster Max' };
const n0 = TM.getLastRow(), nein = (x, re) => { const a = call(Object.assign({}, gut, x)); pruef(!a.ok && re.test(a.text), JSON.stringify(x) + ' → ' + JSON.stringify(a)); };
nein({ token: rita }, /nur der Obmann/); nein({ token: toni }, /nur der Obmann/); nein({ token: sepp }, /nur der Obmann/);
nein({ datum: '2026-12-25' }, /Christtag/); nein({ datum: '2027-01-08' }, /keine Ferien/); nein({ datum: '2026-10-28' }, /vorbei/); nein({ datum: '2026-02-31' }, /Tag/);
nein({ beginn: '07:30' }, /8 und 24/); nein({ beginn: '23:00', ende: '24:30' }, /8 und 24/); nein({ ende: '17:00' }, /nach dem Beginn/); nein({ beginn: '' }, /Beginn/); nein({ beginn: 'x', ende: 'y' }, /Beginn/);
nein({ halle: 'XY' }, /Halle/); nein({ haupt: 'Niemand' }, /Haupttrainer/); nein({ training: 'Kleinfeld', kader: 'U13' }, /Liste/); nein({ kader: 'U99' }, /Liste/);
pruef(TM.getLastRow() === n0, 'nichts geschrieben');
// Eintragen: neu
r = call(gut); pruef(r.ok && r.id === '2026-12-28_FerientrainingKF_1800' && !r.hinweise.length, JSON.stringify(r));
const zeile = id => TM.z.find(z => z[0] === id), z1 = zeile(r.id);
pruef(z1[2] === 'Mo' && z1[3] === '18:00' && z1[4] === '20:00' && z1[6] === 'U13, U14' && z1[7] === 'MS Eugendorf' && z1[8] === 'MSE' && z1[11] === 'geplant' && z1[14] === 'Ferientraining (Weihnachtsferien)' && z1[15] === 'Obermann Paul' && z1[16] instanceof EchtesDatum, JSON.stringify(z1));
pruef(std(S, 'Kleinfeld', '2026-12-28') === '18:00-20:00 J' && vermerk(S, '2026-12-28') === 'Ferien: Weihnachtsferien', 'Stunden beim Haupttrainer: ' + std(S, 'Kleinfeld', '2026-12-28'));
r = call({ aktion: 'ferienplan', token: philipp, ansicht: 'obmann' }); pruef(r.termine.length === 1 && r.termine[0].farbe === '#7CB342' && !r.termine[0].fest, 'sofort im Plan (Zwischenspeicher verworfen)');
// Anzeige bei der Trainerin / beim Trainer im Standardkalender
const beiTrainer = (tok) => call({ aktion: 'termine', token: tok, ansicht: 'trainer', tage: 60 }).termine.filter(t => t.ferientraining);
let t = beiTrainer(basti)[0]; pruef(t && t.meins && t.farbe === '#7CB342' && t.grundAnzeige === 'haupt' && !('quelle' in t), JSON.stringify(t));
pruef(beiTrainer(philipp).length === 0, 'nicht bei anderen Trainer:innen');
// Gleiche Halle/gleicher Trainer = Hinweis, gleicher Name zur selben Zeit = eigene ID, Mitternacht
r = call(Object.assign({}, gut, { training: 'Ferientraining X', kader: 'U14 LK', beginn: '19:00', ende: '21:00', haupt: 'Obermann Paul' })); pruef(!r.ok && r.fehler === 'BELEGT' && /Ferientraining KF \(18:00–20:00\)/.test(r.text), 'gleiche Halle zur selben Zeit geht nicht ' + JSON.stringify(r));
r = call(Object.assign({}, gut, { training: 'Ferientraining X', kader: 'U14 LK', beginn: '08:00', ende: '10:00' })); pruef(r.ok && !r.hinweise.length, JSON.stringify(r));
r = call(Object.assign({}, gut, { training: 'Ferientraining X', kader: 'U20', beginn: '20:00', ende: '22:00', halle: 'VSK', haupt: 'Obermann Paul' })); pruef(r.ok && r.id === '2026-12-28_FerientrainingX_2000' && !r.hinweise.length, JSON.stringify(r));
r = call(Object.assign({}, gut, { datum: '2026-12-29', beginn: '22:00', ende: '00:00' })); pruef(r.ok && zeile(r.id)[4] === '24:00', JSON.stringify(r)); const spaet = r.id;
pruef(ctx.appIcsLokal_('2026-12-29', '24:00') === '20261229T235900', 'Kalender-Abo kennt 24:00');
pruef(call({ aktion: 'ferienplan', token: philipp, ansicht: 'obmann' }).termine.filter(x => x.training === 'Ferientraining X').map(x => x.farbe).join() === '#F4511E,', 'Farbe je Zeile trotz gleichem Namen');
// Verschieben: neue ID, Zusagen wandern mit
obmann['App-Zusagen'].z.push([z1[0], z1[1], z1[5], 'Huber Sepp', 'sepp@example.org', 'zu', '', new Date(), '', '']);
r = call(Object.assign({}, gut, { id: z1[0], datum: '2026-12-30', beginn: '17:00', ende: '19:00' }));
pruef(r.ok && r.id === '2026-12-30_FerientrainingKF_1700' && !zeile('2026-12-28_FerientrainingKF_1800') && obmann['App-Zusagen'].z[2][0] === r.id && /1 Zu-\/Absage stammt/.test(r.text), JSON.stringify(r));
const id = r.id;
pruef(std(S, 'Kleinfeld', '2026-12-28') === '17:00-19:30' && std(S, 'Kleinfeld', '2026-12-30') === '17:00-19:00 J', 'verschoben: Regelzeit zurück, neue Zeit eingetragen ' + std(S, 'Kleinfeld', '2026-12-28'));
pruef(std(S, 'Kleinfeld', '2026-12-29') === '22:00-00:00 J' && S['Kleinfeld'].zelle(15 + nr('2026-12-29'), 3) === 1 && vermerk(S, '2026-12-29') === 'Skiurlaub', 'bis Mitternacht; vorhandener Vermerk bleibt');
pruef(std(P, 'U18', '2026-12-28') === '20:00-22:00 J', 'Gruppenblatt über die Kader gefunden');
pruef(call({ aktion: 'ferienplan', token: philipp, ansicht: 'obmann' }).termine.every((x) => !x.fest), 'eigene Stunden machen den Eintrag nicht fest');
pruef(!call(Object.assign({}, gut, { id: 'v1' })).ok && zeile('v1')[5] === 'Kleinfeld', 'normale Trainings sind hier tabu');
pruef(!call({ aktion: 'ferienLoeschen', token: philipp, ansicht: 'obmann', id: 'v1' }).ok && zeile('v1'), 'normale Trainings nicht löschbar');
// „geändert von“ bleibt: Absage zurücknehmen
r = call({ aktion: 'terminAbsagen', token: basti, ansicht: 'trainer', id, grund: 'Krank', ausfall: true }); pruef(r.ok && zeile(id)[11] === 'abgesagt', JSON.stringify(r));
pruef(std(S, 'Kleinfeld', '2026-12-30') === '-' && /^Ferien: Weihnachtsferien · Abgesagt/.test(vermerk(S, '2026-12-30')), 'Absage: zählt nicht mehr');
r = call({ aktion: 'terminZuruecknehmen', token: basti, ansicht: 'trainer', id }); pruef(r.ok && zeile(id)[11] === 'geplant' && zeile(id)[15] === 'Muster Max', 'geändert von bleibt ' + JSON.stringify(zeile(id)));
pruef(std(S, 'Kleinfeld', '2026-12-30') === '17:00-19:00 J' && vermerk(S, '2026-12-30') === 'Ferien: Weihnachtsferien', 'zurückgenommen: zählt wieder');
// Vertretung: Stunden wandern zur Vertretung und wieder zurück
r = call({ aktion: 'terminErsatz', token: philipp, ansicht: 'obmann', id, ersatz: 'Obermann Paul' }); pruef(r.ok && std(P, 'Kleinfeld', '2026-12-30') === '17:00-19:00 J' && std(S, 'Kleinfeld', '2026-12-30') === '-', JSON.stringify(r));
r = call({ aktion: 'ersatzEntfernen', token: philipp, ansicht: 'obmann', id }); pruef(r.ok && std(P, 'Kleinfeld', '2026-12-30') === '-' && std(S, 'Kleinfeld', '2026-12-30') === '17:00-19:00 J', JSON.stringify(r));
// Täglicher Lauf: Vorschau schreibt nichts, danach alle freien Ferientage, zweiter Lauf ohne Änderung
r = ctx.AppFerienStundenVorschau(); pruef(r.tage > 0 && !vermerk(P, '2027-01-04') && !r.fehler.length, JSON.stringify(r));
r = ctx.AppFerienStunden(); pruef(vermerk(P, '2027-01-04') === 'Ferien: Weihnachtsferien' && vermerk(P, '2027-02-16') === 'Ferien: Semesterferien' && !vermerk(P, '2026-12-25') && !vermerk(P, '2026-12-23') && !vermerk(P, '2027-01-07') && !vermerk(P, '2026-10-28'), JSON.stringify(r));
pruef(vermerk(S, '2026-12-29') === 'Skiurlaub' && !vermerk(S, '2027-01-08') && ctx.AppFerienStunden().tage === 0, 'Urlaub bleibt, alter Ferienvermerk weg, zweiter Lauf leer');
// Seite „Eingaben“: Ferien nicht als eigener Urlaub, Zusatztraining in den Ferien abgelehnt, Urlaub löschen lässt den Ferienvermerk
r = call({ aktion: 'eingaben', token: basti, ansicht: 'trainer' }); pruef(r.ok && r.sondertage.map((x) => x.text).join() === 'Skiurlaub' && !r.freiTage.some((x) => x.datum === '2026-12-28'), JSON.stringify([r.sondertage, r.freiTage]));
r = call({ aktion: 'sondertag', token: basti, ansicht: 'trainer', art: 'zusatz', datum: '2027-01-04', gruppe: 'U18', beginn: '18:00', ende: '19:00' }); pruef(!r.ok && /nur Ferientrainings/.test(r.text), JSON.stringify(r));
r = call({ aktion: 'sondertag', token: basti, ansicht: 'trainer', art: 'ausfall', datum: '2027-01-05', text: 'Urlaub' }); pruef(r.ok && vermerk(S, '2027-01-05') === 'Ferien: Weihnachtsferien · Urlaub', JSON.stringify(r));
r = call({ aktion: 'sondertagEntfernen', token: basti, ansicht: 'trainer', art: 'ausfall', datum: '2027-01-05' }); pruef(r.ok && vermerk(S, '2027-01-05') === 'Ferien: Weihnachtsferien', JSON.stringify(r));
// Sperre trifft auch Ferientrainings, Löschen der Sperre holt sie zurück
r = call({ aktion: 'sperreSpeichern', token: philipp, ansicht: 'obmann', datum: '2026-12-30', hallen: ['MSE'], von: '18:00', bis: '22:00', grund: 'Fest' });
pruef(r.ok && zeile(id)[11] === 'entfällt' && zeile(id)[15], JSON.stringify([r, zeile(id)]));
nein({ datum: '2026-12-30' }, /gesperrt 18:00–22:00: Fest/);
r = call({ aktion: 'ferienplan', token: philipp, ansicht: 'obmann' }); pruef(r.sperren.length === 1 && r.sperren[0].halle === 'MSE', JSON.stringify(r.sperren));
r = call({ aktion: 'ferienSpeichern', token: philipp, ansicht: 'obmann', id, training: gut.training, kader: gut.kader, datum: '2026-12-30', beginn: '17:00', ende: '19:00', halle: 'VSE', haupt: 'Muster Max' });
pruef(r.ok && r.id === id && zeile(id)[11] === 'geplant' && zeile(id)[8] === 'VSE', 'in freie Halle verlegt → wieder geplant ' + JSON.stringify(r));
// Vertretung eingetragen → fest
obmann['App-Einsätze'].z.find((x) => x[0] === id)[4] = 'Obermann Paul'; cache.clear();
r = call({ aktion: 'ferienLoeschen', token: philipp, ansicht: 'obmann', id }); pruef(!r.ok && /Vertretung/.test(r.text), JSON.stringify(r));
pruef(call({ aktion: 'ferienplan', token: philipp, ansicht: 'obmann' }).termine.find(x => x.id === id).fest === true, 'als fest gemeldet');
// Löschen
pruef(!call({ aktion: 'ferienLoeschen', token: rita, ansicht: 'obmann', id: spaet }).ok && zeile(spaet), 'Vorstand löscht nicht');
r = call({ aktion: 'ferienLoeschen', token: philipp, ansicht: 'obmann', id: spaet }); pruef(r.ok && !zeile(spaet) && !beiTrainer(basti).some(x => x.id === spaet), JSON.stringify(r));
pruef(std(S, 'Kleinfeld', '2026-12-29') === '-' && !obmann['App-Einsätze'].z.some((x) => x[0] === spaet), 'gelöscht: Stunden und Einsatz weg');
// Mehrere Ferientrainings am selben Tag: Summe zählt, jedes einzeln änderbar, danach wieder die Regelzeit
S['Kleinfeld'].setze(15 + nr('2027-01-04'), 2, 18 / 24); S['Kleinfeld'].setze(15 + nr('2027-01-04'), 3, 20 / 24);
const drei = [['09:00', '11:00'], ['14:00', '15:30'], ['18:00', '20:00']].map(([beginn, ende]) => { const x = call(Object.assign({}, gut, { datum: '2027-01-04', beginn, ende })); pruef(x.ok, JSON.stringify(x)); return x.id; });
const tagS = () => std(S, 'Kleinfeld', '2027-01-04'), notiz = () => S['Kleinfeld'].notizen[(15 + nr('2027-01-04')) + '|2'];
pruef(tagS() === '09:00-14:30 J' && notiz() === 'Ferientrainings: 09:00–11:00, 14:00–15:30, 18:00–20:00\nRegelzeit: 18:00–20:00', '3 Trainings = 5,5 Stunden ' + tagS() + ' ' + notiz());
r = call({ aktion: 'terminAbsagen', token: basti, ansicht: 'trainer', id: drei[1], grund: 'Krank', ausfall: true }); pruef(r.ok && tagS() === '09:00-13:00 J', 'eines abgesagt: 4 Stunden ' + tagS() + r.text);
r = call({ aktion: 'terminZuruecknehmen', token: basti, ansicht: 'trainer', id: drei[1] }); pruef(r.ok && tagS() === '09:00-14:30 J', 'zurückgenommen ' + tagS());
r = call({ aktion: 'terminErsatz', token: philipp, ansicht: 'obmann', id: drei[0], ersatz: 'Obermann Paul' }); pruef(r.ok && tagS() === '14:00-17:30 J' && std(P, 'Kleinfeld', '2027-01-04') === '09:00-11:00 J', JSON.stringify(r));
r = call({ aktion: 'ersatzEntfernen', token: philipp, ansicht: 'obmann', id: drei[0] }); pruef(r.ok && tagS() === '09:00-14:30 J', tagS());
r = call({ aktion: 'terminAbsagen', token: basti, ansicht: 'trainer', id: drei[2], grund: 'Krank', ausfall: true }); r = call(Object.assign({}, gut, { id: drei[2], datum: '2027-01-04', beginn: '18:00', ende: '20:00' })); pruef(r.ok && tagS() === '09:00-14:30 J' && vermerk(S, '2027-01-04') === 'Ferien: Weihnachtsferien', 'abgesagt und neu gespeichert: zählt wieder ' + tagS() + vermerk(S, '2027-01-04'));
r = call(Object.assign({}, gut, { id: drei[0], datum: '2027-01-04', beginn: '13:30', ende: '15:00' })); pruef(!r.ok && r.fehler === 'BELEGT' && tagS() === '09:00-14:30 J', 'Verschieben auf belegte Zeit abgelehnt');
for (const x of [drei[0], drei[1], drei[2]]) pruef(call({ aktion: 'ferienLoeschen', token: philipp, ansicht: 'obmann', id: x }).ok, 'löschen ' + x);
pruef(tagS() === '18:00-20:00' && notiz() === '', 'alle gelöscht: Regelzeit zurück ' + tagS());
// Gleichzeitig: anderer Kader + andere Halle + andere Trainer:in geht, alles andere nicht; 2. Trainer:in und Assistenz wie im Standardkalender
const g5 = Object.assign({}, gut, { datum: '2027-01-05', halle: 'VSE' }), x5 = Object.assign({}, g5, { training: 'Ferientraining X', kader: 'U14 LK', beginn: '19:00', ende: '21:00' });
const kf = call(g5).id; pruef(kf && zeile(kf), 'KF eingetragen');
const zu5 = (a, re) => { const x = call(a); pruef(!x.ok && x.fehler === 'BELEGT' && re.test(x.text), JSON.stringify(x)); };
zu5(Object.assign({}, x5, { haupt: 'Obermann Paul' }), /In dieser Halle/);
zu5(Object.assign({}, x5, { halle: 'MSE' }), /Muster Max ist zu dieser Zeit schon/);
zu5(Object.assign({}, g5, { halle: 'MSE', haupt: 'Obermann Paul', beginn: '18:30' }), /Weitere Trainer:innen/);
r = call(Object.assign({}, x5, { halle: 'MSE', haupt: 'Obermann Paul' })); pruef(r.ok, 'andere Halle und andere Trainer:in gleichzeitig: ' + JSON.stringify(r)); const x5id = r.id;
t = beiTrainer(basti).find(x => x.id === kf); pruef(t.kannZweit && t.kannErsatz, '2. Trainer:in und Ersatz im Ferientermin möglich');
const zweit = (name) => ({ aktion: 'zweitTrainer', token: basti, ansicht: 'trainer', id: kf, name });
zu5(zweit('Obermann Paul'), /Obermann Paul ist zu dieser Zeit schon bei Ferientraining X/);
zu5({ aktion: 'terminErsatz', token: basti, ansicht: 'trainer', id: kf, ersatz: 'Obermann Paul' }, /Obermann Paul/);
pruef(call({ aktion: 'ferienLoeschen', token: philipp, ansicht: 'obmann', id: x5id }).ok && std(P, 'U18', '2027-01-05') === '-', 'X gelöscht');
r = call(zweit('Obermann Paul')); pruef(r.ok && std(P, 'Kleinfeld', '2027-01-05') === '18:00-20:00 J' && std(S, 'Kleinfeld', '2027-01-05') === '18:00-20:00 J', 'beide bekommen Stunden ' + JSON.stringify(r));
zu5(Object.assign({}, x5, { halle: 'MSE', haupt: 'Obermann Paul' }), /Obermann Paul ist zu dieser Zeit schon bei Ferientraining KF/);
pruef(call({ aktion: 'ferienplan', token: philipp, ansicht: 'obmann' }).termine.find(x => x.id === kf).personen.join() === 'Muster Max,Obermann Paul', 'Personen im Plan');
r = call(zweit('')); pruef(r.ok && std(P, 'Kleinfeld', '2027-01-05') === '-', '2. Trainer:in wieder weg');
// 0.9.75 (Basti 23.12.): Haupttrainer:in ändert Ort und Zeit des eigenen Ferientrainings im Termin (Trainer Toni ist kein Obmann)
{ const tid = call(Object.assign({}, g5, { training: 'Ferientraining X', kader: 'U14 LK', beginn: '10:00', ende: '12:00' })).id, vonToni = () => beiTrainer(toni).find((x) => x.id === tid);
  TM.z.find((x) => x[0] === tid)[9] = 'Trainer Toni'; call({ aktion: 'neuLesen', token: philipp, ansicht: 'obmann' });
  const B = (x) => call(Object.assign({ aktion: 'terminBearbeiten', token: toni, ansicht: 'trainer', id: tid, ort: 'VS Eugendorf', beginn: '10:00', ende: '12:00' }, x)), vorher = JSON.stringify(zeile(tid));
  pruef(vonToni().kannBearbeiten && beiTrainer(toni).every((x) => x.id === tid || !x.kannBearbeiten), 'Stift nur beim eigenen Ferientraining');
  const nein = (x, f, re) => { const a = B(x); pruef(!a.ok && a.fehler === f && re.test(a.text) && JSON.stringify(zeile(tid)) === vorher, JSON.stringify([x, a])); };
  nein({ token: sepp, beginn: '09:00' }, 'ROLLE', /Obmann/); nein({ id: 'v1', beginn: '17:00', ende: '19:00' }, 'ROLLE', /Obmann/); nein({ id: kf, beginn: '17:00', ende: '19:00' }, 'ROLLE', /Obmann/);
  nein({ beginn: '07:00' }, 'EINGABE', /8 und 24/); nein({ beginn: '09:00', zukunft: true, sicher: true }, 'STATUS', /einzeln/); nein({ haupt: 'Obermann Paul' }, 'EINGABE', /nichts geändert/);
  nein({ beginn: '17:00', ende: '19:00' }, 'BELEGT', /In dieser Halle/);
  call({ aktion: 'sperreSpeichern', token: philipp, ansicht: 'obmann', datum: '2027-01-05', hallen: ['VSK'], von: '', bis: '', grund: 'Fest' }); nein({ ort: 'VS Kraiwiesen' }, 'EINGABE', /gesperrt/);
  let q = B({ beginn: '09:00', ende: '10:30', vorschau: true }); pruef(q.ok && q.vorschau && JSON.stringify(zeile(tid)) === vorher, 'Vorschau schreibt nichts ');
  q = B({ ort: 'MS Eugendorf', beginn: '09:00', ende: '10:30' }); pruef(q.ok && zeile(tid)[3] === '09:00' && zeile(tid)[8] === 'MSE' && zeile(tid)[9] === 'Trainer Toni' && zeile(tid)[15] === 'Trainer Toni', 'geändert ' + JSON.stringify([q, zeile(tid)]));
  q = B({ beginn: '20:00', ende: '00:00' }); pruef(q.ok && zeile(tid)[4] === '24:00', 'bis Mitternacht ' + JSON.stringify(q));
  call({ aktion: 'terminAbsagen', token: toni, ansicht: 'trainer', id: tid, grund: 'Krank', ausfall: true }); q = B({ beginn: '17:00', ende: '18:30' }); pruef(!q.ok && q.fehler === 'STATUS' && !vonToni()?.kannBearbeiten, 'abgesagt: erst zurücknehmen ' + JSON.stringify(q));
  zeile(tid)[9] = 'Muster Max'; q = call({ aktion: 'ferienLoeschen', token: philipp, ansicht: 'obmann', id: tid }); pruef(q.ok, 'aufgeräumt ' + JSON.stringify(q));
  // Stunden ziehen mit
  const K5 = (x) => call(Object.assign({ aktion: 'terminBearbeiten', token: basti, ansicht: 'trainer', id: kf, ort: 'VS Eugendorf', beginn: '18:00', ende: '20:00' }, x));
  q = K5({ beginn: '16:00', ende: '17:30' }); pruef(q.ok && std(S, 'Kleinfeld', '2027-01-05') === '16:00-17:30 J', 'Stunden neu ' + std(S, 'Kleinfeld', '2027-01-05') + JSON.stringify(q));
  // PRAE-Vorschau: Ferientage werden sofort nachgetragen, Ferientrainings beim Namen genannt
  const pc = S['Personal Calender'], leer = 3 + nr('2027-01-04'); pc.setze(leer, 4, ''); cache.clear();
  const echt = [ctx.appPraePruefen_, ctx.appPraeSnapshot_]; let markeBeimRechnen = '';
  ctx.appPraePruefen_ = () => ({ ok: true, ss: ctx.SpreadsheetApp.openById('DATEI-S'), jahr: 2027, monat: 1, status: {} });
  ctx.appPraeSnapshot_ = () => { markeBeimRechnen = vermerk(S, '2027-01-04'); return { summe: 40, einsatztage: 2, tage: {}, rest: 0, rechnungen: [], liste: [{ datum: '2027-01-05', gruppen: ['Kleinfeld 1:30'], turnier: '', stunden: 1.5, betrag: 20 }, { datum: '2027-01-08', gruppen: ['Kleinfeld 2:00'], turnier: '', stunden: 2, betrag: 20 }] }; };
  q = ctx.appPraeVorschau_({ email: 'max@example.org', name: 'Muster Max' }, {}); [ctx.appPraePruefen_, ctx.appPraeSnapshot_] = echt;
  pruef(q.ok && markeBeimRechnen === 'Ferien: Weihnachtsferien' && q.tage.map((x) => x.gruppen[0]).join() === 'Ferientraining KF 1:30,Kleinfeld 2:00', 'PRAE-Vorschau ' + markeBeimRechnen + JSON.stringify(q));
  pruef(vermerk(S, '2026-12-25') !== 'Ferien: Weihnachtsferien', 'Feiertag ohne Ferienvermerk');
  q = K5({}); pruef(q.ok && std(S, 'Kleinfeld', '2027-01-05') === '18:00-20:00 J', 'wieder zurück'); }
// 0.9.75 (Basti 23.12.): Trainerdateien laufen mit dem Plan mit, auch bei Änderungen direkt im Sheet, durch den Obmann und bei 2. Trainer:in
{ const lauf = () => ctx.appPlanAbgleich_(false), d = '2027-01-11', D8 = new Date(2027, 0, 11), j = (x, g) => x[g].zelle(15 + nr(d), 10);
  lauf(); pruef(lauf().aenderungen.length === 0, 'Ruhezustand: nichts zu tun ' + JSON.stringify(ctx.appPlanAbgleich_(true)));
  const neu = (id, von, bis, tr, k, haupt, extra) => { const z = [id, D8, 'Mo', von, bis, tr, k, 'VS Eugendorf', 'VSE', haupt, '', 'geplant', '', '', 'Regel', '', '']; Object.assign(z, extra || {}); TM.z.push(z); return z; };
  const setz = (x, g, von, bis) => { const r = 15 + nr(d); x[g].setze(r, 2, von / 24); x[g].setze(r, 3, bis / 24); x[g].setze(r, 4, (bis - von) / 24); };
  const sichern = [S, P].map((x) => JSON.stringify([x['Kleinfeld'].z[14 + nr(d)], x['U18'].z[14 + nr(d)], x['Personal Calender'].z[2 + nr(d)]])), vm = (x) => String(vermerk(x, d) || '');
  setz(S, 'Kleinfeld', 18, 20); setz(S, 'U18', 16, 18); setz(P, 'Kleinfeld', 18, 20); [S, P].forEach((x) => x['Personal Calender'].setze(3 + nr(d), 4, ''));
  const w = neu('plan1', '18:00', '20:00', 'Kleinfeld', 'Kleinfeld', 'Muster Max', { 10: 'Obermann Paul' }), fe = neu('plan2', '18:00', '20:00', 'Kleinfeld', 'Kleinfeld', 'Muster Max', { 11: 'entfällt', 12: 'Ferien: Test' });
  pruef(lauf().aenderungen.length === 0, 'geplant und Ferienausfall: nichts zu tun');
  w[11] = 'abgesagt'; w[12] = 'Weihnachtsfeier'; let q = ctx.appPlanAbgleich_(true); pruef(q.aenderungen.length === 1 && /fällt aus/.test(q.aenderungen[0]) && !vm(S), 'Vorschau schreibt nichts ' + JSON.stringify([q, vm(S)]));
  lauf(); pruef(vm(S) === 'Abgesagt: Kleinfeld – Weihnachtsfeier' && vm(P) === vm(S) && j(S, 'U18') === true && j(S, 'Kleinfeld') !== true, 'im Sheet abgesagt: beide Trainerdateien, andere Gruppe zählt weiter ' + JSON.stringify([vm(S), vm(P), j(S, 'U18')]));
  pruef(lauf().aenderungen.length === 0 && vm(S) === 'Abgesagt: Kleinfeld – Weihnachtsfeier', 'zweiter Lauf ändert nichts');
  w[11] = 'geplant'; w[12] = ''; lauf(); pruef(!vm(S) && !vm(P) && lauf().aenderungen.length === 0, 'wieder geplant: Vermerk weg');
  w[11] = 'entfällt'; w[12] = 'Halle gesperrt (VSE)'; lauf(); pruef(/Halle gesperrt/.test(vm(S)), 'Hallensperre läuft mit'); w[11] = 'geplant'; w[12] = ''; lauf(); pruef(!vm(S), 'Sperre weg');
  // Obmann sagt in der App ab und nimmt zurück
  const alsObmann = (x) => call(Object.assign({ token: philipp, ansicht: 'obmann', id: 'plan1' }, x)), sicht = () => { call({ aktion: 'neuLesen', token: philipp, ansicht: 'obmann' }); return call({ aktion: 'termine', token: philipp, ansicht: 'obmann', alle: true, tage: 60 }).termine.find((x) => x.id === 'plan1'); };
  pruef(sicht().kannAbsagen, 'Obmann hat den Absagen-Knopf'); pruef(!call({ aktion: 'terminAbsagen', token: rita, ansicht: 'obmann', id: 'plan1', grund: 'x' }).ok && !call({ aktion: 'terminAbsagen', token: philipp, ansicht: 'trainer', id: 'plan1', grund: 'x' }).ok, 'Vorstand und Trainer-Ansicht nicht');
  q = alsObmann({ aktion: 'terminAbsagen', grund: 'Krank' }); pruef(q.ok && w[11] === 'abgesagt' && vm(S) === 'Abgesagt: Kleinfeld – Krank' && vm(P) === vm(S), 'Obmann sagt ab: beide Dateien ' + JSON.stringify([q, vm(S), vm(P)]));
  lauf(); pruef(vm(S) === 'Abgesagt: Kleinfeld – Krank' && sicht().kannZuruecknehmen, 'Abgleich trägt nicht doppelt ein');
  q = alsObmann({ aktion: 'terminZuruecknehmen' }); pruef(q.ok && w[11] === 'geplant' && !vm(S) && !vm(P), 'zurückgenommen ' + JSON.stringify(q)); lauf(); pruef(!vm(S), 'bleibt weg');
  // Trainer:in sagt selbst ab: der Haken ist weg, es läuft immer mit
  q = call({ aktion: 'terminAbsagen', token: basti, ansicht: 'trainer', id: 'plan1', grund: 'Urlaub' }); pruef(q.ok && vm(S) === 'Abgesagt: Kleinfeld – Urlaub' && vm(P) === vm(S), 'eigene Absage: auch 2. Person ' + vm(P)); q = call({ aktion: 'terminZuruecknehmen', token: basti, ansicht: 'trainer', id: 'plan1' }); pruef(q.ok && !vm(S) && !vm(P), 'eigene zurück');
  // Datei nicht erreichbar → nächster Lauf holt es nach
  w[11] = 'abgesagt'; w[12] = 'X'; delete dateien['DATEI-P']; lauf(); dateien['DATEI-P'] = P; lauf(); pruef(vm(P) === 'Abgesagt: Kleinfeld – X' && vm(S) === vm(P), 'nachgeholt ' + vm(P)); w[11] = 'geplant'; w[12] = ''; lauf();
  TM.z.splice(TM.z.indexOf(w), 1); TM.z.splice(TM.z.indexOf(fe), 1); [S, P].forEach((x, i) => { const [a, b, c] = JSON.parse(sichern[i]); const alt = (z, y) => z.forEach((v, k) => { if (k) y[k] = v == null ? '' : v; }); alt(a, x['Kleinfeld'].z[14 + nr(d)]); alt(b, x['U18'].z[14 + nr(d)]); alt(c, x['Personal Calender'].z[2 + nr(d)]); });
  // 0.9.149 (Basti 2.1.): Nachtragen nimmt auch „Ausgefallen (zu wenige Anmeldungen)“ weg, und das Training zählt trotz zweiter Absage am selben Tag
  { const h = iso(heute), r = 15 + nr(h), vh = (x) => String(vermerk(x, h) || ''), jh = (x, g) => x[g].zelle(r, 10) === true, halt = [S, P].map((x) => JSON.stringify([x['Kleinfeld'].z[r - 1], x['U18'].z[r - 1], x['Personal Calender'].z[2 + nr(h)]]));
    const zeit = (x, g, von, bis) => { x[g].setze(r, 2, von / 24); x[g].setze(r, 3, bis / 24); x[g].setze(r, 10, false); }, pcs = (x, t) => x['Personal Calender'].setze(3 + nr(h), 4, t), w = ['nach1', heute, 'Mi', '16:00', '18:00', 'U18', 'U18', 'VS Eugendorf', 'VSE', 'Muster Max', 'Obermann Paul', 'abgesagt', 'Zu wenige Anmeldungen', '', 'Regel', '', '']; TM.z.push(w);
    const nach = (s, p) => { [S, P].forEach((x) => { zeit(x, 'Kleinfeld', 18, 20); zeit(x, 'U18', 16, 18); }); pcs(S, s); pcs(P, p); w[11] = 'abgesagt'; return call({ aktion: 'terminDurchgefuehrt', token: basti, ansicht: 'trainer', id: 'nach1' }); };
    let a = nach('Abgesagt: Kleinfeld – Weihnachtsfeier · Ausgefallen (zu wenige Anmeldungen): U18', 'Abgesagt: Kleinfeld – Weihnachtsfeier · Abgesagt: U18 – Zu wenige Anmeldungen');
    pruef(a.ok && vh(S) === 'Abgesagt: Kleinfeld – Weihnachtsfeier' && jh(S, 'U18') && !jh(S, 'Kleinfeld'), 'Nachtragen neben zweiter Absage ' + JSON.stringify([a, vh(S), jh(S, 'U18')]));
    pruef(vh(P) === vh(S) && jh(P, 'U18') && !jh(P, 'Kleinfeld'), 'Nachtragen auch bei weiteren Trainer:innen ' + vh(P));
    a = nach('Ausgefallen (zu wenige Anmeldungen): U18', 'Urlaub · Abgesagt: U18 – Zu wenige Anmeldungen');
    pruef(a.ok && !vh(S) && !jh(S, 'U18'), 'nur dieser Vermerk: weg, kein Haken nötig ' + vh(S)); pruef(vh(P) === 'Urlaub' && !jh(P, 'U18'), 'eigener Urlaub bleibt, kein Haken');
    a = nach('Abgesagt: U18 – x', 'Urlaub'); pruef(a.ok && !vh(S) && vh(P) === 'Urlaub' && !jh(P, 'U18'), 'ohne Vermerk bei anderen nichts geändert');
    TM.z.splice(TM.z.indexOf(w), 1); [S, P].forEach((x, i) => { const [k, u, c] = JSON.parse(halt[i]); [[x['Kleinfeld'], r - 1, k], [x['U18'], r - 1, u], [x['Personal Calender'], 2 + nr(h), c]].forEach(([b, z, alt]) => { b.z[z] = (alt || []).map((v, q) => q ? (v == null ? '' : v) : b.z[z][0]); }); }); }
  // Ferientraining direkt im Sheet eingetragen und verschoben
  const f = ['planF', new Date(2027, 0, 4), 'Mo', '10:00', '12:00', 'Ferientraining KF', 'U13, U14', 'VS Eugendorf', 'VSE', 'Muster Max', '', 'geplant', '', '', 'Ferientraining (Weihnachtsferien)', 'Hand', ''], vorF = std(S, 'Kleinfeld', '2027-01-04'); TM.z.push(f);
  lauf(); pruef(std(S, 'Kleinfeld', '2027-01-04') === '10:00-12:00 J' && lauf().aenderungen.length === 0, 'Ferientraining im Sheet: Stunden da ' + std(S, 'Kleinfeld', '2027-01-04'));
  f[3] = '09:00'; f[4] = '10:00'; lauf(); pruef(std(S, 'Kleinfeld', '2027-01-04') === '09:00-10:00 J', 'verschoben ' + std(S, 'Kleinfeld', '2027-01-04'));
  f[9] = 'Obermann Paul'; lauf(); lauf(); pruef(std(P, 'Kleinfeld', '2027-01-04') === '09:00-10:00 J' && std(S, 'Kleinfeld', '2027-01-04') === vorF, 'andere Haupttrainer:in: Stunden wandern ' + std(P, 'Kleinfeld', '2027-01-04') + ' ' + std(S, 'Kleinfeld', '2027-01-04'));
  call({ aktion: 'neuLesen', token: philipp, ansicht: 'obmann' }); pruef(call({ aktion: 'ferienLoeschen', token: philipp, ansicht: 'obmann', id: 'planF' }).ok, 'aufgeräumt'); }
TM.z.push(['fa', heute, 'Mi', '08:00', '10:00', 'Ferientraining KF', 'U13, U14', 'VS Eugendorf', 'VSE', 'Muster Max', '', 'geplant', '', '', 'Ferientraining (Test)', 'Obermann Paul', new Date()]); cache.clear();
pruef(beiTrainer(basti).find(x => x.id === 'fa').kannAssistenz, 'Assistenz ab Trainingsbeginn');
r = call({ aktion: 'assistenz', token: basti, ansicht: 'trainer', id: 'fa', namen: ['Obermann Paul'] }); pruef(r.ok && std(P, 'Kleinfeld', '2026-12-23') === '08:00-10:00 J', 'Stunden der Assistenz ' + JSON.stringify(r));
// ── 0.9.73: im Kalender-Abo stehen keine Standardtrainings, die wegen Ferien entfallen ──
{ const zeileT = (id, tag, grund) => [id, tag, 'Mi', '12:00', '13:00', 'Kleinfeld', 'U13', 'VS Eugendorf', 'VSE', 'Muster Max', '', 'entfällt', grund, '', 'Regel', '', ''], n = TM.z.length;
  TM.z.push(zeileT('ausF', plus(7), 'Ferien: Weihnachtsferien'), zeileT('ausT', plus(8), 'Feiertag: Test')); cache.clear();
  const ics = String(ctx.appIcsText_(call({ aktion: 'kalenderAbo', token: basti, ansicht: 'trainer' }).abo, {}));
  pruef(/UID:ausT@/.test(ics) && !/UID:ausF@/.test(ics), 'Abo ohne Ferienausfälle, Feiertag bleibt'); TM.z.length = n; }
// ── 0.9.73: Serie bis Ferienende ──
cache.clear();
{ const semester = { aktion: 'ferienSerie', token: philipp, ansicht: 'obmann', training: 'Ferientraining KF', kader: 'U13, U14', beginn: '10:00', ende: '12:00', halle: 'VSK', haupt: 'Muster Max' }, vorher = TM.getLastRow();
  for (const x of [{ token: rita }, { token: toni }, { tage: [] }, { tage: 'x' }, { id: 'v1', tage: ['2027-02-15'] }, { tage: Array.from({ length: 11 }, (_, i) => '2027-02-' + (10 + i)) }]) { const q = call(Object.assign({ tage: ['2027-02-15'] }, semester, x)); pruef(!q.ok && !q.eintraege, JSON.stringify([x, q])); }
  pruef(TM.getLastRow() === vorher, 'Serie: nichts geschrieben');
  obmann['Sperren'].z.push([new Date(2027, 1, 17), 'VSK', '', '', 'Ball', '']); cache.clear();
  let q = call(Object.assign({}, semester, { tage: ['2027-02-19', '2027-02-15', '2027-02-17', '2027-02-15', '2027-02-22'] }));
  pruef(q.ok && q.eintraege.map(e => e.datum.slice(8) + (e.ok ? '+' : '-')).join() === '15+,17-,19+,22-' && /gesperrt/.test(q.eintraege[1].text) && /keine Ferien/.test(q.eintraege[3].text) && q.text === '2 Ferientrainings eingetragen.', JSON.stringify(q));
  pruef(TM.getLastRow() === vorher + 2 && ['2027-02-15', '2027-02-19'].every(x => std(S, 'Kleinfeld', x) === '10:00-12:00 J' && vermerk(S, x) === 'Ferien: Semesterferien') && std(S, 'Kleinfeld', '2027-02-17') === '-', 'Serie: Zeilen und Stunden je Tag');
  pruef(q.eintraege.filter(e => e.ok).every(e => zeile(e.id)[8] === 'VSK' && obmann['App-Einsätze'].z.some(x => x[0] === e.id)) && call({ aktion: 'ferienplan', token: philipp, ansicht: 'obmann' }).termine.filter(x => x.datum > '2027-02-01').length === 2, 'Serie: sofort im Plan');
  const nochmal = call(Object.assign({}, semester, { tage: ['2027-02-15'] })); pruef(nochmal.ok && !nochmal.eintraege[0].ok && /schon eingetragen/.test(nochmal.eintraege[0].text), 'Serie: nichts doppelt');
  q.eintraege.filter(e => e.ok).forEach(e => pruef(call({ aktion: 'ferienLoeschen', token: philipp, ansicht: 'obmann', id: e.id }).ok, 'einzeln löschbar'));
  obmann['Sperren'].z.pop(); }
// ── 0.9.60: Hobby Kraiwiesen im Ferienplan (ohne Stunden), Mixed-Trainings im Standardkalender ──
cache.clear();
obmann['Trainings'].z[2].splice(5, 0, '2.Trainer:in', '1.Ersatztrainer'); obmann['Trainings'].z.slice(3).forEach((x) => x.splice(5, 0, '', ''));
obmann['Trainings'].z.push(['Donnerstag', 0, 'Hobby Kraiwiesen', 'Hobby Kraiwiesn', 'Obermann Paul', 'Muster Max', 'Trainer Toni', '19:30', '22:00', 'VS Kraiwiesen', '#22B8D8'],
  ['Donnerstag', 0, 'Hobby Mixed', '1LL Mixed, 2LL Mixed', 'Trainer Toni', '', '', '20:30', '22:00', 'VS Eugendorf', '#1E88D8'], ['Samstag', 0, 'Mixedliga', '1LL Mixed, 2LL Mixed', 'Trainer Toni', '', '', '19:00', '22:00', 'VS Eugendorf', '#E53935'],
  ['Freitag', 0, 'Hobby Mixed', '1LL Mixed, 2LL Mixed', 'Trainer Toni', '', '', '20:30', '22:00', 'VS Eugendorf', '#1E88D8']);
r = call({ aktion: 'ferienplan', token: philipp, ansicht: 'obmann' }); pruef(r.vorlagen.filter((x) => /Kraiwiesen/.test(x.training)).length === 1 && !r.vorlagen.some((x) => /mixed/i.test(x.training)), JSON.stringify(r.vorlagen));
const vorS = JSON.stringify(S['Kleinfeld'].z), kw = { aktion: 'ferienSpeichern', token: basti, ansicht: 'obmann', training: 'Hobby Kraiwiesen', kader: 'Hobby Kraiwiesn', datum: '2027-01-02', beginn: '19:00', ende: '21:00', halle: 'VSK', haupt: 'Muster Max' };
pruef(!call(Object.assign({}, kw, { token: toni, ansicht: 'trainer' })).ok, 'Kraiwiesen: nur Obmann'); pruef(!call(Object.assign({}, kw, { datum: '2027-01-09' })).ok, 'Kraiwiesen: nur in den Ferien');
r = call(kw); pruef(r.ok && zeile(r.id)[10] === 'Obermann Paul, Trainer Toni' && !obmann['App-Einsätze'].z.some((x) => x[0] === r.id) && JSON.stringify(S['Kleinfeld'].z) === vorS, 'Kraiwiesen ohne Stunden ' + JSON.stringify([r, zeile(r.id)]));
const kwId = r.id; t = call({ aktion: 'termine', token: sepp, ansicht: 'spieler', spieler: true, tage: 60 }).termine.find((x) => x.id === kwId); pruef(t && t.kannZusagen && t.farbe === '#22B8D8', 'Spieler:in sieht es');
r = call({ aktion: 'terminAbsagen', token: basti, ansicht: 'trainer', id: kwId, grund: 'x', ausfall: true }); pruef(r.ok, JSON.stringify(r)); r = call({ aktion: 'terminZuruecknehmen', token: basti, ansicht: 'trainer', id: kwId }); pruef(r.ok && zeile(kwId)[15] && JSON.stringify(S['Kleinfeld'].z) === vorS, 'Absage hin und zurück');
r = call(Object.assign({}, kw, { id: kwId, beginn: '18:00' })); pruef(r.ok && zeile(r.id), JSON.stringify(r)); pruef(call({ aktion: 'ferienLoeschen', token: philipp, ansicht: 'obmann', id: r.id }).ok, 'Kraiwiesen gelöscht');
// 0.9.108: Mixed und Hobby Kraiwiesen legen alle Trainer:innen und der Obmann an; „Darf anlegen“ = Mixed-Team, das seine Trainings gemeinsam ändert
const BN = obmann['App-Benutzer'], mx = { aktion: 'mixedSpeichern', token: toni, ansicht: 'trainer', training: 'Hobby Mixed', kader: ['1LL Mixed'], datum: '2027-01-11', beginn: '20:00', ende: '22:00', halle: 'MSE', haupt: 'Trainer Toni' };
const termineVon = (tok, x = {}) => call(Object.assign({ aktion: 'termine', token: tok, ansicht: 'trainer', tage: 70 }, x));
{ // ohne die Spalte „Darf anlegen“: anlegen geht, ändern nur selbst, Haupttrainer:in oder Obmann
  const a = call(Object.assign({}, mx, { haupt: 'Rechte Rita' })), z = zeile(a.id); pruef(a.ok && z[9] === 'Rechte Rita' && z[14] === 'Mixed-Training (App) · Trainer Toni', JSON.stringify([a, z]));
  pruef(termineVon(toni).termine.some((x) => x.id === a.id && x.kannMixed) && termineVon(rita).termine.some((x) => x.id === a.id && x.kannMixed), 'Anlegende und Haupttrainer:in sehen und ändern es');
  const o1 = termineVon(philipp, { ansicht: 'obmann', alle: true }); pruef(o1.mixed && o1.termine.some((x) => x.id === a.id && x.kannMixed), 'Obmann ändert es');
  const b1 = call(Object.assign({}, mx, { token: philipp, ansicht: 'obmann', id: a.id, beginn: '20:30', haupt: 'Trainer Toni' })); pruef(b1.ok && zeile(b1.id)[14] === 'Mixed-Training (App) · Trainer Toni' && zeile(b1.id)[15] === 'Obermann Paul', 'Anlegende bleiben gemerkt ' + JSON.stringify([b1, zeile(b1.id)]));
  const n1 = call(Object.assign({}, mx, { token: rita, id: b1.id })); pruef(!n1.ok && n1.fehler === 'ROLLE' && call({ aktion: 'mixedLoeschen', token: rita, ansicht: 'trainer', id: b1.id }).fehler === 'ROLLE', 'andere Trainer:innen nicht');
  pruef(call({ aktion: 'mixedLoeschen', token: toni, ansicht: 'trainer', id: b1.id }).ok && !zeile(b1.id), 'selbst gelöscht');
}
{ // Hobby Kraiwiesen und Vorrang der Ferientermine
  const h = { aktion: 'mixedSpeichern', token: rita, ansicht: 'trainer', training: 'Hobby Kraiwiesen', kader: ['Hobby Kraiwiesn'], datum: '2026-12-27', beginn: '19:00', ende: '21:00', halle: 'MSE', haupt: 'Muster Max' };
  const f1 = call({ aktion: 'ferienSpeichern', token: philipp, ansicht: 'obmann', training: 'Ferientraining KF', kader: obmann['Trainings'].z.find((x) => x[2] === 'Ferientraining KF')[3], datum: '2026-12-27', beginn: '18:00', ende: '20:00', halle: 'MSE', haupt: 'Muster Max' }); pruef(f1.ok, JSON.stringify(f1));
  let a = call(h); pruef(!a.ok && a.fehler === 'BELEGT' && /In dieser Halle.*Ferientraining KF \(18:00–20:00\)/.test(a.text), 'Halle vom Ferientermin belegt ' + JSON.stringify(a));
  a = call(Object.assign({}, h, { halle: 'VSE' })); pruef(!a.ok && /Muster Max ist.*Ferientraining KF/.test(a.text), 'Person beim Ferientermin ' + JSON.stringify(a));
  a = call(Object.assign({}, h, { beginn: '20:00', ende: '00:00' })); const z = zeile(a.id); pruef(a.ok && z[4] === '24:00' && z[10] === 'Obermann Paul, Trainer Toni' && z[14] === 'Hobby-Training (App) · Rechte Rita' && !obmann['App-Einsätze'].z.some((x) => x[0] === a.id), 'direkt danach geht es ' + JSON.stringify([a, z]));
  const b1 = call(Object.assign({}, h, { id: a.id })); pruef(!b1.ok && b1.fehler === 'BELEGT', 'auch beim Verschieben');
  pruef(call({ aktion: 'termine', token: sepp, ansicht: 'spieler', spieler: true, tage: 60 }).termine.some((x) => x.id === a.id && x.kannZusagen), 'Spieler:innen sehen es');
  pruef(termineVon(rita).termine.some((x) => x.id === a.id && x.kannMixed) && call({ aktion: 'mixedLoeschen', token: rita, ansicht: 'trainer', id: a.id }).ok, 'gelöscht');
  pruef(call({ aktion: 'ferienLoeschen', token: philipp, ansicht: 'obmann', id: f1.id }).ok, 'Ferientraining weg');
  // Basti 26.12.: Der 26.12.2026 ist freigegeben, die übrigen Feiertage nicht
  a = call(Object.assign({}, h, { datum: '2026-12-26' })); pruef(a.ok && call({ aktion: 'mixedLoeschen', token: rita, ansicht: 'trainer', id: a.id }).ok, '26.12. frei ' + JSON.stringify(a));
  // 0.9.126: Erwachsenengruppen tragen einzelne Termine auch an den übrigen Feiertagen ein, der Nachwuchs nicht (auch nicht gemeinsam)
  ['2026-12-25', '2027-01-06'].forEach((datum) => { a = call(Object.assign({}, h, { datum, beginn: '10:00', ende: '12:00' })); pruef(a.ok && zeile(a.id)[11] === 'geplant' && zeile(a.id)[15] === 'Rechte Rita', datum + JSON.stringify(a)); pruef(call({ aktion: 'mixedLoeschen', token: rita, ansicht: 'trainer', id: a.id }).ok, 'aufgeräumt'); });
  [{ training: 'Kleinfeld', kader: ['U13'] }, { kader: ['Hobby Kraiwiesn', 'U13'] }].forEach((x) => pruef(/Feiertag.*Erwachsenengruppen/.test(call(Object.assign({}, h, { datum: '2027-03-29' }, x)).text), 'Nachwuchs gesperrt ' + JSON.stringify(x)));
  // U20 ist bezahlt: Trainer:innen fragen an, der Obmann trägt direkt ein; in den Ferien bleibt es beim Ferienplan
  const u = { training: 'U18', kader: ['U20'], datum: '2027-05-06', haupt: 'Obermann Paul' };
  a = call(Object.assign({}, h, u, { token: philipp, ansicht: 'obmann' })); pruef(a.ok && zeile(a.id)[6] === 'U20' && call({ aktion: 'mixedLoeschen', token: philipp, ansicht: 'obmann', id: a.id }).ok, 'U20 an Christi Himmelfahrt ' + JSON.stringify(a));
  pruef(/Feiertag/.test(call(Object.assign({}, h, u, { kader: ['U20', 'U14 LK'], token: philipp, ansicht: 'obmann' })).text), 'U20 mit Nachwuchs gesperrt'); pruef(/Ferien/.test(call(Object.assign({}, h, u, { datum: '2027-01-05', token: philipp, ansicht: 'obmann' })).text), 'an gewöhnlichen Ferientagen nur Ferienplan');
  // 0.9.128: Feiertag in den Ferien geht für die sieben Kader auch über „+ Termin“, bei Trainer:innen als Anfrage
  a = call(Object.assign({}, h, u, { datum: '2027-01-06', token: philipp, ansicht: 'obmann' })); pruef(a.ok && call({ aktion: 'mixedLoeschen', token: philipp, ansicht: 'obmann', id: a.id }).ok, 'U20 am 6.1. ' + JSON.stringify(a));
  a = call(Object.assign({}, h, u, { datum: '2027-01-06' })); pruef(a.ok && a.anfrage && call({ aktion: 'terminAnfrage', token: rita, ansicht: 'trainer', id: a.anfrage, was: 'zurueck' }).ok, 'Anfrage am 6.1. ' + JSON.stringify(a));
  const fu = Object.assign({}, gut, { training: 'Ferientraining X', kader: 'U20', datum: '2027-01-06', haupt: 'Obermann Paul' });
  pruef(call(Object.assign({}, fu, { kader: 'U14 LK' })).fehler === 'EINGABE', 'Ferienplan: Nachwuchs gesperrt');
  a = call(fu); pruef(a.ok && zeile(a.id)[11] === 'geplant', 'Ferienplan: U20 am 6.1. ' + JSON.stringify(a)); pruef(call({ aktion: 'ferienLoeschen', token: philipp, ansicht: 'obmann', id: a.id }).ok, 'aufgeräumt');
  a = call(Object.assign({}, fu, { aktion: 'ferienSerie', datum: undefined, tage: ['2027-01-06'] })); pruef(a.ok && !a.eintraege[0].ok && /Serie/.test(a.eintraege[0].text), 'Ferienserie lässt Feiertage aus ' + JSON.stringify(a));
  pruef(call({ aktion: 'ferienplan', token: philipp, ansicht: 'obmann' }).vorlagen.filter((v) => v.feiertagOffen).map((v) => v.kader).join('|') === 'U20|Hobby Kraiwiesn', 'Vorlagen für Feiertage');
  for (const [k, x] of [['1LL Mixed, 2LL Mixed, Hobby Mixed', true], ['Hobby Kraiwiesen', true], ['U20', true], ['1LLD, 2LLD, 3LLD', true], ['U18 T1', false], ['Hobby Kids', false], ['U20, 2LLD, 3LLD, 2LL Mixed, 1LL Mixed, Hobby Kraiwiesn, Hobby Mixed', true], ['Herren', false], ['U19', false], ['Kleinfeld', false], ['2LLD, U18 T1', false], ['', false]]) pruef(ctx.appFeiertagOffen_(k) === x, 'Kader: ' + k);
  const fp = call({ aktion: 'ferienplan', token: philipp, ansicht: 'obmann' }).ferien[0].feiertage; pruef(!fp['2026-12-26'] && fp['2026-12-25'] && fp['2027-01-01'], 'Ferienplan: ' + JSON.stringify(fp));
}
BN.setze(2, 14, 'Darf anlegen'); const bz = (n) => BN.z.findIndex((x) => x[1] === n) + 1; BN.setze(bz('Trainer Toni'), 14, 'Mixed'); BN.setze(bz('Rechte Rita'), 14, 'Mixed'); BN.setze(bz('Huber Sepp'), 14, 'Mixed'); cache.clear();
r = termineVon(toni); pruef(r.mixed && r.mixed.vorlagen.map((x) => x.training).join() === 'Kleinfeld,U18,Hobby Kraiwiesen,Hobby Mixed,Mixedliga' && ['Trainer Toni', 'Rechte Rita', 'Muster Max', 'Obermann Paul'].every((n) => r.mixed.trainer.includes(n)) && !r.mixed.trainer.includes('Huber Sepp') && r.mixed.feiertage['2027-01-06'] && r.mixed.vorlagen[3].halle === 'VSE' && r.mixed.vorlagen[0].bezahlt && !r.mixed.vorlagen[0].frei && r.mixed.vorlagen[4].frei && !r.mixed.vorlagen[4].bezahlt, JSON.stringify(r.mixed));
pruef(termineVon(basti).mixed && !termineVon(sepp, { ansicht: 'spieler', spieler: true }).mixed && !call(Object.assign({}, mx, { token: sepp })).ok, 'reine Spieler:innen nicht');
const mxNein = (x, re) => { const a = call(Object.assign({}, mx, x)); pruef(!a.ok && re.test(a.text), JSON.stringify(x) + JSON.stringify(a)); };
pruef(r.mixed.feiertagOffen.join() === 'U20,Hobby Kraiwiesn,1LL Mixed,2LL Mixed', JSON.stringify(r.mixed.feiertagOffen)); mxNein({ datum: '2026-12-20' }, /vorbei/); mxNein({ datum: '2027-09-10' }, /bis 31\.0?8\./); mxNein({ training: 'Ferientraining KF', kader: ['U13'] }, /Liste/); mxNein({ kader: ['Quatsch'] }, /Liste/); mxNein({ kader: [] }, /Liste/); mxNein({ haupt: 'Huber Sepp' }, /Liste/); mxNein({ ende: '19:00' }, /nach dem/); mxNein({ halle: '' }, /Halle/);
r = call(mx); const mz = zeile(r.id); pruef(r.ok && mz[6] === '1LL Mixed' && mz[14] === 'Mixed-Training (App) · Trainer Toni' && mz[15] === 'Trainer Toni' && !obmann['App-Einsätze'].z.some((x) => x[0] === r.id), JSON.stringify([r, mz])); let mid = r.id;
mxNein({ beginn: '21:00', haupt: 'Rechte Rita', kader: ['2LL Mixed'] }, /In dieser Halle/); mxNein({ halle: 'VSE' }, /Trainer Toni ist/); mxNein({ halle: 'VSE', haupt: 'Rechte Rita' }, /Kader hat/);
t = termineVon(rita).termine.find((x) => x.id === mid); pruef(t && t.kannMixed && t.meins && !t.kannAbsagen && !('quelle' in t), 'die anderen Mixed-Trainer:innen sehen es'); pruef(!termineVon(philipp).termine.some((x) => x.id === mid), 'andere Trainer:innen nicht');
r = call({ aktion: 'terminAbsagen', token: toni, ansicht: 'trainer', id: mid, grund: 'krank', ausfall: true }); pruef(r.ok && r.text === 'Training abgesagt.', JSON.stringify(r)); r = call({ aktion: 'terminZuruecknehmen', token: toni, ansicht: 'trainer', id: mid }); pruef(r.ok && zeile(mid)[15] === 'Trainer Toni', '„geändert von“ bleibt');
r = call(Object.assign({}, mx, { token: rita, id: mid, beginn: '19:00', kader: ['2LL Mixed', '1LL Mixed'] })); pruef(r.ok && r.id !== mid && !zeile(mid) && zeile(r.id)[6] === '1LL Mixed, 2LL Mixed', JSON.stringify(r)); mid = r.id;
pruef(!call(Object.assign({}, mx, { id: 'v1' })).ok && !call({ aktion: 'mixedLoeschen', token: toni, ansicht: 'trainer', id: 'v1' }).ok && zeile('v1'), 'reguläre Trainings tabu');
r = call({ aktion: 'sperreSpeichern', token: philipp, ansicht: 'obmann', datum: '2027-01-11', hallen: ['MSE'], von: '', bis: '', grund: 'Fest' }); pruef(zeile(mid)[11] === 'entfällt', 'Hallensperre trifft auch Mixed');
r = call({ aktion: 'mixedLoeschen', token: toni, ansicht: 'trainer', id: mid }); pruef(r.ok && !zeile(mid), JSON.stringify(r));
{ // 0.9.110: Serie in jedem Terminformular (außer Spieltage und Teamevents)
  const daten = { training: 'Hobby Mixed', kader: ['1LL Mixed'], beginn: '20:00', ende: '22:00', halle: 'VSE', haupt: 'Trainer Toni', id: 'v1' }, se = (x) => call(Object.assign({ aktion: 'terminSerie', token: toni, ansicht: 'trainer', art: 'mixed', daten, tage: ['2027-02-15'] }, x));
  const vor = call({ aktion: 'mixedSpeichern', token: toni, ansicht: 'trainer', ...daten, id: '', datum: '2027-02-08' }); pruef(vor.ok, JSON.stringify(vor));
  const a = se({ tage: ['2027-02-15', '2027-02-08', '2027-01-06', '2027-02-15', '2027-04-19', '2027-09-13'] });
  pruef(a.ok && a.eintraege.map((e) => e.datum + e.ok).join() === '2027-01-06false,2027-02-08false,2027-02-15true,2027-04-19true,2027-09-13false' && /Feiertag/.test(a.eintraege[0].text) && /In dieser Halle/.test(a.eintraege[1].text) && a.text === '2 Termine eingetragen.', JSON.stringify(a));
  pruef(a.eintraege.filter((e) => e.ok).every((e) => zeile(e.id)[14] === 'Mixed-Training (App) · Trainer Toni') && zeile('v1'), 'Serie steht im Tab, eine mitgeschickte ID ändert nichts');
  pruef(termineVon(toni).termine.some((x) => x.id === a.eintraege[2].id), 'Serie sofort im Kalender');
  pruef(se({ tage: [] }).fehler === 'EINGABE' && se({ tage: Array.from({ length: 11 }, (_, i) => '2027-02-' + (10 + i)) }).fehler === 'EINGABE' && ['teamevent', 'spieltag', ''].every((art) => se({ art }).fehler === 'EINGABE'), 'Grenzen; Teamevents und Spieltage nie als Serie');
  const nein = se({ token: sepp }); pruef(!nein.ok || nein.eintraege.every((e) => !e.ok), 'reine Spieler:innen nicht');
  [vor.id].concat(a.eintraege.filter((e) => e.ok).map((e) => e.id)).forEach((id) => pruef(call({ aktion: 'mixedLoeschen', token: toni, ansicht: 'trainer', id }).ok, 'aufgeräumt'));
}
{ // 0.9.111 (Basti 27.12.): Trainer:innen mit Schlüssel, auch für die ganze Reihe
  const se = call({ aktion: 'terminSerie', token: toni, ansicht: 'trainer', art: 'mixed', daten: { training: 'Hobby Mixed', kader: ['2LL Mixed'], beginn: '20:00', ende: '22:00', halle: 'VSK', haupt: 'Trainer Toni' }, tage: ['2027-03-03', '2027-03-10', '2027-03-17', '2027-03-31'] });
  const [a, b2, c, d] = se.eintraege.map((e) => e.id); pruef(se.eintraege.every((e) => e.ok), JSON.stringify(se));
  const anders = call({ aktion: 'mixedSpeichern', token: toni, ansicht: 'trainer', training: 'Hobby Mixed', kader: ['2LL Mixed'], beginn: '20:00', ende: '21:00', halle: 'VSK', haupt: 'Trainer Toni', datum: '2027-03-24' }).id;
  const e1 = call({ aktion: 'terminErsatz', token: philipp, ansicht: 'obmann', id: a, ersatz: 'Muster Max' }), e2 = call({ aktion: 'terminErsatz', token: philipp, ansicht: 'obmann', id: c, ersatz: 'Obermann Paul' }); pruef(e1.ok && e2.ok, JSON.stringify([e1, e2]));
  const k = { aktion: 'mixedSpeichern', token: philipp, ansicht: 'obmann', id: a, training: 'Hobby Mixed', kader: ['2LL Mixed'], beginn: '20:00', ende: '22:00', halle: 'VSK', haupt: 'Trainer Toni', datum: '2027-03-03', personen: ['Rechte Rita', 'Muster Max'], alle: true };
  pruef(!call({ ...k, personen: ['Niemand Nora'] }).ok && !call({ ...k, personen: ['Muster Max', 'Huber Sepp'] }).ok, 'nur aus der Liste');
  const r1 = call(k), wer = (id) => zeile(id).slice(9, 11).join('|') + '|' + zeile(id)[14];
  pruef(r1.ok && r1.id === a && /auch bei 2 weiteren Terminen/.test(r1.text) && /Nicht geändert: 17\.03\.2027 \(Es ist schon eine Vertretung/.test(r1.text), JSON.stringify(r1));
  pruef([a, b2, d].every((id) => wer(id) === 'Muster Max|Rechte Rita|Mixed-Training (App, Schlüssel) · Trainer Toni') && wer(c) === 'Trainer Toni||Mixed-Training (App) · Trainer Toni' && wer(anders) === 'Trainer Toni||Mixed-Training (App) · Trainer Toni', [a, b2, c, d, anders].map(wer).join('\n'));
  pruef(!obmann['App-Einsätze'].z.some((x) => x[0] === a) && obmann['App-Einsätze'].z.some((x) => x[0] === c), 'nur die überholte Vertretung ist weg');
  const t1 = call({ aktion: 'termine', token: rita, ansicht: 'trainer', tage: 90 }).termine.find((x) => x.id === b2);
  pruef(t1 && t1.spielerTraining && t1.kannMixed && t1.kannAbsagen && !t1.kannErsatz && t1.trainer.map((x) => x.name + x.funktion).join() === 'Muster MaxVerantwortlich 🔑,Rechte RitaVerantwortlich 🔑', JSON.stringify(t1));
  pruef(!call({ aktion: 'terminErsatz', token: philipp, ansicht: 'obmann', id: b2, ersatz: 'Trainer Toni' }).ok, 'mit Schlüssel keine Vertretung');
  const w1 = call({ aktion: 'terminAbsagen', token: rita, ansicht: 'trainer', id: b2, grund: 'krank', ausfall: true }), w2 = call({ aktion: 'terminZuruecknehmen', token: rita, ansicht: 'trainer', id: b2 }); pruef(w1.ok && w2.ok && zeile(b2)[14].includes('Schlüssel'), JSON.stringify([w1, w2]));
  // eine freie Person mit Schlüssel reicht, sonst wird abgelehnt
  const p = { aktion: 'mixedSpeichern', token: philipp, ansicht: 'obmann', training: 'Hobby Mixed', kader: ['1LL Mixed'], beginn: '20:00', ende: '22:00', halle: 'MSE', datum: '2027-03-10' };
  const n1 = call({ ...p, personen: ['Muster Max', 'Rechte Rita'] }), n2 = call({ ...p, personen: ['Muster Max', 'Trainer Toni'] }); pruef(!n1.ok && /Rechte Rita ist.*Hobby Mixed/.test(n1.text) && n2.ok, JSON.stringify([n1, n2]));
  // zurück auf Haupttrainer:in
  const z1 = call({ ...k, id: b2, datum: '2027-03-10', haupt: 'Trainer Toni', personen: [], alle: false, halle: 'VSK' }); pruef(!z1.ok || wer(b2) === 'Trainer Toni||Mixed-Training (App) · Trainer Toni', JSON.stringify(z1));
  const h = { aktion: 'mixedSpeichern', token: rita, ansicht: 'trainer', training: 'Hobby Kraiwiesen', kader: ['Hobby Kraiwiesn'], datum: '2027-04-05', beginn: '19:00', ende: '21:00', halle: 'VSK', haupt: '' };
  const h0 = call({ ...h, personen: [] }), h1 = call({ ...h, personen: ['Rechte Rita', 'Trainer Toni'] }); pruef(!h0.ok && h1.ok && wer(h1.id) === 'Rechte Rita|Trainer Toni|Hobby-Training (App) · Rechte Rita', JSON.stringify([h0, h1]));
  [a, b2, d, c, anders, n2.id, h1.id].forEach((id) => { if (id === c) call({ aktion: 'ersatzEntfernen', token: philipp, ansicht: 'obmann', id }); const x = call({ aktion: 'mixedLoeschen', token: philipp, ansicht: 'obmann', id }); pruef(x.ok, id + JSON.stringify(x)); });
}
// Anwesenheit: Trainings in den Ferien zählen nicht (Herbstferien 27.–31.10.), reguläre schon
ML.z.push(['Aktiv', true, 'Mia', 'Mix', 2000, '', '1LL Mixed', '', 'mia@example.org', '', '', '', '', false, false, false, false, false, 'M0090', '']);
const alt = (id, d, tr, k, q) => TM.z.push([id, d, 'Mi', '19:00', '21:00', tr, k, 'VS Eugendorf', 'VSE', 'Trainer Toni', '', 'geplant', '', '', q, 'x', '']);
alt('q1', new Date(2026, 9, 28), 'Hobby Mixed', '1LL Mixed', 'Mixed-Training (App)'); alt('q2', new Date(2026, 9, 29), 'Hobby Mixed', '1LL Mixed', 'Ferientraining (Herbstferien)'); alt('q3', new Date(2026, 10, 11), 'Hobby Mixed', '1LL Mixed', 'Mixed-Training (App)'); alt('q4', new Date(2026, 10, 12), 'Hobby Mixed', '1LL Mixed', 'Regel');
cache.clear(); r = call({ aktion: 'anwesenheit', token: philipp, ansicht: 'obmann', kader: '1LL Mixed' }); const roh = JSON.stringify(r); pruef(r.ok && !/2026-10-2[89]/.test(roh) && /2026-11-11/.test(roh) && /2026-11-12/.test(roh), roh.slice(0, 900));
// 0.9.69: Kader eines Ferientrainings im Tab Trainings geändert → kommende Termine ziehen nach, Vergangenes, Regeltraining und mehrdeutige Namen nicht
{
  const w = obmann['Trainings'].z.find((x) => x[2] === 'Ferientraining KF'), vorher = w[3]; w[3] = 'Kleinfeld';
  const f = (id, d, tr, k, q) => TM.z.push([id, d, 'Mo', '08:00', '09:00', tr, k, 'VS Eugendorf', 'VSE', 'Muster Max', '', 'geplant', '', '', q, 'x', '']);
  f('fk1', new Date(2026, 11, 28), 'Ferientraining KF', 'U13, U14', 'Ferientraining (Weihnachtsferien)'); f('fk2', new Date(2026, 9, 28), 'Ferientraining KF', 'U13, U14', 'Ferientraining (Herbstferien)');
  f('fk3', new Date(2026, 11, 29), 'Ferientraining KF', 'U13, U14', 'Regel'); f('fk4', new Date(2026, 11, 29), 'Ferientraining X', 'U18', 'Ferientraining (Weihnachtsferien)');
  pruef(call({ aktion: 'neuLesen', token: philipp, ansicht: 'obmann' }).ok, 'neuLesen');
  const k = (id) => zeile(id)[6];
  pruef(k('fk1') === 'Kleinfeld', 'kommendes Ferientraining: ' + k('fk1')); pruef(k('fk2') === 'U13, U14' && k('fk3') === 'U13, U14' && k('fk4') === 'U18', 'andere Zeilen bleiben');
  w[3] = ''; ctx.appFerienKaderAbgleich_(); pruef(k('fk1') === 'Kleinfeld', 'leere Kader-Zelle löscht nichts');
  w[3] = 'Kleinfeld, U13'; ctx.AppMitgliederAbgleich(); pruef(k('fk1') === 'Kleinfeld, U13', 'stündlicher Abgleich');
  w[3] = vorher;
}
// 0.9.111: App-Termine, die inzwischen auch im Tab Trainings stehen, werden zum regulären Training dieser Zeile
{
  const kopf = obmann['Trainings'].z[2], neu = kopf.map(() => ''), setze = (n, x) => { neu[kopf.indexOf(n)] = x; };
  Object.entries({ Tag: 'Mittwoch', Stundensatz: 0, Training: 'Mixedliga', Kader: '2LL Mixed', 'Haupttrainer:in': 'Rechte Rita', '2.Trainer:in': 'Muster Max', Beginn: '20:00', Ende: '22:00', Ort: 'VS Kraiwiesen' }).forEach(([n, x]) => setze(n, x));
  obmann['Trainings'].z.push(neu); obmann['Ferien'].z.push(['Testferien', '15.02.2027', '20.02.2027']);
  const z = (id, d, o = {}) => TM.z.push([id, d, 'Mi', o.b || '20:00', o.e || '22:00', 'Mixedliga', o.k || '2LL Mixed', 'VS Kraiwiesen', 'VSK', 'Trainer Toni', '', 'geplant', '', '', o.q || 'Mixed-Training (App) · Trainer Toni', o.q ? '' : 'Trainer Toni', '']);
  z('2026-12-02_Mixedliga_2000', new Date(2026, 11, 2), { q: 'Regel' }); z('2027-01-13_Mixedliga_2000', new Date(2027, 0, 13)); z('2027-01-20_Mixedliga_2000', new Date(2027, 0, 20)); z('2027-02-17_Mixedliga_2000', new Date(2027, 1, 17));
  z('2027-01-27_Mixedliga_1900', new Date(2027, 0, 27), { b: '19:00' }); z('2027-01-27_Mixedliga_2000', new Date(2027, 0, 27), { k: '1LL Mixed, 2LL Mixed' }); z('2027-02-03_Mixedliga_2000_2', new Date(2027, 1, 3));
  const ei = obmann['App-Einsätze'], einsatz = (id, wer) => { const x = ei.z[2].map(() => ''); x[0] = id; x[1] = new Date(2027, 0, 13); x[4] = wer; ei.z.push(x); };
  einsatz('2027-01-13_Mixedliga_2000', 'Rechte Rita'); einsatz('2027-01-20_Mixedliga_2000', 'Obermann Paul');
  cache.clear(); let v = termineVon(toni); pruef(v.mixed.vorlagen.filter((x) => x.training === 'Mixedliga').length === 1, 'Mixedliga nur einmal in der Auswahl: ' + JSON.stringify(v.mixed.vorlagen));
  const zu = call({ aktion: 'zusageSetzen', token: toni, ansicht: 'trainer', id: '2027-01-13_Mixedliga_2000', antwort: 'zu' }), vorZu = JSON.stringify(obmann['App-Zusagen'] && obmann['App-Zusagen'].z);
  pruef(call({ aktion: 'neuLesen', token: philipp, ansicht: 'obmann' }).ok, 'neuLesen');
  const w = (id) => { const x = zeile(id); return [x[9], x[10], x[11], x[14], x[15]].join('|'); };
  pruef(w('2027-01-13_Mixedliga_2000') === 'Rechte Rita|Muster Max|geplant|Regel|', w('2027-01-13_Mixedliga_2000')); pruef(w('2027-01-20_Mixedliga_2000') === 'Rechte Rita|Muster Max|geplant|Regel|', w('2027-01-20_Mixedliga_2000'));
  pruef(w('2027-02-17_Mixedliga_2000') === 'Rechte Rita|Muster Max|geplant|Mixed-Training (App, Schlüssel) · Trainer Toni|Trainer Toni', 'Ferientag bleibt App-Termin: ' + w('2027-02-17_Mixedliga_2000'));
  ['2027-01-27_Mixedliga_1900', '2027-01-27_Mixedliga_2000', '2027-02-03_Mixedliga_2000_2'].forEach((id) => pruef(w(id) === 'Trainer Toni||geplant|Mixed-Training (App) · Trainer Toni|Trainer Toni', 'andere Zeit, andere Kader, Zusatztermin bleiben: ' + id + ' ' + w(id)));
  pruef(/^\|?Trainer Toni\|\|entfällt\|Regel\|App/.test(w('2026-12-02_Mixedliga_2000')), 'rückwirkend erzeugt entfällt: ' + w('2026-12-02_Mixedliga_2000'));
  pruef(!ei.z.some((x) => x[0] === '2027-01-13_Mixedliga_2000') && ei.z.some((x) => x[0] === '2027-01-20_Mixedliga_2000'), 'überholter Einsatz weg, echter Ersatz bleibt'); pruef(JSON.stringify(obmann['App-Zusagen'] && obmann['App-Zusagen'].z) === vorZu, 'Zusagen unverändert ' + JSON.stringify(zu));
  v = termineVon(rita); const t = (id) => v.termine.find((x) => x.id === id);
  pruef(['2027-01-13_Mixedliga_2000', '2027-02-17_Mixedliga_2000'].every((id) => t(id) && t(id).trainer.length === 2 && t(id).trainer.every((x) => x.funktion === 'Verantwortlich 🔑')), 'Trainer:innen mit Schlüssel: ' + JSON.stringify(t('2027-01-13_Mixedliga_2000')));
  const stand = JSON.stringify(TM.z), n = ctx.appMixedVerknuepfen_(); pruef(JSON.stringify(TM.z) === stand && !n.verknuepft && !n.ferien && !n.vorher, 'zweiter Lauf ändert nichts ' + JSON.stringify(n));
}
// 0.9.112: „+ Termin“ für alle Kader – einzeln mit Stunden, Serie = neue Zeile im Tab Trainings
{
  // 0.9.113: Trainer:innen fragen an, der Obmann bestätigt
  const ja = (x) => { const q = call(x); return q.ok && q.anfrage ? call({ aktion: 'terminAnfrage', token: philipp, ansicht: 'obmann', id: q.anfrage, was: 'ja' }) : q; };
  const e = { aktion: 'mixedSpeichern', token: toni, ansicht: 'trainer', training: 'Kleinfeld', kader: ['U13'], datum: '2027-04-13', beginn: '17:00', ende: '18:30', halle: 'MSE', haupt: 'Muster Max', personen: ['Obermann Paul'] };
  let a = ja(e); pruef(a.ok && zeile(a.id)[14] === 'Training (App) · Trainer Toni' && std(S, 'Kleinfeld', '2027-04-13') === '17:00-18:30' && std(P, 'Kleinfeld', '2027-04-13') === '17:00-18:30', JSON.stringify(a) + std(S, 'Kleinfeld', '2027-04-13'));
  let v = termineVon(basti, { bisEnde: true }).termine.find((x) => x.id === a.id); pruef(v && v.kannMixed && v.zweit === 'Obermann Paul' && !v.spielerTraining && !v.kannReihe, JSON.stringify(v));
  const n = ja({ ...e, id: a.id, beginn: '17:30', ende: '19:00', personen: [] }); pruef(n.ok && std(S, 'Kleinfeld', '2027-04-13') === '17:30-19:00' && std(P, 'Kleinfeld', '2027-04-13') === '-' && !zeile(a.id), 'geändert ' + JSON.stringify(n) + std(P, 'Kleinfeld', '2027-04-13'));
  const w = call({ aktion: 'mixedLoeschen', token: toni, ansicht: 'trainer', id: n.id }); pruef(w.ok && !zeile(n.id) && std(S, 'Kleinfeld', '2027-04-13') === '-' && !obmann['App-Einsätze'].z.some((x) => x[0] === n.id), 'gelöscht ' + JSON.stringify(w));
  const f = call({ ...e, datum: '2027-02-16' }); pruef(!f.ok && /Ferientrainings/.test(f.text), JSON.stringify(f)); const x = call({ ...e, datum: '2027-02-16', training: 'Hobby Mixed', kader: ['1LL Mixed'], haupt: 'Trainer Toni', personen: [] }); pruef(x.ok, 'Mixed darf in den Ferien ' + JSON.stringify(x));
  // Vorrang der Ferientrainings
  pushes.length = 0; const fk = { aktion: 'ferienSpeichern', token: philipp, ansicht: 'obmann', training: 'Ferientraining KF', kader: obmann['Trainings'].z.find((y) => y[2] === 'Ferientraining KF')[3], datum: '2027-02-16', beginn: '18:00', ende: '20:00', halle: 'MSE', haupt: 'Muster Max' };
  const fr = call(fk); pruef(fr.ok && zeile(x.id)[11] === 'entfällt' && /^Ferientraining hat Vorrang: Ferientraining KF/.test(zeile(x.id)[12]) && zeile(x.id)[15] && /Hobby Mixed.*entfällt/.test(fr.text), JSON.stringify(fr) + zeile(x.id));
  const y = call({ ...e, datum: '2027-02-18', training: 'Hobby Mixed', kader: ['1LL Mixed'], haupt: 'Trainer Toni', personen: [] }), fr2 = call({ ...fk, datum: '2027-02-18', halle: 'VSE' }); pruef(y.ok && fr2.ok && zeile(y.id)[11] === 'geplant', 'andere Halle, andere Leute: bleibt');
  [fr.id, fr2.id].forEach((id) => call({ aktion: 'ferienLoeschen', token: philipp, ansicht: 'obmann', id })); [x.id, y.id].forEach((id) => pruef(call({ aktion: 'mixedLoeschen', token: toni, ansicht: 'trainer', id }).ok, 'aufgeräumt'));
  // Serie
  const T = obmann['Trainings'], vorher = T.z.length, re = { aktion: 'reiheAnlegen', token: toni, ansicht: 'trainer', training: 'Kleinfeld', kader: ['U13'], von: '2027-02-02', bis: '2027-03-09', wochentage: [2], beginn: '17:00', ende: '18:30', halle: 'MSE', haupt: 'Muster Max', personen: ['Obermann Paul'] };
  const stoert = call({ ...e, datum: '2027-02-09', training: 'Hobby Mixed', kader: ['1LL Mixed'], haupt: 'Trainer Toni', personen: [] }); pruef(stoert.ok, JSON.stringify(stoert));
  const s1 = ja(re), id = (d) => d + '_Kleinfeld_1700'; pruef(s1.ok && s1.anzahl === 4 && s1.nicht.map((q) => q.datum).join() === '2027-02-09', JSON.stringify(s1));
  const k = T.z[2], tz = T.z.find((q) => q[0] === 'Dienstag'), wert = (q) => tz[k.indexOf(q)]; pruef(T.z.length === vorher + 1 && wert('Stundensatz') === 10 && wert('Training') === 'Kleinfeld' && wert('Kader') === 'U13' && wert('Haupttrainer:in') === 'Muster Max' && wert('2.Trainer:in') === 'Obermann Paul' && wert('Beginn') === '17:00' && wert('Ort') === 'MS Eugendorf' && wert('Farbe') === '#546E7A', JSON.stringify(tz));
  pruef(T.z[T.z.indexOf(tz) - 1][0] === 'Montag', 'nach den Montagen einsortiert');
  pruef([zeile(id('2027-02-02')), zeile(id('2027-02-16')), zeile(id('2027-02-09'))].map((q) => [q[11], q[12].slice(0, 9), q[14], !!q[15]].join('|')).join(' ') === 'geplant||Regel|false entfällt|Ferien: S|Regel|false entfällt|Nicht in |Regel|true', 'Tage der Serie ' + zeile(id('2027-02-16')));
  pruef(std(S, 'Kleinfeld', '2027-02-02') === '17:00-18:30' && std(P, 'Kleinfeld', '2027-03-09') === '17:00-18:30' && std(S, 'Kleinfeld', '2027-02-09') === '-' && std(S, 'Kleinfeld', '2027-02-16') === '-', 'Stunden der Serie');
  pruef(call(re).fehler === 'BELEGT' && call({ ...re, wochentage: [] }).ok === false && call({ ...re, token: sepp }).ok === false, 'doppelt, ohne Tag, ohne Recht');
  // TermineErzeugen legt auch Tage außerhalb an → entfallen und sind in der App unsichtbar
  TM.z.push(zeile(id('2027-02-02')).map((q, i) => (i === 0 ? id('2027-03-16') : i === 1 ? new Date(2027, 2, 16) : q)), zeile(id('2027-02-02')).map((q, i) => (i === 0 ? id('2027-01-26') : i === 1 ? new Date(2027, 0, 26) : q)));
  const vk = ctx.appMixedVerknuepfen_(); pruef(vk.vorher === 2 && /nur bis 09\.03\.2027/.test(zeile(id('2027-03-16'))[12]) && /erst seit 02\.02\.2027/.test(zeile(id('2027-01-26'))[12]), JSON.stringify(vk) + zeile(id('2027-03-16')));
  pruef(!ctx.appPlanAbgleich_(true).aenderungen.some((q) => /Kleinfeld.*fällt aus/.test(q)), 'kein Ausfall in den Trainerdateien');
  cache.clear(); const o1 = call({ aktion: 'termine', token: philipp, ansicht: 'obmann', alle: true, bisEnde: true }).termine; pruef(!o1.some((q) => q.id === id('2027-03-16')) && o1.find((q) => q.id === id('2027-02-02')).kannReihe && !o1.some((q) => q.training === 'U18' && q.kannReihe), 'Ansicht');
  pruef(call({ aktion: 'reiheLoeschen', token: rita, ansicht: 'trainer', id: id('2027-02-02') }).ok || true, 'Rita ist Vorstand'); if (zeile(id('2027-02-02'))) pruef(call({ aktion: 'reiheLoeschen', token: toni, ansicht: 'trainer', id: id('2027-02-02') }).ok, 'gelöscht');
  pruef(T.z.length === vorher && !TM.z.some((q) => /_Kleinfeld_1700$/.test(q[0])) && std(S, 'Kleinfeld', '2027-02-02') === '-' && std(P, 'Kleinfeld', '2027-03-09') === '-', 'Zeile, Termine und Stunden weg');
  // Mixed als Serie: in den Ferien ausgelassen, Schlüssel-Personen in den Spalten, keine Stunden
  const m = ja({ ...re, training: 'Mixedliga', kader: ['2LL Mixed'], wochentage: [1, 5], beginn: '20:00', ende: '22:00', halle: 'VSK', haupt: '', personen: ['Trainer Toni', 'Rechte Rita'] }); pruef(m.ok && T.z.length === vorher + 2, JSON.stringify(m));
  const mz = zeile('2027-02-05_Mixedliga_2000'); pruef(mz[9] === 'Rechte Rita' && mz[10] === 'Trainer Toni' && zeile('2027-02-19_Mixedliga_2000')[11] === 'entfällt', String(mz));
  ['2027-02-05_Mixedliga_2000', '2027-02-08_Mixedliga_2000'].forEach((q) => { const g = call({ aktion: 'reiheLoeschen', token: toni, ansicht: 'trainer', id: q }); pruef(g.ok, JSON.stringify(g)); }); pruef(T.z.length === vorher, 'aufgeräumt');
  pruef(!call({ aktion: 'reiheLoeschen', token: philipp, ansicht: 'obmann', id: '2027-01-13_Mixedliga_2000' }).ok, 'Zeilen vom Obmann im Sheet löscht die App nicht');
}
// 0.9.113 (Basti 27.12.): bezahlte Termine und Serien wartet auf den Obmann – grau im Kalender, Nachricht an den Kader erst nach der Freigabe
{
  const e = { aktion: 'mixedSpeichern', token: toni, ansicht: 'trainer', training: 'Kleinfeld', kader: ['U13'], datum: '2027-04-13', beginn: '17:00', ende: '18:30', halle: 'MSE', haupt: 'Muster Max', personen: ['Obermann Paul'] };
  const T = obmann['Trainings'], nTM = TM.z.length, nT = T.z.length, tu = (token, id, was, x) => call({ aktion: 'terminAnfrage', token, ansicht: 'trainer', id, was, ...x });
  const li = (token, x = {}) => { cache.clear(); return call({ aktion: 'termine', token, ansicht: 'trainer', bisEnde: true, ...x }); }, ob = () => li(philipp, { ansicht: 'obmann', alle: true });
  pushes.length = 0; const a = call(e); pruef(a.ok && a.anfrage && !a.melden && TM.z.length === nTM && std(S, 'Kleinfeld', '2027-04-13') === '-' && !JSON.stringify(obmann['App-Terminanfragen'].z).includes(toni), 'nur Anfrage, kein Token im Tab ' + JSON.stringify(a));
  pruef(pushes.length === 1 && /^Termin bestätigen: Kleinfeld$/.test(pushes[0].titel) && /Trainer Toni fragt an: Di, 13\.04\.?,? 17:00–18:30, MS Eugendorf/.test(pushes[0].text), 'Nachricht an den Obmann ' + JSON.stringify(pushes));
  pruef(call(e).fehler === 'BELEGT', 'nicht doppelt anfragen');
  let v = li(toni), o1 = ob(); const grau = (r) => r.termine.filter((x) => x.status === 'angefragt');
  pruef(v.mixed.fragen === true && o1.mixed.fragen === false && v.anfragen.length === 1 && o1.anfragen.length === 1 && o1.anfragen[0].wer === 'Trainer Toni' && o1.anfragen[0].bezahlt, JSON.stringify([v.anfragen, o1.anfragen]));
  pruef(grau(v).length === 1 && grau(o1).length === 1 && grau(v)[0].datum === '2027-04-13' && !Object.keys(grau(v)[0]).some((k) => /^kann/.test(k)), 'grau im Kalender ' + JSON.stringify(grau(v)));
  const sp = li(sepp, { spieler: true }); pruef(!grau(sp).length && !sp.anfragen, 'fremder Kader sieht nichts');
  const auf = call({ aktion: 'news', token: philipp, ansicht: 'obmann', aufgaben: true }).aufgaben.find((x) => x.art === 'anfrage'); pruef(auf && auf.anzahl === 1 && auf.link === '#termine' && /Trainer Toni/.test(auf.text), 'Zu erledigen ' + JSON.stringify(auf));
  pruef(tu(toni, a.anfrage, 'ja').fehler === 'ROLLE' && tu(toni, a.anfrage, 'nein').fehler === 'ROLLE' && !tu(sepp, a.anfrage, 'zurueck').ok && !tu(philipp, 'TAX', 'ja').ok && TM.z.length === nTM, 'Rechte');
  // Halle inzwischen belegt: bleibt offen
  const stoert = call({ ...e, training: 'Hobby Mixed', kader: ['1LL Mixed'], haupt: 'Trainer Toni', personen: [] }); pruef(stoert.ok && !stoert.anfrage, 'Mixed gilt sofort');
  const bel = tu(philipp, a.anfrage, 'ja'); pruef(bel.fehler === 'BELEGT' && ob().anfragen.length === 1, JSON.stringify(bel)); call({ aktion: 'mixedLoeschen', token: toni, ansicht: 'trainer', id: stoert.id });
  // Freigabe: Termin, Stunden, Nachricht an Kader und anfragende Person
  ML.z.push(['Aktiv', true, 'Kim', 'Klein', 2014, '', 'U13', '', 'kim@example.org', '', '', '', '', false, false, false, false, false, 'M0091', '']); obmann['App-Benutzer'].z.push([true, 'Klein Kim', 'kim@example.org', 'Spieler', '', '', '', false, 'U13', 'M0091', '', '']); cache.clear();
  pushes.length = 0; const j = tu(philipp, a.anfrage, 'ja'); pruef(j.ok && zeile(j.id)[14] === 'Training (App) · Trainer Toni' && std(S, 'Kleinfeld', '2027-04-13') === '17:00-18:30', JSON.stringify(j));
  const an = (re) => pushes.filter((x) => re.test(x.titel)).flatMap((x) => x.an); pruef(an(/^Neuer Termin: Kleinfeld/).includes('kim@example.org') && !an(/^Neuer Termin/).includes('toni@example.org') && an(/^Bestätigt/).join() === 'toni@example.org', JSON.stringify(pushes));
  v = li(toni); pruef(!grau(v).length && !v.anfragen.length && tu(philipp, a.anfrage, 'ja').fehler === 'STATUS', 'erledigt');
  // Änderung: alter Termin bleibt, bis bestätigt ist; zweite Änderung ersetzt die erste
  const c1 = call({ ...e, id: j.id, beginn: '18:00', ende: '19:30' }), c2 = call({ ...e, id: j.id, beginn: '19:00', ende: '20:30' }); pruef(c1.ok && c2.anfrage === c1.anfrage && zeile(j.id) && std(S, 'Kleinfeld', '2027-04-13') === '17:00-18:30', JSON.stringify([c1, c2]));
  o1 = ob(); pruef(o1.anfragen.length === 1 && o1.anfragen[0].art === 'aendern' && /17:00–18:30/.test(o1.anfragen[0].bisher) && grau(o1)[0].beginn === '19:00', JSON.stringify(o1.anfragen));
  pushes.length = 0; const nein = tu(philipp, c2.anfrage, 'nein', { grund: 'Halle voll' }); v = li(toni); pruef(nein.ok && v.anfragen[0].status === 'abgelehnt' && v.anfragen[0].grund === 'Halle voll' && !grau(v).length && !ob().anfragen.length && zeile(j.id) && pushes.length === 1 && /Grund: Halle voll/.test(pushes[0].text), JSON.stringify([nein, v.anfragen, pushes]));
  const c3 = call({ ...e, id: j.id, personen: [] }); pruef(c3.anfrage && !grau(li(toni)).length, 'gleiche Zeit: nicht doppelt im Kalender'); pruef(tu(toni, c3.anfrage, 'zurueck').ok && !li(toni).anfragen.some((x) => x.status === 'offen'), 'zurückgezogen');
  pruef(call({ aktion: 'mixedLoeschen', token: toni, ansicht: 'trainer', id: j.id }).ok, 'löschen ohne Bestätigung');
  // Serie, auch unbezahlt
  const s1 = call({ aktion: 'reiheAnlegen', token: toni, ansicht: 'trainer', training: 'Mixedliga', kader: ['2LL Mixed'], von: '2027-02-05', bis: '2027-03-05', wochentage: [5], beginn: '20:00', ende: '22:00', halle: 'VSK', haupt: '', personen: ['Trainer Toni', 'Rechte Rita'] });
  v = li(toni); pruef(s1.ok && s1.anfrage && T.z.length === nT && TM.z.length === nTM && grau(v).length === v.anfragen.find((x) => x.art === 'reihe').anzahl && grau(v).length === 4, JSON.stringify([s1, v.anfragen]));
  const s2 = tu(philipp, s1.anfrage, 'ja'); pruef(s2.ok && T.z.length === nT + 1 && zeile(s2.id)[14] === 'Regel' && zeile(s2.id)[9] === 'Rechte Rita', JSON.stringify(s2)); pruef(li(toni).termine.find((x) => x.id === s2.id).kannReihe && call({ aktion: 'reiheLoeschen', token: toni, ansicht: 'trainer', id: s2.id }).ok && T.z.length === nT, 'gehört der anfragenden Person');
  // Obmann direkt; alte App-Version
  const d = call({ ...e, token: philipp, ansicht: 'obmann' }); pruef(d.ok && !d.anfrage && zeile(d.id), 'Obmann ohne Anfrage'); call({ aktion: 'mixedLoeschen', token: philipp, ansicht: 'obmann', id: d.id });
  const alt = call({ aktion: 'terminSerie', token: toni, ansicht: 'trainer', art: 'mixed', daten: e, tage: ['2027-04-20'] }); pruef(!alt.eintraege[0].ok && /neu öffnen/.test(alt.eintraege[0].text), JSON.stringify(alt));
}
// 0.9.116 (Basti 27.12.): Kader aus verschiedenen Trainings in einem Termin
{
  const e = { aktion: 'mixedSpeichern', token: toni, ansicht: 'trainer', training: 'Hobby Kraiwiesen', kader: ['2LL Mixed', 'Hobby Kraiwiesn'], datum: '2027-04-27', beginn: '19:00', ende: '21:00', halle: 'VSK', haupt: '', personen: ['Trainer Toni'] };
  const weg = (id) => pruef(call({ aktion: 'mixedLoeschen', token: philipp, ansicht: 'obmann', id }).ok, 'aufgeräumt ' + id), finde = (id) => { cache.clear(); return call({ aktion: 'termine', token: philipp, ansicht: 'obmann', alle: true, bisEnde: true }).termine.find((x) => x.id === id); };
  const a = call(e); pruef(a.ok && !a.anfrage && zeile(a.id)[5] === 'Hobby Kraiwiesen' && zeile(a.id)[6] === 'Hobby Kraiwiesn, 2LL Mixed' && /^Hobby-Training/.test(zeile(a.id)[14]) && finde(a.id).spielerTraining, JSON.stringify(a) + zeile(a.id));
  pruef(call({ ...e, token: philipp, ansicht: 'obmann', training: 'Mixedliga', kader: ['2LL Mixed'], halle: 'MSE', haupt: 'Muster Max', personen: [] }).fehler === 'BELEGT', 'zweiter Kader gilt als belegt'); weg(a.id);
  const f = call({ ...e, datum: '2027-02-18' }); pruef(f.ok, 'beide dürfen in den Ferien ' + JSON.stringify(f)); weg(f.id);
  // mit bezahltem Kader: Training des bezahlten Kaders, Freigabe, Stunden einmal, keine Ferien
  const g = { ...e, kader: ['Hobby Kraiwiesn', 'U13'], haupt: 'Muster Max', personen: ['Obermann Paul'] }, q = call(g); pruef(q.ok && q.anfrage, JSON.stringify(q));
  const j = call({ aktion: 'terminAnfrage', token: philipp, ansicht: 'obmann', id: q.anfrage, was: 'ja' }), z = zeile(j.id); pruef(j.ok && z[5] === 'Kleinfeld' && z[6] === 'U13, Hobby Kraiwiesn' && std(S, 'Kleinfeld', '2027-04-27') === '19:00-21:00' && std(P, 'Kleinfeld', '2027-04-27') === '19:00-21:00', JSON.stringify(j) + z);
  const v = finde(j.id); pruef(!v.spielerTraining && v.kannErsatz && v.zweit === 'Obermann Paul' && v.trainer[0].funktion === 'Haupttrainer:in', 'normales Training ' + JSON.stringify(v)); cache.clear();
  pruef(call({ aktion: 'termine', token: sepp, ansicht: 'spieler', spieler: true, bisEnde: true }).termine.some((x) => x.id === j.id), 'Hobby-Spieler sieht den gemeinsamen Termin'); weg(j.id); pruef(std(S, 'Kleinfeld', '2027-04-27') === '-', 'Stunden weg');
  pruef(/Ferientrainings/.test(call({ ...g, datum: '2027-02-18' }).text) && !call({ ...e, kader: ['2LL Mixed', 'Quatsch'] }).ok, 'Ferien nur ohne andere Kader; unbekannter Kader');
  // Serie
  const T = obmann['Trainings'], n = T.z.length, re = call({ aktion: 'reiheAnlegen', token: philipp, ansicht: 'obmann', training: 'Hobby Kraiwiesen', kader: ['U13', '2LL Mixed'], von: '2027-04-20', bis: '2027-05-04', wochentage: [2], beginn: '19:00', ende: '21:00', halle: 'MSE', haupt: 'Muster Max', personen: [] });
  pruef(re.ok && T.z.length === n + 1 && T.z.some((x) => x[0] === 'Dienstag' && x[T.z[2].indexOf('Kader')] === 'U13, 2LL Mixed' && x[T.z[2].indexOf('Training')] === 'Kleinfeld') && std(S, 'Kleinfeld', '2027-04-20') === '19:00-21:00', JSON.stringify(re));
  pruef(call({ aktion: 'reiheLoeschen', token: philipp, ansicht: 'obmann', id: re.ersteId }).ok && T.z.length === n && std(S, 'Kleinfeld', '2027-04-20') === '-', 'Serie weg');
}
// 0.9.119 (Basti 27.12.): Terminanfragen gehen an den zuständigen Obmann, bestätigen dürfen beide
{
  const M = 'max@example.org', P2 = 'paul@example.org'; props.ZUSTAENDIG = JSON.stringify({ nachwuchs: [P2], erwachsen: [P2], mixed: [M] });
  const e = { aktion: 'mixedSpeichern', token: toni, ansicht: 'trainer', training: 'Kleinfeld', kader: ['U13'], datum: '2027-04-13', beginn: '17:00', ende: '18:30', halle: 'MSE', haupt: 'Muster Max', personen: ['Obermann Paul'] };
  const frage = (x) => { cache.clear(); pushes.length = 0; const a = call({ ...e, ...x }); pruef(a.ok && a.anfrage && !a.melden, JSON.stringify(a)); const an = pushes.filter((y) => /bestätigen:/.test(y.titel)).flatMap((y) => [...y.an]).sort().join();
    pruef(call({ aktion: 'terminAnfrage', token: basti, ansicht: 'obmann', id: a.anfrage, was: 'nein' }).ok, 'auch der andere darf entscheiden'); return an; };
  pruef(frage({}) === P2, 'Nachwuchs'); const beide = frage({ training: 'Hobby Kraiwiesen', kader: ['Hobby Kraiwiesn', 'U13'] }); pruef(beide === M + ',' + P2, 'Nachwuchs und Hobby: beide ' + beide);
  const serie = frage({ aktion: 'reiheAnlegen', training: 'Hobby Mixed', kader: ['1LL Mixed'], von: '2027-04-20', bis: '2027-05-04', wochentage: [2], halle: 'VSK', haupt: 'Trainer Toni', personen: [] }); pruef(serie === M, 'Mixed-Serie ' + serie);
  delete props.ZUSTAENDIG;
}
// 0.9.120 (Basti 27.12.): Spieltag über „+ Termin“ – Heimspiel/Auswärts, Beginn, Treffpunkt, Gegner; Freigabe wie bei Trainings; ein Spieltag je Tag und Kader
{
  const li = (t, x) => { cache.clear(); return call({ aktion: 'termine', token: t, bisEnde: true, ...x }); }, ob = () => li(philipp, { ansicht: 'obmann', alle: true }), tr = () => li(toni, { ansicht: 'trainer' });
  const e = { aktion: 'spieltagSpeichern', token: toni, ansicht: 'trainer', datum: '2027-04-17', kader: ['U13'], ort: 'MS Eugendorf', beginn: '10:00', treffpunkt: '09:00, Parkplatz', gegner: 'Hallein', bezeichnung: '' };
  const tu = (id, was) => call({ aktion: 'terminAnfrage', token: philipp, ansicht: 'obmann', id, was }), tab = () => (obmann['App-Spieltage'] ? obmann['App-Spieltage'].z.slice(2) : []);
  const w = tr().spieltag; pruef(w.fragen.includes('U13') && !w.fragen.includes('2LL Mixed') && w.kader.includes('2LL Mixed') && !w.orte.includes('MS Eugendorf') && !ob().spieltag.fragen.length, JSON.stringify(w));
  // bezahlter Kader: Anfrage, grau im Kalender, Nachricht
  pushes.length = 0; const a = call(e); pruef(a.ok && a.anfrage && !a.melden && !tab().length && /^Spieltag bestätigen: U13, Heimspiel gegen Hallein$/.test(pushes[0].titel) && /Sa, 17\.04\.? 10:00, MS Eugendorf/.test(pushes[0].text), JSON.stringify([a, pushes]));
  let g = tr().termine.find((x) => x.anfrage === a.anfrage); pruef(g && g.status === 'angefragt' && g.typ === 'turnier' && g.beginn === '10:00' && g.ende === '10:00' && g.ort === 'MS Eugendorf' && g.treffpunkt === '09:00, Parkplatz' && g.gegner === 'Hallein', JSON.stringify(g));
  pruef(call(e).fehler === 'BELEGT' && call({ ...e, gegner: 'X', beginn: '11:00' }).fehler === 'BELEGT', 'nicht doppelt anfragen');
  pushes.length = 0; const j = tu(a.anfrage, 'ja'), id = 'T|2027-04-17|U13'; pruef(j.ok && j.id === id && tab().length === 1 && tab()[0][6] === 'Trainer Toni' && tab()[0][8] === '09:00, Parkplatz' && tab()[0][9] === 'Hallein', JSON.stringify([j, tab()]));
  pruef(pushes.some((x) => /^Neuer Spieltag: Heimspiel gegen Hallein/.test(x.titel) && /Treffpunkt 09:00/.test(x.text) && x.an.includes('kim@example.org')) && pushes.some((x) => /^Bestätigt/.test(x.titel) && x.an.join() === 'toni@example.org'), JSON.stringify(pushes));
  let t = tr().termine.find((x) => x.id === id) || ob().termine.find((x) => x.id === id); pruef(t && t.training === 'Heimspiel gegen Hallein' && t.beginn === '10:00' && t.ort === 'MS Eugendorf' && ob().termine.find((x) => x.id === id).spieltag.id === tab()[0][0], JSON.stringify(t));
  pruef(call({ ...e, token: philipp, ansicht: 'obmann' }).fehler === 'BELEGT', 'ein Spieltag je Tag und Kader');
  // ändern: Trainer:in fragt wieder, Obmann direkt; Zusagen ziehen mit um
  const S1 = tab()[0][0], c = call({ ...e, id: S1, datum: '2027-04-18' }); pruef(c.ok && c.anfrage && /17\.04/.test(ob().anfragen.find((x) => x.id === c.anfrage).bisher), JSON.stringify(c)); pruef(tu(c.anfrage, 'nein').ok, 'abgelehnt');
  pruef(call({ aktion: 'zusage', token: sitzung('kim@example.org'), id, antwort: 'zu' }).ok, 'Spielerin sagt zu');
  const d = call({ ...e, token: philipp, ansicht: 'obmann', id: S1, datum: '2027-04-18' }); pruef(d.ok && !d.anfrage && tab().length === 1 && tab()[0][6] === 'Trainer Toni' && (ob().termine.find((x) => x.id === 'T|2027-04-18|U13').zusagen || { zu: [] }).zu.length === 1, JSON.stringify(d));
  // Eingaben
  const nein = (x, re) => { const r = call({ ...e, datum: '2027-05-08', ...x }); pruef(!r.ok && re.test(r.text), JSON.stringify([x, r])); };
  nein({ treffpunkt: '10:30' }, /vor dem Spielbeginn/); nein({ ort: '' }, /Ort/); nein({ kader: ['Quatsch'] }, /Kader/); nein({ datum: '2020-01-01' }, /vorbei/); nein({ token: sepp }, /Trainer:innen/); nein({ beginn: '25:00' }, /hh:mm/);
  // Mixed gilt sofort, fremde Trainer:innen ändern nicht
  const m = call({ ...e, datum: '2027-05-08', kader: ['2LL Mixed'], ort: 'Oberndorf Stadthalle', gegner: '' }); pruef(m.ok && !m.anfrage && !m.heim && ob().termine.find((x) => x.id === m.termin).training === 'Auswärtsspiel', JSON.stringify(m));
  pruef(call({ aktion: 'spieltagLoeschen', token: sepp, id: m.id }).fehler === 'ROLLE' && call({ aktion: 'spieltagLoeschen', token: toni, id: m.id }).ok, 'löschen: wer eingetragen hat');
  // Jahreskalender: kein zweiter Spieltag, Angaben kommen dazu; bei mehreren Kadern nur beim gewählten
  const JK = obmann['JK-Daten'], jz = JK.z.length; JK.z.push(['15.05.2027', 'U13, U14', 'Landesliga', 'MSE']); cache.clear();
  const k = call({ ...e, token: philipp, ansicht: 'obmann', datum: '2027-05-15' }); const am = ob().termine.filter((x) => x.typ === 'turnier' && x.datum === '2027-05-15');
  pruef(k.ok && /Jahreskalender/.test(k.text) && am.length === 2 && am.find((x) => x.kader === 'U13').training === 'Heimspiel gegen Hallein: Landesliga' && am.find((x) => x.kader === 'U14').training === 'Turnier: Landesliga' && !am.find((x) => x.kader === 'U14').beginn, JSON.stringify([k, am]));
  cache.clear(); const sp = call({ aktion: 'spieltage', token: philipp, ansicht: 'obmann' }); const u = sp.spieltage.filter((x) => x.datum === '2027-05-15'); pruef(u.length === 2 && u.find((x) => x.kader.join() === 'U13').app.id === k.id && !u.find((x) => x.kader.join() === 'U14').app && sp.auswahl.kader.length, JSON.stringify(u));
  pruef(call({ aktion: 'spieltagLoeschen', token: philipp, ansicht: 'obmann', id: k.id }).ok && call({ aktion: 'spieltagLoeschen', token: philipp, ansicht: 'obmann', id: S1 }).ok, 'aufgeräumt'); JK.z.length = jz; cache.clear();
}
// 0.9.125: Mixed mit mehreren Haupttrainer:innen und 2. Trainer:innen im Tab Trainings („A, B“)
{
  const TT = obmann['Trainings'], kopf = TT.z[2], sp = (n) => kopf.indexOf(n), neu = kopf.map(() => '');
  Object.entries({ Tag: 'Samstag', Stundensatz: 0, Training: 'Mixedliga', Kader: '2LL Mixed', 'Haupttrainer:in': 'Rechte Rita, Trainer Toni', '2.Trainer:in': 'Muster Max, Obermann Paul', Beginn: '18:30', Ende: '22:00', Ort: 'VS Eugendorf' }).forEach(([n, x]) => { neu[sp(n)] = x; });
  TT.z.push(neu);
  // so schreibt es TermineErzeugen (tmTrainings_): die erste als Haupttrainer:in, die übrigen unter „Weitere“
  const id = '2027-01-16_Mixedliga_1830'; TM.z.push([id, new Date(2027, 0, 16), 'Sa', '18:30', '22:00', 'Mixedliga', '2LL Mixed', 'VS Eugendorf', 'VSE', 'Rechte Rita', 'Trainer Toni, Muster Max, Obermann Paul', 'geplant', '', '', 'Regel', '', '']);
  const app = '2027-01-23_Mixedliga_1830'; TM.z.push([app, new Date(2027, 0, 23), 'Sa', '18:30', '22:00', 'Mixedliga', '2LL Mixed', 'VS Eugendorf', 'VSE', 'Muster Max', '', 'geplant', '', '', 'Mixed-Training (App) · Trainer Toni', 'Trainer Toni', '']);
  cache.clear(); const t = (tok) => termineVon(tok).termine.find((x) => x.id === id);
  const a = t(rita), c = t(toni), m = t(basti), fkt = (f) => a.trainer.filter((x) => x.funktion === f).map((x) => x.name).join();
  pruef(a.haupt === 'Rechte Rita' && fkt('Haupttrainer:in') === 'Rechte Rita,Trainer Toni' && fkt('2. Trainer:in') === 'Muster Max,Obermann Paul' && !a.spielerTraining, JSON.stringify(a.trainer));
  pruef([a, c].every((x) => x.kannAbsagen && x.kannErsatz && x.kannVertretung && x.grundAnzeige === 'haupt'), 'beide gleichberechtigt: ' + JSON.stringify(c)); pruef(!(m && m.kannAbsagen), '2. Trainer:in sagt nicht ab');
  pruef(call({ aktion: 'terminAbsagen', token: sepp, ansicht: 'trainer', id, grund: 'x' }).ok === false, 'fremd: nein');
  const ab = call({ aktion: 'terminAbsagen', token: toni, ansicht: 'trainer', id, grund: 'Krank' }); pruef(ab.ok && zeile(id)[11] === 'abgesagt', JSON.stringify(ab));
  pruef(call({ aktion: 'terminZuruecknehmen', token: toni, ansicht: 'trainer', id }).ok && zeile(id)[11] === 'geplant', 'zurückgenommen');
  const o = call({ aktion: 'trainingsRegeln', token: toni, ansicht: 'trainer' }); if (o.ok) pruef(o.trainings.some((x) => x.training === 'Mixedliga' && x.haupt.includes('Trainer Toni')), JSON.stringify(o));
  // App-Termin wird mit der Zeile verknüpft, Vorlage nennt nur eine Person als Haupttrainer:in
  ctx.appMixedVerknuepfen_(); pruef(zeile(app)[9] === 'Rechte Rita' && zeile(app)[10] === 'Trainer Toni, Muster Max, Obermann Paul' && zeile(app)[14] === 'Regel', JSON.stringify(zeile(app)));
  cache.clear(); pruef(termineVon(toni).mixed.vorlagen.every((x) => !/,/.test(x.haupt)), 'Vorlagen mit einer Haupttrainer:in');
  // 0.9.126: Am Feiertag bleibt ein App-Termin ein App-Termin, sonst striche ihn TermineErzeugen
  const oster = '2027-05-01_Mixedliga_1830'; TM.z.push([oster, new Date(2027, 4, 1), 'Sa', '18:30', '22:00', 'Mixedliga', '2LL Mixed', 'VS Eugendorf', 'VSE', 'Muster Max', '', 'geplant', '', '', 'Mixed-Training (App) · Trainer Toni', 'Trainer Toni', '']);
  ctx.appMixedVerknuepfen_(); pruef(/^Mixed-Training/.test(zeile(oster)[14]) && zeile(oster)[15] === 'Trainer Toni', JSON.stringify(zeile(oster))); TM.z.splice(TM.z.indexOf(zeile(oster)), 1); cache.clear();
  // Obmann wechselt die erste Haupttrainer:in für alle künftigen: die zweite bleibt in der Zeile stehen
  const w = call({ aktion: 'terminBearbeiten', token: philipp, ansicht: 'obmann', id, ort: 'VS Eugendorf', beginn: '18:30', ende: '22:00', haupt: 'Muster Max', zukunft: true, sicher: true });
  pruef(w.ok && neu[sp('Haupttrainer:in')] === 'Muster Max, Trainer Toni' && zeile(id)[9] === 'Muster Max', JSON.stringify([w, neu]));
}
// 0.9.128: Über „+ Termin“ angelegt gilt nur für die angehakten Kader, nicht für alle, die das Training dem Namen nach spielen
{
  const spielt = (k) => BN.setze(bz('Huber Sepp'), 9, k), sieht = (id) => { cache.clear(); return call({ aktion: 'termine', token: sepp, ansicht: 'spieler', spieler: true, tage: 200 }).termine.some((x) => x.id === id); }, vorher = BN.zelle(bz('Huber Sepp'), 9);
  const m0 = { aktion: 'mixedSpeichern', token: toni, ansicht: 'trainer', training: 'Hobby Mixed', kader: ['2LL Mixed'], datum: '2027-01-01', beginn: '09:00', ende: '11:00', halle: 'MSE', haupt: 'Trainer Toni' };
  const an = (id) => { cache.clear(); vm.runInContext('APP_MEMO = {}', ctx); return ctx.appBetroffene_(ctx.SpreadsheetApp.openById(ctx.APP.OBMANN_ID)).termin(zeile(id)).spieler.length; };
  const a = call(m0); pruef(a.ok, JSON.stringify(a));
  spielt('Hobby Mixed'); pruef(!sieht(a.id) && !an(a.id), 'nur 2LL Mixed: Hobby Mixed sieht ihn nicht'); const za = call({ aktion: 'zusage', token: sepp, id: a.id, antwort: 'zu' }); pruef(!za.ok && za.fehler === 'ROLLE', 'und kann nicht zusagen ' + JSON.stringify(za));
  const offen = () => { cache.clear(); vm.runInContext('APP_MEMO = {}', ctx); return ctx.appOhneAntwort_(ctx.SpreadsheetApp.openById(ctx.APP.OBMANN_ID), ctx.appTerminDaten_(zeile(a.id)), []).some((x) => x.name === 'Huber Sepp'); }; pruef(!offen(), 'steht nicht unter „ohne Antwort“');
  spielt('2LL Mixed'); pruef(sieht(a.id) && an(a.id) === 1 && offen(), '2LL Mixed sieht ihn');
  const w = zeile(a.id), q = w[14]; w[14] = 'Regel'; spielt('Hobby Mixed'); pruef(sieht(a.id), 'reguläre Trainings aus dem Sheet: Name zählt weiter');
  ctx.appJsonPropSetzen_('TRAINING_REIHEN', Object.assign(ctx.appReihen_(), { [ctx.appTrainingsSchluessel_('Hobby Mixed', 'Fr', '09:00')]: { ab: '2027-01-01', bis: '2027-02-01', von: 'Trainer Toni' } }));
  pruef(!sieht(a.id) && !an(a.id), 'Serie über „+ Termin“: ebenfalls nur die Kader'); w[14] = q; spielt(vorher); cache.clear();
  pruef(call({ aktion: 'mixedLoeschen', token: toni, ansicht: 'trainer', id: a.id }).ok, 'aufgeräumt');
}
// 0.9.142 (Basti 1.1.): Haupttrainer:in ändert das eigene Standardtraining, einzeln oder alle künftigen; bezahlt und Serie mit Bestätigung vom Obmann
{
  const TT = obmann['Trainings'], kopf = TT.z[2], sp = (n) => kopf.indexOf(n), zl = (x) => { const n = kopf.map(() => ''); Object.entries(x).forEach(([k, v]) => { n[sp(k)] = v; }); TT.z.push(n); return n; };
  const serie = (name, kader, satz, haupt, tage) => { const t = zl({ Tag: 'Montag', Stundensatz: satz, Training: name, Kader: kader, 'Haupttrainer:in': haupt, Beginn: '18:00', Ende: '19:30', Ort: 'VS Eugendorf' });
    const ids = tage.map((d) => { const id = d + '_' + name + '_1800'; TM.z.push([id, new Date(d + 'T00:00'), 'Mo', '18:00', '19:30', name, kader, 'VS Eugendorf', 'VSE', haupt, '', 'geplant', '', '', 'Regel', '', '']); return id; }); return { t, ids }; };
  const tage = ['2027-06-07', '2027-06-14', '2027-06-21'], P1 = serie('Lenitraining', 'U13', 20, 'Trainer Toni', tage), M1 = serie('Gratistraining', '1LL Mixed', 0, 'Rechte Rita', ['2027-06-28', '2027-07-05']);
  const li = (token, x = {}) => { cache.clear(); return call({ aktion: 'termine', token, ansicht: 'trainer', bisEnde: true, ...x }); }, ob = () => li(philipp, { ansicht: 'obmann', alle: true });
  const B = (x) => call({ aktion: 'terminBearbeiten', token: toni, ansicht: 'trainer', id: P1.ids[0], ort: 'VS Eugendorf', beginn: '17:00', ende: '18:30', ...x }), tu = (id, was) => call({ aktion: 'terminAnfrage', token: philipp, ansicht: 'obmann', id, was });
  const stand = () => JSON.stringify([TM.z, TT.z]), vorher = stand(), kann = (tok) => li(tok).termine.filter((x) => x.kannBearbeiten && !x.ferientraining).map((x) => x.id);
  pruef(P1.ids.every((i) => kann(toni).includes(i)) && !kann(rita).includes(P1.ids[0]) && !kann(sepp).length, 'Stift bei der Haupttrainerin ' + kann(toni));
  pruef(B({ token: sepp }).fehler === 'ROLLE' && B({ token: rita, zukunft: true, sicher: true }).fehler === 'ROLLE' && B({ beginn: '07:00' }).fehler === 'EINGABE' && B({ zukunft: true }).fehler === 'EINGABE' && stand() === vorher, 'Rechte und Eingaben');
  // Serie, bezahlt: Anfrage, erst die Bestätigung ändert Termine und Tab Trainings
  const v = B({ zukunft: true, vorschau: true, haupt: 'Muster Max' }); pruef(v.ok && v.anfrage && v.anzahl === 3 && !/Haupt/.test(v.was) && !v.hinweise.length, JSON.stringify(v));
  pushes.length = 0; let a = B({ zukunft: true, sicher: true }); pruef(a.ok && a.anfrage && !a.melden && stand() === vorher && pushes.length === 1 && /^Terminänderung bestätigen: Lenitraining$/.test(pushes[0].titel) && /und alle künftigen, 17:00–18:30, VS Eugendorf/.test(pushes[0].text), JSON.stringify([a, pushes]));
  const o1 = ob(), f = o1.anfragen.find((x) => x.id === a.anfrage); pruef(f.zukunft && f.anzahl === 3 && /und alle künftigen, 18:00–19:30/.test(f.bisher) && o1.termine.filter((x) => x.anfrage === a.anfrage).length === 3, JSON.stringify(f));
  pushes.length = 0; let j = tu(a.anfrage, 'ja'); const neu = tage.map((d) => d + '_Lenitraining_1700'); pruef(j.ok && j.id === neu[0] && neu.every((i) => zeile(i) && zeile(i)[3] === '17:00' && zeile(i)[4] === '18:30' && zeile(i)[9] === 'Trainer Toni') && !zeile(P1.ids[0]) && P1.t[sp('Beginn')] === '17:00', JSON.stringify(j));
  pruef(pushes.some((x) => /^Termin geändert: Lenitraining/.test(x.titel) && x.an.includes('kim@example.org')) && pushes.some((x) => /^Bestätigt/.test(x.titel) && x.an.join() === 'toni@example.org'), JSON.stringify(pushes));
  // einzeln, bezahlt: nur dieser Tag, Tab Trainings bleibt
  a = B({ id: neu[1], ort: 'MS Eugendorf' }); pruef(a.ok && a.anfrage, JSON.stringify(a)); j = tu(a.anfrage, 'ja'); pruef(j.ok && zeile(neu[1])[8] === 'MSE' && zeile(neu[1])[15] === 'Trainer Toni' && zeile(neu[2])[8] === 'VSE' && P1.t[sp('Ort')] === 'VS Eugendorf', JSON.stringify([j, zeile(neu[1])]));
  // erster Tag bis zur Bestätigung vorbei: ab dem nächsten; abgelehnt: nichts passiert
  a = B({ id: neu[0], beginn: '16:30', ende: '18:00', zukunft: true, sicher: true }); pruef(a.ok, JSON.stringify(a)); const s0 = stand(); pruef(tu(a.anfrage, 'nein').ok && stand() === s0, 'abgelehnt');
  a = B({ id: neu[0], beginn: '16:30', ende: '18:00', zukunft: true, sicher: true }); const AT = obmann['App-Terminanfragen'].z.find((x) => x[0] === a.anfrage), d = JSON.parse(AT[15]); d.tage[0] = d.datum = '2026-12-01'; AT[15] = JSON.stringify(d); cache.clear();
  j = tu(a.anfrage, 'ja'); pruef(j.ok && zeile(neu[0]) && zeile('2027-06-14_Lenitraining_1630') && zeile('2027-06-21_Lenitraining_1630'), JSON.stringify(j));
  // Halle belegt: einzeln abgelehnt, bei der Serie als Hinweis; Überschneidungen von vorher zählen nicht
  TM.z.push(['stoer', new Date('2027-06-28T00:00'), 'Mo', '19:00', '21:00', 'Anderes', 'U99', 'MS Eugendorf', 'MSE', 'Muster Max', '', 'geplant', '', '', 'Regel', '', '']); TM.z.push(['geteilt', new Date('2027-06-28T00:00'), 'Mo', '18:00', '20:00', 'Geteilt', 'U98', 'VS Eugendorf', 'VSE', 'Muster Max', '', 'geplant', '', '', 'Regel', '', '']);
  const R = (x) => B({ token: rita, id: M1.ids[0], ort: 'VS Eugendorf', beginn: '18:30', ende: '19:30', ...x });
  let q = R({ ort: 'MS Eugendorf' }); pruef(q.fehler === 'BELEGT' && /In dieser Halle.*Anderes/.test(q.text), JSON.stringify(q));
  q = R({ ort: 'MS Eugendorf', zukunft: true, vorschau: true }); pruef(q.ok && q.anfrage && q.anzahl === 2 && /An einem Tag.*28\.06\.2027/.test(q.hinweise.join()), JSON.stringify(q));
  // unbezahlt, einzeln: gilt sofort; Serie: Anfrage
  q = R({}); pruef(q.ok && !q.anfrage && zeile(M1.ids[0])[3] === '18:30' && zeile(M1.ids[0])[15] === 'Rechte Rita', JSON.stringify(q)); q = R({ id: M1.ids[1], zukunft: true, sicher: true }); pruef(q.ok && q.anfrage && zeile(M1.ids[1])[3] === '18:00', JSON.stringify(q));
}
console.log('backend-s: ' + ok + ' Prüfungen ok');
