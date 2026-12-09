/* =====================================================================
   Vorschau der Startseite für Themen- und Wetterbilder (Variante A „Bottom-Sheet“)
   Einstellungen › Startseite › Themen-Bilder: Vorschaubild antippen (`[data-thpv]`, src/47) → `thpOpen(id)`.
   Sheet `#thp-ov` (per JS): Miniatur des echten Start-Kopfs – Kopfzeile, Kennzahlen (#hero-stats) und Hinweiszeile (#hero-rem-wrap)
   werden geklont (ohne IDs), Hintergrund = aktuelles #hero-bg (eigene Farbe), erstes Bild = gewähltes Thema/Wetter.
   Wischen bzw. ‹ › blättert durch alle Bilder (Themen in Listen-Reihenfolge, dann Wetter nach Rang, zuletzt „Normal“).
   Schließen: ✕, Tipp daneben, Esc, Zurück-Taste (history.pushState).
   ===================================================================== */
const THP_W = 390;   // Breite der echten Startseite am Handy (Miniatur wird darauf skaliert)
let thpIdx = 0, thpList = [];
function thpItems() {
  const th = heroThCfg().filter(t => t.src).sort((x, y) => heroSortKey(x).localeCompare(heroSortKey(y)))
    .map(t => ({ id: t.id, name: t.name, sub: t.rule ? HERO_RULES[t.rule].txt() : mdTxt(t.from) + ' – ' + mdTxt(t.to), img: t, kind: 'Thema' }));
  const wx = HERO_WX.map(w => ({ id: w.id, rank: w.rank, name: w.name, sub: w.desc.replace(/^automatisch /, ''), img: w }))
    .concat([{ id: 'snow', rank: 4, name: 'Schnee & Eis', sub: 'bei DWD-Warnung Glätte, Glatteis oder Schnee', img: HERO_SNOW1 },
      { id: 'rain', rank: 7, name: 'Regen', sub: 'bei Regen ab 1 mm', img: HERO_RAIN }])
    .sort((a, b) => a.rank - b.rank).map(x => ({ ...x, kind: 'Wetter' }));
  return th.concat(wx, [{ id: 'normal', name: 'Normal', sub: 'sonst – dein erstes Bild', img: HERO_IMGS[0], kind: 'Standard' }]);
}
function thpClone(el) {
  if (!el) return '';
  const c = el.cloneNode(true); c.removeAttribute('id'); c.querySelectorAll('[id]').forEach(x => x.removeAttribute('id'));
  c.querySelectorAll('button').forEach(x => x.setAttribute('tabindex', '-1'));
  return c.outerHTML;
}
function thpFrameHtml(it) {
  const hb = $('hero-bg'), bg = (hb && hb.style.background) || '#0b2f8a', top = $('btn-nav') && $('btn-nav').closest('.justify-between');
  return `<div class="thp-inner relative overflow-hidden text-white" style="width:${THP_W}px;padding:0 12px 14px;background:${bg};background-size:100% 620px;background-repeat:no-repeat;background-color:#000">
    <div class="pointer-events-none">${thpClone(top)}${thpClone($('hero-stats'))}</div>
    <div class="relative -mx-3" style="height:${Math.round(Math.min(340, Math.max(230, THP_W * 0.64)))}px;margin-top:3px"><img src="${it.img.src}" alt="${esc(it.name)}" class="absolute inset-0 h-full w-full object-contain" style="object-position:50% 100%"></div>
    <div class="pointer-events-none">${thpClone($('hero-rem-wrap'))}</div></div>`;
}
function thpRender() {
  const it = thpList[thpIdx]; if (!it) return;
  $('thp-k').textContent = 'Vorschau Start · ' + it.kind; $('thp-n').textContent = it.name; $('thp-s').textContent = it.sub;
  const box = $('thp-frame'); box.innerHTML = thpFrameHtml(it);
  const inner = box.firstElementChild, w = box.clientWidth, sc = Math.min(1, w / THP_W);
  inner.style.transform = 'scale(' + sc + ')'; inner.style.transformOrigin = '0 0';
  box.style.height = Math.round(inner.offsetHeight * sc) + 'px';
  $('thp-dots').innerHTML = thpList.map((x, i) => `<span class="h-1.5 rounded-full ${i === thpIdx ? 'w-4 bg-emerald-500' : 'w-1.5 bg-slate-300 dark:bg-slate-700'}"></span>`).join('');
  $('thp-c').textContent = (thpIdx + 1) + ' / ' + thpList.length;
}
function thpGo(d) { thpIdx = (thpIdx + d + thpList.length) % thpList.length; thpRender(); }
function thpBuild() {
  if ($('thp-ov')) return;
  const ov = document.createElement('div'); ov.id = 'thp-ov'; ov.className = 'hidden fixed inset-0 z-[76]';
  ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'thp-n');
  ov.innerHTML = `<div data-thpx class="absolute inset-0 bg-black/60"></div>
  <div class="absolute inset-x-0 bottom-0 mx-auto max-w-xl rounded-t-[26px] border-t border-slate-200 bg-white px-4 pt-2.5 shadow-2xl dark:border-slate-700 dark:bg-slate-900" style="padding-bottom:calc(16px + env(safe-area-inset-bottom))">
    <div class="mx-auto h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-600"></div>
    <div class="mt-2.5 flex items-start gap-3"><div class="min-w-0 flex-1">
      <p id="thp-k" class="text-[11px] font-extrabold uppercase tracking-[.14em] text-emerald-600 dark:text-emerald-400"></p>
      <p id="thp-n" class="text-base font-bold text-slate-900 dark:text-white"></p><p id="thp-s" class="truncate text-xs text-slate-500 dark:text-slate-400"></p></div>
      <button type="button" data-thpx aria-label="Schließen" class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">✕</button></div>
    <div id="thp-frame" class="relative mt-3 overflow-hidden rounded-[22px] bg-black shadow-lg touch-pan-y select-none"></div>
    <div class="mt-3 flex items-center justify-between gap-2">
      <button type="button" data-thpd="-1" aria-label="Vorheriges Bild" class="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-xl text-slate-700 dark:bg-slate-800 dark:text-slate-200">‹</button>
      <div class="min-w-0 text-center"><div id="thp-dots" class="flex flex-wrap items-center justify-center gap-1"></div><p id="thp-c" class="mt-1 text-[11px] text-slate-500 dark:text-slate-400"></p></div>
      <button type="button" data-thpd="1" aria-label="Nächstes Bild" class="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-xl text-slate-700 dark:bg-slate-800 dark:text-slate-200">›</button></div>
  </div>`;
  document.body.appendChild(ov);
  ov.addEventListener('click', (e) => { if (e.target.closest('[data-thpx]')) return thpClose(); const d = e.target.closest('[data-thpd]'); if (d) thpGo(+d.dataset.thpd); });
  const fr = $('thp-frame'); let x0 = null, y0 = 0;
  fr.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; });
  fr.addEventListener('pointerup', (e) => { if (x0 == null) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null; if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) thpGo(dx < 0 ? 1 : -1); });
  fr.addEventListener('pointercancel', () => { x0 = null; });
  document.addEventListener('keydown', (e) => { if (ov.classList.contains('hidden')) return; if (e.key === 'Escape') thpClose(); else if (e.key === 'ArrowRight') thpGo(1); else if (e.key === 'ArrowLeft') thpGo(-1); });
  window.addEventListener('popstate', () => { if (!ov.classList.contains('hidden')) thpClose(true); });
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (!ov.classList.contains('hidden')) thpRender(); }, 80); });
}
/* Standard-Bilder des Karussells (Einstellungen › Startseite › Bilder-Karussell, `[data-thpc]` in src/33) in der eigenen Reihenfolge */
function thpCarItems() {
  const n = (() => { try { return carAutoN(); } catch (e) { return 6; } })();
  return carOrdApply(carOrdBase()).filter(m => m.src).map((m, i) => ({ id: String(m.name), name: (i + 1) + '. ' + carOrdLabel(m, i), sub: i === 0 ? 'erstes Bild auf Start' : i < n ? 'wechselt automatisch' : 'nur per Wischen', img: m, kind: 'Karussell' }));
}
function thpOpen(id, car) {
  thpBuild(); thpList = car ? thpCarItems() : thpItems(); thpIdx = Math.max(0, thpList.findIndex(x => x.id === id));
  $('thp-ov').classList.remove('hidden'); document.documentElement.style.overflow = 'hidden';
  try { history.pushState({ thp: 1 }, ''); } catch (e) { }
  thpRender(); setTimeout(() => { try { $('thp-ov').querySelector('[data-thpd="1"]').focus({ preventScroll: true }); } catch (e) { } }, 50);
}
function thpClose(fromPop) {
  const ov = $('thp-ov'); if (!ov || ov.classList.contains('hidden')) return;
  ov.classList.add('hidden'); document.documentElement.style.overflow = '';
  if (!fromPop) try { if (history.state && history.state.thp) history.back(); } catch (e) { }
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-thpv]'); if (b) { e.preventDefault(); return thpOpen(b.dataset.thpv); }
  const c = e.target.closest('[data-thpc]'); if (c) { e.preventDefault(); thpOpen(c.dataset.thpc, true); } });
