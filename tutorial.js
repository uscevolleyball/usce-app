/* USCE Vereinsapp – Anleitung & Tutorial (0.9.17)
 *
 * FESTE REGEL: Jede neue Funktion bekommt hier ein neues Thema, jede Verfeinerung ergänzt das bestehende.
 * tests/ui-r.test.js prüft, dass jeder Reiter (SEITEN) in mindestens einem Thema vorkommt.
 *
 * Aufbau: THEMEN = Liste von Themen. Jedes Thema gehört zu einem Kapitel (Grundlagen, Mitglied, Trainer:in,
 * Obmann, Kassier), hat einen kurzen Text (Schritte) und optional eine Tour („Zeig's mir“).
 * Eine Tour ist eine Folge von Schritten { seite, ansicht, ziel, text, klick }:
 *   seite   – Reiter, der vorher geöffnet wird (z. B. 'termine')
 *   ansicht – Ansicht, die vorher eingeschaltet wird ('spieler' | 'trainer' | 'obmann' | 'kassier')
 *   ziel    – CSS-Selektor(en), durch Komma getrennt; der erste sichtbare wird hervorgehoben
 *   text    – Erklärung in der Sprechblase
 *   klick   – true = Learning by doing: weiter geht es erst, wenn man selbst auf das Hervorgehobene tippt
 */

const TUT_KAPITEL = [
  { id: 'grund', titel: 'Grundlagen', fuer: () => true },
  { id: 'spieler', titel: 'Als Mitglied', fuer: (b) => ansichtMoeglich(b, 'spieler') },
  { id: 'trainer', titel: 'Als Trainer:in', fuer: (b) => ansichtMoeglich(b, 'trainer') },
  { id: 'obmann', titel: 'Als Obmann / Vorstand', fuer: (b) => ansichtMoeglich(b, 'obmann') },
  { id: 'kassier', titel: 'Als Kassier', fuer: (b) => ansichtMoeglich(b, 'kassier') }
];

