// Aufruf: node tests/backend-einladung.test.js backend/App.gs backend/Verein.gs backend/Kassa.gs backend/Push.gs
// 0.9.130: persönliche Einladung mit Code, Rückfrage bei vergebener Adresse, Bestätigung per Mail, Sperre. Testumgebung aus backend-l.
const pfad = require('path');
const kopf = require('fs').readFileSync(pfad.join(__dirname, 'backend-l.test.js'), 'utf8').split('// Spieltage lesen')[0];
eval(kopf + `
const post = a => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(a) } }).t);
const adminTok = sitzung('basti@example.org'), NB = () => obmann['App-Benutzer'].z.filter(z => z && /@/.test(z[2] || ''));
const neu = (kader) => { const x = post({ aktion: 'einladungErstellen', token: adminTok, kader: kader || [] }); if (!x.ok) throw new Error(JSON.stringify(x)); return x.link.split('#einladung=')[1]; };
const los = (code, mehr) => post(Object.assign({ aktion: 'einladungEinloesen', code, vorname: 'Kim', nachname: 'Test', email: 'kim.neu@example.org' }, mehr));
const letzte = () => mails[mails.length - 1], mailCode = () => /: (\\\\d{6})$/.exec(letzte().subject)[1], link = () => /#familie=([a-f0-9]+)/.exec(letzte().body)[1];
const einfs = () => Object.keys(props).filter(k => /^EINF_/.test(k));
const fremd = { email: 'sepp@example.org' };

// ── Code bei jeder Einladung ──
let c = neu(['Kleinfeld']), vorher = NB().length, m0 = mails.length;
r = los(c);
pruef(r.fehler === 'CODE_NOETIG' && !r.token && mails.length === m0 + 1 && letzte().to === 'kim.neu@example.org' && NB().length === vorher, 'neue Adresse: erst Code, noch kein Zugang');
pruef(los(c, { mailCode: mailCode() === '111111' ? '222222' : '111111' }).fehler === 'CODE' && NB().length === vorher, 'falscher Code');
const c1 = mailCode();
pruef(los(c, { email: 'andere@example.org', mailCode: c1 }).fehler === 'CODE', 'Code gilt nur für seine Adresse');
pruef(los(neu(), { mailCode: c1 }).fehler === 'CODE', 'Code gilt nur für seine Einladung');
r = los(c, { mailCode: c1 });
pruef(r.ok && r.token && r.benutzer.email === 'kim.neu@example.org' && NB().length === vorher + 1, 'richtiger Code: Zugang');
pruef(los(c, { mailCode: c1 }).fehler === 'EINLADUNG', 'nur einmal');
pruef(los(neu(), { email: 'g0001@gast.usce.invalid' }).fehler === 'EINGABE', 'interne Adressen nicht');

// ── Vergebene Adresse ──
c = neu(['Kleinfeld']); vorher = NB().length; m0 = mails.length;
r = los(c, fremd);
pruef(r.fehler === 'VERGEBEN' && /bereits vergeben/.test(r.text) && mails.length === m0, 'Zugang vorhanden: Hinweis, keine Mail');
pruef(los(c, { ...fremd, mailCode: '123456' }).fehler === 'VERGEBEN', 'auch mit Code keine Abkürzung');
pruef(los(c, { ...fremd, familie: 'eigene' }).fehler === 'VORHANDEN', 'eigene Adresse mit Zugang: normale Anmeldung');
pruef(los(c, { ...fremd, familie: 'nein' }).fehler === 'GESPERRT' && ['eigene', 'kind', ''].every(f => los(c, { ...fremd, familie: f }).fehler === 'GESPERRT'), 'Nein: gesperrt');
const sp = JSON.parse(props[einfs().find(k => /sperre/.test(props[k]))]), bis = Object.values(sp.sperre)[0];
pruef(Math.abs(bis - Date.now() - 864e5) < 60000, 'Sperre dauert 24 Stunden');
pruef(post({ aktion: 'codeAnfordern', email: 'sepp@example.org' }).ok && letzte().to === 'sepp@example.org', 'normale Anmeldung der Person geht weiter');
pruef(los(c, { email: 'kim.zwei@example.org' }).fehler === 'CODE_NOETIG', 'mit anderer Adresse geht es sofort');
{ const k = einfs().find(x => /sperre/.test(props[x])), x = JSON.parse(props[k]); Object.keys(x.sperre).forEach(h => { x.sperre[h] = Date.now() - 1; }); props[k] = JSON.stringify(x); }
pruef(los(c, fremd).fehler === 'VERGEBEN', 'nach 24 Stunden wieder frei');

// ── Familie: Bestätigung per Mail ──
m0 = mails.length;
r = los(c, { ...fremd, familie: 'kind' });
pruef(r.ok && !r.token && r.familie.st === 'wartet' && mails.length === m0 + 1 && letzte().to === 'sepp@example.org' && /Kim Test/.test(letzte().body) && /dein Kind/.test(letzte().body), 'Mail an die Person mit der Adresse');
const l1 = link();
pruef(!Object.values(props).some(x => String(x).includes(l1)), 'Link nur als Hash gespeichert');
pruef(!JSON.stringify(r).includes(l1) && !JSON.stringify(post({ aktion: 'einladungPruefen', code: c })).includes(l1), 'Link geht nie an die eingeladene Person');
pruef(post({ aktion: 'einladungPruefen', code: c }).familie.st === 'wartet' && los(c, { fertig: true }).fehler === 'WARTET' && NB().length === vorher, 'ohne Bestätigung kein Zugang');
pruef(post({ aktion: 'familiePruefen', link: l1 }).name === 'Kim Test' && post({ aktion: 'familiePruefen', link: l1.slice(0, -1) + (l1.endsWith('0') ? '1' : '0') }).fehler === 'LINK' && post({ aktion: 'familiePruefen', link: '' }).fehler === 'LINK', 'nur der echte Link');
pruef(post({ aktion: 'familieAntwort', link: l1, ja: true }).ok && post({ aktion: 'familieAntwort', link: l1, ja: false }).fehler === 'LINK', 'bestätigt, nur einmal');
const seppVorher = JSON.stringify(NB().find(z => z[2] === 'sepp@example.org'));
r = los(c, { fertig: true, vorname: 'Anders', email: 'sepp@example.org' });
pruef(r.ok && r.token && /@gast\\\\.usce\\\\.invalid$/.test(r.benutzer.email) && /Kim/.test(r.benutzer.name) && !/Anders/.test(r.benutzer.name), 'eigener Gast-Zugang mit dem bestätigten Namen');
pruef(JSON.stringify(NB().find(z => z[2] === 'sepp@example.org')) === seppVorher, 'Zugang der Person unverändert');
pruef(post({ aktion: 'gast', token: r.token }).ok, 'Gast-Seite lädt');
pruef(los(c, { fertig: true }).fehler === 'WARTET', 'nur einmal');

// Ablehnen
c = neu(); los(c, { ...fremd, familie: 'eltern' });
pruef(/ein Elternteil von dir/.test(letzte().body) && post({ aktion: 'familieAntwort', link: link() }).ok, 'ablehnen');
pruef(post({ aktion: 'einladungPruefen', code: c }).familie.st === 'nein' && los(c, { fertig: true }).fehler === 'WARTET' && los(c, { ...fremd, familie: 'kind' }).fehler === 'GESPERRT', 'abgelehnt: gesperrt, kein Zugang');

// Neue Anfrage macht den alten Link ungültig, höchstens drei je Einladung
c = neu(); los(c, { ...fremd, familie: 'kind' }); const alt = link(); los(c, { ...fremd, familie: 'kind' });
pruef(post({ aktion: 'familieAntwort', link: alt, ja: true }).fehler === 'LINK', 'alter Link ungültig');
los(c, { ...fremd, familie: 'kind' });
pruef(los(c, { ...fremd, familie: 'kind' }).fehler === 'ZU_OFT', 'höchstens drei Anfragen');

// ── Mitglied ohne Zugang ──
const mitgl = ctx.appMitgliederAlle_(ctx.appDatei_()).liste.find(x => x.status === 'Aktiv' && x.email && x.id && !NB().some(z => z[2] === x.email.toLowerCase()));
pruef(!!mitgl, 'Testmitglied ohne Zugang');
if (mitgl) {
  const me = mitgl.email.toLowerCase();
  c = neu();
  pruef(los(c, { email: me }).fehler === 'VERGEBEN', 'Mitglied ohne Zugang: nicht mehr einfach verknüpft');
  pruef(los(c, { email: me, familie: 'eigene' }).fehler === 'CODE_NOETIG' && letzte().to === me, 'eigene Adresse: Code');
  const mc = mailCode();
  // Kind mit genau diesem Namen unter der Adresse: Zugang des Mitglieds
  const c2 = neu(), d = { email: me, vorname: mitgl.vorname, nachname: mitgl.nachname };
  los(c2, { ...d, familie: 'kind' }); post({ aktion: 'familieAntwort', link: link(), ja: true });
  r = los(c2, { fertig: true });
  pruef(r.ok && r.benutzer.mitgliedsId === mitgl.id && r.benutzer.email === mitgl.id.toLowerCase() + '@kind.usce.invalid', 'bestätigt: eigener Zugang des Mitglieds');
  r = los(c, { email: me, familie: 'eigene', mailCode: mc });
  pruef(r.ok && r.benutzer.mitgliedsId === mitgl.id && r.benutzer.email === me, 'mit Code: verknüpft');
}
// Aufräumen
Object.keys(props).filter(k => /^EINF_/.test(k)).forEach(k => { const x = JSON.parse(props[k]); x.bis = 1; props[k] = JSON.stringify(x); }); neu();
pruef(!einfs().length, 'abgelaufene Einträge gelöscht');
console.log('backend-einladung: ' + ok + ' Prüfungen ok');
`.replace(/\\\\/g, '\\'));
