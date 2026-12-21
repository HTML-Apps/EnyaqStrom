// Vercel Function: dauerhafte Google-Freigabe (Google Tasks + Drive „nur eigene Dateien“), damit die App ohne Google-Fenster an
// Tasks und Drive kommt. Einmal zustimmen → Google gibt dem Server ein Refresh-Token; das liegt verschlüsselt in
// enyaqStrom/<uid>/settings/google (lib/fs.js seal). Die App holt sich damit bei Bedarf ein kurzlebiges Zugriffstoken.
//   GET  /api/google?action=status   (Firebase-Token) -> { linked }
//   GET  /api/google?action=start    (Firebase-Token) -> { url }   Zustimmungsseite von Google (App leitet dorthin weiter)
//   GET  /api/google?code=…&state=…  Rücksprung von Google (ohne Firebase-Token, „state“ ist signiert) -> Weiterleitung /?go=gt-ok bzw. gt-err
//   GET  /api/google?action=token    (Firebase-Token) -> { access_token, expires_in }
//   GET  /api/google?action=calendar&from&to (Firebase-Token, auch von der Feed-App per CORS) -> { events }
//   GET  /api/google?action=start&ret=feed  -> nach der Zustimmung zurück zur Feed-App (/?cal=ok|err)
//   POST /api/google {action:'unlink'} (Firebase-Token) -> Freigabe bei Google widerrufen und löschen
// Vercel-Variablen: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET (OAuth-Client „Webanwendung“ im Google-Cloud-Projekt der Firebase-App),
// dort als autorisierte Weiterleitungs-URI eingetragen: https://enyaqstromapp.vercel.app/api/google
import { verifyUser } from '../lib/auth.js';
import { fsGetStrings, fsSetStrings, seal, unseal, sign } from '../lib/fs.js';

const SCOPES = ['openid', 'email', 'https://www.googleapis.com/auth/tasks', 'https://www.googleapis.com/auth/drive.file', 'https://www.googleapis.com/auth/calendar.readonly'];
const CAL_SCOPE = 'https://www.googleapis.com/auth/calendar.readonly';
const FEED = 'https://feed-omega-nine.vercel.app';                        // Feed-App: darf Status/Start/Kalender lesen (CORS, nur GET) und wird nach der Zustimmung dorthin zurückgeleitet
const norm = (e) => String(e || '').trim().toLowerCase().replace(/@googlemail\.com$/, '@gmail.com');
const docPath = (uid) => `enyaqStrom/${uid}/settings/google`;
const redirectUri = (req) => process.env.GOOGLE_REDIRECT_URI || 'https://' + (req.headers['x-forwarded-host'] || req.headers.host) + '/api/google';
const back = (res, q, ret) => {
  if (ret === 'feed') { const ok = q === 'gt-ok', m = (q.split('&m=')[1] || ''); res.setHeader('Location', FEED + '/?cal=' + (ok ? 'ok' : 'err') + (m ? '&m=' + m : '')); }
  else res.setHeader('Location', '/?go=' + q);
  return res.status(302).end();
};

