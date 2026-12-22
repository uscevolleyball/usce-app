// Aufruf: node tests/backend-b.test.js backend/App.gs backend/Verein.gs
// Phase B: Termine, PRAE, Obmann-Übersicht mit nachgebauten Tabellen
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), assert = require('assert');
const src = process.argv.slice(2).map(f => fs.readFileSync(f, 'utf8')).join('\n');

function blatt(zeilen) {
  return { z: zeilen,
    getLastRow() { let n = this.z.length; while (n > 0 && this.z[n-1].every(v => v === '' || v == null)) n--; return n; },
    getLastColumn() { return Math.max(...this.z.map(r => r.length)); }, getMaxColumns() { return 26; },
    getMaxRows() { return 1000; },
    getDataRange() { return this.getRange(1, 1, this.getLastRow(), this.getLastColumn()); },
    getRange(r, c, nr = 1, nc = 1) { const self = this; return {
      getValues() { const o = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) row.push((self.z[r-1+i]||[])[c-1+j] ?? ''); o.push(row);} return o; },
      getDisplayValues() { return this.getValues().map(r => r.map(v => v === true ? 'TRUE' : v === false ? 'FALSE' : String(v))); },
      getValue() { return (self.z[r-1]||[])[c-1] ?? ''; },
      setValue(v) { while (self.z.length < r) self.z.push([]); self.z[r-1][c-1] = v; return this; },
      insertCheckboxes() { return this; }, setBackground() { return this; }, setFontColor() { return this; }, setFontWeight() { return this; },
      setFontFamily() { return this; }, setFontSize() { return this; }, setHorizontalAlignment() { return this; },
    }; },
    appendRow(row) { this.z.length = this.getLastRow(); this.z.push(row.slice()); },
    deleteRow(r) { this.z.splice(r-1, 1); },
  };
}
const de = d => ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + d.getFullYear();
const heute = new Date(); heute.setHours(0, 0, 0, 0);
const plus = n => new Date(heute.getTime() + n * 86400000);
const T = ['Titel'], K = ['Kopf'];

