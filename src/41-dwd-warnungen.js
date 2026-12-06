/* =====================================================================
   Amtliche Wetterwarnungen (DWD) – Kombination A + B:
   A) Prognose-Kacheln: betroffene Tage bekommen einen Rand in der Warnfarbe und ein Badge („⚠ Glätte“) links neben dem Eis-Badge
      (gemeinsamer Halter `wxoBadgeBox` in src/09). Antippen → Erklärung in `#wxo-ice-tip` (Zeitraum, Text, Hinweis).
   B) Banner oben: nur einmal, wenn eine Warnung neu ist (Kennung je Gerät in `enyaq.dwdSeen`), wischbar zum Entfernen, nach 5 s weg.
   Quelle: /api/dwd (Bright Sky → DWD-Open-Data), Ort = Zuhause (`iceLoc`). Zwischenspeicher `enyaq.dwd` 10 Min. Nur fürs Autofahren
   relevante Ereignisse (DWD_REL). Farben nach DWD-Stufe: minor gelb · moderate orange · severe rot · extreme violett.
   ===================================================================== */
const DWD_SEV = { minor: { c: '#facc15', n: 1, t: 'Stufe 1 (gelb)' }, moderate: { c: '#f97316', n: 2, t: 'Stufe 2 (orange)' }, severe: { c: '#ef4444', n: 3, t: 'Stufe 3 (rot)' }, extreme: { c: '#a855f7', n: 4, t: 'Stufe 4 (violett)' } };
const DWD_REL = /GLÄTTE|GLATTEIS|FROST|SCHNEE|SCHNEEFALL|SCHNEEVERWEHUNG|STURM|ORKAN|WINDBÖEN|BÖEN|NEBEL|GEWITTER|HAGEL|STARKREGEN|DAUERREGEN|TAUWETTER|UNWETTER/i;
const dwdShort = (ev) => { const e = (ev || '').toUpperCase();
  return /GLATTEIS/.test(e) ? 'Glatteis' : /GLÄTTE/.test(e) ? 'Glätte' : /FROST/.test(e) ? 'Frost' : /SCHNEE/.test(e) ? 'Schnee' : /ORKAN/.test(e) ? 'Orkan' : /STURM/.test(e) ? 'Sturm'
    : /BÖEN|WIND/.test(e) ? 'Wind' : /NEBEL/.test(e) ? 'Nebel' : /GEWITTER|HAGEL/.test(e) ? 'Gewitter' : /REGEN/.test(e) ? 'Regen' : /TAUWETTER/.test(e) ? 'Tauwetter' : 'Warnung'; };
const dwdIcon = (s) => ({ Glatteis: '🧊', Glätte: '🧊', Frost: '❄️', Schnee: '🌨️', Orkan: '🌪️', Sturm: '💨', Wind: '💨', Nebel: '🌫️', Gewitter: '⛈️', Regen: '🌧️', Tauwetter: '💧' })[s] || '⚠️';
let dwdData = null, dwdBusy = null;
function dwdAlerts() { return ((dwdData && dwdData.alerts) || []).filter(a => DWD_REL.test(a.ev) && (!a.off || new Date(a.off) > new Date())); }
async function dwdFetch(force) {
  const l = iceLoc(); if (!l || !Number.isFinite(l.lat)) return null;
  const c = load('enyaq.dwd', null), key = l.lat.toFixed(2) + ',' + l.lon.toFixed(2);
  if (!force && c && c.key === key && Date.now() - c.t < 10 * 60e3) { dwdData = c; return c; }
  if (dwdBusy) return dwdBusy;
  dwdBusy = (async () => { try {
    const r = await fetch('/api/dwd?lat=' + l.lat.toFixed(2) + '&lon=' + l.lon.toFixed(2)); if (!r.ok) throw new Error('DWD ' + r.status);
    const j = await r.json(); dwdData = { key, t: Date.now(), alerts: j.alerts || [], loc: j.loc || null }; save('enyaq.dwd', dwdData); return dwdData;
  } catch (e) { dwdData = c || null; return dwdData; } finally { dwdBusy = null; } })();
  return dwdBusy;
}
const dwdWhen = (a) => { const f = (d) => { const x = new Date(d), t = x.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }), iso = wxIso(x);
  return (iso === wxIso(new Date()) ? 'heute' : iso === wxIso(new Date(Date.now() + 864e5)) ? 'morgen' : x.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' })) + ' ' + t; };
  return f(a.on) + (a.off ? ' – ' + f(a.off) : ''); };
