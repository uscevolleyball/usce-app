/* USCE Vereinsapp – Erster Einstieg nach der Anmeldung (0.9.91, Basti 25.12.)
 *
 * Die Sprache fragt die App schon vor der Anmeldung (sprache.js). Danach, je nach Antwort:
 *   wem     „Wem gehöre ich?“ Mama, Papa oder mir selbst
 *   kind    Mama/Papa nennt das Kind. Der Server vergleicht nur mit Mitgliedern unter derselben E-Mail; sonst Anfrage an den Obmann
 *   profile die zwei Profile: Fan (Elternteil) und Mitglied (Kind)
 *   qr      eigener Zugang fürs Kind, mit geführter Anleitung
 *   tour    Minitutorial (Thema „einstieg“ in tutorial.js)
 *   handy   iPhone oder Android? Passende Anleitung für den Startbildschirm (entfällt, wenn die App schon dort liegt)
 *   ende    Willkommen mit dem Widder
 * Wo man gerade ist, merkt sich das Gerät (usce.einstieg). „Später“ macht beim nächsten Start dort weiter. Der Abschluss steht am Server,
 * damit die Einführung auf einem zweiten Gerät nicht noch einmal kommt. Lädt nach tutorial.js. Texte immer mit ein(deutsch, englisch).
 */
'use strict';

const EIN_SPEICHER = 'usce.einstieg';
let einLauf = null;         // { schritt, wer, kinder, weitere, offenQr, anfrage } solange die Einführung läuft
let einSpaeter = false;     // in dieser Sitzung auf „Später“ getippt

function ein(de, en) { return window.uscSprache && window.uscSprache.aktiv() ? en : de; }
const einName = (wer) => (wer === 'papa' ? ein('Papa', 'Dad') : ein('Mama', 'Mum'));
const einUnd = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ein(' und ', ' and ') + l[l.length - 1]);

/** Die Frage „Wem gehöre ich?“ stellt sich nur bei Mitgliedern mit E-Mail-Zugang (nicht bei Schnupperern, Fans und Kind-QR-Zugängen). */
function einFrageMoeglich(b) {
  return !!b && !istGast(b) && !istFanKonto(b) && !b.gesperrt && ansichtMoeglich(b, 'spieler') && !!b.mitgliedsId && !/@kind\.usce\.invalid$/i.test(b.email || '');
}

/** Beim Start: zeigen, wenn dieses Gerät und dieser Zugang noch keine Einführung hatten – oder dort weitermachen, wo man aufgehört hat. */
function einstiegZeigen(b, erneut) {
  if (!b || istGast(b) || istFanKonto(b) || b.gesperrt) return;
  if (einLauf || (einSpaeter && !erneut)) return;
  let stand = erneut ? null : lesenJson(EIN_SPEICHER);
  if (stand && stand.email !== b.email) stand = null;   // jemand anderer am selben Gerät
  if (!erneut && !stand && lesen('usce.tutorial.start')) return;
  if (!erneut && b.einstiegFertig && !stand) { schreiben('usce.tutorial.start', isoVon(new Date())); schreiben(EIN_SPEICHER, null); return; }
  if (document.querySelector('dialog[open]') || (typeof tour !== 'undefined' && tour)) { setTimeout(() => { if (benutzer) einstiegZeigen(benutzer, erneut); }, 2500); return; }   // z. B. Pflichtabfrage Trainingsregeln zuerst
  schreiben('usce.tutorial.start', isoVon(new Date()));
  einLauf = Object.assign({ schritt: einErster(b, erneut), wer: '', kinder: [], weitere: [], email: b.email }, stand || {});
  einSchritt(einLauf.schritt);
}

function einErster(b, erneut) {
  if (!einFrageMoeglich(b)) return 'tour';
  if (erneut || !b.wer) return 'wem';
  return b.wer === 'kind' ? 'tour' : b.eltern ? 'qr' : 'wem';   // schon auf einem anderen Gerät beantwortet
}

function einMerken() { schreiben(EIN_SPEICHER, JSON.stringify(einLauf)); }

