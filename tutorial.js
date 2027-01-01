/* USCE Vereinsapp – Anleitung & Tutorial (0.9.17, ergänzt 0.9.18: Update-News, Eltern/Kind-Abfrage)
 *
 * FESTE REGEL: Jede neue Funktion bekommt hier ein neues Thema, jede Verfeinerung ergänzt das bestehende.
 * tests/ui-r.test.js prüft, dass jeder Reiter (SEITEN) in mindestens einem Thema vorkommt.
 *
 * Aufbau: THEMEN = Liste von Themen. Jedes Thema gehört zu einem Kapitel (Grundlagen, Mitglied, Trainer:in,
 * Obmann, Kassier), hat einen kurzen Text (Schritte) und optional eine Tour („Zeig's mir“).
 * Eine Tour ist eine Folge von Schritten { seite, ansicht, ziel, text, klick }:
 *   seite   – Reiter, zu dem der Finger hinführt (z. B. 'termine'; Liste = der erste, den es für die Person gibt)
 *   ansicht – nur angeben, wenn der Schritt in genau dieser Ansicht gilt ('spieler' | 'trainer' | 'obmann' | 'kassier');
 *             sonst nimmt die Tour die jetzige Ansicht oder die nächste, in der es den Reiter gibt
 *   ziel    – CSS-Selektor(en), durch Komma getrennt; der erste, der etwas Sichtbares trifft, wird hervorgehoben
 *   text    – Erklärung im Fenster (auch als Funktion (benutzer) => Text)
 *   klick   – true = Learning by doing: weiter geht es erst, wenn man selbst auf das Hervorgehobene tippt
 *   bis     – weiter geht es, sobald dieses Element da ist (z. B. nach dem Gedrückthalten)
 *   sicht / sichtSonst – Terminansicht, die der Schritt braucht (liste, heute, woche, monat) / nur falls das Ziel sonst fehlt
 *   wennDa  – Schritt auslassen, wenn es gerade nichts zu zeigen gibt
 * Den Weg (Menü, Ansicht, Stapel, Reiter) nie als eigenen Schritt schreiben: dorthin führt der Finger von selbst.
 * tests/ui-zp.test.js geht jede Tour durch.
 */

const TUT_KAPITEL = [
  { id: 'fan', titel: 'Als Fan', fuer: (b) => ansichtMoeglich(b, 'fan') },   // 0.9.63
  { id: 'grund', titel: 'Grundlagen', fuer: (b) => !istFanKonto(b) },
  { id: 'spieler', titel: 'Als Mitglied', fuer: (b) => ansichtMoeglich(b, 'spieler') },
  { id: 'trainer', titel: 'Als Trainer:in', fuer: (b) => ansichtMoeglich(b, 'trainer') },
  { id: 'obmann', titel: 'Als Obmann / Vorstand', fuer: (b) => ansichtMoeglich(b, 'obmann') },
  { id: 'kassier', titel: 'Als Kassier', fuer: (b) => ansichtMoeglich(b, 'kassier') }
];

// Training zum Antippen: zuerst ein kommendes, das stattfindet (Liste, dann Tag/Woche), sonst irgendeines
const TOUR_TRAINING = '.tk[data-termin]:not(.tk-alt):not(.tk-aus), .kal-block:not(.tk-aus), .tk[data-termin], .kal-block';

