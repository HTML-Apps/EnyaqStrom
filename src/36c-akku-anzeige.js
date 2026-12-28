/* =====================================================================
   Trends-Karte „Akku-Anzeige“: Wie viel Energie bzw. Strecke steckt in einem angezeigten Prozent – je 5-%-Bereich?
   Quelle: Fahrtenbuch (MyŠkoda-CSV) – je Fahrt soc0 → soc1, kWh (vom Auto gemessen) und km. Fahrten mit Laden unterwegs (pcs > 0),
   ohne kWh oder ohne Abnahme bleiben weg. Jede Fahrt überdeckt einen %-Bereich; geschätzt wird je Bereich b der Wert x_b (kWh bzw. km
   pro angezeigtem %), so dass Σ_b Überdeckung(Fahrt, b) · x_b die Fahrt am besten erklärt (kleinste Quadrate, leicht geglättet über
   Nachbarbereiche, nicht negativ). Niedriger Wert = die Anzeige zählt dort schneller herunter. kWh ist wetterunabhängiger als km.
   Bereiche mit < 12 %-Punkten Überdeckung gelten als „zu wenig Daten“. NUR ANZEIGE – nicht in Prognose/Kosten übernehmen.
   Datei-Name 36c: läuft vor src/37 (Reihenfolge/Verschieben), damit die Karte dort mitsortiert wird.
   ===================================================================== */
const SOC_BIN = 5, SOC_NB = 100 / SOC_BIN, SOC_MINCOV = 12;
const socMode = () => (load('enyaq.socMode', 'km') === 'kwh' ? 'kwh' : 'km');
/** Rechnet die MyŠkoda-App die kWh einer Fahrt nur aus dem Ladestand (Δ% × Akku)? Dann ist kWh je % überall gleich und sagt nichts.
   Erkennung: Fahrten mit ≥ 5 %-Punkten, kWh/Δ% schwankt um weniger als 6 % (Variationskoeffizient). Echte Messwerte streuen deutlich mehr. */
function socKwhDerived(trips) {
  const r = trips.filter(t => t.soc0 - t.soc1 >= 5).map(t => t.kwh / (t.soc0 - t.soc1)); if (r.length < 8) return false;
  const m = r.reduce((a, b) => a + b, 0) / r.length, sd = Math.sqrt(r.reduce((a, b) => a + (b - m) ** 2, 0) / r.length);
  return m > 0 && sd / m < 0.06;
}
/* Filter (Sommer = Apr–Sep, Winter = Okt–Mär, nach Startdatum der Fahrt): gleiche Delle in allen Gruppen → liegt an der Anzeige, nicht an der Art der Fahrt (je Gerät `enyaq.socFlt`) */
const SOC_FLT = [['all', 'Alle', () => true], ['short', '<30 km', t => t.km < 30], ['long', '≥30 km', t => t.km >= 30],
  ['sum', 'Sommer', t => { const m = new Date(t.s).getMonth(); return m >= 3 && m <= 8; }], ['win', 'Winter', t => { const m = new Date(t.s).getMonth(); return !(m >= 3 && m <= 8); }]];
