// ── 0.9.59 (Basti 23.12.): Ferienplan des Obmanns (Stapel Kalender) – lädt vor app.js ──
// Ferientrainings stehen im Tab Trainings (Name, Kader, Haupttrainer:in, Farbe), die Ferien im Tab Ferien. Hier legt der Obmann fest,
// wann und in welcher Halle sie stattfinden. Jeder Eintrag ist ein normaler Termin und steht damit auch in den Kalendern der Trainer:innen.

const FE_VON = 8 * 60, FE_BIS = 24 * 60, FE_PX = 0.9;   // 8–24 Uhr, Pixel je Minute
const FE_WT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const FE_TAG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
let feDaten = null, feFrisch = false, feWahl = '', feWoche = -1, feUnterwegs = 0, feNr = 0, feKette = Promise.resolve();

function seiteFerien() {
  return '<div id="ferienInhalt"><section class="karte"><p class="hinweis">Wird geladen …</p></section></div>';
}

function ferienLaden() {
  datenLaden('ferienplan', 'ferienplan', {}, (r, ausGeraet, fehler) => {
    if (!$('ferienInhalt')) return;
    if (!r) { if (!feDaten) $('ferienInhalt').innerHTML = fehlerKarte(fehler); else kurzMeldung(fehler, true); return; }
    if (feUnterwegs) return ferienZeichnen();   // gerade wird gespeichert: der eigene Stand ist neuer
    feDaten = r; feFrisch = !ausGeraet;
    const oeffnen = feFrisch && seitenZusatz ? r.termine.find((t) => t.id === seitenZusatz) : null;
    if (oeffnen) ferienHin(oeffnen.datum);
    ferienZeichnen();
    if (feFrisch && seitenZusatz) {   // Stift im Termin → gleich in den Block springen
      seitenZusatz = ''; history.replaceState(null, '', '#ferien');
      if (oeffnen) ferienAntippen(oeffnen); else kurzMeldung('Dieses Ferientraining gibt es nicht mehr.', true);
    }
  });
}

