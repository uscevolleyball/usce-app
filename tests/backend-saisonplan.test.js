// Aufruf: node tests/backend-saisonplan.test.js   (0.9.131: Saisonplan – Plan speichern, Wechsel der bestehenden Dateien am 1.9., August-PRAE, Erinnerungen, Archiv). Alle Namen erfunden.
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), assert = require('assert'), path = require('path');
const dir = path.join(__dirname, '..', 'backend');
const src = ['App.gs', 'Verein.gs', 'Kassa.gs'].map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
let JETZT = new Date(2026, 11, 29, 12).getTime();
class D extends Date { constructor(...a) { if (a.length) super(...a); else super(JETZT); } static now() { return JETZT; } }
const p2 = (n) => String(n).padStart(2, '0'), de = (d) => `${p2(d.getDate())}.${p2(d.getMonth() + 1)}.${d.getFullYear()}`;
const leer = (v) => v === '' || v == null;
function blatt(zeilen, name) {
  const b = { z: zeilen.map((r) => r.slice()), name, farben: {}, max: 1000, breit: 26, notiz: {},
    getName: () => b.name, setName(n) { b.name = n; }, getMaxRows: () => b.max, getMaxColumns: () => b.breit, getImages: () => b.bilder || [],
    getLastRow() { if (b.dyn) return b.dynBis; let n = b.z.length; while (n && (b.z[n - 1] || []).every(leer)) n--; return n; },
    getLastColumn: () => Math.max(1, ...Array.from(b.z, (r) => (r || []).length)),
    getDataRange: () => b.getRange(1, 1, Math.max(1, b.getLastRow()), b.getLastColumn()),
    insertRowsAfter(r, n) { b.max += n; if (r < b.z.length) b.z.splice(r, 0, ...Array.from({ length: n }, () => [])); },
    deleteRows(r, n) { b.z.splice(r - 1, n); }, deleteRow(r) { b.z.splice(r - 1, 1); },
    setFrozenRows() {}, setHiddenGridlines() {}, setTabColor() {}, setColumnWidth() {}, setRowHeight() {}, deleteColumns() {}, insertColumnsAfter() {},
    getRange(r, c, nr = 1, nc = 1) {
      if (typeof r === 'string') { const m = /^([A-Z]+)(\d+)$/.exec(r); return b.getRange(Number(m[2]), [...m[1]].reduce((s, x) => s * 26 + x.charCodeAt(0) - 64, 0)); }
      assert(r > 0 && c > 0 && nr > 0 && nc > 0, `Bereich ${b.name} ${[r, c, nr, nc]}`);
      const lies = () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, k) => { const w = b.dyn && b.dyn(r + i, c + k); return w !== undefined && w !== null && w !== false ? w : (b.z[r - 1 + i] || [])[c - 1 + k] ?? ''; }));
      const setz = (i, k, v) => { while (b.z.length < r + i) b.z.push([]); b.z[r - 1 + i][c - 1 + k] = v; };
      const f = (v) => (typeof v === 'string' && v[0] === '=' ? v : '');
      const g = { getNote: () => b.notiz[r + ',' + c] || '', getNotes: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, k) => b.notiz[(r + i) + ',' + (c + k)] || '')), setNote: (v) => { b.notiz[r + ',' + c] = v; return g; }, clearNote: () => { for (let i = 0; i < nr; i++) for (let k = 0; k < nc; k++) delete b.notiz[(r + i) + ',' + (c + k)]; return g; },
        copyFormatToRange() {}, setFormulas: (w) => g.setValues(w), getDataValidation: () => { const l = (b.regeln || {})[r + ',' + c] || b.liste, regel = (x) => ({ getCriteriaValues: () => [x, true], copy: () => ({ requireValueInList: (y) => ({ build: () => regel(y) }) }), l: x }); return l ? regel(l) : null; }, setDataValidation: (x) => { (b.regeln = b.regeln || {})[r + ',' + c] = x.l; return g; }, insertCheckboxes: () => g, getValues: () => lies().map((z) => z.map((v) => (f(v) ? 7 : v))), getValue: () => g.getValues()[0][0],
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
  const ss = { getId: () => id, getName: () => drive[id].name, tabs: Object.entries(tabs).map(([n, z]) => blatt(z, n)), getSheets: () => ss.tabs.slice(), getSheetByName: (n) => ss.tabs.find((s) => s.name === n) || null,
    insertSheet(n) { const s = blatt([], n); ss.tabs.push(s); return s; }, deleteSheet(s) { ss.tabs = ss.tabs.filter((x) => x !== s); },
    getRangeByName: (n) => (n === 'FIN_JAHR' ? ss.getSheetByName('Finanzen').getRange(1, 18) : null) };
  dateien[id] = ss;
  const f = drive[id] = { id, name, ordner, weg: false, getId: () => id, getName: () => f.name, setName(n) { f.name = n; }, isTrashed: () => f.weg, setTrashed(v) { f.weg = v; }, getParents: () => { let d = 0; return { hasNext: () => !d && !!f.ordner, next: () => { d = 1; return f.ordner; } }; },
    moveTo(o) { f.ordner = o; },
    makeCopy(n, o) {   // unabhängige Kopie samt Notizen; ohne IMPORTRANGE-Freigabe
      const nid = 'KOPIE' + (kopien.length + 1); kopien.push(nid);
      const neu = datei(nid, n, Object.fromEntries(ss.tabs.map((s) => [s.name, s.z])), o || f.ordner); ss.tabs.forEach((s) => Object.assign(neu.getSheetByName(s.name), { notiz: { ...s.notiz }, bilder: (s.bilder || []).map(bild) })); beleben(neu); return drive[nid]; } };
  return ss;
};
const bild = () => ({ weg: false, remove() { this.weg = true; } });
// Formeln der Trainerdatei: Datumsspalten aus dem Jahr in A1, Gesamtübersicht (Stunden × Satz aus Trainings-Import), Monatsansicht
function beleben(ss) {
  const pc = ss.getSheetByName('Personal Calender'), g = ss.getSheetByName('Gesamtübersicht'); if (!pc) return;
  const tag = (i) => new D(Number(pc.z[0][0]), 8, 1 + i), GR = ['Minivolleys', 'U18'], satz = () => Number((ss.getSheetByName('Trainings-Import').z[100] || [])[2]) || 0;
  const std = (n, i) => { const z = ss.getSheetByName(n).z[14 + i] || [], p = pc.z[2 + i] || []; return z[1] !== '' && z[1] != null && z[2] !== '' && z[2] != null && (!p[3] || z[9] === true) ? (z[2] - z[1]) * 24 : 0; };
  pc.dynBis = 368; pc.dyn = (r, c) => (c === 1 && r >= 3 && r <= 368 ? tag(r - 3) : null);
  GR.forEach((n) => { const b = ss.getSheetByName(n); b.dynBis = 380; b.dyn = (r, c) => (r < 15 || r > 380 ? null : c === 1 ? tag(r - 15) : c === 4 ? std(n, r - 15) : null); });
  g.breit = 40; g.dynBis = 70; g.notiz['1,33'] = 'Hilfsspalte Monatsansicht'; g.z[21] = g.z[21] || []; g.z[21][32] = g.z[21][32] || 1;
  const M = ['September', 'Oktober', 'November', 'Dezember', 'Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August'], im = (nr) => Array.from({ length: 366 }, (_, i) => i).filter((i) => tag(i).getMonth() + 1 === nr && !(i === 365 && tag(i).getMonth() === 8));
  const euro = (x) => String(Math.round(x * 100) / 100).replace('.', ',');
  g.dyn = (r, c) => {
    const j = Number(pc.z[0][0]);
    if (r === 1) return c === 1 ? j + '/' + p2((j + 1) % 100) : null;
    if (r === 2) return { 2: 'Monat', 3: 'Gesamtstunden', 9: 'Einheiten', 10: 'Lohn/Monat', 11: 'Status' }[c];
    if (r >= 3 && r <= 14) { const nr = (r + 5) % 12 + 1, t = im(nr), h = GR.reduce((s, n) => s + t.reduce((q, i) => q + std(n, i), 0), 0); return { 1: nr, 2: M[r - 3], 3: euro(h), 9: t.length, 10: euro(h * satz()) }[c]; }
    if (r === 23) return ['Datum', ...GR, 'Turnier', 'Stunden', 'Betrag'][c - 1];
    if (r >= 24 && r < 64 && c <= 6) { const i = im(Number(g.z[21][32])).filter((x) => GR.some((n) => std(n, x)))[r - 24]; if (i === undefined) return ''; const h = GR.map((n) => std(n, i)); return [tag(i), h[0] ? euro(h[0]) : '', h[1] ? euro(h[1]) : '', '', euro(h[0] + h[1]), Math.round((h[0] + h[1]) * satz() * 100) / 100][c - 1]; }
    return null;
  };
}
const ordnerAlle = {};
const ordner = (name) => { const o = { id: 'O' + (Object.keys(ordnerAlle).length + 1), name, kinder: [], getId: () => o.id, getName: () => o.name, setName(n) { o.name = n; }, getFilesByName: (n) => { const l = Object.values(drive).filter((x) => x.ordner === o && x.name === n && !x.weg); return { hasNext: () => l.length > 0, next: () => l.shift() }; }, createFile: (x) => ({ getId: () => 'PDF', getBlob: () => x }), getFoldersByName: (n) => { const l = o.kinder.filter((x) => x.name === n); return { hasNext: () => l.length > 0, next: () => l.shift() }; }, createFolder(n) { const k = ordner(n); o.kinder.push(k); return k; } }; ordnerAlle[o.id] = o; return o; };
const wurzel = ordner('Verein');
const F = '=IF(OR(RC[1]="",RC[3]=""),"",1)';
const tr = (tag, satz, name, kader, haupt, zweit, von, bis, ort, farbe) => [tag, satz, name, kader, haupt, zweit, '', '', '', von, bis, ort, farbe];
const trainings = [['USC'], [], ['Tag', 'Stundensatz', 'Training', 'Kader', 'Haupttrainer:in', '2.Trainer:in', '1.Ersatztrainer', 'Assistent 1', 'Assistent 2', 'Beginn', 'Ende', 'Ort', 'Farbe'],
  tr('Montag', F, 'Minivolleys', 'Minivolleys, U12', 'Muster Max', 'Probe Pia', '16:30', '18:00', 'MS Eugendorf', '#A35CF0'), tr('Montag', F, 'U18', 'U18', 'Probe Pia', '', '18:00', '20:00', 'VS Eugendorf', '#7b45cf'),
  tr('Mittwoch', 0, 'Mixedliga', '2LL Mixed', 'Lang Lea, Muster Max', '', '20:00', '22:00', 'VS Kraiwiesen', '#546E7A'), tr('Donnerstag', 0, 'Hobby Mixed', 'Hobby Mixed', 'Muster Max', '', '20:00', '22:00', 'VS Eugendorf', '#1f74c9'),
  tr('', '', 'Ferientraining U18', 'U18', 'Probe Pia', '', '', '', 'VS Eugendorf', '#7b45cf')];
