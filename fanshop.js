// USCE Vereinsapp – 0.9.46: Fanshop V2 (Basti 22.12.) – eigener Stapel mit einem Reiter je Edition.
// Daten aus Bastis Paket „USCV_Fanshop_Gesamt_V2“ (shop-katalog.json, Revision 2), Bilder unverändert in bilder/shop/.
// Alles ist nur Vorschau: Bestellen ist bewusst nicht möglich („In den Warenkorb“ bleibt grau und ohne Funktion).
// Preis null = „Preis folgt“ (nie gratis). Status: r = Richtpreis, v = Vorschlag (vor Verkauf bestätigen), o = offen.
// Lädt VOR app.js (app.js braucht die Reiter schon beim ersten Zeichnen); Hilfsfunktionen (esc, $, ikon …) kommen aus app.js.
'use strict';

const SHOP_BILD = 'bilder/shop/';
// [Schlüssel, Titel, Emblem, Reiter] – Reihenfolge wie im Katalog
const SHOP_EDITIONEN = [
  ['standard', 'Standard', 'Standard.webp', 'fanshop'],
  ['fruehling', 'Frühling', 'Fruehling.webp', 'shop-fruehling'],
  ['ostern', 'Ostern', 'Ostern.webp', 'shop-ostern'],
  ['sommer', 'Sommer', 'Sommer.webp', 'shop-sommer'],
  ['herbst', 'Herbst', 'Herbst.webp', 'shop-herbst'],
  ['winter', 'Winter', 'Winter.webp', 'shop-winter'],
  ['weihnachten', 'Weihnachten', 'Weihnachten.webp', 'shop-weihnachten'],
  ['japan', 'Japan / Sakura', 'Japan_Sakura.webp', 'shop-sonder'],
  ['anime', 'Anime / RAM SPIKE', 'Anime_RAM_SPIKE.webp', 'shop-sonder'],
  ['maskottchen', 'Unsere Maskottchen', 'Standard.webp', 'shop-maskottchen']
];
// Reiter im Stapel „Fanshop“: [Reiter, Titel]
const SHOP_REITER = [['fanshop', 'Standard'], ['shop-fruehling', 'Frühling'], ['shop-ostern', 'Ostern'], ['shop-sommer', 'Sommer'], ['shop-herbst', 'Herbst'],
  ['shop-winter', 'Winter'], ['shop-weihnachten', 'Weihnachten'], ['shop-sonder', 'Sonder-Editionen'], ['shop-maskottchen', 'Maskottchen'], ['kollektionen', 'Kollektionen']];

