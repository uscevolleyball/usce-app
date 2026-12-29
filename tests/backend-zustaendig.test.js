// Aufruf: node tests/backend-zustaendig.test.js backend/App.gs backend/Verein.gs
// 0.9.119: Nachrichten zu Bestätigungen gehen an den zuständigen Obmann (Nachwuchs/Damen bzw. Mixed/Hobby)
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const props = new Map(), ctx = { console, JSON, Date, Math, String, Number, Object, Array,
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props.has(k) ? props.get(k) : null, setProperty: (k, v) => props.set(k, String(v)) }) } };
vm.createContext(ctx);
process.argv.slice(2, 4).forEach(f => vm.runInContext(fs.readFileSync(f, 'utf8'), ctx));
const gleich = (a, b, t) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b, t);
const B = 'basti@example.org', P = 'philipp@example.org';
const person = (name, email, rollen, aktiv = true) => ({ aktiv, name, email, rollen });
let leute = [person('Bammer Philipp', P, ['obmann', 'trainer']), person('Ibertsberger Sebastian', B, ['obmann', 'trainer', 'admin']), person('Tom', 'tom@example.org', ['trainer'])];
ctx.appAlleBenutzer_ = () => leute;

// ── Bereich je Kader (alle Kader aus dem Sheet, 27.12.2026) ──
const soll = { nachwuchs: ['Minivolleys', 'Anfänger', 'U12', 'U13', 'U14', 'U14 LK', 'U16 LK', 'U16 T1', 'U16 T2', '3LLD LK', 'U18 LK', 'U18 T1', 'U18 T2', 'Kleinfeld', 'KF+', 'Hobby Kids'],
  erwachsen: ['U19', 'U20', '1LLD', '2LLD', '3LLD', '3DLL'], mixed: ['1LL Mixed', '2LL Mixed', 'Hobby Mixed', 'Hobby Kraiwiesn', 'Hobby Kraiwiesen'], herren: ['1LL Herren'], weitere: ['Vorstand', ''] };
const app = vm.runInNewContext(fs.readFileSync(require('path').join(__dirname, '../mitglieder.js'), 'utf8') + '\nmgBereichVon', {});   // dieselbe Aufteilung in der App
Object.keys(soll).forEach(b => soll[b].forEach(k => { assert.strictEqual(ctx.appKaderBereich_(k), b, k); assert.strictEqual(app(k), b, 'App: ' + k); }));

// ── Ohne Einstellung: Admin-Obmann bekommt Mixed und Hobby, der andere den Rest ──
gleich(ctx.appObmannFuer_(['U16 LK']), [P]);
gleich(ctx.appObmannFuer_(['Hobby Kids']), [P], 'Hobby Kids ist Nachwuchs');
gleich(ctx.appObmannFuer_('U20, 2LLD'), [P]);
gleich(ctx.appObmannFuer_(['Hobby Kraiwiesn', '2LL Mixed']), [B]);
gleich(ctx.appObmannFuer_(['2LLD', '1LL Mixed']).sort(), [B, P], 'beide Bereiche → beide');
[[], undefined, '', ['Kein aktiver Kader'], ['Neue Gruppe'], ['U16 LK', 'Neue Gruppe'], ['1LL Herren']].forEach(k => gleich(ctx.appObmannFuer_(k).sort(), [B, P], 'alle: ' + JSON.stringify(k)));
gleich(ctx.appObmannFuer_(['U16 LK', 'Kein aktiver Kader']), [P]);

// ── Einstellung in der App ──
const b = r => ({ email: B, rollen: r });
assert.strictEqual(ctx.appZustaendigkeit_(b(['trainer']), {}).fehler, 'ROLLE');
assert.strictEqual(ctx.appZustaendigkeit_({ email: 'x', rollen: ['obmann'], nurLesen: true }, { bereich: 'mixed', mails: [B] }).fehler, 'ROLLE');
assert.strictEqual(ctx.appZustaendigkeit_(b(['obmann']), { bereich: 'toString', mails: [B] }).fehler, 'EINGABE');
assert.strictEqual(ctx.appZustaendigkeit_(b(['obmann']), { bereich: 'mixed', mails: ['tom@example.org'] }).fehler, 'EINGABE', 'nur Obleute');
assert.strictEqual(ctx.appZustaendigkeit_(b(['obmann']), { bereich: 'mixed', mails: [] }).fehler, 'EINGABE');
let r = ctx.appZustaendigkeit_(b(['obmann']), { bereich: 'nachwuchs', mails: [P, B] });   // Urlaub: Basti nimmt den Nachwuchs dazu
assert.ok(r.ok); gleich(r.bereiche.map(x => [x.id, x.mails]), [['nachwuchs', [P, B]], ['erwachsen', [P]], ['mixed', [B]]]);
gleich(ctx.appObmannFuer_(['U13']), [P, B]); gleich(ctx.appObmannFuer_(['2LLD']), [P]);

// ── Zuständige Person nicht mehr aktiv oder nur ein Obmann → niemand geht leer aus ──
leute = [person('Bammer Philipp', P, ['obmann'], false), leute[1]];
gleich(ctx.appObmannFuer_(['2LLD']), [B]); gleich(ctx.appObmannFuer_(['U13']), [B]);
leute = [person('Bammer Philipp', P, ['obmann'])];
gleich(ctx.appObmannFuer_(['1LL Mixed']), [P]);
console.log('backend-zustaendig: alle Tests bestanden');
