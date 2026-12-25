// Aufruf: TZ=UTC node tests/backend-t.test.js backend/App.gs backend/Verein.gs backend/Kassa.gs
// 0.9.62 (Ladezeiten): wie oft jede lesende Aktion ins Sheet greift, und dass nach Änderungen nichts Veraltetes erscheint.
// Nutzt die Testdaten aus backend-l.test.js (alles bis „// Spieltage lesen“) und zählt dort die Zugriffe auf die Obmann-Datei mit.
const fs = require('fs'), path = require('path');
const quelle = fs.readFileSync(path.join(__dirname, 'backend-l.test.js'), 'utf8').split('\n// Spieltage lesen')[0]
  .replace("const rg = {\n        getValues() {", "const rg = {\n        getValues() { if (globalThis.LOG && !this.still) globalThis.LOG.push(Object.keys(obmann).find(n => obmann[n] === self) || 'andere');");
if (!/globalThis\.LOG/.test(quelle)) throw new Error('Testdaten in backend-l haben sich geändert');
new Function('require', 'process', 'console', quelle + '\n;(' + pruefen.toString() + ')();')(require, process, console);

function pruefen() {
  const ML2 = obmann['Memberlist Saison 26/27'], BEN = obmann['App-Benutzer'], TM = obmann['Termine'];
  // realistischer: 10 Kader mit je einem Mitglied und Training, 6 App-Spieltage
  ['U12', 'U13', 'U14 LK', 'U15 LK', 'U16', 'U20', '1LL Mixed', '2LL D', '3LL D', 'Hobby Mixed'].forEach((k, i) => {
    TM.z.push(['x' + i, plus(3 + i), 'Mo', '18:00', '20:00', k, k, 'VS Eugendorf', 'VSE', 'Ibertsberger Sebastian', '', 'geplant', '', '', 'Regel', '', '']);
    ML2.z.push(['Aktiv', true, 'V' + i, 'N' + i, 2010, '', k, '', 'v' + i + '@example.org', '', '', '', '', false, false, false, false, false, 'M01' + i, '']);
  });
  for (let i = 0; i < 6; i++) pruef(call({ aktion: 'spieltagSpeichern', token: basti, ansicht: 'obmann', datum: iso(plus(20 + i)), kader: ['Kleinfeld'], bezeichnung: 'T' + i, ort: 'Eugendorf', beginn: '10:00' }).ok, 'Spieltag ' + i);

  globalThis.LOG = [];
  const kalt = () => [...cache.keys()].forEach((k) => { if (!/^sitz:/.test(k)) cache.delete(k); });
  const lese = (a) => { LOG.length = 0; const x = call(a), je = {}; LOG.forEach((n) => { je[n] = (je[n] || 0) + 1; }); return { x, je, summe: LOG.length }; };
  const ANFRAGEN = [];
  for (const an of ['trainer', 'obmann', 'spieler']) for (const aktion of ['termine', 'news', 'spieltage', 'events', 'buffet', 'trikot', 'bilder'].concat(an === 'spieler' ? ['profil'] : ['mitglieder', 'anwesenheit']))
    ANFRAGEN.push({ aktion, token: basti, ansicht: an, tage: 70, alle: an === 'obmann' || aktion === 'anwesenheit', spieler: an === 'spieler' });

  // 1. Jeder Tab höchstens so oft wie nötig (Memberlist: Kopf, Anzeige, Werte); vorher z. B. „Termine“ 8× bei den Spieltagen
  const grenze = { 'Memberlist Saison 26/27': 4, 'Trainings': 2, 'Trainer': 2, 'App-Benutzer': 2 };
  ANFRAGEN.forEach((a) => { kalt(); const l = lese(a); pruef(l.x.ok, a.aktion);
    Object.keys(l.je).forEach((n) => pruef(l.je[n] <= (grenze[n] || 1), `${a.ansicht} ${a.aktion}: ${n} ${l.je[n]}× gelesen`)); });

  // 2. Nach dem Aufwärmen (alle 10 Minuten): fast nichts mehr aus dem Sheet, Ergebnis gleich wie frisch gelesen
  const ohne = (x) => JSON.stringify(x, (k, v) => (k === 'stand' ? undefined : v));
  const frisch = ANFRAGEN.map((a) => { kalt(); return ohne(call(a)); });
  kalt(); ctx.AppAufwaermen();
  ANFRAGEN.forEach((a, i) => { const l = lese(a); pruef(l.summe <= 1, `${a.ansicht} ${a.aktion} nach dem Aufwärmen: ${JSON.stringify(l.je)}`);
    pruef(ohne(l.x) === frisch[i], `${a.ansicht} ${a.aktion}: aus dem Speicher gleich wie aus dem Sheet`); });

  // 2b. 0.9.105: App-Start („ich“) liest nach dem Aufwärmen nur noch App-Benutzer frisch, auch wenn inzwischen jemand etwas gespeichert hat
  [basti, sepp, rita].forEach((t) => { ctx.AppAufwaermen(); cache.set('gen', 'neu-' + t); const l = lese({ aktion: 'ich', token: t });
    pruef(l.x.ok && Object.keys(l.je).every((n) => n === 'App-Benutzer' || n === 'App-Sitzungen') && l.je['App-Benutzer'] <= 1, 'ich nach dem Aufwärmen: ' + JSON.stringify(l.je));
    kalt(); const f = lese({ aktion: 'ich', token: t }); pruef(ohne(f.x) === ohne(l.x), 'ich: gleich wie frisch'); pruef((f.je['Memberlist Saison 26/27'] || 0) <= 3, 'ich kalt: ' + JSON.stringify(f.je)); });

  kalt(); ctx.AppAufwaermen();
  // 3. Direkt im Sheet geändert: erst nach dem nächsten Aufwärmen oder nach „Daten neu laden“ (nur Obmann / Vorstand)
  const anna = () => JSON.stringify(call({ aktion: 'mitglieder', token: basti, ansicht: 'obmann', kader: 'Kleinfeld' })), zAnna = ML2.z.find((z) => z[18] === 'M0001');
  zAnna[2] = 'Direktanna'; pruef(!/Direktanna/.test(anna()), 'Sheet-Änderung erscheint verzögert');
  ctx.AppAufwaermen(); pruef(/Direktanna/.test(anna()), 'Aufwärmen übernimmt Sheet-Änderungen');
  zAnna[2] = 'Zweitanna'; pruef(call({ aktion: 'neuLesen', token: sepp }).fehler === 'ROLLE' && !/Zweitanna/.test(anna()), 'Mitglied darf nicht neu lesen');
  pruef(call({ aktion: 'neuLesen', token: rita }).ok && /Zweitanna/.test(anna()), 'Daten neu laden übernimmt sofort (Vorstand)');

  // 4. Änderungen aus der App gelten sofort, auch wenn gerade alles vorgehalten wird
  const sofort = (aktion, lesen, muster, name) => { ctx.AppAufwaermen(); const x = call(aktion); pruef(x.ok, name + ': ' + JSON.stringify(x).slice(0, 200)); pruef(muster.test(JSON.stringify(call(lesen))), name + ' sofort sichtbar'); return x; };
  sofort({ aktion: 'newsSpeichern', token: basti, art: 'info', titel: 'Neue Dressen', text: 'x', anzeigenBis: iso(plus(5)) }, { aktion: 'news', token: sepp, ansicht: 'spieler' }, /Neue Dressen/, 'News');
  sofort({ aktion: 'spieltagSpeichern', token: basti, ansicht: 'obmann', datum: iso(plus(33)), kader: ['Kleinfeld'], bezeichnung: 'Sofortturnier', ort: 'Eugendorf', beginn: '10:00' },
    { aktion: 'spieltage', token: philipp, ansicht: 'trainer' }, /Sofortturnier/, 'Spieltag');
  const zusage = (antwort) => call({ aktion: 'zusage', token: sepp, id: 'k6', antwort, grund: 'krank' });
  ctx.AppAufwaermen(); const vor = ohne(call({ aktion: 'termine', token: sepp, tage: 70, spieler: true }));
  pruef(zusage('ab').ok, 'Absage'); const nach = ohne(call({ aktion: 'termine', token: sepp, tage: 70, spieler: true }));
  pruef(vor !== nach && /"meineAntwort":"ab"/.test(nach), 'Absage sofort sichtbar');

  // 5. Schreiben nie mit vorgehaltenen Zeilennummern: von Hand darüber eingefügte Zeile
  ctx.AppAufwaermen(); BEN.z.splice(2, 0, [true, 'Neu Nora', 'nora@example.org', 'Spieler', '', '', '', false, 'U18', '', '', '']);
  pruef(call({ aktion: 'spitzname', token: sepp, wert: 'Seppi' }).ok, 'Spitzname');
  pruef(BEN.z[2].indexOf('Seppi') < 0 && BEN.z.filter((z) => z.indexOf('Seppi') >= 0).every((z) => z[2] === 'sepp@example.org'), 'Schreiben trifft die richtige Zeile');
  // 6. Neuer Zugang wirkt sofort, gesperrter bei Änderungen und beim App-Start sofort
  ctx.AppAufwaermen(); BEN.z.push([true, 'Spät Susi', 'susi@example.org', 'Spieler', '', '', '', false, 'U18', '', '', '']);
  pruef(call({ aktion: 'termine', token: sitzung('susi@example.org'), tage: 70 }).ok, 'neuer Zugang ohne Warten');
  ctx.AppAufwaermen(); BEN.z.find((z) => z[2] === 'sepp@example.org')[0] = false;
  const ich = call({ aktion: 'ich', token: sepp }); pruef(!ich.ok || ich.benutzer.gesperrt, 'gesperrt: App-Start ' + JSON.stringify(ich).slice(0, 120));
  pruef(!zusage('zu').ok, 'gesperrt: keine Änderung mehr');
  // 7. Unbekannte (neue) Aktion gilt als Schreiben: verwirft alles
  ctx.AppAufwaermen(); const g = cache.get('bgen'); call({ aktion: 'gibtsNicht', token: basti }); pruef(cache.get('bgen') !== g, 'unbekannte Aktion verwirft die Grunddaten');
  // 8. Nachts wird nicht aufgewärmt (Laufzeit-Kontingent der Trigger)
  const fd = ctx.Utilities.formatDate, uhr = (u) => { ctx.Utilities.formatDate = (d, tz, f) => f === 'HH:mm' ? u : fd(d, tz, f); const x = ctx.AppAufwaermen(); ctx.Utilities.formatDate = fd; return x; };
  pruef(uhr('23:10').ruhe && uhr('04:50').ruhe && uhr('05:00').grunddaten && uhr('22:50').grunddaten, 'Ruhezeit 23 bis 5 Uhr');
  console.log('backend-t: ' + ok + ' Prüfungen ok');
}
