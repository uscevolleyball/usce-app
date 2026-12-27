// Aufruf: node tests/backend-u.test.js backend/App.gs backend/Verein.gs backend/Kassa.gs
// 0.9.67: Automatische Zu- bzw. Absage je Haupttrainer:in – Wahl, Listen, eigene Antworten, neue Termine, Turniere, Regeln, Umtragen, Anwesenheit, Kalender
const fs = require('fs'), path = require('path'), assert = require('assert');
// Gleiche Testdaten und Google-Nachbildung wie backend-s (fester Tag: Mi. 23.12.2026, 12:00)
const kopf = fs.readFileSync(path.join(__dirname, 'backend-s.test.js'), 'utf8').split('const TM = obmann')[0];
const { ctx, call, obmann, props, plus, iso, sitzung, basti, philipp, sepp, toni, pushes } =
  new Function('require', 'process', kopf + '\nreturn { ctx, call, obmann, props, plus, iso, sitzung, basti, philipp, sepp, toni, pushes };')(require, process);
let ok = 0; const pruef = (c, m) => { assert(c, m); ok++; }, gleich = (a, b, m) => { assert.deepStrictEqual(a, b, m + ' → ' + JSON.stringify(a)); ok++; };
const TM = obmann['Termine'], ZU = obmann['App-Zusagen'], BN = obmann['App-Benutzer'], ML = obmann['Memberlist Saison 26/27'];
const mitglied = (vor, nach, kader, mail, id, status = 'Aktiv') => ML.z.push([status, true, vor, nach, 2010, '', kader, '', mail, '', '', '', '', false, false, false, false, false, id, '']);
const zugang = (name, mail, rollen, spielt, ids) => BN.z.push([true, name, mail, rollen, '', '', '', false, spielt, ids, '', '']);
mitglied('Eva', 'Eltern', 'U18', 'mama@example.org', 'M0010'); mitglied('Tom', 'Eltern', 'U18', 'mama@example.org', 'M0011');
mitglied('Weg', 'Ist', 'U18', 'weg@example.org', 'M0012', 'Inaktiv');
zugang('Ulm Uwe', 'uwe@example.org', 'Spieler', 'U18', 'M0007'); zugang('Mama Eltern', 'mama@example.org', 'Spieler', 'U18', 'M0010, M0011');
zugang('Gast Gabi', 'gabi@example.org', 'Gast', 'U18', ''); zugang('Extern Edi', 'edi@example.org', 'Spieler', 'U18', '');
const uwe = sitzung('uwe@example.org'), mama = sitzung('mama@example.org'), edi = sitzung('edi@example.org');
const neu = () => pruef(call({ aktion: 'neuLesen', token: philipp, ansicht: 'obmann' }).ok, 'neu gelesen');
neu();
const termin = (token, id, x) => { const r = call(Object.assign({ aktion: 'termine', token, ansicht: 'trainer' }, x)); assert(r.ok, JSON.stringify(r)); return r.termine.concat(r.rueckblick).find((t) => t.id === id); };
const alsTrainer = (id) => termin(philipp, id), alsUwe = (id) => termin(uwe, id, { spieler: true, ansicht: 'spieler' }), alsKind = (id, k) => termin(mama, id, { spieler: true, ansicht: 'spieler', fuer: k });
const sage = (token, id, antwort, x) => call(Object.assign({ aktion: 'zusage', token, id, antwort, ansicht: 'spieler' }, x));
const ALLE = ['Eltern Eva', 'Eltern Tom', 'Extern Edi', 'Ulm Uwe'], z = (t) => [t.zusagen.zu.slice().sort(), t.zusagen.ab.slice().sort()];

