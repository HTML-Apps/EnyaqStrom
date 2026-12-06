/* =====================================================================
   Garantie-Check (Variante B, Wissen › Mängel): Karte `#wg-card` über der Mängel-Liste.
   settings.warr = {end: 'JJJJ-MM-TT', km?: Grenze, d: {Punkt: Datum}} (in SYNC_SET_KEYS).
   Ohne Datum: Eingabe. Mehr als 8 Wochen vorher: kurze Zeile. Ab 8 Wochen vorher bis 14 Tage nach Ablauf: Countdown, 15 Segmente,
   Checkliste (aufklappbar) und Werkstatt-Liste (Checkliste + offene/gemeldete Mängel). Offene/gemeldete Mängel tragen bis Ablauf das Etikett „Garantie“.
   Beim Speichern des Datums: Erinnerung „Garantie-Check starten“ 8 Wochen vorher (Banner + Abend-Push über das Erinnerungs-System).
   ===================================================================== */
const WG_DAYS = 56;
const WG_GROUPS = [
  ['Papiere & Termin', [['vtr', 'Ablaufdatum und km-Grenze im Vertrag prüfen'], ['ter', 'Werkstatttermin buchen (Garantie-Durchsicht)'], ['rr', 'Rückrufe / offene Aktionen per FIN prüfen'], ['sw', 'Software-Stand prüfen, Updates einspielen lassen']]],
  ['Rundgang am Auto', [['ger', 'Geräusche: Knarzen, Klappern, Wind – Video aufnehmen'], ['dic', 'Dichtungen, Feuchtigkeit in Innenraum & Kofferraum'], ['lack', 'Lack, Zierleisten, Scheinwerfer beschlagen?'], ['lad', 'Ladeklappe, Ladedose, AC + DC laden testen'], ['kli', 'Klima / Wärmepumpe, Sitz- & Lenkradheizung'], ['inf', 'Infotainment, Kameras, Sensoren, Keyless, App'], ['fw', 'Fahrwerk: zieht? Lenkrad schief? Radlager-Brummen?']]],
  ['In der Werkstatt', [['fsp', 'Fehlerspeicher auslesen lassen'], ['12v', '12-V-Batterie testen lassen'], ['mg', 'Offene Mängel aus dem Tagebuch mitgeben'], ['auf', 'Reparaturauftrag vor Ablauf schriftlich']]],
];
const WG_ALL = WG_GROUPS.flatMap(g => g[1]);
let wgOpen = false, wgEdit = false;
const wgSet = () => { const w = (getSettings() || {}).warr; return w && typeof w === 'object' ? { end: w.end || '', km: w.km || null, d: w.d && typeof w.d === 'object' ? w.d : {} } : { end: '', km: null, d: {} }; };
const wgSave = (w) => setQuickSetting('warr', w.end || Object.keys(w.d).length ? { end: w.end || undefined, km: w.km || undefined, d: w.d } : undefined);
const wgDaysLeft = (w) => w.end ? Math.round((parseYMD(w.end) - parseYMD(ymd(new Date()))) / 864e5) : null;
const wgPhase = (w) => { const n = wgDaysLeft(w); return n == null ? 'none' : n > WG_DAYS ? 'early' : n >= -14 ? 'active' : 'over'; };
const wgMgOpen = () => getKb().items.filter(x => isMg(x) && mgSt(x) !== 'erledigt');
const wgLbl = (k, t) => k === 'mg' ? (() => { const n = wgMgOpen().length; return n ? n + (n === 1 ? ' offenen Mangel' : ' offene Mängel') + ' aus dem Tagebuch mitgeben' : t; })() : t;

