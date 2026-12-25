// USCE Vereinsapp – 0.9.46: Fanshop V2 (Basti 22.12.) – eigener Stapel mit einem Reiter je Edition.
// Daten aus Bastis Paket „USCV_Fanshop_Gesamt_V2“ (shop-katalog.json, Revision 2), Bilder unverändert in bilder/shop/.
// Alles ist nur Vorschau: Bestellen ist bewusst nicht möglich („In den Warenkorb“ bleibt grau und ohne Funktion).
// 0.9.52 (Basti 22.12.): keine Preise in der App; sichtbar nur für freigeschaltete Personen (b.shop, siehe appShopFrei_ in App.gs).
// 0.9.99 (Basti 25.12.): Kinder haben statt „In den Warenkorb“ „Auf die Wunschliste“ (b.shopArt = 'wunsch'). Die Wünsche stehen im Fanshop
// von Mama oder Papa (b.shopArt = 'kauf'). Wer kaufen darf, entscheidet der Server: appShopKonto_ in App.gs.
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

// [Artikelnummer, Edition, Name, Bild, Bekleidung (Wappen höchstens 12 × 12 cm)]
const SHOP_ARTIKEL = [
  ['STD-01', 'standard', 'T-Shirt', 'Standard/STD-01_T-Shirt.webp', 1],
  ['STD-02', 'standard', 'Hoodie', 'Standard/STD-02_Hoodie.webp', 1],
  ['STD-03', 'standard', 'Trainingsjacke', 'Standard/STD-03_Trainingsjacke.webp', 1],
  ['STD-04', 'standard', 'Shorts Damen', 'Standard/STD-04_Shorts-Damen.webp', 1],
  ['STD-05', 'standard', 'Shorts Herren', 'Standard/STD-05_Shorts-Herren.webp', 1],
  ['STD-06', 'standard', 'Cap', 'Standard/STD-06_Cap.webp', 1],
  ['STD-07', 'standard', 'Haube', 'Standard/STD-07_Haube.webp', 1],
  ['STD-08', 'standard', 'Schal', 'Standard/STD-08_Schal.webp', 1],
  ['STD-09', 'standard', 'Socken', 'Standard/STD-09_Socken.webp', 1],
  ['STD-10', 'standard', 'Fan-Trikot dunkel', 'Standard/STD-10_Fan-Trikot-dunkel.webp', 1],
  ['STD-11', 'standard', 'Fan-Trikot hell', 'Standard/STD-11_Fan-Trikot-hell.webp', 1],
  ['STD-12', 'standard', 'Polo-Shirt', 'Standard/STD-12_Polo-Shirt.webp', 1],
  ['STD-13', 'standard', 'Handtuch quer', 'Standard/STD-13_Handtuch-quer.webp', 0],
  ['STD-14', 'standard', 'Handtuch hochkant', 'Standard/STD-14_Handtuch-hochkant.webp', 0],
  ['STD-15', 'standard', 'Sporttasche', 'Standard/STD-15_Sporttasche.webp', 0],
  ['STD-16', 'standard', 'Turnbeutel', 'Standard/STD-16_Turnbeutel.webp', 0],
  ['STD-17', 'standard', 'Taschenschirm', 'Standard/STD-17_Taschenschirm.webp', 0],
  ['STD-18', 'standard', 'Trinkflasche', 'Standard/STD-18_Trinkflasche.webp', 0],
  ['STD-19', 'standard', 'Kaffeetasse', 'Standard/STD-19_Kaffeetasse.webp', 0],
  ['STD-20', 'standard', 'Kugelschreiber', 'Standard/STD-20_Kugelschreiber.webp', 0],
  ['STD-21', 'standard', 'Untersetzer-Set', 'Standard/STD-21_Untersetzer-Set.webp', 0],
  ['STD-22', 'standard', 'Schlüsselanhänger', 'Standard/STD-22_Schluesselanhaenger.webp', 0],
  ['STD-23', 'standard', 'Stickerbogen', 'Standard/STD-23_Stickerbogen.webp', 0],
  ['STD-24', 'standard', 'Aufnäher', 'Standard/STD-24_Aufnaeher.webp', 0],
  ['STD-25', 'standard', 'Klatschpappen', 'Standard/STD-25_Klatschpappen.webp', 0],
  ['STD-26', 'standard', 'Fan-Ratsche', 'Standard/STD-26_Fan-Ratsche.webp', 0],
  ['STD-27', 'standard', 'Haarreif mit Plüsch-Widderhörnern', 'Standard/STD-27_Haarreif-Pluesch-Widder.webp', 0],
  ['STD-28', 'standard', 'Mini-Volleyball', 'Standard/STD-28_Mini-Volleyball.webp', 0],
  ['STD-29', 'standard', 'Vereinsfahne', 'Standard/STD-29_Vereinsfahne.webp', 0],
  ['STD-30', 'standard', 'Nachwuchs-Widder-Shirt', 'Standard/STD-30_Nachwuchs-Widder-Shirt.webp', 1],
  ['FRU-01', 'fruehling', 'T-Shirt', 'Fruehling/FRU-01_T-Shirt.webp', 1],
  ['FRU-02', 'fruehling', 'Hoodie', 'Fruehling/FRU-02_Hoodie.webp', 1],
  ['FRU-03', 'fruehling', 'Trainingsjacke', 'Fruehling/FRU-03_Trainingsjacke.webp', 1],
  ['FRU-04', 'fruehling', 'Shorts Damen', 'Fruehling/FRU-04_Shorts-Damen.webp', 1],
  ['FRU-05', 'fruehling', 'Shorts Herren', 'Fruehling/FRU-05_Shorts-Herren.webp', 1],
  ['FRU-06', 'fruehling', 'Cap', 'Fruehling/FRU-06_Cap.webp', 1],
  ['FRU-07', 'fruehling', 'Haube', 'Fruehling/FRU-07_Haube.webp', 1],
  ['FRU-08', 'fruehling', 'Schal', 'Fruehling/FRU-08_Schal.webp', 1],
  ['FRU-09', 'fruehling', 'Socken', 'Fruehling/FRU-09_Socken.webp', 1],
  ['OST-01', 'ostern', 'T-Shirt', 'Ostern/OST-01_T-Shirt.webp', 1],
  ['OST-02', 'ostern', 'Hoodie', 'Ostern/OST-02_Hoodie.webp', 1],
  ['OST-03', 'ostern', 'Trainingsjacke', 'Ostern/OST-03_Trainingsjacke.webp', 1],
  ['OST-04', 'ostern', 'Shorts Damen', 'Ostern/OST-04_Shorts-Damen.webp', 1],
  ['OST-05', 'ostern', 'Shorts Herren', 'Ostern/OST-05_Shorts-Herren.webp', 1],
  ['OST-06', 'ostern', 'Cap', 'Ostern/OST-06_Cap.webp', 1],
  ['OST-07', 'ostern', 'Haube', 'Ostern/OST-07_Haube.webp', 1],
  ['OST-08', 'ostern', 'Schal', 'Ostern/OST-08_Schal.webp', 1],
  ['OST-09', 'ostern', 'Socken', 'Ostern/OST-09_Socken.webp', 1],
  ['SOM-01', 'sommer', 'T-Shirt', 'Sommer/SOM-01_T-Shirt.webp', 1],
  ['SOM-02', 'sommer', 'Tanktop', 'Sommer/SOM-02_Tanktop.webp', 1],
  ['SOM-03', 'sommer', 'Trainingsjacke', 'Sommer/SOM-03_Trainingsjacke.webp', 1],
  ['SOM-04', 'sommer', 'Shorts Damen', 'Sommer/SOM-04_Shorts-Damen.webp', 1],
  ['SOM-05', 'sommer', 'Shorts Herren', 'Sommer/SOM-05_Shorts-Herren.webp', 1],
  ['SOM-06', 'sommer', 'Cap', 'Sommer/SOM-06_Cap.webp', 1],
  ['SOM-07', 'sommer', 'Flip-Flops', 'Sommer/SOM-07_Flip-Flops.webp', 0],
  ['SOM-08', 'sommer', 'Sonnenbrille', 'Sommer/SOM-08_Sonnenbrille.webp', 0],
  ['SOM-09', 'sommer', 'Socken', 'Sommer/SOM-09_Socken.webp', 1],
  ['HER-01', 'herbst', 'T-Shirt', 'Herbst/HER-01_T-Shirt.webp', 1],
  ['HER-02', 'herbst', 'Hoodie', 'Herbst/HER-02_Hoodie.webp', 1],
  ['HER-03', 'herbst', 'Trainingsjacke', 'Herbst/HER-03_Trainingsjacke.webp', 1],
  ['HER-04', 'herbst', 'Shorts Damen', 'Herbst/HER-04_Shorts-Damen.webp', 1],
  ['HER-05', 'herbst', 'Shorts Herren', 'Herbst/HER-05_Shorts-Herren.webp', 1],
  ['HER-06', 'herbst', 'Cap', 'Herbst/HER-06_Cap.webp', 1],
  ['HER-07', 'herbst', 'Haube', 'Herbst/HER-07_Haube.webp', 1],
  ['HER-08', 'herbst', 'Schal', 'Herbst/HER-08_Schal.webp', 1],
  ['HER-09', 'herbst', 'Socken', 'Herbst/HER-09_Socken.webp', 1],
  ['WIN-01', 'winter', 'T-Shirt', 'Winter/WIN-01_T-Shirt.webp', 1],
  ['WIN-02', 'winter', 'Hoodie', 'Winter/WIN-02_Hoodie.webp', 1],
  ['WIN-03', 'winter', 'Trainingsjacke', 'Winter/WIN-03_Trainingsjacke.webp', 1],
  ['WIN-04', 'winter', 'Shorts Damen', 'Winter/WIN-04_Shorts-Damen.webp', 1],
  ['WIN-05', 'winter', 'Shorts Herren', 'Winter/WIN-05_Shorts-Herren.webp', 1],
  ['WIN-06', 'winter', 'Cap', 'Winter/WIN-06_Cap.webp', 1],
  ['WIN-07', 'winter', 'Haube', 'Winter/WIN-07_Haube.webp', 1],
  ['WIN-08', 'winter', 'Schal', 'Winter/WIN-08_Schal.webp', 1],
  ['WIN-09', 'winter', 'Socken', 'Winter/WIN-09_Socken.webp', 1],
  ['WEI-01', 'weihnachten', 'T-Shirt', 'Weihnachten/WEI-01_T-Shirt.webp', 1],
  ['WEI-02', 'weihnachten', 'Hoodie', 'Weihnachten/WEI-02_Hoodie.webp', 1],
  ['WEI-03', 'weihnachten', 'Trainingsjacke', 'Weihnachten/WEI-03_Trainingsjacke.webp', 1],
  ['WEI-04', 'weihnachten', 'Shorts Damen', 'Weihnachten/WEI-04_Shorts-Damen.webp', 1],
  ['WEI-05', 'weihnachten', 'Shorts Herren', 'Weihnachten/WEI-05_Shorts-Herren.webp', 1],
  ['WEI-06', 'weihnachten', 'Cap', 'Weihnachten/WEI-06_Cap.webp', 1],
  ['WEI-07', 'weihnachten', 'Haube', 'Weihnachten/WEI-07_Haube.webp', 1],
  ['WEI-08', 'weihnachten', 'Schal', 'Weihnachten/WEI-08_Schal.webp', 1],
  ['WEI-09', 'weihnachten', 'Socken', 'Weihnachten/WEI-09_Socken.webp', 1],
  ['JPN-01', 'japan', 'T-Shirt', 'Japan_Sakura/JPN-01_T-Shirt.webp', 1],
  ['JPN-02', 'japan', 'Hoodie', 'Japan_Sakura/JPN-02_Hoodie.webp', 1],
  ['JPN-03', 'japan', 'Trainingsjacke', 'Japan_Sakura/JPN-03_Trainingsjacke.webp', 1],
  ['JPN-04', 'japan', 'Shorts Damen', 'Japan_Sakura/JPN-04_Shorts-Damen.webp', 1],
  ['JPN-05', 'japan', 'Shorts Herren', 'Japan_Sakura/JPN-05_Shorts-Herren.webp', 1],
  ['JPN-06', 'japan', 'Cap', 'Japan_Sakura/JPN-06_Cap.webp', 1],
  ['JPN-07', 'japan', 'Haube', 'Japan_Sakura/JPN-07_Haube.webp', 1],
  ['JPN-08', 'japan', 'Schal', 'Japan_Sakura/JPN-08_Schal.webp', 1],
  ['JPN-09', 'japan', 'Socken', 'Japan_Sakura/JPN-09_Socken.webp', 1],
  ['ANI-01', 'anime', 'T-Shirt', 'Anime_RAM_SPIKE/ANI-01_T-Shirt.webp', 1],
  ['ANI-02', 'anime', 'Hoodie', 'Anime_RAM_SPIKE/ANI-02_Hoodie.webp', 1],
  ['ANI-03', 'anime', 'Trainingsjacke', 'Anime_RAM_SPIKE/ANI-03_Trainingsjacke.webp', 1],
  ['ANI-04', 'anime', 'Shorts Damen', 'Anime_RAM_SPIKE/ANI-04_Shorts-Damen.webp', 1],
  ['ANI-05', 'anime', 'Shorts Herren', 'Anime_RAM_SPIKE/ANI-05_Shorts-Herren.webp', 1],
  ['ANI-06', 'anime', 'Cap', 'Anime_RAM_SPIKE/ANI-06_Cap.webp', 1],
  ['ANI-07', 'anime', 'Haube', 'Anime_RAM_SPIKE/ANI-07_Haube.webp', 1],
  ['ANI-08', 'anime', 'Schal', 'Anime_RAM_SPIKE/ANI-08_Schal.webp', 1],
  ['ANI-09', 'anime', 'Socken', 'Anime_RAM_SPIKE/ANI-09_Socken.webp', 1],
  ['MAS-01', 'maskottchen', 'Widder-Plüschtier männlich – Standard', 'Maskottchen/MAS-01_Standard_maennlich.webp', 0],
  ['MAS-02', 'maskottchen', 'Widder-Plüschtier weiblich – Standard', 'Maskottchen/MAS-02_Standard_weiblich.webp', 0],
  ['MAS-03', 'maskottchen', 'Widder-Plüschtier männlich – Frühling', 'Maskottchen/MAS-03_Fruehling_maennlich.webp', 0],
  ['MAS-04', 'maskottchen', 'Widder-Plüschtier weiblich – Frühling', 'Maskottchen/MAS-04_Fruehling_weiblich.webp', 0],
  ['MAS-05', 'maskottchen', 'Widder-Plüschtier männlich – Ostern', 'Maskottchen/MAS-05_Ostern_maennlich.webp', 0],
  ['MAS-06', 'maskottchen', 'Widder-Plüschtier weiblich – Ostern', 'Maskottchen/MAS-06_Ostern_weiblich.webp', 0],
  ['MAS-07', 'maskottchen', 'Widder-Plüschtier männlich – Sommer', 'Maskottchen/MAS-07_Sommer_maennlich.webp', 0],
  ['MAS-08', 'maskottchen', 'Widder-Plüschtier weiblich – Sommer', 'Maskottchen/MAS-08_Sommer_weiblich.webp', 0],
  ['MAS-09', 'maskottchen', 'Widder-Plüschtier männlich – Herbst', 'Maskottchen/MAS-09_Herbst_maennlich.webp', 0],
  ['MAS-10', 'maskottchen', 'Widder-Plüschtier weiblich – Herbst', 'Maskottchen/MAS-10_Herbst_weiblich.webp', 0],
  ['MAS-11', 'maskottchen', 'Widder-Plüschtier männlich – Winter', 'Maskottchen/MAS-11_Winter_maennlich.webp', 0],
  ['MAS-12', 'maskottchen', 'Widder-Plüschtier weiblich – Winter', 'Maskottchen/MAS-12_Winter_weiblich.webp', 0],
  ['MAS-13', 'maskottchen', 'Widder-Plüschtier männlich – Weihnachten', 'Maskottchen/MAS-13_Weihnachten_maennlich.webp', 0],
  ['MAS-14', 'maskottchen', 'Widder-Plüschtier weiblich – Weihnachten', 'Maskottchen/MAS-14_Weihnachten_weiblich.webp', 0]
].map(([id, edition, name, bild, wappen]) => ({ id, edition, name, bild: SHOP_BILD + 'produkte/' + bild, wappen: !!wappen }));