// [Artikelnummer, Edition, Name, Preis in Cent oder null, Preisstatus, Bild, Bekleidung (Wappen höchstens 12 × 12 cm)]
const SHOP_ARTIKEL = [
  ['STD-01', 'standard', 'T-Shirt', 2690, 'r', 'Standard/STD-01_T-Shirt.webp', 1],
  ['STD-02', 'standard', 'Hoodie', 5490, 'r', 'Standard/STD-02_Hoodie.webp', 1],
  ['STD-03', 'standard', 'Trainingsjacke', 5990, 'r', 'Standard/STD-03_Trainingsjacke.webp', 1],
  ['STD-04', 'standard', 'Shorts Damen', 2990, 'r', 'Standard/STD-04_Shorts-Damen.webp', 1],
  ['STD-05', 'standard', 'Shorts Herren', 2990, 'r', 'Standard/STD-05_Shorts-Herren.webp', 1],
  ['STD-06', 'standard', 'Cap', 2490, 'r', 'Standard/STD-06_Cap.webp', 1],
  ['STD-07', 'standard', 'Haube', 2690, 'r', 'Standard/STD-07_Haube.webp', 1],
  ['STD-08', 'standard', 'Schal', 2490, 'r', 'Standard/STD-08_Schal.webp', 1],
  ['STD-09', 'standard', 'Socken', 1490, 'r', 'Standard/STD-09_Socken.webp', 1],
  ['STD-10', 'standard', 'Fan-Trikot dunkel', 4990, 'r', 'Standard/STD-10_Fan-Trikot-dunkel.webp', 1],
  ['STD-11', 'standard', 'Fan-Trikot hell', 4990, 'r', 'Standard/STD-11_Fan-Trikot-hell.webp', 1],
  ['STD-12', 'standard', 'Polo-Shirt', 3990, 'r', 'Standard/STD-12_Polo-Shirt.webp', 1],
  ['STD-13', 'standard', 'Handtuch quer', 2490, 'r', 'Standard/STD-13_Handtuch-quer.webp', 0],
  ['STD-14', 'standard', 'Handtuch hochkant', 2490, 'r', 'Standard/STD-14_Handtuch-hochkant.webp', 0],
  ['STD-15', 'standard', 'Sporttasche', 4990, 'r', 'Standard/STD-15_Sporttasche.webp', 0],
  ['STD-16', 'standard', 'Turnbeutel', 1690, 'r', 'Standard/STD-16_Turnbeutel.webp', 0],
  ['STD-17', 'standard', 'Taschenschirm', 2990, 'r', 'Standard/STD-17_Taschenschirm.webp', 0],
  ['STD-18', 'standard', 'Trinkflasche', 2490, 'r', 'Standard/STD-18_Trinkflasche.webp', 0],
  ['STD-19', 'standard', 'Kaffeetasse', 1490, 'r', 'Standard/STD-19_Kaffeetasse.webp', 0],
  ['STD-20', 'standard', 'Kugelschreiber', 690, 'r', 'Standard/STD-20_Kugelschreiber.webp', 0],
  ['STD-21', 'standard', 'Untersetzer-Set', 1890, 'r', 'Standard/STD-21_Untersetzer-Set.webp', 0],
  ['STD-22', 'standard', 'Schlüsselanhänger', 990, 'r', 'Standard/STD-22_Schluesselanhaenger.webp', 0],
  ['STD-23', 'standard', 'Stickerbogen', 690, 'r', 'Standard/STD-23_Stickerbogen.webp', 0],
  ['STD-24', 'standard', 'Aufnäher', 890, 'r', 'Standard/STD-24_Aufnaeher.webp', 0],
  ['STD-25', 'standard', 'Klatschpappen', 390, 'r', 'Standard/STD-25_Klatschpappen.webp', 0],
  ['STD-26', 'standard', 'Fan-Ratsche', 1590, 'r', 'Standard/STD-26_Fan-Ratsche.webp', 0],
  ['STD-27', 'standard', 'Haarreif mit Plüsch-Widderhörnern', 1990, 'r', 'Standard/STD-27_Haarreif-Pluesch-Widder.webp', 0],
  ['STD-28', 'standard', 'Mini-Volleyball', 1990, 'r', 'Standard/STD-28_Mini-Volleyball.webp', 0],
  ['STD-29', 'standard', 'Vereinsfahne', 2990, 'r', 'Standard/STD-29_Vereinsfahne.webp', 0],
  ['STD-30', 'standard', 'Nachwuchs-Widder-Shirt', 2490, 'r', 'Standard/STD-30_Nachwuchs-Widder-Shirt.webp', 1],
  ['FRU-01', 'fruehling', 'T-Shirt', 3180, 'r', 'Fruehling/FRU-01_T-Shirt.webp', 1],
  ['FRU-02', 'fruehling', 'Hoodie', 5980, 'r', 'Fruehling/FRU-02_Hoodie.webp', 1],
  ['FRU-03', 'fruehling', 'Trainingsjacke', 6480, 'r', 'Fruehling/FRU-03_Trainingsjacke.webp', 1],
  ['FRU-04', 'fruehling', 'Shorts Damen', 3480, 'r', 'Fruehling/FRU-04_Shorts-Damen.webp', 1],
  ['FRU-05', 'fruehling', 'Shorts Herren', 3480, 'r', 'Fruehling/FRU-05_Shorts-Herren.webp', 1],
  ['FRU-06', 'fruehling', 'Cap', 2980, 'r', 'Fruehling/FRU-06_Cap.webp', 1],
  ['FRU-07', 'fruehling', 'Haube', 3180, 'r', 'Fruehling/FRU-07_Haube.webp', 1],
  ['FRU-08', 'fruehling', 'Schal', 2980, 'r', 'Fruehling/FRU-08_Schal.webp', 1],
  ['FRU-09', 'fruehling', 'Socken', 1980, 'r', 'Fruehling/FRU-09_Socken.webp', 1],
  ['OST-01', 'ostern', 'T-Shirt', 3180, 'r', 'Ostern/OST-01_T-Shirt.webp', 1],
  ['OST-02', 'ostern', 'Hoodie', 5980, 'r', 'Ostern/OST-02_Hoodie.webp', 1],
  ['OST-03', 'ostern', 'Trainingsjacke', 6480, 'r', 'Ostern/OST-03_Trainingsjacke.webp', 1],
  ['OST-04', 'ostern', 'Shorts Damen', 3480, 'r', 'Ostern/OST-04_Shorts-Damen.webp', 1],
  ['OST-05', 'ostern', 'Shorts Herren', 3480, 'r', 'Ostern/OST-05_Shorts-Herren.webp', 1],
  ['OST-06', 'ostern', 'Cap', 2980, 'r', 'Ostern/OST-06_Cap.webp', 1],
  ['OST-07', 'ostern', 'Haube', 3180, 'r', 'Ostern/OST-07_Haube.webp', 1],
  ['OST-08', 'ostern', 'Schal', 2980, 'r', 'Ostern/OST-08_Schal.webp', 1],
  ['OST-09', 'ostern', 'Socken', 1980, 'r', 'Ostern/OST-09_Socken.webp', 1],
  ['SOM-01', 'sommer', 'T-Shirt', 3180, 'r', 'Sommer/SOM-01_T-Shirt.webp', 1],
  ['SOM-02', 'sommer', 'Tanktop', null, 'o', 'Sommer/SOM-02_Tanktop.webp', 1],
  ['SOM-03', 'sommer', 'Trainingsjacke', 6480, 'r', 'Sommer/SOM-03_Trainingsjacke.webp', 1],
  ['SOM-04', 'sommer', 'Shorts Damen', 3480, 'r', 'Sommer/SOM-04_Shorts-Damen.webp', 1],
  ['SOM-05', 'sommer', 'Shorts Herren', 3480, 'r', 'Sommer/SOM-05_Shorts-Herren.webp', 1],
  ['SOM-06', 'sommer', 'Cap', 2980, 'r', 'Sommer/SOM-06_Cap.webp', 1],
  ['SOM-07', 'sommer', 'Flip-Flops', null, 'o', 'Sommer/SOM-07_Flip-Flops.webp', 0],
  ['SOM-08', 'sommer', 'Sonnenbrille', null, 'o', 'Sommer/SOM-08_Sonnenbrille.webp', 0],
  ['SOM-09', 'sommer', 'Socken', 1980, 'r', 'Sommer/SOM-09_Socken.webp', 1],
  ['HER-01', 'herbst', 'T-Shirt', 3180, 'r', 'Herbst/HER-01_T-Shirt.webp', 1],
  ['HER-02', 'herbst', 'Hoodie', 5980, 'r', 'Herbst/HER-02_Hoodie.webp', 1],
  ['HER-03', 'herbst', 'Trainingsjacke', 6480, 'r', 'Herbst/HER-03_Trainingsjacke.webp', 1],
  ['HER-04', 'herbst', 'Shorts Damen', 3480, 'r', 'Herbst/HER-04_Shorts-Damen.webp', 1],
  ['HER-05', 'herbst', 'Shorts Herren', 3480, 'r', 'Herbst/HER-05_Shorts-Herren.webp', 1],
  ['HER-06', 'herbst', 'Cap', 2980, 'r', 'Herbst/HER-06_Cap.webp', 1],
  ['HER-07', 'herbst', 'Haube', 3180, 'r', 'Herbst/HER-07_Haube.webp', 1],
  ['HER-08', 'herbst', 'Schal', 2980, 'r', 'Herbst/HER-08_Schal.webp', 1],
  ['HER-09', 'herbst', 'Socken', 1980, 'r', 'Herbst/HER-09_Socken.webp', 1],
  ['WIN-01', 'winter', 'T-Shirt', 3180, 'r', 'Winter/WIN-01_T-Shirt.webp', 1],
  ['WIN-02', 'winter', 'Hoodie', 5980, 'r', 'Winter/WIN-02_Hoodie.webp', 1],
  ['WIN-03', 'winter', 'Trainingsjacke', 6480, 'r', 'Winter/WIN-03_Trainingsjacke.webp', 1],
  ['WIN-04', 'winter', 'Shorts Damen', 3480, 'r', 'Winter/WIN-04_Shorts-Damen.webp', 1],
  ['WIN-05', 'winter', 'Shorts Herren', 3480, 'r', 'Winter/WIN-05_Shorts-Herren.webp', 1],
  ['WIN-06', 'winter', 'Cap', 2980, 'r', 'Winter/WIN-06_Cap.webp', 1],
  ['WIN-07', 'winter', 'Haube', 3180, 'r', 'Winter/WIN-07_Haube.webp', 1],
  ['WIN-08', 'winter', 'Schal', 2980, 'r', 'Winter/WIN-08_Schal.webp', 1],
  ['WIN-09', 'winter', 'Socken', 1980, 'r', 'Winter/WIN-09_Socken.webp', 1],
  ['WEI-01', 'weihnachten', 'T-Shirt', 3180, 'r', 'Weihnachten/WEI-01_T-Shirt.webp', 1],
  ['WEI-02', 'weihnachten', 'Hoodie', 5980, 'r', 'Weihnachten/WEI-02_Hoodie.webp', 1],
  ['WEI-03', 'weihnachten', 'Trainingsjacke', 6480, 'r', 'Weihnachten/WEI-03_Trainingsjacke.webp', 1],
  ['WEI-04', 'weihnachten', 'Shorts Damen', 3480, 'r', 'Weihnachten/WEI-04_Shorts-Damen.webp', 1],
  ['WEI-05', 'weihnachten', 'Shorts Herren', 3480, 'r', 'Weihnachten/WEI-05_Shorts-Herren.webp', 1],
  ['WEI-06', 'weihnachten', 'Cap', 2980, 'r', 'Weihnachten/WEI-06_Cap.webp', 1],
  ['WEI-07', 'weihnachten', 'Haube', 3180, 'r', 'Weihnachten/WEI-07_Haube.webp', 1],
  ['WEI-08', 'weihnachten', 'Schal', 2980, 'r', 'Weihnachten/WEI-08_Schal.webp', 1],
  ['WEI-09', 'weihnachten', 'Socken', 1980, 'r', 'Weihnachten/WEI-09_Socken.webp', 1],
  ['JPN-01', 'japan', 'T-Shirt', 3380, 'r', 'Japan_Sakura/JPN-01_T-Shirt.webp', 1],
  ['JPN-02', 'japan', 'Hoodie', 6180, 'r', 'Japan_Sakura/JPN-02_Hoodie.webp', 1],
  ['JPN-03', 'japan', 'Trainingsjacke', 6680, 'r', 'Japan_Sakura/JPN-03_Trainingsjacke.webp', 1],
  ['JPN-04', 'japan', 'Shorts Damen', 3680, 'r', 'Japan_Sakura/JPN-04_Shorts-Damen.webp', 1],
  ['JPN-05', 'japan', 'Shorts Herren', 3680, 'r', 'Japan_Sakura/JPN-05_Shorts-Herren.webp', 1],
  ['JPN-06', 'japan', 'Cap', 3180, 'r', 'Japan_Sakura/JPN-06_Cap.webp', 1],
  ['JPN-07', 'japan', 'Haube', 3380, 'r', 'Japan_Sakura/JPN-07_Haube.webp', 1],
  ['JPN-08', 'japan', 'Schal', 3180, 'r', 'Japan_Sakura/JPN-08_Schal.webp', 1],
  ['JPN-09', 'japan', 'Socken', 2180, 'r', 'Japan_Sakura/JPN-09_Socken.webp', 1],
  ['ANI-01', 'anime', 'T-Shirt', null, 'o', 'Anime_RAM_SPIKE/ANI-01_T-Shirt.webp', 1],
  ['ANI-02', 'anime', 'Hoodie', null, 'o', 'Anime_RAM_SPIKE/ANI-02_Hoodie.webp', 1],
  ['ANI-03', 'anime', 'Trainingsjacke', null, 'o', 'Anime_RAM_SPIKE/ANI-03_Trainingsjacke.webp', 1],
  ['ANI-04', 'anime', 'Shorts Damen', null, 'o', 'Anime_RAM_SPIKE/ANI-04_Shorts-Damen.webp', 1],
  ['ANI-05', 'anime', 'Shorts Herren', null, 'o', 'Anime_RAM_SPIKE/ANI-05_Shorts-Herren.webp', 1],
  ['ANI-06', 'anime', 'Cap', null, 'o', 'Anime_RAM_SPIKE/ANI-06_Cap.webp', 1],
  ['ANI-07', 'anime', 'Haube', null, 'o', 'Anime_RAM_SPIKE/ANI-07_Haube.webp', 1],
  ['ANI-08', 'anime', 'Schal', null, 'o', 'Anime_RAM_SPIKE/ANI-08_Schal.webp', 1],
  ['ANI-09', 'anime', 'Socken', null, 'o', 'Anime_RAM_SPIKE/ANI-09_Socken.webp', 1],
  ['MAS-01', 'maskottchen', 'Widder-Plüschtier männlich – Standard', 3990, 'r', 'Maskottchen/MAS-01_Standard_maennlich.webp', 0],
  ['MAS-02', 'maskottchen', 'Widder-Plüschtier weiblich – Standard', 3990, 'r', 'Maskottchen/MAS-02_Standard_weiblich.webp', 0],
  ['MAS-03', 'maskottchen', 'Widder-Plüschtier männlich – Frühling', 4480, 'v', 'Maskottchen/MAS-03_Fruehling_maennlich.webp', 0],
  ['MAS-04', 'maskottchen', 'Widder-Plüschtier weiblich – Frühling', 4480, 'v', 'Maskottchen/MAS-04_Fruehling_weiblich.webp', 0],
  ['MAS-05', 'maskottchen', 'Widder-Plüschtier männlich – Ostern', 4480, 'v', 'Maskottchen/MAS-05_Ostern_maennlich.webp', 0],
  ['MAS-06', 'maskottchen', 'Widder-Plüschtier weiblich – Ostern', 4480, 'v', 'Maskottchen/MAS-06_Ostern_weiblich.webp', 0],
  ['MAS-07', 'maskottchen', 'Widder-Plüschtier männlich – Sommer', 4480, 'v', 'Maskottchen/MAS-07_Sommer_maennlich.webp', 0],
  ['MAS-08', 'maskottchen', 'Widder-Plüschtier weiblich – Sommer', 4480, 'v', 'Maskottchen/MAS-08_Sommer_weiblich.webp', 0],
  ['MAS-09', 'maskottchen', 'Widder-Plüschtier männlich – Herbst', 4480, 'v', 'Maskottchen/MAS-09_Herbst_maennlich.webp', 0],
  ['MAS-10', 'maskottchen', 'Widder-Plüschtier weiblich – Herbst', 4480, 'v', 'Maskottchen/MAS-10_Herbst_weiblich.webp', 0],
  ['MAS-11', 'maskottchen', 'Widder-Plüschtier männlich – Winter', 4480, 'v', 'Maskottchen/MAS-11_Winter_maennlich.webp', 0],
  ['MAS-12', 'maskottchen', 'Widder-Plüschtier weiblich – Winter', 4480, 'v', 'Maskottchen/MAS-12_Winter_weiblich.webp', 0],
  ['MAS-13', 'maskottchen', 'Widder-Plüschtier männlich – Weihnachten', 4480, 'v', 'Maskottchen/MAS-13_Weihnachten_maennlich.webp', 0],
  ['MAS-14', 'maskottchen', 'Widder-Plüschtier weiblich – Weihnachten', 4480, 'v', 'Maskottchen/MAS-14_Weihnachten_weiblich.webp', 0]
].map(([id, edition, name, cent, status, bild, wappen]) => ({ id, edition, name, cent, status, bild: SHOP_BILD + 'produkte/' + bild, wappen: !!wappen }));

