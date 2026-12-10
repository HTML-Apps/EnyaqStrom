/* =====================================================================
   Themen-Bilder für das ERSTE Start-Bild (nur Enyaq; die übrigen Bilder, z. B. die Heckansicht, bleiben normal):
   1) Themen mit Zeitraum (jährlich wiederkehrend, keine Überschneidungen):
      – eingebaut `HERO_PICS` (Weihnachten, Silvester; Bild im Repo), Abweichungen in `settings.heroTh` = {id: {from, to, off}}
      – eigene, hochgeladene `settings.heroPics` = [{id, name, from, to, off, v, aspect, extra}] (in SYNC_SET_KEYS);
        Bild je Thema privat in der Cloud `settings/timg_hero_<id>` {v, d} (cloud.setTireImg) + Zwischenspeicher `enyaq.himg.<id>` {v, d}.
        Aufbereitung im Browser `heroPrepImg`: max. 1100 px breit, Hintergrund per KI (IS-Net im Browser, `kiMask`) + Weiß vom Rand weg (Schatten bleibt als
        Schwarz mit Deckkraft nach Dunkelheit), zuschneiden, aspect/extra messen, WebP.
   Regel-Themen (`rule`, `HERO_RULES`): Advent nur an den vier Adventssonntagen (`adventSundays`), Fasching Weiberfastnacht–Aschermittwoch (`easterSun` − 52 … − 46), Ostern Karfreitag–Ostermontag (− 2 … + 1);
   an ihren Tagen vor allen festen Themen (4. Advent kann in Weihnachten fallen), keine Überschneidungsprüfung.
   2a) Wetterbilder `HERO_WX` mit `rank`, zusammen mit Schnee & Eis (4) und Regen (7) in eine Rangfolge sortiert; abschaltbar `settings.heroWxOff`.
   2) sonst Schnee & Eis (schnee1.webp), wenn heute amtlich (DWD) Glätte/Glatteis/Frost/Schnee gilt (abschaltbar `settings.heroSnowOff`).
   3) sonst Regen (regen.webp), wenn für heute Regen vorhergesagt ist (`rainNow`, abschaltbar `settings.heroRainOff`).
   Das gewählte Bild ersetzt `imgs[0]` in initCarousel. `enyaq.hero1` = {d: Tag, src} (bei eigenem Bild src = 'himg:<id>') → Früh-Skript.
   ===================================================================== */
const HERO_PICS = [
  { id: 'adv', name: 'Advent', src: '/Bilder/Enyaq/hero/advent.webp', aspect: 1.7176, extra: 0.0444, rule: 'advent' },   // nur an den 4 Adventssonntagen, hat an diesen Tagen Vorrang
  { id: 'fas', name: 'Fasching', src: '/Bilder/Enyaq/hero/fasching.webp', aspect: 1.7176, extra: 0.0458, rule: 'fasching' },   // Weiberfastnacht … Aschermittwoch (aus Ostern berechnet)
  { id: 'ost', name: 'Ostern', src: '/Bilder/Enyaq/hero/ostern.webp', aspect: 1.7176, extra: 0.0458, rule: 'ostern' },   // Karfreitag … Ostermontag (berechnet)
  { id: 'hal', name: 'Halloween', src: '/Bilder/Enyaq/hero/halloween.webp', aspect: 1.7221, extra: 0.0459, from: '10-29', to: '10-31' },   // extra wie die anderen Gemini-Bilder (gemessen hätte es die Kürbisse als Boden genommen)
  { id: 'xmas', name: 'Weihnachten', src: '/Bilder/Enyaq/hero/weihnachten.webp', aspect: 1.4706, extra: 0.0435, from: '12-20', to: '12-30' },
  { id: 'nye', name: 'Silvester', src: '/Bilder/Enyaq/hero/silvester.webp', aspect: 1.7176, extra: 0.0444, from: '12-31', to: '01-01' },
];
const HERO_SNOW1 = { name: 's1', src: '/Bilder/Enyaq/hero/schnee1.webp', aspect: 1.7176, extra: 0.0445, noHd: true };
const HERO_RAIN = { name: 'rain', src: '/Bilder/Enyaq/hero/regen.webp', aspect: 1.7244, extra: 0.042, noHd: true };
/* Regen heute laut Tages-Vorhersage (Zwischenspeicher der Verbrauchs-Prognose `enyaq.wxo4F`, src/09 wxoForecast): ≥ 1 mm und Wettercode
   Niesel/Regen/Schauer/Gewitter (51–67, 80–82, 95–99; Schnee 71–77/85–86 zählt nicht). Abschaltbar `settings.heroRainOff`. */
