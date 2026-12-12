// Valk UNO — محرك اللعبة + سجل بطاقات ديسكورد.
// البطاقات تُعرَّف بمفتاح ثابت (key):  red_0 … red_9, red_skip, red_reverse, red_draw2  (وكذلك yellow/green/blue)
//                                       wild  ,  wild_draw4  ,  back (اختياري)
// وكل مفتاح يُربط بإيموجي التطبيق (Application Emoji) اللي رفعته على Discord.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const COLORS = ['red', 'yellow', 'green', 'blue'];
export const COLOR_AR = { red: 'أحمر', yellow: 'أصفر', green: 'أخضر', blue: 'أزرق' };
export const COLOR_FALLBACK_ICON = { red: '🟥', yellow: '🟨', green: '🟩', blue: '🟦', wild: '🃏' };

const VAL_TO_KEY = { Skip: 'skip', Reverse: 'reverse', '+2': 'draw2' };
const KEY_TO_VAL = { skip: 'Skip', reverse: 'Reverse', draw2: '+2' };

/** كل أنواع البطاقات الفريدة (54): 4 ألوان × 13 + wild + wild_draw4 */
export function allCardKeys() {
  const keys = [];
  for (const color of COLORS) {
    for (let n = 0; n <= 9; n++) keys.push(`${color}_${n}`);
    keys.push(`${color}_skip`, `${color}_reverse`, `${color}_draw2`);
  }
  keys.push('wild', 'wild_draw4');
  return keys;
}

