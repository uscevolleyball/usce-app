// USCE Vereinsapp – Camp anlegen und ausschreiben (0.9.88, Basti 25.12.)
// Obmann → Beiträge & Camp → Camp: wann, wo, wie viele, welche Kader, welche Trainer:innen, Nachricht. Die Kader ergeben den Verteiler.
// Speichern ist still. Erst „Camp ausschreiben“ öffnet die Anmeldung und verschickt die Nachricht (E-Mail und Push), jede Person nur einmal.
// Was am Server passiert, steht in backend/Verein.gs, Abschnitt 12.
'use strict';

let campPlan = null;       // letzte Antwort „campPlan“
let campUngespeichert = null;   // Eingaben, die noch nicht gespeichert sind – bleiben beim Blättern durch die App erhalten

function campAnlegenLaden(meldungText) {
  api('campPlan', { token: lesen(SPEICHER.token) }, 60000).then((r) => {
    if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
    if (!$('campAnlegen')) return;
    if (!r.ok || !r.camp) { $('campAnlegen').innerHTML = `<section class="karte"><h2>Camp anlegen</h2><p class="meldung fehler">${esc(r.text || 'Das hat nicht geklappt.')}</p></section>`; return; }
    campPlan = r; campAnlegenZeigen(meldungText);
  });
}

/** Aufklappbare Karte wie die Kader im Reiter Trikot. */
let campOffen = false;
function campKarte(titel, info, inhalt) {
  return `<section class="karte tr-team karte-gold"><button type="button" class="tr-team-knopf" data-tr-klapp="camp" aria-expanded="${campOffen}">${ikon('plus', 24)}<span>${esc(titel)}<small>${esc(info)}</small></span><span class="tr-pfeil">${ikon('pfeil', 20)}</span></button>
    <div class="tr-unterkarte"${campOffen ? '' : ' hidden'}>${inhalt}</div></section>`;
}

function campStatus(r) {
  const c = r.camp;
  if (c.freigegeben) return `Ausgeschrieben · ${r.angemeldet} von ${c.plaetze} angemeldet`;
  if (c.am) return `Anmeldung geschlossen · ${r.angemeldet} angemeldet`;
  return c.von || c.ort ? 'Entwurf, noch nicht ausgeschrieben' : 'Wann, wo, wer darf mit';
}

function campWerte(fo) {
  const an = (n) => [...fo.querySelectorAll(`input[name=${n}]:checked`)].map((x) => x.value), w = (n) => fo.elements[n].value.trim();
  return { von: w('von'), tagBis: w('tagBis'), ort: w('ort'), plaetze: w('plaetze'), bis: w('bis'), text: w('text'), kader: an('kader'), trainer: an('trainer') };
}

/** Wen die Nachricht erreicht. neu = nur Personen, die noch keine bekommen haben; eine Adresse zählt nur einmal. */
function campEmpfaenger(r, w) {
  const menge = (feld, kader) => new Set(r.kaderListe.filter((k) => kader.includes(k.name)).flatMap((k) => k[feld]));
  const mail = menge('mail', w.kader), schon = menge('mail', r.camp.anKader);
  return { mail: mail.size, ohne: menge('ohne', w.kader).size, neu: [...mail].filter((x) => !schon.has(x)).length,
    trainer: w.trainer.filter((n) => !r.camp.anTrainer.includes(n)).length };
}
function campAnzahl(n, eins, viele) { return `${n} ${n === 1 ? eins : viele}`; }

