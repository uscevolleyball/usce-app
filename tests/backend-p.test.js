// Aufruf: node tests/backend-p.test.js backend/App.gs
// 0.9.43: Feedback per E-Mail – Absender/anonym, HTML bereinigt, Bilder inline, lange Nachricht als Anhang, Schutz vor Mehrfachsenden
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), assert = require('assert');
const src = fs.readFileSync(process.argv[2], 'utf8');
const gesendet = [], cache = {}, props = {};
let quota = 100;
const ctx = {
  console, Date, Math, JSON, String, Number, Array, Object, RegExp, Error,
  Utilities: {
    computeDigest: (_a, t) => [...crypto.createHash('sha256').update(String(t)).digest()].map(b => (b > 127 ? b - 256 : b)),
    DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 },
    base64Decode: (s) => [...Buffer.from(s, 'base64')],
    newBlob: (daten, mime, name) => ({ daten, mime, name, getName: () => name }),
    formatDate: () => '19.12.2026 17:00'
  },
  CacheService: { getScriptCache: () => ({ get: (k) => (k in cache ? cache[k] : null), put: (k, v) => { cache[k] = v; }, remove: (k) => { delete cache[k]; } }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
  Session: { getEffectiveUser: () => ({ getEmail: () => 'usce.volleyball@gmail.com' }) },
  MailApp: { sendEmail: (m) => gesendet.push(m), getRemainingDailyQuota: () => quota },
};
vm.createContext(ctx); vm.runInContext(src, ctx);
const b = { name: 'Berger Anna', email: 'anna@x.at', rollen: ['spieler'] };
const png = fs.readFileSync(__dirname + '/../icons/icon-192.png').toString('base64');
const fb = (a) => ctx.appFeedback_(b, Object.assign({ token: 'T', betreff: 'Kalender', text: 'Hallo', html: 'Hallo' }, a));

// Pflichtfelder
assert.strictEqual(fb({ betreff: '  ' }).fehler, 'EINGABE');
assert.strictEqual(fb({ text: '', html: '' }).fehler, 'EINGABE');
assert.strictEqual(fb({ betreff: 'x'.repeat(151) }).fehler, 'EINGABE');
assert.strictEqual(gesendet.length, 0);
console.log('ok  Pflichtfelder');

// Mit Profil: Name in Mail + Antwort-an, Empfänger = Vereinskonto, HTML bereinigt
let r = fb({ html: '<b>fett</b><script>alert(1)</script><i onclick="x()">kursiv</i><a href="https://böse">Link</a><img src=x onerror=y><ol><li>eins</li></ol><span style="color:red">rot</span> 1 < 2 & 3' });
assert.ok(r.ok, JSON.stringify(r));
let m = gesendet[0];
assert.strictEqual(m.to, 'usce.volleyball@gmail.com');
assert.strictEqual(m.replyTo, 'anna@x.at');
assert.ok(m.subject.includes('Kalender') && m.subject.includes('Berger Anna'));
assert.ok(m.htmlBody.includes('anna@x.at') && m.htmlBody.includes('Berger Anna'));
assert.ok(m.htmlBody.includes('<b>fett</b>') && m.htmlBody.includes('<i>kursiv</i>') && m.htmlBody.includes('<ol><li>eins</li></ol>'));
assert.ok(!/script|onclick|onerror|href=|<img src=x|style="color:red"/.test(m.htmlBody), m.htmlBody);
assert.ok(m.htmlBody.includes('Link') && m.htmlBody.includes('rot') && m.htmlBody.includes('1 &lt; 2 &amp; 3'));
console.log('ok  Profil-Absender, Empfänger, HTML bereinigt');

// Anonym: kein Name, keine Adresse, kein replyTo
r = fb({ anonym: true, betreff: '<b>Idee</b>', bilder: [{ name: 'a.png', mime: 'image/png', daten: png }] });
assert.ok(r.ok);
m = gesendet[1];
assert.ok(!m.replyTo && !JSON.stringify(m).includes('anna@x.at') && !JSON.stringify(m).includes('Berger'), 'anonym verrät nichts');
assert.ok(m.subject.includes('(anonym)') && m.htmlBody.includes('&lt;b&gt;Idee'));
assert.ok(m.inlineImages && m.inlineImages.bild0 && m.inlineImages.bild0.mime === 'image/png' && m.htmlBody.includes('cid:bild0'));
console.log('ok  anonym ohne Name/Adresse, Bild inline');

// Bilder prüfen
assert.strictEqual(fb({ bilder: [{ mime: 'application/pdf', daten: png }] }).fehler, 'EINGABE');
assert.strictEqual(fb({ bilder: Array(11).fill({ mime: 'image/png', daten: png }) }).fehler, 'EINGABE');
assert.strictEqual(fb({ bilder: [{ mime: 'image/jpeg', daten: 'A'.repeat(6 * 1024 * 1024) }] }).fehler, 'EINGABE');
console.log('ok  Bilder geprüft (Typ, Anzahl, Größe)');

// Sehr lange Nachricht → Anhang Feedback.html
const lang = '<div>' + 'Vorschlag '.repeat(30000) + '</div>';
r = fb({ html: lang, text: 'Vorschlag '.repeat(30000) });
assert.ok(r.ok);
m = gesendet[gesendet.length - 1];
assert.ok(m.attachments && m.attachments[0].name === 'Feedback.html' && m.attachments[0].daten.includes('Vorschlag Vorschlag'));
assert.ok(m.htmlBody.length < 20000 && m.htmlBody.includes('Feedback.html'));
console.log('ok  lange Nachricht als Anhang');

// Eigene Empfängeradresse per Skripteigenschaft
props.FEEDBACK_AN = 'feedback@verein.at';
fb({}); assert.strictEqual(gesendet[gesendet.length - 1].to, 'feedback@verein.at');
delete props.FEEDBACK_AN;
console.log('ok  FEEDBACK_AN');

// Mehrfachsenden: höchstens 10 je Stunde
while (true) { const x = fb({}); if (!x.ok) { assert.strictEqual(x.fehler, 'ZUVIEL'); break; } }
console.log('ok  Schutz vor Mehrfachsenden');

// Kontingent leer
for (const k of Object.keys(cache)) delete cache[k];
quota = 0; assert.strictEqual(fb({}).fehler, 'KONTINGENT'); quota = 100;
console.log('ok  Mail-Kontingent');

// Gäste dürfen, Aktion ist registriert
assert.ok(ctx.APP_GAST_AKTIONEN.includes('feedback') && /case 'feedback'/.test(src));
console.log('ok  Aktion registriert (auch für Schnupperer)');
