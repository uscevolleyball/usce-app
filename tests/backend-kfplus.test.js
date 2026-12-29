// Aufruf: node tests/backend-kfplus.test.js backend/App.gs backend/Verein.gs backend/Kassa.gs
// 0.9.137: Bonus für KF+ (Tab Finanzen, PRAE-Vorschau, Übermittlung, Monatsliste). Datum fest: 5.1.2027
const RealDate = Date, FIX = new RealDate(2027, 0, 5, 12).getTime();
global.Date = class extends RealDate { constructor(...a) { if (!a.length) super(FIX); else super(...a); } static now() { return FIX; } };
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
  'App-Einsätze': blatt([T, K]),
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


// ── Tab Finanzen wie im echten Sheet: Rollen Z4–8, Kader Z12–22, Z23 frei, Erklärtext Z24 ──
const F = blatt([]); obmann['Finanzen'] = F;
F.setze(3, 1, 'Trainer-Rolle'); F.setze(3, 2, 'Stundensatz'); F.setze(3, 3, 'Turniertag');
[['Instruktor', 15, 50], ['Übungsleiter', 10, 50]].forEach((z, i) => z.forEach((v, j) => F.setze(4 + i, 1 + j, v)));
['Trainer:in', 'Trainer-Rolle', 'Minivolleys', 'Kleinfeld', 'Leistungskader', 'Turniertag'].forEach((v, i) => F.setze(3, 5 + i, v));
['Scherholz Leni', 'Übungsleiter', '15,00 €', '10,00 €', '10,00 €', '50,00 €'].forEach((v, i) => F.setze(4, 5 + i, v));
F.setze(11, 1, 'Kader'); F.setze(11, 2, 'Bonus / h'); F.setze(11, 3, 'bezahlt');
['Minivolleys', 'Anfängertraining', 'Kleinfeld', 'Leistungskader', 'U18', '2LLD', '3LLD', 'Hobby Mixed', 'Mixedliga', 'Hobby Kids', 'Hobby Kraiwiesen'].forEach((k, i) => [k, i ? 0 : 5, !/mixed|krai/i.test(k)].forEach((v, j) => F.setze(12 + i, 1 + j, v)));
F.setze(24, 1, 'Gelb hinterlegte Felder ändern = neue Tarife für alle Trainer:innen. bezahlt = aus: kein Stundensatz.');

const o = basti, G = (extra) => call({ aktion: 'trainergehalt', token: o, ...extra }), S = (x) => call({ aktion: 'trainergehaltSpeichern', token: o, art: 'kader', name: 'KF+', zeile: 0, ...x });
let q = G(), vor = JSON.stringify(F.z);
assert.deepStrictEqual(q.kader.slice(2, 5).map((x) => [x.zeile, x.kader, x.bonus, x.bezahlt]), [[14, 'Kleinfeld', 0, true], [0, 'KF+', 5, true], [15, 'Leistungskader', 0, true]], 'KF+ zwischen Kleinfeld und Leistungskader');
assert.strictEqual(q.kader.length, 12, 'Erklärtext ist kein Kader');
assert.deepStrictEqual(q.trainer.kopf.slice(3, 6), ['Kleinfeld', 'KF+', 'Leistungskader']); assert.strictEqual(q.trainer.zeilen[0][4], '15,00 €');
assert.strictEqual(JSON.stringify(F.z), vor, 'Ansehen ändert nichts');

// ── Stunden: alle Mittwoche und Freitage 18–20 im November und Dezember ──
const D = (m, t) => tag(m >= 9 ? 2026 : 2027, m, t), stunden = (d, von, bis) => { const z = grZeile(d); kleinfeld.setze(z, 2, von / 24); kleinfeld.setze(z, 3, bis / 24); kleinfeld.setze(z, 4, (bis - von) / 24); };
grZ.forEach((z, i) => { if (i >= 14 && z[0]) z[0] = new Date(2026, 8, 1 + i - 14); });   // ohne Sommerzeit-Versatz
stamm.setze(2, 2, 'Scherholz Leni');
F.z[0] = F.z[0] || [];
const TM = obmann['Termine']; TM.z = [T, K];
const tm = (id, d, von, bis, training, kader, haupt, status = 'geplant', quelle = 'Regel') => TM.appendRow([id, d, 'Mi', von, bis, training, kader, 'VSK', 'VSK', haupt, '', status, '', '', quelle, '', '']);
const L = 'Scherholz Leni';
obmann['Trainings'] = blatt([['x'], [], ['Tag', 'Training', 'Kader', 'Haupttrainer:in', 'Beginn', 'Ende'], ['Mittwoch', 'Kleinfeld', 'KF+', L, '18:00', '20:00'], ['Freitag', 'Kleinfeld', 'Kleinfeld, U12', 'Ibertsberger Sebastian', '18:00', '20:00']]);
stunden(D(10, 7), 18, 20); stunden(D(10, 9), 18, 20);                    // Oktober: Tab Termine kennt den Tag nicht → Standardzeit
stunden(D(11, 4), 18, 20); tm('a', D(11, 4), '18:00', '20:00', 'Kleinfeld', 'KF+', L);
stunden(D(11, 6), 18, 20); tm('b', D(11, 6), '18:00', '20:00', 'Kleinfeld', 'Kleinfeld, U12', L);
tm('c', D(11, 11), '18:00', '20:00', 'Kleinfeld', 'KF+', L);                 // keine Stunden (Urlaub)
stunden(D(11, 18), 18, 21); tm('d', D(11, 18), '18:00', '20:00', 'Kleinfeld', 'KF+', L);   // Stunden selbst verlängert
stunden(D(11, 25), 18, 20); tm('e', D(11, 25), '18:00', '20:00', 'Kleinfeld', 'KF+', L, 'entfällt'); tm('e2', D(11, 25), '18:00', '20:00', 'Kleinfeld', 'Kleinfeld', L);
stunden(D(11, 27), 16, 20); tm('f', D(11, 27), '16:00', '18:00', 'Kleinfeld', 'KF+', L); tm('f2', D(11, 27), '18:00', '20:00', 'Kleinfeld', 'Kleinfeld', L);   // beides am selben Tag
stunden(D(11, 30), 16, 20); tm('g', D(11, 30), '16:00', '18:00', 'Kleinfeld', 'KF+', 'Zöschg Jakob'); tm('g2', D(11, 30), '18:00', '20:00', 'Kleinfeld', 'Kleinfeld', L);
['Stundensätze', 'Kleinfeld', 'U18'].forEach((v, i) => gue.setze(17, 1 + i, v)); [2026, 10, 10].forEach((v, i) => gue.setze(18, 1 + i, v));
const T1 = () => JSON.parse(JSON.stringify(ctx.appKfPlusTage_(ctx.SpreadsheetApp.openById('DATEI-S'), L)));
q = T1();
assert.deepStrictEqual(Object.keys(q).sort().map((k) => [k, q[k].stunden, q[k].betrag, q[k].ganz]), [['2026-10-07', 2, 10, true], ['2026-11-04', 2, 10, true], ['2026-11-18', 3, 15, true], ['2026-11-27', 2, 10, false]], JSON.stringify(q));

