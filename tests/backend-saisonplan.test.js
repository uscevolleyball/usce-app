// Aufruf: node tests/backend-saisonplan.test.js   (0.9.131: Saisonplan – Plan speichern, Dateien der neuen Saison, Trainer:innen, Archiv). Alle Namen erfunden.
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), assert = require('assert'), path = require('path');
const dir = path.join(__dirname, '..', 'backend');
const src = ['App.gs', 'Verein.gs', 'Kassa.gs'].map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
let JETZT = new Date(2026, 11, 29, 12).getTime();
class D extends Date { constructor(...a) { if (a.length) super(...a); else super(JETZT); } static now() { return JETZT; } }
const p2 = (n) => String(n).padStart(2, '0'), de = (d) => `${p2(d.getDate())}.${p2(d.getMonth() + 1)}.${d.getFullYear()}`;
const leer = (v) => v === '' || v == null;
function blatt(zeilen, name) {
  const b = { z: zeilen.map((r) => r.slice()), name, farben: {}, max: 1000,
    getName: () => b.name, setName(n) { b.name = n; }, getMaxRows: () => b.max, getMaxColumns: () => 26,
    getLastRow() { let n = b.z.length; while (n && (b.z[n - 1] || []).every(leer)) n--; return n; },
    getLastColumn: () => Math.max(1, ...b.z.map((r) => (r || []).length)),
    getDataRange: () => b.getRange(1, 1, Math.max(1, b.getLastRow()), b.getLastColumn()),
    insertRowsAfter(r, n) { b.max += n; if (r < b.z.length) b.z.splice(r, 0, ...Array.from({ length: n }, () => [])); },
    deleteRows(r, n) { b.z.splice(r - 1, n); }, deleteRow(r) { b.z.splice(r - 1, 1); },
    setFrozenRows() {}, setHiddenGridlines() {}, setTabColor() {}, setColumnWidth() {}, setRowHeight() {}, deleteColumns() {}, insertColumnsAfter() {},
    getRange(r, c, nr = 1, nc = 1) {
      assert(r > 0 && c > 0 && nr > 0 && nc > 0, `Bereich ${b.name} ${[r, c, nr, nc]}`);
      const lies = () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, k) => (b.z[r - 1 + i] || [])[c - 1 + k] ?? ''));
      const setz = (i, k, v) => { while (b.z.length < r + i) b.z.push([]); b.z[r - 1 + i][c - 1 + k] = v; };
      const f = (v) => (typeof v === 'string' && v[0] === '=' ? v : '');
      const g = { getValues: () => lies().map((z) => z.map((v) => (f(v) ? 7 : v))), getValue: () => g.getValues()[0][0],
        getDisplayValues: () => lies().map((z) => z.map((v) => (v instanceof D ? de(v) : v === true ? 'TRUE' : v === false ? 'FALSE' : f(v) ? 'Öffnen' : String(v)))), getDisplayValue: () => g.getDisplayValues()[0][0],
        getFormulas: () => lies().map((z) => z.map(f)), getFormulasR1C1: () => g.getFormulas(), getFormula: () => f(lies()[0][0]), setFormula: (v) => { setz(0, 0, v); return g; }, setFormulaR1C1: (v) => { setz(0, 0, v); return g; },
        setValue: (v) => { if (b.pruefe) b.pruefe(r, c, v); setz(0, 0, v); return g; }, setValues: (w) => { assert(w.length === nr && w.every((z) => z.length === nc), 'Größe ' + b.name); w.forEach((z, i) => z.forEach((v, k) => setz(i, k, v))); return g; },
        clearContent: () => { for (let i = 0; i < nr; i++) for (let k = 0; k < nc; k++) setz(i, k, ''); return g; }, setBackgrounds: (w) => { b.farben[r] = w; return g; } };
      ['setNumberFormat', 'setBackground', 'setFontColor', 'setFontWeight', 'setFontFamily', 'setFontSize', 'setHorizontalAlignment', 'setVerticalAlignment', 'setBorder'].forEach((n) => { g[n] = () => g; });
      return g;
    } };
  return b;
}
const T = ['Titel'], K = ['Kopf'], OBM = '19Y8WkWG_3q2gkTK2r_5xdyY40YGnw3jGu3Sb8MopUdc';
const dateien = {}, drive = {}, kopien = [];
const datei = (id, name, tabs, ordner) => {
  const ss = { getId: () => id, tabs: Object.entries(tabs).map(([n, z]) => blatt(z, n)), getSheets: () => ss.tabs.slice(), getSheetByName: (n) => ss.tabs.find((s) => s.name === n) || null,
    insertSheet(n) { const s = blatt([], n); ss.tabs.push(s); return s; }, deleteSheet(s) { ss.tabs = ss.tabs.filter((x) => x !== s); },
    getRangeByName: (n) => (n === 'FIN_JAHR' ? ss.getSheetByName('Finanzen').getRange(1, 18) : null) };
  dateien[id] = ss;
  drive[id] = { id, name, ordner, weg: false, getId: () => id, getName: () => name, isTrashed: () => drive[id].weg, setTrashed(v) { drive[id].weg = v; }, getParents: () => { let d = 0; return { hasNext: () => !d && !!drive[id].ordner, next: () => { d = 1; return drive[id].ordner; } }; },
    moveTo(o) { drive[id].ordner = o; },
    makeCopy(n, o) { const nid = 'KOPIE' + (kopien.length + 1); kopien.push(nid); datei(nid, n, Object.fromEntries(ss.tabs.map((s) => [s.name, s.z])), o); if (dateien[id].pruefe) dateien[nid].getSheetByName('Trainer').pruefe = dateien[id].pruefe; return drive[nid]; } };
  return ss;
};
const ordnerAlle = {};
const ordner = (name) => { const o = { id: 'O' + (Object.keys(ordnerAlle).length + 1), name, kinder: [], getId: () => o.id, getFoldersByName: (n) => { const l = o.kinder.filter((x) => x.name === n); return { hasNext: () => l.length > 0, next: () => l.shift() }; }, createFolder(n) { const k = ordner(n); o.kinder.push(k); return k; } }; ordnerAlle[o.id] = o; return o; };
const wurzel = ordner('Verein');
const F = '=IF(OR(RC[1]="",RC[3]=""),"",1)';
const tr = (tag, satz, name, kader, haupt, zweit, von, bis, ort, farbe) => [tag, satz, name, kader, haupt, zweit, '', '', '', von, bis, ort, farbe];
const trainings = [['USC'], [], ['Tag', 'Stundensatz', 'Training', 'Kader', 'Haupttrainer:in', '2.Trainer:in', '1.Ersatztrainer', 'Assistent 1', 'Assistent 2', 'Beginn', 'Ende', 'Ort', 'Farbe'],
  tr('Montag', F, 'Minivolleys', 'Minivolleys, U12', 'Muster Max', 'Probe Pia', '16:30', '18:00', 'MS Eugendorf', '#A35CF0'), tr('Montag', F, 'U18', 'U18', 'Probe Pia', '', '18:00', '20:00', 'VS Eugendorf', '#7b45cf'),
  tr('Mittwoch', 0, 'Mixedliga', '2LL Mixed', 'Lang Lea, Muster Max', '', '20:00', '22:00', 'VS Kraiwiesen', '#546E7A'), tr('Donnerstag', 0, 'Hobby Mixed', 'Hobby Mixed', 'Muster Max', '', '20:00', '22:00', 'VS Eugendorf', '#1f74c9'),
  tr('', '', 'Ferientraining U18', 'U18', 'Probe Pia', '', '', '', 'VS Eugendorf', '#7b45cf')];
