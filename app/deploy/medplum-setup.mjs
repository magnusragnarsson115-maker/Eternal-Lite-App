// Konfiguracja Medplum dla Eternal (uruchamia ./deploy/eternal.sh install --fhir medplum, w sieci kontenerów):
//   1. logowanie domyślnym kontem administratora świeżej instalacji Medplum,
//   2. nowy projekt „Eternal” i klient API (ClientApplication) — Eternal łączy się nim przez OAuth 2.0,
//   3. zmiana domyślnego hasła administratora na losowe (Medplum sprawdza hasło w HIBP — potrzebny ruch wychodzący).
// Wynik na stdout w postaci KLUCZ=wartość (instalator wpisuje do .env). Bez zależności — Node 22, fetch.
import crypto from 'node:crypto';

const args = process.argv.slice(2);
const passwordOnly = args.includes('--password-only');
const base = (args.find((a) => !a.startsWith('--')) ?? 'http://medplum-server:8103/').replace(/\/?$/, '/');
const email = process.env.MEDPLUM_ADMIN_EMAIL || 'admin@example.com';
const password = process.env.MEDPLUM_ADMIN_PASSWORD || 'medplum_admin';
const projectName = process.env.MEDPLUM_PROJECT_NAME || 'Eternal';

const fail = (msg) => {
  console.error(`medplum-setup: ${msg}`);
  process.exit(1);
};
const json = async (res) => {
  const text = await res.text();
  try {
    return { status: res.status, body: JSON.parse(text) };
  } catch {
    return { status: res.status, body: { raw: text.slice(0, 200) } };
  }
};
const post = (path, body, headers = {}) =>
  fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) }).then(json);

function pkce() {
  const verifier = crypto.randomBytes(32).toString('base64url');
  return { verifier, challenge: crypto.createHash('sha256').update(verifier).digest('base64url') };
}

async function token(code, verifier) {
  const r = await fetch(base + 'oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'authorization_code', code, code_verifier: verifier }),
  }).then(json);
  if (!r.body.access_token) fail(`nie udało się pobrać tokenu (${r.status})`);
  return r.body.access_token;
}

// czekamy na serwer (pierwsze uruchomienie tworzy schemat bazy — do kilku minut)
for (let i = 0; ; i++) {
  const ok = await fetch(base + 'healthcheck').then((r) => r.ok).catch(() => false);
  if (ok) break;
  if (i > 120) fail('serwer Medplum nie odpowiada');
  await new Promise((r) => setTimeout(r, 2000));
}

async function changePassword(auth) {
  const newPassword = `Et-${crypto.randomBytes(18).toString('base64url')}`;
  const changed = await post('auth/changepassword', { oldPassword: password, newPassword }, auth);
  if (changed.status < 300) {
    console.log(`MEDPLUM_ADMIN_PASSWORD=${newPassword}`);
    return true;
  }
  console.error('medplum-setup: OSTRZEŻENIE — nie udało się zmienić hasła administratora Medplum (serwer Medplum potrzebuje dostępu do api.pwnedpasswords.com). Medplum nie ma portów na zewnątrz; spróbuj później: ./deploy/eternal.sh medplum-password');
  return false;
}

// tylko zmiana hasła (ponowna próba po instalacji)
if (passwordOnly) {
  const p0 = pkce();
  let l = await post('auth/login', { email, password, scope: 'openid', codeChallenge: p0.challenge, codeChallengeMethod: 'S256' });
  if (!l.body.code && l.body.memberships?.length) l = await post('auth/profile', { login: l.body.login, profile: l.body.memberships[0].id });
  if (!l.body.code) fail(`logowanie administratora nie powiodło się (${l.status})`);
  const ok = await changePassword({ Authorization: `Bearer ${await token(l.body.code, p0.verifier)}` });
  process.exit(ok ? 0 : 2);
}

// 1–2. nowy projekt „Eternal” (logowanie z projectId=new) i klient API
const p1 = pkce();
const login = await post('auth/login', { email, password, scope: 'openid', projectId: 'new', codeChallenge: p1.challenge, codeChallengeMethod: 'S256' });
if (!login.body.login) fail(`logowanie administratora nie powiodło się (${login.status}) — czy to świeża instalacja Medplum? Ustaw MEDPLUM_ADMIN_PASSWORD, jeśli hasło zmieniono.`);
const project = await post('auth/newproject', { login: login.body.login, projectName });
if (!project.body.code) fail(`nie udało się utworzyć projektu (${project.status}): ${JSON.stringify(project.body).slice(0, 200)}`);
const access = await token(project.body.code, p1.verifier);
const auth = { Authorization: `Bearer ${access}` };
const me = await fetch(base + 'auth/me', { headers: auth }).then(json);
const projectId = me.body.project?.id;
if (!projectId) fail('brak identyfikatora projektu');
const client = await post(`admin/projects/${projectId}/client`, { name: 'Eternal', description: 'Serwer Eternal (FHIR_BACKEND=medplum)' }, auth);
if (!client.body.id || !client.body.secret) fail(`nie udało się utworzyć klienta API (${client.status})`);

console.log(`MEDPLUM_PROJECT_ID=${projectId}`);
console.log(`MEDPLUM_CLIENT_ID=${client.body.id}`);
console.log(`MEDPLUM_CLIENT_SECRET=${client.body.secret}`);

// 3. losowe hasło administratora zamiast domyślnego
if (password === 'medplum_admin') await changePassword(auth);
