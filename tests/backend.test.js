// Aufruf: node tests/backend.test.js backend/App.gs
// Testet backend/App.gs mit nachgebauten Apps-Script-Diensten
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), assert = require('assert');
const src = fs.readFileSync(process.argv[2], 'utf8');

function blatt(zeilen) {
  const s = { z: zeilen, versteckt: false,
    getLastRow() { let n = this.z.length; while (n > 0 && this.z[n-1].every(v => v === '' || v == null)) n--; return n; },
    getMaxRows() { return Math.max(this.z.length, 1000); }, getMaxColumns() { return 7; },
    getRange(r, c, nr = 1, nc = 1) { const self = this; return {
      getValues() { const o = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) row.push((self.z[r-1+i]||[])[c-1+j] ?? ''); o.push(row);} return o; },
      getDisplayValues() { return this.getValues().map(r => r.map(String)); },
      setValue(v) { while (self.z.length < r) self.z.push([]); self.z[r-1][c-1] = v; return this; },
      setValues(v) { v.forEach((row, i) => { while (self.z.length < r+i) self.z.push([]); row.forEach((x, j) => self.z[r-1+i][c-1+j] = x); }); return this; },
    }; },
    appendRow(row) { this.z.length = this.getLastRow(); this.z.push(row.slice()); },
    deleteRow(r) { this.z.splice(r-1, 1); },
  };
  return s;
}
const benutzer = blatt([['Titel'], APP_KOPF = ['Aktiv','Name','E-Mail','Rollen','Trainerdatei-ID','Kader','Notiz'],
  [true, 'Ibertsberger Sebastian', 'Basti@Example.org', 'Obmann, Trainer', 'abc', '', ''],
  [false, 'Inaktiv Ida', 'ida@example.org', 'Trainer', '', '', ''],
  [true, 'Trainer Tom', 'tom@example.org', 'Trainer; Hacker', '', 'U18, 3LLD', '']]);
const sitzungen = blatt([['Titel'], ['Token-Hash']]);
const cache = new Map(); const mails = [];
const ctx = {
  console, JSON, Date, Math, String, Number, parseInt,
  CacheService: { getScriptCache: () => ({ get: k => cache.get(k) ?? null, put: (k, v) => cache.set(k, v), remove: k => cache.delete(k) }) },
  SpreadsheetApp: { openById: () => ({ getSheetByName: n => ({ 'App-Benutzer': benutzer, 'App-Sitzungen': sitzungen })[n] || null }) },
  Utilities: { DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 },
    computeDigest: (a, t) => [...crypto.createHash('sha256').update(t, 'utf8').digest()].map(b => b > 127 ? b - 256 : b),
    getUuid: () => crypto.randomUUID() },
  MailApp: { sendEmail: m => mails.push(m) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ t, setMimeType() { return this; } }) },
};
vm.createContext(ctx); vm.runInContext(src, ctx);
const call = a => JSON.parse(JSON.stringify(ctx.appVerarbeiten_(a)));
const codeAus = m => m.subject.match(/(\d{6})/)[1];

// unbekannt / inaktiv: gleiche Antwort, keine Mail
assert.deepStrictEqual(call({ aktion: 'codeAnfordern', email: 'fremd@example.org' }), { ok: true, minuten: 10 });
assert.deepStrictEqual(call({ aktion: 'codeAnfordern', email: 'ida@example.org' }), { ok: true, minuten: 10 });
assert.strictEqual(mails.length, 0);
assert.strictEqual(call({ aktion: 'codeAnfordern', email: 'kaputt' }).fehler, 'EMAIL');

