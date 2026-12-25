// Aufruf: node tests/backend-e.test.js backend/App.gs backend/Verein.gs
// 0.7.0: Hallensperren, Turniertage bestätigen, Mitglieder/Kader, E-Mail-Verteiler
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), assert = require('assert');
const src = process.argv.slice(2).map(f => fs.readFileSync(f, 'utf8')).join('\n');

function blatt(zeilen, extra = {}) {
  const b = { z: zeilen,
    getLastRow() { let n = this.z.length; while (n > 0 && (this.z[n - 1] || []).every(v => v === '' || v == null)) n--; return n; },
    getLastColumn() { return Math.max(1, ...this.z.map(r => (r || []).length)); },
    getMaxColumns() { return extra.maxSpalten || 26; }, getMaxRows() { return 1000; },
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
        getNotes() { return this.getValues().map(x => x.map(() => '')); }, getFormulas() { return this.getValues().map(x => x.map(() => '')); },
        insertCheckboxes() { return rg; }, setBackground() { return rg; }, setFontColor() { return rg; }, setFontWeight() { return rg; },
        setFontFamily() { return rg; }, setFontSize() { return rg; }, setHorizontalAlignment() { return rg; }, setNumberFormat() { return rg; },
      }; return rg;
    },
    deleteRow(r) { this.z.splice(r - 1, 1); },
    getName() { return this.name; },
    appendRow(row) { this.z.length = this.getLastRow(); this.z.push(row.slice()); },
  };
  return b;
}
const zeit = v => { const m = Math.round(v * 1440); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
const heute = new Date(); heute.setHours(0, 0, 0, 0);
const plus = n => new Date(heute.getTime() + n * 86400000);
const sj = heute.getMonth() >= 8 ? heute.getFullYear() : heute.getFullYear() - 1;
const start = new Date(sj, 8, 1);
const kal = (r0) => { const z = []; for (let i = 0; i < 366; i++) z[r0 - 1 + i] = [new Date(start.getTime() + i * 86400000)]; return z; };
const grZeile = d => 15 + Math.round((d - start) / 86400000), pcZeile = d => 3 + Math.round((d - start) / 86400000);

/** Trainerdatei mit Gruppenblättern Kleinfeld und U18. */
function trainerdatei(name) {
  const pcZ = kal(3); pcZ[0] = [sj];
  const g = () => blatt(kal(15));
  return { 'Personal Calender': blatt(pcZ), 'Kleinfeld': g(), 'U18': g(),
    'Gesamtübersicht': blatt([['2026/27', '', 'USC', 'Kleinfeld', '', 'U18', ''], ['', 'Monat', 'Gesamtstunden', 'Trainings', 'Stunden', 'Trainings', 'Stunden']]),
    'Stammdaten': blatt([['Feld', 'Wert'], ['Familien- und Vorname', name]]),
    'Übermittlungen': blatt([['Jahr', 'Monat', 'Status']]) };
}
const S = trainerdatei('Ibertsberger Sebastian'), P = trainerdatei('Bammer Philipp'), J = trainerdatei('Zöschg Jakob');
// Basti hat Kleinfeld morgen und gestern 18–20 (zählt), Philipp hat U18 gestern schon 18–20 (andere Gruppe)
[plus(1), plus(-1), plus(3)].forEach(d => { S['Kleinfeld'].setze(grZeile(d), 2, 18 / 24); S['Kleinfeld'].setze(grZeile(d), 3, 20 / 24); S['Kleinfeld'].setze(grZeile(d), 4, 2 / 24); });
J['Kleinfeld'].setze(grZeile(plus(-1)), 2, 17 / 24); J['Kleinfeld'].setze(grZeile(plus(-1)), 3, 18 / 24);   // Jakob: anderes Training dort
// Philipp: Urlaub gestern (Personal Calender gespiegelt in H) → Assistenz zählt nur mit "Training trotzdem"
P['Kleinfeld'].setze(grZeile(plus(-1)), 8, 'Urlaub');

const T = ['Titel'], K = ['Kopf'];
const obmann = {
  'App-Benutzer': blatt([T, K,
    [true, 'Ibertsberger Sebastian', 'basti@example.org', 'Obmann, Trainer, Spieler', 'DATEI-S', '', '', false, 'Hobby Kraiwiesn'],
    [true, 'Bammer Philipp', 'philipp@example.org', 'Obmann, Trainer', 'DATEI-P', '', '', false, ''],
    [true, 'Huber Sepp', 'sepp@example.org', 'Spieler', '', '', '', false, 'Hobby Kraiwiesn']]),
  'App-Sitzungen': blatt([T, K]),
  'Trainer': blatt([['Status', 'Funktion', 'Rolle', 'Name', 'E-Mail', 'Datei-ID'],
    ['Aktiv', '', '', 'Ibertsberger Sebastian', '', 'DATEI-S'], ['Aktiv', '', '', 'Bammer Philipp', '', 'DATEI-P'],
    ['Aktiv', '', '', 'Zöschg Jakob', '', 'DATEI-J'], ['Aktiv', '', '', 'Ohne Datei', '', ''], ['Inaktiv', '', '', 'Alt Anna', '', 'X']]),
  'Termine': blatt([T, K,
    ['e1', plus(1), 'Mo', '18:00', '20:00', 'Kleinfeld', 'Kleinfeld', 'VS Eugendorf', 'VSE', 'Ibertsberger Sebastian', '', 'geplant', '', '', 'Regel', '', ''],
    ['e2', plus(-1), 'So', '18:00', '20:00', 'Kleinfeld', 'Kleinfeld', 'VS Eugendorf', 'VSE', 'Ibertsberger Sebastian', '', 'geplant', '', '', 'Regel', '', ''],
    ['e3', plus(3), 'Do', '18:00', '20:00', 'Kleinfeld', 'Kleinfeld', 'VS Eugendorf', 'VSE', 'Ibertsberger Sebastian', '', 'geplant', '', '', 'Regel', '', ''],
    ['k1', plus(2), 'Di', '19:00', '21:00', 'Hobby Kraiwiesn', 'Hobby Kraiwiesn', 'VS Kraiwiesen', 'VSK', 'Huber Sepp', '', 'geplant', '', '', 'Regel', '', ''],
    ['alt', plus(-30), 'Mo', '18:00', '20:00', 'Kleinfeld', 'Kleinfeld', 'VS Eugendorf', 'VSE', 'Ibertsberger Sebastian', '', 'geplant', '', '', 'Regel', '', '']]),
  'Trainings': blatt([[], [], ['Tag', 'Training', 'Beginn', 'Haupttrainer:in']]),
  'Sperren': blatt([T, K, [plus(5), 'MSE', '', '', 'Gemeinde', 'E-Mail: Gemeinde <g@example.org>, 01.12.2026', new Date()]]), 'Ferien': blatt([T, K]),
  'JK-Daten': blatt([['', 'Kader', 'Bezeichnung', 'Halle gesperrt'],
    [plus(-2).toLocaleDateString('de-AT', { day: '2-digit', month: '2-digit', year: 'numeric' }), 'Kleinfeld', 'Turnier Salzburg', ''],
    [plus(6).toLocaleDateString('de-AT', { day: '2-digit', month: '2-digit', year: 'numeric' }), 'U18', 'EUG2', ''],
    [plus(3).toLocaleDateString('de-AT', { day: '2-digit', month: '2-digit', year: 'numeric' }), '', '', 'VSE']]),
  'Memberlist Saison 26/27': blatt([['USC EUGENDORF'], [''], [''],
    ['Status', 'Klubraum', 'Vorname', 'Nachname', 'Jahrgang', 'Geburts datum', 'Kader', 'Mobilnummer', 'E-Mail', 'Ort', 'PLZ', 'Straße / Hausnummer', 'Sonder regelung', '1. · Sep–Feb', '2. · Mär–Aug', 'Camp angemeldet', 'Camp Anzahlung bezahlt', 'Camp Rest bezahlt', 'Mitglieds-ID', 'Anmeldung PDF'],
    ['Aktiv', true, 'Anna', 'Berger', 2014, '01.02.2014', 'Kleinfeld, U13', '0660 1', 'anna@example.org', 'Eugendorf', '5301', 'Weg 1', '', true, false, false, false, false, 'M0001', ''],
    ['Aktiv', true, 'Ben', 'Adam', 2013, '02.03.2013', 'Kleinfeld', '0660 2', 'ben@example.org', 'Eugendorf', '5301', 'Weg 2', '', false, false, false, false, false, 'M0002', ''],
    ['Aktiv', true, 'Cleo', 'Zeh', 2008, '03.04.2008', 'U18', '0660 3', 'anna@example.org', 'Salzburg', '5020', 'Weg 3', '', true, false, false, false, false, 'M0003', ''],
    ['Inaktiv', true, 'Dora', 'Alt', 2010, '', 'Kleinfeld', '', 'dora@example.org', '', '', '', '', false, false, false, false, false, 'M0004', ''],
    ['Aktiv', true, 'Emil', 'Ohne', 2015, '', '', '', '', '', '', '', '', false, false, false, false, false, 'M0005', '']]),
  'App-Einsätze': blatt([T, K]), 'App-Zusagen': blatt([T, K]),
};
const dateien = { 'DATEI-S': S, 'DATEI-P': P, 'DATEI-J': J };
const cache = new Map(), entwuerfe = [];
const ctx = {
  console, JSON, Date, Math, String, Number, parseInt, isNaN, Object, Array,
  CacheService: { getScriptCache: () => ({ get: k => cache.get(k) ?? null, put: (k, v) => cache.set(k, v), remove: k => cache.delete(k), removeAll: ks => ks.forEach(k => cache.delete(k)) }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty: () => {} }) },
  SpreadsheetApp: { flush() {}, openById: id => { const d = dateien[id] || (id === '19Y8WkWG_3q2gkTK2r_5xdyY40YGnw3jGu3Sb8MopUdc' ? obmann : null); if (!d) throw new Error('nicht da'); return { getSheetByName: n => d[n] || null, getSheets: () => Object.keys(d).map(n => Object.assign(d[n], { name: n })) }; } },
  Utilities: { DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 },
    computeDigest: (a, t) => [...crypto.createHash('sha256').update(t, 'utf8').digest()].map(b => b > 127 ? b - 256 : b),
    getUuid: () => crypto.randomUUID(),
    formatDate: (d, tz, f) => f === 'HH:mm' ? '12:00' : new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d) },
  GmailApp: { createDraft: (an, betreff, text, opt) => entwuerfe.push({ an, betreff, bcc: opt.bcc.split(',') }) },
  Session: { getEffectiveUser: () => ({ getEmail: () => 'verein@example.org' }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ t, setMimeType() { return this; } }) },
};
vm.createContext(ctx); vm.runInContext(src, ctx);
const call = a => JSON.parse(JSON.stringify(ctx.appVerarbeiten_(a)));
const sitzung = (email) => { const t = 'tok-' + email; obmann['App-Sitzungen'].appendRow([ctx.appHash_(t), email, new Date(), plus(10), new Date(), '']); return t; };
const basti = sitzung('basti@example.org'), philipp = sitzung('philipp@example.org'), sepp = sitzung('sepp@example.org');
const E = obmann['App-Einsätze'], Z = obmann['App-Zusagen'];
const eZ = id => E.z.findIndex(z => z && z[0] === id) + 1;
const termin = (r, id) => r.termine.concat(r.rueckblick || []).find(t => t.id === id);

