// USCE Vereinsapp – Einstellungen
// apiUrl: Adresse der Apps-Script-Web-App im Vereinskonto (endet auf /exec).
// Leer = Anmeldung noch nicht eingerichtet.
// firebase / vapidKey: öffentliche Werte aus der Firebase-Konsole (Projekt usce-app) für Push-Nachrichten.
// Leer = Benachrichtigungen im Menü "in Vorbereitung".
window.USCE_CONFIG = {
  firebase: {
    apiKey: 'AIzaSyA8GccBDDLT9_GjC19At2k_jePE9HJD57A',
    authDomain: 'usce-app.firebaseapp.com',
    projectId: 'usce-app',
    storageBucket: 'usce-app.firebasestorage.app',
    messagingSenderId: '249885681876',
    appId: '1:249885681876:web:5d178d906475caaf163341'
  },
  vapidKey: 'BEj8EFPgO0RXQat7DFwtG9dA4cbpqbbfM3n6rbcUYkpYLZ1zZmn3T_agdJ5Vr09GNdOEEPttC0BZ1ihTpZyFNnE',
  apiUrl: 'https://script.google.com/macros/s/AKfycbyYo2LtRSNUe9oT_WyhE2MnQNd6WmNFxsbqNV2fABCNOZVNjPmk1rh6LhQl-ghvR3XTvw/exec'
};