// Komplettpakete: Umfang und Sonderpreis legt Basti noch fest; die Bilder sind stimmungsvolle Motive, keine Stückliste.
const SHOP_KOLLEKTIONEN = [
  ['KOL-01', 'standard', 'Standard – Kollektion', null, 'KOL-01_Standard.webp'],
  ['KOL-02', 'fruehling', 'Frühling – Kollektion', null, 'KOL-02_Fruehling.webp'],
  ['KOL-03', 'ostern', 'Ostern – Kollektion', null, 'KOL-03_Ostern.webp'],
  ['KOL-04', 'sommer', 'Sommer – Kollektion', null, 'KOL-04_Sommer.webp'],
  ['KOL-05', 'herbst', 'Herbst – Kollektion', null, 'KOL-05_Herbst.webp'],
  ['KOL-06', 'winter', 'Winter – Kollektion', null, 'KOL-06_Winter.webp'],
  ['KOL-07', 'weihnachten', 'Weihnachten – Kollektion', null, 'KOL-07_Weihnachten.webp'],
  ['KOL-08', 'japan', 'Japan / Sakura – Kollektion', null, 'KOL-08_Japan_Sakura.webp'],
  ['KOL-09', 'anime', 'Anime / RAM SPIKE – Kollektion', null, 'KOL-09_Anime_RAM_SPIKE.webp'],
  ['KOL-10', 'maskottchen', 'Maskottchen – Kollektion', null, 'KOL-10_Maskottchen.webp']
].map(([id, edition, name, cent, bild]) => ({ id, edition, name, cent, bild: SHOP_BILD + 'kollektionen/' + bild }));

