// USCE Vereinsapp – eigene Zu-/Absage direkt auf der Terminkarte und im geöffneten Termin (0.9.85, Basti 24.12.)
// Ein Tipp auf „Dabei“ sagt zu. „Nicht dabei“ klappt die Gründe auf, der Tipp auf den Grund sendet sofort (nur „Sonstiges“ fragt nach Text).
// Dieselbe Leiste steht auf Start, in der Terminliste, im Termin und bei Schnupperern. Sie wird angezeigt, sobald der Server t.kannZusagen schickt.
'use strict';

const ZL = {
  termine: new Map(),    // Termin-ID → zuletzt gezeichneter Termin
  offen: new Map(),      // Termin-ID → aufgeklappt: 'aendern' | 'gruende' | 'text'
  texte: new Map(),      // Termin-ID → angefangener Text bei „Sonstiges“
  meldung: new Map(),    // Termin-ID → { text, fehler }
  grundNoetig: new Set(), // Termin-IDs, bei denen der Server einen Grund verlangt hat (z. B. weil die Uhr am Gerät falsch geht)
  unterwegs: new Map()   // Termin-ID → Antwort, die gerade gespeichert wird (gilt auch, wenn inzwischen ein älterer Stand geladen wird)
};
const ZL_GRUENDE = { krank: '🤒 Krank', verletzt: '🩹 Verletzt', schule: '📚 Schule', urlaub: '🏖️ Urlaub', sonstiges: '✏️ Sonstiges' };

/** Braucht eine Absage hier einen Grund? Bei jedem Tipp neu fragen: Die letzten 12 Stunden können anbrechen, während die Seite offen ist. */
function absageBrauchtGrund(t) { return (!!t.pflicht || spaeteAbsage(t) || ZL.grundNoetig.has(t.id)) && !(benutzer && istGast(benutzer)); }

/** Darf ich hier (noch) antworten? Der gespeicherte Stand am Gerät kann älter sein als der Beginn. */
function zusageMoeglich(t) {
  if (!t.kannZusagen || terminAus(t)) return false;
  const jetzt = new Date(), heute = isoVon(jetzt);
  return t.datum > heute || (t.datum === heute && (!t.beginn || minuten(t.beginn) > jetzt.getHours() * 60 + jetzt.getMinutes()));
}

/** Leiste mit der eigenen Antwort. gross = im geöffneten Termin, dort auch mit Frist und Ampel. */
function zusageLeiste(t, gross) {
  const lauf = ZL.unterwegs.get(t.id);
  if (lauf) Object.assign(t, lauf);
  ZL.termine.set(t.id, t);
  const offen = ZL.offen.get(t.id), m = ZL.meldung.get(t.id), da = t.meineAntwort;
  const knopf = (wert, text, klasse, mehr) => `<button type="button" class="knopf knopf-klein ${klasse}" data-zw="${wert}"${mehr || ''}>${text}</button>`;
  const spaet = spaeteAbsage(t) ? '<p class="hinweis klein spaet-hinweis">Weniger als 12 Stunden bis zum Training: Absagen geht nur mehr mit Begründung.</p>' : '';
  let innen;
  if (offen === 'gruende' || offen === 'text') {
    innen = `<p class="zl-frage">Warum kommst du nicht?</p>
      <div class="zl-gruende">${Object.keys(ZL_GRUENDE).map((g) => knopf('g-' + g, ZL_GRUENDE[g], 'knopf-leise', g === 'sonstiges' ? ` aria-expanded="${offen === 'text'}"` : '')).join('')}
        ${absageBrauchtGrund(t) ? '' : knopf('g-', 'Ohne Angabe', 'knopf-leise')}</div>
      ${spaet}
      ${offen === 'text' ? `<form class="zl-text"><input name="zltext" maxlength="120" aria-label="Begründung" placeholder="Kurz schreiben, warum" value="${esc(ZL.texte.get(t.id) || '')}">
        <button type="submit" class="knopf knopf-klein" data-zw="senden">Absage senden</button></form>` : ''}
      <button type="button" class="zl-klein" data-zw="zurueck">‹ Zurück</button>`;
  } else if (da && offen !== 'aendern') {
    const grund = da === 'ab' && t.meinGrund ? ' · ' + (ABSAGE_GRUENDE[t.meinGrund] || t.meinGrund) : '';
    innen = `<div class="zl-zeile"><span class="zl-stand zl-${da}">${da === 'zu' ? (t.meineAuto ? '✓ Automatisch dabei' : '✓ Du bist dabei') : '✗ Nicht dabei' + esc(grund)}</span>
      ${t.meineAuto ? knopf('ab', 'Nicht dabei', 'knopf-leise') : knopf('aendern', 'Ändern', 'knopf-leise')}</div>${gross && da === 'zu' ? spaet : ''}`;
  } else {
    const gesperrt = da !== 'zu' && (t.spaetGesperrt || t.voll);
    const stand = (w) => (da ? ` aria-pressed="${da === w}"` : '');
    innen = `<div class="zl-zeile">${knopf('zu', t.voll && gesperrt ? 'Voll' : 'Dabei', da === 'zu' ? 'gewaehlt' : '', stand('zu') + (gesperrt ? ' disabled' : ''))}
        ${knopf('ab', 'Nicht dabei', 'knopf-leise' + (da === 'ab' ? ' gewaehlt' : ''), stand('ab'))}</div>
      ${da ? '<div class="zl-neben"><button type="button" class="zl-klein" data-zw="weg">Antwort zurücknehmen</button><button type="button" class="zl-klein" data-zw="zurueck">Abbrechen</button></div>' : ''}
      ${gesperrt && !gross ? `<p class="hinweis klein">${t.spaetGesperrt ? 'Die Anmeldefrist ist vorbei und deine Spätmeldungen sind aufgebraucht.' : 'Das Training ist voll.'}</p>` : ''}`;
  }
  return `<div class="zl${gross ? ' zl-gross' : ''}" data-zl="${esc(t.id)}" role="group" aria-label="Meine Antwort"${lauf ? ' data-zl-laeuft' : ''}>
      ${innen}${gross ? regelZeile(t) : ''}
      <p class="meldung${m && m.fehler ? ' fehler' : ''}" role="status" aria-live="polite">${m ? esc(m.text) : ''}</p></div>`;
}