const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const zeileVon = (blattObj, fn) => blattObj.z.findIndex(z => z && fn(z)) + 1;
const tmZ = id => zeileVon(obmann['Termine'], z => z[0] === id);

// ── Hallensperren ──
assert.strictEqual(call({ aktion: 'sperren', token: sepp }).fehler, 'ROLLE');
let r = call({ aktion: 'sperren', token: basti });
assert.ok(r.ok, JSON.stringify(r));
assert.strictEqual(r.sperren.length, 1); assert.ok(r.sperren[0].ausMail && !r.sperren[0].geprueft);
assert.deepStrictEqual(r.jahreskalender, [{ datum: iso(plus(3)), hallen: ['VSE'] }]);
// abhaken
const sp0 = r.sperren[0];
assert.ok(call({ aktion: 'sperrePruefen', token: basti, zeile: sp0.zeile, datum: sp0.datum, halle: sp0.halle, wert: true }).ok);
assert.ok(obmann['Sperren'].zelle(sp0.zeile, 6).startsWith('✓ geprüft (Sebastian) · E-Mail'));
r = call({ aktion: 'sperren', token: basti });
assert.ok(r.sperren[0].geprueft && r.sperren[0].quelle.startsWith('E-Mail'));
assert.ok(call({ aktion: 'sperrePruefen', token: basti, zeile: sp0.zeile, datum: sp0.datum, halle: sp0.halle, wert: false }).ok);
assert.ok(obmann['Sperren'].zelle(sp0.zeile, 6).startsWith('E-Mail'));
// neue Sperre VSE morgen 17:00–19:00 → Kleinfeld 18–20 (VSE) entfällt
assert.strictEqual(call({ aktion: 'sperreSpeichern', token: basti, datum: iso(plus(1)), hallen: ['VSE'], von: '19:00', bis: '17:00' }).fehler, 'EINGABE');
assert.strictEqual(call({ aktion: 'sperreSpeichern', token: basti, datum: iso(plus(1)), hallen: [] }).fehler, 'EINGABE');
r = call({ aktion: 'sperreSpeichern', token: basti, datum: iso(plus(1)), hallen: ['VSE', 'MSE'], von: '17:00', bis: '19:00', grund: 'Elternabend' });
assert.ok(r.ok && /1 Termin/.test(r.text), JSON.stringify(r));
assert.strictEqual(obmann['Termine'].zelle(tmZ('e1'), 12), 'entfällt');
assert.strictEqual(obmann['Termine'].zelle(tmZ('e1'), 13), 'Sperre VSE 17:00–19:00: Elternabend');
// Zeit begrenzen: nur bis 18:00 → Kleinfeld (18–20) wieder geplant
r = call({ aktion: 'sperren', token: basti });
const neu = r.sperren.find(s => s.datum === iso(plus(1)) && s.halle === 'VSE');
assert.ok(neu.geprueft, 'in der App angelegt = geprüft');
r = call({ aktion: 'sperreSpeichern', token: basti, zeile: neu.zeile, altDatum: neu.datum, altHalle: 'VSE', datum: neu.datum, hallen: ['VSE'], von: '15:00', bis: '18:00', grund: 'Elternabend' });
assert.ok(r.ok, JSON.stringify(r));
assert.strictEqual(obmann['Termine'].zelle(tmZ('e1'), 12), 'geplant'); assert.strictEqual(obmann['Termine'].zelle(tmZ('e1'), 13), '');
// ganztägig → wieder entfällt; löschen → geplant
call({ aktion: 'sperreSpeichern', token: basti, zeile: neu.zeile, altDatum: neu.datum, altHalle: 'VSE', datum: neu.datum, hallen: ['VSE'], von: '', bis: '', grund: '' });
assert.strictEqual(obmann['Termine'].zelle(tmZ('e1'), 13), 'Sperre VSE');
assert.strictEqual(call({ aktion: 'sperreLoeschen', token: basti, zeile: neu.zeile, datum: neu.datum, halle: 'MSE' }).fehler, 'EINGABE', 'Prüfung Datum/Halle');
assert.ok(call({ aktion: 'sperreLoeschen', token: basti, zeile: neu.zeile, datum: neu.datum, halle: 'VSE' }).ok);
assert.strictEqual(obmann['Termine'].zelle(tmZ('e1'), 12), 'geplant');
// manuell geänderte Termine bleiben unberührt
obmann['Termine'].setze(tmZ('e1'), 16, 'Jemand');
call({ aktion: 'sperreSpeichern', token: basti, datum: iso(plus(1)), hallen: ['VSE'] });
assert.strictEqual(obmann['Termine'].zelle(tmZ('e1'), 12), 'geplant', '„geändert von“ gesetzt → bleibt');
obmann['Termine'].setze(tmZ('e1'), 16, '');

