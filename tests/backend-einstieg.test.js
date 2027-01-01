// Aufruf: node tests/backend-einstieg.test.js backend/App.gs backend/Verein.gs backend/Kassa.gs backend/Push.gs
// 0.9.139: Wer sich zum ersten Mal anmeldet, steht 7 Tage in den News des Obmanns
const fs = require('fs'), path = require('path'), assert = require('assert');
// Gleiche Testdaten und Google-Nachbildung wie backend-s (fester Tag: Mi. 23.12.2026, 12:00)
const kopf = fs.readFileSync(path.join(__dirname, 'backend-s.test.js'), 'utf8').split('const TM = obmann')[0];
const { ctx, call, obmann, props, plus, iso, sitzung, philipp, pushes } =
  new Function('require', 'process', kopf + '\nreturn { ctx, call, obmann, props, plus, iso, sitzung, philipp, pushes };')(require, process);
let ok = 0; const pruef = (c, m) => { assert(c, m); ok++; }, gleich = (a, b, m) => { assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b, m + ' → ' + JSON.stringify(a)); ok++; };
const BN = obmann['App-Benutzer'], SZ = obmann['App-Sitzungen'];
const zugang = (name, mail, rollen, spielt, kader = '') => BN.z.push([true, name, mail, rollen, '', kader, '', false, spielt, '', '', '']);
[['Alt Anna', 'anna@example.org', 'Spieler', 'U18'], ['Neu Nina', 'nina@example.org', 'Spieler', 'Kleinfeld'], ['Wieder Willi', 'willi@example.org', 'Spieler', 'U18'],
  ['Mixed Maria', 'maria@example.org', 'Spieler', '2LL Mixed'], ['Trainer Tina', 'tina@example.org', 'Trainer', '', 'Kleinfeld'], ['Gast Gabi', 'g0001@' + ctx.APP_GAST_DOMAIN, 'Gast', 'U18']].forEach((z) => zugang(...z));
const alt = (mail, tage) => SZ.appendRow(['h' + mail + tage, mail, plus(tage), plus(100), plus(tage), '']);
ctx.APP_EINSTIEG_AB = iso(plus(-1));
SZ.z.forEach((z, i) => { if (i > 1 && z[2] instanceof Date) z[2] = plus(-5); });   // die Zugänge der Testdaten sind schon länger dabei
alt('anna@example.org', -10); alt('anna@example.org', 0);                          // zweites Gerät: nicht neu
alt('nina@example.org', -1); alt('nina@example.org', 0);                           // gestern zum ersten Mal
alt('willi@example.org', 0); props['EIN_' + ctx.appHash_('willi@example.org').slice(0, 24)] = JSON.stringify({ am: iso(plus(-6)) });   // war schon da, neu angemeldet
alt('g0001@' + ctx.APP_GAST_DOMAIN, 0); alt('f0001@' + ctx.APP_FAN_DOMAIN, 0);
const news = (o = {}) => { call({ aktion: 'neuLesen', token: philipp, ansicht: 'obmann' }); return call(Object.assign({ aktion: 'news', token: philipp, ansicht: 'obmann', aufgaben: true }, o)).news.filter((n) => n.art === 'einstieg'); };
const kurz = (l) => l.map((n) => [n.datum, n.leute.map((p) => p.name + '|' + p.kader.join() + (p.trainer ? '|T' : ''))]);
gleich(news(), [], 'vor dem Einrichten nichts');
pruef(ctx.appEinstiegEinrichten_() === true && ctx.appEinstiegEinrichten_() === false, 'Einrichten nur einmal');
gleich(kurz(news()), [[iso(plus(-1)), ['Nina Neu|Kleinfeld']]], 'nachgetragen: nur wer wirklich neu ist');
gleich(news()[0].titel, 'Neu in der App: Nina Neu', 'Titel für ältere App-Versionen');

// Anmelden mit Code
const anmelden = (mail) => { ctx.appCodeFalsch_ = () => null; const r = call({ aktion: 'codePruefen', email: mail, code: '123456', geraet: 'iPhone' }); pruef(r.ok, JSON.stringify(r)); return r.token; };
pushes.length = 0;
const tok = anmelden('maria@example.org'); anmelden('tina@example.org'); anmelden('anna@example.org');
gleich(kurz(news()), [[iso(plus(0)), ['Maria Mixed|2LL Mixed', 'Tina Trainer|Kleinfeld|T']], [iso(plus(-1)), ['Nina Neu|Kleinfeld']]], 'je Tag ein Eintrag, neuester zuerst');
gleich(pushes, [], 'keine Push-Nachricht');
call({ aktion: 'abmelden', token: tok }); anmelden('maria@example.org');
gleich(news()[0].leute.length, 2, 'abmelden und neu anmelden zählt nicht');
gleich([news({ ansicht: 'trainer' }).length, call({ aktion: 'news', token: anmelden('nina@example.org'), ansicht: 'obmann' }).news.filter((n) => n.art === 'einstieg').length], [0, 0], 'nur in der Ansicht Obmann und nur für Obleute');