const link = (id) => `=HYPERLINK("https://docs.google.com/spreadsheets/d/${id}/edit";"Öffnen")`;
datei(OBM, 'USC Eugendorf · PRAE Obmann 2026/27', {
  'App-Benutzer': [T, K, [true, 'Obmann Otto', 'otto@example.org', 'Obmann', '', '', '', false, '', '', '', ''], [true, 'Rechte Rita', 'rita@example.org', 'Vorstand', '', '', '', false, '', '', '', ''],
    [true, 'Muster Max', 'max@example.org', 'Trainer, Spieler', 'DAT-M', '', '', false, 'Hobby Mixed', '', '', ''], [true, 'Probe Pia', 'pia@example.org', 'Trainer', 'DAT-P', '', '', false, '', '', '', ''], [true, 'Lang Lea', 'lea@example.org', 'Trainer, Spieler', 'DAT-L', '', '', false, '', '', '', '']],
  'App-Sitzungen': [T, K], 'App-Zusagen': [T, K, ['x', 'x']],
  'Trainer': [['Status', 'Vereinsvorstand-Rolle', 'Trainer-Rolle', 'Trainer:in', 'E-Mail', 'Datei-ID', 'Datei'], ['Aktiv', '', 'Übungsleiter', 'Muster Max', '', 'DAT-M', link('DAT-M')], ['Aktiv', '', 'Assitent', 'Probe Pia', '', 'DAT-P', link('DAT-P')],
    ['Aktiv', '', 'Gruppenleiter', 'Lang Lea', '', 'DAT-L', link('DAT-L')], ['Inaktiv', '', 'Assitent', 'Alt Anna', '', '', ''], ['Aktiv', 'Kassier', '---', 'Kassa Karl', '', '', '']],
  'Trainings': trainings, 'Termine': [T, K, ['2026-12-01_U18_1800', new D(2026, 11, 1)]], 'Sperren': [T, K, [new D(2026, 11, 1), 'VSE']], 'Eingang': [K, ['Muster Max', 2026]],
  'Ferien': [T, K, ['Herbstferien', new D(2026, 9, 27), new D(2026, 9, 31), 'API']], 'JK-Daten': [['Datum', 'Kader', 'Bezeichnung', 'Halle gesperrt'], [new D(2026, 8, 1), 'U18', 'Turnier', 'VSE']],
  'Obmann-Gesamtübersicht': [['2026/27', 'Budget · Saison 2026/27 (01.09.2026–31.08.2027)'], ['', '', 'Stand: 05.12.2026 18:24'], ['', new D(2026, 8, 1)], ['', 'Jänner 2027']],
  'Finanzen': [['USC', ...Array(16).fill(''), 2026], ['Trainergehalt'], ['Trainer-Rolle', 'Stundensatz'], ['Instruktor', 15], ['Übungsleiter', 10], ['Urgestein', 15], ['Gruppenleiter', 0], ['Assitent', 5], [], [], ['Kader'],
    ['Position', 'Sep 26', 'Jän 27'], ['IST Einnahmen', 100, '=1'], [], ['', 'Buchungen (IST)'], ['Datum', 'Turnier', 'Startgeld €', 'Ausgaben €'], [new D(2026, 9, 3), 'Turnier A', 50, '=C17'], [], ['Summe', '', '=SUM(C17:C18)'], ['Saisonkarte', 120, new D(2026, 8, 1), new D(2027, 7, 31)]],
  'Memberlist Saison 2627': [['MITGLIEDER', '', '', 'CAMP 2027'], [], ['Status', 'Vorname', 'Nachname', '1. · Sep–Feb', 'Camp angemeldet'], ['Aktiv', 'Eva', 'Erfunden', true, true], ['Aktiv', 'Udo', 'Unecht', false, '']]
});
const gruppe = () => { const z = [['Wochenpläne'], ['Saison · Jänner–Juni 2027'], [], ['Sommer · Juli–August 2027'], [], ['Herbst · September–Dezember 2026']]; while (z.length < 14) z.push([]); for (let i = 0; i < 366; i++) z.push(['', i % 7 ? '' : 0.5, i % 7 ? '' : 0.6, '', '', '', '', '', '', i === 3]); return z; };
const trDatei = (id, name) => datei(id, 'USC Eugendorf 2026/27 · Trainingszeiten · ' + name, { 'Personal Calender': [[2026], K, ['', 'Zusatz', '', '']], 'Gesamtübersicht': [['', '', '', 'Minivolleys', '', 'U18', '', 'x'], ['', '', '', 'Trainings', 'Stunden', 'Trainings', 'Stunden', 'x']],
  'Minivolleys': gruppe(), 'U18': gruppe(), 'Stammdaten': [['Name', name], ['Obmann-Datei-ID', OBM]], 'Übermittlungen': [K, [2026, 9]], 'Rechnungen': [K, ['x']], 'Trainings-Import': [[`=IMPORTRANGE("${OBM}";"Trainings!A1:M80")`]], 'Sicherung Kalenderjahr 2027': [['x']] });