// ── Vor der Wahl: alles wie bisher ──
let r = call({ aktion: 'trainingsRegeln', token: philipp, ansicht: 'trainer' });
pruef(r.haupttrainer === true && r.zusageStandard === '', 'Haupttrainer noch ohne Wahl');
pruef(!alsTrainer('m1').zusagen && !alsTrainer('m1').standard && alsUwe('m1').meineAntwort === '', 'ohne Wahl keine automatischen Antworten');
pruef(call({ aktion: 'trainingsRegeln', token: toni, ansicht: 'trainer' }).haupttrainer === false, 'Toni leitet nichts');
// ── Rechte und Eingaben ──
pruef(/Haupttrainer/.test(call({ aktion: 'zusageStandard', token: toni, m: 'zu' }).text), 'nur Haupttrainer:innen');
pruef(!call({ aktion: 'zusageStandard', token: sepp, m: 'zu' }).ok && !call({ aktion: 'zusageStandard', token: philipp, m: 'x' }).ok && !props.ZUSAGE_STANDARD, 'Mitglied und falscher Wert abgelehnt');

// ── „Absagen“: alle gelten als zugesagt ──
r = call({ aktion: 'zusageStandard', token: philipp, m: 'zu' });
pruef(r.ok && /zugesagt, bis sie absagen/.test(r.text), JSON.stringify(r));
pruef(call({ aktion: 'trainingsRegeln', token: philipp, ansicht: 'trainer' }).zusageStandard === 'zu', 'Wahl gespeichert');
let t = alsTrainer('m1');
gleich(z(t), [ALLE, []], 'alle zugesagt, ohne Inaktive und Gäste');
pruef(t.standard === 'zu' && t.kannUmtragen && t.zusagen.koepfe.every((k) => k.auto && k.a === 'zu') && ZU.getLastRow() === 2, 'als automatisch markiert, keine Zeile im Sheet');
gleich(t.zusagen.koepfe.map((k) => k.n).sort(), ['Edi', 'Eva', 'Tom', 'Uwe'], 'Vornamen');
pruef(!termin(basti, 'v1').zusagen, 'Trainings anderer Haupttrainer:innen unberührt');
t = alsUwe('m1'); pruef(t.meineAntwort === 'zu' && t.meineAuto && t.kannZusagen, 'Uwe sieht: zugesagt (automatisch)');
t = alsKind('m1', 'M0011'); pruef(t.meineAntwort === 'zu' && t.meineAuto, 'Kind über den Eltern-Zugang');
// neuer Termin und neues Mitglied sofort dabei
TM.z.push(['m2', plus(18), 'Di', '18:00', '20:00', 'U18', 'U18', 'MS Eugendorf', 'MSE', 'Obermann Paul', '', 'geplant', '', '', 'Regel', '', '']);
TM.z.push(['m0', plus(-2), 'Di', '18:00', '20:00', 'U18', 'U18', 'MS Eugendorf', 'MSE', 'Obermann Paul', '', 'geplant', '', '', 'Regel', '', '']);
TM.z.push(['mh', plus(0), 'Mi', '11:00', '12:30', 'U18', 'U18', 'MS Eugendorf', 'MSE', 'Obermann Paul', '', 'geplant', '', '', 'Regel', '', '']);
TM.z.push(['mx', plus(19), 'Mi', '18:00', '20:00', 'U18', 'U18', 'MS Eugendorf', 'MSE', 'Obermann Paul', '', 'abgesagt', 'krank', '', 'Regel', '', '']);
neu();
gleich(z(alsTrainer('m2')), [ALLE, []], 'neu erstellter Termin');
pruef(!alsTrainer('m0').zusagen && !alsTrainer('mh').zusagen && !alsTrainer('mx').zusagen, 'Vergangenes, schon Begonnenes und Abgesagtes bleibt');
// eigene Absage, zurücknehmen
r = sage(uwe, 'm1', 'ab', { grund: 'schule' }); pruef(r.ok && !r.auto, JSON.stringify(r));
t = alsTrainer('m1'); gleich(z(t), [ALLE.slice(0, 3), ['Ulm Uwe']], 'Absage zählt'); gleich(t.zusagen.abText, ['Ulm Uwe (Schule / Arbeit)'], 'mit Grund');
pruef(!alsUwe('m1').meineAuto && alsUwe('m1').meineAntwort === 'ab', 'eigene Antwort');
r = sage(uwe, 'm1', ''); pruef(r.ok && r.antwort === 'zu', 'zurückgenommene Absage = wieder zugesagt ' + JSON.stringify(r)); gleich(z(alsTrainer('m1')), [ALLE, []], 'wieder alle');
r = sage(uwe, 'm1', ''); pruef(r.ok && r.antwort === 'zu' && r.auto, 'zurückgenommene Zusage = automatisch');
sage(mama, 'm1', 'ab', { fuer: 'M0010' }); gleich(z(alsTrainer('m1')), [['Eltern Tom', 'Extern Edi', 'Ulm Uwe'], ['Eltern Eva']], 'Geschwister getrennt');
pruef(alsKind('m1', 'M0010').meineAntwort === 'ab' && alsKind('m1', 'M0011').meineAntwort === 'zu', 'je Kind');

