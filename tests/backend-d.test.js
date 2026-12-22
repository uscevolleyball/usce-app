// Aufruf: node tests/backend-d.test.js backend/App.gs backend/Verein.gs
// 0.6.0: Vertretung, Assistenz (Stunden in fremder Trainerdatei), Spieler:innen mit Zu-/Absage, Kraiwiesen-Verantwortliche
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
    ['Aktiv', '', '', 'Zöschg Jakob', '', 'DATEI-J'], ['Aktiv', '', '', 'Ohne Datei', '', ''], ['Aktiv', 'Kassier', '---', 'Kassa Karl', '', ''], ['Aktiv', '', 'Übungsleiter', 'Vierte Vera', '', ''], ['Inaktiv', '', '', 'Alt Anna', '', 'X']]),
  'Termine': blatt([T, K,
    ['e1', plus(1), 'Mo', '18:00', '20:00', 'Kleinfeld', 'Kleinfeld', 'VS Eugendorf', 'VSE', 'Ibertsberger Sebastian', '', 'geplant', '', '', 'Regel', '', ''],
    ['e2', plus(-1), 'So', '18:00', '20:00', 'Kleinfeld', 'Kleinfeld', 'VS Eugendorf', 'VSE', 'Ibertsberger Sebastian', '', 'geplant', '', '', 'Regel', '', ''],
    ['e3', plus(3), 'Do', '18:00', '20:00', 'Kleinfeld', 'Kleinfeld', 'VS Eugendorf', 'VSE', 'Ibertsberger Sebastian', '', 'geplant', '', '', 'Regel', '', ''],
    ['k1', plus(2), 'Di', '19:00', '21:00', 'Hobby Kraiwiesn', 'Hobby Kraiwiesn', 'VS Kraiwiesen', 'VSK', 'Huber Sepp', '', 'geplant', '', '', 'Regel', '', ''],
    ['alt', plus(-30), 'Mo', '18:00', '20:00', 'Kleinfeld', 'Kleinfeld', 'VS Eugendorf', 'VSE', 'Ibertsberger Sebastian', '', 'geplant', '', '', 'Regel', '', ''],
    ['p3', plus(3), 'Do', '19:00', '21:00', 'U18', 'U18', 'MS Eugendorf', 'MSE', 'Bammer Philipp', '', 'geplant', '', '', 'Regel', '', '']]),
  'Trainings': blatt([[], [], ['Tag', 'Training', 'Beginn', 'Haupttrainer:in', '2.Trainer:in'], ['Do', 'Kleinfeld', '18:00', 'Ibertsberger Sebastian', 'Zöschg Jakob']]),
  'Sperren': blatt([T, K]), 'Ferien': blatt([T, K]),
  'App-Einsätze': blatt([T, K]), 'App-Zusagen': blatt([T, K]),
};
const dateien = { 'DATEI-S': S, 'DATEI-P': P, 'DATEI-J': J };
const cache = new Map(), props = {};
const ctx = {
  console, JSON, Date, Math, String, Number, parseInt, isNaN, Object, Array,
  CacheService: { getScriptCache: () => ({ get: k => cache.get(k) ?? null, put: (k, v) => cache.set(k, v), remove: k => cache.delete(k), removeAll: ks => ks.forEach(k => cache.delete(k)) }) },
  SpreadsheetApp: { flush() {}, openById: id => { const d = dateien[id] || (id === '19Y8WkWG_3q2gkTK2r_5xdyY40YGnw3jGu3Sb8MopUdc' ? obmann : null); if (!d) throw new Error('nicht da'); return { getSheetByName: n => d[n] || null }; } },
  Utilities: { DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 },
    computeDigest: (a, t) => [...crypto.createHash('sha256').update(t, 'utf8').digest()].map(b => b > 127 ? b - 256 : b),
    getUuid: () => crypto.randomUUID(),
    formatDate: (d, tz, f) => f === 'HH:mm' ? '12:00' : new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty(k, v) { props[k] = v; }, deleteProperty(k) { delete props[k]; } }) }, Logger: { log() {} },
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

// ── Profil und Rollen ──
let r = call({ aktion: 'ich', token: basti });
assert.deepStrictEqual(r.benutzer.rollen, ['obmann', 'trainer', 'spieler']);
assert.deepStrictEqual(r.benutzer.spielt, ['Hobby Kraiwiesn']);

