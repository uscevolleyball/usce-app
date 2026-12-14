// USCE Vereinsapp – Einstellungen
// apiUrl: Adresse der Apps-Script-Web-App im Vereinskonto (endet auf /exec).
// Leer = Anmeldung noch nicht eingerichtet.
// firebase / vapidKey: öffentliche Werte aus der Firebase-Konsole (Projekt usce-app) für Push-Nachrichten.
// Leer = Benachrichtigungen im Menü "in Vorbereitung".
window.USCE_CONFIG = {
  firebase: null,
  vapidKey: '',
  apiUrl: 'https://script.google.com/macros/s/AKfycbyYo2LtRSNUe9oT_WyhE2MnQNd6WmNFxsbqNV2fABCNOZVNjPmk1rh6LhQl-ghvR3XTvw/exec'
};