const feText = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const feTag = (iso) => { const d = new Date(iso + 'T12:00:00'); return `${FE_WT[d.getDay()]}. ${d.getDate()}.${d.getMonth() + 1}.`; };
const feFarbe = (t) => (/^#[0-9a-f]{6}$/i.test(t.farbe || '') ? t.farbe : kaderFarbe({ training: t.training, kader: t.kader }));

/** Tage dieser Ferien, nach Kalenderwochen (Mo–So) gruppiert. */
function ferienWochen(f) {
  const wochen = [];
  for (const d = new Date(f.von + 'T12:00:00'); isoVon(d) <= f.bis && wochen.length < 20; d.setDate(d.getDate() + 1)) {
    if (!wochen.length || d.getDay() === 1) wochen.push([]);
    wochen[wochen.length - 1].push(isoVon(d));
  }
  return wochen;
}
const ferienJetzt = () => feDaten.ferien.find((f) => f.von === feWahl) || feDaten.ferien[0];
/** Zeigt die Ferien und die Woche, in der dieser Tag liegt. */
function ferienHin(iso) {
  const f = feDaten.ferien.find((x) => iso >= x.von && iso <= x.bis);
  if (f) { feWahl = f.von; feWoche = ferienWochen(f).findIndex((w) => w.includes(iso)); }
}
/** 0.9.126 (Basti 27.12.): An Feiertagen gehen nur Ferientrainings für Erwachsenengruppen (feiertagOffen vom Server, wie appFeiertagOffen_). → Text, sonst ''. */
const ferienFeiertag = (f, v) => (f.feiertage[v.datum] && v.training && !v.feiertagOffen ? `${f.feiertage[v.datum]} ist ein Feiertag, da gehen nur Ferientrainings für Erwachsenengruppen.` : '');
const ferienFrei = (f, iso) => !f.feiertage[iso] && iso >= heuteIso();

/** Was diese Halle zu dieser Zeit sperrt ('' = frei). */
function ferienSperre(v) {
  const s = feDaten.sperren.find((x) => x.datum === v.datum && x.halle === v.halle && ((!x.von && !x.bis) || (minuten(v.beginn) < minuten(x.bis || '23:59') && minuten(v.ende) > minuten(x.von || '00:00'))));
  const h = feDaten.hallen.find((x) => x.halle === v.halle);
  return s ? `${h ? h.name : v.halle} ist gesperrt${s.von ? ` (${s.von}–${s.bis})` : ''}${s.grund ? ': ' + s.grund : ''}` : '';
}
/** Gleichzeitige Ferientrainings gehen nur mit anderem Kader, anderer Halle und anderen Trainer:innen (Basti 23.12.; wie appFerienKonflikt_) → Text, sonst ''. */
function ferienBelegt(v, id) {
  for (const t of ferienGleichzeitig(v, id)) {
    const was = `${t.training} (${t.beginn}–${t.ende})`;
    if (v.training && t.training === v.training && t.kader === v.kader) return `${was} ist zu dieser Zeit schon eingetragen. Weitere Trainer:innen gibt dort die Haupttrainerin bzw. der Haupttrainer im Termin an.`;
    if (v.haupt && (t.personen || [t.haupt]).includes(v.haupt)) return `${v.haupt} ist zu dieser Zeit schon bei ${was} eingeteilt.`;
    if (v.halle && t.halle === v.halle) return `In dieser Halle ist zu dieser Zeit schon ${was}.`;
  }
  return '';
}
const ferienGleichzeitig = (v, id) => feDaten.termine.filter((x) => x.id !== id && x.datum === v.datum && !terminAus(x) && minuten(x.beginn) < minuten(v.ende) && minuten(v.beginn) < minuten(x.ende));
/** Freier 2-Stunden-Platz am Tag, möglichst nah an 18 Uhr. */
function ferienPlatz(datum) {
  const l = []; for (let m = FE_VON; m <= FE_BIS - 120; m += 30) l.push(m);
  l.sort((x, y) => Math.abs(x - 1080) - Math.abs(y - 1080) || y - x);
  const m = l.find((x) => !ferienGleichzeitig({ datum, beginn: feText(x), ende: feText(x + 120) }).length);
  return m === undefined ? 1080 : m;
}
/** Gleichzeitig mit einem normalen Training dieselbe Halle oder dieselbe Haupttrainerin? Nur Hinweis, kein Verbot. */
function ferienUeberschneidung(v, id) {
  return feDaten.andere.filter((t) => t.id !== id && t.status === 'geplant' && t.datum === v.datum && minuten(t.beginn) < minuten(v.ende) && minuten(v.beginn) < minuten(t.ende))
    .flatMap((t) => [t.halle === v.halle ? `Gleiche Halle wie ${t.training} (${t.beginn}–${t.ende})` : '', v.haupt && t.haupt === v.haupt ? `${v.haupt} leitet gleichzeitig ${t.training}` : '']).filter(Boolean);
}

function ferienSpalte(f, iso) {
  const feiertag = f.feiertage[iso], alt = iso < heuteIso(), offen = !!feiertag && feDaten.vorlagen.some((v) => v.feiertagOffen), d = new Date(iso + 'T12:00:00');
  const liste = feDaten.termine.concat(feDaten.andere.map((t) => Object.assign({ anderes: true }, t))).filter((t) => t.datum === iso && minuten(t.beginn) != null)
    .sort((x, y) => minuten(x.beginn) - minuten(y.beginn));
  // Gleichzeitige Trainings teilen sich die Spalte
  let gruppe = [], ende = -1;
  const fertig = () => { const n = Math.max(1, ...gruppe.map((t) => t._bahn + 1)); gruppe.forEach((t) => { t._bahnen = n; }); };
  const bahnen = [];
  liste.forEach((t) => {
    const b = minuten(t.beginn), e = minuten(t.ende) || b + 120;
    if (b >= ende) { fertig(); gruppe = []; bahnen.length = 0; }
    let i = bahnen.findIndex((x) => x <= b);
    if (i < 0) i = bahnen.length;
    bahnen[i] = e; t._bahn = i; gruppe.push(t); ende = Math.max(ende, e);
  });
  fertig();
  const bloecke = liste.map((t) => {
    const b = Math.max(FE_VON, minuten(t.beginn)), e = Math.max(b + 30, minuten(t.ende) || b + 120), aus = terminAus(t), zu = !aus && ferienSperre(t);
    const stil = `--farbe:${feFarbe(t)};top:${(b - FE_VON) * FE_PX}px;height:${(e - b) * FE_PX - 2}px;left:${t._bahn * 100 / t._bahnen}%;width:${100 / t._bahnen}%`;
    const inhalt = `<strong>${zu ? '⚠️ ' : ''}${esc(t.training)}</strong><span>${esc(t.beginn)}–<wbr>${esc(t.ende)}</span><span>${esc(t.halle || t.ort)}</span><span>${esc(t.haupt)}</span>`;
    const name = `${t.training}, ${feTag(iso)} ${t.beginn} bis ${t.ende}${zu ? ', ' + zu : ''}${aus ? ', ' + t.status : ''}`;
    return t.anderes ? `<a class="wr-block fe-anderes" href="${terminLink(t)}" style="${stil}" aria-label="${esc(name)}">${inhalt}</a>`
      : `<button type="button" class="wr-block fe-block${aus ? ' tk-aus' : ''}${t.wartet ? ' fe-wartet' : ''}" data-fe="${esc(t.id)}" style="${stil}" aria-label="${esc(name)}">${inhalt}</button>`;
  }).join('');
  return `<div class="wr-spalte${iso === heuteIso() ? ' heute' : ''}${feiertag ? ' fe-feiertag' + (offen && !alt ? ' fe-offen' : '') : alt ? ' fe-vorbei' : ''}" data-iso="${iso}">
      <div class="wr-kopf">${FE_WT[d.getDay()]} ${d.getDate()}.</div>
      <div class="wr-flaeche"${(feiertag && !offen) || alt ? '' : ` data-fe-tag="${iso}"`} style="height:${(FE_BIS - FE_VON) * FE_PX}px">${feiertag ? `<span class="fe-name">${esc(feiertag)}</span>` : ''}${bloecke}</div></div>`;
}

function ferienZeichnen(zuTag) {
  const ziel = $('ferienInhalt'), r = feDaten;
  if (!ziel || !r) return;
  const altWisch = ziel.querySelector('.wr-wisch'), gleich = altWisch && altWisch.dataset.woche === feWahl + feWoche, links = gleich ? altWisch.scrollLeft : 0, oben = gleich ? altWisch.scrollTop : -1;
  const f = r.ferien.length ? ferienJetzt() : null;
  if (!f) { ziel.innerHTML = '<section class="karte"><h2>Ferienplan</h2><p class="hinweis">Keine kommenden Ferien eingetragen (Tab „Ferien“ in der Obmann-Datei).</p></section>'; return; }
  const wochen = ferienWochen(f);
  if (feWahl !== f.von || feWoche < 0 || feWoche >= wochen.length) {   // Start: laufende Woche, sonst die erste mit einem freien Tag
    feWahl = f.von;
    const i = wochen.findIndex((w) => w.some((iso) => ferienFrei(f, iso)));
    feWoche = Math.max(0, i);
  }
  const tage = wochen[feWoche], erster = new Date(tage[0] + 'T12:00:00'), letzter = tage[tage.length - 1];
  const stunden = [];
  for (let m = FE_VON; m < FE_BIS; m += 60) stunden.push(`<div class="wr-stunde" style="top:${(m - FE_VON) * FE_PX}px">${m / 60}:00</div>`);
  const offen = r.termine.filter((t) => t.datum >= f.von && t.datum <= f.bis && !terminAus(t)).length;
  ziel.innerHTML = `<section class="karte fe-karte">
      <div class="fe-kopf"><div><h2>Ferienplan</h2><p class="hinweis klein">${offen ? `${offen} Ferientraining${offen === 1 ? '' : 's'} geplant` : 'Noch nichts geplant'}</p></div>
        ${r.darf ? `<button type="button" class="pb-knopf fin-plusknopf" id="fePlus" aria-label="Ferientraining eintragen" title="Ferientraining eintragen"${feFrisch && r.vorlagen.length ? '' : ' disabled'}>${ikon('plus', 24)}</button>` : ''}</div>
      <label class="fe-wahl">Ferien<select id="feFerien">${r.ferien.map((x) => `<option value="${x.von}"${x === f ? ' selected' : ''}>${esc(x.name)} · ${esc(kurzDatum(x.von))}–${esc(kurzDatum(x.bis))}</option>`).join('')}</select></label>
      ${r.vorlagen.length ? '' : '<p class="hinweis warn-text">Im Tab „Trainings“ der Obmann-Datei steht kein Ferientraining (Name muss mit „Ferientraining“ beginnen).</p>'}
      ${blaetterLeiste(`KW ${kw(erster)} · ${esc(kurzDatum(tage[0]))} – ${esc(kurzDatum(letzter))}`, feWoche > 0, feWoche < wochen.length - 1)}
      <div class="wr-scroll wr-wisch fe-wisch" data-eigenes-wischen data-woche="${feWahl + feWoche}"><div class="wr-raster fe-raster" style="--tage:${tage.length};--sichtbar:${Math.min(3, tage.length)};--stunde:${60 * FE_PX}px">
        <div class="wr-zeiten"><div class="wr-kopf"></div><div class="wr-flaeche" style="height:${(FE_BIS - FE_VON) * FE_PX}px">${stunden.join('')}</div></div>${tage.map((iso) => ferienSpalte(f, iso)).join('')}</div></div>
      <p class="hinweis klein">${tage.length > 3 ? 'Seitlich wischen für weitere Tage · ' : ''}${r.darf ? '„+“ oder ein freies Feld antippen trägt ein Ferientraining ein · Block antippen zum Ändern · ' : ''}Graue Tage sind Feiertage${r.vorlagen.some((v) => v.feiertagOffen) ? ', dort gehen nur Erwachsenengruppen' : ''}</p>
      ${standZeile(r, !feFrisch)}</section>`;
  const wisch = ziel.querySelector('.fe-wisch');
  const spalte = zuTag ? wisch.querySelector(`[data-iso="${zuTag}"]`) : null, zeiten = wisch.querySelector('.wr-zeiten').offsetWidth;
  const heute = !altWisch ? wisch.querySelector('.wr-spalte.heute') : null;
  if (spalte) { const l = spalte.offsetLeft - zeiten; if (l < links || spalte.offsetLeft + spalte.offsetWidth > links + wisch.clientWidth) wisch.scrollLeft = l; else wisch.scrollLeft = links; }
  else wisch.scrollLeft = heute ? heute.offsetLeft - zeiten : links;
  // Höhe: beim Blättern ab dem ersten Eintrag der Woche (oder 8 Uhr), sonst dort bleiben, wo man war
  const frueh = Math.min(...r.termine.filter((t) => tage.includes(t.datum)).map((t) => minuten(t.beginn)));
  wisch.scrollTop = oben >= 0 ? oben : isFinite(frueh) ? (frueh - FE_VON - 60) * FE_PX : 0;
  $('feFerien').addEventListener('change', (e) => { feWahl = e.target.value; feWoche = -1; const x = ferienJetzt(); feWoche = Math.max(0, ferienWochen(x).findIndex((w) => w.some((iso) => ferienFrei(x, iso)))); ferienZeichnen(); });
  ziel.querySelectorAll('[data-blaettern]').forEach((k) => k.addEventListener('click', () => { feWoche += Number(k.dataset.blaettern); ferienZeichnen(); }));
  ziel.querySelectorAll('[data-fe]').forEach((k) => k.addEventListener('click', () => { const t = feDaten.termine.find((x) => x.id === k.dataset.fe); if (t) ferienAntippen(t); }));
  if (!r.darf || !feFrisch || !r.vorlagen.length) return;
  $('fePlus').addEventListener('click', () => {
    // der erste freie Tag, der gerade zu sehen ist – sonst der erste freie dieser Woche bzw. dieser Ferien
    const sicht = [...wisch.querySelectorAll('[data-fe-tag]')].filter((x) => { const s = x.parentElement; return s.offsetLeft - zeiten >= wisch.scrollLeft - 4 && s.offsetLeft + s.offsetWidth <= wisch.scrollLeft + wisch.clientWidth + 4; }).map((x) => x.dataset.feTag).filter((iso) => ferienFrei(f, iso));
    const tag = sicht[0] || tage.find((iso) => ferienFrei(f, iso)) || wochen.flat().find((iso) => ferienFrei(f, iso));
    if (!tag) { kurzMeldung('In diesen Ferien ist kein Tag mehr frei.', true); return; }
    const ab = ferienPlatz(tag);
    ferienDialog({ datum: tag, beginn: feText(ab), ende: feText(ab + 120) }, $('fePlus').getBoundingClientRect());
  });
  ziel.querySelectorAll('[data-fe-tag]').forEach((x) => x.addEventListener('click', (e) => {
    if (e.target !== x) return;
    const m = Math.max(FE_VON, Math.min(FE_BIS - 120, FE_VON + Math.floor((e.clientY - x.getBoundingClientRect().top) / FE_PX / 60) * 60));
    ferienDialog({ datum: x.dataset.feTag, beginn: feText(m), ende: feText(m + 120) }, { left: e.clientX - 20, top: e.clientY - 20, width: 40, height: 40 });
  }));
}

function ferienAntippen(t) {
  if (t.wartet) return;
  if (!feDaten.darf || !feFrisch || t.datum < heuteIso()) { location.hash = terminLink(t); return; }
  if (t.fest) { kurzMeldung('Hier ist schon eine Vertretung, ein 2. Trainer oder eine Assistenz eingetragen. Bitte zuerst im Termin entfernen.', true); return; }
  const k = document.querySelector(`[data-fe="${CSS.escape(t.id)}"]`);
  ferienDialog(t, k && k.getBoundingClientRect());
}

/** Der Block: erst hier alles festlegen, dann fliegt er an seinen Platz. t.id leer = neu; fehler = Meldung nach misslungenem Speichern. */
function ferienDialog(t, von, fehler) {
  const f = feDaten.ferien.find((x) => t.datum >= x.von && t.datum <= x.bis) || ferienJetzt(), neu = !t.id;
  const vorlagen = feDaten.vorlagen.slice();
  let wahl = vorlagen.findIndex((v) => v.training === t.training && v.kader === t.kader);
  if (wahl < 0 && t.training) { vorlagen.push({ training: t.training, kader: t.kader, farbe: t.farbe, haupt: t.haupt, halle: t.halle }); wahl = vorlagen.length - 1; }
  const doppelt = (v) => vorlagen.filter((x) => x.training === v.training).length > 1;
  const trainer = [...new Set(feDaten.trainer.concat(vorlagen.map((v) => v.haupt), t.haupt || []))].filter((n) => feDaten.trainer.includes(n) || n === t.haupt).sort((x, y) => x.localeCompare(y, 'de'));
  const opt = (wert, text, an, zu) => `<option value="${esc(wert)}"${an ? ' selected' : ''}${zu ? ' disabled' : ''}>${esc(text)}</option>`;
  const d = document.createElement('dialog');
  d.className = 'tb-dialog fe-dialog'; d.setAttribute('aria-label', neu ? 'Ferientraining eintragen' : 'Ferientraining ändern');
  d.innerHTML = `<form class="formular" id="formFerien" novalidate>
      <div class="fe-vorschau"><div><strong></strong><span></span><span></span></div><button type="button" class="fb-zu" aria-label="Schließen">✕</button></div>
      <label>Ferientraining <select name="training">${neu && wahl < 0 ? opt('', 'Bitte wählen …', true) : ''}${vorlagen.map((v, i) => opt(i, v.training + (doppelt(v) ? ` (${v.kader})` : ''), i === wahl)).join('')}</select></label>
      <p class="hinweis klein fe-kader"></p>
      <label>Tag <select name="datum">${ferienWochen(f).flat().filter((iso) => iso >= heuteIso()).map((iso) => opt(iso, datumText(iso) + (f.feiertage[iso] ? ' – ' + f.feiertage[iso] : ''), iso === t.datum, !!f.feiertage[iso] && !vorlagen.some((v) => v.feiertagOffen))).join('')}</select></label>
      ${neu ? serieFelder(f.bis, f.bis) : ''}
      <div class="feld-reihe"><label>Beginn <select name="beginn"></select></label><label>Ende <select name="ende"></select></label></div>
      <label>Halle <select name="halle">${t.halle ? '' : opt('', 'Bitte wählen …', true)}${feDaten.hallen.map((h) => opt(h.halle, h.name, h.halle === t.halle)).join('')}</select></label>
      <label>Haupttrainer:in <select name="haupt">${t.haupt ? '' : opt('', 'Bitte wählen …', true)}${trainer.map((n) => opt(n, n, n === t.haupt)).join('')}</select></label>
      <ul class="hinweis klein warn-text tb-hinweise fe-hinweise" aria-live="polite"></ul>
      ${!neu && terminAus(t) ? `<p class="hinweis klein warn-text">Dieses Training ist ${esc(t.status)}${t.grund ? ` (${esc(t.grund)})` : ''}. Speichern setzt es wieder auf „geplant“.</p>` : ''}
      <p class="meldung${fehler ? ' fehler' : ''}" role="status" aria-live="polite">${esc(fehler || '')}</p>
      <button type="submit" class="pb-knopf fe-speichern">${ikon(neu ? 'plus' : 'haken', 20)} ${neu ? 'Eintragen' : 'Speichern'}</button>
      ${neu ? '' : `<div class="fe-unten"><button type="button" class="pb-knopf pb-knopf-umriss" data-fe-weg>${ikon('weg', 18)} Löschen</button><a class="pb-knopf pb-knopf-umriss" href="${terminLink(t)}">${ikon('oeffnen', 18)} Termin öffnen</a></div>`}</form>`;
  document.body.appendChild(d);
  const fo = d.querySelector('form'), meld = fo.querySelector('.meldung'), kopf = d.querySelector('.fe-vorschau');
  const vorlage = () => (fo.training.value === '' ? null : vorlagen[Number(fo.training.value)]);
  const zeiten = (feld, ab, bis, wert) => {
    const l = []; for (let m = ab; m <= bis; m += 15) l.push(m);
    if (wert >= ab && wert <= bis && !l.includes(wert)) { l.push(wert); l.sort((x, y) => x - y); }
    feld.innerHTML = l.map((m) => opt(feText(m), feText(m), m === wert)).join('');
  };
  let dauer = Math.max(15, minuten(t.ende) - minuten(t.beginn));
  zeiten(fo.beginn, FE_VON, FE_BIS - 30, minuten(t.beginn));
  const endeNeu = () => { const b = minuten(fo.beginn.value); zeiten(fo.ende, b + 15, FE_BIS, Math.min(FE_BIS, b + dauer)); };
  endeNeu();
  const werte = () => { const v = vorlage() || {}; return { id: t.id || '', training: v.training || '', kader: v.kader || '', farbe: v.farbe || '', feiertagOffen: !!v.feiertagOffen, datum: fo.datum.value, beginn: fo.beginn.value, ende: fo.ende.value, halle: fo.halle.value, haupt: fo.haupt.value }; };
  // 0.9.73 (Basti 23.12.): Serie ab dem gewählten Tag, gleiche Zeit und Halle (seit 0.9.110 in allen Terminformularen, siehe serieBinden)
  const reihe = neu ? serieBinden(fo, { tag: () => fo.datum.value, max: f.bis, knopf: fo.querySelector('.fe-speichern'), wort: 'Trainings', neu: () => { meld.textContent = ''; zeigen(); }, grund: (datum) => {
    const x = Object.assign(werte(), { datum });
    return f.feiertage[datum] || (x.halle && ferienSperre(x) ? 'Halle gesperrt' : '') || (ferienBelegt(x) ? 'schon belegt' : '');
  } }) : null;
  const zeigen = () => {
    const v = werte(), s = reihe && reihe.zeigen(), belegt = s ? '' : ferienFeiertag(f, v) || ferienBelegt(v, t.id), zu = s ? '' : v.halle ? ferienSperre(v) : '';
    kopf.style.setProperty('--farbe', v.training ? feFarbe(v) : '#5b6470');
    const [name, wann, wo] = kopf.querySelectorAll('strong, span');
    name.textContent = v.training || 'Neues Ferientraining'; wann.textContent = `${s && s.frei.length > 1 ? `${s.frei.length}× ab ${feTag(s.frei[0])} · ` : v.datum ? feTag(v.datum) + ' · ' : ''}${v.beginn}–${v.ende}`;
    wo.textContent = [(feDaten.hallen.find((h) => h.halle === v.halle) || {}).name, v.haupt].filter(Boolean).join(' · ');
    fo.querySelector('.fe-kader').textContent = v.kader ? 'Kader: ' + v.kader : '';
    fo.querySelector('.fe-hinweise').innerHTML = (belegt ? [belegt] : zu ? [zu + ' – bitte andere Halle oder Zeit wählen.'] : !(v.halle || v.haupt) ? [] : s ? s.frei.flatMap((datum) => ferienUeberschneidung(Object.assign({}, v, { datum })).map((x) => `${feTag(datum)}: ${x}`)).slice(0, 4) : ferienUeberschneidung(v, t.id)).map((x) => `<li>${esc(x)}</li>`).join('');
  };
  fo.training.addEventListener('change', () => {   // Halle und Haupttrainer:in aus dem Tab Trainings vorschlagen
    const v = vorlage(); if (!v) return;
    if (v.halle && feDaten.hallen.some((h) => h.halle === v.halle)) fo.halle.value = v.halle;
    if (v.haupt && trainer.includes(v.haupt)) fo.haupt.value = v.haupt;
  });
  fo.beginn.addEventListener('change', endeNeu);
  fo.ende.addEventListener('change', () => { dauer = minuten(fo.ende.value) - minuten(fo.beginn.value); });
  fo.addEventListener('change', () => { if (!fo.querySelector('[data-fe-weg][data-sicher]')) meld.textContent = ''; zeigen(); });
  const zu = () => { if (d.open) d.close(); d.remove(); window.removeEventListener('hashchange', zu); };
  d.querySelector('.fb-zu').addEventListener('click', zu);
  d.addEventListener('cancel', (e) => { e.preventDefault(); zu(); });
  window.addEventListener('hashchange', zu);
  fo.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = werte(), fehlt = [[v.training, 'ein Ferientraining', 'training'], [v.datum, 'einen Tag', 'datum'], [v.halle, 'eine Halle', 'halle'], [v.haupt, 'Haupttrainerin oder Haupttrainer', 'haupt']].find((x) => !x[0]);
    if (fehlt) { meld.textContent = `Bitte ${fehlt[1]} wählen.`; meld.classList.add('fehler'); fo[fehlt[2]].focus(); return; }
    const s = reihe && reihe.tage();
    if (s) {
      if (s.fehler) { meld.textContent = s.fehler; meld.classList.add('fehler'); return; }
      const start = kopf.getBoundingClientRect();
      zu(); ferienSerieSpeichern(v, s.frei, start); return;
    }
    const belegt = ferienFeiertag(f, v) || ferienBelegt(v, t.id);
    if (belegt) { meld.textContent = belegt; meld.classList.add('fehler'); return; }
    if (ferienSperre(v)) { meld.textContent = 'Die Halle ist zu dieser Zeit gesperrt.'; meld.classList.add('fehler'); return; }
    const start = kopf.getBoundingClientRect();
    zu();
    ferienSpeichern(t, v, start);
  });
  const weg = d.querySelector('[data-fe-weg]');
  if (weg) weg.addEventListener('click', () => {
    if (!weg.dataset.sicher) { weg.dataset.sicher = '1'; weg.classList.remove('pb-knopf-umriss'); weg.classList.add('fe-rot'); weg.lastChild.textContent = ' Wirklich löschen?'; return; }
    zu(); ferienLoeschen(t);
  });
  zeigen();
  d.showModal();
  if (von && feBewegt() && d.animate) {   // der neue Block wächst aus dem „+“ bzw. aus dem angetippten Block
    const r = d.getBoundingClientRect();
    d.animate([{ transform: `translate(${von.left + von.width / 2 - r.left - r.width / 2}px, ${von.top + von.height / 2 - r.top - r.height / 2}px) scale(${Math.max(0.1, von.width / r.width)}, ${Math.max(0.08, von.height / r.height)})`, opacity: 0.4 },
      { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2, .8, .3, 1)' });
  }
}

const feBewegt = () => !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

/** Block vom Dialog an seinen Platz im Ferienplan fliegen lassen. */
function ferienFlug(id, von) {
  const ziel = document.querySelector(`[data-fe="${CSS.escape(id)}"]`);
  if (!ziel) return;
  const wisch = ziel.closest('.fe-wisch'), y = parseFloat(ziel.style.top), hoch = wisch.clientHeight - 26;
  if (y < wisch.scrollTop || y + ziel.offsetHeight > wisch.scrollTop + hoch) wisch.scrollTop = y - Math.max(10, (hoch - ziel.offsetHeight) / 2);
  const leiste = document.querySelector('#navi').getBoundingClientRect(), unten = leiste.top > innerHeight / 2 ? leiste.top : innerHeight, r0 = ziel.getBoundingClientRect();
  if (r0.top < 170 || r0.bottom > unten - 10) window.scrollBy(0, r0.bottom > unten - 10 ? r0.bottom - unten + 20 : r0.top - 180);
  if (!von || !feBewegt() || !ziel.animate) return;
  const r = ziel.getBoundingClientRect(), g = ziel.cloneNode(true);
  g.removeAttribute('data-fe'); g.setAttribute('aria-hidden', 'true'); g.classList.add('fe-flug'); g.classList.remove('fe-wartet');
  Object.assign(g.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
  document.body.appendChild(g); ziel.style.visibility = 'hidden';
  const dx = von.left + von.width / 2 - r.left - r.width / 2, dy = von.top + von.height / 2 - r.top - r.height / 2, sx = von.width / r.width, sy = von.height / r.height;
  const fertig = () => { g.remove(); ziel.style.visibility = ''; };
  g.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` }, { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 40}px) scale(${1 + (sx - 1) * 0.3}, ${1 + (sy - 1) * 0.3}) rotate(-3deg)`, offset: 0.5 }, { transform: 'none' }],
    { duration: 620, easing: 'cubic-bezier(.3, .1, .2, 1)' }).onfinish = fertig;
  setTimeout(fertig, 900);   // falls der Browser die Animation abbricht
}

