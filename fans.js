/* USCE Vereinsapp – Fan-Zugang und Instagram (lädt vor app.js, braucht dessen Hilfsfunktionen erst beim Aufruf)
   Fans (Rolle „fan“) sehen nur die Team-Ebene: Spieltage, Livestreams, Instagram. Die Daten dafür kommen aus der
   eigenen Aktion „fan“ – das Backend lehnt alles andere ab, die Oberfläche blendet es zusätzlich aus. */
'use strict';

const INSTA_KONTO = 'usc_eugendorf_volleyball', INSTA_URL = 'https://www.instagram.com/usc_eugendorf_volleyball';

function istFan(b) { return !!b && !!b.fan && (b.rollen || []).length === 1 && b.rollen[0] === 'fan'; }

// ── Fan-Ansicht: gleiche Seiten wie für Mitglieder, andere Quelle ──

function fanNurLieblinge() { return ((benutzer && benutzer.lieblinge) || []).length > 0 && lesen('usce.fan.alle') !== '1'; }

/** Antwort der Aktion „fan“ in die Form von „spieltage“ bzw. „events“ bringen, gefiltert auf die Lieblingskader. */
async function fanDaten(art) {
  const r = await api('fan', { token: lesen(SPEICHER.token) });
  if (!r.ok) return r;
  const lieb = r.lieblinge || [], nur = fanNurLieblinge();
  const st = r.spieltage.map((x) => Object.assign({ id: '', darfLive: false, darfAendern: false, quelle: '', von: '' }, x))
    .filter((x) => !nur || x.kader.some((k) => lieb.includes(k)));
  if (art === 'spieltage') return { ok: true, spieltage: st, darfEintragen: false, stand: r.stand };
  const live = [];
  st.forEach((x) => Object.keys(x.live || {}).forEach((k) => { if (!nur || lieb.includes(k)) live.push({ datum: x.datum, kader: k, bezeichnung: x.bezeichnung, ort: x.ort, url: x.live[k] }); }));
  return { ok: true, heute: r.heute, events: [], live: live.sort((x, y) => y.datum.localeCompare(x.datum)) };
}

/** Umschalter „Meine Teams / Alle Teams“ über Spieltagen und Livestreams (nur mit gewählten Lieblingskadern). */
function fanFilterZeigen(ziel, neu) {
  if (!istFan(benutzer) || !(benutzer.lieblinge || []).length) return;
  const nur = fanNurLieblinge(), d = document.createElement('div');
  d.className = 'fs-filter fan-filter';
  d.innerHTML = `<button type="button" class="${nur ? 'aktiv' : ''}" aria-pressed="${nur}" data-fan-filter="">Meine Teams</button><button type="button" class="${nur ? '' : 'aktiv'}" aria-pressed="${!nur}" data-fan-filter="1">Alle Teams</button>`;
  ziel.prepend(d);
  d.querySelectorAll('button').forEach((k) => k.addEventListener('click', () => { schreiben('usce.fan.alle', k.dataset.fanFilter); neu(); }));
}

function fanStart(b) {
  return `<section class="karte"><h2 class="hallo">Hallo ${esc(b.vorname || b.name)}</h2><p class="hinweis">Schön, dass du uns unterstützt! Hier findest du Spieltage, Livestreams und Instagram.</p></section>
    <section class="karte" id="fanNaechste"><h2>Nächste Spiele</h2><p class="hinweis">Wird geladen …</p></section>
    <section class="karte" id="fanTeams"><h2>Meine Teams</h2><p class="hinweis">Wird geladen …</p></section>
    <section class="karte" id="fanBild" hidden></section>
    <section class="karte"><details class="fan-konto"><summary>Mein Fan-Zugang</summary>
      <p class="hinweis klein">Der Verein speichert deinen Namen, deine Lieblingsteams, wer dich eingeladen hat und dein Foto, falls du eines hochlädst – sonst nichts. Du kannst den Zugang jederzeit selbst löschen.</p>
      <form id="formFanWeg" class="formular"><button type="submit" class="pb-knopf pb-knopf-umriss">Zugang löschen</button><p class="meldung" role="status" aria-live="polite"></p></form></details></section>`;
}