function campAnlegenZeigen(meldungText) {
  const ziel = $('campAnlegen'), r = campPlan;
  if (!ziel || !r) return;
  const c = r.camp, leer = !c.von && !c.ort && !c.kader.length;
  const w = campUngespeichert || Object.assign({}, c, { plaetze: c.plaetze || '', kader: leer ? r.kaderListe.filter((k) => k.vorschlag).map((k) => k.name) : c.kader });
  const haken = (name, wert, text, an) => `<label class="auswahl"><input type="checkbox" name="${name}" value="${esc(wert)}"${an ? ' checked' : ''}> <span>${text}</span></label>`;
  const inhalt = r.kannSchreiben ? `<form class="formular camp-form" id="formCampAnlegen" novalidate>
      <div class="feld-reihe"><label>Erster Tag <input type="date" name="von" value="${esc(w.von)}"></label><label>Letzter Tag <input type="date" name="tagBis" value="${esc(w.tagBis)}"></label></div>
      <label>Wo <input name="ort" maxlength="120" autocomplete="off" placeholder="Ort, Unterkunft oder Halle" value="${esc(w.ort)}"></label>
      <div class="feld-reihe"><label>Plätze <input type="number" name="plaetze" min="1" max="500" inputmode="numeric" value="${esc(w.plaetze)}"></label><label>Anmeldeschluss <input type="date" name="bis" value="${esc(w.bis)}"></label></div>
      <fieldset class="te-kader"><legend>Welche Kader können mit?</legend><div class="auswahl-gitter">${r.kaderListe.map((k) => haken('kader', k.name, `${esc(k.name)} <small>${k.mail.length + k.ohne.length}</small>`, w.kader.includes(k.name))).join('')}</div></fieldset>
      <p class="camp-verteiler" aria-live="polite"></p>
      <fieldset class="te-kader"><legend>Welche Trainer:innen sind dabei?</legend><div class="auswahl-gitter">${r.trainerListe.map((n) => haken('trainer', n, esc(n), w.trainer.includes(n))).join('')}</div></fieldset>
      <label>Deine Nachricht <textarea name="text" rows="7" maxlength="2500" placeholder="Hallo zusammen, …">${esc(w.text)}</textarea></label>
      <p class="hinweis klein">Darunter stehen in der E-Mail automatisch Zeitraum, Ort, Plätze, Anmeldeschluss und der Link zur Anmeldung.</p>
      ${r.wartet ? `<p class="hinweis">${campAnzahl(r.wartet, 'E-Mail wartet', 'E-Mails warten')} noch auf den Versand, weil Google nur eine begrenzte Zahl am Tag erlaubt. Das geht von selbst weiter.</p>` : ''}
      <p class="meldung" role="status" aria-live="polite">${esc(meldungText || '')}</p>
      <div class="camp-knoepfe"><button type="submit" class="pb-knopf">${ikon('haken', 20)} <span></span></button>
        <button type="button" class="pb-knopf pb-knopf-umriss" data-camp-speichern>${c.freigegeben ? 'Nur speichern' : 'Als Entwurf speichern'}</button>
        ${c.am ? `<button type="button" class="pb-knopf pb-knopf-umriss" data-camp-offen="${c.freigegeben ? '' : '1'}">${c.freigegeben ? 'Anmeldung schließen' : 'Anmeldung wieder öffnen'}</button>` : ''}</div></form>`
    : `<ul class="liste-zahlen">${[['Wann', c.von ? kurzDatum(c.von) + (c.tagBis && c.tagBis !== c.von ? ' – ' + kurzDatum(c.tagBis) : '') : ''], ['Wo', c.ort], ['Plätze', c.plaetze || ''], ['Anmeldeschluss', c.bis ? kurzDatum(c.bis) : ''], ['Kader', c.kader.join(', ')], ['Trainer:innen', c.trainer.join(', ')]]
      .map(([n, x]) => `<li><span>${n}</span><span></span><strong>${esc(x || '–')}</strong></li>`).join('')}</ul>`;
  ziel.innerHTML = campKarte(c.am || !leer ? r.titel : 'Camp anlegen', campStatus(r), inhalt);
  const kopf = ziel.querySelector('.tr-team-knopf');
  kopf.addEventListener('click', () => { campOffen = !campOffen; kopf.setAttribute('aria-expanded', String(campOffen)); kopf.nextElementSibling.hidden = !campOffen; });
  const fo = $('formCampAnlegen');
  if (fo) campFormBinden(fo, r);
}

