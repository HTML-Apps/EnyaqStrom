/* =====================================================================
   Trends-Karte „Pflege“ (Variante A): SB-Wäsche und Luftdruck aus den Kosten, erkannt am Titelanfang („SB-Wäsche …“, „Luftdruck …“).
   Umschalter Wäsche/Luftdruck (je Gerät `enyaq.pflMode`), letzte 12 Monate: Anzahl + Rhythmus, Kosten + Ø, letzte; Monatsbalken (€, ohne Kosten: Anzahl)
   mit Punkten je Termin, Aufteilung nach Ort (Rest des Titels). Handy gestapelt, PC (isDesk) zweispaltig – Höhe wie die übrigen Trends-Karten.
   Datei-Name 36b: läuft vor src/37 (Reihenfolge/Verschieben), damit die Karte dort mitsortiert wird.
   ===================================================================== */
const PFL = [
  { k: 'wash', re: /^\s*sb[\s-]*w(ä|ae)sche/i, ic: '🧽', n: 'Wäsche', nn: 'Wäschen', bar: 'bg-sky-500', dot: 'bg-sky-100 dark:bg-sky-200', txt: 'text-sky-600 dark:text-sky-300', pill: 'bg-sky-500 text-sky-950', place: ['bg-sky-700', 'bg-sky-800', 'bg-sky-900'] },
  { k: 'air', re: /^\s*luftdruck/i, ic: '🎈', n: 'Luftdruck', nn: 'Luftdruck-Checks', bar: 'bg-teal-500', dot: 'bg-teal-100 dark:bg-teal-200', txt: 'text-teal-600 dark:text-teal-300', pill: 'bg-teal-500 text-teal-950', place: ['bg-teal-700', 'bg-teal-800', 'bg-teal-900'] }];
