// Aufruf: node tests/backend-bereiche.test.js backend/App.gs backend/Verein.gs backend/Kassa.gs
// 0.9.123: zwei Bereiche der Ansicht Obmann – „Zu erledigen“ je Bereich und Reminder für offene Beiträge bei Mixed und Hobby
const fs = require('fs'), vm = require('vm'), assert = require('assert'), path = require('path');
const props = new Map(), ctx = { console: { error() {}, log() {} }, JSON, Date, Math, String, Number, Object, Array, SpreadsheetApp: { openById: () => ({}) },
  Utilities: { formatDate: (d, z, f) => { const p = Object.fromEntries(new Intl.DateTimeFormat('de-AT', { timeZone: z, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value]));
    return f.replace(/'T'/, 'T').replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour).replace('mm', p.minute); } },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props.has(k) ? props.get(k) : null, setProperty: (k, v) => props.set(k, String(v)) }) } };
vm.createContext(ctx);
process.argv.slice(2, 5).forEach(f => vm.runInContext(fs.readFileSync(f, 'utf8'), ctx));
const gleich = (a, b, t) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b, t);

// ── Aufteilung am Server und in der App gleich ──
const lies = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const app = vm.runInNewContext(lies('mitglieder.js') + '\n' + lies('bereich.js').replace(/'use strict';/, '') + '\nbereichPasst', {});
[[['U14'], 1, 0], ['2LLD, U20', 1, 0], [['Hobby Kids'], 1, 0], [['1LL Mixed'], 0, 1], ['Hobby Kraiwiesn', 0, 1], [['2LLD', '2LL Mixed'], 1, 1], [[], 1, 1], [undefined, 1, 1], [['Kein aktiver Kader'], 1, 1], [['Hobby Mixed', 'Kein aktiver Kader'], 0, 1], [['Neue Gruppe'], 1, 1], [['1LL Herren'], 1, 1]]
  .forEach(([k, d, m]) => { [['damen', d], ['mixed', m]].forEach(([b, soll]) => { assert.strictEqual(ctx.appBereichPasst_(k, b), !!soll, 'Server ' + k + ' ' + b); assert.strictEqual(app(k, b), !!soll, 'App ' + k + ' ' + b); }); });

// ── Zu erledigen ──
const leer = ['appAnfragen_', 'appVertretungOffen_', 'appEinsaetze_', 'appTermineRoh_', 'appSperrFolgenRoh_', 'appOhneKader_', 'appReaktiviert_', 'appTrikotWahlen_'];
leer.forEach(n => { ctx[n] = () => []; });
ctx.appBasis_ = (k, f) => f();
ctx.appSperrenUngeprueft_ = () => [{ d: '2999-01-01', halle: 'MSE' }];
ctx.appPraeOffen_ = () => [{ name: 'Tom', monat: 3 }];
ctx.appZahlungenOffen_ = () => [{ vorname: 'Uta', nachname: 'A', betrag: 90, kader: ['U14'] }, { vorname: 'Mia', nachname: 'B', betrag: 80, kader: ['1LL Mixed'] }];
ctx.appAnmeldungenOffen_ = () => [{ vorname: 'Neu', nachname: 'C', kader: [] }];
ctx.appElternAnfragen_ = () => [{ wer: 'Mama', kind: 'X', vorschlaege: [{ kader: ['U13'] }] }, { wer: 'Papa', kind: 'Y', vorschlaege: [] }];
ctx.appShopAnfragen_ = () => { throw new Error('kaputt'); };
ctx.appReaktiviert_ = () => [{ vorname: 'Re', nachname: 'D', kader: ['Kein aktiver Kader'], kaderAlt: ['Hobby Mixed'] }];
const roh = ctx.appAufgabenRoh_({}), kurz = b => ctx.appAufgabenListe_(roh, b).map(x => x.art + x.anzahl).join();
assert.strictEqual(kurz(''), 'mailsperre1,prae1,zahlung2,anmeldung1,reaktiv1,eltern2');
assert.strictEqual(kurz('damen'), 'mailsperre1,prae1,zahlung1,anmeldung1,eltern2');
assert.strictEqual(kurz('mixed'), 'zahlung1,anmeldung1,reaktiv1,eltern1', 'PRAE und Hallen nur im ersten Bereich');
assert.strictEqual(ctx.appAufgabenListe_(roh, 'mixed')[0].titel, 'Zahlung bestätigen');
gleich(ctx.appAufgaben_({}), JSON.parse(JSON.stringify(ctx.appAufgabenListe_(roh, ''))));