// Grobe Herstellkosten je Stück aus Bastis Preisliste (18.12.), nur für Obmann und Kassier sichtbar
const SHOP_HERSTELLUNG = { 'T-Shirt': '14–21', 'Hoodie': '30–43', 'Trainingsjacke': '35–48', 'Shorts Damen': '17–24', 'Shorts Herren': '17–24', 'Cap': '12–19', 'Haube': '14–21', 'Schal': '12–19', 'Socken': '7–11', 'Fan-Trikot dunkel': '28–42', 'Fan-Trikot hell': '28–42', 'Polo-Shirt': '22–32', 'Handtuch quer': '13–19', 'Handtuch hochkant': '13–19', 'Sporttasche': '28–39', 'Turnbeutel': '7–12', 'Taschenschirm': '15–23', 'Trinkflasche': '12–19', 'Kaffeetasse': '6–10', 'Kugelschreiber': '2–4', 'Untersetzer-Set': '8–13', 'Schlüsselanhänger': '3–7', 'Aufnäher': '3–6', 'Stickerbogen': '2–4', 'Klatschpappen': '0,7–2,1', 'Fan-Ratsche': '7–12', 'Haarreif mit Plüsch-Widderhörnern': '8–14', 'Mini-Volleyball': '9–15', 'Vereinsfahne': '14–22', 'Nachwuchs-Widder-Shirt': '12–19' };