const pflMode = () => { const m = load('enyaq.pflMode', 'wash'); return PFL.some(p => p.k === m) ? m : 'wash'; };
function pflData(p) {
  const now = new Date(), m0 = new Date(now.getFullYear(), now.getMonth() - 11, 1), all = getCosts().filter(c => p.re.test(c.title || ''));
  const list = all.map(c => ({ t: new Date(c.date), a: Number(c.amount) || 0, rest: String(c.title || '').replace(p.re, '').replace(/^[\s\-–·:]+/, '').trim() }))
    .filter(x => !isNaN(x.t) && x.t >= m0 && x.t <= now).sort((a, b) => a.t - b.t);
  const months = Array.from({ length: 12 }, (_, i) => { const d = new Date(m0.getFullYear(), m0.getMonth() + i, 1); return { d, n: 0, a: 0 }; });
  list.forEach(x => { const i = (x.t.getFullYear() - m0.getFullYear()) * 12 + x.t.getMonth() - m0.getMonth(); if (months[i]) { months[i].n++; months[i].a += x.a; } });
  const sum = list.reduce((s, x) => s + x.a, 0), gaps = list.slice(1).map((x, i) => (x.t - list[i].t) / 864e5);
  const places = {}; list.forEach(x => { const k = x.rest ? x.rest.charAt(0).toUpperCase() + x.rest.slice(1) : 'ohne Ort'; const o = places[k] = places[k] || { n: 0, a: 0 }; o.n++; o.a += x.a; });
  const pl = Object.entries(places).sort((a, b) => b[1].n - a[1].n);
  return { any: all.length > 0, list, months, sum, n: list.length, avg: list.length ? sum / list.length : 0, every: gaps.length ? gaps.reduce((s, g) => s + g, 0) / gaps.length : null,
    maxGap: gaps.length ? Math.max(...gaps) : null, last: list.length ? list[list.length - 1] : null, pl };
}
const pflAgo = (t) => { const d = Math.round((Date.now() - t) / 864e5); return d <= 0 ? 'heute' : d === 1 ? 'gestern' : 'vor ' + d + ' Tagen'; };
function pflCard() {
  const avail = PFL.filter(p => getCosts().some(c => p.re.test(c.title || ''))); if (!avail.length) return '';
  let mode = pflMode(); if (!avail.some(p => p.k === mode)) mode = avail[0].k;
  const p = PFL.find(x => x.k === mode), D = pflData(p), desk = (($('trends') || {}).clientWidth || 0) >= 600, eur = D.sum > 0, barEur = eur && D.list.every(x => x.a > 0);   // desk: breite Karte (PC) → zweispaltig, nach Kartenbreite statt isDesk; Balken in € nur, wenn jeder Termin etwas gekostet hat – sonst Anzahl
  const tog = avail.length > 1 ? `<div class="ml-auto flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5" role="tablist">${avail.map(x => `<button type="button" role="tab" data-pflm="${x.k}" aria-selected="${x.k === mode}" class="whitespace-nowrap rounded-[10px] px-2.5 py-1 text-xs font-semibold ${x.k === mode ? x.pill : 'text-slate-500 dark:text-slate-400'}">${x.ic} ${x.n}</button>`).join('')}</div>` : '';
  const head = `<div class="flex items-center gap-2"><p class="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300"><span aria-hidden="true">${avail.length > 1 ? '✨' : p.ic}</span>Pflege</p><span class="text-[11px] text-slate-500 dark:text-slate-400">12 Monate</span>${tog}</div>`;
  const kpi = (l, v, s) => `<div class="min-w-0 rounded-2xl bg-slate-100 dark:bg-slate-800/70 px-3 ${desk ? 'py-1.5 flex items-baseline gap-2' : 'py-1.5'}"><p class="${desk ? 'w-[74px] shrink-0 ' : ''}text-[10.5px] text-slate-500 dark:text-slate-400">${l}</p><p class="truncate font-barlow text-xl font-bold leading-tight tabular-nums">${v}</p><p class="truncate text-[10.5px] ${p.txt}${desk ? ' ml-auto' : ''}">${s}</p></div>`;
  const k1 = kpi(p.nn, D.n + '×', D.every ? 'alle ' + fmt(D.every, 0) + ' Tage' : D.n === 1 ? 'erst einmal' : '–');
  const k2 = kpi('Kosten', eur ? fmt(D.sum, 2) + ' €' : '0 €', eur ? 'Ø ' + fmt(D.avg, 2) + ' €' : 'kostenlos');
  const ago = D.last ? Math.max(0, Math.round((Date.now() - D.last.t) / 864e5)) : null;
  const k3 = kpi(ago > 1 ? 'Zuletzt vor' : 'Zuletzt', ago == null ? '–' : ago === 0 ? 'heute' : ago === 1 ? 'gestern' : ago + ' Tagen', D.last ? (D.last.rest || fmtDate(D.last.t.toISOString())) : '');
  const mx = Math.max(...D.months.map(m => barEur ? m.a : m.n), 0.01), cur = D.months.length - 1;
  const chartH = desk ? 118 : 70;
  const bars = D.months.map((m, i) => { const v = barEur ? m.a : m.n, h = v > 0 ? Math.max(6, v / mx * 100) : 0;
    const dots = m.n ? `<div class="mb-1 flex flex-col-reverse items-center gap-[3px]">${Array.from({ length: Math.min(m.n, 4) }, () => `<i class="block h-[5px] w-[5px] rounded-full ${p.dot}"></i>`).join('')}${m.n > 4 ? `<i class="text-[8px] not-italic leading-none text-slate-400">+${m.n - 4}</i>` : ''}</div>` : '';
    const tip = MONTHS_LONG[m.d.getMonth()] + ' ' + m.d.getFullYear() + ': ' + m.n + '× ' + (eur ? '· ' + fmt(m.a, 2) + ' €' : '');
    return `<div class="flex h-full flex-1 flex-col items-center justify-end" title="${esc(tip)}">${dots}<div class="w-full max-w-[22px] rounded-t-[4px] rounded-b-[1px] ${v > 0 ? p.bar : 'bg-slate-200 dark:bg-slate-800'} ${i === cur ? 'opacity-50' : ''}" style="height:${v > 0 ? h.toFixed(1) + '%' : '3px'}"></div></div>`; }).join('');
  const labels = D.months.map(m => `<span class="flex-1 text-center">${MONTHS_LONG[m.d.getMonth()].charAt(0)}</span>`).join('');
  const chart = `<div style="height:${chartH}px" class="flex items-end gap-[3px]">${bars}</div><div class="mt-1 flex gap-[3px] text-[9.5px] text-slate-500 dark:text-slate-400">${labels}</div>
`;
  const legend = `${barEur ? 'Balken = € je Monat' : 'Balken = Anzahl je Monat'} · Punkte = ${p.n === 'Wäsche' ? 'Wäschen' : 'Checks'}${D.maxGap && D.maxGap > 30 ? ' · längste Pause ' + fmt(D.maxGap, 0) + ' Tage' : ''}`;
  const plTop = D.pl.slice(0, 3), tot = plTop.reduce((s, x) => s + x[1].n, 0) || 1;
  const places = plTop.length > 1 || (plTop[0] && plTop[0][0] !== 'ohne Ort') ? `<div class="flex gap-1.5">${plTop.map(([n, o], i) => `<div class="min-w-0 truncate rounded-xl ${p.place[i]} px-2.5 py-1 text-[12px] text-white" style="flex:${Math.max(o.n / tot, 0.22).toFixed(2)}" title="${esc(n)}: ${o.n}×${eur ? ' · ' + fmt(o.a, 2) + ' €' : ''}"><b>${esc(n)}</b> <span class="opacity-80">${o.n}×${eur ? ' · ' + fmt(o.a, 0) + ' €' : ''}</span></div>`).join('')}</div>` : '';
  const empty = !D.n ? `<p class="py-10 text-center text-sm text-slate-500 dark:text-slate-400">In den letzten 12 Monaten kein Eintrag „${p.n === 'Wäsche' ? 'SB-Wäsche …' : 'Luftdruck …'}“.</p>` : '';
  const body = empty || (desk
    ? `<div class="mt-3 grid grid-cols-[300px_1fr] gap-4"><div class="flex flex-col gap-1.5">${k1}${k2}${k3}${places ? `<div class="mt-0.5">${places}</div>` : ''}</div><div class="min-w-0 flex flex-col" title="${esc(legend)}">${chart}<p class="mt-0.5 text-[10.5px] text-slate-500 dark:text-slate-400">${legend}</p></div></div>`
    : `<div class="mt-3 grid grid-cols-3 gap-2">${k1}${k2}${k3}</div><div class="mt-2.5" title="${esc(legend)}">${chart}</div>${places ? `<div class="mt-2">${places}</div>` : ''}`);
  return `<article data-tkey="pfl" class="snap-center snap-always shrink-0 w-full rounded-3xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm p-4" aria-label="Pflege: SB-Wäsche und Luftdruck">${head}${body}</article>`;
}
{ const orig = renderTrends;
  renderTrends = function () {
    orig.apply(this, arguments);
    const box = $('trends'); if (!box) return; let html = ''; try { html = pflCard(); } catch (e) { return; }
    if (!html) return; box.insertAdjacentHTML('beforeend', html);
    const n = box.children.length; $('trends-dots').innerHTML = Array.from({ length: n }, (_, i) => `<span data-tdot="${i}" class="block h-2 rounded-full transition-all ${i === trendIdx ? 'w-5 bg-emerald-500' : 'w-2 bg-slate-500/60'}"></span>`).join('');
  };
}
/* Umschalter: nur die Karte neu zeichnen (Karussell-Position bleibt) */
$('trends').addEventListener('click', (e) => { const b = e.target.closest('[data-pflm]'); if (!b) return; e.stopPropagation(); save('enyaq.pflMode', b.dataset.pflm);
  const old = $('trends').querySelector('[data-tkey="pfl"]'); if (!old) return; const t = document.createElement('div'); t.innerHTML = pflCard(); if (t.firstElementChild) old.replaceWith(t.firstElementChild); });
try { matchMedia('(min-width: 1280px)').addEventListener('change', () => { const old = $('trends').querySelector('[data-tkey="pfl"]'); if (!old) return; const t = document.createElement('div'); t.innerHTML = pflCard(); if (t.firstElementChild) old.replaceWith(t.firstElementChild); }); } catch (e) { }
