// USCE Vereinsapp – 0.9.32: Sprache wählen (Basti 18.12.): Deutsch (DE) und Englisch (EN).
// Beim ersten Start fragt die App als Erstes nach der Sprache; umstellen geht jederzeit im Menü.
// Umsetzung: Die App bleibt intern deutsch. Im Modus EN übersetzt eine Wortliste die angezeigten Texte (Textknoten,
// placeholder, title, aria-label) – auch alles, was später nachgeladen wird (MutationObserver).
// Stand 0.9.32: Navigation, Menü, Anmeldung, Start, Termine, Spieltage, Profil und die häufigsten Knöpfe/Meldungen.
// Was noch nicht in der Liste steht, bleibt deutsch – neue Texte hier ergänzen (DE → EN).
(function () {
  const SPEICHER = 'usce.sprache';
  const EN = {
    // Navigation, Reiter, Stapel, Ansichten
    'Start': 'Home', 'Termine': 'Schedule', 'Spieltage': 'Match days', 'Sondertrainings': 'Extra sessions', 'Sonder\u00adtrainings': 'Extra sessions',
    'Beleg': 'Receipt', 'Kader': 'Squad', 'Obmann': 'Chair', 'Hallen': 'Gyms', 'Ferienplan': 'Holiday plan', 'Ferien\u00adplan': 'Holiday plan', 'Mitglieder': 'Members', 'Gehalt': 'Salary',
    'Anwesenheit': 'Attendance', 'Buffet': 'Snack bar', 'Profil': 'Profile', 'Events': 'Events', 'Live': 'Live', 'Kassa': 'Cash desk',
    'Fanshop': 'Fan shop', 'Kollektionen': 'Collections', 'Trikot': 'Jersey', 'PRAE': 'PRAE',
    'Verein': 'Club', 'Kalender': 'Calendar', 'Abrechnung': 'Billing', 'Team': 'Team', 'Finanzen': 'Finance',
    'Mitglied': 'Member', 'Trainer:in': 'Coach', 'Kassier': 'Treasurer', 'Obmann / Vorstand': 'Chair / Board',
    // 0.9.123: zwei Bereiche der Ansicht Obmann
    'Nachwuchs und Damen': 'Youth and women', 'Mixed und Hobby': 'Mixed and hobby', 'Bereich wählen': 'Choose area', 'Schließen': 'Close',
    // 0.9.46: Updates, Fanshop-Editionen, Kassa-Stapel, PRAE/Belege, Trikot, Kalender-Zoom
    'Neu in der App': 'New in the app', 'noch ohne Kader': 'no squad yet',   // 0.9.139
    'Keine Neuheiten': 'Nothing new', 'Kontakt per E-Mail': 'Contact by e-mail',
    'Standard': 'Standard', 'Frühling': 'Spring', 'Ostern': 'Easter', 'Sommer': 'Summer', 'Herbst': 'Autumn', 'Winter': 'Winter', 'Weihnachten': 'Christmas',
    'Sonder-Editionen': 'Special editions', 'Maskottchen': 'Mascots', 'Maskott\u00adchen': 'Mascots', 'Kollek\u00adtionen': 'Collections', 'Zur Kollektion': 'To the collection',
    'Der Fanshop ist in Arbeit': 'The fan shop is a work in progress', '🚧 Der Fanshop ist in Arbeit': '🚧 The fan shop is a work in progress', 'Alles klar': 'Got it',
    'Zahlungen': 'Payments', 'Belege & Export': 'Receipts & export', 'Sondertrainings & Beleg': 'Extra sessions & receipt', 'Zusatz & Beleg': 'Extra & receipt',
    'Anträge': 'Requests', 'Budget': 'Budget', 'Belege': 'Receipts', 'Bankdaten': 'Bank details', 'Export': 'Export', 'Camp': 'Camp',
    'Bisher geleistet': 'Done so far', 'Stunden': 'Hours', 'Ertrag': 'Earnings', 'Beleg hochladen': 'Upload receipt', 'Aktuell eingereichte Belege': 'Current receipts', 'Archiv': 'Archive',
    // 0.9.48: Finanzen je Gruppe
    'Wochenplan öffnen': 'Open weekly plan', 'Wochenplan übernehmen': 'Apply weekly plan', 'Plan überarbeitet': 'Plan reviewed', 'Plan ist überarbeitet': 'Plan is reviewed', 'Dazugeben': 'Add', 'Neue Trainerin, neuer Trainer': 'New coach', 'Trainer neue Saison': 'Coaches next season', 'Zwischenlager': 'Parking area', 'Blöcke hierher ziehen': 'Drag blocks here',   // 0.9.131
    'Block hinzufügen': 'Add block', 'Halle belegt durch anderen Verein': 'Gym used by another club', 'Weiteres Training': 'Another training', 'Trainingszeit': 'Training time', 'Wochentag': 'Weekday', 'VS Eugendorf hervorheben': 'Highlight VS Eugendorf', 'MS Eugendorf hervorheben': 'Highlight MS Eugendorf', 'VS Kraiwiesen hervorheben': 'Highlight VS Kraiwiesen',
    'Übersicht': 'Overview', 'PRAE & Gehalt': 'PRAE & pay', 'Beiträge & Camp': 'Fees & camp', 'Hallen & Ferien': 'Gyms & holidays', 'Beiträge': 'Fees', 'Streams': 'Streams',
    'Sportbetrieb': 'Sports', 'Veranstaltungen': 'Events', 'Verwaltung': 'Administration', 'Weitere Gruppen': 'Other groups', 'Trainergehalt': 'Coach pay', 'Trainergehalt: Sätze und Kader-Bonus': 'Coach pay: rates and squad bonus',
    'Mitgliedsbeitrag': 'Membership fee', 'Sponsoren': 'Sponsors', 'Buffet-Heimspiele': 'Snack bar, home games',
    'Ausflüge/Events': 'Trips/events', 'Förderungen': 'Grants', 'Hallenmiete': 'Gym rent', 'Verband & Spielbetrieb': 'Federation & matches',
    'Material & Dressen': 'Gear & jerseys', 'Turniere & Fahrten': 'Tournaments & travel', 'Aus- & Fortbildung': 'Training courses',
    'Versicherung & Verwaltung': 'Insurance & admin', 'Spenden & Merch': 'Donations & merch', 'Rücklagen': 'Reserves', 'Trainingscamp 2027': 'Training camp 2027',
    // 0.9.67: Zusagen oder Absagen
    'Mein Kader muss aktiv …': 'My squad has to actively …', 'Umschalten': 'Switch', 'Ohne eigene Antwort': 'Without an answer', 'gilt automatisch als zugesagt': 'counts as accepted', 'bleibt uneingetragen': 'stays unanswered',
    'Weniger als 12 Stunden bis zum Training: Absagen geht nur mehr mit Begründung.': 'Less than 12 hours until the session: you can only decline with a reason.',
    // 0.9.49: Fans, Instagram
    'Neuer Beitrag auf Instagram': 'New post on Instagram', 'Im Reiter Instagram ansehen': 'View it in the Instagram tab',
    'Neue Story': 'New story', 'Neue Story ansehen': 'View new story', 'Story ansehen': 'View story', 'Auf Instagram ansehen': 'View on Instagram', '▶ Video auf Instagram ansehen': '▶ Watch video on Instagram', 'Vorherige Story': 'Previous story', 'Nächste Story': 'Next story',   // 0.9.82
    'Instagram': 'Instagram', 'Fans': 'Fans', 'Fan einladen': 'Invite a fan', 'Meine Fans': 'My fans', 'Alle Fans': 'All fans', 'Nächste Spiele': 'Next matches', 'Meine Teams': 'My teams', 'Alle Teams': 'All teams', 'Alle Spieltage': 'All match days',
    'Mein Foto': 'My photo',
    'Sperren': 'Block', 'Freigeben': 'Unblock', 'Zurückziehen': 'Withdraw', 'Auf Instagram folgen': 'Follow on Instagram', 'Mein Fan-Zugang': 'My fan access', 'Zugang löschen': 'Delete access', 'Welche Teams interessieren dich?': 'Which teams are you interested in?', 'Dein Name': 'Your name',
    'Einnahmen': 'Income', 'Ausgaben': 'Expenses', 'Saldo': 'Balance', 'Neuer Eintrag': 'New entry', 'Eintragen': 'Save entry', 'Schließen': 'Close', 'Wirklich löschen?': 'Really delete?', 'Haupttrainer': 'Head coach', '2. Trainer': '2nd coach', 'Assistenz': 'Assistant', 'Ersatz': 'Substitute', 'Ersatz entfernen': 'Remove substitute', 'Bild hierher ziehen': 'Drag picture here', 'Eintrag bearbeiten': 'Edit entry', 'Monate: Plan und IST': 'Months: planned and actual',
    'Weitere Angaben (wie im Sheet)': 'More details (as in the sheet)', 'Antrag an den Kassier senden': 'Send request to the treasurer', 'Noch keine Einträge in dieser Saison.': 'No entries this season yet.', 'Zur PRAE-Freigabe': 'Go to PRAE approval',
    // 0.9.47: PRAE-Vorschau, Umtragen, Social Media, Reaktivierung, Buffet am Spieltag
    'Vorschau': 'Preview', 'Vorschau schließen': 'Close preview', 'Übermitteln': 'Submit', 'Erneut übermitteln': 'Submit again', 'Bisher gehalten': 'Held so far', 'Monat gesamt': 'Whole month',
    'Eintragen: Bild gedrückt halten und zu „Zusagen“ oder „Absagen“ ziehen, zurück genauso.': 'To enter an answer: hold the picture and drag it to “Zusagen” (accepted) or “Absagen” (declined), or back again.', 'Entfernen': 'Remove',   // 0.9.104
    'Umtragen': 'Move', 'Umtragen: Bild gedrückt halten und auf „Absagen“ bzw. „Zusagen“ ziehen.': 'To move someone: hold the picture and drag it to “Absagen” (declined) or “Zusagen” (accepted).',
    'Social Media': 'Social media', 'Hinzufügen': 'Add', 'Link zum Profil': 'Link to the profile', 'Buffetdienst einteilen': 'Assign snack bar duty',
    'Schon bestätigt? Neu laden': 'Already confirmed? Reload', 'Reaktivierung bestätigen': 'Confirm reactivation', 'Bestätigen': 'Confirm', 'Ablehnen': 'Decline', 'Noch nicht bestätigt.': 'Not confirmed yet.',
    'Trikot-Varianten': 'Jersey designs', 'Nummernvergabe': 'Number assignment',
    // 0.9.78: Teamevents
    'Teamevent': 'Team event', 'Termin': 'Session', 'Nicht freigegeben': 'Not approved yet', 'Noch nicht freigegeben': 'Not approved yet', 'Beim Obmann anfragen': 'Ask the chairman', 'Bestätigen': 'Confirm', 'Ablehnen': 'Decline', 'Doch nicht': 'Never mind', 'Zurückziehen': 'Withdraw', 'Termine bestätigen': 'Confirm sessions', 'Deine Terminanfragen': 'Your session requests', 'Wartet auf die Bestätigung vom Obmann.': 'Waiting for the chairman to confirm.', 'Ablehnen und benachrichtigen': 'Decline and notify', 'Grund (optional)': 'Reason (optional)', 'Serie löschen': 'Delete series', 'Weitere Trainer:innen': 'Other coaches', 'Wiederholen': 'Repeat', 'Wiederholen bis': 'Repeat until', 'Nein, nur dieser Tag': 'No, only this day', 'Wöchentlich': 'Weekly', 'Mehrere Wochentage': 'Several weekdays', 'Verstanden': 'Got it', 'Trainer:innen mit Schlüssel': 'Coaches with key', 'Teilen': 'Share', 'Ende (optional)': 'End (optional)', 'Ort (optional)': 'Location (optional)', 'Für welche Kader?': 'For which squads?', 'Mehrere möglich': 'Several possible', 'Anlegen': 'Create',
    // 0.9.91: Einführung
    'Kinder': 'Children', 'Fertig': 'Done', 'Kurz durch die App': 'A quick tour', 'Schön, dass du uns unterstützt!': 'Great that you support us!', 'Einführung nochmal starten': 'Restart the introduction',
    // Menü
    'Einstellungen': 'Settings', 'Darstellung': 'Appearance', 'Dunkel': 'Dark', 'Hell': 'Light', 'Wie Gerät': 'Like device',
    'Startseite': 'Start page', 'Ansicht beim Öffnen': 'View on opening', 'Zuletzt verwendet': 'Last used',
    'Kalender-Abo': 'Calendar subscription', '(free)': '(free)', 'Benachrichtigungen': 'Notifications', 'Daten neu laden': 'Reload data',
    '📖 Anleitung': '📖 Guide', 'Auf den Startbildschirm legen': 'Add to home screen', 'App installieren': 'Install app',
    'iPhone / iPad (Safari)': 'iPhone / iPad (Safari)', 'Android (Chrome)': 'Android (Chrome)', 'App-Info': 'App info',
    'Nach Update suchen': 'Check for updates', 'Kontakt:': 'Contact:', 'Datenschutz & Impressum': 'Privacy & imprint',
    'in Vorbereitung': 'in preparation', 'Abmelden': 'Log out', 'Auf allen Geräten abmelden': 'Log out on all devices', '🎨 Layout': '🎨 Layout', '🌐 Sprache / Language': '🌐 Language / Sprache',
    'Begrenzung (Strich)': 'Border (line)', 'Linien an Karten und Leisten': 'lines on cards and bars', 'Taste aktiv': 'Button active',
    'gewählte Reiter, Hauptknöpfe': 'selected tabs, main buttons', 'Taste inaktiv': 'Button inactive', 'übrige Reiter und Knöpfe': 'other tabs and buttons',
    'Stapelkarten': 'Stacked cards', 'die Karten beim Ziehen der Tasten und Reiter': 'the cards shown when dragging buttons and tabs',
    'Kartenhintergrund': 'Card background', 'Flächen der Karten': 'card surfaces', 'Hintergrund': 'Background',
    'ganze Seite hinter den Karten': 'whole page behind the cards', 'Alles zurücksetzen': 'Reset all',
    'Vereinslayout': 'Club layout', 'Heute': 'Today', 'Updates': 'Updates', 'Einrichtung für Trainer:innen': 'Coach setup', 'Deine Trainings': 'Your trainings',
    'Absage nur mit Begründung?': 'Reason required when declining?', 'Ja – wer absagt, muss einen Grund angeben': 'Yes – anyone declining must give a reason',
    'Nein – Absage ohne Begründung ist ok': 'No – declining without a reason is fine', 'Zum Profil': 'To profile', 'Einschalten': 'Turn on', 'Abo einrichten': 'Set up subscription',
    'Benachrichtigungen': 'Notifications', 'Kalender-Abo': 'Calendar subscription', 'In den Warenkorb': 'Add to cart', 'Auf die Wunschliste': 'Add to wish list', 'Der Obmann bestätigt dich noch. Danach kannst du einkaufen, das ist nur einmal nötig.': 'The club chair still has to confirm you. After that you can shop; this is only needed once.', 'Der Obmann hat dich nicht freigegeben. Bitte melde dich direkt bei ihm.': 'The club chair has not approved you. Please contact them directly.', 'Von der Wunschliste nehmen': 'Remove from wish list', 'Wunschliste': 'Wish list', 'Meine Wunschliste': 'My wish list', 'Wunschliste von': 'Wish list of', 'Noch leer. Tipp auf einen Artikel und dann auf „Auf die Wunschliste“.': 'Still empty. Tap an item, then “Add to wish list”.',
    'Mama oder Papa sehen deine Wünsche in ihrem Fanshop und können sie für dich kaufen. Selbst kaufen kannst du ab 16 mit eigener E-Mail-Adresse.': 'Mum or Dad can see your wishes in their fan shop and buy them for you. You can buy yourself from age 16 with your own email address.', 'Mama oder Papa sehen deine Wünsche in ihrem Fanshop.': 'Mum or Dad can see your wishes in their fan shop.', 'Zu den Kollektionen': 'To the collections', 'Eigenes (nicht gespeichert)': 'Custom (not saved)', 'Speichern': 'Save', 'Zurück zum Vereinslayout': 'Back to club layout', 'Name für dein Layout': 'Name for your layout',
    'Farben ändern und unter einem Namen speichern.': 'Change colours and save them under a name.',
    'Vereinslayout – hell oder dunkel stellst du wie gewohnt unter „Darstellung“ ein. Farbe unten ändern = eigenes Layout.': 'Club layout – choose light or dark under “Appearance” as usual. Change a colour below = custom layout.',
    'Die Kopfzeile bleibt gleich. Die Schrift passt sich automatisch an, damit sie gut lesbar bleibt.': 'The header stays the same. Text colour adapts automatically so it stays readable.',
    'Einschalten': 'Turn on', 'Ausschalten': 'Turn off', 'Testnachricht senden': 'Send test message',
    // Anmeldung
    'Anmelden': 'Log in', 'E-Mail-Adresse': 'Email address', 'Code anfordern': 'Request code', 'Code aus der Mail': 'Code from the email',
    'Andere Adresse / neuer Code': 'Other address / new code', 'Code wird angefordert …': 'Requesting code …', 'Wird geprüft …': 'Checking …',
    'Bitte eine gültige E-Mail-Adresse eingeben.': 'Please enter a valid email address.', 'Der Code hat 6 Ziffern.': 'The code has 6 digits.',
    'Code aus der E-Mail': 'Code from the email', 'Neuen Code schicken': 'Send a new code', 'Andere E-Mail-Adresse': 'Different email address', 'Diese E-Mail-Adresse ist bereits vergeben': 'This email address is already taken',
    'Gehört sie deinem Elternteil oder deinem Kind? Dann bekommt diese Person eine E-Mail und muss dich bestätigen.': 'Does it belong to your parent or your child? They will get an email and have to confirm you.',
    'Ja, ich bin das Kind': 'Yes, I am the child', 'Ja, ich bin Mama oder Papa': 'Yes, I am the parent', 'Das ist meine eigene Adresse': 'It is my own address',
    'Warten auf Bestätigung': 'Waiting for confirmation', 'Schon bestätigt? Nachsehen': 'Already confirmed? Check now', 'Noch nicht bestätigt.': 'Not confirmed yet.',
    'Zugang bestätigen': 'Confirm access', 'Ja, bestätigen': 'Yes, confirm', 'Nein, ablehnen': 'No, decline',
    'Du bekommst einen 6-stelligen Code per Mail. Danach bleibt dieses Gerät 180 Tage angemeldet.': 'You will get a 6-digit code by email. This device then stays logged in for 180 days.',
    'Anmeldung wird übernommen …': 'Taking over your login …',
    // Allgemein
    'Wird geladen …': 'Loading …', 'Wird gespeichert …': 'Saving …', 'Wird gesendet …': 'Sending …', 'Wird gelesen …': 'Reading …',
    'Speichern': 'Save', 'Gespeichert.': 'Saved.', 'Abbrechen': 'Cancel', 'Löschen': 'Delete', 'Entfernen': 'Remove', 'Schließen': 'Close',
    'Bearbeiten': 'Edit', 'Ändern': 'Change', 'Senden': 'Send', 'Weiter': 'Next', 'OK': 'OK', 'Ja': 'Yes', 'Nein': 'No',
    '‹ Zurück': '‹ Back', 'Zurück': 'Back', 'Öffnen': 'Open', 'Herunterladen': 'Download', 'Hochladen': 'Upload', 'Kopieren': 'Copy',
    'Das hat nicht geklappt.': 'That did not work.', 'Nicht geladen.': 'Not loaded.', 'Daten konnten nicht geladen werden.': 'Data could not be loaded.',
    'Keine Verbindung. Bitte Internet prüfen und nochmals versuchen.': 'No connection. Please check the internet and try again.',
    'Die Verbindung zum Server wurde unterbrochen. Bitte nochmals versuchen.': 'The connection to the server was interrupted. Please try again.', 'Nochmal versuchen': 'Try again',
    'Offline · zeige zuletzt geladene Daten': 'Offline · showing last loaded data', '– bitte wählen –': '– please choose –', '(optional)': '(optional)',
    'Datum': 'Date', 'Ort': 'Place', 'Beginn': 'Start', 'Ende': 'End', 'Von': 'From', 'Bis': 'To', 'bis': 'until', 'Grund': 'Reason',
    'Beschreibung': 'Description', 'Gruppe': 'Group', 'Name': 'Name', 'Vorname': 'First name', 'Nachname': 'Last name', 'E-Mail': 'Email',
    'Im Verein seit': 'Member since', 'weiß ich nicht': 'not sure', 'Damen': 'Women', 'Herren': 'Men', 'Mixed': 'Mixed', 'Nachwuchs': 'Youth', 'Erwachsene': 'Adults', 'Gesamt': 'Total',
    'Telefon': 'Phone', 'Geburtsdatum': 'Date of birth', 'Adresse': 'Address', 'Status': 'Status', 'Aktiv': 'Active', 'Inaktiv': 'Inactive',
    'Summe': 'Total', 'Titel': 'Title', 'Text': 'Text', 'Version': 'Version', 'ganztägig': 'all day', 'ganzer Tag': 'all day',
    'USC Eugendorf · Sektion Volleyball': 'USC Eugendorf · Volleyball section', 'Volleyball · Vereinsapp': 'Volleyball · Club app',
    // Start / News
    'News': 'News', 'Gerade keine News.': 'No news right now.', 'Nächste Trainings': 'Next sessions', 'Nächste Termine': 'Next dates',
    'Keine Termine in den nächsten Wochen.': 'No dates in the coming weeks.', 'Alle Termine': 'All dates', '+ News / Veranstaltung': '+ News / event',
    'Ausblenden': 'Hide', 'Willkommen!': 'Welcome!', 'Los geht\'s': 'Let\'s go',
    // Termine
    'Liste': 'List', 'Tag': 'Day', 'Woche': 'Week', 'Monat': 'Month', 'Meine Termine': 'My dates', 'Meine Trainings': 'My sessions', 'Alle Trainings': 'All sessions',
    '‹ Woche': '‹ Week', '‹ Monat': '‹ Month', 'Keine Trainings in diesem Zeitraum.': 'No sessions in this period.', 'Keine Termine an diesem Tag.': 'No dates on this day.',
    'Heute steht nichts am Plan.': 'Nothing planned today.', 'Heute steht in dieser Halle nichts am Plan.': 'Nothing planned in this gym today.', 'In dieser Halle steht nichts am Plan.': 'Nothing planned in this gym.', 'KW': 'Wk', 'Weitere Termine werden geladen …': 'Loading more dates …', 'Die übrigen Termine konnten nicht geladen werden. Bitte Internet prüfen.': 'The remaining dates could not be loaded. Please check your connection.',
    'Jänner': 'January', 'Februar': 'February', 'März': 'March', 'April': 'April', 'Mai': 'May', 'Juni': 'June', 'Juli': 'July', 'August': 'August', 'September': 'September', 'Oktober': 'October', 'November': 'November', 'Dezember': 'December',
    'Vergangenes ausblenden': 'Hide past dates', 'Letzte 14 Tage: Assistenz oder Turnier nachtragen': 'Last 14 days: add assistants or confirm a tournament',
    'Wo ich spiele': 'Where I play', 'Was ich sehe': 'What I see', 'Wähle in deinem Profil, wo du spielst.': 'Choose in your profile where you play.', 'Mein Trainingskader': 'My training squad', 'Mein Turnierkader': 'My competition squad', 'nur Ferientraining': 'holiday sessions only',
    'Zusagen': 'Accept', 'Absagen': 'Decline', 'Dabei': 'I’m in', 'Nicht dabei': 'Can’t make it', '✓ Du bist dabei': '✓ You’re in', '✓ Automatisch dabei': '✓ In automatically', '✗ Nicht dabei': '✗ Not coming', 'Antwort zurücknehmen': 'Undo answer',
    'Warum kommst du nicht?': 'Why can’t you come?', '🤒 Krank': '🤒 Sick', '🩹 Verletzt': '🩹 Injured', '📚 Schule': '📚 School', '🏖️ Urlaub': '🏖️ Holiday', '✏️ Sonstiges': '✏️ Other', 'Ohne Angabe': 'No reason', 'Dein nächstes Training': 'Your next practice', 'Dein nächster Termin': 'Your next event', 'Voll': 'Full', 'Absage senden': 'Send decline',
    '✓ zugesagt': '✓ accepted', '✗ abgesagt': '✗ declined', 'zugesagt': 'accepted', 'abgesagt': 'cancelled', 'entfällt': 'cancelled', 'geplant': 'planned',
    'Meine Antwort': 'My answer', 'Entfällt': 'Cancelled', 'Hinweis': 'Note', 'Trainer:innen': 'Coaches', 'Haupttrainer:in': 'Head coach',
'Zugesagt:': 'Accepted:', 'Abgesagt:': 'Declined:', 'Training absagen': 'Cancel session',
    'Absage zurücknehmen': 'Withdraw cancellation', '✓ Hat doch stattgefunden': '✓ It did take place', 'Vertretung eintragen': 'Add substitute',
    'Vertretung entfernen': 'Remove substitute', 'Wer hat assistiert?': 'Who assisted?', 'Termin bearbeiten': 'Edit date', '✏️ Termin bearbeiten': '✏️ Edit date',
    'Nur diesen Termin': 'Only this date', 'Gilt für': 'Applies to', 'Fahrgemeinschaft und Chat werden geladen …': 'Car pool and chat are loading …',
    'Dieser Termin ist nicht (mehr) in der Liste.': 'This date is not (or no longer) in the list.', 'Dienste ansehen und eintragen': 'View and sign up for shifts',
    'Fahrgemeinschaft': 'Car pool', 'Chat': 'Chat', 'Noch keine Fahrgemeinschaft.': 'No car pool yet.', 'Noch keine Nachrichten.': 'No messages yet.', 'Nachricht kopiert.': 'Message copied.', 'Kopieren nicht möglich.': 'Copying is not possible.',
    'Bitte zu- oder absagen, bei einer Absage mit Grund.': 'Please accept or decline; give a reason when declining.', 'An-/Abmeldepflicht': 'Sign-up required',
    // Spieltage, Events, Live
    'Alle Spieltage aller Kader – aus dem Jahreskalender und aus der App. 🏠 = Heimspiel (VS/MS Eugendorf).': 'All match days of all squads – from the annual calendar and the app. 🏠 = home match (VS/MS Eugendorf).',
    'Noch keine Spieltage.': 'No match days yet.', '+ Spieltag eintragen': '+ Add match day', 'Jahreskalender': 'Annual calendar', 'Ort fehlt': 'Place missing',
    'Heimspiele und Vereinsfeste der nächsten Monate.': 'Home matches and club events in the coming months.', 'Gerade keine Events geplant.': 'No events planned right now.',
    'Demnächst': 'Coming up', 'Gerade ist kein Livestream angekündigt.': 'No livestream announced right now.', 'Bibliothek': 'Library',
    'Noch keine vergangenen Übertragungen.': 'No past broadcasts yet.',
    // Profil
    'Profilbild & Spitzname': 'Profile picture & nickname', 'Foto hochladen': 'Upload photo', 'Foto ändern': 'Change photo', 'Spitzname': 'Nickname',
    '(statt Vorname in den Listen)': '(instead of first name in lists)', 'Wird vorbereitet …': 'Preparing …', 'Foto wird vorbereitet …': 'Preparing photo …',
    'Wird hochgeladen …': 'Uploading …', 'Fertig ✓': 'Done ✓', 'Nicht gespeichert': 'Not saved',
    'Das Bild darf in der App für angemeldete Vereinsmitglieder sichtbar sein (bei Kindern: Zustimmung eines Elternteils).': 'The picture may be visible in the app to logged-in club members (for children: consent of a parent).',
    'Bitte zuerst die Zustimmung anhaken.': 'Please tick the consent first.', 'Mitgliedsbeitrag': 'Membership fee', 'Ganze Saison': 'Whole season',
    '1. Semester (Sep–Feb)': '1st term (Sep–Feb)', '2. Semester (Mär–Aug)': '2nd term (Mar–Aug)', 'Alles bezahlt – danke!': 'All paid – thank you!',
    'Ich habe bezahlt': 'I have paid', 'Zahlen': 'Pay', 'Trikot zahlen': 'Pay for jersey', 'Neu im Verein: du brauchst ein neues Trikot.': 'New to the club: you need a new jersey.',
    'Du hast schon ein Trikot? Gib deine Nummer ein und lass es dir bestätigen!': 'Already have a jersey? Enter your number and get it confirmed!',
    'Welches Trikot?': 'Which jersey?', 'Sichtbarkeit': 'Visibility', 'Übernehmen': 'Apply', 'Foto anpassen': 'Adjust photo', 'Mit dem Finger verschieben, mit zwei Fingern oder dem Regler zoomen.': 'Drag with one finger, zoom with two fingers or the slider.', '✓ zugestimmt': '✓ agreed', 'Zustimmung fehlt': 'Consent missing', 'Ohne Zustimmung wird dein Bild entfernt.': 'Without consent your picture will be removed.', 'Bild entfernen': 'Remove picture', 'Zu Kontakten hinzufügen': 'Add to contacts', 'Anrufen': 'Call',
    'Der Obmann hat dein Trikot nicht bestätigt. Prüf die Nummer oder melde dich bei ihm.': 'The chair did not confirm your jersey. Check the number or get in touch.',
    'Im Kontakt ganz unten auf': 'At the very bottom of the contact, tap', '„Neuen Kontakt erstellen“': '“Create New Contact”', 'tippen, dann speichern.': 'and then save.', 'Nichts aufgegangen? In Safari öffnen': 'Nothing opened? Open in Safari',
    'Kontakt gespeichert. Öffne die Datei, um ihn anzulegen.': 'Contact saved. Open the file to create it.',
    'Meine Daten ändern': 'Change my details', 'Wer sieht mich?': 'Who can see me?', 'Nur Trainer:innen und Obmann': 'Only coaches and chair',
    'Auch andere Mitglieder meiner Gruppe (nur Name und Gruppe)': 'Also other members of my group (name and group only)',
    'Pause vom Verein?': 'Taking a break?', 'Inaktiv setzen': 'Set inactive', 'Ja, inaktiv setzen': 'Yes, set inactive', 'Wer ist noch in meiner Gruppe?': 'Who else is in my group?',
    'Familie': 'Family', 'Anmeldung': 'Registration', 'Anmeldung ausfüllen': 'Fill in registration', 'Probetraining': 'Trial session',
    'Reaktivieren': 'Reactivate', 'Trikotnummer': 'Jersey number', 'Größe': 'Size', '– noch keine –': '– none yet –',
    // Wischen
    'Reiter': 'Tabs'
  };
  // Muster für zusammengesetzte Texte
  const MUSTER = [
    // 0.9.56: Wegweiser der Anleitungen
    [/^👆 Wechsle in die Ansicht „(.+)“\.$/, (m, x) => `👆 Switch to the “${EN[x] || x}” view.`], [/^👆 Tipp (oben|unten) auf „(.+)“\.$/, (m, w, x) => `👆 Tap “${EN[x] || x}” ${w === 'oben' ? 'at the top' : 'at the bottom'}.`],
    [/^👆 Stell oben auf „(.+)“ um\.$/, (m, x) => `👆 Switch to “${EN[x] || x}” at the top.`], [/^👆 Öffne das Menü\.$/, '👆 Open the menu.'], [/^👆 Schließ das Menü wieder\.$/, '👆 Close the menu again.'],
    [/^Saisonplan (\d\d\/\d\d)$/, 'Season plan $1'], [/^Trainer übernehmen \((\d+)\)$/, 'Apply coaches ($1)'],
    [/^Trainings von (.+)$/, '$1’s sessions'], [/^Hallo (.+)$/, 'Hello $1'], [/^Stand (.+)$/, 'As of $1'], [/^Gespeichert (\d.+)$/, 'Saved $1'], [/^(\d+) Zusagen$/, '$1 accepted'], [/^(\d+) Absagen$/, '$1 declined'], [/^(\d+) ohne Antwort$/, '$1 without an answer'],
    [/^Version (.+)$/, 'Version $1'], [/^‹ (.+)$/, (m, x) => '‹ ' + (EN[x] || x)], [/^(.+) ›$/, (m, x) => (EN[x] || x) + ' ›'],
    [/^Wirklich (.+) inaktiv setzen\?$/, 'Really set $1 inactive?'], [/^KW (\d+)$/, 'Week $1']
  ];
  const TAGE = { So: 'Sun', Mo: 'Mon', Di: 'Tue', Mi: 'Wed', Do: 'Thu', Fr: 'Fri', Sa: 'Sat' };
  const TAGE_LANG = { Sonntag: 'Sunday', Montag: 'Monday', Dienstag: 'Tuesday', Mittwoch: 'Wednesday', Donnerstag: 'Thursday', Freitag: 'Friday', Samstag: 'Saturday' };
  const MONATE = { Jänner: 'January', Februar: 'February', März: 'March', Mai: 'May', Juni: 'June', Juli: 'July', Oktober: 'October', Dezember: 'December', Jän: 'Jan', Mär: 'Mar', Okt: 'Oct', Dez: 'Dec' };

  const wahl = () => { try { return localStorage.getItem(SPEICHER) || ''; } catch (e) { return ''; } };
  const aktiv = () => wahl() === 'en';

  function uebersetzen(t) {
    const kern = t.trim();
    if (!kern || kern.length > 220) return null;
    if (Object.prototype.hasOwnProperty.call(EN, kern)) return t.replace(kern, EN[kern]);
    if (TAGE[kern]) return t.replace(kern, TAGE[kern]);
    for (const [re, ziel] of MUSTER) if (re.test(kern)) return t.replace(kern, kern.replace(re, ziel));
    // Datum/Wochentag/Monat in kurzen Texten („Mo 14.“, „Mittwoch, 18. Dezember 2026“, „Dezember 2026“)
    if (kern.length < 60 && /(So|Mo|Di|Mi|Do|Fr|Sa|tag|woch|Jän|Feb|Mär|Apr|Mai|Jun|Jul|Aug|Sep|Okt|Nov|Dez)/.test(kern)) {
      let x = kern.replace(/\b(Sonntag|Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag)\b/g, (w) => TAGE_LANG[w])
        .replace(/\b(Jänner|Februar|März|Mai|Juni|Juli|Oktober|Dezember|Jän|Mär|Okt|Dez)\b/g, (w) => MONATE[w])
        .replace(/^(So|Mo|Di|Mi|Do|Fr|Sa)(?= \d)/, (w) => TAGE[w]);
      if (x !== kern) return t.replace(kern, x);
    }
    return null;
  }

  const ATTR = ['placeholder', 'title', 'aria-label'];
  const SPERRE = 'script, style, textarea, [contenteditable], [data-nicht-uebersetzen], .chat-text, .news-text';

  function knoten(n) {
    if (n.nodeType === 3) {
      const p = n.parentElement;
      if (!p || p.closest(SPERRE)) return;
      const neu = uebersetzen(n.nodeValue);
      if (neu !== null && neu !== n.nodeValue) n.nodeValue = neu;
      return;
    }
    if (n.nodeType !== 1 || n.closest(SPERRE)) return;
    ATTR.forEach((a) => { const v = n.getAttribute(a); if (v) { const neu = uebersetzen(v); if (neu !== null && neu !== v) n.setAttribute(a, neu); } });
    if (n.tagName === 'INPUT' && (n.type === 'submit' || n.type === 'button') && n.value) { const neu = uebersetzen(n.value); if (neu) n.value = neu; }
    const w = document.createTreeWalker(n, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let x = w.nextNode();
    while (x) { const nx = w.nextNode(); if (x.nodeType === 3) knoten(x); else ATTR.forEach((a) => { const v = x.getAttribute(a); if (v && !x.closest(SPERRE)) { const neu = uebersetzen(v); if (neu !== null && neu !== v) x.setAttribute(a, neu); } }); x = nx; }
  }

  let beobachter = null;
  function anwenden() {
    document.documentElement.lang = aktiv() ? 'en' : 'de';
    if (!aktiv()) { if (beobachter) { beobachter.disconnect(); beobachter = null; } return; }
    knoten(document.body);
    document.title = 'USC Eugendorf Volleyball';
    if (!beobachter) {
      beobachter = new MutationObserver((liste) => {
        liste.forEach((m) => {
          if (m.type === 'characterData') knoten(m.target);
          else if (m.type === 'attributes') knoten(m.target);
          else m.addedNodes.forEach(knoten);
        });
      });
      beobachter.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR });
    }
  }

  function setzen(sp) {
    try { localStorage.setItem(SPEICHER, sp); } catch (e) { /* privat */ }
    if (sp === 'de' && beobachter) { location.reload(); return; }   // zurück auf Deutsch: Seite neu aufbauen
    anwenden(); menue();
  }

  function menue() {
    const ziel = document.getElementById('menueSprache');
    if (!ziel) return;
    ziel.querySelectorAll('[data-sprache]').forEach((b) => { const an = b.dataset.sprache === (wahl() || 'de'); b.classList.toggle('aktiv', an); b.setAttribute('aria-pressed', String(an)); });
  }

  /** Erster Start: als Erstes die Sprache wählen. Bestehende Geräte (schon angemeldet/Anleitung gesehen) bleiben Deutsch. */
  function ersteFrage() {
    if (wahl()) return;
    let bekannt = false;
    try { bekannt = !!(localStorage.getItem('usce.token') || localStorage.getItem('usce.tutorial.start')); } catch (e) { /* privat */ }
    if (bekannt) { try { localStorage.setItem(SPEICHER, 'de'); } catch (e) { /* privat */ } return; }
    const d = document.createElement('dialog');
    d.className = 'sprach-dialog'; d.id = 'sprachDialog';
    d.innerHTML = `<div class="sprach-inhalt" data-nicht-uebersetzen>
        <img src="icons/icon-192.png" alt="" width="72" height="72">
        <h2>Sprache wählen<br><span>Choose your language</span></h2>
        <button type="button" class="sprach-knopf" data-wahl="de"><span class="sprach-kuerzel">DE</span><span>Deutsch</span></button>
        <button type="button" class="sprach-knopf" data-wahl="en"><span class="sprach-kuerzel">EN</span><span>English</span></button>
        <p class="hinweis klein">Später änderbar im Menü · Can be changed later in the menu</p></div>`;
    document.body.appendChild(d);
    d.addEventListener('cancel', (e) => e.preventDefault());
    d.querySelectorAll('[data-wahl]').forEach((b) => b.addEventListener('click', () => { setzen(b.dataset.wahl); d.close(); d.remove(); }));
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  }

  document.querySelectorAll('#menueSprache [data-sprache]').forEach((b) => b.addEventListener('click', () => setzen(b.dataset.sprache)));
  menue();
  anwenden();
  ersteFrage();
  window.uscSprache = { uebersetzen, aktiv, setzen };   // für Tests
})();
