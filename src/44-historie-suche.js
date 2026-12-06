/* =====================================================================
   Historie-Suche (Variante A): Suchfeld fest unter Alle/Laden/Kosten/Fahrten (nicht bei Fahrten, nicht im Bearbeiten-Modus).
   Filtert live die sichtbaren Karten (Ladungen + Kosten) über deren Text (Titel, Notiz, Ort/Anbieter, Kategorie, Betrag, Datum) –
   mehrere Wörter = alle müssen vorkommen, Groß/klein und ä/ae egal. Treffer gelb markiert (<mark class="hs-m">).
   Zeitraum-Chips (Alle / laufendes Jahr / 90 Tage) wirken auch ohne Suchbegriff. Zeile mit Anzahl, Summe, Ø (Kosten: amount, Ladungen: cost).
   Suchbegriff je Sitzung (nicht gespeichert), Zeitraum je Gerät `enyaq.hsPer`.
   ===================================================================== */
let hsQ = '';
const hsPer = () => load('enyaq.hsPer', 'all');
const hsNorm = (s) => String(s || '').toLowerCase().replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss').replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u').replace(/\s+/g, ' ');
(function hsBuild() {
  const f = $('hist-filter'); if (!f || $('hs-box')) return;
  const y = new Date().getFullYear();
  f.insertAdjacentHTML('afterend', `<div id="hs-box" class="space-y-2">
    <div class="relative"><svg class="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path stroke-linecap="round" d="m20 20-3.5-3.5"/></svg>
      <input id="hs-q" type="search" inputmode="search" autocomplete="off" enterkeyhint="search" placeholder="Suchen – z. B. SB-Wäsche, Ionity, 6,00" aria-label="Historie durchsuchen"
        class="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-10 text-[15px] text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 [&::-webkit-search-cancel-button]:hidden">
      <button id="hs-clear" type="button" aria-label="Suche leeren" class="hidden absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-200">✕</button></div>
    <div id="hs-per" class="flex gap-1.5 text-xs font-semibold">${[['all', 'Alle Zeiträume'], ['y', String(y)], ['90', 'Letzte 90 Tage']].map(([k, n]) => `<button type="button" data-hsper="${k}" class="rounded-full px-3 py-1">${n}</button>`).join('')}</div>
    <div id="hs-sum" class="hidden flex items-center justify-between gap-2 rounded-2xl bg-sky-50 px-3 py-2 text-[12.5px] text-sky-900 dark:bg-sky-500/15 dark:text-sky-100"></div></div>`);
})();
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
  const box = $('hs-box'); if (!box) return;
  const trips = histFilter === 'fahrten'; box.classList.toggle('hidden', trips || editMode);
  const list = $('history-list'); hsUnmark(list); hsPaint();
  if (trips || editMode) return;
  const words = hsNorm(hsQ).trim().split(' ').filter(Boolean), per = hsPer();
  const from = per === 'y' ? new Date(new Date().getFullYear(), 0, 1).getTime() : per === '90' ? Date.now() - 90 * 864e5 : -Infinity;
  if (!words.length && per === 'all') { $('hs-sum').classList.add('hidden'); return; }
  const R = getReadings(), C = getCosts(); let n = 0, sum = 0, nl = 0, nk = 0;
  [...list.children].forEach(li => { if (li.classList.contains('hidden')) return;
    const o = li.dataset.kind === 'kosten' ? C[+li.dataset.cidx] : R[+li.dataset.idx]; if (!o) return;
    const t = Date.parse(o.date); let ok = !(t < from);
    if (ok && words.length) { const hay = hsNorm(li.textContent + ' ' + (o.title || '') + ' ' + (o.note || '') + ' ' + (o.category || '') + ' ' + (o.prov || '')); ok = words.every(w => hay.includes(w)); }
    li.classList.toggle('hidden', !ok); if (!ok) return;
    n++; if (li.dataset.kind === 'kosten') { nk++; sum += Number(o.amount) || 0; } else { nl++; sum += Number(o.cost) || 0; }
    if (words.length) hsMark(li, words); });
  const s = $('hs-sum'); s.classList.remove('hidden');
  s.innerHTML = n ? `<span><b class="text-[15px] text-slate-900 dark:text-white">${n}</b> Treffer${nl && nk ? ` <span class="opacity-70">(${nl} Laden · ${nk} Kosten)</span>` : ''}</span><span>Summe <b class="text-[15px] text-slate-900 dark:text-white">${fmt(sum, 2)} €</b></span>${n > 1 ? `<span class="opacity-80">Ø ${fmt(sum / n, 2)} €</span>` : ''}`
    : '<span>Keine Treffer' + (words.length ? ' für „' + esc(hsQ.trim()) + '“' : '') + (per !== 'all' ? ' im gewählten Zeitraum' : '') + '.</span>';
  $('history-empty').classList.add('hidden');
}
{ const o = applyHistFilter; applyHistFilter = function () { const r = o.apply(this, arguments); try { hsApply(); } catch (e) { } return r; }; }
let hsT = 0;
$('hs-q').addEventListener('input', (e) => { hsQ = e.target.value; clearTimeout(hsT); hsT = setTimeout(() => applyHistFilter(), 120); });
$('hs-q').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); if (e.key === 'Escape') { hsQ = ''; e.target.value = ''; applyHistFilter(); } });
$('hs-clear').addEventListener('click', () => { hsQ = ''; $('hs-q').value = ''; applyHistFilter(); $('hs-q').focus(); });
$('hs-per').addEventListener('click', (e) => { const b = e.target.closest('[data-hsper]'); if (!b) return; save('enyaq.hsPer', b.dataset.hsper); applyHistFilter(); });
try { hsApply(); } catch (e) { }