function rainNow() {
  if (getSettings().heroRainOff) return false;
  const c = load(KEY_WXO + 'F', null), t = (c && c.days || []).find(x => x.d === wxIso(new Date())), w = t && +t.w;
  return !!t && (+t.p || 0) >= 1 && ((w >= 51 && w <= 67) || (w >= 80 && w <= 82) || w >= 95);
}
const mdOf = (d) => String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const mdIn = (md, from, to) => from <= to ? md >= from && md <= to : md >= from || md <= to;   // über den Jahreswechsel: 12-31 … 01-01
const mdTxt = (md) => md ? md.slice(3) + '.' + md.slice(0, 2) + '.' : '–';
const himgLocal = (id) => { try { return JSON.parse(localStorage.getItem('enyaq.himg.' + id) || 'null'); } catch (e) { return null; } };
function heroThCfg() {
  const s = getSettings(), o = s.heroTh || {}, own = Array.isArray(s.heroPics) ? s.heroPics : [];
  return HERO_PICS.map(t => { const x = o[t.id] || {}; return { ...t, from: x.from || t.from, to: x.to || t.to, off: !!x.off, own: false }; })
    .concat(own.map(t => { const l = himgLocal(t.id); return { ...t, own: true, off: !!t.off, src: l && l.v === t.v ? l.d : '' }; }));
}
/* Adventssonntage: 4. Advent = letzter Sonntag vor dem 25.12., die anderen je 7 Tage davor */
function adventSundays(y) { const x = new Date(y, 11, 25); x.setDate(25 - (x.getDay() || 7)); return [21, 14, 7, 0].map(k => new Date(y, 11, x.getDate() - k)); }
const isAdventSunday = (d) => adventSundays(d.getFullYear()).some(a => a.getMonth() === d.getMonth() && a.getDate() === d.getDate());
/* Ostersonntag (Gregorianisch, anonymer Algorithmus); Fasching = Weiberfastnacht (Ostern − 52) … Aschermittwoch (Ostern − 46) */
function easterSun(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
    h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
    mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, mo - 1, da);
}
const dPlus = (x, n) => new Date(x.getFullYear(), x.getMonth(), x.getDate() + n);
const faschingRange = (y) => { const e = easterSun(y); return [dPlus(e, -52), dPlus(e, -46)]; };
const osternRange = (y) => { const e = easterSun(y); return [dPlus(e, -2), dPlus(e, 1)]; };   // Karfreitag … Ostermontag
const day0 = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
/* Regel aus einem berechneten Zeitraum je Jahr; Text zeigt den nächsten (oder laufenden) Zeitraum */
function heroRangeRule(rg, label) {
  return { hit: (d) => { const [a, b] = rg(d.getFullYear()), t = day0(d); return t >= a.getTime() && t <= b.getTime(); },
    txt: () => { const n = new Date(); let y = n.getFullYear(); if (day0(n) > rg(y)[1].getTime()) y++; const [a, b] = rg(y), f = (x) => x.getDate() + '.' + (x.getMonth() + 1) + '.';
      return label + ': ' + f(a) + ' – ' + f(b) + y; } };
}
/* Regel-Themen: Tage werden je Jahr berechnet; an ihren Tagen Vorrang vor festen Zeiträumen */
const HERO_RULES = {
  advent: { hit: (d) => isAdventSunday(d), txt: () => 'Adventssonntage: ' + adventSundays(new Date().getFullYear()).map(a => a.getDate() + '.' + (a.getMonth() + 1) + '.').join(', ') },
  fasching: heroRangeRule(faschingRange, 'Weiberfastnacht – Aschermittwoch'),
  ostern: heroRangeRule(osternRange, 'Karfreitag – Ostermontag'),
};
function heroThemeNow(d = new Date()) {
  const c = heroThCfg(), md = mdOf(d);
  return c.find(t => !t.off && t.rule && HERO_RULES[t.rule] && HERO_RULES[t.rule].hit(d)) || c.find(t => !t.off && !t.rule && mdIn(md, t.from, t.to)) || null;
}
const xmasNow = (d) => (heroThemeNow(d) || {}).id === 'xmas', nyeNow = (d) => (heroThemeNow(d) || {}).id === 'nye';
function snowNow() {
  if (getSettings().heroSnowOff) return false;
  const c = (typeof dwdData !== 'undefined' && dwdData) || load('enyaq.dwd', null), now = new Date(), end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const re = (getSettings().heroWxOff || {}).frz ? /GLÄTTE|GLATTEIS|FROST|SCHNEE/i : /GLÄTTE|GLATTEIS|SCHNEE/i;   // reine Frost-Warnung → Raureif-Bild (wenn an)
  return ((c && c.alerts) || []).some(a => re.test(a.ev || '') && (!a.on || new Date(a.on) < end) && (!a.off || new Date(a.off) > now));
}
/* Weitere Wetterbilder (vor Schnee & Eis, in Rangfolge). Abschalten je Bild: settings.heroWxOff = {id: true} (in SYNC_SET_KEYS).
   dwdToday(re): zwischengespeicherte DWD-Warnung, deren Ereignis passt und die heute gilt. wxToday(): Tages-Vorhersage (enyaq.wxo4F). */