const shopEdition = (k) => SHOP_EDITIONEN.find((e) => e[0] === k);
function shopPreis(x) { return x.cent == null ? 'Preis folgt' : (x.cent / 100).toLocaleString('de-AT', { style: 'currency', currency: 'EUR' }); }
function shopPreisZusatz(x) { return x.cent == null ? '' : x.status === 'v' ? 'Vorschlag' : 'Richtpreis'; }
function shopIntern(b) { const a = ansicht(b); return a === 'obmann' || a === 'kassier'; }

function shopHinweis() {
  return `<section class="karte fs-pin" id="fsHinweis" role="note">
      <p class="fs-pin-kopf"><span aria-hidden="true">📌</span> <strong>Nur eine Idee – kein gültiger Shop</strong></p>
      <p>Bestellen ist noch nicht möglich. Alle Preise sind unverbindliche Richtpreise inkl. USt, die Bilder sind Entwürfe.</p>
    </section>`;
}

function shopArtikelHtml(a) {
  return `<article class="fs-artikel" data-artikel="${esc(a.id)}">
        <button type="button" class="fs-oeffnen" data-artikel="${esc(a.id)}" aria-label="${esc(a.name)} ansehen"><img src="${esc(a.bild)}" alt="${esc(a.name)}" width="510" height="510" loading="lazy" decoding="async"></button>
        <div class="fs-text"><h3>${esc(a.name)}</h3>
          <p class="fs-preis${a.cent == null ? ' fs-preis-offen' : ''}">${esc(shopPreis(a))}${a.status === 'v' ? ' <span class="fs-vorschlag">Vorschlag</span>' : ''}</p></div>
      </article>`;
}