const link = (id) => `=HYPERLINK("https://docs.google.com/spreadsheets/d/${id}/edit";"Öffnen")`;
const satzF = (n) => `=IFERROR(VLOOKUP($F4,$A$4:$C$8,${n},FALSE),0)+IFERROR(VLOOKUP(G$3,$A$12:$C$22,2,FALSE),0)`;
datei(OBM, 'USC Eugendorf · PRAE Obmann 2026/27', {
  'App-Benutzer': [T, K, [true, 'Obmann Otto', 'otto@example.org', 'Obmann', '', '', '', false, '', '', '', ''], [true, 'Rechte Rita', 'rita@example.org', 'Vorstand', '', '', '', false, '', '', '', ''],
    [true, 'Muster Max', 'max@example.org', 'Trainer, Spieler', 'DAT-M', '', '', false, 'Hobby Mixed', '', '', ''], [true, 'Probe Pia', 'pia@example.org', 'Trainer', 'DAT-P', '', '', false, '', '', '', ''], [true, 'Lang Lea', 'lea@example.org', 'Trainer, Spieler', 'DAT-L', '', '', false, '', '', '', '']],
  'App-Sitzungen': [T, K], 'App-Zusagen': [T, K, ['x', 'x']],
  'Trainer': [['Status', 'Vereinsvorstand-Rolle', 'Trainer-Rolle', 'Trainer:in', 'E-Mail', 'Datei-ID', 'Datei'], ['Aktiv', '', 'Übungsleiter', 'Muster Max', '', 'DAT-M', link('DAT-M')], ['Aktiv', '', 'Assitent', 'Probe Pia', '', 'DAT-P', link('DAT-P')],
    ['Aktiv', '', 'Gruppenleiter', 'Lang Lea', '', 'DAT-L', link('DAT-L')], ['Inaktiv', '', 'Assitent', 'Alt Anna', '', '', ''], ['Aktiv', 'Kassier', '---', 'Kassa Karl', '', '', '']],
  'Trainings': trainings, 'Termine': [T, K, ['2026-12-01_U18_1800', new D(2026, 11, 1)]], 'Sperren': [T, K, [new D(2026, 11, 1), 'VSE']], 'Eingang': [['Trainer:in', 'Jahr', 'Monat', 'Status', 'Übermittelt am', 'Summe', 'Begründung', 'Bearbeitet von', 'Bearbeitet am', 'Datei-ID'], ['Muster Max', 2026, 9, 'überwiesen', '', 100, '', '', '', '']],
  'Ferien': [T, K, ['Herbstferien', new D(2026, 9, 27), new D(2026, 9, 31), 'API']], 'JK-Daten': [['Datum', 'Kader', 'Bezeichnung', 'Halle gesperrt'], [new D(2026, 8, 1), 'U18', 'Turnier', 'VSE']],
  'Obmann-Gesamtübersicht': [['2026/27', 'Budget · Saison 2026/27 (01.09.2026–31.08.2027)'], ['', '', 'Stand: 05.12.2026 18:24'], ['', new D(2026, 8, 1)], ['', 'Jänner 2027']],
  'Finanzen': [['USC', ...Array(16).fill(''), 2026], ['Trainergehalt'], ['Trainer-Rolle', 'Stundensatz', 'Turniertag', '', 'Trainer:in', 'Trainer-Rolle', 'U18', 'Turniertag'], ['Instruktor', 15, 50, '', 'Muster Max', '=ROLLE', satzF(2), satzF(3)], ['Übungsleiter', 10, 50, '', 'Probe Pia', '=ROLLE', satzF(2), satzF(3)], ['Urgestein', 15], ['Gruppenleiter', 0], ['Assitent', 5], [], [], ['Kader', 'Bonus / h', 'bezahlt'],
    ['Position', 'Sep 26', 'Jän 27'], ['IST Einnahmen', 100, '=1'], [], ['', 'Buchungen (IST)'], ['Datum', 'Turnier', 'Startgeld €', 'Ausgaben €'], [new D(2026, 9, 3), 'Turnier A', 50, '=C17'], [], ['Summe', '', '=SUM(C17:C18)'], ['Saisonkarte', 120, new D(2026, 8, 1), new D(2027, 7, 31)]],
  'Memberlist Saison 2627': [['MITGLIEDER', '', '', 'CAMP 2027'], [], ['Status', 'Vorname', 'Nachname', '1. · Sep–Feb', 'Camp angemeldet'], ['Aktiv', 'Eva', 'Erfunden', true, true], ['Aktiv', 'Udo', 'Unecht', false, '']]
});
const gruppe = () => { const z = [['Wochenpläne'], ['Saison · Jänner–Juni 2027'], [], ['Sommer · Juli–August 2027'], [], ['Herbst · September–Dezember 2026']]; while (z.length < 14) z.push([]); for (let i = 0; i < 366; i++) z.push(['', i % 7 ? '' : 0.5, i % 7 ? '' : 0.6, '', '', '', '', '', '', i === 3]); return z; };
const trDatei = (id, name) => datei(id, 'USC Eugendorf 2026/27 · Trainingszeiten · ' + name, { 'Personal Calender': [[2026], K, ['', 'Zusatz', '', '']], 'PRAE': [['Formular']], 'Gesamtübersicht': [['', '', '', 'Minivolleys', '', 'U18', '', 'x'], ['', '', '', 'Trainings', 'Stunden', 'Trainings', 'Stunden', 'x']],
  'Minivolleys': gruppe(), 'U18': gruppe(), 'Stammdaten': [['Stammdaten', 'Wert'], ['Familien- und Vorname', name], ['Wohnanschrift', 'Geheimweg 1'], ['IBAN', 'AT00'], ['Name des Vereins / Verbands', 'USC'], ['E-Mail', 'alt@example.org'], ['Obmann-Datei-ID', OBM]], 'Übermittlungen': [K, [2026, 9, 'freigegeben', new D(2026, 9, 1), 100, '{}', '', '', '', new D(2026, 9, 5)]], 'Rechnungen': [K, ['x']],
  'Trainings-Import': Array.from({ length: 140 }, (_, i) => (i === 0 ? [`=IMPORTRANGE("${OBM}";"Trainings!A1:M80")`] : i === 99 ? ['=IMPORT', 'Trainer-Rolle'] : i === 100 ? [name, 'Übungsleiter', 10] : [''])), 'Sicherung Kalenderjahr 2027': [['x']] });