function einSchritt(name) {
  einLauf.schritt = name;
  einMerken();
  ({ wem: einWem, kind: einKind, profile: einProfile, qr: einQr, tour: einTour, handy: einHandy, ende: einEnde })[name]();
}

/** Ein Fenster für alle Schritte. Rückgabe: das leere Inhaltsfeld. Punkte zeigen, wie weit man ist. */
function einFenster(html, mitSpaeter = true) {
  let d = $('einstieg');
  if (!d) {
    d = document.createElement('dialog'); d.id = 'einstieg'; d.className = 'tut-willkommen einstieg'; d.dataset.nichtUebersetzen = '';
    document.body.appendChild(d);
    d.addEventListener('cancel', (e) => { e.preventDefault(); if (einLauf && einLauf.schritt === 'ende') einFertig(); else einPause(); });
    d.showModal();
  }
  const weg = (einLauf.wer && einLauf.wer !== 'kind' ? ['wem', 'kind', 'profile', 'qr'] : einFrageMoeglich(benutzer) ? ['wem'] : []).concat(tutIstInstalliert() ? ['tour', 'ende'] : ['tour', 'handy', 'ende']);
  const stelle = weg.indexOf(einLauf.schritt);
  d.innerHTML = `<div class="ein-punkte" role="img" aria-label="${ein(`Schritt ${stelle + 1} von ${weg.length}`, `Step ${stelle + 1} of ${weg.length}`)}">${weg.map((x, i) => `<i class="${i === stelle ? 'an' : i < stelle ? 'da' : ''}"></i>`).join('')}</div>${html}
    ${mitSpaeter ? `<button type="button" class="ein-spaeter" data-ein="spaeter">${ein('Später weitermachen', 'Continue later')}</button>` : ''}`;
  const s = d.querySelector('[data-ein="spaeter"]');
  if (s) s.addEventListener('click', einPause);
  d.scrollTop = 0;
  const h = d.querySelector('h2'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  return d;
}
function einZu() { const d = $('einstieg'); if (d) { d.close(); d.remove(); } }
function einPause() { einMerken(); einZu(); einLauf = null; einSpaeter = true; }

/** Anfrage an den Server, Knöpfe solange gesperrt. Fehler stehen im Fenster. null = nicht weitermachen. */
async function einSenden(aktion, daten) {
  const d = $('einstieg'), m = d.querySelector('.meldung'), alle = d.querySelectorAll('button, input');
  alle.forEach((x) => { x.disabled = true; });
  if (m) { m.classList.remove('fehler'); m.textContent = ein('Einen Moment …', 'One moment …'); }
  const r = await api(aktion, Object.assign({ token: lesen(SPEICHER.token) }, daten));
  if (r.fehler === 'SITZUNG') { einZu(); einLauf = null; sitzungBeenden(r.text); return null; }
  if ($('einstieg') !== d) return null;   // inzwischen geschlossen
  alle.forEach((x) => { x.disabled = false; });
  if (m) { m.textContent = r.ok ? '' : r.text || ein('Das hat nicht geklappt. Bitte nochmals versuchen.', 'That did not work. Please try again.'); m.classList.toggle('fehler', !r.ok); }
  if (!r.ok) return null;
  if (r.benutzer) { schreiben(SPEICHER.benutzer, JSON.stringify(r.benutzer)); cacheVerwerfen('profil'); }
  return r;
}

// ── Schritt 1: Wem gehöre ich? ──
function einWem() {
  const b = benutzer, d = einFenster(`<h2>${ein('Wem gehöre ich?', 'Who do I belong to?')}</h2>
    <p class="ein-mail">${esc(b.email)}</p>
    <div class="tut-wer"><button type="button" class="knopf" value="mama">${ein('Mama', 'Mum')}</button><button type="button" class="knopf" value="papa">${ein('Papa', 'Dad')}</button>
      <button type="button" class="knopf" value="kind">${ein('Mir selbst', 'Myself')}</button></div>
    <p class="hinweis klein">${ein('Viele Kinder sind mit der Adresse eines Elternteils angemeldet. So zeigt dir die App das Richtige.', 'Many children are registered with a parent’s address. This way the app shows you the right things.')}</p>
    <p class="meldung" role="status" aria-live="polite"></p>`);
  d.querySelectorAll('.tut-wer button').forEach((k) => k.addEventListener('click', async () => {
    const r = await einSenden('werSetzen', { wer: k.value });
    if (!r) return;
    Object.assign(einLauf, { wer: k.value, kinder: [], weitere: [] });
    if (r.benutzer) appZeigen(r.benutzer);
    einSchritt(k.value === 'kind' ? 'tour' : 'kind');
  }));
}

// ── Schritt 2: Wie heißt dein Kind? ──
function einKind(neuesFeld) {
  const l = einLauf, da = l.kinder.length > 0, feld = !da || neuesFeld;
  const d = einFenster(`<h2>${da ? ein('Gefunden!', 'Found!') : ein('Wie heißt dein Kind?', 'What is your child’s name?')}</h2>
    ${da ? `<ul class="ein-kinder">${l.kinder.map((k) => `<li><span class="ein-haken" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><span><strong>${esc(k.vorname)} ${esc(k.nachname)}</strong><span class="hinweis klein">${esc((k.kader || []).join(', '))}</span></span></li>`).join('')}</ul>` : ''}
    ${feld ? `<form class="ein-form" novalidate><label for="einKindName">${da ? ein('Name des weiteren Kindes', 'Name of the other child') : ein('Vor- und Nachname', 'First and last name')}</label>
      <input id="einKindName" maxlength="60" autocomplete="off" autocapitalize="words" spellcheck="false">
      <button type="submit" class="knopf">${ein('Prüfen', 'Check')}</button></form>` : ''}
    <p class="meldung" role="status" aria-live="polite"></p>
    <div class="ein-anfrage" hidden></div>
    ${l.weitere.length && !neuesFeld ? `<p class="ein-frage">${ein('Unter deiner Adresse steht noch jemand. Auch dein Kind?', 'Someone else is registered with your address. Your child too?')}</p>
      <div class="ein-reihe">${l.weitere.map((k) => `<button type="button" class="knopf knopf-klein knopf-leise" data-auch="${esc(k.id)}">+ ${esc(k.vorname)}</button>`).join('')}</div>` : ''}
    <div class="tour-knoepfe">${da ? `${feld ? '' : `<button type="button" class="knopf knopf-klein knopf-leise" data-ein="noch">${ein('Noch ein Kind', 'Another child')}</button>`}
      <button type="button" class="knopf knopf-klein" data-ein="weiter">${ein('Weiter', 'Next')}</button>`
    : `<button type="button" class="knopf knopf-klein knopf-leise" data-ein="zurueck">${ein('Zurück', 'Back')}</button>`}</div>`);
  const klick = (art, f) => { const k = d.querySelector(`[data-ein="${art}"]`); if (k) k.addEventListener('click', f); };
  const gefunden = (r) => {
    l.kinder = l.kinder.filter((k) => k.id !== r.treffer.id).concat([r.treffer]); l.weitere = r.weitere || [];
    if (r.benutzer) { schreiben('usce.ansicht', elternRein(r.benutzer) ? 'fan' : 'spieler'); appZeigen(r.benutzer); }
    einMerken(); einKind();
  };
  klick('zurueck', () => einSchritt('wem'));
  klick('noch', () => einKind(true));
  klick('weiter', () => einSchritt('profile'));
  d.querySelectorAll('[data-auch]').forEach((k) => k.addEventListener('click', async () => {
    const r = await einSenden('einstiegKind', { wer: l.wer, id: k.dataset.auch });
    if (r && r.treffer) gefunden(r);
  }));
  const f = d.querySelector('form');
  if (!f) return;
  const name = $('einKindName');
  name.focus();
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = name.value.trim();
    if (!text) { name.focus(); return; }
    const r = await einSenden('einstiegKind', { wer: l.wer, name: text });
    if (!r) return;
    if (r.treffer) { gefunden(r); return; }
    einNichtGefunden(d, text, da);
  });
}