function dwdToday(re) {
  const c = (typeof dwdData !== 'undefined' && dwdData) || load('enyaq.dwd', null), now = new Date(), end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return ((c && c.alerts) || []).some(a => re.test(a.ev || '') && (!a.on || new Date(a.on) < end) && (!a.off || new Date(a.off) > now));
}
const wxToday = () => { const c = load(KEY_WXO + 'F', null); return (c && c.days || []).find(x => x.d === wxIso(new Date())) || null; };
const HERO_WX = [
  { id: 'thu', rank: 2, name: 'Gewitter', src: '/Bilder/Enyaq/hero/gewitter.webp', aspect: 1.7176, extra: 0.0458, desc: 'automatisch bei Gewitter-Vorhersage oder DWD-Warnung Gewitter für heute',
    now: () => { const t = wxToday(); return (t && +t.w >= 95) || dwdToday(/GEWITTER/i); } },
  { id: 'sto', rank: 3, name: 'Sturm', src: '/Bilder/Enyaq/hero/sturm.webp', aspect: 1.7199, extra: 0.0458, desc: 'automatisch bei DWD-Warnung Sturm, Orkan oder Böen für heute',
    now: () => dwdToday(/STURM|ORKAN|BÖEN/i) },
  { id: 'fog', rank: 5, name: 'Nebel', src: '/Bilder/Enyaq/hero/nebel.webp', aspect: 1.7176, extra: 0.0431, desc: 'automatisch bei Nebel-Vorhersage oder DWD-Warnung Nebel für heute',
    now: () => { const t = wxToday(); return (t && (+t.w === 45 || +t.w === 48)) || dwdToday(/NEBEL/i); } },
  { id: 'frz', rank: 6, name: 'Raureif', src: '/Bilder/Enyaq/hero/raureif.webp', aspect: 1.7176, extra: 0.0458, desc: 'automatisch bei Tiefstwert ≤ 0 °C ohne Niederschlag oder DWD-Warnung Frost für heute',
    now: () => { const t = wxToday(), w = t ? +t.w : 0; return (t && t.lo != null && +t.lo <= 0 && (+t.p || 0) < 0.5 && !(w >= 71 && w <= 77) && !(w >= 85 && w <= 86)) || dwdToday(/FROST/i); } },
  { id: 'hot', rank: 8, name: 'Hitze', src: '/Bilder/Enyaq/hero/hitze.webp', aspect: 1.7244, extra: 0.0407, desc: 'automatisch bei Höchstwert ab 28 °C heute',
    now: () => { const t = wxToday(); return !!t && t.hi != null && +t.hi >= 28; } },
  { id: 'sun', rank: 9, name: 'Sonne', src: '/Bilder/Enyaq/hero/sonne.webp', aspect: 1.7221, extra: 0.0446, desc: 'automatisch, wenn heute heiter bis sonnig (Wettercode 0/1, kein Niederschlag)',
    now: () => { const t = wxToday(); return !!t && +t.w <= 1 && (+t.p || 0) < 0.2; } },
];
const heroWxOn = (w) => !(getSettings().heroWxOff || {})[w.id];
/* aus initCarousel (src/05) nach der eigenen Reihenfolge: nur das erste Bild tauschen */
function snowApply(imgs) {
  window.heroTheme = null;
  if (CAR_HERO[carProf().key] || !imgs.length) return;
  let th = heroThemeNow(); if (th && !th.src) { heroImgFetch(th.id); th = null; }   // eigenes Bild noch nicht auf diesem Gerät → erst nach dem Laden (nächstes Öffnen)
  /* Wetter in Rangfolge: Gewitter 2 · Sturm 3 · Schnee & Eis 4 · Nebel 5 · Raureif 6 · Regen 7 · Hitze 8 · Sonne 9 */
  const chain = HERO_WX.filter(heroWxOn).map(w => ({ rank: w.rank, id: w.id, now: w.now, img: { name: w.id, src: w.src, aspect: w.aspect, extra: w.extra, noHd: true } }))
    .concat([{ rank: 4, id: 'snow', now: snowNow, img: HERO_SNOW1 }, { rank: 7, id: 'rain', now: rainNow, img: HERO_RAIN }]).sort((a, b) => a.rank - b.rank);
  const wx = th ? null : chain.find(c => c.now());
  const m = th ? { name: th.id, src: th.src, aspect: th.aspect || 1.72, extra: th.extra || 0.04, noHd: true } : wx ? { ...wx.img } : null;
  if (m) { imgs[0] = m; window.heroTheme = th ? th.id : wx.id; }
  try { save('enyaq.hero1', { d: mdOf(new Date()), src: m ? (th && th.own ? 'himg:' + th.id : m.src) : '' }); } catch (e) { }
}

/* ---------- eigenes Bild: aufbereiten, hochladen, holen ---------- */
/* KI-Freistellen (wie tools/enyaq_schnee.py white_bg, dort mit rembg): IS-Net (Apache-2.0, Export aus rembg) uint8, eigene Datei `ki/isnet-q8.onnx` (siehe ki/LIESMICH.md), im Browser über
   onnxruntime-web (WASM, nur bei Bedarf von jsDelivr geladen). Modell einmalig ~44 MB → Cache Storage `ki-modell` (nicht „enyaq-…“, sonst löscht
   der Service Worker es bei jeder neuen Version). Ohne Netz/Fehler → einfaches Verfahren `heroFloodBg`. */
