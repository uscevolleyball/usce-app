// Aufruf: node tests/backend-push.test.js backend/App.gs backend/Push.gs backend/Verein.gs
// Push-Nachrichten: Geräte an-/abmelden, Testnachricht, Empfänger bei Absage und PRAE, FCM-Fehler
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), assert = require('assert');
const src = fs.readFileSync(process.argv[2], 'utf8');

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
const pushSrc = fs.readFileSync(process.argv[3], 'utf8');
const heute = new Date(); heute.setHours(0, 0, 0, 0);
const plus = n => new Date(heute.getTime() + n * 86400000);
const T = ['Titel'], K = ['Kopf'];
const obmann = {
  'App-Benutzer': blatt([T, K,
    [true, 'Ibertsberger Sebastian', 'basti@example.org', 'Obmann, Trainer', '', '', ''],
    [true, 'Bammer Philipp', 'philipp@example.org', 'Obmann, Trainer', '', '', ''],
    [true, 'Trainer Tom', 'tom@example.org', 'Trainer', '', 'U18', ''],
    [true, 'Kader Klara', 'klara@example.org', 'Trainer', '', 'Kleinfeld', ''],
    [true, 'Co Conny', 'conny@example.org', 'Trainer', '', '', ''],
    [false, 'Weg Walter', 'walter@example.org', 'Obmann', '', '', '']]),
  'App-Sitzungen': blatt([T, K]),
  'Termine': blatt([T, K,
    ['t1', plus(1), 'Mo', '18:00', '20:00', 'Kleinfeld', 'Kleinfeld', 'VS Eugendorf', 'VSE', 'Ibertsberger Sebastian', 'Co  Conny', 'geplant', '', '', 'Regel', '', ''],
    ['t2', plus(2), 'Di', '17:00', '19:00', 'U18', 'U18', 'MS Eugendorf', 'MSE', 'Trainer Tom', '', 'geplant', '', '', 'Regel', '', '']]),
  'Trainings': blatt([[], [], ['Tag', 'Training', 'Haupttrainer:in']]),
  'Sperren': blatt([T, K]), 'Ferien': blatt([T, K]),
};
const cache = new Map(), props = new Map();
let gesendet = [], tokenAbrufe = 0, fcmAntwort = () => ({ code: 200, text: '{"name":"x"}' }), fcmWirft = false;
const antwort = (code, text) => ({ getResponseCode: () => code, getContentText: () => text });
const ctx = {
  console: { log() {}, error() {} }, JSON, Date, Math, String, Number, parseInt, isNaN, Object, Array,
  CacheService: { getScriptCache: () => ({ get: k => cache.get(k) ?? null, put: (k, v) => cache.set(k, v), remove: k => cache.delete(k), removeAll: ks => ks.forEach(k => cache.delete(k)) }) },
  SpreadsheetApp: { flush() {}, openById: () => ({ getSheetByName: n => obmann[n] || null }) },
  Utilities: { DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 },
    computeDigest: (a, t) => [...crypto.createHash('sha256').update(t, 'utf8').digest()].map(b => b > 127 ? b - 256 : b),
    getUuid: () => crypto.randomUUID(),
    base64EncodeWebSafe: x => Buffer.from(typeof x === 'string' ? Buffer.from(x, 'utf8') : Buffer.from(x.map(b => b & 255))).toString('base64url') + '==',
    computeRsaSha256Signature: (t, key) => [...crypto.createSign('RSA-SHA256').update(t).sign(key)],
    formatDate: (d, tz, f) => f === 'dd.MM.' ? d.toLocaleDateString('de-AT', { day: '2-digit', month: '2-digit' }) + '.'
      : new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d) },
  UrlFetchApp: {
    fetch: (url, o) => { tokenAbrufe++; assert.strictEqual(url, 'https://oauth2.googleapis.com/token'); ctx.letzteAssertion = o.payload.assertion; return antwort(200, '{"access_token":"ZUGANG"}'); },
    fetchAll: (anf) => { if (fcmWirft) throw new Error('Netz weg'); gesendet.push(...anf); return anf.map((a, i) => { const x = fcmAntwort(a, i); return antwort(x.code, x.text); }); },
  },
  MailApp: { sendEmail() {} },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ t, setMimeType() { return this; } }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props.has(k) ? props.get(k) : null, setProperty: (k, v) => props.set(k, String(v)),
    deleteProperty: k => props.delete(k), getProperties: () => Object.fromEntries(props) }) },
};
vm.createContext(ctx); vm.runInContext(src, ctx); vm.runInContext(pushSrc, ctx); vm.runInContext(fs.readFileSync(process.argv[4], 'utf8'), ctx);
const call = a => JSON.parse(JSON.stringify(ctx.appVerarbeiten_(a)));
const sitzung = (email) => { const t = 'tok-' + email; obmann['App-Sitzungen'].appendRow([ctx.appHash_(t), email, new Date(), plus(10), new Date(), '']); return t; };
const S = {}; ['basti', 'philipp', 'tom', 'klara', 'conny'].forEach(n => { S[n] = sitzung(n + '@example.org'); });
const fcm = n => 'fcm-' + n + '-' + 'x'.repeat(30);
const geraete = e => JSON.parse(props.get('push:' + e) || '[]');

