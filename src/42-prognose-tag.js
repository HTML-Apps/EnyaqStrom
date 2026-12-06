/* =====================================================================
   Prognose 7 Tage (Handy): Tag antippen → Tagesverlauf klappt direkt unter der Zeile auf (Variante B2), schiebt die folgenden Tage nach unten.
   Vier gleich breite Spalten Nacht 0–6 · Morgen 6–12 · Mittag 12–18 · Abend 18–24 (Symbol + Name nur einmal oben). Temperaturkurve über 24 h,
   Punkt + Wert genau in der Spaltenmitte (3/9/15/21 Uhr), darunter Regen je Stunde (Balken) und je Spalte max. Wahrscheinlichkeit + Menge.
   Unten Wind max · Eis morgens (iceDays) · DWD-Warnung des Tages. Daten: Open-Meteo stündlich, Zwischenspeicher `enyaq.wxoH` 1 h. Nur Handy (PC hat pcWxoSheet).
   ===================================================================== */
const WXD_COLS = [['Nacht', '0–6 Uhr', 'border-indigo-500', 'fill-indigo-500'], ['Morgen', '6–12 Uhr', 'border-sky-400', 'fill-sky-400'], ['Mittag', '12–18 Uhr', 'border-slate-400', 'fill-slate-400'], ['Abend', '18–24 Uhr', 'border-violet-400', 'fill-violet-400']];
let wxdOpen = null, wxdIce = {};
async function wxdHourly() {
  const l = wxLoc(); if (!l) return null;
  const key = l.lat.toFixed(3) + ',' + l.lon.toFixed(3) + '|' + wxIso(new Date()), c = load('enyaq.wxoH', null);
  if (c && c.key === key && Date.now() - c.t < 3600e3) return c.H;
  try {
    const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=' + l.lat + '&longitude=' + l.lon + '&hourly=temperature_2m,precipitation_probability,precipitation,weather_code,wind_speed_10m&timezone=auto&forecast_days=8');
    if (!r.ok) throw new Error('Wetter ' + r.status); const H = (await r.json()).hourly; if (!H || !H.time) throw new Error('Wetter leer');
    save('enyaq.wxoH', { key, t: Date.now(), H }); return H;
  } catch (e) { return c && c.H || null; }
}
/** Symbol je Spalte; nachts die Mond-Varianten der Meteocons (bzw. 🌙 statt ☀️) */
function wxdIcon(w, night, px) {
  if (!night) return wxoIconHtml(w, px);
  if (wxIconStyle() !== 'meteo') { const e = wxoIcon(w); return e === '☀️' ? '🌙' : e === '🌤️' ? '☁️' : e; }
  const n = WX_MC(w); if (!n) return wxoIconHtml(w, px);
  return `<img src="Bilder/wx/${n.replace('-day', '-night')}.svg" alt="${wxoText(w)}" width="${px}" height="${px}" class="inline-block align-middle" style="width:${px}px;height:${px}px;margin:-${Math.round(px * 0.12)}px 0">`;
}
const wxdT = (v) => fmt(Math.round(v) || 0, 0).replace('-', '−') + '°';
function wxdHtml(H, day, W) {
  const idx = []; H.time.forEach((t, i) => { if (t.slice(0, 10) === day) idx.push(i); });
  if (idx.length < 24) return '<p class="py-3 text-center text-[12.5px] text-slate-500 dark:text-slate-400">Für diesen Tag gibt es noch keinen Stundenverlauf.</p>';
  const nx = H.time.indexOf(wxIso(new Date(new Date(day + 'T12:00:00').getTime() + 864e5)) + 'T00:00');
  const g = (k, h) => { const i = h === 24 ? nx : idx[h]; const v = i >= 0 && i != null ? H[k][i] : null; return v == null ? (h === 24 ? H[k][idx[23]] : null) : v; };
  const T = Array.from({ length: 25 }, (_, h) => g('temperature_2m', h)), C = W / 4, HC = 96, PH = 30;
  const tv = T.filter(v => v != null), lo = Math.min(0, ...tv) - 1, hi = Math.max(0, ...tv) + 1.5, x = (h) => h / 24 * W, y = (t) => 22 + (hi - t) / (hi - lo) * (HC - 30);
  const cols = WXD_COLS.map((c, k) => { const hs = [0, 1, 2, 3, 4, 5].map(j => k * 6 + j);
    const pp = Math.max(0, ...hs.map(h => g('precipitation_probability', h) || 0)), mm = hs.reduce((a, h) => a + (g('precipitation', h) || 0), 0), w = Math.max(...hs.map(h => g('weather_code', h) ?? 0));
    return { pp, mm, w, t: T[k * 6 + 3] }; });
  const wind = Math.max(...idx.map(i => H.wind_speed_10m[i] || 0));
  const now = new Date(), nowH = day === wxIso(now) ? now.getHours() + now.getMinutes() / 60 : null;
  const path = 'M' + T.map((t, h) => t == null ? null : x(h).toFixed(1) + ' ' + y(t).toFixed(1)).filter(Boolean).join(' L');
  const by = HC + PH, sh = by + 30;
  let svg = `<svg width="100%" viewBox="0 0 ${W} ${sh}" class="mt-1 block font-[inherit]" aria-hidden="true">`;
  WXD_COLS.forEach((c, k) => { svg += `<rect x="${k * C + 1}" y="0" width="${C - 2}" height="${sh}" rx="8" class="${c[3]}" opacity=".08"/>`; });
  if (nowH != null) svg += `<rect x="0" y="0" width="${x(nowH).toFixed(1)}" height="${sh}" class="fill-slate-500" opacity=".12"/><line x1="${x(nowH).toFixed(1)}" x2="${x(nowH).toFixed(1)}" y1="4" y2="${by}" class="stroke-slate-400" stroke-width="1" stroke-dasharray="2 3"/>`;
  svg += `<line x1="0" x2="${W}" y1="${y(0).toFixed(1)}" y2="${y(0).toFixed(1)}" class="stroke-slate-400 dark:stroke-slate-500" stroke-dasharray="3 3"/><text x="${W - 4}" y="${(y(0) - 4).toFixed(1)}" text-anchor="end" font-size="9" class="fill-slate-400 dark:fill-slate-500">0 °C</text>`;
  svg += `<path d="${path}" fill="none" class="stroke-sky-500 dark:stroke-sky-300" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
  cols.forEach((c, k) => { if (c.t == null) return; const cx = k * C + C / 2;
    svg += `<circle cx="${cx.toFixed(1)}" cy="${y(c.t).toFixed(1)}" r="4" class="fill-slate-900 dark:fill-white"/><text x="${cx.toFixed(1)}" y="${(y(c.t) - 9).toFixed(1)}" text-anchor="middle" font-size="13" font-weight="800" class="fill-slate-900 dark:fill-white">${wxdT(c.t)}</text>`; });
  for (let h = 0; h < 24; h++) { const p = g('precipitation_probability', h) || 0; if (p < 5) continue; const bh = p / 100 * (PH - 4);
    svg += `<rect x="${(x(h) + 1).toFixed(1)}" y="${(by - bh).toFixed(1)}" width="${(C / 6 - 2).toFixed(1)}" height="${bh.toFixed(1)}" rx="2" class="fill-sky-500 dark:fill-sky-400" opacity="${(0.35 + p / 160).toFixed(2)}"/>`; }
  svg += `<line x1="0" x2="${W}" y1="${by}" y2="${by}" class="stroke-slate-300 dark:stroke-slate-700"/>`;
  cols.forEach((c, k) => { const cx = (k * C + C / 2).toFixed(1);
    svg += `<text x="${cx}" y="${by + 14}" text-anchor="middle" font-size="11" font-weight="700" class="fill-sky-600 dark:fill-sky-300">💧 ${Math.round(c.pp)} %</text><text x="${cx}" y="${by + 27}" text-anchor="middle" font-size="9.5" class="fill-slate-500">${c.mm >= 0.1 ? fmt(c.mm, c.mm < 10 ? 1 : 0) + ' mm' : '–'}</text>`; });
  svg += '</svg>';
  const head = `<div class="grid grid-cols-4">${WXD_COLS.map((c, k) => `<div class="border-t-[2.5px] ${c[2]} pt-1.5 text-center"><div class="flex h-7 items-center justify-center text-2xl leading-none">${wxdIcon(cols[k].w, k === 0, 30)}</div><p class="mt-0.5 text-[12px] font-extrabold">${c[0]}</p><p class="text-[9.5px] text-slate-500 dark:text-slate-400">${c[1]}</p></div>`).join('')}</div>`;
  const ice = wxdIce[day], d0 = new Date(day + 'T00:00:00'), d1 = new Date(d0.getTime() + 864e5);
  const dw = (typeof dwdAlerts === 'function' ? dwdAlerts().filter(dwdBdWant) : []).filter(a => new Date(a.on) < d1 && (!a.off || new Date(a.off) > d0)).sort((a, b) => (DWD_SEV[b.sev] || DWD_SEV.minor).n - (DWD_SEV[a.sev] || DWD_SEV.minor).n)[0];
  const tile = (l, v, cls = '') => `<div class="rounded-xl bg-white dark:bg-slate-800/70 px-2.5 py-1.5"><p class="text-[10px] text-slate-500 dark:text-slate-400">${l}</p><p class="whitespace-nowrap text-[15px] font-bold tabular-nums ${cls}">${v}</p></div>`;
  const iceC = !ice || ice.p < 20 ? '' : ice.p < 50 ? 'text-yellow-600 dark:text-yellow-400' : ice.p < 80 ? 'text-orange-600 dark:text-orange-400' : 'text-red-600 dark:text-red-400';
  return head + svg + `<div class="mt-2 grid grid-cols-3 gap-1.5">${tile('Wind max', fmt(wind, 0) + ' km/h')}${tile('Eis morgens', ice && ice.p >= 20 ? ice.p + ' %' : '–', iceC)}${dw ? `<div class="rounded-xl px-2.5 py-1.5 ${dw.sev === 'minor' || dw.sev === 'moderate' ? 'text-slate-900' : 'text-white'}" style="background:${(DWD_SEV[dw.sev] || DWD_SEV.minor).c}" title="${esc(dw.head || dw.ev)}"><p class="text-[10px] opacity-80">DWD</p><p class="whitespace-nowrap text-[15px] font-bold">⚠ ${esc(dwdShort(dw.ev))}</p></div>` : tile('DWD', 'keine', 'text-slate-400')}</div>`;
}
async function wxdToggle(row) {
  const box = $('wxo-sheet-box'), day = row.dataset.wxod, open = box.querySelector('[data-wxdx]');
  box.querySelectorAll('[data-wxod]').forEach(r => r.classList.remove('wxd-on'));
  if (open) { open.remove(); if (wxdOpen === day) { wxdOpen = null; return; } }
  wxdOpen = day; row.classList.add('wxd-on');
  const ex = document.createElement('div'); ex.dataset.wxdx = day;
  ex.className = 'wxd-exp shrink-0 rounded-b-2xl bg-slate-100 dark:bg-[#0b1220] pb-3 pt-2.5 !border-t-0';
  ex.innerHTML = '<p class="py-6 text-center text-[12.5px] text-slate-500 dark:text-slate-400">Lade Tagesverlauf …</p>';
  row.after(ex);
  const H = await wxdHourly(); if (!ex.isConnected) return;
  if (!H) { ex.innerHTML = '<p class="py-4 text-center text-[12.5px] text-slate-500 dark:text-slate-400">Stundenwerte gerade nicht abrufbar.</p>'; return; }
  ex.innerHTML = wxdHtml(H, day, Math.max(200, ex.clientWidth - 16));
  const sc = row.parentElement; if (sc && sc.scrollHeight > sc.clientHeight) { const r = ex.getBoundingClientRect(), s = sc.getBoundingClientRect(); if (r.bottom > s.bottom) sc.scrollBy({ top: Math.min(r.bottom - s.bottom + 8, r.top - s.top - row.offsetHeight - 4), behavior: 'smooth' }); }
}
{ const o = openWxoSheet; openWxoSheet = function () {
  const r = o.apply(this, arguments); wxdOpen = null; wxdIce = {};
  if (isDesk() || !wxoLast) return r;
  const box = $('wxo-sheet-box'), list = box && box.querySelector('.divide-y'); if (!list) return r; list.classList.add('wxd-list');
  const days = wxoLast.days; [...list.children].forEach((row, i) => { if (!days[i]) return; row.dataset.wxod = days[i].d; row.setAttribute('role', 'button'); row.tabIndex = 0; row.setAttribute('aria-expanded', 'false');
    row.classList.add('wxd-row', 'cursor-pointer');
    row.insertAdjacentHTML('beforeend', '<span class="wxd-chev -ml-1 shrink-0 text-slate-400 transition-transform" aria-hidden="true">›</span>'); });
  iceDays(days.map(x => x.d)).then(m => { wxdIce = m || {}; }).catch(() => { });
  wxdHourly().catch(() => { });                                                    // vorab laden, damit das Aufklappen sofort geht
  return r;
}; }
$('wxo-sheet-box').addEventListener('click', (e) => { const row = e.target.closest('[data-wxod]'); if (!row || isDesk()) return; wxdToggle(row).then(() => { $('wxo-sheet-box').querySelectorAll('[data-wxod]').forEach(r => r.setAttribute('aria-expanded', String(r.dataset.wxod === wxdOpen))); }); });
$('wxo-sheet-box').addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-wxod]')) { e.preventDefault(); e.target.click(); } });
