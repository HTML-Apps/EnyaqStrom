/* =====================================================================
   Themen-Bilder für das ERSTE Start-Bild (nur Enyaq; die übrigen Bilder, z. B. die Heckansicht, bleiben normal):
   1) Themen mit Zeitraum (`HERO_PICS`, jährlich wiederkehrend, Zeitraum je Thema einstellbar unter Einstellungen › Startseite ›
      Bilder-Karussell, `settings.heroTh` = {id: {from:'MM-TT', to:'MM-TT', off}} nur Abweichungen; Zeiträume dürfen sich nicht überschneiden)
   2) sonst Schnee/Eis (schnee1.webp), wenn heute amtlich (DWD, Zwischenspeicher `enyaq.dwd`) Glätte/Glatteis/Frost/Schnee gilt
      (abschaltbar `settings.heroSnowOff`).
   Das gewählte Bild ersetzt `imgs[0]` in initCarousel (nach der eigenen Reihenfolge). `enyaq.hero1` = {d: Tag, src} → das Früh-Skript
   in index.html setzt damit das erste Bild am selben Tag ohne Flackern. Neue Themen: Eintrag in HERO_PICS (Bild per tools/enyaq_schnee.py).
   ===================================================================== */
const HERO_PICS = [
  { id: 'xmas', name: 'Weihnachten', src: '/Bilder/Enyaq/hero/weihnachten.webp', aspect: 1.4706, extra: 0.0435, from: '12-20', to: '12-30' },
  { id: 'nye', name: 'Silvester', src: '/Bilder/Enyaq/hero/silvester.webp', aspect: 1.7176, extra: 0.0444, from: '12-31', to: '01-01' },
];
const HERO_SNOW1 = { name: 's1', src: '/Bilder/Enyaq/hero/schnee1.webp', aspect: 1.7176, extra: 0.0445, noHd: true };
const mdOf = (d) => String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const mdIn = (md, from, to) => from <= to ? md >= from && md <= to : md >= from || md <= to;   // über den Jahreswechsel: 12-31 … 01-01
const mdTxt = (md) => md ? md.slice(3) + '.' + md.slice(0, 2) + '.' : '–';
function heroThCfg() { const s = (getSettings().heroTh) || {};
  return HERO_PICS.map(t => { const o = s[t.id] || {}; return { ...t, from: o.from || t.from, to: o.to || t.to, off: !!o.off }; }); }
function heroThemeNow(d = new Date()) { const md = mdOf(d); return heroThCfg().find(t => !t.off && mdIn(md, t.from, t.to)) || null; }
const xmasNow = (d) => (heroThemeNow(d) || {}).id === 'xmas', nyeNow = (d) => (heroThemeNow(d) || {}).id === 'nye';
function snowNow() {
  if (getSettings().heroSnowOff) return false;
  const c = (typeof dwdData !== 'undefined' && dwdData) || load('enyaq.dwd', null), now = new Date(), end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return ((c && c.alerts) || []).some(a => /GLÄTTE|GLATTEIS|FROST|SCHNEE/i.test(a.ev || '') && (!a.on || new Date(a.on) < end) && (!a.off || new Date(a.off) > now));
}
/* aus initCarousel (src/05) nach der eigenen Reihenfolge: nur das erste Bild tauschen */
function snowApply(imgs) {
  window.heroTheme = null;
  if (CAR_HERO[carProf().key] || !imgs.length) return;
  const th = heroThemeNow(), m = th ? { name: th.id, src: th.src, aspect: th.aspect, extra: th.extra, noHd: true } : snowNow() ? { ...HERO_SNOW1 } : null;
  if (m) { imgs[0] = m; window.heroTheme = th ? th.id : 'snow'; }
  try { save('enyaq.hero1', { d: mdOf(new Date()), src: m ? m.src : '' }); } catch (e) { }
}