trDatei('DAT-M', 'Muster Max'); trDatei('DAT-P', 'Probe Pia'); trDatei('DAT-L', 'Lang Lea');
Object.values(drive).forEach((f) => { f.ordner = wurzel; });
const props = {}, cache = new Map();
const ctx = { console: { log() {}, error: (x) => { ctx.fehler = x; } }, JSON, Date: D, Math, String, Number, parseInt, isNaN, Object, Array, RegExp, Error, Logger: { log() {} },
  CacheService: { getScriptCache: () => ({ get: (k) => cache.get(k) ?? null, put: (k, v) => cache.set(k, v), remove: (k) => cache.delete(k), removeAll: (l) => l.forEach((k) => cache.delete(k)), getAll: () => ({}), putAll() {} }) },
  SpreadsheetApp: { flush() {}, BorderStyle: { SOLID_THICK: 1 }, openById: (id) => { if (!dateien[id]) throw new Error('nicht da ' + id); return dateien[id]; } },
  Utilities: { DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 }, computeDigest: (a, t) => [...crypto.createHash('sha256').update(t).digest()], getUuid: () => crypto.randomUUID(), formatDate: (d, z, f) => (f === 'yyyy-MM-dd' ? `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}` : f === 'HH:mm' ? '12:00' : de(d)) },
  DriveApp: { getFileById: (id) => { if (!drive[id]) throw new Error('weg'); return drive[id]; }, getFolderById: (id) => ordnerAlle[id], getFoldersByName: (n) => wurzel.getFoldersByName(n), createFolder: (n) => wurzel.createFolder(n) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] || null, setProperty: (k, v) => { assert(v.length < 9000); props[k] = v; }, deleteProperty: (k) => { delete props[k]; }, getProperties: () => ({ ...props }) }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) }, ScriptApp: {}, Session: {}, ContentService: {} };