// Komplettpakete: den Umfang legt Basti noch fest; die Bilder sind stimmungsvolle Motive, keine Stückliste.
const SHOP_KOLLEKTIONEN = [
  ['KOL-01', 'standard', 'Standard – Kollektion', 'KOL-01_Standard.webp'],
  ['KOL-02', 'fruehling', 'Frühling – Kollektion', 'KOL-02_Fruehling.webp'],
  ['KOL-03', 'ostern', 'Ostern – Kollektion', 'KOL-03_Ostern.webp'],
  ['KOL-04', 'sommer', 'Sommer – Kollektion', 'KOL-04_Sommer.webp'],
  ['KOL-05', 'herbst', 'Herbst – Kollektion', 'KOL-05_Herbst.webp'],
  ['KOL-06', 'winter', 'Winter – Kollektion', 'KOL-06_Winter.webp'],
  ['KOL-07', 'weihnachten', 'Weihnachten – Kollektion', 'KOL-07_Weihnachten.webp'],
  ['KOL-08', 'japan', 'Japan / Sakura – Kollektion', 'KOL-08_Japan_Sakura.webp'],
  ['KOL-09', 'anime', 'Anime / RAM SPIKE – Kollektion', 'KOL-09_Anime_RAM_SPIKE.webp'],
  ['KOL-10', 'maskottchen', 'Maskottchen – Kollektion', 'KOL-10_Maskottchen.webp']
].map(([id, edition, name, bild]) => ({ id, edition, name, bild: SHOP_BILD + 'kollektionen/' + bild }));