/** Alle sichtbaren Leisten dieses Termins neu zeichnen, ohne die Seite anzufassen. */
function zusageNeu(id, fokus) {
  const t = ZL.termine.get(id);
  if (!t) return false;
  const alle = Array.from(document.querySelectorAll('[data-zl]')).filter((x) => x.dataset.zl === id);
  alle.forEach((alt) => {
    const huelle = document.createElement('div'), hatte = alt.contains(document.activeElement);
    huelle.innerHTML = zusageLeiste(t, alt.classList.contains('zl-gross'));
    const neu = huelle.firstElementChild;
    alt.replaceWith(neu);
    const ziel = hatte && neu.querySelector(fokus || 'button:not(:disabled)');
    if (ziel) ziel.focus({ preventScroll: !fokus });
  });
  return alle.length > 0;
}

/** Antwort sofort zeigen, dahinter speichern. Mehrere Tipps laufen nacheinander; klappt es nicht, kommt der alte Stand zurück. */
function zusageSenden(id, antwort, grund, kommentar) {
  const t = ZL.termine.get(id), b = benutzer, fuer = kindAktiv(b), felder = ({ meineAntwort, meineAuto, meinGrund }) => ({ meineAntwort, meineAuto, meinGrund });
  const vorher = felder(t), auto = !antwort && t.standard === 'zu';
  const neu = { meineAntwort: auto ? 'zu' : antwort, meineAuto: auto, meinGrund: grund || '' };
  ZL.offen.delete(id); ZL.meldung.delete(id); ZL.unterwegs.set(id, neu);
  termineUnterwegs++;
  zusageNeu(id);
  terminKette = terminKette.then(async () => {
    const r = await api('zusage', { token: lesen(SPEICHER.token), id, antwort, grund: grund || '', kommentar: kommentar || '', fuer }, 60000);
    termineUnterwegs--;
    const letzte = ZL.unterwegs.get(id) === neu;   // inzwischen nicht nochmals geändert
    if (letzte) ZL.unterwegs.delete(id);
    if (benutzer !== b) return;
    if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
    cacheVerwerfen('termine', 'termine-alle', 'termine-spieler');
    if (letzte && kindAktiv(b) === fuer) {
      const jetzt = ZL.termine.get(id) || t;
      Object.assign(jetzt, r.ok ? { meineAntwort: r.antwort == null ? neu.meineAntwort : r.antwort, meineAuto: !!r.auto, meinGrund: neu.meinGrund } : vorher);
      if (r.ok) ZL.grundNoetig.delete(id);
      else if (r.fehler === 'GRUND') { ZL.grundNoetig.add(id); ZL.offen.set(id, 'gruende'); }
      if (!r.ok || r.spaet) ZL.meldung.set(id, { text: r.text || 'Das hat nicht geklappt.', fehler: !r.ok });   // der neue Stand steht schon da
      if (!zusageNeu(id) && !r.ok) kurzMeldung(r.text || 'Das hat nicht geklappt.', true);
    } else if (!r.ok) kurzMeldung(r.text || 'Das hat nicht geklappt.', true);
    if (!termineUnterwegs) zusageNachladen();
  });
}

/** Nach dem Speichern: Zahlen, Köpfe und News der offenen Seite frisch holen. */
function zusageNachladen() {
  const seite = $('seite').dataset.seite;
  if (seite === 'termine') termineStill();
  else if (seite === 'start') { startTermineLaden(benutzer); newsLaden(benutzer); }
  else if (seite === 'gast') gastSeite();
}

