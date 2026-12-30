// Aufruf: node tests/backend-o.test.js backend/App.gs backend/Verein.gs backend/Kassa.gs
// 0.9.38: Archiv (aktueller Monat + Vormonat bleiben), Saison-Auswertungen lesen das Archiv mit, Spätmeldungen zählen weiter, Zurückholen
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
        getFormulaR1C1() { return ''; }, getDataValidation() { return extra.validierung ? {} : null; },
        insertCheckboxes() { return rg; }, setBackground() { return rg; }, setFontColor() { return rg; }, setFontWeight() { return rg; },
        setFontFamily() { return rg; }, setFontSize() { return rg; }, setHorizontalAlignment() { return rg; }, setNumberFormat() { return rg; },
        setWrap() { return rg; }, setVerticalAlignment() { return rg; }, setDataValidation() { return rg; }, setBorder() { return rg; },
      }; return rg;
    },
    deleteRow(r) { this.z.splice(r - 1, 1); },
    deleteRows(r, n) { this.z.splice(r - 1, n); },
    insertRowAfter(r) { this.z.splice(r, 0, []); },
    insertColumnsAfter() {}, getName() { return this.name; }, getSheetId() { return 77; }, getRowHeight() { return 20; },
    appendRow(row) { this.z.length = this.getLastRow(); this.z.push(row.slice()); },
    getImages() { return this.bilder; },
    insertImage(blob, c, r, x, y) { const self = this; const bi = { blob, c, r, x, y, titel: '', w: 100, h: 40, setWidth(w) { bi.w = w; return bi; }, setHeight(h) { bi.h = h; return bi; }, getWidth() { return bi.w; }, getHeight() { return bi.h; }, getAnchorCell() { return { getRow: () => bi.r }; },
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
  createFile(blob) { return neueDatei(blob, o.pfad); },
  getFilesByName(n) { const l = Object.values(drive).filter(f => f.ordner === o.pfad && f.getName() === n && !f.trashed); let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; } }; return o; };