async function fanStartLaden() {
  const f = $('formFanWeg');
  if (f) f.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!window.confirm('Fan-Zugang wirklich löschen? Für einen neuen brauchst du wieder einen Fan-Code.')) return;
    const a = await schreibAnfrage(f, 'fanAustreten', {});
    if (a && a.ok) sitzungBeenden(a.text);
  });
  const r = await api('fan', { token: lesen(SPEICHER.token) });
  if (!$('fanNaechste')) return;
  if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
  if (!r.ok) { $('fanNaechste').innerHTML = `<h2>Nächste Spiele</h2><p class="meldung fehler">${esc(r.text || 'Nicht geladen.')}</p>`; $('fanTeams').innerHTML = ''; $('fanTeams').hidden = true; return; }
  const lieb = r.lieblinge || [];
  const kommend = r.spieltage.filter((x) => x.datum >= r.heute && (!lieb.length || x.kader.some((k) => lieb.includes(k)))).slice(0, 5);
  $('fanNaechste').innerHTML = `<h2>Nächste Spiele</h2>${kommend.length ? `<ul class="news-liste ev-liste">${kommend.map((x) => `<li class="news-eintrag"><span class="news-icon" aria-hidden="true">${x.heim ? '🏠' : '🏐'}</span>
      <div><strong>${esc(x.kader.join(', '))}</strong>${x.bezeichnung ? `<span>${esc(x.bezeichnung)}</span>` : ''}<span class="news-zeit">${esc(datumText(x.datum))}${x.beginn ? ' · ' + esc(x.beginn) : ''}</span>
        ${x.ort ? `<span class="hinweis klein">📍 ${esc(x.ort)}</span>` : ''}${liveKnoepfe(x, false).trim()}</div></li>`).join('')}</ul>` : `<p class="hinweis">Gerade ist kein Spiel ${lieb.length ? 'deiner Teams ' : ''}geplant.</p>`}
    <a class="pb-knopf pb-knopf-umriss" href="#spieltage">Alle Spieltage</a>`;
  $('fanTeams').innerHTML = `<h2>Meine Teams</h2><form id="formFanTeams" class="formular">${fanKaderWahl(r.kaderListe, lieb)}
    <button type="submit" class="pb-knopf">Speichern</button><p class="meldung" role="status" aria-live="polite"></p></form>`;
  fanBildZeigen(r);
  $('formFanTeams').addEventListener('submit', async (e) => {
    e.preventDefault();
    const g = e.target, a = await schreibAnfrage(g, 'fanKader', { kader: fanGewaehlt(g) });
    if (!a || !a.ok) return;
    benutzer = Object.assign({}, benutzer, { lieblinge: a.lieblinge });
    schreiben(SPEICHER.benutzer, JSON.stringify(benutzer));
    setTimeout(() => { if ($('fanTeams')) fanStartNeu(); }, 700);
  });
}
/** 0.9.50: Freiwilliges Foto des Fans – sehen nur das einladende Mitglied und der Vorstand. */
function fanBildZeigen(r) {
  const k = $('fanBild');
  if (!k) return;
  k.hidden = false;
  k.innerHTML = `<h2>Mein Foto</h2><div class="pb-reihe"><span class="ava ava-gross">${r.bild ? `<img src="${esc(r.bild)}" alt="Dein Foto">` : esc((benutzer.name || '?').charAt(0).toUpperCase())}</span>
      <div class="pb-knoepfe"><label class="pb-knopf" for="fanBildDatei"><span>${r.bild ? 'Foto ändern' : 'Foto hochladen'}</span></label><input type="file" accept="image/*" id="fanBildDatei" class="nur-vorlesen">
        ${r.bild ? '<button type="button" class="pb-knopf pb-knopf-umriss" id="fanBildWeg">Entfernen</button>' : ''}</div></div>
    <label class="auswahl"><input type="checkbox" id="fanBildJa"> <span>${esc(r.von || 'Wer mich eingeladen hat')} und der Vorstand dürfen mein Foto sehen (bei Kindern: Zustimmung eines Elternteils).</span></label>
    <p class="hinweis klein">Freiwillig. Andere Mitglieder und Fans sehen es nicht.</p><p class="meldung" role="status" aria-live="polite"></p>`;
  const m = k.querySelector('.meldung'), zeig = (t, f) => { m.textContent = t; m.classList.toggle('fehler', !!f); };
  const senden = async (d) => {
    zeig('Wird gespeichert …');
    const a = await api('profilBild', Object.assign({ token: lesen(SPEICHER.token) }, d), 60000);
    if (a.fehler === 'SITZUNG') { sitzungBeenden(a.text); return; }
    if (!a.ok) { zeig(a.text || 'Nicht gespeichert.', true); return; }
    if (!$('fanBild')) return;
    fanBildZeigen(Object.assign({}, r, { bild: a.bild }));
    $('fanBild').querySelector('.meldung').textContent = a.bild ? 'Foto gespeichert.' : 'Foto entfernt.';
  };
  $('fanBildDatei').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    if (!$('fanBildJa').checked) { zeig('Bitte zuerst die Zustimmung anhaken.', true); e.target.value = ''; return; }
    let bild;
    try { bild = await bildVerkleinern(f); } catch (x) { zeig('Dieses Bild kann nicht gelesen werden.', true); return; }
    senden({ bild, zustimmung: true });
  });
  if ($('fanBildWeg')) $('fanBildWeg').addEventListener('click', () => senden({ entfernen: true }));
}
function fanStartNeu() { if ($('seite').dataset.seite === 'start') seiteZeichnen(); }
function fanKaderWahl(liste, gewaehlt) {
  return `<fieldset class="hallen-wahl"><legend>Welche Teams interessieren dich?</legend><div class="auswahl-gitter">${(liste || []).map((k) => `<label class="auswahl"><input type="checkbox" name="kader" value="${esc(k)}"${gewaehlt.includes(k) ? ' checked' : ''}> ${esc(k)}</label>`).join('')}</div></fieldset>`;
}
function fanGewaehlt(f) { return Array.from(f.querySelectorAll('input[name=kader]:checked')).map((x) => x.value); }