/** Sofort zeigen, dahinter speichern; misslingt es, kommt der alte Stand zurück und der Block öffnet sich mit der Meldung. */
function ferienAuftrag(aendern, aktion, daten, danach) {
  aendern(); feUnterwegs++;
  feKette = feKette.then(async () => {
    const r = await api(aktion, Object.assign({ token: lesen(SPEICHER.token) }, daten()), 60000).catch(() => ({ ok: false }));
    feUnterwegs--;
    cacheVerwerfen('ferienplan', 'termine', 'termine-alle', 'termine-spieler');
    if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
    danach(r);
    if (r.ok && $('ferienInhalt') && $('seite').dataset.seite === 'ferien' && !feUnterwegs) ferienZeichnen();
  });
}

function ferienSpeichern(t, v, start) {
  const h = feDaten.hallen.find((x) => x.halle === v.halle), eintrag = Object.assign({}, v, { id: t.id || 'neu-' + (++feNr), ort: h ? h.name : v.halle, status: 'geplant', grund: '', wartet: true });
  const { farbe, ...senden } = v;
  ferienAuftrag(() => {
    feDaten.termine = feDaten.termine.filter((x) => x.id !== t.id).concat(eintrag);
    ferienHin(v.datum); ferienZeichnen(v.datum); ferienFlug(eintrag.id, start);
  }, 'ferienSpeichern', () => senden, (r) => {
    if (r.ok) { eintrag.id = r.id || eintrag.id; eintrag.wartet = false; kurzMeldung('✓ ' + r.text); return; }
    feDaten.termine = feDaten.termine.filter((x) => x !== eintrag).concat(t.id ? [t] : []);
    const text = r.text || 'Das hat nicht geklappt.';
    if ($('ferienInhalt') && !document.querySelector('dialog[open]')) { ferienZeichnen(); ferienDialog(Object.assign({}, v, { id: t.id, status: t.status || 'geplant', grund: t.grund || '' }), null, text); }
    else kurzMeldung('Ferientraining nicht gespeichert: ' + text, true);
  });
}

/** Serie: alle Blöcke stehen sofort im Plan; gespeichert wird in Teilen zu höchstens 10 Tagen (wie APP_SERIE_MAX). */
function ferienSerieSpeichern(v, tage, start) {
  const h = feDaten.hallen.find((x) => x.halle === v.halle), { farbe, id, datum, ...senden } = v, nicht = [], hinweise = [];
  const alle = tage.map((tag) => Object.assign({}, v, { datum: tag, id: 'neu-' + (++feNr), ort: h ? h.name : v.halle, status: 'geplant', grund: '', wartet: true }));
  let gut = 0, unklar = false;
  for (let i = 0; i < alle.length; i += 10) {
    const teil = alle.slice(i, i + 10);
    ferienAuftrag(() => {
      if (i) return;
      feDaten.termine = feDaten.termine.concat(alle);
      ferienHin(tage[0]); ferienZeichnen(tage[0]); ferienFlug(alle[0].id, start);
    }, 'ferienSerie', () => Object.assign({}, senden, { tage: teil.map((x) => x.datum) }), (r) => {
      if (!r.ok || !r.eintraege) unklar = unklar || r.text || 'Die Verbindung war unterbrochen.';
      teil.forEach((x) => {
        const e = ((r.ok && r.eintraege) || []).find((y) => y.datum === x.datum);
        if (e && e.ok) { gut++; x.id = e.id || x.id; x.wartet = false; return; }
        feDaten.termine = feDaten.termine.filter((y) => y !== x);
        nicht.push(feTag(x.datum) + (e && e.text ? ': ' + e.text : ''));
      });
      hinweise.push(...(r.hinweise || []));
      if (i + 10 < alle.length) return;
      if (nicht.length) kurzMeldung(`${gut} von ${alle.length} eingetragen. ${unklar || 'Nicht eingetragen: ' + nicht.join(' ')}`, true);
      else kurzMeldung(`✓ ${gut} ${gut === 1 ? 'Ferientraining' : 'Ferientrainings'} eingetragen.${hinweise.length ? ' ' + hinweise.join(' ') : ''}`);
      if (nicht.length && $('ferienInhalt') && $('seite').dataset.seite === 'ferien') { ferienZeichnen(); ferienLaden(); }   // zeigt, was wirklich im Sheet steht
    });
  }
}