/* ---------- Einstellungen › Startseite › Bilder-Karussell: Zeiträume der Themen-Bilder ---------- */
let heroThEdit = null, heroThErr = '';
/* Tage im Jahr (Schaltjahr, damit 29.2. geht) je Zeitraum → Überschneidung finden */
function heroThDays(from, to) { const out = new Set(); for (let d = new Date(2024, 0, 1); d.getFullYear() === 2024; d.setDate(d.getDate() + 1)) { const md = mdOf(d); if (mdIn(md, from, to)) out.add(md); } return out; }
function heroThCheck(list) {
  const on = list.filter(t => !t.off);
  for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) {
    const a = heroThDays(on[i].from, on[i].to), yr = [...heroThDays('01-01', '12-31')], f0 = yr.indexOf(on[j].from), ord = (x) => (yr.indexOf(x) - f0 + 366) % 366,
      both = [...heroThDays(on[j].from, on[j].to)].filter(x => a.has(x)).sort((x, y) => ord(x) - ord(y));   /* Reihenfolge ab Beginn des zweiten Zeitraums (Jahreswechsel) */
    if (both.length) return `„${on[i].name}“ und „${on[j].name}“ überschneiden sich (${mdTxt(both[0])}${both.length > 1 ? ' – ' + mdTxt(both[both.length - 1]) : ''}). Pro Tag darf nur ein Bild gelten.`;
  }
  return '';
}
function heroThSave(list) {
  const err = heroThCheck(list); if (err) return err;
  const o = {}; list.forEach(t => { const d = HERO_PICS.find(x => x.id === t.id); if (t.from !== d.from || t.to !== d.to || t.off) o[t.id] = { from: t.from, to: t.to, off: t.off || undefined }; });
  setQuickSetting('heroTh', Object.keys(o).length ? o : undefined); try { carOrdDirty = true; } catch (e) { } return '';
}
const mdToDate = (md) => { const y = new Date().getFullYear(); return y + '-' + md; };
function heroThRender() {
  const box = $('hero-th'); if (!box) return; const list = heroThCfg(), now = heroThemeNow(), sOff = !!getSettings().heroSnowOff;
  const row = (t) => { const ed = heroThEdit === t.id;
    return `<li class="py-2.5 ${ed ? '' : 'flex items-center gap-3'}">${ed ? '' : `<img src="${t.src}" alt="" class="h-9 w-14 shrink-0 object-contain" loading="lazy">
      <div class="min-w-0 flex-1"><p class="text-sm font-medium text-slate-800 dark:text-slate-100">${esc(t.name)}${now && now.id === t.id ? ' <span class="ml-1 rounded-full bg-emerald-500/15 px-1.5 py-px text-[10px] font-bold text-emerald-600 dark:text-emerald-400">heute aktiv</span>' : ''}</p>
      <button type="button" data-thed="${t.id}" class="text-xs font-semibold text-sky-600 dark:text-sky-300 ${t.off ? 'line-through opacity-60' : ''}">${mdTxt(t.from)} – ${mdTxt(t.to)} ✎</button></div>
      <input type="checkbox" data-thon="${t.id}" aria-label="${esc(t.name)} anzeigen" class="h-5 w-5 shrink-0 accent-emerald-600"${t.off ? '' : ' checked'}>`}
      ${ed ? `<div class="flex items-center gap-3"><img src="${t.src}" alt="" class="h-9 w-14 shrink-0 object-contain"><p class="text-sm font-semibold text-slate-800 dark:text-slate-100">${esc(t.name)}</p></div>
      <div class="mt-2 grid grid-cols-2 gap-2"><label class="text-xs text-slate-500 dark:text-slate-400">Von<input id="th-from" type="date" value="${mdToDate(t.from)}" class="mt-1 w-full min-w-0 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2.5 text-sm text-slate-900 dark:text-white"></label>
      <label class="text-xs text-slate-500 dark:text-slate-400">Bis<input id="th-to" type="date" value="${mdToDate(t.to)}" class="mt-1 w-full min-w-0 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2.5 text-sm text-slate-900 dark:text-white"></label></div>
      <p class="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Das Jahr spielt keine Rolle – gilt jedes Jahr. „Bis“ vor „Von“ = über den Jahreswechsel.</p>
      ${heroThErr ? `<p role="alert" class="mt-2 rounded-xl bg-red-50 dark:bg-red-950/50 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300">${esc(heroThErr)}</p>` : ''}
      <div class="mt-2 flex flex-wrap gap-2"><button type="button" data-thsave="${t.id}" class="rounded-xl bg-emerald-600 px-3 py-2 text-[13px] font-semibold text-white">Speichern</button>
      <button type="button" data-thcancel class="rounded-xl bg-slate-100 dark:bg-slate-800 px-3 py-2 text-[13px] font-semibold text-slate-700 dark:text-slate-200">Abbrechen</button>
      <button type="button" data-thdef="${t.id}" class="rounded-xl px-3 py-2 text-[13px] font-semibold text-slate-500 dark:text-slate-400">Standard (${mdTxt(HERO_PICS.find(x => x.id === t.id).from)} – ${mdTxt(HERO_PICS.find(x => x.id === t.id).to)})</button></div>` : ''}</li>`; };
  box.innerHTML = `<p class="text-sm font-medium text-slate-700 dark:text-slate-300">Themen-Bilder (erstes Bild)</p>
    <p class="text-left text-xs text-slate-500 dark:text-slate-400">Ersetzen in ihrem Zeitraum das erste Bild auf Start, die übrigen Bilder bleiben. Zeiträume dürfen sich nicht überschneiden.</p>
    <ul class="mt-1 divide-y divide-slate-200 dark:divide-slate-800">${list.map(row).join('')}
    <li class="flex items-center gap-3 py-2.5"><img src="${HERO_SNOW1.src}" alt="" class="h-9 w-14 shrink-0 object-contain" loading="lazy"><div class="min-w-0 flex-1"><p class="text-sm font-medium text-slate-800 dark:text-slate-100">Schnee &amp; Eis</p>
      <p class="text-left text-xs text-slate-500 dark:text-slate-400">automatisch bei DWD-Warnung Glätte/Frost/Schnee, wenn kein Thema gilt</p></div>
      <input type="checkbox" data-thsnow aria-label="Schnee-Bild bei Warnung anzeigen" class="h-5 w-5 shrink-0 accent-emerald-600"${sOff ? '' : ' checked'}></li></ul>`;
}
{ const box = $('hero-th');
  if (box) {
    box.addEventListener('click', (e) => {
      const ed = e.target.closest('[data-thed]'); if (ed) { heroThEdit = ed.dataset.thed; heroThErr = ''; heroThRender(); return; }
      if (e.target.closest('[data-thcancel]')) { heroThEdit = null; heroThErr = ''; heroThRender(); return; }
      const sv = e.target.closest('[data-thsave], [data-thdef]'); if (!sv) return;
      const id = sv.dataset.thsave || sv.dataset.thdef, list = heroThCfg(), t = list.find(x => x.id === id), d = HERO_PICS.find(x => x.id === id);
      if (sv.dataset.thdef) { t.from = d.from; t.to = d.to; }
      else { const f = $('th-from').value, to = $('th-to').value; if (!f || !to) { heroThErr = 'Bitte „Von“ und „Bis“ eintragen.'; heroThRender(); return; } t.from = f.slice(5); t.to = to.slice(5); }
      const err = heroThSave(list); if (err) { heroThErr = err; heroThRender(); return; }
      heroThEdit = null; heroThErr = ''; heroThRender(); appNote(t.name + ': ' + mdTxt(t.from) + ' – ' + mdTxt(t.to) + ' gespeichert – gilt ab dem nächsten Öffnen von Start.');
    });
    box.addEventListener('change', (e) => {
      if (e.target.matches('[data-thsnow]')) { setQuickSetting('heroSnowOff', e.target.checked ? undefined : true); try { carOrdDirty = true; } catch (er) { } return; }
      const on = e.target.closest('[data-thon]'); if (!on) return; const list = heroThCfg(), t = list.find(x => x.id === on.dataset.thon); t.off = !on.checked;
      const err = heroThSave(list); if (err) { on.checked = false; appNote(err); return; } heroThRender();
    });
    heroThRender();
    const o = showView; showView = function (name) { const r = o.apply(this, arguments); if (name === 'settings') try { heroThRender(); } catch (e) { } return r; };
  }
}