const THEMEN = [
  // ── Grundlagen ──
  // 0.9.91 (Basti 25.12.): Minitutorial der Einführung (einstieg.js). Kurz halten, zweisprachig mit ein(deutsch, englisch).
  { id: 'einstieg', kapitel: 'grund', titel: 'Kurz durch die App', seiten: [],
    text: ['Beim ersten Anmelden fragt die App, wem die E-Mail-Adresse gehört: <strong>Mama, Papa oder mir selbst</strong>. Eltern nennen dann ihr Kind. Die App prüft, ob es unter dieser Adresse angemeldet ist.',
      'Mama und Papa haben zwei Ansichten: <strong>Fan</strong> (Spiele, Livestreams, Instagram) und die Ansicht mit dem <strong>Namen des Kindes</strong> (Termine, zu- und absagen, Beitrag, Trikot).',
      'Ist dein Kind mit einer anderen Adresse angemeldet, geht eine Anfrage an den Obmann. Alles noch einmal: oben auf <strong>„Einführung nochmal starten“</strong>.'],
    tour: [{ seite: 'termine', sichtSonst: 'liste', ziel: TOUR_TRAINING + ', [data-sicht="liste"]', text: () => ein('Hier stehen alle Termine. Antippen zeigt Ort, Zeit und wer kommt.', 'All dates are here. Tap one to see place, time and who is coming.') },
      { seite: 'termine', ansicht: 'spieler', sicht: 'liste', ziel: '[data-zl]', wennDa: true, text: () => ein('Ein Tipp genügt: „Dabei“ oder „Nicht dabei“. Bei „Automatisch dabei“ musst du nur absagen.', 'One tap is enough: “I’m in” or “Can’t make it”. If it says you’re in automatically, you only need to decline.') },
      { seite: 'termine', ansicht: 'spieler', sicht: 'liste', ziel: '[data-zl]', wennDa: true, text: () => ein('Bei „Nicht dabei“ tippst du noch auf den Grund. In den letzten 12 Stunden ist er Pflicht.', 'When you decline, also tap the reason. In the last 12 hours it is required.') },
      { ziel: '#ansichtStapel, #ansichtLeiste .umschalter', wennDa: true, text: (b) => (elternRein(b) ? ein(`Hier wechselst du: „Fan“ bist du selbst, unter „${esc(ansichtName(b, 'spieler'))}“ sagst du zu oder ab.`, `Switch here: “Fan” is you, the other button is for accepting and declining for ${esc(b.eltern.kinder.map((k) => k.vorname).join(', '))}.`) : ein('Hier wechselst du die Ansicht.', 'Switch between your views here.')) },
      { ziel: '#profilKnopf', text: (b) => (b.eltern ? ein('Das Profil. In der Ansicht deines Kindes findest du hier Mitgliedsbeitrag, Trikot, Foto und den QR-Zugang.', 'The profile. In your child’s view you find the membership fee, jersey, photo and QR access here.') : ein('Dein Profil: Mitgliedsbeitrag, Trikot, Foto und deine Daten.', 'Your profile: membership fee, jersey, photo and your details.')) },
      { ziel: '#menueSprache', text: () => ein('Rechts oben im Menü: Sprache wählen, darüber hell oder dunkel.', 'In the menu at the top right: choose the language, and light or dark above it.') },
      { ziel: '#menueStart', wennDa: true, text: () => ein('Womit soll die App aufgehen? Das stellst du hier ein.', 'Choose here what the app shows when it opens.') },
      { ziel: '#menueKalender', wennDa: true, text: () => ein('Kalender-Abo: Alle Termine erscheinen kostenlos in deinem Handykalender.', 'Calendar subscription: all dates appear in your phone’s calendar, free of charge.') },
      { ziel: '#menuePush', wennDa: true, text: () => ein('Wichtig: Schalte hier die Benachrichtigungen ein. Dann erfährst du sofort, wenn ein Training ausfällt.', 'Important: turn on notifications here. Then you know right away when a session is cancelled.') },
      { ziel: '#installieren', wennDa: true, text: () => ein('Leg die App auf den Startbildschirm. Am iPhone kommen Benachrichtigungen nur so an.', 'Add the app to your home screen. On an iPhone, notifications only work that way.') },
      { ziel: '#knopfAnleitung', text: () => ein('Hier kannst du alles nachlesen und dir jede Funktion zeigen lassen.', 'Look everything up here and let the app show you each feature.') }] },
  { id: 'startbildschirm', kapitel: 'grund', titel: 'App auf den Startbildschirm legen', seiten: [],
    text: ['iPhone/iPad: Seite in <strong>Safari</strong> öffnen → Teilen-Symbol (Quadrat mit Pfeil) → <strong>„Zum Home-Bildschirm“</strong>.',
      'Android: Seite in <strong>Chrome</strong> öffnen → Menü <strong>⋮</strong> oben rechts → <strong>„App installieren“</strong> bzw. „Zum Startbildschirm hinzufügen“.',
      'Danach startet die App wie jede andere – und nur so kommen Benachrichtigungen aufs iPhone.'],
    tour: [{ ziel: '#installieren', text: 'Tipp drauf: Hier steht die Anleitung für iPhone und Android.' }] },
  { id: 'start', kapitel: 'grund', titel: 'Die Startseite', seiten: ['start'],
    text: ['Als Mitglied siehst du ganz oben dein nächstes Training und sagst dort gleich mit <strong>Dabei</strong> oder <strong>Nicht dabei</strong> Bescheid.', 'Dann kommen die News: neue Termine, Absagen, Erinnerungen, Livestreams.', 'Darunter stehen die weiteren Termine.'],
    tour: [{ seite: 'start', ziel: '#startNews > *', wennDa: true, text: 'Die News: alles Neue für dich, mit Link direkt zum Termin.' },
      { seite: 'start', ziel: '#startNaechste, #startKassa', text: (b) => (ansicht(b) === 'kassier' ? 'Was in der Kassa gerade offen ist.' : 'Deine nächsten Trainings auf einen Blick.') }] },
  { id: 'ansicht', kapitel: 'grund', titel: 'Ansicht wechseln (Mitglied, Trainer:in, Obmann, Kassier)', seiten: [], nurMehrere: true,
    text: ['Wer mehrere Rollen hat, schaltet oben am Goldstrich die Ansicht um. Jede Ansicht hat ihre eigenen Reiter unten.',
      'Ab drei Ansichten liegen die Knöpfe <strong>übereinander</strong>: <strong>Nach links wischen</strong> schiebt den vordersten nach hinten, <strong>nach rechts wischen</strong> holt den hintersten nach vorne, endlos in beide Richtungen. <strong>Antippen</strong> zeigt alle Ansichten als Liste.',
      'Die App öffnet sich in der Ansicht <strong>Mitglied</strong>, bei Mama und Papa als <strong>Fan</strong>. Ändern: Menü ☰ → <strong>Ansicht beim Öffnen</strong>.'],
    tour: [{ ziel: '#ansichtStapel, #ansichtLeiste .umschalter', text: (b) => (ANSICHTEN.filter((r) => ansichtMoeglich(b, r)).length > 2 ? 'Wisch hier nach links oder rechts, um die Ansicht zu wechseln. Antippen zeigt alle als Liste.' : 'Hier wechselst du die Ansicht.') },
      { ziel: '#menueAnsichtWahl', text: 'Mit welcher Ansicht soll die App aufgehen?' }] },
  { id: 'f-kalender', kapitel: 'fan', titel: 'Kalender und Kalender-Abo', seiten: [],
    text: ['Der Reiter <strong>Kalender</strong> zeigt die Spiele der Kader, denen du folgst. „Alle Teams“ zeigt alle Spiele des Vereins.', '<strong>Kalender-Abo</strong>: Die Spiele erscheinen kostenlos in deinem Handykalender und bleiben von selbst aktuell.'],
    tour: [{ seite: 'spieltage', ansicht: 'fan', ziel: '#fanAbo', text: 'Kalender-Abo: Die Spiele deiner Teams landen automatisch in deinem Handykalender.' }] },
  { id: 'f-folgen', kapitel: 'fan', titel: 'Noch jemandem folgen', seiten: [],
    text: ['Tipp oben auf dein Bild: Im <strong>Profil</strong> steht, wem du folgst und in welchem Kader diese Person spielt.', '<strong>Weiteren Fan-Code scannen</strong> öffnet die Kamera. Du kannst auch ein Bild des Codes auswählen oder den Link einfügen. Danach siehst du auch diese Spiele im Kalender und im Abo.', 'Die Person sieht deinen Namen und dein Foto, falls du eines hochgeladen hast. Mit <strong>Entfolgen</strong> ist das wieder vorbei.'],
    tour: [{ seite: 'profil', ansicht: 'fan', ziel: '#fanScan', text: 'Fan-Code von jemand anderem scannen – dann siehst du auch diese Spiele.' }] },
  { id: 'stapel', kapitel: 'grund', titel: 'Reiter-Stapel in der unteren Leiste', seiten: ['updates'],
    text: ['Zusammengehörige Reiter liegen als <strong>Stapel</strong> übereinander (zu erkennen an den kleinen Punkten unter dem Namen), z. B. <strong>Verein</strong>: Start, Events, Live. Jeder Stapel hat sein Symbol, darunter steht die Karte, die sich beim Tippen öffnet, und so viele Punkte wie Karten im Stapel.',
      '<strong>Kurz tippen</strong> öffnet den zuletzt genutzten Reiter des Stapels – sein Name steht unter dem Symbol.',
      '<strong>Gedrückt halten und seitlich ziehen</strong>: Die Glas-Linse wandert über die Stapel, darüber blättert ein Kartenstapel mit ihrem Inhalt mit (die vorderste Karte wandert seitlich nach hinten). Loslassen öffnet den Stapel unter dem Finger, nach oben wegziehen bricht ab. Bei der Reiter-Leiste oben geht es genauso, dort liegt der Kartenstapel mit den Reitern darunter.',
      '<strong>In der Mitte des Bildschirms nach links oder rechts wischen</strong> blättert zum nächsten bzw. vorigen Reiter des aktiven Stapels. Oben zeigt eine kleine Reiter-Leiste, wo du bist – antippen springt direkt hin. Am PC drehen die Pfeiltasten den Stapel weiter.',
      'Wo die Seite selbst seitlich wischt (z. B. Update-Karten), gilt dort dieses Wischen – daneben blätterst du die Reiter.',
      'Von links nach rechts – Mitglied: Updates · Verein · Kalender · Buffet. Trainer:in: Updates · Verein · Kalender (Termine, Spieltage, Buffet, Sondertrainings, Anwesenheit) · Team (Kader, Trikot) · Abrechnung (PRAE, Beleg). Obmann: Updates · Verein · Kalender (Termine, Spieltage, Buffet, Ferienplan, Hallen) · Mitglieder (Mitglieder, Anwesenheit, Trikot) · Finanzen. Kassier: Updates · Verein · Kassa. Fan: Updates · Verein · Kalender (nur Spiele). Das <strong>Profil</strong> öffnest du in jeder Ansicht mit deinem Profilbild oben.',
      'Die App lädt die Reiter <strong>vorab im Hintergrund</strong>: Mitglied, Trainer:in und Kassier gleich nach dem Start alle, die Obmann-Ansicht immer den Stapel, in dem du gerade bist. Beim Antippen sind die Daten dann meist schon da.',
      '<strong>Updates</strong>: Neue Funktionen stehen dort 3 Tage lang als Karten – so viele Punkte, so viele Neuheiten. Auf der Karte seitlich wischen dreht sie wie einen Würfel weiter, nach unten wischen scrollt ganz normal die Seite.'],
    tour: [{ ziel: '#navi a.stapel', klick: true, text: 'Ein Stapel: Tipp drauf, dann öffnet er sich. Gedrückt halten und ziehen schiebt dich zu den anderen Stapeln.' },
      { ziel: '#reiterLeiste', text: 'Die Reiter des aktiven Stapels – antippen springt direkt hin.' }] },
  { id: 'menue', kapitel: 'grund', titel: 'Menü: Darstellung, Kalender-Abo, Benachrichtigungen', seiten: [],
    text: ['☰ oben rechts: <strong>Sprache</strong> (Deutsch/English), hell/dunkel, <strong>Layout</strong> (eigene Farben für Linien, Tasten, Karten, Stapelkarten und Hintergrund – die Schrift passt sich automatisch an; die Vorlagen gibt es in Hell und Dunkel), Startseite, <strong>Kalender-Abo</strong> (kostenlos – Termine im Handy-Kalender, mit Link zum Zu-/Absagen), Benachrichtigungen, <strong>Datenschutz &amp; Impressum</strong>, <strong>Kontakt per E-Mail</strong> an den Verein, Abmelden.', 'Handy verloren oder verborgt? <strong>Auf allen Geräten abmelden</strong> beendet deine Anmeldung überall. Danach meldest du dich mit einem neuen Code per E-Mail wieder an.', 'Ganz unten links führt der runde Knopf zum <strong>Instagram</strong>-Profil des Vereins.'],
    tour: [{ ziel: '#menueKalender', text: 'Kalender-Abo: Termine erscheinen automatisch in deinem Kalender (stündlich aktuell).' },
      { ziel: '#menuePush', text: 'Benachrichtigungen einschalten, damit du Absagen sofort erfährst.' },
      { ziel: '#menueLayout', text: 'Layout: Farben nach deinem Geschmack, mit Vorlagen (jede in Hell und Dunkel) und „Zurücksetzen“.' }] },
  { id: 'feedback', kapitel: 'grund', titel: 'Feedback an den Verein (Fehler, Wünsche, Ideen)', seiten: [],
    text: ['Ganz unten, unter den Stapeln: <strong>Feedback</strong> antippen.',
      '<strong>Absender</strong>: dein Profil (der Verein kann dir antworten) oder <strong>Anonym</strong> (die Mail enthält weder Namen noch E-Mail-Adresse).',
      'Betreff und Nachricht eingeben – so lang du willst. Die Leiste über dem Textfeld formatiert wie in Word: <strong>F</strong>ett, <em>K</em>ursiv, <u>U</u>nterstrichen, <s>durchgestrichen</s>, Aufzählung, Nummerierung, Einrücken (Unterpunkte), Überschrift, Zitat, Trennlinie, Formatierung entfernen, Rückgängig.',
      '<strong>Bilder hinzufügen</strong> (bis zu 10, z. B. Bildschirmfotos eines Fehlers). Am Computer gehen auch Einfügen (Strg+V) und Hineinziehen.',
      '<strong>Absenden</strong> schickt alles als E-Mail an das Vereinspostfach. Schließt du das Fenster vorher, bleibt der Entwurf erhalten, solange die App offen ist.'],
    tour: [{ ziel: '#feedbackKnopf', text: 'Feedback: Fehler melden oder Ideen schicken – tipp drauf!', klick: true },
      { ziel: '.fb-absender', text: 'Absender wählen: dein Profil oder anonym.' },
      { ziel: '.fb-leiste', text: 'Formatieren wie in Word: Fett, Kursiv, Listen, Nummerierung …' },
      { ziel: '.fb-bild-knopf', text: 'Bilder anhängen, damit man den Fehler gleich sieht.' },
      { ziel: '#fbSenden', text: 'Absenden – die Nachricht geht als E-Mail an den Verein.' }] },
  { id: 'events', kapitel: 'grund', titel: 'Events und Livestreams', seiten: ['events', 'live'],
    text: ['Reiter <strong>Events</strong>: Heimspiele, Weihnachtsfeier, Grillfest.', 'Reiter <strong>Live</strong>: YouTube-Livestreams unserer Heimspiele und die Bibliothek vergangener Übertragungen.',
      '<strong>Teilen</strong>: Bei jedem Event und oben in jedem geöffneten, kommenden Termin, auch bei Trainings. Danach WhatsApp und die Gruppe auswählen und abschicken. Mitgeschickt werden Titel, Tag, Uhrzeit und Ort, bei Terminen auch der Link zum Zu- oder Absagen (nicht bei Heimspielen aus dem Reiter Events). Den Link kann nur nutzen, wer sich anmelden kann und den Termin selbst sieht.',
      'Am <strong>iPhone</strong> öffnet der Link immer den Browser, nicht die App am Home-Bildschirm. Am <strong>Android</strong>-Handy öffnet er normalerweise die installierte App.'],
    tour: [{ seite: 'events', ziel: '#evInhalt', text: 'Alle Events der nächsten Monate.' },
      { seite: 'live', ziel: '#evInhalt', text: 'Livestreams: 🔴 Live führt direkt zu YouTube, darunter die Bibliothek.' }] },

  { id: 'instagram', kapitel: 'grund', titel: 'Instagram', seiten: ['instagram'],
    text: ['Reiter <strong>Instagram</strong>: die letzten Beiträge von @usc_eugendorf_volleyball. Ein Tipp auf das Bild öffnet den Beitrag auf Instagram.', 'Bei einem neuen Beitrag steht 3 Tage lang ein Hinweis in den <strong>News</strong> auf Start.',
      '<strong>Storys</strong>: Hat der Verein gerade eine Story, steht ganz oben auf Start und hier ein runder Kreis. Der bunte Ring heißt: noch nicht gesehen. Tipp drauf, rechts tippen blättert weiter, gedrückt halten hält an. Videos laufen auf Instagram.'],
    tour: [{ seite: 'instagram', ziel: '#instaInhalt', text: 'Die neuesten Beiträge des Vereins – Tipp aufs Bild öffnet Instagram.' }] },
  { id: 'fans', kapitel: 'grund', titel: 'Meine Fans', seiten: [],
    text: ['Profil, Karte <strong>Meine Fans</strong> → <strong>Fan einladen</strong> (Trainer:in, Kassier und Obmann auch auf der Startseite): Familie und Freunde scannen den QR-Code oder bekommen den Link. Ein Code gilt für eine Person und 7 Tage, einladen kannst du beliebig viele.',
      'Ein Fan folgt dir und sieht im Kalender die Spiele deiner Teams, dazu Heimspiele, Livestreams und Instagram – keine Nachnamen, Bilder, Chats, Fahrgemeinschaften oder Zusagen. Er kann auch Codes von anderen scannen und folgt dann mehreren.',
      'Darunter siehst du deine Fans mit Foto und Namen. Das Foto lädt der Fan freiwillig selbst hoch, sichtbar ist es nur für dich und den Vorstand. Ein Tipp auf einen Fan zeigt <strong>Sperren</strong>, offene Codes ziehst du darunter zurück. Der Obmann sieht alle Fans und kann sie wieder freigeben oder löschen.'],
    tour: [{ seite: ['profil', 'start'], ziel: '#fanNeu', text: 'Fan-QR für eine Person, 7 Tage gültig. Darunter stehen deine Fans.' }] },
  { id: 'fanshop', kapitel: 'grund', nurShop: true, titel: 'Fanshop (Entwurf)', seiten: ['fanshop', 'shop-fruehling', 'shop-ostern', 'shop-sommer', 'shop-herbst', 'shop-winter', 'shop-weihnachten', 'shop-sonder', 'shop-maskottchen', 'kollektionen'],
    text: ['Den Reiter <strong>Fanshop</strong> gibt es in der Ansicht <strong>Mitglied</strong> (und bei Fans). Oben wählst du die Edition: Standard, Frühling, Ostern, Sommer, Herbst, Winter, Weihnachten, Sonder-Editionen (Japan / Sakura und Anime / RAM SPIKE), Maskottchen – oben steht das Emblem der Edition.',
      'Tipp auf ein Bild öffnet den Artikel groß.',
      '<strong>Kollektionen</strong> (letzter Punkt der Auswahl): Komplettpakete je Edition – der Umfang folgt.',
      'Für Kinder: Statt „In den Warenkorb“ steht im Artikel <strong>„Auf die Wunschliste“</strong>. Selbst kaufen geht erst ab 16 und mit eigener E-Mail-Adresse.',
      'Für Mama und Papa: Die Wünsche deines Kindes stehen in <strong>deinem Fanshop</strong> oben, je Kind eine Liste. Dort legst du sie später in den Warenkorb oder nimmst sie mit ✕ herunter. Beim ersten Tipp auf „In den Warenkorb“ bestätigt dich der Obmann, das ist nur einmal nötig. Siehst du stattdessen selbst nur „Auf die Wunschliste“, bist du noch nicht als Elternteil eingetragen: Anleitung ganz oben, „Einführung nochmal starten“.',
      'Der Shop ist <strong>in Arbeit</strong> und nur für ausgewählte Personen freigeschaltet. Bestellen geht noch nicht.'],
    tour: [{ seite: 'fanshop', ziel: '#fsHinweis', text: 'Der angepinnte Hinweis: Der Fanshop ist noch in Arbeit, nur ein Entwurf.' },
      { seite: 'fanshop', ziel: '#shopWahl', text: 'Hier wechselst du die Edition.' },
      { seite: 'fanshop', ziel: '#fsRaster .fs-oeffnen', text: 'Tipp auf ein Bild öffnet den Artikel.' },
      { seite: 'kollektionen', ziel: '#fkBilder .fs-oeffnen', text: 'Die Kollektionen: ein Komplettpaket je Edition.' }] },
  { id: 'zoom', kapitel: 'grund', titel: 'Woche und Monat im Querformat', seiten: [],
    text: ['Im Reiter <strong>Termine</strong> füllen <strong>Woche</strong> und <strong>Monat</strong> den ganzen Bildschirm im Querformat, dreh das Handy dazu einfach zur Seite. Steht das Bild auf dem Kopf, tippe auf den Knopf mit den zwei Pfeilen.',
      'Wische nach links oder rechts, um zur nächsten oder vorigen Woche bzw. zum nächsten Monat zu kommen. Das geht auch oben mit ‹ und ›. <strong>Heute</strong> springt zum heutigen Tag. <strong>‹ Zurück</strong> links oben bringt dich dorthin, woher du gekommen bist.',
      'Im <strong>Monat</strong> stehen links die Kalenderwochen: Antippen öffnet diese Woche, ‹ Zurück führt wieder in den Monat. Ist kein Platz für alle Termine, steht z. B. „+2“ dabei.',
      'In der <strong>Woche</strong> öffnet ein Tipp das Training. Halle antippen (VSE, MSE, VSK): Ihre Termine stehen vorne, die anderen grau dahinter.',
      'In der <strong>Wochenansicht</strong> ein Training gedrückt halten: Es erscheint groß mit Zeit, Ort, Trainer:innen und Zusagen – auch wenn sich Trainings überlappen.',
      'Einen <strong>Tag</strong> gedrückt halten, in Woche oder Monat: Es öffnet sich die Übersicht mit allen Terminen dieses Tages.',
      'Darfst du Termine anlegen? Dann markiert ein kurzer Tipp den Tag, nochmal tippen hebt es auf. Mit <strong>+</strong> rechts oben ist das Datum dann schon ausgefüllt.', '<strong>Öffnen</strong> führt in den Termin, ✕ oder ein Tipp daneben schließt.'],
    tour: [{ seite: 'termine', sicht: 'woche', ziel: '.kal-block', bis: '.kal-zoom', text: 'Halte dieses Training kurz gedrückt, dann erscheint es groß.' },
      { ziel: '.kal-zoom .kz-liste', text: 'Hier stehen Zeit, Ort, Trainer:innen und Zusagen. Ein Tipp daneben schließt es wieder.' }] },
  { id: 'zeitstrahl', kapitel: 'grund', titel: 'Zeitstrahl: durch die Saison springen', seiten: [],
    text: ['Reiter <strong>Termine</strong> → Ansicht <strong>Liste</strong>: Der Zeitstrahl geht vom 1. September bis zum 31. August. <strong>Heute</strong> ist ein Regler: Zieh ihn nach links oder rechts, dann läuft die Liste mit. Ganz oben steht der Termin, der dem Regler am nächsten ist, und auf dem Regler sein Datum.',
      'Der <strong>Knopf links</strong> springt zum Anfang der Saison und zeigt alle Termine bis heute. Der <strong>Knopf rechts</strong> springt zum letzten Termin der Saison.',
      '<strong>Regler antippen</strong> bringt dich zum heutigen Tag zurück, der Punkt auf der Linie zeigt, wo er liegt. <strong>Vergangenes ausblenden</strong> lässt die Liste bei heute beginnen, der Knopf links holt es wieder.'],
    tour: [{ seite: 'termine', sichtSonst: 'liste', ziel: '#zeitstrahl .zs-regler', wennDa: true, text: 'Zieh den Regler nach links oder rechts, die Liste läuft mit. Antippen springt zu heute.' },
      { ziel: '#zeitstrahl [data-anfang]', wennDa: true, text: 'Hier springst du zum 1. September und siehst alles bis heute. Rechts geht es ans Ende der Saison.' }] },
  { id: 'person', kapitel: 'grund', titel: 'Profil einer Person öffnen, Zurück', seiten: ['person'],
    text: ['Im Termin auf einen runden Kopf bei Trainer:innen, Zusagen oder Absagen tippen → das Profil dieser Person öffnet sich. Hat die Person Social-Media-Profile eingetragen, stehen sie dort als Knöpfe. Haupttrainer, 2. Trainer und Assistenz stehen im Termin je in einer eigenen Zeile (🔑 = Verantwortliche bei Hobby Kraiwiesen).',
      'Was du siehst, hängt von deiner Ansicht ab: Mitglieder sehen Name und Kader (wenn die Person das im Profil erlaubt), Trainer:innen bei eigenen Kadern auch Geburtsdatum und Telefon, der Obmann alle Stammdaten.',
      '<strong>‹ Zurück</strong> oben links bringt dich immer genau dorthin, woher du gekommen bist.'],
    tour: [{ seite: 'termine', sichtSonst: 'liste', ziel: TOUR_TRAINING, text: 'Tipp auf ein Training.', klick: true },
      { ziel: '.pkopf-link', text: 'Tipp auf eine Person – ihr Profil öffnet sich.', klick: true },
      { ziel: '.person-karte [data-zurueck]', text: '‹ Zurück bringt dich wieder in den Termin.' }] },

  // ── Mitglied ──
  { id: 'zusagen', kapitel: 'spieler', titel: 'Dabei oder nicht dabei', seiten: ['termine'],
    text: ['Reiter <strong>Kalender</strong>: Termine und Spieltage. Auf jeder Terminkarte tippst du auf <strong>Dabei</strong> oder <strong>Nicht dabei</strong>. Bei „Nicht dabei“ tippst du noch auf den Grund, dann ist die Absage schon verschickt. Nur bei „Sonstiges“ schreibst du kurz dazu, warum. Mit <strong>Ändern</strong> überlegst du es dir anders. Die Knöpfe stehen auch auf der Startseite und im geöffneten Termin. Der Knopf <strong>Heute</strong> springt zum heutigen Tag. Ist heute frei, steht darunter gleich dein nächster Termin.',
      'Je nach Einstellung der Haupttrainer:in bist du bei Terminen schon <strong>automatisch zugesagt</strong>, dann musst du nur absagen, wenn du nicht kommst. Das steht direkt bei den Knöpfen. Sonst bleibst du uneingetragen, bis du selbst zu- oder absagst.',
      'Manche Trainings haben eine Anmeldefrist (meist 24 h). Danach gilt es als Spätmeldung – die Ampel zeigt, wie viele du im Semester noch hast.',
      'Fehlt deine Antwort, erinnert dich die App am Nachmittag vor der Anmeldefrist mit einer Nachricht, wenn deine Haupttrainer:in das eingeschaltet hat. Dafür müssen im Menü ☰ die Benachrichtigungen an sein.',
      'Warst du angemeldet und sagst in den letzten <strong>12 Stunden</strong> vor dem Training ab, gib bitte einen Grund an. Ein Tipp auf den Grund reicht.',
      'Sind 1 h vor Beginn zu wenige angemeldet, fällt das Training automatisch aus – du bekommst eine Nachricht.'],
    tour: [{ seite: 'termine', ansicht: 'spieler', sicht: 'liste', ziel: '[data-zl]', wennDa: true, text: 'Hier sagst du mit einem Tipp, ob du dabei bist. Mit „Ändern“ nimmst du es zurück.' }] },
  { id: 'fahrt', kapitel: 'spieler', titel: 'Fahrgemeinschaft und Chat je Termin', seiten: [],
    text: ['Im Termin unten: <strong>🚗 Fahrgemeinschaft</strong> → „+ Ich fahre“ (Abfahrt, Hin/Rück, freie Plätze, Treffpunkt) oder bei einer bestehenden Fahrt „Mitfahren“.',
      '<strong>💬 Chat</strong>: Nachricht an alle in diesem Termin. Halte eine Nachricht gedrückt, um sie zu <strong>kopieren</strong> oder zu <strong>löschen</strong>. Löschen kannst du deine eigenen, der Obmann alle. Am Computer geht auch die rechte Maustaste.'],
    tour: [{ seite: 'termine', ansicht: 'spieler', sichtSonst: 'liste', ziel: TOUR_TRAINING, text: 'Tipp auf ein Training, um es zu öffnen.', klick: true },
      { ziel: '#terminExtras', text: 'Fahrgemeinschaft und Chat für genau diesen Termin.' }] },
  { id: 'profil', kapitel: 'spieler', titel: 'Profil, Profilbild, Spitzname', seiten: ['profil'],
    text: ['Dein <strong>Profilbild oben</strong> öffnet in jeder Ansicht dein Profil: Mitgliedskarte, deine Daten ändern, Profilbild (nur mit Zustimmung, bei Kindern durch die Eltern) und Spitzname.',
      'Nach dem Auswählen schiebst du das Foto im runden Rahmen zurecht: ein Finger verschiebt, zwei Finger oder der Regler zoomen. Dann <strong>Übernehmen</strong>.',
      'Unter dem Bild steht bei <strong>Sichtbarkeit</strong>, ob du zugestimmt hast. Antippen klappt den Hinweis auf oder zu. Nimmst du den Haken weg, wird dein Bild nach einer Rückfrage entfernt.',
      'Der Spitzname erscheint in den Zu-/Absagelisten statt deines Vornamens.',
      'Unter der Mitgliedskarte stehen <strong>Mein Trainingskader</strong> (z. B. Kleinfeld, Minivolleys, Leistungskader) und <strong>Mein Turnierkader</strong> (U-Kader und Landesliga): antippen, deine Gruppen anhaken, speichern. Danach richten sich deine Termine.',
      'Auf der Mitgliedskarte trägst du ein, <strong>seit wann du im Verein bist</strong>. Das Jahr genügt, der Monat ist freiwillig. Sehen können es nur du und der Vorstand.',
      '<strong>Social Media</strong> (freiwillig): Link zu Instagram, TikTok & Co. einfügen – die App erkennt die Plattform und zeigt Logo und Kontonamen. Andere Mitglieder sehen das nur, wenn du unter „Wer sieht mich?“ auch andere Mitglieder erlaubst.'],
    tour: [{ seite: 'profil', ziel: '#profilBildKarte', text: 'Profilbild hochladen und Spitzname eintragen.' },
      { seite: 'profil', ziel: '#formProfil', text: 'Hier änderst du Telefonnummer, Adresse und Co.' }] },
  { id: 'kontakt', kapitel: 'grund', titel: 'Anrufen und Kontakt speichern', seiten: [],
    text: ['Neben Telefonnummern steht ein runder <strong>Anruf-Knopf</strong>: antippen, und das Handy öffnet den Anruf.',
      '<strong>Zu Kontakten hinzufügen</strong> füllt Name, Telefonnummer und E-Mail-Adresse für dich aus. Am iPhone öffnet sich der fertige Kontakt: ganz unten „Neuen Kontakt erstellen“ antippen und speichern. Am Android-Handy die gespeicherte Datei öffnen.',
      'Beides findest du auf deiner Mitgliedskarte im Profil und, wenn du die Telefonnummer sehen darfst, im Profil einer Person.'],
    tour: [{ seite: 'profil', ziel: '.mitgliedskarte .kontakt-knopf', text: 'Öffnet den ausgefüllten Kontakt. Der runde Knopf bei der Nummer ruft an.' }] },
  { id: 'trikot', kapitel: 'spieler', titel: 'Trikot: Nummer, Größe, Abstimmung', seiten: [],
    text: ['Im <strong>Profil</strong> steht je Trikot deines Kaders eine Karte 👕: Variante antippen (die Mehrheit im Kader entscheidet), Trikotnummer wählen und – falls vorgegeben – die Größe. Speichern.',
      'Jede Nummer gibt es je Trikot nur einmal; schon vergebene fehlen in der Liste. ',
      '<strong>Du hast schon ein Trikot?</strong> Gib in der Mitgliedskarte unter „Trikot“ die Nummer ein, die draufsteht, und tippe auf „Übermitteln“. Sobald der Obmann sie bestätigt, gilt das Trikot als bezahlt.',
      '<strong>Damen und Mixed:</strong> 1LLD, 2LLD, 3LLD, 1LL Mixed und 2LL Mixed haben eigene Trikots. Spielst du in mehreren dieser Teams, bekommst du eines je Team. In der Mitgliedskarte stehen sie untereinander, jedes mit eigener Nummer.',
      'Ersatznummern (z. B. 40–59, ohne Namen am Trikot) vergeben nur Obmann oder Trainer:in. Eltern mit mehreren Kindern sehen je Kind eine Karte.'],
    tour: [{ seite: 'profil', ziel: '.beitrag.trikot', text: 'Schon ein Trikot? Nummer eingeben und auf „Übermitteln“ tippen. Hier siehst du auch, ob der Obmann es bestätigt hat.' },
      { seite: 'profil', ziel: '.tr-profil', text: 'Variante wählen, Nummer und Größe eintragen – Speichern.' }] },
  { id: 'kindqr', kapitel: 'spieler', titel: 'Eltern: eigener Zugang fürs Kind (QR-Code)', seiten: [],
    text: ['Viele Kids sind mit der E-Mail-Adresse von Mama oder Papa angemeldet. Bei der Erstanmeldung fragt die App deshalb: <strong>Wem gehöre ich?</strong> Mama, Papa oder mir selbst.',
      'Als Elternteil: in die Ansicht deines Kindes wechseln, oben aufs <strong>Profilbild</strong> tippen → <strong>„Eigener QR-Zugang für …“</strong> → das Kind scannt den QR-Code mit der Kamera seines Handys.',
      'Der Code gilt einmal und 30 Tage. Danach ist dein Kind auf seinem Handy angemeldet und sagt selbst zu oder ab – du bleibst auf deinem angemeldet.',
      'Siehst du den Knopf nicht? Dann bist du noch nicht als Elternteil eingetragen (ganz oben „Einführung nochmal starten“) oder dein Kind ist noch nicht mit deinem Zugang verknüpft – bitte beim Obmann melden.'],
    tour: [{ seite: 'profil', ansicht: 'spieler', ziel: '[data-kind-qr]', text: 'Tipp auf „Eigener QR-Zugang für …“.', klick: true },
      { ziel: '.kind-qr-ziel .qr-box', text: 'Diesen QR-Code scannt dein Kind mit der Kamera seines Handys. Einmal gültig, 30 Tage lang.' }] },
  { id: 'zahlen', kapitel: 'spieler', titel: 'Mitgliedsbeitrag zahlen', seiten: [],
    text: ['Im Profil zeigt jede Karte ✓ (bezahlt) oder ✗ mit Fälligkeit.', '„Zahlen“ öffnet einen QR-Code für deine Banking-App (IBAN, Betrag, Verwendungszweck schon drin).',
      'Danach „Ich habe bezahlt“ anhaken – der Obmann bestätigt nach dem Kontoauszug.'] },
  { id: 'buffet', kapitel: 'spieler', titel: 'Buffet bei Heimspielen', seiten: ['buffet'],
    text: ['Reiter <strong>Buffet</strong>: in einen Dienst eintragen oder etwas zum Mitbringen (Kuchen, Salat) übernehmen.'],
    tour: [{ seite: 'buffet', ansicht: 'spieler', ziel: '#buffetInhalt', text: 'Hier trägst du dich für einen Buffet-Dienst ein.' }] },
  { id: 'inaktiv', kapitel: 'spieler', titel: 'Pause vom Verein', seiten: [],
    text: ['Profil → <strong>„Inaktiv setzen“</strong>: die App ruht bis auf die Startseite.', 'Zurück mit <strong>„Reaktivieren“</strong> – der Obmann bestätigt und teilt dich wieder einem Kader zu. Bis dahin siehst du nur die Startseite.'] },

  // ── Trainer:in ──
  { id: 'hallenwahl', kapitel: 'grund', titel: 'Kalender: nur eine Halle ansehen', seiten: ['termine'],
    text: ['Über den Terminen stehen <strong>VSE</strong> (VS Eugendorf), <strong>MSE</strong> (MS Eugendorf) und <strong>VSK</strong> (VS Kraiwiesen). Tippst du eine Halle an, zeigen <strong>Liste</strong> und <strong>Heute</strong> nur mehr ihre Termine. In <strong>Woche</strong> und <strong>Monat</strong> bleiben sie farbig, alle anderen werden grau. Noch einmal antippen zeigt wieder alles.',
      'Wechselst du in einen anderen Reiter und kommst zurück, siehst du wieder alle Hallen.'],
    tour: [{ seite: 'termine', ziel: '.hallen-leiste', text: 'Halle antippen: Hier stehen dann nur mehr ihre Termine. Nochmal antippen zeigt wieder alles.' }] },
  { id: 't-termine', kapitel: 'trainer', titel: 'Meine Trainings: Liste, Heute, Woche, Monat', seiten: ['termine'],
    text: ['Reiter <strong>Termine</strong>: oben zwischen Liste, Heute, Woche und Monat wechseln. Beim Öffnen steht dort immer <strong>Heute</strong> mit den Terminen von heute.',
      '<strong>Woche</strong> und <strong>Monat</strong> öffnen sich groß im Querformat, mit Wischen blätterst du weiter. Ein Tipp auf die Kalenderwoche im Monat öffnet diese Woche, „‹ Zurück“ führt wieder zurück. In den Blöcken der Woche stehen die Zu- und Absagen (✓ / ✗) als Zahl, wenn genug Platz ist.', 'Im Termin siehst du alle Zu- und Absagen mit Profilbildern.'],
    tour: [{ seite: 'termine', ansicht: 'trainer', ziel: '.sicht-umschalter', text: 'Liste, Heute, Woche oder Monat – wie du magst.' }] },
  { id: 't-umtragen', kapitel: 'trainer', titel: 'Zu- und Absagen eintragen (ziehen)', seiten: [],
    text: ['Im Termin stehen unter den Zusagen die Absagen und darunter alle aus dem Kader, die noch <strong>ohne Antwort</strong> sind. Gibt dir z. B. ein Elternteil Bescheid, trägst du es selbst ein: Bild <strong>gedrückt halten</strong> und zu <strong>„Zusagen“</strong> oder <strong>„Absagen“</strong> ziehen, zurück genauso. Bei einer Absage kannst du einen Grund wählen. Geht auch noch bis 14 Tage nach dem Training.',
      'Die Person bekommt eine Nachricht, und die Änderung wird mit deinem Namen protokolliert (Tab „App-Protokoll“ in der Obmann-Datei). Der Obmann kann das bei allen Trainings.',
      'Bei Turnieren und <strong>Teamevents</strong> geht es genauso. Beim Teamevent stehen alle Mitglieder der gewählten Kader in der Liste. Eintragen kann, wer es angelegt hat, die Haupttrainer:innen dieser Kader und der Obmann.'],
    tour: [{ seite: 'termine', ansicht: 'trainer', sichtSonst: 'liste', ziel: TOUR_TRAINING, text: 'Tipp auf ein Training, um es zu öffnen.', klick: true },
      { ziel: '.td-koepfe[data-zone="zu"]', text: 'Bild gedrückt halten und zu „Zusagen“ oder „Absagen“ ziehen. Darunter stehen alle, die noch nicht geantwortet haben.' }] },
  { id: 't-absagen', kapitel: 'trainer', titel: 'Training absagen, Vertretung, Assistenz', seiten: [],
    text: ['Im Termin: <strong>Training absagen</strong> (mit Grund). Alle aus der Gruppe bekommen eine Nachricht, wenn sie die Benachrichtigungen eingeschaltet haben. In den Trainerdateien fällt das Training von selbst weg, auch wenn es wegen einer Hallensperre ausfällt.',
      'Im Termin steht oben der <strong>Haupttrainer</strong>. Mit <strong>„Ersatz“</strong> wählst du, wer übernimmt. Mit dem Haken <strong>„2. Trainer“</strong> kommt eine zweite Person dazu: Zur Wahl stehen alle Trainer:innen, „zeitgleich“ heißt, die Person leitet zur selben Zeit ein anderes Training.',
      'Du kannst nicht und weißt niemanden? Im Termin auf <strong>„Ich kann nicht: Vertretung suchen“</strong> tippen. Alle Trainer:innen, die zu dieser Zeit frei sind, bekommen eine Benachrichtigung. Wer zuerst auf <strong>„Ich übernehme“</strong> tippt, wird eingetragen, und du bekommst Bescheid. Bis dahin bleibt das Training bei dir.',
      'Sucht jemand anderes eine Vertretung, steht die Anfrage bei dir auf <strong>Start</strong>. Kannst du nach deiner Zusage doch nicht, tippst du im Termin auf „Ersatz entfernen“ – dann läuft die Suche wieder.',
      '<strong>Assistenz</strong>: ab Trainingsbeginn (bis 14 Tage danach) zur Wahl stehen die Assistent:innen, auch mehrere gleichzeitig. Bei 2. Trainer und Assistenz gleich: Bild antippen, und es wandert ins Feld darüber, nochmals antippen holt es zurück. Oder das Bild gedrückt halten und hinziehen wie bei den Zu- und Absagen. Mit dem Knopf <strong>„… eintragen“</strong> speichern. Die Stunden landen jeweils in deren Trainerdatei.',
      'Abgesagt, aber doch trainiert? Im abgesagten Termin <strong>✓ Hat doch stattgefunden</strong> – geht auch rückwirkend und ohne Anmeldungen.'],
    tour: [{ seite: 'termine', ansicht: 'trainer', sichtSonst: 'liste', ziel: TOUR_TRAINING, text: 'Tipp auf ein Training, um es zu öffnen.', klick: true },
      { ziel: '.tt-haupt', text: 'Haupttrainer: „Ersatz“ wählt, wer übernimmt. Der Haken „2. Trainer“ holt eine zweite Person dazu.' }] },
  { id: 't-ferien', kapitel: 'trainer', titel: 'Eigenes Training ändern: Ort und Uhrzeit, auch als Serie', seiten: [],
    text: ['Bist du bei einem Training Haupttrainer:in, öffne den Termin und tippe oben rechts auf <strong>✏️</strong>. Dort änderst du Ort, Beginn und Ende.',
      '<strong>Serie ändern:</strong> Unter „Gilt für“ wählst du <strong>Nur diesen Termin</strong> oder <strong>Diesen und alle künftigen</strong> am selben Wochentag zur selben Uhrzeit.',
      '<strong>Der Obmann bestätigt</strong> Änderungen bei bezahlten Kadern und alle Serien. Bis dahin bleibt der alte Termin gültig, die neue Zeit steht grau daneben. Nach der Bestätigung bekommen du und der Kader eine Nachricht, und die Stunden ziehen in den Trainerdateien mit. Oben im Reiter Termine siehst du deine Anfrage und kannst sie zurückziehen.',
      '<strong>Ferientrainings</strong> änderst du einzeln, das gilt sofort. Vor dem Speichern prüft die App, ob die Halle frei ist und niemand gleichzeitig woanders eingeteilt ist. Deine Stunden ziehen von selbst mit.',
      'Kannst du nicht, wählst du im Termin <strong>Ersatz</strong> oder sagst das Training ab. Neue Ferientrainings trägt der Obmann ein.'],
    tour: [{ seite: 'termine', ansicht: 'trainer', sichtSonst: 'liste', ziel: TOUR_TRAINING, text: 'Öffne dein Training in der Liste. Rechts oben erscheint der Stift ✏️.' }] },
  { id: 't-teamevent', kapitel: 'trainer', titel: 'Teamevent anlegen', seiten: [],
    text: ['Im Reiter <strong>Termine</strong> (Ansicht Trainer oder Obmann) tippst du auf <strong>„+ Termin“</strong> und wählst <strong>Teamevent</strong>. In Woche und Monat ist es das runde Plus oben. Beschreibung (z. B. Weihnachtsfeier), Tag und Beginn eintragen, einen oder mehrere Kader anhaken und <strong>Anlegen</strong>. Ende und Ort sind freiwillig. Alle Mitglieder und Haupttrainer:innen der gewählten Kader bekommen sofort eine Einladung aufs Handy, wenn sie Benachrichtigungen eingeschaltet haben.',
      'Das Teamevent steht danach im Kalender aller gewählten Kader, in den 30 Tagen davor auch in deren News. Die Mitglieder sagen dort zu oder ab. Spielst du selbst in einem der Kader, geht das auch in der Traineransicht. Stunden für die PRAE entstehen dadurch keine.',
      'Im Teamevent siehst du Zusagen, Absagen und alle <strong>ohne Antwort</strong>. Gibt dir jemand Bescheid, hältst du das Bild gedrückt und ziehst es zu „Zusagen“ oder „Absagen“.',
      'Ändern oder löschen: Teamevent öffnen und oben auf den Stift ✏️ tippen. Das kann, wer es angelegt hat, und der Obmann. Kommt dabei ein Kader dazu, wird nur dieser neu eingeladen.'],
    tour: [{ seite: 'termine', ansicht: 'trainer', ziel: '#terminPlus', text: 'Hier legst du ein Teamevent für deine Kader an.' }] },
  { id: 't-mixed', kapitel: 'trainer', titel: 'Termin anlegen: Training oder Spieltag', seiten: [],
    text: ['Im Reiter <strong>Termine</strong> (Ansicht Trainer oder Obmann) steht über den Terminen der Knopf <strong>„+ Termin“</strong>, in Woche und Monat das runde Plus oben. Zuerst wählst du <strong>Training</strong>, <strong>Spieltag</strong> oder <strong>Teamevent</strong>. Mit „Training“ legst du ein Training für jeden Kader aus dem Tab „Trainings“ an, auch für Mixed und Hobby Kraiwiesen: Training, Tag, Uhrzeit und Halle wählen, Trainer:innen und Kader anhaken und <strong>Eintragen</strong>. Es steht danach auch bei den Spieler:innen dieser Kader.',
      '<strong>Spieltag:</strong> Tag wählen, <strong>Heimspiel</strong> (VS oder MS Eugendorf) oder <strong>Auswärts</strong> mit dem Ort, dazu Spielbeginn, Treffpunkt und Kader, wenn du magst auch Gegner und Bezeichnung. Ein Spieltag ist immer einmalig. Spieltage bezahlter Kader bestätigt der Obmann, bis dahin stehen sie grau im Kalender. Der Spieltag steht danach bei den Terminen, im Reiter Spieltage und bei Heimspielen auch bei Events und im Buffet.',
      '<strong>Mehrere Kader gemeinsam:</strong> Du kannst beliebig viele Kader anhaken, auch aus verschiedenen Trainings, z. B. 2LL Mixed und Hobby Kraiwiesen. Der Termin heißt wie das oben gewählte Training, gilt aber nur für die Mitglieder der angehakten Kader. Ist ein bezahlter Kader dabei, zählt dessen Training: Der Obmann bestätigt, und die Stunden kommen einmal in die PRAE.',
      '<strong>Der Obmann bestätigt</strong> Termine bezahlter Kader und alle Serien. Frag vorher bei ihm nach, ob die Halle frei ist, und tippe dann auf <strong>Beim Obmann anfragen</strong>. Er bekommt eine Nachricht, prüft und bestätigt. Bis dahin steht der Termin grau mit dem Siegel „Nicht freigegeben“ im Kalender, Zu- und Absagen gehen noch nicht. Nach der Bestätigung bekommen du und der betroffene Kader eine Nachricht. Oben im Reiter Termine siehst du deine Anfragen und kannst sie zurückziehen. Einzelne Termine für Mixed und Hobby Kraiwiesen gelten sofort.',
      '<strong>Einzelner Termin:</strong> Ist der Kader bezahlt, kommen die Stunden mit der Bestätigung in die PRAE der Haupttrainerin bzw. des Haupttrainers und der weiteren Trainer:innen, die du anhakst. Steht in deren Trainerdatei an dem Tag schon eine andere Zeit für diese Gruppe, sagt es die App, dann bitte dort ergänzen. Mixed und Hobby Kraiwiesen haben keine Stunden.',
      '<strong>Serie:</strong> Mit <strong>Wiederholen</strong> („Wöchentlich“ oder „Mehrere Wochentage“) und einem Enddatum wird daraus ein reguläres Training: Im Tab „Trainings“ des Obmanns entsteht je Wochentag eine neue Zeile mit Standardfarbe. In den Ferien, an Feiertagen und bei gesperrter Halle entfällt es. Tage, an denen schon etwas belegt ist, nennt dir die App nach dem Eintragen. Einzelne Tage sagst du wie gewohnt ab. Die ganze Serie löscht, wer sie angelegt hat, oder der Obmann: einen der Termine öffnen, unten <strong>Serie löschen</strong>. Vergangene Termine bleiben.',
      '<strong>Ferien:</strong> Dafür trägt der Obmann Ferientrainings ein. Nur Mixed und Hobby Kraiwiesen legen in den Ferien selbst einzelne Termine an, an Feiertagen auch U20, 2LLD und 3LLD. <strong>Ferientrainings haben Vorrang:</strong> Plant der Obmann eines zur selben Zeit in derselben Halle, für denselben Kader oder mit derselben Person, entfällt der Mixed- bzw. Hobby-Termin, und die Gruppe bekommt eine Nachricht.',
      'Bei Mixed und Hobby Kraiwiesen hakst du unter <strong>Trainer:innen 🔑</strong> an, wer den Hallenschlüssel hat, eine oder mehrere Personen. Sie stehen gleichberechtigt mit 🔑 im Termin und können ihn absagen. Hakst du bei Mixed niemanden an, wählst du darunter eine Haupttrainerin oder einen Haupttrainer. Stehen bei einem Mixed-Training im Tab „Trainings“ mehrere Haupttrainer:innen, sieht man alle im Termin, und jede davon kann absagen oder eine Vertretung eintragen.',
      'Termine gehen bis zum Saisonende (31. August). An <strong>Feiertagen</strong> gehen nur einzelne Termine für Erwachsenengruppen: Mixed, Hobby Mixed, Hobby Kraiwiesen, U20, 1LLD, 2LLD und 3LLD. Ist zur selben Zeit die Halle belegt, jemand eingeteilt oder der Kader schon dran, lehnt die App den Termin ab und nennt den Grund.',
      'Einzelnen Termin ändern oder löschen: Training öffnen und oben auf den Stift ✏️ tippen. Das kann, wer es angelegt hat, die Haupttrainerin bzw. der Haupttrainer, Trainer:innen mit 🔑 und der Obmann, bei Mixed auch das Mixed-Team untereinander. Änderungen bei bezahlten Kadern bestätigt wieder der Obmann, dann ziehen die Stunden in der PRAE mit. Ist schon eine Vertretung eingetragen, diese zuerst im Termin entfernen.'],
    tour: [{ seite: 'termine', ansicht: 'trainer', ziel: '#terminPlus', text: 'Hier legst du ein Training (einzeln oder als Serie) oder einen Spieltag an.' }] },
  { id: 't-regeln', kapitel: 'trainer', titel: 'Trainingsregeln: Mindestteilnehmer, Frist, Ampel', seiten: [],
    text: ['Termine → Karte <strong>Trainingsregeln</strong>: Mindestteilnehmer (Pflicht), <strong>Absage nur mit Begründung</strong> ja/nein (Pflicht), Maximum (optional), Anmeldefrist in Stunden, Spätmeldungen je Semester, Erinnerung an die Mitglieder, „automatisch absagen“.',
      'Beim ersten Öffnen fragt die <strong>Einrichtung</strong> das für jedes deiner Trainings ab, dazu, ob dein Kader zusagen oder absagen muss – dazu freiwillig Profilbild, Benachrichtigungen und Kalender-Abo.',
      'Unabhängig davon gilt für alle Kader: Wer angemeldet war und in den letzten 12 Stunden vor dem Training absagt, muss einen Grund angeben. Den Grund siehst du im Termin bei den Absagen.',
      'Mit Haken sagt die App 1 h vor Beginn ab, wenn zu wenige zugesagt haben.'],
    tour: [{ seite: 'termine', ansicht: 'trainer', ziel: '#regelnDetails', text: 'Hier stellst du die Regeln je Training ein.' }] },
  { id: 't-standard', kapitel: 'trainer', titel: 'Muss mein Kader zusagen oder absagen?', seiten: [],
    text: ['Als Haupttrainer:in legst du fest, was gilt, wenn jemand nicht antwortet. Die App fragt dich beim ersten Anmelden, ändern kannst du es jederzeit im Menü ☰ mit dem Schalter <strong>„Mein Kader muss aktiv …“</strong>.',
      '<strong>Zusagen</strong>: Alle bleiben uneingetragen, bis sie selbst zu- oder absagen. Die Startseite erinnert daran, dazu kommt am Nachmittag vor der Anmeldefrist eine Nachricht an alle ohne Antwort. Verlangst du bei Absagen eine Begründung, gilt das wie bisher.',
      '<strong>Absagen</strong>: Alle gelten als zugesagt, bis sie selbst auf „Nicht dabei“ tippen.',
      'Das gilt für alle kommenden Trainings, bei denen du Haupttrainer:in bist, und für die Turniere deines Kaders, auch für neu erstellte. Eigene Antworten und vergangene Termine ändern sich beim Umschalten nicht. Vereinsfeste und Buffetdienste sind nicht betroffen.',
      'In der Anwesenheit zählt eine automatische Zusage als teilgenommen. War jemand doch nicht da, ziehst du das Bild im Termin zu „Absagen“.'],
    tour: [{ ziel: '#menueStandard', text: 'Schalter nach links: Dein Kader muss zusagen. Nach rechts: Dein Kader muss absagen.' }] },
  { id: 't-eingaben', kapitel: 'trainer', titel: 'Sondertrainings (Zusatztraining, Urlaub)', seiten: ['eingaben'],
    text: ['Stapel Abrechnung → <strong>Sondertrainings & Beleg</strong>: Zusatztraining oder Urlaub/Ausfall eintragen – landet direkt in deiner Trainerdatei.',
      'Mit <strong>Wiederholen</strong> trägst du dasselbe an mehreren Tagen ein, wöchentlich oder an mehreren Wochentagen bis zu einem Tag deiner Wahl. Schon übermittelte Monate lässt die App aus.',
      'Darunter: Trainings an Urlaubs- und Feiertagen („findet trotzdem statt“) und deine Sondertage der nächsten Wochen.'],
    tour: [{ seite: 'eingaben', ansicht: 'trainer', ziel: '#formSonder', text: 'Sondertraining eintragen – landet direkt in deinem Trainerkalender.' }] },
  { id: 't-beleg', kapitel: 'trainer', titel: 'Beleg hochladen', seiten: ['beleg'],
    text: ['Stapel Abrechnung → <strong>Sondertrainings & Beleg</strong>, oben auf <strong>Beleg</strong> tippen: <strong>Dokument scannen</strong> (Kamera, wird automatisch zum PDF) oder eine <strong>Datei</strong> bzw. ein <strong>Foto</strong> wählen, dann Datum, Betrag, Beschreibung – hochladen.',
      'Der Beleg kommt mit der PRAE dieses Monats (höchstens 120 € je Tag, auf freie Tage verteilt).',
      'Darunter stehen die <strong>aktuell eingereichten Belege</strong> mit Status und das <strong>Archiv</strong> – dorthin wandert ein Beleg, sobald die PRAE des Monats überwiesen ist.'],
    tour: [{ seite: 'beleg', ansicht: 'trainer', ziel: '#formBeleg', text: 'Rechnung einfügen oder scannen, Betrag eintragen – fertig.' }] },
  { id: 't-trikot', kapitel: 'trainer', titel: 'Trikotnummern und eigene Designs', seiten: ['trikot'],
    text: ['Reiter <strong>Trikot</strong> (Stapel Team): Nummern deiner Kader sehen und vergeben – auch Ersatznummern (z. B. 40–59, Trikot ohne Namen). Jede Nummer gibt es je Trikot-Gruppe nur einmal.',
      'Jeder Kader hat eine eigene Karte. Antippen öffnet zwei Knöpfe: <strong>Trikot-Varianten</strong> (Bilder mit Abstimmung) und <strong>Nummernvergabe</strong> (Mitglieder mit Nummernfeld). Grüner Haken = Trikot aus Bestand.',
      'Hat dich der Obmann freigeschaltet, kannst du ein <strong>eigenes Design</strong> hochladen. Es muss alle Pflicht-Sponsoren enthalten (Häkchen bestätigen) und geht als Antrag an den Obmann. Nach seiner Freigabe steht es zur Wahl.'],
    tour: [{ seite: 'trikot', ansicht: 'trainer', ziel: '#trInhalt', text: 'Nummern vergeben und – wenn freigeschaltet – eigenes Design einreichen.' }] },
  { id: 't-prae', kapitel: 'trainer', titel: 'PRAE übermitteln', seiten: ['prae'],
    text: ['Reiter <strong>PRAE</strong>: oben die <strong>Saison-Vorausschau</strong>, darunter <strong>Bisher geleistet</strong> (Stunden und Ertrag), dann die Monate zum Prüfen und Übermitteln. <strong>Vorschau</strong> zeigt jederzeit alle Tage eines Monats: gehaltene normal, kommende ausgegraut. <strong>Übermitteln</strong> geht ab dem 1. des Folgemonats – daran erinnert dich die App. Deine Unterschrift wird automatisch gesetzt (einmal ganz unten im Profil anlegen; als Obmann kommt sie auch auf freigegebene Formulare).',
      'Der Obmann gibt frei, danach überweist der Kassier.'],
    tour: [{ seite: 'prae', ansicht: 'trainer', ziel: '#praeInhalt', text: 'Deine Monate, Stunden und der Status der Abrechnung.' }] },
  { id: 't-bank', kapitel: 'trainer', titel: 'Bankdaten und Unterschrift', seiten: [],
    text: ['Oben aufs <strong>Profilbild</strong> tippen, Karte <strong>Bankdaten</strong>: Name der Bank, IBAN und BIC eintragen (BIC nur bei einem Auslandskonto). Kontoinhaber:in ist automatisch dein Name.',
      'Deine Bankdaten erscheinen nur in der Kassier-Ansicht. Sie dienen ausschließlich zum Auszahlen deiner PRAE. Die IBAN steht außerdem auf dem PRAE-Formular, das du beim Obmann einreichst.',
      'Ganz unten im Profil: <strong>Meine Unterschrift</strong>. Einmal zeichnen, dann kommt sie automatisch auf jedes PRAE-Formular.'],
    tour: [{ seite: 'profil', ziel: '#formBank', text: 'Bank und IBAN eintragen, dann „Bankdaten speichern“.' },
      { seite: 'profil', ziel: '#unterschriftKarte', text: 'Hier unterschreibst du einmal mit dem Finger.' }] },
  { id: 't-kader', kapitel: 'trainer', titel: 'Kader und Schnupperer', seiten: ['kader'],
    text: ['Reiter <strong>Kader</strong>: Mitglieder deiner Kader mit Telefonnummer und Profilbild – Bild antippen öffnet das Profil, „‹ Zurück“ führt zurück. Ist der Kreis grau und steht <strong>„kein App-Zugang“</strong> daneben, kann das Mitglied noch nicht selbst zu- oder absagen. Name antippen zeigt den Grund.', 'Startseite oder Reiter Kader → <strong>Schnupperer</strong>: QR-Code zeigen, Gäste melden sich für 4 Schnuppertrainings an. Danach füllen sie die Anmeldung aus. Erwachsene bei Mixed und Hobby Kraiwiesen sagen nur, ob sie Mitglied werden wollen. Mitglied sind alle erst, wenn der Obmann bestätigt. Persönlich einladen kann nur der Obmann.'],
    tour: [{ seite: 'kader', ansicht: 'trainer', ziel: '#mitgliederInhalt', text: 'Alle Mitglieder deiner Kader.' }] },
  { id: 't-anwesenheit', kapitel: 'trainer', titel: 'Anwesenheit', seiten: ['anwesenheit'],
    text: ['Reiter <strong>Anwesenheit</strong>: Diagramme je Kader seit 1. September – teilgenommen, krank, abwesend. Wer gar nicht antwortet, zählt als „Abwesend – ohne Grund“. Es zählen nur Spieler:innen, die dem Team zugeordnet sind (nicht alle, die im selben Training mittrainieren). Trainings in den Ferien zählen nicht.', 'Tipp auf die Leiste einer Person zeigt, wie oft sie krank, abgesagt oder ohne Grund gefehlt hat, und darunter alle Trainings bzw. Turniere mit Absagegrund. Oben wechselst du den Kader.'],
    tour: [{ seite: 'anwesenheit', ansicht: 'trainer', ziel: '#anwInhalt', text: 'Anwesenheit je Kader und Person.' }] },
  { id: 't-spieltage', kapitel: 'trainer', titel: 'Spieltage eintragen, Livestream-Link', seiten: ['spieltage'],
    text: ['Reiter <strong>Spieltage</strong>: alle Spieltage aller Kader. 🏠 heißt Heimspiel (VS oder MS Eugendorf). Mit <strong>„+ Spieltag“</strong> trägst du einen ein, genauso wie mit „+ Termin“ im Reiter Termine: Heimspiel oder Auswärts, Spielbeginn, Treffpunkt, Kader, freiwillig Gegner und Bezeichnung. Bei bezahlten Kadern bestätigt ihn der Obmann.',
      'Steht der Kader an diesem Tag schon im Jahreskalender, kommt kein zweiter Spieltag dazu: Deine Angaben werden dort ergänzt.',
      'Ändern und löschen können der Obmann, die Haupttrainer:innen des Kaders und wer den Spieltag eingetragen hat: hier auf <strong>Ändern</strong> oder im Termin auf den Stift ✏️. Beim Verschieben ziehen Zu- und Absagen mit um.',
      'Beim Spieltag den <strong>YouTube-Link</strong> eintragen – er erscheint automatisch im Newsfeed und im Reiter Live.'],
    tour: [{ seite: 'spieltage', ansicht: 'trainer', ziel: '#stNeu', text: 'Hier trägst du einen neuen Spieltag ein.' }] },

  // ── Obmann ──
  { id: 'o-bereiche', kapitel: 'obmann', titel: 'Zwei Bereiche: Nachwuchs/Damen und Mixed/Hobby', seiten: [],
    text: ['Wechselst du oben auf <strong>Obmann</strong>, erscheinen zwei Karten. Tipp auf deinen Bereich, dann öffnet er sich. Die App merkt ihn sich auf diesem Gerät.',
      '<strong>Nachwuchs und Damen</strong>: alle Reiter, PRAE und die gesamten Finanzen. Bei Mitglieder stehen die Kader von den Minis bis zur 1LLD.',
      '<strong>Mixed und Hobby</strong>: Start, Mitglieder, Anwesenheit, Trikot und Beiträge, jeweils nur für diese Kader.',
      'Der <strong>Kalender</strong> (Termine, Spieltage, Hallen) ist in beiden Bereichen derselbe und zeigt alle Kader.',
      '„Zu erledigen“ zeigt in jedem Bereich nur, was dorthin gehört. Wer in beiden spielt oder noch keinen Kader hat, steht in beiden.',
      'Den anderen Bereich öffnest du mit dem Knopf ganz oben auf der Seite.'],
    tour: [{ seite: 'start', ansicht: 'obmann', ziel: '#bereichKnopf', text: 'Hier siehst du den offenen Bereich. Antippen holt beide Karten.' }] },
  { id: 'o-uebersicht', kapitel: 'obmann', titel: 'Zu erledigen, PRAE freigeben', seiten: ['obmann'],
    text: ['Auf <strong>Start</strong> steht ganz oben <strong>Zu erledigen</strong>: Termine zum Bestätigen, gesuchte Vertretungen und Trainings ohne Leitung (nächste 14 Tage), Hallensperren, PRAE, gemeldete Zahlungen, Reaktivierungen und Trikots. Ein Tipp führt direkt hin. Erledigtes verschwindet von selbst.',
      '<strong>Termine bestätigen:</strong> Legen Trainer:innen einen Termin für einen bezahlten Kader oder eine Serie an, bekommst du eine Nachricht. Oben im Reiter <strong>Termine</strong> prüfst du die Anfrage und tippst auf <strong>Bestätigen</strong> oder <strong>Ablehnen</strong>. Erst mit der Bestätigung zählen die Stunden in die PRAE, entsteht bei Serien die Zeile im Tab „Trainings“ und bekommt der Kader eine Nachricht. Ist inzwischen etwas dazwischengekommen, z. B. die Halle belegt, sagt es die App. Deine eigenen Termine gelten sofort.',
      '<strong>Wer bekommt welche Nachricht?</strong> Nachrichten zu Bestätigungen (Anmeldungen, Termine, Zahlungen, Trikots, Reaktivierungen) gehen an den Obmann, der für den Kader zuständig ist. Betrifft es mehrere Bereiche oder ist noch kein Kader bekannt, bekommen sie alle. Einstellen: Menü ☰ → <strong>Benachrichtigungen</strong>, z. B. als Vertretung im Urlaub. Sehen und bestätigen könnt ihr weiterhin alles.',
      'Stapel <strong>Finanzen</strong> → <strong>PRAE & Gehalt</strong>: Karte <strong>PRAE</strong> aufklappen, dann „PRAE-Freigaben“: prüfen und freigeben (geht dann an den Kassier) oder zurückweisen. Wartet eine PRAE auf dich, ist die Karte schon offen. „PRAE je Monat“ und das Archiv liegen darunter.', 'News schreibst du auf der Startseite in der Obmann-Ansicht.'],
    tour: [{ seite: 'obmann', ansicht: 'obmann', ziel: '#praeKlapp', text: 'Karte „PRAE“ antippen: Freigaben, alle Monate und das Archiv.' }] },
  { id: 'o-finanzen', kapitel: 'obmann', titel: 'Finanzen: Übersicht und Einträge', seiten: ['finanzen'],
    text: ['Reiter <strong>Übersicht</strong> (Stapel Finanzen): Einnahmen, Ausgaben und Saldo, darunter alle Gruppen aus dem Tab „Finanzen“ in vier Blöcken (Einnahmen, Sportbetrieb, Veranstaltungen, Verwaltung). Ganz unten stehen deine Anträge, SOLL/IST und die Monate.',
      'Gruppe antippen klappt sie auf: Summen, Einträge und Monate. Der runde <strong>„+“-Knopf</strong> legt einen neuen Eintrag an, z. B. einen Sponsor bei „Sponsoren“. Er geht als Antrag an den Kassier und steht nach seiner Bestätigung in der App. Bis dahin zeigt ihn die Karte unter „Wartet auf den Kassier“. Admins tragen direkt ein.',
      'Jeder Eintrag ist eine Karte: antippen zeigt alle Angaben. Admins können dort „Bearbeiten“ und ganz unten „Löschen“ (der zweite Tipp löscht wirklich).',
      'Bei „Turniere & Fahrten“ trägst du Startgeld, Fahrt und Übernachtung einzeln ein – die Ausgaben rechnen sich daraus.',
      'Neue Gruppen im Tab „Finanzen“ erscheinen von selbst unter „Weitere Gruppen“.'],
    tour: [{ seite: 'finanzen', ansicht: 'obmann', ziel: '.fin-gruppe, #finKopf', text: 'Alle Gruppen auf einen Blick. Antippen klappt sie auf, mit „+“ legst du darin eine Einnahme oder Ausgabe an.' }] },
  { id: 'o-ferien', kapitel: 'obmann', titel: 'Ferientrainings planen', seiten: ['ferien'],
    text: ['Stapel <strong>Kalender</strong> → <strong>Hallen & Ferien</strong>, oben auf <strong>Ferienplan</strong> tippen: die Ferien wählen, darunter die Tage von 8 bis 24 Uhr. Seitlich wischen zeigt weitere Tage, ‹ › blättert die Woche. Feiertage sind grau, dort gehen nur einzelne Ferientrainings für Erwachsenengruppen (Mixed, Hobby Kraiwiesen, U20, 1LLD, 2LLD, 3LLD).',
      '<strong>„+“</strong> öffnet einen neuen Block mit 2 Stunden: Ferientraining, Tag, Beginn und Ende, Halle und Haupttrainer:in wählen, dann <strong>Eintragen</strong> – der Block fliegt an seinen Platz. Schneller geht es mit einem Tipp auf ein freies Feld, dann sind Tag und Uhrzeit schon gesetzt.',
      '<strong>Wiederholen</strong> legt eine Serie an, vorgeschlagen bis zum Ende der Ferien: „Wöchentlich“ nimmt jede Woche denselben Tag, „Mehrere Wochentage“ alle Tage, die du antippst, mit gleicher Uhrzeit und Halle. Feiertage, gesperrte Hallen und belegte Zeiten lässt die App aus und zeigt sie vorher an. Jeder Termin lässt sich danach einzeln ändern oder löschen.',
      'Halle und Haupttrainer:in schlägt die App aus dem Tab „Trainings“ vor. Ist die Halle gesperrt, geht das Eintragen nicht. Ferientrainings dürfen gleichzeitig stattfinden, aber nicht in derselben Halle und nicht mit derselben Trainerin bzw. demselben Trainer. Vor selbst angelegten Mixed- und Hobby-Terminen haben sie Vorrang: Diese entfallen, wenn sich Halle, Kader oder Trainer:in überschneiden. 2. Trainer:in und Assistenz gibt die Haupttrainerin bzw. der Haupttrainer wie gewohnt im Termin an.',
      'Einen Block <strong>antippen</strong>: ändern, verschieben oder löschen. Das Training steht sofort im Kalender der Haupttrainerin bzw. des Haupttrainers und der Mitglieder des Kaders.',
      'In den Ferien zählen nur Ferientrainings: Die Zeiten kommen von selbst in die Trainerdatei der Haupttrainerin bzw. des Haupttrainers, die normalen Trainings zählen an diesen Tagen nicht und stehen auch nicht im Kalender.',
      '<strong>Hobby Kraiwiesen</strong> steht ebenfalls zur Wahl. Dafür werden keine Stunden eingetragen.',
      'Neue Ferientrainings, ihre Kader und Farben kommen aus dem Tab „Trainings“ (Name beginnt mit „Ferientraining“), die Zeiträume aus dem Tab „Ferien“.'],
    tour: [{ seite: 'ferien', ansicht: 'obmann', ziel: '#feFerien', text: 'Welche Ferien planst du? Darunter stehen die Tage, graue sind Feiertage.' },
      { seite: 'ferien', ansicht: 'obmann', ziel: '#fePlus', text: 'Mit „+“ trägst du ein Ferientraining ein: Tag, Uhrzeit, Halle und Haupttrainer:in wählen, fertig. „Wiederholen“ macht daraus eine Serie bis Ferienende.' }] },
  { id: 'o-saison', kapitel: 'obmann', titel: 'Saisonplan: nächste Saison vorbereiten', seiten: ['saison'],
    text: ['Stapel <strong>Kalender</strong> → <strong>Saisonplan</strong>. Die App nimmt immer von selbst die nächste Saison. Als Start stehen alle Trainings der laufenden Saison im Plan, auch Mixed und Hobby.',
      '<strong>Wochenplan öffnen</strong>: Der Planer füllt den Bildschirm im Querformat, Montag bis Sonntag von 12 bis 22 Uhr. Oben wählst du <strong>VSE, MSE oder VSK</strong>. Nur die Trainings dieser Halle sind farbig und lassen sich ändern, die anderen stehen grau dahinter. Drehst du das Handy um, dreht sich der Plan mit. Klappt das nicht, hilft der Knopf mit den zwei Pfeilen neben dem ✕.',
      'Block <strong>gedrückt halten und ziehen</strong>: Er rastet alle 15 Minuten ein, die neue Uhrzeit steht an der Linie und oben ist der Tag eingekreist. Block <strong>antippen</strong>: Wochentag, Zeit, Halle und Haupttrainer:in genau festlegen oder löschen. Mit den Pfeilen oben nimmst du Änderungen <strong>zurück</strong> oder holst sie wieder <strong>vor</strong>, solange der Planer offen ist.',
      '<strong>„+“</strong> trägt ein, wann ein anderer Verein die Halle nutzt (Fußball, Yoga, Zumba …), oder fügt ein weiteres Training ein. Belegungen anderer Vereine sind gestreift und bleiben nur im Planer.',
      '<strong>Zwischenlager</strong> am rechten Rand: Hineingezogene Blöcke verlieren Halle und Uhrzeit. Ziehst du sie zurück in den Plan, bekommen sie die Halle, die oben gewählt ist. Der Knopf in der Mitte der Linie blendet die Spalte aus und ein.',
      '<strong>Trainer neue Saison</strong>: Haken setzen, wer weitermacht, und die Rolle prüfen. Mit <strong>„+“</strong> gibst du neue Trainer:innen dazu, sie bekommen am 1.9. eine eigene Trainerdatei und mit E-Mail auch den Zugang zur App. Ohne Haken ist jemand nächste Saison nicht mehr Trainer:in, bleibt aber Mitglied. An der laufenden Saison ändert sich nichts.',
      '<strong>Wochenplan übernehmen</strong> zeigt dir, was ab 1.9. gilt und was noch fehlt, und setzt den Haken <strong>Plan überarbeitet</strong>. Ohne Haken erinnert dich die App am 17. August und vom 25. bis 31. August täglich um 9 Uhr. Ändern kannst du den Plan bis 31. August.',
      '<strong>Am 1. September</strong> stellen sich die Sheets von selbst um, auch ohne Haken. Dann gilt der Plan, wie er im Planer steht. Alle Mitgliedsbeiträge stehen wieder auf unbezahlt. Die alte Saison ist vollständig gesichert, ab Oktober liegt sie im Archiv. Die August-PRAE geht danach normal in der App: übermitteln, freigeben, überweisen.'],
    tour: [{ seite: 'saison', ansicht: 'obmann', ziel: '#spOeffnen', text: 'Öffnet den Wochenplan im Querformat. Block gedrückt halten verschiebt ihn, antippen öffnet die Einzelheiten.' },
      { seite: 'saison', ansicht: 'obmann', ziel: '#spTrainer', text: 'Hier legst du fest, wer nächste Saison Trainer:in ist und in welcher Rolle.' },
      { seite: 'saison', ansicht: 'obmann', ziel: '#spUebernehmen', text: 'Steht der Plan, bestätigst du ihn hier. Am 1.9. gilt er automatisch.' }] },
  { id: 'o-hallen', kapitel: 'obmann', titel: 'Hallen sperren', seiten: ['hallen'],
    text: ['Stapel <strong>Kalender</strong> → <strong>Hallen & Ferien</strong>: Sperre mit Uhrzeit eintragen oder ganztägig (VSE/MSE/VSK). Betroffene Trainings werden sofort abgesagt; am ersten/letzten Sperrtag gibst du mögliche Trainings frei.',
      'Nach dem Eintragen zeigt ein Fenster die betroffenen Trainings. Ist eine andere Halle frei, kannst du gleich dorthin <strong>verlegen</strong>. Mit <strong>„Betroffene benachrichtigen“</strong> bekommen Spieler:innen, Eltern und Trainer:innen eine Benachrichtigung, jede Person nur eine. Was offen bleibt, steht oben bei „Hallen & Ferien“ und auf Start unter „Zu erledigen“. Hebst du eine Sperre wieder auf, kannst du „findet doch statt“ melden.',
      'Sperren aus Gemeinde-Mails kommen automatisch – mit „abhaken“ bestätigst du sie.'],
    tour: [{ seite: 'hallen', ansicht: 'obmann', ziel: '#formSperre', text: 'Neue Hallensperre eintragen.' }] },
  { id: 'o-mitglieder', kapitel: 'obmann', titel: 'Mitglieder, Kader, Familien', seiten: ['mitglieder'],
    text: ['Reiter <strong>Mitglieder</strong>: Oben wählst du <strong>Übersicht</strong>, <strong>Damen</strong> (Nachwuchs bis U18 und Erwachsene), <strong>Herren</strong> oder <strong>Mixed</strong>. Darunter hat jeder Kader eine eigene Karte. Antippen zeigt alle Namen. Bei <strong>Hobby Mixed</strong> stehen jene extra, die in keinem LL-Team spielen.',
      '<strong>Übersicht</strong>: Anzahl der Mitglieder, Alter und Mitgliedsdauer. Tippst du z. B. auf „Nachwuchs“, gelten alle Zahlen nur dafür. „Alle im Überblick“ listet jede Person und sortiert nach Name, Alter oder Beitritt. Das Beitrittsdatum tragen die Mitglieder im Profil ein, du kannst es im Menü der Person unter „Daten, Beitrag und Zugang“ ergänzen. Bei neuen Mitgliedern kommt es ab 1. Jänner 2027 automatisch.',
      '<strong>Kader umstellen</strong>: Person antippen. Im Menü schaltest du die Kader ein oder aus (mehrere sind möglich) und tippst auf <strong>Kader speichern</strong>. Die Änderung steht sofort in der Memberlist, der neue Kader bekommt eine Nachricht. Unter „Daten, Beitrag und Zugang“ findest du Telefon, Zahlungen und Stammdaten.',
      'Wer keinen Kader hat, steht ganz oben unter <strong>„Nicht zugewiesen“</strong>, zum Beispiel neue oder reaktivierte Mitglieder. Sind alle zugewiesen, fehlt die Karte.',
      'Familie verknüpfen, Mitgliederkarten anlegen (schickt keine Mail).',
      'Will jemand nach einer Pause wieder mitmachen, steht die Person oben unter <strong>„Nicht zugewiesen“</strong> mit „möchte wieder mitmachen“: antippen, Kader prüfen und bestätigen (oder ablehnen). Erst danach sieht das Mitglied wieder alles. Neuanmeldungen und Inaktiv-Meldungen stehen 7 Tage auf deiner Startseite.',
      'Beitrag in der Liste: ✓ oder ✗ für das aktuelle Semester, ab 15.3. für das zweite, ab 1.9. wieder für das erste. Saisonkarten haben eine Spalte für die ganze Saison. Beide Semester und offene Fälligkeiten stehen im Menü der Person unter „Daten, Beitrag und Zugang“.',
      'Spalte <strong>App</strong> (sieht nur der Obmann): ✓ = schon einmal in der App angemeldet, ✗ = noch nie. Bei Kindern zählt auch der Zugang der Eltern. Wie viele es im Kader sind, steht auf der Karte des Kaders.'],
    tour: [{ seite: 'mitglieder', ansicht: 'obmann', ziel: '#mitgliederInhalt', text: 'Oben den Bereich wählen, dann den Kader und die Person antippen.' }] },
  { id: 'o-trikot', kapitel: 'obmann', titel: 'Trikots, Sponsoren, Design-Anträge', seiten: ['trikot'],
    text: ['Reiter <strong>Trikot</strong> (Stapel Mitglieder): je <strong>Trikot-Gruppe</strong> ein Trikot für mehrere Kader, wie die Trainings im Obmann-Sheet: Minivolleys · Kleinfeld (U13, U14, U16 T2) · Leistungskader (U14 LK, U16 LK, 3LLD LK) · U18 (U16 T1, U18 T2) · 2LLD (U18 T1, U20, 2LLD) · 3LLD · 1LL Mixed · 2LL Mixed. „Gruppe bearbeiten“: Kader, Nummernbereich (Standard 1–39, Ersatz 40–59 ohne Namen; 2LLD/3LLD z. B. 1–99), optionale Größen (dann Pflicht für Kinder/Eltern) und „ohne Nummern“ (Hobby).',
      'Je Gruppe 2–4 <strong>Varianten</strong> als Bild hochladen. Mitglieder stimmen im Profil ab – die Variante mit den meisten Stimmen ist gold umrandet (Mehrheit).',
      '<strong>Trikots bestätigen</strong>: Hat ein Mitglied schon ein Trikot, übermittelt es seine Nummer. Beim Team unter „Nummernvergabe“ steht es ganz oben: <strong>Bestätigen</strong> (gilt dann als bezahlt) oder <strong>Ablehnen</strong>. Der Hinweis oben im Reiter führt direkt zum richtigen Team. Auch Nummern, die Trainer:innen bisherigen Mitgliedern neu eintragen, stehen so dort. Trägst du selbst eine Nummer ein, gilt sie als bestätigt.',
      '<strong>Mehrere Trikots</strong>: 1LL Mixed und 2LL Mixed haben je ein eigenes Trikot. Wer auch bei den Damen oder in beiden Mixed-Teams spielt, ist in der Nummernvergabe mit „2 Trikots“ und der Nummer im anderen Team markiert.',
      '<strong>Sponsoren</strong>: Logo hochladen, „Pflicht“ anhaken = muss auf jedes Trikot.',
      'Unter „Gruppe bearbeiten“ Trainer:innen freischalten, die eigene Designs einreichen dürfen. Ihr Antrag erscheint oben als 📝 und in der Gruppe – <strong>Freigeben</strong> oder <strong>Ablehnen</strong> mit Grund.',
      '<strong>Nummern</strong>: in der Liste je Person Nummer eintragen und ✓ – auch Ersatznummern. Jede Nummer gibt es je Gruppe nur einmal.',
      'Jeder Kader hat eine <strong>eigene Karte</strong>: antippen, dann „Trikot-Varianten“ oder „Nummernvergabe“. Teilen sich Kader ein Trikot, steht das dabei; „Trikot-Gruppe bearbeiten“ ist ganz unten in der Karte. Grüner Haken = Trikot aus Bestand. Die App merkt sich, was offen war. Kader ohne Trikot-Gruppe stehen ganz unten – „+ Gruppe“ legt direkt eine an, „ausblenden“ nimmt Kader ohne eigenes Trikot (z. B. Mixed) aus der Liste; darunter holst du sie mit ↺ wieder zurück.'],
    tour: [{ seite: 'trikot', ansicht: 'obmann', ziel: '#trInhalt', text: 'Trikot-Gruppen, Varianten, Sponsoren und Nummern.' }] },
  { id: 'o-beitraege', kapitel: 'obmann', titel: 'Mitgliedsbeiträge und Camp-Zahlungen', seiten: ['fin-beitrag', 'fin-camp'],
    text: ['Meldet jemand „Ich habe bezahlt“, bekommst du eine News. Nach dem Kontoauszug setzt du den zweiten Haken – erst dann gilt die Zahlung als bestätigt.',
      'Stapel Finanzen → <strong>Beiträge & Camp</strong>: Karte <strong>Offene Mitgliedsbeiträge</strong> aufklappen. Die Liste ist nach Kadern gegliedert; wer in mehreren ist, steht nur beim ersten. Links hat jede Zeile: <strong>E-Mail</strong> (Erinnerung als Entwurf, Versand erst nach „Wirklich senden?“), <strong>Nachricht</strong> (öffnet deine Nachrichten-App mit fertigem Text) und den Schalter <strong>✗ → ✓</strong>. Nach rechts wischen heißt bezahlt: Der Haken wird beim Mitglied eingetragen und die Zeile verschwindet. Vertippt? Gleich danach auf „Rückgängig“ tippen, später nimmst du den Haken im Reiter Mitglieder zurück. Ein grauer Knopf heißt: keine E-Mail oder Telefonnummer eingetragen. Unter der Liste erinnerst du alle auf einmal per E-Mail.',
      '<strong>Mixed und Hobby erinnern</strong>: Im Bereich „Nachwuchs und Damen“ gibt es darunter eine eigene Karte mit den offenen Beiträgen von Mixed und Hobby. Mit <strong>„… erinnern“</strong> bekommt der zuständige Obmann eine Nachricht aufs Handy, höchstens einmal am Tag.',
      'Oben auf <strong>Camp</strong> tippen, dann Karte <strong>Camp-Zahlungen</strong>: Anzahlung und Restzahlung je angemeldetem Mitglied abhaken.'],
    tour: [{ seite: 'fin-beitrag', ansicht: 'obmann', ziel: '#beitraegeOffen', text: 'Karte antippen: offene Beiträge abhaken, per E-Mail oder Nachricht erinnern.' },
      { seite: 'fin-camp', ansicht: 'obmann', ziel: '#finCamp', text: 'Camp: Anzahlung und Rest je Mitglied abhaken.' }] },
  { id: 'o-gehalt', kapitel: 'obmann', titel: 'Trainergehalt', seiten: ['obmann'],
    text: ['Stapel Finanzen → <strong>PRAE & Gehalt</strong>, Karte <strong>Trainergehalt</strong> aufklappen: Stundensätze je Trainer-Rolle, Turniertag, Bonus je Kader. Zum Ändern tippst du auf den Betrag, gespeichert wird sofort im Tab Finanzen. Die Rolle <strong>Trainer</strong> beginnt mit 0 €. Was es kostet, steht in der Übersicht bei „Trainergehalt“.'],
    tour: [{ seite: 'obmann', ansicht: 'obmann', ziel: '#gehaltKlapp', text: 'Hier klappst du Stundensätze, Kader-Bonus und die berechneten Sätze je Trainer:in auf.' }] },
  { id: 'o-spieltage', kapitel: 'obmann', titel: 'Turnierplanung, Buffet und Streams', seiten: ['spieltage', 'buffet', 'live'],
    text: ['Reiter <strong>Spieltage</strong>: alle Spieltage aus Jahreskalender und App. Neue trägst du mit <strong>„+ Spieltag“</strong> ein, Spieltage der Trainer:innen bestätigst du oben im Reiter Termine. Steht an einem Heimspieltag in derselben Halle noch ein Training, sagt es dir die App. Bei jedem Heimspiel steht das Team mit Buffetdienst bzw. <strong>„Buffetdienst einteilen“</strong> – das Team bekommt dafür automatisch einen Termin.',
      'Oben auf <strong>Buffet</strong> tippen: Schichtplan anlegen, Dienste zufällig aus einem Kader befüllen. <strong>Streams</strong> zeigt alle Livestreams.'],
    tour: [{ seite: 'spieltage', ansicht: 'obmann', ziel: '#stNeu, .st-kopf', text: 'Alle Spieltage. Bei Heimspielen steht darunter „Buffetdienst einteilen“.' },
      { seite: 'buffet', ansicht: 'obmann', ziel: '#buffetInhalt', text: 'Schichtplan anlegen und Dienste befüllen.' }] },
  { id: 'o-news', kapitel: 'obmann', titel: 'News schreiben und Vereinsfeste', seiten: [],
    text: ['Startseite (Obmann-Ansicht) → <strong>+ News / Veranstaltung</strong>: Titel, Datum, Ort, für alle oder einzelne Kader. Mit Datum wird daraus ein Termin mit Zusage (z. B. Weihnachtsfeier) – er erscheint auch unter Events.',
      'Findet eine Veranstaltung öfter statt, wähle <strong>Wiederholen</strong>: wöchentlich oder an mehreren Wochentagen, bis zu einem Tag deiner Wahl.',
      '<strong>Neu in der App</strong>: Wer sich zum ersten Mal anmeldet, steht 7 Tage lang in deinen News, je Tag ein Eintrag mit Namen und Kader. Im Bereich „Mixed und Hobby“ siehst du nur deine Leute.'],
    tour: [{ seite: 'start', ansicht: 'obmann', ziel: '#knopfNewsNeu', text: 'Hier schreibst du News für alle oder einzelne Kader. Mit Datum wird ein Termin daraus.' }] },
  { id: 'o-einladen', kapitel: 'obmann', titel: 'Einladen, Schnupperer, Anmeldungen', seiten: [],
    text: ['<strong>Spieler:in einladen</strong> (nur du, Trainer:innen laden zum Schnuppern ein): QR-Code zeigen – wer ihn scannt, trägt sich ein und bestätigt seine E-Mail-Adresse mit einem Code; du ordnest den Kader zu. Ist die Adresse schon vergeben, fragt die App nach Elternteil oder Kind, und die Person mit dieser Adresse muss per E-Mail zustimmen.',
      '<strong>Schnupperer</strong>: Kader-QR für 4 Probetrainings; danach füllen sie das Anmeldeformular in der App aus (mit Fingerunterschrift). Erwachsene bei Mixed und Hobby Kraiwiesen werden nur gefragt, ob sie Mitglied werden wollen. Der QR-Code gilt für mehrere Kinder, auch für Geschwister.',
      '<strong>Anmeldung bestätigen</strong>: Ein abgeschicktes Formular steht oben im Reiter Mitglieder und auf Start unter „Zu erledigen“. Dort siehst du die Angaben, das Formular zum Herunterladen und ob jemand mit derselben E-Mail-Adresse schon dabei ist. Erst mit <strong>Bestätigen</strong> entstehen Mitglieds-ID, Memberlist-Zeile und Mitgliederzugang. Danach öffnet sich gleich die Auswahl des Kaders. Lässt du sie offen, steht die Person unter „Nicht zugewiesen“ und bei „Zu erledigen“. Erwachsene bei Mixed und Hobby Kraiwiesen kommen mit „Bestätigen“ direkt in ihren Kader.',
      '<strong>Anmeldung (PDF) übernehmen</strong>: Papierformular hochladen statt abtippen.'] },
  { id: 'o-zugaenge', kapitel: 'obmann', titel: 'Mitgliederkarten anlegen, Zugänge prüfen', seiten: [],
    text: ['Mitglieder → <strong>Mitgliederkarten anlegen</strong>: Vorschau, dann für jedes Mitglied (auch Inaktive) eine Karte und einen App-Zugang – es geht keine Mail raus.',
      'Das passiert inzwischen auch von selbst: einmal pro Stunde bekommen neue Zeilen in der Memberlist eine Mitglieds-ID und einen App-Zugang, geänderte Kader landen in „Spielt in“ und eine geänderte E-Mail-Adresse stellt den App-Zugang um. Der Knopf ist nur noch für „sofort“.',
      '<strong>Zugänge prüfen</strong> zeigt Doppelte, fehlende E-Mails und Geschwister mit gemeinsamer Adresse.',
      'Meldet sich jemand nach einer Pause zurück („Reaktivieren“), bekommst du eine News mit Link – Kader zuweisen (alter Kader ist vorgeschlagen) oder erst einmal ohne lassen.'] },
  { id: 'o-bearbeiten', kapitel: 'obmann', titel: 'Termin bearbeiten: Ort, Uhrzeit, Haupttrainer:in', seiten: [],
    text: ['In der Obmann-Ansicht einen Termin öffnen → oben rechts <strong>✏️</strong>.',
      'Ort (Auswahl: VS Eugendorf, MS Eugendorf, VS Kraiwiesen), Beginn, Ende oder Haupttrainer:in ändern und wählen: <strong>nur dieser Termin</strong> (eine Bestätigung) oder <strong>auch alle künftigen</strong> Termine dieses Trainings am selben Wochentag zur selben Uhrzeit (zwei Bestätigungen, die zweite: „Bist du dir 100 % sicher?“).',
      'Auch <strong>vergangene</strong> Termine lassen sich bearbeiten (nur dieser Termin). Bei kommenden Ferientrainings führt der Stift in den <strong>Ferienplan</strong>. Ort und Uhrzeit ihrer eigenen Trainings ändern auch die Haupttrainer:innen. Bei bezahlten Kadern und Serien kommt das als Anfrage zu dir in den Reiter Termine.',
      'Alles zieht mit: Beginn/Ende in den Trainerdateien aller Trainer:innen des Termins (bei neuer Haupttrainer:in wandern die Stunden in deren Datei), bei „künftige“ auch der Tab Trainings. Schon übermittelte PRAE-Monate bleiben unangetastet – die Vorschau sagt dir vorher, was betroffen ist.'],
    tour: [{ seite: 'termine', ansicht: 'obmann', sichtSonst: 'liste', ziel: TOUR_TRAINING, text: 'Öffne einen Termin – tipp drauf!', klick: true },
      { ziel: '.td-stift', text: 'Mit dem Stift kommst du in den Bearbeitungsmodus dieses Termins.' }] },
  { id: 'o-trainings', kapitel: 'obmann', titel: 'Trainings aller Kader: absagen, Vertretung, Regeln', seiten: [],
    text: ['In der Obmann-Ansicht darfst du bei jedem Training die Haupttrainer:in ändern, absagen oder zurücknehmen.',
      'Fehlt jemand, tippst du im Termin auf <strong>„Vertretung suchen“</strong>: Alle freien Trainer:innen werden gefragt, die erste Zusage wird eingetragen.',
      'Die Trainerdateien laufen mit dem Plan mit: Sagst du ab, sperrst eine Halle oder änderst den Status direkt im Tab „Termine“, fällt das Training dort bei allen Beteiligten weg. Änderungen im Sheet kommen spätestens nach 15 Minuten an. Vergangene Tage bleiben, wie sie sind.',
      'Trainingsregeln (Mindestteilnehmer, Frist, Ampel) siehst du für alle Trainings; eingestellt werden sie von den Haupttrainer:innen.'] },
  { id: 'o-camp', kapitel: 'obmann', titel: 'Camp anlegen und ausschreiben', seiten: ['fin-camp'],
    text: ['Stapel Finanzen → <strong>Beiträge & Camp</strong> → oben auf <strong>Camp</strong>, dann die erste Karte aufklappen: Zeitraum, Ort, Plätze und Anmeldeschluss eintragen und die Kader wählen, die mitkönnen. Daraus entsteht der Verteiler, die Zahl der Adressen steht darunter. Die Trainer:innen wählst du extra.',
      'Schreib deine Nachricht und tippe auf <strong>„Camp ausschreiben“</strong>. Nach dem zweiten Tipp öffnet sich die Anmeldung, und alle Gewählten bekommen eine E-Mail und eine Benachrichtigung. „Als Entwurf speichern“ verschickt nichts.',
      'Kommen später Kader oder Trainer:innen dazu, geht die Nachricht nur an die Neuen. Google erlaubt nur eine begrenzte Zahl an E-Mails am Tag: Was heute nicht mehr geht, schickt die App von selbst nach.',
      'Mitglieder sehen das Camp auf der Startseite und melden sich im Profil an. Camp-Zahlungen hakt der Obmann ab; der Kassier sieht sie nur.'],
    tour: [{ seite: 'fin-camp', ansicht: 'obmann', ziel: '#campAnlegen', text: 'Hier legst du das Camp an und schreibst es aus.' }] },
  { id: 'o-abgleich', kapitel: 'obmann', titel: 'Kontoauszug abgleichen', seiten: [],
    text: ['Mitglieder → <strong>Kontoauszug abgleichen</strong>: CSV der Bank auswählen – die App schlägt Treffer zu Name und Verwendungszweck vor, du bestätigst.',
      'Die Datei bleibt nur im Browser und wird nirgends gespeichert.'] },
  { id: 'o-verteiler', kapitel: 'obmann', titel: 'E-Mail-Verteiler und Beitragserinnerung', seiten: [],
    text: ['Mitglieder → <strong>E-Mail-Verteiler</strong>: Kader wählen → Gmail-Entwurf an alle (es wird nichts automatisch gesendet).',
      'Erinnerung an offene Beiträge: Vorschau, Versand erst nach „Wirklich senden?“.'] },
  { id: 'o-anwesenheit', kapitel: 'obmann', titel: 'Anwesenheit aller Kader', seiten: ['anwesenheit'],
    text: ['Reiter <strong>Anwesenheit</strong>: wie bei Trainer:innen, aber für alle Kader.'] },

  // ── Kassier ──
  { id: 'k-kassa', kapitel: 'kassier', titel: 'Überweisen, Belege, Budget', seiten: ['kassa', 'kassa-antraege', 'kassa-budget', 'kassa-belege', 'kassa-bank', 'kassa-export', 'kassa-camp'],
    text: ['Der Stapel <strong>Kassa</strong> hat vier Reiter: <strong>Zahlungen</strong> (oben umschalten zwischen PRAE, Anträge und Bankdaten), <strong>Budget</strong>, <strong>Belege & Export</strong> und <strong>Camp</strong>.', '<strong>PRAE</strong>: freigegebene PRAE antippen = überwiesen (5 s rückgängig), Zahlungs-QR. <strong>Belege</strong> je Person, <strong>Budget</strong> SOLL/IST.', '<strong>Bankdaten</strong>: Liste der Trainer:innen mit Profilbild. Name antippen, dann stehen dort Bank, IBAN und BIC, wie im Profil eingetragen. Das runde Symbol daneben kopiert das Feld. Der Obmann sieht sie nicht.'],
    tour: [{ seite: 'kassa', ansicht: 'kassier', ziel: '#kassaInhalt', text: 'Alles, was zur Überweisung offen ist.' }] },
  { id: 'k-antraege', kapitel: 'kassier', titel: 'Anträge bestätigen', seiten: [],
    text: ['Der Obmann bucht Events, Camps und Turniere als Antrag. Du bestätigst oder lehnst ab (mit Begründung) – erst dann wird gebucht.'],
    tour: [{ seite: 'kassa-antraege', ansicht: 'kassier', ziel: '#kassaInhalt', text: 'Offene Anträge: bestätigen oder mit Begründung ablehnen.' }] }
];