function ferienLoeschen(t) {
  ferienAuftrag(() => { feDaten.termine = feDaten.termine.filter((x) => x.id !== t.id); ferienZeichnen(t.datum); }, 'ferienLoeschen', () => ({ id: t.id }), (r) => {
    if (r.ok) { kurzMeldung('✓ ' + r.text); return; }
    feDaten.termine = feDaten.termine.concat(t); ferienZeichnen(t.datum);
    kurzMeldung('Nicht gelöscht: ' + (r.text || 'Das hat nicht geklappt.'), true);
  });
}

// ── 0.9.110 (Basti 26.12.): „Wiederholen“ – ein Baustein für alle Formulare, die Termine anlegen ──
// Ferienplan, Mixed/Hobby, Sondertraining und Veranstaltung. NICHT bei Spieltagen und Teamevents, die sind immer einmalig (Basti).

/** Felder für das Formular. bis = Vorschlag für das Ende ('' = muss gewählt werden), max = letzter möglicher Tag. */
function serieFelder(bis, max) {
  return `<label class="fe-wdh">Wiederholen <select name="serie"><option value="">Nein, nur dieser Tag</option><option value="woche">Wöchentlich</option><option value="tage">Mehrere Wochentage</option></select></label>
      <div class="fe-wochentage" role="group" aria-label="Wochentage" hidden>${[1, 2, 3, 4, 5, 6, 0].map((w) => `<button type="button" class="pb-knopf pb-knopf-umriss" data-wt="${w}" aria-pressed="false">${FE_WT[w]}</button>`).join('')}</div>
      <label class="fe-bis" hidden>Wiederholen bis <input type="date" name="serieBis" max="${esc(max)}" value="${esc(bis)}"></label>
      <p class="hinweis klein fe-serie" aria-live="polite"></p>`;
}

/**
 * o: tag() = erster Tag, max = letzter möglicher Tag, grund(iso) = warum ein Tag ausgelassen wird ('' = frei), knopf + wort = Beschriftung „6 Trainings eintragen“, neu() nach einem Tipp auf einen Wochentag.
 * → tage(): null (keine Serie) oder { frei, aus: [{ datum, grund }], fehler }, zeigen(): dasselbe und alles neu beschriften.
 */
function serieBinden(fo, o) {
  let wochentage = new Set(), selbst = false;
  const wt = (iso) => new Date(iso + 'T12:00:00').getDay(), text = o.knopf.lastChild.textContent;
  const tage = () => {
    const art = fo.serie.value, ab = o.tag(), r = { frei: [], aus: [], fehler: '' };
    if (!art) return null;
    if (!ab) return Object.assign(r, { fehler: 'Bitte einen Tag wählen.' });
    if (!fo.serieBis.value) return Object.assign(r, { fehler: 'Bitte wählen, bis wann wiederholt wird.' });
    const an = art === 'woche' ? new Set([wt(ab)]) : wochentage, bis = fo.serieBis.value < o.max ? fo.serieBis.value : o.max;
    for (const d = new Date(ab + 'T12:00:00'); isoVon(d) <= bis; d.setDate(d.getDate() + 1)) {
      const datum = isoVon(d);
      if (!an.has(d.getDay())) continue;
      const grund = o.grund(datum);
      if (grund) r.aus.push({ datum, grund }); else r.frei.push(datum);
    }
    if (!r.frei.length) r.fehler = art === 'tage' && !wochentage.size ? 'Bitte mindestens einen Wochentag wählen.' : 'Bis dahin ist kein passender Tag frei.';
    return r;
  };
  const zeigen = () => {
    if (!selbst && o.tag()) wochentage = new Set([wt(o.tag())]);
    fo.querySelector('.fe-wochentage').hidden = fo.serie.value !== 'tage'; fo.querySelector('.fe-bis').hidden = !fo.serie.value;
    fo.serieBis.min = o.tag() || '';
    fo.querySelectorAll('[data-wt]').forEach((k) => { const an = wochentage.has(Number(k.dataset.wt)); k.setAttribute('aria-pressed', an); k.classList.toggle('pb-knopf-umriss', !an); });
    const s = tage(), n = s ? s.frei.length : 1;
    fo.querySelector('.fe-serie').textContent = !s ? '' : `${n ? `${n} ${n === 1 ? 'Termin' : 'Termine'}: ${n > 6 ? `${feTag(s.frei[0])} bis ${feTag(s.frei[n - 1])}` : s.frei.map(feTag).join(', ')}` : s.fehler}${s.aus.length ? ` · Ausgelassen: ${s.aus.map((x) => `${feTag(x.datum)} (${x.grund})`).join(', ')}` : ''}`;
    o.knopf.lastChild.textContent = s && n > 1 ? ` ${n} ${o.wort} eintragen` : text;
    return s;
  };
  fo.querySelectorAll('[data-wt]').forEach((k) => k.addEventListener('click', () => {
    const w = Number(k.dataset.wt); selbst = true;
    if (wochentage.has(w)) wochentage.delete(w); else wochentage.add(w);
    o.neu();
  }));
  return { tage, zeigen, wochentage: () => (fo.serie.value === 'woche' ? [wt(o.tag())] : [...wochentage]), bis: () => (fo.serieBis.value < o.max ? fo.serieBis.value : o.max) };
}

/** Serie speichern (art = mixed, sondertag, veranstaltung), in Teilen zu 5 Tagen. Ging gar nichts, bleibt das Formular offen; sonst folgt danach(). */
async function serieSpeichern(form, art, daten, tage, danach) {
  const m = form.querySelector('.meldung'), felder = [...form.querySelectorAll('button:not(.fb-zu), input, select, textarea')].filter((x) => !x.disabled), nicht = [];
  let gut = 0;
  felder.forEach((x) => { x.disabled = true; }); m.classList.remove('fehler');
  for (let i = 0; i < tage.length; i += 5) {
    const teil = tage.slice(i, i + 5);
    m.textContent = `Wird gespeichert … ${i} von ${tage.length}`;
    const r = await api('terminSerie', { token: lesen(SPEICHER.token), art, daten, tage: teil }, 90000).catch(() => ({ ok: false }));
    if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
    teil.forEach((datum) => {
      const e = ((r.ok && r.eintraege) || []).find((x) => x.datum === datum);
      if (e && e.ok) gut++; else nicht.push({ datum, text: (e && e.text) || r.text || 'Die Verbindung war unterbrochen, bitte im Kalender nachsehen.' });
    });
  }
  felder.forEach((x) => { x.disabled = false; });
  cacheVerwerfen('termine', 'termine-alle', 'termine-spieler', 'ferienplan', 'eingaben', 'prae');
  if (!gut) {
    const text = 'Nichts eingetragen. ' + nicht.slice(0, 3).map((x) => `${feTag(x.datum)}: ${x.text}`).join(' ');
    m.textContent = text; m.classList.add('fehler'); if (!form.isConnected) kurzMeldung(text, true);
    return;
  }
  m.textContent = '';
  danach();
  if (!nicht.length) { kurzMeldung(`✓ ${gut} ${gut === 1 ? 'Termin' : 'Termine'} eingetragen.`); return; }
  serieErgebnis(`${gut} von ${tage.length} eingetragen`, nicht, []);
}

