/* =====================================================================
   Ladezeit-Rechner (Variante C): Bottom-Sheet bis ¾ der Höhe, Start dahinter leicht abgedunkelt sichtbar.
   Zwei Drehräder Jetzt → Ziel (Start vom Auto, Ziel = Ladelimit vom Auto, sonst 80 %), Ladeart 6,5 / 7 / 11 kW (Standard nach Außentemperatur: unter 2 °C 6,5, sonst 7 – ohne Temperatur nach Saison-Check; Wirkungsgrad aus chargeEfficiency) / DC 50 / DC 150 (eigene neueste Ladekurve über rtChargeMin, sonst grobe Profil-Kurve).
   Aufruf: Icon „Ladezeit“ in der Start-Leiste (src/39), Kurzbefehl am App-Symbol (manifest → /?go=ladezeit), Schnellmenü-Suche.
   ===================================================================== */
const LZ_H = 56;                                                              // Zeilenhöhe der Drehräder
let lzMode = 'ac7', lzA = 20, lzB = 80, lzTouched = false, lzSetAt = 0;
function lzCar() { const c = load(KEY_WXO + 'S', null); return c && c.d && Date.now() - c.t < 6 * 3600e3 ? c.d : null; }
function lzDcPrice() { let best = null; try { getProviders().forEach(n => { const v = pvPrices(n).dc; if (v && (!best || v < best)) best = v; }); } catch (e) { } return best; }
function lzCalc(mode, a, b) {
  if (!(b > a)) return null;
  const ac = LZ_AC[mode]; if (ac) { const { eff } = chargeEfficiency(), kwh = (b - a) / 100 * batteryKwh() / eff; return { min: kwh / ac * 60, kwh, cost: ac < 10 ? kwh * getSettings().price : null }; }   // 6,5/7 kW = Wallbox zuhause (Strompreis), 11 kW ohne Preis
  const kw = mode === 'dc50' ? 50 : 150; try { rtCurveInit(); } catch (e) { }
  const c = typeof RT_CV !== 'undefined' && RT_CV, kwh = c ? c.kwh / (c.s1 - c.s0) * (b - a) : (b - a) / 100 * batteryKwh() / 0.93, p = lzDcPrice();   // mit Ladekurve: deren gemessene kWh je %
  return { min: rtChargeMin(a, b, kw), kwh, cost: p ? kwh * p : null };
}
const lzDur = (m) => m >= 60 ? fmtHM(m * 60) + ' h' : Math.max(1, Math.round(m)) + ' Min.';
const LZ_AC = { ac65: 6.5, ac7: 7, ac11: 11 };
const lzModes = () => [['ac65', '6,5 kW'], ['ac7', '7 kW'], ['ac11', '11 kW'], ['dc50', 'DC 50'], ['dc150', 'DC 150']];
/* Standard zuhause nach Saison-Check (src/35): zuletzt vollständig abgehakter Check der laufenden Saison – Winter → 6,5 kW, Sommer → 7 kW; keiner fertig → 7 kW */
function lzSeason() {
  const fin = (m) => { try { const w = ckState(m); if (w.fresh || ckDoneN(m, w) < SEASON_CK[m].items.length) return null; return Object.values(w.d || {}).sort().pop() || w.at || '0'; } catch (e) { return null; } };
  const wi = fin('win'), su = fin('sum'); return wi && (!su || wi >= su) ? 'win' : su ? 'sum' : '';
}
/* Außentemperatur jetzt (Wetter-Standort): btOutside-Wert (≤ 1 h), sonst Stundenwert aus der zwischengespeicherten Eis-Vorhersage; null = unbekannt */
const LZ_COLD = 2;                                                              // unter 2 °C zieht der Enyaq an der Wallbox nur ≈ 6,5 kW
function lzTemp() {
  if (btOut.v != null && Date.now() - btOut.t < 3600e3) return btOut.v;
  try { const c = load(KEY_ICE + 'H', null), H = c && c.H; if (H && H.time && Date.now() - c.t < 6 * 3600e3) { const d = new Date(), k = wxIso(d) + 'T' + String(d.getHours()).padStart(2, '0') + ':00', i = H.time.indexOf(k), v = i >= 0 ? Number(H.temperature_2m[i]) : NaN; if (Number.isFinite(v)) return v; } } catch (e) { }
  return null;
}
const lzDefAc = () => { const t = lzTemp(); return t != null ? (t < LZ_COLD ? 'ac65' : 'ac7') : lzSeason() === 'win' ? 'ac65' : 'ac7'; };
let lzHand = false;                                                             // Ladeart in diesem Fenster selbst angetippt → nicht mehr automatisch umstellen