const obmann = {
  'App-Benutzer': blatt([T, K,
    [true, 'Ibertsberger Sebastian', 'basti@example.org', 'Obmann, Trainer', 'DATEI-S', '', ''],
    [true, 'Trainer Tom', 'tom@example.org', 'Trainer', '', 'U18', '']]),
  'App-Sitzungen': blatt([T, K]),
  'Termine': blatt([T, K,
    ['t-alt', de(plus(-1)), 'Mo', '18:00', '20:00', 'Kleinfeld', 'Kleinfeld', 'VS Eugendorf', 'VSE', 'Ibertsberger Sebastian', '', 'geplant', '', '', 'Regel', '', ''],
    ['t1', de(plus(0)), 'Mo', '18:00', '20:00', 'Kleinfeld', 'Kleinfeld', 'VS Eugendorf', 'VSE', 'Ibertsberger Sebastian', '', 'geplant', '', '', 'Regel', '', ''],
    ['t2', de(plus(1)), 'Di', '17:00', '19:00', 'U18', 'U18', 'MS Eugendorf', 'MSE', 'Zöschg Jakob', 'Ibertsberger  Sebastian', 'entfällt', 'Halle gesperrt (MSE)', '', 'Regel', '', ''],
    ['t3', de(plus(2)), 'Mi', '19:00', '21:00', 'Hobby Mixed', 'Hobby Mixed', 'VS Kraiwiesen', 'VSK', 'Schmied Walter', '', 'geplant', '', 'Turnier', 'Regel', '', ''],
    ['t4', de(plus(60)), 'Mi', '19:00', '21:00', 'Kleinfeld', 'Kleinfeld', 'VS Eugendorf', 'VSE', 'Ibertsberger Sebastian', '', 'geplant', '', '', 'Regel', '', '']]),
  'Trainings': blatt([['USC Eugendorf · Trainings'], [],
    ['Tag', 'Training', 'Kader', 'Beginn', 'Ende', 'Ort', 'Haupttrainer:in', '2.Trainer:in', '1.Ersatztrainer', 'Assistent 1', 'Assistent 2'],
    ['Dienstag', 'U18', 'U18', '17:00:00', '19:00:00', 'MS Eugendorf', 'Zöschg Jakob', 'Ibertsberger Sebastian', 'Bammer Philipp', '', ''],
    ['Montag', 'Kleinfeld', 'Kleinfeld', '18:00', '20:00', 'VS Eugendorf', 'Ibertsberger Sebastian', '', '', 'Auer Michael', '']]),
  'Sperren': blatt([T, K, [de(plus(1)), 'MSE', '', '', 'Weihnachtsfeier', 'Mail', ''], [de(plus(-3)), 'VSE', '', '', 'alt', '', '']]),
  'Ferien': blatt([T, K, ['Weihnachtsferien', de(plus(5)), de(plus(20)), 'API'], ['Sommerferien', de(plus(200)), de(plus(260)), 'API']]),
  'Trainer': blatt([['Status', 'Rolle', 'Trainer-Rolle', 'Trainer:in', 'E-Mail', 'Datei-ID'],
    ['Aktiv', 'Obmann', 'Instruktor', 'Bammer Philipp', 'p@x.at', 'D1'],
    ['Aktiv', 'Vize Obmann', 'Übungsleiter', 'Ibertsberger Sebastian', 'Sebastian Ibertsberger', 'DATEI-S'],
    ['Inaktiv', '', '', 'Alt Anna', '', 'D3'], ['Aktiv', '', '', 'Ohne Datei', '', '']]),
  'Eingang': blatt([['Trainer:in', 'Jahr', 'Monat', 'Status', 'Übermittelt am', 'Summe', 'Begründung', 'Bearbeitet von', 'Bearbeitet am', 'Datei-ID'],
    ['Ibertsberger Sebastian', 2026, 9, 'übermittelt', '05.12.2026', '92,5', '', '', '', 'DATEI-S'],
    ['Ibertsberger Sebastian', 2026, 9, 'freigegeben', '06.12.2026', '92,5', '', '', '', 'DATEI-S'],
    ['Bammer Philipp', 2026, 10, 'zurückgewiesen', '07.12.2026', '300', 'Turnier fehlt', '', '', 'D1']]),
  'Obmann-Gesamtübersicht': blatt([
    ['2026/27', 'Budget'], ['', '', 'Stand: 05.12.2026 18:24'], [], [], ['Nr', 'Monat', 'Gesamtstunden', 'Trainerkosten'],
    ['1', 'September 2026', '162:30', '1.661,25 €'], ['2', 'Oktober 2026', '205:00', '2.037,50 €'], ['', 'Summe Saison', '367:30', '3.698,75 €'],
    [], ['', 'Gruppe', 'SOLL Einnahmen', 'SOLL Ausgaben', 'Saldo SOLL', 'IST Einnahmen', 'IST Ausgaben', 'Saldo IST', 'Abweichung'],
    ['', 'Trainergehalt', '0,00 €', '19.743,75 €', '-19.743,75 €', '0,00 €', '557,50 €', '-557,50 €', '19.186,25 €'],
    ['', 'Mitgliedsbeitrag', '41.560,00 €', '0,00 €', '41.560,00 €', '21.350,00 €', '0,00 €', '21.350,00 €', '-20.210,00 €'],
    ['', 'Summe Verein', '41.560,00 €', '19.743,75 €', '21.816,25 €', '21.350,00 €', '557,50 €', '20.792,50 €', '-1.023,75 €']]),
};
// Trainerdatei: Zeile 1 Kader-Namen, Zeile 2 Kopf, Zeilen 3–14 Monate, Zeile 15 Summe
const kopf = ['', 'Monat', 'Gesamtstunden', 'Trainings', 'Stunden', 'Trainings', 'Stunden', 'Einheiten', 'Trainingstage', 'Turniertage', 'Turnierbetrag', 'Lohn/Monat', 'gesendet', 'freigegeben', 'Überwiesen', 'Status'];
const z1 = ['2026/27', '', 'USC', 'Kleinfeld', '', 'U18', '', 'Trainings', '', 'Turniere', '', 'Abrechnung', 'PRAE', '', '', ''];
const namen = ['September', 'Oktober', 'November', 'Dezember', 'Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August'];
const monatsZeilen = namen.map((n, i) => [String([9, 10, 11, 12, 1, 2, 3, 4, 5, 6, 7, 8][i]), n, i < 2 ? '10:00' : '0:00', i === 0 ? '5' : '0', i === 0 ? '10:00' : '0:00', '0', '0:00', '5', '5', i === 1 ? '2' : '0', i === 1 ? '100,00 €' : '0,00 €', i < 2 ? '92,50 €' : '0,00 €', i === 0, i === 0, false, i === 0 ? 'freigegeben' : '–']);
const trainerDatei = {
  'Gesamtübersicht': blatt([z1, kopf, ...monatsZeilen, ['Jahres-End-Summe', '', '20:00', '', '', '', '', '', '', '', '100,00 €', '185,00 €']]),
  'Übermittlungen': blatt([['Jahr', 'Monat', 'Status', 'Übermittelt am', 'Summe', 'Daten', 'Begründung', 'Bearbeitet von', 'Bearbeitet am', 'Überwiesen am'],
    [2026, 9, 'übermittelt', '05.12.2026 12:25', '92,50 €', '{}', '', '', '', '']]),
};
const dateien = { 'DATEI-S': trainerDatei };
const cache = new Map();
const ctx = {
  console, JSON, Date, Math, String, Number, parseInt,
  CacheService: { getScriptCache: () => ({ get: k => cache.get(k) ?? null, put: (k, v) => cache.set(k, v), remove: k => cache.delete(k) }) },
  SpreadsheetApp: { openById: id => { const d = dateien[id] || obmann; return { getSheetByName: n => d[n] || null }; } },
  Utilities: { DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 },
    computeDigest: (a, t) => [...crypto.createHash('sha256').update(t, 'utf8').digest()].map(b => b > 127 ? b - 256 : b),
    getUuid: () => crypto.randomUUID(),
    formatDate: (d, tz, f) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d) },
  MailApp: { sendEmail() {} },
  LockService: { getScriptLock: () => ({ tryLock: () => true, waitLock() {}, releaseLock() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ t, setMimeType() { return this; } }) },
};
vm.createContext(ctx); vm.runInContext(src, ctx);
const call = a => JSON.parse(JSON.stringify(ctx.appVerarbeiten_(a)));
const sitzung = (email) => { const t = 'tok-' + email; obmann['App-Sitzungen'].appendRow([ctx.appHash_(t), email, new Date(), plus(10), new Date(), '']); return t; };
const basti = sitzung('basti@example.org'), tom = sitzung('tom@example.org');