// neue E-Mail für denselben Zugang
BN.z.find((z) => z[2] === 'maria@example.org')[2] = 'maria.neu@example.org'; ctx.appEinstiegUmzug_('maria@example.org', 'maria.neu@example.org'); anmelden('maria.neu@example.org');
gleich(kurz(news())[0][1], ['Maria Mixed|2LL Mixed', 'Tina Trainer|Kleinfeld|T'], 'neue Adresse ist kein neuer Mensch');
zugang('Gast Gabi', 'gabi@example.org', 'Spieler', 'U18'); ctx.appEinstiegUmzug_('g0001@' + ctx.APP_GAST_DOMAIN, 'gabi@example.org'); anmelden('gabi@example.org');
gleich(news()[0].leute.length, 2, 'Schnupperer, der Mitglied wird, ist nicht nochmals neu');
zugang('Offen Olga', 'olga@example.org', 'Spieler', 'U18'); BN.z.at(-1)[2] = 'olga.neu@example.org'; ctx.appEinstiegUmzug_('olga@example.org', 'olga.neu@example.org'); anmelden('olga.neu@example.org');
gleich(news()[0].leute.length, 3, 'nie angemeldet, dann neue Adresse: zählt bei der ersten Anmeldung');

// 0.9.143: Spalte „App“ in der Mitgliederliste, nur für den Obmann
{
  const ids = (z) => JSON.parse(JSON.stringify(Object.keys(ctx.appEinstiegIds_()).filter((i) => z.includes(i)).sort()));
  const ml = (o = {}) => { call({ aktion: 'neuLesen', token: philipp, ansicht: 'obmann' }); return call(Object.assign({ aktion: 'mitglieder', token: philipp, ansicht: 'obmann', alle: true }, o)); };
  const [m1, m2, m3, m4] = ml().mitglieder.map((m) => m.id).filter((id) => id && !BN.z.some((z) => String(z[9]).includes(id)));
  pruef(m1 && m2 && m3, 'genug Mitglieder ohne Zugang in den Testdaten');
  const mit = (mail, id) => { BN.z.find((x) => x[2] === mail)[9] = id; };   // Spalte 10 = Mitglieds-ID
  mit('nina@example.org', m1 + ', ' + m2); zugang('Nie Norbert', 'nie@example.org', 'Spieler', 'U18'); mit('nie@example.org', m3);
  const da = {}; ml().mitglieder.forEach((m) => { da[m.id] = m.inApp; });
  gleich([da[m1], da[m2], da[m3]], [true, true, false], 'Zugang der Eltern zählt für alle Kinder, ohne Anmeldung ✗');
  gleich(ids([m1, m2, m3]), [m1, m2].sort(), 'IDs');
  const vor = ctx.appMitglieder_({ rollen: ['vorstand', 'obmann'], nurLesen: true, kader: [], name: 'V' }, { ansicht: 'obmann', alle: true });
  pruef(vor.mitglieder.length && vor.mitglieder.every((m) => !('inApp' in m)), 'Vorstand sieht die Spalte nicht');
  const merk = props.EINGESTIEGEN; delete props.EINGESTIEGEN; pruef(ml().mitglieder.every((m) => !('inApp' in m)), 'nicht eingerichtet: keine Spalte'); props.EINGESTIEGEN = merk;
  BN.z.pop(); mit('nina@example.org', '');
}

// persönliche Einladung steht schon als „Neu angemeldet“ da
ctx.appNeuAnmeldung_('Olga Offen', 'Mitglied', [], []);
gleich(news()[0].leute.length, 2, 'nicht doppelt');
// gesperrt → weg, nach 7 Tagen weg, Fehler stört die Anmeldung nicht
BN.z.find((z) => z[2] === 'tina@example.org')[0] = false; gleich(kurz(news())[0][1], ['Maria Mixed|2LL Mixed'], 'gesperrter Zugang');
props.EINSTIEGE = JSON.stringify([{ am: iso(plus(-8)), l: ['nina@example.org'] }]); gleich(news(), [], 'nach 7 Tagen weg');
zugang('Letzter Leo', 'leo@example.org', 'Spieler', 'U18'); ctx.appEinstiegBekannt_ = () => { throw new Error('Test'); }; const e = console.error; console.error = () => {}; anmelden('leo@example.org'); console.error = e;
// Platz: 250 Zugänge an einem Tag passen in eine Eigenschaft
const viele = Array.from({ length: 250 }, (_, i) => 'vorname.nachn' + String(i).padStart(3, '0') + '@gmail.com'); ctx.appListPropSetzen_('EINSTIEGE', [{ am: iso(plus(0)), l: viele }], 8);
pruef(JSON.parse(props.EINSTIEGE)[0].l.length === 250 && props.EINSTIEGE.length < 9000, 'Platz ' + props.EINSTIEGE.length);
console.log('backend-einstieg: ' + ok + ' Prüfungen ok');