function shopEditionHtml(k) {
  const [, titel, emblem] = shopEdition(k), liste = SHOP_ARTIKEL.filter((a) => a.edition === k);
  const koll = SHOP_KOLLEKTIONEN.find((x) => x.edition === k);
  return `<section class="karte fs-edition" id="fsEdition"><img src="${SHOP_BILD}embleme/${esc(emblem)}" alt="Emblem ${esc(titel)}" width="96" height="96" loading="lazy">
      <div><h2>${esc(titel)}</h2><p class="hinweis klein">${liste.length} Artikel${k === 'anime' ? ' · eigenständige Anime-Volleyball-Edition, keine offizielle Haikyu-Kollaboration' : ''}</p>
      ${koll ? `<a class="pb-knopf pb-knopf-umriss fs-weiter" href="#kollektionen/${k}">Zur Kollektion</a>` : ''}</div></section>
    <div class="fs-raster" id="fsRaster">${liste.map(shopArtikelHtml).join('')}</div>`;
}

/** Reiter einer Edition; „Sonder-Editionen“ hat zwei Unterreiter. */
function seiteShop(reiter) {
  const editionen = SHOP_EDITIONEN.filter((e) => e[3] === reiter);
  let k = editionen[0][0];
  if (editionen.length > 1) {
    const w = seitenZusatz || lesen('usce.shop.sonder');
    if (editionen.some((e) => e[0] === w)) k = w;
  }
  return `${shopHinweis()}
    ${editionen.length > 1 ? `<div class="fs-filter" id="fsUnter" role="tablist" aria-label="Sonder-Edition wählen">${editionen.map((e) => `<button type="button" role="tab" data-edition="${e[0]}" class="${e[0] === k ? 'aktiv' : ''}" aria-selected="${e[0] === k}">${esc(e[1])}</button>`).join('')}</div>` : ''}
    ${shopEditionHtml(k)}`;
}