/* A) Badges + Rand an den Prognose-Kacheln */
function dwdBadges() {
  const al = dwdAlerts().filter(dwdBdWant);
  document.querySelectorAll('#wxo-days [data-wd]').forEach(el => {
    el.querySelector('[data-dwdb]')?.remove(); el.style.boxShadow = '';
    const d0 = new Date(el.dataset.wd + 'T00:00:00'), d1 = new Date(d0.getTime() + 864e5);
    const hit = al.filter(a => new Date(a.on) < d1 && (!a.off || new Date(a.off) > d0)).sort((a, b) => (DWD_SEV[b.sev] || DWD_SEV.minor).n - (DWD_SEV[a.sev] || DWD_SEV.minor).n);
    if (!hit.length) return; const a = hit[0], sv = DWD_SEV[a.sev] || DWD_SEV.minor, sh = dwdShort(a.ev);
    el.style.boxShadow = 'inset 0 0 0 1.5px ' + sv.c;
    wxoBadgeBox(el).insertAdjacentHTML('beforeend', `<button type="button" data-dwdb="${el.dataset.wd}" aria-label="Amtliche Warnung: ${esc(a.ev)} – Details" class="order-1 inline-flex items-center gap-0.5 whitespace-nowrap rounded-full py-0.5 pl-1 pr-1.5 text-[10px] font-bold leading-none shadow-sm active:scale-95 transition ${a.sev === 'minor' || a.sev === 'moderate' ? 'text-slate-900' : 'text-white'}" style="background:${sv.c}"><span aria-hidden="true">⚠</span>${esc(sh)}</button>`);
  });
}
/* Erklärung: alle Warnungen eines Tages (Badge, `key` = Datum) bzw. eine einzelne (Banner, `key` = Kennung), schwerste zuerst */
function dwdTip(key) {
  const el = $('wxo-ice-tip'); if (!el) return; let list;
  if (/^\d{4}-\d{2}-\d{2}$/.test(key)) { const d0 = new Date(key + 'T00:00:00'), d1 = new Date(d0.getTime() + 864e5); list = dwdAlerts().filter(dwdBdWant).filter(a => new Date(a.on) < d1 && (!a.off || new Date(a.off) > d0)); }
  else list = dwdAlerts().filter(a => a.id === key);
  if (!list.length) return; clearTimeout(wxoIceT);
  list.sort((a, b) => (DWD_SEV[b.sev] || DWD_SEV.minor).n - (DWD_SEV[a.sev] || DWD_SEV.minor).n);
  el.innerHTML = list.map((a, i) => { const sv = DWD_SEV[a.sev] || DWD_SEV.minor, txt = (a.desc || '').replace(/\s+/g, ' ').trim(), lim = list.length > 1 ? 140 : 220;
    return `<div class="${i ? 'mt-2 border-t border-white/15 pt-2' : ''}"><p class="text-[13px] font-semibold"><span style="color:${sv.c}">⚠</span> ${esc(a.head || 'Amtliche Warnung vor ' + dwdShort(a.ev))}</p>
    <p class="mt-0.5 text-[12px] opacity-80">DWD · ${sv.t} · ${esc(dwdWhen(a))}${!i && dwdData && dwdData.loc ? ' · ' + esc(dwdData.loc.name) : ''}</p>
    ${txt ? `<p class="mt-1 text-[12.5px] leading-snug">${esc(txt.length > lim ? txt.slice(0, lim - 3) + '…' : txt)}</p>` : ''}</div>`; }).join('');
  el.classList.remove('hidden'); wxoIceT = setTimeout(() => el.classList.add('hidden'), 8000 + 3000 * (list.length - 1));
}
$('wxo-days').addEventListener('click', (e) => { const b = e.target.closest('[data-dwdb]'); if (b) { e.stopPropagation(); dwdTip(b.dataset.dwdb); } }, true);
{ const o = wxoIceBadges; wxoIceBadges = function () { const r = o.apply(this, arguments); dwdFetch().then(dwdBadges).catch(() => { }); return r; }; }
/* B) Banner bei neuer Warnung: einmalig, wischbar, nach 5 s weg */
function dwdBanner(a) {
  $('dwd-banner')?.remove();
  const sv = DWD_SEV[a.sev] || DWD_SEV.minor, sh = dwdShort(a.ev), dark = a.sev === 'severe' || a.sev === 'extreme';
  const w = document.createElement('div'); w.id = 'dwd-banner'; w.setAttribute('role', 'alert');
  w.className = 'fixed inset-x-3 z-[70] mx-auto max-w-md touch-none select-none rounded-3xl shadow-2xl transition-[transform,opacity] duration-300';
  w.style.cssText = `top:calc(env(safe-area-inset-top,0px) + 10px);transform:translateY(-140%);opacity:0;background:linear-gradient(135deg,${sv.c},${a.sev === 'minor' ? '#a16207' : a.sev === 'moderate' ? '#7c2d12' : a.sev === 'severe' ? '#7f1d1d' : '#581c87'})`;
  w.innerHTML = `<div class="flex items-start gap-3 p-3.5 ${dark ? 'text-white' : 'text-slate-900'}"><div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-black/20 text-2xl" aria-hidden="true">${dwdIcon(sh)}</div>
    <div class="min-w-0 flex-1"><p class="text-[11px] font-extrabold uppercase tracking-[.14em] opacity-80">DWD-Warnung · ${sv.t.replace(/ \(.*/, '')}</p><p class="text-[15px] font-bold leading-snug">${esc(sh)} ${esc(dwdWhen(a))}</p>
    <p class="truncate text-[12px] opacity-85">${esc(a.head || a.ev)}</p></div><button type="button" data-dwdx aria-label="Schließen" class="-mr-1 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full opacity-80">✕</button></div>
    <div class="mx-4 mb-2 h-[3px] overflow-hidden rounded-full bg-black/20"><div data-dwdt class="h-full rounded-full ${dark ? 'bg-white/80' : 'bg-slate-900/70'}" style="width:100%;transition:width 5s linear"></div></div>`;
  document.body.appendChild(w);
  let gone = false, tm = 0;
  const hide = (dx = 0, dy = -1) => { if (gone) return; gone = true; clearTimeout(tm); w.style.transform = dx ? `translateX(${dx > 0 ? 120 : -120}%)` : 'translateY(-140%)'; w.style.opacity = '0'; setTimeout(() => w.remove(), 320); };
  requestAnimationFrame(() => requestAnimationFrame(() => { w.style.transform = 'translateY(0)'; w.style.opacity = '1'; w.querySelector('[data-dwdt]').style.width = '0%'; }));
  tm = setTimeout(() => hide(), 5000);
  /* Wischen: seitlich oder nach oben entfernt; kleiner Weg federt zurück. Antippen (ohne Wischen) → Details an der Prognose */
  let sx = 0, sy = 0, dx = 0, dy = 0, down = false;
  w.addEventListener('pointerdown', (e) => { if (e.target.closest('[data-dwdx]')) return; down = true; sx = e.clientX; sy = e.clientY; dx = dy = 0; w.style.transition = 'none'; w.setPointerCapture(e.pointerId); });
  w.addEventListener('pointermove', (e) => { if (!down) return; dx = e.clientX - sx; dy = Math.min(0, e.clientY - sy); w.style.transform = Math.abs(dx) > Math.abs(dy) ? `translateX(${dx}px)` : `translateY(${dy}px)`; w.style.opacity = String(Math.max(.3, 1 - Math.max(Math.abs(dx), -dy) / 260)); });
  const up = () => { if (!down) return; down = false; w.style.transition = '';
    if (Math.abs(dx) > 70) hide(dx); else if (dy < -40) hide(); else { w.style.transform = 'translateY(0)'; w.style.opacity = '1';
      if (Math.abs(dx) < 6 && dy > -6) { hide(); try { window.dSwUser = true; dashSwipeTo(dashIdx('wxo-card')); $('wxo-card').scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { } setTimeout(() => dwdTip(a.id), 350); } } };
  w.addEventListener('pointerup', up); w.addEventListener('pointercancel', up);
  w.querySelector('[data-dwdx]').addEventListener('click', () => hide());
}
async function dwdCheck() {
  if (document.hidden || typeof currentView !== 'undefined' && currentView !== 'dashboard') return;
  if (document.documentElement.classList.contains('live-mode')) return;
  const d = await dwdFetch(); if (!d) return; dwdBadges();
  const seen = load('enyaq.dwdSeen', []), al = dwdAlerts(), fresh = al.filter(a => !seen.includes(a.id));
  if (!fresh.length) return;
  save('enyaq.dwdSeen', [...seen, ...fresh.map(a => a.id)].slice(-60));
  if (load('enyaq.dwdInit', null) == null) { save('enyaq.dwdInit', Date.now()); return; }   // erstes Öffnen nach dem Update: laufende Warnungen nur merken, kein Banner
  if (typeof iceMornBusy === 'function' && iceMornBusy()) { save('enyaq.dwdSeen', seen.filter(x => !fresh.some(a => a.id === x))); setTimeout(dwdCheck, 4000); return; }
  /* Auswahl in Einstellungen › Wetter: Arten + Mindeststufe; gleiche Art am selben Tag nur einmal (der DWD gibt Warnungen oft mit neuer Kennung neu heraus) */
  const pick = fresh.filter(dwdBnWant).filter(a => !dwdBnShown().includes(dwdBnKey(a)));
  if (!pick.length) return;
  pick.sort((a, b) => (DWD_SEV[b.sev] || DWD_SEV.minor).n - (DWD_SEV[a.sev] || DWD_SEV.minor).n);
  save('enyaq.dwdBnDay', [...dwdBnShown(), ...pick.map(dwdBnKey)].slice(-40)); dwdBanner(pick[0]);
}
setTimeout(dwdCheck, 2500);
setInterval(() => { dwdFetch(true).then(() => dwdCheck()).catch(() => { }); }, 15 * 60e3);
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(dwdCheck, 800); });

