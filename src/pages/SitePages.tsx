import React, { useEffect, useMemo, useState } from 'react';
import { getTimePeriod, Lang, SKY_THEMES } from '../i18n';
import {
  FEATURES,
  CATALOG_COMMANDS,
  UPDATES,
  FUN_SYSTEMS,
  FUN_NOTES,
  TERMS,
  PRIVACY,
  type Feature,
  type LegalDoc,
} from '../content/siteContent';

const VALK_LANG_KEY = 'valk_lang_v1';

export type PageId =
  | 'features'
  | 'commands'
  | 'fun'
  | 'servers'
  | 'updates'
  | 'support'
  | 'terms'
  | 'privacy';

export const PAGE_IDS: PageId[] = [
  'features',
  'commands',
  'fun',
  'servers',
  'updates',
  'support',
  'terms',
  'privacy',
];

export function parseRoute(hash: string): PageId | null {
  const m = hash.match(/^#\/([a-z]+)\/?$/);
  return m && (PAGE_IDS as string[]).includes(m[1]) ? (m[1] as PageId) : null;
}

const NAV_LABEL: Record<PageId, { ar: string; en: string }> = {
  features: { ar: 'المميزات', en: 'Features' },
  commands: { ar: 'الأوامر', en: 'Commands' },
  fun: { ar: 'أنظمة الترفيه', en: 'Fun systems' },
  servers: { ar: 'السيرفرات', en: 'Servers' },
  updates: { ar: 'التحديثات', en: 'Updates' },
  support: { ar: 'الدعم', en: 'Support' },
  terms: { ar: 'شروط الخدمة', en: 'Terms' },
  privacy: { ar: 'سياسة الخصوصية', en: 'Privacy' },
};

const HEAD: Record<PageId, { ar: [string, string]; en: [string, string] }> = {
  features: {
    ar: ['كل ما يقدّمه Valk', 'شغّال الآن وقادم قريباً — حالة كل ميزة حقيقية ولا نكتب «شغّال» إلا لما تنبني فعلاً.'],
    en: ['Everything Valk offers', 'Live now and coming soon — a feature is only marked live once it really works.'],
  },
  commands: {
    ar: ['أوامر Valk', 'أوامر السلاش الشغّالة بديسكورد، وكتالوج الأوامر المخطط نقلها.'],
    en: ['Valk commands', 'Slash commands live on Discord, plus the catalog planned for migration.'],
  },
  fun: {
    ar: ['أنظمة الترفيه', '15 نظام ترفيهي واجتماعي لخلّي سيرفرك أحلى مكان للدردشة — كلها اختيارية.'],
    en: ['Fun systems', '15 social and entertainment systems — all optional, enabled per server.'],
  },
  servers: {
    ar: ['السيرفرات اللي بيها Valk', 'كل ما يكبر السيرفر يكبر مكانه بالقائمة.'],
    en: ['Servers running Valk', 'The bigger the server, the higher it ranks.'],
  },
  updates: {
    ar: ['سجل التحديثات', 'الأحدث أولاً.'],
    en: ['Changelog', 'Newest first.'],
  },
  support: {
    ar: ['محتاج مساعدة؟', 'خطوات الإعداد السريع وأسئلة شائعة.'],
    en: ['Need help?', 'Quick setup steps and common questions.'],
  },
  terms: { ar: ['شروط الخدمة', ''], en: ['Terms of Service', ''] },
  privacy: { ar: ['سياسة الخصوصية', ''], en: ['Privacy Policy', ''] },
};

/* ---------- Discord-specific data (matches bot/index.mjs) ---------- */

const LIVE_COMMANDS: { cmd: string; args?: string; ar: string; en: string }[] = [
  { cmd: '/protect', args: 'module · enabled', ar: 'تفعيل أو إيقاف وحدات حماية Valk في السيرفر.', en: 'Enable or disable Valk protection modules in your server.' },
  { cmd: '/uno', ar: 'بدء لعبة أونو تفاعلية بأزرار وملصقات.', en: 'Start an interactive UNO game with buttons.' },
  { cmd: '/rank', ar: 'عرض مستواك ونقاط التفاعل.', en: 'Show your level and activity points.' },
  { cmd: '/quiz', ar: 'سؤال ترفيهي سريع.', en: 'A quick fun question.' },
  { cmd: '/serverinfo', ar: 'إحصائيات السيرفر وحالة الحماية.', en: 'Server stats and protection status.' },
];

const DISCORD_FEATURES: Feature[] = [
  { cat: 'الحماية', title: 'مانع السب والمشرف الذكي', desc: 'حذف فوري للكلمات المسيئة والروابط والسبام حسب إعداداتك.', status: 'ok' },
  { cat: 'الإدارة', title: 'ترحيب تلقائي', desc: 'رسالة ترحيب لكل عضو جديد (نص أو Embed، وبالخاص إذا فعّلته).', status: 'ok' },
  { cat: 'الإدارة', title: 'تزامن Discord AutoMod', desc: 'حفظ إعدادات اللوحة يحدّث حماية AutoMod بسيرفرك مباشرة.', status: 'ok' },
  { cat: 'الإدارة', title: 'كوكب مراقبة السيرفرات', desc: 'كوكب ثلاثي الأبعاد يعرض المحطات وحالة الاتصال.', status: 'ok' },
];

const SETUP_STEPS: { ar: string; en: string }[] = [
  { ar: 'اضغط «إضافة البوت» بالصفحة الرئيسية واختر سيرفرك، وخلّي رتبة Valk فوق رتب الإدارة.', en: 'Press “Add Valk Bot” on the home page, pick your server and keep Valk’s role above admin roles.' },
  { ar: 'أعطه الصلاحيات المطلوبة: إدارة القنوات، إدارة الرتب، حذف الرسائل، الطرد والحظر.', en: 'Grant the permissions it needs: Manage Channels, Manage Roles, Delete Messages, Kick and Ban.' },
  { ar: 'سجّل الدخول بحساب Discord من لوحة التحكم، اختر سيرفرك وفعّل الوحدات اللي تريدها واحفظ.', en: 'Sign in with Discord in the dashboard, pick your server, enable the modules you want and save.' },
  { ar: 'لو تشغّل البوت بنفسك: فعّل Server Members Intent و Message Content Intent من بوابة المطورين.', en: 'If you self-host the bot: enable Server Members Intent and Message Content Intent in the Developer Portal.' },
];

const FAQ: { q: string; a: string }[] = [
  { q: 'شلون أضيف البوت لسيرفري؟', a: 'اضغط «إضافة البوت» بالصفحة الرئيسية، اختر سيرفرك بديسكورد ووافق على الصلاحيات. لازم تكون مالك السيرفر أو عندك صلاحية «إدارة السيرفر».' },
  { q: 'شنو الفرق بين «شغّال» و«قريباً» بالمميزات؟', a: '«شغّال» موجود بالبوت فعلاً. «قريباً» مخطط وما انبنى بعد على نسخة ديسكورد، حتى لو كان موجود بنسخ ثانية من Valk.' },
  { q: 'تسجيل الدخول بديسكورد ما يشتغل', a: 'تأكد إن رابط الرجوع (Redirect URI) اللي بلوحة مطوري Discord مطابق لرابط موقعك + /auth/callback، وإن DISCORD_CLIENT_SECRET هو Client Secret وليس توكن البوت.' },
  { q: 'منع الانقلاب (Anti-Raid) ما اشتغل', a: 'تأكد إن الوحدة مفعّلة من /protect أو اللوحة، وإن رتبة البوت فوق الرتب اللي يتعامل وياها ومعه صلاحية الطرد.' },
  { q: 'البوت ما يحذف الرسائل المسيئة', a: 'يحتاج صلاحية «حذف الرسائل» وفعّل Message Content Intent لبوتك من بوابة المطورين.' },
  { q: 'كيف أتواصل مع المطوّر؟', a: 'من سيرفر الدعم، أو اقترح ميزة جديدة وراح نقرأها ونرتبها حسب الأولوية.' },
];

/* ---------- Shared chrome ---------- */

function useLang(): [Lang, (l: Lang) => void] {
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      return localStorage.getItem(VALK_LANG_KEY) === 'en' ? 'en' : 'ar';
    } catch {
      return 'ar';
    }
  });
  const setLang = (l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem(VALK_LANG_KEY, l);
    } catch {
      /* ignore */
    }
  };
  return [lang, setLang];
}