vm.createContext(ctx); vm.runInContext(src, ctx);
const call = (a) => JSON.parse(JSON.stringify(ctx.appVerarbeiten_({ ansicht: 'obmann', jahr: 2027, ...a })));
const sitzung = (mail) => { const t = 'tok-' + mail; dateien[OBM].getSheetByName('App-Sitzungen').z.push([ctx.appHash_(t), mail, new D(), new D(2030, 1, 1), new D(), '']); return t; };
let n = 0; const ok = (c, m) => { assert(c, m); n++; console.log('ok  ' + m); };
const o = sitzung('otto@example.org'), v = sitzung('rita@example.org'), m = sitzung('max@example.org');
const alt = () => JSON.stringify([OBM, 'DAT-M', 'DAT-P', 'DAT-L'].map((id) => dateien[id].tabs.filter((s) => !/^App-S/.test(s.name)).map((s) => [s.name, s.z])));

let r = call({ aktion: 'saisonplan', token: o });
ok(r.ok && r.saison.kurz === '27/28' && r.saison.jahr === 2027 && r.saison.vor === '26/27' && r.saison.woche === '2027-09-13', 'nächste Saison erkannt, Schulbeginn 13.9.2027');
ok(r.bloecke.length === 4 && r.bloecke.some((x) => x.training === 'Mixedliga' && x.haupt === 'Lang Lea, Muster Max') && r.bloecke.some((x) => x.training === 'Hobby Mixed') && !r.gespeichert, 'Standardwoche mit Mixed und Hobby, ohne Ferientraining');
ok(r.trainer.map((x) => x.name + x.neu + x.an).join() === 'Lang LeaGruppenleitertrue,Muster MaxÜbungsleitertrue,Probe PiaAssistenttrue,Alt AnnaAssistentfalse', 'Trainer:innen ohne Kassier, Inaktive am Ende');
ok(JSON.stringify(call({ aktion: 'saisonplan', token: o }).bloecke) === JSON.stringify(r.bloecke), 'IDs bleiben gleich');
let q = call({ aktion: 'saisonplan', token: v }); ok(q.ok && !q.darf, 'Vorstand liest nur');
ok(call({ aktion: 'saisonplan', token: m }).fehler === 'ROLLE', 'Trainer:in sieht nichts');
const mini = r.bloecke.find((x) => x.training === 'Minivolleys'), u18 = r.bloecke.find((x) => x.training === 'U18');
[v, m].forEach((t) => ['saisonBlock', 'saisonTrainer', 'saisonUebernehmen'].forEach((k) => assert(call({ aktion: k, token: t, block: mini, liste: [{ name: 'Muster Max', an: true, rolle: 'Trainer' }] }).fehler === 'ROLLE', k)));
ok(!kopien.length && !props.SAISON_2027, 'Vorstand und Trainer:in ändern nichts');
ok(call({ aktion: 'saisonBlock', token: o, jahr: 2026, block: mini }).fehler === 'EINGABE', 'falsche Saison abgelehnt');
ok(['25:00', '17:00'].every((e) => call({ aktion: 'saisonBlock', token: o, block: { ...mini, beginn: '18:00', ende: e } }).fehler === 'EINGABE') && call({ aktion: 'saisonBlock', token: o, block: { ...mini, halle: 'XXX' } }).fehler === 'EINGABE', 'falsche Zeit und Halle abgelehnt');
q = call({ aktion: 'saisonBlock', token: o, block: { ...mini, tag: 'Dienstag', beginn: '17:15', ende: '18:45', halle: 'VSE', haupt: 'Probe Pia' } });
ok(q.ok && q.block.tag === 'Dienstag' && q.block.haupt === 'Probe Pia' && q.block.zweit === '', 'verschieben, Haupttrainer:in steht nicht zusätzlich als 2. Trainer:in');
r = q.block; q = call({ aktion: 'saisonBlock', token: o, block: mini }); ok(q.ok && mini.zweit === 'Probe Pia' && q.block.zweit === 'Probe Pia' && q.block.haupt === mini.haupt, '„Zurück“ im Planer bringt auch die 2. Trainer:in wieder'); q = call({ aktion: 'saisonBlock', token: o, block: r });
r = call({ aktion: 'saisonplan', token: o }); ok(r.gespeichert && r.bloecke.length === 4 && r.bloecke.find((x) => x.id === mini.id).beginn === '17:15' && r.bloecke.find((x) => x.id === mini.id).minuten === 90, 'ganzer Plan gespeichert');
q = call({ aktion: 'saisonBlock', token: o, block: { id: u18.id } }); ok(q.ok && !q.block.halle && !q.block.beginn && q.block.minuten === 120, 'Zwischenlager: ohne Halle und Zeit, Länge bleibt');
q = call({ aktion: 'saisonBlock', token: o, neu: true, block: { id: 'nabc1', art: 'Blocker', training: '=Yoga', tag: 'Freitag', beginn: '18:00', ende: '19:30', halle: 'MSE', farbe: '#5b6470' } }); ok(q.ok && q.block.training[0] !== '=', 'Hallenblocker, keine Formel');
ok(call({ aktion: 'saisonBlock', token: o, neu: true, block: { id: 'nabc2', art: 'Training', training: 'Erfunden', kader: 'X', tag: 'Freitag', beginn: '18:00', ende: '19:30', halle: 'MSE' } }).fehler === 'EINGABE', 'unbekanntes Training abgelehnt');
q = call({ aktion: 'saisonBlock', token: o, neu: true, block: { id: 'nabc3', art: 'Training', training: 'U18', kader: 'U18', tag: 'Freitag', beginn: '18:00', ende: '20:00', halle: 'VSE', haupt: 'Probe Pia' } }); ok(q.ok && q.block.farbe === '#7b45cf', 'weiteres Training');
call({ aktion: 'saisonBlock', token: o, neu: true, block: { id: 'nabc4', art: 'Training', training: 'U18', kader: 'U18', tag: 'Sonntag', beginn: '18:00', ende: '20:00', halle: 'VSE', haupt: 'Lang Lea' } });