function shopLaden() {
  document.querySelectorAll('#fsUnter button').forEach((k) => k.addEventListener('click', () => {
    schreiben('usce.shop.sonder', k.dataset.edition);
    if (seitenZusatz) location.hash = '#shop-sonder'; else seiteZeichnen();
  }));
  document.querySelectorAll('#fsRaster .fs-oeffnen').forEach((k) => k.addEventListener('click', () => shopDetail(k.dataset.artikel)));
}

function seiteKollektionen() {
  return `${shopHinweis()}
    <section class="karte"><h2>Kollektionen</h2>
      <p class="hinweis klein">Komplettpakete je Edition zum Sonderpreis. Umfang und Preis stehen noch nicht fest – die Bilder zeigen die Stimmung, nicht den genauen Inhalt.</p></section>
    <div class="fs-kollektionen" id="fkBilder">${SHOP_KOLLEKTIONEN.map((x) => {
    const e = shopEdition(x.edition);
    return `<article class="fs-artikel fs-kollektion" id="koll-${esc(x.edition)}">
        <button type="button" class="fs-oeffnen" data-koll="${esc(x.id)}" aria-label="${esc(e[1])} – Kollektion vergrößern"><img src="${esc(x.bild)}" alt="Kollektion ${esc(e[1])}" width="960" height="640" loading="lazy" decoding="async"></button>
        <div class="fs-text"><h3>${esc(e[1])}</h3><p class="fs-preis fs-preis-offen">${esc(shopPreis(x))}</p>
          <a class="pb-knopf pb-knopf-umriss fs-weiter" href="#${e[3]}${e[3] === 'shop-sonder' ? '/' + e[0] : ''}">Einzelteile ansehen</a></div></article>`;
  }).join('')}</div>`;
}

