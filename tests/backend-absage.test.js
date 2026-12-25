// Aufruf: node tests/backend-absage.test.js backend/App.gs backend/Verein.gs backend/Kassa.gs
// Späte Absage (Basti 24.12.): Wer angemeldet war, braucht in den letzten 12 h vor dem Training eine Begründung – in allen Kadern
const fs = require('fs'), path = require('path'), assert = require('assert');
// Gleiche Testdaten und Google-Nachbildung wie backend-s (fester Tag: Mi. 23.12.2026, 12:00)
const kopf = fs.readFileSync(path.join(__dirname, 'backend-s.test.js'), 'utf8').split('const TM = obmann')[0];
const { ctx, call, obmann, props, plus, iso, sitzung, philipp } =
  new Function('require', 'process', kopf + '\nreturn { ctx, call, obmann, props, plus, iso, sitzung, philipp };')(require, process);
let ok = 0; const pruef = (c, m) => { assert(c, m); ok++; };
const TM = obmann['Termine'], ZU = obmann['App-Zusagen'], BN = obmann['App-Benutzer'];
const zugang = (name, mail, rollen) => BN.z.push([true, name, mail, rollen, '', '', '', false, 'U18', '', '', '']);
zugang('Ulm Uwe', 'uwe@example.org', 'Spieler'); zugang('Gast Gabi', 'gabi@example.org', 'Gast');
const uwe = sitzung('uwe@example.org'), gabi = sitzung('gabi@example.org');
const training = (id, tag, von, bis) => TM.z.push([id, plus(tag), 'Mi', von, bis, 'U18', 'U18', 'MS Eugendorf', 'MSE', 'Obermann Paul', '', 'geplant', '', '', 'Regel', '', '']);
training('heute', 0, '18:00', '20:00'); training('genau12', 1, '00:00', '01:00'); training('knapp', 1, '00:01', '01:00'); training('morgen', 1, '18:00', '20:00');
const neu = () => pruef(call({ aktion: 'neuLesen', token: philipp, ansicht: 'obmann' }).ok, 'neu gelesen'); neu();
const sage = (id, antwort, x, token = uwe) => call(Object.assign({ aktion: 'zusage', token, id, antwort, ansicht: 'spieler' }, x));
const termin = (id) => call({ aktion: 'termine', token: uwe, spieler: true, ansicht: 'spieler' }).termine.find((t) => t.id === id);
const verlangt = (r, m) => pruef(!r.ok && r.fehler === 'GRUND' && /12 Stunden/.test(r.text), m + ' ' + JSON.stringify(r));
const geht = (r, m) => pruef(r.ok, m + ' ' + JSON.stringify(r));
const stand = (id) => { const z = ZU.z.filter((x) => x[0] === id && x[4] === 'uwe@example.org').pop(); return z ? z[5] + '|' + z[8] + '|' + z[6] : ''; };

// ── Ohne vorherige Zusage: Absage bleibt formlos ──
geht(sage('heute', 'ab'), 'nie angemeldet – Absage ohne Grund');
geht(sage('heute', ''), 'zurückgenommen');
// ── Zugesagt und keine 12 h mehr ──
geht(sage('heute', 'zu'), 'zugesagt');
verlangt(sage('heute', 'ab'), 'Absage ohne Grund');
verlangt(sage('heute', 'ab', { grund: 'erfunden' }), 'unbekannter Grund');
verlangt(sage('heute', ''), 'Zusage still zurücknehmen geht auch nicht');
let r = sage('heute', 'ab', { grund: 'sonstiges' }); pruef(!r.ok && /kurz schreiben/.test(r.text), '„Sonstiges“ braucht Text ' + r.text);
pruef(stand('heute') === 'zu||', 'abgelehnt heißt: weiter zugesagt ' + stand('heute'));
geht(sage('heute', 'ab', { grund: 'verletzt', kommentar: 'Knöchel' }), 'mit Grund'); pruef(stand('heute') === 'ab|verletzt|Knöchel', stand('heute'));
verlangt(sage('heute', 'ab'), 'der Grund lässt sich nicht nachträglich löschen');
geht(sage('heute', 'ab', { grund: 'krank' }), 'Grund ändern');
geht(sage('heute', 'zu'), 'doch wieder dabei');
// ── Grenze ──
['genau12', 'knapp', 'morgen'].forEach((id) => geht(sage(id, 'zu'), id));
verlangt(sage('genau12', 'ab'), 'genau 12 h vorher'); geht(sage('knapp', 'ab'), '12 h 1 min vorher ohne Grund'); geht(sage('morgen', 'ab'), 'früh genug ohne Grund');
geht(sage('morgen', 'zu'), 'wieder'); geht(sage('morgen', ''), 'früh genug zurücknehmen');
// ── Anzeige: Zeitpunkt, ab dem ein Grund nötig ist ──
pruef(termin('genau12').grundAb <= Date.now() && termin('knapp').grundAb > Date.now() && termin('knapp').grundAb <= Date.now() + 60000, 'Zeitpunkt stimmt ' + (termin('knapp').grundAb - Date.now()));
// ── Schnuppergäste und Turniere sind nicht betroffen ──
geht(sage('heute', 'zu', {}, gabi), 'Gast sagt zu'); geht(sage('heute', '', {}, gabi), 'Gast nimmt zurück');
const JK = obmann['JK-Daten'].z, de = iso(plus(14)).split('-').reverse().join('.'); JK.find((x) => String(x[0]).includes(de))[0] = plus(0);
JK.find((x) => x[0] === plus(0) || String(x[0]) === String(plus(0)))[1] = 'U18'; neu();
const tu = 'T|' + iso(plus(0)) + '|U18'; geht(sage(tu, 'zu'), 'Turnier zugesagt'); geht(sage(tu, 'ab'), 'Turnier ohne Grund abgesagt'); pruef(!termin(tu).grundAb, 'Turnier ohne Zeitpunkt');
// ── Automatisch zugesagt (Haupttrainer:in hat „Absagen“ gewählt) zählt als angemeldet ──
props.ZUSAGE_STANDARD = JSON.stringify({ 'obermann paul': [{ ab: iso(plus(-3)) + ' 08:00', m: 'zu' }] });
training('auto', 0, '19:00', '20:00'); neu();
pruef(termin('auto').meineAuto, 'automatisch zugesagt');
verlangt(sage('auto', 'ab'), 'automatische Zusage, Absage ohne Grund'); geht(sage('auto', 'ab', { grund: 'krank' }), 'mit Grund');
geht(sage('auto', ''), 'Absage zurücknehmen'); geht(sage('auto', ''), 'eigene Zusage zurücknehmen: gilt weiter als zugesagt'); pruef(termin('auto').meineAntwort === 'zu', 'weiter dabei');
// ── Leistungskader-Regel (jede Absage mit Grund) bleibt ──
delete props.ZUSAGE_STANDARD; props.TRAININGSREGELN = JSON.stringify({ U18: { min: 2, max: 0, frist: 0, spaet: 1, grund: true } }); neu();
r = sage('morgen', 'ab'); pruef(!r.ok && r.fehler === 'EINGABE' && /Grund/.test(r.text), 'auch früh und ohne Zusage ein Grund ' + JSON.stringify(r));
console.log('backend-absage: ' + ok + ' Prüfungen ok');