ok(call({ aktion: 'saisonTrainer', token: o, liste: [{ name: 'Muster Max', an: true, rolle: 'Chef' }] }).fehler === 'EINGABE', 'unbekannte Rolle abgelehnt');
q = call({ aktion: 'saisonTrainer', token: o, liste: [{ name: 'Muster Max', an: true, rolle: 'Assistent' }, { name: 'Probe Pia', an: true, rolle: 'Trainer' }, { name: 'Lang Lea', an: false, rolle: 'Gruppenleiter' }, { name: 'Alt Anna', an: false, rolle: '' }] });
ok(q.ok && /^2 Trainer/.test(q.text), 'Trainer übernehmen');
const vorher = alt();
const lauf = (neu) => { let x = call({ aktion: 'saisonUebernehmen', token: o, neu }), i = 0; while (x.ok && x.weiter && i++ < 20) x = call({ aktion: 'saisonUebernehmen', token: o }); return x; };
q = lauf(true); const st = JSON.parse(props.SAISON_2027), neu = dateien[st.obm], tab = (x) => neu.getSheetByName(x).z;
ok(q.ok && !q.weiter && q.nr === q.von && !ctx.fehler, 'übernommen ' + (ctx.fehler || ''));
ok(alt() === vorher, 'laufende Dateien unverändert');
ok(drive[st.obm].name === 'USC Eugendorf · PRAE Obmann 2027/28' && drive[st.obm].ordner.name === 'USC Eugendorf Volleyball Saison 2027-28' && kopien.length === 3 && drive[st.dateien['probe pia']].name === 'USC Eugendorf 2027/28 · Trainingszeiten · Probe Pia', 'Dateien: Obmann und zwei Trainer:innen, Lang Lea ohne');
ok(tab('Trainings').slice(3).map((z) => [z[0], z[2], z[9], z[11]].join('|')).join(' ') === 'Dienstag|Minivolleys|17:15|VS Eugendorf Mittwoch|Mixedliga|20:00|VS Kraiwiesen Donnerstag|Hobby Mixed|20:00|VS Eugendorf Freitag|U18|18:00|VS Eugendorf Sonntag|U18|18:00|VS Eugendorf |Ferientraining U18||VS Eugendorf', 'Tab Trainings: sortiert, ohne Blocker und Zwischenlager, Ferientraining bleibt');
ok(tab('Trainings')[3][1] === F && tab('Trainings')[4][1] === 0 && tab('Trainings')[6][1] === F, 'Stundensatz: Formel bzw. 0');
ok(tab('Trainer').slice(1).map((z) => z[0] + z[2]).join() === 'AktivAssitent,AktivTrainer,InaktivGruppenleiter,InaktivAssitent,Aktiv---' && tab('Trainer')[2][5] === st.dateien['probe pia'] && tab('Trainer')[2][6].includes(st.dateien['probe pia']), 'Tab Trainer: Status, Rolle in der Schreibweise des Sheets, neue Datei');
ok(tab('App-Benutzer')[4][4] === st.dateien['muster max'] && tab('App-Benutzer')[4][3] === 'Trainer, Spieler' && tab('App-Benutzer')[6][3] === 'Spieler' && tab('App-Benutzer')[6][0] === true, 'abgesetzt, aber weiter aktives Mitglied');
ok(q.hinweise.some((x) => /Rolle „Trainer“.*Stundensatz/.test(x)) && q.hinweise.some((x) => /Lang Lea ist nicht mehr dabei.*Mixedliga/.test(x)), 'Hinweise: ' + q.hinweise.join(' '));
ok(tab('Finanzen')[0][17] === 2027 && tab('Finanzen')[11].join() === 'Position,Sep 27,Jän 28' && tab('Finanzen')[12].join() === 'IST Einnahmen,0,=1' && tab('Finanzen')[16].slice(0, 4).join() === ',,,=C17' && tab('Finanzen')[18][0] === 'Summe' && tab('Finanzen')[19][3].getFullYear() === 2028 && tab('Finanzen')[3][1] === 15, 'Finanzen: Jahr, Monate, Buchungen leer, Tarife bleiben');
ok(tab('Obmann-Gesamtübersicht')[0].join() === '2027/28,Budget · Saison 2027/28 (01.09.2027–31.08.2028)' && /2026 18:24/.test(tab('Obmann-Gesamtübersicht')[1][2]) && tab('Obmann-Gesamtübersicht')[2][1].getFullYear() === 2027 && tab('Obmann-Gesamtübersicht')[3][1] === 'Jänner 2028', 'Übersicht');
ok(tab('Memberlist Saison 2728')[0][3] === 'CAMP 2028' && tab('Memberlist Saison 2728')[3].join() === 'Aktiv,Eva,Erfunden,false,false', 'Memberlist: Name, Zahlungen offen');
ok(['Termine', 'Sperren', 'App-Zusagen', 'App-Sitzungen', 'App-Saisonplan'].every((x) => neu.getSheetByName(x).getLastRow() <= 2) && neu.getSheetByName('Eingang').getLastRow() === 1, 'alte Saisondaten leer');
ok(tab('JK-Daten').length === 367 && de(tab('JK-Daten')[366][0]) === '31.08.2028' && tab('Ferien').slice(2).map((z) => z[0].slice(0, 3) + de(z[1]).slice(0, 5) + '-' + de(z[2]).slice(0, 5)).join() === 'Som10.07-12.09,Her27.10-31.10,Wei24.12-06.01,Sem14.02-19.02,Ost08.04-17.04,Pfi03.06-05.06,Som08.07-10.09', 'Jahreskalender und Ferien 2027/28');
const pia = dateien[st.dateien['probe pia']], t2 = (x) => pia.getSheetByName(x).z, zeile = (d) => 14 + Math.round((d - new D(2027, 8, 1)) / 864e5);
ok(t2('Personal Calender')[0][0] === 2027 && t2('Personal Calender')[2][3] === 'Ferien: Sommerferien' && t2('Personal Calender')[2][1] === '' && t2('Stammdaten')[1][1] === st.obm && t2('Trainings-Import')[0][0].includes(st.obm) && !pia.getSheetByName('Sicherung Kalenderjahr 2027') && pia.getSheetByName('Übermittlungen').getLastRow() === 1, 'Trainerdatei umgestellt');
ok(t2('U18')[1][0] === 'Saison · Jänner–Juni 2028' && t2('U18')[5][0] === 'Herbst · September–Dezember 2027' && t2('U18')[17][9] === false, 'Beschriftung der Gruppenblätter');
ok(Math.abs(t2('U18')[zeile(new D(2027, 8, 17))][1] - 0.75) < 1e-9 && t2('U18')[zeile(new D(2027, 8, 18))][1] === '' && t2('Minivolleys')[zeile(new D(2027, 8, 14))][1] > 0.71 && t2('U18')[zeile(new D(2028, 6, 7))][1] === '', 'Zeiten laut Plan, Juli leer');
// zweiter Durchlauf: nichts neu kopiert, Plan nachgezogen
call({ aktion: 'saisonBlock', token: o, weg: true, block: { id: 'nabc4' } });
q = lauf(true); ok(q.ok && kopien.length === 3 && tab('Trainings').length === 8 && !tab('Trainings').some((z) => z[0] === 'Sonntag') && tab('Finanzen')[0][17] === 2027, 'erneut übernehmen aktualisiert nur');
q = call({ aktion: 'saisonTrainer', token: o, liste: [{ name: 'Lang Lea', an: true, rolle: 'Instruktor' }] }); ok(q.ok && tab('Trainer')[3].slice(0, 3).join() === 'Aktiv,,Instruktor' && tab('App-Benutzer')[6][3] === 'Spieler, Trainer', 'Trainer:in doch dabei, sofort in der neuen Datei');
q = lauf(true); ok(q.ok && kopien.length === 4, 'fehlende Trainerdatei kommt nach');
// Abbruch mitten in der Umstellung: Kopie wird verworfen, Jahre laufen nicht doppelt weiter
let s2 = JSON.parse(props.SAISON_2027); s2.obmFertig = 0; s2.obmHalb = 1; props.SAISON_2027 = JSON.stringify(s2);
q = lauf(true); s2 = JSON.parse(props.SAISON_2027); ok(q.ok && drive[st.obm].weg && s2.obm !== st.obm && dateien[s2.obm].getSheetByName('Finanzen').z[11][1] === 'Sep 27', 'Abbruch: neu kopiert');
ok(alt() === vorher, 'laufende Dateien weiterhin unverändert');
// Archiv
ok(ctx.appSaisonArchiv_().verschoben === 0, 'vor Oktober kein Archiv');
JETZT = new D(2027, 8, 30, 12).getTime(); ctx.APP.OBMANN_ID = s2.obm; ok(ctx.appSaisonArchiv_().verschoben === 0, '30.9.: noch nicht');
JETZT = new D(2027, 9, 1, 12).getTime(); ctx.APP.OBMANN_ID = OBM; ok(/alten Obmann-Datei/.test(ctx.appSaisonArchiv_().wartet) && drive[OBM].ordner === wurzel, '1.10., App noch auf der alten Datei: bleibt');
ctx.APP.OBMANN_ID = s2.obm; ok(ctx.appSaisonArchiv_().verschoben === 4 && drive[OBM].ordner.name === 'Archiv Saison 2026-27' && drive['DAT-M'].ordner.name === 'Archiv Saison 2026-27' && ctx.appSaisonArchiv_().verschoben === 0, '1.10.: alte Saison archiviert, nur einmal');
ok(ctx.appSaisonNaechste_().kurz === '28/29', 'ab September 2027 wird 28/29 geplant');
console.log(n + ' Prüfungen ok');