const shopEdition = (k) => SHOP_EDITIONEN.find((e) => e[0] === k);
function shopIntern(b) { return hatRolle(b, 'obmann') || hatRolle(b, 'kassier'); }   // 0.9.94: nach Rolle, der Shop liegt nur noch in den Ansichten Mitglied und Fan

function shopHinweis() {
  return `<section class="karte fs-pin" id="fsHinweis" role="note">
      <p class="fs-pin-kopf"><span aria-hidden="true">📌</span> <strong>Der Fanshop ist in Arbeit</strong></p>
      <p>Bestellen ist noch nicht möglich, die Bilder sind Entwürfe.</p>
    </section>`;
}

// ── 0.9.99: Wunschliste ──
let shopWuensche = null;       // { wem, art, artikel | kinder } – gilt nur für den Zugang (und das gewählte Kind), für den geladen wurde
const shopWem = () => (benutzer ? [benutzer.email, benutzer.mitgliedsId, kindAktiv(benutzer), benutzer.shopArt].join('|') : '');
const shopWunschStand = () => (shopWuensche && shopWuensche.wem === shopWem() ? shopWuensche : null);
const SHOP_HERZ = '<svg class="fs-herz" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 20.5S3.5 15.4 3.5 9.3A4.8 4.8 0 0 1 12 6.4a4.8 4.8 0 0 1 8.5 2.9c0 6.1-8.5 11.2-8.5 11.2z"/></svg>';

