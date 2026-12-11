import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GrassHillsCanvas } from './components/GrassHillsCanvas';
import { WorkflowDashboard } from './components/WorkflowDashboard';
import { UseCasesSection } from './components/UseCasesSection';
import {
  DashboardSection,
  getDiscordAvatarUrl,
  type BotStatusInfo,
  type DiscordGuildInfo,
  type DiscordUserProfile,
} from './components/DashboardSection';
import type { GuildDashboardSettings, GuildDetailsResponse } from './types/dashboard';
import { COPY, getTimePeriod, Lang, SKY_THEMES, TimePeriod } from './i18n';
import { SiteFooter } from './pages/SitePages';

const VALK_MODULES_KEY = 'valk_enabled_modules_v1';
const VALK_LANG_KEY = 'valk_lang_v1';

const DEFAULT_MODULES: Record<string, boolean> = {
  antiswear: true,
  antiraid: false,
  automod: true,
  games: true,
  levels: true,
  welcome: true,
};

function createDefaultClientSettings(): GuildDashboardSettings {
  return {
    modules: {
      antiswear: true,
      antiraid: false,
      automod: true,
      games: true,
      levels: true,
      welcome: true,
      logs: false,
      autorole: false,
    },
    protection: {
      bannedWords: ['scamlink', 'badword', 'سبام'],
      antiLinkEnabled: true,
      antiSpamLimit: 5,
      raidJoinThreshold: 6,
      slowmodeSeconds: 0,
      syncDiscordAutoMod: true,
    },
    entertainment: {
      gameChannelId: '',
      unoEnabled: true,
      unoStartingCards: 7,
      unoTurnSeconds: 30,
      unoStickerPack: 'application-emojis',
      unoCustomAssets: {
        redEmojiOrUrl: '🟥',
        blueEmojiOrUrl: '🟦',
        greenEmojiOrUrl: '🟩',
        yellowEmojiOrUrl: '🟨',
        wildEmojiOrUrl: '🃏',
        drawTwoStickerId: '',
      },
      xpPerMessage: 15,
    },
    welcome: {
      channelId: '',
      messageTemplate: 'أهلاً {user} في {server}! عددنا الآن {count} عضو.',
      useEmbed: true,
      dmWelcome: false,
    },
    roles: {
      autoRoleId: '',
      mutedRoleId: '',
      adminOnlyDashboard: true,
    },
    logs: {
      logChannelId: '',
      logDeletedMessages: true,
      logMemberJoins: true,
      logModActions: true,
    },
  };
}

const VALK_SERVERS = [
  'Valk Shield',
  'Baghdad Hub',
  'Apex Guild',
  'Nova Arena',
  'Riyadh Community',
  'ZeroRaid',
];

interface AuthStatusResponse {
  connected: boolean;
  oauthConfigured: boolean;
  clientIdConfigured: boolean;
  clientIdValid?: boolean;
  secretLooksLikeBotToken?: boolean;
  clientId: string | null;
  inviteUrl: string | null;
  redirectUri: string;
  user: DiscordUserProfile | null;
  guilds: DiscordGuildInfo[];
}