// Termine Trainer:in (eigene, ab heute, 42 Tage)
let r = call({ aktion: 'termine', token: basti });
assert.ok(r.ok); assert.deepStrictEqual(r.termine.map(t => t.id), ['t1'], 'nur als Haupttrainer:in, ohne gestern/zu spät');
assert.deepStrictEqual(r.termine[0].trainer, [{ funktion: 'Haupttrainer:in', name: 'Ibertsberger Sebastian' }, { funktion: 'Assistent:in', name: 'Auer Michael' }], 'Funktionen aus Tab Trainings');
assert.strictEqual(r.termine[0].grundAnzeige, 'haupt'); assert.strictEqual(r.alle, false);
assert.deepStrictEqual(r.kaderListe, ['Hobby Mixed', 'Kleinfeld', 'U18']);
// Co-Trainings einschalten → U18 (2. Trainer:in) kommt dazu
assert.ok(call({ aktion: 'einstellungen', token: basti, kader: [], coTrainings: true }).ok);
assert.strictEqual(obmann['App-Benutzer'].z[2][7], true); assert.strictEqual(obmann['App-Benutzer'].z[1][7], 'Co-Trainings');
r = call({ aktion: 'termine', token: basti });
assert.deepStrictEqual(r.termine.map(t => t.id), ['t1', 't2']);
assert.strictEqual(r.termine[1].status, 'entfällt'); assert.strictEqual(r.termine[1].meineFunktion, '2. Trainer:in');
assert.strictEqual(r.termine[1].trainer[2].funktion, 'Ersatztrainer:in');
// Kader wählen (unbekannte Kader werden verworfen)
assert.deepStrictEqual(call({ aktion: 'einstellungen', token: basti, kader: ['Hobby Mixed', 'Erfunden'], coTrainings: false }).auswahl, { kader: ['Hobby Mixed'], coTrainings: false, spielt: [] });
r = call({ aktion: 'termine', token: basti });
assert.deepStrictEqual(r.termine.map(t => t.id + ':' + t.grundAnzeige), ['t1:haupt', 't3:kader']);
assert.strictEqual(r.termine[1].trainer[0].name, 'Schmied Walter', 'Fallback ohne Eintrag in Trainings');
call({ aktion: 'einstellungen', token: basti, kader: [], coTrainings: false });
assert.deepStrictEqual(r.sperren.map(s => s.grund), ['Weihnachtsfeier']);
assert.deepStrictEqual(r.ferien.map(f => f.name), ['Weihnachtsferien']);
// Obmann: alle
r = call({ aktion: 'termine', token: basti, alle: true });
assert.deepStrictEqual(r.termine.map(t => t.id), ['t1', 't2', 't3']); assert.strictEqual(r.termine[2].meins, false);
r = call({ aktion: 'termine', token: basti, alle: true, tage: 90 });
assert.ok(r.termine.some(t => t.id === 't4'), 'längerer Zeitraum');
// Trainer ohne Obmann-Rolle darf nicht "alle", Kader-Zuordnung greift
r = call({ aktion: 'termine', token: tom, alle: true });
assert.strictEqual(r.alle, false); assert.deepStrictEqual(r.termine.map(t => t.id + ':' + t.grundAnzeige), ['t2:kader']);
// PRAE
r = call({ aktion: 'prae', token: basti });
assert.ok(r.ok, JSON.stringify(r)); assert.strictEqual(r.saison, '2026/27'); assert.strictEqual(r.monate.length, 12);
assert.deepStrictEqual([r.monate[0].jahr, r.monate[4].jahr], [2026, 2027]);
assert.strictEqual(r.monate[0].status, 'freigegeben'); assert.strictEqual(r.monate[1].status, '', 'Strich = leer');
assert.strictEqual(r.monate[0].gesendet, true); assert.strictEqual(r.monate[1].turnierbetrag, '100,00 €');
assert.deepStrictEqual(r.monate[0].kader, [{ name: 'Kleinfeld', trainings: '5', stunden: '10:00' }]);
assert.strictEqual(r.summe.lohn, '185,00 €'); assert.strictEqual(r.uebermittlungen[0].summe, '92,50 €');
assert.strictEqual(call({ aktion: 'prae', token: tom }).fehler, 'KEINE_DATEI');
// Obmann
assert.strictEqual(call({ aktion: 'obmann', token: tom }).fehler, 'ROLLE');
r = call({ aktion: 'obmann', token: basti });
assert.ok(r.ok, JSON.stringify(r));
assert.deepStrictEqual(r.trainer.map(t => t.name), ['Bammer Philipp', 'Ibertsberger Sebastian'], 'nur aktive mit Datei');
assert.strictEqual(r.monate[0].key.endsWith('-9'), true);
const zelle = r.trainer[1].zellen[r.monate[0].jahr + '-9'];
if (r.monate[0].jahr === 2026) assert.strictEqual(zelle.status, 'freigegeben', 'letzte Zeile gilt');
assert.strictEqual(r.budget.monate.length, 2); assert.strictEqual(r.budget.gruppen.length, 2);
assert.strictEqual(r.budget.summe.saldoIst, '20.792,50 €'); assert.ok(r.budget.stand.includes('Stand'));
// ohne Sitzung
assert.strictEqual(call({ aktion: 'termine', token: 'x' }).fehler, 'SITZUNG');
// Cache: zweiter Aufruf liefert dasselbe
assert.deepStrictEqual(call({ aktion: 'obmann', token: basti }), r);
// Datumsumwandlung
assert.strictEqual(ctx.appIsoAusDe_('Mo. 4.1.2027'), '2027-01-04'); assert.strictEqual(ctx.appIsoAusDe_(''), '');
console.log('Backend Phase B: alle Prüfungen bestanden');
