// Aufruf: node tests/backend-v.test.js backend/App.gs backend/Verein.gs backend/Kassa.gs backend/Push.gs
// 0.9.84: Trainingsabsage erreicht die Spieler:innen; Push-Erinnerung am Nachmittag an alle ohne Antwort
const fs = require('fs'), path = require('path'), assert = require('assert'), vm = require('vm');
// Gleiche Testdaten und Google-Nachbildung wie backend-s (fester Tag: Mi. 23.12.2026, 12:00)
const kopf = fs.readFileSync(path.join(__dirname, 'backend-s.test.js'), 'utf8').split('const TM = obmann')[0];
const { ctx, call, obmann, props, plus, iso, sitzung, philipp, pushes } =
  new Function('require', 'process', kopf + '\nreturn { ctx, call, obmann, props, plus, iso, sitzung, philipp, pushes };')(require, process);
const senden = ctx.pushAnPersonen_;
vm.runInContext(fs.readFileSync(process.argv[5], 'utf8'), ctx);
ctx.pushKonto_ = () => ({}); ctx.pushAnPersonen_ = (e, n) => { senden(e, n); pushes.at(-1).url = n.url; pushes.at(-1).tag = n.tag; };
let ok = 0; const pruef = (c, m) => { assert(c, m); ok++; }, gleich = (a, b, m) => { assert.deepStrictEqual(a, b, m + ' → ' + JSON.stringify(a)); ok++; };
const TM = obmann['Termine'], BN = obmann['App-Benutzer'], ML = obmann['Memberlist Saison 26/27'];
const mitglied = (vor, nach, kader, mail, id) => ML.z.push(['Aktiv', true, vor, nach, 2010, '', kader, '', mail, '', '', '', '', false, false, false, false, false, id, '']);
const zugang = (name, mail, rollen, spielt, ids, aktiv = true) => BN.z.push([aktiv, name, mail, rollen, '', '', '', false, spielt, ids, '', '']);
const training = (id, tage, von, bis, kader = 'U18') => TM.z.push([id, plus(tage), 'Do', von, bis, kader, kader, 'MS Eugendorf', 'MSE', 'Obermann Paul', '', 'geplant', '', '', 'Regel', '', '']);
mitglied('Eva', 'Eltern', 'U18', 'mama@example.org', 'M0010'); mitglied('Tom', 'Eltern', 'Kleinfeld', 'mama@example.org', 'M0011');
mitglied('Ohne', 'App', 'U18', 'ohneapp@example.org', 'M0013');
zugang('Ulm Uwe', 'uwe@example.org', 'Spieler', 'U18', 'M0007'); zugang('Mama Eltern', 'mama@example.org', 'Spieler', 'U18, Kleinfeld', 'M0010, M0011');
zugang('Papa Eltern', 'papa@example.org', 'Spieler', 'U18', 'M0010');
zugang('Gast Gabi', 'gabi@example.org', 'Gast', 'U18', ''); zugang('Extern Edi', 'edi@example.org', 'Spieler', 'U18', '');
zugang('Klein Kai', 'kai@example.org', 'Spieler', 'Kleinfeld', ''); zugang('Zu Zoe', 'zoe@example.org', 'Spieler', 'U18', '', false);
const uwe = sitzung('uwe@example.org'), mama = sitzung('mama@example.org');
const neu = () => pruef(call({ aktion: 'neuLesen', token: philipp, ansicht: 'obmann' }).ok, 'neu gelesen');
const uhr = (hm) => { ctx.Utilities.formatDate = ((alt) => (d, tz, f) => (f === 'HH:mm' ? hm : alt(d, tz, f)))(ctx.Utilities.formatDate); };
const erinnern = () => { pushes.length = 0; ctx.APP_MEMO = {}; const r = ctx.appZusageErinnern_(); return r; };
const an = () => [...new Set(pushes.flatMap((p) => p.an))].sort(), fuer = (mail) => pushes.filter((p) => p.an.includes(mail));
const U18 = ['edi@example.org', 'mama@example.org', 'papa@example.org', 'uwe@example.org'];

// ── Trainingsabsage: Mitglieder stehen in „Spielt in“, nicht in „Kader“ ──
training('ab1', 3, '18:00', '20:00'); neu(); pushes.length = 0;
let r = call({ aktion: 'terminAbsagen', token: philipp, ansicht: 'trainer', id: 'ab1', grund: 'Halle zu' }); pruef(r.ok, JSON.stringify(r));
gleich(pushes.filter((p) => /^Training abgesagt/.test(p.titel)).length, 1, 'eine Nachricht');
U18.concat('gabi@example.org').forEach((m) => pruef(an().includes(m), 'Absage erreicht ' + m + ' ' + an()));
pruef(!an().includes('kai@example.org') && !an().includes('zoe@example.org') && !an().includes('philipp@example.org'), 'andere Kader, Gesperrte und die absagende Person nicht');

