// يولّد src/content/siteContent.ts من محتوى موقع Valk القديم (زرزور) بعد تحويله لمصطلحات ديسكورد.
// الاستخدام: node tools/build_content.mjs مسار_موقع_زرزور
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

const SRC = process.argv[2] || '../valk_site_v2_28';
const rd = (p) => fs.readFileSync(path.join(SRC, p), 'utf8');

// ---- تحويل المصطلحات: زرزور → ديسكورد ----
export function dz(s) {
  if (typeof s !== 'string') return s;
  return s
    .replace(/(محكمة|إذاعة|متحف|رسالة من|اسم)\s+زرزور/g, '$1 Valk')
    .replace(/منصة\s+زرزور/g, 'ديسكورد')
    .replace(/(ب|ل|ك)زرزور/g, '$1ديسكورد')
    .replace(/زرزور/g, 'ديسكورد')
    .replace(/كروب/g, 'سيرفر')
    .replace(/(?<![\u0621-\u064A])(ال|ب|ل|و)?رومات(?![\u0621-\u064A])/g, '$1قنوات')
    .replace(/(?<![\u0621-\u064A])(ال|ب|ل|و)?روم(ها|ه|هم)?(?![\u0621-\u064A])/g, (_m, p, s) => (p || '') + 'قناة' + (s || ''));
}
const deep = (v) => Array.isArray(v) ? v.map(deep) : v && typeof v === 'object'
  ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x)])) : dz(v);

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(rd('js/data.js'), ctx);
vm.runInContext(rd('js/updates.js'), ctx);

// ميزات تشتغل فعلاً ببوت ديسكورد (bot/index.mjs) — الباقي "قريباً" حسب قاعدة الموقع: ok فقط لما تنبني
const LIVE_TITLES = new Set([
  'أونو', 'المستويات وبطاقات الرتبة', 'الحماية من الغارات', 'لوحة تحكم بالمتصفح',
  'سياسة الخصوصية وشروط الخدمة',
]);
const features = ctx.window.VALK_FEATURES
  .filter((f) => f.status !== 'soon' || true)
  .map((f) => ({ cat: dz(f.cat), title: dz(f.title), desc: dz(f.desc), status: LIVE_TITLES.has(f.title) ? 'ok' : 'soon' }));
const commands = ctx.window.VALK_COMMANDS.map((c) => ({ cat: dz(c.cat), cmd: dz(c.cmd), desc: dz(c.desc) }));
const updates = ctx.window.VALK_UPDATES; // سجل تاريخي — يبقى بنصه الأصلي

// ---- أنظمة الترفيه (fun.html) ----
const fun = rd('fun.html');
const m = fun.match(/var S=(\[[\s\S]*?\}\]),\s*box=/);
const systems = JSON.parse(m[1]).map((s) => ({ icon: s.e, name: dz(s.n), desc: dz(s.d), cmds: s.c.map(dz), safety: dz(s.s) }));
const funNotes = [...fun.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((x) => dz(x[1].replace(/<[^>]+>/g, '')));

// ---- الدعم والأسئلة الشائعة ----
const strip = (h) => dz(h.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').trim());
const sup = rd('support.html');
const steps = [...sup.match(/<ol class="steps"[\s\S]*?<\/ol>/)[0].matchAll(/<li>([\s\S]*?)<\/li>/g)].map((x) => strip(x[1]));
const faq = [...sup.matchAll(/<details><summary>([\s\S]*?)<\/summary><p>([\s\S]*?)<\/p><\/details>/g)].map((x) => ({ q: strip(x[1]), a: strip(x[2]) }));

// ---- الصفحات القانونية ----
function legal(file) {
  const h = rd(file);
  const date = (h.match(/آخر تحديث:\s*([\d-]+)/) || [])[1] || '';
  const body = h.slice(h.indexOf('<main'));
  const out = []; let cur = null;
  for (const t of body.matchAll(/<h2 style="font-size:22px[^>]*>([\s\S]*?)<\/h2>|<p style="line-height:1\.9">([\s\S]*?)<\/p>|<ul style="line-height:1\.9[^>]*>([\s\S]*?)<\/ul>/g)) {
    if (t[1] !== undefined) { cur = { h: strip(t[1]), p: [], ul: [] }; out.push(cur); }
    else if (cur && t[2] !== undefined) cur.p.push(strip(t[2]));
    else if (cur && t[3] !== undefined) cur.ul.push(...[...t[3].matchAll(/<li>([\s\S]*?)<\/li>/g)].map((x) => strip(x[1])));
  }
  const intro = (body.match(/<p style="line-height:1\.9">([\s\S]*?)<\/p>/) || [])[1];
  return { date, intro: strip(intro || ''), sections: out };
}
const terms = legal('terms.html');
const privacy = legal('privacy.html');

const ts = `// ملف مولَّد بـ tools/build_content.mjs من محتوى موقع Valk القديم — الأفضل تعدّل المصدر وتعيد التوليد
export interface Feature { cat: string; title: string; desc: string; status: 'ok' | 'soon'; }
export interface CatalogCommand { cat: string; cmd: string; desc: string; }
export interface UpdateEntry { version: string; date: string; title: string; items: string[]; }
export interface FunSystem { icon: string; name: string; desc: string; cmds: string[]; safety: string; }
export interface LegalSection { h: string; p: string[]; ul: string[]; }
export interface LegalDoc { date: string; intro: string; sections: LegalSection[]; }

export const FEATURES: Feature[] = ${JSON.stringify(features, null, 1)};
export const CATALOG_COMMANDS: CatalogCommand[] = ${JSON.stringify(commands, null, 1)};
export const UPDATES: UpdateEntry[] = ${JSON.stringify(updates, null, 1)};
export const FUN_SYSTEMS: FunSystem[] = ${JSON.stringify(systems, null, 1)};
export const FUN_NOTES: string[] = ${JSON.stringify(funNotes, null, 1)};
export const TERMS: LegalDoc = ${JSON.stringify(terms, null, 1)};
export const PRIVACY: LegalDoc = ${JSON.stringify(privacy, null, 1)};
`;
fs.writeFileSync('src/content/siteContent.ts', ts);
console.log({ features: features.length, ok: features.filter(f=>f.status==='ok').length, commands: commands.length, updates: updates.length, systems: systems.length, funNotes: funNotes.length, steps: steps.length, faq: faq.length, terms: terms.sections.length, privacy: privacy.sections.length });
