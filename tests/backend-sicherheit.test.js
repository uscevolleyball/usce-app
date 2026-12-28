// Aufruf: node tests/backend-sicherheit.test.js backend/App.gs backend/Verein.gs backend/Kassa.gs backend/Push.gs
// 0.9.129: Formelschutz, Kassier-Seite, Anmeldung, Grenzen, Chat-Rechte, Dateiprüfung. Die Testumgebung kommt aus backend-l.
const pfad = require('path');
const kopf = require('fs').readFileSync(pfad.join(__dirname, 'backend-l.test.js'), 'utf8').split('// Spieltage lesen')[0];
eval(kopf + `
const post = a => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(a) } }).t);
const get = p => JSON.parse(ctx.doGet({ parameter: p }).t);
const alleZellen = () => Object.values(obmann).concat(Object.values(S), Object.values(P)).flatMap(b => b.z.flat());

// ── Formeln ──
const F = ctx.appOhneFormel_, B64 = '+' + 'A'.repeat(3000);
[['=1+1', '＝1+1'], ['  =1', '  ＝1'], ["'=1", '’＝1'], ["' =1", '’ ＝1'], ['\\\\u200b=1', '\\\\u200b＝1'], ['\\\\u0001=1', '\\\\u0001＝1'], ['+A1', '＋A1'], ['-A1', '–A1'], ['+1*Memberlist!A1', '＋1*Memberlist!A1'], ['- Punkt', '– Punkt'],
  ['+43 660 1234567', '+43 660 1234567'], ["'+436601234567", "'+436601234567"], ['-5,50', '-5,50'], ['a=b', 'a=b'], ['2026-12-01', '2026-12-01'], ['@konto', '@konto'], ['', ''], [B64, B64]]
  .forEach(([ein, aus]) => pruef(F(ein) === aus && F(F(ein)) === F(ein), 'Formelschutz ' + JSON.stringify(ein.slice(0, 20)) + ' → ' + JSON.stringify(F(ein).slice(0, 20))));
pruef(F(5) === 5 && F(null) === null && F(true) === true, 'andere Werte unverändert');
const tief = ctx.appAnfrageSauber_({ a: ['=x', { b: '=y' }], n: 3, w: true });
pruef(tief.a[0] === '＝x' && tief.a[1].b === '＝y' && tief.n === 3 && tief.w === true, 'auch in Listen und Unterobjekten');
const BOESE = '=IMPORTRANGE("x";"y")';
post({ aktion: 'chatSenden', token: sepp, id: 'k6', text: BOESE });
post({ aktion: 'fahrtSpeichern', token: sepp, termin: 'k6', abfahrt: iso(plus(2)) + 'T18:30', hin: true, plaetze: 2, treffpunkt: BOESE, text: BOESE });
post({ aktion: 'zusage', token: sepp, id: 'k6', antwort: 'ab', grund: 'sonstiges', kommentar: BOESE });
post({ aktion: 'profilSpeichern', token: sitzung('uwe@example.org'), strasse: BOESE, ort: BOESE });
const qr = ctx.appZufallsToken_(), T2 = ctx.appEinladungTab_(ctx.appDatei_());
T2.z.push([ctx.appHash_(qr), new Date(), plus(10), 'basti@example.org', 'Basti', '', '', '', '', 'Kleinfeld', '', 'QR-Code', 0, '', '']);
r = post({ aktion: 'schnupperEinloesen', code: qr, vorname: 'X', nachname: BOESE, geraet: BOESE });
pruef(alleZellen().some(x => /^＝IMPORTRANGE/.test(String(x))), 'Text ist angekommen');
const formeln = alleZellen().filter(x => typeof x === 'string' && /^\\\\s*'?=/.test(x) && !/^=HYPERLINK\\\\("https:\\\\/\\\\/drive/.test(x));
pruef(!formeln.length, 'keine Formel in irgendeinem Tab: ' + JSON.stringify(formeln));

// ── Wartungsfunktionen, Kassier-Link, Fehlertexte ──
pruef(!/HtmlService\\\\s*\\\\./.test(src), 'FESTE REGEL: keine HtmlService-Seite');
pruef(/kassier\\\\.html#abc/.test(ctx.doGet({ parameter: { kassier: 'abc<script>' } }).t) && !/script/.test(ctx.doGet({ parameter: { kassier: 'abc<script>' } }).t), 'alter Link: nur der Hinweis, nichts zurückgespiegelt');
props.LETZTER_FEHLER = JSON.stringify({ am: 'x', aktion: 'a', text: 'geheimer Text', stack: 'at f (App.gs:12:3)' }); props.LANGSAM = '[{"ms":5000}]';
pruef(!/geheim/.test(JSON.stringify([get({ fehler: '1' }), get({ langsam: '1' })])) && !get({ langsam: '1' }).langsam, 'Diagnose nicht mehr öffentlich');
pruef(call({ aktion: 'diagnose', token: basti }).fehler === 'ROLLE' && call({ aktion: 'diagnose' }).fehler === 'SITZUNG', 'Diagnose nicht für andere Rollen');
obmann['App-Benutzer'].z.push([true, 'Admin Ada', 'ada@example.org', 'Admin', '', '', '', false, '', '', '', '']);
r = call({ aktion: 'diagnose', token: sitzung('ada@example.org') });
pruef(r.ok && r.fehlerLetzter.text === 'geheimer Text' && r.langsam.length === 1, 'Diagnose für die App-Betreuung');
const echt = ctx.appTermine_; ctx.appTermine_ = () => { throw new Error('INTERNES DETAIL'); };
const stumm = console.error; console.error = () => {};
r = post({ aktion: 'termine', token: sepp }); console.error = stumm; ctx.appTermine_ = echt;
pruef(r.fehler === 'SERVER' && !/INTERNES/.test(JSON.stringify(r)) && /INTERNES/.test(props.LETZTER_FEHLER), 'Fehlertext nur im Protokoll');
pruef(post([1]).ok === false && post(null).ok === false, 'unsinnige Anfragen werden abgewiesen');

// ── Einmalcode ──
let gesperrt = 0, frei = 0; ctx.LockService = { getScriptLock: () => ({ waitLock() { gesperrt++; }, releaseLock() { frei++; } }) };
const code = () => /lautet: (\\\\d{6})/.exec(mails[mails.length - 1].body)[1];
r = call({ aktion: 'codeAnfordern', email: 'sepp@example.org' }); const c1 = code(), falsch = c1 === '111111' ? '222222' : '111111';
for (let i = 0; i < 4; i++) pruef(/Noch/.test(call({ aktion: 'codePruefen', email: 'sepp@example.org', code: falsch }).text), 'Versuch ' + (i + 1));
pruef(/Zu viele/.test(call({ aktion: 'codePruefen', email: 'sepp@example.org', code: falsch }).text) && !call({ aktion: 'codePruefen', email: 'sepp@example.org', code: c1 }).ok, 'nach 5 Fehlversuchen gilt auch der richtige Code nicht mehr');
pruef(gesperrt >= 6 && gesperrt === frei, 'Zählen unter Sperre, Sperre immer freigegeben');
call({ aktion: 'codeAnfordern', email: 'sepp@example.org' }); r = call({ aktion: 'codePruefen', email: 'sepp@example.org', code: code() }); pruef(r.ok && r.token, 'richtiger Code meldet an');
const zweites = r.token;
let n = mails.length; for (let i = 0; i < 8; i++) r = call({ aktion: 'codeAnfordern', email: 'sepp@example.org' });
pruef(mails.length === n + 3 && r.fehler === 'ZU_OFT', 'höchstens 5 Codes je Stunde und Adresse');
cache.forEach((v, k) => { if (/^rate:[0-9a-f]/.test(k)) cache.delete(k); });
for (let i = 0; i < 8; i++) { r = call({ aktion: 'codeAnfordern', email: 'sepp@example.org' }); if (i === 4) cache.forEach((v, k) => { if (/^rate:[0-9a-f]/.test(k)) cache.delete(k); }); }
pruef(mails.length === n + 8 && r.fehler === 'ZU_OFT', 'höchstens 10 Codes in 6 Stunden');
cache.set('rate:gesamt', '40'); pruef(call({ aktion: 'codeAnfordern', email: 'philipp@example.org' }).fehler === 'ZU_OFT' && call({ aktion: 'codeAnfordern', email: 'gibtsnicht@example.org' }).fehler === 'ZU_OFT', 'Gesamtgrenze verrät nicht, wer Zugang hat');
cache.delete('rate:gesamt');

// ── Einladungen: Grenze je Code ──
for (let i = 0; i < 61; i++) r = call({ aktion: 'schnupperPruefen', code: 'falsch' });
pruef(r.fehler === 'ZU_OFT' && call({ aktion: 'schnupperPruefen', code: qr }).fehler !== 'ZU_OFT', 'fremde Fehlversuche blockieren keinen anderen Code');

// ── Überall abmelden ──
const zeilen = m => obmann['App-Sitzungen'].z.filter(z => z[1] === m).length, andere = zeilen('basti@example.org');
call({ aktion: 'ich', token: zweites }); call({ aktion: 'ich', token: sepp });
r = call({ aktion: 'ueberallAbmelden', token: sepp });
pruef(r.ok && r.anzahl === 2 && zeilen('sepp@example.org') === 0 && zeilen('basti@example.org') === andere, 'nur die eigenen Sitzungen gelöscht');
pruef(call({ aktion: 'ich', token: sepp }).fehler === 'SITZUNG' && call({ aktion: 'ich', token: zweites }).fehler === 'SITZUNG' && call({ aktion: 'ich', token: basti }).ok, 'alle Geräte sofort draußen, andere Personen nicht');
obmann['App-Benutzer'].z.push([true, 'Kind Kim', 'm0099@kind.usce.invalid', 'Spieler', '', '', '', false, 'Kleinfeld', '', '', '']);
const kim = sitzung('m0099@kind.usce.invalid'); pruef(call({ aktion: 'ueberallAbmelden', token: kim }).fehler === 'ROLLE' && call({ aktion: 'ich', token: kim }).ok, 'QR-Zugang ohne Postfach sperrt sich nicht aus');

// ── Chat und Fahrten nur für Beteiligte ──
pruef(call({ aktion: 'terminExtras', token: kim, id: 'v1' }).ok && call({ aktion: 'chatSenden', token: kim, id: 'v1', text: 'Hallo' }).ok, 'eigenes Team darf');
['terminExtras', 'chatSenden'].forEach(x => pruef(call({ aktion: x, token: kim, id: 'k6', text: 'Hallo' }).fehler === 'ROLLE', 'fremdes Team nicht: ' + x));
pruef(call({ aktion: 'terminExtras', token: kim, id: 'gibts|nicht' }).fehler === 'ROLLE', 'unbekannter Termin nicht');
pruef(call({ aktion: 'fahrtSpeichern', token: kim, termin: 'k6', abfahrt: iso(plus(2)) + 'T18:30', hin: true, plaetze: 2, treffpunkt: 'x' }).fehler === 'ROLLE' && call({ aktion: 'fahrtMitfahren', token: kim, fid: 'F0001' }).fehler === 'ROLLE', 'fremde Fahrten nicht');
pruef(['k6', 'v1', 'm1'].every(id => call({ aktion: 'terminExtras', token: philipp, id }).ok), 'Obmann darf überall');
obmann['Termine'].z.push(['h1', plus(3), 'Mo', '18:00', '20:00', 'U14', 'U14', 'VS Eugendorf', 'VSE', 'Trainer Toni', '', 'geplant', '', '', 'Regel', '', '']);  cache.clear();
pruef(call({ aktion: 'terminExtras', token: toni, id: 'h1' }).ok && call({ aktion: 'terminExtras', token: toni, id: 'k6' }).fehler === 'ROLLE', 'Haupttrainer:in darf beim eigenen Training');
JK.z[jkZeile(plus(5))] = [wt(plus(5)), 'Kleinfeld', 'Turnier MS Eugendorf', '']; cache.clear();
const turnier = call({ aktion: 'termine', token: kim, ansicht: 'spieler', spieler: true }).termine.find(t => t.typ === 'turnier');
pruef(turnier && call({ aktion: 'terminExtras', token: kim, ansicht: 'spieler', id: turnier.id }).ok, 'Turnier aus der eigenen Terminliste geht: ' + (turnier && turnier.id));

// ── Dateien ──
const D = (kopf, mime) => ctx.appDateiPasst_([...Buffer.from(kopf, 'latin1')].map(b => b > 127 ? b - 256 : b), mime);
pruef(D('%PDF-1.7', 'application/pdf') && D('\\\\xff\\\\xd8\\\\xff\\\\xe0', 'image/jpeg') && D('\\\\x89PNG\\\\r\\\\n', 'image/png') && D('RIFF1234WEBP', 'image/webp') && D('\\\\0\\\\0\\\\0\\\\x18ftypheic', 'image/heic') && D('\\\\xff\\\\xd8\\\\xff', 'image/heic'), 'echte Dateien');
pruef(!D('<html>', 'application/pdf') && !D('MZ', 'image/jpeg') && !D('<svg>', 'image/png') && !D('%PDF-1', 'image/png') && !D('', 'application/pdf'), 'falsche Dateien');
console.log('backend-sicherheit: ' + ok + ' Prüfungen ok');
`.replace(/\\\\/g, '\\'));