const THEMEN = [
  // ── Grundlagen ──
  { id: 'startbildschirm', kapitel: 'grund', titel: 'App auf den Startbildschirm legen', seiten: [],
    text: ['iPhone/iPad: Seite in <strong>Safari</strong> öffnen → Teilen-Symbol (Quadrat mit Pfeil) → <strong>„Zum Home-Bildschirm“</strong>.',
      'Android: Seite in <strong>Chrome</strong> öffnen → Menü <strong>⋮</strong> oben rechts → <strong>„App installieren“</strong> bzw. „Zum Startbildschirm hinzufügen“.',
      'Danach startet die App wie jede andere – und nur so kommen Benachrichtigungen aufs iPhone.'],
    tour: [{ ziel: '#menueKnopf', text: 'Hier öffnest du das Menü. Tipp drauf!', klick: true },
      { ziel: '#installieren summary', text: 'Unter „Auf den Startbildschirm legen“ steht die Anleitung für iPhone und Android.' }] },
  { id: 'start', kapitel: 'grund', titel: 'Die Startseite', seiten: ['start'],
    text: ['Oben stehen die News: neue Termine, Absagen, Erinnerungen, Livestreams.', 'Darunter siehst du deine nächsten Trainings.'],
    tour: [{ seite: 'start', ziel: '#startNews', text: 'Die News: alles Neue für dich, mit Link direkt zum Termin.' },
      { seite: 'start', ziel: '#startNaechste, #startKassa', text: 'Deine nächsten Trainings auf einen Blick.' }] },
  { id: 'ansicht', kapitel: 'grund', titel: 'Ansicht wechseln (Mitglied, Trainer:in, Obmann, Kassier)', seiten: [], nurMehrere: true,
    text: ['Wer mehrere Rollen hat, schaltet oben auf dem Goldstrich die Ansicht um.', 'Jede Ansicht hat ihre eigenen Reiter unten.'],
    tour: [{ ziel: '#ansichtLeiste', text: 'Hier wechselst du die Ansicht. Die Wahl bleibt am Gerät gespeichert.' }] },
  { id: 'menue', kapitel: 'grund', titel: 'Menü: Darstellung, Kalender-Abo, Benachrichtigungen', seiten: [],
    text: ['☰ oben rechts: hell/dunkel, Startseite, <strong>Kalender-Abo</strong> (kostenlos – Termine im Handy-Kalender, mit Link zum Zu-/Absagen), Benachrichtigungen, Abmelden.'],
    tour: [{ ziel: '#menueKnopf', text: 'Menü öffnen – tipp drauf!', klick: true },
      { ziel: '#menueKalender summary', text: 'Kalender-Abo: Termine erscheinen automatisch in deinem Kalender (stündlich aktuell).' },
      { ziel: '#menuePush summary', text: 'Benachrichtigungen einschalten, damit du Absagen sofort erfährst.' }] },
  { id: 'events', kapitel: 'grund', titel: 'Events und Livestreams', seiten: ['events', 'live'],
    text: ['Reiter <strong>Events</strong>: Heimspiele, Weihnachtsfeier, Grillfest.', 'Reiter <strong>Live</strong>: YouTube-Livestreams unserer Heimspiele und die Bibliothek vergangener Übertragungen.'],
    tour: [{ seite: 'events', ziel: '#evInhalt', text: 'Alle Events der nächsten Monate.' },
      { seite: 'live', ziel: '#evInhalt', text: 'Livestreams: 🔴 Live führt direkt zu YouTube, darunter die Bibliothek.' }] },

  // ── Mitglied ──
  { id: 'zusagen', kapitel: 'spieler', titel: 'Zu- und Absagen, Krank melden', seiten: ['termine'],
    text: ['Reiter <strong>Termine</strong> → Training antippen → <strong>Zusagen</strong>, <strong>Absagen</strong> oder <strong>🤒 Krank</strong>.',
      'Manche Trainings haben eine Anmeldefrist (meist 24 h). Danach gilt es als Spätmeldung – die Ampel zeigt, wie viele du im Semester noch hast.',
      'Sind 1 h vor Beginn zu wenige angemeldet, fällt das Training automatisch aus – du bekommst eine Nachricht.'],
    tour: [{ seite: 'termine', ansicht: 'spieler', ziel: '.termin, #termineInhalt', text: 'Tipp auf ein Training, um es zu öffnen.', klick: true },
      { ziel: '.zusage-knoepfe', text: 'Hier sagst du zu, ab oder meldest dich krank. Nochmal tippen nimmt es zurück.' },
      { ziel: '#terminExtras', text: 'Darunter: Fahrgemeinschaft und Chat für diesen Termin.' }] },
  { id: 'fahrt', kapitel: 'spieler', titel: 'Fahrgemeinschaft und Chat je Termin', seiten: [],
    text: ['Im Termin unten: <strong>🚗 Fahrgemeinschaft</strong> → „+ Ich fahre“ (Abfahrt, Hin/Rück, freie Plätze, Treffpunkt) oder bei einer bestehenden Fahrt „Mitfahren“.',
      '<strong>💬 Chat</strong>: Nachricht an alle in diesem Termin.'] },
  { id: 'profil', kapitel: 'spieler', titel: 'Profil, Profilbild, Spitzname', seiten: ['profil'],
    text: ['Reiter <strong>Profil</strong>: Mitgliedskarte, deine Daten ändern, Profilbild (nur mit Zustimmung, bei Kindern durch die Eltern) und Spitzname.',
      'Der Spitzname erscheint in den Zu-/Absagelisten statt deines Vornamens.'],
    tour: [{ seite: 'profil', ansicht: 'spieler', ziel: '#profilBildKarte', text: 'Profilbild hochladen und Spitzname eintragen.' },
      { seite: 'profil', ansicht: 'spieler', ziel: '#formProfil', text: 'Hier änderst du Telefonnummer, Adresse und Co.' }] },
  { id: 'zahlen', kapitel: 'spieler', titel: 'Mitgliedsbeitrag zahlen', seiten: [],
    text: ['Im Profil zeigt jede Karte ✓ (bezahlt) oder ✗ mit Fälligkeit.', '„Zahlen“ öffnet einen QR-Code für deine Banking-App (IBAN, Betrag, Verwendungszweck schon drin).',
      'Danach „Ich habe bezahlt“ anhaken – der Obmann bestätigt nach dem Kontoauszug.'] },
  { id: 'buffet', kapitel: 'spieler', titel: 'Buffet bei Heimspielen', seiten: ['buffet'],
    text: ['Reiter <strong>Buffet</strong>: in einen Dienst eintragen oder etwas zum Mitbringen (Kuchen, Salat) übernehmen.'],
    tour: [{ seite: 'buffet', ziel: '#buffetInhalt', text: 'Hier trägst du dich für einen Buffet-Dienst ein.' }] },
  { id: 'inaktiv', kapitel: 'spieler', titel: 'Pause vom Verein', seiten: [],
    text: ['Profil → <strong>„Inaktiv setzen“</strong>: die App ruht bis auf die Startseite.', 'Zurück mit <strong>„Reaktivieren“</strong> – der Obmann teilt dich wieder einem Kader zu.'] },

  // ── Trainer:in ──
  { id: 't-termine', kapitel: 'trainer', titel: 'Meine Trainings: Liste, Woche, Monat', seiten: ['termine'],
    text: ['Reiter <strong>Termine</strong>: oben zwischen Liste, Woche und Monat wechseln.', 'Im Termin siehst du alle Zu- und Absagen mit Profilbildern.'],
    tour: [{ seite: 'termine', ansicht: 'trainer', ziel: '[data-sicht]', text: 'Liste, Woche oder Monat – wie du magst.' }] },
  { id: 't-absagen', kapitel: 'trainer', titel: 'Training absagen, Vertretung, Assistenz', seiten: [],
    text: ['Im Termin: <strong>Absagen</strong> (mit Grund) – alle Angemeldeten bekommen eine Nachricht.',
      'Haupttrainer:in kann eine <strong>Vertretung</strong> wählen; bis zu 2 <strong>Assistenzen</strong> eintragen (Stunden landen in deren Datei).'] },
  { id: 't-regeln', kapitel: 'trainer', titel: 'Trainingsregeln: Mindestteilnehmer, Frist, Ampel', seiten: [],
    text: ['Termine → Karte <strong>Trainingsregeln</strong>: Mindestteilnehmer (Pflicht), Maximum (optional), Anmeldefrist in Stunden, Spätmeldungen je Semester, „automatisch absagen“.',
      'Mit Haken sagt die App 1 h vor Beginn ab, wenn zu wenige zugesagt haben.'],
    tour: [{ seite: 'termine', ansicht: 'trainer', ziel: '#regelnDetails', text: 'Hier stellst du die Regeln je Training ein.' }] },
  { id: 't-eingaben', kapitel: 'trainer', titel: 'Sondertage und Belege', seiten: ['eingaben'],
    text: ['Reiter <strong>Eingaben</strong>: Sondertage (Zusatztraining, Turnier, Urlaub) eintragen.',
      '<strong>Beleg hochladen</strong>: „📎 Einfügen“ → Datei, Bild oder <strong>Dokument scannen</strong> (Kamera, wird automatisch zum PDF).'],
    tour: [{ seite: 'eingaben', ansicht: 'trainer', ziel: '#formSonder', text: 'Sondertag eintragen – landet direkt in deinem Trainerkalender.' },
      { seite: 'eingaben', ansicht: 'trainer', ziel: '#formBeleg', text: 'Rechnung einfügen oder scannen – fertig.' }] },
  { id: 't-prae', kapitel: 'trainer', titel: 'PRAE übermitteln', seiten: ['prae'],
    text: ['Reiter <strong>PRAE</strong>: Monat prüfen und übermitteln. Deine Unterschrift wird automatisch gesetzt (einmal unter Eingaben anlegen).',
      'Der Obmann gibt frei, danach überweist der Kassier.'],
    tour: [{ seite: 'prae', ansicht: 'trainer', ziel: '#praeInhalt', text: 'Deine Monate, Stunden und der Status der Abrechnung.' }] },
  { id: 't-kader', kapitel: 'trainer', titel: 'Kader und Schnupperer', seiten: ['kader'],
    text: ['Reiter <strong>Kader</strong>: Mitglieder deiner Kader mit Telefonnummer.', 'Startseite → <strong>Schnupperer</strong>: QR-Code zeigen, Gäste melden sich für 4 Probetrainings an.'],
    tour: [{ seite: 'kader', ansicht: 'trainer', ziel: '#mitgliederInhalt', text: 'Alle Mitglieder deiner Kader.' }] },
  { id: 't-anwesenheit', kapitel: 'trainer', titel: 'Anwesenheit', seiten: ['anwesenheit'],
    text: ['Reiter <strong>Anwesenheit</strong>: Diagramme je Kader seit 1. September – teilgenommen, krank, abwesend.'],
    tour: [{ seite: 'anwesenheit', ziel: '#anwInhalt', text: 'Anwesenheit je Kader und Person.' }] },
  { id: 't-spieltage', kapitel: 'trainer', titel: 'Spieltage eintragen, Livestream-Link', seiten: ['spieltage'],
    text: ['Reiter <strong>Spieltage</strong>: alle Spieltage aller Kader. Haupttrainer:innen tragen ihre ein (Ort ist Pflicht; VS/MS Eugendorf = 🏠 Heimspiel).',
      'Beim Spieltag den <strong>YouTube-Link</strong> eintragen – er erscheint automatisch im Newsfeed und im Reiter Live.'],
    tour: [{ seite: 'spieltage', ziel: '#stNeu', text: 'Neuen Spieltag eintragen – probier es aus!', klick: true },
      { ziel: '#formSpieltag', text: 'Datum, Kader, Bezeichnung und Ort ausfüllen, dann Speichern.' }] },

  // ── Obmann ──
  { id: 'o-uebersicht', kapitel: 'obmann', titel: 'Obmann-Seite: PRAE-Freigaben, Anträge', seiten: ['obmann'],
    text: ['Reiter <strong>Obmann</strong>: PRAE prüfen und freigeben (geht dann an den Kassier), Anträge an den Kassier stellen.', 'News schreibst du auf der Startseite in der Obmann-Ansicht.'],
    tour: [{ seite: 'obmann', ansicht: 'obmann', ziel: '#praeFreigaben, #obmannInhalt', text: 'Übermittelte PRAE: ansehen, freigeben oder zurückweisen.' },
      { seite: 'start', ansicht: 'obmann', ziel: '#knopfNewsNeu', text: 'Auf der Startseite (Obmann-Ansicht) schreibst du News für alle oder einzelne Kader.' }] },
  { id: 'o-hallen', kapitel: 'obmann', titel: 'Hallen sperren', seiten: ['hallen'],
    text: ['Reiter <strong>Hallen</strong>: Sperre mit Uhrzeit eintragen oder ganztägig (VSE/MSE/VSK). Betroffene Trainings werden sofort abgesagt; am ersten/letzten Sperrtag gibst du mögliche Trainings frei.',
      'Sperren aus Gemeinde-Mails kommen automatisch – mit „abhaken“ bestätigst du sie.'],
    tour: [{ seite: 'hallen', ansicht: 'obmann', ziel: '#formSperre', text: 'Neue Hallensperre eintragen.' }] },
  { id: 'o-mitglieder', kapitel: 'obmann', titel: 'Mitglieder, Kader, Familien', seiten: ['mitglieder'],
    text: ['Reiter <strong>Mitglieder</strong>: Kader wählen, Person antippen → Kader-Häkchen, Stammdaten, Status ändern (landet in der Memberlist).',
      'Familie verknüpfen, Mitgliederkarten anlegen (schickt keine Mail), Reaktivierte einem Kader zuweisen.'],
    tour: [{ seite: 'mitglieder', ansicht: 'obmann', ziel: '#mitgliederInhalt', text: 'Alle Mitglieder je Kader.' }] },
  { id: 'o-beitraege', kapitel: 'obmann', titel: 'Mitgliedsbeiträge bestätigen', seiten: [],
    text: ['Meldet jemand „Ich habe bezahlt“, bekommst du eine News. Nach dem Kontoauszug setzt du den zweiten Haken – erst dann gilt die Zahlung als bestätigt.',
      'Offene Beiträge: Erinnerung als Vorschau, Versand erst nach „Wirklich senden?“.'] },
  { id: 'o-gehalt', kapitel: 'obmann', titel: 'Trainergehalt', seiten: ['gehalt'],
    text: ['Reiter <strong>Gehalt</strong>: Stundensätze je Trainer-Rolle, Turniertag, Bonus je Kader – aus dem Tab Finanzen.'],
    tour: [{ seite: 'gehalt', ansicht: 'obmann', ziel: '#gehaltInhalt', text: 'Sätze und berechnete Kosten je Trainer:in.' }] },
  { id: 'o-spieltage', kapitel: 'obmann', titel: 'Turnierplanung und Buffet', seiten: ['spieltage', 'buffet'],
    text: ['Reiter <strong>Spieltage</strong>: alle Spieltage aus Jahreskalender und App. Heimspiele erscheinen automatisch zur Auswahl im Buffet.',
      'Reiter <strong>Buffet</strong>: Schichtplan anlegen, Dienste zufällig aus einem Kader befüllen.'] },
  { id: 'o-news', kapitel: 'obmann', titel: 'News schreiben und Vereinsfeste', seiten: [],
    text: ['Startseite (Obmann-Ansicht) → <strong>+ News / Veranstaltung</strong>: Titel, Datum, Ort, für alle oder einzelne Kader. Mit Datum wird daraus ein Termin mit Zusage (z. B. Weihnachtsfeier) – er erscheint auch unter Events.'] },
  { id: 'o-einladen', kapitel: 'obmann', titel: 'Einladen, Schnupperer, Anmeldungen', seiten: [],
    text: ['<strong>Spieler:in einladen</strong>: QR-Code zeigen – wer ihn scannt, ist angemeldet; du ordnest den Kader zu.',
      '<strong>Schnupperer</strong>: Kader-QR für 4 Probetrainings; danach füllen sie das Anmeldeformular in der App aus (mit Fingerunterschrift) → Mitglieds-ID und Memberlist-Zeile entstehen automatisch.',
      '<strong>Anmeldung (PDF) übernehmen</strong>: Papierformular hochladen statt abtippen.'] },
  { id: 'o-zugaenge', kapitel: 'obmann', titel: 'Mitgliederkarten anlegen, Zugänge prüfen', seiten: [],
    text: ['Mitglieder → <strong>Mitgliederkarten anlegen</strong>: Vorschau, dann für jedes Mitglied (auch Inaktive) eine Karte und einen App-Zugang – es geht keine Mail raus.',
      '<strong>Zugänge prüfen</strong> zeigt Doppelte, fehlende E-Mails und Geschwister mit gemeinsamer Adresse.',
      'Meldet sich jemand nach einer Pause zurück („Reaktivieren“), bekommst du eine News mit Link – Kader zuweisen (alter Kader ist vorgeschlagen) oder erst einmal ohne lassen.'] },
  { id: 'o-bearbeiten', kapitel: 'obmann', titel: 'Termin bearbeiten: Ort, Uhrzeit, Haupttrainer:in', seiten: [],
    text: ['In der Obmann-Ansicht einen Termin öffnen → oben rechts <strong>✏️</strong>.',
      'Ort, Beginn, Ende oder Haupttrainer:in ändern und wählen: <strong>nur dieser Termin</strong> (eine Bestätigung) oder <strong>auch alle künftigen</strong> Termine dieses Trainings am selben Wochentag zur selben Uhrzeit (zwei Bestätigungen, die zweite: „Bist du dir 100 % sicher?“).',
      'Die Stunden in den Trainerdateien ändern sich dadurch nicht.'],
    tour: [{ seite: 'termine', ansicht: 'obmann', ziel: 'a[data-termin], .termin, #termineInhalt', text: 'Öffne einen Termin – tipp drauf!', klick: true },
      { ziel: '.td-stift', text: 'Mit dem Stift kommst du in den Bearbeitungsmodus dieses Termins.' }] },
  { id: 'o-trainings', kapitel: 'obmann', titel: 'Trainings aller Kader: absagen, Vertretung, Regeln', seiten: [],
    text: ['In der Obmann-Ansicht darfst du bei jedem Training die Haupttrainer:in ändern, absagen oder zurücknehmen.',
      'Trainingsregeln (Mindestteilnehmer, Frist, Ampel) siehst du für alle Trainings; eingestellt werden sie von den Haupttrainer:innen.'] },
  { id: 'o-camp', kapitel: 'obmann', titel: 'Camp', seiten: [],
    text: ['Mitglieder → Karte <strong>Camp 2027</strong>: Plätze, Anmeldeschluss und Info festlegen und die Anmeldung freischalten. Mitglieder der Turnierkader sehen dann „x von y Plätzen frei“.',
      'Camp-Zahlungen hakt der Obmann ab; der Kassier sieht sie nur.'] },
  { id: 'o-abgleich', kapitel: 'obmann', titel: 'Kontoauszug abgleichen', seiten: [],
    text: ['Mitglieder → <strong>Kontoauszug abgleichen</strong>: CSV der Bank auswählen – die App schlägt Treffer zu Name und Verwendungszweck vor, du bestätigst.',
      'Die Datei bleibt nur im Browser und wird nirgends gespeichert.'] },
  { id: 'o-verteiler', kapitel: 'obmann', titel: 'E-Mail-Verteiler und Beitragserinnerung', seiten: [],
    text: ['Mitglieder → <strong>E-Mail-Verteiler</strong>: Kader wählen → Gmail-Entwurf an alle (es wird nichts automatisch gesendet).',
      'Erinnerung an offene Beiträge: Vorschau, Versand erst nach „Wirklich senden?“.'] },
  { id: 'o-anwesenheit', kapitel: 'obmann', titel: 'Anwesenheit aller Kader', seiten: ['anwesenheit'],
    text: ['Reiter <strong>Anwesenheit</strong>: wie bei Trainer:innen, aber für alle Kader.'] },

  // ── Kassier ──
  { id: 'k-kassa', kapitel: 'kassier', titel: 'Überweisen, Belege, Budget', seiten: ['kassa'],
    text: ['Reiter <strong>Kassa</strong>: freigegebene PRAE antippen = überwiesen (5 s rückgängig), Zahlungs-QR, Belege je Person, Budget SOLL/IST, Export.'],
    tour: [{ seite: 'kassa', ansicht: 'kassier', ziel: '#kassaInhalt', text: 'Alles, was zur Überweisung offen ist.' }] },
  { id: 'k-antraege', kapitel: 'kassier', titel: 'Anträge bestätigen', seiten: [],
    text: ['Der Obmann bucht Events, Camps und Turniere als Antrag. Du bestätigst oder lehnst ab (mit Begründung) – erst dann wird gebucht.'] }
];