export const SiteFooter: React.FC<{ lang: Lang }> = ({ lang }) => (
  <footer style={{ background: '#0A0A0D', color: '#FFFFFF', padding: '4rem 0' }}>
    <div className="pg-wrap" style={{ display: 'flex', flexWrap: 'wrap', gap: '2rem', justifyContent: 'space-between', alignItems: 'center' }}>
      <span style={{ fontSize: '1.8rem', fontWeight: 600 }}>Valk</span>
      <nav style={{ display: 'flex', flexWrap: 'wrap', gap: '1.6rem' }}>
        {PAGE_IDS.map((id) => (
          <a key={id} href={`#/${id}`} style={{ color: 'rgba(255,255,255,0.8)', fontSize: '1.2rem', textDecoration: 'none' }}>
            {NAV_LABEL[id][lang]}
          </a>
        ))}
      </nav>
    </div>
  </footer>
);

const PageShell: React.FC<{ page: PageId; lang: Lang; setLang: (l: Lang) => void; children: React.ReactNode }> = ({
  page,
  lang,
  setLang,
  children,
}) => {
  const sky = SKY_THEMES[getTimePeriod(new Date().getHours())];
  const [title, sub] = HEAD[page][lang];
  return (
    <main dir={lang === 'ar' ? 'rtl' : 'ltr'} style={{ width: '100%', overflowX: 'hidden', minHeight: '100vh', background: '#FFFFFF' }}>
      <section style={{ background: sky.gradient, color: sky.textColor, paddingBottom: '7rem', position: 'relative' }}>
        <header style={{ height: '6.6rem', padding: '0 2rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1.2rem' }}>
          <a href="#/" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.9rem', textDecoration: 'none', color: '#FFFFFF' }}>
            <span style={{ width: '3.2rem', height: '3.2rem', borderRadius: '50%', background: '#FFFFFF', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M4.5 5.5L12 19.5L19.5 5.5H15.6L12 12.8L8.4 5.5H4.5Z" fill="#0A0A0D" />
              </svg>
            </span>
            <span style={{ fontSize: '1.95rem', fontWeight: 600, letterSpacing: '-0.02em' }}>Valk</span>
          </a>
          <div style={{ display: 'flex', gap: '0.8rem' }}>
            <a
              href="#/"
              style={{ height: '3.8rem', padding: '0 1.4rem', display: 'inline-flex', alignItems: 'center', border: `1px solid ${sky.outlineColor}`, background: '#0A0A0D', color: '#FFFFFF', fontSize: '1.18rem', fontWeight: 600, textDecoration: 'none' }}
            >
              {lang === 'ar' ? 'الرئيسية ولوحة التحكم' : 'Home & Dashboard'}
            </a>
            <button
              type="button"
              onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
              style={{ height: '3.8rem', padding: '0 1.2rem', border: `1px solid ${sky.outlineColor}`, background: 'rgba(10,10,13,0.28)', color: '#FFFFFF', fontSize: '1.15rem', fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}
            >
              {lang === 'ar' ? 'EN' : 'عربي'}
            </button>
          </div>
        </header>
        <div className="pg-wrap" style={{ paddingTop: '6rem' }}>
          <h1 style={{ fontSize: '6rem', lineHeight: 1.04 }}>{title}</h1>
          {sub && <p style={{ marginTop: '2rem', maxWidth: '70rem', fontSize: '2rem', lineHeight: 1.45, color: sky.mutedText }}>{sub}</p>}
        </div>
      </section>

      <div className="pg-wrap">
        <nav className="pg-tabs" aria-label="Pages">
          {PAGE_IDS.map((id) => (
            <a key={id} href={`#/${id}`} className={`pg-tab${id === page ? ' on' : ''}`}>
              {NAV_LABEL[id][lang]}
            </a>
          ))}
        </nav>
        <div style={{ padding: '2rem 0 8rem' }}>{children}</div>
      </div>
      <SiteFooter lang={lang} />
    </main>
  );
};

/* ---------- Pages ---------- */

const Badge: React.FC<{ status: 'ok' | 'soon'; lang: Lang }> = ({ status, lang }) => (
  <span className={`pg-badge ${status}`}>
    {status === 'ok' ? (lang === 'ar' ? 'شغّال' : 'LIVE') : lang === 'ar' ? 'قريباً' : 'SOON'}
  </span>
);

const Chips: React.FC<{ items: string[]; value: string; onChange: (v: string) => void; allLabel: string }> = ({ items, value, onChange, allLabel }) => (
  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.7rem', marginBottom: '2.4rem' }}>
    {['', ...items].map((c) => (
      <button key={c || 'all'} type="button" className={`pg-chip${value === c ? ' on' : ''}`} onClick={() => onChange(c)}>
        {c || allLabel}
      </button>
    ))}
  </div>
);

const norm = (s: string) =>
  s.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase();

const FeaturesPage: React.FC<{ lang: Lang }> = ({ lang }) => {
  const all = useMemo(() => [...DISCORD_FEATURES, ...FEATURES], []);
  const cats = useMemo(() => Array.from(new Set(all.map((f) => f.cat))), [all]);
  const [cat, setCat] = useState('');
  const [onlyLive, setOnlyLive] = useState(false);
  const list = all
    .filter((f) => (!cat || f.cat === cat) && (!onlyLive || f.status === 'ok'))
    .sort((a, b) => (a.status === b.status ? 0 : a.status === 'ok' ? -1 : 1));
  const liveCount = all.filter((f) => f.status === 'ok').length;
  return (
    <>
      <p style={{ fontSize: '1.4rem', color: '#52525B', margin: '0 0 2rem' }}>
        {lang === 'ar'
          ? `${liveCount} ميزة شغّالة من ${all.length}. الباقي مخطط نقله لنسخة ديسكورد.`
          : `${liveCount} of ${all.length} features are live. The rest are planned for the Discord version.`}
      </p>
      <Chips items={cats} value={cat} onChange={setCat} allLabel={lang === 'ar' ? 'الكل' : 'All'} />
      <label style={{ display: 'inline-flex', gap: '0.8rem', alignItems: 'center', fontSize: '1.3rem', marginBottom: '2.4rem' }}>
        <input type="checkbox" checked={onlyLive} onChange={(e) => setOnlyLive(e.target.checked)} />
        {lang === 'ar' ? 'الشغّال فقط' : 'Live only'}
      </label>
      <div className="pg-grid">
        {list.map((f) => (
          <article key={f.cat + f.title} className="pg-card" style={{ opacity: f.status === 'soon' ? 0.72 : 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'center' }}>
              <span style={{ fontSize: '1.15rem', color: '#52525B' }}>{f.cat}</span>
              <Badge status={f.status} lang={lang} />
            </div>
            <h3 style={{ margin: 0, fontSize: '1.9rem', fontWeight: 600 }}>{f.title}</h3>
            <p style={{ margin: 0, fontSize: '1.4rem', lineHeight: 1.65, color: '#27272A' }}>{f.desc}</p>
          </article>
        ))}
      </div>
    </>
  );
};

const CommandsPage: React.FC<{ lang: Lang }> = ({ lang }) => {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const cats = useMemo(() => Array.from(new Set(CATALOG_COMMANDS.map((c) => c.cat))), []);
  const list = CATALOG_COMMANDS.filter(
    (c) => (!cat || c.cat === cat) && (!q || norm(c.cmd + ' ' + c.desc).includes(norm(q)))
  );
  return (
    <>
      <h2 style={{ fontSize: '3.2rem', marginBottom: '1.6rem' }}>{lang === 'ar' ? 'أوامر السلاش الشغّالة' : 'Live slash commands'}</h2>
      <div style={{ marginBottom: '6rem' }}>
        {LIVE_COMMANDS.map((c) => (
          <div key={c.cmd} className="pg-row">
            <div>
              <span className="pg-code">{c.cmd}</span>
              {c.args && <div dir="ltr" style={{ fontSize: '1.15rem', color: '#52525B', marginTop: '0.6rem' }}>{c.args}</div>}
            </div>
            <p style={{ margin: 0, fontSize: '1.5rem', lineHeight: 1.6 }}>{lang === 'ar' ? c.ar : c.en}</p>
          </div>
        ))}
      </div>

      <h2 style={{ fontSize: '3.2rem', marginBottom: '1rem' }}>{lang === 'ar' ? 'كتالوج أوامر Valk (قيد النقل)' : 'Valk command catalog (being ported)'}</h2>
      <p style={{ fontSize: '1.4rem', color: '#52525B', margin: '0 0 2.4rem', maxWidth: '80rem', lineHeight: 1.6 }}>
        {lang === 'ar'
          ? 'هذي أوامر Valk الأصلية بصيغتها المكتوبة. ما تشتغل بعد بنسخة ديسكورد إلا اللي فوق، وبقية القائمة هي خارطة الطريق.'
          : 'The original Valk commands in their text form. Only the slash commands above run on Discord today; the rest is the roadmap.'}
      </p>
      <input className="pg-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={lang === 'ar' ? 'ابحث عن أمر…' : 'Search a command…'} style={{ marginBottom: '1.6rem' }} />
      <Chips items={cats} value={cat} onChange={setCat} allLabel={lang === 'ar' ? 'الكل' : 'All'} />
      <div>
        {list.map((c) => (
          <div key={c.cat + c.cmd} className="pg-row">
            <div>
              <span className="pg-code">{c.cmd}</span>
            </div>
            <p style={{ margin: 0, fontSize: '1.4rem', lineHeight: 1.6, color: '#27272A' }}>
              {c.desc} <Badge status="soon" lang={lang} />
            </p>
          </div>
        ))}
        {list.length === 0 && <p style={{ color: '#52525B' }}>{lang === 'ar' ? 'ما لقينا شي.' : 'Nothing found.'}</p>}
      </div>
    </>
  );
};

const FunPage: React.FC<{ lang: Lang }> = ({ lang }) => {
  const [q, setQ] = useState('');
  const list = FUN_SYSTEMS.filter((s) => !q || norm(s.name + ' ' + s.desc + ' ' + s.cmds.join(' ')).includes(norm(q)));
  return (
    <>
      <p style={{ fontSize: '1.4rem', color: '#52525B', margin: '0 0 2rem', maxWidth: '80rem', lineHeight: 1.6 }}>
        {lang === 'ar'
          ? 'هذي الأنظمة من كتالوج Valk الأصلي وكلها «قريباً» على نسخة ديسكورد. المشرف يفعّل اللي يناسب سيرفره عند توفرها.'
          : 'These systems come from the original Valk catalog and are all “soon” on Discord. Admins will enable what fits their server once available.'}
      </p>
      <input className="pg-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={lang === 'ar' ? 'ابحث عن نظام أو أمر…' : 'Search a system or command…'} style={{ marginBottom: '2.4rem' }} />
      <div className="pg-grid">
        {list.map((s, i) => (
          <article key={s.name} className="pg-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ width: '3.6rem', height: '3.6rem', borderRadius: '50%', background: '#0A0A0D', color: '#FFFFFF', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem', fontWeight: 600 }}>
                {String(FUN_SYSTEMS.indexOf(s) + 1 || i + 1).padStart(2, '0')}
              </span>
              <Badge status="soon" lang={lang} />
            </div>
            <h3 style={{ margin: 0, fontSize: '1.9rem', fontWeight: 600 }}>{s.name}</h3>
            <p style={{ margin: 0, fontSize: '1.4rem', lineHeight: 1.65, color: '#27272A' }}>{s.desc}</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              {s.cmds.map((c) => (
                <span key={c} className="pg-code" style={{ fontSize: '1.1rem' }}>{c}</span>
              ))}
            </div>
            <p style={{ margin: 0, fontSize: '1.25rem', lineHeight: 1.6, color: '#52525B', borderTop: '1px solid rgba(10,10,13,0.12)', paddingTop: '1rem' }}>{s.safety}</p>
          </article>
        ))}
      </div>
      <h2 style={{ fontSize: '3.2rem', margin: '6rem 0 1.6rem' }}>{lang === 'ar' ? 'شنو لازم تعرف' : 'Transparency'}</h2>
      <ul style={{ margin: 0, paddingInlineStart: '2.2rem', fontSize: '1.45rem', lineHeight: 1.8, color: '#27272A' }}>
        {FUN_NOTES.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </>
  );
};

interface ServerRow {
  name: string;
  members: number;
  icon?: string;
}

const ServersPage: React.FC<{ lang: Lang }> = ({ lang }) => {
  const [rows, setRows] = useState<ServerRow[]>([]);
  const [sample, setSample] = useState(false);
  const [guildCount, setGuildCount] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    (async () => {
      for (const [url, isSample] of [['/servers.json', false], ['/servers.example.json', true]] as const) {
        try {
          const r = await fetch(url);
          if (!r.ok) continue;
          const data = (await r.json()) as ServerRow[];
          if (!Array.isArray(data) || !live) continue;
          setRows([...data].sort((a, b) => b.members - a.members));
          setSample(isSample);
          break;
        } catch {
          /* try next */
        }
      }
      try {
        const r = await fetch('/api/bot/status');
        if (r.ok) {
          const d = (await r.json()) as { guildCount?: number };
          if (live && typeof d.guildCount === 'number') setGuildCount(d.guildCount);
        }
      } catch {
        /* ignore */
      }
    })();
    return () => {
      live = false;
    };
  }, []);
  const max = rows[0]?.members || 1;
  return (
    <>
      {guildCount !== null && (
        <p style={{ fontSize: '1.6rem', fontWeight: 600, margin: '0 0 1.6rem' }}>
          {lang === 'ar' ? `Valk موجود بـ ${guildCount} سيرفر ديسكورد` : `Valk is in ${guildCount} Discord servers`}
        </p>
      )}
      {sample && (
        <p style={{ fontSize: '1.3rem', color: '#52525B', margin: '0 0 2rem' }}>
          {lang === 'ar' ? 'بيانات تجريبية — ضع ملف public/servers.json ببياناتك الحقيقية.' : 'Sample data — put your real list in public/servers.json.'}
        </p>
      )}
      <div className="pg-grid">
        {rows.map((s, i) => (
          <article key={s.name + i} className="pg-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '1.2rem' }}>
              {s.icon ? (
                <img src={s.icon} alt="" width={44} height={44} style={{ borderRadius: '50%', objectFit: 'cover' }} />
              ) : (
                <span style={{ width: '4.4rem', height: '4.4rem', borderRadius: '50%', background: '#0A0A0D', color: '#FFFFFF', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600 }}>
                  {s.name.slice(0, 1)}
                </span>
              )}
              <div>
                <h3 style={{ margin: 0, fontSize: '1.7rem', fontWeight: 600 }}>{s.name}</h3>
                <span style={{ fontSize: '1.25rem', color: '#52525B' }}>
                  {s.members.toLocaleString(lang === 'ar' ? 'ar-IQ' : 'en-US')} {lang === 'ar' ? 'عضو' : 'members'}
                </span>
              </div>
            </div>
            <div style={{ height: '0.4rem', background: 'rgba(10,10,13,0.1)' }}>
              <div style={{ height: '100%', width: `${Math.max(4, (s.members / max) * 100)}%`, background: '#0A0A0D' }} />
            </div>
          </article>
        ))}
      </div>
    </>
  );
};

const UpdatesPage: React.FC<{ lang: Lang }> = ({ lang }) => {
  const list = [...UPDATES].reverse();
  return (
    <>
      <p style={{ fontSize: '1.35rem', color: '#52525B', margin: '0 0 3rem', maxWidth: '80rem', lineHeight: 1.6 }}>
        {lang === 'ar'
          ? 'السجل هذا هو تاريخ تطوير Valk كما كُتب أصلاً (بدأ على منصة زرزور) ويُحفظ بنصه الأصلي.'
          : 'This is Valk’s original development history, kept verbatim (it started on the Zrzur platform).'}
      </p>
      {list.map((u) => (
        <article key={u.version} style={{ display: 'grid', gridTemplateColumns: 'minmax(12rem, 18rem) 1fr', gap: '2.4rem', padding: '2.4rem 0', borderTop: '1px solid rgba(10,10,13,0.16)' }}>
          <div>
            <span className="pg-code">v{u.version}</span>
            <div style={{ fontSize: '1.2rem', color: '#52525B', marginTop: '0.8rem' }}>{u.date}</div>
          </div>
          <div>
            <h3 style={{ margin: '0 0 1rem', fontSize: '2rem', fontWeight: 600 }}>{u.title}</h3>
            <ul style={{ margin: 0, paddingInlineStart: '2rem', fontSize: '1.4rem', lineHeight: 1.75, color: '#27272A' }}>
              {u.items.map((it) => (
                <li key={it}>{it}</li>
              ))}
            </ul>
          </div>
        </article>
      ))}
    </>
  );
};

const SupportPage: React.FC<{ lang: Lang }> = ({ lang }) => (
  <>
    <h2 style={{ fontSize: '3.2rem', marginBottom: '2rem' }}>{lang === 'ar' ? 'الإعداد السريع' : 'Quick setup'}</h2>
    <ol style={{ margin: '0 0 6rem', paddingInlineStart: '2.4rem', fontSize: '1.55rem', lineHeight: 1.8, maxWidth: '90rem' }}>
      {SETUP_STEPS.map((s) => (
        <li key={s.ar} style={{ marginBottom: '0.8rem' }}>{s[lang]}</li>
      ))}
    </ol>
    <div className="pg-card" style={{ maxWidth: '90rem', marginBottom: '6rem' }}>
      <h3 style={{ margin: 0, fontSize: '2rem' }}>{lang === 'ar' ? 'اقترح ميزة' : 'Suggest a feature'}</h3>
      <p style={{ margin: 0, fontSize: '1.45rem', lineHeight: 1.7 }}>
        {lang === 'ar'
          ? 'عندك فكرة تطوّر البوت؟ ادخل سيرفر الدعم وشاركها. نقرأ كل اقتراح ونرتبه حسب الأولوية.'
          : 'Got an idea? Join the support server and share it. We read every suggestion and prioritize them.'}
      </p>
    </div>
    <h2 style={{ fontSize: '3.2rem', marginBottom: '1rem' }}>{lang === 'ar' ? 'أسئلة شائعة' : 'FAQ'}</h2>
    <div style={{ maxWidth: '90rem' }}>
      {FAQ.map((f) => (
        <details key={f.q} className="pg-details">
          <summary>{f.q}</summary>
          <p>{f.a}</p>
        </details>
      ))}
    </div>
  </>
);

const LegalPage: React.FC<{ doc: LegalDoc; lang: Lang }> = ({ doc, lang }) => (
  <div style={{ maxWidth: '90rem' }}>
    <p style={{ fontSize: '1.25rem', color: '#52525B', margin: '0 0 1.6rem' }}>
      {lang === 'ar' ? 'آخر تحديث' : 'Last updated'}: {doc.date}
    </p>
    <p style={{ fontSize: '1.55rem', lineHeight: 1.9 }}>{doc.intro}</p>
    {doc.sections.map((s) => (
      <section key={s.h} style={{ marginTop: '3.4rem' }}>
        <h2 style={{ fontSize: '2.4rem', marginBottom: '1.2rem' }}>{s.h}</h2>
        {s.p.map((p) => (
          <p key={p} style={{ fontSize: '1.5rem', lineHeight: 1.9, margin: '0 0 1rem' }}>{p}</p>
        ))}
        {s.ul.length > 0 && (
          <ul style={{ margin: 0, paddingInlineStart: '2.2rem', fontSize: '1.5rem', lineHeight: 1.9 }}>
            {s.ul.map((li) => (
              <li key={li}>{li}</li>
            ))}
          </ul>
        )}
      </section>
    ))}
  </div>
);

/* ---------- Entry ---------- */

export const SitePage: React.FC<{ page: PageId }> = ({ page }) => {
  const [lang, setLang] = useLang();
  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = `${NAV_LABEL[page][lang]} — Valk`;
  }, [page, lang]);
  return (
    <PageShell page={page} lang={lang} setLang={setLang}>
      {page === 'features' && <FeaturesPage lang={lang} />}
      {page === 'commands' && <CommandsPage lang={lang} />}
      {page === 'fun' && <FunPage lang={lang} />}
      {page === 'servers' && <ServersPage lang={lang} />}
      {page === 'updates' && <UpdatesPage lang={lang} />}
      {page === 'support' && <SupportPage lang={lang} />}
      {page === 'terms' && <LegalPage doc={TERMS} lang={lang} />}
      {page === 'privacy' && <LegalPage doc={PRIVACY} lang={lang} />}
    </PageShell>
  );
};