// ── An-/Abmelden ──
assert.strictEqual(call({ aktion: 'pushAnmelden', token: 'falsch', fcm: fcm('a') }).fehler, 'SITZUNG');
assert.strictEqual(call({ aktion: 'pushAnmelden', token: S.basti, fcm: 'kurz' }).fehler, 'EINGABE');
assert.strictEqual(call({ aktion: 'pushAnmelden', token: S.basti, fcm: fcm('a') + '<script>' }).fehler, 'EINGABE');
let r = call({ aktion: 'pushAnmelden', token: S.basti, fcm: fcm('basti1'), geraet: 'iPhone/iPad · App' });
assert.deepStrictEqual([r.ok, r.aktiv, r.eingerichtet], [true, true, false]);
call({ aktion: 'pushAnmelden', token: S.basti, fcm: fcm('basti1'), geraet: 'iPhone/iPad · App' });
assert.strictEqual(geraete('basti@example.org').length, 1, 'gleiches Gerät nicht doppelt');
for (let i = 2; i <= 8; i++) call({ aktion: 'pushAnmelden', token: S.basti, fcm: fcm('basti' + i) });
assert.strictEqual(geraete('basti@example.org').length, 6, 'höchstens 6 Geräte');
assert.strictEqual(geraete('basti@example.org')[0].t, fcm('basti8'), 'neuestes zuerst');
r = call({ aktion: 'pushAbmelden', token: S.basti, fcm: fcm('basti8') });
assert.ok(r.ok && !geraete('basti@example.org').some(g => g.t === fcm('basti8')));
['philipp', 'tom', 'klara', 'conny'].forEach(n => call({ aktion: 'pushAnmelden', token: S[n], fcm: fcm(n) }));

// ── Ohne Dienstkonto: nichts senden, Aktionen laufen normal ──
assert.strictEqual(call({ aktion: 'pushTest', token: S.basti }).fehler, 'PUSH');
assert.ok(call({ aktion: 'terminAbsagen', token: S.tom, id: 't2', grund: 'krank' }).ok);
assert.strictEqual(gesendet.length, 0);

// ── Dienstkonto eintragen ──
const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
props.set('FCM_DIENSTKONTO', JSON.stringify({ type: 'service_account', project_id: 'usce-app', client_email: 'fcm@usce-app.iam.gserviceaccount.com',
  private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }) }));

// Testnachricht: an alle eigenen Geräte, mit gültigem JWT
r = call({ aktion: 'pushTest', token: S.basti });
assert.ok(r.ok, JSON.stringify(r));
assert.strictEqual(r.text, 'Testnachricht an 5 Geräte geschickt.');
assert.strictEqual(gesendet.length, 5);
const a0 = gesendet[0], m0 = JSON.parse(a0.payload).message;
assert.strictEqual(a0.url, 'https://fcm.googleapis.com/v1/projects/usce-app/messages:send');
assert.strictEqual(a0.headers.Authorization, 'Bearer ZUGANG');
assert.ok(m0.token.startsWith('fcm-basti') && m0.data.titel === 'USCE App' && m0.data.url === './#start');
assert.ok(Object.values(m0.data).every(v => typeof v === 'string'), 'FCM-Daten nur Text');
const [h, p, sig] = ctx.letzteAssertion.split('.');
assert.ok(!/=/.test(ctx.letzteAssertion), 'JWT ohne Füllzeichen');
assert.deepStrictEqual(JSON.parse(Buffer.from(h, 'base64url')), { alg: 'RS256', typ: 'JWT' });
const claim = JSON.parse(Buffer.from(p, 'base64url'));
assert.strictEqual(claim.scope, 'https://www.googleapis.com/auth/firebase.messaging');
assert.strictEqual(claim.exp - claim.iat, 3600);
assert.ok(crypto.createVerify('RSA-SHA256').update(h + '.' + p).verify(publicKey, Buffer.from(sig, 'base64url')), 'Signatur gültig');
call({ aktion: 'pushTest', token: S.basti });
assert.strictEqual(tokenAbrufe, 1, 'Zugang aus dem Cache');