function einNichtGefunden(d, name, da) {
  const box = d.querySelector('.ein-anfrage');
  box.hidden = false;
  box.innerHTML = `<p><strong>${ein('Unter deiner E-Mail-Adresse finde ich niemanden mit diesem Namen.', 'I can’t find anyone with this name under your email address.')}</strong></p>
    <p class="hinweis klein">${ein('Prüf bitte die Schreibweise. Ist dein Kind mit einer anderen Adresse angemeldet, kann dich der Obmann verknüpfen.', 'Please check the spelling. If your child is registered with another address, the club chair can link you.')}</p>
    <div class="ein-reihe"><button type="button" class="knopf knopf-klein" data-ein="anfrage">${ein('Obmann fragen', 'Ask the club chair')}</button>
      ${da ? '' : `<button type="button" class="knopf knopf-klein knopf-leise" data-ein="ohne">${ein('Ohne Kind weiter', 'Continue without')}</button>`}</div>`;
  const ohne = box.querySelector('[data-ein="ohne"]');
  if (ohne) ohne.addEventListener('click', () => einSchritt('tour'));
  box.querySelector('[data-ein="anfrage"]').addEventListener('click', async () => {
    const r = await einSenden('einstiegAnfrage', { wer: einLauf.wer, name });
    if (!r) return;
    box.innerHTML = `<p><strong>${ein('Deine Anfrage ist beim Obmann.', 'Your request has been sent to the club chair.')}</strong></p>
      <p class="hinweis klein">${ein('Sobald er sie bestätigt, siehst du dein Kind in der App.', 'As soon as it is confirmed, you will see your child in the app.')}</p>
      <button type="button" class="knopf knopf-klein" data-ein="danach">${ein('Weiter', 'Next')}</button>`;
    box.querySelector('button').addEventListener('click', () => { if (da) einKind(); else einSchritt('tour'); });
  });
  box.scrollIntoView({ block: 'nearest' });
}