trDatei('DAT-M', 'Muster Max'); trDatei('DAT-P', 'Probe Pia'); trDatei('DAT-L', 'Lang Lea');
{ const t = dateien[OBM].getSheetByName('Trainer'); t.liste = ['Instruktor', 'Urgestein', 'Übungsleiter', 'Assitent', 'Gruppenleiter', '---']; t.pruefe = (r, c, v) => { if (c === 3 && r > 1 && !((t.regeln || {})[r + ',3'] || t.liste).includes(v)) throw new Error('Auswahlliste'); }; }
['DAT-M', 'DAT-P', 'DAT-L'].forEach((id) => { dateien[id].getSheetByName('PRAE').bilder = [bild()]; beleben(dateien[id]); });
Object.values(drive).forEach((f) => { f.ordner = wurzel; });
const ausloeser = [], pushes = [], props = {}, cache = new Map();
const ctx = { console: { log() {}, error: (x) => { ctx.fehler = x; } }, JSON, Date: D, Math, String, Number, parseInt, isNaN, Object, Array, RegExp, Error, Logger: { log() {} },
  CacheService: { getScriptCache: () => ({ get: (k) => cache.get(k) ?? null, put: (k, v) => cache.set(k, v), remove: (k) => cache.delete(k), removeAll: (l) => l.forEach((k) => cache.delete(k)), getAll: () => ({}), putAll() {} }) },
  SpreadsheetApp: { flush() {}, BorderStyle: { SOLID_THICK: 1 }, openById: (id) => { if (!dateien[id]) throw new Error('nicht da ' + id); return dateien[id]; } },
  Utilities: { DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 }, computeDigest: (a, t) => [...crypto.createHash('sha256').update(t).digest()], getUuid: () => crypto.randomUUID(), formatDate: (d, z, f) => (f === 'yyyy-MM-dd' ? `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}` : f === 'HH' ? p2(d.getHours()) : f === 'HH:mm' ? '12:00' : de(d)) },
  DriveApp: { getRootFolder: () => wurzel, getFileById: (id) => { if (!drive[id]) throw new Error('weg'); return drive[id]; }, getFolderById: (id) => ordnerAlle[id], getFoldersByName: (n) => wurzel.getFoldersByName(n), createFolder: (n) => wurzel.createFolder(n) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] || null, setProperty: (k, v) => { assert(v.length < 9000); props[k] = v; }, deleteProperty: (k) => { delete props[k]; }, getProperties: () => ({ ...props }) }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) }, ScriptApp: { getProjectTriggers: () => ausloeser.slice(), deleteTrigger: (t) => ausloeser.splice(ausloeser.indexOf(t), 1), newTrigger: (n) => ({ timeBased: () => ({ at: (d) => ({ create: () => ausloeser.push({ getHandlerFunction: () => n, d }) }) }) }) }, MailApp: { sendEmail() {} }, Session: {}, ContentService: {} };