/** 'kauf' | 'eltern' (Freigabe durch den Obmann fehlt noch) | 'wunsch' – was der Server zuletzt gesagt hat. */
const shopArtJetzt = () => (shopWunschStand() || benutzer || {}).art || (benutzer && benutzer.shopArt) || '';

/** Warenkorb: grau, solange der Shop in Arbeit ist. 0.9.102: Mama und Papa bitten mit dem ersten Tipp den Obmann um die Freigabe. */
function shopKorbKnopf(klasse) {
  const s = shopWunschStand(), fragen = shopArtJetzt() === 'eltern' && !!s && !s.freigabe;
  return `<button type="button" class="pb-knopf fs-korb${klasse}"${fragen ? ' data-freigabe' : ' disabled aria-disabled="true"'}>In den Warenkorb</button>`;
}
/** Hinweis zur Freigabe, '' wenn nichts zu sagen ist. */
function shopFreigabeHinweis() {
  const s = shopWunschStand();
  if (!s || s.art !== 'eltern' || !s.freigabe) return '';
  return `<p class="fs-freigabe" role="status">${s.freigabe === 'offen' ? 'Der Obmann bestätigt dich noch. Danach kannst du einkaufen, das ist nur einmal nötig.' : 'Der Obmann hat dich nicht freigegeben. Bitte melde dich direkt bei ihm.'}</p>`;
}
function shopFreigabeBinden(f) {
  f.querySelectorAll('[data-freigabe]').forEach((k) => k.addEventListener('click', () => shopSenden('shopFreigabe', {}, k, f.querySelector('.meldung'))));
}