/** Was bei einer Serie nicht ging (nicht: [{ datum, text }]) und was noch zu tun ist (hinweise). */
function serieErgebnis(titel, nicht, hinweise) {
  const d = document.createElement('dialog');
  d.className = 'tb-dialog fe-dialog serie-ergebnis'; d.setAttribute('aria-label', 'Serie eingetragen');
  d.innerHTML = `<div class="formular"><h2>${esc(titel)}</h2>${nicht.length ? `<p>Diese Tage gingen nicht:</p>
      <ul>${nicht.map((x) => `<li><strong>${esc(feTag(x.datum))}</strong> ${esc(x.text)}</li>`).join('')}</ul>` : ''}${hinweise.length ? `<p>Bitte beachten:</p><ul>${hinweise.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      <button type="button" class="pb-knopf fe-speichern">Verstanden</button></div>`;
  document.body.appendChild(d);
  d.addEventListener('close', () => d.remove()); d.querySelector('button').addEventListener('click', () => d.close());
  d.showModal();
}

// ── „+ Termin“: Trainings im Standardkalender selbst anlegen (0.9.60 Mixed, 0.9.108 alle Trainer:innen und der Obmann, 0.9.112 alle Kader aus dem Tab Trainings) ──
// Einzelner Termin: bei bezahlten Kadern kommen die Stunden in die PRAE. Serie: eine neue Zeile im Tab Trainings, in den Ferien entfällt sie wie jedes Training.
// Wer das darf, sagt der Server: Dann enthält die Antwort „termine“ das Feld mixed { vorlagen, trainer, hallen, feiertage, bis }.
// Aufbau wie beim Teamevent: oben was, dann Tag, Zeit, Ort, unten die Kader zum Anhaken.

/** 0.9.116 (Basti 27.12.): Kader aus verschiedenen Trainings gemeinsam. → { v: Training, das zählt, frei, bezahlt }. Gleiche Regel wie appMixedKombi_ (Verein.gs). */
function mxKombi(vorlagen, v, kader) {
  const je = kader.map((k) => { if (v.kader.includes(k)) return v; const l = vorlagen.filter((x) => x.kader.includes(k)); return l.find((x) => x.frei) || l.find((x) => x.bezahlt) || l[0]; }).filter(Boolean);
  if (!je.length) return { v, frei: !!v.frei, bezahlt: !!v.bezahlt };
  const bezahlt = je.find((x) => x.bezahlt), fest = je.find((x) => !x.frei);
  return { v: bezahlt && !v.bezahlt ? bezahlt : fest && v.frei ? fest : v, frei: !fest, bezahlt: !!bezahlt };
}

/** t = Training zum Ändern oder null (neu), r = Antwort „termine“, tag = vorgeschlagener Tag. */
function mixedDialog(t, r, tag) {
  const m = r.mixed, neu = !t, opt = (wert, text, an) => `<option value="${esc(wert)}"${an ? ' selected' : ''}>${esc(text)}</option>`;
  const heute = heuteIso(), alleKader = [...new Set(m.vorlagen.flatMap((v) => v.kader))];
  const kaderT = t ? String(t.kader || '').split(',').map((x) => x.trim()).filter(Boolean) : ((r.auswahl && r.auswahl.kader) || []).filter((k) => alleKader.includes(k));
  const start = Math.max(0, m.vorlagen.findIndex((v) => (t ? v.training === t.training : v.kader.includes(kaderT[0]))));
  const ich = m.trainer.includes(benutzer.name) ? benutzer.name : '', vorschlag = (v) => (v.weitere ? v.haupt : ich || (v.frei ? '' : v.haupt));   // Hobby Kraiwiesen: Verantwortliche aus dem Tab Trainings
  const haupt = t ? t.haupt : vorschlag(m.vorlagen[start]), halle = t ? t.halle : m.vorlagen[start].halle;
  // 0.9.111 (Basti 27.12.): „Trainer:innen“ mit Schlüssel zum Anhaken. Ist jemand angehakt, gibt es statt der Haupttrainer:in nur diese; bei Hobby Kraiwiesen immer
  const keys = (v) => (v.weitere ? [v.haupt, ...v.weitere].filter(Boolean) : []), keysT = t ? (!m.vorlagen[start].frei ? [t.zweit].concat(t.assistenz || []).filter(Boolean) : t.spielerTraining ? (t.trainer || []).map((x) => x.name) : []) : keys(m.vorlagen[start]);
  const trainer = [...new Set(m.trainer.concat(haupt || [], keysT))];
  const d = document.createElement('dialog');
  d.className = 'tb-dialog fe-dialog'; d.setAttribute('aria-label', neu ? 'Training eintragen' : 'Training ändern');
  d.innerHTML = `<form class="formular" id="formMixed" novalidate>
      <div class="fe-vorschau"><div><strong></strong><span></span><span></span></div><button type="button" class="fb-zu" aria-label="Schließen">✕</button></div>
      <label>Training <select name="training">${m.vorlagen.map((v, i) => opt(i, v.training, i === start)).join('')}</select></label>
      <label>Tag <input type="date" name="datum" min="${heute}" max="${esc(m.bis)}" value="${esc(t ? t.datum : tag && tag >= heute && tag <= m.bis ? tag : '')}"></label>
      ${neu ? serieFelder('', m.bis) : ''}
      <div class="feld-reihe"><label>Beginn <input type="time" name="beginn" value="${esc(t ? t.beginn : '20:00')}"></label>
        <label>Ende <input type="time" name="ende" value="${esc(t ? t.ende.replace('24:00', '00:00') : '22:00')}"></label></div>
      <label>Halle <select name="halle">${halle ? '' : opt('', 'Bitte wählen …', true)}${m.hallen.map((h) => opt(h.halle, h.name, h.halle === halle)).join('')}</select></label>
      <fieldset class="te-kader mx-keys"><legend></legend>
        <div class="auswahl-gitter">${trainer.map((n) => `<label class="auswahl"><input type="checkbox" name="person" value="${esc(n)}"${keysT.includes(n) ? ' checked' : ''}> ${esc(n)}</label>`).join('')}</div>
        <p class="hinweis klein mx-keys-text"></p></fieldset>
      <label class="mx-haupt-zeile">Haupttrainer:in <select name="haupt">${haupt ? '' : opt('', 'Bitte wählen …', true)}${trainer.map((n) => opt(n, n, n === haupt)).join('')}</select></label>
      ${neu || !m.vorlagen[start].frei ? '' : `<label class="auswahl mx-alle"><input type="checkbox" name="alle"> <span>Auch bei allen anderen kommenden Terminen am ${esc(FE_TAG[new Date(t.datum + 'T12:00:00').getDay()])}, ${esc(t.beginn)}–${esc(t.ende)} Uhr eintragen (gleiche Halle, gleicher Kader)</span></label>`}
      <fieldset class="te-kader"><legend>Für welche Kader? <span class="hinweis klein">Mehrere möglich</span></legend>
        <div class="auswahl-gitter">${alleKader.map((k) => `<label class="auswahl"><input type="checkbox" name="kader" value="${esc(k)}"${kaderT.includes(k) && (t || m.vorlagen[start].kader.includes(k)) ? ' checked' : ''}> ${esc(k)}</label>`).join('')}</div></fieldset>
      <p class="hinweis klein mx-info"></p>
      <p class="hinweis klein">Ferientrainings vom Obmann haben Vorrang. Ist die Halle schon belegt oder jemand gleichzeitig eingeteilt, sagt es die App beim Speichern.</p>
      ${!neu && terminAus(t) ? `<p class="hinweis klein warn-text">Dieses Training ist ${esc(t.status)}${t.grund ? ` (${esc(t.grund)})` : ''}. Speichern setzt es wieder auf „geplant“.</p>` : ''}
      <p class="meldung" role="status" aria-live="polite"></p>
      <p class="mx-anfrage" hidden>Der Obmann prüft und bestätigt diesen Termin. Bitte frag vorher bei ihm nach, ob die Halle frei ist. Bis zur Bestätigung steht er grau im Kalender.</p>
      <button type="submit" class="pb-knopf fe-speichern">${ikon(neu ? 'plus' : 'haken', 20)} ${neu ? 'Eintragen' : 'Speichern'}</button>
      ${neu ? '' : `<div class="fe-unten mx-unten"><button type="button" class="pb-knopf pb-knopf-umriss" data-mx-weg>${ikon('weg', 18)} Löschen</button></div>`}</form>`;
  document.body.appendChild(d);
  const fo = d.querySelector('form'), meld = fo.querySelector('.meldung'), kopf = d.querySelector('.fe-vorschau'), gewaehltesTraining = () => m.vorlagen[Number(fo.training.value)];
  const kaesten = [...fo.querySelectorAll('input[name=kader]')], gewaehlt = () => kaesten.filter((x) => x.checked).map((x) => x.value);
  const vorlage = () => { const v = gewaehltesTraining(), k = mxKombi(m.vorlagen, v, gewaehlt()); return Object.assign({}, v, { frei: k.frei, bezahlt: k.bezahlt }); };   // Regeln der angehakten Kader
  const endeMin = () => minuten(fo.ende.value) || (fo.ende.value ? FE_BIS : 0);   // 00:00 = Mitternacht
  const personen = [...fo.querySelectorAll('input[name=person]')], mitKey = () => personen.filter((x) => x.checked && (vorlage().frei || x.value !== fo.haupt.value)).map((x) => x.value);
  const ferien = (iso) => { const f = (m.ferien || []).find((x) => iso >= x.von && iso <= x.bis); return f ? f.name : ''; };
  let hauptSelbst = !neu, keysSelbst = !neu, dauer = t ? Math.max(15, endeMin() - minuten(t.beginn)) : 120;
  const gesperrt = (iso) => (r.sperren || []).some((x) => x.datum === iso && x.halle === fo.halle.value && ((!x.von && !x.bis) || (minuten(fo.beginn.value) < minuten(x.bis || '23:59') && endeMin() > minuten(x.von || '00:00'))));
  const reihe = neu ? serieBinden(fo, { tag: () => fo.datum.value, max: m.bis, knopf: fo.querySelector('.fe-speichern'), wort: 'Trainings', neu: () => pruefen(), grund: (iso) => ferien(iso) || m.feiertage[iso] || (gesperrt(iso) ? 'Halle gesperrt' : '') }) : null;
  const zeigen = () => {
    const s = reihe && reihe.zeigen(), v = vorlage(), h = m.hallen.find((x) => x.halle === fo.halle.value), [name, wann, wo] = kopf.querySelectorAll('strong, span');
    kopf.style.setProperty('--farbe', kaderFarbe({ training: v.training, kader: gewaehlt().join(', ') || v.kader.join(', ') }));
    name.textContent = v.training; wann.textContent = [s && s.frei.length > 1 ? `${s.frei.length}× ab ${feTag(s.frei[0])}` : fo.datum.value ? feTag(fo.datum.value) : 'Tag wählen', fo.beginn.value && fo.ende.value && `${fo.beginn.value}–${fo.ende.value}`].filter(Boolean).join(' · ');
    wo.textContent = [gewaehlt().join(', '), h && h.name, !v.frei ? [fo.haupt.value, ...mitKey()].filter(Boolean).join(', ') : mitKey().length ? `🔑 ${mitKey().join(', ')}` : v.weitere ? '' : fo.haupt.value].filter(Boolean).join(' · ');
    fo.querySelector('.mx-haupt-zeile').hidden = !!(v.frei && (v.weitere || mitKey().length));
    const hz = fo.querySelector('.mx-haupt-zeile'), kz = fo.querySelector('.mx-keys');   // bezahlte Kader: Haupttrainer:in zuerst
    if (!v.frei && kz.nextElementSibling === hz) kz.before(hz); else if (v.frei && kz.previousElementSibling === hz) kz.after(hz);
    fo.querySelector('.mx-keys legend').textContent = v.frei ? 'Trainer:innen 🔑' : 'Weitere Trainer:innen';
    personen.forEach((x) => { x.closest('label').hidden = !v.frei && x.value === fo.haupt.value; });
    const fragt = !!(m.fragen && (v.bezahlt || (reihe && fo.serie.value))), sp = fo.querySelector('.fe-speichern');   // 0.9.113: geht zuerst an den Obmann
    fo.querySelector('.mx-anfrage').hidden = !fragt;
    if (fragt) sp.lastChild.textContent = ' Beim Obmann anfragen'; else if (!s || s.frei.length < 2) sp.lastChild.textContent = neu ? ' Eintragen' : ' Speichern';
    fo.querySelector('.mx-info').textContent = [reihe && fo.serie.value && 'Eine Serie kommt als neue Zeile in den Tab „Trainings“ des Obmanns. In den Ferien und an Feiertagen entfällt sie.', v.bezahlt && 'Die Stunden kommen in die PRAE der Trainer:innen.'].filter(Boolean).join(' ');
    fo.querySelector('.mx-keys-text').textContent = !v.frei ? 'Freiwillig: wer noch mittrainiert (2. Trainer:in, Assistenz).' : v.weitere ? 'Wer hat den Hallenschlüssel? Eine oder mehrere Personen anhaken.' : 'Wer hat den Hallenschlüssel? Sind hier Personen angehakt, stehen sie statt der Haupttrainer:in im Termin.';
  };
  /** Nach dem Wechsel des Trainings: nur passende Kader bleiben angehakt, Halle und Verantwortliche aus dem Tab Trainings. */
  const anpassen = () => { const k = mxKombi(m.vorlagen, gewaehltesTraining(), gewaehlt()), i = m.vorlagen.indexOf(k.v); if (i === Number(fo.training.value)) return false; fo.training.value = i; return true; };   // z. B. U13 zu Mixed dazu: gilt als Training der U13
  let kombiniert = gewaehlt().some((k) => !gewaehltesTraining().kader.includes(k));   // Kader aus mehreren Trainings: bleiben beim Wechsel des Trainings angehakt
  const angleichen = () => {
    const v = vorlage();
    if (!kombiniert) kaesten.forEach((x) => { if (!v.kader.includes(x.value)) x.checked = false; });
    if (v.kader.length === 1) kaesten.forEach((x) => { if (x.value === v.kader[0]) x.checked = true; });
    anpassen(); kombiniert = gewaehlt().some((k) => !gewaehltesTraining().kader.includes(k));
    if (v.halle) fo.halle.value = v.halle;
    if (!hauptSelbst && vorschlag(v)) fo.haupt.value = vorschlag(v);
    if (!keysSelbst) personen.forEach((x) => { x.checked = keys(v).includes(x.value); });
  };
  if (m.vorlagen[start].kader.length === 1) kaesten.forEach((x) => { if (x.value === m.vorlagen[start].kader[0]) x.checked = true; });
  zeigen();
  fo.training.addEventListener('change', angleichen);
  kaesten.forEach((x) => x.addEventListener('change', () => {
    const an = gewaehlt();
    if (x.checked && an.length === 1 && !gewaehltesTraining().kader.includes(x.value)) { kombiniert = false; fo.training.value = m.vorlagen.findIndex((v) => v.kader.includes(x.value)); angleichen(); return; }   // erster Kader: sein Training
    const eigener = an.some((k) => gewaehltesTraining().kader.includes(k));
    if (an.length && !eigener) fo.training.value = m.vorlagen.findIndex((v) => v.kader.includes(an[0]));   // letzter Kader des Trainings abgehakt
    if (anpassen() || (an.length && !eigener)) { if (!hauptSelbst && vorschlag(gewaehltesTraining())) fo.haupt.value = vorschlag(gewaehltesTraining()); if (!keysSelbst) personen.forEach((y) => { y.checked = keys(gewaehltesTraining()).includes(y.value); }); }   // Halle und Zeit bleiben
    kombiniert = an.some((k) => !gewaehltesTraining().kader.includes(k));
  }));
  fo.haupt.addEventListener('change', () => { hauptSelbst = true; });
  personen.forEach((x) => x.addEventListener('change', () => { keysSelbst = true; }));
  fo.beginn.addEventListener('change', () => { if (fo.beginn.value) fo.ende.value = feText(Math.min(FE_BIS, minuten(fo.beginn.value) + dauer)).replace('24:00', '00:00'); });
  fo.ende.addEventListener('change', () => { const n = endeMin() - minuten(fo.beginn.value); if (n > 0) dauer = n; });
  const feiertagOffen = () => gewaehlt().length > 0 && gewaehlt().every((k) => (m.feiertagOffen || []).includes(k));   // 0.9.126 (Basti 27.12.): wie appFeiertagOffen_ in Verein.gs
  const feiertag = () => (reihe && fo.serie.value ? '' : m.feiertage[fo.datum.value] ? !feiertagOffen() && `${m.feiertage[fo.datum.value]} ist ein Feiertag, da gehen nur Termine für Erwachsenengruppen.`
    : !vorlage().frei && ferien(fo.datum.value) && `Da sind ${ferien(fo.datum.value)}. In den Ferien trägt der Obmann Ferientrainings ein.`);   // 0.9.128: Feiertag geht vor Ferien
  const pruefen = () => { meld.textContent = feiertag() || ''; meld.classList.toggle('fehler', !!feiertag()); zeigen(); };
  fo.addEventListener('input', pruefen); fo.addEventListener('change', pruefen);
  const zu = () => { if (d.open) d.close(); d.remove(); window.removeEventListener('hashchange', zu); };
  d.querySelector('.fb-zu').addEventListener('click', zu);
  d.addEventListener('cancel', (e) => { e.preventDefault(); zu(); });
  window.addEventListener('hashchange', zu);
  const fehler = (text, feld) => { meld.textContent = text; meld.classList.add('fehler'); if (feld) feld.focus(); };
  const senden = async (aktion, daten) => {
    const knoepfe = fo.querySelectorAll('button:not(.fb-zu)');
    knoepfe.forEach((k) => { k.disabled = true; }); meld.classList.remove('fehler'); meld.textContent = 'Wird gespeichert …';
    const x = await api(aktion, Object.assign({ token: lesen(SPEICHER.token) }, daten), 60000).catch(() => ({ ok: false }));
    if (x.fehler === 'SITZUNG') { zu(); sitzungBeenden(x.text); return; }
    if (!x.ok) {
      const text = x.text || 'Das hat nicht geklappt.';
      if (d.isConnected) { knoepfe.forEach((k) => { k.disabled = false; }); fehler(text); } else kurzMeldung('Nicht gespeichert: ' + text, true);
      return;
    }
    cacheVerwerfen('termine', 'termine-alle', 'termine-spieler', 'ferienplan', 'eingaben', 'prae');
    if (x.anfrage) {
      zu(); if ($('seite').dataset.seite === 'termine') termineStill();
      if ((x.nicht || []).length) serieErgebnis(x.text, x.nicht, []); else kurzMeldung('✓ ' + x.text);
      return;
    }
    if (aktion === 'reiheAnlegen') {
      zu(); nachher(x.erster);
      if ((x.nicht || []).length || (x.hinweise || []).length) serieErgebnis(x.text, x.nicht || [], x.hinweise || []); else kurzMeldung('✓ ' + x.text);
      return;
    }
    zu(); kurzMeldung('✓ ' + x.text);
    if ($('seite').dataset.seite !== 'termine') return;
    if (t && seitenZusatz === t.id && (aktion === 'mixedLoeschen' || x.id !== t.id)) location.hash = '#termine' + (aktion === 'mixedLoeschen' ? '' : '/' + encodeURIComponent(x.id));   // Verschieben ändert die ID
    else nachher(daten.datum);
  };
  /** Liegt der (erste) Tag hinter dem geladenen Zeitraum, die ganze Saison holen. */
  const nachher = (datum) => {
    if ($('seite').dataset.seite !== 'termine') return;
    if (datum && r.bis && datum > r.bis && !terminVoll) vollLaden(); else termineStill();
  };
  fo.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!fo.datum.value) { fehler('Bitte einen Tag wählen.', fo.datum); return; }
    if (feiertag()) { fehler(feiertag(), fo.datum); return; }
    if (!fo.beginn.value || !fo.ende.value) { fehler('Bitte Beginn und Ende angeben.', fo.beginn.value ? fo.ende : fo.beginn); return; }
    if (endeMin() <= minuten(fo.beginn.value)) { fehler('Das Ende muss nach dem Beginn liegen.', fo.ende); return; }
    if (!fo.halle.value) { fehler('Bitte eine Halle wählen.', fo.halle); return; }
    if (vorlage().weitere && !mitKey().length) { fehler('Bitte mindestens eine Person mit Schlüssel anhaken.', personen[0]); return; }
    if ((!vorlage().frei || !mitKey().length) && !fo.haupt.value) { fehler(vorlage().frei ? 'Bitte Trainer:innen mit Schlüssel anhaken oder Haupttrainerin bzw. Haupttrainer wählen.' : 'Bitte die Haupttrainerin oder den Haupttrainer wählen.', fo.haupt); return; }
    if (!gewaehlt().length) { fehler('Bitte mindestens einen Kader wählen.'); return; }
    const werte = { training: vorlage().training, kader: gewaehlt(), beginn: fo.beginn.value, ende: fo.ende.value, halle: fo.halle.value, haupt: (vorlage().frei && mitKey()[0]) || fo.haupt.value, personen: mitKey() }, s = reihe && reihe.tage();
    if (s) {
      if (s.fehler) { fehler(s.fehler, fo.serieBis.value ? null : fo.serieBis); return; }
      senden('reiheAnlegen', Object.assign({ von: fo.datum.value, bis: reihe.bis(), wochentage: reihe.wochentage() }, werte)); return;
    }
    senden('mixedSpeichern', Object.assign({ id: t ? t.id : '', datum: fo.datum.value }, werte, !neu && fo.alle && fo.alle.checked ? { alle: true } : {}));
  });
  const weg = d.querySelector('[data-mx-weg]');
  if (weg) weg.addEventListener('click', () => {
    if (!weg.dataset.sicher) { weg.dataset.sicher = '1'; weg.classList.remove('pb-knopf-umriss'); weg.classList.add('fe-rot'); weg.lastChild.textContent = ' Wirklich löschen?'; return; }
    senden('mixedLoeschen', { id: t.id });
  });
  d.showModal();
}

// ── 0.9.120 (Basti 27.12.): „+ Termin“ fragt zuerst: Training oder Spieltag ──

/** Was darf die Person hier anlegen? [Kürzel, Symbol, Name, öffnen(Tag)] – 0.9.133: Teamevent gehört dazu, ein Knopf für alles. */
function terminArten(r) {
  const training = r.mixed && r.mixed.vorlagen.length;
  return [training && ['training', 'uhr', 'Training', (tag) => mixedDialog(null, r, tag)],
    training && r.spieltag && ['spieltag', 'pokal', 'Spieltag', (tag) => spieltagDialog(null, r.spieltag, tag, spieltagFertig(r, ''))],
    r.teamevent && (r.kaderListe || []).length && ['teamevent', 'gruppe', 'Teamevent', (tag) => teameventDialog(null, r, tag)]].filter(Boolean);
}

function terminArtDialog(r, tag) {
  const arten = terminArten(r);
  if (arten.length < 2) { if (arten.length) arten[0][3](tag); return; }
  const d = document.createElement('dialog');
  d.className = 'tb-dialog fe-dialog art-dialog'; d.setAttribute('aria-label', 'Neuer Termin');
  d.innerHTML = `<div class="formular"><div class="art-kopf"><h2>Neuer Termin</h2><button type="button" class="fb-zu" aria-label="Schließen">✕</button></div>
      <div class="art-wahl">${arten.map((a) => `<button type="button" class="pb-knopf" data-art="${a[0]}">${ikon(a[1], 24)}<span>${a[2]}</span></button>`).join('')}</div></div>`;
  document.body.appendChild(d);
  const zu = () => { if (d.open) d.close(); d.remove(); window.removeEventListener('hashchange', zu); };
  d.querySelector('.fb-zu').addEventListener('click', zu);
  d.addEventListener('cancel', (e) => { e.preventDefault(); zu(); });
  window.addEventListener('hashchange', zu);
  d.querySelectorAll('[data-art]').forEach((k) => k.addEventListener('click', () => { zu(); arten.find((a) => a[0] === k.dataset.art)[3](tag); }));
  d.showModal();
}

/** Nach dem Speichern im Reiter Termine: neu laden, beim Verschieben oder Löschen des offenen Spieltags mitgehen. */
function spieltagFertig(r, offen) {
  return (x, datum) => {
    if ($('seite').dataset.seite !== 'termine') return;
    if (offen && seitenZusatz === offen && !x.anfrage) { const id = x.termin && x.kader.includes(offen.split('|').slice(2).join('|')) ? `T|${datum}|${offen.split('|').slice(2).join('|')}` : ''; if (id !== offen) location.hash = '#termine' + (id ? '/' + encodeURIComponent(id) : ''); }
    if (datum && r.bis && datum > r.bis && !terminVoll) vollLaden(); else termineStill();
  };
}

/**
 * Spieltag eintragen oder ändern, immer einmalig (Basti). x = Eintrag aus dem Tab „App-Spieltage“ oder null, wahl = { kader, orte, fragen, bis },
 * tag = vorgeschlagener Tag, fertig(antwort, datum) nach dem Speichern oder Löschen.
 */
function spieltagDialog(x, wahl, tag, fertig) {
  const neu = !x, heute = heuteIso(), HEIM = { VSE: 'VS Eugendorf', MSE: 'MS Eugendorf' }, kader = [...new Set(wahl.kader.concat(x ? x.kader : []))];
  const heimHalle = x && (/\b(MS|Mittelschule)\s*Eugendorf\b|\bMSE\b/i.test(x.ort) ? 'MSE' : /\b(VS|Volksschule)\s*Eugendorf\b|\bVSE\b/i.test(x.ort) ? 'VSE' : ''), aus = !!(x && !heimHalle);
  const [, treffZeit = '', treffWo = ''] = /^(?:(\d{1,2}:\d{2})(?:, )?)?(.*)$/.exec(x ? x.treffpunkt || '' : '') || [];
  const d = document.createElement('dialog');
  d.className = 'tb-dialog fe-dialog'; d.setAttribute('aria-label', neu ? 'Spieltag eintragen' : 'Spieltag ändern');
  d.innerHTML = `<form class="formular" id="formSpieltag" novalidate>
      <div class="fe-vorschau"><div><strong></strong><span></span><span></span></div><button type="button" class="fb-zu" aria-label="Schließen">✕</button></div>
      <label>Tag <input type="date" name="datum" min="${heute}" max="${esc(wahl.bis)}" value="${esc(x ? x.datum : tag && tag >= heute && tag <= wahl.bis ? tag : '')}"></label>
      <fieldset class="te-kader sp-ort"><legend>Wo wird gespielt?</legend>
        <div class="sp-arten">${[['heim', 'Heimspiel'], ['aus', 'Auswärts']].map(([w, t]) => `<label class="pb-knopf pb-knopf-umriss"><input type="radio" name="wo" value="${w}"${(w === 'aus') === aus ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>
        <label data-heim>Halle <select name="halle">${neu || aus ? '<option value="">Bitte wählen …</option>' : ''}${Object.keys(HEIM).map((h) => `<option value="${h}"${heimHalle === h ? ' selected' : ''}>${HEIM[h]} (${h})</option>`).join('')}</select></label>
        <label data-aus>Wo? <input name="ort" list="spOrte" maxlength="80" autocomplete="off" placeholder="z. B. Oberndorf Stadthalle" value="${esc(aus ? x.ort : '')}"></label>
        <datalist id="spOrte">${wahl.orte.map((o) => `<option value="${esc(o)}">`).join('')}</datalist></fieldset>
      <div class="feld-reihe"><label>Spielbeginn <input type="time" name="beginn" value="${esc(x ? x.beginn : '')}"></label>
        <label>Treffpunkt <input type="time" name="treffZeit" value="${esc(treffZeit)}"></label></div>
      <label>Treffpunkt, wo? (optional) <input name="treffWo" maxlength="70" autocomplete="off" placeholder="z. B. in der Halle, Parkplatz" value="${esc(treffWo)}"></label>
      <label>Gegner (optional) <input name="gegner" maxlength="60" autocomplete="off" value="${esc(x ? x.gegner || '' : '')}"></label>
      <label>Bezeichnung (optional) <input name="bezeichnung" maxlength="80" autocomplete="off" placeholder="z. B. Landesmeisterschaft" value="${esc(x && !/^spieltag$/i.test(x.bezeichnung) ? x.bezeichnung : '')}"></label>
      <fieldset class="te-kader"><legend>Für welche Kader? <span class="hinweis klein">Mehrere möglich</span></legend>
        <div class="auswahl-gitter">${kader.map((k) => `<label class="auswahl"><input type="checkbox" name="kader" value="${esc(k)}"${x && x.kader.includes(k) ? ' checked' : ''}> ${esc(k)}</label>`).join('')}</div></fieldset>
      <p class="hinweis klein sp-heim">Heimspiele erscheinen auch bei Events und im Buffet.</p>
      <p class="meldung" role="status" aria-live="polite"></p>
      <p class="mx-anfrage" hidden>Der Obmann prüft und bestätigt diesen Spieltag. Bis zur Bestätigung steht er grau im Kalender.</p>
      <button type="submit" class="pb-knopf fe-speichern">${ikon(neu ? 'plus' : 'haken', 20)} <span></span></button>
      ${neu ? '' : `<div class="fe-unten mx-unten"><button type="button" class="pb-knopf pb-knopf-umriss" data-sp-weg>${ikon('weg', 18)} Löschen</button></div>`}</form>`;
  document.body.appendChild(d);
  const fo = d.querySelector('form'), meld = fo.querySelector('.meldung'), gewaehlt = () => [...fo.querySelectorAll('input[name=kader]:checked')].map((k) => k.value);
  const daheim = () => fo.wo.value === 'heim', ort = () => (daheim() ? HEIM[fo.halle.value] || '' : fo.ort.value.trim());
  const zeigen = () => {
    const [name, wann, wer] = d.querySelectorAll('.fe-vorschau strong, .fe-vorschau span'), g = fo.gegner.value.trim(), an = gewaehlt();
    d.querySelector('.fe-vorschau').style.setProperty('--farbe', kaderFarbe({ typ: 'turnier', training: '', kader: an.join(', ') }));
    name.textContent = (daheim() ? 'Heimspiel' : 'Auswärtsspiel') + (g ? ' gegen ' + g : '');
    wann.textContent = [fo.datum.value ? feTag(fo.datum.value) : 'Tag wählen', fo.beginn.value && `ab ${fo.beginn.value}`, fo.treffZeit.value && `Treffpunkt ${fo.treffZeit.value}`].filter(Boolean).join(' · ');
    wer.textContent = [an.join(', '), ort()].filter(Boolean).join(' · ');
    fo.querySelector('[data-heim]').hidden = !daheim(); fo.querySelector('[data-aus]').hidden = daheim(); fo.querySelector('.sp-heim').hidden = !daheim();
    const fragt = an.concat(x ? x.kader : []).some((k) => wahl.fragen.includes(k));
    fo.querySelector('.mx-anfrage').hidden = !fragt; fo.querySelector('.fe-speichern span').textContent = fragt ? 'Beim Obmann anfragen' : neu ? 'Eintragen' : 'Speichern';
  };
  zeigen();
  const neuZeigen = () => { meld.textContent = ''; meld.classList.remove('fehler'); zeigen(); };
  fo.addEventListener('input', neuZeigen); fo.addEventListener('change', neuZeigen);
  const zu = () => { if (d.open) d.close(); d.remove(); window.removeEventListener('hashchange', zu); };
  d.querySelector('.fb-zu').addEventListener('click', zu);
  d.addEventListener('cancel', (e) => { e.preventDefault(); zu(); });
  window.addEventListener('hashchange', zu);
  const fehler = (text, feld) => { meld.textContent = text; meld.classList.add('fehler'); if (feld) feld.focus(); else meld.scrollIntoView({ block: 'nearest' }); };
  const senden = async (aktion, daten) => {
    const knoepfe = fo.querySelectorAll('button:not(.fb-zu)');
    knoepfe.forEach((k) => { k.disabled = true; }); meld.classList.remove('fehler'); meld.textContent = 'Wird gespeichert …';
    const a = await api(aktion, Object.assign({ token: lesen(SPEICHER.token) }, daten), 60000).catch(() => ({ ok: false }));
    if (a.fehler === 'SITZUNG') { zu(); sitzungBeenden(a.text); return; }
    if (!a.ok) {
      const text = a.text || 'Das hat nicht geklappt.';
      if (d.isConnected) { knoepfe.forEach((k) => { k.disabled = false; }); fehler(text); } else kurzMeldung('Nicht gespeichert: ' + text, true);
      return;
    }
    cacheVerwerfen('termine', 'termine-alle', 'termine-spieler', 'spieltage', 'events', 'news');
    zu();
    if ((a.hinweise || []).length) serieErgebnis(a.text, [], a.hinweise); else kurzMeldung('✓ ' + a.text);
    fertig(Object.assign({ kader: daten.kader || [] }, a), daten.datum || '');
  };
  fo.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!fo.datum.value) { fehler('Bitte einen Tag wählen.', fo.datum); return; }
    if (!ort()) { fehler(daheim() ? 'Bitte die Halle wählen.' : 'Bitte angeben, wo gespielt wird.', daheim() ? fo.halle : fo.ort); return; }
    if (!fo.beginn.value) { fehler('Bitte den Spielbeginn angeben.', fo.beginn); return; }
    if (!fo.treffZeit.value) { fehler('Bitte angeben, wann ihr euch trefft.', fo.treffZeit); return; }
    if (minuten(fo.treffZeit.value) > minuten(fo.beginn.value)) { fehler('Der Treffpunkt muss vor dem Spielbeginn liegen.', fo.treffZeit); return; }
    if (!gewaehlt().length) { fehler('Bitte mindestens einen Kader wählen.'); return; }
    senden('spieltagSpeichern', { id: x ? x.id : '', datum: fo.datum.value, kader: gewaehlt(), ort: ort(), beginn: fo.beginn.value, treffpunkt: [fo.treffZeit.value, fo.treffWo.value.trim()].filter(Boolean).join(', '), gegner: fo.gegner.value.trim(), bezeichnung: fo.bezeichnung.value.trim() });
  });
  const weg = d.querySelector('[data-sp-weg]');
  if (weg) weg.addEventListener('click', () => {
    if (!weg.dataset.sicher) { weg.dataset.sicher = '1'; weg.classList.remove('pb-knopf-umriss'); weg.classList.add('fe-rot'); weg.lastChild.textContent = ' Wirklich löschen?'; return; }
    senden('spieltagLoeschen', { id: x.id });
  });
  d.showModal();
}

