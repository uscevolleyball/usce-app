// Aufruf: node tests/backend-x.test.js backend/App.gs backend/Verein.gs backend/Kassa.gs backend/Push.gs
// 0.9.88: Obmann legt das Camp an und schreibt es aus (Verteiler aus den Kadern, Trainer:innen extra, Tagesgrenze der E-Mails)
const fs = require('fs'), path = require('path'), assert = require('assert');
// Gleiche Testdaten und Google-Nachbildung wie backend-s (fester Tag: Mi. 23.12.2026, 12:00)
const kopf = fs.readFileSync(path.join(__dirname, 'backend-s.test.js'), 'utf8').split('const TM = obmann')[0];
const { ctx, call, obmann, props, plus, iso, sitzung, philipp, pushes, mails } =
  new Function('require', 'process', kopf + '\nreturn { ctx, call, obmann, props, plus, iso, sitzung, philipp, pushes, mails };')(require, process);
let ok = 0; const pruef = (c, m) => { assert(c, m); ok++; }, gleich = (a, b, m) => { assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m + ' → ' + JSON.stringify(a)); ok++; };
const BN = obmann['App-Benutzer'], ML = obmann['Memberlist Saison 26/27'];
let platz = 100, kaputt = false;
ctx.MailApp = { getRemainingDailyQuota: () => platz, sendEmail: (m) => { if (kaputt) throw new Error('Mail kaputt'); mails.push(m); platz -= 1 + m.bcc.split(',').length; } };
const mitglied = (vor, kader, mail, id, status = 'Aktiv') => ML.z.push([status, true, vor, 'Test', 2010, '', kader, '', mail, '', '', '', '', false, false, false, false, false, id, '']);
const zugang = (name, mail, rollen, spielt, ids) => BN.z.push([true, name, mail, rollen, '', '', '', false, spielt, ids, '', '']);
mitglied('Hob', 'Hobby Kraiwiesn', 'hob@example.org', 'M0020'); mitglied('Zwei', 'U18, Kleinfeld', 'uwe@example.org', 'M0021');
mitglied('Weg', 'U18', 'weg@example.org', 'M0022', 'Inaktiv'); mitglied('Keine', 'U18', '', 'M0023');
zugang('Ulm Uwe', 'uwe@example.org', 'Spieler', 'U18', 'M0007'); zugang('Iller Ida', 'ida@example.org', 'Spieler', 'Kleinfeld', 'M0002');
zugang('Hob Test', 'hob@example.org', 'Spieler', 'Hobby Kraiwiesn', 'M0020'); zugang('Fan Fred', 'fred@example.org', 'Fan', 'U18', '');
zugang('Camp Cora', 'cora@example.org', 'Trainer', '', ''); zugang('Camp Curt', 'curt@example.org', 'Trainer', '', '');
const uwe = sitzung('uwe@example.org'), ida = sitzung('ida@example.org'), hob = sitzung('hob@example.org'), cora = sitzung('cora@example.org'), curt = sitzung('curt@example.org'), rita = sitzung('rita@example.org');
pruef(call({ aktion: 'neuLesen', token: philipp, ansicht: 'obmann' }).ok, 'neu gelesen');
const alsObmann = (aktion, a) => call({ aktion, token: philipp, ansicht: 'obmann', ...a }), plan = () => alsObmann('campPlan'), an = () => mails.map((m) => m.bcc.split(',').sort());
const leeren = () => { mails.length = 0; pushes.length = 0; };
const DATEN = { von: iso(plus(200)), tagBis: iso(plus(204)), ort: 'Lignano', plaetze: 3, bis: iso(plus(100)), text: 'Hallo zusammen,\nes geht ans Meer!', kader: ['U18'], trainer: ['Camp Cora'] };

// ── Rechte ──
for (const t of [uwe, cora]) for (const aktion of ['campPlan', 'campSpeichern', 'campAusschreiben']) gleich(call({ aktion, token: t, ...DATEN }).fehler, 'ROLLE', aktion + ' nur Obmann');
const lesend = call({ aktion: 'campPlan', token: rita, ansicht: 'obmann' });
pruef(lesend.ok && lesend.kannSchreiben === false, 'Vorstand liest nur'); gleich(call({ aktion: 'campAusschreiben', token: rita, ansicht: 'obmann', ...DATEN }).fehler, 'ROLLE', 'Vorstand schreibt nicht aus');

