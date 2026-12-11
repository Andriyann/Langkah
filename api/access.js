import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';
import { appShell } from '../lib/app-shell.mjs';

const ownerEmail = 'andriyann81@gmail.com';
const sessionAge = 8 * 60 * 60;
const flowAge = 10 * 60;
const grants = 'langkah:access:grants';
const sessionCookie = '__Host-langkah-session';
const flowCookie = '__Host-langkah-flow';
const tokenPattern = /^[A-Za-z0-9_-]{43}$/;
const emailPattern = /^[^\s@<>]{1,64}@[^\s@<>]+\.[^\s@<>]+$/;
const randomToken = () => randomBytes(32).toString('base64url');
const hash = value => createHash('sha256').update(value).digest('base64url');
const sessionKey = token => `langkah:session:${hash(token)}`;
const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);

function cookie(name, value, age) {
  return `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
}

function readCookie(req, name) {
  const prefix = `${name}=`;
  return req.headers.cookie?.split(';').map(part => part.trim())
    .find(part => part.startsWith(prefix))?.slice(prefix.length) ?? '';
}

function redirect(res, location, cookies = []) {
  res.setHeader('Location', location);
  if (cookies.length) res.setHeader('Set-Cookie', cookies);
  res.status(303).end();
}

function page(res, status, title, content) {
  res.status(status).setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end(`<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title} · Langkah</title>
  <link rel="stylesheet" href="/style.css">
</head>
<body data-access>
  <main class="access-card">
    <div class="brand"><span>↗</span> Langkah</div>
    <h1>${title}</h1>
    ${content}
  </main>
</body>
</html>`);
}

function configuration() {
  const {
    GOOGLE_CLIENT_ID: clientId,
    GOOGLE_CLIENT_SECRET: clientSecret,
    KV_REST_API_URL: redisUrl,
    KV_REST_API_TOKEN: redisToken
  } = process.env;
  if (!clientId || !clientSecret || !redisUrl || !redisToken) return null;

  const origin = new URL(process.env.LANGKAH_ORIGIN || 'https://langkah-chi.vercel.app').origin;
  const oauth = new OAuth2Client(clientId, clientSecret, `${origin}/api/access?action=callback`);
  const redis = async (...command) => {
    const response = await fetch(redisUrl, {
      method: 'POST',
      headers: { Authorization: `Bearer ${redisToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(command),
      signal: AbortSignal.timeout(5000)
    });
    if (!response.ok) throw new Error('Redis request failed');
    const payload = await response.json();
    if (payload.error) throw new Error('Redis command failed');
    return payload.result;
  };
  return { origin, oauth, clientId, redis };
}

async function currentSession(req, redis) {
  const token = readCookie(req, sessionCookie);
  if (!tokenPattern.test(token)) return null;
  const stored = await redis('GET', sessionKey(token));
  if (!stored) return null;
  const session = JSON.parse(stored);
  if (session.email === ownerEmail) return session;
  const grant = await redis('HGET', grants, session.email);
  return grant && grant === session.grant ? session : null;
}

function startLogin(res, oauth) {
  const state = randomToken();
  const nonce = randomToken();
  const verifier = randomToken();
  const location = oauth.generateAuthUrl({
    scope: ['openid', 'email'],
    prompt: 'select_account',
    state,
    nonce,
    code_challenge: hash(verifier),
    code_challenge_method: 'S256'
  });
  redirect(res, location, [cookie(flowCookie, [state, nonce, verifier].join('.'), flowAge)]);
}

async function finishLogin(req, res, query, { oauth, clientId, redis }) {
  const clearFlow = cookie(flowCookie, '', 0);
  const [state, nonce, verifier] = readCookie(req, flowCookie).split('.');
  const returnedState = query.get('state') ?? '';
  const code = query.get('code');
  if (![state, nonce, verifier, returnedState].every(value => tokenPattern.test(value ?? ''))
    || !timingSafeEqual(Buffer.from(state), Buffer.from(returnedState)) || !code) {
    return redirect(res, '/?login=gagal', [clearFlow]);
  }

  let identity;
  try {
    const { tokens } = await oauth.getToken({ code, codeVerifier: verifier });
    const ticket = await oauth.verifyIdToken({ idToken: tokens.id_token, audience: clientId });
    identity = ticket.getPayload();
  } catch {
    return redirect(res, '/?login=gagal', [clearFlow]);
  }
  const email = identity?.email?.toLowerCase();
  const authoritativeEmail = email?.endsWith('@gmail.com') || Boolean(identity?.hd);
  if (identity?.nonce !== nonce || identity.email_verified !== true
    || !identity.sub || !authoritativeEmail || !emailPattern.test(email ?? '')) {
    return redirect(res, '/?login=ditolak', [clearFlow]);
  }

  const grant = email === ownerEmail ? null : await redis('HGET', grants, email);
  if (email !== ownerEmail && !grant) return redirect(res, '/?login=ditolak', [clearFlow]);

  const token = randomToken();
  const previous = readCookie(req, sessionCookie);
  if (tokenPattern.test(previous)) await redis('DEL', sessionKey(previous));
  await redis('SET', sessionKey(token), JSON.stringify({ email, sub: identity.sub, grant }), 'EX', sessionAge);
  redirect(res, '/', [clearFlow, cookie(sessionCookie, token, sessionAge)]);
}

