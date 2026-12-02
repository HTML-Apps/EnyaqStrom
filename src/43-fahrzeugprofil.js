/* =====================================================================
   Fahrzeugprofil in der Oberfläche: Kurzname (Enyaq/Epiq/Elroq) in Texten mit [data-car-short], Ausstattung (Datenblatt des Enyaq, src/13 AUSST)
   nur beim Enyaq (Klasse html.car-ne blendet Knopf + Reiter aus). Läuft beim Start, beim Öffnen einer Ansicht und nach Wechsel des Fahrzeugtyps.
   ===================================================================== */
function carUi() {
  document.documentElement.classList.toggle('car-ne', carGrp() !== 'enyaq');
  const n = carShort(); document.querySelectorAll('[data-car-short]').forEach(e => { if (e.textContent !== n) e.textContent = n; });
  if (carGrp() !== 'enyaq' && !$('dp-ausst').classList.contains('hidden')) try { document.querySelector('[data-dp="stat"]').click(); } catch (e) { }
}
carUi();
{ const o = showView; showView = function () { const r = o.apply(this, arguments); try { carUi(); } catch (e) { } return r; }; }
document.addEventListener('change', (e) => { if (e.target && (e.target.id === 'set-car' || e.target.id === 'set-model')) setTimeout(() => { try { carUi(); } catch (x) { } }, 50); });
window.addEventListener('storage', (e) => { if (e.key === KEY_SETTINGS) try { carUi(); } catch (x) { } });
{ const prev = window.onCloudPrefs; window.onCloudPrefs = function () { const r = prev && prev.apply(this, arguments); setTimeout(() => { try { carUi(); } catch (e) { } }, 0); return r; }; }
