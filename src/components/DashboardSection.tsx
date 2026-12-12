import React, { useState } from 'react';
import { COPY, Lang } from '../i18n';
import type {
  BotStatusInfo,
  DiscordGuildInfo,
  DiscordUserProfile,
  GuildDashboardSettings,
  GuildDetailsResponse,
  MinistryId,
} from '../types/dashboard';
import { GlobeTelemetry } from './GlobeTelemetry';
import { MinistryPaper } from './MinistryPaper';

export type { BotStatusInfo, DiscordGuildInfo, DiscordUserProfile };

interface DashboardSectionProps {
  lang: Lang;
  discordUser: DiscordUserProfile | null;
  guilds: DiscordGuildInfo[];
  selectedGuildId: string;
  onSelectGuild: (guildId: string) => void;
  onOpenLogin: () => void;
  botStatus: BotStatusInfo | null;
  clientId: string | null;
  guildDetails: GuildDetailsResponse | null;
  guildSettings: GuildDashboardSettings;
  savingSettings: boolean;
  actionFeedback: string | null;
  onChangeSettings: (next: GuildDashboardSettings) => void;
  onSaveSettings: (next: GuildDashboardSettings) => Promise<void>;
  onApplySlowmode: (channelId: string, seconds: number) => Promise<void>;
  onSendEmbed: (channelId: string, kind: 'welcome' | 'uno') => Promise<void>;
}

export function getDiscordAvatarUrl(user: DiscordUserProfile): string | null {
  if (!user.avatar) return null;
  return `https://cdn.discordapp.com/avatars/${encodeURIComponent(user.id)}/${encodeURIComponent(
    user.avatar
  )}.png?size=128`;
}