vm.createContext(ctx); vm.runInContext(src, ctx);
ctx.appPushAn_ = (an, n) => { if (an.length) pushes.push({ an, ...n }); }; const pdf = () => ({ getName: () => 'x.pdf', setName: pdf, getBytes: () => [] }); ctx.appPraeFormularPdf_ = pdf; ctx.appUnterschriftBlob_ = () => 'bild';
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
[v, m].forEach((t) => ['saisonBlock', 'saisonTrainer', 'saisonFertig'].forEach((k) => assert(call({ aktion: k, token: t, block: mini, liste: [{ name: 'Muster Max', an: true, rolle: 'Trainer' }] }).fehler === 'ROLLE', k)));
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
const mail = (x) => ({ name: 'Neu Nina', an: true, rolle: 'Assistent', neu: true, email: 'nina@example.org', ...x }), dazu = (x) => call({ aktion: 'saisonTrainer', token: o, liste: [mail(x)] });
ok(dazu({ name: 'Nina' }).fehler === 'EINGABE' && dazu({ email: 'quatsch' }).fehler === 'EINGABE' && dazu({ rolle: '' }).fehler === 'EINGABE' && dazu({ name: 'Muster Max' }).fehler === 'EINGABE', '„+“: Name, E-Mail, Rolle und Doppelte geprüft');
q = dazu(); ok(q.ok && q.trainer.some((x) => x.name === 'Neu Nina' && x.dazu && x.an && !x.datei) && call({ aktion: 'saisonplan', token: o }).trainer.length === 5, '„+“: neue Trainerin steht in der Liste');
dazu({ name: 'Weg Willi', email: '' }); q = dazu({ name: 'Weg Willi', an: false }); ok(q.ok && !q.trainer.some((x) => x.name === 'Weg Willi'), 'neue Person ohne Haken verschwindet wieder');
q = call({ aktion: 'saisonFertig', token: o, wert: true }); ok(q.ok && q.fertig.von === 'Obmann Otto' && call({ aktion: 'saisonplan', token: o }).fertig.am, 'Haken „Plan überarbeitet“');
q = call({ aktion: 'saisonFertig', token: o, wert: false }); ok(q.ok && !call({ aktion: 'saisonplan', token: o }).fertig, 'Haken wieder weg');

