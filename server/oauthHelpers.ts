import crypto from 'node:crypto';

export interface DiscordUser {
  id: string;
  username: string;
  global_name: string | null;
  avatar: string | null;
}

export interface DiscordGuild {
  id: string;
  name: string;
  icon: string | null;
  owner: boolean;
  permissions: string;
}

export interface SessionData {
  user: DiscordUser;
  guilds: DiscordGuild[];
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
}

interface PendingStateRecord {
  nonceHash: string;
  expiresAt: number;
}

interface SessionRecord {
  data: SessionData;
  expiresAt: number;
}

const g = globalThis as typeof globalThis & {
  __valkOAuthStates?: Map<string, PendingStateRecord>;
  __valkOAuthSessions?: Map<string, SessionRecord>;
  __valkGuildConfigs?: Map<string, Record<string, boolean>>;
};

export const pendingStates = (g.__valkOAuthStates ??= new Map<string, PendingStateRecord>());
export const sessions = (g.__valkOAuthSessions ??= new Map<string, SessionRecord>());
export const guildConfigs = (g.__valkGuildConfigs ??= new Map<string, Record<string, boolean>>());

const MAX_STATES = 500;
const MAX_SESSIONS = 2000;
const STATE_TTL_MS = 10 * 60 * 1000;
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function pruneExpired<T extends { expiresAt: number }>(map: Map<string, T>, maxEntries: number): void {
  const now = Date.now();
  for (const [key, entry] of map.entries()) {
    if (entry.expiresAt <= now) {
      map.delete(key);
    }
  }
  while (map.size > maxEntries) {
    const oldestKey = map.keys().next().value;
    if (!oldestKey) break;
    map.delete(oldestKey);
  }
}

export function createOAuthState(): { state: string; nonce: string } {
  pruneExpired(pendingStates, MAX_STATES);
  const state = crypto.randomBytes(24).toString('hex');
  const nonce = crypto.randomBytes(24).toString('hex');
  pendingStates.set(state, {
    nonceHash: sha256Hex(nonce),
    expiresAt: Date.now() + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function consumeOAuthState(state: string, nonce: string): boolean {
  if (!state || !nonce) return false;
  const record = pendingStates.get(state);
  pendingStates.delete(state);
  if (!record || record.expiresAt <= Date.now()) return false;
  const actualBuf = Buffer.from(sha256Hex(nonce), 'hex');
  const expectedBuf = Buffer.from(record.nonceHash, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function saveSessionData(data: SessionData): string {
  pruneExpired(sessions, MAX_SESSIONS);
  const sid = crypto.randomBytes(32).toString('hex');
  sessions.set(sid, {
    data,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return sid;
}

export function getSessionData(sid: string | undefined): SessionData | null {
  if (!sid) return null;
  const record = sessions.get(sid);
  if (!record) return null;
  if (record.expiresAt <= Date.now()) {
    sessions.delete(sid);
    return null;
  }
  return record.data;
}

export function deleteSession(sid: string | undefined): void {
  if (sid) sessions.delete(sid);
}

export function getAppBaseUrl(): string {
  const raw = process.env['APP_URL'] || '';
  return raw.replace(/\/+$/, '');
}

export function getRedirectUri(): string {
  const base = getAppBaseUrl();
  return base ? `${base}/auth/callback` : '';
}

export function isAllowedRequestOrigin(originHeader: string | undefined): boolean {
  const appBase = getAppBaseUrl();
  if (!appBase || !originHeader) return false;
  try {
    return new URL(originHeader).origin === new URL(appBase).origin;
  } catch {
    return false;
  }
}

export function hasManageGuildPermission(permissionsStr: string, owner: boolean): boolean {
  if (owner) return true;
  try {
    const perms = BigInt(permissionsStr);
    const ADMINISTRATOR = 0x8n;
    const MANAGE_GUILD = 0x20n;
    return (perms & ADMINISTRATOR) === ADMINISTRATOR || (perms & MANAGE_GUILD) === MANAGE_GUILD;
  } catch {
    return false;
  }
}

export function getGuildPermissionRole(
  permissionsStr: string,
  owner: boolean
): 'owner' | 'administrator' | 'manage_server' | 'member' {
  if (owner) return 'owner';
  try {
    const perms = BigInt(permissionsStr);
    const ADMINISTRATOR = 0x8n;
    const MANAGE_GUILD = 0x20n;
    if ((perms & ADMINISTRATOR) === ADMINISTRATOR) return 'administrator';
    if ((perms & MANAGE_GUILD) === MANAGE_GUILD) return 'manage_server';
    return 'member';
  } catch {
    return 'member';
  }
}

export function renderOAuthCallbackHtml(success: boolean, errorMessage?: string): string {
  const payload = success
    ? JSON.stringify({ type: 'OAUTH_AUTH_SUCCESS' })
    : JSON.stringify({ type: 'OAUTH_AUTH_ERROR', error: errorMessage || 'Authorization failed' });

  const titleText = success ? 'Valk — Connected to Discord' : 'Valk — Authorization Cancelled';
  const bodyText = success
    ? 'Discord connected successfully. Returning to Valk Dashboard...'
    : 'Authorization could not be completed. You can close this window.';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${titleText}</title>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      background: #0A0A0D;
      color: #FFFFFF;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      text-align: center;
      padding: 24px;
    }
    .card {
      max-width: 380px;
      border: 1px solid rgba(255,255,255,0.18);
      padding: 28px 24px;
    }
    .badge {
      display: inline-flex;
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: #FFFFFF;
      color: #0A0A0D;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      margin-bottom: 14px;
    }
    p { color: rgba(255,255,255,0.78); font-size: 14px; line-height: 1.5; margin: 8px 0 0; }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">V</div>
    <div><strong>${titleText}</strong></div>
    <p>${bodyText}</p>
  </div>
  <script>
    (function () {
      var msg = ${payload};
      try {
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage(msg, window.location.origin);
        }
      } catch (e) {}
      setTimeout(function () {
        window.close();
      }, 280);
    })();
  </script>
</body>
</html>`;
}