// ── Anleitung-Seite ──

function tutKapitelFuer(b) { return TUT_KAPITEL.filter((k) => k.fuer(b)); }
function tutMehrereAnsichten(b) { return ANSICHTEN.filter((r) => ansichtMoeglich(b, r)).length > 1; }

function seiteHilfe(b) {
  const kap = tutKapitelFuer(b);
  const themen = (k) => THEMEN.filter((t) => t.kapitel === k.id && (!t.nurMehrere || tutMehrereAnsichten(b)) && (!t.nurShop || shopMoeglich(b)));
  return `<section class="karte"><h2>📖 Anleitung</h2>
      <p class="hinweis klein">Kurze Themen zum Durchklicken. Mit <strong>▶ Zeig's mir</strong> führt dich die App direkt hin und hebt hervor, was du tippen musst.</p>
      <ol class="tut-inhalt">${kap.map((k) => `<li><a href="#hilfe" data-tut-sprung="${k.id}">${esc(k.titel)}</a> <span class="leise klein">(${themen(k).length})</span></li>`).join('')}</ol>
      <div class="knopf-reihe"><button type="button" class="knopf knopf-klein knopf-leise" id="tutWillkommen">Einführung nochmal starten</button>
      <button type="button" class="knopf knopf-klein knopf-leise" id="tutNeu">Was ist neu?</button></div></section>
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
  const w = $('tutWillkommen'); if (w) w.addEventListener('click', () => einstiegZeigen(benutzer, true));
  const neu = $('tutNeu'); if (neu) neu.addEventListener('click', () => {
    localStorage.removeItem('usce.neu.weg');
    const e = neuJson('usce.neu.erst', {}); e[NEU_IN[0].version] = new Date().toISOString(); schreiben('usce.neu.erst', JSON.stringify(e));
    location.hash = '#updates';
  });
}

SEITEN.hilfe = { titel: 'Anleitung', versteckt: true, sichtbar: (b) => !!b && !istFanKonto(b), zeichnen: seiteHilfe, laden: hilfeBinden };

// ── Tour (Learning by doing) ──
//
// 0.9.56 (Basti 22.12.): Die App springt nicht mehr von selbst an die richtige Stelle. Der Finger führt vom aktuellen
// Bildschirm hin (Ansicht → Stapel → Reiter), erst dort erscheint das Fenster mit der Erklärung. Es liegt nie über der
// Stelle, die man antippen soll, und nie über der unteren Leiste.

let tour = null;
const TOUR_TAKT = 200;       // ms: so oft schaut die Tour nach, wo man gerade ist
const TOUR_GEDULD = 6000;    // ms: so lange darf eine Seite laden, bevor „gerade nicht zu sehen“ kommt

/** id = Thema aus THEMEN oder ein eigenes { id, titel, tour }. danach: wird nach dem Ende aufgerufen, auch wenn jemand vorher auf ✕ tippt (0.9.91). */
function tourStarten(id, danach) {
  const t = typeof id === 'object' ? id : THEMEN.find((x) => x.id === id);
  if (!t || !t.tour) return;
  if (tour) tour.danach = null;
  tourEnde();
  tour = { thema: t, danach: danach || null, i: 0, lage: '', seit: Date.now(), da: 0, el: null, art: '' };
  document.body.classList.add('tour-laeuft');
  const ring = document.createElement('div'); ring.id = 'tourRing'; ring.className = 'tour-ring'; ring.hidden = true;
  const blase = document.createElement('div'); blase.id = 'tourBlase'; blase.className = 'tour-blase'; blase.setAttribute('role', 'dialog'); blase.setAttribute('aria-live', 'polite'); blase.hidden = true;
  const hand = document.createElement('div'); hand.id = 'tourHand'; hand.className = 'tour-hand'; hand.hidden = true; hand.setAttribute('aria-hidden', 'true');   // 0.9.46: tippende Zeigehand
  hand.innerHTML = '<i></i><svg viewBox="0 0 24 24" width="46" height="46"><path d="M9 11.2V4.6a1.6 1.6 0 0 1 3.2 0v5.1l.2-.1a1.5 1.5 0 0 1 2.7.7 1.5 1.5 0 0 1 2.6.9 1.4 1.4 0 0 1 2.3 1.1v3.4c0 3.5-2.2 6.3-5.9 6.3-2.9 0-4.5-1.2-5.9-3.400l-3-4.7a1.5 1.5 0 0 1 2.4-1.800Z" fill="#fff" stroke="#1a1a1a" stroke-width="1.3" stroke-linejoin="round"/><path d="M12.4 12.200V10M15.2 12.500v-1.900M17.8 13v-1.2" fill="none" stroke="#1a1a1a" stroke-width="1.1" stroke-linecap="round"/></svg>';
  document.body.append(ring, blase, hand);
  document.addEventListener('scroll', tourLage, { passive: true, capture: true });   // capture: auch Scrollen in Fenstern
  window.addEventListener('resize', tourLage);
  document.addEventListener('keydown', tourTaste);
  document.addEventListener('click', tourKlick, true);
  ['wheel', 'touchmove'].forEach((x) => document.addEventListener(x, tourSelbst, { passive: true, capture: true }));
  if (typeof menueOeffnen === 'function') menueOeffnen(false);
  tour.uhr = setInterval(tourTakt, TOUR_TAKT);
  tourSchritt();
}

function tourTaste(e) { if (e.key === 'Escape') tourEnde(); }
/** Wer selbst scrollt, dem scrollt die Tour nicht dazwischen. */
function tourSelbst() { if (tour) tour.selbst = true; }

function tourEnde() {
  if (!tour) return;
  ['tourRing', 'tourBlase', 'tourHand'].forEach((x) => { const el = $(x); if (el) el.remove(); });
  document.removeEventListener('scroll', tourLage, { capture: true });
  window.removeEventListener('resize', tourLage);
  document.removeEventListener('keydown', tourTaste);
  document.removeEventListener('click', tourKlick, true);
  ['wheel', 'touchmove'].forEach((x) => document.removeEventListener(x, tourSelbst, { capture: true }));
  document.body.classList.remove('tour-laeuft');
  document.body.style.removeProperty('--tour-platz');
  clearInterval(tour.uhr);
  const danach = tour.danach;
  tour = null;
  if (danach) { if (typeof menueOeffnen === 'function') menueOeffnen(false); setTimeout(danach, 0); }   // erst nach dem Tastendruck: Esc würde sonst gleich das nächste Fenster schließen
}

/** Erstes sichtbares Element. Mehrere Selektoren (durch Komma getrennt) gelten der Reihe nach: der erste Treffer gewinnt. */
function tourZiel(sel) {
  for (const s of String(sel || '').split(/,\s*/)) {
    const el = s && [...document.querySelectorAll(s)].find((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(x).visibility !== 'hidden'; });
    if (el) return el;
  }
  return null;
}

/** Wohin gehört der Schritt? Erste Seite, die in einer der eigenen Ansichten vorkommt – am liebsten in der jetzigen. */
function tourOrt(s) {
  if (!s.seite) return null;
  const jetzt = ansicht(benutzer), eigene = ANSICHTEN.filter((v) => ansichtMoeglich(benutzer, v)).sort((x, y) => (x === 'fan') - (y === 'fan'));   // 0.9.63: Fan-Ansicht nur, wenn der Schritt sie verlangt
  const erlaubt = s.ansicht ? eigene.filter((v) => v === s.ansicht) : (jetzt === 'fan' ? [] : [jetzt]).concat(eigene.filter((v) => v !== jetzt || v === 'fan'));
  for (const seite of [].concat(s.seite)) {
    const v = SEITEN[seite] && erlaubt.find((x) => seiteSichtbarIn(benutzer, seite, x));
    if (v) return { seite, ansicht: v };
  }
  return { fehlt: true };
}

const tourWort = (el) => (el ? el.textContent : '').replace(/\u00ad/g, '').replace(/\s+/g, ' ').trim();

/** Nächster Handgriff auf dem Weg zum Ziel – { el, text } – oder null, wenn man schon richtig ist. */
function tourWeg(s) {
  const menueOffen = !$('menue').hidden, imMenue = !!s.ziel.split(/,\s*/).some((x) => { const e = document.querySelector(x); return e && e.closest('#menue'); });
  if (imMenue !== menueOffen) return { el: $('menueKnopf'), text: imMenue ? 'Öffne das Menü.' : 'Schließ das Menü wieder.' };
  const ort = tourOrt(s);
  if (ort && ort.fehlt) return null;
  if (ort) {
    // 0.9.63: Stapel erst antippen, dann die Ansicht in der Liste
    if (ansicht(benutzer) !== ort.ansicht && $('ansichtListe') && $('ansichtListe').hidden) return { el: tourZiel('#ansichtStapel'), text: `Tipp oben auf „${esc(ansichtName(benutzer, ansicht(benutzer)))}“.` };
    if (ansicht(benutzer) !== ort.ansicht) return { el: tourZiel(`#ansichtLeiste [data-ansicht="${ort.ansicht}"]`), text: `Wechsle in die Ansicht „${esc(ansichtName(benutzer, ort.ansicht))}“.` };
    if ($('seite').dataset.seite !== ort.seite || seitenZusatz) {
      const bild = ort.seite === 'profil' && tourZiel('#profilKnopf');   // 0.9.66
      if (bild) return { el: bild, text: 'Tipp oben auf dein Profilbild.' };
      // 0.9.86: Seite hinter einem Umschalter (z. B. Ferienplan) – erst in den Reiter, dann auf den Umschalter bzw. das Auswahlfeld
      const reiter = reiterVon(benutzer, ort.seite);
      if (ort.seite !== $('seite').dataset.seite && reiterVon(benutzer, $('seite').dataset.seite) === reiter) {
        const um = tourZiel(`#unterLeiste [data-unter="${ort.seite}"], #shopWahl`);
        if (um) return { el: um, text: um.id === 'shopWahl' ? `Wähl hier „${esc(tourWort(um.querySelector(`option[value="${ort.seite}"]`)))}“.` : `Tipp oben auf „${esc(tourWort(um))}“.` };
      }
      const oben = tourZiel(`#reiterLeiste [data-reiter-sprung="${reiter}"]`);
      if (oben) return { el: oben, text: `Tipp oben auf „${esc(tourWort(oben))}“.` };
      const unten = [...$('navi').querySelectorAll('a')].find((a) => (a.dataset.mitglieder || a.dataset.seite).split(',').includes(reiter));
      if (unten) return { el: unten, text: `Tipp unten auf „${esc(tourWort(unten.querySelector('.st-sub')))}“.` };
      if (!tour.gesprungen) { tour.gesprungen = true; location.hash = '#' + ort.seite; }   // Reiter ohne Taste
      return { el: null, text: '' };
    }
  }
  // Liste/Heute/Woche/Monat: nur umstellen lassen, wenn der Schritt es braucht (sicht) bzw. dort nichts zum Tippen ist (sichtSonst)
  const sicht = s.sicht || (s.sichtSonst && !tourZiel(s.ziel) ? s.sichtSonst : '');
  if (sicht && terminSicht() !== sicht) {
    const k = tourZiel(`[data-sicht="${sicht}"]`);
    if (k) return { el: k, text: `Stell oben auf „${esc(SICHTEN[sicht])}“ um.` };
  }
  return null;
}