// ── 0.9.113 (Basti 27.12.): Bezahlte Termine und Serien bestätigt der Obmann ──

/** Karte oben im Reiter Termine: beim Obmann alle offenen Anfragen, sonst die eigenen. */
function anfragenKarte(r, obmann) {
  const liste = r.anfragen || [];
  if (!liste.length) return '';
  const tag = (x) => (x.wochentage ? `${x.wochentage.map((w) => FE_TAG[w]).join(' und ')}, ${feTag(x.datum)} bis ${feTag(x.bis)}${x.anzahl ? ` (${x.anzahl} ${x.anzahl === 1 ? 'Termin' : 'Termine'})` : ''}` : datumText(x.datum) + (x.zukunft ? ` und alle künftigen (${x.anzahl} ${x.anzahl === 1 ? 'Termin' : 'Termine'})` : ''));
  return `<section class="karte karte-hinweis karte-anfragen"><h2>${obmann ? 'Termine bestätigen' : 'Deine Terminanfragen'}</h2>${liste.map((x) => `<form class="vt-anfrage ta-anfrage" data-id="${esc(x.id)}">
      <strong>${esc(x.training)}${x.kader && x.kader !== x.training ? ` · ${esc(x.kader)}` : ''}</strong>
      <span>${x.art === 'reihe' ? 'Serie: ' : x.art === 'aendern' ? 'Änderung: ' : ''}${esc(tag(x))}${x.beginn ? ` · ${x.ende ? `${esc(x.beginn)}–${esc(x.ende)}` : `ab ${esc(x.beginn)}`}` : ''}</span>
      ${x.treffpunkt ? `<span class="hinweis klein">Treffpunkt ${esc(treffText(x.treffpunkt))}</span>` : ''}
      ${x.bisher ? `<span class="hinweis klein">Bisher: ${esc(x.bisher)}</span>` : ''}
      <span class="hinweis klein">${esc([x.ort, x.trainer].filter(Boolean).join(' · '))}</span>
      ${obmann ? `<span class="hinweis klein">Angefragt von ${esc(x.wer)}.${x.bezahlt ? ' Zählt in die PRAE.' : ''}${x.art === 'reihe' ? ' Neue Zeile im Tab „Trainings“.' : ''}</span>${x.hinweis ? `<span class="warn-text">${esc(x.hinweis)}</span>` : ''}
      <div class="ta-knoepfe"><button type="submit" class="pb-knopf"><span>Bestätigen</span></button><button type="button" class="pb-knopf pb-knopf-umriss" data-ta-nein><span>Ablehnen</span></button></div>
      <div class="ta-grund" hidden><label>Grund (optional) <input name="grund" maxlength="200" autocomplete="off" placeholder="z. B. Halle ist belegt"></label><button type="button" class="pb-knopf fe-rot" data-ta-weg="nein"><span>Ablehnen und benachrichtigen</span></button></div>`
    : x.status === 'offen' ? '<span class="hinweis klein">Wartet auf die Bestätigung vom Obmann.</span><button type="button" class="pb-knopf pb-knopf-umriss" data-ta-weg="zurueck"><span>Zurückziehen</span></button>'
      : `<span class="warn-text">Nicht bestätigt${x.grund ? `: ${esc(x.grund)}` : '. Bitte melde dich beim Obmann.'}</span>`}
      <p class="meldung" role="status" aria-live="polite"></p></form>`).join('')}</section>`;
}