/* Banner-Auswahl (Einstellungen › Wetter): settings.dwdBn = {off: [Gruppe…], min: 1–3 | 9 = keine}, synchronisiert. Gruppen über dwdShort. */
const DWD_GRP = [['Glätte', '🧊', ['Glätte', 'Glatteis']], ['Frost', '❄️', ['Frost']], ['Schnee', '🌨️', ['Schnee']], ['Sturm', '💨', ['Sturm', 'Orkan', 'Wind']], ['Nebel', '🌫️', ['Nebel']], ['Gewitter', '⛈️', ['Gewitter']], ['Regen', '🌧️', ['Regen']], ['Tauwetter', '💧', ['Tauwetter']]];
const dwdBnSet = (k = 'dwdBn') => { const v = (load(KEY_SETTINGS, {}) || {})[k]; return { off: (v && Array.isArray(v.off)) ? v.off : [], min: (v && v.min) || 1 }; };
const dwdGrpOf = (a) => { const sh = dwdShort(a.ev); return (DWD_GRP.find(g => g[2].includes(sh)) || ['Sonstige'])[0]; };
function dwdBnWant(a, k) { const st = dwdBnSet(k); return (DWD_SEV[a.sev] || DWD_SEV.minor).n >= st.min && !st.off.includes(dwdGrpOf(a)); }
const dwdBnKey = (a) => dwdGrpOf(a) + '|' + wxIso(new Date(a.on && new Date(a.on) > new Date() ? a.on : Date.now()));
const dwdBnShown = () => { const t = wxIso(new Date()); return (load('enyaq.dwdBnDay', []) || []).filter(k => k.split('|')[1] >= t); };
/* Gleiche Auswahl zweimal: Banner (settings.dwdBn, Chips #set-dwd-chips, Stufe #set-dwd-min) und Badges in der Prognose (settings.dwdBd, #set-dwdb-chips / #set-dwdb-min) */
const DWD_SEL = [['dwdBn', 'set-dwd-chips', 'set-dwd-min'], ['dwdBd', 'set-dwdb-chips', 'set-dwdb-min']];
const dwdBdWant = (a) => dwdBnWant(a, 'dwdBd');
function dwdBnSave(st, k = 'dwdBn') { setQuickSetting(k, st.off.length || st.min !== 1 ? { off: st.off, min: st.min } : undefined); dwdBnForm(); if (k === 'dwdBd') { try { dwdBadges(); } catch (e) { } try { if (typeof wxdRefresh === 'function') wxdRefresh(); } catch (e) { } } }
function dwdBnForm() {
  DWD_SEL.forEach(([k, cid, mid]) => {
    const box = $(cid); if (!box) return; const st = dwdBnSet(k);
    box.innerHTML = DWD_GRP.map(([n, ic]) => { const on = !st.off.includes(n);
      return `<button type="button" data-dwdg="${n}" aria-pressed="${on}" class="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[13px] font-semibold transition active:scale-95 ${on ? 'border-orange-500 bg-orange-500 text-slate-900' : 'border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400 line-through decoration-1'}"><span aria-hidden="true">${ic}</span>${n}</button>`; }).join('');
    $(mid).value = String(st.min);
    box.classList.toggle('opacity-40', st.min === 9); box.classList.toggle('pointer-events-none', st.min === 9);
  });
}
DWD_SEL.forEach(([k, cid, mid]) => {
  $(cid).addEventListener('click', (e) => { const b = e.target.closest('[data-dwdg]'); if (!b) return; const st = dwdBnSet(k), n = b.dataset.dwdg;
    st.off = st.off.includes(n) ? st.off.filter(x => x !== n) : [...st.off, n]; dwdBnSave(st, k); });
  $(mid).addEventListener('change', (e) => { const st = dwdBnSet(k); st.min = Number(e.target.value) || 1; dwdBnSave(st, k); });
});
dwdBnForm();
{ const o = showView; showView = function (name) { const r = o.apply(this, arguments); if (name === 'settings') try { dwdBnForm(); } catch (e) { } return r; }; }