function tourSchritt() {
  if (!tour) return;
  Object.assign(tour, { lage: '', art: '', el: null, da: 0, gesprungen: false, selbst: false });
  tourTakt();
}

/** Läuft ständig: erkennt, wo man gerade ist, und zeigt den nächsten Handgriff oder die Erklärung. */
function tourTakt() {
  if (!tour || tour.pause) return;
  const s = tour.thema.tour[tour.i];
  if (tour.art === 'ziel' && s.bis && document.querySelector(s.bis)) { tourWeiter(1); return; }
  const offen = document.querySelector('dialog[open]');
  const weg = offen ? null : tourWeg(s);
  const el = weg ? weg.el : tourZiel(s.ziel);
  if (offen && !(el && offen.contains(el))) {   // ein anderes Fenster liegt darüber: warten, bis es zu ist
    tourZeigen('', null, null); return;
  }
  if (weg) { tour.da = 0; tourZeigen('weg', el, weg.text); return; }
  if (el) { tour.da = 0; tourZeigen('ziel', el, tourText(s)); return; }
  if (!tour.da) tour.da = Date.now();
  const ort = tourOrt(s);
  if (!(ort && ort.fehlt) && Date.now() - tour.da < (s.wennDa ? 2500 : TOUR_GEDULD)) { if (Date.now() - tour.da > 600) tourZeigen('laedt', null, 'Einen Moment …'); else tourZeigen('', null, null); return; }
  if (s.wennDa) { tourWeiter(1); return; }   // z. B. gerade keine News: Schritt auslassen
  tourZeigen('fehlt', null, tourText(s));
}