/** Knopf im Artikel: Kinder → Wunschliste, alle anderen → Warenkorb. */
function shopKaufKnopf(id) {
  if (shopArtJetzt() !== 'wunsch') return shopKorbKnopf(' fs-korb-gross') + shopFreigabeHinweis() + '<p class="meldung" role="status" aria-live="polite"></p>';
  const s = shopWunschStand(), drauf = !!s && (s.artikel || []).includes(id);
  return `<button type="button" class="pb-knopf fs-korb-gross fs-wunsch${drauf ? ' pb-knopf-umriss' : ''}" data-wunsch="${esc(id)}" aria-pressed="${drauf}">${SHOP_HERZ}<span>${drauf ? 'Von der Wunschliste nehmen' : 'Auf die Wunschliste'}</span></button>
    <p class="meldung" role="status" aria-live="polite"></p>`;
}

function shopWunschZeile(id, kind) {
  const a = SHOP_ARTIKEL.find((x) => x.id === id);
  if (!a) return '';   // Artikel gibt es nicht mehr
  return `<li class="fs-wz"><button type="button" class="fs-wz-bild" data-wz="${esc(id)}" aria-label="${esc(a.name)} ansehen"><img src="${esc(a.bild)}" alt="" width="64" height="64" loading="lazy"></button>
      <div class="fs-wz-text"><strong>${esc(a.name)}</strong><span class="hinweis klein">${esc(shopEdition(a.edition)[1])}</span>
      ${kind ? shopKorbKnopf('') : ''}</div>
      <button type="button" class="knopf-mini fs-wz-weg" data-weg="${esc(id)}" data-kind="${esc(kind || '')}" aria-label="${esc(a.name)} von der Wunschliste nehmen">✕</button></li>`;
}