// Stundensatz der Rolle „Trainer“ im Finanz-Reiter: steht mit 0 € da, die erste Änderung legt die Zeile an
{ const F = dateien[OBM].getSheetByName('Finanzen'), vor = JSON.stringify(F.z), zt = (l) => l.find((x) => x.rolle === 'Trainer'), sp = (x) => call({ aktion: 'trainergehaltSpeichern', token: o, art: 'rolle', zeile: 0, name: 'Trainer', feld: 'stundensatz', wert: '18,50', ...x });
  q = call({ aktion: 'trainergehalt', token: o }); ok(q.ok && zt(q.rollen).zeile === 0 && zt(q.rollen).stundensatz === 0 && JSON.stringify(F.z) === vor, 'Finanzen: Rolle „Trainer“ mit 0 €, Ansehen ändert nichts');
  ok(sp({ wert: 'x' }).fehler === 'EINGABE' && sp({ name: 'Erfunden' }).fehler === 'STATUS' && sp({ art: 'kader', feld: 'bonus' }).fehler === 'STATUS' && call({ aktion: 'trainergehaltSpeichern', token: m, art: 'rolle', zeile: 0, name: 'Trainer', feld: 'stundensatz', wert: 1 }).fehler === 'ROLLE' && JSON.stringify(F.z) === vor, 'falsche Eingaben und Trainer:innen ändern nichts');
  q = sp(); ok(q.ok && /^Trainer: Stundensatz = 18,50/.test(q.text) && F.z[8].slice(0, 3).join() === 'Trainer,18.5,0' && F.z[3][6] === satzF(2).replace('$C$8', '$C$9') && F.z[4][6].includes('$A$12:$C$22'), 'erste Änderung: ' + q.text);
  q = sp({ feld: 'turniertag', wert: 50 }); ok(q.ok && F.z[8].slice(0, 3).join() === 'Trainer,18.5,50' && F.z[9].join('') === '' , 'zweite Änderung ohne Neuladen trifft dieselbe Zeile');
  q = call({ aktion: 'trainergehalt', token: o }); ok(zt(q.rollen).zeile === 9 && q.rollen.length === 6 && q.trainer.zeilen.length === 2, 'danach eine normale Zeile');
  F.z = JSON.parse(vor); F.z.forEach((z, i) => z.forEach((v, c) => { if (typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v)) z[c] = new D(v); }));
  F.z[9] = ['x']; ok(sp().fehler === 'DATEI', 'kein Platz: klare Meldung statt verschobener Tabelle'); F.z[9] = []; }

// Erinnerungen
const um = (m, t, h) => { JETZT = new D(2027, m, t, h, 5).getTime(); ctx.appSaisonErinnern_(); };
const wann = []; for (let t = 1; t <= 31; t++) for (const h of [8, 9, 9, 10, 15]) { const n0 = pushes.length; um(7, t, h); if (pushes.length > n0) wann.push(t + '/' + h); }
ok(wann.join() === '17/9,25/9,26/9,27/9,28/9,29/9,30/9,31/9' && new Set(pushes[0].an).size === 1 && pushes[0].an[0] === 'otto@example.org' && pushes[0].url === './#saison' && /zwei Wochen/.test(pushes[0].text) && /^Morgen/.test(pushes[7].text), 'Push um 9 Uhr am 17.8. und vom 25. bis 31.8.: ' + wann);
JETZT = new D(2027, 7, 24, 12).getTime(); call({ aktion: 'saisonFertig', token: o, wert: true }); let p0 = pushes.length; um(7, 26, 9); ok(pushes.length === p0, 'mit Haken keine Erinnerung'); call({ aktion: 'saisonFertig', token: o, wert: false });

// August mit Stunden: Muster Max 10 € × 3 Tage zu 2 Stunden, dazu Ferientraining-Notiz
const tz = (r0, d) => r0 + Math.round((new D(...d) - new D(d[0] === 2027 && d[1] >= 8 || d[0] === 2028 ? 2027 : 2026, 8, 1)) / 864e5), M = dateien['DAT-M'], blattM = (n) => M.getSheetByName(n);
for (let i = 14; i < 380; i++) ['Minivolleys', 'U18'].forEach((n) => ['DAT-M', 'DAT-P', 'DAT-L'].forEach((id) => { const z = dateien[id].getSheetByName(n).z[i]; z[1] = ''; z[2] = ''; z[9] = false; }));
[3, 10, 17].forEach((t) => ['DAT-M', 'DAT-L'].forEach((id) => { const z = dateien[id].getSheetByName('U18').z[tz(14, [2027, 7, t])]; z[1] = 0.75; z[2] = 0.75 + 2 / 24; }));
blattM('U18').notiz[(tz(15, [2027, 7, 3])) + ',2'] = 'Ferien';
dateien[OBM].tabs.push(blatt([T, K, ['x', 'ID-ALT', 'Eva Erfunden', 'sem1', '', 90, '', 'Gemeldet']], 'App-Zahlungen')); dateien[OBM].getSheetByName('App-Zahlungen').z[2][0] = new D(2027, 2, 1);

// 31.8.: Auslöser, noch kein Wechsel
JETZT = new D(2027, 7, 31, 7).getTime(); ctx.appSaisonAusloeser_(); ctx.appSaisonAusloeser_(); ok(ausloeser.length === 1 && ausloeser[0].d.getTime() === new D(2027, 8, 1, 0, 0, 30).getTime(), 'Auslöser für Mitternacht, nur einmal');
const vorher = alt(), Z = ctx.JSON.parse; ok(ctx.appSaisonWechsel_().nichts && alt() === vorher && !kopien.length, 'vor dem 1.9. passiert nichts');
JETZT = new D(2026, 8, 1, 0, 5).getTime(); ok(ctx.appSaisonWechsel_().nichts, 'Sperre: Saison 2026 wird nie umgestellt');