function tourText(s) { return typeof s.text === 'function' ? s.text(benutzer) : s.text; }

function tourZeigen(art, el, text) {
  const b = $('tourBlase'), neu = art + '|' + text, anders = neu !== tour.lage;
  const gewechselt = el !== tour.el;
  tour.el = el; tour.art = art;
  if (!art || (art === 'weg' && !el)) { tour.lage = ''; b.hidden = true; $('tourRing').hidden = true; $('tourHand').hidden = true; return; }
  // 0.9.43: Ziel in einem offenen Fenster (z. B. Feedback) → alles dorthin, sonst läge es hinter dem Fenster
  const wirt = (el && el.closest('dialog[open]')) || document.body;
  if (b.parentNode !== wirt) wirt.append($('tourRing'), b, $('tourHand'));
  b.hidden = false;
  if (anders) {
    tour.lage = neu; tour.selbst = false; tour.ruck = 0;
    tourBlase(art, text);
  }
  if (el && (anders || gewechselt)) tourHinscrollen(el);
  else if (el && !tour.selbst && tour.ruck < 4 && !tourFrei(el)) { tour.ruck++; tourHinscrollen(el); }   // Seite hat sich beim Laden verschoben
  tourLage();
}

function tourKlick(e) {
  if (!tour || tour.art !== 'ziel' || !tour.el) return;
  const s = tour.thema.tour[tour.i];
  if (!s.klick || $('tourBlase').contains(e.target)) return;
  if (!tour.el.contains(e.target) && !s.ziel.split(/,\s*/).some((x) => e.target.closest && e.target.closest(x))) return;
  tour.pause = true;
  const t = tour;
  setTimeout(() => { if (tour !== t) return; tour.pause = false; tourWeiter(1); }, 350);   // erst die echte Aktion wirken lassen (Seite öffnen, Menü aufklappen …)
}