/** Karte im Fanshop: beim Kind die eigene Liste, bei Mama/Papa je Kind eine. */
function shopWunschHtml() {
  const s = shopWunschStand();
  if (!s) return '';
  if (s.art === 'wunsch') {
    const l = s.artikel.map((id) => shopWunschZeile(id)).join('');
    return `<h2>Meine Wunschliste</h2>${l ? `<ul class="fs-wl">${l}</ul>` : '<p class="hinweis">Noch leer. Tipp auf einen Artikel und dann auf „Auf die Wunschliste“.</p>'}
      <p class="hinweis klein">Mama oder Papa sehen deine Wünsche in ihrem Fanshop und können sie für dich kaufen. Selbst kaufen kannst du ab 16 mit eigener E-Mail-Adresse.</p>`;
  }
  const listen = s.kinder.map((k) => [k, k.artikel.map((id) => shopWunschZeile(id, k.id)).join('')]).filter((x) => x[1])
    .map(([k, l]) => `<h2><span>Wunschliste von</span> <span data-nicht-uebersetzen>${esc(k.vorname)}</span></h2><ul class="fs-wl">${l}</ul>`).join('');
  return listen && listen + shopFreigabeHinweis();
}

function shopWunschZeichnen() {
  const f = $('fsWunsch');
  if (!f) return;
  f.innerHTML = shopWunschHtml() + '<p class="meldung" role="status" aria-live="polite"></p>';
  f.hidden = !shopWunschHtml();
  shopFreigabeBinden(f);
  f.querySelectorAll('[data-wz]').forEach((k) => k.addEventListener('click', () => shopDetail(k.dataset.wz)));
  f.querySelectorAll('[data-weg]').forEach((k) => k.addEventListener('click', () => shopWunschSetzen(k.dataset.weg, false, k.dataset.kind, k, f.querySelector('.meldung'))));
}

function shopWunschUebernehmen(r, wem) {
  if (wem !== shopWem()) return;   // inzwischen anderes Kind oder anderer Zugang
  shopWuensche = Object.assign({ artikel: [], kinder: [] }, r, { wem });
  shopWunschZeichnen();
  document.querySelectorAll('dialog.fs-dialog .fs-kaufen').forEach((f) => shopWunschKnopfNeu(f.closest('dialog'), f.dataset.artikel));
}

async function shopWunschLaden() {
  shopWunschZeichnen();   // was schon da ist, sofort
  if (!benutzer || !['wunsch', 'kauf', 'eltern'].includes(benutzer.shopArt)) return;
  const wem = shopWem(), r = await api('wunschliste', { token: lesen(SPEICHER.token) });
  if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
  if (r.ok) shopWunschUebernehmen(r, wem);
  else if (wem === shopWem() && !shopWunschStand() && $('fsWunsch')) {
    $('fsWunsch').hidden = false;
    $('fsWunsch').innerHTML = `<h2>Wunschliste</h2><p class="meldung fehler" role="status">${esc(r.text || 'Die Wunschliste konnte nicht geladen werden.')}</p>`;
  }
}