// 1.9.2027: Abbruch mitten in der Obmann-Datei, dann weiter
JETZT = new D(2027, 8, 1, 0, 1).getTime();
const X = dateien[OBM], tab = (n) => X.getSheetByName(n).z, st = () => JSON.parse(props.SAISON_2027);
const echt = ctx.appSaisonTrainingsSchreiben_; ctx.appSaisonTrainingsSchreiben_ = () => { throw new Error('Abbruch'); };
q = ctx.appSaisonWechsel_(); ok(q.fehler === 'Abbruch' && kopien.length === 1 && tab('Finanzen')[0][17] === 2026 && tab('Memberlist Saison 2627')[3][3] === false, 'Abbruch: Marke steht noch auf 2026');
tab('Memberlist Saison 2627')[4][3] = true;   // zahlt zwischen den Läufen
ctx.appSaisonTrainingsSchreiben_ = echt;
const trEcht = ctx.appSaisonTrainerdatei_; let kaputt = 1; ctx.appSaisonTrainerdatei_ = (...a) => { const r = trEcht(...a); if (kaputt && a[0].getId() === 'DAT-M') { kaputt = 0; a[0].getSheetByName('Personal Calender').z[0][0] = 2026; throw new Error('Netz'); } return r; };
q = ctx.appSaisonWechsel_(); ok(q.weiter === 1 && st().dateien['DAT-M'].f === 1, 'eine Trainerdatei klappt nicht: nächster Lauf');
q = ctx.appSaisonWechsel_(); if (!q.fertig) console.log(q, ctx.fehler);
ok(q.fertig && ctx.appSaisonWechsel_().nichts, 'Wechsel fertig, läuft nur einmal'); const nachher = alt(); JETZT += 9e5; ctx.AppSaisonwechsel(); ok(alt() === nachher, 'danach ändert sich nichts mehr');
ok(tab('Memberlist Saison 2627')[4][3] === true, 'Beiträge werden genau einmal zurückgesetzt');
ok(tab('Memberlist Saison 2627')[0][3] === 'CAMP 2028' && tab('Memberlist Saison 2627')[3].join() === 'Aktiv,Eva,Erfunden,false,false', 'Beiträge unbezahlt, Tabname bleibt');
ok(!Object.keys(ctx.appZahlungMeldungenFrisch_(X)).length, 'Zahlungsmeldungen der alten Saison zählen nicht mehr');
ok(drive[OBM].name === 'USC Eugendorf · PRAE Obmann 2027/28' && drive['DAT-M'].name === 'USC Eugendorf 2027/28 · Trainingszeiten · Muster Max', 'Dateinamen');
const sich = Object.values(drive).filter((f) => f.ordner && f.ordner.name === 'Sicherung Saison 2026-27'); ok(sich.map((f) => f.name).sort().join('|') === 'Sicherung 2026/27 · USC Eugendorf 2026/27 · Trainingszeiten · Muster Max|Sicherung 2026/27 · USC Eugendorf 2026/27 · Trainingszeiten · Probe Pia|Sicherung 2026/27 · USC Eugendorf · PRAE Obmann 2026/27', 'Sicherungen: je Datei genau eine');
const S = dateien[st().obm].getSheetByName.bind(dateien[st().obm]); ok(S('Finanzen').z[0][17] === 2026 && S('Finanzen').z[16][2] === 50 && S('Memberlist Saison 2627').z[3][3] === true && S('Trainings').z.length === trainings.length, 'Sicherung der Obmann-Datei unverändert');
ok(tab('Trainings').slice(3).map((z) => [z[0], z[2], z[9], z[11]].join('|')).join(' ') === 'Dienstag|Minivolleys|17:15|VS Eugendorf Mittwoch|Mixedliga|20:00|VS Kraiwiesen Donnerstag|Hobby Mixed|20:00|VS Eugendorf Freitag|U18|18:00|VS Eugendorf Sonntag|U18|18:00|VS Eugendorf |Ferientraining U18||VS Eugendorf', 'Tab Trainings laut Plan, auch ohne Haken; Zwischenlager und Blocker nicht');
ok(tab('Trainings')[3][1] === F && tab('Trainings')[4][1] === 0 && tab('Trainings')[6][1] === F, 'Stundensatz: Formel bzw. 0');
const nina = st().neue['neu nina'];
ok(tab('Trainer').slice(1).map((z) => z[0] + '/' + z[2] + '/' + z[3]).join() === 'Aktiv/Assitent/Muster Max,Aktiv/Trainer/Probe Pia,Aktiv/Gruppenleiter/Lang Lea,Inaktiv/Assitent/Alt Anna,Aktiv/---/Kassa Karl,Aktiv/Assitent/Neu Nina' && tab('Trainer')[6][5] === nina && tab('Trainer')[6][6].includes(nina), 'Tab Trainer: Rollen, neue Zeile, Abgesetzte noch aktiv');
const bn = tab('App-Benutzer'), nz = bn.find((z) => z[1] === 'Neu Nina'); ok(nz[0] === true && nz[2] === 'nina@example.org' && nz[3] === 'Trainer' && nz[4] === nina && bn.length === 8, 'App-Zugang für die neue Trainerin');
ok(!st().hinweise.some((x) => /Rolle „Trainer“/.test(x)) && tab('Finanzen')[8].slice(0, 3).join() === 'Trainer,0,0' && tab('Finanzen')[10][0] === 'Kader' && tab('Finanzen')[4][7] === satzF(3).replace('$C$8', '$C$9') && tab('Finanzen')[4][5] === '=ROLLE', 'Rolle „Trainer“ steht mit 0 € im Tab Finanzen, die Satz-Formeln reichen bis dorthin');
ok(st().hinweise.some((x) => /Lang Lea ist nicht mehr dabei.*Mixedliga/.test(x)) && st().hinweise.some((x) => /Neu Nina.*Zugriff erlauben/.test(x)), 'Hinweise: ' + st().hinweise.join(' '));
ok(tab('Finanzen')[0][17] === 2027 && tab('Finanzen')[11].join() === 'Position,Sep 27,Jän 28' && tab('Finanzen')[12].join() === 'IST Einnahmen,0,=1' && tab('Finanzen')[16].slice(0, 4).join() === ',,,=C17' && tab('Finanzen')[18][0] === 'Summe' && tab('Finanzen')[19][3].getFullYear() === 2028 && tab('Finanzen')[3][1] === 15, 'Finanzen: Jahr genau einmal weiter, Buchungen leer, Tarife bleiben');
ok(tab('Obmann-Gesamtübersicht')[0].join() === '2027/28,Budget · Saison 2027/28 (01.09.2027–31.08.2028)' && /2026 18:24/.test(tab('Obmann-Gesamtübersicht')[1][2]) && tab('Obmann-Gesamtübersicht')[3][1] === 'Jänner 2028', 'Übersicht');
ok(tab('Eingang').length === 2 && tab('Termine').length === 3 && tab('App-Zusagen').length === 3 && tab('App-Sitzungen').length === 5, 'Eingang, Termine, Zusagen und Anmeldungen bleiben');
ok(tab('JK-Daten').length === 367 && de(tab('JK-Daten')[366][0]) === '31.08.2028' && tab('Ferien').length === 10 && tab('Ferien')[2][3] === 'API', 'Jahreskalender neu, Ferien nur ergänzt');
const pia = dateien['DAT-P'], t2 = (x) => pia.getSheetByName(x).z, z27 = (d) => 14 + Math.round((d - new D(2027, 8, 1)) / 864e5);
ok(t2('Personal Calender')[0][0] === 2027 && t2('Personal Calender')[2][3] === 'Ferien: Sommerferien' && t2('Stammdaten')[3][1] === 'AT00' && t2('Übermittlungen').length === 2 && !pia.getSheetByName('PRAE').bilder[0].weg && t2('Trainings-Import')[0][0][0] === '=', 'Trainerdatei umgestellt, Stammdaten, Unterschrift und Übermittlungen bleiben');
ok(t2('U18')[1][0] === 'Saison · Jänner–Juni 2028' && t2('U18')[5][0] === 'Herbst · September–Dezember 2027' && M.getSheetByName('U18').z[1][0] === 'Saison · Jänner–Juni 2028' && !Object.keys(blattM('U18').notiz).length, 'Beschriftung der Gruppenblätter, auch nach Abbruch nur ein Jahr weiter');
ok(Math.abs(t2('U18')[z27(new D(2027, 8, 17))][1] - 0.75) < 1e-9 && t2('U18')[z27(new D(2027, 8, 18))][1] === '' && t2('Minivolleys')[z27(new D(2027, 8, 14))][1] > 0.71 && t2('U18')[z27(new D(2028, 6, 7))][1] === '', 'Zeiten laut Plan, Juli leer');
const N = dateien[nina], n2 = (x) => N.getSheetByName(x).z; ok(n2('Stammdaten').slice(1).map((z) => z[1]).join() === `Neu Nina,,,USC,nina@example.org,${OBM}` && N.getSheetByName('Übermittlungen').getLastRow() === 1 && N.getSheetByName('Rechnungen').getLastRow() === 1 && N.getSheetByName('PRAE').bilder[0].weg && !N.getSheetByName('Sicherung Kalenderjahr 2027') && n2('Personal Calender')[0][0] === 2027 && drive[nina].name === 'USC Eugendorf 2027/28 · Trainingszeiten · Neu Nina', 'neue Trainerdatei ohne fremde Daten');
ok(dateien['DAT-L'].getSheetByName('Personal Calender').z[0][0] === 2026 && dateien['DAT-L'].getSheetByName('Trainings-Import').z[0][0] !== '=' && !/^=/.test(dateien['DAT-L'].getSheetByName('Trainings-Import').z[0][0]) && dateien['DAT-L'].getSheetByName('Trainings-Import').z[100][2] === 10, 'Abgesetzte: Datei bleibt in der alten Saison, Sätze eingefroren');
p0 = pushes.length; JETZT = new D(2027, 8, 1, 0, 20).getTime(); ctx.appSaisonErinnern_(); ok(pushes.length === p0, 'nachts keine Nachricht'); JETZT = new D(2027, 8, 1, 9, 5).getTime(); ctx.appSaisonErinnern_(); ctx.appSaisonErinnern_(); ok(pushes.length === p0 + 1 && /27\/28 ist bereit/.test(pushes[p0].titel), 'Ergebnis um 9 Uhr, einmal');
ctx.appSaisonAusloeser_(); ok(!ausloeser.length, 'Auslöser aufgeräumt');
r = call({ aktion: 'saisonplan', token: o, jahr: 2028 }); ok(r.saison.kurz === '28/29' && !r.gespeichert && r.bloecke.some((x) => x.art === 'Blocker') && r.bloecke.some((x) => x.training === 'U18' && x.tag === 'Freitag') && r.wechsel.kurz === '27/28' && r.wechsel.am && r.wechsel.hinweise.length, 'ab September wird 28/29 geplant, Belegungen anderer Vereine kommen mit');

