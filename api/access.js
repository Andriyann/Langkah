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

function page(res, status, title, content, { login = false, warning = false } = {}) {
  const hero = login ? `
    <section class="login-hero" aria-labelledby="login-tagline">
      <div class="hero-copy">
        <p class="hero-kicker">Ruang tumbuhmu.</p>
        <h2 id="login-tagline">Satu langkah kecil.</h2>
      </div>
      <div class="hero-art">
        <svg class="hero-path" viewBox="0 0 400 224" aria-hidden="true" focusable="false">
          <circle cx="296" cy="89" r="75" fill="#d9f27e" opacity=".07"/>
          <circle cx="296" cy="89" r="58" fill="none" stroke="#d9f27e" opacity=".24"/>
          <path d="M39 181C128 196 148 113 234 118c34 3 57-10 76-38" fill="none" stroke="#d9f27e" stroke-width="1.5" stroke-dasharray="3 6" opacity=".38"/>
          <g class="step-stone stone-1">
            <path d="M35 178q23-13 61-6 15 6 0 15-27 11-55 3-11-3-6-12Z" fill="#69865b"/>
            <path d="M35 178q23-13 61-6" fill="none" stroke="#c0d5a0" opacity=".65"/>
          </g>
          <g class="step-stone stone-2">
            <path d="M112 152q25-13 54-5 16 5 1 14-24 11-49 4-12-3-6-13Z" fill="#86a66c"/>
            <path d="M113 152q25-13 53-5" fill="none" stroke="#d4e8a4" opacity=".65"/>
          </g>
          <g class="step-stone stone-3">
            <path d="M183 125q27-14 55-5 14 5 1 14-26 11-50 3-9-3-6-12Z" fill="#abc581"/>
            <path d="M184 125q26-13 53-5" fill="none" stroke="#e4f3bd" opacity=".73"/>
          </g>
          <g class="step-stone stone-4">
            <path d="M257 104q24-13 67-8 21 6 6 16-32 14-65 4-12-4-8-12Z" fill="#d9f27e"/>
            <path d="M258 104q24-13 65-8" fill="none" stroke="#f3ffd1" opacity=".85"/>
          </g>
          <g fill="#d9f27e">
            <circle class="drift drift-one" cx="123" cy="87" r="3" opacity=".64"/>
            <circle class="drift drift-two" cx="361" cy="127" r="3" opacity=".62"/>
            <path class="drift drift-three" d="M208 57q12-3 18-14 3 14-18 14Z" opacity=".72"/>
            <path class="drift drift-four" d="M73 126q9-2 15-12 4 12-15 12Z" opacity=".54"/>
          </g>
        </svg>
        <button type="button" class="login-tunas" data-tip-next aria-label="Tunas, lihat tip lain" aria-controls="login-tip" disabled>
          <span class="tunas-pop"><svg class="tunas-drawing" viewBox="0 0 80 92" aria-hidden="true" focusable="false">
            <ellipse cx="40" cy="82" rx="26" ry="5" fill="#10281d" opacity=".35"/>
            <path d="M40 80c2-14 2-34 9-49" fill="none" stroke="#d9f27e" stroke-width="6" stroke-linecap="round"/>
            <path d="M40 57C18 56 11 42 11 29c19 0 33 10 29 28Z" fill="#a6ce68" stroke="#294b35" stroke-width="2"/>
            <path d="M43 48c-1-21 11-33 28-37 3 19-8 36-28 37Z" fill="#d9f27e" stroke="#294b35" stroke-width="2"/>
            <path d="M44 47q9-13 18-21M37 54Q27 44 20 40" fill="none" stroke="#426738" stroke-width="2" stroke-linecap="round"/>
            <path d="M27 71c0-8 6-13 14-13s14 5 14 13c0 5-6 9-14 9s-14-4-14-9Z" fill="#e5f6a9" stroke="#294b35" stroke-width="2"/>
            <circle cx="36" cy="68" r="1.5" fill="#183523"/><circle cx="46" cy="68" r="1.5" fill="#183523"/>
            <path d="M38 72q3 4 6 0" fill="none" stroke="#183523" stroke-width="1.3" stroke-linecap="round"/>
          </svg></span>
        </button>
      </div>
    </section>` : '';
  res.status(status).setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end(`<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <title>${escapeHtml(title)} · Langkah</title>
  <link rel="stylesheet" href="/style.css">
  ${login ? '<script type="module" src="/login.js"></script>' : ''}
  <link rel="manifest" href="/manifest.webmanifest">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <meta name="theme-color" content="#f6f7f2" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#143628" media="(prefers-color-scheme: dark)">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-title" content="Langkah">
  <meta name="apple-mobile-web-app-status-bar-style" content="default">
</head>
<body data-access>
  <main class="${login ? 'login-layout' : 'access-layout'}">
    ${hero}
    <section class="access-card${login ? ' login-card' : ''}${warning ? ' login-card-warning' : ''}" aria-labelledby="access-title">
      ${login ? '<p class="login-greeting" data-greeting>Selamat datang</p>' : `
        <div class="brand"><svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
          <path d="M16 25v-7m0 0Q8 18 7 10q8 0 9 8m0 0q0-10 10-12 0 9-10 12" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>Langkah</div>`}
      <h1 id="access-title">${escapeHtml(title)}</h1>
      ${content}
    </section>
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
        <p class="login-description">Akses tersedia bagi pemilik dan akun yang telah disetujui.</p>
        ${message ? `<p class="login-notice" role="status">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 8v5m0 4h.01M10.3 4.9 3.2 17.2A1.8 1.8 0 0 0 4.8 20h14.4a1.8 1.8 0 0 0 1.6-2.8L13.7 4.9a2 2 0 0 0-3.4 0Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>
          <span>${escapeHtml(message)}</span>
        </p>` : ''}
        <a class="access-button login-google" data-google href="/api/access?action=login">
          <svg class="google-mark" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
            <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.5 9.5 0 0 1-4.1 6.2v5.1h6.7c3.9-3.6 6-8.8 6-15Z"/>
            <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.7-5.1c-1.9 1.3-4.2 2-6.9 2-5.3 0-9.9-3.6-11.5-8.4H5.5v5.3A20.4 20.4 0 0 0 24 44Z"/>
            <path fill="#FBBC05" d="M12.5 27.6a12 12 0 0 1 0-7.2v-5.3h-7a20 20 0 0 0 0 17.8l7-5.3Z"/>
            <path fill="#EA4335" d="M24 12c3 0 5.7 1 7.8 3l5.9-5.7A19.4 19.4 0 0 0 24 4c-8 0-15 4.5-18.5 11.1l7 5.3A12.2 12.2 0 0 1 24 12Z"/>
          </svg>
          <span data-google-label aria-live="polite">Masuk dengan Google</span>
          <svg class="google-arrow" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12h14m-6-6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
          <svg class="google-spinner" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 12a8 8 0 1 1-8-8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
        </a>
        <div class="login-tip">
          <p class="tip-caption">Tip dari Tunas</p>
          <p id="login-tip" aria-live="polite">Mulai dari langkah yang bisa selesai dalam dua menit.</p>
        </div>
      `, { login: true, warning: Boolean(message) });
    }
    res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(appShell(hash(session.sub), session.email === ownerEmail));
  } catch {
    page(res, 503, 'Langkah sementara tidak tersedia', '<p>Silakan coba lagi dalam beberapa saat.</p>');
  }
}