// ── Trainer-Ansicht: Flags, Rückblick, Trainerliste ──
r = call({ aktion: 'termine', token: basti });
assert.ok(r.ok, JSON.stringify(r));
assert.deepStrictEqual(r.trainerListe, ['Bammer Philipp', 'Ibertsberger Sebastian', 'Kassa Karl', 'Ohne Datei', 'Vierte Vera', 'Zöschg Jakob'], 'nur aktive');
assert.ok(termin(r, 'e1').kannErsatz && termin(r, 'e1').kannAbsagen && !termin(r, 'e1').kannAssistenz);
assert.ok(termin(r, 'e2').vergangen && termin(r, 'e2').kannAssistenz, 'gestern: Assistenz eintragen');
assert.ok(!termin(r, 'alt'), 'älter als 14 Tage nicht im Rückblick');
assert.ok(!termin(r, 'k1'), 'Kraiwiesen ist in der Trainer-Ansicht nicht meins');

// ── Vertretung ──
assert.strictEqual(call({ aktion: 'terminErsatz', token: sepp, id: 'e1', ersatz: 'Zöschg Jakob' }).fehler, 'ROLLE', 'Spieler nicht');
assert.strictEqual(call({ aktion: 'terminErsatz', token: basti, id: 'e1', ersatz: 'Erfunden' }).fehler, 'EINGABE');
assert.strictEqual(call({ aktion: 'terminErsatz', token: basti, id: 'e1', ersatz: 'Alt Anna' }).fehler, 'EINGABE', 'inaktiv');
assert.ok(termin(call({ aktion: 'termine', token: basti }), 'e2').kannErsatz, '0.9.7: Vertretung auch rückwirkend');
r = call({ aktion: 'terminErsatz', token: basti, id: 'e1', ersatz: 'bammer philipp' });
assert.ok(r.ok, JSON.stringify(r));
const z1 = grZeile(plus(1));
assert.strictEqual(P['Kleinfeld'].zelle(z1, 2), 18 / 24, 'Stunden bei Philipp im Gruppenblatt der Hauptdatei');
assert.strictEqual(P['Kleinfeld'].zelle(z1, 3), 20 / 24);
assert.ok(String(S['Personal Calender'].zelle(pcZeile(plus(1)), 4)).startsWith('Vertretung: Kleinfeld – Bammer Philipp'));
assert.strictEqual(E.zelle(3, 1), 'e1'); assert.strictEqual(E.zelle(3, 5), 'Bammer Philipp');
assert.strictEqual(obmann['Termine'].zelle(3, 16), 'Ibertsberger Sebastian', 'geändert von → Zeile bleibt bei TermineErzeugen');
r = call({ aktion: 'termine', token: basti });
assert.strictEqual(termin(r, 'e1').gefuehrtVon, 'Bammer Philipp');
assert.ok(!termin(r, 'e1').kannAbsagen && termin(r, 'e1').kannErsatzEntfernen);
assert.strictEqual(call({ aktion: 'terminAbsagen', token: basti, id: 'e1', grund: 'x' }).fehler, 'STATUS', 'erst Vertretung entfernen');
r = call({ aktion: 'termine', token: philipp });
assert.strictEqual(termin(r, 'e1').grundAnzeige, 'ersatz', 'Vertretung sieht den Termin');
// Wechsel auf Jakob: Philipps Stunden weg, Jakobs dazu
assert.ok(call({ aktion: 'terminErsatz', token: basti, id: 'e1', ersatz: 'Zöschg Jakob' }).ok);
assert.strictEqual(P['Kleinfeld'].zelle(z1, 2), ''); assert.strictEqual(J['Kleinfeld'].zelle(z1, 2), 18 / 24);
assert.ok(S['Personal Calender'].zelle(pcZeile(plus(1)), 4).endsWith('Zöschg Jakob') && !S['Personal Calender'].zelle(pcZeile(plus(1)), 4).includes('Philipp'));
// Ohne Datei: wird eingetragen, mit Hinweis
r = call({ aktion: 'terminErsatz', token: basti, id: 'e3', ersatz: 'Ohne Datei' });
assert.ok(r.ok && /keine Trainerdatei/.test(r.text), r.text);
// Entfernen
r = call({ aktion: 'ersatzEntfernen', token: basti, id: 'e1' });
assert.ok(r.ok, JSON.stringify(r));
assert.strictEqual(J['Kleinfeld'].zelle(z1, 2), ''); assert.strictEqual(S['Personal Calender'].zelle(pcZeile(plus(1)), 4), '');
assert.strictEqual(E.zelle(3, 5), ''); assert.strictEqual(obmann['Termine'].zelle(3, 16), '');
assert.strictEqual(call({ aktion: 'ersatzEntfernen', token: basti, id: 'e1' }).fehler, 'STATUS');

