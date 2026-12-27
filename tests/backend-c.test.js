// Aufruf: node tests/backend-c.test.js backend/App.gs backend/Verein.gs
// Phase C: Sondertage, Absagen, PRAE übermitteln, Belege – mit nachgebauter Trainerdatei
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), assert = require('assert');
const src = process.argv.slice(2).map(f => fs.readFileSync(f, 'utf8')).join('\n');

function blatt(zeilen, extra = {}) {
  const b = { z: zeilen, notizen: {}, formeln: {},
    getLastRow() { let n = this.z.length; while (n > 0 && (this.z[n - 1] || []).every(v => v === '' || v == null)) n--; return n; },
    getLastColumn() { return Math.max(1, ...this.z.map(r => (r || []).length)); },
    getMaxColumns() { return extra.maxSpalten || Math.max(26, this.getLastColumn()); },
    getMaxRows() { return 1000; },
    getDataRange() { return this.getRange(1, 1, this.getLastRow(), this.getLastColumn()); },
    zelle(r, c) { return ((this.z[r - 1] || [])[c - 1]) ?? ''; },
    setze(r, c, v) { while (this.z.length < r) this.z.push([]); this.z[r - 1] = this.z[r - 1] || []; this.z[r - 1][c - 1] = v; },
    getRange(r, c, nr = 1, nc = 1) {
      if (typeof r === 'string') { const m = r.match(/^([A-Z]+)(\d+)/); c = m[1].split('').reduce((s, ch) => s * 26 + ch.charCodeAt(0) - 64, 0); r = Number(m[2]); nr = 1; nc = 1; }
      const self = this; const rg = {
        getValues() { const o = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) row.push(self.zelle(r + i, c + j)); o.push(row); } return o; },
        getDisplayValues() { return this.getValues().map(x => x.map(v => v === true ? 'TRUE' : v === false ? 'FALSE' : v instanceof Date ? v.toLocaleDateString('de-AT') : typeof v === 'number' && v < 1 && v > 0 ? zeit(v) : String(v))); },
        getValue() { return self.zelle(r, c); },
        setValue(v) { self.setze(r, c, v); return rg; },
        setValues(w) { w.forEach((row, i) => row.forEach((v, j) => self.setze(r + i, c + j, v))); return rg; },
        clearContent() { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) self.setze(r + i, c + j, ''); return rg; },
        getFormulas() { const o = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) row.push(self.formeln[(r + i) + ',' + (c + j)] || ''); o.push(row); } return o; },
        getNotes() { const o = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) row.push(self.notizen[(r + i) + ',' + (c + j)] || ''); o.push(row); } return o; },
        insertCheckboxes() { return rg; }, setBackground() { return rg; }, setFontColor() { return rg; }, setFontWeight() { return rg; },
        setFontFamily() { return rg; }, setFontSize() { return rg; }, setHorizontalAlignment() { return rg; }, setNumberFormat() { return rg; },
      }; return rg;
    },
    appendRow(row) { this.z.length = this.getLastRow(); this.z.push(row.slice()); },
    setFrozenRows() {}, setColumnWidth() {},
  };
  return b;
}
const zeit = v => { const m = Math.round(v * 1440); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
const tag = (j, m, t) => new Date(j, m - 1, t);
const heute = new Date(); heute.setHours(0, 0, 0, 0);
const plus = n => new Date(heute.getTime() + n * 86400000);
const sj = heute.getMonth() >= 8 ? heute.getFullYear() : heute.getFullYear() - 1;
const start = tag(sj, 9, 1);
const kal = (r0, n = 366) => { const z = []; for (let i = 0; i < n; i++) z[r0 - 1 + i] = [new Date(start.getTime() + i * 86400000)]; return z; };

// Personal Calender: A1 Saisonjahr, A3… Datum
const pcZ = kal(3); pcZ[0] = [sj]; pcZ[1] = ['Datum', 'Zusatztrainings', 'Turniertage', 'Urlaub/Ausfälle/etc.', 'Feiertage'];
const pc = blatt(pcZ);
const grZ = kal(15); grZ[13] = ['Datum', 'Beginn', 'Ende'];
const kleinfeld = blatt(grZ);
const grZ2 = kal(15); grZ2[13] = ['Datum', 'Beginn', 'Ende'];
const u18 = blatt(grZ2);
// Gesamtübersicht: Gruppenspalten + Monatsansicht (Zeile 22 Hilfsspalte, 23 Kopf, ab 24 Tage)
const gue = blatt([['2026/27', '', 'USC', 'Kleinfeld', '', 'U18', ''], ['', 'Monat', 'Gesamtstunden', 'Trainings', 'Stunden', 'Trainings', 'Stunden']], { maxSpalten: 45 });
gue.notizen['1,44'] = 'Hilfsspalte Monatsansicht (nicht löschen)';
gue.setze(22, 44, 12);   // aktuell angezeigter Monat
const vm1 = 11;          // zu übermittelnder Monat: November der Saison
gue.setze(23, 1, 'Datum'); ['Kleinfeld', 'U18', 'Turnier', 'Rechnungen', 'Stunden', 'Betrag'].forEach((k, i) => gue.setze(23, 2 + i, k));
gue.setze(24, 1, tag(sj, vm1, 2)); gue.setze(24, 2, '2:00'); gue.setze(24, 6, '2:00'); gue.setze(24, 7, 20);
gue.setze(25, 1, tag(sj, vm1, 9)); gue.setze(25, 3, '1:30'); gue.setze(25, 4, 'Turnier'); gue.setze(25, 6, '1:30'); gue.setze(25, 7, 65);
gue.setze(26, 1, 'Keine weiteren Einträge');
const stamm = blatt([['Stammdaten für die PRAE', 'Wert'], ['Familien- und Vorname', 'Ibertsberger Sebastian'], ['Sozialversicherungsnummer', ''], ['Geburtsdatum', ''],
  ['Wohnanschrift', ''], ['IBAN', 'AT00 TEST'], ['BIC', ''], ['Name des Vereins / Verbands', ''], ['E-Mail', ''], ['Obmann-E-Mails (mit Komma getrennt)', 'obmann@example.org, vize@example.org'], ['Obmann-Datei-ID', '']]);
const rech = blatt([['Datum', 'Betrag', 'Beschreibung', 'Datei', 'Hochgeladen am', 'Erkannter Text (Auszug)'], [tag(sj, vm1, 5), 150, 'Bälle', '', new Date(), '']]);
rech.formeln['2,4'] = '=HYPERLINK("https://drive.google.com/file/d/AAAAAAAAAAAAAAAAAAAAAAAAAAAAA/view";"b.pdf")';
const ueb = blatt([['Jahr', 'Monat', 'Status', 'Übermittelt am', 'Summe', 'Daten', 'Begründung', 'Bearbeitet von', 'Bearbeitet am', 'Überwiesen am'],
  [sj, 9, 'freigegeben', new Date(), 92.5, '{}', '', '', '', '']]);
const trainer = { 'Personal Calender': pc, 'Kleinfeld': kleinfeld, 'U18': u18, 'Gesamtübersicht': gue, 'Stammdaten': stamm, 'Rechnungen': rech, 'Übermittlungen': ueb };

const T = ['Titel'], K = ['Kopf'];
const obmann = {
  'App-Benutzer': blatt([T, K,
    [true, 'Ibertsberger Sebastian', 'basti@example.org', 'Obmann, Trainer', 'DATEI-S', '', ''],
    [true, 'Trainer Tom', 'tom@example.org', 'Trainer', '', '', '']]),
  'App-Sitzungen': blatt([T, K]),
  'Termine': blatt([T, K,
    ['t1', plus(1), 'Mo', '18:00', '20:00', 'Kleinfeld', 'Kleinfeld', 'VS Eugendorf', 'VSE', 'Ibertsberger Sebastian', '', 'geplant', '', '', 'Regel', '', ''],
    ['t2', plus(2), 'Di', '17:00', '19:00', 'U18', 'U18', 'MS Eugendorf', 'MSE', 'Zöschg Jakob', 'Ibertsberger Sebastian', 'geplant', '', '', 'Regel', '', ''],
    ['t5', plus(10), 'Do', '18:00', '20:00', 'Kleinfeld', 'Kleinfeld', 'VS Eugendorf', 'VSE', 'Ibertsberger Sebastian', '', 'entfällt', 'Feiertag: Christtag', '', 'Regel', '', ''],
    ['t3', plus(-2), 'Mo', '18:00', '20:00', 'Kleinfeld', 'Kleinfeld', 'VS Eugendorf', 'VSE', 'Ibertsberger Sebastian', '', 'geplant', '', '', 'Regel', '', '']]),
  'Trainings': blatt([[], [], ['Tag', 'Training', 'Haupttrainer:in']]),
  'Sperren': blatt([T, K]), 'Ferien': blatt([T, K]),
};
const mails = [], viewer = [], dateienDrive = [];
const ordner = (name) => ({ name, getFoldersByName: n => ({ hasNext: () => false }), createFolder: n => ordner(name + '/' + n),
  createFile: blob => { const f = { pfad: name + '/' + blob.name, blob, getUrl: () => 'https://drive.google.com/file/d/NEUNEUNEUNEUNEUNEUNEUNEUNEU/view' }; dateienDrive.push(f); return f; } });
const cache = new Map();
const ctx = {
  console, JSON, Date, Math, String, Number, parseInt, isNaN, Object, Array,
  CacheService: { getScriptCache: () => ({ get: k => cache.get(k) ?? null, put: (k, v) => cache.set(k, v), remove: k => cache.delete(k), removeAll: ks => ks.forEach(k => cache.delete(k)) }) },
  SpreadsheetApp: { flush() {}, openById: id => { const d = id === 'DATEI-S' ? trainer : obmann; return { getId: () => id, getSheetByName: n => d[n] || null, insertSheet: n => (d[n] = blatt([])) }; } },
  DriveApp: { getFoldersByName: () => ({ hasNext: () => false }), createFolder: n => ordner(n), getFileById: id => ({ addViewer: e => viewer.push(id + ':' + e) }) },
  Utilities: { DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 },
    computeDigest: (a, t) => [...crypto.createHash('sha256').update(t, 'utf8').digest()].map(b => b > 127 ? b - 256 : b),
    getUuid: () => crypto.randomUUID(),
    base64Decode: s => [...Buffer.from(s, 'base64')],
    newBlob: (bytes, mime, name) => ({ bytes, mime, name }),
    formatDate: (d, tz, f) => f === 'dd.MM.yyyy' ? d.toLocaleDateString('de-AT', { day: '2-digit', month: '2-digit', year: 'numeric' })
      : new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d) },
  MailApp: { sendEmail: m => mails.push(m) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {} }) },   // 0.9.65: Bankdaten-Zwischenablage
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ t, setMimeType() { return this; } }) },
};
vm.createContext(ctx); vm.runInContext(src, ctx);
const call = a => JSON.parse(JSON.stringify(ctx.appVerarbeiten_(a)));
const sitzung = (email) => { const t = 'tok-' + email; obmann['App-Sitzungen'].appendRow([ctx.appHash_(t), email, new Date(), plus(10), new Date(), '']); return t; };
const basti = sitzung('basti@example.org'), tom = sitzung('tom@example.org');
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const pcZeile = d => 3 + Math.round((d - start) / 86400000), grZeile = d => 15 + Math.round((d - start) / 86400000);