function lzEnsure() {
  if ($('lz-ov')) return;
  const wheel = (id, lab) => `<div class="flex min-h-0 flex-col items-center"><div class="text-[11px] font-extrabold tracking-[.12em] text-slate-500 dark:text-slate-400">${lab}</div>
    <div data-lzbox class="relative mt-1 min-h-0 w-[128px] flex-1"><div id="${id}-hl" class="pointer-events-none absolute inset-x-0 top-[72px] h-14 rounded-2xl border-[1.5px] bg-slate-100 dark:bg-slate-800/80"></div>
    <div id="${id}" tabindex="0" role="spinbutton" aria-label="${lab} in Prozent" class="lz-wheel absolute inset-0 snap-y snap-mandatory overflow-y-auto overscroll-contain outline-none" style="padding:72px 0;scrollbar-width:none;-webkit-mask-image:linear-gradient(transparent,#000 24%,#000 76%,transparent);mask-image:linear-gradient(transparent,#000 24%,#000 76%,transparent)">
    ${Array.from({ length: 101 }, (_, j) => 100 - j).map(i => `<div data-v="${i}" class="flex h-14 snap-center items-center justify-center font-barlow text-[26px] font-bold text-slate-400 dark:text-slate-600 transition-[font-size,color] duration-100">${i} %</div>`).join('')}</div></div>
    <div id="${id}-src" class="mt-1 h-4 text-[11px]"></div></div>`;
  const ov = document.createElement('div'); ov.id = 'lz-ov'; ov.className = 'hidden fixed inset-0 z-[74]'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'lz-h');
  ov.innerHTML = `<div id="lz-bd" class="absolute inset-0 bg-slate-950/40 opacity-0 transition-opacity duration-200"></div>
  <div id="lz-sheet" class="absolute inset-x-0 bottom-0 mx-auto flex min-h-[75dvh] max-h-[96dvh] max-w-[34rem] translate-y-full flex-col rounded-t-[28px] border-t border-slate-200 dark:border-slate-700/80 bg-white/90 dark:bg-slate-950/90 text-slate-900 dark:text-white shadow-[0_-12px_40px_rgba(0,0,0,.45)] backdrop-blur-md transition-transform duration-300 ease-out" style="padding-bottom:max(14px,env(safe-area-inset-bottom))">
    <div id="lz-grip" class="flex shrink-0 justify-center pt-2.5 pb-1 touch-none"><span class="h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-600"></span></div>
    <div class="flex shrink-0 items-center justify-between px-5 pt-1"><h2 id="lz-h" class="font-barlow text-[24px] font-bold tracking-[.14em]">LADEZEIT</h2>
      <button id="lz-x" type="button" aria-label="Schließen" class="flex h-9 w-9 items-center justify-center rounded-full bg-slate-200/80 dark:bg-slate-800 text-slate-500 dark:text-slate-300 active:scale-95">✕</button></div>
    <div class="flex min-h-0 flex-1 flex-col px-4 pb-2">
      <div class="mt-1 flex min-h-[184px] flex-1 items-stretch justify-around">${wheel('lz-a', 'JETZT')}<div class="flex items-center pb-4 text-2xl text-slate-400 dark:text-slate-600">→</div>${wheel('lz-b', 'ZIEL')}</div>
      <div id="lz-modes" class="mt-2 flex shrink-0 gap-1.5"></div>
      <div id="lz-res" class="mt-3 shrink-0 rounded-[22px] bg-gradient-to-br from-emerald-600 to-emerald-800 dark:from-emerald-800 dark:to-slate-900 p-4 text-white"></div>
      <div id="lz-cmp" class="mt-2 grid shrink-0 grid-cols-2 gap-2"></div>
      <p id="lz-note" class="mt-2 shrink-0 text-[11px] leading-snug text-slate-500 dark:text-slate-400"></p>
    </div></div>`;
  document.body.appendChild(ov);
  const st = document.createElement('style'); st.textContent = '.lz-wheel::-webkit-scrollbar{display:none}'; document.head.appendChild(st);
  $('lz-bd').addEventListener('click', () => lzClose()); $('lz-x').addEventListener('click', () => lzClose());
  $('lz-modes').addEventListener('click', (e) => { const b = e.target.closest('[data-lzm]'); if (!b) return; lzMode = b.dataset.lzm; lzHand = true; try { localStorage.setItem('enyaq.lzMode', LZ_AC[lzMode] && lzMode !== 'ac11' ? '' : lzMode); } catch (er) { } lzRender(); });   // 6,5/7 werden nicht gemerkt: jedes Mal nach Saison
  $('lz-cmp').addEventListener('click', (e) => { const b = e.target.closest('[data-lzm]'); if (b) { lzMode = b.dataset.lzm; lzRender(); } });
  ['lz-a', 'lz-b'].forEach(id => {
    const w = $(id); let raf = 0;
    w.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const v = Math.max(0, Math.min(100, 100 - Math.round(w.scrollTop / LZ_H))); const old = id === 'lz-a' ? lzA : lzB; if (id === 'lz-a') lzA = v; else lzB = v; if (v !== old && Date.now() - lzSetAt > 350) { try { navigator.vibrate && navigator.vibrate(6); } catch (er) { } }   /* Raster-Klick je % */
      clearTimeout(w._snap); w._snap = setTimeout(() => { if (w._down) return; const t = (100 - v) * LZ_H; if (Math.abs(w.scrollTop - t) > 1) w.scrollTo({ top: t, behavior: 'smooth' }); }, 140); if (Date.now() - lzSetAt > 350) lzTouched = true; lzPaintWheel(id); lzRender(); lzSrcText(); }); }, { passive: true });
    w.addEventListener('touchstart', () => { w._down = true; }, { passive: true }); w.addEventListener('touchend', () => { w._down = false; w.dispatchEvent(new Event('scroll')); }, { passive: true }); w.addEventListener('touchcancel', () => { w._down = false; }, { passive: true });
    w.addEventListener('click', (e) => { const r = e.target.closest('[data-v]'); if (r) w.scrollTo({ top: (100 - r.dataset.v) * LZ_H, behavior: 'smooth' }); });
    w.addEventListener('keydown', (e) => { const d = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : e.key === 'PageUp' ? 10 : e.key === 'PageDown' ? -10 : 0; if (!d) return; e.preventDefault();
      const v = Math.max(0, Math.min(100, (id === 'lz-a' ? lzA : lzB) + d)); w.scrollTo({ top: (100 - v) * LZ_H, behavior: 'smooth' }); });
  });
  /* Nach unten wischen am Griff bzw. Kopf schließt */
  { const g = $('lz-sheet'); let y0 = null, dy = 0;
    g.addEventListener('touchstart', (e) => { if (!e.target.closest('#lz-grip, #lz-h')) return; y0 = e.touches[0].clientY; dy = 0; g.style.transition = 'none'; }, { passive: true });
    g.addEventListener('touchmove', (e) => { if (y0 == null) return; dy = Math.max(0, e.touches[0].clientY - y0); g.style.transform = `translateY(${dy}px)`; }, { passive: true });
    g.addEventListener('touchend', () => { if (y0 == null) return; y0 = null; g.style.transition = ''; g.style.transform = ''; if (dy > 90) lzClose(); }); }
  try { let rt; new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => { if (!$('lz-ov').classList.contains('hidden')) lzSetWheels(); }, 60); }).observe($('lz-a')); } catch (e) { }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('lz-ov').classList.contains('hidden')) lzClose(); });
  window.addEventListener('popstate', () => { if (!$('lz-ov').classList.contains('hidden')) lzClose(true); });
}
function lzPaintWheel(id) {
  const v = id === 'lz-a' ? lzA : lzB, w = $(id);
  w.querySelectorAll('[data-v]').forEach(r => { const d = Math.abs(+r.dataset.v - v); r.style.fontSize = d === 0 ? '38px' : ''; r.classList.toggle('!text-slate-900', d === 0); r.classList.toggle('dark:!text-white', d === 0); });
  w.setAttribute('aria-valuenow', v); w.setAttribute('aria-valuetext', v + ' %');
  $(id + '-hl').style.borderColor = id === 'lz-b' ? '#34d399' : (isDark() ? '#64748b' : '#cbd5e1');
}
function lzRender() {
  const ms = lzModes(); if (!ms.some(m => m[0] === lzMode)) lzMode = lzDefAc();
  $('lz-modes').innerHTML = ms.map(([k, t]) => `<button type="button" data-lzm="${k}" aria-pressed="${k === lzMode}" class="min-w-0 flex-1 whitespace-nowrap rounded-xl px-0.5 py-2 text-[12px] font-bold transition ${k === lzMode ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400'}">${t}</button>`).join('');
  const r = lzCalc(lzMode, lzA, lzB), res = $('lz-res');
  if (!r) res.innerHTML = `<div class="text-[11px] font-extrabold tracking-[.12em] text-emerald-100/80">LADEDAUER</div><div class="mt-1 text-[15px] font-semibold">Ziel muss über dem Startwert liegen.</div>`;
  else res.innerHTML = `<div class="flex items-end justify-between gap-3"><div class="min-w-0"><div class="text-[11px] font-extrabold tracking-[.12em] text-emerald-100/80">LADEDAUER</div><div class="font-barlow text-[52px] font-bold leading-none tabular-nums">${lzDur(r.min)}</div></div>
    <div class="shrink-0 text-right text-[12.5px] leading-relaxed text-emerald-50/80">fertig ≈ <b class="text-white">${hhmm(Date.now() + r.min * 60e3)}</b><br>+ ${fmt(r.kwh, 1)} kWh${r.cost != null ? ` · <b class="text-white">${eur(r.cost)}</b>` : ''}</div></div>`;
  $('lz-cmp').innerHTML = [lzDefAc(), 'dc150', 'dc50', 'ac11'].filter(k => k !== lzMode).slice(0, 2).map(k => ms.find(m => m[0] === k)).map(([k, t]) => { const c = lzCalc(k, lzA, lzB);
    return `<button type="button" data-lzm="${k}" class="rounded-2xl bg-slate-200/70 dark:bg-slate-800/80 px-3 py-2.5 text-left active:scale-[0.98] transition"><div class="text-[10.5px] text-slate-500 dark:text-slate-400">${LZ_AC[k] ? (k === 'ac11' ? 'AC ' : 'Zuhause ') + t : t + (getLab().curves.length ? ' (Ladekurve)' : '')}</div><div class="text-[15px] font-bold tabular-nums">${c ? '≈ ' + lzDur(c.min) : '–'}</div></button>`; }).join('');
  const dc = getLab().curves.some(c => c.kwh > 0 && c.s1 > c.s0);
  const tp = lzTemp(), sea = lzSeason(), seaTxt = tp != null ? (tp < LZ_COLD ? '❄️ Außen ' + fmt(tp, 1) + ' °C (unter 2 °C) → Standard 6,5 kW. ' : '🌡️ Außen ' + fmt(tp, 1) + ' °C (ab 2 °C) → Standard 7 kW. ')
    : sea === 'win' ? '❄️ Winter-Check erledigt → Standard 6,5 kW. ' : sea === 'sum' ? '☀️ Sommer-Check erledigt → Standard 7 kW. ' : 'Standard 7 kW (bis der Winter-Check abgehakt ist). ';
  $('lz-note').textContent = LZ_AC[lzMode] ? seaTxt + (lzMode === 'ac11' ? '11 kW z. B. an einer öffentlichen AC-Säule (ohne Preis). ' : 'Kosten mit deinem Strompreis. ') + 'Inkl. Ladeverlust.'
    : (dc ? 'DC aus deiner neuesten Ladekurve, begrenzt durch die Säule. Bei kaltem Akku deutlich länger.' : 'DC grob aus der Höchstleistung des Fahrzeugs – mit eigener Ladekurve (Berichte › Akku) genauer.') + (lzDcPrice() ? ' Kosten mit deinem günstigsten DC-Preis.' : '');
}
/* Räder füllen die freie Höhe (kein Scrollen im Fenster): Polster oben/unten und Markierung mittig zur Radhöhe */
function lzFit() { ['lz-a', 'lz-b'].forEach(id => { const w = $(id); if (!w) return; const h = w.clientHeight, pad = Math.max(0, Math.round((h - LZ_H) / 2)); w.style.paddingTop = w.style.paddingBottom = pad + 'px'; $(id + '-hl').style.top = pad + 'px'; }); }
function lzSetWheels() { lzFit(); lzSetAt = Date.now(); ['lz-a', 'lz-b'].forEach(id => { $(id).scrollTop = (100 - (id === 'lz-a' ? lzA : lzB)) * LZ_H;   /* oben = hohe Werte */ lzPaintWheel(id); }); }
function lzSrcText() {
  const d = lzCar();
  $('lz-a-src').innerHTML = d && Math.round(d.soc) === lzA ? `<span class="text-emerald-600 dark:text-emerald-400">vom Auto${d.capturedAt ? ' · ' + hhmm(Date.parse(d.capturedAt)) : ''}</span>` : '<span class="text-slate-400">von Hand</span>';
  $('lz-b-src').innerHTML = d && Math.round(d.targetSoc) === lzB ? '<span class="text-slate-500 dark:text-slate-400">Ladelimit</span>' : '';
}
function lzFromCar() { const d = lzCar(); if (d && d.soc != null) lzA = Math.round(d.soc); if (d && Number(d.targetSoc) > 0) lzB = Math.round(d.targetSoc); if (lzB <= lzA) lzB = Math.min(100, Math.max(80, lzA + 5)); }
function lzOpen() {
  lzEnsure(); lzTouched = false; lzHand = false; lzMode = ''; try { lzMode = localStorage.getItem('enyaq.lzMode') || ''; } catch (e) { } if (!['ac11', 'dc50', 'dc150'].includes(lzMode)) lzMode = lzDefAc();
  lzFromCar(); const ov = $('lz-ov'), sh = $('lz-sheet'), bd = $('lz-bd');
  ov.classList.remove('hidden'); lzRender(); lzSrcText();
  requestAnimationFrame(() => { lzSetWheels(); requestAnimationFrame(() => { sh.classList.remove('translate-y-full'); bd.classList.remove('opacity-0'); }); });
  try { history.pushState({ lz: 1 }, ''); } catch (e) { }
  if (lzTemp() == null || Date.now() - btOut.t > 15 * 60000) btOutside().then(() => { if (!lzHand && (lzMode === 'ac65' || lzMode === 'ac7') && !$('lz-ov').classList.contains('hidden')) { lzMode = lzDefAc(); lzRender(); } }).catch(() => { });
  if (apiEnabled()) wxoSoc().then(() => { if (!lzTouched && !$('lz-ov').classList.contains('hidden')) { lzFromCar(); lzSetWheels(); lzRender(); } lzSrcText(); }).catch(() => { });
}
function lzClose(fromPop) {
  const ov = $('lz-ov'); if (!ov || ov.classList.contains('hidden')) return;
  $('lz-sheet').classList.add('translate-y-full'); $('lz-bd').classList.add('opacity-0');
  setTimeout(() => ov.classList.add('hidden'), 260);
  if (!fromPop && history.state && history.state.lz) { try { history.back(); } catch (e) { } }
}
if (window.lzPending) { window.lzPending = false; setTimeout(lzOpen, 400); }