/** Speichern; der Knopf ist solange gesperrt, ein Fehler steht daneben. */
const shopWunschSetzen = (artikel, an, kind, knopf, m) => shopSenden('wunschSetzen', { artikel, an, kind: kind || '' }, knopf, m);
async function shopSenden(aktion, daten, knopf, m) {
  const wem = shopWem();
  knopf.disabled = true;
  if (m) { m.classList.remove('fehler'); m.textContent = 'Einen Moment …'; }
  const r = await api(aktion, Object.assign({ token: lesen(SPEICHER.token) }, daten));
  if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
  knopf.disabled = false;
  if (m) { m.textContent = r.ok ? '' : r.text || 'Das hat nicht geklappt. Bitte nochmals versuchen.'; m.classList.toggle('fehler', !r.ok); }
  if (r.ok) shopWunschUebernehmen(r, wem);
}

/** Knopf im offenen Artikel nach dem Speichern neu zeichnen und wieder verbinden. */
function shopWunschKnopfNeu(d, id) {
  const f = d.querySelector('.fs-kaufen');
  if (!f) return;
  const hatte = f.contains(document.activeElement);
  f.innerHTML = shopKaufKnopf(id);
  shopFreigabeBinden(f);
  const k = f.querySelector('[data-wunsch]');
  if (!k) return;
  k.addEventListener('click', () => shopWunschSetzen(id, k.getAttribute('aria-pressed') !== 'true', '', k, f.querySelector('.meldung')));
  if (hatte) k.focus();
}