// ── Turniertage ──
r = call({ aktion: 'termine', token: basti });
const tu = r.rueckblick.find(t => t.typ === 'turnier');
assert.ok(tu && tu.kannAbsolviert && tu.kader === 'Kleinfeld' && tu.training === 'Turnier: Turnier Salzburg', JSON.stringify(tu));
assert.ok(!r.termine.some(t => t.typ === 'turnier'), 'U18-Turnier gehört nicht Basti');
assert.ok(call({ aktion: 'termine', token: basti, alle: true }).termine.some(t => t.typ === 'turnier' && t.kader === 'U18'), 'Obmann sieht alle Turniere');
assert.strictEqual(call({ aktion: 'turnierAbsolviert', token: philipp, id: tu.id, absolviert: true }).fehler, 'ROLLE');
const tuU18 = 'T|' + iso(plus(6)) + '|U18';
r = call({ aktion: 'turnierAbsolviert', token: basti, id: tu.id, absolviert: true, namen: ['Bammer Philipp'] });
assert.ok(r.ok, JSON.stringify(r));
const pcz = pcZeile(plus(-2));
assert.strictEqual(S['Personal Calender'].zelle(pcz, 3), 'Turnier: Turnier Salzburg (Kleinfeld)');
assert.strictEqual(P['Personal Calender'].zelle(pcz, 3), 'Turnier: Turnier Salzburg (Kleinfeld)', 'Assistenz bekommt Turniertag');
r = call({ aktion: 'termine', token: basti, alle: true });
const tuO = r.rueckblick.find(t => t.id === tu.id);
assert.strictEqual(tuO.gefuehrtVon, 'Ibertsberger Sebastian'); assert.deepStrictEqual(tuO.assistenz, ['Bammer Philipp']);
// Philipp abwählen, Jakob (hat schon Text dort) dazu → Jakob bleibt unverändert
J['Personal Calender'].setze(pcz, 3, 'eigener Eintrag');
r = call({ aktion: 'turnierAbsolviert', token: basti, id: tu.id, absolviert: true, namen: ['Zöschg Jakob'] });
assert.ok(r.ok);
assert.strictEqual(P['Personal Calender'].zelle(pcz, 3), ''); assert.strictEqual(J['Personal Calender'].zelle(pcz, 3), 'eigener Eintrag');
// zurücknehmen
assert.ok(call({ aktion: 'turnierAbsolviert', token: basti, id: tu.id, absolviert: false }).ok);
assert.strictEqual(S['Personal Calender'].zelle(pcz, 3), ''); assert.strictEqual(J['Personal Calender'].zelle(pcz, 3), 'eigener Eintrag');
assert.strictEqual(call({ aktion: 'turnierAbsolviert', token: basti, id: 'T|2020-01-01|Kleinfeld', absolviert: true }).fehler, 'EINGABE');

