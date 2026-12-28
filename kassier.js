// USCE Vereinsapp – Seite kassier.html (0.9.129): Der Kassier bestätigt eine PRAE-Überweisung über den Link aus der Mail.
'use strict';
(() => {
  const el = (id) => document.getElementById(id);
  const link = location.hash.slice(1);

  async function senden(aktion) {
    try {
      const r = await fetch(window.USCE_CONFIG.apiUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ aktion, link }), redirect: 'follow' });
      return await r.json();
    } catch (e) { return { ok: false, text: 'Keine Verbindung zum Server. Bitte die Seite neu laden.' }; }
  }
  const melden = (text, gut) => { el('meldung').textContent = text; el('meldung').className = gut ? 'gut' : 'schlecht'; };

  el('knopf').addEventListener('click', async () => {
    el('knopf').disabled = true; el('knopf').textContent = 'Wird gespeichert …';
    const r = await senden('kassierErledigt');
    if (r.ok) { el('knopf').hidden = true; melden(r.text, true); return; }
    el('knopf').disabled = false; el('knopf').textContent = 'Überweisung erledigt';
    melden(r.text || 'Das hat nicht geklappt.', false);
  });

  (async () => {
    if (!/^[a-f0-9]{32,}$/i.test(link)) { el('info').textContent = ''; melden('Dieser Link ist ungültig oder abgelaufen.', false); return; }
    const r = await senden('kassierInfo');
    if (!r.ok) { el('info').textContent = ''; melden(r.text || 'Das hat nicht geklappt.', false); return; }
    el('info').textContent = `${r.name} · ${r.titel} · Betrag: ${r.summe}`;
    if (r.erledigt) melden(`✓ Bereits als überwiesen bestätigt (${r.erledigt}).`, true); else el('knopf').hidden = false;
  })();
})();
