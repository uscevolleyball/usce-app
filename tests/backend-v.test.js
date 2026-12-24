// Aufruf: TZ=Europe/Vienna node -r ./tests/fixdate.js tests/backend-v.test.js backend/App.gs backend/Verein.gs backend/Kassa.gs
// 0.9.83: Betroffene eines Trainings, „Vertretung gesucht“, Hallensperren mit Folgen, „Zu erledigen“
// Nutzt die Testdaten aus backend-l.test.js (alles bis „// Spieltage lesen“).
const fs = require('fs'), path = require('path');
const quelle = fs.readFileSync(path.join(__dirname, 'backend-l.test.js'), 'utf8').split('\n// Spieltage lesen')[0];
new Function('require', 'process', 'console', quelle + '\n;(' + pruefen.toString() + ')();')(require, process, console);

function pruefen() {
  const ML2 = obmann['Memberlist Saison 26/27'], BEN = obmann['App-Benutzer'], TM = obmann['Termine'], TR = obmann['Trainer'];
  const pushes = [];
  ctx.pushKonto_ = () => ({}); ctx.pushAnPersonen_ = (an, n) => { pushes.push(Object.assign({ an: [...an] }, n)); return { gesendet: an.length }; };
  const an = (re) => pushes.filter(p => !re || re.test(p.titel)).flatMap(p => p.an), J = JSON.stringify, leer = () => { pushes.length = 0; };
  const neu = () => { ctx.APP_MEMO = {}; pruef(call({ aktion: 'neuLesen', token: basti }).ok, 'neuLesen'); };
  const termin = (id) => TM.z.find(z => z[0] === id), tab = (n) => ((obmann[n] || {}).z || []).slice(2).filter(z => z && z[0]);
  const T0 = (id, tag, von, bis, training, halle, haupt, kader) => TM.z.push([id, plus(tag), 'Mo', von, bis, training, kader || training, { VSE: 'VS Eugendorf', MSE: 'MS Eugendorf', VSK: 'VS Kraiwiesen' }[halle], halle, haupt, '', 'geplant', '', '', 'Regel', '', '']);
  // Trainer:innen: Toni und Vera können einspringen, Assi ist nur Assistenz, Kassa Karl hat keine Trainer-Rolle
  ['Trainer Toni', 'Vertretung Vera'].forEach(n => TR.z.push(['Aktiv', '', 'Trainer', n, '', '', '', '']));
  TR.z.push(['Aktiv', '', 'Assistent', 'Assi Anton', '', '', '', '']); TR.z.find(z => z[3] === 'Kassa Karl')[2] = '---';
  const person = (name, mail, rollen, spielt, ids, kader) => BEN.z.push([true, name, mail, rollen, '', kader || '', '', false, spielt || '', ids || '', '', '']);
  person('Vertretung Vera', 'vera@example.org', 'Trainer'); person('Assi Anton', 'assi@example.org', 'Trainer'); person('Kassa Karl', 'karl@example.org', 'Trainer');
  person('Berger Anna', 'anna@example.org', 'Spieler', 'Kleinfeld', 'M0001'); person('Eltern Eva', 'eltern@example.org', 'Spieler', 'U18', 'M0007, M0002');
  person('Schnupper Susi', 'gast@example.org', 'Gast', 'Kleinfeld'); person('Fan Fritz', 'fan@example.org', 'Fan', 'Kleinfeld'); person('Vorstand Rita2', 'rita2@example.org', 'Vorstand');
  const vera = sitzung('vera@example.org'), assi = sitzung('assi@example.org'), karl = sitzung('karl@example.org'), anna = sitzung('anna@example.org'), rita2 = sitzung('rita2@example.org');
  T0('a1', 5, '18:00', '20:00', 'Kleinfeld', 'VSE', 'Ibertsberger Sebastian'); T0('a2', 5, '18:30', '20:00', 'U18', 'MSE', 'Vertretung Vera'); T0('a3', 6, '18:00', '20:00', 'U18', 'MSE', 'Bammer Philipp');
  neu();

  // 1. Betroffene: „Spielt in“, Eltern mit mehreren Kindern, Schnupperer, Trainer:innen – keine Fans, keine Fremden
  { const o = ctx.SpreadsheetApp.openById(ctx.APP.OBMANN_ID), b = ctx.appBetroffene_(o).termin(termin('a1'), { gefuehrtVon: 'Trainer Toni', zweit: 'Bammer Philipp', assistenz: ['Assi Anton'] });
    pruef(J([...b.spieler].sort()) === J(['anna@example.org', 'eltern@example.org', 'gast@example.org']), 'Spieler:innen ' + J(b));
    pruef(J([...b.trainer].sort()) === J(['assi@example.org', 'basti@example.org', 'philipp@example.org', 'toni@example.org']), 'Trainer:innen ' + J(b)); }

  // 2. Vertretung suchen
  const such = (token, id, x) => call(Object.assign({ aktion: 'vertretungSuchen', token, id }, x)), news = (token, ansicht, x) => call(Object.assign({ aktion: 'news', token, ansicht }, x)), zusagen = (token, id) => call({ aktion: 'vertretungZusagen', token, id });
  const meine = (token, ansicht, id) => call({ aktion: 'termine', token, tage: 42, alle: ansicht === 'obmann', ansicht }).termine.find(t => t.id === id);
  pruef(meine(basti, 'trainer', 'a1').kannVertretung && !meine(basti, 'trainer', 'a1').vertretungGesucht, 'Knopf bei Haupttrainer:in');
  pruef(such(toni, 'a1').fehler === 'ROLLE' && such(anna, 'a1').fehler === 'ROLLE', 'fremdes Training');
  pruef(such(basti, 'k6').fehler === 'EINGABE', 'Hobby Kraiwiesen ohne Vertretung');
  pruef(such(basti, 'k1').ok === false, 'vergangenes Training');
  leer(); let r = such(basti, 'a1', { text: 'Bin  auf Dienstreise' });
  pruef(r.ok && r.gefragt === 2, 'Suche ' + J(r));
  pruef(J(pushes[0].an.sort()) === J(['philipp@example.org', 'toni@example.org']), 'gefragt: wer frei ist (Vera leitet a2, Assistenz und Kassier nicht) ' + J(pushes));
  pruef(/^Vertretung gesucht: Kleinfeld$/.test(pushes[0].titel) && /18:00–20:00 · VS Eugendorf · für Ibertsberger Sebastian\. Bin auf Dienstreise/.test(pushes[0].text), pushes[0].text);
  pruef(new Set(an()).size === an().length && !an().includes('basti@example.org'), 'niemand doppelt, nicht an sich selbst');
  leer(); pruef(such(basti, 'a1').ok && !pushes.length, 'zweimal tippen: keine zweite Nachricht');
  pruef(news(toni, 'trainer').vertretung.map(v => v.id).join() === 'a1' && news(toni, 'trainer').vertretung[0].text === 'Bin auf Dienstreise', 'Anfrage auf Start');
  pruef([basti, vera, assi, karl].every(t => !news(t, 'trainer').vertretung) && !news(sepp, 'spieler').vertretung, 'nur für passende');
  pruef(meine(basti, 'trainer', 'a1').vertretungGesucht.von === 'Ibertsberger Sebastian', 'läuft im Termin');
  // Zusagen: nur wer kann, die erste gilt
  pruef(zusagen(vera, 'a1').fehler === 'BELEGT' && zusagen(assi, 'a1').fehler === 'BELEGT' && zusagen(anna, 'a1').fehler === 'ROLLE', 'nicht passend');
  pruef(call({ aktion: 'terminErsatz', token: toni, id: 'a1', ersatz: 'Trainer Toni', uebernahme: {} }).fehler === 'ROLLE', 'ohne Suche-Weg kein Eintrag von außen');
  pruef(zusagen(toni, 'a3').fehler === 'STATUS', 'ohne Suche keine Übernahme');
  leer(); r = zusagen(toni, 'a1');
  pruef(r.ok && /du übernimmst Kleinfeld/.test(r.text), J(r));
  pruef(tab('App-Einsätze').find(z => z[0] === 'a1')[4] === 'Trainer Toni' && tab('App-Vertretung').find(z => z[0] === 'a1')[6] === 'übernommen', 'eingetragen');
  pruef(J(an(/^Vertretung gefunden/).sort()) === J(['basti@example.org', 'philipp@example.org']), 'Bescheid an Haupttrainer:in und Obmann ' + J(pushes));
  leer(); r = zusagen(philipp, 'a1'); pruef(r.fehler === 'STATUS' && /Trainer Toni übernimmt/.test(r.text) && !pushes.length, 'zweite Zusage ' + J(r));
  pruef(!news(toni, 'trainer').vertretung && !news(philipp, 'trainer').vertretung && meine(toni, 'trainer', 'a1').grundAnzeige === 'ersatz', 'Anfrage weg, Termin bei Toni');
  // Doch nicht: Suche wieder offen
  leer(); r = call({ aktion: 'ersatzEntfernen', token: toni, id: 'a1' });
  pruef(r.ok && /wieder offen/.test(r.text) && an(/^Doch keine/).includes('basti@example.org') && !!news(toni, 'trainer').vertretung, 'Rückzug ' + J(r));
  // Selbst eintragen beendet die Suche; entfernt die Haupttrainer:in die Vertretung, bleibt sie beendet
  pruef(call({ aktion: 'terminErsatz', token: basti, id: 'a1', ersatz: 'Bammer Philipp' }).ok && call({ aktion: 'ersatzEntfernen', token: basti, id: 'a1' }).ok && !news(toni, 'trainer').vertretung, 'von Hand eingetragen');
  // Obmann sucht, beendet die Suche; Vorstand darf nicht
  pruef(such(rita2, 'a3').fehler, 'Vorstand (lesen)'); pruef(such(basti, 'a3').ok, 'Obmann sucht für Philipp'); pruef(news(toni, 'trainer').vertretung.length === 1);
  pruef(such(basti, 'a3', { aus: true }).ok && such(basti, 'a3', { aus: true }).fehler === 'STATUS' && !news(toni, 'trainer').vertretung, 'Suche beendet');

  // 3. Hallensperre: Folgen, verlegen, benachrichtigen
  T0('h1', 8, '18:00', '20:00', 'Kleinfeld', 'VSE', 'Ibertsberger Sebastian'); T0('h2', 8, '20:00', '21:30', 'U18', 'VSE', 'Bammer Philipp'); T0('h3', 8, '19:00', '21:00', 'Hobby Kraiwiesn', 'VSK', ''); neu();
  const sperre = (x) => call(Object.assign({ aktion: 'sperreSpeichern', token: basti, datum: iso(plus(8)), hallen: ['VSE'], grund: 'Gemeinde' }, x)), melden = (termine, x) => call(Object.assign({ aktion: 'sperrMelden', token: basti, termine }, x));
  const folgen = () => call({ aktion: 'sperren', token: basti }).folgen, aufg = (art) => (news(basti, 'obmann', { aufgaben: true }).aufgaben || []).find(x => x.art === art);
  leer(); r = sperre();
  pruef(r.folgen.map(t => t.id + ':' + t.art).join() === 'h1:aus,h2:aus' && !pushes.length, 'Folgen, noch keine Nachricht ' + J(r));
  pruef(J(r.folgen.map(t => t.frei)) === J([['MSE'], ['MSE']]), 'freie Hallen (VSK belegt) ' + J(r.folgen));
  pruef(aufg('sperre').anzahl === 2 && aufg('sperre').link === '#hallen', 'Zu erledigen: Sperre');
  pruef(call({ aktion: 'sperrMelden', token: philipp, termine: [] }).fehler === 'EINGABE' && call({ aktion: 'sperrMelden', token: toni, termine: [{ id: 'h1', art: 'aus' }] }).fehler === 'ROLLE', 'Rechte');
  r = melden([{ id: 'h1', art: 'aus', halle: 'MSE' }, { id: 'h2', art: 'aus', halle: '' }]);
  pruef(r.ok && /1 Training verlegt/.test(r.text), J(r));
  pruef(J(termin('h1').slice(7, 9)) === J(['MS Eugendorf', 'MSE']) && termin('h1')[11] === 'geplant' && /^Verlegt wegen Hallensperre/.test(termin('h1')[12]) && termin('h1')[15] === 'Ibertsberger Sebastian' && termin('h2')[11] === 'entfällt', J(termin('h1')));
  const bei = (m) => pushes.filter(p => p.an.includes(m));
  pruef(bei('anna@example.org').length === 1 && bei('anna@example.org')[0].titel === 'Training verlegt: Kleinfeld' && /jetzt MS Eugendorf statt VS Eugendorf/.test(bei('anna@example.org')[0].text), J(pushes));
  pruef(bei('eltern@example.org').length === 1 && /^2 Trainings/.test(bei('eltern@example.org')[0].titel) && /U18 entfällt/.test(bei('eltern@example.org')[0].text), 'mehrere Kinder: eine Nachricht ' + J(bei('eltern@example.org')));
  pruef(bei('philipp@example.org').length === 1 && !bei('basti@example.org').length && !bei('sepp@example.org').length && !bei('fan@example.org').length && r.personen === new Set(an()).size, 'Empfänger');
  pruef(!folgen().length && !aufg('sperre'), 'nichts mehr offen');
  leer(); pruef(melden([{ id: 'h2', art: 'aus' }]).fehler === 'STATUS' && !pushes.length, 'keine doppelte Nachricht');
  // Verlegtes Training bleibt, auch wenn die Sperren neu angewendet werden
  pruef(sperre({ hallen: ['VSE'], grund: 'Noch eine' }).ok && termin('h1')[11] === 'geplant', 'verlegt bleibt verlegt');
  // Sperre weg → h2 findet doch statt
  const zeile = () => obmann.Sperren.z.findIndex(z => z && z[1] === 'VSE') + 1;
  while (zeile()) { r = call({ aktion: 'sperreLoeschen', token: basti, zeile: zeile(), datum: iso(plus(8)), halle: 'VSE' }); pruef(r.ok, J(r)); }
  pruef(r.folgen.map(t => t.id + ':' + t.art).join() === 'h2:an', 'findet doch statt ' + J(r));
  leer(); pruef(melden([{ id: 'h2', art: 'an' }]).ok && pushes.every(p => p.titel === 'Training findet doch statt: U18') && an().includes('eltern@example.org') && !folgen().length, J(pushes));
  // Halle inzwischen belegt: nicht verlegen, nichts melden
  sperre(); T0('h4', 8, '20:00', '21:30', 'U20', 'MSE', 'Trainer Toni'); neu();
  leer(); r = melden([{ id: 'h2', art: 'aus', halle: 'MSE' }]); pruef(!r.ok && /nicht mehr frei/.test(r.text) && !pushes.length && termin('h2')[11] === 'entfällt', J(r));
  pruef(melden([{ id: 'h2', art: 'aus', halle: 'VSE' }]).ok === false, 'gesperrte Halle geht nicht');
  leer(); r = melden([{ id: 'h2', art: 'aus' }], { still: true }); pruef(r.ok && !pushes.length && !folgen().length && r.personen === 0, 'nur abhaken');
  // Ganztägig über den Jahreskalender
  r = call({ aktion: 'jkHalleSetzen', token: basti, von: iso(plus(11)), bis: iso(plus(11)), hallen: ['MSE'], wert: true });
  pruef(r.ok && r.folgen.map(t => t.id).join() === 'm1', 'Jahreskalender ' + J(r));
  // Sperre direkt im Sheet (Mail): erscheint nach dem Einlesen, samt „prüfen“
  obmann.Sperren.z.push([plus(12), 'VSE', '', '', 'Ball', 'E-Mail: Gemeinde', '']); const v3 = termin('v3'); v3[11] = 'entfällt'; v3[12] = 'Sperre VSE: Ball'; neu();
  pruef(folgen().some(t => t.id === 'v3') && aufg('mailsperre').anzahl === 1, 'Sperre aus dem Sheet');

  // 4. Zu erledigen
  T0('o1', 3, '17:00', '18:00', 'U13', 'VSE', ''); T0('o2', 30, '17:00', '18:00', 'U13', 'VSE', ''); neu();
  pruef(aufg('leitung').anzahl === 1 && aufg('leitung').link === '#termine/o1' && /U13/.test(aufg('leitung').text), 'ohne Leitung, nur 14 Tage, ohne Hobby Kraiwiesen ' + J(aufg('leitung')));
  pruef(such(basti, 'o1').ok && !aufg('leitung') && aufg('vertretung').link === '#termine/o1', 'gesucht statt ohne Leitung');
  pruef(zusagen(toni, 'o1').ok && !aufg('vertretung') && !aufg('leitung'), 'übernommen');
  pruef(aufg('prae').anzahl === 1 && /Ibertsberger Sebastian \(November\)/.test(aufg('prae').text) && aufg('prae').link === '#obmann', 'PRAE ' + J(aufg('prae')));
  obmann['App-PRAE'] = blatt([['T'], ['K'], ['Bammer Philipp', '', 2026, 11, 'übermittelt', 50], ['Ibertsberger Sebastian', '', 2026, 11, 'freigegeben', 92.5]]); neu();
  pruef(aufg('prae').anzahl === 1 && /Bammer/.test(aufg('prae').text), 'App-PRAE geht vor ' + J(aufg('prae')));
  obmann.Eingang.z.push(['Bammer Philipp', 2026, 11, 'freigegeben']); neu(); pruef(!aufg('prae'), 'im Sheet freigegeben');
  obmann.Eingang.z[obmann.Eingang.z.length - 1][3] = 'zurückgewiesen'; neu(); pruef(aufg('prae').anzahl === 1, 'neu eingereicht');
  // Gemeldete Zahlung: mit Liste nicht doppelt in den News; ältere App-Versionen sehen sie weiter dort
  const karte = call({ aktion: 'zahlungMelden', token: anna, id: 'M0001', feld: 'sem2', gemeldet: true, wert: true });
  if (karte.ok) {
    const mit = news(basti, 'obmann', { aufgaben: true }), ohne = news(basti, 'obmann');
    pruef(mit.aufgaben.some(x => x.art === 'zahlung' && /Anna Berger/.test(x.text)) && !mit.news.some(n => n.art === 'zahlung') && ohne.news.some(n => n.art === 'zahlung') && !ohne.aufgaben, 'Zahlung ' + J([karte, mit.aufgaben, ohne.news.map(n => n.art)]));
  } else pruef(false, 'Zahlung melden ' + J(karte));
  pruef(!news(rita2, 'obmann', { aufgaben: true }).aufgaben && !news(toni, 'trainer', { aufgaben: true }).aufgaben && !news(anna, 'spieler', { aufgaben: true }).aufgaben, 'nur Obmann');
  // Push-Fehler stören nichts
  sperre({ datum: iso(plus(5)) }); ctx.pushAnPersonen_ = () => { throw new Error('FCM aus'); };
  pruef(melden([{ id: 'a1', art: 'aus' }]).ok, 'Push-Fehler');
  console.log('backend-v: ' + ok + ' Prüfungen ok');
}