// ── Schritt 3: zwei Profile ──
function einProfile() {
  const l = einLauf, wer = einName(l.wer), namen = einUnd(l.kinder.map((k) => k.vorname)), rein = elternRein(benutzer);
  const ansicht1 = ansichtName(benutzer, 'spieler');
  const d = einFenster(`<h2>${ein('Eure Profile sind fertig', 'Your profiles are ready')}</h2>
    <div class="ein-profile">
      <div class="ein-profil"><span class="ava" aria-hidden="true">${esc(wer.charAt(0))}</span><div><strong>${esc(wer)}</strong><span class="marke marke-klein">Fan</span>
        <p class="hinweis klein">${ein(`Du bist Fan von ${esc(namen)}: Spiele, Livestreams und Instagram.`, `You are a fan of ${esc(namen)}: matches, livestreams and Instagram.`)}</p></div></div>
      ${l.kinder.map((k) => `<div class="ein-profil"><span class="ava" aria-hidden="true">${esc(k.vorname.charAt(0))}</span><div><strong>${esc(k.vorname)}</strong><span class="marke marke-klein">${ein('Mitglied', 'Member')}</span>
        <p class="hinweis klein">${ein('Termine, zu- und absagen, Beitrag und Trikot.', 'Schedule, accepting and declining, fee and jersey.')}</p></div></div>`).join('')}</div>
    <p>${rein ? ein(`Oben wechselst du zwischen <strong>„Fan“</strong> und <strong>„${esc(ansicht1)}“</strong>.`, `At the top you switch between <strong>“Fan”</strong> and <strong>“${esc(ein(ansicht1, ansicht1 === 'Kinder' ? 'Children' : ansicht1))}”</strong>.`)
    : ein('Deine bisherigen Ansichten bleiben. Oben kommt <strong>„Fan“</strong> dazu, dein Kind findest du in der Ansicht <strong>„Mitglied“</strong>.', 'Your views stay as they are. <strong>“Fan”</strong> is added at the top, and you find your child in the <strong>“Member”</strong> view.')}</p>
    <div class="tour-knoepfe"><button type="button" class="knopf knopf-klein" data-ein="weiter">${ein('Weiter', 'Next')}</button></div>`);
  d.querySelector('[data-ein="weiter"]').addEventListener('click', () => einSchritt('qr'));
}