// ── Eingaben lesen ──
let r = call({ aktion: 'eingaben', token: basti });
assert.ok(r.ok, JSON.stringify(r));
assert.deepStrictEqual(r.gruppen, ['Kleinfeld', 'U18']);
assert.deepStrictEqual(r.gesperrt, [sj + '-9']);
assert.strictEqual(r.belege[0].betrag, 150); assert.ok(r.belege[0].url.includes('drive.google.com'));
assert.strictEqual(call({ aktion: 'eingaben', token: tom }).fehler, 'KEINE_DATEI');

// ── Sondertage ──
const d1 = plus(3);
r = call({ aktion: 'sondertag', token: basti, art: 'zusatz', datum: iso(d1), gruppe: 'Kleinfeld', beginn: '18:00', ende: '19:30', text: 'Extra' });
assert.ok(r.ok, JSON.stringify(r));
assert.strictEqual(kleinfeld.zelle(grZeile(d1), 2), 18 / 24); assert.strictEqual(kleinfeld.zelle(grZeile(d1), 3), 19.5 / 24);
assert.strictEqual(pc.zelle(pcZeile(d1), 2), 'Kleinfeld 18:00–19:30: Extra');
r = call({ aktion: 'sondertag', token: basti, art: 'zusatz', datum: iso(d1), gruppe: 'Kleinfeld', beginn: '17:00', ende: '18:00' });
assert.strictEqual(r.fehler, 'BELEGT', 'vorhandene Zeiten nicht überschreiben');
{ // 0.9.110: Serie – der belegte Tag bleibt, die anderen kommen dazu
  const s = call({ aktion: 'terminSerie', token: basti, art: 'sondertag', daten: { art: 'zusatz', gruppe: 'U18', beginn: '18:00', ende: '19:00', text: '' }, tage: [iso(plus(40)), iso(plus(47))] });
  assert.ok(s.ok && s.eintraege.length === 2, JSON.stringify(s));
  assert.ok(s.eintraege.every((e) => e.ok), JSON.stringify(s)); assert.ok(/U18 18:00–19:00/.test(pc.zelle(pcZeile(plus(47)), 2)));
  const s2 = call({ aktion: 'terminSerie', token: basti, art: 'sondertag', daten: { art: 'zusatz', gruppe: 'Kleinfeld', beginn: '17:00', ende: '18:00' }, tage: [iso(d1)] });
  assert.ok(s2.ok && !s2.eintraege[0].ok && /schon ein Training/.test(s2.eintraege[0].text), JSON.stringify(s2));
  s.eintraege.forEach((e) => assert.ok(call({ aktion: 'sondertagEntfernen', token: basti, art: 'zusatz', datum: e.datum }).ok));
}
assert.strictEqual(call({ aktion: 'sondertag', token: basti, art: 'zusatz', datum: iso(d1), gruppe: 'Erfunden', beginn: '17:00', ende: '18:00' }).fehler, 'EINGABE');
assert.strictEqual(call({ aktion: 'sondertag', token: basti, art: 'zusatz', datum: iso(plus(4)), gruppe: 'U18', beginn: '19:00', ende: '18:00' }).fehler, 'EINGABE');
assert.strictEqual(call({ aktion: 'sondertag', token: basti, art: 'turnier', datum: iso(d1), text: 'Turnier Salzburg' }).fehler, 'ROLLE', 'Turniertage nur Obmann (Jahreskalender)');
assert.ok(call({ aktion: 'sondertag', token: basti, art: 'ausfall', datum: iso(d1), text: 'Urlaub' }).ok); assert.ok(call({ aktion: 'sondertag', token: basti, art: 'ausfall', datum: iso(d1), text: 'Arzt' }).ok);
assert.strictEqual(pc.zelle(pcZeile(d1), 4), 'Urlaub · Arzt', 'anhängen statt überschreiben');
assert.strictEqual(call({ aktion: 'sondertag', token: basti, art: 'ausfall', datum: iso(d1), text: '' }).fehler, 'EINGABE');
assert.strictEqual(call({ aktion: 'sondertag', token: basti, art: 'ausfall', datum: iso(tag(sj, 9, 20)), text: 'x' }).fehler, 'GESPERRT', 'freigegebener Monat gesperrt');
assert.strictEqual(call({ aktion: 'sondertag', token: basti, art: 'ausfall', datum: iso(tag(sj + 2, 1, 1)), text: 'x' }).fehler, 'EINGABE', 'außerhalb der Saison');
assert.strictEqual(call({ aktion: 'sondertag', token: basti, art: 'ausfall', datum: '2026-02-30', text: 'x' }).fehler, 'EINGABE');
r = call({ aktion: 'eingaben', token: basti });
assert.deepStrictEqual(r.sondertage.map(s => s.art), ['zusatz', 'ausfall']);
// Entfernen: Zusatztraining nimmt die eigenen Zeiten im Gruppenblatt mit
assert.ok(call({ aktion: 'sondertagEntfernen', token: basti, art: 'zusatz', datum: iso(d1) }).ok);
assert.strictEqual(pc.zelle(pcZeile(d1), 2), ''); assert.strictEqual(kleinfeld.zelle(grZeile(d1), 2), '');
assert.strictEqual(call({ aktion: 'sondertagEntfernen', token: basti, art: 'turnier', datum: iso(d1) }).fehler, 'ROLLE'); assert.ok(call({ aktion: 'sondertagEntfernen', token: basti, art: 'ausfall', datum: iso(d1) }).ok);
assert.strictEqual(pc.zelle(pcZeile(d1), 4), '');