// ── Anleitung-Seite ──

function tutKapitelFuer(b) { return TUT_KAPITEL.filter((k) => k.fuer(b)); }
function tutMehrereAnsichten(b) { return ANSICHTEN.filter((r) => ansichtMoeglich(b, r)).length > 1; }

function seiteHilfe(b) {
  const kap = tutKapitelFuer(b);
  const themen = (k) => THEMEN.filter((t) => t.kapitel === k.id && (!t.nurMehrere || tutMehrereAnsichten(b)));
  return `<section class="karte"><h2>📖 Anleitung</h2>
      <p class="hinweis klein">Kurze Themen zum Durchklicken. Mit <strong>▶ Zeig's mir</strong> führt dich die App direkt hin und hebt hervor, was du tippen musst.</p>
      <ol class="tut-inhalt">${kap.map((k) => `<li><a href="#hilfe" data-tut-sprung="${k.id}">${esc(k.titel)}</a> <span class="leise klein">(${themen(k).length})</span></li>`).join('')}</ol>
      <button type="button" class="knopf knopf-klein knopf-leise" id="tutWillkommen">Begrüßung nochmal zeigen</button></section>
    ${kap.map((k) => `<section class="karte tut-kapitel" id="tut-${k.id}"><h2>${esc(k.titel)}</h2>
      ${themen(k).map((t, i) => `<details class="tut-thema"${i === 0 && k.id === 'grund' ? ' open' : ''}><summary><span class="tut-nr">${i + 1}</span>${esc(t.titel)}</summary>
        <ul class="tut-text">${t.text.map((x) => `<li>${x}</li>`).join('')}</ul>
        ${t.tour ? `<button type="button" class="knopf knopf-klein" data-tut="${t.id}">▶ Zeig's mir</button>` : ''}</details>`).join('')}</section>`).join('')}`;
}

function hilfeBinden() {
  const s = $('seite');
  s.querySelectorAll('[data-tut]').forEach((k) => k.addEventListener('click', () => tourStarten(k.dataset.tut)));
  s.querySelectorAll('[data-tut-sprung]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault(); const z = $('tut-' + a.dataset.tutSprung); if (z) z.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
  const w = $('tutWillkommen'); if (w) w.addEventListener('click', () => willkommenZeigen(benutzer, true));
}

SEITEN.hilfe = { titel: 'Anleitung', versteckt: true, sichtbar: (b) => !!b, zeichnen: seiteHilfe, laden: hilfeBinden };

// ── Tour (Learning by doing) ──

let tour = null;

function tourStarten(id) {
  const t = THEMEN.find((x) => x.id === id);
  if (!t || !t.tour) return;
  tourEnde();
  tour = { thema: t, i: 0, ruecksprung: location.hash || '#hilfe' };
  document.body.classList.add('tour-laeuft');
  const ring = document.createElement('div'); ring.id = 'tourRing'; ring.className = 'tour-ring'; ring.hidden = true;
  const blase = document.createElement('div'); blase.id = 'tourBlase'; blase.className = 'tour-blase'; blase.setAttribute('role', 'dialog'); blase.setAttribute('aria-live', 'polite');
  document.body.append(ring, blase);
  window.addEventListener('scroll', tourLage, { passive: true });
  window.addEventListener('resize', tourLage);
  document.addEventListener('keydown', tourTaste);
  tourSchritt();
}

function tourTaste(e) { if (e.key === 'Escape') tourEnde(); }

function tourEnde() {
  if (!tour) return;
  ['tourRing', 'tourBlase'].forEach((x) => { const el = $(x); if (el) el.remove(); });
  window.removeEventListener('scroll', tourLage);
  window.removeEventListener('resize', tourLage);
  document.removeEventListener('keydown', tourTaste);
  document.removeEventListener('click', tourKlick, true);
  document.body.classList.remove('tour-laeuft');
  clearTimeout(tour.warten);
  tour = null;
}

function tourZiel(sel) {
  if (!sel) return null;
  return [...document.querySelectorAll(sel)].find((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; }) || null;
}

async function tourSchritt() {
  if (!tour) return;
  const s = tour.thema.tour[tour.i];
  document.removeEventListener('click', tourKlick, true);
  if (s.ansicht && ansichtMoeglich(benutzer, s.ansicht) && ansicht(benutzer) !== s.ansicht) {
    schreiben('usce.ansicht', s.ansicht); appZeigen(benutzer);
  }
  if (s.seite && SEITEN[s.seite] && SEITEN[s.seite].sichtbar(benutzer) && ($('seite').dataset.seite !== s.seite || seitenZusatz || s.seite === 'live' || s.seite === 'events')) {
    if (location.hash === '#' + s.seite) seiteZeichnen(); else location.hash = '#' + s.seite;
    await new Promise((r) => setTimeout(r, 80));
  }
  $('tourRing').hidden = true;
  tourBlase(s, null, true);
  const aktuell = tour;
  const bis = Date.now() + 5000;
  let el = null;
  while (tour === aktuell && Date.now() < bis && !(el = tourZiel(s.ziel))) await new Promise((r) => { aktuell.warten = setTimeout(r, 150); });
  if (tour !== aktuell) return;
  tour.el = el;
  if (el) {
    el.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    if (s.klick) setTimeout(() => document.addEventListener('click', tourKlick, true), 0);
  }
  tourBlase(s, el, false);
  setTimeout(tourLage, 350);
}

function tourKlick(e) {
  if (!tour || !tour.el) return;
  if ($('tourBlase') && $('tourBlase').contains(e.target)) return;
  if (!tour.el.contains(e.target)) return;
  document.removeEventListener('click', tourKlick, true);
  setTimeout(() => tourWeiter(1), 350);   // erst die echte Aktion wirken lassen (Seite öffnen, Menü aufklappen …)
}

function tourWeiter(d) {
  if (!tour) return;
  const n = tour.i + d;
  if (n >= tour.thema.tour.length) { tourFertig(); return; }
  if (n < 0) return;
  tour.i = n; tourSchritt();
}

function tourFertig() {
  const t = tour && tour.thema;
  tourEnde();
  if (t) {
    const erledigt = lesenJson('usce.tutorial.erledigt') || [];
    if (erledigt.indexOf(t.id) < 0) { erledigt.push(t.id); schreiben('usce.tutorial.erledigt', JSON.stringify(erledigt)); }
  }
  if (typeof menueOeffnen === 'function') menueOeffnen(false);
  location.hash = '#hilfe';
}

function tourBlase(s, el, laedt) {
  const b = $('tourBlase'); if (!b || !tour) return;
  const n = tour.thema.tour.length, i = tour.i;
  const fehlt = !laedt && !el;
  b.innerHTML = `<p class="tour-kopf"><strong>${esc(tour.thema.titel)}</strong><span>${i + 1} / ${n}</span></p>
    <p>${laedt ? 'Einen Moment …' : s.text}</p>
    ${fehlt ? '<p class="hinweis klein">Das ist gerade nicht zu sehen (z. B. noch keine Daten oder keine Berechtigung).</p>' : ''}
    ${!laedt && el && s.klick ? '<p class="tour-tipp">👆 Tipp selbst auf das Hervorgehobene.</p>' : ''}
    <div class="tour-knoepfe">
      <button type="button" class="knopf knopf-klein knopf-leise" data-tour="ende">Beenden</button>
      ${i > 0 ? '<button type="button" class="knopf knopf-klein knopf-leise" data-tour="zurueck">Zurück</button>' : ''}
      ${laedt || (el && s.klick) ? '' : `<button type="button" class="knopf knopf-klein" data-tour="weiter">${i + 1 < n ? 'Weiter' : 'Fertig'}</button>`}
    </div>`;
  b.querySelector('[data-tour="ende"]').addEventListener('click', tourEnde);
  const z = b.querySelector('[data-tour="zurueck"]'); if (z) z.addEventListener('click', () => tourWeiter(-1));
  const w = b.querySelector('[data-tour="weiter"]'); if (w) w.addEventListener('click', () => tourWeiter(1));
  tourLage();
}

function tourLage() {
  if (!tour) return;
  const ring = $('tourRing'), b = $('tourBlase');
  if (!ring || !b) return;
  const el = tour.el && document.contains(tour.el) ? tour.el : null;
  const h = window.innerHeight;
  if (!el) { ring.hidden = true; b.style.top = 'auto'; b.style.bottom = '16px'; return; }
  const r = el.getBoundingClientRect(), p = 6;
  ring.hidden = false;
  Object.assign(ring.style, { top: (r.top - p) + 'px', left: (r.left - p) + 'px', width: (r.width + 2 * p) + 'px', height: (r.height + 2 * p) + 'px' });
  // Sprechblase dorthin, wo mehr Platz ist
  b.style.bottom = 'auto';
  const bh = b.offsetHeight;
  if (r.top + r.height / 2 > h / 2) b.style.top = Math.max(8, r.top - bh - 14) + 'px';
  else b.style.top = Math.max(8, Math.min(h - bh - 8, r.bottom + 14)) + 'px';
}

// ── Begrüßung beim ersten Start ──

function tutIstInstalliert() {
  return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
}

function tutGeraet() {
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Android/.test(ua)) return 'android';
  return 'pc';
}

function tutUmfang(b) {
  if (ansichtMoeglich(b, 'obmann')) return 'Als Obmann/Vorstand hast du die meisten Funktionen – die Anleitung hat ein eigenes, großes Kapitel für dich.';
  if (ansichtMoeglich(b, 'trainer')) return 'Als Trainer:in verwaltest du hier Trainings, Absagen, Eingaben und PRAE.';
  if (ansichtMoeglich(b, 'kassier')) return 'Als Kassier findest du alles im Reiter Kassa.';
  return 'Hier sagst du zu Trainings zu oder ab, siehst News, Events und dein Profil.';
}

function willkommenZeigen(b, erneut) {
  if (!b || istGast(b) || b.gesperrt) return;
  if (!erneut && lesen('usce.tutorial.start')) return;
  if (document.querySelector('dialog[open]')) { setTimeout(() => willkommenZeigen(b, erneut), 2500); return; }   // z. B. Pflichtabfrage Trainingsregeln zuerst
  schreiben('usce.tutorial.start', new Date().toISOString().slice(0, 10));
  const geraet = tutGeraet(), installiert = tutIstInstalliert();
  const anleitung = geraet === 'ios'
    ? '<ol><li>Unten auf das <strong>Teilen-Symbol</strong> tippen (Quadrat mit Pfeil).</li><li><strong>„Zum Home-Bildschirm“</strong> wählen.</li><li>Oben rechts <strong>„Hinzufügen“</strong>.</li></ol><p class="hinweis klein">Nur in Safari möglich. Erst dann gehen auch Benachrichtigungen.</p>'
    : geraet === 'android'
      ? '<ol><li>Oben rechts auf <strong>⋮</strong> tippen.</li><li><strong>„App installieren“</strong> bzw. <strong>„Zum Startbildschirm hinzufügen“</strong> wählen.</li></ol>'
      : '<p class="hinweis klein">Am Handy: iPhone in Safari über Teilen → „Zum Home-Bildschirm“, Android in Chrome über ⋮ → „App installieren“. Die Anleitung steht auch im Menü ☰.</p>';
  const d = document.createElement('dialog');
  d.className = 'tut-willkommen';
  d.innerHTML = `<h2>Willkommen in der Vereinsapp, ${esc(b.vorname || b.name || '')}!</h2>
    <p>${esc(tutUmfang(b))}</p>
    ${installiert ? '' : `<div class="tut-install"><h3>📲 Auf den Startbildschirm legen</h3>${anleitung}
      ${typeof installAngebot !== 'undefined' && installAngebot ? '<button type="button" class="knopf knopf-klein" id="tutInstall">App installieren</button>' : ''}</div>`}
    <p class="hinweis klein">Die Anleitung findest du jederzeit im Menü ☰ unter <strong>📖 Anleitung</strong>.</p>
    <div class="tour-knoepfe"><button type="button" class="knopf knopf-klein knopf-leise" value="spaeter">Später</button>
      <button type="button" class="knopf knopf-klein" value="los">📖 Anleitung öffnen</button></div>`;
  document.body.appendChild(d);
  const zu = () => { d.close(); d.remove(); };
  d.querySelector('[value="spaeter"]').addEventListener('click', zu);
  d.querySelector('[value="los"]').addEventListener('click', () => { zu(); location.hash = '#hilfe'; });
  const ik = d.querySelector('#tutInstall');
  if (ik) ik.addEventListener('click', async () => { try { installAngebot.prompt(); await installAngebot.userChoice; } catch (x) { /* abgebrochen */ } zu(); });
  d.addEventListener('cancel', () => d.remove());
  d.showModal();
}

if (typeof benutzer !== 'undefined' && benutzer && /^#hilfe/.test(location.hash)) seiteZeichnen();

// Menü-Eintrag „📖 Anleitung“
(function tutMenue() {
  const k = $('knopfAnleitung');
  if (k) k.addEventListener('click', () => { if (typeof menueOeffnen === 'function') menueOeffnen(false); location.hash = '#hilfe'; });
})();