// ── Schritt 4: eigener Zugang fürs Kind ──
function einQr() {
  const l = einLauf;
  if (!l.kinder.length && benutzer.eltern) l.kinder = benutzer.eltern.kinder.map((k) => Object.assign({ nachname: '', kader: [] }, k));
  if (!l.offenQr) l.offenQr = l.kinder.map((k) => k.id);
  const offen = l.kinder.filter((k) => l.offenQr.includes(k.id));
  if (!offen.length) { einSchritt('tour'); return; }
  const eins = offen.length === 1, v = esc(offen[0].vorname), schon = offen.length < l.kinder.length;
  const d = einFenster(`<h2>${eins ? ein(`Hat ${schon ? 'auch ' : ''}${v} ein eigenes Handy?`, `Does ${v} ${schon ? 'also ' : ''}have a phone?`) : ein('Haben deine Kinder ein eigenes Handy?', 'Do your children have their own phones?')}</h2>
    <p>${ein('Dann bekommt dein Kind einen <strong>eigenen Zugang</strong> und sagt selbst zu oder ab. Du scannst dafür nur einen QR-Code mit dem Handy deines Kindes und bleibst selbst angemeldet.', 'Then your child gets <strong>their own access</strong> and can accept or decline. Just scan a QR code with your child’s phone. You stay logged in yourself.')}</p>
    <div class="tut-wer">${offen.map((k) => `<button type="button" class="knopf" data-qr="${esc(k.id)}">${eins ? ein('Ja, zeig mir, wie es geht', 'Yes, show me how') : ein(`Ja, für ${esc(k.vorname)}`, `Yes, for ${esc(k.vorname)}`)}</button>`).join('')}
      <button type="button" class="knopf knopf-leise" data-ein="nein">${ein('Nein', 'No')}</button></div>
    <p class="hinweis klein">${ein('Das geht auch später: Profil deines Kindes öffnen, dann „Eigener QR-Zugang“.', 'You can do this later too: open your child’s profile, then “Eigener QR-Zugang”.')}</p>`);
  d.querySelector('[data-ein="nein"]').addEventListener('click', () => einSchritt('tour'));
  d.querySelectorAll('[data-qr]').forEach((k) => k.addEventListener('click', () => {
    const kind = l.kinder.find((x) => x.id === k.dataset.qr), n = esc(kind.vorname);
    l.offenQr = l.offenQr.filter((x) => x !== kind.id);
    einMerken(); einZu();
    tourStarten({ id: 'kindqr', titel: ein('Eigener Zugang fürs Kind', 'Your child’s own access'), tour: [
      { seite: 'profil', ansicht: 'spieler', ziel: `[data-kind-qr="${kind.id}"]`, klick: true, text: ein(`Nimm das Handy von ${n} und öffne dort die Kamera. Tipp dann hier auf „Eigener QR-Zugang für ${n}“.`, `Take ${n}’s phone and open its camera. Then tap “Eigener QR-Zugang für ${n}” here.`) },
      { ziel: '.kind-qr-ziel .qr-box', ohneHand: true, text: ein(`Mit dem Handy von ${n} scannen und dort den Link antippen. Der Code gilt einmal.`, `Scan it with ${n}’s phone and tap the link there. The code works once.`) }
    ] }, () => { if (einLauf) einSchritt('qr'); });
  }));
}

// ── Schritt 5: Minitutorial ──
function einTour() {
  const nurKind = einLauf.wer && einLauf.wer !== 'kind' && benutzer.eltern;
  const d = einFenster(`<h2>${ein('Kurz durch die App', 'A quick tour')}</h2>
    <p>${nurKind ? ein('Ich zeige dir in einer Minute, wo die Termine stehen, wie du dein Kind an- und abmeldest und was du rechts oben einstellen kannst.', 'In one minute I’ll show you where the schedule is, how to accept or decline for your child, and what you can set at the top right.')
    : ein('Ich zeige dir in einer Minute, wo die Termine stehen, wie du zu- und absagst und was du rechts oben einstellen kannst.', 'In one minute I’ll show you where the schedule is, how to accept or decline, and what you can set at the top right.')}</p>
    <p class="hinweis klein">${ein('Die Hand zeigt dir, wohin du tippst.', 'The hand shows you where to tap.')}</p>
    <div class="tour-knoepfe"><button type="button" class="knopf knopf-klein knopf-leise" data-ein="nein">${ein('Überspringen', 'Skip')}</button>
      <button type="button" class="knopf knopf-klein" data-ein="los">${ein("Los geht's", 'Let’s go')}</button></div>`);
  d.querySelector('[data-ein="nein"]').addEventListener('click', () => einSchritt('handy'));
  d.querySelector('[data-ein="los"]').addEventListener('click', () => { einZu(); tourStarten('einstieg', () => { if (einLauf) einSchritt('handy'); }); });
}

