// Aufruf: node tests/backend-f.test.js backend/App.gs backend/Verein.gs
// 0.8.0: QR-Einladung, Probetrainings, Mitgliedskarte, Anmeldung, JK-Hallensperren, Unterschrift, PRAE-Freigabe, Kassier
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
        getFormulas: () => [[""]], getFormulaR1C1() { return ''; }, getDataValidation() { return extra.validierung ? {} : null; },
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
  getName: () => blob.name, setName(n) { blob.name = n; return f; }, setTrashed(t) { f.trashed = t; }, isTrashed: () => f.trashed, setSharing() {}, getBlob: () => blob }; drive[id] = f; return f; };
const ordner = (name, eltern) => { const o = { name, pfad: (eltern ? eltern.pfad + '/' : '') + name, kinder: {},
  getFoldersByName(n) { const k = o.kinder[n]; return { hasNext: () => !!k && !this.g, next() { this.g = 1; return k; } }; },
  createFolder(n) { return (o.kinder[n] = ordner(n, o)); },
  createFile(blob) { return neueDatei(blob, o.pfad); },
  getFilesByName(n) { const l = Object.values(drive).filter(f => f.ordner === o.pfad && f.getName() === n && !f.trashed); let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; } }; return o; };
const wurzel = ordner('');
const blobVon = (bytes, typ, name) => ({ bytes, typ, name, getBytes() { return this.bytes; }, getName() { return this.name; }, setName(n) { this.name = n; return this; } });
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
vm.createContext(ctx); vm.runInContext(src, ctx);
// Push mitschreiben
const pushes = [];
ctx.pushKonto_ = () => ({}); ctx.pushAnPersonen_ = (e, n) => pushes.push({ an: [...e].sort(), titel: n.titel, text: n.text });
const call = a => JSON.parse(JSON.stringify(ctx.appVerarbeiten_(a)));
const sitzung = (email) => { const t = 'tok-' + email; obmann['App-Sitzungen'].appendRow([ctx.appHash_(t), email, new Date(), plus(10), new Date(), '']); return t; };
const basti = sitzung('basti@example.org'), philipp = sitzung('philipp@example.org'), sepp = sitzung('sepp@example.org'), toni = sitzung('toni@example.org');
const B = obmann['App-Benutzer'], EIN = () => obmann['App-Einladungen'];
const zeileVon = (bl, fn) => bl.z.findIndex(z => z && fn(z)) + 1;

// ── 1. Einladung ──
// 0.9.130: erst der Code an die Adresse, dann der Zugang
const einloesen = (d) => { const x = call(Object.assign({ aktion: 'einladungEinloesen' }, d)); if (x.fehler !== 'CODE_NOETIG') return x; return call(Object.assign({ aktion: 'einladungEinloesen', mailCode: /: (\d{6})$/.exec(mails[mails.length - 1].subject)[1] }, d)); };
assert.strictEqual(call({ aktion: 'einladungErstellen', token: sepp }).fehler, 'ROLLE');
assert.strictEqual(call({ aktion: 'einladungErstellen', token: toni }).fehler, 'ROLLE', '0.9.115: persönlich nur der Obmann');
// Einladung aus der Zeit vor 0.9.115, als auch Trainer:innen persönlich einladen konnten
const einladungToni = (mehr) => { const x = call(Object.assign({ aktion: 'einladungErstellen', token: basti }, mehr)); const e = EIN(), z = e.z.filter(Boolean).pop(); z[3] = 'toni@example.org'; z[4] = 'Trainer Toni'; return x; };
let r = einladungToni({ kader: ['Hobby Kraiwiesn', 'Gibtsnicht'] });
assert.ok(r.ok, JSON.stringify(r));
assert.deepStrictEqual(r.kader, ['Hobby Kraiwiesn'], 'nur bekannte Kader');
const code = r.link.split('#einladung=')[1];
assert.ok(/^[a-f0-9]{64}$/.test(code), 'Token im Fragment');
assert.ok(EIN().zelle(3, 1) !== code && EIN().zelle(3, 1) === ctx.appHash_(code), 'nur Hash gespeichert');
assert.strictEqual(call({ aktion: 'einladungPruefen', code: 'falsch' }).fehler, 'EINLADUNG');
r = call({ aktion: 'einladungPruefen', code });
assert.deepStrictEqual(r, { ok: true, von: 'Toni', kader: ['Hobby Kraiwiesn'], familie: null });
assert.strictEqual(call({ aktion: 'einladungEinloesen', code, vorname: 'Neu', nachname: 'Ling', email: 'sepp@example.org' }).fehler, 'VERGEBEN', 'bestehende Adresse');
assert.strictEqual(call({ aktion: 'einladungEinloesen', code, vorname: '', nachname: 'Ling', email: 'n@example.org' }).fehler, 'EINGABE');
assert.strictEqual(call({ aktion: 'einladungEinloesen', code, vorname: 'Nina', nachname: 'Neu', email: 'nina@example.org', geburtsdatum: '31.02.2000' }).fehler, 'EINGABE');
r = einloesen({ code, vorname: 'Nina', nachname: 'Neu', email: 'Nina@Example.org', mobil: '0660 123 4567', geburtsdatum: '05.06.1990', geraet: 'Test' });
assert.ok(r.ok && r.token && r.benutzer.rollen.join() === 'spieler', JSON.stringify(r));
assert.deepStrictEqual(r.benutzer.spielt, ['Hobby Kraiwiesn']);
const nina = r.token;
const ninaZ = zeileVon(B, z => z[2] === 'nina@example.org');
assert.strictEqual(B.zelle(ninaZ, 2), 'Neu Nina'); assert.strictEqual(B.zelle(ninaZ, 11), 'Trainer:innen + Obmann');
assert.strictEqual(EIN().zelle(3, 8), "'+436601234567"); assert.strictEqual(EIN().zelle(3, 12), 'Probetraining');
assert.ok(pushes.some(p => p.an.join() === 'toni@example.org' && /Neu in der App: Nina Neu/.test(p.titel)), 'Einladende:r benachrichtigt');
assert.strictEqual(call({ aktion: 'einladungEinloesen', code, vorname: 'X', nachname: 'Y', email: 'x@example.org' }).fehler, 'EINLADUNG', 'nur einmal gültig');
assert.ok(call({ aktion: 'ich', token: nina }).ok, 'Sitzung gültig');

// Einladung ohne Kader → Kader zuordnen
r = einladungToni();
const code2 = r.link.split('#einladung=')[1];
r = einloesen({ code: code2, vorname: 'Otto', nachname: 'Ohne', email: 'otto@example.org' });
assert.ok(r.ok && /ordnet dich gleich/.test(r.text));
assert.ok(pushes.some(p => /Bitte einen Kader zuordnen/.test(p.text)));
r = call({ aktion: 'probeListe', token: toni });
assert.deepStrictEqual(r.liste.map(x => x.name), ['Ohne Otto', 'Neu Nina']);
assert.strictEqual(call({ aktion: 'probeKader', token: sepp, email: 'otto@example.org', kader: ['U18'] }).fehler, 'ROLLE');
assert.strictEqual(call({ aktion: 'probeKader', token: toni, email: 'otto@example.org', kader: [] }).fehler, 'EINGABE');
assert.ok(call({ aktion: 'probeKader', token: toni, email: 'otto@example.org', kader: ['U18'] }).ok);
assert.strictEqual(B.zelle(zeileVon(B, z => z[2] === 'otto@example.org'), 9), 'U18');
assert.ok(pushes.some(p => p.an.join() === 'otto@example.org' && /U18/.test(p.text)));
// Obmann sieht alle, andere Trainer:innen nur eigene
assert.strictEqual(call({ aktion: 'probeListe', token: philipp }).liste.length, 2);
// beenden
assert.ok(call({ aktion: 'probeBeenden', token: toni, email: 'otto@example.org' }).ok);
assert.strictEqual(B.zelle(zeileVon(B, z => z[2] === 'otto@example.org'), 1), false, 'Zugang deaktiviert');
assert.strictEqual(call({ aktion: 'probeListe', token: toni }).liste.length, 1);
// offene Einladung löschen
r = einladungToni();
let pl = call({ aktion: 'probeListe', token: toni }).liste.find(x => x.status === 'offen');
assert.ok(pl && pl.erstellt);
assert.ok(call({ aktion: 'probeBeenden', token: toni, erstellt: pl.erstellt }).ok);
assert.ok(!call({ aktion: 'probeListe', token: toni }).liste.some(x => x.status === 'offen'));
// Mitglied mit gleicher E-Mail wird verknüpft
r = call({ aktion: 'einladungErstellen', token: basti });
r = einloesen({ code: r.link.split('#einladung=')[1], familie: 'eigene', vorname: 'Uwe', nachname: 'Ulm', email: 'uwe@example.org' });
assert.ok(r.ok); assert.strictEqual(r.benutzer.mitgliedsId, 'M0007'); assert.deepStrictEqual(r.benutzer.spielt, ['U18']);

// ── 2. Probetrainings ──
const Zs = obmann['App-Zusagen'];
['k1', 'k2', 'k3', 'k4', 'k6'].forEach(id => { const t = obmann['Termine'].z.find(z => z[0] === id); Zs.appendRow([id, t[1], t[5], 'Neu Nina', 'nina@example.org', 'zu', '', new Date()]); });
r = call({ aktion: 'profil', token: nina });
assert.ok(r.ok && !r.mitglied && r.anmeldungOffen, JSON.stringify(r));
assert.deepStrictEqual(r.probe, { status: 'Probetraining', anzahl: 3, von: 4, eingeladenVon: 'Trainer Toni' }, 'Feiertag und Zukunft zählen nicht');
assert.strictEqual(r.beitrag.summe, 120); assert.strictEqual(r.mobil, '+436601234567');
ctx.AppTaeglich();
assert.strictEqual(entwuerfe.length, 0, 'erst nach dem 4.');
Zs.appendRow(['k5', plus(-1), 'Hobby Kraiwiesn', 'Neu Nina', 'nina@example.org', 'zu', '', new Date()]);
pushes.length = 0;
r = ctx.AppTaeglich();
assert.strictEqual(r.entwuerfe, 1);
assert.strictEqual(entwuerfe[0].an, 'nina@example.org');
assert.ok(/Saisonkarte Senior Hobby: 120,00 €/.test(entwuerfe[0].text) && /AT00 1111/.test(entwuerfe[0].text) && /Hallo Nina/.test(entwuerfe[0].text), entwuerfe[0].text);
assert.deepStrictEqual(pushes[0].an, ['basti@example.org', 'philipp@example.org', 'toni@example.org']);
assert.strictEqual(EIN().zelle(zeileVon(EIN(), z => z[6] === 'nina@example.org'), 12), 'Zahlungsmail');
assert.strictEqual(ctx.AppTaeglich().entwuerfe, 0, 'nur einmal');
// Beitrag: teuerster Semester-Tarif vor Saisonkarte + Zusatz
let bt = JSON.parse(JSON.stringify(ctx.appBeitragFuer_(ctx.SpreadsheetApp.openById('19Y8WkWG_3q2gkTK2r_5xdyY40YGnw3jGu3Sb8MopUdc'), ['Kleinfeld', 'U18', '1LL Mixed'], 'm')));   // 0.9.32: männlich → Mixedliga-Zusatz bleibt
assert.deepStrictEqual(bt.posten.map(p => p.text), ['Semesterbeitrag Großfeld', 'Ligagebühr Mixed (LL)'], 'Semester vor Saisonkarte (0.9.2)'); assert.strictEqual(bt.summe, 180);