// ── Fan-QR einlösen ──

function fanCode() { const m = /^#fan=([a-f0-9]{32,})$/i.exec(location.hash || ''); return m ? m[1] : ''; }

async function fanZeigen(code) {
  $('ansichtApp').hidden = true; $('ansichtLeiste').hidden = true; document.body.classList.remove('mit-ansicht'); $('navi').hidden = true; $('ansichtLogin').hidden = true;
  const v = $('ansichtEinladung');
  v.hidden = false;
  v.innerHTML = '<h2>Willkommen!</h2><p class="hinweis">QR-Code wird geprüft …</p>';
  if (lesen(SPEICHER.token)) {
    v.innerHTML = `<h2>Fan-Zugang</h2><p>Auf diesem Gerät ist schon jemand in der App angemeldet. Bitte den QR-Code auf einem anderen Handy scannen – oder hier zuerst abmelden.</p>
      <button type="button" class="pb-knopf pb-knopf-umriss" id="knopfFanZurueck">Zur App</button>`;
    $('knopfFanZurueck').addEventListener('click', () => { history.replaceState(null, '', location.pathname); v.hidden = true; starten(); });
    return;
  }
  const p = await api('fanPruefen', { code });
  if (!p.ok) { v.innerHTML = `<h2>Fan-Zugang</h2><p class="meldung fehler">${esc(p.text)}</p>`; return; }
  v.innerHTML = `<h2>Werde Fan des USC Eugendorf Volleyball</h2>
    <p>${esc(p.von)} lädt dich ein. Du siehst alle Spieltage, Livestreams und unser Instagram – ohne E-Mail und ohne Passwort.</p>
    <form id="formFanEin" class="formular" novalidate><label>Dein Name<input name="name" autocomplete="nickname" required maxlength="40" placeholder="Vorname genügt"></label>
      ${fanKaderWahl(p.kaderListe, [])}
      <p class="hinweis klein">Gespeichert werden nur dein Name, deine Teams und wer dich eingeladen hat, später auf Wunsch auch ein Foto. Der Code gilt einmal.</p>
      <button type="submit" class="pb-knopf">Los geht's</button><p class="meldung" role="status" aria-live="polite"></p></form>`;
  const f = $('formFanEin');
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const m = f.querySelector('.meldung'), d = { code, name: f.querySelector('[name=name]').value.trim(), kader: fanGewaehlt(f), geraet: geraetName() };
    if (!d.name) { m.textContent = 'Bitte einen Namen eingeben.'; m.classList.add('fehler'); return; }
    beschaeftigt(f, true); m.textContent = 'Wird angelegt …'; m.classList.remove('fehler');
    const r = await api('fanEinloesen', d);
    beschaeftigt(f, false);
    if (!r.ok) { m.textContent = r.text || 'Das hat nicht geklappt.'; m.classList.add('fehler'); return; }
    schreiben(SPEICHER.token, r.token);
    schreiben(SPEICHER.benutzer, JSON.stringify(r.benutzer));
    history.replaceState(null, '', location.pathname);
    v.hidden = true;
    appZeigen(r.benutzer);
  });
}