export default function App() {
  const cursorNormX = useRef(0.5);
  const cursorNormY = useRef(0.5);
  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const [lang, setLang] = useState<Lang>(() => {
    try {
      const saved = localStorage.getItem(VALK_LANG_KEY);
      return saved === 'en' ? 'en' : 'ar';
    } catch {
      return 'ar';
    }
  });

  const [discordUser, setDiscordUser] = useState<DiscordUserProfile | null>(null);
  const [guilds, setGuilds] = useState<DiscordGuildInfo[]>([]);
  const [selectedGuildId, setSelectedGuildId] = useState<string>('default');
  const [oauthConfigured, setOauthConfigured] = useState<boolean>(false);
  const [clientIdConfigured, setClientIdConfigured] = useState<boolean>(false);
  const [clientIdValid, setClientIdValid] = useState<boolean>(true);
  const [secretLooksLikeBotToken, setSecretLooksLikeBotToken] = useState<boolean>(false);
  const [serverClientId, setServerClientId] = useState<string | null>(null);
  const [botStatus, setBotStatus] = useState<BotStatusInfo | null>(null);
  const [redirectUri, setRedirectUri] = useState<string>('');
  const [preparedAuthUrl, setPreparedAuthUrl] = useState<string | null>(null);
  const [oauthError, setOauthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(false);

  const [enabledModules, setEnabledModules] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(VALK_MODULES_KEY);
      return raw ? { ...DEFAULT_MODULES, ...JSON.parse(raw) } : DEFAULT_MODULES;
    } catch {
      return DEFAULT_MODULES;
    }
  });

  const [manualPeriod, setManualPeriod] = useState<TimePeriod | null>(null);
  const [autoPeriod, setAutoPeriod] = useState<TimePeriod>(() =>
    getTimePeriod(new Date().getHours())
  );

  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [botModalOpen, setBotModalOpen] = useState(false);
  const [customClientId, setCustomClientId] = useState('');
  const [copiedRedirect, setCopiedRedirect] = useState(false);
  const [welcomeToastVisible, setWelcomeToastVisible] = useState(true);
  const [guildDetails, setGuildDetails] = useState<GuildDetailsResponse | null>(null);
  const [guildSettings, setGuildSettings] = useState<GuildDashboardSettings>(() =>
    createDefaultClientSettings()
  );
  const [savingSettings, setSavingSettings] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const timePeriod: TimePeriod = manualPeriod ?? autoPeriod;
  const sky = SKY_THEMES[timePeriod];
  const t = COPY[lang];

  const refreshAuthState = useCallback(async () => {
    try {
      const [statusRes, urlRes, botRes] = await Promise.all([
        fetch('/api/auth/status', { credentials: 'include' }),
        fetch('/api/auth/url', { credentials: 'include' }),
        fetch('/api/bot/status'),
      ]);

      if (statusRes.ok) {
        const status = (await statusRes.json()) as AuthStatusResponse;
        setOauthConfigured(status.oauthConfigured);
        setClientIdConfigured(status.clientIdConfigured);
        setClientIdValid(status.clientIdValid ?? true);
        setSecretLooksLikeBotToken(Boolean(status.secretLooksLikeBotToken));
        setServerClientId(status.clientId);
        setRedirectUri(status.redirectUri || window.location.origin + '/auth/callback');
        setDiscordUser(status.connected ? status.user : null);
        setGuilds(status.connected ? status.guilds : []);
        if (status.connected && status.guilds.length > 0) {
          setSelectedGuildId((prev) =>
            status.guilds.some((g) => g.id === prev) ? prev : status.guilds[0].id
          );
        }
      }

      if (urlRes.ok) {
        const urlData = (await urlRes.json()) as {
          configured: boolean;
          url?: string;
          redirectUri?: string;
        };
        setPreparedAuthUrl(urlData.configured && urlData.url ? urlData.url : null);
        if (urlData.redirectUri) setRedirectUri(urlData.redirectUri);
      }

      if (botRes.ok) {
        const botData = (await botRes.json()) as BotStatusInfo;
        setBotStatus(botData);
      }
    } catch {
      // Keep UI functional even if backend poll fails transiently
    }
  }, []);

  useEffect(() => {
    refreshAuthState();
  }, [refreshAuthState]);

  // Load live Discord server inspection + persistent settings when guild changes
  useEffect(() => {
    if (!discordUser) {
      setGuildDetails(null);
      return;
    }
    let active = true;
    setActionFeedback(null);

    if (selectedGuildId === 'default') {
      fetch('/api/dashboard/modules?guildId=default', { credentials: 'include' })
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { modules?: Record<string, boolean>; settings?: GuildDashboardSettings } | null) => {
          if (!active) return;
          if (data?.modules) setEnabledModules(data.modules);
          if (data?.settings) setGuildSettings(data.settings);
        })
        .catch(() => {});
    } else {
      fetch(`/api/guilds/${encodeURIComponent(selectedGuildId)}/details`, {
        credentials: 'include',
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data: GuildDetailsResponse | null) => {
          if (!active || !data) return;
          setGuildDetails(data);
          if (data.settings) {
            setGuildSettings(data.settings);
            setEnabledModules(data.settings.modules);
          }
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [discordUser, selectedGuildId]);

  // Listen for OAuth popup completion strictly verifying origin + window source
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const apiOrigin = window.VALK_CONFIG?.apiBase ? new URL(window.VALK_CONFIG.apiBase).origin : window.location.origin;
      if (event.origin !== window.location.origin && event.origin !== apiOrigin) return;
      if (popupRef.current && event.source !== popupRef.current) return;

      const data = event.data as { type?: string; error?: string } | null;
      if (!data?.type) return;

      if (pollTimerRef.current !== null) {
        window.clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
      popupRef.current = null;
      setAuthLoading(false);

      if (data.type === 'OAUTH_AUTH_SUCCESS') {
        setOauthError(null);
        setLoginModalOpen(false);
        refreshAuthState();
      } else if (data.type === 'OAUTH_AUTH_ERROR') {
        setOauthError(data.error || 'Discord authorization was cancelled.');
        refreshAuthState();
      }
    };

    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      if (pollTimerRef.current !== null) {
        window.clearInterval(pollTimerRef.current);
      }
    };
  }, [refreshAuthState]);

  // Auto-sync real local hour every minute
  useEffect(() => {
    const timer = window.setInterval(() => {
      setAutoPeriod(getTimePeriod(new Date().getHours()));
    }, 60000);
    return () => window.clearInterval(timer);
  }, []);

  // Auto-dismiss welcome banner gently after 6.5s
  useEffect(() => {
    const timer = window.setTimeout(() => setWelcomeToastVisible(false), 6500);
    return () => window.clearTimeout(timer);
  }, []);

  const toggleLang = () => {
    const next: Lang = lang === 'ar' ? 'en' : 'ar';
    setLang(next);
    try {
      localStorage.setItem(VALK_LANG_KEY, next);
    } catch {
      // Ignore storage errors
    }
  };

  const handleToggleModule = (id: string) => {
    setEnabledModules((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(VALK_MODULES_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      setGuildSettings((cur) => ({
        ...cur,
        modules: { ...cur.modules, [id]: next[id] },
      }));
      if (discordUser) {
        fetch('/api/dashboard/modules', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ guildId: selectedGuildId, modules: next }),
        }).catch(() => {});
      }
      return next;
    });
  };

  const handleSaveGuildSettings = async (next: GuildDashboardSettings) => {
    if (!discordUser || selectedGuildId === 'default') return;
    setSavingSettings(true);
    setActionFeedback(null);
    try {
      const resp = await fetch(`/api/guilds/${encodeURIComponent(selectedGuildId)}/settings`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      });
      if (resp.ok) {
        const data = (await resp.json()) as {
          settings: GuildDashboardSettings;
          discordSync?: { autoModSynced: boolean; note: string };
        };
        setGuildSettings(data.settings);
        setEnabledModules(data.settings.modules);
        setActionFeedback(
          data.discordSync?.autoModSynced
            ? lang === 'ar'
              ? '✓ تم الحفظ وتحديث حماية Discord AutoMod في سيرفرك مباشرة'
              : '✓ Saved & synced directly with Discord AutoMod'
            : lang === 'ar'
            ? '✓ تم حفظ جميع الإعدادات للسيرفر بنجاح'
            : '✓ All server settings saved successfully'
        );
      } else {
        setActionFeedback(
          lang === 'ar' ? 'تعذّر حفظ الإعدادات — تأكد من تسجيل الدخول.' : 'Failed to save settings.'
        );
      }
    } catch {
      setActionFeedback(lang === 'ar' ? 'خطأ في الاتصال بالخادم.' : 'Server connection error.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleApplySlowmode = async (channelId: string, seconds: number) => {
    if (!discordUser || selectedGuildId === 'default') return;
    setActionFeedback(null);
    try {
      const resp = await fetch(
        `/api/guilds/${encodeURIComponent(selectedGuildId)}/actions/slowmode`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ channelId, seconds }),
        }
      );
      if (resp.ok) {
        setActionFeedback(
          lang === 'ar'
            ? `✓ تم تطبيق تباطؤ (${seconds} ثانية) على القناة في Discord بنجاح`
            : `✓ Channel slowmode updated to ${seconds}s in Discord`
        );
      } else {
        const err = (await resp.json().catch(() => null)) as { error?: string } | null;
        setActionFeedback(err?.error || 'Failed to update slowmode');
      }
    } catch {
      setActionFeedback('Failed to update channel slowmode');
    }
  };

  const handleSendEmbed = async (channelId: string, kind: 'welcome' | 'uno') => {
    if (!discordUser || selectedGuildId === 'default') return;
    setActionFeedback(null);
    try {
      const resp = await fetch(
        `/api/guilds/${encodeURIComponent(selectedGuildId)}/actions/send-embed`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ channelId, kind }),
        }
      );
      if (resp.ok) {
        setActionFeedback(
          kind === 'uno'
            ? lang === 'ar'
              ? '✓ تم إرسال طاولة UNO التجريبية إلى قناة Discord الآن'
              : '✓ Posted interactive UNO preview to Discord channel'
            : lang === 'ar'
            ? '✓ تم إرسال رسالة الترحيب التجريبية إلى قناة Discord الآن'
            : '✓ Sent test welcome message to Discord channel'
        );
      } else {
        const err = (await resp.json().catch(() => null)) as { error?: string } | null;
        setActionFeedback(err?.error || 'Failed to send message to Discord');
      }
    } catch {
      setActionFeedback('Failed to send message to Discord');
    }
  };

  const launchDiscordOAuthPopup = () => {
    setOauthError(null);
    if (!oauthConfigured || !preparedAuthUrl) {
      setLoginModalOpen(true);
      return;
    }

    const popup = window.open(
      preparedAuthUrl,
      'valk_discord_oauth',
      'width=520,height=720,menubar=no,toolbar=no,location=no,status=no'
    );

    if (!popup) {
      setOauthError(
        lang === 'ar'
          ? 'المتصفح منع النافذة المنبثقة — اسمح بالنوافذ المنبثقة لهذا الموقع وحاول مرة أخرى.'
          : 'Popup was blocked by your browser — allow popups for this site and try again.'
      );
      setLoginModalOpen(true);
      return;
    }

    popupRef.current = popup;
    setAuthLoading(true);
    setPreparedAuthUrl(null); // single-use state consumed by this popup

    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
    }
    pollTimerRef.current = window.setInterval(() => {
      if (!popupRef.current || popupRef.current.closed) {
        if (pollTimerRef.current !== null) {
          window.clearInterval(pollTimerRef.current);
          pollTimerRef.current = null;
        }
        popupRef.current = null;
        setAuthLoading(false);
        refreshAuthState();
      }
    }, 500);
  };

  const handleOpenLogin = () => {
    setOauthError(null);
    setLoginModalOpen(true);
    refreshAuthState();
  };

  const handleLogout = async () => {
    localStorage.removeItem('valk_cloud_session');
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
      });
    } catch {
      // Ignore network errors
    }
    setDiscordUser(null);
    setGuilds([]);
    setSelectedGuildId('default');
    refreshAuthState();
  };

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const handleHeroPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    cursorNormX.current = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    cursorNormY.current = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
  };

  const displayName = discordUser ? discordUser.global_name || discordUser.username : null;
  const userAvatarUrl = discordUser ? getDiscordAvatarUrl(discordUser) : null;

  const welcomeMessage = displayName
    ? `${t.welcome[timePeriod]} · ${displayName}`
    : t.welcome[timePeriod];

  const effectiveClientId = (serverClientId || customClientId).replace(/[^0-9]/g, '');
  const discordInviteHref = effectiveClientId
    ? `https://discord.com/oauth2/authorize?client_id=${encodeURIComponent(
        effectiveClientId
      )}&permissions=8&scope=${encodeURIComponent('bot applications.commands')}`
    : null;

  return (
    <main dir={lang === 'ar' ? 'rtl' : 'ltr'} style={{ width: '100%', overflowX: 'hidden' }}>
      {/* Hero Section with Dynamic Time-of-Day Sky */}
      <section
        id="general"
        onPointerMove={handleHeroPointerMove}
        style={{
          position: 'relative',
          height: '96.8rem',
          overflow: 'hidden',
          background: sky.gradient,
          color: sky.textColor,
          transition: 'background 1.2s ease',
        }}
      >
        {/* Night / Dawn Stars Layer */}
        {sky.starsOpacity > 0 && (
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              opacity: sky.starsOpacity,
              zIndex: 1,
            }}
          >
            {[
              { top: '9%', left: '12%', s: 2, d: '0s' },
              { top: '14%', left: '28%', s: 3, d: '0.7s' },
              { top: '7%', left: '54%', s: 2, d: '1.3s' },
              { top: '18%', left: '72%', s: 2.5, d: '0.4s' },
              { top: '11%', left: '86%', s: 2, d: '1.1s' },
              { top: '24%', left: '19%', s: 2, d: '1.7s' },
              { top: '27%', left: '63%', s: 2, d: '0.9s' },
              { top: '22%', left: '91%', s: 3, d: '0.2s' },
            ].map((st, idx) => (
              <span
                key={idx}
                style={{
                  position: 'absolute',
                  top: st.top,
                  left: st.left,
                  width: `${st.s}px`,
                  height: `${st.s}px`,
                  borderRadius: '50%',
                  backgroundColor: '#FFFFFF',
                  animation: `starTwinkle 3.2s ease-in-out ${st.d} infinite`,
                }}
              />
            ))}
          </div>
        )}

        {/* Sun / Moon Ambient Glow */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: sky.orbTop,
            right: sky.orbRight,
            width: '24rem',
            height: '24rem',
            borderRadius: '50%',
            background: sky.orbColor,
            pointerEvents: 'none',
            zIndex: 1,
            transition: 'all 1.2s ease',
          }}
        />

        {/* Navbar */}
        <header
          style={{
            height: '6.6rem',
            padding: '0 2rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            position: 'relative',
            zIndex: 25,
            gap: '1.2rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '3.8rem' }}>
            {/* Valk Brand & V Emblem */}
            <a
              href="#general"
              onClick={(e) => {
                e.preventDefault();
                scrollTo('general');
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.9rem',
                textDecoration: 'none',
                color: '#FFFFFF',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              <span
                style={{
                  width: '3.2rem',
                  height: '3.2rem',
                  borderRadius: '50%',
                  backgroundColor: '#FFFFFF',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M4.5 5.5L12 19.5L19.5 5.5H15.6L12 12.8L8.4 5.5H4.5Z"
                    fill="#0A0A0D"
                  />
                </svg>
              </span>
              <span style={{ fontSize: '1.95rem', fontWeight: 600, letterSpacing: '-0.02em' }}>
                Valk
              </span>
            </a>

            {/* 5 Requested Top Navigation Buttons */}
            <nav
              className="hero-nav-links"
              aria-label="Primary"
              style={{ alignItems: 'center', gap: '2.4rem' }}
            >
              {[
                { label: t.nav.general, target: 'general' },
                { label: t.nav.protection, target: 'protection' },
                { label: t.nav.entertainment, target: 'entertainment' },
                { label: t.nav.dashboard, target: 'dashboard-section' },
                { label: t.nav.privacy, target: 'privacy' },
              ].map((item) => (
                <a
                  key={item.target}
                  href={`#${item.target}`}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollTo(item.target);
                  }}
                  style={{
                    fontSize: '1.22rem',
                    fontWeight: 500,
                    color: 'rgba(255,255,255,0.92)',
                    textDecoration: 'none',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}
                >
                  {item.label}
                </a>
              ))}
              {(
                [
                  ['features', 'المميزات', 'Features'],
                  ['commands', 'الأوامر', 'Commands'],
                  ['support', 'الدعم', 'Support'],
                ] as const
              ).map(([id, ar, en]) => (
                <a
                  key={id}
                  href={`#/${id}`}
                  style={{
                    fontSize: '1.22rem',
                    fontWeight: 500,
                    color: 'rgba(255,255,255,0.92)',
                    textDecoration: 'none',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}
                >
                  {lang === 'ar' ? ar : en}
                </a>
              ))}
            </nav>
          </div>

          {/* Right Actions: Always-visible Dashboard Button + AR/EN Toggle + Persistent Discord OAuth Login */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => scrollTo('dashboard-section')}
              style={{
                height: '3.8rem',
                padding: '0 1.4rem',
                border: `1px solid ${sky.outlineColor}`,
                backgroundColor: '#0A0A0D',
                color: '#FFFFFF',
                fontSize: '1.18rem',
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                fontFamily: 'inherit',
              }}
            >
              {t.nav.dashboard}
            </button>

            <button
              type="button"
              onClick={toggleLang}
              style={{
                height: '3.8rem',
                padding: '0 1.2rem',
                border: `1px solid ${sky.outlineColor}`,
                backgroundColor: 'rgba(10,10,13,0.28)',
                color: '#FFFFFF',
                fontSize: '1.15rem',
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                fontFamily: 'inherit',
              }}
            >
              {lang === 'ar' ? 'EN' : 'عربي'}
            </button>

            {discordUser ? (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.6rem' }}>
                <button
                  type="button"
                  onClick={() => scrollTo('dashboard-section')}
                  style={{
                    height: '3.8rem',
                    padding: '0 1.4rem',
                    backgroundColor: '#FFFFFF',
                    color: '#0A0A0D',
                    border: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.65rem',
                    fontSize: '1.2rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    fontFamily: 'inherit',
                  }}
                >
                  {userAvatarUrl ? (
                    <img
                      src={userAvatarUrl}
                      alt={displayName || 'Discord'}
                      style={{
                        width: '2.1rem',
                        height: '2.1rem',
                        borderRadius: '50%',
                        objectFit: 'cover',
                      }}
                    />
                  ) : (
                    <span
                      style={{
                        width: '2.1rem',
                        height: '2.1rem',
                        borderRadius: '50%',
                        backgroundColor: '#0A0A0D',
                        color: '#FFFFFF',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '1rem',
                        fontWeight: 700,
                      }}
                    >
                      {(displayName || 'V').slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <span>{displayName}</span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  title={t.logout}
                  style={{
                    height: '3.8rem',
                    padding: '0 1rem',
                    border: `1px solid ${sky.outlineColor}`,
                    backgroundColor: 'transparent',
                    color: '#FFFFFF',
                    fontSize: '1.1rem',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                  }}
                >
                  ✕
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleOpenLogin}
                style={{
                  height: '3.8rem',
                  padding: '0 1.8rem',
                  backgroundColor: '#FFFFFF',
                  color: '#0A0A0D',
                  border: 'none',
                  fontSize: '1.22rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  fontFamily: 'inherit',
                }}
              >
                {t.login}
              </button>
            )}
          </div>
        </header>

        {/* Centered Hero Copy & Greeting */}
        <div
          style={{
            marginTop: '3.8rem',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            padding: '0 2rem',
            position: 'relative',
            zIndex: 20,
          }}
        >
          {/* Welcome Greeting Pill on Entry */}
          <div
            className="hero-anim-1"
            style={{
              height: '3.2rem',
              padding: '0 1.4rem 0 0.5rem',
              border: `1px solid ${sky.outlineColor}`,
              backgroundColor: 'rgba(10,10,13,0.32)',
              borderRadius: '9999px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.8rem',
              marginBottom: '2rem',
            }}
          >
            <span
              style={{
                width: '2.2rem',
                height: '2.2rem',
                borderRadius: '50%',
                backgroundColor: '#FFFFFF',
                color: '#0A0A0D',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: '1.05rem',
                flexShrink: 0,
              }}
            >
              V
            </span>
            <span style={{ fontSize: '1.12rem', fontWeight: 500, whiteSpace: 'nowrap' }}>
              {welcomeToastVisible ? welcomeMessage : t.heroBadge}
            </span>
          </div>

          <h1
            className="hero-anim-2 hero-h1"
            style={{
              fontSize: '6.2rem',
              lineHeight: 1.03,
              color: '#FFFFFF',
              marginBottom: '1.8rem',
              maxWidth: '76rem',
            }}
          >
            {t.heroTitle1}
            <br />
            {t.heroTitle2}
          </h1>

          <p
            className="hero-anim-3"
            style={{
              margin: '0 0 2.5rem',
              fontSize: '1.48rem',
              lineHeight: 1.5,
              color: sky.mutedText,
              maxWidth: '52rem',
            }}
          >
            {t.heroSub}
          </p>

          {/* Hero Action Buttons: Bot Button + Dashboard Button */}
          <div
            className="hero-anim-4 hero-cta-group"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '1.4rem',
            }}
          >
            <button
              type="button"
              onClick={() => setBotModalOpen(true)}
              style={{
                height: '4.2rem',
                padding: '0 2.4rem',
                backgroundColor: '#FFFFFF',
                color: '#0A0A0D',
                border: 'none',
                borderRadius: 0,
                fontSize: '1.32rem',
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                fontFamily: 'inherit',
              }}
            >
              {t.ctaAddBot}
            </button>

            <button
              type="button"
              onClick={() => scrollTo('dashboard-section')}
              style={{
                height: '4.2rem',
                padding: '0 2.4rem',
                backgroundColor: '#0A0A0D',
                color: '#FFFFFF',
                border: '1px solid rgba(255,255,255,0.34)',
                borderRadius: 0,
                fontSize: '1.32rem',
                fontWeight: 500,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                fontFamily: 'inherit',
              }}
            >
              {t.ctaDashboard}
            </button>
          </div>

          {/* Subtle Sky Time-of-Day Switcher */}
          <div
            style={{
              marginTop: '1.8rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.35rem 0.6rem',
              backgroundColor: 'rgba(10,10,13,0.35)',
              border: '1px solid rgba(255,255,255,0.18)',
              borderRadius: '9999px',
              fontSize: '1.05rem',
            }}
          >
            {(['morning', 'noon', 'afternoon', 'night'] as TimePeriod[]).map((p) => {
              const active = timePeriod === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setManualPeriod(p)}
                  style={{
                    border: 'none',
                    borderRadius: '9999px',
                    padding: '0.28rem 0.8rem',
                    backgroundColor: active ? '#FFFFFF' : 'transparent',
                    color: active ? '#0A0A0D' : 'rgba(255,255,255,0.85)',
                    fontSize: '1.02rem',
                    fontWeight: 500,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                  }}
                >
                  {lang === 'ar' ? SKY_THEMES[p].labelAr : SKY_THEMES[p].labelEn}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tilting & Draggable Valk Workflow Preview */}
        <WorkflowDashboard
          cursorNormX={cursorNormX}
          cursorNormY={cursorNormY}
          lang={lang}
          onOpenFullDashboard={() => scrollTo('dashboard-section')}
        />

        {/* Continuously Animated Grass Hills */}
        <GrassHillsCanvas
          cursorNormX={cursorNormX}
          cursorNormY={cursorNormY}
          timePeriod={timePeriod}
        />

        {/* Server Marquee on top of Grass */}
        <div
          className="marquee-mask"
          dir="ltr"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: '4.4rem',
            zIndex: 20,
            overflow: 'hidden',
            pointerEvents: 'none',
          }}
        >
          <div className="marquee-track">
            {[0, 1, 2, 3].map((dupIdx) => (
              <div
                key={dupIdx}
                aria-hidden={dupIdx > 0}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '7.6rem',
                  paddingRight: '7.6rem',
                }}
              >
                {VALK_SERVERS.map((srv) => (
                  <div
                    key={`${dupIdx}-${srv}`}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.85rem',
                      color: '#FFFFFF',
                      fontSize: '2.1rem',
                      fontWeight: 600,
                      letterSpacing: '-0.02em',
                      whiteSpace: 'nowrap',
                      textShadow: '0 2px 10px rgba(0,0,0,0.45)',
                    }}
                  >
                    <span
                      style={{
                        width: '1.8rem',
                        height: '1.8rem',
                        borderRadius: '50%',
                        border: '2px solid #FFFFFF',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '0.9rem',
                      }}
                    >
                      V
                    </span>
                    <span>{srv}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive Protection, Faded Features & Member Growth Cards */}
      <UseCasesSection
        lang={lang}
        enabledModules={enabledModules}
        onToggleModule={handleToggleModule}
      />

      {/* Entertainment, Persistent Dashboard & B&W 3D Ministry Planet + Privacy */}
      <DashboardSection
        lang={lang}
        discordUser={discordUser}
        guilds={guilds}
        selectedGuildId={selectedGuildId}
        onSelectGuild={setSelectedGuildId}
        onOpenLogin={handleOpenLogin}
        botStatus={botStatus}
        clientId={serverClientId}
        guildDetails={guildDetails}
        guildSettings={guildSettings}
        savingSettings={savingSettings}
        actionFeedback={actionFeedback}
        onChangeSettings={(next) => {
          setGuildSettings(next);
          setEnabledModules(next.modules);
        }}
        onSaveSettings={handleSaveGuildSettings}
        onApplySlowmode={handleApplySlowmode}
        onSendEmbed={handleSendEmbed}
      />

      <SiteFooter lang={lang} />

      {/* Discord OAuth 2.0 Persistent Login Modal */}
      {loginModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLoginModalOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.65)',
            zIndex: 60,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '2rem',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '46rem',
              backgroundColor: '#FFFFFF',
              color: '#0A0A0D',
              padding: '3rem',
              border: '1px solid #0A0A0D',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.5rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '2.1rem', fontWeight: 600 }}>
                {t.loginModalTitle}
              </h3>
              <button
                type="button"
                onClick={() => setLoginModalOpen(false)}
                style={{
                  border: 'none',
                  background: 'transparent',
                  fontSize: '2rem',
                  cursor: 'pointer',
                  color: '#0A0A0D',
                }}
              >
                ×
              </button>
            </div>

            <p style={{ margin: 0, fontSize: '1.35rem', color: '#3F3F46', lineHeight: 1.55 }}>
              {t.loginModalDesc}
            </p>

            {oauthError && (
              <div
                style={{
                  padding: '1rem 1.2rem',
                  backgroundColor: '#FEF2F2',
                  border: '1px solid #DC2626',
                  color: '#991B1B',
                  fontSize: '1.25rem',
                }}
              >
                {oauthError}
              </div>
            )}

            {oauthConfigured && !secretLooksLikeBotToken ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
                <button
                  type="button"
                  disabled={authLoading || !preparedAuthUrl}
                  onClick={launchDiscordOAuthPopup}
                  style={{
                    height: '4.6rem',
                    backgroundColor: '#0A0A0D',
                    color: '#FFFFFF',
                    border: 'none',
                    fontSize: '1.45rem',
                    fontWeight: 600,
                    cursor: authLoading || !preparedAuthUrl ? 'wait' : 'pointer',
                    fontFamily: 'inherit',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.9rem',
                  }}
                >
                  <span>
                    {authLoading
                      ? lang === 'ar'
                        ? 'بانتظار التفويض من Discord...'
                        : 'Waiting for Discord authorization...'
                      : t.loginSubmit}
                  </span>
                </button>

                <div
                  style={{
                    padding: '1rem 1.2rem',
                    backgroundColor: '#F7F7F9',
                    border: '1px solid rgba(10,10,13,0.12)',
                    fontSize: '1.15rem',
                    color: '#3F3F46',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.6rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.8rem' }}>
                    <span style={{ fontWeight: 600 }}>
                      {lang === 'ar' ? 'رابط Redirect المطلوب في Discord:' : 'Required Discord Redirect URI:'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const uri = redirectUri || `${window.location.origin}/auth/callback`;
                        navigator.clipboard?.writeText(uri).catch(() => {});
                        setCopiedRedirect(true);
                        window.setTimeout(() => setCopiedRedirect(false), 2000);
                      }}
                      style={{
                        border: '1px solid #0A0A0D',
                        backgroundColor: copiedRedirect ? '#0A0A0D' : '#FFFFFF',
                        color: copiedRedirect ? '#FFFFFF' : '#0A0A0D',
                        padding: '0.25rem 0.8rem',
                        fontSize: '1.08rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                      }}
                    >
                      {copiedRedirect ? (lang === 'ar' ? 'تم النسخ ✓' : 'Copied ✓') : (lang === 'ar' ? 'نسخ' : 'Copy')}
                    </button>
                  </div>
                  <code dir="ltr" style={{ fontSize: '1.05rem', wordBreak: 'break-all', color: '#0A0A0D' }}>
                    {redirectUri || `${window.location.origin}/auth/callback`}
                  </code>
                  {serverClientId && (
                    <a
                      href={`https://discord.com/developers/applications/${encodeURIComponent(
                        serverClientId
                      )}/oauth2/general`}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        fontSize: '1.12rem',
                        color: '#0A0A0D',
                        fontWeight: 600,
                        textDecoration: 'underline',
                      }}
                    >
                      {lang === 'ar'
                        ? 'فتح صفحة OAuth2 → Redirects مباشرة (ولا تنسَ Save Changes) ↗'
                        : 'Open OAuth2 → Redirects page directly (remember Save Changes) ↗'}
                    </a>
                  )}
                </div>
              </div>
            ) : (
              <div
                style={{
                  backgroundColor: '#F7F7F9',
                  border: '1px solid rgba(10,10,13,0.16)',
                  padding: '1.6rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '1rem',
                  fontSize: '1.25rem',
                  lineHeight: 1.55,
                }}
              >
                {clientIdConfigured && !clientIdValid && (
                  <div
                    style={{
                      padding: '0.8rem 1rem',
                      backgroundColor: '#FEF2F2',
                      border: '1px solid #DC2626',
                      color: '#991B1B',
                      fontWeight: 600,
                    }}
                  >
                    {lang === 'ar'
                      ? 'تنبيه: قيمة DISCORD_CLIENT_ID غير صحيحة (يجب أن تكون Application ID أرقاماً فقط مثل 123456789012345678).'
                      : 'Warning: DISCORD_CLIENT_ID must be your numeric Discord Application ID.'}
                  </div>
                )}

                {secretLooksLikeBotToken && (
                  <div
                    style={{
                      padding: '0.8rem 1rem',
                      backgroundColor: '#FEF2F2',
                      border: '1px solid #DC2626',
                      color: '#991B1B',
                      fontWeight: 600,
                    }}
                  >
                    {lang === 'ar'
                      ? 'تنبيه: وضعت Bot Token داخل DISCORD_CLIENT_SECRET! انسخ Client Secret من تبويب OAuth2 (بدون نقاط).'
                      : 'Warning: DISCORD_CLIENT_SECRET looks like a Bot Token (contains dots). Copy Client Secret from OAuth2 instead.'}
                  </div>
                )}

                <div style={{ fontWeight: 700, fontSize: '1.35rem' }}>
                  {lang === 'ar'
                    ? 'إعداد مفاتيح Discord في Secrets:'
                    : 'Configure Discord Credentials in Secrets:'}
                </div>
                <div>
                  {lang === 'ar'
                    ? '1. في بوابة مطوري Discord ← تبويب OAuth2 ← Redirects أضف الرابط:'
                    : '1. In Discord Developer Portal → OAuth2 → Redirects add:'}
                </div>
                <code
                  dir="ltr"
                  style={{
                    display: 'block',
                    backgroundColor: '#0A0A0D',
                    color: '#FFFFFF',
                    padding: '0.8rem 1rem',
                    fontSize: '1.12rem',
                    wordBreak: 'break-all',
                  }}
                >
                  {redirectUri || `${window.location.origin}/auth/callback`}
                </code>
                <div>
                  {lang === 'ar'
                    ? '2. من Secrets في AI Studio حدّث القيم التالية: DISCORD_CLIENT_ID (من General Information) و DISCORD_CLIENT_SECRET (من OAuth2 ← Reset Secret):'
                    : '2. Update these in AI Studio Secrets: DISCORD_CLIENT_ID (from General Information) & DISCORD_CLIENT_SECRET (from OAuth2 → Reset Secret):'}
                </div>
                <button
                  type="button"
                  onClick={refreshAuthState}
                  style={{
                    height: '4rem',
                    backgroundColor: '#0A0A0D',
                    color: '#FFFFFF',
                    border: 'none',
                    fontSize: '1.3rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                  }}
                >
                  {lang === 'ar' ? 'إعادة فحص المفاتيح الآن ↻' : 'Re-check Secrets Now ↻'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add Discord Bot Modal */}
      {botModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setBotModalOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.65)',
            zIndex: 60,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '2rem',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '48rem',
              backgroundColor: '#0A0A0D',
              color: '#FFFFFF',
              padding: '3rem',
              border: '1px solid rgba(255,255,255,0.2)',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.6rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '2.1rem', fontWeight: 600 }}>
                {t.botModalTitle}
              </h3>
              <button
                type="button"
                onClick={() => setBotModalOpen(false)}
                style={{
                  border: 'none',
                  background: 'transparent',
                  fontSize: '2rem',
                  cursor: 'pointer',
                  color: '#FFFFFF',
                }}
              >
                ×
              </button>
            </div>
            <p style={{ margin: 0, fontSize: '1.35rem', color: 'rgba(255,255,255,0.8)', lineHeight: 1.5 }}>
              {t.botModalDesc}
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem', fontSize: '1.3rem' }}>
              <div>✓ {lang === 'ar' ? 'إدارة وحذف الكلمات المسيئة (Message Content)' : 'Manage Messages & Anti-Swear'}</div>
              <div>✓ {lang === 'ar' ? 'حماية الرتب ومنع الانقلاب (Anti-Raid Guard)' : 'Role Guard & Anti-Raid Lock'}</div>
              <div>✓ {lang === 'ar' ? 'أوامر Slash مثل /protect و /rank و /quiz' : 'Slash Commands (/protect, /rank, /quiz)'}</div>
            </div>

            {!serverClientId && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                <label style={{ fontSize: '1.2rem', color: 'rgba(255,255,255,0.75)' }}>
                  {lang === 'ar'
                    ? 'أدخل Application Client ID الخاص ببوتك لإنشاء رابط الدعوة المباشر:'
                    : 'Paste your Discord Bot Application Client ID to build the invite link:'}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={customClientId}
                  onChange={(e) => setCustomClientId(e.target.value)}
                  placeholder="123456789012345678"
                  style={{
                    height: '4.2rem',
                    padding: '0 1.2rem',
                    backgroundColor: '#141418',
                    color: '#FFFFFF',
                    border: '1px solid rgba(255,255,255,0.28)',
                    fontSize: '1.35rem',
                    fontFamily: 'inherit',
                  }}
                />
              </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
              {discordInviteHref && (
                <a
                  href={discordInviteHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    flex: 1,
                    minWidth: '18rem',
                    height: '4.4rem',
                    backgroundColor: '#FFFFFF',
                    color: '#0A0A0D',
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '1.35rem',
                    fontWeight: 600,
                  }}
                >
                  {lang === 'ar' ? 'دعوة البوت إلى Discord ↗' : 'Invite Bot on Discord ↗'}
                </a>
              )}
              <button
                type="button"
                onClick={() => {
                  setBotModalOpen(false);
                  scrollTo('dashboard-section');
                }}
                style={{
                  flex: 1,
                  minWidth: '18rem',
                  height: '4.4rem',
                  backgroundColor: discordInviteHref ? 'transparent' : '#FFFFFF',
                  color: discordInviteHref ? '#FFFFFF' : '#0A0A0D',
                  border: discordInviteHref ? '1px solid rgba(255,255,255,0.3)' : 'none',
                  fontSize: '1.35rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                {lang === 'ar' ? 'فتح لوحة التحكم' : 'Open Dashboard'}
              </button>
            </div>

            {/* Direct ZIP Export for Self-Hosting */}
            <div
              style={{
                borderTop: '1px solid rgba(255,255,255,0.16)',
                paddingTop: '1.4rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.8rem',
              }}
            >
              <div style={{ fontSize: '1.22rem', color: 'rgba(255,255,255,0.75)' }}>
                {lang === 'ar'
                  ? 'تحميل حزم السورس كود للرفع على استضافتك (بدون مفاتيح سرية):'
                  : 'Download Source Bundles for Your Own Hosting (Secrets excluded):'}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.8rem' }}>
                <a
                  href="/downloads/valk-website-and-bot.zip"
                  download="valk-website-and-bot.zip"
                  style={{
                    flex: 1,
                    minWidth: '16rem',
                    padding: '0.9rem 1.2rem',
                    border: '1px solid rgba(255,255,255,0.35)',
                    color: '#FFFFFF',
                    textDecoration: 'none',
                    textAlign: 'center',
                    fontSize: '1.22rem',
                    fontWeight: 600,
                  }}
                >
                  {lang === 'ar' ? '⬇ الموقع + البوت كامل (.zip)' : '⬇ Full Site + Bot (.zip)'}
                </a>
                <a
                  href="/downloads/valk-bot.zip"
                  download="valk-bot.zip"
                  style={{
                    flex: 1,
                    minWidth: '14rem',
                    padding: '0.9rem 1.2rem',
                    border: '1px solid rgba(255,255,255,0.35)',
                    color: '#FFFFFF',
                    textDecoration: 'none',
                    textAlign: 'center',
                    fontSize: '1.22rem',
                    fontWeight: 600,
                  }}
                >
                  {lang === 'ar' ? '⬇ ملفات البوت فقط (.zip)' : '⬇ Bot Files Only (.zip)'}
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
