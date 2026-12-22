// Aufruf: node tests/backend-namen.test.js backend/App.gs backend/Verein.gs backend/Kassa.gs backend/Push.gs
// Alle .gs-Dateien teilen sich in Apps Script EINEN Namensraum: ein doppelter Name überschreibt still die andere Funktion (22.12.: appJson_ legte die API lahm).
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const dateien = ['App', 'Verein', 'Kassa', 'Push'].map((n) => ({ n, t: fs.readFileSync(require('path').join(__dirname, '../backend', n + '.gs'), 'utf8') }));
const da = {};
dateien.forEach(({ n, t }) => [...t.matchAll(/^(?:function|var|const|let) (\w+)/gm)].forEach((m) => (da[m[1]] = da[m[1]] || []).push(n)));
assert.deepStrictEqual(Object.entries(da).filter((x) => x[1].length > 1), [], 'doppelte globale Namen');
// Prüfseite und Anfragen liefern in jeder Lade-Reihenfolge einen echten Textausgabe-Wert
for (const reihe of [dateien, dateien.slice().reverse()]) {
  const ctx = { console, ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ t, setMimeType() { return this; } }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {} }) }, CacheService: { getScriptCache: () => ({ get: () => null, put() {} }) } };
  vm.createContext(ctx); reihe.forEach(({ t }) => vm.runInContext(t, ctx));
  assert.strictEqual(JSON.parse(ctx.doGet({ parameter: {} }).t).version, ctx.APP.VERSION);
  assert.strictEqual(JSON.parse(ctx.doPost({ postData: { contents: '{"aktion":"ich"}' } }).t).fehler, 'SITZUNG');
}
console.log('backend-namen: ' + Object.keys(da).length + ' globale Namen, keiner doppelt; doGet/doPost ok');