export const DashboardSection: React.FC<DashboardSectionProps> = ({
  lang,
  discordUser,
  guilds,
  selectedGuildId,
  onSelectGuild,
  onOpenLogin,
  botStatus,
  clientId,
  guildDetails,
  guildSettings,
  savingSettings,
  actionFeedback,
  onChangeSettings,
  onSaveSettings,
  onApplySlowmode,
  onSendEmbed,
}) => {
  const t = COPY[lang];
  const [activeMinistry, setActiveMinistry] = useState<MinistryId | null>(null);

  const displayName = discordUser ? discordUser.global_name || discordUser.username : null;
  const avatarUrl = discordUser ? getDiscordAvatarUrl(discordUser) : null;
  const selectedGuild = guilds.find((g) => g.id === selectedGuildId) ?? null;
  const botInSelectedGuild =
    selectedGuild && botStatus?.verified
      ? botStatus.botGuildIds.includes(selectedGuild.id)
      : guildDetails?.botPresent ?? null;

  // سكان الكوكب = أعضاء السيرفر المحدد، وإلا مجموع أعضاء كل سيرفرات Valk
  const serverMembers = guildDetails?.guildInfo.memberCount ?? null;
  const population = serverMembers ?? botStatus?.totalMembers ?? null;
  const populationLabel =
    serverMembers != null
      ? guildDetails?.guildInfo.name || selectedGuild?.name || ''
      : lang === 'ar'
      ? 'مجتمع Valk'
      : 'Valk community';

  const effectiveBotClientId = clientId || botStatus?.botId;
  const guildInviteUrl =
    effectiveBotClientId && selectedGuild
      ? `https://discord.com/oauth2/authorize?client_id=${encodeURIComponent(
          effectiveBotClientId
        )}&permissions=8&scope=${encodeURIComponent(
          'bot applications.commands'
        )}&guild_id=${encodeURIComponent(selectedGuild.id)}`
      : null;

  const formatRoleBadge = (role?: DiscordGuildInfo['roleLabel']) => {
    if (role === 'owner') return lang === 'ar' ? 'مالك' : 'Owner';
    if (role === 'administrator') return lang === 'ar' ? 'أدمن' : 'Admin';
    if (role === 'manage_server') return lang === 'ar' ? 'إدارة' : 'Manager';
    return '';
  };

  return (
    <>
      {/* Entertainment Section */}
      <section
        id="entertainment"
        style={{
          backgroundColor: '#F7F7F9',
          color: '#0A0A0D',
          padding: '7.5rem 4.4rem',
          borderTop: '1px solid rgba(10,10,13,0.08)',
          borderBottom: '1px solid rgba(10,10,13,0.08)',
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.8rem',
            backgroundColor: '#FFFFFF',
            border: '1px solid rgba(10,10,13,0.1)',
            borderRadius: '9999px',
            padding: '0.4rem 1.4rem 0.4rem 0.45rem',
            marginBottom: '2.2rem',
          }}
        >
          <span
            style={{
              width: '2.6rem',
              height: '2.6rem',
              borderRadius: '50%',
              backgroundColor: '#0A0A0D',
              color: '#FFFFFF',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.1rem',
              fontWeight: 700,
            }}
          >
            V
          </span>
          <span style={{ fontSize: '1.1rem', fontWeight: 600, letterSpacing: '0.07em' }}>
            {t.entTag}
          </span>
        </div>

        <h2
          className="usecases-h2"
          style={{
            fontSize: '4.6rem',
            lineHeight: 1.06,
            marginBottom: '3.6rem',
            maxWidth: '72rem',
          }}
        >
          {t.entTitle}
        </h2>

        <div className="ent-grid">
          {t.entItems.map((item, idx) => (
            <div
              key={item.title}
              style={{
                backgroundColor: '#FFFFFF',
                border: '1px solid rgba(10,10,13,0.1)',
                padding: '2.6rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '1rem',
              }}
            >
              <span
                style={{
                  fontSize: '1.2rem',
                  fontWeight: 600,
                  color: '#71717A',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                0{idx + 1}.
              </span>
              <h3 style={{ margin: 0, fontSize: '2rem', fontWeight: 600 }}>{item.title}</h3>
              <p style={{ margin: 0, fontSize: '1.45rem', lineHeight: 1.5, color: '#3F3F46' }}>
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Monochrome Server Control Center + B&W 3D Planet with Section Buildings */}
      <section
        id="dashboard-section"
        style={{
          backgroundColor: '#FFFFFF',
          color: '#0A0A0D',
          padding: '8.5rem 4.4rem',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: '2rem',
            marginBottom: '2.8rem',
          }}
        >
          <div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.8rem',
                backgroundColor: '#F3F4F6',
                borderRadius: '9999px',
                padding: '0.4rem 1.4rem 0.4rem 0.45rem',
                marginBottom: '1.8rem',
              }}
            >
              <span
                style={{
                  width: '2.6rem',
                  height: '2.6rem',
                  borderRadius: '50%',
                  backgroundColor: '#0A0A0D',
                  color: '#FFFFFF',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.1rem',
                  fontWeight: 700,
                }}
              >
                V
              </span>
              <span style={{ fontSize: '1.1rem', fontWeight: 600, letterSpacing: '0.07em' }}>
                {t.dashSectionTag}
              </span>
            </div>

            <h2 className="usecases-h2" style={{ fontSize: '4.6rem', lineHeight: 1.06 }}>
              {t.dashSectionTitle}
            </h2>
          </div>

          {discordUser ? (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '1rem',
                border: '1px solid #0A0A0D',
                padding: '0.85rem 1.6rem',
                backgroundColor: '#0A0A0D',
                color: '#FFFFFF',
                fontSize: '1.3rem',
                fontWeight: 500,
              }}
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={displayName || 'Discord user'}
                  style={{
                    width: '2.6rem',
                    height: '2.6rem',
                    borderRadius: '50%',
                    objectFit: 'cover',
                    filter: 'grayscale(100%)',
                  }}
                />
              ) : (
                <span
                  style={{
                    width: '2.6rem',
                    height: '2.6rem',
                    borderRadius: '50%',
                    backgroundColor: '#FFFFFF',
                    color: '#0A0A0D',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 700,
                    fontSize: '1.2rem',
                  }}
                >
                  {(displayName || 'V').slice(0, 1).toUpperCase()}
                </span>
              )}
              <span>
                {displayName} · {t.loggedIn}
              </span>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenLogin}
              style={{
                height: '4.4rem',
                padding: '0 2.2rem',
                backgroundColor: '#0A0A0D',
                color: '#FFFFFF',
                border: 'none',
                fontSize: '1.35rem',
                fontWeight: 500,
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              {t.dashLoginAction}
            </button>
          )}
        </div>

        {/* Server Selection & Admin Permission Verification Bar */}
        {!discordUser ? (
          <div
            style={{
              marginBottom: '2.4rem',
              padding: '1.6rem 2rem',
              backgroundColor: '#F7F7F9',
              border: '1px solid #0A0A0D',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '1.2rem',
              fontSize: '1.4rem',
            }}
          >
            <span>{t.dashLockedNote}</span>
            <button
              type="button"
              onClick={onOpenLogin}
              style={{
                padding: '0.7rem 1.5rem',
                backgroundColor: '#0A0A0D',
                color: '#FFFFFF',
                border: 'none',
                fontSize: '1.25rem',
                fontWeight: 600,
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              {t.login}
            </button>
          </div>
        ) : guilds.length === 0 ? (
          <div
            style={{
              marginBottom: '2.4rem',
              padding: '1.6rem 2rem',
              backgroundColor: '#F7F7F9',
              border: '1px solid #0A0A0D',
              fontSize: '1.4rem',
            }}
          >
            {lang === 'ar'
              ? 'لا تملك صلاحية Owner أو Administrator في أي سيرفر حالي على حسابك.'
              : 'No servers found where you hold Owner or Administrator permissions.'}
          </div>
        ) : (
          <div
            style={{
              marginBottom: '2.2rem',
              padding: '1.4rem 1.8rem',
              backgroundColor: '#F7F7F9',
              border: '1px solid #0A0A0D',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: '1rem',
            }}
          >
            <span style={{ fontSize: '1.25rem', fontWeight: 700 }}>
              {lang === 'ar' ? 'اختر السيرفر (صلاحية أدمن/تعديل):' : 'Select Admin Server:'}
            </span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.8rem' }}>
              {guilds.map((g) => {
                const selected = g.id === selectedGuildId;
                const hasBot = botStatus?.verified && botStatus.botGuildIds.includes(g.id);
                const roleBadge = formatRoleBadge(g.roleLabel);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onSelectGuild(g.id)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.65rem',
                      padding: '0.55rem 1.2rem',
                      border: selected ? '1px solid #0A0A0D' : '1px solid rgba(10,10,13,0.28)',
                      backgroundColor: selected ? '#0A0A0D' : '#FFFFFF',
                      color: selected ? '#FFFFFF' : '#0A0A0D',
                      fontSize: '1.25rem',
                      fontWeight: 500,
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                    }}
                  >
                    {g.icon && (
                      <img
                        src={`https://cdn.discordapp.com/icons/${encodeURIComponent(
                          g.id
                        )}/${encodeURIComponent(g.icon)}.png?size=64`}
                        alt=""
                        style={{
                          width: '1.8rem',
                          height: '1.8rem',
                          borderRadius: '50%',
                          filter: 'grayscale(100%)',
                        }}
                      />
                    )}
                    <span>{g.name}</span>
                    {roleBadge && (
                      <span
                        style={{
                          fontSize: '1rem',
                          padding: '0.15rem 0.5rem',
                          border: selected
                            ? '1px solid rgba(255,255,255,0.4)'
                            : '1px solid rgba(10,10,13,0.35)',
                        }}
                      >
                        {roleBadge}
                      </span>
                    )}
                    {hasBot && <span style={{ fontSize: '1.05rem' }}>✓</span>}
                  </button>
                );
              })}
            </div>

            {selectedGuild && botInSelectedGuild === false && guildInviteUrl && (
              <a
                href={guildInviteUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  marginInlineStart: 'auto',
                  padding: '0.65rem 1.4rem',
                  backgroundColor: '#0A0A0D',
                  color: '#FFFFFF',
                  textDecoration: 'none',
                  fontSize: '1.22rem',
                  fontWeight: 600,
                }}
              >
                {lang === 'ar' ? 'أضف البوت لهذا السيرفر لتفعيل التأثير ↗' : 'Invite Bot to This Server ↗'}
              </a>
            )}
          </div>
        )}

        {/* Planet + Section card: the card opens on the LEFT of the planet and stays in view while scrolling */}
        <div className="planet-layout">
          {activeMinistry && (
            <div className="planet-card-col">
              <MinistryPaper
                lang={lang}
                ministryId={activeMinistry}
                guildId={selectedGuildId}
                isAuthenticated={Boolean(discordUser)}
                details={guildDetails}
                settings={guildSettings}
                saving={savingSettings}
                statusBanner={actionFeedback}
                onChangeSettings={onChangeSettings}
                onSaveSettings={onSaveSettings}
                onApplySlowmode={onApplySlowmode}
                onSendEmbed={onSendEmbed}
                onOpenLogin={onOpenLogin}
                onClose={() => setActiveMinistry(null)}
              />
            </div>
          )}
          <div className="planet-globe-col" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
            <GlobeTelemetry
              lang={lang}
              selectedGuild={selectedGuild}
              guildDetails={guildDetails}
              activeMinistry={activeMinistry}
              onSelectMinistry={(id) => setActiveMinistry(id)}
              population={population}
              populationLabel={populationLabel}
            />
            {!activeMinistry && (
              <div
                style={{
                  marginTop: '1.8rem',
                  padding: '2rem',
                  border: '1px dashed #0A0A0D',
                  backgroundColor: '#FAFAFB',
                  textAlign: 'center',
                  fontSize: '1.45rem',
                  fontWeight: 500,
                }}
              >
                {lang === 'ar'
                  ? 'اضغط على أي قسم فوق الكوكب (أو من الشريط أسفله) لتفتح بطاقة إعداداته على اليسار وتتحكم بسيرفرك.'
                  : 'Click any Section on the planet (or from the dock below) to open its settings card on the left.'}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Privacy Policy Section */}
      <section
        id="privacy"
        style={{
          backgroundColor: '#0A0A0D',
          color: '#FFFFFF',
          padding: '7rem 4.4rem',
          borderTop: '1px solid rgba(255,255,255,0.1)',
        }}
      >
        <div
          style={{
            maxWidth: '92rem',
            margin: '0 auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '2.2rem',
          }}
        >
          <span
            style={{
              fontSize: '1.15rem',
              fontWeight: 600,
              letterSpacing: '0.08em',
              color: 'rgba(255,255,255,0.65)',
            }}
          >
            {t.privacyTag}
          </span>
          <h2 className="usecases-h2" style={{ fontSize: '4rem', lineHeight: 1.08, color: '#FFFFFF' }}>
            {t.privacyTitle}
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.4rem' }}>
            {t.privacyPoints.map((pt, idx) => (
              <div
                key={idx}
                style={{
                  borderTop: '1px solid rgba(255,255,255,0.12)',
                  paddingTop: '1.4rem',
                  fontSize: '1.55rem',
                  lineHeight: 1.55,
                  color: 'rgba(255,255,255,0.85)',
                  display: 'flex',
                  gap: '1.2rem',
                }}
              >
                <span style={{ opacity: 0.55, fontVariantNumeric: 'tabular-nums' }}>
                  0{idx + 1}.
                </span>
                <span>{pt}</span>
              </div>
            ))}
          </div>

          <div
            style={{
              marginTop: '2rem',
              paddingTop: '2rem',
              borderTop: '1px solid rgba(255,255,255,0.14)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '1rem',
              fontSize: '1.25rem',
              color: 'rgba(255,255,255,0.65)',
            }}
          >
            <span>Valk © {new Date().getFullYear()}</span>
            <span>
              {lang === 'ar'
                ? 'بوت ديسكورد متكامل: حماية، ترفيه، ولوحة تحكم دائمة'
                : 'Discord Bot: Protection, Fun & Persistent Control'}
            </span>
          </div>
        </div>
      </section>
    </>
  );
};