// ── Assistenz ──
assert.strictEqual(call({ aktion: 'assistenz', token: basti, id: 'e1', namen: ['Bammer Philipp'] }).fehler, 'ZU_FRUEH', 'erst ab Beginn');
assert.strictEqual(call({ aktion: 'assistenz', token: philipp, id: 'e2', namen: ['Zöschg Jakob'] }).fehler, 'ROLLE', 'nur wer geführt hat');
assert.strictEqual(call({ aktion: 'assistenz', token: basti, id: 'e2', namen: ['Bammer Philipp', 'Zöschg Jakob', 'Ohne Datei', 'Vierte Vera'] }).fehler, 'EINGABE', 'max 3');
assert.strictEqual(call({ aktion: 'assistenz', token: basti, id: 'e2', namen: ['Ibertsberger Sebastian'] }).fehler, 'EINGABE', 'nicht sich selbst');
assert.strictEqual(call({ aktion: 'assistenz', token: basti, id: 'alt', namen: ['Bammer Philipp'] }).fehler, 'STATUS', 'zu weit zurück');
const z2 = grZeile(plus(-1));
r = call({ aktion: 'assistenz', token: basti, id: 'e2', namen: ['Bammer Philipp', 'Zöschg Jakob'] });
assert.ok(r.ok, JSON.stringify(r));
assert.strictEqual(P['Kleinfeld'].zelle(z2, 2), 18 / 24, 'Philipp freigeschaltet');
assert.strictEqual(P['Kleinfeld'].zelle(z2, 10), true, 'Urlaub an dem Tag → Training trotzdem');
assert.ok(/Zöschg Jakob nicht eingetragen \(Kleinfeld hat dort schon 17:00–18:00\)/.test(r.text), r.text);
assert.strictEqual(J['Kleinfeld'].zelle(z2, 2), 17 / 24, 'fremdes Training nicht überschrieben');
assert.strictEqual(E.zelle(eZ('e2'), 6), 'Bammer Philipp'); assert.strictEqual(E.zelle(eZ('e2'), 7), 'Zöschg Jakob');
r = call({ aktion: 'termine', token: basti, alle: true });
assert.deepStrictEqual(termin(r, 'e2').assistenz, ['Bammer Philipp', 'Zöschg Jakob'], 'Obmann sieht Assistenz im Rückblick');
r = call({ aktion: 'termine', token: philipp });
assert.strictEqual(termin(r, 'e2').grundAnzeige, 'assistenz', 'Assistenz sieht den Termin im Rückblick');
// Haken bei Philipp weg → seine Stunden wieder weg, J-Haken auch
assert.ok(call({ aktion: 'assistenz', token: basti, id: 'e2', namen: ['Zöschg Jakob'] }).ok);
assert.strictEqual(P['Kleinfeld'].zelle(z2, 2), ''); assert.strictEqual(P['Kleinfeld'].zelle(z2, 10), false);
assert.strictEqual(E.zelle(eZ('e2'), 6), 'Zöschg Jakob'); assert.strictEqual(E.zelle(eZ('e2'), 7), '');
// Gesperrter Monat bei der Assistenz → eingetragen, Stunden mit Hinweis nicht
P['Übermittlungen'].appendRow([plus(-1).getFullYear(), plus(-1).getMonth() + 1, 'übermittelt']);
r = call({ aktion: 'assistenz', token: basti, id: 'e2', namen: ['Zöschg Jakob', 'Bammer Philipp'] });
assert.ok(r.ok && /Monat ist bereits übermittelt/.test(r.text), r.text);
assert.strictEqual(P['Kleinfeld'].zelle(z2, 2), '');
P['Übermittlungen'].z.pop();