// ── Umschalten auf „Zusagen“: alle ohne Antwort sind uneingetragen, eigene Antworten bleiben ──
sage(edi, 'm1', 'zu');
ctx.Utilities.formatDate = ((alt) => (d, tz, f) => (f === 'HH:mm' ? '12:05' : alt(d, tz, f)))(ctx.Utilities.formatDate);
r = call({ aktion: 'zusageStandard', token: philipp, m: 'offen' }); pruef(r.ok && /uneingetragen, bis sie zu- oder absagen/.test(r.text), r.text);
t = alsTrainer('m1'); gleich(z(t), [['Extern Edi'], ['Eltern Eva']], 'eigene Antworten bleiben, der Rest ist uneingetragen');
gleich(t.zusagen.abText, ['Eltern Eva'], 'nur echte Absagen');
t = alsUwe('m2'); pruef(t.meineAntwort === '' && !t.meineAuto && t.standard === 'offen' && !alsTrainer('m2').zusagen, 'Uwe: uneingetragen');
// Startseite erinnert ans Antworten
const news = (token, x) => call(Object.assign({ aktion: 'news', token }, x)).news;
TM.z.push(['m3', plus(1), 'Do', '18:00', '20:00', 'U18', 'U18', 'MS Eugendorf', 'MSE', 'Obermann Paul', '', 'geplant', '', '', 'Regel', '', '']); neu();
pruef(news(uwe, { ansicht: 'spieler' }).some((n) => n.titel === 'Bitte zu- oder absagen: U18'), 'Erinnerung');
sage(uwe, 'm3', 'zu'); pruef(!news(uwe, { ansicht: 'spieler' }).some((n) => /zusagen/.test(n.titel)), 'nach der Zusage weg');
// ── Regeln: Maximum, Frist, Begründung ──
props.TRAININGSREGELN = JSON.stringify({ U18: { min: 2, max: 2, frist: 48, spaet: 1, grund: true } }); neu();
pruef(!news(philipp, { ansicht: 'trainer' }).some((n) => n.art === 'absage' && /Eltern Tom/.test(n.titel)), 'keine Antwort ist keine Absage-Meldung');
r = sage(edi, 'm2', 'ab'); pruef(!r.ok && /Grund/.test(r.text), 'wer absagt, braucht einen Grund');
r = sage(edi, 'm2', 'ab', { grund: 'krank' }); pruef(r.ok && sage(edi, 'm2', '').antwort === '', 'mit Grund ok, zurückgenommen = uneingetragen');
r = sage(mama, 'm3', 'zu', { fuer: 'M0010' }); pruef(r.ok && r.spaet, 'nach der Frist zugesagt = Spätmeldung');
r = sage(edi, 'm3', 'zu'); pruef(!r.ok && /voll/.test(r.text), 'voll');
ctx.Utilities.formatDate = ((alt) => (d, tz, f) => (f === 'HH:mm' ? '12:10' : alt(d, tz, f)))(ctx.Utilities.formatDate);
call({ aktion: 'zusageStandard', token: philipp, m: 'zu' });
r = sage(edi, 'm3', 'zu'); pruef(r.ok && !r.spaet, 'schon automatisch dabei: keine Spätmeldung, nicht „voll“ ' + JSON.stringify(r));
r = sage(mama, 'm3', 'ab', { fuer: 'M0011' }); pruef(!r.ok && /Grund/.test(r.text), 'Begründung bleibt Pflicht');
sage(mama, 'm3', 'ab', { fuer: 'M0011', grund: 'krank' }); r = sage(mama, 'm3', '', { fuer: 'M0011' }); pruef(!r.ok && /voll/.test(r.text), 'Absage zurücknehmen prüft Maximum ' + JSON.stringify(r));
pruef(!news(uwe, { ansicht: 'spieler' }).some((n) => /zusagen|absagen/.test(n.titel)), 'automatisch zugesagt: keine Erinnerung');
delete props.TRAININGSREGELN; neu();
// ── Umtragen einer automatischen Zusage ──
t = alsTrainer('m2'); let k = t.zusagen.koepfe.find((x) => x.n === 'Uwe').k; const zeilen = ZU.getLastRow();
r = call({ aktion: 'zusageSetzen', token: philipp, ansicht: 'trainer', id: 'm2', k, antwort: 'ab', grund: 'krank' }); pruef(r.ok, JSON.stringify(r));
pruef(ZU.getLastRow() === zeilen + 1 && ZU.z[zeilen].slice(0, 6).join('|').endsWith('U18|Ulm Uwe|uwe@example.org|ab'), JSON.stringify(ZU.z[zeilen]));
pruef(obmann['App-Protokoll'].z.at(-1)[5] === 'Zusage (automatisch)' && pushes.at(-1).an.join() === 'uwe@example.org' && alsUwe('m2').meineAntwort === 'ab', 'Protokoll, Nachricht, Anzeige');
pruef(!call({ aktion: 'zusageSetzen', token: philipp, ansicht: 'trainer', id: 'm2', k: '0'.repeat(24), antwort: 'ab' }).ok, 'unbekannte Person');
// ── 0.9.104: Kader ohne Antwort (pool) – eintragen und wieder zurück ──
{
  const alt = props.ZUSAGE_STANDARD, hole = (tok, id, x) => { const r = call(Object.assign({ aktion: 'termine', token: tok, ansicht: 'trainer' }, x)), t = r.termine.concat(r.rueckblick).find((y) => y.id === id); return { t, offen: t.pool ? t.pool.map((i) => r.pool[i].n).sort() : null, r }; };
  const setze = (n, antwort, x) => { const h = hole(philipp, 'm2'), p = (h.t.zusagen ? h.t.zusagen.koepfe : []).concat((h.t.pool || []).map((i) => h.r.pool[i])).find((y) => y.n === n); return call(Object.assign({ aktion: 'zusageSetzen', token: philipp, ansicht: 'trainer', id: 'm2', k: p.k, antwort }, x)); };
  pruef(hole(philipp, 'm2').offen === null, 'automatisch zugesagt: kein Feld ohne Antwort');
  pruef(setze('Tom', 'offen').fehler === 'STATUS', 'bei Automatik kein Zurück auf offen');
  delete props.ZUSAGE_STANDARD; neu();
  let h = hole(philipp, 'm2'); gleich([h.offen, h.t.zusagen.ab], [['Edi', 'Eva', 'Tom'], ['Ulm Uwe']], 'jede Person genau einmal, ohne Inaktive und Gäste');
  pruef(h.t.kannUmtragen && h.r.pool.every((p) => Object.keys(p).join() === 'k,n'), 'nur Schlüssel und Name');
  h = hole(philipp, 'mh'); pruef(!h.t.zusagen && h.t.kannUmtragen && h.offen.length === 4, 'auch ohne eine einzige Antwort');
  pruef(!hole(uwe, 'm2', { spieler: true, ansicht: 'spieler' }).r.pool && !hole(uwe, 'm2', { spieler: true, ansicht: 'spieler' }).t.pool, 'Mitglieder sehen die Liste nicht');
  pruef(!hole(philipp, 'mx').t.pool, 'abgesagtes Training: keine Liste');
  const n = ZU.getLastRow(), pn = pushes.length;
  r = setze('Tom', 'zu'); pruef(r.ok && ZU.getLastRow() === n + 1 && ZU.z[n].slice(3, 7).join('|') === 'Eltern Tom|mama@example.org|zu|eingetragen von Obermann Paul', JSON.stringify(ZU.z[n]));
  pruef(obmann['App-Protokoll'].z.at(-1).slice(5, 7).join() === 'keine Antwort,Zusage' && pushes.length === pn + 1 && pushes.at(-1).an.join() === 'mama@example.org', 'Protokoll und Nachricht');
  h = hole(philipp, 'm2'); gleich([h.offen, h.t.zusagen.zu], [['Edi', 'Eva'], ['Eltern Tom']], 'Tom zugesagt, Eva (gleiche E-Mail) unberührt');
  pruef(alsKind('m2', 'M0011').meineAntwort === 'zu' && alsKind('m2', 'M0010').meineAntwort === '', 'das Elternteil sieht es beim richtigen Kind');
  r = setze('Tom', 'ab', { grund: 'krank' }); pruef(r.ok && ZU.getLastRow() === n + 1, 'umtragen ändert dieselbe Zeile');
  r = setze('Tom', 'offen'); pruef(r.ok && r.antwort === '' && ZU.z[n][5] === '' && ZU.z[n][6] === '' && ZU.z[n][8] === '', 'zurück auf offen ' + JSON.stringify(ZU.z[n]));
  gleich(hole(philipp, 'm2').offen, ['Edi', 'Eva', 'Tom'], 'wieder ohne Antwort');
  r = setze('Tom', 'ab', { grund: 'urlaub' }); pruef(r.ok && ZU.getLastRow() === n + 1 && ZU.z[n][5] === 'ab', 'nochmals: gleiche Zeile, keine doppelte');
  r = sage(mama, 'm2', 'zu', { fuer: 'M0011' }); pruef(r.ok && ZU.getLastRow() === n + 1 && ZU.z[n][5] === 'zu', 'die Person kann selbst weiter ändern');
  ZU.z.push(['m2', '', 'U18', 'Gast Gabi', 'gabi@example.org', 'zu', '', new Date(), '', false]); neu();
  pruef(setze('Gabi', 'offen').fehler === 'STATUS' && ZU.z.at(-1)[5] === 'zu', 'Gast ohne Kader kann nicht verschwinden'); ZU.z.pop();
  const hk = hole(philipp, 'mh'), kk = hk.r.pool[hk.t.pool[0]].k;
  pruef(call({ aktion: 'zusageSetzen', token: toni, ansicht: 'trainer', id: 'mh', k: kk, antwort: 'zu' }).fehler === 'ROLLE' && call({ aktion: 'zusageSetzen', token: uwe, ansicht: 'spieler', id: 'mh', k: kk, antwort: 'zu' }).fehler === 'ROLLE', 'Fremde und Mitglieder dürfen nicht');
  ZU.z.length = n; props.ZUSAGE_STANDARD = alt; neu();
}
// ── 0.9.109: Teamevent – Absagen und Mitglieder ohne Antwort aus allen gewählten Kadern, eintragen und zurück ──
{
  const alt = props.ZUSAGE_STANDARD, k2 = 'Hobby Test', nT = TM.z.length, nZ = ZU.getLastRow();
  TM.z.push(['mk', plus(12), 'Di', '18:00', '20:00', k2, k2, '', '', 'Trainer Toni', '', 'geplant', '', '', 'Regel', '', '']); neu();
  const ev = call({ aktion: 'teameventSpeichern', token: philipp, beschreibung: 'Weihnachtsfeier', datum: iso(plus(9)), beginn: '18:00', kader: ['U18', k2] }); pruef(ev.ok, JSON.stringify(ev)); neu();
  const hole = (tok, x) => { const r = call(Object.assign({ aktion: 'termine', token: tok, ansicht: 'trainer' }, x)), t = r.termine.find((y) => y.id === ev.id); return { r, t, offen: t && t.pool ? t.pool.map((i) => r.pool[i].n).sort() : null }; };
  const setze = (tok, n, antwort, x) => { const h = hole(philipp), p = (h.t.zusagen ? h.t.zusagen.koepfe : []).concat((h.t.pool || []).map((i) => h.r.pool[i])).find((y) => y.n === n); return call(Object.assign({ aktion: 'zusageSetzen', token: tok, ansicht: 'trainer', id: ev.id, k: p.k, antwort }, x)); };
  let h = hole(philipp); gleich(h.offen, ['Edi', 'Eva', 'Tom', 'Uwe'], 'Teamevent: alle ohne Antwort, auch bei automatischer Zusage im Training'); pruef(h.t.kannUmtragen, 'wer es angelegt hat, darf eintragen');
  pruef(hole(toni).t.kannUmtragen, 'Haupttrainer:in eines gewählten Kaders darf eintragen'); pruef(hole(basti, { ansicht: 'obmann', alle: true }).t.kannUmtragen, 'Obmann darf eintragen');
  const mit = hole(uwe, { spieler: true, ansicht: 'spieler' }); pruef(!mit.t.pool && !mit.t.kannUmtragen && !mit.r.pool, 'Mitglieder sehen die Liste nicht');
  pruef(setze(uwe, 'Tom', 'zu').fehler === 'ROLLE', 'Mitglieder dürfen nicht eintragen');
  const pn = pushes.length; r = setze(philipp, 'Tom', 'ab', { grund: 'krank' }); neu();
  pruef(r.ok && ZU.z[ZU.getLastRow() - 1].slice(0, 7).join('|') === [ev.id, iso(plus(9)).split('-').reverse().join('.'), 'Teamevent: Weihnachtsfeier', 'Eltern Tom', 'mama@example.org', 'ab', 'eingetragen von Obermann Paul'].join('|'), 'Zeile ' + JSON.stringify(ZU.z[ZU.getLastRow() - 1]));
  pruef(pushes.length === pn + 1 && pushes.at(-1).an.join() === 'mama@example.org' && obmann['App-Protokoll'].z.at(-1)[3] === 'Teamevent: Weihnachtsfeier', 'Nachricht und Protokoll');
  r = setze(toni, 'Uwe', 'zu'); pruef(r.ok, JSON.stringify(r)); neu(); h = hole(philipp); gleich([h.offen, h.t.zusagen.zu, h.t.zusagen.ab], [['Edi', 'Eva'], ['Ulm Uwe'], ['Eltern Tom']], 'jede Person genau einmal');
  pruef(hole(uwe, { spieler: true, ansicht: 'spieler' }).t.meineAntwort === 'zu', 'Uwe sieht die eingetragene Zusage');
  r = sage(uwe, ev.id, 'ab', { grund: 'urlaub' }); pruef(r.ok && ZU.getLastRow() === nZ + 2, 'Uwe ändert dieselbe Zeile'); neu();
  r = setze(philipp, 'Tom', 'offen'); pruef(r.ok && r.antwort === '', JSON.stringify(r)); neu(); gleich(hole(philipp).offen, ['Edi', 'Eva', 'Tom'], 'zurück auf ohne Antwort');
  // Vereinsfeste bleiben wie bisher, unbekannte Termine werden abgelehnt
  const NW = obmann['App-News'].z, zeile = NW.find((x) => 'V|' + x[0] === ev.id), kTom = hole(philipp).r.pool.find((x) => x.n === 'Tom').k; zeile[1] = 'Veranstaltung'; neu();
  pruef(!hole(basti, { ansicht: 'obmann', alle: true }).t.pool && call({ aktion: 'zusageSetzen', token: philipp, id: ev.id, k: kTom, antwort: 'zu' }).fehler === 'EINGABE', 'nur Teamevents');
  zeile[1] = 'Teamevent'; zeile[11] = 'Trainer Toni'; TM.z.length = nT; neu();
  // Anlegende:r ohne eigenes Training im Kader darf, sonst zählt nur Haupttrainer:in oder Obmann
  pruef(hole(toni).t.kannUmtragen && setze(toni, 'Tom', 'zu').ok, 'angelegt für einen fremden Kader');
  NW.splice(NW.indexOf(zeile), 1); ZU.z.length = nZ; props.ZUSAGE_STANDARD = alt; neu();
}
// ── Turnier des Kaders ──
const JK = obmann['JK-Daten'].z, tag = iso(plus(14)); JK.find((x) => String(x[0]).includes(iso(plus(14)).split('-').reverse().join('.')))[1] = 'U18'; neu();
t = alsTrainer('T|' + tag + '|U18'); gleich(z(t), [ALLE, []], 'Turnier'); pruef(t.standard === 'zu', 'Turnier markiert');
r = sage(uwe, 'T|' + tag + '|U18', 'ab'); pruef(r.ok, r.text); r = sage(uwe, 'T|' + tag + '|U18', ''); pruef(r.antwort === 'zu', 'Turnier: zurückgenommen = zugesagt');
// zwei Haupttrainer:innen mit verschiedener Wahl → keine Automatik fürs Turnier
const alt = props.ZUSAGE_STANDARD; TM.z.push(['m9', plus(20), 'Do', '18:00', '20:00', 'U18', 'U18', '', '', 'Muster Max', '', 'geplant', '', '', 'Regel', '', '']);
call({ aktion: 'zusageStandard', token: basti, m: 'offen' }); neu(); pruef(!alsTrainer('T|' + tag + '|U18').standard, 'uneinig');
pruef(!termin(basti, 'm9').zusagen && termin(basti, 'm9').standard === 'offen', 'Bastis Training folgt Basti'); props.ZUSAGE_STANDARD = alt; TM.z.pop(); neu();
// ── 0.9.127: Sonderregel M0063 – bei Trainings dabei, an Spieltagen nur mit dem Kader aus der Mitgliederliste ──
{
  const T = 'T|' + tag + '|U18', nM = ML.z.length, nB = BN.z.length, nZ = ZU.getLastRow();
  mitglied('Mit', 'Trainierer', 'Hobby Test', 'mit@example.org', 'M0063'); zugang('Trainierer Mit', 'mit@example.org', 'Trainer, Spieler', 'U18, Hobby Test', 'M0063');
  mitglied('Wahl', 'Eigene', 'Hobby Test', 'wahl@example.org', 'M0064'); zugang('Eigene Wahl', 'wahl@example.org', 'Trainer, Spieler', 'U18, Hobby Test', 'M0064'); neu();
  const mit = sitzung('mit@example.org'), wahl = sitzung('wahl@example.org'), als = (tok, id) => termin(tok, id, { spieler: true, ansicht: 'spieler' });
  gleich(z(alsTrainer('m2'))[0].filter((n) => /Mit|Wahl/.test(n)), ['Eigene Wahl', 'Trainierer Mit'], 'Training: beide automatisch dabei');
  gleich(z(alsTrainer(T)), [ALLE.concat('Eigene Wahl').sort(), []], 'Spieltag: nur M0063 fehlt, selbst gewählte Kader der anderen zählen weiter');
  let x = als(mit, T); pruef(x && !x.meineAntwort && !x.meineAuto && x.kannZusagen === false, 'Spieltag sichtbar, aber ohne Antwort'); pruef(als(wahl, T).kannZusagen && als(wahl, T).meineAuto, 'andere unverändert');
  pruef(sage(mit, T, 'zu').fehler === 'ROLLE' && ZU.getLastRow() === nZ, 'keine eigene Zusage am Spieltag'); pruef(als(mit, 'm2').kannZusagen && sage(mit, 'm2', 'ab', { grund: 'krank' }).ok, 'Training: eigene Antwort geht');
  const std = props.ZUSAGE_STANDARD; delete props.ZUSAGE_STANDARD; neu(); r = call({ aktion: 'termine', token: philipp, ansicht: 'trainer' });
  const offen = r.termine.find((y) => y.id === T).pool.map((i) => r.pool[i].n); pruef(offen.includes('Wahl') && !offen.includes('Mit'), 'auch nicht unter „ohne Antwort“'); props.ZUSAGE_STANDARD = std;
  ML.z.find((y) => y.includes('M0063'))[6] = 'U18'; neu(); pruef(alsTrainer(T).zusagen.zu.includes('Trainierer Mit') && als(mit, T).kannZusagen, 'im Kader laut Mitgliederliste: ganz normal dabei');
  ML.z.length = nM; BN.z.length = nB; ZU.z.length = nZ; neu();
}
// ── Neu im Kader: erst ab dem Eintrittstag ──
mitglied('Nina', 'Neu', 'U18', 'nina@example.org', 'M0020'); props.KADER_NEU = JSON.stringify([{ am: iso(plus(15)), id: 'M0020', k: 'U18', v: 'Nina' }]); neu();
pruef(!alsTrainer('m1').zusagen.zu.includes('Neu Nina') && alsTrainer('m2').zusagen.zu.includes('Neu Nina'), 'Neuzugang ab Eintritt, auch ohne App-Zugang');
// ── Anwesenheit: Automatik zählt nur für die Zeit, in der sie galt ──
props.ZUSAGE_STANDARD = JSON.stringify({ 'obermann paul': [{ ab: iso(plus(-3)) + ' 08:00', m: 'zu' }, { ab: iso(plus(0)) + ' 08:00', m: 'offen' }] });
TM.z.push(['ma', plus(-6), 'Do', '18:00', '20:00', 'U18', 'U18', '', '', 'Obermann Paul', '', 'geplant', '', '', 'Regel', '', '']);
ZU.z.push(['m0', '', 'U18', 'Ulm Uwe', 'uwe@example.org', 'ab', '', new Date(), 'krank', false]); neu();
r = call({ aktion: 'anwesenheit', token: philipp, ansicht: 'obmann', kader: 'U18' });
const p = (n) => r.personen.find((x) => x.name === n); pruef(r.trainings === 2, 'zwei vorbei ' + r.trainings);
gleich(p('Tom Eltern').tr, [1, 0, 0, 1], 'Tom: automatisch dabei, davor ohne Rückmeldung'); gleich(p('Uwe Ulm').tr, [0, 1, 0, 1], 'Uwe: krank');
gleich(p('Nina Neu').tr, [0, 0, 0, 2], 'Nina war noch nicht im Kader');
// ── Kalender-Abo zählt mit ──
const abo = call({ aktion: 'kalenderAbo', token: philipp }).abo, ics = ctx.appIcsText_(abo, {}).replace(/\r\n /g, '');
pruef(/UID:m2@[\s\S]*?0 Zusagen\\, 1 Absage/.test(ics), 'Kalender zeigt die Zahlen ' + (ics.match(/UID:m2@[\s\S]*?END:VEVENT/) || [''])[0].slice(0, 400));
console.log('backend-u: ' + ok + ' Prüfungen ok');