// ── Mitglieder: Fan einladen, eigene Fans verwalten (Ansicht Mitglied: im Profil, sonst auf der Startseite) ──

function fanKarteHtml(b) {
  const alle = ansicht(b) === 'obmann', profil = ansicht(b) === 'spieler';
  return `<section class="karte" id="fanKarte"${profil ? ' data-koepfe="1"' : ''}><h2>${profil ? 'Meine Fans' : 'Fans'}</h2>
      <p class="hinweis klein">Lade Familie und Freunde als Fans ein: Sie sehen Spieltage, Livestreams und Instagram – keine Namen, Bilder oder Chats. Du kannst beliebig viele einladen. Ein Code gilt für eine Person, 7 Tage.</p>
      <div class="knopf-reihe"><button type="button" class="pb-knopf" id="fanNeu">Fan einladen</button>
        ${profil ? '' : `<button type="button" class="pb-knopf pb-knopf-umriss" id="fanListeKnopf">${alle ? 'Alle Fans' : 'Meine Fans'}</button>`}</div>
      <p class="meldung" id="fanMeldung" role="status" aria-live="polite"></p><div id="fanQr"></div><div id="fanListe"></div></section>`;
}
function fanKarteLaden() {
  if (!$('fanKarte')) return;
  const m = $('fanMeldung');
  $('fanNeu').addEventListener('click', async () => {
    const k = $('fanNeu'); k.disabled = true; m.classList.remove('fehler'); m.textContent = 'Code wird erstellt …';
    const a = await api('fanQr', { token: lesen(SPEICHER.token) });
    k.disabled = false;
    if (a.fehler === 'SITZUNG') { sitzungBeenden(a.text); return; }
    if (!$('fanQr')) return;
    if (!a.ok) { m.textContent = a.text || 'Das hat nicht geklappt.'; m.classList.add('fehler'); return; }
    m.textContent = '';
    qrBoxZeigen($('fanQr'), a, `Gilt für eine Person, bis ${new Date(a.gueltigBis).toLocaleDateString('de-AT')}. Für weitere Fans einfach nochmals „Fan einladen“ tippen.`);
    if ($('fanListe').childElementCount) fanListeLaden();
  });
  if ($('fanKarte').dataset.koepfe) { fanListeLaden(); return; }
  $('fanListeKnopf').addEventListener('click', () => { if ($('fanListe').childElementCount) $('fanListe').innerHTML = ''; else fanListeLaden(); });
}
async function fanListeLaden() {
  const ziel = $('fanListe');
  if (!ziel.childElementCount) ziel.innerHTML = '<p class="hinweis">Wird geladen …</p>';
  const r = await api('fanListe', { token: lesen(SPEICHER.token) });
  if (!$('fanListe')) return;
  if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
  if (!r.ok) { ziel.innerHTML = `<p class="meldung fehler">${esc(r.text || 'Nicht geladen.')}</p>`; return; }
  r.liste = r.liste || [];
  const tag = (x) => new Date(x).toLocaleDateString('de-AT'), obmann = r.alle && r.kannAendern;
  const knopf = (x, art, text) => `<button type="button" class="pb-knopf pb-knopf-umriss" data-fan="${esc(x.id)}" data-art="${art}" data-name="${esc(x.name)}">${text}</button>`;
  const ava = (x) => { if (x.k && !bildSpeicher[x.k]) delete bildSpeicher[x.k]; return `<span class="ava"${x.k ? ` data-pk="${esc(x.k)}"` : ''}>${esc((x.name || '?').charAt(0).toUpperCase())}</span>`; };   // fehlende Fotos neu fragen
  const zeile = (x) => `<li data-fan-zeile="${esc(x.id)}"><div class="fan-kopfzeile">${x.status === 'Offen' ? '' : ava(x)}<div><strong>${esc(x.name || 'Offener Code')}</strong>
      <span class="hinweis klein">${[x.status === 'Offen' ? 'gültig bis ' + tag(x.bis) : x.status === 'Gesperrt' ? 'gesperrt' : 'Fan seit ' + tag(x.seit), x.von ? 'eingeladen von ' + x.von : ''].filter(Boolean).map(esc).join(' · ')}</span></div></div>
      <span class="knopf-reihe">${!r.kannAendern ? '' : x.status === 'Offen' ? knopf(x, 'zurueckziehen', 'Zurückziehen') : x.status === 'Aktiv' ? knopf(x, 'sperren', 'Sperren') : obmann ? knopf(x, 'entsperren', 'Freigeben') : ''}${obmann && x.status !== 'Offen' ? knopf(x, 'loeschen', 'Löschen') : ''}</span></li>`;
  const fans = r.liste.filter((x) => x.status !== 'Offen'), offen = r.liste.filter((x) => x.status === 'Offen');
  // Eigene Fans: Köpfe mit Foto und Name (Basti 22.12.), Tipp zeigt Details und „Sperren“. Obmann: Liste mit einladender Person.
  ziel.innerHTML = !r.alle && r.liste.length ? `${fans.length ? `<div class="koepfe fan-koepfe">${fans.map((x) => `<button type="button" class="fan-kopf" data-fan-kopf="${esc(x.id)}" aria-expanded="false"><span class="pkopf${x.status === 'Gesperrt' ? ' pkopf-ab' : ''}">${ava(x)}<span class="fan-name">${esc(x.name)}</span></span></button>`).join('')}</div>` : '<p class="hinweis">Noch keine Fans von dir eingeladen.</p>'}
      <ul class="liste fan-liste" id="fanDetail"></ul>${offen.length ? `<details class="fan-offen"><summary>Offene Codes (${offen.length})</summary><ul class="liste fan-liste">${offen.map(zeile).join('')}</ul></details>` : ''}`
    : r.liste.length ? `<ul class="liste fan-liste">${r.liste.map(zeile).join('')}</ul>`
    : `<p class="hinweis">Noch keine Fans${r.alle ? '' : ' von dir eingeladen'}.</p>`;
  bilderLaden(ziel);
  const koepfe = Array.from(ziel.querySelectorAll('[data-fan-kopf]'));
  koepfe.forEach((k) => k.addEventListener('click', () => {
    const auf = k.getAttribute('aria-expanded') !== 'true';
    koepfe.forEach((x) => x.setAttribute('aria-expanded', String(auf && x === k)));
    $('fanDetail').innerHTML = auf ? zeile(fans.find((x) => x.id === k.dataset.fanKopf)) : '';
    if (auf) { bilderLaden($('fanDetail')); fanKnoepfe($('fanDetail')); }
  }));
  fanKnoepfe(ziel);
}
function fanKnoepfe(ziel) {
  ziel.querySelectorAll('[data-fan]').forEach((k) => k.addEventListener('click', async () => {
    const m = $('fanMeldung');
    if (k.dataset.art === 'loeschen' && !window.confirm(`Fan-Zugang von „${k.dataset.name}“ löschen?`)) return;
    k.disabled = true;
    const a = await api('fanStatus', { token: lesen(SPEICHER.token), id: k.dataset.fan, art: k.dataset.art });
    if (!$('fanMeldung')) return;
    m.textContent = a.text || (a.ok ? 'Gespeichert.' : 'Das hat nicht geklappt.'); m.classList.toggle('fehler', !a.ok);
    fanListeLaden();
  }));
}

