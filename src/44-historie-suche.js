/* =====================================================================
   Historie-Suche: Lupe `#hs-btn` neben ✎ öffnet ein schwebendes Fenster `#hs-pop` (Variante A der Knopf-Entwürfe; Liste dahinter abgedunkelt
   und schon beim Tippen gefiltert, „Anzeigen“/Enter/Tipp daneben schließt). Danach Chip `#hs-chip` unter den Filtern (✕ hebt auf) und
   Trefferzahl `#hs-badge` an der Lupe. Nicht bei Fahrten, nicht im Bearbeiten-Modus.
   Filtert live die sichtbaren Karten (Ladungen + Kosten) über deren Text (Titel, Notiz, Ort/Anbieter, Kategorie, Betrag, Datum) –
   mehrere Wörter = alle müssen vorkommen, Groß/klein und ä/ae egal. Treffer gelb markiert (<mark class="hs-m">).
   Zeitraum-Chips (Alle / laufendes Jahr / 90 Tage) wirken auch ohne Suchbegriff. Zeile mit Anzahl, Summe, Ø (Kosten: amount, Ladungen: cost).
   Suchbegriff je Sitzung (nicht gespeichert), Zeitraum je Gerät `enyaq.hsPer`.
   ===================================================================== */
let hsQ = '';
const hsPer = () => load('enyaq.hsPer', 'all');
const hsNorm = (s) => String(s || '').toLowerCase().replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss').replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u').replace(/\s+/g, ' ');
(function hsBuild() {
  const f = $('hist-filter'); if (!f || $('hs-pop')) return;
  const y = new Date().getFullYear();
  /* Knopf neben ✎ (mit Trefferzahl), Chip unter den Filtern, schwebendes Fenster */
  $('btn-edit').insertAdjacentHTML('beforebegin', `<button id="hs-btn" type="button" aria-label="Historie durchsuchen" title="Suchen" class="relative inline-flex items-center justify-center w-10 h-10 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-100 active:scale-95 transition">
    <svg class="h-[22px] w-[22px]" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path stroke-linecap="round" d="m20 20-3.5-3.5"/></svg>
    <span id="hs-badge" class="hidden absolute -right-1.5 -top-1.5 min-w-[18px] h-[18px] rounded-full bg-amber-500 px-1 text-[10.5px] font-extrabold leading-[18px] text-slate-950 tabular-nums"></span></button>`);
  f.insertAdjacentHTML('afterend', `<div id="hs-chip" class="hidden"><span class="inline-flex max-w-full items-center gap-1.5 rounded-full bg-sky-100 py-1.5 pl-3 pr-1.5 text-[13px] font-semibold text-sky-900 dark:bg-sky-900/70 dark:text-sky-100">
    <button id="hs-chip-open" type="button" class="min-w-0 truncate text-left"></button><button id="hs-chip-x" type="button" aria-label="Suche aufheben" class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/70 text-xs dark:bg-slate-950/50">✕</button></span></div>`);
  document.body.insertAdjacentHTML('beforeend', `<div id="hs-pop" class="hidden fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Historie durchsuchen">
    <div id="hs-bd" class="absolute inset-0 bg-slate-950/55"></div>
    <div id="hs-panel" class="absolute rounded-[22px] border border-slate-200 bg-white p-3 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
      <span id="hs-arrow" class="hidden absolute -top-[8px] h-3.5 w-3.5 rotate-45 border-l border-t border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900" aria-hidden="true"></span>
      <div class="relative"><svg class="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path stroke-linecap="round" d="m20 20-3.5-3.5"/></svg>
        <input id="hs-q" type="search" inputmode="search" autocomplete="off" enterkeyhint="search" placeholder="Suchen – z. B. SB-Wäsche, Ionity, 6,00" aria-label="Suchbegriff"
          class="w-full rounded-xl border-2 border-sky-500 bg-slate-50 py-2.5 pl-10 pr-10 text-[15px] text-slate-900 placeholder-slate-400 focus:outline-none dark:bg-slate-800 dark:text-slate-100 [&::-webkit-search-cancel-button]:hidden">
        <button id="hs-clear" type="button" aria-label="Suchbegriff löschen" class="hidden absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-200">✕</button></div>
      <div id="hs-per" class="mt-2 flex gap-1.5 text-xs font-semibold">${[['all', 'Alle Zeiträume'], ['y', String(y)], ['90', '90 Tage']].map(([k, n]) => `<button type="button" data-hsper="${k}" class="rounded-full px-3 py-1">${n}</button>`).join('')}</div>
      <div class="mt-2.5 flex items-center justify-between gap-2"><p id="hs-sum" class="min-w-0 text-[12.5px] text-slate-600 dark:text-sky-100"></p>
        <button id="hs-go" type="button" class="shrink-0 rounded-xl bg-sky-500 px-3.5 py-2 text-sm font-bold text-sky-950 active:scale-95">Anzeigen</button></div></div></div>`);
})();
function hsPlace() {   // Handy: Fenster unter dem Kopf, so breit wie die Seite. PC (Platz > 640 px): 520 px breit, rechtsbündig unter der Lupe mit Pfeil
  const h = $('hist-head').getBoundingClientRect(), v = $('view-history').getBoundingClientRect(), pn = $('hs-panel'), ar = $('hs-arrow');
  const b = $('hs-btn').getBoundingClientRect(), l = Math.max(6, v.left - 6), r = Math.max(6, innerWidth - v.right - 6), wide = innerWidth - l - r > 640;
  pn.style.top = Math.max(8, (wide ? b.bottom + 10 : h.bottom + 4)) + 'px';
  if (wide) { const rr = Math.max(8, innerWidth - h.right); pn.style.left = 'auto'; pn.style.right = rr + 'px'; pn.style.width = '520px';
    ar.classList.remove('hidden'); ar.style.right = Math.max(14, innerWidth - rr - (b.left + b.width / 2) - 7) + 'px'; }
  else { pn.style.left = l + 'px'; pn.style.right = r + 'px'; pn.style.width = ''; ar.classList.add('hidden'); }
  $('hs-bd').className = 'absolute inset-0 ' + (wide ? 'bg-slate-950/25' : 'bg-slate-950/55');
}
function hsOpen() { if (histFilter === 'fahrten' || editMode) return; $('hs-pop').classList.remove('hidden'); hsPlace(); const q = $('hs-q'); q.value = hsQ; hsPaint(); setTimeout(() => { q.focus(); q.select(); }, 30); }
function hsClose() { $('hs-pop').classList.add('hidden'); $('hs-q').blur(); }
function hsPaint() {
  document.querySelectorAll('#hs-per [data-hsper]').forEach(b => { const on = b.dataset.hsper === hsPer();
    b.className = 'rounded-full px-3 py-1 ' + (on ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300'); });
  $('hs-clear').classList.toggle('hidden', !hsQ);
}
function hsUnmark(root) { root.querySelectorAll('mark.hs-m').forEach(m => { const t = document.createTextNode(m.textContent); m.replaceWith(t); t.parentNode && t.parentNode.normalize(); }); }
function hsMark(li, words) {
  const walk = document.createTreeWalker(li, NodeFilter.SHOW_TEXT, { acceptNode: (n) => n.parentElement && !n.parentElement.closest('button,input,select,textarea,svg,mark') && n.nodeValue.trim() ? 1 : 2 });
  const nodes = []; while (walk.nextNode()) nodes.push(walk.currentNode);
  const res = words.map(w => new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/a/g, '(?:a|ä|ae)').replace(/o/g, '(?:o|ö|oe)').replace(/u/g, '(?:u|ü|ue)').replace(/ss/g, '(?:ss|ß)'), 'gi'));
  nodes.forEach(n => { const v = n.nodeValue; let hits = [];
    res.forEach(re => { re.lastIndex = 0; let m; while ((m = re.exec(v))) { if (!m[0]) { re.lastIndex++; continue; } hits.push([m.index, m.index + m[0].length]); } });
    if (!hits.length) return; hits.sort((a, b) => a[0] - b[0]); const merged = []; hits.forEach(h => { const l = merged[merged.length - 1]; if (l && h[0] <= l[1]) l[1] = Math.max(l[1], h[1]); else merged.push(h.slice()); });
    const frag = document.createDocumentFragment(); let p = 0;
    merged.forEach(([a, b]) => { if (a > p) frag.append(v.slice(p, a)); const m = document.createElement('mark'); m.className = 'hs-m rounded-[3px] bg-amber-300/70 px-[1px] text-inherit dark:bg-amber-500/45'; m.textContent = v.slice(a, b); frag.append(m); p = b; });
    if (p < v.length) frag.append(v.slice(p)); n.replaceWith(frag); });
}
function hsApply() {
  if (!$('hs-pop')) return;
  const trips = histFilter === 'fahrten'; $('hs-btn').classList.toggle('hidden', trips || editMode); $('hs-chip').classList.toggle('hidden', trips || editMode);
  const list = $('history-list'); hsUnmark(list); hsPaint();
  if (trips || editMode) { $('hs-badge').classList.add('hidden'); return; }
  const words = hsNorm(hsQ).trim().split(' ').filter(Boolean), per = hsPer();
  const from = per === 'y' ? new Date(new Date().getFullYear(), 0, 1).getTime() : per === '90' ? Date.now() - 90 * 864e5 : -Infinity;
  const chip = $('hs-chip'), badge = $('hs-badge');
  if (!words.length && per === 'all') { chip.classList.add('hidden'); badge.classList.add('hidden'); $('hs-sum').textContent = 'Tippen zum Filtern – Titel, Notiz, Ort, Kategorie, Betrag'; return; }
  const R = getReadings(), C = getCosts(); let n = 0, sum = 0, nl = 0, nk = 0;
  [...list.children].forEach(li => { if (li.classList.contains('hidden')) return;
    const o = li.dataset.kind === 'kosten' ? C[+li.dataset.cidx] : R[+li.dataset.idx]; if (!o) return;
    const t = Date.parse(o.date); let ok = !(t < from);
    if (ok && words.length) { const hay = hsNorm(li.textContent + ' ' + (o.title || '') + ' ' + (o.note || '') + ' ' + (o.category || '') + ' ' + (o.prov || '')); ok = words.every(w => hay.includes(w)); }
    li.classList.toggle('hidden', !ok); if (!ok) return;
    n++; if (li.dataset.kind === 'kosten') { nk++; sum += Number(o.amount) || 0; } else { nl++; sum += Number(o.cost) || 0; }
    if (words.length) hsMark(li, words); });
  const perTxt = per === 'y' ? String(new Date().getFullYear()) : per === '90' ? '90 Tage' : '';
  $('hs-sum').innerHTML = n ? `<b class="text-[15px] text-slate-900 dark:text-white">${n}</b> Treffer · <b class="text-slate-900 dark:text-white">${fmt(sum, 2)} €</b>${n > 1 ? ' · Ø ' + fmt(sum / n, 2) + ' €' : ''}${nl && nk ? ` <span class="opacity-70">(${nl} Laden · ${nk} Kosten)</span>` : ''}`
    : 'Keine Treffer' + (perTxt ? ' im Zeitraum ' + perTxt : '') + '.';
  chip.classList.remove('hidden');
  $('hs-chip-open').textContent = '🔍 ' + [words.length ? '„' + hsQ.trim() + '“' : '', perTxt].filter(Boolean).join(' · ') + ' · ' + n + (n ? ' · ' + fmt(sum, 2) + ' €' : '');
  badge.classList.toggle('hidden', false); badge.textContent = n > 99 ? '99+' : String(n);
  $('history-empty').classList.add('hidden');
}
{ const o = applyHistFilter; applyHistFilter = function () { const r = o.apply(this, arguments); try { hsApply(); } catch (e) { } return r; }; }
let hsT = 0;
$('hs-q').addEventListener('input', (e) => { hsQ = e.target.value; clearTimeout(hsT); hsT = setTimeout(() => applyHistFilter(), 120); });
$('hs-q').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); applyHistFilter(); hsClose(); } if (e.key === 'Escape') hsClose(); });
$('hs-clear').addEventListener('click', () => { hsQ = ''; $('hs-q').value = ''; applyHistFilter(); $('hs-q').focus(); });
$('hs-btn').addEventListener('click', hsOpen);
$('hs-go').addEventListener('click', () => { clearTimeout(hsT); applyHistFilter(); hsClose(); });
$('hs-bd').addEventListener('click', hsClose);
$('hs-chip-open').addEventListener('click', hsOpen);
$('hs-chip-x').addEventListener('click', () => { hsQ = ''; save('enyaq.hsPer', 'all'); applyHistFilter(); });
addEventListener('resize', () => { if (!$('hs-pop').classList.contains('hidden')) hsPlace(); });
{ const o = showView; showView = function () { try { hsClose(); } catch (e) { } return o.apply(this, arguments); }; }
$('hs-per').addEventListener('click', (e) => { const b = e.target.closest('[data-hsper]'); if (!b) return; save('enyaq.hsPer', b.dataset.hsper); applyHistFilter(); });
try { hsApply(); } catch (e) { }