// ── Erinnerung: nur wo die App ans Antworten erinnert (Regel, Pflicht oder Schalter) ──
training('e1', 1, '18:00', '20:00'); neu(); uhr('16:05');
erinnern(); gleich(pushes, [], 'Training ohne Einstellungen: keine Erinnerung');
const regel = (x) => { props.TRAININGSREGELN = JSON.stringify({ U18: Object.assign({ min: 2, max: 0, frist: 24, spaet: 3 }, x) }); delete props.ZUSAGE_ERINNERT; neu(); };
regel({}); uhr('15:59'); erinnern(); gleich(pushes, [], 'nicht vor 16 Uhr'); uhr('20:00'); erinnern(); gleich(pushes, [], 'nichts nach 20 Uhr');
pruef(!props.ZUSAGE_ERINNERT, 'Zeitfenster verbraucht den Tag nicht');
uhr('16:05'); erinnern(); gleich(an(), U18, 'alle ohne Antwort, beide Elternteile, ohne Gäste');
let p = fuer('uwe@example.org')[0];
gleich([p.titel, p.text, p.url], ['Kommst du zum Training?', 'U18, Do 24.12. 18:00. Bitte bis Mi 23.12. 18:00 zu- oder absagen.', './#termine/e1'], 'Text und Link');
pruef(/^Eva: U18/.test(fuer('mama@example.org')[0].text) && /^U18/.test(fuer('papa@example.org')[0].text), 'Zugang mit mehreren Kindern nennt das Kind');
erinnern(); gleich(pushes, [], 'nur einmal am Tag');
// Antworten zählen, je Kind
regel({}); pruef(call({ aktion: 'zusage', token: uwe, id: 'e1', antwort: 'ab', ansicht: 'spieler' }).ok && call({ aktion: 'zusage', token: mama, id: 'e1', antwort: 'zu', ansicht: 'spieler', fuer: 'M0010' }).ok, 'geantwortet');
uhr('16:05'); erinnern(); gleich(an(), ['edi@example.org'], 'wer geantwortet hat, bekommt nichts');
// abgeschaltet, automatisch zugesagt, Frist schon vorbei
regel({ erinnerung: false }); erinnern(); gleich(pushes, [], 'Haupttrainer:in will keine Erinnerung');
regel({ frist: 30 }); erinnern(); gleich(pushes, [], 'Frist vorbei');
regel({}); props.ZUSAGE_STANDARD = JSON.stringify({ 'obermann paul': [{ ab: iso(plus(-3)) + ' 08:00', m: 'zu' }] }); neu(); erinnern(); gleich(pushes, [], 'automatisch zugesagt');
delete props.ZUSAGE_STANDARD;
// ohne Frist zählt 12 Stunden vor Beginn: am Nachmittag des Vortags
regel({ frist: 0 }); erinnern(); gleich(an(), ['edi@example.org'], 'ohne Frist am Vortag');
gleich(fuer('edi@example.org')[0].text, 'U18, Do 24.12. 18:00. Bitte zu- oder absagen.', 'ohne Frist kein „bis“');
// mehrere Termine zusammengefasst; schon Erinnertes kommt am nächsten Tag nicht nochmals
training('e2', 2, '16:30', '18:00'); regel({}); erinnern(); p = fuer('uwe@example.org');
gleich([p.length, p[0].url], [1, './#termine/e2'], 'Uwe: nur der offene Termin'); p = fuer('edi@example.org');
gleich([p.length, p[0].titel, p[0].url], [1, 'Bitte noch antworten: 2 Trainings', './#start'], 'eine Nachricht für zwei Termine');
pruef(/Do 24\.12\. 18:00.*Fr 25\.12\. 16:30/.test(p[0].text), p[0].text);
const stand = JSON.parse(props.ZUSAGE_ERINNERT); stand.tag = iso(plus(-1)); props.ZUSAGE_ERINNERT = JSON.stringify(stand); erinnern(); gleich(pushes, [], 'nicht zweimal für denselben Termin');
// abgesagte Trainings nicht; der Viertelstunden-Lauf stößt es an
TM.z.find((z) => z[0] === 'e2')[11] = 'abgesagt'; regel({}); pushes.length = 0; ctx.APP_MEMO = {}; r = ctx.AppViertelstunde();
gleich([an(), r.erinnert], [['edi@example.org'], 1], 'AppViertelstunde erinnert');
console.log('backend-v: ' + ok + ' Prüfungen ok');