// ── Training absagen ──
const tm = obmann['Termine'];
// Trainerdatei: am Tag von t1 Kleinfeld 18–20 und U18 17–19 (beide mit Stunden)
const gzT1 = grZeile(plus(1));
kleinfeld.setze(gzT1, 2, 18 / 24); kleinfeld.setze(gzT1, 3, 20 / 24); kleinfeld.setze(gzT1, 4, 2 / 24); kleinfeld.setze(gzT1, 10, true);
u18.setze(gzT1, 2, 17 / 24); u18.setze(gzT1, 3, 19 / 24); u18.setze(gzT1, 4, 2 / 24); u18.setze(gzT1, 10, false);
r = call({ aktion: 'termine', token: basti });
assert.deepStrictEqual(r.termine.filter(t => t.kannAbsagen).map(t => t.id), ['t1']);
assert.strictEqual(call({ aktion: 'terminAbsagen', token: basti, id: 't1', grund: '' }).fehler, 'EINGABE');
assert.strictEqual(call({ aktion: 'terminAbsagen', token: basti, id: 't2', grund: 'krank' }).fehler, 'ROLLE', 'nur Haupttrainer:in');
assert.strictEqual(call({ aktion: 'terminAbsagen', token: basti, id: 't3', grund: 'krank' }).fehler, 'STATUS', 'Vergangenheit');
assert.strictEqual(call({ aktion: 'terminAbsagen', token: basti, id: 'gibtsnicht', grund: 'krank' }).fehler, 'EINGABE');
r = call({ aktion: 'terminAbsagen', token: basti, id: 't1', grund: 'krank', ausfall: true });
assert.ok(r.ok, JSON.stringify(r)); assert.ok(r.text.includes('Ausfall') && r.text.includes('U18'), r.text);
assert.strictEqual(kleinfeld.zelle(gzT1, 10), false, 'abgesagte Gruppe: Haken weg');
assert.strictEqual(u18.zelle(gzT1, 10), true, 'andere Gruppe des Tages zählt weiter (Training trotzdem)');
assert.deepStrictEqual([tm.zelle(3, 12), tm.zelle(3, 13), tm.zelle(3, 16)], ['abgesagt', 'krank', 'Ibertsberger Sebastian']);
assert.ok(tm.zelle(3, 17) instanceof Date);
assert.strictEqual(pc.zelle(pcZeile(plus(1)), 4), 'Abgesagt: Kleinfeld – krank');
assert.strictEqual(call({ aktion: 'terminAbsagen', token: basti, id: 't1', grund: 'nochmal' }).fehler, 'STATUS');
r = call({ aktion: 'termine', token: basti });
const t1 = r.termine.find(t => t.id === 't1');
assert.strictEqual(t1.status, 'abgesagt', 'Cache nach Schreiben verworfen'); assert.strictEqual(t1.kannZuruecknehmen, true); assert.strictEqual(t1.kannAbsagen, false);
assert.ok(!('geaendertVon' in t1), 'keine internen Felder');
assert.ok(call({ aktion: 'terminZuruecknehmen', token: basti, id: 't1' }).ok);
assert.deepStrictEqual([tm.zelle(3, 12), tm.zelle(3, 13), tm.zelle(3, 16), tm.zelle(3, 17)], ['geplant', '', '', '']);
assert.strictEqual(pc.zelle(pcZeile(plus(1)), 4), '', 'Vermerk entfernt');
assert.strictEqual(call({ aktion: 'terminZuruecknehmen', token: basti, id: 't1' }).fehler, 'ROLLE');