// bekannter Benutzer (Groß-/Kleinschreibung egal)
assert.ok(call({ aktion: 'codeAnfordern', email: ' basti@example.org ' }).ok);
assert.strictEqual(mails.length, 1); assert.strictEqual(mails[0].to, 'basti@example.org');
assert.ok(mails[0].htmlBody.includes('Hallo Sebastian'));
const code = codeAus(mails[0]);
const falsch = code === '000000' ? '111111' : '000000';
let r = call({ aktion: 'codePruefen', email: 'basti@example.org', code: falsch });
assert.strictEqual(r.fehler, 'CODE'); assert.ok(r.text.includes('Noch 4'));
r = call({ aktion: 'codePruefen', email: 'basti@example.org', code, geraet: 'iPhone' });
assert.ok(r.ok, JSON.stringify(r)); assert.strictEqual(r.token.length, 64);
assert.deepStrictEqual(r.benutzer.rollen, ['obmann', 'trainer']); assert.strictEqual(r.benutzer.hatTrainerdatei, true);
assert.ok(!JSON.stringify(r).includes('abc'), 'Datei-ID darf nicht in die App');
assert.ok(!JSON.stringify(sitzungen.z).includes(r.token), 'Token nur als Hash');
const token = r.token;
// Code nur einmal verwendbar
assert.strictEqual(call({ aktion: 'codePruefen', email: 'basti@example.org', code }).fehler, 'CODE');
// Sitzung
r = call({ aktion: 'ich', token }); assert.ok(r.ok); assert.strictEqual(r.benutzer.name, 'Ibertsberger Sebastian');
cache.clear(); r = call({ aktion: 'ich', token }); assert.ok(r.ok, 'ohne Cache aus Tab');
assert.strictEqual(call({ aktion: 'ich', token: 'x' }).fehler, 'SITZUNG');
// Rolle "Hacker" wird verworfen, Kader-Liste
call({ aktion: 'codeAnfordern', email: 'tom@example.org' });
r = call({ aktion: 'codePruefen', email: 'tom@example.org', code: codeAus(mails[1]) });
assert.deepStrictEqual(r.benutzer.rollen, ['trainer']); assert.deepStrictEqual(r.benutzer.kader, ['U18', '3LLD']);
// Benutzer deaktiviert → Sitzung ungültig
benutzer.z[4][0] = false; assert.strictEqual(call({ aktion: 'ich', token: r.token }).fehler, 'SITZUNG');
// 5 Fehlversuche sperren Code
cache.clear(); call({ aktion: 'codeAnfordern', email: 'basti@example.org' }); const c3 = codeAus(mails[2]);
const f3 = c3 === '000000' ? '111111' : '000000';
for (let i = 0; i < 5; i++) call({ aktion: 'codePruefen', email: 'basti@example.org', code: f3 });
assert.strictEqual(call({ aktion: 'codePruefen', email: 'basti@example.org', code: c3 }).fehler, 'CODE');
// Rate-Limit
cache.clear(); for (let i = 0; i < 5; i++) call({ aktion: 'codeAnfordern', email: 'basti@example.org' });
assert.strictEqual(call({ aktion: 'codeAnfordern', email: 'basti@example.org' }).fehler, 'ZU_OFT');
// Abmelden
const vorher = sitzungen.getLastRow();
assert.ok(call({ aktion: 'abmelden', token }).ok); assert.strictEqual(sitzungen.getLastRow(), vorher - 1);
assert.strictEqual(call({ aktion: 'ich', token }).fehler, 'SITZUNG');
// abgelaufene Sitzung
sitzungen.appendRow([ctx.appHash_('alt'), 'basti@example.org', new Date(0), new Date(1000), new Date(0), '']);
assert.strictEqual(call({ aktion: 'ich', token: 'alt' }).fehler, 'SITZUNG');
// doPost mit Müll
assert.ok(JSON.parse(ctx.doPost({ postData: { contents: '{kaputt' } }).t).fehler === 'ANFRAGE');
assert.ok(JSON.parse(ctx.doPost({ postData: { contents: '{"aktion":"status"}' } }).t).ok);
// Codes gleichverteilt 6-stellig
for (let i = 0; i < 200; i++) assert.match(ctx.appZufallsCode_(), /^\d{6}$/);
console.log('Backend: alle Prüfungen bestanden');