// ── Schritt 6: iPhone oder Android? (0.9.92, Basti 25.12.) ──
const EIN_LOGO = {
  ios: 'M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701',
  android: 'M18.4395 5.5586c-.675 1.1664-1.352 2.3318-2.0274 3.498-.0366-.0155-.0742-.0286-.1113-.043-1.8249-.6957-3.484-.8-4.42-.787-1.8551.0185-3.3544.4643-4.2597.8203-.084-.1494-1.7526-3.021-2.0215-3.4864a1.1451 1.1451 0 0 0-.1406-.1914c-.3312-.364-.9054-.4859-1.379-.203-.475.282-.7136.9361-.3886 1.5019 1.9466 3.3696-.0966-.2158 1.9473 3.3593.0172.031-.4946.2642-1.3926 1.0177C2.8987 12.176.452 14.772 0 18.9902h24c-.119-1.1108-.3686-2.099-.7461-3.0683-.7438-1.9118-1.8435-3.2928-2.7402-4.1836a12.1048 12.1048 0 0 0-2.1309-1.6875c.6594-1.122 1.312-2.2559 1.9649-3.3848.2077-.3615.1886-.7956-.0079-1.1191a1.1001 1.1001 0 0 0-.8515-.5332c-.5225-.0536-.9392.3128-1.0488.5449zm-.0391 8.461c.3944.5926.324 1.3306-.1563 1.6503-.4799.3197-1.188.0985-1.582-.4941-.3944-.5927-.324-1.3307.1563-1.6504.4727-.315 1.1812-.1086 1.582.4941zM7.207 13.5273c.4803.3197.5506 1.0577.1563 1.6504-.394.5926-1.1038.8138-1.584.4941-.48-.3197-.5503-1.0577-.1563-1.6504.4008-.6021 1.1087-.8106 1.584-.4941z'
};
function einHandy() {
  // Ab hier gilt die Einführung am Server als erledigt: Am iPhone hat die App am Startbildschirm einen eigenen Speicher und würde sonst alles noch einmal fragen
  if (!benutzer.einstiegFertig) { api('einstiegFertig', { token: lesen(SPEICHER.token) }); benutzer.einstiegFertig = true; }
  if (tutIstInstalliert()) { einSchritt('ende'); return; }
  const d = einFenster(`<h2>${ein('Welches Handy hast du?', 'Which phone do you have?')}</h2>
    <p>${ein('Dann zeige ich dir, wie die App auf deinen Startbildschirm kommt.', 'Then I’ll show you how to add the app to your home screen.')}</p>
    <div class="ein-geraete">${[['ios', 'iPhone'], ['android', 'Android']].map(([art, name]) => `<button type="button" class="knopf knopf-leise" data-geraet="${art}" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${EIN_LOGO[art]}"/></svg><span>${name}</span></button>`).join('')}</div>
    <div class="tut-install" aria-live="polite" hidden></div>
    <div class="tour-knoepfe"><button type="button" class="knopf knopf-klein" data-ein="weiter">${ein('Weiter', 'Next')}</button></div>`);
  const box = d.querySelector('.tut-install');
  const zeigen = (art) => {
    d.querySelectorAll('[data-geraet]').forEach((k) => { const an = k.dataset.geraet === art; k.setAttribute('aria-pressed', an); k.classList.toggle('knopf-leise', !an); });
    const angebot = art === 'android' && installAngebot;   // Chrome kann die App direkt installieren
    box.hidden = false;
    box.innerHTML = ein(tutInstallAnleitung(art), einInstallEn(art)) + (angebot ? `<button type="button" class="knopf knopf-klein" data-ein="install">${ein('App installieren', 'Install app')}</button>` : '');
    const ik = box.querySelector('[data-ein="install"]');
    if (ik) ik.addEventListener('click', async () => { try { installAngebot.prompt(); await installAngebot.userChoice; } catch (x) { /* abgebrochen */ } ik.hidden = true; });
  };
  d.querySelectorAll('[data-geraet]').forEach((k) => k.addEventListener('click', () => zeigen(k.dataset.geraet)));
  if (tutGeraet() !== 'pc') zeigen(tutGeraet());   // schon erkannt: gleich vorausgewählt, umschalten geht immer
  d.querySelector('[data-ein="weiter"]').addEventListener('click', () => einSchritt('ende'));
}
function einInstallEn(geraet) {
  return geraet === 'ios' ? '<ol><li>Tap the <strong>share icon</strong> (square with arrow). Can’t see it? Tap <strong>•••</strong> first.</li><li>Choose <strong>“Add to Home Screen”</strong>.</li><li>Tap <strong>“Add”</strong> at the top right.</li></ol><p class="hinweis klein">Easiest in Safari. Notifications only work once the app is there.</p>'
    : '<ol><li>Open this page in <strong>Chrome</strong>.</li><li>Tap <strong>⋮</strong> at the top right.</li><li>Choose <strong>“Install app”</strong> or <strong>“Add to Home screen”</strong>.</li></ol>';
}

// ── Schritt 7: Willkommen ──
/** 0.9.92 (Basti 25.12.): Papa und Herren begrüßt der Widder, Mama, Damen und alle Kinder die Widderdame. Nicht bekannt → beide. */
function einWidder() {
  const wer = einLauf.wer && einLauf.wer !== 'kind' ? einLauf.wer : einLauf.wer !== 'kind' && benutzer.eltern ? benutzer.eltern.wer : '';
  const art = wer === 'papa' ? 'm' : wer === 'mama' ? 'w' : /@kind\.usce\.invalid$/i.test(benutzer.email || '') ? 'w' : benutzer.widder || '';
  const bild = (datei, text) => `<img src="bilder/${datei}.webp" width="180" height="180" alt="${text}">`;
  const mann = bild('widder-herr', ein('Lächelnder Widder mit Daumen hoch', 'Smiling ram giving a thumbs up')), dame = bild('widder-dame', ein('Lächelnde Widderdame mit grüner Schleife', 'Smiling lady ram with a green bow'));
  return art === 'm' ? mann : art === 'w' ? dame : `<div class="ein-paar">${dame}${mann}</div>`;
}
function einEnde() {
  const mehr = ansichtMoeglich(benutzer, 'trainer') || ansichtMoeglich(benutzer, 'obmann') || ansichtMoeglich(benutzer, 'kassier');
  const d = einFenster(`<div class="ein-ende">${einWidder()}
      <h2>${ein('Herzlich willkommen im USCE Volleyball!', 'Welcome to USCE Volleyball!')}</h2>
      <p>${ein('Schön, dass du dabei bist.', 'Great to have you with us.')}</p></div>
    <p class="hinweis klein">${mehr ? ein('Die Funktionen deiner anderen Ansichten erklärt dir das Menü ☰ unter 📖 Anleitung.', 'The features of your other views are explained in the menu ☰ under 📖 Guide.')
    : ein('Alles zum Nachlesen steht im Menü ☰ unter 📖 Anleitung.', 'You can look everything up in the menu ☰ under 📖 Guide.')}</p>
    <div class="tour-knoepfe"><button type="button" class="knopf" data-ein="fertig">${ein("Los geht's", 'Let’s go')}</button></div>`, false);
  d.querySelector('[data-ein="fertig"]').addEventListener('click', einFertig);
}

function einFertig() {
  einZu(); einLauf = null;
  schreiben(EIN_SPEICHER, null);
  history.replaceState(null, '', '#start');
  if (benutzer && elternRein(benutzer)) schreiben('usce.ansicht', 'fan');
  if (benutzer) appZeigen(benutzer);
}