async function renderAccess(res, redis, query) {
  const entries = await redis('HKEYS', grants);
  const rows = entries.sort().map(email => `<li>
    <span>${escapeHtml(email)}</span>
    <form method="post" action="/api/access?action=revoke">
      <input type="hidden" name="email" value="${escapeHtml(email)}">
      <button class="quiet">Cabut akses</button>
    </form>
  </li>`).join('');
  const feedback = {
    added: 'Akses diberikan.',
    revoked: 'Akses dicabut.',
    invalid: 'Masukkan alamat email yang valid.',
    existing: 'Alamat ini sudah memiliki akses.'
  }[query.get('status')];
  page(res, 200, 'Kelola akses', `
    <p><a href="/">Kembali ke Langkah</a></p>
    <p>Izinkan akun Gmail atau Google Workspace untuk masuk.</p>
    ${typeof feedback === 'string' ? `<p role="status">${feedback}</p>` : ''}
    <form method="post" action="/api/access?action=grant">
      <label for="access-email">Alamat email</label>
      <input id="access-email" type="email" name="email" required maxlength="254">
      <button>Izinkan akses</button>
    </form>
    ${rows ? `<ul class="access-list">${rows}</ul>` : '<p>Belum ada akun tambahan.</p>'}
  `);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  const query = new URL(req.url, 'http://localhost').searchParams;
  const action = query.get('action');
  res.setHeader('Referrer-Policy', action === 'callback' ? 'no-referrer' : 'same-origin');
  const write = ['logout', 'grant', 'revoke'].includes(action);
  const method = write ? 'POST' : 'GET';
  if (req.method !== method) {
    res.setHeader('Allow', method);
    return res.status(405).end();
  }

  try {
    const config = configuration();
    if (!config) return page(res, 503, 'Login belum aktif', '<p>Konfigurasi login Google masih diperlukan.</p>');
    const { origin, oauth, redis } = config;
    if (write && req.headers.origin !== origin) return res.status(403).end();
    if (action === 'login') return startLogin(res, oauth);
    if (action === 'callback') return await finishLogin(req, res, query, config);
    if (action === 'logout') {
      const token = readCookie(req, sessionCookie);
      if (tokenPattern.test(token)) await redis('DEL', sessionKey(token));
      return redirect(res, '/', [cookie(sessionCookie, '', 0)]);
    }

    const session = await currentSession(req, redis);
    if (['manage', 'grant', 'revoke'].includes(action)) {
      if (!session) return redirect(res, '/');
      if (session.email !== ownerEmail) return page(res, 403, 'Akses dibatasi', '<p><a href="/">Kembali ke Langkah</a></p>');
      if (action === 'manage') return await renderAccess(res, redis, query);
      const input = typeof req.body === 'string' ? new URLSearchParams(req.body).get('email') : req.body?.email;
      const email = typeof input === 'string' ? input.trim().toLowerCase() : '';
      if (email.length > 254 || !emailPattern.test(email) || email === ownerEmail) {
        return redirect(res, '/akses?status=invalid');
      }
      if (action === 'grant') {
        const added = await redis('HSETNX', grants, email, randomToken());
        return redirect(res, added ? '/akses?status=added' : '/akses?status=existing');
      }
      await redis('HDEL', grants, email);
      return redirect(res, '/akses?status=revoked');
    }

    if (!session) {
      const message = query.get('login') === 'ditolak'
        ? 'Akun ini belum memiliki akses. Hubungi pemilik Langkah.'
        : query.get('login') === 'gagal' ? 'Login Google gagal. Silakan coba lagi.' : '';
      return page(res, 200, 'Masuk ke Langkah', `
        ${message ? `<p role="status">${message}</p>` : ''}
        <p>Akses tersedia bagi pemilik dan akun yang telah disetujui.</p>
        <a class="access-button" href="/api/access?action=login">Masuk dengan Google</a>
      `);
    }
    res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(appShell(hash(session.sub), session.email === ownerEmail));
  } catch {
    page(res, 503, 'Langkah sementara tidak tersedia', '<p>Silakan coba lagi dalam beberapa saat.</p>');
  }
}