// ── Training trotzdem (Feiertag) ──
const tagF = plus(10), gzF = grZeile(tagF);
pc.setze(pcZeile(tagF), 5, 'Christtag');
kleinfeld.setze(gzF, 2, 18 / 24); kleinfeld.setze(gzF, 3, 20 / 24); kleinfeld.setze(gzF, 4, 0);
r = call({ aktion: 'eingaben', token: basti });
const ft = r.freiTage.find(f => f.datum === iso(tagF));
assert.ok(ft && ft.grund === 'Feiertag: Christtag', JSON.stringify(r.freiTage));
assert.deepStrictEqual(ft.trainings, [{ gruppe: 'Kleinfeld', beginn: '18:00', ende: '20:00', trotzdem: false }]);

// ── 0.9.105: Gruppenblätter in einem Abruf (Sheets API) – gleiches Ergebnis wie einzeln gelesen, bei Fehlern der alte Weg ──
{
  const blaetter = { Kleinfeld: kleinfeld, U18: u18 }, abrufe = [], ohne = x => JSON.stringify(Object.assign({}, x, { stand: '' }));
  const serie = v => v instanceof Date ? Math.round((Date.UTC(v.getFullYear(), v.getMonth(), v.getDate()) - Date.UTC(1899, 11, 30)) / 86400000) : v;
  const api = (id, o) => { abrufe.push(o); return { valueRanges: o.ranges.map(b => { const s = blaetter[/^'(.+)'!A15:J380$/.exec(b)[1]], zeilen = [];
    for (let z = 15; z <= 380; z++) { const w = []; for (let c = 1; c <= 10; c++) w.push(serie(s.zelle(z, c))); while (w.length && (w[w.length - 1] === '' || w[w.length - 1] == null)) w.pop(); zeilen.push(w); }
    return { values: zeilen }; }) }; };
  const lesen = () => { [...cache.keys()].filter(k => /^ein:/.test(k)).forEach(k => cache.delete(k)); return call({ aktion: 'eingaben', token: basti }); };
  const alt = ohne(lesen());
  ctx.Sheets = { Spreadsheets: { Values: { batchGet: api } } };
  assert.strictEqual(ohne(lesen()), alt, 'API liefert dasselbe'); assert.strictEqual(abrufe.length, 1, 'ein Abruf für alle Gruppen');
  call({ aktion: 'eingaben', token: basti }); assert.strictEqual(abrufe.length, 1, 'zweiter Aufruf aus dem Zwischenspeicher');
  ctx.Sheets = { Spreadsheets: { Values: { batchGet: () => { throw new Error('Quota'); } } } };
  assert.strictEqual(ohne(lesen()), alt, 'API gestört: wie früher');
  ctx.Sheets = { Spreadsheets: { Values: { batchGet: () => ({ valueRanges: [{ values: [] }, { values: [] }] }) } } };
  assert.strictEqual(ohne(lesen()), alt, 'API leer: wie früher');
  delete ctx.Sheets;
}
r = call({ aktion: 'termine', token: basti });
assert.strictEqual(r.termine.find(t => t.id === 't5').kannTrotzdem, true);
assert.strictEqual(call({ aktion: 'trotzdem', token: basti, id: 't2', wert: true }).fehler, 'ROLLE');
r = call({ aktion: 'trotzdem', token: basti, id: 't5', wert: true });
assert.ok(r.ok, JSON.stringify(r));
assert.strictEqual(kleinfeld.zelle(gzF, 10), true, 'Haken gesetzt');
assert.deepStrictEqual([tm.zelle(5, 12), tm.zelle(5, 13), tm.zelle(5, 16)], ['geplant', 'Findet trotz Feiertag: Christtag statt', 'Ibertsberger Sebastian']);
r = call({ aktion: 'termine', token: basti });
assert.strictEqual(r.termine.find(t => t.id === 't5').trotzdemGesetzt, true);
r = call({ aktion: 'trotzdem', token: basti, datum: iso(tagF), gruppe: 'Kleinfeld', wert: false });
assert.ok(r.ok, JSON.stringify(r));
assert.strictEqual(kleinfeld.zelle(gzF, 10), false);
assert.deepStrictEqual([tm.zelle(5, 12), tm.zelle(5, 13), tm.zelle(5, 16)], ['entfällt', 'Feiertag: Christtag', ''], 'Termin zurück auf entfällt');
assert.strictEqual(call({ aktion: 'trotzdem', token: basti, datum: iso(tagF), gruppe: 'U18', wert: true }).fehler, 'EINGABE', 'Gruppe ohne Training');
assert.strictEqual(call({ aktion: 'trotzdem', token: basti, datum: iso(plus(-1)), gruppe: 'Kleinfeld', wert: true }).fehler, 'STATUS');