const wurzel = ordner('');
const blobVon = (bytes, typ, name) => ({ bytes, typ, name, getBytes() { return this.bytes; }, getName() { return this.name; }, setName(n) { this.name = n; return this; } });
const ctx = {
  console, JSON, Date, Math, String, Number, parseInt, isNaN, Object, Array, RegExp, Logger: { log() {} },
  CacheService: { getScriptCache: () => ({ get: k => cache.get(k) ?? null, put: (k, v) => cache.set(k, v), remove: k => cache.delete(k), removeAll: ks => ks.forEach(k => cache.delete(k)), putAll: (o) => Object.keys(o).forEach(k => cache.set(k, o[k])) }) },
  SpreadsheetApp: { flush() {}, create: (n) => { dateien['ARCHIV1'] = {}; const a = ctx.SpreadsheetApp.openById('ARCHIV1'); a.getUrl = () => 'https://docs/ARCHIV1'; return a; }, BorderStyle: { SOLID_THICK: 1 }, newDataValidation: () => { const v = { requireValueInList: () => v, setAllowInvalid: () => v, build: () => v }; return v; },
    newRichTextValue: () => { const v = { setText(t) { v.text = t; return v; }, setLinkUrl(l) { v.link = l; return v; }, build: () => v }; return v; },
    openById: id => { const d = dateien[id] || (id === '19Y8WkWG_3q2gkTK2r_5xdyY40YGnw3jGu3Sb8MopUdc' ? obmann : null); if (!d) throw new Error('nicht da');
      return { getId: () => id, getUrl: () => 'https://docs/' + id, getSheetByName: n => d[n] || null, getSheets: () => Object.keys(d).map(n => Object.assign(d[n], { name: n })),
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
vm.createContext(ctx); vm.runInContext(src, ctx);
// Push mitschreiben
const pushes = [];
ctx.pushKonto_ = () => ({}); ctx.pushAnPersonen_ = (e, n) => pushes.push({ an: e.slice().sort(), titel: n.titel, text: n.text });
const call = a => JSON.parse(JSON.stringify(ctx.appVerarbeiten_(a)));
const sitzung = (email) => { const t = 'tok-' + email; obmann['App-Sitzungen'].appendRow([ctx.appHash_(t), email, new Date(), plus(10), new Date(), '']); return t; };
const basti = sitzung('basti@example.org'), philipp = sitzung('philipp@example.org'), sepp = sitzung('sepp@example.org'), toni = sitzung('toni@example.org');

// ── Testdaten: Termine/Zusagen/Chat/Buffet vor dem Vormonat, im Vormonat und künftig ──
const tag = (j, m, t) => new Date(j, m, t);
const vorVor = tag(heute.getFullYear(), heute.getMonth() - 2, 15), vor = tag(heute.getFullYear(), heute.getMonth() - 1, 15);
const isoD = d => iso(d);
const TM = obmann['Termine'];
TM.z.splice(2, 0,
  [isoD(vorVor) + '_Kleinfeld_1800', vorVor, 'Mo', '18:00', '20:00', 'Kleinfeld', 'Kleinfeld', 'VS Eugendorf', 'VSE', 'Ibertsberger Sebastian', '', 'geplant', '', '', 'Regel', '', ''],
  [isoD(vor) + '_Kleinfeld_1800', vor, 'Mo', '18:00', '20:00', 'Kleinfeld', 'Kleinfeld', 'VS Eugendorf', 'VSE', 'Ibertsberger Sebastian', '', 'geplant', '', '', 'Regel', '', '']);
const ZS = obmann['App-Zusagen'];
const semAb = ctx.appSemesterBeginn_();
const spaetZeit = new Date(Math.max(semAb.getTime() + 86400000, vorVor.getTime()));
ZS.appendRow([isoD(vorVor) + '_Kleinfeld_1800', vorVor, 'Hobby Kraiwiesn', 'Huber Sepp', 'sepp@example.org', 'zu', '', spaetZeit, '', true]);
ZS.appendRow([isoD(vor) + '_Kleinfeld_1800', vor, 'Kleinfeld', 'Huber Sepp', 'sepp@example.org', 'zu', '', vor, '', false]);
obmann['App-Chat'] = blatt([T, K, [isoD(vorVor) + '_Kleinfeld_1800', vorVor, 'Sepp', 'sepp@example.org', 'alt', ''], ['k6', new Date(), 'Sepp', 'sepp@example.org', 'neu', '']]);
obmann['App-Buffet'] = blatt([T, K, ['B1', vorVor, 'Turnier alt', 'VSE', 'U18', '', '', '', '', ''], ['B2', plus(5), 'Turnier neu', 'VSE', 'U18', '', '', '', '', '']]);
obmann['App-Buffet-Einträge'] = blatt([T, K, ['B1', 'Kuchen', 'Anna', '', '', '', '', ''], ['B2', 'Kaffee', 'Ida', '', '', '', '', '']]);
obmann['Sperren'].z.push([de(vorVor), 'VSE', '', '', 'alt', 'App', new Date()], [de(plus(3)), 'MSE', '', '', 'neu', 'App', new Date()]);
const zahlTM = () => TM.z.slice(2).filter(z => z && z[0]).length;
const vorherTM = zahlTM(), vorherZS = ZS.getLastRow();

// Vorschau zählt nur
let r = JSON.parse(JSON.stringify(ctx.AppArchivVorschau()));
assert.strictEqual(r.tabs['Termine'], 1, JSON.stringify(r)); assert.strictEqual(r.tabs['App-Zusagen'], 1); assert.strictEqual(r.tabs['App-Chat'], 1);
assert.strictEqual(r.tabs['App-Buffet'], 1); assert.strictEqual(r.tabs['App-Buffet-Einträge'], 1); assert.strictEqual(r.tabs['Sperren'], 1);
assert.strictEqual(zahlTM(), vorherTM, 'Vorschau ändert nichts'); assert.ok(!props.ARCHIV_ID, 'Vorschau legt kein Archiv an');

// echter Lauf
r = JSON.parse(JSON.stringify(ctx.AppArchivieren()));
assert.ok(props.ARCHIV_ID === 'ARCHIV1' && r.archiv, JSON.stringify(r));
const A = dateien['ARCHIV1'];
assert.strictEqual(zahlTM(), vorherTM - 1, 'alter Termin raus');
assert.ok(!TM.z.some(z => z && String(z[0]).startsWith(isoD(vorVor))), 'nichts vor dem Vormonat in Termine');
assert.ok(TM.z.some(z => z && String(z[0]).startsWith(isoD(vor))), 'Vormonat bleibt');
assert.strictEqual(A['Termine'].z[0][0], 'Titel', 'Kopfzeilen kopiert'); assert.strictEqual(A['Termine'].z[2][0], isoD(vorVor) + '_Kleinfeld_1800');
assert.ok(!ZS.z.slice(2).some(z => z && String(z[0]).startsWith(isoD(vorVor))), 'alte Zusage raus');
assert.ok(ZS.z.slice(2).some(z => z && String(z[0]).startsWith(isoD(vor))), 'Zusage im Vormonat bleibt');
assert.strictEqual(A['App-Zusagen'].getLastRow(), 3);
assert.deepStrictEqual(obmann['App-Chat'].z.slice(2).filter(z => z && z[0]).map(z => z[4]), ['neu']);
assert.deepStrictEqual(obmann['App-Buffet-Einträge'].z.slice(2).filter(z => z && z[0]).map(z => z[0]), ['B2'], 'Buffet-Einträge folgen dem Buffet');
assert.deepStrictEqual(obmann['Sperren'].z.slice(2).filter(z => z && z[0]).map(z => z[4]), ['neu']);
assert.ok(cache.get('pfgen') && cache.get('bgen'), 'Caches ungültig');

// Saison-Auswertungen lesen das Archiv mit, der Alltag nicht
const o = ctx.SpreadsheetApp.openById('19Y8WkWG_3q2gkTK2r_5xdyY40YGnw3jGu3Sb8MopUdc');
ctx.APP_MEMO = {};
vm.runInContext('APP_MEMO = {}', ctx);
assert.ok(!ctx.appTermineRoh_(o).some(t => t.datum === isoD(vorVor)), 'Alltag ohne Archiv');
assert.ok(ctx.appTermineRoh_(o, true).some(t => t.datum === isoD(vorVor)), 'Saison mit Archiv');
assert.ok(!ctx.appZusagenLesen_(o)[isoD(vorVor) + '_Kleinfeld_1800']);
const za = ctx.appZusagenLesen_(o, true)[isoD(vorVor) + '_Kleinfeld_1800'];
assert.ok(za && za[0].zeile === 0, 'archivierte Zusage ohne Zeile (nie zurückschreiben)');
// Spätmeldung im laufenden Semester zählt weiter, obwohl archiviert
const sepp1 = { email: 'sepp@example.org', name: 'Huber Sepp' };
assert.strictEqual(ctx.appSpaetBenutzt_(ctx.appZusagenLesen_(o), sepp1, 'Hobby Kraiwiesn', 'x'), spaetZeit >= semAb ? 1 : 0, 'Spätmeldung aus dem Archiv gezählt');
// Termine „ab 1. September“ (saison) zeigen den archivierten Termin
let tt = call({ aktion: 'termine', token: basti, alle: true, tage: 70, saison: true, ansicht: 'obmann' });
const saisonAb = iso(ctx.appSaisonBeginn_(heute));
if (isoD(vorVor) >= saisonAb) assert.ok(tt.rueckblick.some(t => t.id === isoD(vorVor) + '_Kleinfeld_1800'), 'Saison-Rückblick enthält archivierten Termin');
tt = call({ aktion: 'termine', token: basti, alle: true, tage: 70, ansicht: 'obmann' });
assert.ok(tt.ok && !tt.rueckblick.some(t => t.id === isoD(vorVor) + '_Kleinfeld_1800'));

// zweiter Lauf: nichts mehr zu tun
r = JSON.parse(JSON.stringify(ctx.AppArchivieren()));
assert.ok(Object.values(r.tabs).every(n => n === 0), JSON.stringify(r));

// Zurückholen
r = JSON.parse(JSON.stringify(ctx.AppArchivZurueckholen()));
assert.strictEqual(r['Termine'], 1);
assert.ok(TM.z.some(z => z && String(z[0]).startsWith(isoD(vorVor))), 'Termin wieder da');
assert.ok(ZS.z.some(z => z && String(z[0]).startsWith(isoD(vorVor))), 'Zusage wieder da');
assert.strictEqual(A['Termine'].z.slice(2).filter(z => z && z[0]).length, 0, 'Archiv leer');
console.log('0.9.38 Archiv: alle Prüfungen bestanden');

// 0.9.141: Zu-/Absagen, Chat und Fahrten nach 1 Jahr löschen (Obmann-Datei, Archiv, Sicherung vom Saisonwechsel)
{
  const h = ctx.appHeute_(), g = ctx.appLoeschGrenze_(h), tag = n => { const p = g.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2] + n); };
  const alt = isoD(tag(-1)), rand = isoD(tag(0)), neu = isoD(tag(1));
  assert.strictEqual(ctx.appLoeschGrenze_(new Date(2027, 11, 30)), '2026-12-30');
  const tabs = () => ({
    'App-Zusagen': blatt([T, K, [alt + '_A_1800', tag(-1)], [rand + '_A_1800', tag(0)], [alt + '_B_1800', ''], ['ohne', ''], [neu + '_A_1800', tag(1)]]),
    'App-Chat': blatt([T, K, [alt + '_A_1800', new Date(), 'N', 'e', 'weg'], [neu + '_A_1800', tag(1), 'N', 'e', 'bleibt'], ['X1', tag(-5), 'N', 'e', 'weg']]),
    'App-Fahrten': blatt([T, K, ['F1', alt + '_A_1800'], ['F2', neu + '_A_1800']]),
    'Termine': blatt([T, K, [alt + '_A_1800', tag(-1)]]),
  });
  const quelle = dateien['19Y8WkWG_3q2gkTK2r_5xdyY40YGnw3jGu3Sb8MopUdc'] || obmann, j = ctx.appSaisonJahr_(h);
  Object.assign(quelle, tabs()); Object.assign(dateien['ARCHIV1'], tabs()); dateien['SICH1'] = tabs();
  props['SAISON_' + j] = JSON.stringify({ obm: 'SICH1' }); vm.runInContext('APP_MEMO = {}', ctx);
  const ids = b => b.z.slice(2).filter(z => z && z[0]).map(z => z[0]);
  let r = JSON.parse(JSON.stringify(ctx.AppLoeschVorschau()));
  assert.strictEqual(r.gesamt, 15, JSON.stringify(r)); assert.strictEqual(ids(dateien['ARCHIV1']['App-Zusagen']).length, 5, 'Vorschau löscht nichts');
  r = JSON.parse(JSON.stringify(ctx.appAlteDatenLoeschen_(false)));
  assert.strictEqual(r.gesamt, 15, JSON.stringify(r)); assert.ok(!Object.values(r.dateien).some(e => e.fehler), JSON.stringify(r));
  [quelle, dateien['ARCHIV1'], dateien['SICH1']].forEach(d => {
    assert.deepStrictEqual(ids(d['App-Zusagen']), [rand + '_A_1800', 'ohne', neu + '_A_1800'], 'genau 1 Jahr alt und ohne Datum bleiben');
    assert.deepStrictEqual(ids(d['App-Chat']), [neu + '_A_1800']);
    assert.deepStrictEqual(ids(d['App-Fahrten']), ['F2']);
    assert.strictEqual(ids(d['Termine']).length, 1, 'Termine bleiben');
    assert.strictEqual(d['App-Chat'].z[0][0], 'Titel', 'Kopf bleibt');
  });
  assert.strictEqual(ctx.appAlteDatenLoeschen_(false).gesamt, 0, 'zweiter Lauf: nichts mehr');
  console.log('0.9.141 Löschen nach 1 Jahr: alle Prüfungen bestanden');
}
