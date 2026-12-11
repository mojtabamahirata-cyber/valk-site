import 'dotenv/config';
import crypto from 'node:crypto';
import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import {
  consumeOAuthState,
  createOAuthState,
  deleteSession,
  getGuildPermissionRole,
  getRedirectUri,
  getSessionData,
  hasManageGuildPermission,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
  saveSessionData,
  SESSION_TTL_MS,
  type DiscordGuild,
  type DiscordUser,
} from './server/oauthHelpers.js';
import {
  getGuildSettings,
  saveGuildSettings,
  type GuildDashboardSettings,
} from './server/guildStore.js';

const PORT = 3000;
const SNOWFLAKE_RE = /^\d{17,21}$/;
const DISCORD_API_BASE = 'https://discord.com/api/v10';
const DISCORD_OAUTH_AUTHORIZE = 'https://discord.com/oauth2/authorize';
const DISCORD_OAUTH_TOKEN = 'https://discord.com/api/oauth2/token';

function getCookieOptions(maxAgeMs: number, pathScope = '/') {
  return {
    httpOnly: true,
    secure: true,
    sameSite: 'none' as const,
    path: pathScope,
    maxAge: maxAgeMs,
  };
}

function cleanEnv(name: string): string {
  const raw = process.env[name]?.trim() || '';
  return raw.replace(/^['"]|['"]$/g, '').trim();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json());
  app.use(cookieParser());

  // 1. OAuth Configuration & Authorization URL
  app.get('/api/auth/url', (_req, res) => {
    const clientId = cleanEnv('DISCORD_CLIENT_ID');
    const clientSecret = cleanEnv('DISCORD_CLIENT_SECRET');
    const redirectUri = getRedirectUri();
    const clientIdValid = /^\d{17,21}$/.test(clientId);

    if (!clientId || !clientSecret || !redirectUri || !clientIdValid) {
      res.json({
        configured: false,
        redirectUri: redirectUri || '/auth/callback',
        clientIdValid,
        missing: [
          !clientId ? 'DISCORD_CLIENT_ID' : null,
          !clientSecret ? 'DISCORD_CLIENT_SECRET' : null,
          !redirectUri ? 'APP_URL' : null,
        ].filter(Boolean),
      });
      return;
    }

    const { state, nonce } = createOAuthState();
    res.cookie('oauth_state_nonce', nonce, getCookieOptions(10 * 60 * 1000, '/auth/callback'));

    const params = new URLSearchParams({
      client_id: clientId,
      response_type: 'code',
      redirect_uri: redirectUri,
      scope: 'identify guilds',
      state,
    });

    res.json({
      configured: true,
      url: `${DISCORD_OAUTH_AUTHORIZE}?${params.toString()}`,
      redirectUri,
    });
  });

  // 2. OAuth Callback (register both /auth/callback and /auth/callback/)
  app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const oauthError = typeof req.query.error === 'string' ? req.query.error : '';
    const nonce =
      typeof req.cookies?.['oauth_state_nonce'] === 'string'
        ? req.cookies['oauth_state_nonce']
        : '';

    res.clearCookie('oauth_state_nonce', {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/auth/callback',
    });

    if (oauthError) {
      res.status(200).send(renderOAuthCallbackHtml(false, oauthError));
      return;
    }

    if (!code || !consumeOAuthState(state, nonce)) {
      res.status(400).send(renderOAuthCallbackHtml(false, 'Invalid or expired OAuth state'));
      return;
    }

    const clientId = cleanEnv('DISCORD_CLIENT_ID');
    const clientSecret = cleanEnv('DISCORD_CLIENT_SECRET');
    const redirectUri = getRedirectUri();

    if (!clientId || !clientSecret || !redirectUri) {
      res.status(200).send(renderOAuthCallbackHtml(false, 'Discord OAuth credentials are not configured'));
      return;
    }

    try {
      const tokenBody = new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
      });

      const tokenResp = await fetch(DISCORD_OAUTH_TOKEN, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: tokenBody.toString(),
      });

      if (!tokenResp.ok) {
        let errReason = 'Failed to exchange authorization code';
        try {
          const errBody = (await tokenResp.json()) as { error?: string; error_description?: string };
          if (errBody?.error === 'invalid_client') {
            errReason = 'invalid_client: Check DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET';
          } else if (errBody?.error) {
            errReason = `${errBody.error}${errBody.error_description ? `: ${errBody.error_description}` : ''}`;
          }
        } catch {
          // Fallback to default message
        }
        res.status(200).send(renderOAuthCallbackHtml(false, errReason));
        return;
      }

      const tokenJson = (await tokenResp.json()) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
      };

      if (!tokenJson.access_token) {
        res.status(200).send(renderOAuthCallbackHtml(false, 'No access token returned by Discord'));
        return;
      }

      const authHeaders = {
        Authorization: `Bearer ${tokenJson.access_token}`,
      };

      const [userResp, guildsResp] = await Promise.all([
        fetch(`${DISCORD_API_BASE}/users/@me`, { headers: authHeaders }),
        fetch(`${DISCORD_API_BASE}/users/@me/guilds`, { headers: authHeaders }),
      ]);

      if (!userResp.ok) {
        res.status(200).send(renderOAuthCallbackHtml(false, 'Failed to read Discord profile'));
        return;
      }

      const user = (await userResp.json()) as DiscordUser;
      const allGuilds = guildsResp.ok ? ((await guildsResp.json()) as DiscordGuild[]) : [];
      const manageableGuilds = allGuilds.filter((g) =>
        hasManageGuildPermission(g.permissions, g.owner)
      );

      const sid = saveSessionData({
        user,
        guilds: manageableGuilds,
        accessToken: tokenJson.access_token,
        refreshToken: tokenJson.refresh_token,
        expiresAt: Date.now() + (tokenJson.expires_in ?? 604800) * 1000,
      });

      res.cookie('oauth_session', sid, getCookieOptions(SESSION_TTL_MS, '/'));
      res.status(200).send(renderOAuthCallbackHtml(true));
    } catch {
      res.status(200).send(renderOAuthCallbackHtml(false, 'Unexpected OAuth callback error'));
    }
  });

  // 3. Persistent Session Status + Bot Invite Info
  app.get('/api/auth/status', (req, res) => {
    const sid =
      typeof req.cookies?.['oauth_session'] === 'string' ? req.cookies['oauth_session'] : undefined;
    const session = getSessionData(sid);
    const clientId = cleanEnv('DISCORD_CLIENT_ID');
    const clientSecret = cleanEnv('DISCORD_CLIENT_SECRET');
    const clientSecretConfigured = Boolean(clientSecret);
    const clientIdValid = /^\d{17,21}$/.test(clientId);
    const secretLooksLikeBotToken = clientSecret.includes('.');
    const redirectUri = getRedirectUri();

    const inviteUrl =
      clientId && clientIdValid
        ? `https://discord.com/oauth2/authorize?client_id=${encodeURIComponent(
            clientId
          )}&permissions=8&scope=${encodeURIComponent('bot applications.commands')}`
        : null;

    const baseStatus = {
      oauthConfigured: Boolean(clientId && clientIdValid && clientSecretConfigured && redirectUri),
      clientIdConfigured: Boolean(clientId),
      clientIdValid,
      secretLooksLikeBotToken,
      clientId: clientIdValid ? clientId : null,
      inviteUrl,
      redirectUri,
    };

    if (!session) {
      res.json({
        connected: false,
        ...baseStatus,
        user: null,
        guilds: [],
      });
      return;
    }

    res.json({
      connected: true,
      ...baseStatus,
      user: session.user,
      guilds: session.guilds.map((g) => ({
        ...g,
        roleLabel: getGuildPermissionRole(g.permissions, g.owner),
      })),
    });
  });

  // 3b. Live Discord Bot Profile & Server Presence (cached 60s)
  app.get('/api/bot/status', async (_req, res) => {
    const botToken = cleanEnv('DISCORD_BOT_TOKEN');
    if (!botToken) {
      res.json({
        configured: false,
        verified: false,
        botUsername: null,
        botId: null,
        botAvatar: null,
        guildCount: 0,
        botGuildIds: [],
      });
      return;
    }

    const gCache = globalThis as typeof globalThis & {
      __valkBotCache?: {
        expiresAt: number;
        payload: {
          configured: boolean;
          verified: boolean;
          botUsername: string | null;
          botId: string | null;
          botAvatar: string | null;
          guildCount: number;
          botGuildIds: string[];
        };
      };
    };

    if (gCache.__valkBotCache && gCache.__valkBotCache.expiresAt > Date.now()) {
      res.json(gCache.__valkBotCache.payload);
      return;
    }

    try {
      const headers = { Authorization: `Bot ${botToken}` };
      const [meResp, guildsResp] = await Promise.all([
        fetch(`${DISCORD_API_BASE}/users/@me`, { headers }),
        fetch(`${DISCORD_API_BASE}/users/@me/guilds`, { headers }),
      ]);

      if (!meResp.ok) {
        const failPayload = {
          configured: true,
          verified: false,
          botUsername: null,
          botId: null,
          botAvatar: null,
          guildCount: 0,
          botGuildIds: [],
        };
        gCache.__valkBotCache = { expiresAt: Date.now() + 15_000, payload: failPayload };
        res.json(failPayload);
        return;
      }

      const me = (await meResp.json()) as DiscordUser;
      const botGuilds = guildsResp.ok ? ((await guildsResp.json()) as Array<{ id: string }>) : [];
      const payload = {
        configured: true,
        verified: true,
        botUsername: me.global_name || me.username,
        botId: me.id,
        botAvatar: me.avatar
          ? `https://cdn.discordapp.com/avatars/${encodeURIComponent(me.id)}/${encodeURIComponent(
              me.avatar
            )}.png?size=128`
          : null,
        guildCount: botGuilds.length,
        botGuildIds: botGuilds.map((bg) => bg.id),
      };

      gCache.__valkBotCache = { expiresAt: Date.now() + 60_000, payload };
      res.json(payload);
    } catch {
      res.json({
        configured: true,
        verified: false,
        botUsername: null,
        botId: null,
        botAvatar: null,
        guildCount: 0,
        botGuildIds: [],
      });
    }
  });

  // 4. Logout (Origin-checked POST)
  app.post('/api/auth/logout', (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const sid =
      typeof req.cookies?.['oauth_session'] === 'string' ? req.cookies['oauth_session'] : undefined;
    deleteSession(sid);
    res.clearCookie('oauth_session', {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/',
    });
    res.json({ ok: true });
  });

  // 5. Guild Protection & Bot Module Sync API (used by Dashboard & Discord Bot)
  app.get('/api/dashboard/modules', (req, res) => {
    const guildId = typeof req.query.guildId === 'string' ? req.query.guildId : 'default';
    const sid =
      typeof req.cookies?.['oauth_session'] === 'string' ? req.cookies['oauth_session'] : undefined;
    const session = getSessionData(sid);

    if (guildId !== 'default') {
      if (!session || !session.guilds.some((g) => g.id === guildId)) {
        res.status(403).json({ error: 'Unauthorized guild access' });
        return;
      }
    }

    const settings = getGuildSettings(guildId);
    res.json({ guildId, modules: settings.modules, settings });
  });

  app.post('/api/dashboard/modules', (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }

    const sid =
      typeof req.cookies?.['oauth_session'] === 'string' ? req.cookies['oauth_session'] : undefined;
    const session = getSessionData(sid);
    if (!session) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const body = req.body as { guildId?: unknown; modules?: unknown };
    const guildId = typeof body?.guildId === 'string' ? body.guildId : 'default';
    if (guildId !== 'default' && !session.guilds.some((g) => g.id === guildId)) {
      res.status(403).json({ error: 'Forbidden guild' });
      return;
    }

    if (!body?.modules || typeof body.modules !== 'object') {
      res.status(400).json({ error: 'Invalid modules payload' });
      return;
    }

    const updated = saveGuildSettings(guildId, {
      modules: body.modules as GuildDashboardSettings['modules'],
    });
    res.json({ ok: true, guildId, modules: updated.modules, settings: updated });
  });

  // 5b. Live Guild Inspection (Channels, Roles, Stickers, Member Counts, AutoMod)
  app.get('/api/guilds/:guildId/details', async (req, res) => {
    const guildId = req.params.guildId;
    if (!SNOWFLAKE_RE.test(guildId)) {
      res.status(400).json({ error: 'Invalid Discord guild ID' });
      return;
    }

    const sid =
      typeof req.cookies?.['oauth_session'] === 'string' ? req.cookies['oauth_session'] : undefined;
    const session = getSessionData(sid);
    const matchedGuild = session?.guilds.find((g) => g.id === guildId);
    if (!session || !matchedGuild) {
      res.status(403).json({ error: 'You do not have admin permissions for this server' });
      return;
    }

    const settings = getGuildSettings(guildId);
    const roleLabel = getGuildPermissionRole(matchedGuild.permissions, matchedGuild.owner);
    const botToken = cleanEnv('DISCORD_BOT_TOKEN');

    if (!botToken) {
      res.json({
        botPresent: false,
        roleLabel,
        guildInfo: {
          id: matchedGuild.id,
          name: matchedGuild.name,
          icon: matchedGuild.icon,
          memberCount: null,
          onlineCount: null,
          boostCount: null,
        },
        channels: [],
        roles: [],
        stickers: [],
        autoModRulesCount: 0,
        settings,
      });
      return;
    }

    try {
      const headers = { Authorization: `Bot ${botToken}` };
      const guildResp = await fetch(`${DISCORD_API_BASE}/guilds/${guildId}?with_counts=true`, {
        headers,
      });

      if (!guildResp.ok) {
        res.json({
          botPresent: false,
          roleLabel,
          guildInfo: {
            id: matchedGuild.id,
            name: matchedGuild.name,
            icon: matchedGuild.icon,
            memberCount: null,
            onlineCount: null,
            boostCount: null,
          },
          channels: [],
          roles: [],
          stickers: [],
          autoModRulesCount: 0,
          settings,
        });
        return;
      }

      const gData = (await guildResp.json()) as {
        id: string;
        name: string;
        icon: string | null;
        approximate_member_count?: number;
        approximate_presence_count?: number;
        premium_subscription_count?: number;
      };

      const [channelsResp, rolesResp, stickersResp, autoModResp] = await Promise.all([
        fetch(`${DISCORD_API_BASE}/guilds/${guildId}/channels`, { headers }),
        fetch(`${DISCORD_API_BASE}/guilds/${guildId}/roles`, { headers }),
        fetch(`${DISCORD_API_BASE}/guilds/${guildId}/stickers`, { headers }),
        fetch(`${DISCORD_API_BASE}/guilds/${guildId}/auto-moderation/rules`, { headers }),
      ]);

      const rawChannels = channelsResp.ok
        ? ((await channelsResp.json()) as Array<{
            id: string;
            name: string;
            type: number;
            position: number;
            rate_limit_per_user?: number;
          }>)
        : [];
      const textChannels = rawChannels
        .filter((c) => c.type === 0 || c.type === 5)
        .sort((a, b) => a.position - b.position)
        .map((c) => ({
          id: c.id,
          name: c.name,
          slowmode: c.rate_limit_per_user ?? 0,
        }));

      const rawRoles = rolesResp.ok
        ? ((await rolesResp.json()) as Array<{
            id: string;
            name: string;
            position: number;
            managed: boolean;
          }>)
        : [];
      const assignableRoles = rawRoles
        .filter((r) => r.name !== '@everyone' && !r.managed)
        .sort((a, b) => b.position - a.position)
        .map((r) => ({ id: r.id, name: r.name }));

      const rawStickers = stickersResp.ok
        ? ((await stickersResp.json()) as Array<{ id: string; name: string }>)
        : [];

      const rawAutoMod = autoModResp.ok ? ((await autoModResp.json()) as unknown[]) : [];

      res.json({
        botPresent: true,
        roleLabel,
        guildInfo: {
          id: gData.id,
          name: gData.name,
          icon: gData.icon,
          memberCount: gData.approximate_member_count ?? null,
          onlineCount: gData.approximate_presence_count ?? null,
          boostCount: gData.premium_subscription_count ?? 0,
        },
        channels: textChannels,
        roles: assignableRoles,
        stickers: rawStickers.map((s) => ({ id: s.id, name: s.name })),
        autoModRulesCount: Array.isArray(rawAutoMod) ? rawAutoMod.length : 0,
        settings,
      });
    } catch {
      res.status(500).json({ error: 'Failed to inspect Discord server' });
    }
  });

  // 5c. Save Full Guild Ministry Settings + Sync Real Discord AutoMod Rule
  app.post('/api/guilds/:guildId/settings', async (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }

    const guildId = req.params.guildId;
    if (!SNOWFLAKE_RE.test(guildId)) {
      res.status(400).json({ error: 'Invalid Discord guild ID' });
      return;
    }

    const sid =
      typeof req.cookies?.['oauth_session'] === 'string' ? req.cookies['oauth_session'] : undefined;
    const session = getSessionData(sid);
    if (!session || !session.guilds.some((g) => g.id === guildId)) {
      res.status(403).json({ error: 'Unauthorized guild access' });
      return;
    }

    const body = req.body as Partial<GuildDashboardSettings> | null;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid settings payload' });
      return;
    }

    const updated = saveGuildSettings(guildId, body);
    const botToken = cleanEnv('DISCORD_BOT_TOKEN');
    let autoModSynced = false;
    let syncNote = 'Saved to Valk server store';

    if (botToken && updated.protection.syncDiscordAutoMod) {
      try {
        const headers = {
          Authorization: `Bot ${botToken}`,
          'Content-Type': 'application/json',
        };
        const rulesResp = await fetch(`${DISCORD_API_BASE}/guilds/${guildId}/auto-moderation/rules`, {
          headers,
        });
        if (rulesResp.ok) {
          const rules = (await rulesResp.json()) as Array<{ id: string; name: string }>;
          const existing = rules.find((r) => r.name === 'Valk Protection Shield');
          const keywordFilter =
            updated.protection.bannedWords.length > 0
              ? updated.protection.bannedWords.slice(0, 50)
              : ['scamlink'];

          const rulePayload = {
            name: 'Valk Protection Shield',
            event_type: 1,
            trigger_type: 1,
            trigger_metadata: {
              keyword_filter: keywordFilter,
            },
            actions: [{ type: 1 }],
            enabled: updated.modules.antiswear,
          };

          const writeResp = existing
            ? await fetch(
                `${DISCORD_API_BASE}/guilds/${guildId}/auto-moderation/rules/${existing.id}`,
                {
                  method: 'PATCH',
                  headers,
                  body: JSON.stringify(rulePayload),
                }
              )
            : await fetch(`${DISCORD_API_BASE}/guilds/${guildId}/auto-moderation/rules`, {
                method: 'POST',
                headers,
                body: JSON.stringify(rulePayload),
              });

          if (writeResp.ok) {
            autoModSynced = true;
            syncNote = 'Synced directly with Discord AutoMod';
          }
        }
      } catch {
        // Keep persistent settings saved even if Discord AutoMod sync is skipped
      }
    }

    res.json({
      ok: true,
      guildId,
      settings: updated,
      discordSync: { autoModSynced, note: syncNote },
    });
  });

  // 5d. Real Discord Channel Slowmode Action
  app.post('/api/guilds/:guildId/actions/slowmode', async (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }

    const guildId = req.params.guildId;
    const { channelId, seconds } = (req.body || {}) as { channelId?: unknown; seconds?: unknown };
    if (
      !SNOWFLAKE_RE.test(guildId) ||
      typeof channelId !== 'string' ||
      !SNOWFLAKE_RE.test(channelId)
    ) {
      res.status(400).json({ error: 'Invalid guild or channel ID' });
      return;
    }

    const sid =
      typeof req.cookies?.['oauth_session'] === 'string' ? req.cookies['oauth_session'] : undefined;
    const session = getSessionData(sid);
    if (!session || !session.guilds.some((g) => g.id === guildId)) {
      res.status(403).json({ error: 'Unauthorized guild access' });
      return;
    }

    const botToken = cleanEnv('DISCORD_BOT_TOKEN');
    if (!botToken) {
      res.status(400).json({ error: 'DISCORD_BOT_TOKEN not configured' });
      return;
    }

    const rateLimit =
      typeof seconds === 'number' && Number.isFinite(seconds)
        ? Math.min(21600, Math.max(0, Math.round(seconds)))
        : 0;

    try {
      const headers = { Authorization: `Bot ${botToken}`, 'Content-Type': 'application/json' };
      const chCheck = await fetch(`${DISCORD_API_BASE}/channels/${channelId}`, { headers });
      if (!chCheck.ok) {
        res.status(404).json({ error: 'Channel not accessible by Valk Bot' });
        return;
      }
      const chObj = (await chCheck.json()) as { guild_id?: string };
      if (chObj.guild_id !== guildId) {
        res.status(403).json({ error: 'Channel does not belong to selected guild' });
        return;
      }

      const patchResp = await fetch(`${DISCORD_API_BASE}/channels/${channelId}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ rate_limit_per_user: rateLimit }),
      });

      if (!patchResp.ok) {
        res.status(400).json({ error: 'Bot lacks Manage Channels permission in Discord' });
        return;
      }

      saveGuildSettings(guildId, {
        protection: {
          ...getGuildSettings(guildId).protection,
          slowmodeSeconds: rateLimit,
        },
      });
      res.json({ ok: true, channelId, slowmode: rateLimit });
    } catch {
      res.status(500).json({ error: 'Failed to update channel slowmode' });
    }
  });

  // 5e. Real Discord Channel Live Test Message (Welcome / Interactive UNO Table)
  app.post('/api/guilds/:guildId/actions/send-embed', async (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }

    const guildId = req.params.guildId;
    const { channelId, kind } = (req.body || {}) as { channelId?: unknown; kind?: unknown };
    if (
      !SNOWFLAKE_RE.test(guildId) ||
      typeof channelId !== 'string' ||
      !SNOWFLAKE_RE.test(channelId)
    ) {
      res.status(400).json({ error: 'Invalid guild or channel ID' });
      return;
    }

    const sid =
      typeof req.cookies?.['oauth_session'] === 'string' ? req.cookies['oauth_session'] : undefined;
    const session = getSessionData(sid);
    const matchedGuild = session?.guilds.find((g) => g.id === guildId);
    if (!session || !matchedGuild) {
      res.status(403).json({ error: 'Unauthorized guild access' });
      return;
    }

    const botToken = cleanEnv('DISCORD_BOT_TOKEN');
    if (!botToken) {
      res.status(400).json({ error: 'DISCORD_BOT_TOKEN not configured' });
      return;
    }

    try {
      const headers = { Authorization: `Bot ${botToken}`, 'Content-Type': 'application/json' };
      const chCheck = await fetch(`${DISCORD_API_BASE}/channels/${channelId}`, { headers });
      if (!chCheck.ok) {
        res.status(404).json({ error: 'Channel not accessible by Valk Bot' });
        return;
      }
      const chObj = (await chCheck.json()) as { guild_id?: string };
      if (chObj.guild_id !== guildId) {
        res.status(403).json({ error: 'Channel does not belong to selected guild' });
        return;
      }

      const settings = getGuildSettings(guildId);
      const isUno = kind === 'uno';
      const assets = settings.entertainment.unoCustomAssets;

      const payload = isUno
        ? {
            embeds: [
              {
                color: 0x0a0a0d,
                title: 'Valk UNO Arena — طاولة أونو جاهزة',
                description: [
                  `تم إطلاق طاولة **UNO** من لوحة تحكم **${matchedGuild.name}**`,
                  `طريقة عرض الأوراق: \`${settings.entertainment.unoStickerPack}\``,
                  `البطاقات: ${assets.redEmojiOrUrl} · ${assets.blueEmojiOrUrl} · ${assets.greenEmojiOrUrl} · ${assets.yellowEmojiOrUrl} · ${assets.wildEmojiOrUrl}`,
                  `استخدم الأمر \`/uno\` للبدء وتوزيع ${settings.entertainment.unoStartingCards} أوراق لكل لاعب!`,
                ].join('\n'),
              },
            ],
            components: [
              {
                type: 1,
                components: [
                  {
                    type: 2,
                    style: 1,
                    label: 'انضمام لطاولة UNO (استخدم /uno)',
                    custom_id: 'valk_uno_preview_join',
                  },
                ],
              },
            ],
          }
        : {
            embeds: [
              {
                color: 0x0a0a0d,
                title: `Valk — تجربة الترحيب (${matchedGuild.name})`,
                description: settings.welcome.messageTemplate
                  .replace('{user}', `<@${session.user.id}>`)
                  .replace('{server}', matchedGuild.name)
                  .replace('{count}', '100'),
              },
            ],
          };

      const msgResp = await fetch(`${DISCORD_API_BASE}/channels/${channelId}/messages`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });

      if (!msgResp.ok) {
        res.status(400).json({ error: 'Bot lacks Send Messages permission in this channel' });
        return;
      }

      res.json({ ok: true, channelId });
    } catch {
      res.status(500).json({ error: 'Failed to dispatch message to Discord' });
    }
  });

  // 6. Discord Bot Runner Config Sync Endpoint
  app.get('/api/bot/config/:guildId', (req, res) => {
    const botToken = cleanEnv('DISCORD_BOT_TOKEN');
    if (botToken) {
      const auth = req.headers.authorization || '';
      const expected = `Bearer ${botToken}`;
      const a = Buffer.from(auth);
      const b = Buffer.from(expected);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(401).json({ error: 'Unauthorized bot sync token' });
        return;
      }
    }
    const guildId = req.params.guildId || 'default';
    const settings = getGuildSettings(guildId);
    res.json({ guildId, modules: settings.modules, settings });
  });

  // 7. Serve downloadable ZIP bundles directly before Vite / SPA fallback
  const downloadsDir = path.resolve(process.cwd(), 'public', 'downloads');
  app.use(
    '/downloads',
    express.static(downloadsDir, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.zip')) {
          res.setHeader('Content-Type', 'application/zip');
          res.setHeader(
            'Content-Disposition',
            `attachment; filename="${path.basename(filePath)}"`
          );
        }
      },
    })
  );

  // Vite middleware in dev, static dist in production
  if (process.env['NODE_ENV'] !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get(/^(?!\/(api|auth|downloads)\b).*$/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Valk server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Valk server:', err);
  process.exit(1);
});