function campFormBinden(fo, r) {
  const senden = fo.querySelector('button[type=submit]'), aufschrift = senden.querySelector('span'), meld = fo.querySelector('.meldung'), c = r.camp;
  let sicher = false;
  const zeigen = () => {
    const w = campWerte(fo), e = campEmpfaenger(r, w), wer = [e.neu ? campAnzahl(e.neu, 'Adresse', 'Adressen') : '', e.trainer ? campAnzahl(e.trainer, 'Trainer:in', 'Trainer:innen') : ''].filter(Boolean).join(' und ');
    fo.querySelector('.camp-verteiler').innerHTML = w.kader.length ? `<strong>Verteiler:</strong> ${campAnzahl(e.mail, 'E-Mail-Adresse', 'E-Mail-Adressen')} aus ${campAnzahl(w.kader.length, 'Kader', 'Kadern')}`
      + (e.ohne ? `, ${campAnzahl(e.ohne, 'Mitglied', 'Mitglieder')} ohne Adresse` : '') + (c.am && e.neu < e.mail ? `. ${e.neu ? `Neu davon: ${e.neu}` : 'Alle haben die Nachricht schon'}` : '') + '.' : 'Wähle oben die Kader, daraus entsteht der Verteiler.';
    aufschrift.textContent = sicher ? (wer ? `Wirklich an ${wer} senden?` : 'Wirklich öffnen?') : !c.am ? 'Camp ausschreiben' : wer ? `An ${wer} nachsenden` : c.freigegeben ? 'Änderungen speichern' : 'Speichern und öffnen';
    fo.querySelector('[data-camp-speichern]').hidden = !!(c.am && c.freigegeben && !wer);   // sonst stünden zwei gleiche Knöpfe da
    return { w, wer };
  };
  zeigen();
  fo.addEventListener('input', () => { sicher = false; campUngespeichert = zeigen().w; meld.textContent = ''; meld.classList.remove('fehler'); });
  const fehler = (text, feld) => { meld.textContent = text; meld.classList.add('fehler'); if (feld && fo.elements[feld].focus) fo.elements[feld].focus(); };
  const los = (aktion, daten) => schreibAnfrage(fo, aktion, daten, (x) => {
    if (daten.offen === undefined) campUngespeichert = null;
    cacheVerwerfen('kassacamp');
    campAnlegenLaden(x.text);
  }, 120000);
  fo.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const { w, wer } = zeigen();
    const fehlt = !w.von ? ['Bitte angeben, wann das Camp ist.', 'von'] : w.tagBis && w.tagBis < w.von ? ['Der letzte Tag liegt vor dem ersten Tag.', 'tagBis'] : !w.ort ? ['Bitte angeben, wo das Camp ist.', 'ort']
      : !(Number(w.plaetze) > 0) ? ['Bitte angeben, wie viele sich anmelden können.', 'plaetze'] : !w.bis ? ['Bitte den Anmeldeschluss angeben.', 'bis'] : w.bis > w.von ? ['Der Anmeldeschluss muss vor dem Camp liegen.', 'bis']
        : !w.kader.length ? ['Bitte mindestens einen Kader wählen.'] : !w.text ? ['Bitte eine Nachricht schreiben.', 'text'] : null;
    if (fehlt) { fehler(...fehlt); return; }
    if (!wer && c.freigegeben) { los('campSpeichern', w); return; }
    if (!sicher) { sicher = true; zeigen(); return; }   // zweiter Tipp nötig: Danach sind die Nachrichten draußen
    sicher = false; zeigen();
    los('campAusschreiben', w);
  });
  fo.querySelector('[data-camp-speichern]').addEventListener('click', () => los('campSpeichern', campWerte(fo)));
  const offen = fo.querySelector('[data-camp-offen]');
  if (offen) offen.addEventListener('click', () => los('campSpeichern', { offen: !!offen.dataset.campOffen }));
}