// ── Verteiler: nur Nummern, keine Adressen; doppelte Adressen haben dieselbe Nummer ──
let p = plan(), K = (n) => p.kaderListe.find((k) => k.name === n);
pruef(p.kannSchreiben && !JSON.stringify(p).includes('@'), 'keine Adressen in der Antwort');
gleich([K('U18').vorschlag, K('Kleinfeld').vorschlag, K('Hobby Kraiwiesn').vorschlag], [true, true, false], 'Turnierkader vorgeschlagen');
gleich([K('U18').mail.length, K('U18').ohne.length, K('U18').mail.filter((x) => K('Kleinfeld').mail.includes(x)).length], [1, 1, 1], 'U18: eine Adresse (Uwe zweimal), einmal ohne, Uwe auch im Kleinfeld');
pruef(p.trainerListe.includes('Camp Cora') && !p.trainerListe.includes('Ulm Uwe'), 'Trainer:innen zur Auswahl');

// ── Entwurf: speichert Unvollständiges, niemand sieht oder bekommt etwas ──
pruef(alsObmann('campSpeichern', { ...DATEN, text: '', plaetze: '', trainer: ['Camp Cora', 'Niemand'], kader: ['U18', 'Fantasie', 'constructor'] }).ok, 'Entwurf unvollständig');
p = plan(); gleich([p.camp.kader, p.camp.trainer, p.camp.freigegeben, p.camp.am], [['U18'], ['Camp Cora'], false, ''], 'Unbekanntes fällt weg'); gleich(p.titel, 'Camp ' + DATEN.von.slice(0, 4), 'Titel mit Jahr');
gleich([mails.length, pushes.length, call({ aktion: 'campHinweis', token: uwe, ansicht: 'spieler' }).camp], [0, 0, null], 'Entwurf bleibt still');
gleich(alsObmann('campSpeichern', { offen: true }).fehler, 'STATUS', 'Öffnen erst nach dem Ausschreiben');

// ── Pflichtangaben ──
for (const [feld, wert] of [['von', ''], ['ort', ' '], ['plaetze', 0], ['bis', ''], ['kader', []], ['text', '  '], ['bis', iso(plus(201))], ['tagBis', iso(plus(199))], ['von', iso(plus(-1))], ['bis', iso(plus(-1))], ['von', '2027-02-31'], ['text', 'x'.repeat(2501)]])
  gleich(alsObmann('campAusschreiben', { ...DATEN, [feld]: wert }).fehler, 'EINGABE', `ausschreiben mit ${feld} = ${String(wert).slice(0, 12)}`);
gleich([mails.length, plan().camp.freigegeben], [0, false], 'nichts gesendet, nichts geöffnet');