// ── Spieler:in ──
r = call({ aktion: 'termine', token: sepp, spieler: true });
assert.ok(r.ok && r.spieler, JSON.stringify(r));
assert.deepStrictEqual(r.termine.map(t => t.id), ['k1']);
const k1 = termin(r, 'k1');
assert.ok(k1.kannZusagen && k1.kannAbsagen, 'Sepp ist verantwortlich (Haupttrainer-Spalte) → darf absagen');
assert.strictEqual(k1.trainer[0].funktion, 'Verantwortlich 🔑');
assert.ok(k1.trainerKoepfe && Object.values(k1.trainerKoepfe).some(p => /^[0-9a-f]{24}$/.test(p.k) && p.n), '0.9.18: Trainer-Köpfe mit Schlüssel-Hash + Name ' + JSON.stringify(k1.trainerKoepfe));
assert.ok(!k1.kannErsatz && !k1.kannAssistenz);
assert.strictEqual(call({ aktion: 'zusage', token: philipp, id: 'k1', antwort: 'zu' }).fehler, 'ROLLE');
assert.strictEqual(call({ aktion: 'zusage', token: basti, id: 'e1', antwort: 'zu' }).fehler, 'ROLLE', 'Gruppe nicht gewählt');
assert.ok(call({ aktion: 'zusage', token: basti, id: 'k1', antwort: 'zu', kommentar: 'komme später' }).ok);
assert.ok(call({ aktion: 'zusage', token: sepp, id: 'k1', antwort: 'ab' }).ok);
assert.ok(call({ aktion: 'zusage', token: basti, id: 'k1', antwort: 'ab' }).ok, 'ändern überschreibt');
assert.strictEqual(Z.getLastRow(), 4, 'eine Zeile je Person');
r = call({ aktion: 'termine', token: basti, spieler: true });
assert.strictEqual(termin(r, 'k1').meineAntwort, 'ab');
assert.deepStrictEqual(termin(r, 'k1').zusagen.ab, ['Ibertsberger Sebastian', 'Huber Sepp']);
assert.ok(!termin(r, 'k1').kannAbsagen, 'Basti spielt nur, ist nicht verantwortlich');
assert.ok(!r.trainerListe, 'Spieler-Ansicht ohne Trainerliste');
assert.ok(call({ aktion: 'zusage', token: basti, id: 'k1', antwort: '' }).ok);
r = call({ aktion: 'termine', token: basti, spieler: true });
assert.strictEqual(termin(r, 'k1').meineAntwort, '');
// Verantwortliche:r sagt das Kraiwiesen-Training ab (ohne Trainerdatei)
r = call({ aktion: 'terminAbsagen', token: sepp, id: 'k1', grund: 'Halle zu', ausfall: true });
assert.ok(r.ok, JSON.stringify(r));
assert.strictEqual(obmann['Termine'].zelle(6, 12), 'abgesagt');
assert.strictEqual(call({ aktion: 'zusage', token: basti, id: 'k1', antwort: 'zu' }).fehler, 'STATUS');
assert.ok(call({ aktion: 'terminZuruecknehmen', token: sepp, id: 'k1' }).ok);
// Spieler-Auswahl speichern (nur bekannte Gruppen), Trainer-Auswahl bleibt
r = call({ aktion: 'einstellungen', token: basti, spielt: ['Hobby Kraiwiesn', 'Erfunden'] });
assert.deepStrictEqual(r.auswahl, { kader: [], coTrainings: false, spielt: ['Hobby Kraiwiesn'] });
assert.strictEqual(obmann['App-Benutzer'].zelle(3, 9), 'Hobby Kraiwiesn');

// 0.9.7: Obmann ändert die Haupttrainer:in eines Trainings (auch vergangen); Ausfall in der Datei der Haupttrainer:in
r = call({ aktion: 'termine', token: philipp, alle: true });
assert.ok(termin(r, 'e2').kannErsatz && termin(r, 'e2').vergangen, 'Obmann darf auch vergangene');
assert.ok(!termin(call({ aktion: 'termine', token: philipp }), 'e2') || !termin(call({ aktion: 'termine', token: philipp }), 'e2').kannErsatz, 'in der Trainer-Ansicht nicht für fremde Trainings');
r = call({ aktion: 'terminErsatz', token: philipp, id: 'e2', ersatz: 'Zöschg Jakob' });
assert.ok(r.ok && /statt Ibertsberger Sebastian/.test(r.text), JSON.stringify(r));
assert.ok(String(S['Personal Calender'].zelle(pcZeile(plus(-1)), 4)).startsWith('Vertretung: Kleinfeld – Zöschg Jakob'), 'Ausfall bei der Haupttrainer:in');
assert.strictEqual(termin(call({ aktion: 'termine', token: philipp, alle: true }), 'e2').gefuehrtVon, 'Zöschg Jakob');
assert.ok(call({ aktion: 'ersatzEntfernen', token: philipp, id: 'e2' }).ok, 'Obmann nimmt Vertretung zurück');
assert.strictEqual(call({ aktion: 'terminErsatz', token: sepp, id: 'e2', ersatz: 'Zöschg Jakob' }).fehler, 'ROLLE');