// ── Reminder ──
const B = 'basti@example.org', P = 'philipp@example.org', push = [];
ctx.appAlleBenutzer_ = () => [{ aktiv: true, name: 'Bammer Philipp', email: P, rollen: ['obmann'] }, { aktiv: true, name: 'Ibertsberger Sebastian', email: B, rollen: ['obmann', 'admin'] }];
let offen = [{ kader: 'U14', offen: 90 }, { kader: '1LL Mixed', offen: 80 }, { kader: '2LLD, 2LL Mixed', offen: 70.5 }, { kader: '', offen: 10 }], antwort = { gesendet: 0, fehler: 0 };
ctx.appBeitraegeOffenListe_ = () => offen;
ctx.pushKonto_ = () => ({});
ctx.pushAnPersonen_ = (an, n) => { push.push([an, n]); if (antwort === 'wirf') throw new Error('Netz'); return antwort; };
const philipp = { name: 'Bammer Philipp', email: P, rollen: ['obmann'] }, los = b => ctx.appBeitragReminder_(b);
assert.strictEqual(los({ name: 'T', email: 't', rollen: ['trainer'] }).fehler, 'ROLLE');
assert.strictEqual(los(Object.assign({}, philipp, { nurLesen: true })).fehler, 'ROLLE');
assert.strictEqual(los({ name: 'Ibertsberger Sebastian', email: B, rollen: ['obmann', 'admin'] }).fehler, 'STATUS', 'nicht an sich selbst');
assert.strictEqual(push.length, 0);
assert.ok(/keine Benachrichtigungen/.test(los(philipp).text)); antwort = 'wirf'; assert.strictEqual(los(philipp).fehler, 'PUSH');
assert.strictEqual(ctx.appBeitragReminderStand_(), null, 'nicht zugestellt zählt nicht als erinnert');
antwort = { gesendet: 1, fehler: 0 }; push.length = 0;
let r = los(philipp);
assert.ok(r.ok && r.text === 'Erinnerung an Sebastian geschickt.' && r.reminder.heute, JSON.stringify(r));
gleich(push[0][0], [B]); assert.ok(/2 Mitglieder offen, zusammen .*150,50/.test(push[0][1].text) && /Erinnerung von Philipp/.test(push[0][1].text) && push[0][1].url === './#fin-beitrag/mixed', push[0][1].text);
r = los(philipp); assert.ok(r.fehler === 'STATUS' && /Heute wurde schon erinnert \(\d\d:\d\d Uhr\)/.test(r.text) && push.length === 1, 'einmal am Tag');
props.set('BEITRAG_REMINDER', JSON.stringify({ am: '2020-01-01T10:00', von: 'x' })); assert.ok(los(philipp).ok, 'am nächsten Tag wieder');
offen = [{ kader: 'U14', offen: 90 }]; props.clear(); assert.strictEqual(los(philipp).fehler, 'STATUS', 'nichts offen');
// Trikot bestätigen: Wer bei Damen und Mixed spielt, steht dort, wo das Team des Trikots ist
const zwei = { id: 'z', vorname: 'Z', nachname: 'Zwei', kader: ['1LLD', '1LL Mixed'], status: 'Aktiv' }, gr = { gruppen: [{ id: 'g1', kader: ['1LLD'] }, { id: 'g2', kader: ['1LL Mixed'] }] };
vm.runInContext('appTrikotWartet_ = function () { return true; }', ctx);
const team = g => [].concat(ctx.appTrikotMeldungen_(gr, [{ id: 'z', gruppe: g, nummer: 7 }], [zwei])[0].teamKader).join();
assert.deepStrictEqual([team('g1'), team('g2'), team('weg')], ['1LLD', '1LL Mixed', '1LLD,1LL Mixed'], 'Trikot nach Team');
console.log('backend-bereiche: alle Prüfungen bestanden');