const KI_ORT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/', KI_MODEL = '/ki/isnet-q8.onnx';
let kiSess = null;
async function kiLoad(prog) {
  if (kiSess) return kiSess;
  if (!window.ort) await new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = KI_ORT + 'ort.wasm.min.js'; sc.onload = ok; sc.onerror = () => no(new Error('onnxruntime nicht ladbar')); document.head.appendChild(sc); });
  ort.env.wasm.wasmPaths = KI_ORT; ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
  let c = null; try { c = await caches.open('ki-modell'); } catch (e) { }
  const hit = c && await c.match(KI_MODEL); let buf;
  if (hit) buf = await hit.arrayBuffer();
  else {
    const r = await fetch(KI_MODEL); if (!r.ok) throw new Error('KI-Modell ' + r.status);
    const n = +r.headers.get('content-length') || 44.3e6, rd = r.body.getReader(), parts = []; let got = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; prog('KI-Modell wird geladen … ' + Math.min(99, Math.round(got / n * 100)) + ' % (einmalig, ca. 44 MB)'); }
    const blob = new Blob(parts); buf = await blob.arrayBuffer(); try { if (c) await c.put(KI_MODEL, new Response(blob)); } catch (e) { }
  }
  prog('KI wird gestartet …'); kiSess = await ort.InferenceSession.create(buf, { executionProviders: ['wasm'] }); return kiSess;
}
async function kiMask(cv, prog) {   // → Float32Array 0…1 je Pixel (Auto)
  const s = await kiLoad(prog), S = 1024, t = document.createElement('canvas'); t.width = t.height = S; const tx = t.getContext('2d'); tx.drawImage(cv, 0, 0, S, S);
  prog('Stellt das Auto frei …'); await new Promise(r => setTimeout(r, 40));
  const p = tx.getImageData(0, 0, S, S).data, SS = S * S, f = new Float32Array(3 * SS);
  for (let i = 0; i < SS; i++) { f[i] = p[i * 4] / 255 - 0.5; f[i + SS] = p[i * 4 + 1] / 255 - 0.5; f[i + 2 * SS] = p[i * 4 + 2] / 255 - 0.5; }
  const out = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', f, [1, 3, S, S]) }), o = out[s.outputNames[0]].data;
  let mn = Infinity, mx = -Infinity; for (let i = 0; i < SS; i++) { if (o[i] < mn) mn = o[i]; if (o[i] > mx) mx = o[i]; }
  const m = document.createElement('canvas'); m.width = m.height = S; const mc = m.getContext('2d'), md = mc.createImageData(S, S);
  for (let i = 0; i < SS; i++) { const v = Math.round((o[i] - mn) / (mx - mn || 1) * 255); md.data[i * 4] = md.data[i * 4 + 1] = md.data[i * 4 + 2] = v; md.data[i * 4 + 3] = 255; }
  mc.putImageData(md, 0, 0); const w = cv.width, h = cv.height, r = document.createElement('canvas'); r.width = w; r.height = h;
  const rc = r.getContext('2d'); rc.imageSmoothingQuality = 'high'; rc.drawImage(m, 0, 0, w, h); const rd = rc.getImageData(0, 0, w, h).data, car = new Float32Array(w * h);
  for (let i = 0; i < car.length; i++) car[i] = rd[i * 4] / 255; return car;
}
function heroFlood(w, h, ok) {   // vom Rand erreichbare Pixel mit ok(i) → Uint8Array
  const N = w * h, seen = new Uint8Array(N), st = new Int32Array(N); let n = 0;
  const push = (i) => { if (!seen[i] && ok(i)) { seen[i] = 1; st[n++] = i; } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); } for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  while (n) { const i = st[--n], x = i % w; if (x > 0) push(i - 1); if (x < w - 1) push(i + 1); if (i >= w) push(i - w); if (i < N - w) push(i + w); }
  return seen;
}
function heroKiApply(d, w, h, car, bgL) {   // Auto aus der KI-Maske, Scheiben gefüllt, reines Weiß am Rand weg, Schatten aus der Dunkelheit (nur heller Hintergrund)
  const N = w * h, L = (i) => (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3;
  const outside = heroFlood(w, h, (i) => car[i] <= 0.5); for (let i = 0; i < N; i++) if (!outside[i]) car[i] = 1;
  const wb = heroFlood(w, h, (i) => L(i) >= 247);
  for (let i = 0; i < N; i++) { const x = i % w; if (wb[i] || (x > 0 && wb[i - 1]) || (x < w - 1 && wb[i + 1]) || (i >= w && wb[i - w]) || (i < N - w && wb[i + w])) car[i] = 0; }
  const light = bgL > 200; let ground = -1;
  for (let i = 0; i < N; i++) {
    const c = car[i]; let sh = 0; if (light && c <= 0.5) sh = Math.min(1, Math.max(0, (1 - L(i) / 255 - 0.03) / 0.97) * 1.15);
    const a = Math.max(c, sh * (1 - c)); if (c <= 0.02) d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 0; d[i * 4 + 3] = Math.round(a * 255);
    if (c > 0.9) ground = (i / w) | 0;
  }
  return ground;
}
function heroFloodBg(d, w, h, bgL) {   // einfaches Verfahren ohne KI: heller Hintergrund vom Rand her (Schnee/helle Teile am Auto können mit verschwinden)
  const L = (i) => (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3, sat = (i) => Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) - Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
  const bg = heroFlood(w, h, (i) => L(i) >= bgL - 95 && sat(i) <= 26);
  for (let i = 0; i < w * h; i++) if (bg[i]) { const a = Math.min(1, Math.max(0, (bgL - 4 - L(i)) / (bgL * 0.9)) * 1.15); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 0; d[i * 4 + 3] = Math.round(a * 255); }
}
async function heroPrepImg(file, removeBg, prog = () => { }) {
  const bmp = await createImageBitmap(file), sc = Math.min(1, 1100 / bmp.width), w = Math.round(bmp.width * sc), h = Math.round(bmp.height * sc);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(bmp, 0, 0, w, h);
  const id = cx.getImageData(0, 0, w, h), d = id.data, N = w * h, L = (i) => (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3;
  let hasAlpha = false, ground = -1, ki = false; for (let i = 0; i < N; i += 7) if (d[i * 4 + 3] < 245) { hasAlpha = true; break; }
  if (removeBg && !hasAlpha) {
    const edge = []; for (let x = 0; x < w; x += 4) edge.push(L(x), L((h - 1) * w + x)); for (let y = 0; y < h; y += 4) edge.push(L(y * w), L(y * w + w - 1));
    edge.sort((a, b) => a - b); const bgL = edge[Math.floor(edge.length / 2)];   // Hintergrund-Helligkeit (Median am Rand)
    try { const car = await kiMask(cv, prog); ground = heroKiApply(d, w, h, car, bgL); ki = true; }
    catch (e) { console.warn('KI-Freistellen', e); heroFloodBg(d, w, h, bgL); }
    cx.putImageData(id, 0, 0);
  }
  prog('');
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) { let full = 0; for (let x = 0; x < w; x++) { const a = d[(y * w + x) * 4 + 3]; if (a > 12) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; } if (a > 250) full++; } if (!ki && full > w * 0.02) ground = y; }
  if (x1 < 0) throw new Error('leer');
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1, o = document.createElement('canvas'); o.width = cw; o.height = ch; o.getContext('2d').drawImage(cv, x0, y0, cw, ch, 0, 0, cw, ch);
  let q = 0.86, u = o.toDataURL('image/webp', q); while (u.length > 700000 && q > 0.5) { q -= 0.08; u = o.toDataURL('image/webp', q); }
  if (!u.startsWith('data:image/webp')) u = o.toDataURL('image/png');
  return { d: u, ki: removeBg && !hasAlpha ? ki : null, aspect: +(cw / ch).toFixed(4), extra: +Math.max(0, (y1 - Math.max(ground, y0)) / ch).toFixed(4) };
}
const heroFetching = {};
function heroImgFetch(id) {
  if (heroFetching[id] || !(window.cloud && cloud.getTireImg && cloud.isSignedIn && cloud.isSignedIn())) return; heroFetching[id] = 1;
  cloud.getTireImg('hero_' + id).then(c => { if (c && c.d) { try { localStorage.setItem('enyaq.himg.' + id, JSON.stringify({ v: c.v, d: c.d })); } catch (e) { } try { heroThRender(); } catch (e) { } } }).catch(() => { }).finally(() => { heroFetching[id] = 0; });
}
/* nach dem Cloud-Abgleich fehlende eigene Bilder holen */
{ const oc = window.onCloudPrefs; window.onCloudPrefs = function () { const r = oc && oc.apply(this, arguments);
  setTimeout(() => { try { heroThCfg().filter(t => t.own && !t.src).forEach(t => heroImgFetch(t.id)); heroThRender(); } catch (e) { } }, 800); return r; }; }