// August-PRAE im September: neuer Satz 20 € in der laufenden Datei darf den August nicht ändern
JETZT = new D(2027, 8, 2, 10).getTime(); cache.clear(); M.getSheetByName('Trainings-Import').z[100] = ['Muster Max', 'Assistent', 20];
const P = (a) => JSON.parse(JSON.stringify(ctx.appVerarbeiten_({ ansicht: 'trainer', token: m, ...a })));
q = P({ aktion: 'prae' }); ok(q.ok && q.saison === '2027/28' && q.vorsaison && q.vorsaison.saison === '2026/27' && q.vorsaison.monate.map((x) => x.nr + '/' + x.jahr + ':' + x.lohn + x.status).join() === '8/2027:60', 'August steht in der App: ' + JSON.stringify((q.vorsaison || {}).monate));
q = P({ aktion: 'praeVorschau', jahr: 2027, monat: 8 }); ok(q.ok && q.summe === 60 && q.einsatztage === 3 && q.uebermittelbar, 'Vorschau: 3 Tage, 60 € zum alten Satz');
q = P({ aktion: 'sondertagEntfernen', art: 'ausfall', datum: '2027-08-10' }); const sm = dateien[st().dateien['DAT-M'].s]; ctx.appSondertag_; q = P({ aktion: 'sondertag', art: 'ausfall', datum: '2027-08-17', text: 'krank' });
ok(q.ok && sm.getSheetByName('Personal Calender').z[tz(2, [2027, 7, 17])][3] === 'krank' && !JSON.stringify(blattM('Personal Calender').z).includes('krank'), 'Korrektur für August landet in der Sicherung');
cache.clear(); q = P({ aktion: 'eingaben' }); ok(q.ok && q.sondertage.some((x) => x.datum === '2027-08-17' && x.text === 'krank'), 'und ist unter Eingaben zu sehen');
q = P({ aktion: 'praeUebermitteln', jahr: 2027, monat: 8 }); ok(q.ok && blattM('Übermittlungen').z[2].slice(0, 5).filter((x, i) => i !== 3).join() === '2027,8,übermittelt,40' && tab('Eingang')[2].slice(0, 4).join() === 'Muster Max,2027,8,übermittelt' && tab('Eingang')[2][5] === 40, 'August übermittelt: 40 €, im Eingang der laufenden Datei ' + (q.text || ''));
ok(P({ aktion: 'praeUebermitteln', jahr: 2027, monat: 8 }).fehler === 'STATUS' && P({ aktion: 'sondertag', art: 'ausfall', datum: '2027-08-17', text: 'x' }).fehler === 'GESPERRT' && P({ aktion: 'praeVorschau', jahr: 2026, monat: 8 }).fehler === 'EINGABE', 'danach gesperrt, noch ältere Monate gibt es nicht');
q = P({ aktion: 'praeVorschau', jahr: 2027, monat: 9 }); ok(q.ok && q.summe !== 40, 'September kommt aus der laufenden Datei');
q = call({ aktion: 'praeEntscheiden', token: o, name: 'Muster Max', jahr: 2027, monat: 8, neu: 'freigegeben' }); ok(q.ok && tab('Eingang')[2][3] === 'freigegeben', 'Obmann gibt den August frei: ' + q.text);
cache.clear(); q = call({ aktion: 'obmann', token: o }); ok(q.monate.some((x) => x.key === '2027-8' && x.vor), 'Obmann-Raster zeigt August');
const kb = { rollen: ['kassier'], name: 'Kassa Karl', email: 'karl@example.org' }; q = ctx.appKassa_(kb, { neu: true }); ok(q.monate.length === 13 && q.monate[12].vor && q.trainer.find((x) => x.name === 'Muster Max').zellen['2027-8'].status === 'freigegeben', 'Kassier sieht den August offen');
q = ctx.appKassaUeberweisen_(kb, { liste: [{ name: 'Muster Max', jahr: 2027, monat: 8 }] }); ok(q.ok && !q.fehler.length && tab('Eingang')[2][3] === 'überwiesen' && blattM('Übermittlungen').z[2][9], 'Kassier hakt den August ab');
const l = sitzung('lea@example.org'); q = JSON.parse(JSON.stringify(ctx.appVerarbeiten_({ ansicht: 'trainer', token: l, aktion: 'praeUebermitteln', jahr: 2027, monat: 8 }))); ok(q.ok && dateien['DAT-L'].getSheetByName('Übermittlungen').z[2][4] === 60, 'Abgesetzte übermittelt den August noch');