function anfragenBinden(ziel) {
  ziel.querySelectorAll('.ta-anfrage').forEach((f) => {
    const senden = async (was) => {
      const x = await schreibAnfrage(f, 'terminAnfrage', { id: f.dataset.id, was, grund: f.grund && was === 'nein' ? f.grund.value.trim() : '' }, null, 90000);
      if (x.fehler === 'SITZUNG' || (!x.ok && x.fehler !== 'STATUS')) return;   // z. B. Halle inzwischen belegt: Meldung bleibt stehen, Ablehnen geht weiter
      cacheVerwerfen('termine', 'termine-alle', 'termine-spieler', 'ferienplan', 'eingaben', 'prae', 'news-obmann', 'spieltage', 'events');
      if ((x.nicht || []).length || (x.hinweise || []).length) serieErgebnis(x.text, x.nicht || [], x.hinweise || []); else kurzMeldung((x.ok ? '✓ ' : '') + x.text, !x.ok);
      if ($('seite').dataset.seite !== 'termine') return;
      if (/^ANF\|/.test(seitenZusatz || '')) location.hash = '#termine' + (x.id ? '/' + encodeURIComponent(x.id) : ''); else termineStill();
    };
    f.addEventListener('submit', (e) => { e.preventDefault(); if (f.querySelector('.ta-grund') && !f.querySelector('.ta-grund').hidden) return; senden('ja'); });
    const nein = f.querySelector('[data-ta-nein]');
    if (nein) nein.addEventListener('click', () => { const g = f.querySelector('.ta-grund'); g.hidden = !g.hidden; nein.lastChild.textContent = g.hidden ? 'Ablehnen' : 'Doch nicht'; f.querySelector('[type=submit]').hidden = !g.hidden; if (!g.hidden) f.grund.focus(); });
    f.querySelectorAll('[data-ta-weg]').forEach((k) => k.addEventListener('click', () => senden(k.dataset.taWeg)));
  });
}