/* ---------- Einstellungen › Startseite › Bilder-Karussell: Themen-Bilder ---------- */
let heroThEdit = null, heroThErr = '', heroNew = null;   // heroNew = aufbereitetes Bild im Editor {d, aspect, extra, file}
function heroThDays(from, to) { const out = new Set(); for (let d = new Date(2024, 0, 1); d.getFullYear() === 2024; d.setDate(d.getDate() + 1)) { const md = mdOf(d); if (mdIn(md, from, to)) out.add(md); } return out; }
function heroThCheck(list) {
  const on = list.filter(t => !t.off && !t.rule);   // Regel-Themen (Advent) haben an ihren Tagen Vorrang, keine Überschneidungsprüfung
  for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) {
    const a = heroThDays(on[i].from, on[i].to), yr = [...heroThDays('01-01', '12-31')], f0 = yr.indexOf(on[j].from), ord = (x) => (yr.indexOf(x) - f0 + 366) % 366,
      both = [...heroThDays(on[j].from, on[j].to)].filter(x => a.has(x)).sort((x, y) => ord(x) - ord(y));   /* Reihenfolge ab Beginn des zweiten Zeitraums (Jahreswechsel) */
    if (both.length) return `„${on[i].name}“ und „${on[j].name}“ überschneiden sich (${mdTxt(both[0])}${both.length > 1 ? ' – ' + mdTxt(both[both.length - 1]) : ''}). Pro Tag darf nur ein Bild gelten.`;
  }
  return '';
}
function heroThSave(list) {
  const err = heroThCheck(list); if (err) return err;
  const o = {}; list.filter(t => !t.own).forEach(t => { const d = HERO_PICS.find(x => x.id === t.id); if (t.rule ? t.off : (t.from !== d.from || t.to !== d.to || t.off)) o[t.id] = t.rule ? { off: true } : { from: t.from, to: t.to, off: t.off || undefined }; });
  const own = list.filter(t => t.own).map(t => ({ id: t.id, name: t.name, from: t.from, to: t.to, off: t.off || undefined, v: t.v, aspect: t.aspect, extra: t.extra }));
  setQuickSetting('heroTh', Object.keys(o).length ? o : undefined); setQuickSetting('heroPics', own.length ? own : undefined);
  try { carOrdDirty = true; } catch (e) { } return '';
}
const mdToDate = (md) => new Date().getFullYear() + '-' + md;
const thIn = 'mt-1 w-full min-w-0 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2.5 text-sm text-slate-900 dark:text-white';
const thBtn = 'rounded-xl px-3 py-2 text-[13px] font-semibold';
const heroSortKey = (t) => t.from || ({ fasching: '02-10', ostern: '04-01', advent: '11-27' })[t.rule] || '12-31';
function heroThRender() {
  const box = $('hero-th'); if (!box) return; const list = heroThCfg(), now = heroThemeNow(), sOff = !!getSettings().heroSnowOff;
  const thumb = (src, id) => src ? `<button type="button" data-thpv="${id}" aria-label="Vorschau der Startseite" class="relative shrink-0 rounded-lg active:scale-95 transition"><img src="${src}" alt="" class="h-10 w-16 rounded-lg bg-slate-800 object-contain p-0.5" loading="lazy"><span aria-hidden="true" class="absolute -bottom-1.5 -right-1.5 flex h-[18px] w-[18px] items-center justify-center rounded-full border border-slate-600 bg-slate-900 text-[8px] text-slate-100">▶</span></button>` : `<span class="flex h-10 w-16 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-[10px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">lädt …</span>`;
  const editor = (t) => { const isNew = !t, own = !t || t.own, def = t && !t.own ? HERO_PICS.find(x => x.id === t.id) : null, img = heroNew ? heroNew.d : t && t.src;
    return `<li class="py-3"><p class="text-sm font-semibold text-slate-800 dark:text-slate-100">${isNew ? 'Neues Themen-Bild' : esc(t.name)}</p>
      <div class="mt-2 flex items-center gap-3">${img ? `<img src="${img}" alt="Vorschau" class="h-20 w-32 shrink-0 rounded-xl bg-slate-900 object-contain p-1">` : `<span class="flex h-20 w-32 shrink-0 items-center justify-center rounded-xl border-2 border-dashed border-slate-300 text-xs text-slate-400 dark:border-slate-700">kein Bild</span>`}
        ${own ? `<div class="min-w-0 flex-1"><label class="inline-block cursor-pointer ${thBtn} bg-slate-100 dark:bg-slate-800">${img ? 'Bild ersetzen' : 'Bild wählen'}<input id="th-file" type="file" accept="image/*" class="hidden"></label>
          <label class="mt-1.5 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300"><input id="th-rmbg" type="checkbox" checked class="h-4 w-4 accent-emerald-600">Hintergrund entfernen (KI)</label>
          <p id="th-prog" role="status" class="mt-0.5 hidden text-left text-[11px] font-semibold text-emerald-600 dark:text-emerald-400"></p>
          <p class="mt-0.5 text-left text-[11px] text-slate-500 dark:text-slate-400">Vorschau auf dunklem Grund. Beim ersten Mal lädt die KI einmalig ca. 44 MB (am besten im WLAN). Bilder mit durchsichtigem Hintergrund bleiben unverändert.</p></div>` : ''}</div>
      ${own ? `<label class="mt-2 block text-xs text-slate-500 dark:text-slate-400">Titel<input id="th-name" type="text" maxlength="30" value="${esc(t ? t.name : '')}" placeholder="z. B. Frühling" class="${thIn}"></label>` : ''}
      <div class="mt-2 grid grid-cols-2 gap-2"><label class="text-xs text-slate-500 dark:text-slate-400">Von<input id="th-from" type="date" value="${t ? mdToDate(t.from) : ''}" class="${thIn}"></label>
      <label class="text-xs text-slate-500 dark:text-slate-400">Bis<input id="th-to" type="date" value="${t ? mdToDate(t.to) : ''}" class="${thIn}"></label></div>
      <p class="mt-1 text-left text-[11px] text-slate-500 dark:text-slate-400">Das Jahr spielt keine Rolle – gilt jedes Jahr. „Bis“ vor „Von“ = über den Jahreswechsel.</p>
      ${heroThErr ? `<p role="alert" class="mt-2 rounded-xl bg-red-50 dark:bg-red-950/50 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300">${esc(heroThErr)}</p>` : ''}
      <div class="mt-2 flex flex-wrap gap-2"><button type="button" data-thsave="${t ? t.id : 'new'}" class="${thBtn} bg-emerald-600 text-white">Speichern</button>
      <button type="button" data-thcancel class="${thBtn} bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">Abbrechen</button>
      ${def ? `<button type="button" data-thdef="${t.id}" class="${thBtn} text-slate-500 dark:text-slate-400">Standard (${mdTxt(def.from)} – ${mdTxt(def.to)})</button>` : ''}
      ${t && t.own ? `<button type="button" data-thdel="${t.id}" class="${thBtn} ml-auto text-red-600 dark:text-red-400">Löschen</button>` : ''}</div></li>`; };
  const row = (t) => heroThEdit === t.id ? editor(t) : `<li class="flex items-center gap-3 py-2.5">${thumb(t.src, t.id)}
      <div class="min-w-0 flex-1"><p class="truncate text-sm font-medium text-slate-800 dark:text-slate-100">${esc(t.name)}${now && now.id === t.id ? ' <span class="ml-1 rounded-full bg-emerald-500/15 px-1.5 py-px text-[10px] font-bold text-emerald-600 dark:text-emerald-400">heute aktiv</span>' : ''}</p>
      ${t.rule ? `<p class="text-left text-xs font-semibold text-sky-600 dark:text-sky-300 ${t.off ? 'line-through opacity-60' : ''}">${HERO_RULES[t.rule].txt()}</p>`
        : `<button type="button" data-thed="${t.id}" class="text-xs font-semibold text-sky-600 dark:text-sky-300 ${t.off ? 'line-through opacity-60' : ''}">${mdTxt(t.from)} – ${mdTxt(t.to)} ✎</button>`}</div>
      <input type="checkbox" data-thon="${t.id}" aria-label="${esc(t.name)} anzeigen" class="h-5 w-5 shrink-0 accent-emerald-600"${t.off ? '' : ' checked'}></li>`;
  const keep = box.dataset.ed === String(heroThEdit) ? ['th-name', 'th-from', 'th-to', 'th-rmbg'].map(k => $(k) && [k, $(k).type === 'checkbox' ? $(k).checked : $(k).value]).filter(Boolean) : [];   // Eingaben im offenen Editor behalten
  box.dataset.ed = String(heroThEdit);
  box.innerHTML = `<p class="text-sm font-medium text-slate-700 dark:text-slate-300">Themen-Bilder (erstes Bild)</p>
    <p class="text-left text-xs text-slate-500 dark:text-slate-400">Ersetzen in ihrem Zeitraum das erste Bild auf Start, die übrigen Bilder bleiben. Bild antippen = Vorschau der Startseite. Zeiträume dürfen sich nicht überschneiden. Eigene Bilder liegen privat in deinem Konto.</p>
    <ul class="mt-1 divide-y divide-slate-200 dark:divide-slate-800">${[...list].sort((x, y) => heroSortKey(x).localeCompare(heroSortKey(y))).map(row).join('')}
    ${heroThEdit === 'new' ? editor(null) : ''}
    ${HERO_WX.map(w => `<li class="flex items-center gap-3 py-2.5">${thumb(w.src, w.id)}<div class="min-w-0 flex-1"><p class="text-sm font-medium text-slate-800 dark:text-slate-100">${esc(w.name)}${window.heroTheme === w.id ? ' <span class="ml-1 rounded-full bg-emerald-500/15 px-1.5 py-px text-[10px] font-bold text-emerald-600 dark:text-emerald-400">heute aktiv</span>' : ''}</p>
      <p class="text-left text-xs text-slate-500 dark:text-slate-400">${w.desc}, wenn kein Thema gilt</p></div>
      <input type="checkbox" data-thwx="${w.id}" aria-label="${esc(w.name)}-Bild anzeigen" class="h-5 w-5 shrink-0 accent-emerald-600"${heroWxOn(w) ? ' checked' : ''}></li>`).join('')}
    <li class="flex items-center gap-3 py-2.5">${thumb(HERO_SNOW1.src, 'snow')}<div class="min-w-0 flex-1"><p class="text-sm font-medium text-slate-800 dark:text-slate-100">Schnee &amp; Eis</p>
      <p class="text-left text-xs text-slate-500 dark:text-slate-400">automatisch bei DWD-Warnung Glätte/Frost/Schnee, wenn kein Thema gilt</p></div>
      <input type="checkbox" data-thsnow aria-label="Schnee-Bild bei Warnung anzeigen" class="h-5 w-5 shrink-0 accent-emerald-600"${sOff ? '' : ' checked'}></li>
    <li class="flex items-center gap-3 py-2.5">${thumb(HERO_RAIN.src, 'rain')}<div class="min-w-0 flex-1"><p class="text-sm font-medium text-slate-800 dark:text-slate-100">Regen${window.heroTheme === 'rain' ? ' <span class="ml-1 rounded-full bg-emerald-500/15 px-1.5 py-px text-[10px] font-bold text-emerald-600 dark:text-emerald-400">heute aktiv</span>' : ''}</p>
      <p class="text-left text-xs text-slate-500 dark:text-slate-400">automatisch, wenn für heute Regen (ab 1 mm) vorhergesagt ist und weder Thema noch Schnee gilt</p></div>
      <input type="checkbox" data-thrain aria-label="Regen-Bild anzeigen" class="h-5 w-5 shrink-0 accent-emerald-600"${getSettings().heroRainOff ? '' : ' checked'}></li></ul>
    ${heroThEdit ? '' : `<button type="button" data-thadd class="mt-1 w-full rounded-xl border-2 border-dashed border-slate-300 py-2.5 text-sm font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300">+ Themen-Bild hinzufügen</button>`}`;
  keep.forEach(([k, v]) => { const el = $(k); if (el) el.type === 'checkbox' ? el.checked = v : el.value = v; });
}
async function heroThSubmit(id) {
  const list = heroThCfg(), isNew = id === 'new', t = isNew ? { id: 'h' + Date.now().toString(36), own: true, off: false } : list.find(x => x.id === id);
  const f = $('th-from').value, to = $('th-to').value; if (!f || !to) return 'Bitte „Von“ und „Bis“ eintragen.';
  t.from = f.slice(5); t.to = to.slice(5);
  if (t.own) { const n = ($('th-name').value || '').trim(); if (!n) return 'Bitte einen Titel eintragen.'; t.name = n;
    if (!heroNew && !t.src) return 'Bitte ein Bild wählen.'; }
  if (isNew) list.push(t);
  const chk = heroThCheck(list); if (chk) return chk;
  if (heroNew) { t.v = Date.now(); t.aspect = heroNew.aspect; t.extra = heroNew.extra;
    try { localStorage.setItem('enyaq.himg.' + t.id, JSON.stringify({ v: t.v, d: heroNew.d })); } catch (e) { return 'Bild zu groß für den Gerätespeicher.'; }
    try { if (window.cloud && cloud.setTireImg && cloud.isSignedIn()) await cloud.setTireImg('hero_' + t.id, { v: t.v, d: heroNew.d }); else appNote('Bild nur auf diesem Gerät – zum Hochladen anmelden'); }
    catch (e) { appNote('Bild konnte nicht hochgeladen werden – nur auf diesem Gerät gespeichert'); try { syncErr(e); } catch (er) { } } }
  return heroThSave(list) || (appNote((t.name || '') + ': ' + mdTxt(t.from) + ' – ' + mdTxt(t.to) + ' gespeichert – gilt ab dem nächsten Öffnen von Start.'), '');
}
{ const box = $('hero-th');
  if (box) {
    box.addEventListener('click', async (e) => {
      if (e.target.closest('[data-thadd]')) { heroThEdit = 'new'; heroThErr = ''; heroNew = null; heroThRender(); return; }
      const ed = e.target.closest('[data-thed]'); if (ed) { heroThEdit = ed.dataset.thed; heroThErr = ''; heroNew = null; heroThRender(); return; }
      if (e.target.closest('[data-thcancel]')) { heroThEdit = null; heroThErr = ''; heroNew = null; heroThRender(); return; }
      const del = e.target.closest('[data-thdel]'); if (del) { const id = del.dataset.thdel, t = heroThCfg().find(x => x.id === id);
        if (!(await ask(`„${t.name}“ samt Bild löschen?`, { title: 'Themen-Bild löschen', ok: 'Löschen', danger: true }))) return;
        heroThSave(heroThCfg().filter(x => x.id !== id)); try { localStorage.removeItem('enyaq.himg.' + id); } catch (er) { } try { if (window.cloud && cloud.delTireImg) cloud.delTireImg('hero_' + id); } catch (er) { }
        heroThEdit = null; heroThRender(); return; }
      const df = e.target.closest('[data-thdef]'); if (df) { const d = HERO_PICS.find(x => x.id === df.dataset.thdef); $('th-from').value = mdToDate(d.from); $('th-to').value = mdToDate(d.to); return; }
      const sv = e.target.closest('[data-thsave]'); if (!sv) return; sv.disabled = true; sv.textContent = 'Speichert …';
      const err = await heroThSubmit(sv.dataset.thsave); if (err) { heroThErr = err; heroThRender(); return; }
      heroThEdit = null; heroThErr = ''; heroNew = null; heroThRender();
    });
    box.addEventListener('change', async (e) => {
      if (e.target.id === 'th-file' || e.target.id === 'th-rmbg') { const f = $('th-file').files[0] || (heroNew && heroNew.file); if (!f) return;
        const prog = (t) => { const el = $('th-prog'); if (el) { el.textContent = t; el.classList.toggle('hidden', !t); } };
        box.querySelectorAll('[data-thsave],#th-file,#th-rmbg').forEach(x => x.disabled = true); prog('Bild wird vorbereitet …');
        try { heroNew = { ...(await heroPrepImg(f, $('th-rmbg').checked, prog)), file: f }; heroThErr = ''; if (heroNew.ki === false) appNote('KI nicht erreichbar – einfaches Freistellen verwendet (Schnee/helle Teile können fehlen).'); }
        catch (er) { heroThErr = 'Bild konnte nicht gelesen werden.'; }
        heroThRender(); return; }
      if (e.target.matches('[data-thwx]')) { const o = { ...(getSettings().heroWxOff || {}) }; if (e.target.checked) delete o[e.target.dataset.thwx]; else o[e.target.dataset.thwx] = true;
        setQuickSetting('heroWxOff', Object.keys(o).length ? o : undefined); try { carOrdDirty = true; } catch (er) { } return; }
      if (e.target.matches('[data-thrain]')) { setQuickSetting('heroRainOff', e.target.checked ? undefined : true); try { carOrdDirty = true; } catch (er) { } return; }
      if (e.target.matches('[data-thsnow]')) { setQuickSetting('heroSnowOff', e.target.checked ? undefined : true); try { carOrdDirty = true; } catch (er) { } return; }
      const on = e.target.closest('[data-thon]'); if (!on) return; const list = heroThCfg(), t = list.find(x => x.id === on.dataset.thon); t.off = !on.checked;
      const err = heroThSave(list); if (err) { on.checked = false; appNote(err); return; } heroThRender();
    });
    heroThRender();
    const o = showView; showView = function (name) { const r = o.apply(this, arguments); if (name === 'settings') try { heroThRender(); } catch (e) { } return r; };
  }
}
