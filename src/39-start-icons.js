/* =====================================================================
   Start: Verknüpfungen als eine Icon-Leiste (Variante B) statt sechs Zeilen-Knöpfen.
   Die alten Knöpfe (#go-stat, #btn-wrap-preview, #go-akku, #go-prov, #go-badges, #kb-card/#go-kb) bleiben versteckt im DOM –
   ihre Klick-Logik und die Untertitel (*-n) werden weiter gepflegt; die Leiste übernimmt Symbol, ruft .click() auf und liest
   Kurzwerte aus den Untertiteln (Akku x/100, Abzeichen x/y, offene Mängel als roter Zähler).
   ===================================================================== */
const SI_ITEMS = [
  { id: 'go-stat', lab: () => 'Daten' },
  { id: 'btn-wrap-preview', lab: () => 'Rückblick' },
  { id: 'go-akku', n: 'go-akku-n', lab: (t) => (t.match(/(\d+)\s*\/\s*100/) || [])[0]?.replace(/\s/g, '') || 'Akku' },
  { fn: () => lzOpen(), name: 'Ladezeit-Rechner', lab: () => 'Ladezeit', svg: '<svg class="w-6 h-6 text-emerald-500" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13.5" r="7.5"/><path d="M10 2.5h4M12 2.5v3.5M18.5 6.5l1.3-1.3"/><path d="M12.9 9.5l-2.3 4h2.8l-2.3 4"/></svg>' },   // ersetzt „Anbieter“ (src/45)
  { id: 'go-badges', n: 'go-badges-n', lab: (t) => { const m = t.match(/(\d+)\s*von\s*(\d+)/); return m ? m[1] + '/' + m[2] : 'Abzeichen'; } },
  { id: 'go-kb', n: 'go-kb-n', lab: () => 'Wissen', badge: (t) => +((t.match(/(\d+)\s*offene/) || [])[1] || 0) },
];
function startIcons() {
  const box = $('start-icons'); if (!box) return;
  box.innerHTML = SI_ITEMS.map((x, i) => {
    const b = x.id ? $(x.id) : null; if (!b && !x.fn) return '';
    const svg = x.svg || (b.querySelector('svg') || {}).outerHTML || '', t = x.n ? ($(x.n) || {}).textContent || '' : '', bd = x.badge ? x.badge(t) : 0;
    const name = x.name || (b.querySelector('span') || b).textContent.split('·')[0].trim();
    return `<button type="button" data-si="${i}" class="relative flex w-[54px] flex-col items-center gap-1.5 active:scale-95 transition" aria-label="${esc(name + (t ? ' ' + t : ''))}">
      <span class="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 [&>svg]:!h-[22px] [&>svg]:!w-[22px]">${svg}</span>
      ${bd ? `<span class="absolute -top-0.5 right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-extrabold text-white">${bd}</span>` : ''}
      <span class="max-w-full truncate text-[10.5px] text-slate-600 dark:text-slate-300 tabular-nums">${esc(x.lab(t))}</span></button>`;
  }).join('');
}
$('start-icons').addEventListener('click', (e) => { const b = e.target.closest('[data-si]'); if (!b) return; const x = SI_ITEMS[+b.dataset.si]; if (x.fn) x.fn(); else $(x.id)?.click(); });
{ let tm; const mo = new MutationObserver(() => { clearTimeout(tm); tm = setTimeout(startIcons, 50); });
  SI_ITEMS.forEach(x => { const n = x.n && $(x.n); if (n) mo.observe(n, { childList: true, characterData: true, subtree: true }); });
  startIcons();
}
