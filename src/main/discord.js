// Discord login using OAuth2 (implicit grant) through the user's browser.
// The browser is sent back to a tiny local web server, which hands the token to the app.
const http = require('http');
const crypto = require('crypto');
const { shell } = require('electron');

const API = 'https://discord.com/api/v10';

const DONE_PAGE = (title, msg, ok) => `<!doctype html><html><head><meta charset="utf-8"><title>CreatorOne</title>
<style>body{margin:0;height:100vh;display:grid;place-items:center;background:#0b0d17;color:#e9ecff;font-family:Segoe UI,system-ui,sans-serif}
.card{padding:40px 48px;border-radius:20px;background:#141829;border:1px solid #262b45;text-align:center;max-width:420px}
h1{margin:0 0 8px;font-size:22px;color:${ok ? '#2ee6c0' : '#ff6b81'}}p{margin:0;color:#9aa3c7;line-height:1.5}</style></head>
<body><div class="card"><h1>${title}</h1><p>${msg}</p></div></body></html>`;

// Page Discord redirects to. The token arrives in the URL #fragment, which only the browser can read,
// so this page reads it and passes it to the local server.
const CALLBACK_PAGE = `<!doctype html><html><head><meta charset="utf-8"><title>CreatorOne</title></head>
<body style="background:#0b0d17;color:#e9ecff;font-family:Segoe UI,system-ui,sans-serif">
<script>
  const p = new URLSearchParams(location.hash.slice(1));
  const q = new URLSearchParams(location.search);
  const out = new URLSearchParams();
  for (const k of ['access_token','token_type','expires_in','state','error','error_description']) {
    const v = p.get(k) || q.get(k); if (v) out.set(k, v);
  }
  location.replace('/finish?' + out.toString());
</script></body></html>`;

let activeServer = null;

function login({ clientId, port, scope }) {
  return new Promise((resolve, reject) => {
    if (!clientId || clientId.startsWith('PASTE_')) {
      reject(new Error('Discord Client ID is not set. Add it to config.json (see README).'));
      return;
    }
    if (activeServer) { try { activeServer.close(); } catch {} activeServer = null; }

    const state = crypto.randomBytes(16).toString('hex');
    const redirectUri = `http://127.0.0.1:${port}/callback`;
    let finished = false;

    const server = http.createServer(async (req, res) => {
      const url = new URL(req.url, `http://127.0.0.1:${port}`);
      if (url.pathname === '/callback') {
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(CALLBACK_PAGE);
        return;
      }
      if (url.pathname === '/finish') {
        const q = url.searchParams;
        const fail = (msg) => {
          res.writeHead(200, { 'Content-Type': 'text/html' });
          res.end(DONE_PAGE('Login failed', msg, false));
          finish(new Error(msg));
        };
        if (q.get('error')) return fail(q.get('error_description') || q.get('error'));
        if (q.get('state') !== state) return fail('Security check failed. Please try logging in again.');
        const token = q.get('access_token');
        if (!token) return fail('Discord did not return a login token.');
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(DONE_PAGE('You’re logged in!', 'You can close this tab and go back to CreatorOne.', true));
        finish(null, {
          accessToken: token,
          expiresAt: Date.now() + (Number(q.get('expires_in')) || 604800) * 1000,
        });
        return;
      }
      res.writeHead(404); res.end();
    });

    const timer = setTimeout(() => finish(new Error('Login timed out. Please try again.')), 5 * 60 * 1000);

    function finish(err, result) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      setTimeout(() => { try { server.close(); } catch {} }, 1000);
      activeServer = null;
      err ? reject(err) : resolve(result);
    }

    server.on('error', (e) => finish(new Error(
      e.code === 'EADDRINUSE' ? `Port ${port} is busy. Close other apps using it and try again.` : e.message)));

    server.listen(port, '127.0.0.1', () => {
      activeServer = server;
      const auth = new URL('https://discord.com/oauth2/authorize');
      auth.searchParams.set('client_id', clientId);
      auth.searchParams.set('response_type', 'token');
      auth.searchParams.set('redirect_uri', redirectUri);
      auth.searchParams.set('scope', scope || 'identify');
      auth.searchParams.set('state', state);
      auth.searchParams.set('prompt', 'none');
      shell.openExternal(auth.toString());
    });
  });
}

function cancelLogin() {
  if (activeServer) { try { activeServer.close(); } catch {} activeServer = null; }
}

async function fetchUser(accessToken) {
  const res = await fetch(`${API}/users/@me`, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (res.status === 401) { const e = new Error('Session expired'); e.code = 401; throw e; }
  if (!res.ok) throw new Error(`Discord error ${res.status}`);
  const u = await res.json();
  const avatar = u.avatar
    ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.${u.avatar.startsWith('a_') ? 'gif' : 'png'}?size=128`
    : `https://cdn.discordapp.com/embed/avatars/${Number((BigInt(u.id) >> 22n) % 6n)}.png`;
  return { id: u.id, username: u.username, displayName: u.global_name || u.username, avatar };
}

// Is this person in the agency's server with the required role? (needs the guilds.members.read scope)
async function checkRole(accessToken, guildId, roleId) {
  const res = await fetch(`${API}/users/@me/guilds/${guildId}/member`, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (res.status === 401) return { ok: false, reason: 'expired' };
  if (res.status === 403) return { ok: false, reason: 'scope' };      // signed in before the role check existed
  if (res.status === 404) return { ok: false, reason: 'not-member' };
  if (res.status === 429) { const e = new Error('rate limited'); e.soft = true; throw e; }
  if (!res.ok) { const e = new Error(`Discord error ${res.status}`); e.soft = true; throw e; }
  const m = await res.json();
  return (m.roles || []).includes(String(roleId)) ? { ok: true } : { ok: false, reason: 'no-role' };
}

module.exports = { login, cancelLogin, fetchUser, checkRole };