// ── 3. Profil / Sichtbarkeit / Team ──
assert.strictEqual(call({ aktion: 'profilSpeichern', token: nina, mobil: 'abc' }).fehler, 'EINGABE');
assert.ok(call({ aktion: 'profilSpeichern', token: nina, mobil: '+43 664 1', sichtbar: 'alle' }).fehler === 'EINGABE');
assert.ok(call({ aktion: 'profilSpeichern', token: nina, mobil: '0664 9999999', sichtbar: 'alle' }).ok);
assert.strictEqual(B.zelle(ninaZ, 11), 'alle Mitglieder');
assert.strictEqual(EIN().zelle(zeileVon(EIN(), z => z[6] === 'nina@example.org'), 8), "'+436649999999");
r = call({ aktion: 'team', token: sepp });
assert.deepStrictEqual(r.gruppen, [{ kader: 'Hobby Kraiwiesn', namen: ['Nina Neu'] }]);
r = call({ aktion: 'team', token: nina });
assert.deepStrictEqual(r.gruppen, [{ kader: 'Hobby Kraiwiesn', namen: ['Sepp Huber'] }]);
// Mitglied ändert Adresse → Mitgliederliste
const uwe = sitzung('uwe@example.org');
assert.ok(call({ aktion: 'profilSpeichern', token: uwe, mobil: '0660 5555555', strasse: 'Neuweg 9', plz: '5301', ort: 'Eugendorf' }).ok);
const ML = obmann['Memberlist Saison 26/27'], uweZ = zeileVon(ML, z => z[18] === 'M0007');
assert.strictEqual(ML.zelle(uweZ, 8), "'+436605555555", 'Telefon als Text, ohne setNumberFormat'); assert.strictEqual(ML.zelle(uweZ, 12), 'Neuweg 9');
r = call({ aktion: 'profil', token: uwe });
assert.ok(r.mitglied && r.id === 'M0007' && r.strasse === 'Neuweg 9' && !r.anmeldungOffen && r.beitrag.summe === 160, JSON.stringify(r));
// 0.9.36: fertiges Profil im Cache – direkte Sheet-Änderung erst nach einer schreibenden Aktion (oder 10 min) sichtbar, Lesen lässt den Cache stehen
ML.z[uweZ - 1][11] = 'Direktgasse 1';
assert.strictEqual(call({ aktion: 'profil', token: uwe }).strasse, 'Neuweg 9', 'Profil aus dem Cache');
call({ aktion: 'termine', token: uwe }); call({ aktion: 'team', token: uwe });
assert.strictEqual(call({ aktion: 'profil', token: uwe }).strasse, 'Neuweg 9', 'Lesen macht den Cache nicht ungültig');
call({ aktion: 'spitzname', token: basti, wert: 'Basti' });
assert.strictEqual(call({ aktion: 'profil', token: uwe }).strasse, 'Neuweg 9', '0.9.62: Mitgliederliste bleibt bei fremden Änderungen im Cache');
assert.ok(call({ aktion: 'neuLesen', token: basti }).ok);
assert.strictEqual(call({ aktion: 'profil', token: uwe }).strasse, 'Direktgasse 1', 'nach einer Änderung frisch gelesen');
assert.ok(call({ aktion: 'profilSpeichern', token: uwe, mobil: '0660 5555555', strasse: 'Neuweg 9', plz: '5301', ort: 'Eugendorf' }).ok);
assert.strictEqual(call({ aktion: 'profil', token: uwe }).strasse, 'Neuweg 9');

// ── 4. Anmeldung ──
assert.strictEqual(call({ aktion: 'anmeldeVorlage', token: nina }).vorlage, '', 'keine Vorlage im Drive');
neueDatei(blobVon([1, 2, 3], 'application/pdf', 'USC_Eugendorf_Nachwuchs_Anmeldung.pdf'), '');
r = call({ aktion: 'anmeldeVorlage', token: nina });
assert.strictEqual(r.vorlage, Buffer.from([1, 2, 3]).toString('base64'));
assert.strictEqual(call({ aktion: 'anmeldungAnlegen', token: toni, vorname: 'X', nachname: 'Y', kader: ['U18'] }).fehler, 'ROLLE', 'nur Obmann übernimmt');
props.ZUSTAENDIG = JSON.stringify({ nachwuchs: ['philipp@example.org'], erwachsen: ['philipp@example.org'], mixed: ['basti@example.org'] }); pushes.length = 0;   // 0.9.119
r = call({ aktion: 'anmeldungAnlegen', token: nina, selbst: true, vorname: 'Nina', nachname: 'Neu', geburtsdatum: '05.06.1990', mobil: '0664 9999999',
  strasse: 'Hauptstraße 1', plz: '5301', ort: 'Eugendorf', pdf: Buffer.from('%PDF-1').toString('base64'), notiz: 'Foto: JA' });
assert.deepStrictEqual([...pushes.find(p => /^Anmeldung bestätigen/.test(p.titel)).an], ['basti@example.org'], '0.9.119: Hobby Kraiwiesn → nur der zuständige Obmann');
delete props.ZUSTAENDIG;
// 0.9.115: erst eine Anfrage, nichts in der Mitgliederliste
assert.ok(r.ok && r.wartet && !r.id, JSON.stringify(r));
assert.strictEqual(zeileVon(ML, z => z[2] === 'Nina'), 0, 'noch keine Mitgliederzeile'); assert.strictEqual(B.zelle(ninaZ, 10), '');
r = call({ aktion: 'profil', token: nina }); assert.ok(!r.anmeldungOffen && r.anfrage.status === 'offen', JSON.stringify(r.anfrage));
assert.strictEqual(call({ aktion: 'anmeldungAnlegen', token: nina, selbst: true, vorname: 'Nina', nachname: 'Neu' }).fehler, 'STATUS', 'nicht doppelt');
assert.strictEqual(call({ aktion: 'probeBeenden', token: toni, email: 'nina@example.org' }).fehler, 'STATUS', 'wartende Anmeldung geht nicht verloren');
let anfr = call({ aktion: 'mitglieder', token: basti, ansicht: 'obmann' }).anmeldungen;
assert.ok(anfr.length === 1 && anfr[0].vorname === 'Nina' && anfr[0].pdf && anfr[0].kader.join() === 'Hobby Kraiwiesn', JSON.stringify(anfr));
assert.ok(!call({ aktion: 'mitglieder', token: toni, ansicht: 'trainer' }).anmeldungen, 'Trainer:in sieht keine Anmeldungen');
for (const t of [nina, toni]) { assert.strictEqual(call({ aktion: 'anmeldungEntscheiden', token: t, ansicht: 'obmann', id: anfr[0].id }).fehler, 'ROLLE'); assert.strictEqual(call({ aktion: 'anmeldungPdf', token: t, ansicht: 'obmann', id: anfr[0].id }).fehler, 'ROLLE'); }
assert.strictEqual(call({ aktion: 'anmeldungPdf', token: basti, id: anfr[0].id }).pdf, Buffer.from('%PDF-1').toString('base64'));
// ablehnen: nichts eingetragen, PDF im Papierkorb, neu einreichen geht
pushes.length = 0;
assert.ok(call({ aktion: 'anmeldungEntscheiden', token: basti, id: anfr[0].id, ablehnen: true }).ok);
assert.ok(pushes.some(p => p.an.join() === 'nina@example.org' && /nicht bestätigt/.test(p.titel)));
assert.ok(Object.values(drive).find(f => /^Anmeldung offen Nina/.test(f.getName())).trashed);
assert.ok(!JSON.stringify(obmann['App-Anmeldungen'].z).includes('Hauptstraße'), 'Adresse nach der Ablehnung weg');
r = call({ aktion: 'profil', token: nina }); assert.ok(r.anmeldungOffen && r.anfrage.status === 'abgelehnt');
assert.strictEqual(zeileVon(ML, z => z[2] === 'Nina'), 0);
assert.ok(call({ aktion: 'anmeldungAnlegen', token: nina, selbst: true, vorname: 'Nina', nachname: 'Neu', geburtsdatum: '05.06.1990', mobil: '0664 9999999', kader: ['U18'],
  strasse: 'Hauptstraße 1', plz: '5301', ort: 'Eugendorf', pdf: Buffer.from('%PDF-1').toString('base64'), notiz: 'Foto: JA' }).wartet);
