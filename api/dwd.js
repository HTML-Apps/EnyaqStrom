// Amtliche Wetterwarnungen des DWD für einen Ort (Widget-Badges + Banner, src/41-dwd-warnungen.js).
//   GET ?lat=49.35&lon=7.18 -> { at, alerts: [{ id, sev, ev, code, head, desc, instr, on, off }], loc }
// Quelle: Bright Sky (api.brightsky.dev/alerts, freie Schnittstelle zu den DWD-Open-Data-Warnungen, ohne Schlüssel; es gelten die
// Nutzungsbedingungen des DWD). Koordinaten auf 2 Nachkommastellen gerundet (≈ 1 km) → CDN-Zwischenspeicher je Ort 10 Min.
// Nur Wetter-Warnungen (category met), keine Testmeldungen.
export default async function handler(req, res) {
  const q = req.query || {}, lat = Number(q.lat), lon = Number(q.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return res.status(400).json({ error: 'lat/lon fehlt' });
  try {
    const u = 'https://api.brightsky.dev/alerts?lat=' + lat.toFixed(2) + '&lon=' + lon.toFixed(2) + '&tz=Europe/Berlin';
    const r = await fetch(u, { headers: { 'User-Agent': 'EnyaqStrom/1.0 (+https://enyaqstromapp.vercel.app)' }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) return res.status(502).json({ error: 'DWD-Quelle ' + r.status });
    const j = await r.json();
    const alerts = (j.alerts || []).filter(a => a.status !== 'test' && (a.category || 'met') === 'met').map(a => ({
      id: a.alert_id || String(a.id), sev: a.severity || 'minor', ev: a.event_de || a.event_en || '', code: a.event_code || null,
      head: a.headline_de || a.headline_en || '', desc: a.description_de || a.description_en || '', instr: a.instruction_de || '', on: a.onset || a.effective, off: a.expires || null }));
    const loc = j.location ? { name: j.location.name_short || j.location.name, district: j.location.district } : null;
    res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=1200');
    return res.status(200).json({ at: new Date().toISOString(), alerts, loc });
  } catch (e) { return res.status(502).json({ error: String(e.message || e).slice(0, 120) }); }
}