/** 0.9.112: „Serie löschen“ im Termin – nur Serien, die über die App angelegt wurden (t.kannReihe). Zweimal tippen. */
function reiheLoeschenBinden(ziel, t) {
  const k = ziel.querySelector('[data-reihe-weg]'), m = ziel.querySelector('.reihe-meldung');
  if (!k) return;
  k.addEventListener('click', async () => {
    if (!k.dataset.sicher) { k.dataset.sicher = '1'; k.classList.remove('pb-knopf-umriss'); k.classList.add('fe-rot'); k.lastChild.textContent = ' Alle kommenden Termine löschen?'; return; }
    k.disabled = true; m.textContent = 'Wird gelöscht …'; m.classList.remove('fehler');
    const x = await api('reiheLoeschen', { token: lesen(SPEICHER.token), id: t.id }, 90000).catch(() => ({ ok: false }));
    if (x.fehler === 'SITZUNG') { sitzungBeenden(x.text); return; }
    if (!x.ok) { k.disabled = false; m.textContent = x.text || 'Das hat nicht geklappt.'; m.classList.add('fehler'); return; }
    cacheVerwerfen('termine', 'termine-alle', 'termine-spieler', 'ferienplan', 'eingaben', 'prae');
    kurzMeldung('✓ ' + x.text);
    if (seitenZusatz === t.id) location.hash = '#termine';
  });
}

// ── 0.9.78 (Basti 24.12.): Teamevents – alle Trainer:innen legen Termine wie „Weihnachtsfeier“ an, für einen oder mehrere Kader ──
// Wer das darf, sagt der Server: Dann enthält die Antwort „termine“ das Feld teamevent { bis }.

/** t = Teamevent zum Ändern oder null (neu), r = Antwort „termine“, tag = vorgeschlagener Tag. */
function teameventDialog(t, r, tag) {
  const neu = !t, heute = heuteIso(), bis = r.teamevent.bis, liste = (x) => String(x || '').split(',').map((k) => k.trim()).filter(Boolean);
  const alle = [...new Set((r.kaderListe || []).concat(t ? liste(t.kader) : []))], meine = ((r.auswahl && r.auswahl.kader) || []).filter((k) => alle.includes(k));
  const kader = meine.concat(alle.filter((k) => !meine.includes(k))), an = t ? liste(t.kader) : meine.length === 1 ? meine : [];   // eigene Kader zuerst
  const d = document.createElement('dialog');
  d.className = 'tb-dialog fe-dialog'; d.setAttribute('aria-label', neu ? 'Teamevent anlegen' : 'Teamevent ändern');
  d.innerHTML = `<form class="formular" id="formTeamevent" novalidate>
      <div class="fe-vorschau"><div><strong></strong><span></span><span></span></div><button type="button" class="fb-zu" aria-label="Schließen">✕</button></div>
      <label>Beschreibung <input name="beschreibung" maxlength="80" autocomplete="off" placeholder="z. B. Weihnachtsfeier" value="${esc(t ? t.teamevent : '')}"></label>
      <label>Tag <input type="date" name="datum" min="${heute}" max="${esc(bis)}" value="${esc(t ? t.datum : tag && tag >= heute && tag <= bis ? tag : '')}"></label>
      <div class="feld-reihe"><label>Beginn <input type="time" name="beginn" value="${esc(t ? t.beginn : '18:00')}"></label>
        <label>Ende (optional) <input type="time" name="ende" value="${esc(t && t.ende !== t.beginn ? t.ende : '')}"></label></div>
      <label>Ort (optional) <input name="ort" maxlength="120" autocomplete="off" placeholder="z. B. Gasthaus, Adresse" value="${esc(t ? t.ort || '' : '')}"></label>
      <fieldset class="te-kader"><legend>Für welche Kader? <span class="hinweis klein">Mehrere möglich</span></legend>
        <div class="auswahl-gitter">${kader.map((k) => `<label class="auswahl"><input type="checkbox" name="kader" value="${esc(k)}"${an.includes(k) ? ' checked' : ''}> ${esc(k)}</label>`).join('')}</div></fieldset>
      <p class="hinweis klein">${neu ? 'Die gewählten Kader bekommen sofort eine Einladung als Benachrichtigung.' : 'Neu dazugekommene Kader bekommen eine Einladung, die anderen keine neue Nachricht.'}</p>
      <p class="meldung" role="status" aria-live="polite"></p>
      <button type="submit" class="pb-knopf fe-speichern">${ikon(neu ? 'plus' : 'haken', 20)} ${neu ? 'Anlegen' : 'Speichern'}</button>
      ${neu ? '' : `<div class="fe-unten mx-unten"><button type="button" class="pb-knopf pb-knopf-umriss" data-te-weg>${ikon('weg', 18)} Löschen</button></div>`}</form>`;
  document.body.appendChild(d);
  const fo = d.querySelector('form'), meld = fo.querySelector('.meldung'), kopf = d.querySelector('.fe-vorschau');
  const gewaehlt = () => [...fo.querySelectorAll('input[name=kader]:checked')].map((x) => x.value);
  const zeigen = () => {
    const [name, wann, wer] = kopf.querySelectorAll('strong, span'), was = fo.beschreibung.value.trim();
    kopf.style.setProperty('--farbe', kaderFarbe({ typ: 'verein' }));
    name.textContent = 'Teamevent' + (was ? ': ' + was : '');
    wann.textContent = [fo.datum.value ? feTag(fo.datum.value) : 'Tag wählen', fo.beginn.value && (fo.ende.value ? `${fo.beginn.value}–${fo.ende.value}` : `ab ${fo.beginn.value}`)].filter(Boolean).join(' · ');
    wer.textContent = [gewaehlt().join(', '), fo.ort.value.trim()].filter(Boolean).join(' · ');
  };
  zeigen();
  fo.addEventListener('input', () => { meld.textContent = ''; meld.classList.remove('fehler'); zeigen(); });
  const zu = () => { if (d.open) d.close(); d.remove(); window.removeEventListener('hashchange', zu); };
  d.querySelector('.fb-zu').addEventListener('click', zu);
  d.addEventListener('cancel', (e) => { e.preventDefault(); zu(); });
  window.addEventListener('hashchange', zu);
  const fehler = (text, feld) => { meld.textContent = text; meld.classList.add('fehler'); if (feld) feld.focus(); };
  const senden = async (aktion, daten) => {
    const knoepfe = fo.querySelectorAll('button:not(.fb-zu)');
    knoepfe.forEach((k) => { k.disabled = true; }); meld.classList.remove('fehler'); meld.textContent = 'Wird gespeichert …';
    const x = await api(aktion, Object.assign({ token: lesen(SPEICHER.token) }, daten), 60000).catch(() => ({ ok: false }));
    if (x.fehler === 'SITZUNG') { zu(); sitzungBeenden(x.text); return; }
    if (!x.ok) {
      const text = x.text || 'Das hat nicht geklappt.';
      if (d.isConnected) { knoepfe.forEach((k) => { k.disabled = false; }); fehler(text); } else kurzMeldung('Nicht gespeichert: ' + text, true);
      return;
    }
    cacheVerwerfen('termine', 'termine-alle', 'termine-spieler');
    zu(); kurzMeldung('✓ ' + x.text);
    if ($('seite').dataset.seite !== 'termine') return;
    if (aktion === 'teameventLoeschen' && t && seitenZusatz === t.id) { location.hash = '#termine'; return; }
    if (daten.datum && r.bis && daten.datum > r.bis && !terminVoll) vollLaden();   // liegt hinter dem geladenen Zeitraum: ganze Saison holen
    else termineStill();
  };
  fo.addEventListener('submit', (e) => {
    e.preventDefault();
    const k = gewaehlt();
    if (!fo.beschreibung.value.trim()) { fehler('Bitte eine Beschreibung eingeben, z. B. Weihnachtsfeier.', fo.beschreibung); return; }
    if (!fo.datum.value) { fehler('Bitte einen Tag wählen.', fo.datum); return; }
    if (!fo.beginn.value) { fehler('Bitte den Beginn angeben.', fo.beginn); return; }
    if (fo.ende.value && fo.ende.value <= fo.beginn.value) { fehler('Das Ende muss nach dem Beginn liegen. Geht es über Mitternacht, lass das Ende leer.', fo.ende); return; }
    if (!k.length) { fehler('Bitte mindestens einen Kader wählen.'); return; }
    senden('teameventSpeichern', { id: t ? t.id : '', beschreibung: fo.beschreibung.value.trim(), datum: fo.datum.value, beginn: fo.beginn.value, ende: fo.ende.value, ort: fo.ort.value.trim(), kader: k });
  });
  const weg = d.querySelector('[data-te-weg]');
  if (weg) weg.addEventListener('click', () => {
    if (!weg.dataset.sicher) { weg.dataset.sicher = '1'; weg.classList.remove('pb-knopf-umriss'); weg.classList.add('fe-rot'); weg.lastChild.textContent = ' Wirklich löschen?'; return; }
    senden('teameventLoeschen', { id: t.id });
  });
  d.showModal();
}
