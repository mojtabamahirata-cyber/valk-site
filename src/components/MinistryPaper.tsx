import React, { useState } from 'react';
import { Lang } from '../i18n';
import type {
  GuildDashboardSettings,
  GuildDetailsResponse,
  MinistryId,
} from '../types/dashboard';
import { MINISTRY_NODES } from './GlobeTelemetry';

interface MinistryPaperProps {
  lang: Lang;
  ministryId: MinistryId;
  guildId: string;
  isAuthenticated: boolean;
  details: GuildDetailsResponse | null;
  settings: GuildDashboardSettings;
  saving: boolean;
  statusBanner: string | null;
  onChangeSettings: (next: GuildDashboardSettings) => void;
  onSaveSettings: (next: GuildDashboardSettings) => Promise<void>;
  onApplySlowmode: (channelId: string, seconds: number) => Promise<void>;
  onSendEmbed: (channelId: string, kind: 'welcome' | 'uno') => Promise<void>;
  onOpenLogin: () => void;
  onClose: () => void;
}

const ToggleRow: React.FC<{
  label: string;
  desc?: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}> = ({ label, desc, checked, onChange }) => (
  <div
    onClick={() => onChange(!checked)}
    role="switch"
    aria-checked={checked}
    tabIndex={0}
    onKeyDown={(e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onChange(!checked);
      }
    }}
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '1.4rem',
      padding: '1.3rem 1.5rem',
      border: checked ? '1px solid #0A0A0D' : '1px dashed rgba(10,10,13,0.28)',
      backgroundColor: checked ? '#0A0A0D' : '#FAFAFB',
      color: checked ? '#FFFFFF' : '#0A0A0D',
      cursor: 'pointer',
      transition: 'all 0.16s ease',
    }}
  >
    <div>
      <div style={{ fontSize: '1.42rem', fontWeight: 600 }}>{label}</div>
      {desc && <div style={{ fontSize: '1.18rem', opacity: 0.78, marginTop: '0.25rem' }}>{desc}</div>}
    </div>
    <span
      style={{
        padding: '0.35rem 0.9rem',
        fontSize: '1.15rem',
        fontWeight: 600,
        border: checked ? '1px solid rgba(255,255,255,0.45)' : '1px solid #0A0A0D',
        backgroundColor: checked ? '#FFFFFF' : 'transparent',
        color: '#0A0A0D',
        whiteSpace: 'nowrap',
      }}
    >
      {checked ? 'ON ✓' : 'OFF'}
    </span>
  </div>
);