const socFlt = () => { const k = load('enyaq.socFlt', 'all'); return SOC_FLT.find(f => f[0] === k) || SOC_FLT[0]; };
function socTrips() {
  return getTrips().filter(t => Number.isFinite(t.soc0) && Number.isFinite(t.soc1) && t.soc0 > t.soc1 && !(t.pcs > 0)
    && (t.km || 0) >= 0.5 && t.kwh > 0 && t.soc0 - t.soc1 <= 60);
}
/** Lineares Gleichungssystem (n × n) per Gauß mit Spaltenpivot */
function socSolve(M, v) {
  const n = v.length, A = M.map((r, i) => r.concat(v[i]));
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; const d = A[c][c]; if (Math.abs(d) < 1e-12) continue;
    for (let r = 0; r < n; r++) { if (r === c) continue; const f = A[r][c] / d; if (f) for (let k = c; k <= n; k++) A[r][k] -= f * A[c][k]; }
  }
  return A.map((r, i) => Math.abs(r[i]) < 1e-12 ? 0 : r[n] / r[i]);
}
/** Schätzung je Bereich: { x[], cov[], avg, n } – val(t) = kWh bzw. km der Fahrt */
function socFit(trips, val) {
  const n = SOC_NB, AtA = Array.from({ length: n }, () => new Array(n).fill(0)), Atb = new Array(n).fill(0), cov = new Array(n).fill(0);
  let sv = 0, sp = 0;
  trips.forEach(t => {
    const lo = t.soc1, hi = t.soc0, row = new Array(n).fill(0), y = val(t);
    for (let b = 0; b < n; b++) { const o = Math.min(hi, (b + 1) * SOC_BIN) - Math.max(lo, b * SOC_BIN); if (o > 0) { row[b] = o; cov[b] += o; } }
    for (let i = 0; i < n; i++) { if (!row[i]) continue; Atb[i] += row[i] * y; for (let j = 0; j < n; j++) if (row[j]) AtA[i][j] += row[i] * row[j]; }
    sv += y; sp += hi - lo;
  });
  const avg = sp ? sv / sp : 0, lam = Math.max(1, trips.length * 0.05);   // Glättung: Nachbarn ähnlich, leere Bereiche Richtung Ø
  for (let i = 0; i < n; i++) {
    if (i > 0) { AtA[i][i] += lam; AtA[i][i - 1] -= lam; }
    if (i < n - 1) { AtA[i][i] += lam; AtA[i][i + 1] -= lam; }
    AtA[i][i] += 0.05 * lam; Atb[i] += 0.05 * lam * avg;
  }
  const x = socSolve(AtA, Atb).map(v => Math.max(0, v));
  return { x, cov, avg, n: trips.length };
}
function socCard() {
  const all = socTrips(); if (all.length < 8) return '';
  const flt = socFlt(), trips = all.filter(flt[2]);
  const chips = `<div class="mt-2 flex gap-1 overflow-x-auto no-scrollbar" role="tablist" aria-label="Fahrten filtern">${SOC_FLT.map(([k, n, f]) => { const c = k === 'all' ? all.length : all.filter(f).length, on = k === flt[0];
    return `<button type="button" role="tab" data-socf="${k}" aria-selected="${on}" title="${c} Fahrten" class="shrink-0 whitespace-nowrap rounded-full px-2 py-1 text-[11px] font-semibold ${on ? 'bg-slate-800 text-white dark:bg-white dark:text-slate-900' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}">${n}${on ? ` <span class="opacity-60">${c}</span>` : ''}</button>`; }).join('')}</div>`;
  if (trips.length < 8) return `<article data-tkey="soc" class="snap-center snap-always shrink-0 w-full rounded-3xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm p-4" aria-label="Akku-Anzeige"><p class="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300"><span aria-hidden="true">🔋</span>Akku-Anzeige</p>${chips}<p class="mt-6 text-sm text-slate-500 dark:text-slate-400">Zu wenige Fahrten in dieser Gruppe (mindestens 8).</p></article>`;
  const derived = socKwhDerived(all), mode = derived ? 'km' : socMode(), F = socFit(trips, mode === 'km' ? (t => t.km) : (t => t.kwh));
  const desk = (($('trends') || {}).clientWidth || 0) >= 600, unit = mode === 'km' ? 'km/%' : 'kWh/%', dg = mode === 'km' ? 1 : 2;
  const ok = F.cov.map(c => c >= SOC_MINCOV);
  // auffälligster Bereich = größte Abweichung nach unten (nur mit genug Daten)
  let worst = -1; F.x.forEach((v, b) => { if (ok[b] && (worst < 0 || v < F.x[worst])) worst = b; });
  const dev = (b) => F.avg ? (F.x[b] / F.avg - 1) * 100 : 0, lbl = (b) => (b * SOC_BIN) + '–' + ((b + 1) * SOC_BIN) + ' %';
  const b55 = 55 / SOC_BIN;
  const tog = derived ? '' : `<div class="ml-auto flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5" role="tablist">${[['kwh', 'kWh'], ['km', 'km']].map(([k, n]) => `<button type="button" role="tab" data-socm="${k}" aria-selected="${k === mode}" class="whitespace-nowrap rounded-[10px] px-2.5 py-1 text-xs font-semibold ${k === mode ? 'bg-emerald-500 text-emerald-950' : 'text-slate-500 dark:text-slate-400'}">${n} je %</button>`).join('')}</div>`;
  const head = `<div class="flex items-center gap-2"><p class="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300"><span aria-hidden="true">🔋</span>Akku-Anzeige</p><span class="text-[11px] text-slate-500 dark:text-slate-400">${F.n} Fahrten</span>${tog}</div>${chips}`;
  const kpi = (l, v, s, cls) => `<div class="min-w-0 rounded-2xl bg-slate-100 dark:bg-slate-800/70 px-3 ${desk ? 'py-1.5 flex items-baseline gap-2' : 'py-1.5'}"><p class="${desk ? 'w-[86px] shrink-0 ' : ''}text-[10.5px] text-slate-500 dark:text-slate-400">${l}</p><p class="truncate font-barlow text-xl font-bold leading-tight tabular-nums">${v}</p><p class="truncate text-[10.5px] ${cls || 'text-slate-500 dark:text-slate-400'}${desk ? ' ml-auto' : ''}">${s}</p></div>`;
  const devTxt = (b) => { const d = dev(b); return (d >= 0 ? '+' : '−') + fmt(Math.abs(d), 0) + ' % zum Ø'; };
  const devCls = (b) => dev(b) <= -8 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400';
  const k1 = kpi('Ø gesamt', fmt(F.avg, dg), unit);
  const k2 = ok[b55] ? kpi('55–60 %', fmt(F.x[b55], dg), devTxt(b55), devCls(b55)) : kpi('55–60 %', '–', 'zu wenig Daten');
  const k3 = worst >= 0 ? kpi('Am schnellsten', lbl(worst), devTxt(worst), devCls(worst)) : kpi('Am schnellsten', '–', '');
  const vals = F.x.filter((v, b) => ok[b]), mx = Math.max(...vals, F.avg, 0.001) * 1.08, chartH = desk ? 118 : 70;
  const bars = F.x.map((v, b) => {
    const h = ok[b] ? Math.max(4, v / mx * 100) : 0, hi = b === worst && dev(b) <= -8, sel = b === b55;
    const col = !ok[b] ? 'bg-slate-200 dark:bg-slate-800' : hi ? 'bg-amber-500' : sel ? 'bg-emerald-400' : 'bg-emerald-600/70';
    const tip = lbl(b) + ': ' + (ok[b] ? fmt(v, dg) + ' ' + unit + ' (' + devTxt(b) + ')' : 'zu wenig Daten') + ' · ' + fmt(F.cov[b], 0) + ' %-Punkte gefahren';
    return `<div class="relative flex h-full flex-1 flex-col justify-end" title="${esc(tip)}"><div class="w-full rounded-t-[3px] ${col}" style="height:${ok[b] ? h.toFixed(1) + '%' : '3px'}"></div></div>`;
  }).join('');
  const avgLine = `<div class="pointer-events-none absolute inset-x-0 border-t border-dashed border-slate-400/70" style="bottom:${(F.avg / mx * 100).toFixed(1)}%"></div>`;
  const labels = Array.from({ length: SOC_NB }, (_, b) => `<span class="flex-1 text-center">${b % 4 === 0 ? b * SOC_BIN : ''}</span>`).join('') ;
  const chart = `<div style="height:${chartH}px" class="relative flex items-end gap-[2px]">${avgLine}${bars}</div><div class="mt-1 flex gap-[2px] text-[9.5px] text-slate-500 dark:text-slate-400">${labels}</div>`;
  const legend = 'Balken = ' + unit + ' je 5-%-Bereich (Akku-Anzeige) · gestrichelt = Ø · niedriger = Anzeige fällt dort schneller' + (mode === 'km' ? ' · km hängt auch vom Wetter ab' : '') + (derived ? ' · kWh je % nicht auswertbar: die MyŠkoda-App rechnet die kWh einer Fahrt aus dem Ladestand' : '');
  const body = desk
    ? `<div class="mt-3 grid grid-cols-[300px_1fr] gap-4"><div class="flex flex-col gap-1.5">${k1}${k2}${k3}</div><div class="min-w-0 flex flex-col">${chart}<p class="mt-0.5 text-[10.5px] text-slate-500 dark:text-slate-400">${legend}</p></div></div>`
    : `<div class="mt-3 grid grid-cols-3 gap-2">${k1}${k2}${k3}</div><div class="mt-2.5" title="${esc(legend)}">${chart}</div>`;
  return `<article data-tkey="soc" class="snap-center snap-always shrink-0 w-full rounded-3xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm p-4" aria-label="Akku-Anzeige: Energie je angezeigtem Prozent">${head}${body}</article>`;
}
{ const orig = renderTrends;
  renderTrends = function () {
    orig.apply(this, arguments);
    const box = $('trends'); if (!box) return; let html = ''; try { html = socCard(); } catch (e) { return; }
    if (!html) return; box.insertAdjacentHTML('beforeend', html);
    const n = box.children.length; $('trends-dots').innerHTML = Array.from({ length: n }, (_, i) => `<span data-tdot="${i}" class="block h-2 rounded-full transition-all ${i === trendIdx ? 'w-5 bg-emerald-500' : 'w-2 bg-slate-500/60'}"></span>`).join('');
  };
}
function socRedraw() { const old = $('trends').querySelector('[data-tkey="soc"]'); if (!old) return; const t = document.createElement('div'); t.innerHTML = socCard(); if (t.firstElementChild) old.replaceWith(t.firstElementChild); }
$('trends').addEventListener('click', (e) => {
  const f = e.target.closest('[data-socf]'); if (f) { e.stopPropagation(); save('enyaq.socFlt', f.dataset.socf); socRedraw(); return; }
  const b = e.target.closest('[data-socm]'); if (!b) return; e.stopPropagation(); save('enyaq.socMode', b.dataset.socm); socRedraw(); });
try { matchMedia('(min-width: 1280px)').addEventListener('change', socRedraw); } catch (e) { }