anfr = call({ aktion: 'mitglieder', token: basti, ansicht: 'obmann' }).anmeldungen;
assert.deepStrictEqual([anfr.length, anfr[0].kader.join()], [1, 'Hobby Kraiwiesn'], 'Kader kommt vom Server, nicht aus der Anfrage');
assert.ok(ctx.appAufgaben_(ctx.SpreadsheetApp.openById('19Y8WkWG_3q2gkTK2r_5xdyY40YGnw3jGu3Sb8MopUdc')).some(x => x.art === 'anmeldung' && x.anzahl === 1), 'steht bei „Zu erledigen“');
r = call({ aktion: 'anmeldungEntscheiden', token: basti, id: anfr[0].id });
assert.ok(r.ok && r.id === 'M0008', JSON.stringify(r));
assert.strictEqual(call({ aktion: 'anmeldungEntscheiden', token: basti, id: anfr[0].id }).fehler, 'STATUS', 'nur einmal');
assert.ok(!call({ aktion: 'mitglieder', token: basti, ansicht: 'obmann' }).anmeldungen.length);
// ohne Kader in der Liste: eigene Aufgabe, Kader aus der Einladung vorgeschlagen
const aufg = () => ctx.appAufgaben_(ctx.SpreadsheetApp.openById('19Y8WkWG_3q2gkTK2r_5xdyY40YGnw3jGu3Sb8MopUdc')).find(x => x.art === 'kader');
assert.strictEqual(ML.zelle(zeileVon(ML, z => z[18] === 'M0008'), 7), '');
assert.ok(/Nina Neu/.test(aufg().text), JSON.stringify(aufg()));
r = call({ aktion: 'mitglieder', token: basti, ansicht: 'obmann', alle: true }).mitglieder.find(x => x.id === 'M0008');
assert.strictEqual(r.kaderVorschlag.join(), 'Hobby Kraiwiesn');
r = call({ aktion: 'kaderSetzen', token: basti, ansicht: 'obmann', id: 'M0008', kader: ['Hobby Kraiwiesn'], vorher: [] });
assert.ok(r.ok, JSON.stringify(r)); assert.strictEqual(B.zelle(ninaZ, 9), 'Hobby Kraiwiesn');
assert.ok(!aufg() || !/Nina/.test(aufg().text));
const ninaML = zeileVon(ML, z => z[18] === 'M0008');
assert.strictEqual(ML.zelle(ninaML, 3), 'Nina'); assert.strictEqual(ML.zelle(ninaML, 7), 'Hobby Kraiwiesn'); assert.strictEqual(ML.zelle(ninaML, 9), 'nina@example.org');
assert.ok(/^📄 PDF/.test(ML.zelle(ninaML, 20)));
assert.ok(ML.notizen[ninaML + '|3'].includes('Foto: JA'));
assert.strictEqual(B.zelle(ninaZ, 10), 'M0008');
assert.strictEqual(EIN().zelle(zeileVon(EIN(), z => z[6] === 'nina@example.org'), 12), 'Mitglied');
const pdfDatei = Object.values(drive).find(f => /^Anmeldung M0008 Nina Neu\.pdf$/.test(f.getName()));
assert.ok(pdfDatei && pdfDatei.ordner === '/USC Anmeldungen', 'PDF im Ordner');
assert.strictEqual(call({ aktion: 'anmeldungAnlegen', token: nina, selbst: true, vorname: 'Nina', nachname: 'Neu' }).fehler, 'STATUS');
// Obmann übernimmt PDF; Doppelte erkannt; Einfügen nach Kader
assert.strictEqual(call({ aktion: 'anmeldungAnlegen', token: basti, vorname: 'Anna', nachname: 'Berger', geburtsdatum: '01.02.2014', kader: ['Kleinfeld'] }).fehler, 'VORHANDEN');
r = call({ aktion: 'anmeldungAnlegen', token: basti, vorname: 'Kai', nachname: 'Klein', geburtsdatum: '01.01.2015', email: 'kai@example.org', kader: ['Kleinfeld'] });
assert.ok(r.ok && r.id === 'M0009', JSON.stringify(r));
assert.strictEqual(ML.zelle(r.zeile - 1, 3), 'Ida', 'nach dem letzten Kleinfeld-Mitglied eingefügt');
r = call({ aktion: 'profil', token: nina });
assert.ok(r.mitglied && r.id === 'M0008' && !r.anmeldungOffen);

// ── 5. Jahreskalender-Hallensperren ──
assert.strictEqual(call({ aktion: 'jkHallen', token: toni }).fehler, 'ROLLE');
assert.strictEqual(call({ aktion: 'jkHalleSetzen', token: basti, von: iso(plus(12)), bis: iso(plus(10)), hallen: ['VSE'], wert: true }).fehler, 'EINGABE');
r = call({ aktion: 'jkHalleSetzen', token: basti, von: iso(plus(10)), bis: iso(plus(12)), hallen: ['VSE'], wert: true });
assert.ok(r.ok && r.tage === 3 && /3 Termin/.test(r.text), JSON.stringify(r));
const JD = obmann['JK-Daten'], jdZ = d => zeileVon(JD, z => z[0] === wt(d));
assert.strictEqual(JD.zelle(jdZ(plus(11)), 4), 'VSE');
assert.strictEqual(jkAnsicht.zelle(12, 3), true, 'sichtbarer Monat mitgesetzt'); assert.strictEqual(jkAnsicht.zelle(13, 3), false);
const tmZ = id => zeileVon(obmann['Termine'], z => z[0] === id);
assert.strictEqual(obmann['Termine'].zelle(tmZ('v2'), 13), 'Halle gesperrt (VSE)');
assert.strictEqual(obmann['Termine'].zelle(tmZ('m1'), 12), 'geplant', 'andere Halle bleibt');
call({ aktion: 'jkHalleSetzen', token: basti, von: iso(plus(11)), hallen: ['MSE'], wert: true });
assert.strictEqual(JD.zelle(jdZ(plus(11)), 4), 'VSE, MSE');
r = call({ aktion: 'jkHallen', token: basti, monat: iso(plus(11)).slice(0, 7) });
assert.deepStrictEqual(r.tage.find(t => t.datum === iso(plus(11))).hallen, ['VSE', 'MSE']);
const fr = r.freigaben;
assert.deepStrictEqual(fr.map(f => f.datum + ' ' + f.halle + ' ' + f.rolle), [iso(plus(10)) + ' VSE erster', iso(plus(11)) + ' MSE einziger', iso(plus(12)) + ' VSE letzter'], JSON.stringify(fr));
assert.strictEqual(fr[0].termine[0].id, 'v1');
// Training am ersten Sperrtag freigeben
assert.strictEqual(call({ aktion: 'terminFreigeben', token: basti, id: 'k6', wert: true }).fehler, 'STATUS');
pushes.length = 0;
assert.ok(call({ aktion: 'terminFreigeben', token: basti, id: 'v1', wert: true }).ok);
assert.strictEqual(obmann['Termine'].zelle(tmZ('v1'), 12), 'geplant'); assert.strictEqual(obmann['Termine'].zelle(tmZ('v1'), 16), 'Ibertsberger Sebastian');
assert.ok(pushes.some(p => p.an.join() === 'basti@example.org' && /findet statt/.test(p.titel)));
assert.ok(call({ aktion: 'jkHallen', token: basti }).freigaben.find(f => f.datum === iso(plus(10))).termine[0].freigegeben);
// erneutes Sperren lässt freigegebene Zeile in Ruhe; Freigabe zurücknehmen → wieder gesperrt
call({ aktion: 'jkHalleSetzen', token: basti, von: iso(plus(10)), hallen: ['VSE'], wert: true });
assert.ok(call({ aktion: 'terminFreigeben', token: basti, id: 'v1', wert: false }).ok);
assert.strictEqual(obmann['Termine'].zelle(tmZ('v1'), 13), 'Halle gesperrt (VSE)');
// Kästchen weg → Termine wieder geplant
r = call({ aktion: 'jkHalleSetzen', token: basti, von: iso(plus(10)), bis: iso(plus(12)), hallen: ['VSE', 'MSE'], wert: false });
assert.ok(r.ok && r.tage === 3);
['v1', 'v2', 'v3', 'm1'].forEach(id => assert.strictEqual(obmann['Termine'].zelle(tmZ(id), 12), 'geplant', id));
assert.strictEqual(jkAnsicht.zelle(12, 3), false);

// ── 6. Unterschrift ──
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]).toString('base64');
assert.strictEqual(call({ aktion: 'unterschriftSpeichern', token: sepp, png }).fehler, 'ROLLE');
assert.strictEqual(call({ aktion: 'unterschriftSpeichern', token: basti, png: Buffer.from('GIF89').toString('base64') }).fehler, 'EINGABE');
assert.ok(call({ aktion: 'unterschriftSpeichern', token: basti, png: 'data:image/png;base64,' + png }).ok);
const sigId = B.zelle(3, 12);
assert.ok(drive[sigId] && drive[sigId].ordner === '/App Unterschriften');
r = call({ aktion: 'unterschrift', token: basti });
assert.ok(r.vorhanden && r.png === png);
assert.ok(call({ aktion: 'ich', token: basti }).benutzer.hatUnterschrift);
assert.ok(call({ aktion: 'unterschriftSpeichern', token: philipp, png }).ok);