// ── Beleg hochladen ──
const pdf = Buffer.from('%PDF-1.4 test').toString('base64');
assert.strictEqual(call({ aktion: 'belegHochladen', token: basti, name: 'x.exe', mime: 'application/x-msdownload', daten: pdf, datum: iso(plus(1)), betrag: '10' }).fehler, 'EINGABE');
assert.strictEqual(call({ aktion: 'belegHochladen', token: basti, name: 'b.pdf', mime: 'application/pdf', daten: pdf, datum: iso(plus(1)), betrag: '0' }).fehler, 'EINGABE');
assert.strictEqual(call({ aktion: 'belegHochladen', token: basti, name: 'b.pdf', mime: 'application/pdf', daten: pdf, datum: iso(tag(sj, 9, 3)), betrag: '5' }).fehler, 'GESPERRT');
r = call({ aktion: 'belegHochladen', token: basti, name: 'Tape "rot".pdf', mime: 'application/pdf', daten: pdf, datum: iso(tag(sj, vm1, 20)), betrag: '1.234,50', text: 'Tape' });
assert.ok(r.ok, JSON.stringify(r));
const neu = rech.z[rech.getLastRow() - 1];
assert.strictEqual(neu[1], 1234.5); assert.strictEqual(neu[2], 'Tape'); assert.ok(/^=HYPERLINK\("https:\/\/drive.google.com\/file\/d\/NEU/.test(neu[3]));
assert.ok(!neu[3].slice(12).includes('"rot"'), 'Anführungszeichen im Namen entfernt');
assert.ok(dateienDrive[0].pfad.startsWith('PRAE Rechnungen/Ibertsberger Sebastian/'));
rech.formeln[rech.getLastRow() + ',4'] = neu[3];
rech.z.pop(); rech.formeln = { '2,4': rech.formeln['2,4'] };   // wieder entfernen für die PRAE-Rechnung unten

// ── PRAE übermitteln ──
assert.strictEqual(call({ aktion: 'praeVorschau', token: basti, jahr: sj, monat: 9 }).fehler, 'STATUS', 'bereits freigegeben');
// 0.9.47: Vorschau geht jederzeit, Übermitteln erst ab dem 1. des Folgemonats
r = call({ aktion: 'praeVorschau', token: basti, jahr: sj + 1, monat: 8 });
assert.ok(r.ok && r.uebermittelbar === false, JSON.stringify(r));
assert.strictEqual(call({ aktion: 'praeUebermitteln', token: basti, jahr: sj + 1, monat: 8 }).fehler, 'ZU_FRUEH');
assert.strictEqual(call({ aktion: 'praeVorschau', token: basti, jahr: sj + 5, monat: vm1 }).fehler, 'EINGABE');
r = call({ aktion: 'praeVorschau', token: basti, jahr: sj, monat: vm1 });
assert.ok(r.ok, JSON.stringify(r));
// Tage 2 (20 €) und 9 (65 €) + 150 € Rechnung auf freie Tage 1 (120 €) und 3 (30 €)
assert.deepStrictEqual(r.tage.map(t => [t.datum.slice(8), t.gruppen, t.turnier, t.stunden, t.betrag]), [['02', ['Kleinfeld 2:00'], '', 2, 20], ['09', ['U18 1:30'], 'Turnier', 1.5, 65]]);
assert.strictEqual(r.bisher, r.tage.filter(t => t.fertig).reduce((x, t) => x + t.betrag, 0));
assert.strictEqual(r.summe, 235); assert.strictEqual(r.einsatztage, 2); assert.strictEqual(r.rechnungen, 1);
assert.strictEqual(gue.zelle(22, 44), 12, 'Monatsansicht zurückgestellt');
r = call({ aktion: 'praeUebermitteln', token: basti, jahr: sj, monat: vm1 });
assert.ok(r.ok, JSON.stringify(r));
const zeile = ueb.z[ueb.getLastRow() - 1];
assert.deepStrictEqual(zeile.slice(0, 3), [sj, vm1, 'übermittelt']); assert.strictEqual(zeile[4], 235);
const snap = JSON.parse(zeile[5]);
assert.deepStrictEqual(snap.tage, { 1: 120, 2: 20, 3: 30, 9: 65 });
assert.strictEqual(snap.zweck, 'Kurskosten Kleinfeld, U18\nTurnier (Turnier)\nRechnungen: Bälle');
assert.strictEqual(snap.name, 'Ibertsberger Sebastian'); assert.strictEqual(snap.zeilen.length, 2, 'Zeile "Keine …" weg');
assert.strictEqual(mails.length, 1); assert.strictEqual(mails[0].to, 'obmann@example.org,vize@example.org');
assert.ok(mails[0].subject.includes('November'));
assert.deepStrictEqual(viewer, ['AAAAAAAAAAAAAAAAAAAAAAAAAAAAA:obmann@example.org', 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAA:vize@example.org']);
assert.strictEqual(call({ aktion: 'praeUebermitteln', token: basti, jahr: sj, monat: vm1 }).fehler, 'STATUS', 'nicht doppelt');
assert.strictEqual(call({ aktion: 'sondertag', token: basti, art: 'ausfall', datum: iso(tag(sj, vm1, 15)), text: 'x' }).fehler, 'GESPERRT', 'übermittelter Monat gesperrt');
// 0 € → sofort erledigt
gue.z[23] = []; gue.z[24] = []; gue.z[25] = [];
r = call({ aktion: 'praeUebermitteln', token: basti, jahr: sj, monat: 10 });
assert.ok(r.ok && r.text.includes('0 €'), JSON.stringify(r));
const z0 = ueb.z[ueb.getLastRow() - 1];
assert.deepStrictEqual([z0[1], z0[2], z0[7]], [10, 'freigegeben', 'automatisch (0 €)']);
assert.strictEqual(mails.length, 1, 'keine Mail bei 0 €');
// Stammdaten fehlen
r = call({ aktion: 'praeVorschau', token: basti, jahr: sj, monat: 12 });
assert.ok(r.ok, JSON.stringify(r));
stamm.setze(6, 2, '');
assert.ok(call({ aktion: 'praeVorschau', token: basti, jahr: sj, monat: 12 }).warnungen.some(w => /Bankdaten/.test(w)), 'Vorschau trotz fehlender IBAN, mit Hinweis');
assert.strictEqual(call({ aktion: 'praeVorschau', token: tom, jahr: sj, monat: vm1 }).fehler, 'KEINE_DATEI');
// 0.9.47: bisher geleistet = abgeschlossene Monate + gehaltene Tage des laufenden Monats
{
  gue.z[23] = [tag(sj, vm1, 2), '2:00', '', '', '', '2:00', 20]; gue.z[24] = [tag(sj, vm1, 9), '', '1:30', 'Turnier', '', '1:30', 65];
  const echt = ctx.appHeute_, m = [{ jahr: sj, nr: 9, stunden: '10:30', lohn: '1.092,50 €' }, { jahr: sj, nr: 10, stunden: '1:30', lohn: '20,00 €' }, { jahr: sj, nr: vm1, stunden: '99:00', lohn: '999,00 €' }];
  const lauf = (d, frei = true) => { ctx.appHeute_ = () => tag(sj, vm1, d); ctx.LockService = { getScriptLock: () => ({ tryLock: () => frei, waitLock() {}, releaseLock() {} }) };
    ctx.CacheService.getScriptCache().removeAll(['prb:' + ctx.appHash_('basti@example.org')]);
    return JSON.parse(JSON.stringify(ctx.appPraeBisher_(ctx.SpreadsheetApp.openById('DATEI-S'), { email: 'basti@example.org' }, m))); };
  assert.deepStrictEqual(lauf(9), { stunden: 14, lohn: 1132.5, bis: iso(tag(sj, vm1, 9)) }, 'der 9. zählt erst ab morgen');
  assert.deepStrictEqual(lauf(10), { stunden: 15.5, lohn: 1197.5, bis: iso(tag(sj, vm1, 10)) });
  assert.strictEqual(lauf(10, false), null, 'Datei in Benutzung → App zeigt abgeschlossene Monate');
  assert.strictEqual(gue.zelle(22, 44), 12, 'Monatsansicht zurückgestellt');
  ctx.appHeute_ = echt;
}
console.log('Backend Phase C: alle Prüfungen bestanden');