function tourWeiter(d) {
  if (!tour) return;
  const n = tour.i + d;
  if (n >= tour.thema.tour.length) { tourFertig(); return; }
  if (n < 0) return;
  tour.i = n; tourSchritt();
}

function tourFertig() {
  const t = tour && tour.thema, danach = tour && tour.danach;
  if (danach) tour.danach = null;
  tourEnde();
  if (t) {
    const erledigt = lesenJson('usce.tutorial.erledigt') || [];
    if (erledigt.indexOf(t.id) < 0) { erledigt.push(t.id); schreiben('usce.tutorial.erledigt', JSON.stringify(erledigt)); }
  }
  kalenderWeg();   // Woche oder Monat im Querformat
  const d = document.querySelector('dialog[open]');
  if (d) { const zu = d.querySelector('.fb-zu'); if (zu) zu.click(); else d.close(); }
  if (typeof menueOeffnen === 'function') menueOeffnen(false);
  if (danach) { danach(); return; }
  location.hash = '#hilfe';
}

/** art: weg = kurzer Wegweiser, ziel = Erklärung, laedt, fehlt = hier gibt es gerade nichts zu zeigen. */
function tourBlase(art, text) {
  const b = $('tourBlase'), s = tour.thema.tour[tour.i], n = tour.thema.tour.length, i = tour.i;
  b.classList.toggle('tour-wegweiser', art === 'weg' || art === 'laedt');
  if (art === 'weg' || art === 'laedt') {
    b.innerHTML = `<p>${art === 'weg' ? '👆 ' : ''}${text}</p><button type="button" class="tour-zu" data-tour="ende" aria-label="Anleitung beenden">✕</button>`;
  } else {
    // Fehlt ein Ziel, das man antippen müsste, hat alles, was darauf aufbaut, keinen Sinn → gleich zum nächsten eigenständigen Schritt
    let naechster = i + 1;
    if (art === 'fehlt') while (naechster < n && !tour.thema.tour[naechster].seite) naechster++;
    const selbst = art === 'ziel' && (s.klick || s.bis);
    b.innerHTML = `<p class="tour-kopf"><strong>${esc(tour.thema.titel)}</strong><span>${i + 1} / ${n}</span><button type="button" class="tour-zu" data-tour="ende" aria-label="Anleitung beenden">✕</button></p>
      <p>${text}</p>
      ${art === 'fehlt' ? '<p class="hinweis klein">Dafür gibt es bei dir gerade nichts zu sehen, z. B. weil noch nichts eingetragen ist oder dir die Berechtigung fehlt.</p>' : ''}
      <div class="tour-knoepfe">
        ${i > 0 ? '<button type="button" class="knopf knopf-klein knopf-leise" data-tour="zurueck">Zurück</button>' : ''}
        ${selbst ? '' : `<button type="button" class="knopf knopf-klein" data-tour="weiter">${naechster < n ? 'Weiter' : 'Fertig'}</button>`}
      </div>`;
    const w = b.querySelector('[data-tour="weiter"]'); if (w) w.addEventListener('click', () => tourWeiter(naechster - i));
  }
  b.querySelector('[data-tour="ende"]').addEventListener('click', tourEnde);
  const z = b.querySelector('[data-tour="zurueck"]'); if (z) z.addEventListener('click', () => tourWeiter(-1));
}

/** Freie Fläche zwischen Kopfzeile und unterer Leiste. */
function tourFlaeche(el) {
  const h = window.innerHeight, f = { oben: 8, unten: h - 8 };
  const fenster = el && el.closest('dialog, #menue');
  if (fenster) { f.oben = Math.max(8, fenster.getBoundingClientRect().top + 8); return f; }
  const kopf = document.querySelector('.kopf'), n = $('navi'), e = el && el.getBoundingClientRect();
  // Auch Emblem und Ansicht-Schalter ragen unter die Kopfzeile – sie zählen dort, wo das Ziel darunter läge
  if (kopf && !kopf.contains(el)) [kopf, ...kopf.querySelectorAll('.ansicht-leiste button, #profilKnopf, [class*="emblem"]')].forEach((k) => {
    const r = k.getBoundingClientRect(); if (!r.height || r.bottom <= 0) return;
    if (!e || (r.left < e.right + 8 && r.right > e.left - 8)) f.oben = Math.max(f.oben, r.bottom + 8);
  });
  if (n && !n.hidden) { const r = n.getBoundingClientRect(); if (r.height && r.top > h / 2) f.unten = Math.min(f.unten, r.top - 8); }
  return f;
}

/** Punkt, auf den der Finger zeigt: Mitte des Ziels, bei großen Flächen und aufklappbaren Zeilen der obere Teil. */
function tourTipp(el) {
  const z = el.matches('details') ? el.querySelector('summary') : el, r = z.getBoundingClientRect();
  const y = r.top + Math.min(r.height / 2, 70);
  // Liegt in der Mitte etwas darüber (z. B. überlappende Trainings in der Woche), dann dorthin zeigen, wo das Ziel frei liegt
  const x = [0.5, 0.12, 0.88].map((a) => r.left + r.width * a).find((px) => { const o = document.elementFromPoint(px, y); return !o || el.contains(o) || o.contains(el) || o.closest('#tourBlase'); });
  return { x: x === undefined ? r.left + r.width / 2 : x, y };
}

const tourFest = (el) => !!el.closest('#navi, .kopf, .fuss');

function tourFrei(el) {
  if (tourFest(el)) return true;
  const t = tourTipp(el), f = tourFlaeche(el), r = el.getBoundingClientRect(), menue = el.closest('#menue');
  if (menue && r.height < menue.clientHeight && r.bottom > menue.getBoundingClientRect().bottom + 1) return false;   // 0.9.91: am unteren Rand des Menüs halb abgeschnitten
  return t.y > f.oben && t.y < f.unten && (r.width > window.innerWidth || (r.left >= 0 && r.right <= window.innerWidth)) && tourPlatz(el, r).frei;
}

/** Ziel ins Bild holen – so, dass darunter (oder darüber) noch Platz für das Fenster bleibt. */
function tourHinscrollen(el) {
  document.body.style.setProperty('--tour-platz', ($('tourBlase').offsetHeight + 40) + 'px');
  if (tourFest(el) || tourFrei(el)) return;
  const f = tourFlaeche(el), alt = el.style.scrollMarginTop;
  el.style.scrollMarginTop = (el.closest('dialog, #menue') ? 16 : f.oben + 12) + 'px';
  el.scrollIntoView({ block: 'start', inline: 'center', behavior: 'auto' });
  el.style.scrollMarginTop = alt;
}

/** Bester Platz für das Fenster: unter, über, neben dem Ziel; sonst am Rand gegenüber dem Finger. */
function tourPlatz(el, r) {
  const b = $('tourBlase'), bw = b.offsetWidth, bh = b.offsetHeight, w = window.innerWidth, f = tourFlaeche(el);
  const t = tourTipp(el), mitte = Math.max(8, Math.min(w - bw - 8, r.left + r.width / 2 - bw / 2));
  const unter = Math.max(r.bottom + 14, t.y + 54), ueber = r.top - 14 - bh;
  if (unter + bh <= f.unten) return { x: mitte, y: unter, frei: true };
  if (ueber >= 8) return { x: mitte, y: Math.min(ueber, f.unten - bh), frei: true };
  const hoehe = Math.max(8, Math.min(f.unten - bh, r.top));
  if (r.right + 14 + bw <= w - 8) return { x: r.right + 14, y: hoehe, frei: true };
  if (r.left - 14 - bw >= 8) return { x: r.left - 14 - bw, y: hoehe, frei: true };
  const y = f.unten - bh;   // großes Ziel: unten andocken, solange der Finger darüber bleibt
  if (t.y + 54 <= y) return { x: mitte, y, frei: r.top < f.oben + 40 };
  if (t.y - 20 >= 8 + bh) return { x: mitte, y: 8, frei: false };
  return { x: mitte, y: Math.max(8, Math.min(window.innerHeight - bh - 8, t.y + 54)), frei: false };   // sehr kleiner Bildschirm: lieber über der Leiste als über dem Ziel
}

function tourLage() {
  if (!tour) return;
  const ring = $('tourRing'), b = $('tourBlase'), hand = $('tourHand');
  if (!ring || !b || b.hidden) return;
  // In einem Fenster mit eigenem Bezugsrahmen (Glas-Effekt) zählen Positionen ab dessen Ecke → Versatz messen
  b.style.left = '0px'; b.style.top = '0px';
  const null0 = b.getBoundingClientRect(), dx = null0.left, dy = null0.top;
  const setzen = (x, left, top) => { x.style.left = (left - dx) + 'px'; x.style.top = (top - dy) + 'px'; };
  const el = tour.el && document.contains(tour.el) ? tour.el : null;
  if (!el) {
    ring.hidden = true; hand.hidden = true;
    setzen(b, (window.innerWidth - b.offsetWidth) / 2, tourFlaeche(null).unten - b.offsetHeight);
    return;
  }
  const r = el.getBoundingClientRect(), p = 6, t = tourTipp(el), f = tourFlaeche(el);
  ring.hidden = false;
  setzen(ring, r.left - p, r.top - p);
  ring.style.width = (r.width + 2 * p) + 'px'; ring.style.height = (r.height + 2 * p) + 'px';
  hand.hidden = !!tour.thema.tour[tour.i].ohneHand && tour.art === 'ziel' || !tourFest(el) && (t.y < f.oben || t.y > f.unten);   // weggescrollt: kein Finger ins Leere
  setzen(hand, Math.min(window.innerWidth - 30, Math.max(22, t.x)), t.y);
  const platz = tourPlatz(el, r);
  setzen(b, platz.x, platz.y);
}

// ── Startbildschirm (die Einführung beim ersten Start steht in einstieg.js) ──

function tutIstInstalliert() {
  return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
}

function tutGeraet() {
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Android/.test(ua)) return 'android';
  return 'pc';
}

/** Schritte zum Ablegen auf dem Startbildschirm, je Gerät. */
function tutInstallAnleitung(geraet) {
  return geraet === 'ios'
    ? '<ol><li>Auf das <strong>Teilen-Symbol</strong> tippen (Quadrat mit Pfeil). Nicht zu sehen? Zuerst auf <strong>•••</strong> tippen.</li><li><strong>„Zum Home-Bildschirm“</strong> wählen.</li><li>Oben rechts <strong>„Hinzufügen“</strong>.</li></ol><p class="hinweis klein">Am einfachsten in Safari. Erst dann gehen auch Benachrichtigungen.</p>'
    : geraet === 'android'
      ? '<ol><li>Diese Seite in <strong>Chrome</strong> öffnen.</li><li>Oben rechts auf <strong>⋮</strong> tippen.</li><li><strong>„App installieren“</strong> bzw. <strong>„Zum Startbildschirm hinzufügen“</strong> wählen.</li></ol>'
      : '<p class="hinweis klein">Am Handy: iPhone in Safari über Teilen → „Zum Home-Bildschirm“, Android in Chrome über ⋮ → „App installieren“. Die Anleitung steht auch im Menü ☰.</p>';
}

/** 0.9.81 (Basti 24.12.): Ein geteilter Termin wurde im Browser geöffnet. Am iPhone kann ein Link nicht in die App springen, darum der Hinweis. */
function linkFrage() {
  const geraet = tutGeraet();
  if (geraet === 'pc') return;
  const d = document.createElement('dialog');
  d.className = 'tut-willkommen link-frage';
  d.innerHTML = `<h2 tabindex="-1" autofocus>Lieber in der App öffnen?</h2>
    <p><strong>Du hast die App schon?</strong> ${geraet === 'ios' ? 'Öffne sie über das Symbol am Home-Bildschirm. Den Termin findest du dort im Reiter Termine. Direkt aus dem Link kann das iPhone sie leider nicht starten.' : 'Öffne sie über das Symbol am Startbildschirm. Den Termin findest du dort im Reiter Termine.'}</p>
    <div class="tut-install"><h3>📲 Noch nicht? So holst du sie dir</h3>${tutInstallAnleitung(geraet)}
      <button type="button" class="knopf knopf-klein" data-link-install hidden>App installieren</button></div>
    <div class="tour-knoepfe"><button type="button" class="knopf knopf-klein knopf-leise" data-link-nie>Nicht mehr fragen</button>
      <button type="button" class="knopf knopf-klein" data-link-weiter>Im Browser weiter</button></div>`;
  document.body.appendChild(d);
  const zu = () => { window.removeEventListener('beforeinstallprompt', angebot); d.close(); d.remove(); };
  const ik = d.querySelector('[data-link-install]'), angebot = () => { ik.hidden = !installAngebot; };   // Android bietet es oft erst nach dem Laden an
  angebot(); window.addEventListener('beforeinstallprompt', angebot);
  ik.addEventListener('click', async () => { try { installAngebot.prompt(); await installAngebot.userChoice; } catch (x) { /* abgebrochen */ } zu(); });
  d.querySelector('[data-link-weiter]').addEventListener('click', zu);
  d.querySelector('[data-link-nie]').addEventListener('click', () => { schreiben('usce.linkfrage', 'nein'); zu(); });
  d.addEventListener('cancel', (e) => { e.preventDefault(); zu(); });
  d.showModal();
}