function shopArtikelHtml(a) {
  return `<article class="fs-artikel" data-artikel="${esc(a.id)}">
        <button type="button" class="fs-oeffnen" data-artikel="${esc(a.id)}" aria-label="${esc(a.name)} ansehen"><img src="${esc(a.bild)}" alt="${esc(a.name)}" width="510" height="510" loading="lazy" decoding="async"></button>
        <div class="fs-text"><h3>${esc(a.name)}</h3></div>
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

/** 0.9.86: Auswahlfeld statt zehn Reitern. */
function shopWahlHtml(seite) {
  return `<section class="karte fs-wahl"><label>Edition <select id="shopWahl">${SHOP_REITER.map(([k, n]) => `<option value="${k}"${k === seite ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label></section>`;
}

/** Seite einer Edition; „Sonder-Editionen“ hat zwei Unterreiter. */
function seiteShop(reiter) {
  const editionen = SHOP_EDITIONEN.filter((e) => e[3] === reiter);
  let k = editionen[0][0];
  if (editionen.length > 1) {
    const w = seitenZusatz || lesen('usce.shop.sonder');
    if (editionen.some((e) => e[0] === w)) k = w;
  }
  return `${shopHinweis()}${shopWahlHtml(reiter)}
    <section class="karte" id="fsWunsch" hidden></section>
    ${editionen.length > 1 ? `<div class="fs-filter" id="fsUnter" role="tablist" aria-label="Sonder-Edition wählen">${editionen.map((e) => `<button type="button" role="tab" data-edition="${e[0]}" class="${e[0] === k ? 'aktiv' : ''}" aria-selected="${e[0] === k}">${esc(e[1])}</button>`).join('')}</div>` : ''}
    ${shopEditionHtml(k)}`;
}

// 0.9.52 (Basti 22.12.): Fenster „in Arbeit“ bei jedem Öffnen des Fanshops – nicht beim Wechsel zwischen den Editionen
let shopOffen = false;
const istShopReiter = (h) => SHOP_REITER.some((r) => r[0] === String(h).replace(/^#/, '').split('/')[0]);
window.addEventListener('hashchange', () => {
  if (istShopReiter(location.hash)) return;
  shopOffen = false;
  document.querySelectorAll('dialog.fs-dialog').forEach((d) => { d.close(); d.remove(); });
});
function shopInArbeit() {
  if (shopOffen) return;
  shopOffen = true;
  if (document.body.classList.contains('tour-laeuft')) return;   // die Tour erklärt den Hinweis selbst
  shopDialog('fs-arbeit', `<h2>🚧 Der Fanshop ist in Arbeit</h2>
    <p>Du siehst schon vorab, was wir planen. Artikel und Bilder sind Entwürfe und können sich noch ändern.</p>
    <p>Bestellen ist noch nicht möglich.</p>`, 'Alles klar');
}

function shopLaden() {
  shopInArbeit();
  shopWunschLaden();
  document.querySelectorAll('#fsUnter button').forEach((k) => k.addEventListener('click', () => {
    schreiben('usce.shop.sonder', k.dataset.edition);
    if (seitenZusatz) location.hash = '#shop-sonder'; else seiteZeichnen();
  }));
  document.querySelectorAll('#fsRaster .fs-oeffnen').forEach((k) => k.addEventListener('click', () => shopDetail(k.dataset.artikel)));
}

function seiteKollektionen() {
  return `${shopHinweis()}${shopWahlHtml('kollektionen')}
    <section class="karte"><h2>Kollektionen</h2>
      <p class="hinweis klein">Komplettpakete je Edition. Der Umfang steht noch nicht fest – die Bilder zeigen die Stimmung, nicht den genauen Inhalt.</p></section>
    <div class="fs-kollektionen" id="fkBilder">${SHOP_KOLLEKTIONEN.map((x) => {
    const e = shopEdition(x.edition);
    return `<article class="fs-artikel fs-kollektion" id="koll-${esc(x.edition)}">
        <button type="button" class="fs-oeffnen" data-koll="${esc(x.id)}" aria-label="${esc(e[1])} – Kollektion vergrößern"><img src="${esc(x.bild)}" alt="Kollektion ${esc(e[1])}" width="960" height="640" loading="lazy" decoding="async"></button>
        <div class="fs-text"><h3>${esc(e[1])}</h3>
          <a class="pb-knopf pb-knopf-umriss fs-weiter" href="#${e[3]}${e[3] === 'shop-sonder' ? '/' + e[0] : ''}">Einzelteile ansehen</a></div></article>`;
  }).join('')}</div>`;
}

function kollektionenLaden() {
  shopInArbeit();
  document.querySelectorAll('#fkBilder .fs-oeffnen').forEach((k) => k.addEventListener('click', () => {
    const x = SHOP_KOLLEKTIONEN.find((y) => y.id === k.dataset.koll);
    shopDialog('fs-gross', `<img src="${esc(x.bild)}" alt="Kollektion ${esc(shopEdition(x.edition)[1])}"><h2>${esc(shopEdition(x.edition)[1])} – Kollektion</h2>
      <p class="hinweis klein">Stimmungsbild – das Paket kann mehr oder weniger Artikel enthalten.</p>`);
  }));
  const ziel = seitenZusatz && $('koll-' + seitenZusatz);
  if (ziel) requestAnimationFrame(() => ziel.scrollIntoView({ block: 'center' }));
}

function shopDialog(klasse, inhalt, knopf) {
  const d = document.createElement('dialog');
  d.className = 'fs-dialog ' + klasse;
  d.innerHTML = inhalt + '<button type="button" class="pb-knopf pb-knopf-leise fs-zu" data-zu>' + (knopf || 'Schließen') + '</button>';
  document.body.appendChild(d);
  const zu = () => { d.close(); d.remove(); };
  d.querySelector('[data-zu]').addEventListener('click', zu);
  d.addEventListener('click', (e) => { if (e.target === d) zu(); });
  d.addEventListener('cancel', () => d.remove());
  d.showModal();
  return d;
}

function shopDetail(id) {
  const a = SHOP_ARTIKEL.find((x) => x.id === id);
  if (!a) return;
  const intern = shopIntern(benutzer);
  const d = shopDialog('', `<div class="fs-dialog-bild"><img src="${esc(a.bild)}" alt="${esc(a.name)}"></div>
    <h2>${esc(a.name)}</h2>
    <p class="fs-kat">${esc(shopEdition(a.edition)[1])} · Art.-Nr. ${esc(a.id)}</p>
    ${intern && a.wappen ? '<p class="hinweis klein">Nur Obmann/Kassier: Wappen höchstens 12 × 12 cm, empfohlen 8–10 cm links auf der Brust (Shorts 5–7 cm).</p>' : ''}
    <div class="fs-kaufen" data-artikel="${esc(a.id)}">${shopKaufKnopf(a.id)}</div>
    <p class="hinweis klein">${shopArtJetzt() === 'wunsch' ? 'Mama oder Papa sehen deine Wünsche in ihrem Fanshop.' : 'Bestellen ist noch nicht möglich – der Fanshop ist in Arbeit.'}</p>`);
  shopWunschKnopfNeu(d, a.id);
}