/** الدك الرسمي الكامل: 108 ورقة */
export function buildDeck(rng = Math.random) {
  const deck = [];
  for (const color of COLORS) {
    deck.push({ color, val: '0' });
    const twice = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Skip', 'Reverse', '+2'];
    for (const val of twice) {
      deck.push({ color, val });
      deck.push({ color, val });
    }
  }
  for (let i = 0; i < 4; i++) {
    deck.push({ color: 'wild', val: 'Wild' });
    deck.push({ color: 'wild', val: '+4' });
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function cardKey(card) {
  if (card.color === 'wild' || card.wildPlayed) return card.val === '+4' ? 'wild_draw4' : 'wild';
  return `${card.color}_${VAL_TO_KEY[card.val] ?? card.val}`;
}

export function cardFromKey(key) {
  if (key === 'wild') return { color: 'wild', val: 'Wild' };
  if (key === 'wild_draw4') return { color: 'wild', val: '+4' };
  const [color, rest] = key.split('_');
  return { color, val: KEY_TO_VAL[rest] ?? rest };
}

export function canPlayCard(card, top) {
  if (card.color === 'wild') return true;
  return card.color === top.color || card.val === top.val;
}

/* ------------------------------------------------------------------ */
/*  تعرّف على أسماء الإيموجي بصيغ مختلفة (red_5, uno_red_5, r5, RedSkip …)  */
/* ------------------------------------------------------------------ */
const COLOR_WORDS = { red: 'red', r: 'red', blue: 'blue', b: 'blue', green: 'green', g: 'green', yellow: 'yellow', y: 'yellow' };
const VALUE_WORDS = {
  skip: 'skip', block: 'skip', stop: 'skip', ban: 'skip',
  reverse: 'reverse', rev: 'reverse', rotate: 'reverse',
  draw2: 'draw2', d2: 'draw2', plus2: 'draw2', p2: 'draw2', '+2': 'draw2', drawtwo: 'draw2', '2plus': 'draw2',
};

export function guessCardKey(rawName) {
  const name = String(rawName || '').toLowerCase();
  const compact = name.replace(/^uno[_\-\s]?/, '').replace(/[^a-z0-9+]/g, '');
  if (!compact) return null;
  if (/^(back|cardback|backcard|unoback|deck)$/.test(compact)) return 'back';
  // wild draw four
  if (/(wild.*(4|four)|(draw|plus|p|d)(4|four)|\+4|4plus)/.test(compact) && !/(red|blue|green|yellow)/.test(compact)) return 'wild_draw4';
  if (/^(wild|joker|colorchange|changecolor|colour|color|wildcolor)$/.test(compact)) return 'wild';

  const tokens = name.replace(/^uno[_\-\s]?/, '').split(/[^a-z0-9+]+/).filter(Boolean);
  let color = null;
  let value = null;
  for (const tk of tokens) {
    if (!color && COLOR_WORDS[tk] && tk.length > 1) color = COLOR_WORDS[tk];
    else if (value === null && /^\d$/.test(tk)) value = tk;
    else if (value === null && VALUE_WORDS[tk]) value = VALUE_WORDS[tk];
  }
  if (!color || value === null) {
    // صيغ ملصوقة: red5 / redskip / r5 / ryskip …
    const m = compact.match(/(red|blue|green|yellow)(\d|skip|reverse|rev|draw2|drawtwo|plus2|p2|d2|\+2|block)$/) ||
      compact.match(/^([rbgy])(\d|skip|reverse|rev|draw2|d2|p2|\+2)$/) ||
      compact.match(/^(\d|skip|reverse|rev|draw2|d2|p2|\+2)(red|blue|green|yellow)$/);
    if (m) {
      const a = m[1];
      const b = m[2];
      const isColor = (x) => COLOR_WORDS[x] !== undefined;
      const c = isColor(a) ? a : b;
      const v = isColor(a) ? b : a;
      color = COLOR_WORDS[c];
      value = /^\d$/.test(v) ? v : VALUE_WORDS[v];
    }
  }
  if (!color || value === null || value === undefined) return null;
  return `${color}_${value}`;
}

/* ------------------------------------------------------------------ */
/*  سجل البطاقات (من ملف JSON + اكتشاف تلقائي من إيموجي التطبيق)         */
/* ------------------------------------------------------------------ */
export const registry = new Map(); // key -> { id, name, animated, mention, url }

function entryFrom(value, keyHint) {
  if (value == null) return null;
  if (typeof value === 'string') {
    const m = value.match(/^<(a?):([A-Za-z0-9_]+):(\d{15,25})>$/);
    if (m) return { id: m[3], name: m[2], animated: m[1] === 'a' };
    if (/^\d{15,25}$/.test(value)) return { id: value, name: keyHint, animated: false };
    return null;
  }
  if (typeof value === 'object' && /^\d{15,25}$/.test(String(value.id))) {
    return { id: String(value.id), name: value.name || keyHint, animated: Boolean(value.animated) };
  }
  return null;
}

function register(key, e) {
  const ext = e.animated ? 'gif' : 'png';
  registry.set(key, {
    id: e.id,
    name: e.name || key,
    animated: e.animated,
    mention: `<${e.animated ? 'a' : ''}:${e.name || key}:${e.id}>`,
    url: `https://cdn.discordapp.com/emojis/${e.id}.${ext}?size=256`,
  });
}

export function loadCardsFile(file) {
  const target = file || path.join(path.dirname(fileURLToPath(import.meta.url)), 'uno-cards.json');
  if (!fs.existsSync(target)) return 0;
  let data;
  try {
    data = JSON.parse(fs.readFileSync(target, 'utf8'));
  } catch (err) {
    console.error('⚠ uno-cards.json غير صالح:', err.message);
    return 0;
  }
  let n = 0;
  for (const [rawKey, value] of Object.entries(data.cards ?? data)) {
    const key = allCardKeys().includes(rawKey) || rawKey === 'back' ? rawKey : guessCardKey(rawKey);
    const e = entryFrom(value, key);
    if (key && e) {
      register(key, e);
      n++;
    }
  }
  return n;
}

/** يجيب إيموجي التطبيق من ديسكورد ويطابق الأسماء تلقائياً */
export async function discoverApplicationEmojis(rest, clientId) {
  let n = 0;
  try {
    const res = await rest.get(`/applications/${clientId}/emojis`);
    const items = Array.isArray(res) ? res : res?.items ?? [];
    for (const it of items) {
      const key = guessCardKey(it.name);
      if (key && !registry.has(key)) {
        register(key, { id: String(it.id), name: it.name, animated: Boolean(it.animated) });
        n++;
      }
    }
  } catch (err) {
    console.error('⚠ تعذّر جلب إيموجي التطبيق:', err?.message || err);
  }
  return n;
}

export function reportCoverage() {
  const keys = allCardKeys();
  const missing = keys.filter((k) => !registry.has(k));
  return { total: keys.length, found: keys.length - missing.length, missing };
}

/** شكل البطاقة للعرض: إيموجي ديسكورد إذا موجود، وإلا بديل نصي */
export function cardView(card, icons = COLOR_FALLBACK_ICON) {
  const key = cardKey(card);
  const asset = registry.get(key) || null;
  const valueText = card.val === 'Wild' ? 'Wild' : card.val;
  const colorText = card.color === 'wild' && !card.wildPlayed ? '' : COLOR_AR[card.color] || '';
  const fallbackIcon = icons[card.color] || icons.wild || COLOR_FALLBACK_ICON.wild;
  const text = asset ? asset.mention : `${fallbackIcon} ${valueText}`;
  const plain = `${colorText ? colorText + ' ' : ''}${valueText}`.trim();
  return { key, asset, text, plain };
}

/* ------------------------------------------------------------------ */
/*  قواعد اللعب                                                         */
/* ------------------------------------------------------------------ */
function advance(match, steps = 1) {
  const n = match.players.length;
  match.turnIdx = (((match.turnIdx + match.dir * steps) % n) + n) % n;
}

export function drawCards(match, count, rng = Math.random) {
  const out = [];
  for (let i = 0; i < count; i++) {
    if (match.deck.length === 0) match.deck = buildDeck(rng);
    out.push(match.deck.pop());
  }
  return out;
}

export function createMatch(hostId) {
  return { hostId, started: false, players: [hostId], hands: {}, deck: buildDeck(), topCard: null, turnIdx: 0, dir: 1 };
}

export function startMatch(match, startCount = 7) {
  match.started = true;
  for (const pid of match.players) match.hands[pid] = drawCards(match, startCount);
  // أول ورقة لازم تكون رقم عادي
  let first = match.deck.findIndex((c) => c.color !== 'wild' && /^\d$/.test(c.val));
  if (first < 0) {
    match.deck = buildDeck();
    first = match.deck.findIndex((c) => c.color !== 'wild' && /^\d$/.test(c.val));
  }
  match.topCard = match.deck.splice(first, 1)[0];
  match.turnIdx = 0;
  match.dir = 1;
}

/**
 * ينفّذ لعب ورقة. للورقة البرّية لازم chosenColor.
 * يرجع: { ok, error?, needColor?, winner?, drew?: {playerId, count}, note? }
 */
export function playCard(match, playerId, handIdx, chosenColor) {
  if (match.players[match.turnIdx] !== playerId) return { ok: false, error: 'ليس دورك الآن!' };
  const hand = match.hands[playerId];
  const card = hand?.[handIdx];
  if (!card) return { ok: false, error: 'هذه الورقة غير موجودة بيدك.' };
  if (!canPlayCard(card, match.topCard)) return { ok: false, error: 'هذه الورقة لا تطابق الورقة الحالية.' };
  if (card.color === 'wild' && !COLORS.includes(chosenColor)) return { ok: true, needColor: true };

  hand.splice(handIdx, 1);
  match.topCard = card.color === 'wild' ? { color: chosenColor, val: card.val, wildPlayed: true } : card;
  if (hand.length === 0) return { ok: true, winner: playerId };

  const n = match.players.length;
  const result = { ok: true };
  if (card.val === 'Skip') {
    advance(match, 2);
    result.note = 'skip';
  } else if (card.val === 'Reverse') {
    if (n === 2) {
      advance(match, 2);
    } else {
      match.dir *= -1;
      advance(match, 1);
    }
    result.note = 'reverse';
  } else if (card.val === '+2' || card.val === '+4') {
    const count = card.val === '+2' ? 2 : 4;
    advance(match, 1);
    const victim = match.players[match.turnIdx];
    match.hands[victim].push(...drawCards(match, count));
    result.drew = { playerId: victim, count };
    advance(match, 1);
  } else {
    advance(match, 1);
  }
  return result;
}

export function drawForPlayer(match, playerId) {
  if (match.players[match.turnIdx] !== playerId) return { ok: false, error: 'ليس دورك الآن!' };
  match.hands[playerId].push(...drawCards(match, 1));
  advance(match, 1);
  return { ok: true };
}