// ── Mitglieder ──
r = call({ aktion: 'mitglieder', token: basti });
assert.ok(r.ok && r.obmann, JSON.stringify(r));
assert.deepStrictEqual(r.kaderListe, [{ name: 'Kleinfeld', anzahl: 2 }, { name: 'U13', anzahl: 1 }, { name: 'U18', anzahl: 1 }], 'nur aktive');
assert.strictEqual(r.ohneKader, 1);
r = call({ aktion: 'mitglieder', token: basti, kader: 'Kleinfeld' });
assert.deepStrictEqual(r.mitglieder.map(m => m.nachname), ['Adam', 'Berger']);
assert.strictEqual(r.mitglieder[1].email, 'anna@example.org'); assert.strictEqual(r.mitglieder[1].sem1, true);
// Trainer-Ansicht: nur eigene Kader, nur erlaubte Felder
r = call({ aktion: 'mitglieder', token: basti, ansicht: 'trainer' });
assert.ok(!r.obmann); assert.deepStrictEqual(r.kaderListe.map(k => k.name), ['Kleinfeld']);
r = call({ aktion: 'mitglieder', token: basti, ansicht: 'trainer', kader: 'Kleinfeld' });
r.mitglieder.forEach(m => assert.strictEqual('ohneMail' in m, !m.kopf, 'ohneMail nur ohne Zugang'));   // 0.9.107
assert.ok(r.mitglieder.every(m => !('email' in m)), 'Trainer:innen sehen die E-Mail nicht');
assert.deepStrictEqual(Object.keys(r.mitglieder[0]).filter(k => k !== 'ohneMail').sort(), ['geburtsdatum', 'id', 'jahrgang', 'kader', 'kopf', 'mobil', 'nachname', 'vorname']);   // 0.9.34: kopf (Profilbild)
assert.strictEqual(call({ aktion: 'mitglieder', token: basti, ansicht: 'trainer', kader: 'U18' }).fehler, 'ROLLE');
assert.strictEqual(call({ aktion: 'mitglieder', token: sepp }).fehler, 'ROLLE');
// bezahlt
const ml = obmann['Memberlist Saison 26/27'];
assert.strictEqual(call({ aktion: 'mitgliedBezahlt', token: basti, zeile: 6, id: 'M0001', feld: 'sem2', wert: true }).fehler, 'EINGABE', 'falsche Zeile');
assert.ok(call({ aktion: 'mitgliedBezahlt', token: basti, zeile: 5, id: 'M0001', feld: 'sem2', wert: true }).ok);
assert.strictEqual(ml.zelle(5, 15), true);
assert.strictEqual(call({ aktion: 'mitgliedBezahlt', token: philipp, zeile: 5, id: 'M0001', feld: 'camp', wert: true }).fehler, 'EINGABE');
// 0.9.10: Mitglied bearbeiten (Obmann)
r = call({ aktion: 'mitglieder', token: basti });
assert.ok(r.kaderAlle.includes('Kleinfeld') && r.kaderAlle.includes('U18') && r.kaderAlle.includes('U13'), JSON.stringify(r.kaderAlle));
const ben = { aktion: 'mitgliedSpeichern', token: basti, zeile: 6, id: 'M0002', vorname: 'Ben', nachname: 'Adam', geburtsdatum: '2013-03-02', mobil: '0660 2',
  email: 'ben@example.org', strasse: 'Weg 2', plz: '5301', ort: 'Eugendorf', status: 'Aktiv', kader: ['Kleinfeld'] };