/* Erinnerung „Garantie-Check starten“ (8 Wochen vorher) anlegen bzw. verschieben */
function wgReminder(w) {
  if (!w.end) return; const due = ymd(addDays(parseYMD(w.end), -WG_DAYS)), all = getReminders();
  const r = all.find(x => !x.doneAt && /garantie-check/i.test(x.title || ''));
  if (r) { if (r.dueDate === due) return; r.dueDate = due; commitReminders(all); }
  else { if (due < ymd(new Date())) return;
    commitReminders(all.concat(cleanRem({ id: Date.now(), title: 'Garantie-Check starten', note: 'Garantie-Verlängerung endet am ' + fmtDate(w.end) + '. Checkliste unter Wissen › Mängel.', dueDate: due, startDate: ymd(new Date()) }))); }
  try { renderReminders(); } catch (e) { }
}

function wgCard() {
  const el = $('wg-card'); if (!el) return;
  const show = kbCat === KB_MG && !$('kb-q').value.trim(); el.classList.toggle('hidden', !show); if (!show) return;
  const w = wgSet(), ph = wgPhase(w), n = wgDaysLeft(w), done = WG_ALL.filter(([k]) => w.d[k]).length;
  const btn = 'inline-flex items-center gap-1 rounded-xl px-3 py-2 text-[13px] font-semibold active:scale-95 transition';
  if (ph === 'none' || wgEdit) {
    el.className = 'rounded-3xl border border-violet-300 dark:border-violet-800 bg-violet-50 dark:bg-violet-950/40 p-4 text-left';
    el.innerHTML = `<p class="text-[11px] font-extrabold tracking-[.12em] text-violet-700 dark:text-violet-300">🛡️ GARANTIE-VERLÄNGERUNG</p>
      <p class="mt-1 text-[13px] text-slate-600 dark:text-slate-300">Wann endet sie? 8 Wochen vorher startet hier die Checkliste und du bekommst eine Erinnerung.</p>
      <div class="mt-3 grid grid-cols-[1.4fr_1fr] gap-2"><label class="text-xs text-slate-500 dark:text-slate-400">Endet am<input id="wg-end" type="date" value="${esc(w.end)}" class="mt-1 w-full min-w-0 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-900 dark:text-white"></label>
      <label class="text-xs text-slate-500 dark:text-slate-400">km-Grenze (optional)<input id="wg-km" type="number" inputmode="numeric" min="0" step="1000" value="${w.km || ''}" placeholder="–" class="mt-1 w-full min-w-0 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-900 dark:text-white"></label></div>
      <div class="mt-3 flex gap-2"><button type="button" data-wg="save" class="${btn} bg-violet-600 text-white">Speichern</button>${w.end ? `<button type="button" data-wg="cancel" class="${btn} bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200">Abbrechen</button>` : ''}</div>`;
    return;
  }
  const kmTxt = w.km ? ' · max. ' + fmt(w.km, 0) + ' km' : '', kmNow = (() => { try { return lastKnownKm(); } catch (e) { return 0; } })();
  const kmWarn = w.km && kmNow && w.km - kmNow < 3000 ? `<p class="mt-1 text-[12px] font-semibold text-amber-300">Nur noch ${fmt(Math.max(0, w.km - kmNow), 0)} km bis zur Grenze!</p>` : '';
  if (ph === 'early' || ph === 'over') {
    el.className = 'flex items-center gap-3 rounded-2xl bg-violet-50 dark:bg-violet-950/40 border border-violet-200 dark:border-violet-900 px-3.5 py-2.5 text-left';
    el.innerHTML = `<span class="text-lg" aria-hidden="true">🛡️</span><div class="min-w-0 flex-1 text-[13px] leading-snug text-slate-700 dark:text-slate-200">${ph === 'over' ? 'Garantie-Verlängerung abgelaufen am <b>' + fmtDate(w.end) + '</b>' : 'Garantie-Verlängerung bis <b>' + fmtDate(w.end) + '</b>' + kmTxt + '<br><span class="text-slate-500 dark:text-slate-400">Checkliste startet am ' + fmtDate(ymd(addDays(parseYMD(w.end), -WG_DAYS))) + ' (in ' + (n - WG_DAYS) + ' Tagen)</span>'}</div>
      <button type="button" data-wg="list" class="shrink-0 text-[12px] font-semibold text-violet-700 dark:text-violet-300">${wgOpen ? 'Zu' : 'Liste'}</button><button type="button" data-wg="edit" aria-label="Garantie-Datum ändern" class="shrink-0 text-slate-400">✎</button>`
;
    if (wgOpen) el.insertAdjacentHTML('beforeend', `<div class="basis-full w-full">${wgList(w, true)}</div>`), el.classList.add('flex-wrap');
    return;
  }
  el.className = 'rounded-3xl border border-violet-800 bg-gradient-to-br from-violet-950 via-violet-950 to-slate-900 p-4 text-left text-white shadow-sm';
  const seg = WG_ALL.map(([k]) => `<span class="h-1.5 flex-1 rounded-full ${w.d[k] ? 'bg-violet-500' : 'bg-slate-700'}"></span>`).join('');
  el.innerHTML = `<div class="flex items-baseline justify-between gap-2"><p class="text-[11px] font-extrabold tracking-[.12em] text-violet-300">🛡️ GARANTIE ${n >= 0 ? 'ENDET' : 'ENDETE'} ${esc(fmtDate(w.end))}</p>
      <div class="flex items-baseline gap-2"><span class="font-barlow text-[28px] font-bold leading-none">${n >= 0 ? n + ' T' : 'vorbei'}</span><button type="button" data-wg="edit" aria-label="Garantie-Datum ändern" class="text-violet-300/70">✎</button></div></div>
    <div class="mt-2.5 flex gap-1" aria-label="${done} von ${WG_ALL.length} erledigt">${seg}</div>
    <p class="mt-1.5 text-[12px] text-slate-300">Checkliste ${done}/${WG_ALL.length}${kmTxt}${wgMgOpen().length ? ' · ' + wgMgOpen().length + (wgMgOpen().length === 1 ? ' offener Mangel geht' : ' offene Mängel gehen') + ' in die Werkstatt-Liste ein' : ''}</p>${kmWarn}
    <div class="mt-3 flex flex-wrap gap-2"><button type="button" data-wg="list" aria-expanded="${wgOpen}" class="${btn} bg-violet-600 text-white">${wgOpen ? 'Checkliste zuklappen' : 'Checkliste öffnen'}</button><button type="button" data-wg="share" class="${btn} bg-white/10 text-white">📋 Werkstatt-Liste</button></div>
    ${wgOpen ? wgList(w) : ''}`;
}
function wgList(w, light) {
  const sub = light ? 'text-violet-700 dark:text-violet-300' : 'text-violet-300', txt = light ? 'text-slate-800 dark:text-slate-100' : 'text-slate-100', off = light ? 'text-slate-400 dark:text-slate-500' : 'text-slate-500';
  return `<div class="mt-3">` + WG_GROUPS.map(([g, L], gi) => `<p class="${gi ? 'mt-3' : ''} text-[10.5px] font-extrabold tracking-[.12em] ${sub}">${g.toUpperCase()}</p>`
    + L.map(([k, t]) => { const d = !!w.d[k];
      return `<button type="button" role="checkbox" aria-checked="${d}" data-wgk="${k}" class="flex w-full items-center gap-2.5 py-1.5 text-left text-[13.5px] ${d ? off + ' line-through' : txt}">
        <span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[12px] ${d ? 'bg-violet-600 text-white' : 'border-[1.6px] border-slate-500'}">${d ? '✓' : ''}</span><span class="min-w-0 flex-1">${esc(wgLbl(k, t))}</span>${d && w.d[k] !== true ? `<span class="shrink-0 text-[10.5px] no-underline ${off}">${esc(mgDate(w.d[k]).slice(0, 6))}</span>` : ''}</button>`; }).join('')).join('') + `</div>`;
}
async function wgShare(btn) {
  const w = wgSet(), mg = wgMgOpen().sort((a, b) => String(a.seen || '').localeCompare(String(b.seen || '')));
  let km = null; try { const c = ltmCarKm(); km = c && c.km; } catch (e) { } if (!km) try { km = lastKnownKm(); } catch (e) { }
  const t = carName() + ' – Garantie-Durchsicht vor Ablauf der Garantie-Verlängerung am ' + fmtDate(w.end) + (km ? ' (km ' + fmt(km, 0) + ')' : '') + '\n\n'
    + 'Bitte prüfen:\n- Fehlerspeicher auslesen\n- 12-V-Batterie testen\n- Offene Rückrufe / Aktionen zur FIN\n- Software-Stand / Updates\n'
    + (mg.length ? '\nMängel:\n' + mg.map((x, i) => (i + 1) + '. ' + x.title + ' (' + mgArt(x)[2] + (mgSt(x) === 'gemeldet' ? ', bereits gemeldet' : '') + ')'
      + (x.seen ? ' – seit ' + mgDate(x.seen) : '') + (x.km ? ' / ' + fmt(x.km, 0) + ' km' : '') + ((x.occ || []).length ? ' · ' + (x.occ.length + 1) + '× aufgetreten' : '')
      + (x.text ? '\n   ' + x.text.replace(/\n+/g, ' ').slice(0, 300) : '') + (x.files || []).map(f => '\n   Foto: ' + dvLink(f.id)).join('')).join('\n') + '\n' : '')
    + '\nBitte Reparaturauftrag vor Ablauf schriftlich bestätigen. Danke!';
  try { if (navigator.share) await navigator.share({ title: 'Garantie-Durchsicht ' + carShort(), text: t }); else { await navigator.clipboard.writeText(t); btn.textContent = 'Kopiert ✓'; setTimeout(() => wgCard(), 1800); } } catch (e) { }
}
/* Karte anlegen (vor der Mängel-Zeile) + Klicks */
{ const bar = $('kb-mg-bar'), el = document.createElement('div'); el.id = 'wg-card'; el.className = 'hidden'; bar.parentNode.insertBefore(el, bar);
  el.addEventListener('click', (e) => {
    const k = e.target.closest('[data-wgk]'); if (k) { const w = wgSet(); if (w.d[k.dataset.wgk]) delete w.d[k.dataset.wgk]; else w.d[k.dataset.wgk] = ymd(new Date()); wgSave(w); wgCard(); return; }
    const b = e.target.closest('[data-wg]'); if (!b) return; const a = b.dataset.wg;
    if (a === 'list') { wgOpen = !wgOpen; wgCard(); }
    else if (a === 'edit') { wgEdit = true; wgCard(); }
    else if (a === 'cancel') { wgEdit = false; wgCard(); }
    else if (a === 'share') wgShare(b);
    else if (a === 'save') { const end = $('wg-end').value, km = Number($('wg-km').value) || null;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(end)) { appNote('Bitte ein Datum eintragen.'); return; }
      const w = wgSet(); w.end = end; w.km = km; wgSave(w); wgEdit = false; wgReminder(w); wgCard(); renderKb();
      appNote('Gespeichert – Erinnerung am ' + fmtDate(ymd(addDays(parseYMD(end), -WG_DAYS)))); }
  });
}
/* Mängel-Liste: Etikett „Garantie“ an offenen/gemeldeten Mängeln, solange die Garantie läuft */
{ const o = renderKb; renderKb = function () { const r = o.apply(this, arguments);
  try { wgCard(); const w = wgSet(), n = wgDaysLeft(w);
    if (w.end && n >= 0) { const ids = new Set(wgMgOpen().map(x => String(x.id)));
      $('kb-list').querySelectorAll('[data-kb]').forEach(b => { if (!ids.has(b.dataset.kb) || b.querySelector('[data-wgtag]')) return;
        const st = b.lastElementChild; st.insertAdjacentHTML('beforebegin', '<span data-wgtag class="shrink-0 rounded-full border border-violet-400 dark:border-violet-600 px-1.5 py-px text-[10px] font-semibold text-violet-700 dark:text-violet-300">Garantie</span>'); }); }
  } catch (e) { } return r; }; }