// ── 0.9.53: 2. Trainer:in ──
const zt = (token, id, name) => call({ aktion: 'zweitTrainer', token, id, name }), z3 = grZeile(plus(3)), pc3 = pcZeile(plus(3));
const e3 = () => termin(call({ aktion: 'termine', token: basti }), 'e3');
let t3 = e3(); if (t3.gefuehrtVon) { assert.ok(call({ aktion: 'ersatzEntfernen', token: basti, id: 'e3' }).ok); t3 = e3(); }
assert.strictEqual(t3.zweit, '', 'nichts voreingestellt'); assert.strictEqual(t3.zweitGeplant, 'Zöschg Jakob', 'Plan nur als Hinweis'); assert.ok(t3.kannZweit); assert.deepStrictEqual(t3.belegt, { 'Bammer Philipp': 'U18' }, 'leitet gleichzeitig');
r = call({ aktion: 'termine', token: basti }); assert.ok(/^[0-9a-f]{24}$/.test(r.trainerKoepfe['Bammer Philipp'].k), 'Köpfe für die Auswahl');
assert.strictEqual(zt(sepp, 'e3', 'Ohne Datei').fehler, 'ROLLE'); assert.strictEqual(zt(basti, 'e3', 'Erfunden').fehler, 'EINGABE');
assert.ok(/leitet dieses Training/.test(zt(basti, 'e3', 'Ibertsberger Sebastian').text));
assert.ok(!zt(basti, 'k1', 'Zöschg Jakob').ok, 'Kraiwiesen nicht');
J['Kleinfeld'].setze(z3, 2, 18 / 24); J['Kleinfeld'].setze(z3, 3, 20 / 24); J['Kleinfeld'].setze(z3, 4, 2 / 24);   // steht laut Plan schon in seiner Datei
// Geplanten eintragen: steht da, Trainerdatei unberührt; wieder herausnehmen ändert auch nichts
r = zt(basti, 'e3', 'zöschg jakob'); assert.ok(r.ok, JSON.stringify(r)); assert.strictEqual(e3().zweit, 'Zöschg Jakob'); assert.strictEqual(E.zelle(eZ('e3'), 11), 'Zöschg Jakob'); assert.strictEqual(J['Personal Calender'].zelle(pc3, 4), ''); assert.strictEqual(J['Kleinfeld'].zelle(z3, 2), 18 / 24);
r = zt(basti, 'e3', ''); assert.ok(r.ok && /entfernt/.test(r.text)); assert.strictEqual(e3().zweit, ''); assert.strictEqual(J['Personal Calender'].zelle(pc3, 4), '', 'herausnehmen = kein Ausfall'); assert.strictEqual(J['Kleinfeld'].zelle(z3, 2), 18 / 24, 'eigene Stunden bleiben');
// Jede:r wählbar, auch wer zeitgleich leitet – mit Hinweis; der Geplante bekommt den Ausfall, beim Zurücknehmen ist er weg
r = zt(basti, 'e3', 'Bammer Philipp'); assert.ok(r.ok && /Achtung: Bammer Philipp leitet zur selben Zeit U18/.test(r.text), JSON.stringify(r)); assert.strictEqual(e3().zweit, 'Bammer Philipp');
assert.ok(/2\. Trainer:in: Kleinfeld – Bammer Philipp/.test(J['Personal Calender'].zelle(pc3, 4)), 'Ausfall beim ersetzten Geplanten');
assert.ok(zt(basti, 'e3', '').ok); assert.strictEqual(J['Personal Calender'].zelle(pc3, 4), '', 'Ausfall wieder weg'); assert.strictEqual(P['Kleinfeld'].zelle(z3, 2), '', 'Stunden wieder weg');
// Altbestand 0.9.53 („–“ = bewusst niemand, Ausfall vermerkt): bleibt leer; Geplanten wieder eintragen nimmt den Ausfall zurück
E.setze(eZ('e3'), 11, '–'); J['Personal Calender'].setze(pc3, 4, '2. Trainer:in: Kleinfeld – entfällt'); cache.clear && cache.clear(); t3 = e3(); assert.strictEqual(t3.zweit, ''); assert.strictEqual(t3.zweitGeplant, '');
assert.ok(zt(basti, 'e3', 'Zöschg Jakob').ok); assert.strictEqual(J['Personal Calender'].zelle(pc3, 4), ''); assert.strictEqual(e3().zweit, 'Zöschg Jakob');
// Anderer 2. Trainer bekommt die Stunden, beim Entfernen sind sie wieder weg (e1: laut Plan niemand)
const z1b = grZeile(plus(1)); assert.strictEqual(P['Kleinfeld'].zelle(z1b, 2), '');
assert.ok(zt(basti, 'e1', 'Bammer Philipp').ok); assert.strictEqual(P['Kleinfeld'].zelle(z1b, 2), 18 / 24); assert.strictEqual(termin(call({ aktion: 'termine', token: basti }), 'e1').zweit, 'Bammer Philipp');
assert.ok(zt(philipp, 'e1', 'Zöschg Jakob').ok, 'Obmann darf auch'); assert.strictEqual(P['Kleinfeld'].zelle(z1b, 2), ''); assert.strictEqual(J['Kleinfeld'].zelle(z1b, 2), 18 / 24);
assert.ok(zt(basti, 'e1', '').ok); assert.strictEqual(J['Kleinfeld'].zelle(z1b, 2), '');
// Eingetragener 2. Trainer übernimmt als Ersatz → seine Stelle ist frei und er steht nicht doppelt da
assert.ok(call({ aktion: 'terminErsatz', token: basti, id: 'e3', ersatz: 'Zöschg Jakob' }).ok); t3 = e3(); assert.strictEqual(t3.gefuehrtVon, 'Zöschg Jakob'); assert.strictEqual(t3.zweit, ''); assert.ok(!t3.trainer.some(x => x.funktion === '2. Trainer:in'));
assert.ok(call({ aktion: 'ersatzEntfernen', token: basti, id: 'e3' }).ok); t3 = e3(); assert.strictEqual(t3.zweit, ''); assert.strictEqual(t3.zweitGeplant, 'Zöschg Jakob'); assert.strictEqual(t3.gefuehrtVon || '', '');
// Assistenz: wer 2. Trainer ist, geht nicht zusätzlich
assert.ok(zt(basti, 'e2', 'Ohne Datei').ok); assert.ok(/schon 2\. Trainer/.test(call({ aktion: 'assistenz', token: basti, id: 'e2', namen: ['Ohne Datei'] }).text));
assert.strictEqual(E.zelle(2, 11), '2. Trainer:in', 'Spalte nachgerüstet'); assert.strictEqual(E.zelle(2, 12), 'Assistenz 3');
// 0.9.54: Assistenz – sobald Rollen „Assistent“ gepflegt sind, nur diese; drei auf einmal
r = call({ aktion: 'termine', token: basti }); assert.deepStrictEqual(r.assistentenListe, []); assert.deepStrictEqual(r.ohneTraining, ['Kassa Karl']);
assert.ok(zt(basti, 'e2', '').ok);
[['Buchner Lisa', 'Assitent'], ['Eibl Iris', 'Assistent'], ['Tran Linh', 'Assistentin']].forEach(x => obmann['Trainer'].appendRow(['Aktiv', '---', x[1], x[0], '', ''])); cache.clear && cache.clear();
assert.ok(/nicht die Rolle Assistent/.test(call({ aktion: 'assistenz', token: basti, id: 'e2', namen: ['Ohne Datei'] }).text));
r = call({ aktion: 'assistenz', token: basti, id: 'e2', namen: ['Tran Linh', 'Eibl Iris', 'Buchner Lisa'] }); assert.ok(r.ok, JSON.stringify(r)); assert.strictEqual(E.zelle(eZ('e2'), 12), 'Buchner Lisa');
r = call({ aktion: 'termine', token: basti }); assert.deepStrictEqual(termin(r, 'e2').assistenz, ['Tran Linh', 'Eibl Iris', 'Buchner Lisa']); assert.deepStrictEqual(r.assistentenListe, ['Buchner Lisa', 'Eibl Iris', 'Tran Linh']);

console.log('Backend 0.6.0 (Vertretung, Assistenz, Spieler:innen): alle Prüfungen bestanden');