// ── Ausschreiben ──
let r = alsObmann('campAusschreiben', DATEN);
pruef(r.ok && r.wartet === 0, JSON.stringify(r));
gleich(mails.map((m) => m.to), ['verein@example.org', 'verein@example.org'], 'An = Verein'); gleich(an(), [['cora@example.org'], ['uwe@example.org']], 'Trainerin und U18 getrennt, inaktiv und ohne Adresse nicht');
const mm = mails[1]; pruef(/^Hallo zusammen,\nes geht ans Meer!/.test(mm.body) && /Wo: Lignano/.test(mm.body) && /Plätze: 3/.test(mm.body) && /Trainer:innen: Camp Cora/.test(mm.body) && /#profil/.test(mm.body), mm.body);
pruef(/^Du bist als Trainer:in/.test(mails[0].body) && !/Anmelden kannst/.test(mails[0].body), 'Text für Trainer:innen');
gleich(pushes.map((x) => x.an), [['uwe@example.org'], ['cora@example.org']], 'Push an dieselben, nicht an Fans');

// ── Sicht der Mitglieder und Trainer:innen ──
const hin = (token, ansicht) => call({ aktion: 'campHinweis', token, ansicht }).camp;
let h = hin(uwe, 'spieler'); pruef(h && /Lignano/.test(h.info) && h.text === DATEN.text && h.frei === 2 && !h.betreut && h.karten[0].vorname === 'Uwe', JSON.stringify(h));
gleich([hin(ida, 'spieler'), hin(hob, 'spieler'), hin(curt, 'trainer')], [null, null, null], 'andere Kader und nicht gewählte Trainer sehen nichts');
h = hin(cora, 'trainer'); pruef(h && h.betreut && !h.karten.length, 'gewählte Trainerin sieht das Camp');
gleich(call({ aktion: 'campAnmelden', token: ida, id: 'M0002', wert: true }).fehler, 'ROLLE', 'Kleinfeld nicht ausgeschrieben');
pruef(call({ aktion: 'campAnmelden', token: uwe, id: 'M0007', wert: true }).ok && plan().angemeldet === 2, 'Uwe angemeldet, Anna stand schon');

// ── Doppelt tippen, später erweitern: niemand bekommt es zweimal ──
leeren(); r = alsObmann('campAusschreiben', DATEN); pruef(r.ok && /schon bekommen/.test(r.text) && !mails.length && !pushes.length, 'zweites Mal still');
r = alsObmann('campAusschreiben', { ...DATEN, kader: ['U18', 'Kleinfeld'], trainer: ['Camp Cora', 'Camp Curt'] });
gleich(an(), [['curt@example.org'], ['anna@example.org', 'ida@example.org']], 'nur die Neuen, Uwe (auch Kleinfeld) nicht noch einmal'); gleich(pushes.map((x) => x.an), [['ida@example.org'], ['curt@example.org']], 'Push nur an Neue');
pruef(hin(ida, 'spieler'), 'Kleinfeld sieht das Camp jetzt');

// ── Speichern nach dem Ausschreiben, schließen, öffnen ──
leeren(); r = alsObmann('campSpeichern', { ...DATEN, kader: ['U18', 'Kleinfeld'], ort: 'Bibione' }); pruef(r.ok && !mails.length && /Bibione/.test(hin(uwe, 'spieler').info), 'Änderung ohne neue Nachricht');
gleich(alsObmann('campSpeichern', { ...DATEN, ort: '' }).fehler, 'EINGABE', 'offenes Camp bleibt vollständig');
pruef(alsObmann('campSpeichern', { offen: false }).ok && hin(uwe, 'spieler') === null, 'geschlossen'); gleich(call({ aktion: 'campAnmelden', token: ida, id: 'M0002', wert: true }).fehler, 'GESPERRT', 'zu');
pruef(alsObmann('campSpeichern', { offen: true }).ok && hin(uwe, 'spieler'), 'wieder offen');

// ── Tagesgrenze: 25 bleiben für Anmeldecodes frei, der Rest wartet ──
for (let i = 0; i < 120; i++) mitglied('N' + i, 'U20', `n${i}@example.org`, 'M1' + String(i).padStart(3, '0'));
alsObmann('neuLesen'); leeren(); platz = 100;
const GROSS = { ...DATEN, kader: ['U18', 'Kleinfeld', 'U20'] };
r = alsObmann('campAusschreiben', GROSS); gleich([an().map((l) => l.length), platz, r.wartet, plan().wartet], [[49, 24], 25, 47, 47], 'heute 73, 47 warten'); pruef(/47 E-Mails warten/.test(r.text), r.text);
gleich(ctx.appCampPostSenden_(), { gesendet: 0, offen: 47 }, 'kein Platz, nichts gesendet');
platz = 100; alsObmann('campSpeichern', { offen: false }); gleich(ctx.appCampPostSenden_(), { gesendet: 0, offen: 47 }, 'geschlossen: wartet'); alsObmann('campSpeichern', { offen: true });
kaputt = true; const err = console.error; console.error = () => {}; gleich(ctx.appCampPostSenden_(), { gesendet: 0, offen: 47 }, 'Fehler beim Senden: bleibt vorgemerkt'); console.error = err; kaputt = false;
gleich(ctx.appCampPostSenden_(), { gesendet: 47, offen: 0 }, 'am nächsten Tag der Rest'); const alle = an().flat(); gleich([alle.length, new Set(alle).size, Object.keys(props).filter((k) => /^CAMP_POST/.test(k)).length], [120, 120, 0], 'alle genau einmal');
props.CAMP_POST0 = JSON.stringify([['m', 'spaet@example.org']]); const c = JSON.parse(props.CAMP); c.bis = iso(plus(-1)); props.CAMP = JSON.stringify(c); leeren();
gleich([ctx.appCampPostSenden_(), mails.length], [{ gesendet: 0, offen: 0 }, 0], 'nach Anmeldeschluss nichts mehr');

// ── Nächstes Camp nach dem Ende des alten: wieder Entwurf, alle bekommen die neue Nachricht ──
Object.assign(c, { von: iso(plus(-20)), tagBis: iso(plus(-16)), bis: iso(plus(-40)) }); props.CAMP = JSON.stringify(c); gleich(hin(uwe, 'spieler'), null, 'vergangenes Camp verschwindet');
pruef(alsObmann('campSpeichern', DATEN).ok, 'neues Camp'); p = plan(); gleich([p.camp.freigegeben, p.camp.anKader, p.camp.am], [false, [], ''], 'neu als Entwurf');
platz = 100; alsObmann('campAusschreiben', DATEN); gleich(an(), [['cora@example.org'], ['uwe@example.org']], 'neue Ausschreibung geht wieder raus');
console.log('backend-x: ' + ok + ' Prüfungen ok');