// 1. Oktober: Archiv; Lea wartet, bis ihre PRAE erledigt ist
JETZT = new D(2027, 8, 30, 7).getTime(); ctx.appSaisonArchiv_(); ok(ordnerAlle[st().ordner].name === 'Sicherung Saison 2026-27', '30.9.: noch kein Archiv');
JETZT = new D(2027, 9, 1, 7).getTime(); q = ctx.appSaisonArchiv_(); ok(ordnerAlle[st().ordner].name === 'Archiv Saison 2026-27' && q.nachgetragen === 1 && S('Eingang').z[2].slice(0, 4).join() === 'Muster Max,2027,8,überwiesen' && q.abgesetzt === 0 && tab('Trainer')[3][0] === 'Aktiv', '1.10.: Archiv, August nachgetragen, offene PRAE hält die Trainerrolle');
const lp = ctx.appPraeZeilen_(X).find((x) => x.name === 'Lang Lea'); X.getSheetByName('App-PRAE').z[lp.zeile - 1][4] = 'überwiesen'; const le = tab('Eingang').find((z) => z[0] === 'Lang Lea'); if (le) le[3] = 'überwiesen';
q = ctx.appSaisonArchiv_(); ok(q.abgesetzt === 1 && tab('Trainer')[3][0] === 'Inaktiv' && tab('App-Benutzer')[6][3] === 'Spieler' && tab('App-Benutzer')[6][0] === true && drive['DAT-L'].ordner.name === 'Archiv Saison 2026-27', 'danach abgesetzt, weiter aktives Mitglied, Datei im Archiv');
JETZT = new D(2027, 10, 2, 7).getTime(); ctx.appSaisonArchiv_(); ok(st().archiviert && ctx.appSaisonArchiv_().nachgetragen === 0, 'ab November abgeschlossen');
console.log(n + ' Prüfungen ok');