// ── 0.9.18: „Neu in Version …“ als Karte (seit 0.9.46 im Stapel „Updates“) ──
// Pro Version: Punkte je Kapitel (wie TUT_KAPITEL) und optional das passende Tutorial-Thema zum direkten Anklicken.
// Nur neue Funktionen, keine reinen Optik- oder Performance-Änderungen. Neueste Karte zuerst.
const NEU_IN = [
  // FESTE REGEL (Basti 24.12.2026): EINE Karte je Woche. Die Woche läuft von Montag 5:00 bis zum nächsten Montag 5:00 (Wiener Zeit);
  // „woche“ ist dieser Montag, daraus entsteht der Titel. Neues in derselben Woche: Punkt hier ergänzen und „version“ auf die neue
  // App-Version setzen (dann sehen die Karte auch alle, die sie schon ausgeblendet haben). Sagt ein neuer Punkt dasselbe wie ein
  // alter, bleibt nur der neue. Ab Montag 5:00 eine neue Karte anlegen. Punkte nach Kapitel ordnen, das Neueste zuerst.
  { version: '0.9.146', woche: '2026-12-28', punkte: [
    { kapitel: 'grund', text: 'Datenschutz & Impressum: Im Menü ☰ liest du jetzt nach, welche Daten der Verein speichert, wer sie sieht und wann sie gelöscht werden.', thema: 'menue' },
    { kapitel: 'grund', text: 'Termine neu: Oben wählst du Liste, Heute, Woche oder Monat, los geht es immer mit Heute. Woche und Monat öffnen sich groß im Querformat, Wischen blättert weiter. Tippst du im Monat auf eine Kalenderwoche, geht genau diese Woche auf.', thema: 'zoom' },
    { kapitel: 'grund', text: 'Kalender: Tippe auf VSE, MSE oder VSK, dann zeigt die Liste nur diese Halle. In Woche und Monat werden die anderen Termine grau.', thema: 'hallenwahl' },
    { kapitel: 'grund', text: 'Handy verloren oder verborgt? Im Menü ☰ ganz unten meldest du dich jetzt mit einem Tipp auf allen Geräten ab.', thema: 'menue' },
    { kapitel: 'spieler', text: 'Chat im Termin: Halte eine Nachricht gedrückt, dann kannst du sie kopieren. Eigene Nachrichten löschst du dort auch.', thema: 'fahrt' },
    { kapitel: 'trainer', text: 'Eigene Trainings ändern: Als Haupttrainer:in tippst du im Termin auf ✏️ und änderst Ort oder Uhrzeit, nur für diesen Tag oder für alle künftigen. Bezahlte Kader und Serien bestätigt der Obmann.', thema: 't-ferien' },
    { kapitel: 'trainer', text: 'Termin für einen bestimmten Tag: In Woche oder Monat den Tag antippen, dann auf +. Das Datum ist schon ausgefüllt. Tag gedrückt halten zeigt alle seine Termine.', thema: 'zoom' },
    { kapitel: 'obmann', text: 'Wer hat die App schon? In der Mitgliederliste zeigt die Spalte „App“ mit ✓ oder ✗, wer sich schon angemeldet hat. Bei jedem Kader steht die Anzahl. Beim Beitrag siehst du nur noch das aktuelle Semester.', thema: 'o-mitglieder' },
    { kapitel: 'obmann', text: 'Anmeldeformular: Bei „Fotos“ ist nichts mehr vorausgewählt. Wer sich anmeldet, muss Ja oder Nein selbst antippen, erst dann zählt die Einwilligung.', thema: 'o-einladen' },
    { kapitel: 'obmann', text: 'Neu in der App: Meldet sich jemand zum ersten Mal an, steht das 7 Tage lang in deinen News auf Start, je Tag ein Eintrag mit Namen und Kader.', thema: 'o-news' },
    { kapitel: 'obmann', text: 'Saisonplan: Plane die Standardwoche der nächsten Saison im Querformat, lege fest, wer Trainer:in ist, und gib neue dazu. Am 1.9. stellt sich alles von selbst um. Du findest ihn im Stapel Kalender.', thema: 'o-saison' }
  ] },
  { version: '0.9.126', woche: '2026-12-21', punkte: [
    { kapitel: 'grund', text: 'Seit wann bist du im Verein? Trag es in deinem Profil auf der Mitgliedskarte ein. Das Jahr genügt, Eltern tragen es für ihre Kinder ein.', thema: 'profil' },
    { kapitel: 'grund', text: 'Fanshop: Kinder setzen Artikel auf ihre Wunschliste. Mama und Papa sehen die Wünsche oben in ihrem eigenen Fanshop (noch ohne Bestellung).', thema: 'fanshop' },
    { kapitel: 'grund', text: 'Für Eltern: Die App fragt neue Mitglieder jetzt, wem die E-Mail-Adresse gehört. Mama und Papa bekommen eine eigene Fan-Ansicht und wechseln oben zum Profil ihres Kindes. Du bist schon dabei? In der Anleitung ganz oben auf „Einführung nochmal starten“ tippen.', thema: 'einstieg' },
    { kapitel: 'grund', text: 'Instagram-Storys: Hat der Verein eine neue Story, siehst du ganz oben einen runden Kreis. Antippen, und sie öffnet sich groß in der App. Die Beiträge findest du jetzt nur noch im Reiter Instagram, in den News steht 3 Tage lang ein Hinweis.', thema: 'instagram' },
    { kapitel: 'grund', text: 'Layout: Im Menü ☰ stellst du jetzt auch die Farbe der Stapelkarten ein, die beim Ziehen der Tasten erscheinen.', thema: 'menue' },
    { kapitel: 'grund', text: 'Termine teilen: Öffne einen Termin und tippe auf „Teilen“, um ihn z. B. in eure WhatsApp-Gruppe zu schicken. Das geht bei Trainings, Turnieren, Teamevents und Vereinsfesten.', thema: 'events' },
    { kapitel: 'grund', text: 'Kontakte: Auf der Mitgliedskarte und im Profil einer Person gibt es neben der Telefonnummer einen Anruf-Knopf und darunter „Zu Kontakten hinzufügen“ mit fertig ausgefülltem Kontakt.', thema: 'kontakt' },
    { kapitel: 'grund', text: 'Termine: Über der Liste zeigt ein Zeitstrahl die ganze Saison. Zieh den Regler „Heute“ nach links oder rechts, die Liste läuft mit. Die Knöpfe an den Enden springen zum 1. September oder zum 31. August.', thema: 'zeitstrahl' },
    { kapitel: 'grund', text: 'Profilbild: Beim Hochladen kannst du das Foto jetzt zoomen und verschieben, bis der Ausschnitt passt.', thema: 'profil' },
    { kapitel: 'grund', text: 'Dein Profil öffnest du jetzt mit deinem Profilbild oben, in jeder Ansicht. Den Reiter Profil unten gibt es nicht mehr.', thema: 'profil' },
    { kapitel: 'grund', text: 'Ansicht wechseln: Ab drei Ansichten liegen die Knöpfe oben als Stapel übereinander. Nach links oder rechts wischen blättert endlos weiter, antippen zeigt alle. Beim Öffnen startet die App in „Mitglied“, ändern kannst du das im Menü ☰.', thema: 'ansicht', nurMehrere: true },
    { kapitel: 'grund', text: 'Deine Fans sehen jetzt genau die Spiele deiner Teams, können sie als Kalender abonnieren und auch anderen im Verein folgen.', thema: 'fans' },
    { kapitel: 'grund', text: 'Karussell neu: Gedrückt halten und ziehen blättert durch einen Kartenstapel, die vorderste Karte wandert nach hinten. Geht unten bei den Stapeln und oben bei den Reitern.', thema: 'stapel' },
    { kapitel: 'grund', text: 'Meine Fans: Familie und Freunde per QR-Code einladen, beliebig viele. Im Profil siehst du sie mit Foto und Namen. Fans sehen Spieltage, Livestreams und Instagram, aber keine Namen oder Bilder von Mitgliedern.', thema: 'fans' },
    { kapitel: 'grund', text: 'Fanshop neu: Alle Editionen in einem Reiter in der Ansicht „Mitglied“, oben wählst du die Edition aus (noch ohne Bestellung).', thema: 'fanshop' },
    { kapitel: 'grund', text: 'Kalender: Training in der Woche oder Tag im Monat gedrückt halten – die Details erscheinen groß.', thema: 'zoom' },
    { kapitel: 'grund', text: 'Neu im Kader: Kommt jemand in deine Gruppe dazu, erfährst du es auf der Startseite und als Nachricht.' },
    { kapitel: 'grund', text: 'Neuheiten wie diese liegen jetzt im eigenen Reiter „Updates“, gesammelt auf einer Karte je Woche.' },
    { kapitel: 'spieler', text: 'Zu- und Absagen mit einem Tipp: „Dabei“ und „Nicht dabei“ stehen jetzt direkt auf jeder Terminkarte. Bei einer Absage tippst du nur noch auf den Grund, dann ist sie verschickt.', thema: 'zusagen' },
    { kapitel: 'spieler', text: 'Startseite: Dein nächstes Training steht jetzt ganz oben, gleich mit den Knöpfen.', thema: 'start' },
    { kapitel: 'spieler', text: 'Fehlt deine Antwort, erinnert dich eine Nachricht am Nachmittag vor der Anmeldefrist. Fällt ein Training aus, erfährst du es jetzt auch als Nachricht. Benachrichtigungen schaltest du im Menü ☰ ein.', thema: 'zusagen' },
    { kapitel: 'spieler', text: 'Späte Absagen: Warst du angemeldet und sagst in den letzten 12 Stunden vor dem Training ab, gib bitte einen Grund an. Der Tipp auf den Grund reicht.', thema: 'zusagen' },
    { kapitel: 'spieler', text: 'Teamevents deiner Trainer:innen stehen jetzt bei deinen Terminen. Du bekommst eine Einladung als Benachrichtigung und sagst im Termin wie gewohnt zu oder ab.', thema: 'zusagen' },
    { kapitel: 'spieler', text: 'Du spielst bei den Damen und im Mixed? Dann bekommst du zwei Trikots. Im Profil siehst du beide, jedes mit eigener Nummer.', thema: 'trikot' },
    { kapitel: 'spieler', text: 'Du hast schon ein Trikot? Gib im Profil deine Nummer ein und tippe auf „Übermitteln“. Der Obmann bestätigt es dir.', thema: 'trikot' },
    { kapitel: 'spieler', text: 'Je nach Trainer:in bist du bei Terminen jetzt automatisch zugesagt und musst nur absagen, wenn du nicht kommst. Das steht dann im Termin bei den Knöpfen.', thema: 'zusagen' },
    { kapitel: 'spieler', text: 'Social Media: Trag deine Konten freiwillig im Profil ein. Andere sehen nur Symbol und Kontonamen.', thema: 'profil' },
    { kapitel: 'trainer', text: 'Spieltage eintragen: Tippe auf „+ Termin“ und wähle „Spieltag“. Heimspiel oder Auswärts, Spielbeginn, Treffpunkt und Gegner stehen dann im Termin. Spieltage bezahlter Kader bestätigt der Obmann.', thema: 't-spieltage' },
    { kapitel: 'trainer', text: 'Neu für alle Trainer:innen: Mit „+ Termin“ im Reiter Termine legst du Trainings für einen oder mehrere Kader gemeinsam an, auch für Mixed und Hobby Kraiwiesen. Termine bezahlter Kader und Serien bestätigt der Obmann. Bis dahin stehen sie grau mit Siegel im Kalender. An Feiertagen gehen einzelne Termine für Mixed, Hobby, U20 und die LL Damen. Ferientrainings vom Obmann haben Vorrang.', thema: 't-mixed' },
    { kapitel: 'trainer', text: 'Serien überall: Mit „Wiederholen“ legst du Trainings, Sondertrainings und Veranstaltungen gleich für mehrere Wochen an, wöchentlich oder an mehreren Wochentagen. Spieltage und Teamevents bleiben einmalig.', thema: 't-mixed' },
    { kapitel: 'trainer', text: 'Zu- und Absagen selbst eintragen: Im Training, Turnier oder Teamevent siehst du jetzt auch alle aus dem Kader, die noch nicht geantwortet haben. Bild gedrückt halten und zu „Zusagen“ oder „Absagen“ ziehen.', thema: 't-umtragen' },
    { kapitel: 'trainer', text: 'Aufgeräumt: „Sondertrainings & Beleg“ ist jetzt ein Reiter im Stapel „Abrechnung“, oben schaltest du um. Bist du fürs Buffet zuständig, findest du es bei „Spieltage“.', thema: 't-beleg' },
    { kapitel: 'trainer', text: 'Sagst du ein Training ab, bekommen jetzt auch alle Spieler:innen der Gruppe eine Nachricht. Wer noch nicht geantwortet hat, wird am Nachmittag vor der Anmeldefrist erinnert. Abschalten kannst du das in den Trainingsregeln.', thema: 't-regeln' },
    { kapitel: 'trainer', text: 'Du kannst nicht? Im Termin auf „Ich kann nicht: Vertretung suchen“ tippen. Alle freien Trainer:innen werden gefragt, die erste Zusage wird eingetragen.', thema: 't-absagen' },
    { kapitel: 'trainer', text: 'Späte Absagen gehen jetzt in allen Kadern nur mit Begründung, wenn die Person angemeldet war und es weniger als 12 Stunden bis zum Training sind. Den Grund siehst du im Termin.', thema: 't-regeln' },
    { kapitel: 'trainer', text: 'Neu: Lege im Reiter Termine mit „+ Termin“ und „Teamevent“ eigene Termine an, z. B. eine Weihnachtsfeier. Du wählst einen oder mehrere Kader, der Ort ist optional. Die Kader bekommen gleich eine Einladung als Benachrichtigung.', thema: 't-teamevent' },
    { kapitel: 'trainer', text: 'Zu- und Absagen direkt in der Ansicht Trainer: Bei Gruppen, in denen du selbst spielst, stehen die Knöpfe jetzt auch dort.', thema: 't-teamevent' },
    { kapitel: 'trainer', text: 'Ferientrainings: Bist du Haupttrainer:in, änderst du Ort und Uhrzeit jetzt selbst. Termin öffnen und oben rechts auf ✏️ tippen.', thema: 't-ferien' },
    { kapitel: 'trainer', text: 'Neu für Haupttrainer:innen: Du entscheidest, ob dein Kader aktiv zusagen oder nur aktiv absagen muss. Schalter im Menü ☰, gilt auch für neue Termine.', thema: 't-standard' },
    { kapitel: 'trainer', text: 'Neu im Profil: Karte „Bankdaten“ für die Auszahlung deiner PRAE. Die Daten erscheinen nur in der Kassier-Ansicht.', thema: 't-bank' },
    { kapitel: 'trainer', text: 'Deine Unterschrift findest du jetzt ganz unten im Profil statt im Reiter PRAE.', thema: 't-bank' },
    { kapitel: 'trainer', text: 'Ferientrainings, die der Obmann einteilt, stehen automatisch in deinem Kalender und in deinen Stunden. Die normalen Trainingszeiten zählen in den Ferien nicht.' },
    { kapitel: 'trainer', text: 'PRAE: bisher geleistete Stunden auf einen Blick, „Vorschau“ für jeden Monat und am 1. eine Erinnerung ans Übermitteln. Belege sind in „aktuell“ und „Archiv“ getrennt.', thema: 't-prae' },
    { kapitel: 'trainer', text: 'Termin: „Ersatz“ direkt neben dem Haupttrainer wählen, bei Bedarf einen 2. Trainer dazunehmen und die Assistenz mit dem Bild hineinziehen.', thema: 't-absagen' },
    { kapitel: 'trainer', text: 'Trikot: eine Karte je Kader mit „Trikot-Varianten“ und „Nummernvergabe“.', thema: 't-trikot' },
    { kapitel: 'obmann', text: 'Zwei Bereiche: Tippst du oben auf „Obmann“, wählst du zwischen „Nachwuchs und Damen“ (alle Reiter, PRAE, Finanzen) und „Mixed und Hobby“ (nur diese Mitglieder, Freigaben und Beiträge).', thema: 'o-bereiche' },
    { kapitel: 'obmann', text: 'Anmeldungen bestätigen: Schickt jemand das Anmeldeformular ab, auch für ein Geschwisterkind, prüfst du es unter „Mitglieder“ und lädst es bei Bedarf herunter. Mit „Bestätigen“ wird die Person Mitglied, danach teilst du ihr gleich den Kader zu. Erwachsene bei Mixed und Hobby Kraiwiesen sagen nur Ja und kommen direkt in ihren Kader.', thema: 'o-einladen' },
    { kapitel: 'obmann', text: 'Nachrichten nach Zuständigkeit: Bestätigungen für Nachwuchs und Damen gehen an Philipp, für Mixed und Hobby an Sebastian. Ändern könnt ihr das im Menü ☰ unter „Benachrichtigungen“, z. B. für den Urlaub.', thema: 'o-uebersicht' },
    { kapitel: 'obmann', text: 'Mitglieder geordnet: Oben wählst du Damen (Nachwuchs und Erwachsene), Herren oder Mixed. Die neue „Übersicht“ zeigt, wie viele Mitglieder ihr habt, wie alt sie sind und wie lange sie schon dabei sind. Bei Hobby Mixed stehen alle extra, die nicht LL spielen.', thema: 'o-mitglieder' },
    { kapitel: 'obmann', text: 'Kader umstellen: Unter „Mitglieder“ hat jeder Kader eine eigene Karte. Person antippen, Kader ein- oder ausschalten, speichern. Wer keinen Kader hat, steht ganz oben unter „Nicht zugewiesen“.', thema: 'o-mitglieder' },
    { kapitel: 'obmann', text: 'Einkauf freigeben: Will Mama oder Papa zum ersten Mal im Fanshop einkaufen, steht das bei „Zu erledigen“. Unter „Mitglieder“ tippst du einmal auf Ja oder Nein.', thema: 'o-mitglieder' },
    { kapitel: 'obmann', text: 'Elternteil bestätigen: Nennt jemand ein Kind, das mit einer anderen E-Mail-Adresse angemeldet ist, prüfst du das unter „Mitglieder“ und verknüpfst die beiden.', thema: 'o-mitglieder' },
    { kapitel: 'obmann', text: 'Camp anlegen: Unter „Beiträge & Camp“ → „Camp“ trägst du Zeitraum, Ort, Plätze und Anmeldeschluss ein, wählst Kader und Trainer:innen und schreibst deine Nachricht. „Camp ausschreiben“ öffnet die Anmeldung und verständigt alle Gewählten.', thema: 'o-camp' },
    { kapitel: 'obmann', text: 'Aufgeräumt: 14 statt 40 Reiter. Alle Finanzgruppen klappst du in der Übersicht auf, z. B. „Sponsoren“, und trägst dort mit „+“ ein. Sätze stehen bei „PRAE & Gehalt“, Camp-Zahlungen bei „Beiträge & Camp“, Buffet und Streams bei „Spieltage“, der Ferienplan bei „Hallen & Ferien“.', thema: 'o-finanzen' },
    { kapitel: 'obmann', text: 'Termine bestätigen: Bezahlte Termine und Serien von Trainer:innen gibst du jetzt frei, im Reiter Termine ganz oben. Bis dahin stehen sie grau im Kalender, danach bekommt der Kader eine Nachricht.', thema: 'o-uebersicht' },
    { kapitel: 'obmann', text: 'Neu auf Start: „Zu erledigen“ sammelt alles, was auf dich wartet, z. B. PRAE, Zahlungen, Trikots und Trainings ohne Leitung. Ein Tipp führt direkt hin.', thema: 'o-uebersicht' },
    { kapitel: 'obmann', text: 'Hallensperren: Nach dem Eintragen siehst du die betroffenen Trainings, verlegst sie in eine freie Halle oder lässt sie entfallen und benachrichtigst alle Betroffenen mit einem Tipp.', thema: 'o-hallen' },
    { kapitel: 'obmann', text: 'Trikot: 1LL Mixed und 2LL Mixed haben je eine eigene Trikot-Gruppe. Wer in mehreren Teams spielt, z. B. Damen und Mixed, ist in der Nummernvergabe mit „2 Trikots“ markiert.', thema: 'o-trikot' },
    { kapitel: 'obmann', text: 'Trikot: Gemeldete vorhandene Trikots bestätigst du direkt beim Team unter „Nummernvergabe“.', thema: 'o-trikot' },
    { kapitel: 'obmann', text: 'Du kannst jetzt jedes Training absagen und die Absage zurücknehmen. Die Trainerdateien aller Beteiligten laufen automatisch mit, auch bei Änderungen im Sheet.', thema: 'o-trainings' },
    { kapitel: 'obmann', text: 'Ferienplan unter Kalender → „Hallen & Ferien“: Ferientrainings mit „+“ eintragen, Tag, Uhrzeit, Halle und Haupttrainer:in festlegen. An Feiertagen gehen nur Erwachsenengruppen. Auch Hobby Kraiwiesen lässt sich eintragen. Mit „Wiederholen“ entsteht eine Serie bis Ferienende, wöchentlich oder an mehreren Wochentagen.', thema: 'o-ferien' },
    { kapitel: 'obmann', text: 'Offene Mitgliedsbeiträge unter „Beiträge & Camp“, nach Kadern gegliedert: Erinnern per E-Mail oder Nachricht ans Handy. Bezahlt? Schalter von ✗ auf ✓ wischen, und die Zeile verschwindet.', thema: 'o-beitraege' },
    { kapitel: 'obmann', text: 'Inaktiv-Meldungen kommen als Nachricht. Reaktivierungen bestätigst du jetzt selbst unter „Mitglieder“.', thema: 'o-mitglieder' },
    { kapitel: 'obmann', text: 'Buffetdienst direkt beim Heimspiel einteilen (Spieltage und Events).', thema: 'o-spieltage' },
    { kapitel: 'obmann', text: 'Trikot: eine Karte je Kader.', thema: 'o-trikot' },
    { kapitel: 'kassier', text: 'Kassa → Zahlungen → Bankdaten: Die Trainer:innen tragen Bank, IBAN und BIC jetzt selbst im Profil ein. Der Obmann sieht sie nicht mehr.', thema: 'k-kassa' },
    { kapitel: 'kassier', text: 'Aufgeräumt: vier Reiter im Stapel „Kassa“. Bei „Zahlungen“ wechselst du oben zwischen PRAE, Anträgen und Bankdaten, bei „Belege & Export“ zwischen Belegen und Export.', thema: 'k-kassa' },
    { kapitel: 'fan', text: 'Instagram-Storys: Hat der Verein eine neue Story, siehst du ganz oben einen runden Kreis. Antippen, und sie öffnet sich groß in der App. Die Beiträge findest du jetzt nur noch im Reiter Instagram.' },
    { kapitel: 'fan', text: 'Heimspiele teilen: Tippe im Reiter Events auf „Teilen“ und schick das Spiel z. B. per WhatsApp weiter.' },
    { kapitel: 'fan', text: 'Dein Profil öffnest du jetzt mit deinem Bild oben statt mit dem Reiter unten.', thema: 'f-folgen' },
    { kapitel: 'fan', text: 'Kalender-Abo: Die Spiele deiner Teams landen automatisch in deinem Handykalender.', thema: 'f-kalender' },
    { kapitel: 'fan', text: 'Profil: Hier siehst du, wem du folgst, und scannst weitere Fan-Codes.', thema: 'f-folgen' }
  ] },
  { version: '0.9.43', punkte: [
    { kapitel: 'grund', text: 'Neu ganz unten: Feedback-Knopf. Fehler, Wünsche und Ideen direkt an den Verein schicken – mit Namen oder anonym, formatiertem Text und Bildern.', thema: 'feedback' }] },
  { version: '0.9.40', punkte: [
    { kapitel: 'trainer', text: 'Anwesenheit: Tipp auf die Leiste einer Person zeigt alle Termine mit Antwort und Absagegrund. Gezählt werden nur Spieler:innen des gewählten Teams.', thema: 't-anwesenheit' },
    { kapitel: 'obmann', text: 'Anwesenheit: Tipp auf eine Person zeigt alle Termine mit Absagegrund; je Team nur die zugeordneten Spieler:innen.', thema: 'o-anwesenheit' }] },
  { version: '0.9.35', titel: '⚡ Performance-Update', punkte: [
    { kapitel: 'grund', text: 'Reiter laden vorab: Nach dem Start holt die App die übrigen Reiter im Hintergrund – beim Antippen sind die Daten schon da.', thema: 'stapel' },
    { kapitel: 'obmann', text: 'In der Obmann-Ansicht wird beim Stapelwechsel der jeweilige Stapel vorgeladen (die großen Obmann-Daten nicht alle auf einmal).', thema: 'stapel' }] },
  { version: '0.9.34', punkte: [
    { kapitel: 'grund', text: '„Heute“-Knopf in Termine und Spieltage: springt zum heutigen Tag bzw. zur Heute-Linie zwischen den Spieltagen.', thema: 'zusagen' },
    { kapitel: 'grund', text: 'Layout: fünf fertige Vorlagen (Schwarz-Rot, Blau-Weiß, Orange-Schwarz, Lila-Gold, Petrol-Anthrazit), Name für eigene Layouts jetzt groß über „Speichern“.', thema: 'menue' },
    { kapitel: 'grund', text: 'Update-Karten sind schmäler und zeigen oben die Punkte – so ist klar, dass du hier die Karten wischst, nicht den Reiter.', thema: 'stapel' },
    { kapitel: 'trainer', text: 'Mitglieder, Anwesenheit und Trikot zeigen Profilbilder – antippen öffnet das Profil, „‹ Zurück“ führt zurück.', thema: 't-kader' },
    { kapitel: 'trainer', text: 'Einrichtung: je Training legst du selbst fest, ob eine Absage begründet werden muss (die bisherige Vereinsregel entfällt), dazu Erinnerung an die Mitglieder.', thema: 't-regeln' },
    { kapitel: 'obmann', text: 'Mitgliederliste mit Profilbildern. Begründungspflicht bei Absagen entscheidet jetzt die Haupttrainer:in je Training.', thema: 'o-trainings' }] },
  { version: '0.9.32', punkte: [
    { kapitel: 'grund', text: 'Reiter wechseln: jetzt in der Mitte des Bildschirms seitlich wischen – oben zeigt eine kleine Leiste die Reiter des Stapels. Die untere Leiste wird nur noch angetippt.', thema: 'stapel' },
    { kapitel: 'grund', text: 'Im Menü ☰: Sprache (Deutsch/English) und Layout – eigene Farben für Linien, Tasten, Karten und Hintergrund, Schrift passt sich automatisch an.', thema: 'menue' },
    { kapitel: 'grund', text: 'Am iPhone: einmal im Browser angemeldet, dann auf den Startbildschirm gelegt – die App übernimmt die Anmeldung, kein neuer Code nötig.', thema: 'startbildschirm' },
    { kapitel: 'grund', text: 'Profilbild: neuer Hochladen-Knopf mit Fortschrittsring. Termine laden schneller (Vorladen im Hintergrund, schnellerer Server-Zwischenspeicher).', thema: 'profil' },
    { kapitel: 'spieler', text: 'Kalender: neben Termine jetzt auch Spieltage. Woche zeigt 3 Tage, wischen für mehr; Tipp auf einen Tag öffnet die Tagesansicht.', thema: 'zusagen' },
    { kapitel: 'spieler', text: 'Trikot: bisherige Nummern gelten als bezahlt, neue Mitglieder ab 1.1.2027 brauchen ein neues Trikot.', thema: 'trikot' },
    { kapitel: 'trainer', text: 'Termine: Tagesansicht, Woche mit 3 Tagen zum Wischen. Abgesagte Trainings rückwirkend „✓ Hat doch stattgefunden“ setzen.', thema: 't-absagen' },
    { kapitel: 'obmann', text: 'Vergangene Termine bearbeiten und auf durchgeführt setzen. Trikotnummern: Bezahlt-Marke je Nummer antippen. Mixed-Zusatz entfällt für Mädels aus 2LLD, 3LLD, U20, U18.', thema: 'o-bearbeiten' }] },
  { version: '0.9.30', punkte: [
    { kapitel: 'grund', text: 'Neuer Reiter Kollektionen neben dem Fanshop: Unterreiter je Saison (Frühling bis Japan) mit allen Einzelteilen als eigene Karten. Weiterhin nur ein Entwurf.', thema: 'fanshop' }] },
  { version: '0.9.29', punkte: [
    { kapitel: 'grund', text: 'Neuer Reiter Fanshop im Stapel Verein: alle geplanten Fanartikel, nach Kategorie filterbar. Nur ein Entwurf – bestellen geht noch nicht.', thema: 'fanshop' }] },
  { version: '0.9.26', punkte: [
    { kapitel: 'obmann', text: 'Trikots: neue Trikot-Gruppen nach den Trainings – Leistungskader (U14 LK, U16 LK, 3LLD LK), U18 (U16 T1, U18 T2), 2LLD (U18 T1, U20, 2LLD) und 3LLD, beide 2LLD/3LLD mit Nummern 1–99.', thema: 'o-trikot' },
    { kapitel: 'trainer', text: 'Trikots: dein Team hat jetzt eine eigene Trikot-Gruppe – Nummern vergeben im Reiter Trikot.', thema: 't-trikot' }] },
  { version: '0.9.24', punkte: [
    { kapitel: 'grund', text: 'Update-Karten sind jetzt alle gleich hoch wie die längste – beim Drehen springt nichts mehr, mit mehr Abstand zur Karte darunter.', thema: 'stapel' }] },
  { version: '0.9.23', punkte: [
    { kapitel: 'obmann', text: 'Termin bearbeiten: Ort jetzt als Auswahl (VS Eugendorf, MS Eugendorf, VS Kraiwiesen). Die Prüfung wartet länger auf den Server, statt „Keine Verbindung“ zu melden.', thema: 'o-bearbeiten' }] },
  { version: '0.9.22', punkte: [
    { kapitel: 'grund', text: 'Update-Karten drehen beim Wischen wieder als 3D-Würfel – wie die Reiter-Stapel unten.', thema: 'stapel' }] },
  { version: '0.9.21', punkte: [
    { kapitel: 'obmann', text: 'Trikot-Reiter als Baum: alle Trikot-Gruppen und darunter jeder Kader zum Auf- und Zuklappen („Alle auf/zu“). Kader ohne Trikot-Gruppe stehen unten mit „+ Gruppe“.', thema: 'o-trikot' },
    { kapitel: 'trainer', text: 'Trikot-Reiter: deine Kader einzeln aufklappen, Nummern direkt im Kader vergeben.', thema: 't-trikot' },
    { kapitel: 'grund', text: 'Update-Karten: endlos seitlich wischen, ohne Rand oben; wer nach unten wischt, scrollt die Seite statt die Karte zu verschieben.' },
    { kapitel: 'grund', text: 'Weihnachts-Emblem deutlich größer, im hellen Modus ohne schwarzen Kasten.' }] },
  { version: '0.9.20', punkte: [
    { kapitel: 'obmann', text: 'Neuer Reiter Trikot: Trikot-Gruppen mit 2–4 Varianten, Sponsorenlogos (Pflicht-Sponsoren), Design-Anträge von Trainer:innen freigeben, Nummern vergeben.', thema: 'o-trikot' },
    { kapitel: 'trainer', text: 'Reiter Trikot: Nummern deiner Kader vergeben (auch Ersatz), nach Freischaltung eigenes Design einreichen.', thema: 't-trikot' },
    { kapitel: 'spieler', text: 'Im Profil: Trikotnummer und Größe wählen, für die Trikot-Variante abstimmen.', thema: 'trikot' },
    { kapitel: 'grund', text: 'Kopfzeile: Saison-Emblem größer; wer 4 Ansichten hat, sieht sie in zwei Reihen (Obmann/Kassier oben, Mitglied/Trainer:in unten).' },
    { kapitel: 'grund', text: 'Update-Karten wie diese bleiben jetzt 3 Tage auf der Startseite. Mehrere liegen als Stapel übereinander – seitlich wischen zum Blättern.' }] },
  { version: '0.9.19', punkte: [
    { kapitel: 'grund', text: 'Im Termin stehen die Trainer:innen jetzt als runde Köpfe mit Spitzname – antippen öffnet das Profil. 🔑 statt „Verantwortlich (Schlüssel)“.', thema: 'person' },
    { kapitel: 'grund', text: 'Reiter-Stapel unten: nach links/rechts wischen dreht den Stapel wie einen Würfel zum nächsten Reiter. Langes Drücken markiert nicht mehr die Seite.', thema: 'stapel' }] },
  { version: '0.9.18', punkte: [
    { kapitel: 'obmann', text: 'Termin bearbeiten: im Termin oben rechts ✏️ – Ort, Uhrzeit, Haupttrainer:in. Auf Wunsch für alle künftigen Termine; Trainerdateien und Tab Trainings ziehen mit.', thema: 'o-bearbeiten' },
    { kapitel: 'obmann', text: 'Mitgliederliste: eine Spalte je Semester bzw. Saisonkarte, Fälligkeit erst in der aufgeklappten Karte.', thema: 'o-mitglieder' },
    { kapitel: 'spieler', text: 'Eltern: eigener Zugang fürs Kind per QR-Code im Profil.', thema: 'kindqr' },
    { kapitel: 'grund', text: 'Reiter-Stapel unten: kurz tippen öffnet den zuletzt genutzten Reiter, lange drücken fächert den Stapel auf.', thema: 'stapel' },
    { kapitel: 'trainer', text: 'Reiter „Eingaben“ heißt jetzt „Sondertrainings“; Belege haben den eigenen Reiter „Beleg“.', thema: 't-beleg' },
    { kapitel: 'grund', text: 'Im Termin auf eine Person tippen öffnet ihr Profil; ‹ Zurück führt dorthin, woher du kamst.', thema: 'person' },
    { kapitel: 'grund', text: 'Neu: diese Karte – nach jedem Update siehst du hier, was sich geändert hat.' }] }
];