// ── Instagram ──

function seiteInstagram() {
  return `<section class="karte insta-kopf"><span class="insta-knopf insta-gross" aria-hidden="true">${($('instaKnopf') || { innerHTML: '' }).innerHTML}</span>
      <div><h2>USC Eugendorf Volleyball</h2><p class="hinweis klein">@${INSTA_KONTO.replace(/_/g, "_<wbr>")}</p>
      <a class="pb-knopf" href="${INSTA_URL}" target="_blank" rel="noopener noreferrer">Auf Instagram folgen</a></div></section>
    <div id="instaEinrichtung"></div><div id="instaInhalt"><section class="karte"><p class="hinweis">Wird geladen …</p></section></div>`;
}
/** Beitragstext gliedern: kurze erste Zeile = Überschrift, Absätze, Hashtags am Ende klein und gesammelt, @Konten und #Themen farbig. */
function instaText(roh) {
  const zeilen = String(roh || '').replace(/\r/g, '').split('\n').map((z) => z.replace(/[\u200b\u2800]/g, '').trim()).map((z) => (/^[.\-–_•·*]+$/.test(z) ? '' : z));   // Punkte/Striche als Platzhalter für Leerzeilen
  const tags = [];
  while (zeilen.length && (!zeilen[zeilen.length - 1] || /^(#[\p{L}\p{N}_]+\s*)+$/u.test(zeilen[zeilen.length - 1]))) { const z = zeilen.pop(); if (z) tags.unshift(...z.match(/#[\p{L}\p{N}_]+/gu)); }
  while (zeilen.length && !zeilen[0]) zeilen.shift();
  const kopf = zeilen.length && zeilen[0].length <= 60 && (zeilen.length === 1 || !zeilen[1] || zeilen[0].length <= 40) ? zeilen.shift() : '';
  const absaetze = zeilen.join('\n').split(/\n{2,}/).map((a) => a.trim()).filter(Boolean);
  return { kopf, absaetze, tags: Array.from(new Set(tags)) };
}
const instaFarbig = (t) => esc(t).replace(/(^|[\s(])([#@][\p{L}\p{N}_.]*[\p{L}\p{N}_])/gu, '$1<span class="insta-tag">$2</span>');
/** 0.9.61 (Basti 23.12.): je Beitrag eine Nachrichtenblase, die Bild und Text umschließt, Instagram-Zeichen oben im Eck. Für den Reiter und die News. */
function instaBeitrag(x) {
  const zeichen = `<span class="insta-knopf insta-klein" aria-hidden="true">${($('instaKnopf') || { innerHTML: '' }).innerHTML}</span>`;
  const t = instaText(x.text), p = (l) => l.map((a) => `<p>${instaFarbig(a)}</p>`).join('');
  const ganz = p(t.absaetze) + (t.tags.length ? `<p class="insta-tags">${esc(t.tags.join(' '))}</p>` : '');
  const erster = t.absaetze[0] || '', kurz = erster.length > 170 ? erster.slice(0, 150).replace(/\s+\S*$/, '') + ' …' : erster;
  const lang = t.absaetze.length > 1 || kurz !== erster || t.tags.length > 0;
  const text = !lang ? ganz : `<details><summary>${kurz ? `<span>${instaFarbig(kurz)}</span> ` : ''}<span class="insta-mehr">mehr</span></summary>${ganz}</details>`;
  return `<div class="insta-blase">${zeichen}<div class="insta-rahmen">${x.id || x.art === 'Video' ? `<a class="insta-bild-link" href="${esc(x.link)}" target="_blank" rel="noopener noreferrer" aria-label="Beitrag vom ${esc(x.zeit)} auf Instagram ansehen">${x.id ? `<img class="insta-bild" data-insta="${esc(x.id)}" alt="" hidden>` : ''}<span class="insta-platz" aria-hidden="true">${x.art === 'Video' ? '▶' : ''}</span></a>` : ''}
      <div class="insta-text"><span class="insta-zeit">${esc(x.zeit)}${!x.art || x.art === 'Bild' ? '' : ' · ' + esc(x.art)}</span><strong class="insta-titel">${esc(t.kopf || x.titel || 'USC Eugendorf Volleyball')}</strong>
      ${text}<a class="insta-hin" href="${esc(x.link)}" target="_blank" rel="noopener noreferrer">Auf Instagram ansehen ↗</a></div></div></div>`;
}
async function instagramLaden() {
  const r = await api('instagram', { token: lesen(SPEICHER.token) }), ziel = $('instaInhalt');
  if (!ziel) return;
  if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
  if (!r.ok) { ziel.innerHTML = fehlerKarte(r.text || 'Nicht geladen.'); return; }
  const e = r.einrichtung;   // nur Ansicht Obmann
  $('instaEinrichtung').innerHTML = e && (!e.token || e.fehler) ? `<section class="karte karte-hinweis"><p class="hinweis">${e.token ? 'Der letzte Abruf hat nicht geklappt: ' + esc(e.fehler) : 'Die Verbindung zu Instagram ist noch nicht eingerichtet (Token fehlt).'}</p></section>` : '';
  ziel.className = r.beitraege.length ? 'insta-raster' : '';
  ziel.innerHTML = r.beitraege.length ? r.beitraege.map((x) => `<article class="insta-beitrag">${instaBeitrag({ id: x.bild ? x.id : '', art: x.art, link: x.link, zeit: datumText(x.zeit.slice(0, 10)), text: x.text })}</article>`).join('')
    : `<section class="karte"><p class="hinweis">Noch keine Beiträge in der App. Bis dahin findest du alles direkt auf Instagram.</p></section>`;
  instaBilderLaden(ziel);
}

const INSTA_BILDER = {};   // schon geladene Bilder dieser Sitzung
const INSTA_CACHE = 'usce-insta';   // bleibt am Gerät (sw.js lässt ihn beim Update stehen)

async function instaBild(id) {
  if (INSTA_BILDER[id]) return INSTA_BILDER[id];
  const schluessel = new URL('./insta-bild/' + id, location.href).href;
  let speicher = null;
  try { speicher = await caches.open(INSTA_CACHE); const da = await speicher.match(schluessel); if (da) return (INSTA_BILDER[id] = await da.text()); } catch (x) { speicher = null; }
  const r = await api('instaBild', { token: lesen(SPEICHER.token), id }, 60000);
  if (!r.ok || !/^data:image\//.test(r.bild || '')) return '';
  try { if (speicher) await speicher.put(schluessel, new Response(r.bild)); } catch (x) { /* Speicher voll: dann eben nur für jetzt */ }
  return (INSTA_BILDER[id] = r.bild);
}
/** Bilder erst laden, wenn sie in die Nähe des sichtbaren Bereichs kommen. */
function instaBilderLaden(ziel) {
  const bilder = Array.from(ziel.querySelectorAll('img[data-insta]'));
  const setze = async (el) => { const u = await instaBild(el.dataset.insta); if (u && el.isConnected) { el.src = u; el.hidden = false; el.parentElement.classList.add('da'); } };
  if (!('IntersectionObserver' in window)) { bilder.forEach(setze); return; }
  const io = new IntersectionObserver((l) => l.forEach((x) => { if (x.isIntersecting) { io.unobserve(x.target); setze(x.target.querySelector('img[data-insta]')); } }), { rootMargin: '400px' });
  bilder.forEach((el) => io.observe(el.parentElement));
}