function zusageTipp(id, wert, leiste) {
  const t = ZL.termine.get(id);
  if (!t) return;
  const auf = (was, fokus) => { if (was) ZL.offen.set(id, was); else ZL.offen.delete(id); ZL.meldung.delete(id); zusageNeu(id, fokus); };
  if (wert === 'zu') { if (t.meineAntwort === 'zu' && !t.meineAuto) auf(''); else zusageSenden(id, 'zu'); return; }
  if (wert === 'weg') {   // eine Zusage so kurz vorher zurücknehmen ist eine Absage, außer sie gilt danach automatisch weiter
    if (t.meineAntwort === 'zu' && t.standard !== 'zu' && spaeteAbsage(t)) auf('gruende'); else zusageSenden(id, '');
    return;
  }
  if (wert === 'aendern') { auf('aendern'); return; }
  if (wert === 'zurueck') { auf(''); return; }
  if (wert === 'ab') { if (benutzer && istGast(benutzer)) zusageSenden(id, 'ab'); else auf('gruende'); return; }
  if (wert === 'g-sonstiges') { auf('text', 'input'); return; }
  if (wert === 'senden') {
    const text = leiste.querySelector('input').value.trim();
    if (!text && absageBrauchtGrund(t)) { ZL.meldung.set(id, { text: 'Bitte kurz schreiben, warum du nicht kommst.', fehler: true }); zusageNeu(id, 'input'); return; }
    ZL.texte.delete(id); zusageSenden(id, 'ab', 'sonstiges', text); return;
  }
  if (wert === 'g-' && absageBrauchtGrund(t)) { ZL.meldung.set(id, { text: 'Bitte einen Grund wählen.', fehler: true }); zusageNeu(id); return; }
  if (wert.startsWith('g-')) zusageSenden(id, 'ab', wert.slice(2));
}

document.addEventListener('click', (e) => {
  const k = e.target.closest && e.target.closest('[data-zl] [data-zw]');
  if (!k || k.type === 'submit') return;
  const l = k.closest('[data-zl]');
  zusageTipp(l.dataset.zl, k.dataset.zw, l);
});
document.addEventListener('submit', (e) => {
  if (!e.target.matches('.zl-text')) return;
  e.preventDefault();
  const l = e.target.closest('[data-zl]');
  zusageTipp(l.dataset.zl, 'senden', l);
});
document.addEventListener('input', (e) => { if (e.target.name === 'zltext') ZL.texte.set(e.target.closest('[data-zl]').dataset.zl, e.target.value); });
window.addEventListener('hashchange', () => { ZL.offen.clear(); ZL.texte.clear(); ZL.meldung.clear(); });

// ── Startseite für Mitglieder: das nächste Training ganz oben ──

/** Nächster Termin, der noch nicht begonnen hat; fällt er aus, gleich dazu der nächste, der stattfindet. */
function naechsterTermin(liste) {
  const jetzt = new Date(), heute = isoVon(jetzt), min = jetzt.getHours() * 60 + jetzt.getMinutes();
  const kommt = liste.filter((t) => !terminWartet(t)).filter((t) => t.datum > heute || (t.datum === heute && (!t.beginn || minuten(t.beginn) > min)));
  const i = kommt.findIndex((t) => !terminAus(t));
  return kommt.slice(0, i > 0 ? i + 1 : 1).filter((t, n, l) => !n || n === l.length - 1);
}

function startErstesZeichnen(erste) {
  const ziel = $('startErstesInhalt');
  if (!ziel) return;
  if (!erste.length) { ziel.innerHTML = '<p class="hinweis">Keine Termine in den nächsten Wochen.</p>'; return; }
  ziel.innerHTML = erste.map((t, n) => `<h3 class="erstes-titel">${n ? 'Danach' : !t.typ || t.typ === 'training' ? 'Dein nächstes Training' : 'Dein nächster Termin'}<span>${esc(datumText(t.datum))}</span></h3>${terminKarteMitAntwort(t)}`).join('');
}

/** Offene Antworten, die oben schon mit Knöpfen stehen, nicht nochmals in den News zeigen. */
function newsDoppelteAus() {
  const news = $('startNews');
  if (!news) return;
  const da = new Set(Array.from(document.querySelectorAll('#startErstes [data-zl], #startNaechste [data-zl]')).map((x) => x.dataset.zl));
  const alle = Array.from(news.querySelectorAll('.news-liste > li'));
  alle.forEach((li) => { li.hidden = !!li.dataset.antwort && da.has(li.dataset.antwort); });
  const karte = news.querySelector('.karte-news');
  if (karte) karte.hidden = alle.length > 0 && alle.every((li) => li.hidden) && !news.querySelector('#newsBearbeiten');
}