export const MinistryPaper: React.FC<MinistryPaperProps> = ({
  lang,
  ministryId,
  guildId,
  isAuthenticated,
  details,
  settings,
  saving,
  statusBanner,
  onChangeSettings,
  onSaveSettings,
  onApplySlowmode,
  onSendEmbed,
  onOpenLogin,
  onClose,
}) => {
  const meta = MINISTRY_NODES.find((m) => m.id === ministryId) ?? MINISTRY_NODES[0];
  const [newWord, setNewWord] = useState('');
  const [slowmodeCh, setSlowmodeCh] = useState('');
  const [slowmodeVal, setSlowmodeVal] = useState(settings.protection.slowmodeSeconds || 5);

  const channels = details?.channels ?? [];
  const roles = details?.roles ?? [];
  const stickers = details?.stickers ?? [];
  const effectiveSlowmodeChannel = slowmodeCh || channels[0]?.id || '';
  const effectiveWelcomeChannel = settings.welcome.channelId || channels[0]?.id || '';
  const effectiveGameChannel = settings.entertainment.gameChannelId || channels[0]?.id || '';

  const updateModules = (patch: Partial<GuildDashboardSettings['modules']>) => {
    onChangeSettings({
      ...settings,
      modules: { ...settings.modules, ...patch },
    });
  };

  const addBannedWord = () => {
    const cleaned = newWord.trim();
    if (!cleaned) return;
    if (settings.protection.bannedWords.includes(cleaned)) {
      setNewWord('');
      return;
    }
    onChangeSettings({
      ...settings,
      protection: {
        ...settings.protection,
        bannedWords: [...settings.protection.bannedWords, cleaned],
      },
    });
    setNewWord('');
  };

  const removeBannedWord = (word: string) => {
    onChangeSettings({
      ...settings,
      protection: {
        ...settings.protection,
        bannedWords: settings.protection.bannedWords.filter((w) => w !== word),
      },
    });
  };

  return (
    <div
      key={ministryId}
      className="ministry-paper-sheet"
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      style={{
        marginTop: 0,
        backgroundColor: '#FFFFFF',
        color: '#0A0A0D',
        border: '2px solid #0A0A0D',
        boxShadow: '0 24px 60px rgba(10,10,13,0.18)',
      }}
    >
      {/* Top Paper Header */}
      <div
        style={{
          padding: '2rem 2.6rem',
          borderBottom: '1px solid #0A0A0D',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1.2rem',
          backgroundColor: '#FAFAFB',
        }}
      >
        <div>
          <div style={{ fontSize: '1.12rem', fontWeight: 700, letterSpacing: '0.08em', color: '#52525B' }}>
            {meta.code} · {lang === 'ar' ? 'بطاقة إعدادات القسم' : 'SECTION SETTINGS CARD'}
          </div>
          <h3 style={{ margin: '0.25rem 0 0', fontSize: '2.3rem', fontWeight: 700 }}>
            {lang === 'ar' ? meta.titleAr : meta.titleEn}
          </h3>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
          {isAuthenticated && guildId !== 'default' ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => onSaveSettings(settings)}
              style={{
                height: '4rem',
                padding: '0 1.8rem',
                backgroundColor: '#0A0A0D',
                color: '#FFFFFF',
                border: 'none',
                fontSize: '1.3rem',
                fontWeight: 600,
                cursor: saving ? 'wait' : 'pointer',
                fontFamily: 'inherit',
              }}
            >
              {saving
                ? lang === 'ar'
                  ? 'جاري التطبيق...'
                  : 'Applying...'
                : lang === 'ar'
                ? 'حفظ وتطبيق على السيرفر ✓'
                : 'Save & Apply to Server ✓'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenLogin}
              style={{
                height: '4rem',
                padding: '0 1.8rem',
                backgroundColor: '#0A0A0D',
                color: '#FFFFFF',
                border: 'none',
                fontSize: '1.3rem',
                fontWeight: 600,
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              {lang === 'ar' ? 'سجّل دخولك لتطبيق التعديلات' : 'Login to Apply Changes'}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            style={{
              width: '4rem',
              height: '4rem',
              border: '1px solid #0A0A0D',
              backgroundColor: '#FFFFFF',
              color: '#0A0A0D',
              fontSize: '1.9rem',
              cursor: 'pointer',
            }}
          >
            ×
          </button>
        </div>
      </div>

      {statusBanner && (
        <div
          style={{
            padding: '1rem 2.6rem',
            backgroundColor: '#0A0A0D',
            color: '#FFFFFF',
            fontSize: '1.28rem',
            fontWeight: 500,
          }}
        >
          {statusBanner}
        </div>
      )}

      {/* Scrollable Paper Body */}
      <div className="ministry-paper-scroll" style={{ padding: '2.4rem 2.6rem' }}>
        {/* 1. PROTECTION MINISTRY */}
        {ministryId === 'protection' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.8rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(26rem, 1fr))', gap: '1.2rem' }}>
              <ToggleRow
                label={lang === 'ar' ? 'مانع السب والكلمات المسيئة' : 'Anti-Swear Filter'}
                desc={lang === 'ar' ? 'حذف فوري + مزامنة مع Discord AutoMod' : 'Deletes offensive words + Discord AutoMod sync'}
                checked={settings.modules.antiswear}
                onChange={(v) => updateModules({ antiswear: v })}
              />
              <ToggleRow
                label={lang === 'ar' ? 'منع الانقلاب والريد (Anti-Raid)' : 'Anti-Raid Lockdown'}
                desc={lang === 'ar' ? 'رصد دخول الحسابات المفاجئ وإيقاف التخريب' : 'Detects sudden join bursts automatically'}
                checked={settings.modules.antiraid}
                onChange={(v) => updateModules({ antiraid: v })}
              />
              <ToggleRow
                label={lang === 'ar' ? 'المشرف الذكي ومنع الروابط' : 'Smart Auto-Mod & Anti-Link'}
                desc={lang === 'ar' ? 'منع روابط الدعوة الخارجية والسبام المتكرر' : 'Blocks external invite links & flood spam'}
                checked={settings.modules.automod}
                onChange={(v) => updateModules({ automod: v })}
              />
              <ToggleRow
                label={lang === 'ar' ? 'مزامنة مباشرة مع Discord AutoMod' : 'Sync Native Discord AutoMod'}
                desc={lang === 'ar' ? 'ينشئ قاعدة AutoMod رسمية داخل سيرفرك تلقائياً' : 'Writes native AutoMod rule to your Discord server'}
                checked={settings.protection.syncDiscordAutoMod}
                onChange={(v) =>
                  onChangeSettings({
                    ...settings,
                    protection: { ...settings.protection, syncDiscordAutoMod: v },
                  })
                }
              />
            </div>

            {/* Custom Banned Words */}
            <div style={{ border: '1px solid rgba(10,10,13,0.18)', padding: '1.8rem' }}>
              <div style={{ fontSize: '1.5rem', fontWeight: 600, marginBottom: '0.8rem' }}>
                {lang === 'ar' ? 'قائمة الكلمات الممنوعة (تُطبق على السيرفر)' : 'Banned Words List (Synced to Server)'}
              </div>
              <div style={{ display: 'flex', gap: '0.8rem', marginBottom: '1.2rem' }}>
                <input
                  type="text"
                  value={newWord}
                  onChange={(e) => setNewWord(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addBannedWord();
                    }
                  }}
                  placeholder={lang === 'ar' ? 'أضف كلمة ممنوعة...' : 'Add banned keyword...'}
                  style={{
                    flex: 1,
                    height: '4rem',
                    padding: '0 1.2rem',
                    border: '1px solid #0A0A0D',
                    fontSize: '1.35rem',
                    fontFamily: 'inherit',
                  }}
                />
                <button
                  type="button"
                  onClick={addBannedWord}
                  style={{
                    height: '4rem',
                    padding: '0 1.6rem',
                    backgroundColor: '#0A0A0D',
                    color: '#FFFFFF',
                    border: 'none',
                    fontSize: '1.3rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                  }}
                >
                  {lang === 'ar' ? 'إضافة +' : 'Add +'}
                </button>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.7rem' }}>
                {settings.protection.bannedWords.map((word) => (
                  <span
                    key={word}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.6rem',
                      padding: '0.45rem 1rem',
                      border: '1px solid #0A0A0D',
                      backgroundColor: '#FAFAFB',
                      fontSize: '1.25rem',
                    }}
                  >
                    <span>{word}</span>
                    <button
                      type="button"
                      onClick={() => removeBannedWord(word)}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        cursor: 'pointer',
                        fontWeight: 700,
                        color: '#0A0A0D',
                      }}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* Numeric Protection Thresholds */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(22rem, 1fr))', gap: '1.2rem' }}>
              <label style={{ border: '1px solid rgba(10,10,13,0.18)', padding: '1.4rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                <span style={{ fontSize: '1.3rem', fontWeight: 600 }}>
                  {lang === 'ar' ? 'حد رسائل السبام (خلال 4 ثوانٍ)' : 'Spam Threshold (msgs / 4s)'}
                </span>
                <input
                  type="number"
                  min={2}
                  max={20}
                  value={settings.protection.antiSpamLimit}
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      protection: { ...settings.protection, antiSpamLimit: Number(e.target.value) || 5 },
                    })
                  }
                  style={{ height: '3.8rem', padding: '0 1rem', border: '1px solid #0A0A0D', fontSize: '1.4rem' }}
                />
              </label>

              <label style={{ border: '1px solid rgba(10,10,13,0.18)', padding: '1.4rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                <span style={{ fontSize: '1.3rem', fontWeight: 600 }}>
                  {lang === 'ar' ? 'حساسية منع الانقلاب (أعضاء / 10 ثوانٍ)' : 'Anti-Raid Join Spike (joins / 10s)'}
                </span>
                <input
                  type="number"
                  min={3}
                  max={30}
                  value={settings.protection.raidJoinThreshold}
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      protection: { ...settings.protection, raidJoinThreshold: Number(e.target.value) || 6 },
                    })
                  }
                  style={{ height: '3.8rem', padding: '0 1rem', border: '1px solid #0A0A0D', fontSize: '1.4rem' }}
                />
              </label>
            </div>

            {/* Live Discord Channel Slowmode Action */}
            <div style={{ border: '1px solid #0A0A0D', padding: '1.8rem', backgroundColor: '#FAFAFB' }}>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.6rem' }}>
                {lang === 'ar' ? 'تعديل Slowmode لقناة حقيقية في السيرفر الآن' : 'Live Channel Slowmode Action'}
              </div>
              {channels.length > 0 ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center' }}>
                  <select
                    value={effectiveSlowmodeChannel}
                    onChange={(e) => setSlowmodeCh(e.target.value)}
                    style={{ height: '4rem', padding: '0 1rem', border: '1px solid #0A0A0D', fontSize: '1.3rem', backgroundColor: '#FFFFFF' }}
                  >
                    {channels.map((c) => (
                      <option key={c.id} value={c.id}>
                        #{c.name} ({c.slowmode}s)
                      </option>
                    ))}
                  </select>
                  <select
                    value={slowmodeVal}
                    onChange={(e) => setSlowmodeVal(Number(e.target.value))}
                    style={{ height: '4rem', padding: '0 1rem', border: '1px solid #0A0A0D', fontSize: '1.3rem', backgroundColor: '#FFFFFF' }}
                  >
                    <option value={0}>{lang === 'ar' ? 'بدون تباطؤ (0 ث)' : 'Off (0s)'}</option>
                    <option value={5}>5s</option>
                    <option value={15}>15s</option>
                    <option value={30}>30s</option>
                    <option value={60}>60s</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => effectiveSlowmodeChannel && onApplySlowmode(effectiveSlowmodeChannel, slowmodeVal)}
                    style={{
                      height: '4rem',
                      padding: '0 1.6rem',
                      backgroundColor: '#0A0A0D',
                      color: '#FFFFFF',
                      border: 'none',
                      fontSize: '1.3rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                    }}
                  >
                    {lang === 'ar' ? 'تنفيذ في Discord الآن' : 'Apply in Discord'}
                  </button>
                </div>
              ) : (
                <div style={{ fontSize: '1.25rem', color: '#52525B' }}>
                  {lang === 'ar'
                    ? 'أضف البوت إلى هذا السيرفر لتظهر قنواته الحقيقية وتعديلها مباشرة.'
                    : 'Invite Valk Bot to this server to load and control real Discord channels.'}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 2. ENTERTAINMENT, UNO & STICKER MECHANICS MINISTRY */}
        {ministryId === 'entertainment' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.8rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(24rem, 1fr))', gap: '1.2rem' }}>
              <ToggleRow
                label={lang === 'ar' ? 'تفعيل الألعاب وتحديات (/quiz)' : 'Enable Mini-Games & /quiz'}
                checked={settings.modules.games}
                onChange={(v) => updateModules({ games: v })}
              />
              <ToggleRow
                label={lang === 'ar' ? 'لعبة أونو التفاعلية (/uno)' : 'Interactive UNO Card Game (/uno)'}
                checked={settings.entertainment.unoEnabled}
                onChange={(v) =>
                  onChangeSettings({
                    ...settings,
                    entertainment: { ...settings.entertainment, unoEnabled: v },
                  })
                }
              />
              <ToggleRow
                label={lang === 'ar' ? 'نظام النقاط والمستويات (/rank)' : 'XP & Levels System (/rank)'}
                checked={settings.modules.levels}
                onChange={(v) => updateModules({ levels: v })}
              />
            </div>

            {/* UNO Mechanics & Sticker / Image Asset Mapper */}
            <div style={{ border: '1px solid #0A0A0D', padding: '2rem', backgroundColor: '#FAFAFB', display: 'flex', flexDirection: 'column', gap: '1.4rem' }}>
              <div style={{ fontSize: '1.7rem', fontWeight: 700 }}>
                {lang === 'ar' ? 'ميكانكس لعبة أونو (UNO) ونقل الصور والملصقات لـ Discord' : 'UNO Game Mechanics & Card Sticker/Image Transfer'}
              </div>
              <p style={{ margin: 0, fontSize: '1.3rem', lineHeight: 1.6, color: '#3F3F46' }}>
                {lang === 'ar'
                  ? 'في ديسكورد يتم نقل صور أوراق أونو وملصقاتها عبر 3 طرق احترافية: (1) إيموجيات التطبيق الخاصة App Emojis تظهر داخل الأزرار والرسائل (مثل <:red5:id>)، (2) صور أوراق مدمجة بـ Canvas أو روابط CDN داخل Embed، (3) ملصقات السيرفر (Discord Stickers).'
                  : 'In Discord, UNO card images & stickers transfer via 3 pro methods: (1) Application Emojis inside buttons/embeds, (2) Canvas/CDN card images in Embeds, or (3) Discord Server Stickers.'}
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(20rem, 1fr))', gap: '1.2rem' }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <span style={{ fontSize: '1.22rem', fontWeight: 600 }}>
                    {lang === 'ar' ? 'طريقة عرض أوراق UNO في Discord' : 'UNO Card Asset Mode'}
                  </span>
                  <select
                    value={settings.entertainment.unoStickerPack}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        entertainment: {
                          ...settings.entertainment,
                          unoStickerPack: e.target.value as GuildDashboardSettings['entertainment']['unoStickerPack'],
                        },
                      })
                    }
                    style={{ height: '4rem', padding: '0 1rem', border: '1px solid #0A0A0D', fontSize: '1.3rem', backgroundColor: '#FFFFFF' }}
                  >
                    <option value="application-emojis">
                      {lang === 'ar' ? 'Application Emojis (داخل الأزرار والأوراق)' : 'Application Emojis (Buttons & Cards)'}
                    </option>
                    <option value="image-cards">
                      {lang === 'ar' ? 'Image Cards / Canvas URLs' : 'Image Cards / Canvas URLs'}
                    </option>
                    <option value="discord-stickers">
                      {lang === 'ar' ? 'ملصقات السيرفر (Discord Stickers)' : 'Discord Server Stickers'}
                    </option>
                  </select>
                </label>

                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <span style={{ fontSize: '1.22rem', fontWeight: 600 }}>
                    {lang === 'ar' ? 'عدد أوراق البداية لكل لاعب' : 'Starting Hand Size'}
                  </span>
                  <input
                    type="number"
                    min={3}
                    max={12}
                    value={settings.entertainment.unoStartingCards}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        entertainment: {
                          ...settings.entertainment,
                          unoStartingCards: Number(e.target.value) || 7,
                        },
                      })
                    }
                    style={{ height: '4rem', padding: '0 1rem', border: '1px solid #0A0A0D', fontSize: '1.35rem' }}
                  />
                </label>

                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <span style={{ fontSize: '1.22rem', fontWeight: 600 }}>
                    {lang === 'ar' ? 'قناة الألعاب الرسمية' : 'Official Game Channel'}
                  </span>
                  <select
                    value={effectiveGameChannel}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        entertainment: { ...settings.entertainment, gameChannelId: e.target.value },
                      })
                    }
                    style={{ height: '4rem', padding: '0 1rem', border: '1px solid #0A0A0D', fontSize: '1.3rem', backgroundColor: '#FFFFFF' }}
                  >
                    {channels.length === 0 ? (
                      <option value="">{lang === 'ar' ? 'كل القنوات' : 'Any Channel'}</option>
                    ) : (
                      channels.map((c) => (
                        <option key={c.id} value={c.id}>
                          #{c.name}
                        </option>
                      ))
                    )}
                  </select>
                </label>
              </div>

              {/* Card Emoji/Image/Sticker Inputs */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(18rem, 1fr))', gap: '1rem' }}>
                {(
                  [
                    ['redEmojiOrUrl', lang === 'ar' ? 'ورقة أحمر (إيموجي/رابط)' : 'Red Card Asset'],
                    ['blueEmojiOrUrl', lang === 'ar' ? 'ورقة أزرق (إيموجي/رابط)' : 'Blue Card Asset'],
                    ['greenEmojiOrUrl', lang === 'ar' ? 'ورقة أخضر (إيموجي/رابط)' : 'Green Card Asset'],
                    ['yellowEmojiOrUrl', lang === 'ar' ? 'ورقة أصفر (إيموجي/رابط)' : 'Yellow Card Asset'],
                    ['wildEmojiOrUrl', lang === 'ar' ? 'ورقة جوكر Wild' : 'Wild Card Asset'],
                  ] as const
                ).map(([field, label]) => (
                  <label key={field} style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                    <span style={{ fontSize: '1.18rem', fontWeight: 600 }}>{label}</span>
                    <input
                      type="text"
                      dir="ltr"
                      value={settings.entertainment.unoCustomAssets[field]}
                      onChange={(e) =>
                        onChangeSettings({
                          ...settings,
                          entertainment: {
                            ...settings.entertainment,
                            unoCustomAssets: {
                              ...settings.entertainment.unoCustomAssets,
                              [field]: e.target.value,
                            },
                          },
                        })
                      }
                      style={{ height: '3.6rem', padding: '0 0.9rem', border: '1px solid rgba(10,10,13,0.35)', fontSize: '1.25rem', backgroundColor: '#FFFFFF' }}
                    />
                  </label>
                ))}

                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  <span style={{ fontSize: '1.18rem', fontWeight: 600 }}>
                    {lang === 'ar' ? 'ملصق السيرفر لبطاقة +2 (Sticker ID)' : 'Server Sticker ID (+2)'}
                  </span>
                  {stickers.length > 0 ? (
                    <select
                      value={settings.entertainment.unoCustomAssets.drawTwoStickerId}
                      onChange={(e) =>
                        onChangeSettings({
                          ...settings,
                          entertainment: {
                            ...settings.entertainment,
                            unoCustomAssets: {
                              ...settings.entertainment.unoCustomAssets,
                              drawTwoStickerId: e.target.value,
                            },
                          },
                        })
                      }
                      style={{ height: '3.6rem', padding: '0 0.9rem', border: '1px solid rgba(10,10,13,0.35)', fontSize: '1.25rem', backgroundColor: '#FFFFFF' }}
                    >
                      <option value="">{lang === 'ar' ? 'بدون ملصق مخصص' : 'None'}</option>
                      {stickers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.id})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      dir="ltr"
                      placeholder="Sticker ID"
                      value={settings.entertainment.unoCustomAssets.drawTwoStickerId}
                      onChange={(e) =>
                        onChangeSettings({
                          ...settings,
                          entertainment: {
                            ...settings.entertainment,
                            unoCustomAssets: {
                              ...settings.entertainment.unoCustomAssets,
                              drawTwoStickerId: e.target.value,
                            },
                          },
                        })
                      }
                      style={{ height: '3.6rem', padding: '0 0.9rem', border: '1px solid rgba(10,10,13,0.35)', fontSize: '1.25rem', backgroundColor: '#FFFFFF' }}
                    />
                  )}
                </label>
              </div>

              {channels.length > 0 && effectiveGameChannel && (
                <button
                  type="button"
                  onClick={() => onSendEmbed(effectiveGameChannel, 'uno')}
                  style={{
                    alignSelf: 'flex-start',
                    height: '4rem',
                    padding: '0 1.8rem',
                    backgroundColor: '#0A0A0D',
                    color: '#FFFFFF',
                    border: 'none',
                    fontSize: '1.3rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                  }}
                >
                  {lang === 'ar' ? 'إرسال طاولة أونو تجريبية للقناة الآن ↗' : 'Post Test UNO Table to Channel ↗'}
                </button>
              )}
            </div>
          </div>
        )}

        {/* 3. WELCOME MINISTRY */}
        {ministryId === 'welcome' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.6rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(24rem, 1fr))', gap: '1.2rem' }}>
              <ToggleRow
                label={lang === 'ar' ? 'تفعيل الترحيب التلقائي' : 'Enable Auto-Welcome'}
                checked={settings.modules.welcome}
                onChange={(v) => updateModules({ welcome: v })}
              />
              <ToggleRow
                label={lang === 'ar' ? 'تصميم Embed أبيض وأسود أنيق' : 'Monochrome Embed Card'}
                checked={settings.welcome.useEmbed}
                onChange={(v) =>
                  onChangeSettings({
                    ...settings,
                    welcome: { ...settings.welcome, useEmbed: v },
                  })
                }
              />
              <ToggleRow
                label={lang === 'ar' ? 'رسالة خاصة بالخاص (DM)' : 'Direct Message Welcome'}
                checked={settings.welcome.dmWelcome}
                onChange={(v) =>
                  onChangeSettings({
                    ...settings,
                    welcome: { ...settings.welcome, dmWelcome: v },
                  })
                }
              />
            </div>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              <span style={{ fontSize: '1.35rem', fontWeight: 600 }}>
                {lang === 'ar' ? 'قناة الترحيب في السيرفر' : 'Welcome Channel'}
              </span>
              <select
                value={effectiveWelcomeChannel}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    welcome: { ...settings.welcome, channelId: e.target.value },
                  })
                }
                style={{ height: '4.2rem', padding: '0 1rem', border: '1px solid #0A0A0D', fontSize: '1.35rem', backgroundColor: '#FFFFFF' }}
              >
                {channels.length === 0 ? (
                  <option value="">{lang === 'ar' ? 'القناة الافتراضية للسيرفر' : 'System Channel'}</option>
                ) : (
                  channels.map((c) => (
                    <option key={c.id} value={c.id}>
                      #{c.name}
                    </option>
                  ))
                )}
              </select>
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              <span style={{ fontSize: '1.35rem', fontWeight: 600 }}>
                {lang === 'ar' ? 'قالب رسالة الترحيب (المتغيرات: {user} و {server} و {count})' : 'Welcome Template ({user}, {server}, {count})'}
              </span>
              <textarea
                rows={3}
                value={settings.welcome.messageTemplate}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    welcome: { ...settings.welcome, messageTemplate: e.target.value },
                  })
                }
                style={{
                  padding: '1rem 1.2rem',
                  border: '1px solid #0A0A0D',
                  fontSize: '1.35rem',
                  fontFamily: 'inherit',
                  resize: 'vertical',
                }}
              />
            </label>

            {channels.length > 0 && effectiveWelcomeChannel && (
              <button
                type="button"
                onClick={() => onSendEmbed(effectiveWelcomeChannel, 'welcome')}
                style={{
                  alignSelf: 'flex-start',
                  height: '4.2rem',
                  padding: '0 1.8rem',
                  backgroundColor: '#0A0A0D',
                  color: '#FFFFFF',
                  border: 'none',
                  fontSize: '1.32rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                {lang === 'ar' ? 'إرسال تجربة الترحيب إلى Discord الآن ↗' : 'Send Test Welcome to Discord ↗'}
              </button>
            )}
          </div>
        )}

        {/* 4. ROLES & ADMIN MINISTRY */}
        {ministryId === 'roles' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.6rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(24rem, 1fr))', gap: '1.2rem' }}>
              <ToggleRow
                label={lang === 'ar' ? 'الرتبة التلقائية عند دخول عضو' : 'Auto-Role on Member Join'}
                checked={settings.modules.autorole}
                onChange={(v) => updateModules({ autorole: v })}
              />
              <ToggleRow
                label={lang === 'ar' ? 'قصر التعديل على الأدمن والمالك فقط' : 'Restrict Dashboard to Admins'}
                checked={settings.roles.adminOnlyDashboard}
                onChange={(v) =>
                  onChangeSettings({
                    ...settings,
                    roles: { ...settings.roles, adminOnlyDashboard: v },
                  })
                }
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(24rem, 1fr))', gap: '1.2rem' }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                <span style={{ fontSize: '1.35rem', fontWeight: 600 }}>
                  {lang === 'ar' ? 'الرتبة التلقائية (Auto-Role)' : 'Auto-Assign Role'}
                </span>
                <select
                  value={settings.roles.autoRoleId}
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      roles: { ...settings.roles, autoRoleId: e.target.value },
                    })
                  }
                  style={{ height: '4.2rem', padding: '0 1rem', border: '1px solid #0A0A0D', fontSize: '1.35rem', backgroundColor: '#FFFFFF' }}
                >
                  <option value="">{lang === 'ar' ? 'بدون رتبة' : 'None'}</option>
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      @{r.name}
                    </option>
                  ))}
                </select>
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                <span style={{ fontSize: '1.35rem', fontWeight: 600 }}>
                  {lang === 'ar' ? 'رتبة الكتم / الحظر المؤقت' : 'Muted / Quarantine Role'}
                </span>
                <select
                  value={settings.roles.mutedRoleId}
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      roles: { ...settings.roles, mutedRoleId: e.target.value },
                    })
                  }
                  style={{ height: '4.2rem', padding: '0 1rem', border: '1px solid #0A0A0D', fontSize: '1.35rem', backgroundColor: '#FFFFFF' }}
                >
                  <option value="">{lang === 'ar' ? 'غير محدد' : 'Not set'}</option>
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      @{r.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {roles.length > 0 && (
              <div style={{ border: '1px solid rgba(10,10,13,0.16)', padding: '1.6rem' }}>
                <div style={{ fontSize: '1.35rem', fontWeight: 600, marginBottom: '0.9rem' }}>
                  {lang === 'ar' ? `رتب السيرفر الحقيقية (${roles.length}):` : `Live Server Roles (${roles.length}):`}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.7rem' }}>
                  {roles.slice(0, 18).map((r) => (
                    <span
                      key={r.id}
                      style={{
                        padding: '0.45rem 1rem',
                        border: '1px solid #0A0A0D',
                        fontSize: '1.2rem',
                        backgroundColor: '#FAFAFB',
                      }}
                    >
                      @{r.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 5. LOGS & TELEMETRY MINISTRY */}
        {ministryId === 'logs' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.6rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(22rem, 1fr))', gap: '1.2rem' }}>
              <ToggleRow
                label={lang === 'ar' ? 'تفعيل سجل الإدارة' : 'Enable Audit Logs'}
                checked={settings.modules.logs}
                onChange={(v) => updateModules({ logs: v })}
              />
              <ToggleRow
                label={lang === 'ar' ? 'تسجيل الرسائل المحذوفة' : 'Log Deleted Messages'}
                checked={settings.logs.logDeletedMessages}
                onChange={(v) =>
                  onChangeSettings({
                    ...settings,
                    logs: { ...settings.logs, logDeletedMessages: v },
                  })
                }
              />
              <ToggleRow
                label={lang === 'ar' ? 'تسجيل دخول وخروج الأعضاء' : 'Log Member Joins & Leaves'}
                checked={settings.logs.logMemberJoins}
                onChange={(v) =>
                  onChangeSettings({
                    ...settings,
                    logs: { ...settings.logs, logMemberJoins: v },
                  })
                }
              />
            </div>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              <span style={{ fontSize: '1.35rem', fontWeight: 600 }}>
                {lang === 'ar' ? 'قناة حفظ السجلات' : 'Audit Log Channel'}
              </span>
              <select
                value={settings.logs.logChannelId}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    logs: { ...settings.logs, logChannelId: e.target.value },
                  })
                }
                style={{ height: '4.2rem', padding: '0 1rem', border: '1px solid #0A0A0D', fontSize: '1.35rem', backgroundColor: '#FFFFFF' }}
              >
                <option value="">{lang === 'ar' ? 'اختر قناة السجلات' : 'Select log channel'}</option>
                {channels.map((c) => (
                  <option key={c.id} value={c.id}>
                    #{c.name}
                  </option>
                ))}
              </select>
            </label>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(15rem, 1fr))', gap: '1rem' }}>
              {[
                { labelAr: 'الأعضاء', labelEn: 'Members', val: details?.guildInfo.memberCount ?? '--' },
                { labelAr: 'المتصلون الآن', labelEn: 'Online', val: details?.guildInfo.onlineCount ?? '--' },
                { labelAr: 'القنوات النصية', labelEn: 'Text Channels', val: channels.length },
                { labelAr: 'الرتب', labelEn: 'Roles', val: roles.length },
                { labelAr: 'ملصقات السيرفر', labelEn: 'Stickers', val: stickers.length },
                { labelAr: 'قواعد AutoMod', labelEn: 'AutoMod Rules', val: details?.autoModRulesCount ?? 0 },
              ].map((stat) => (
                <div key={stat.labelEn} style={{ border: '1px solid #0A0A0D', padding: '1.3rem', backgroundColor: '#FAFAFB' }}>
                  <div style={{ fontSize: '1.15rem', color: '#52525B' }}>
                    {lang === 'ar' ? stat.labelAr : stat.labelEn}
                  </div>
                  <div style={{ fontSize: '2.2rem', fontWeight: 700, marginTop: '0.35rem', fontVariantNumeric: 'tabular-nums' }}>
                    {stat.val}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