// ── 7. PRAE: Freigaben, PDF, Entscheiden, Kassier ──
assert.strictEqual(call({ aktion: 'praeFreigaben', token: toni }).fehler, 'ROLLE');
r = call({ aktion: 'praeFreigaben', token: basti, neu: true });
assert.ok(r.ok && r.kassier, JSON.stringify(r));
assert.deepStrictEqual(r.liste.filter(x => x.status === 'übermittelt').map(x => x.name), ['Bammer Philipp', 'Ibertsberger Sebastian']);
assert.strictEqual(r.liste.find(x => x.monat === 10).status, 'überwiesen');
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
  const alt = ohneStand(r), z = sheetsApi(ctx);
  assert.strictEqual(ohneStand(call({ aktion: 'praeFreigaben', token: basti, neu: true })), alt, 'Freigaben gleich wie beim Einzellesen');
  assert.ok(z.aufrufe >= 2 && z.einzeln === 0, 'keine Trainerdatei einzeln geöffnet'); z.zurueck();
}
// PDF ansehen (noch keins gespeichert → aus Snapshot mit Unterschrift)
// 17.12.: alte, von Hand eingefügte Unterschrift (Zeile 36) wird für den Export ausgeblendet und danach wiederhergestellt
const alteSig = S['PRAE'].insertImage({}, 16, 36, 0, 0); alteSig.w = 150; alteSig.h = 50; alteSig.titel = 'Bild';
const wahrend = [];
const fetchAlt = ctx.UrlFetchApp.fetch; ctx.UrlFetchApp.fetch = (u, o) => { wahrend.push([alteSig.w, alteSig.h]); return fetchAlt(u, o); };
bilderAlle.length = 0;
r = call({ aktion: 'praePdf', token: basti, name: 'Ibertsberger Sebastian', jahr: 2026, monat: 11 });
ctx.UrlFetchApp.fetch = fetchAlt;
assert.deepStrictEqual(wahrend[0], [1, 1], 'alte Unterschrift beim Export 1×1 px');
assert.ok(alteSig.w === 150 && alteSig.h === 50, 'alte Unterschrift danach wiederhergestellt');
alteSig.remove();
assert.ok(r.ok && r.pdf === Buffer.from([37, 80, 68, 70]).toString('base64') && r.name === '11.2026_PRAE_Ibertsberger_Sebastian.pdf', JSON.stringify(r).slice(0, 200));
assert.strictEqual(bilderAlle.length, 1); assert.strictEqual(bilderAlle[0].c, 16);
assert.strictEqual(S['PRAE'].getImages().length, 0, 'Unterschrift nach dem Export wieder entfernt');
assert.strictEqual(S['PRAE'].getRange('I12').getValue(), 40, 'Tag 3 in I12');
assert.strictEqual(S['PRAE'].getRange('B18').getValue(), 'Zweiundneunzig Fünfzig');
assert.strictEqual(call({ aktion: 'praePdf', token: toni, jahr: 2026, monat: 11 }).fehler, 'EINGABE', 'Toni hat keine Datei');
// zurückweisen braucht Grund
assert.strictEqual(call({ aktion: 'praeEntscheiden', token: basti, name: 'Ibertsberger Sebastian', jahr: 2026, monat: 11, neu: 'zurückgewiesen' }).fehler, 'EINGABE');
// freigeben → PDF mit beiden Unterschriften, Mail an Kassier mit Link, Eingang mitgezogen, Trainer informiert
mails.length = 0; pushes.length = 0; bilderAlle.length = 0;
r = call({ aktion: 'praeEntscheiden', token: philipp, name: 'Ibertsberger Sebastian', jahr: 2026, monat: 11, neu: 'freigegeben' });
assert.ok(r.ok && /ging an Kassa Karl/.test(r.text), JSON.stringify(r));
assert.deepStrictEqual(bilderAlle.map(b => b.c).sort(), [15, 16], 'Trainer- und Vereinsunterschrift');
assert.strictEqual(S['Übermittlungen'].zelle(2, 3), 'freigegeben'); assert.strictEqual(S['Übermittlungen'].zelle(2, 8), 'philipp@example.org');
assert.strictEqual(obmann['Eingang'].zelle(2, 4), 'freigegeben');
const km = mails.find(m => m.to === 'karl@example.org');
assert.ok(km && km.attachments.length === 1 && /kassier\.html#[a-f0-9]{64}/.test(km.body), JSON.stringify(km));
assert.ok(mails.some(m => m.to === 'basti@example.org' && /freigegeben/.test(m.subject)));
assert.ok(pushes.some(p => p.an.join() === 'basti@example.org' && /PRAE freigegeben/.test(p.titel)));
const fertig = Object.values(drive).find(f => f.getName() === '11.2026_PRAE_Ibertsberger_Sebastian.pdf' && !f.trashed);
assert.ok(fertig && /^\/PRAE\/2026\/11 November$/.test(fertig.ordner), 'abgelegt in PRAE/2026/11 November');
assert.strictEqual(call({ aktion: 'praeEntscheiden', token: philipp, name: 'Ibertsberger Sebastian', jahr: 2026, monat: 11, neu: 'freigegeben' }).fehler, 'STATUS');
// 0 € → freigeben ohne Kassier-Mail
mails.length = 0;
r = call({ aktion: 'praeEntscheiden', token: basti, name: 'Bammer Philipp', jahr: 2026, monat: 11, neu: 'freigegeben' });
assert.ok(r.ok && !mails.some(m => m.to === 'karl@example.org'));
// Kassier-Seite (0.9.129: kassier.html spricht über doPost): Öffnen ändert nichts, Knopf bestätigt
const kToken = km.body.match(/kassier\.html#([a-f0-9]{64})/)[1];
r = call({ aktion: 'kassierInfo', link: kToken });
assert.ok(r.ok && r.summe === '92,50 €' && r.name === 'Ibertsberger Sebastian' && !r.erledigt, JSON.stringify(r));
assert.strictEqual(S['Übermittlungen'].zelle(2, 10), '', 'Öffnen allein bestätigt nicht');
assert.strictEqual(call({ aktion: 'kassierInfo', link: 'abc' }).fehler, 'LINK'); assert.strictEqual(call({ aktion: 'kassierErledigt', link: 'f'.repeat(64) }).fehler, 'LINK');
assert.ok(ctx.doGet({ parameter: { kassier: kToken } }).t.includes('kassier.html#' + kToken), 'alter Link verweist auf die neue Seite');
mails.length = 0; pushes.length = 0;
const antwort = call({ aktion: 'kassierErledigt', link: kToken });
assert.ok(antwort.ok && /Danke/.test(antwort.text), JSON.stringify(antwort));
assert.ok(S['Übermittlungen'].zelle(2, 10) instanceof Date);
assert.strictEqual(obmann['Eingang'].zelle(2, 4), 'überwiesen');
assert.deepStrictEqual(pushes[0].an, ['basti@example.org', 'philipp@example.org']);
assert.deepStrictEqual(mails.map(m => m.to).sort(), ['basti@example.org', 'philipp@example.org']);
assert.ok(/Bereits bestätigt/.test(call({ aktion: 'kassierErledigt', link: kToken }).text));
assert.ok(call({ aktion: 'kassierInfo', link: kToken }).erledigt);
// überwiesen → nicht mehr zurückweisbar
assert.strictEqual(call({ aktion: 'praeEntscheiden', token: basti, name: 'Ibertsberger Sebastian', jahr: 2026, monat: 11, neu: 'zurückgewiesen', grund: 'x' }).fehler, 'STATUS');
// Testadresse für den Kassier über Skripteigenschaft
props.KASSIER_MAIL = 'test@example.org';
assert.strictEqual(ctx.appKassier_(ctx.SpreadsheetApp.openById('19Y8WkWG_3q2gkTK2r_5xdyY40YGnw3jGu3Sb8MopUdc')).mail, 'test@example.org');

// ── 0.8.1: Mitgliederkarten aus der Mitgliederliste ──
ML.appendRow(['Aktiv', true, 'Lisa', 'Sommer', 2015, '05.05.2015', 'Kleinfeld', '0660 7', 'sommer@example.org', 'Eugendorf', '5301', 'Gasse 2', '', false, false, false, false, false, '', '']);
ML.appendRow(['Aktiv', true, 'Tom', 'Sommer', 2012, '06.06.2012', 'U18', '0660 7', 'Sommer@Example.org', 'Eugendorf', '5301', 'Gasse 2', '', false, false, false, false, false, '', '']);
ML.appendRow(['Aktiv', true, 'Otto', 'Ohne', 2011, '', 'U18', '', '', '', '', '', '', false, false, false, false, false, '', '']);
ML.appendRow(['Inaktiv', true, 'Ina', 'Pause', 2010, '', 'U18', '', 'pause@example.org', '', '', '', '', false, false, false, false, false, '', '']);
ML.appendRow(['Ausgetreten', true, 'Alt', 'Weg', 2000, '', 'U18', '', 'weg@example.org', '', '', '', '', false, false, false, false, false, '', '']);
const vorher = B.getLastRow();
assert.strictEqual(call({ aktion: 'kartenAnlegen', token: toni }).fehler, 'ROLLE');
r = call({ aktion: 'kartenAnlegen', token: basti });
assert.ok(r.ok && r.vorschau && r.ohneMail === 1 && r.familien === 1 && r.neu >= 1, JSON.stringify(r));
assert.strictEqual(B.getLastRow(), vorher, 'Vorschau schreibt nichts');
assert.strictEqual(ML.zelle(zeileVon(ML, z => z[2] === 'Lisa'), 19), '');
r = call({ aktion: 'kartenAnlegen', token: basti, ausfuehren: true });
assert.ok(r.ok && !r.vorschau && /nichts gesendet/.test(r.text), r.text);
const lisaId = ML.zelle(zeileVon(ML, z => z[2] === 'Lisa'), 19), tomId = ML.zelle(zeileVon(ML, z => z[2] === 'Tom'), 19);
assert.ok(/^M\d{4}$/.test(lisaId) && /^M\d{4}$/.test(tomId) && lisaId !== tomId);
assert.ok(/^M\d{4}$/.test(ML.zelle(zeileVon(ML, z => z[2] === 'Otto'), 19)), 'auch ohne E-Mail eine ID');
assert.strictEqual(ML.zelle(zeileVon(ML, z => z[2] === 'Alt'), 19), '', 'Ausgetretene bleiben unberührt');
const sz = zeileVon(B, z => z[2] === 'sommer@example.org');
assert.ok(sz > 0 && B.zelle(sz, 4) === 'Spieler' && B.zelle(sz, 9) === 'Kleinfeld, U18' && B.zelle(sz, 10) === lisaId + ', ' + tomId, JSON.stringify(B.z[sz - 1]));
assert.ok(!zeileVon(B, z => z[2] === 'weg@example.org'));
const pz = zeileVon(B, z => z[2] === 'pause@example.org');
assert.ok(pz > 0 && B.zelle(pz, 1) === true && /inaktiv/.test(B.zelle(pz, 7)) && /^M\d{4}$/.test(B.zelle(pz, 10)), 'Inaktive bekommen ID + Zugang: ' + JSON.stringify(B.z[pz - 1]));
const anzahl = B.getLastRow();
r = call({ aktion: 'kartenAnlegen', token: basti, ausfuehren: true });
assert.ok(r.ok && r.neu === 0 && r.idsNeu === 0 && B.getLastRow() === anzahl, 'zweiter Lauf legt nichts doppelt an');
const sommer = ctx.appSitzungAnlegen_('sommer@example.org', 'test').token;
r = call({ aktion: 'profil', token: sommer });
assert.ok(r.ok && r.mitglied && r.vorname === 'Lisa' && r.weitere.length === 1 && r.weitere[0].vorname === 'Tom' && r.weitere[0].beitrag.summe === 160, JSON.stringify(r));
assert.ok(entwuerfe.length >= 0 && !mails.some(m => m.to === 'sommer@example.org'), 'nichts gesendet');

// Termine: ganze Saison ab 1. September
r = call({ aktion: 'termine', token: basti, saison: true, tage: 70 });
const sb = heute.getMonth() >= 8 ? heute.getFullYear() : heute.getFullYear() - 1;
assert.ok(r.ok && r.saison && r.rueckblickAb === sb + '-09-01', JSON.stringify({ ok: r.ok, ab: r.rueckblickAb, t: r.text }));
r = call({ aktion: 'termine', token: basti, tage: 70, bisEnde: true });   // 0.9.70: Zeitstrahl bis 31. August
assert.ok(r.ok && (r.bis === (sb + 1) + '-08-31' || r.bis > (sb + 1) + '-08-31'), 'bis Saisonende: ' + r.bis);
assert.ok(call({ aktion: 'termine', token: basti, tage: 70 }).rueckblickAb > sb + '-09-01' || heute.getMonth() === 8);

// 0.9.0: Spieler-Ansicht selbst einschalten
r = call({ aktion: 'spielerRolle', token: philipp, wert: true });
assert.ok(r.ok && r.benutzer.rollen.indexOf('spieler') >= 0 && B.zelle(zeileVon(B, z => z[2] === 'philipp@example.org'), 4) === 'Obmann, Trainer, Spieler');
r = call({ aktion: 'spielerRolle', token: philipp, wert: false });
assert.ok(r.ok && r.benutzer.rollen.indexOf('spieler') < 0);
assert.strictEqual(call({ aktion: 'spielerRolle', token: sepp, wert: false }).fehler, 'ROLLE');

// 0.9.1: Beitrag auf der Karte, Sonderregelung, Familie verknüpfen, Speichern nur geänderter Felder
r = call({ aktion: 'profil', token: uwe });
assert.ok(r.karte && r.karte.art === 'semester' && r.karte.zeilen.length === 2, JSON.stringify(r.karte));
assert.deepStrictEqual(r.karte.zeilen.map(z => z.bezahlt), [true, false]);
assert.strictEqual(r.karte.offen, 160);
// unveränderte Felder werden nicht geschrieben; Fehler beim Schreiben → klare Meldung statt „Interner Fehler“
const uweML = ML.z[uweZ - 1].slice();
const setzeAlt = ML.setze;
ML.setze = function (zr, zc, v) { if (zr === uweZ && zc === 11) throw new Error('Typed column'); return setzeAlt.call(this, zr, zc, v); };
r = call({ aktion: 'profilSpeichern', token: uwe, mobil: '0660 5555555', strasse: 'Neuweg 9', plz: '5301', ort: 'Eugendorf' });
assert.ok(r.ok, 'nichts geändert → nichts geschrieben: ' + JSON.stringify(r));
r = call({ aktion: 'profilSpeichern', token: uwe, mobil: '0660 5555555', strasse: 'Neuweg 10', plz: '5302', ort: 'Eugendorf' });
assert.ok(!r.ok && r.fehler === 'SPEICHERN' && /PLZ/.test(r.text) && !/Straße/.test(r.text), JSON.stringify(r));
assert.strictEqual(ML.zelle(uweZ, 12), 'Neuweg 10', 'andere Felder trotzdem gespeichert');
ML.setze = setzeAlt;
ML.z[uweZ - 1] = uweML;
// Papa (Saisonkarte mit Sonderregelung) ↔ Tochter (Semester Kleinfeld), verschiedene E-Mails
ML.appendRow(['Aktiv', true, 'Sebastian', 'Ibertsberger', 1990, '01.02.1990', 'Hobby Kraiwiesn', '', 'basti@example.org', '', '', '', true, false, false, false, false, false, 'M0063', '']);
ML.appendRow(['Aktiv', true, 'Hannah', 'Kelnreiter', 2014, '02.02.2014', 'Kleinfeld', '', 'mama@example.org', '', '', '', '', false, false, false, false, false, 'M0070', '']);
r = call({ aktion: 'profil', token: basti });
assert.ok(r.mitglied && r.id === 'M0063' && r.karte.art === 'saison' && r.karte.zeilen.length === 1 && r.karte.tarif === 'Saisonkarte Senior Hobby', JSON.stringify(r.karte));
assert.ok(r.karte.sonder === true && r.karte.zeilen[0].betrag === 0 && r.karte.zeilen[0].standard === 120 && r.karte.offen === 0, 'Sonderregelung = beitragsfrei');
assert.strictEqual(call({ aktion: 'familieVerknuepfen', token: toni, id1: 'M0063', id2: 'M0070' }).fehler, 'ROLLE');
assert.strictEqual(call({ aktion: 'familieVerknuepfen', token: basti, id1: 'M0063', id2: 'M9999' }).fehler, 'EINGABE');
r = call({ aktion: 'familieVerknuepfen', token: basti, id1: 'm0063', id2: 'M0070' });
assert.ok(r.ok && r.geaendert === 1 && /Sebastian Ibertsberger ↔ Hannah Kelnreiter/.test(r.text), JSON.stringify(r));
const bastiZ = zeileVon(B, z => z[2] === 'basti@example.org');
assert.strictEqual(B.zelle(bastiZ, 10), 'M0063, M0070');
r = call({ aktion: 'profil', token: basti });
assert.ok(r.weitere.length === 1 && r.weitere[0].vorname === 'Hannah' && r.weitere[0].karte.art === 'semester', JSON.stringify(r.weitere));
assert.deepStrictEqual(r.weitere[0].karte.zeilen.map(z => [z.betrag, z.bezahlt]), [[140, false], [140, false]]);
assert.ok(r.weitere[0].karte.zeilen[0].text === '1. Semester (Sep–Feb)' && r.weitere[0].karte.tarif === 'Semester Kleinfeld');
// Tochter bekommt einen eigenen Zugang → Verknüpfung auch umgekehrt
B.appendRow([true, 'Kelnreiter Hannah', 'mama@example.org', 'Spieler', '', '', '', false, 'Kleinfeld', 'M0070', 'Nur Trainer:innen und Obmann', '']);
r = call({ aktion: 'familieVerknuepfen', token: basti, id1: 'M0063', id2: 'M0070' });
assert.ok(r.ok && r.geaendert === 1 && /Kelnreiter Hannah/.test(r.text), JSON.stringify(r));
const hannah = ctx.appSitzungAnlegen_('mama@example.org', 'test').token;
r = call({ aktion: 'profil', token: hannah });
assert.ok(r.id === 'M0070' && r.weitere.length === 1 && r.weitere[0].vorname === 'Sebastian' && r.weitere[0].karte.sonder, JSON.stringify(r.weitere));
assert.ok(/schon verknüpft/.test(call({ aktion: 'familieVerknuepfen', token: basti, id1: 'M0063', id2: 'M0070' }).text));
r = call({ aktion: 'familieVerknuepfen', token: basti, id1: 'M0070', id2: 'M0063', trennen: true });
assert.ok(r.ok && r.geaendert === 2 && B.zelle(bastiZ, 10) === 'M0063', JSON.stringify(r));
call({ aktion: 'familieVerknuepfen', token: basti, id1: 'M0063', id2: 'M0070' });
// 0.9.2: Tarifregel, Saisonkarten-Spalten, Sonderregelung als Checkbox
const o1 = ctx.SpreadsheetApp.openById('19Y8WkWG_3q2gkTK2r_5xdyY40YGnw3jGu3Sb8MopUdc');
const tw = kader => JSON.parse(JSON.stringify(ctx.appBeitragKarte_(o1, { kader, sem1: true, sem2: false, sonder: false, saisonMixed: false, liga: null })));
let k = tw(['Hobby Mixed', '1LL Mixed']);
assert.deepStrictEqual(k.zeilen.map(z => [z.text, z.betrag, z.feld, z.bezahlt]), [['Ganze Saison', 180, 'saisonMixed', false], ['Ligagebühr Mixed (LL)', 20, '', null]], 'nur Mixed → Saisonkarte Mixed, Spalte zählt (nicht 1. Semester)');
k = tw(['U18', '1LL Mixed']);
assert.ok(k.art === 'semester' && k.tarif === 'Semesterbeitrag Großfeld' && k.zeilen.length === 2, 'Großfeld + Mixed → Großfeld-Semester, 0.9.32: U18 + Mixed ohne Mixedliga-Zusatz: ' + JSON.stringify(k));
// 0.9.32: Mixedliga-Zusatz nur für reine Mixed-Spieler:innen und männliche Spieler
const tg = (kader, geschlecht) => JSON.parse(JSON.stringify(ctx.appBeitragKarte_(o1, { kader, geschlecht, sem1: false, sem2: false, sonder: false, saisonMixed: false, liga: null }))).zeilen.some(z => /Liga/.test(z.text));
assert.ok(!tg(['2LLD', '1LL Mixed'], '') && !tg(['3DLL', '1LL Mixed'], 'w') && !tg(['U20', '2LL Mixed'], 'weiblich'), '2LLD/3DLL/U20 + Mixed: kein Zusatz');
assert.ok(tg(['U18', '1LL Mixed'], 'm') && tg(['Hobby Mixed', '1LL Mixed'], 'w') && tg(['Kleinfeld', '1LL Mixed'], ''), 'männlich bzw. reine Mixed / andere Kader: Zusatz bleibt');
// 0.9.117 (Basti 27.12.): 1./2./3. LL Damen zahlen den Semesterbeitrag, auch mit Mixed: keine Saisonkarte, kein Mixedliga-Zusatz.
// Steht in der Beitragstabelle noch „3DLL“, gilt das für 3LLD genauso.
{
  const F = o1.getSheetByName('Finanzen'), gf = F.z.find((x) => x && x.indexOf('Semesterbeitrag Großfeld') >= 0), vorher = gf[11];
  gf[11] = 'U18, 1LLD, 2LLD, 3DLL'; cache.clear(); ctx.APP_MEMO = {};
  ['1LLD', '2LLD', '3LLD'].forEach((d) => [[d], [d, 'Hobby Mixed', '1LL Mixed']].forEach((kader) => {
    const x = JSON.parse(JSON.stringify(ctx.appBeitragKarte_(o1, { kader, sem1: true, sem2: false, sonder: false, saisonMixed: false, liga: false })));
    assert.deepStrictEqual([x.tarif, x.offen, x.zeilen.map((y) => [y.feld, y.betrag, y.bezahlt])], ['Semesterbeitrag Großfeld', 160, [['sem1', 160, true], ['sem2', 160, false]]], kader.join());
  }));
  gf[11] = vorher; cache.clear(); ctx.APP_MEMO = {};
}
k = JSON.parse(JSON.stringify(ctx.appBeitragKarte_(o1, { kader: ['Hobby Kraiwiesn'], sem1: true, sem2: false, sonder: false })));
assert.ok(k.zeilen[0].feld === 'sem1' && k.zeilen[0].bezahlt === true, 'ohne Saisonkarten-Spalte: Rückfall auf 1. Semester');
k = JSON.parse(JSON.stringify(ctx.appBeitragKarte_(o1, { kader: ['Kleinfeld'], sem1: false, sem2: false, sonder: true })));
assert.ok(k.sonder && k.offen === 0 && k.zeilen.every(z => z.betrag === 0 && z.bezahlt === null));
assert.deepStrictEqual(JSON.parse(JSON.stringify(ctx.appBeitragFuer_(o1, ['U18', '1LL Mixed']).posten.map(p => p.text))), ['Semesterbeitrag Großfeld']);
assert.deepStrictEqual(JSON.parse(JSON.stringify(ctx.appBeitragFuer_(o1, ['U18', '1LL Mixed'], 'männlich').posten.map(p => p.text))), ['Semesterbeitrag Großfeld', 'Ligagebühr Mixed (LL)']);
// Spalten werden über den Kopf-Anfang gefunden; Abhaken über mitgliedBezahlt
const mlKopf = ML.z.findIndex(z => z && z.indexOf('Vorname') >= 0);
ML.z[mlKopf].push('Saisonkarte Senior Hobby – 120 €', 'Saisonkarte Mixed – 180 €', 'Ligagebühr Mixed (LL) – 20 €');
assert.ok(ctx.appMemberBlatt_(o1).sp.liga > 0, 'Liga-Spalte unter Finanzen-Namen „Ligagebühr Mixed (LL)“ gefunden');
r = call({ aktion: 'profil', token: basti });
assert.ok(r.karte.zeilen[0].feld === 'saisonSenior' && r.karte.zeilen[0].bezahlt === null, 'Sonderregelung: kein Status');
const hz = zeileVon(ML, z => z[18] === 'M0070');
r = call({ aktion: 'mitgliedBezahlt', token: basti, zeile: hz, id: 'M0070', feld: 'saisonMixed', wert: true });
assert.ok(r.ok && ML.zelle(hz, 22) === true && /Saisonkarte Mixed/.test(r.text), JSON.stringify(r));
assert.strictEqual(call({ aktion: 'mitgliedBezahlt', token: basti, zeile: hz, id: 'M0070', feld: 'status', wert: true }).fehler, 'EINGABE');
ML.setze(hz, 22, '');
r = call({ aktion: 'mitglieder', token: basti, kader: 'Hobby Kraiwiesn' });
const bk = r.mitglieder.find(x => x.id === 'M0063');
assert.ok(bk && bk.karte && bk.karte.sonder && r.campFreigegeben === false, JSON.stringify(bk && bk.karte));
// Camp 2027: gesperrt, dann freigegeben; nur Turnierkader; nur eigene / verknüpfte Karten
r = call({ aktion: 'profil', token: basti });
assert.ok(r.campFreigegeben === false && r.camp.berechtigt === false && r.weitere[0].camp.berechtigt === true, JSON.stringify([r.camp, r.weitere[0].camp]));
assert.strictEqual(call({ aktion: 'campAnmelden', token: basti, id: 'M0070', wert: true }).fehler, 'GESPERRT');
assert.strictEqual(call({ aktion: 'campFreigabe', token: sepp, wert: true }).fehler, 'ROLLE');
assert.strictEqual(call({ aktion: 'campFreigabe', token: basti, wert: true }).fehler, 'EINGABE', 'ohne Plätze/Anmeldeschluss nicht freigeben');
assert.strictEqual(call({ aktion: 'campHinweis', token: basti }).camp, null, 'gesperrt → kein Hinweis');
assert.ok(call({ aktion: 'campFreigabe', token: basti, wert: true, plaetze: 1, bis: iso(plus(20)), info: '6.–10.7.' }).freigegeben);
r = call({ aktion: 'campHinweis', token: basti });
assert.ok(r.camp && r.camp.plaetze === 1 && r.camp.frei === 1 && r.camp.karten.length === 1 && r.camp.karten[0].vorname === 'Hannah', JSON.stringify(r));
assert.strictEqual(call({ aktion: 'campHinweis', token: sepp }).camp, null, 'Hobby Kraiwiesn ohne Turnierkader → kein Hinweis');
assert.ok(call({ aktion: 'profil', token: basti }).campDaten.plaetze === 1);
assert.strictEqual(call({ aktion: 'campAnmelden', token: basti, id: 'M0063', wert: true }).fehler, 'ROLLE', 'Hobby Kraiwiesn ist kein Turnierkader');
assert.strictEqual(call({ aktion: 'campAnmelden', token: basti, id: 'M0007', wert: true }).fehler, 'ROLLE', 'fremde Karte');
r = call({ aktion: 'campAnmelden', token: basti, id: 'M0070', wert: true });
assert.ok(r.ok && ML.zelle(hz, 16) === true && /Hannah ist fürs Camp angemeldet/.test(r.text), JSON.stringify(r));
assert.strictEqual(call({ aktion: 'campHinweis', token: basti }).camp.frei, 0);
const lisaZ = zeileVon(ML, z => z[2] === 'Lisa' && z[3] === 'Sommer');
assert.ok(/ausgebucht/.test(call({ aktion: 'campAnmelden', token: sommer, id: lisaId, wert: true }).text), 'Plätze voll');
call({ aktion: 'campFreigabe', token: basti, plaetze: 5, bis: iso(plus(-1)) });
assert.ok(/Anmeldeschluss/.test(call({ aktion: 'campAnmelden', token: sommer, id: lisaId, wert: true }).text), 'Anmeldeschluss vorbei');
assert.strictEqual(ML.zelle(lisaZ, 16), false);
ML.setze(hz, 17, true);
assert.strictEqual(call({ aktion: 'campAnmelden', token: basti, id: 'M0070', wert: false }).fehler, 'STATUS', 'nach Anzahlung nicht selbst abmelden');
assert.ok(call({ aktion: 'profil', token: basti }).weitere[0].camp.anzahlung === true);
ML.setze(hz, 17, false); ML.setze(hz, 16, false);
call({ aktion: 'campFreigabe', token: basti, wert: false });

// Mitgliederkarten: neue Geschwister mit gleicher E-Mail werden an bestehende Zugänge angehängt
ML.appendRow(['Aktiv', true, 'Mia', 'Sommer', 2017, '07.07.2017', 'Kleinfeld', '', 'sommer@example.org', '', '', '', '', false, false, false, false, false, '', '']);
r = call({ aktion: 'kartenAnlegen', token: basti, ausfuehren: true });
const miaId = ML.zelle(zeileVon(ML, z => z[2] === 'Mia'), 19);
assert.ok(r.ok && r.verknuepft >= 1 && B.zelle(sz, 10) === lisaId + ', ' + tomId + ', ' + miaId, JSON.stringify([r.text, B.zelle(sz, 10)]));
assert.strictEqual(B.zelle(bastiZ, 10), 'M0063, M0070', 'Familienverknüpfung bleibt');

// ── 0.9.3: News und Vereins-Veranstaltungen ──
assert.strictEqual(call({ aktion: 'newsSpeichern', token: sepp, titel: 'X', datum: iso(plus(3)), von: '17:00' }).fehler, 'ROLLE');
{ // 0.9.110: Veranstaltung als Serie, nur Obmann
  const se = (token) => call({ aktion: 'terminSerie', token, art: 'veranstaltung', daten: { titel: 'Seriencafe', von: '17:00', alle: true }, tage: [iso(plus(20)), iso(plus(27))] });
  const n = se(sepp); assert.ok(n.eintraege.every((e) => !e.ok), JSON.stringify(n));
  const g = se(basti); assert.ok(g.ok && g.eintraege.every((e) => e.ok), JSON.stringify(g));
  const da = call({ aktion: 'news', token: basti, ansicht: 'obmann' }).news.filter((x) => x.titel === 'Seriencafe'); assert.strictEqual(da.length, 2, JSON.stringify(da));
  da.forEach((x) => assert.ok(call({ aktion: 'newsLoeschen', token: basti, id: x.id }).ok));
}
assert.strictEqual(call({ aktion: 'newsSpeichern', token: basti, titel: 'Ohne Zeit', datum: iso(plus(3)) }).fehler, 'EINGABE');
r = call({ aktion: 'newsSpeichern', token: basti, art: 'veranstaltung', titel: 'Weihnachtsfeier Verein / für alle', datum: iso(plus(3)), von: '17:00', bis: '20:00',
  ort: 'Volksschule Eugendorf', adresse: 'Dorf 5, 5301 Eugendorf', text: 'Weihnachtsfeier des Vereins', alle: true });
assert.ok(r.ok && r.id && obmann['App-News'], JSON.stringify(r));
const feierId = 'V|' + r.id;
const NW = obmann['App-News'];
assert.strictEqual(NW.zelle(2, 3), 'Titel', 'Kopf in Zeile 2');
assert.strictEqual(NW.zelle(3, 10), 'alle');
let tv = call({ aktion: 'termine', token: sepp, spieler: true }).termine.find(t => t.id === feierId);
assert.ok(tv && tv.typ === 'verein' && tv.kannZusagen && tv.beginn === '17:00' && tv.adresse === 'Dorf 5, 5301 Eugendorf', JSON.stringify(tv));
assert.ok(call({ aktion: 'termine', token: toni }).termine.some(t => t.id === feierId), 'Trainer:in ohne Kader sieht Veranstaltung für alle');
r = call({ aktion: 'zusage', token: sepp, id: feierId, antwort: 'zu' });
assert.ok(r.ok, JSON.stringify(r));
assert.strictEqual(call({ aktion: 'termine', token: sepp, spieler: true }).termine.find(t => t.id === feierId).meineAntwort, 'zu');
assert.deepStrictEqual(call({ aktion: 'termine', token: basti, alle: true }).termine.find(t => t.id === feierId).zusagen.zu, ['Huber Sepp']);
assert.ok(/Weihnachtsfeier/.test(ctx.appIcsText_ ? '' + call({ aktion: 'termine', token: toni, tage: 30 }).termine.map(t => t.training).join() : ''));
// Nur für einen Kader: Hobby-Spieler sieht sie nicht, Obmann schon
r = call({ aktion: 'newsSpeichern', token: basti, titel: 'U18-Elternabend', datum: iso(plus(4)), von: '19:00', alle: false, kader: ['U18', 'Gibtsnicht'] });
assert.ok(r.ok && NW.zelle(4, 10) === 'U18', NW.zelle(4, 10));
const u18Id = 'V|' + r.id;
assert.ok(!call({ aktion: 'termine', token: sepp, spieler: true }).termine.some(t => t.id === u18Id));
assert.ok(call({ aktion: 'termine', token: basti, alle: true }).termine.some(t => t.id === u18Id));
assert.strictEqual(call({ aktion: 'zusage', token: sepp, id: u18Id, antwort: 'zu' }).fehler, 'ROLLE');
// Info + Hallensperre + Ferien als News
r = call({ aktion: 'newsSpeichern', token: basti, art: 'info', titel: 'Neue Dressen sind da', text: 'Abholung beim Training', anzeigenBis: iso(plus(5)) });
assert.ok(r.ok);
const infoId = r.id;
obmann['Sperren'].appendRow([de(plus(2)), 'VSE', '17:00', '19:00', 'Sperre VSE 17:00–19:00: Gemeinderat', 'Mail', '']);
obmann['Sperren'].appendRow([de(plus(2)), 'VSE', '19:00', '21:00', 'zweite Zeile gleicher Tag', 'Mail', '']);
obmann['Ferien'].appendRow(['Weihnachtsferien', de(plus(6)), de(plus(20))]);
assert.ok(call({ aktion: 'neuLesen', token: basti }).ok);   // 0.9.62: direkt im Sheet geändert
r = call({ aktion: 'news', token: sepp, ansicht: 'spieler' });
assert.ok(r.ok && !r.darfBearbeiten, JSON.stringify(r));
const arten = r.news.map(n => n.art);
assert.deepStrictEqual(arten.filter(a => a === 'sperre').length, 1, 'Sperren je Tag/Halle zusammengefasst');
assert.ok(arten.includes('veranstaltung') && arten.includes('info') && arten.includes('ferien'), JSON.stringify(arten));
const sp = r.news.find(n => n.art === 'sperre');
assert.ok(sp.titel === 'Halle gesperrt: VS Eugendorf' && sp.text === 'Gemeinderat', JSON.stringify(sp));
assert.ok(!r.news.some(n => n.titel === 'U18-Elternabend'), 'Kader-News nur für diesen Kader');
assert.ok(r.news[0].datum <= r.news[r.news.length - 1].datum, 'nach Datum sortiert');
r = call({ aktion: 'news', token: basti, ansicht: 'obmann' });
assert.ok(r.darfBearbeiten && r.news.some(n => n.titel === 'U18-Elternabend') && r.kaderListe.includes('U18'));
// Ändern und Löschen
r = call({ aktion: 'newsSpeichern', token: basti, id: infoId, art: 'info', titel: 'Neue Dressen sind da!', anzeigenBis: iso(plus(-1)) });
assert.ok(r.ok && r.id === infoId);
assert.ok(!call({ aktion: 'news', token: sepp, ansicht: 'spieler' }).news.some(n => n.id === infoId), 'abgelaufene Info verschwindet');
assert.ok(call({ aktion: 'newsLoeschen', token: basti, id: u18Id.slice(2) }).ok);
assert.ok(!call({ aktion: 'termine', token: basti, alle: true }).termine.some(t => t.id === u18Id));
assert.strictEqual(call({ aktion: 'newsLoeschen', token: sepp, id: infoId }).fehler, 'ROLLE');
console.log('0.9.3 News/Veranstaltungen: alle Prüfungen bestanden');

// ── 0.9.78: Teamevents – jede Trainer:in legt sie für mehrere Kader an ──
{
  const termine = (token, x) => call(Object.assign({ aktion: 'termine', token }, x)), te = { aktion: 'teameventSpeichern', token: toni, beschreibung: '  Weihnachts-  feier ', datum: iso(plus(5)), beginn: '18:00', kader: [] };
  const mit = (x) => call(Object.assign({}, te, x));
  const kaderAlle = termine(basti, { alle: true }).kaderListe, seppK = termine(sepp, { spieler: true }).auswahl.spielt[0], k2 = kaderAlle.filter(k => k !== 'U18' && termine(sepp, { spieler: true }).auswahl.spielt.indexOf(k) < 0)[0];
  te.kader = ['U18', k2, 'Gibtsnicht', 'U18', 'constructor'];
  assert.strictEqual(mit({ token: sepp }).fehler, 'ROLLE', 'reine Spieler:innen nicht');
  assert.ok(!termine(sepp, { spieler: true }).teamevent && termine(toni).teamevent.bis >= iso(plus(42)) && termine(basti, { alle: true }).teamevent);
  for (const x of [{ beschreibung: ' ' }, { datum: '' }, { datum: iso(plus(-1)) }, { datum: iso(plus(500)) }, { beginn: '' }, { ende: '17:00' }, { ende: 'abc' }, { kader: [] }, { kader: ['Gibtsnicht'] }, { id: 'V|Nxxx' }])
    assert.strictEqual(mit(x).fehler, 'EINGABE', JSON.stringify(x));
  let q = mit({}); assert.ok(q.ok && /^V\|N/.test(q.id), JSON.stringify(q));
  const tid = q.id, zeile = () => NW.z.find(z => 'V|' + z[0] === tid);
  assert.deepStrictEqual(zeile().slice(1, 12).join('|'), ['Teamevent', 'Weihnachts- feier', de(plus(5)), '18:00', '', '', '', '', 'U18, ' + k2, '', 'Trainer Toni'].join('|'));
  let t = termine(toni).termine.find(x => x.id === tid);
  assert.ok(t && t.training === 'Teamevent: Weihnachts- feier' && t.teamevent === 'Weihnachts- feier' && t.kannTeamevent && t.ort === '' && t.ende === '18:00', JSON.stringify(t));
  assert.ok(termine(basti, { alle: true }).termine.find(x => x.id === tid).kannTeamevent, 'Obmann darf ändern');
  // Mitglied: nur mit passendem Kader, ohne Bearbeiten
  assert.ok(!termine(sepp, { spieler: true }).termine.some(x => x.id === tid) && !call({ aktion: 'events', token: sepp }).events.some(x => x.termin === tid), 'fremder Kader sieht es nirgends');
  assert.ok(call({ aktion: 'events', token: toni }).events.some(x => x.termin === tid));
  q = mit({ id: tid, kader: ['U18', seppK], ende: '22:30', ort: 'Gasthof Neuwirt', datum: iso(plus(6)) }); assert.ok(q.ok && q.id === tid, JSON.stringify(q));
  t = termine(sepp, { spieler: true }).termine.find(x => x.id === tid);
  assert.ok(t && t.kannZusagen && !t.kannTeamevent && t.ort === 'Gasthof Neuwirt' && t.ende === '22:30' && t.datum === iso(plus(6)), JSON.stringify(t));
  assert.ok(call({ aktion: 'zusage', token: sepp, id: tid, antwort: 'zu' }).ok);
  assert.deepStrictEqual(termine(toni).termine.find(x => x.id === tid).zusagen.zu, ['Huber Sepp']);
  // 0.9.81: Traineransicht – Knöpfe nur, wenn man selbst in einem der Kader spielt; Grund und Köpfe wie bei Trainings
  t = termine(toni).termine.find(x => x.id === tid);
  assert.ok(!t.kannZusagen && t.zusagen.koepfe.length === 1, JSON.stringify(t));
  { const z = B.z.find(x => x && x[1] === 'Trainer Toni'), alt = z.slice(); z[3] = 'Trainer, Spieler'; z[5] = 'U18, ' + seppK; z[8] = 'U18'; assert.ok(call({ aktion: 'neuLesen', token: basti }).ok);
    const tt = () => termine(toni).termine, tr = tt().filter(x => !x.typ || x.typ === 'training');
    assert.ok(tt().find(x => x.id === tid).kannZusagen && !termine(basti, { alle: true }).termine.find(x => x.id === tid).kannZusagen);
    const spielt = (x) => String(x.kader).split(', ').concat(x.training).includes('U18');
    assert.ok(tr.some(spielt) && tr.some(x => !spielt(x)), 'eigene und fremde Gruppe: ' + tr.map(x => x.kader).join(' | '));
    tr.forEach(x => assert.strictEqual(!!x.kannZusagen, spielt(x) && x.status === 'geplant', JSON.stringify(x)));
    assert.strictEqual(call({ aktion: 'zusage', token: toni, id: tid, antwort: 'ab', grund: 'krank' }).text, 'Abgesagt (Krank).');
    t = tt().find(x => x.id === tid);
    assert.ok(t.meineAntwort === 'ab' && t.meinGrund === 'krank' && t.zusagen.abText[0] === 'Trainer Toni (Krank)', JSON.stringify(t));
    assert.ok(!termine(sepp, { spieler: true }).termine.find(x => x.id === tid).zusagen.abText, 'Grund nicht für Mitglieder');
    alt.forEach((v, i) => { z[i] = v; }); assert.ok(call({ aktion: 'neuLesen', token: basti }).ok); }
  // Obmann ändert: angelegt bleibt von Toni; über „News“ geht es nicht; fremde Trainer:in darf nicht
  assert.ok(mit({ id: tid, token: basti, kader: [seppK] }).ok && zeile()[11] === 'Trainer Toni');
  assert.strictEqual(call({ aktion: 'newsSpeichern', token: basti, id: tid.slice(2), titel: 'X', datum: iso(plus(3)), von: '17:00' }).fehler, 'EINGABE');
  q = mit({ token: basti }); const bid = q.id;
  assert.ok(q.ok && mit({ id: bid }).fehler === 'ROLLE' && call({ aktion: 'teameventLoeschen', token: toni, id: bid }).fehler === 'ROLLE', 'fremdes Teamevent');
  assert.strictEqual(call({ aktion: 'teameventLoeschen', token: toni, id: 'V|' + infoId }).fehler, 'EINGABE', 'nur Teamevents');
  assert.ok(call({ aktion: 'teameventLoeschen', token: toni, id: tid }).ok && call({ aktion: 'teameventLoeschen', token: basti, id: bid }).ok && !zeile());
  assert.ok(!termine(toni).termine.some(x => x.id === tid));
  // 0.9.79: Einladung als Push – Mitglieder, Eltern mit mehreren Kindern, Haupttrainer:innen; nicht an Schnupperer, Gesperrte und die anlegende Person
  B.appendRow([true, 'Einlade Eva', 'eva@example.org', 'Spieler', '', '', '', false, 'U18', '', '', '']);
  B.appendRow([true, 'Einlade Gast', 'gastx@example.org', 'Gast', '', '', '', false, 'U18', '', '', '']);
  B.appendRow([false, 'Einlade Weg', 'wegx@example.org', 'Spieler', '', '', '', false, 'U18', '', '', '']);
  ML.appendRow(['Aktiv', true, 'Ida', 'Doppel', 2012, '07.07.2012', 'U18', '', 'doppel@example.org', '', '', '', '', false, false, false, false, false, 'M0901', '']);
  ML.appendRow(['Aktiv', true, 'Ole', 'Doppel', 2017, '07.07.2017', 'Kleinfeld', '', 'doppel@example.org', '', '', '', '', false, false, false, false, false, 'M0902', '']);
  B.appendRow([true, 'Doppel Ole', 'doppel@example.org', 'Spieler', '', '', '', false, 'Kleinfeld', 'M0902, M0901', '', '']);
  const haupt = [...new Set(obmann.Termine.z.slice(2).filter(z => String(z[6]).split(', ').includes('U18')).map(z => z[9]))];
  assert.ok(call({ aktion: 'neuLesen', token: basti }).ok);
  pushes.length = 0;
  assert.ok(!mit({ kader: ['U18'], beginn: '' }).ok && pushes.length === 0, 'Fehler → keine Einladung');
  q = mit({ kader: ['U18'], ort: 'Gasthof Neuwirt', beschreibung: 'Weihnachtsfeier' });
  const an = () => pushes.flatMap(p => p.an);
  assert.ok(q.ok && ['eva@example.org', 'doppel@example.org'].every(e => pushes[0].an.includes(e)), JSON.stringify(pushes));
  assert.ok(!an().includes('gastx@example.org') && !an().includes('wegx@example.org') && !an().includes('sepp@example.org') && new Set(an()).size === an().length, JSON.stringify(pushes));
  const toniMail = B.z.find(z => z && z[1] === 'Trainer Toni')[2]; assert.ok(!an().includes(toniMail), 'nicht an sich selbst');
  assert.strictEqual(pushes[0].titel, 'Einladung zum Teamevent: Weihnachtsfeier');
  assert.ok(new RegExp('^(So|Mo|Di|Mi|Do|Fr|Sa), ' + de(plus(5)).slice(0, 6) + ' ab 18:00 · Gasthof Neuwirt · von Trainer Toni\\. Bitte in der App').test(pushes[0].text), pushes[0].text);
  // Ändern: ohne neuen Kader still; neuer Kader → nur wer noch nicht eingeladen war
  pushes.length = 0; assert.ok(mit({ id: q.id, kader: ['U18'], beginn: '19:00' }).ok && pushes.length === 0, 'Zeit geändert: keine neue Einladung');
  assert.ok(mit({ id: q.id, kader: ['U18', 'Kleinfeld', seppK] }).ok && an().includes('sepp@example.org') && !an().includes('eva@example.org') && !an().includes('doppel@example.org'), JSON.stringify(pushes));
  // Haupttrainer:in des Kaders wird eingeladen, wenn jemand anderes anlegt
  pushes.length = 0; const bq = mit({ token: basti, kader: ['U18'] }), mails = haupt.map(n => (B.z.find(z => z && z[0] === true && z[1] === n) || [])[2]).filter(e => e && e !== 'basti@example.org');
  assert.ok(bq.ok && mails.length && mails.every(e => an().includes(e)), JSON.stringify([haupt, pushes]));
  const alt = ctx.pushAnPersonen_; ctx.pushAnPersonen_ = () => { throw new Error('FCM aus'); };
  const fq = mit({ kader: ['U18'] }); assert.ok(fq.ok, 'Push-Fehler stört das Anlegen nicht'); ctx.pushAnPersonen_ = alt;
  for (const id of [q.id, bq.id, fq.id]) assert.ok(call({ aktion: 'teameventLoeschen', token: basti, id }).ok);
  console.log('0.9.78/0.9.79 Teamevents: alle Prüfungen bestanden');
}

// ── 0.9.37: Aufwärmen füllt die Zwischenspeicher der zuletzt aktiven Personen ──
cache.clear();
let aw = ctx.AppAufwaermen();
assert.ok(aw.grunddaten && !aw.fehler, JSON.stringify(aw));
assert.ok(aw.personen >= 4 && aw.termine >= 4 && aw.profile >= 1, 'Termine + Profile aufgewärmt ' + JSON.stringify(aw));
const tmKeys = [...cache.keys()].filter(k => k.startsWith('tm:')).length, pfKeys = [...cache.keys()].filter(k => k.startsWith('pf:')).length;
assert.ok(tmKeys >= 4 && pfKeys >= 1, 'Cache-Einträge vorhanden tm=' + tmKeys + ' pf=' + pfKeys);
// gleiche Schlüssel wie die echte Anfrage der App → Treffer, nichts kommt dazu
call({ aktion: 'termine', token: basti, alle: true, tage: 70, saison: false, ansicht: 'obmann' });
assert.strictEqual([...cache.keys()].filter(k => k.startsWith('tm:')).length, tmKeys, 'App-Anfrage trifft den aufgewärmten Eintrag');
const vorherAw = cache.size; aw = ctx.AppAufwaermen();
assert.strictEqual(cache.size, vorherAw, 'zweiter Lauf: alles schon warm');
console.log('0.9.37 Aufwärmen: alle Prüfungen bestanden ' + JSON.stringify(aw));

// ── 0.9.44: Memberlist → App-Benutzer automatisch (stündlich aus AppViertelstunde) ──
{
  const zVon = mail => zeileVon(B, z => String(z[2]).toLowerCase() === mail);
  // Adressen sind gemerkt (schon „Mitgliederkarten anlegen“ oben gleicht mit ab)
  let ab = ctx.AppMitgliederAbgleich();
  assert.ok(ab.karten && ab.mail.ok && !ab.mail.neu.length && props.ML_MAILS, JSON.stringify(ab));
  // 1. neues Mitglied direkt im Sheet → ID + Zugang ohne Knopfdruck
  ML.appendRow(['Aktiv', true, 'Neo', 'Neumann', 2012, '', 'U18', '', 'neo@example.org', '', '', '', '', false, false, false, false, false, '', '']);
  ML.appendRow(['Aktiv', true, 'Karl', 'Kein', 2012, '', 'Kein aktiver Kader', '', 'kein@example.org', '', '', '', '', false, false, false, false, false, '', '']);
  ab = ctx.AppMitgliederAbgleich();
  const neoId = ML.zelle(zeileVon(ML, z => z[2] === 'Neo'), 19), nz = zVon('neo@example.org');
  assert.ok(/^M\d{4}$/.test(neoId) && nz > 0 && B.zelle(nz, 10) === neoId && B.zelle(nz, 9) === 'U18' && B.zelle(nz, 4) === 'Spieler', JSON.stringify([ab, B.z[nz - 1]]));
  assert.strictEqual(B.zelle(zVon('kein@example.org'), 9), '', '„Kein aktiver Kader“ landet nicht in „Spielt in“');
  // 2. Kader im Sheet geändert → „Spielt in“ zieht nach (0.9.42-Logik, jetzt stündlich)
  ML.setze(zeileVon(ML, z => z[2] === 'Neo'), 7, 'U18, 1LL Mixed');
  ctx.AppMitgliederAbgleich();
  assert.strictEqual(B.zelle(nz, 9), 'U18, 1LL Mixed');
  // 3. E-Mail im Sheet geändert → Zugang wechselt auf die neue Adresse
  ML.setze(zeileVon(ML, z => z[2] === 'Neo'), 9, 'neo.neu@example.org');
  ab = ctx.AppMitgliederAbgleich();
  assert.ok(ab.mail.neu.length === 1 && B.zelle(nz, 3) === 'neo.neu@example.org', JSON.stringify(ab.mail));
  assert.ok(!zVon('neo@example.org'), 'kein zweiter Zugang mit alter Adresse');
  // neue Adresse gehört schon jemand anderem → nichts überschreiben, nur melden
  ML.setze(zeileVon(ML, z => z[2] === 'Neo'), 9, 'sepp@example.org');
  ab = ctx.AppMitgliederAbgleich();
  assert.ok(ab.mail.konflikt.length === 1 && B.zelle(nz, 3) === 'neo.neu@example.org', JSON.stringify(ab.mail));
  // AppViertelstunde: höchstens einmal pro Stunde
  delete props.ML_ABGLEICH_AM;
  assert.ok(ctx.AppViertelstunde().abgleich, 'erster Viertelstunden-Lauf gleicht ab');
  assert.ok(!ctx.AppViertelstunde().abgleich, 'zweiter Lauf in derselben Stunde nicht');
  // 4. Obmann übernimmt Anmeldung mit E-Mail → Zugang sofort da
  r = call({ aktion: 'anmeldungAnlegen', token: basti, vorname: 'Ola', nachname: 'Obmannweg', kader: ['U18'], email: 'ola@example.org' });
  const oz = zVon('ola@example.org');
  assert.ok(r.ok && oz > 0 && B.zelle(oz, 10) === r.id && B.zelle(oz, 9) === 'U18', JSON.stringify([r, B.z[oz - 1]]));
  console.log('0.9.44 Memberlist → App-Benutzer: alle Prüfungen bestanden');
}

// ── 0.9.148: dieselbe Person steht je Termin nur einmal da (E-Mail gewechselt, Basti 2.1.) ──
{
  const id = 'X-DOPPELT', d = plus(5), t = n => new Date(Date.now() + n * 1000), zl = mail => zeileVon(Zs, z => z[0] === id && z[4] === mail);
  const zs = () => { ctx.APP_MEMO = {}; cache.clear(); return ctx.appZusagenLesen_(ctx.appDatei_())[id] || []; };
  const zeile = (name, mail, antwort, sek) => Zs.appendRow([id, d, 'U18', name, mail, antwort, '', t(sek), '', false]);
  zeile('Neumann Neo', 'neo@example.org', 'zu', -60); zeile('Neumann Neo', 'neo.neu@example.org', 'ab', 0);
  let l = zs();
  assert.ok(l.length === 1 && l[0].antwort === 'ab' && l[0].email === 'neo.neu@example.org', 'nur die neuere Antwort: ' + JSON.stringify(l));
  Zs.setze(zl('neo.neu@example.org'), 6, '');
  assert.strictEqual(zs().length, 0, 'zurückgenommen: die ältere Antwort taucht nicht wieder auf');
  Zs.setze(zl('neo.neu@example.org'), 6, 'ab');
  // die Person findet ihre eigene alte Zeile wieder, fremde Zugänge und Schnupperer nicht
  const neoId = ML.zelle(zeileVon(ML, z => z[2] === 'Neo'), 19), ich = { email: 'neo.neu@example.org', name: 'Neumann Neo', mitgliedsId: neoId };
  assert.strictEqual(ctx.appMeineZeile_('neo@example.org', 'Neumann Neo', ich), true);
  assert.strictEqual(ctx.appMeineZeile_('neo@example.org', 'Neumann Neo', { ...ich, mitgliedsId: '' }), false);
  assert.strictEqual(ctx.appMeineZeile_('neo@example.org', 'Neumann Neo', { ...ich, email: 'q1@' + ctx.APP_GAST_DOMAIN }), false);
  // Abgleich: alte Adresse ohne Zugang → heutiger Zugang
  ctx.AppMitgliederAbgleich();
  assert.ok(!zl('neo@example.org') && Zs.z.filter(z => z && z[0] === id && z[4] === 'neo.neu@example.org').length === 2);
  assert.strictEqual(zs().length, 1);
  // zwei verschiedene Mitglieder mit gleichem Namen bleiben zwei
  ML.appendRow(['Aktiv', true, 'Neo', 'Neumann', 2014, '', 'U18', '', 'anderer.neo@example.org', '', '', '', '', false, false, false, false, false, '', '']);
  zeile('Neumann Neo', 'anderer.neo@example.org', 'zu', 5);
  assert.strictEqual(zs().length, 2, 'Namensgleiche bleiben getrennt');
  console.log('0.9.148 Zu-/Absagen je Person einmal: alle Prüfungen bestanden');
}

console.log('Backend 0.8.x (Einladung, Probe, Profil, Anmeldung, JK-Sperren, Unterschrift, PRAE-Freigabe, Kassier, Mitgliederkarten): alle Prüfungen bestanden');