// Abgemeldete Geräte (404/UNREGISTERED) werden entfernt
gesendet = [];
fcmAntwort = (a, i) => i === 0 ? { code: 404, text: '{"error":{"status":"NOT_FOUND","details":[{"errorCode":"UNREGISTERED"}]}}' } : i === 1 ? { code: 500, text: 'kaputt' } : { code: 200, text: '{}' };
r = call({ aktion: 'pushTest', token: S.basti });
assert.strictEqual(r.text, 'Testnachricht an 3 Geräte geschickt.');
assert.strictEqual(geraete('basti@example.org').length, 4, 'nur das UNREGISTERED-Gerät entfernt, nicht bei 500');
fcmAntwort = () => ({ code: 200, text: '{}' });
assert.strictEqual(call({ aktion: 'pushTest', token: S.conny }).text, 'Testnachricht an 1 Gerät geschickt.');

// ── Absage: Obmann-Rollen, Trainer:innen des Termins, Kader – nicht die absagende Person, nicht inaktive ──
props.set('push:walter@example.org', JSON.stringify([{ t: fcm('walter') }]));
gesendet = [];
r = call({ aktion: 'terminAbsagen', token: S.basti, id: 't1', grund: 'Halle zu' });
assert.ok(r.ok, JSON.stringify(r));
const an = gesendet.map(a => JSON.parse(a.payload).message.token.split('-')[1]).sort();
assert.deepStrictEqual(an, ['conny', 'klara', 'philipp']);
const d = JSON.parse(gesendet[0].payload).message.data;
assert.strictEqual(d.titel, 'Training abgesagt: Kleinfeld');
assert.ok(d.text.startsWith('Mo ') && d.text.includes('18:00') && d.text.endsWith('Halle zu (Sebastian)'), d.text);
assert.deepStrictEqual([d.url, d.tag], ['./#termine', 't1'.replace(/^/, 'termin-')]);

// Versand scheitert → Absage gilt trotzdem
call({ aktion: 'terminZuruecknehmen', token: S.basti, id: 't1' });
fcmWirft = true;
r = call({ aktion: 'terminAbsagen', token: S.basti, id: 't1', grund: 'krank' });
assert.ok(r.ok && obmann['Termine'].zelle(3, 12) === 'abgesagt', 'Push-Fehler stört Absage nicht');
fcmWirft = false;

// ── PRAE übermittelt: nur Obmann-Rollen, nicht man selbst ──
gesendet = [];
ctx.appPushEreignis_('prae', { b: { email: 'tom@example.org', name: 'Trainer Tom' }, titel: 'PRAE November 2026', summe: 92.5 });
assert.deepStrictEqual(gesendet.map(a => JSON.parse(a.payload).message.token.split('-')[1].replace(/\d/g, '')).sort(), ['basti', 'basti', 'basti', 'basti', 'philipp']);
assert.strictEqual(JSON.parse(gesendet[0].payload).message.data.text, 'Trainer Tom: PRAE November 2026, 92,50 €');
gesendet = [];
ctx.appPushEreignis_('prae', { b: { email: 'philipp@example.org', name: 'Bammer Philipp' }, titel: 'PRAE November 2026', summe: 10 });
assert.ok(gesendet.every(a => !JSON.parse(a.payload).message.token.includes('philipp')));

// Kaputtes Dienstkonto → still, nichts gesendet
props.set('FCM_DIENSTKONTO', '{kaputt');
gesendet = [];
ctx.appPushEreignis_('prae', { b: { email: 'tom@example.org', name: 'Trainer Tom' }, titel: 'x', summe: 1 });
assert.strictEqual(gesendet.length, 0);
console.log('backend-push: alle Tests bestanden');