async function storedRt(uid) {
  const d = await fsGetStrings(docPath(uid)).catch(() => null);
  try { return d && d.rt ? unseal(d.rt) : null; } catch { return null; }
}
async function googleToken(params) {
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET, ...params }) });
  return { ok: r.ok, status: r.status, j: await r.json().catch(() => ({})) };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.headers.origin === FEED) { res.setHeader('Access-Control-Allow-Origin', FEED); res.setHeader('Vary', 'Origin'); res.setHeader('Access-Control-Allow-Headers', 'Authorization'); res.setHeader('Access-Control-Allow-Methods', 'GET'); res.setHeader('Access-Control-Max-Age', '600'); }
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET || !process.env.FIREBASE_SERVICE_ACCOUNT)
    return req.query.code ? back(res, 'gt-err&m=' + encodeURIComponent('Server noch nicht eingerichtet')) : res.status(503).json({ error: 'Google-Zugang auf dem Server noch nicht eingerichtet (GOOGLE_CLIENT_ID/SECRET fehlen)' });

  /* Rücksprung von Google nach der Zustimmung */
  if (req.method === 'GET' && (req.query.code || req.query.error)) {
    if (req.query.error) { let ret; try { ret = JSON.parse(Buffer.from(String(req.query.state || '').split('~')[0], 'base64url').toString('utf8')).ret; } catch { }
      return back(res, 'gt-err&m=' + encodeURIComponent(req.query.error === 'access_denied' ? 'Zustimmung abgebrochen' : String(req.query.error)), ret === 'feed' ? 'feed' : undefined); }
    const [body, sig] = String(req.query.state || '').split('~');
    if (!body || sig !== sign(body)) return back(res, 'gt-err&m=' + encodeURIComponent('Ungültige Anfrage'));
    let st; try { st = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); } catch { return back(res, 'gt-err&m=' + encodeURIComponent('Ungültige Anfrage')); }
    if (!st.uid || Date.now() - st.t > 15 * 60e3) return back(res, 'gt-err&m=' + encodeURIComponent('Zu lange gewartet – bitte nochmal'), st.ret);
    const t = await googleToken({ grant_type: 'authorization_code', code: String(req.query.code), redirect_uri: redirectUri(req) });
    if (!t.ok) return back(res, 'gt-err&m=' + encodeURIComponent('Google: ' + (t.j.error_description || t.j.error || t.status)), st.ret);
    if (!t.j.refresh_token) return back(res, 'gt-err&m=' + encodeURIComponent('Google hat keine dauerhafte Freigabe geliefert'), st.ret);
    /* Das gewählte Google-Konto muss das angemeldete sein (sonst kämen fremde Aufgaben in die App) */
    let mail = ''; try { mail = JSON.parse(Buffer.from(String(t.j.id_token).split('.')[1], 'base64url').toString('utf8')).email; } catch { }
    if (norm(mail) !== norm(st.email)) {
      await fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(t.j.refresh_token), { method: 'POST' }).catch(() => { });
      return back(res, 'gt-err&m=' + encodeURIComponent('Bitte dasselbe Google-Konto wählen wie in der App (' + st.email + ')'), st.ret);
    }
    await fsSetStrings(docPath(st.uid), { rt: seal(t.j.refresh_token), scope: t.j.scope || '', at: new Date().toISOString() });
    return back(res, 'gt-ok', st.ret);
  }

  const user = await verifyUser(req);
  if (!user) return res.status(401).json({ error: 'Nicht angemeldet' });
  const action = String(req.query.action || req.body?.action || '');

  if (action === 'start') {
    const body = Buffer.from(JSON.stringify({ uid: user.uid, email: user.email, t: Date.now(), ...(req.query.ret === 'feed' ? { ret: 'feed' } : {}) })).toString('base64url');
    const q = new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID, redirect_uri: redirectUri(req), response_type: 'code', scope: SCOPES.join(' '),
      access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true', login_hint: user.email, state: body + '~' + sign(body) });
    return res.status(200).json({ url: 'https://accounts.google.com/o/oauth2/v2/auth?' + q });
  }
  if (action === 'status') { const d = await fsGetStrings(docPath(user.uid)).catch(() => null); return res.status(200).json({ linked: !!(await storedRt(user.uid)), calendar: !!(d && String(d.scope || '').includes(CAL_SCOPE)) }); }
  /* Termine aus allen sichtbaren Google-Kalendern (Feed-App): ?action=calendar&from=ISO&to=ISO → { events: [{ title, start, end, allDay, color, cal }] } */
  if (action === 'calendar') {
    const d = await fsGetStrings(docPath(user.uid)).catch(() => null), rt = await storedRt(user.uid);
    if (!rt) return res.status(404).json({ error: 'Nicht verbunden', needLink: true });
    if (!String(d?.scope || '').includes(CAL_SCOPE)) return res.status(403).json({ error: 'Kalender noch nicht freigegeben', needLink: true });
    const t = await googleToken({ grant_type: 'refresh_token', refresh_token: rt });
    if (!t.ok) return res.status(t.j.error === 'invalid_grant' ? 410 : 502).json({ error: 'Google: ' + (t.j.error_description || t.j.error || t.status), needLink: t.j.error === 'invalid_grant' });
    const H = { Authorization: 'Bearer ' + t.j.access_token };
    const from = new Date(String(req.query.from || '')), to = new Date(String(req.query.to || ''));
    if (isNaN(from) || isNaN(to) || to - from > 8 * 864e5 || to <= from) return res.status(400).json({ error: 'Zeitraum ungültig' });
    const cl = await fetch('https://www.googleapis.com/calendar/v3/users/me/calendarList?minAccessRole=reader&maxResults=50', { headers: H });
    if (cl.status === 403) return res.status(403).json({ error: 'Kalender-Zugriff fehlt (Google Calendar API aktiviert?)', needLink: false, api: true });
    if (!cl.ok) return res.status(502).json({ error: 'Google-Kalenderliste: ' + cl.status });
    const cals = ((await cl.json()).items || []).filter(c => c.selected !== false && !c.hidden).slice(0, 12);
    const q = new URLSearchParams({ timeMin: from.toISOString(), timeMax: to.toISOString(), singleEvents: 'true', orderBy: 'startTime', maxResults: '50' });
    const lists = await Promise.all(cals.map(async c => {
      const r = await fetch('https://www.googleapis.com/calendar/v3/calendars/' + encodeURIComponent(c.id) + '/events?' + q, { headers: H }).catch(() => null);
      if (!r || !r.ok) return [];
      return ((await r.json()).items || []).filter(e => e.status !== 'cancelled' && !(e.attendees || []).some(a => a.self && a.responseStatus === 'declined'))
        .map(e => ({ title: e.summary || '(ohne Titel)', start: e.start?.dateTime || e.start?.date, end: e.end?.dateTime || e.end?.date, allDay: !e.start?.dateTime, color: e.colorId ? null : (c.backgroundColor || null), cal: c.summaryOverride || c.summary || '' }));
    }));
    const events = lists.flat().sort((a, b) => String(a.start).localeCompare(String(b.start)));
    return res.status(200).json({ events });
  }
  if (action === 'token') {
    const rt = await storedRt(user.uid); if (!rt) return res.status(404).json({ error: 'Nicht verbunden', linked: false });
    const t = await googleToken({ grant_type: 'refresh_token', refresh_token: rt });
    if (!t.ok) {
      if (t.j.error === 'invalid_grant') { await fsSetStrings(docPath(user.uid), { rt: '', at: new Date().toISOString() }).catch(() => { }); return res.status(410).json({ error: 'Google-Freigabe abgelaufen oder widerrufen – bitte neu verbinden', linked: false }); }
      return res.status(502).json({ error: 'Google: ' + (t.j.error_description || t.j.error || t.status) });
    }
    return res.status(200).json({ access_token: t.j.access_token, expires_in: t.j.expires_in || 3600 });
  }
  if (action === 'unlink' && req.method === 'POST') {
    const rt = await storedRt(user.uid);
    if (rt) await fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(rt), { method: 'POST' }).catch(() => { });
    await fsSetStrings(docPath(user.uid), { rt: '', at: new Date().toISOString() });
    return res.status(200).json({ ok: true });
  }
  return res.status(400).json({ error: 'Unbekannte Aktion' });
}