r = call(ben); assert.ok(r.ok, JSON.stringify(r)); assert.deepStrictEqual(r.geaendert, [], 'nichts geändert: ' + JSON.stringify(r));
r = call(Object.assign({}, ben, { kader: ['Kleinfeld', 'U18'], ort: 'Seekirchen' }));
assert.ok(r.ok, JSON.stringify(r)); assert.deepStrictEqual(r.geaendert.sort(), ['Kader', 'Ort']);
assert.strictEqual(ml.zelle(6, 7), 'Kleinfeld, U18'); assert.strictEqual(ml.zelle(6, 10), 'Seekirchen');
r = call(Object.assign({}, ben, { geburtsdatum: '2013-03-05', mobil: '0664 1234567' }));
assert.ok(r.ok && r.geaendert.includes('Geburtsdatum') && r.geaendert.includes('Jahrgang') === false && r.geaendert.includes('Telefon'), JSON.stringify(r));
assert.strictEqual(ml.zelle(6, 8), "'+436641234567"); assert.ok(ml.zelle(6, 6) instanceof Date);
assert.strictEqual(call(Object.assign({}, ben, { zeile: 5 })).fehler, 'EINGABE', 'falsche Zeile');
assert.strictEqual(call(Object.assign({}, ben, { email: 'kaputt' })).fehler, 'EINGABE');
assert.strictEqual(call(Object.assign({}, ben, { geburtsdatum: '2099-01-01' })).fehler, 'EINGABE');
assert.strictEqual(call(Object.assign({}, ben, { vorname: '' })).fehler, 'EINGABE');
assert.strictEqual(call(Object.assign({}, ben, { token: sepp })).fehler, 'ROLLE');
assert.strictEqual(call(Object.assign({}, ben, { mobil: '12' })).fehler, 'EINGABE', 'geänderte, ungültige Nummer');
// Kader/E-Mail ziehen den App-Zugang nach
const ab = obmann['App-Benutzer']; ab.z.push([true, 'Adam Ben', 'ben@example.org', 'Spieler', '', '', '', false, 'Kleinfeld', 'M0002']);
const benZ = ab.z.length;
r = call(Object.assign({}, ben, { mobil: "'+436641234567", geburtsdatum: '2013-03-05', ort: 'Seekirchen', kader: ['U18'], email: 'ben.neu@example.org' }));
assert.ok(r.ok && /umgestellt/.test(r.text), JSON.stringify(r));
assert.strictEqual(ab.zelle(benZ, 3), 'ben.neu@example.org'); assert.strictEqual(ab.zelle(benZ, 9), 'U18');
r = call(Object.assign({}, ben, { mobil: "'+436641234567", geburtsdatum: '2013-03-05', ort: 'Seekirchen', kader: ['U18'], email: 'philipp@example.org' }));
assert.ok(r.ok && /gibt es schon/.test(r.text), JSON.stringify(r)); assert.strictEqual(ab.zelle(benZ, 3), 'ben.neu@example.org');
ab.z.pop(); ml.setze(6, 9, 'ben@example.org');
ml.setze(6, 8, '0660 2'); ml.setze(6, 6, '02.03.2013'); ml.setze(6, 7, 'Kleinfeld'); ml.setze(6, 10, 'Eugendorf');
r = call(ben); assert.deepStrictEqual(r.geaendert, [], 'unsauberes Alt-Telefon bleibt erlaubt, wenn unverändert');

// ── Verteiler ──
r = call({ aktion: 'verteiler', token: basti });
assert.deepStrictEqual(r.verteiler.find(v => v.kader === 'all Members'), { kader: 'all Members', mitglieder: 3, mitMail: 2 }, 'doppelte Adresse einmal, ohne Mail mitgezählt');
assert.strictEqual(call({ aktion: 'verteilerEntwurf', token: basti, kader: 'Kleinfeld', betreff: '' }).fehler, 'EINGABE');
r = call({ aktion: 'verteilerEntwurf', token: basti, kader: 'Kleinfeld', betreff: 'Training', text: 'Hallo' });
assert.ok(r.ok, JSON.stringify(r));
assert.deepStrictEqual(entwuerfe[0], { an: 'verein@example.org', betreff: 'Training', bcc: ['anna@example.org', 'ben@example.org'] });
assert.strictEqual(call({ aktion: 'verteilerEntwurf', token: sepp, kader: 'Kleinfeld', betreff: 'x' }).fehler, 'ROLLE');

console.log('Backend 0.7.0 (Sperren, Turniere, Mitglieder, Verteiler): alle Prüfungen bestanden');