function kollektionenLaden() {
  document.querySelectorAll('#fkBilder .fs-oeffnen').forEach((k) => k.addEventListener('click', () => {
    const x = SHOP_KOLLEKTIONEN.find((y) => y.id === k.dataset.koll);
    shopDialog('fs-gross', `<img src="${esc(x.bild)}" alt="Kollektion ${esc(shopEdition(x.edition)[1])}"><h2>${esc(shopEdition(x.edition)[1])} – Kollektion</h2>
      <p class="fs-preis fs-preis-offen">${esc(shopPreis(x))}</p><p class="hinweis klein">Stimmungsbild – das Paket kann mehr oder weniger Artikel enthalten. Umfang und Sonderpreis folgen.</p>`);
  }));
  const ziel = seitenZusatz && $('koll-' + seitenZusatz);
  if (ziel) requestAnimationFrame(() => ziel.scrollIntoView({ block: 'center' }));
}

function shopDialog(klasse, inhalt) {
  const d = document.createElement('dialog');
  d.className = 'fs-dialog ' + klasse;
  d.innerHTML = inhalt + '<button type="button" class="pb-knopf pb-knopf-leise fs-zu" data-zu>Schließen</button>';
  document.body.appendChild(d);
  const zu = () => { d.close(); d.remove(); };
  d.querySelector('[data-zu]').addEventListener('click', zu);
  d.addEventListener('click', (e) => { if (e.target === d) zu(); });
  d.addEventListener('cancel', () => d.remove());
  d.showModal();
}

function shopDetail(id) {
  const a = SHOP_ARTIKEL.find((x) => x.id === id);
  if (!a) return;
  const intern = shopIntern(benutzer), herst = SHOP_HERSTELLUNG[a.name];
  shopDialog('', `<div class="fs-dialog-bild"><img src="${esc(a.bild)}" alt="${esc(a.name)}"></div>
    <h2>${esc(a.name)}</h2>
    <p class="fs-preis${a.cent == null ? ' fs-preis-offen' : ''}">${esc(shopPreis(a))} <span class="hinweis klein">${esc([shopPreisZusatz(a), a.cent == null ? '' : 'inkl. USt'].filter(Boolean).join(', '))}</span></p>
    <p class="fs-kat">${esc(shopEdition(a.edition)[1])} · Art.-Nr. ${esc(a.id)}</p>
    ${intern && a.wappen ? '<p class="hinweis klein">Nur Obmann/Kassier: Wappen höchstens 12 × 12 cm, empfohlen 8–10 cm links auf der Brust (Shorts 5–7 cm).</p>' : ''}
    ${intern && herst ? `<p class="hinweis klein">Nur Obmann/Kassier: Herstellung grob ${esc(herst)} € je Stück${a.edition === 'standard' ? '' : ' (Standardartikel)'}.</p>` : ''}
    <button type="button" class="pb-knopf fs-korb fs-korb-gross" disabled aria-disabled="true">In den Warenkorb</button>
    <p class="hinweis klein">Bestellen ist noch nicht möglich – der Fanshop ist aktuell nur eine Idee.</p>`);
}