// 0.9.20 (Basti 17.12.): jede Update-Karte bleibt 3 Tage ab dem ersten Anzeigen auf der Startseite. Mehrere Updates in
// dieser Zeit liegen als Stapel übereinander und lassen sich wie ein Karussell seitlich durchblättern (neueste zuerst).
// Am Gerät gemerkt: usce.neu.erst = { Version: ISO-Zeit des ersten Anzeigens }, usce.neu.weg = [ausgeblendete Versionen].
const NEU_TAGE = 3;
const NEU_KAPITEL = { fan: 'Fans', grund: 'Für alle', spieler: 'Mitglieder', trainer: 'Trainer:innen', obmann: 'Obmann', kassier: 'Kassier' };   // Zwischentitel auf langen Karten

function neuJson(k, leer) { try { const v = JSON.parse(lesen(k) || ''); return v && typeof v === 'object' ? v : leer; } catch (e) { return leer; } }

/** „2026-12-21“ → „✨ Updates der Woche vom 21. Dezember“. */
function neuWochenTitel(montag) {
  return `✨ Updates der Woche vom ${new Date(montag + 'T12:00:00').toLocaleDateString('de-AT', { day: 'numeric', month: 'long' })}`;
}

/** Welche Neuheiten-Karten gerade gelten (3 Tage ab dem ersten Start mit dieser Version, ohne ausgeblendete). */
function updateKarten(b) {
  if (!b || istGast(b) || b.gesperrt) return [];
  const gesehen = lesen('usce.neu.gesehen');
  if (!gesehen && !lesen('usce.tutorial.start')) { schreiben('usce.neu.gesehen', APP_VERSION); return []; }   // neu installiert: nichts zeigen
  const kap = istFan(b) ? ['fan'] : TUT_KAPITEL.filter((k) => k.fuer(b)).map((k) => k.id);   // 0.9.63: Fan-Ansicht nur mit Fan-Neuheiten
  const erst = neuJson('usce.neu.erst', {}), weg = neuJson('usce.neu.weg', []), jetzt = Date.now();
  const karten = [];
  NEU_IN.forEach((v) => {
    if (versionNeuer(v.version, APP_VERSION)) return;
    const punkte = v.punkte.filter((p) => kap.includes(p.kapitel) && (p.thema !== 'fanshop' || shopMoeglich(b)) && (!p.nurMehrere || ANSICHTEN.filter((r) => ansichtMoeglich(b, r)).length > 1));   // 0.9.52: Shop-Punkte nur für Freigeschaltete
    if (!punkte.length) return;
    if (!erst[v.version]) {
      if (gesehen && !versionNeuer(v.version, gesehen)) return;   // schon vor dieser Regel gesehen
      erst[v.version] = new Date(jetzt).toISOString();
    }
    if (jetzt - Date.parse(erst[v.version]) > NEU_TAGE * 864e5 || weg.includes(v.version)) return;
    karten.push({ version: v.version, titel: v.woche ? neuWochenTitel(v.woche) : v.titel, punkte, seit: erst[v.version] });
  });
  schreiben('usce.neu.erst', JSON.stringify(erst));
  schreiben('usce.neu.gesehen', APP_VERSION);
  return karten;
}

/** 0.9.46: Punkte auf der Taste „Updates“ = Anzahl der Karten darin. */
function updatePunkteZeigen(b) {
  const p = $('updatesPunkte'), n = updateKarten(b).length;
  if (!p) return;
  p.innerHTML = '<i class="an"></i>'.repeat(Math.min(n, 8));
  p.parentElement.setAttribute('aria-label', n ? `Updates, ${n} ${n === 1 ? 'Neuheit' : 'Neuheiten'}` : 'Updates, keine Neuheiten');
}

/** 0.9.46 (Basti 22.12.): Neuheiten liegen im eigenen Stapel „Updates“ statt auf der Startseite. */
function updateNewsZeigen(b) {
  const ziel = $('updatesInhalt');
  if (!ziel) return;
  const karten = updateKarten(b);
  updatePunkteZeigen(b);
  if (!karten.length) {
    ziel.innerHTML = `<section class="karte" id="keineNeuheiten"><h2>Updates</h2><p class="hinweis">Keine Neuheiten</p><p class="hinweis klein">Neue Funktionen stehen hier ${NEU_TAGE} Tage lang.${istFanKonto(b) ? '' : ' Wie alles geht, steht jederzeit in der <a href="#hilfe">Anleitung</a>.'}</p></section>`;
    return;
  }
  const karte = (k, i) => `<section class="karte karte-news karte-update" data-neu-version="${esc(k.version)}"${i === 0 ? ' id="karteUpdate"' : ''} aria-roledescription="Karte" aria-label="Neu in Version ${esc(k.version)}">
      <h2>${k.titel ? `${esc(k.titel)} · Version ${esc(k.version)}` : `✨ Neu in Version ${esc(k.version)}`}</h2>
      <p class="hinweis klein">seit ${new Date(k.seit).toLocaleDateString('de-AT', { day: 'numeric', month: 'numeric' })} · bleibt ${NEU_TAGE} Tage hier${karten.length > 1 ? ` · ${i + 1} von ${karten.length}` : ''}</p>
      <ul class="news-liste neu-liste">${k.punkte.map((p, j) => `${k.punkte.length > 6 && k.punkte.some((q) => q.kapitel !== k.punkte[0].kapitel) && (!j || k.punkte[j - 1].kapitel !== p.kapitel) ? `<li class="neu-kapitel">${esc(NEU_KAPITEL[p.kapitel])}</li>` : ''}<li><span>${esc(p.text)}</span>${p.thema && THEMEN.some((t) => t.id === p.thema && t.tour) ? ` <button type="button" class="knopf knopf-klein knopf-leise" data-neu-tour="${p.thema}">▶ Zeig's mir</button>` : ''}</li>`).join('')}</ul>
      <div class="knopf-reihe">${istFanKonto(b) ? '' : '<button type="button" class="knopf knopf-klein knopf-leise" data-neu-anleitung>📖 Anleitung</button>'}
      <button type="button" class="knopf knopf-klein" data-neu-zu="${esc(k.version)}"${i === 0 ? ' id="knopfNeuZu"' : ''}>Ausblenden</button></div></section>`;
  // 0.9.34 (Basti 18.12.): Update-Karten schmäler als die übrigen Karten, Punkte OBEN – damit klar ist, dass hier
  // die Karten selbst gewischt werden und nicht der Reiter
  ziel.innerHTML = karten.length === 1 ? `<div class="neu-stapel neu-einzeln">${karte(karten[0], 0)}</div>`
    : `<div class="neu-stapel" style="--n:${karten.length}">
      <div class="neu-punkte neu-punkte-oben" aria-hidden="true"><span class="neu-zaehler">Updates</span>${karten.map((k, i) => `<i class="${i ? '' : 'an'}"></i>`).join('')}</div>
      <div class="neu-bahn" tabindex="0" aria-label="Neuigkeiten – seitlich wischen, endlos">${karten.map(karte).join('')}</div></div>`;
  ziel.querySelectorAll('[data-neu-tour]').forEach((k) => k.addEventListener('click', () => { tourStarten(k.dataset.neuTour); }));
  ziel.querySelectorAll('[data-neu-anleitung]').forEach((k) => k.addEventListener('click', () => { location.hash = '#hilfe'; }));
  ziel.querySelectorAll('[data-neu-zu]').forEach((k) => k.addEventListener('click', () => {
    const w = neuJson('usce.neu.weg', []); w.push(k.dataset.neuZu); schreiben('usce.neu.weg', JSON.stringify(w.slice(-20)));
    updateNewsZeigen(b);
  }));
  const bahn = ziel.querySelector('.neu-bahn');
  if (bahn) neuKarussell(bahn, ziel.querySelectorAll('.neu-punkte i'));
}

/**
 * 0.9.21 (Basti 17.12.): Update-Karten endlos seitlich wischen (wie die Reiter-Stapel). Nur waagrechte Gesten bewegen die
 * Karte – senkrecht scrollt die Seite ganz normal (Richtung wird nach den ersten Pixeln festgelegt). Es ist immer nur
 * eine Karte sichtbar, die Höhe passt sich ihr an (keine leeren Flächen).
 */
function neuKarussell(bahn, punkte) {
  const karten = Array.from(bahn.querySelectorAll('.karte-update'));
  const n = karten.length;
  let akt = 0, zug = null, laeuft = false;
  const ruhig = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const zeigen = () => {
    karten.forEach((k, i) => { k.hidden = i !== akt; k.classList.remove('neu-nachbar'); k.style.transform = ''; k.style.transition = ''; k.style.transformOrigin = ''; k.style.filter = ''; });
    punkte.forEach((p, i) => p.classList.toggle('an', i === akt));
  };
  const nachbar = (r) => karten[(akt + r + n) % n];
  // 3D-Würfel (wie die Reiter-Stapel): jede Karte dreht um die Kante, die sie mit der Nachbarkarte teilt.
  const lage = (k, x) => {
    const w = bahn.clientWidth || 1, q = Math.max(-1, Math.min(1, x / w));
    k.style.transformOrigin = x < 0 ? 'right center' : 'left center';
    k.style.transform = ruhig ? `translateX(${x}px)` : `translateX(${x}px) rotateY(${q * 90}deg)`;
    k.style.filter = q ? `brightness(${1 - Math.abs(q) * 0.35})` : '';
  };
  const setze = (dx) => {
    const w = bahn.clientWidth || 1, r = dx < 0 ? 1 : -1, nb = nachbar(r);
    karten.forEach((k) => { if (k !== karten[akt] && k !== nb) { k.hidden = true; k.classList.remove('neu-nachbar'); } });
    nb.hidden = false; nb.classList.add('neu-nachbar');
    lage(karten[akt], dx);
    lage(nb, dx + (r > 0 ? w : -w));
  };
  const weiter = (r, dx) => {
    if (laeuft || n < 2) return;
    laeuft = true;
    const w = bahn.clientWidth || 1, nb = nachbar(r);
    if (ruhig) { akt = (akt + r + n) % n; zeigen(); laeuft = false; return; }
    setze(dx === undefined ? (r > 0 ? -1 : 1) : dx);
    bahn.getBoundingClientRect();
    [karten[akt], nb].forEach((k) => { k.style.transition = 'transform .42s cubic-bezier(.3, .7, .3, 1), filter .42s ease'; });
    lage(karten[akt], r > 0 ? -w : w);
    lage(nb, 0);
    setTimeout(() => { akt = (akt + r + n) % n; zeigen(); laeuft = false; }, 440);
  };
  bahn.addEventListener('pointerdown', (e) => {
    if (laeuft || (e.pointerType === 'mouse' && e.button !== 0) || e.target.closest('button, a, input')) { zug = null; return; }
    zug = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, waag: null, dx: 0 };
  });
  bahn.addEventListener('pointermove', (e) => {
    if (!zug || e.pointerId !== zug.id) return;
    const dx = e.clientX - zug.x, dy = e.clientY - zug.y;
    if (zug.waag === null) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      zug.waag = Math.abs(dx) > Math.abs(dy) * 1.2;
      if (!zug.waag) { zug = null; return; }   // senkrecht: Seite scrollt, Karte bleibt
      try { bahn.setPointerCapture(e.pointerId); } catch (x) { /* egal */ }
    }
    zug.dx = dx; setze(dx);
  });
  const los = (e) => {
    if (!zug || e.pointerId !== zug.id) return;
    const { dx, t, waag } = zug; zug = null;
    if (!waag) return;
    const tempo = Math.abs(dx) / Math.max(1, e.timeStamp - t);
    if (e.type !== 'pointercancel' && (Math.abs(dx) > bahn.clientWidth * 0.25 || (tempo > 0.35 && Math.abs(dx) > 24))) weiter(dx < 0 ? 1 : -1, dx);
    else {
      const nb = bahn.querySelector('.neu-nachbar');
      [karten[akt], nb].filter(Boolean).forEach((k) => { k.style.transition = 'transform .25s ease, filter .25s ease'; });
      lage(karten[akt], 0);
      if (nb) lage(nb, dx < 0 ? bahn.clientWidth : -bahn.clientWidth);
      setTimeout(zeigen, 260);
    }
  };
  bahn.addEventListener('pointerup', los);
  bahn.addEventListener('dragstart', (e) => e.preventDefault());
  bahn.addEventListener('pointercancel', los);
  bahn.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault(); weiter(e.key === 'ArrowRight' ? 1 : -1);
  });
  punkte.forEach((p, i) => p.addEventListener('click', () => { if (i !== akt) weiter(i > akt ? i - akt : i - akt); }));
  bahn.neuWeiter = weiter;   // für Tests
  // 0.9.24 (Basti 18.12.): alle Karten so hoch wie die höchste – kein Versatz beim Drehen
  const angleichen = () => {
    if (!bahn.isConnected) { window.removeEventListener('resize', angleichen); return; }
    karten.forEach((k) => { k.style.minHeight = ''; });
    const versteckt = karten.filter((k) => k.hidden);
    versteckt.forEach((k) => { k.hidden = false; k.classList.add('neu-nachbar'); k.style.visibility = 'hidden'; });
    const h = Math.max(...karten.map((k) => k.getBoundingClientRect().height));
    versteckt.forEach((k) => { k.hidden = true; k.classList.remove('neu-nachbar'); k.style.visibility = ''; });
    karten.forEach((k) => { k.style.minHeight = Math.ceil(h) + 'px'; });
  };
  if (n > 1) { angleichen(); window.addEventListener('resize', angleichen); }
  zeigen();
}

/** true, wenn Version a neuer ist als b ('0.9.18' > '0.9.9'). */
function versionNeuer(a, b) {
  const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); }
  return false;
}

if (typeof benutzer !== 'undefined' && benutzer && /^#hilfe/.test(location.hash)) seiteZeichnen();

// Menü-Eintrag „📖 Anleitung“
(function tutMenue() {
  const k = $('knopfAnleitung');
  if (k) k.addEventListener('click', () => { if (typeof menueOeffnen === 'function') menueOeffnen(false); location.hash = '#hilfe'; });
})();

// 0.9.20: app.js zeichnet beim Kaltstart, bevor diese Datei geladen ist – Update-Karten und Punkte dann hier nachholen.
(function updateNachholen() {
  try { if (typeof benutzer !== 'undefined' && benutzer) { if ($('updatesInhalt')) updateNewsZeigen(benutzer); else updatePunkteZeigen(benutzer); } } catch (e) { /* egal */ }
})();