// ── Vorschau und Übermittlung ──
gue.z.length = 23; rech.z.length = 1;
[[4, 20], [6, 20], [18, 30]].forEach(([t, b], i) => { gue.setze(24 + i, 1, D(11, t)); gue.setze(24 + i, 2, t === 18 ? '3:00' : '2:00'); gue.setze(24 + i, 6, t === 18 ? '3:00' : '2:00'); gue.setze(24 + i, 7, b); });
const V = () => call({ aktion: 'praeVorschau', token: o, jahr: 2026, monat: 11 });
q = V(); assert.ok(q.ok, JSON.stringify(q));
assert.deepStrictEqual(q.tage.map((t) => [t.datum.slice(8), t.gruppen[0], t.betrag]), [['04', 'KF+ 2:00', 30], ['06', 'Kleinfeld 2:00', 20], ['18', 'KF+ 3:00', 45]]); assert.strictEqual(q.summe, 95);

// ── Bonus ändern: erste Änderung legt Zeile 23 an, sonst bleibt alles stehen ──
q = S({ feld: 'bonus', wert: '7,5' }); assert.ok(q.ok && /noch nicht übermittelt/.test(q.text), JSON.stringify(q));
assert.deepStrictEqual(F.z[22].slice(0, 3), ['KF+', 7.5, true]); assert.ok(/^Gelb/.test(F.zelle(24, 1)) && F.zelle(22, 1) === 'Hobby Kraiwiesen');
assert.strictEqual(V().summe, 107.5);
assert.ok(S({ feld: 'bezahlt', wert: false }).ok); assert.strictEqual(F.z.filter((z) => z && z[0] === 'KF+').length, 1, 'keine zweite Zeile'); assert.strictEqual(V().summe, 20, 'nicht bezahlt: nur das Kleinfeld-Training');
q = G(); assert.deepStrictEqual([q.kader[3].zeile, q.kader[3].kader, q.kader.length, q.trainer.zeilen[0][4]], [23, 'KF+', 12, '0,00 €']);
assert.ok(S({ zeile: 23, feld: 'bezahlt', wert: true }).ok && S({ zeile: 23, feld: 'bonus', wert: '5' }).ok);
assert.strictEqual(S({ name: 'Erfunden', feld: 'bonus', wert: '5' }).fehler, 'STATUS'); assert.strictEqual(S({ feld: 'bonus', wert: 'x' }).fehler, 'EINGABE');

// Übermitteln friert den Betrag ein: spätere Änderungen am Bonus ändern ihn nicht mehr
q = call({ aktion: 'praeUebermitteln', token: o, jahr: 2026, monat: 11 }); assert.ok(q.ok, JSON.stringify(q));
const snap = JSON.parse(ueb.z[ueb.getLastRow() - 1][5]);
assert.strictEqual(snap.summe, 95); assert.strictEqual(snap.bonus, 25); assert.deepStrictEqual(snap.tage, { 4: 30, 6: 20, 18: 45 }); assert.strictEqual(snap.zeilen[0][6], '30');
assert.ok(S({ zeile: 23, feld: 'bonus', wert: '9' }).ok); assert.strictEqual(JSON.parse(ueb.z[ueb.getLastRow() - 1][5]).summe, 95);

// ── Monatsliste: September freigegeben ohne Zuschlag, Oktober offen, November wie übermittelt ──
const M = [{ jahr: 2026, nr: 9, lohn: '92,50 €' }, { jahr: 2026, nr: 10, lohn: '990,00 €' }, { jahr: 2026, nr: 11, lohn: '70,00 €' }];
stunden(D(9, 2), 18, 20);
assert.strictEqual(ctx.appKfPlusMonate_(ctx.SpreadsheetApp.openById('DATEI-S'), L, M, { '2026-9': 0, '2026-11': 25 }), 43);
assert.deepStrictEqual(M.map((m) => m.lohn), ['92,50 €', '1.008,00 €', '95,00 €']);
['260', '1.000,00 €', '0,00 €', ''].forEach((x, i) => assert.strictEqual(ctx.appLohnPlus_(x, 40), ['300', '1.040,00 €', '40,00 €', '40,00'][i]));
// ohne Tab Finanzen: kein Zuschlag, kein Fehler
delete obmann['Finanzen']; assert.deepStrictEqual(T1(), {});
console.log('KF+ ok');
