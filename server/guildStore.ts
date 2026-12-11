import fs from 'node:fs';
import path from 'node:path';

export interface GuildDashboardSettings {
  modules: {
    antiswear: boolean;
    antiraid: boolean;
    automod: boolean;
    games: boolean;
    levels: boolean;
    welcome: boolean;
    logs: boolean;
    autorole: boolean;
  };
  protection: {
    bannedWords: string[];
    antiLinkEnabled: boolean;
    antiSpamLimit: number;
    raidJoinThreshold: number;
    slowmodeSeconds: number;
    syncDiscordAutoMod: boolean;
  };
  entertainment: {
    gameChannelId: string;
    unoEnabled: boolean;
    unoStartingCards: number;
    unoTurnSeconds: number;
    unoStickerPack: 'application-emojis' | 'image-cards' | 'discord-stickers';
    unoCustomAssets: {
      redEmojiOrUrl: string;
      blueEmojiOrUrl: string;
      greenEmojiOrUrl: string;
      yellowEmojiOrUrl: string;
      wildEmojiOrUrl: string;
      drawTwoStickerId: string;
    };
    xpPerMessage: number;
  };
  welcome: {
    channelId: string;
    messageTemplate: string;
    useEmbed: boolean;
    dmWelcome: boolean;
  };
  roles: {
    autoRoleId: string;
    mutedRoleId: string;
    adminOnlyDashboard: boolean;
  };
  logs: {
    logChannelId: string;
    logDeletedMessages: boolean;
    logMemberJoins: boolean;
    logModActions: boolean;
  };
}

export function createDefaultSettings(): GuildDashboardSettings {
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

const DATA_DIR = path.resolve(process.cwd(), 'data');
const CONFIG_FILE = path.join(DATA_DIR, 'guild-configs.json');

const gStore = globalThis as typeof globalThis & {
  __valkPersistentConfigs?: Map<string, GuildDashboardSettings>;
  __valkConfigLoaded?: boolean;
};

const storeMap = (gStore.__valkPersistentConfigs ??= new Map<string, GuildDashboardSettings>());

function loadFromDiskOnce(): void {
  if (gStore.__valkConfigLoaded) return;
  gStore.__valkConfigLoaded = true;
  try {
    if (!fs.existsSync(CONFIG_FILE)) return;
    const raw = fs.readFileSync(CONFIG_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Record<string, Partial<GuildDashboardSettings>>;
    for (const [gid, val] of Object.entries(parsed)) {
      storeMap.set(gid, mergeSettings(val));
    }
  } catch {
    // Start fresh if JSON is absent or unreadable
  }
}

function saveToDisk(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const obj: Record<string, GuildDashboardSettings> = {};
    for (const [k, v] of storeMap.entries()) {
      obj[k] = v;
    }
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(obj, null, 2), { mode: 0o600 });
  } catch {
    // Ignore disk write errors in read-only environments
  }
}

export function mergeSettings(input: Partial<GuildDashboardSettings> | undefined): GuildDashboardSettings {
  const def = createDefaultSettings();
  if (!input || typeof input !== 'object') return def;

  const cleanStr = (v: unknown, fallback: string, maxLen = 400): string =>
    typeof v === 'string' ? v.slice(0, maxLen) : fallback;
  const cleanBool = (v: unknown, fallback: boolean): boolean =>
    typeof v === 'boolean' ? v : fallback;
  const cleanNum = (v: unknown, fallback: number, min: number, max: number): number =>
    typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;

  return {
    modules: {
      antiswear: cleanBool(input.modules?.antiswear, def.modules.antiswear),
      antiraid: cleanBool(input.modules?.antiraid, def.modules.antiraid),
      automod: cleanBool(input.modules?.automod, def.modules.automod),
      games: cleanBool(input.modules?.games, def.modules.games),
      levels: cleanBool(input.modules?.levels, def.modules.levels),
      welcome: cleanBool(input.modules?.welcome, def.modules.welcome),
      logs: cleanBool(input.modules?.logs, def.modules.logs),
      autorole: cleanBool(input.modules?.autorole, def.modules.autorole),
    },
    protection: {
      bannedWords: Array.isArray(input.protection?.bannedWords)
        ? input.protection.bannedWords
            .filter((w): w is string => typeof w === 'string' && w.trim().length > 0)
            .map((w) => w.trim().slice(0, 60))
            .slice(0, 60)
        : def.protection.bannedWords,
      antiLinkEnabled: cleanBool(input.protection?.antiLinkEnabled, def.protection.antiLinkEnabled),
      antiSpamLimit: cleanNum(input.protection?.antiSpamLimit, def.protection.antiSpamLimit, 2, 20),
      raidJoinThreshold: cleanNum(
        input.protection?.raidJoinThreshold,
        def.protection.raidJoinThreshold,
        3,
        30
      ),
      slowmodeSeconds: cleanNum(
        input.protection?.slowmodeSeconds,
        def.protection.slowmodeSeconds,
        0,
        21600
      ),
      syncDiscordAutoMod: cleanBool(
        input.protection?.syncDiscordAutoMod,
        def.protection.syncDiscordAutoMod
      ),
    },
    entertainment: {
      gameChannelId: cleanStr(input.entertainment?.gameChannelId, def.entertainment.gameChannelId, 32),
      unoEnabled: cleanBool(input.entertainment?.unoEnabled, def.entertainment.unoEnabled),
      unoStartingCards: cleanNum(
        input.entertainment?.unoStartingCards,
        def.entertainment.unoStartingCards,
        3,
        12
      ),
      unoTurnSeconds: cleanNum(
        input.entertainment?.unoTurnSeconds,
        def.entertainment.unoTurnSeconds,
        10,
        120
      ),
      unoStickerPack:
        input.entertainment?.unoStickerPack === 'image-cards' ||
        input.entertainment?.unoStickerPack === 'discord-stickers'
          ? input.entertainment.unoStickerPack
          : 'application-emojis',
      unoCustomAssets: {
        redEmojiOrUrl: cleanStr(
          input.entertainment?.unoCustomAssets?.redEmojiOrUrl,
          def.entertainment.unoCustomAssets.redEmojiOrUrl,
          250
        ),
        blueEmojiOrUrl: cleanStr(
          input.entertainment?.unoCustomAssets?.blueEmojiOrUrl,
          def.entertainment.unoCustomAssets.blueEmojiOrUrl,
          250
        ),
        greenEmojiOrUrl: cleanStr(
          input.entertainment?.unoCustomAssets?.greenEmojiOrUrl,
          def.entertainment.unoCustomAssets.greenEmojiOrUrl,
          250
        ),
        yellowEmojiOrUrl: cleanStr(
          input.entertainment?.unoCustomAssets?.yellowEmojiOrUrl,
          def.entertainment.unoCustomAssets.yellowEmojiOrUrl,
          250
        ),
        wildEmojiOrUrl: cleanStr(
          input.entertainment?.unoCustomAssets?.wildEmojiOrUrl,
          def.entertainment.unoCustomAssets.wildEmojiOrUrl,
          250
        ),
        drawTwoStickerId: cleanStr(
          input.entertainment?.unoCustomAssets?.drawTwoStickerId,
          def.entertainment.unoCustomAssets.drawTwoStickerId,
          40
        ),
      },
      xpPerMessage: cleanNum(input.entertainment?.xpPerMessage, def.entertainment.xpPerMessage, 1, 100),
    },
    welcome: {
      channelId: cleanStr(input.welcome?.channelId, def.welcome.channelId, 32),
      messageTemplate: cleanStr(input.welcome?.messageTemplate, def.welcome.messageTemplate, 400),
      useEmbed: cleanBool(input.welcome?.useEmbed, def.welcome.useEmbed),
      dmWelcome: cleanBool(input.welcome?.dmWelcome, def.welcome.dmWelcome),
    },
    roles: {
      autoRoleId: cleanStr(input.roles?.autoRoleId, def.roles.autoRoleId, 32),
      mutedRoleId: cleanStr(input.roles?.mutedRoleId, def.roles.mutedRoleId, 32),
      adminOnlyDashboard: cleanBool(input.roles?.adminOnlyDashboard, def.roles.adminOnlyDashboard),
    },
    logs: {
      logChannelId: cleanStr(input.logs?.logChannelId, def.logs.logChannelId, 32),
      logDeletedMessages: cleanBool(input.logs?.logDeletedMessages, def.logs.logDeletedMessages),
      logMemberJoins: cleanBool(input.logs?.logMemberJoins, def.logs.logMemberJoins),
      logModActions: cleanBool(input.logs?.logModActions, def.logs.logModActions),
    },
  };
}

export function getGuildSettings(guildId: string): GuildDashboardSettings {
  loadFromDiskOnce();
  return storeMap.get(guildId) ?? createDefaultSettings();
}

export function saveGuildSettings(
  guildId: string,
  partial: Partial<GuildDashboardSettings>
): GuildDashboardSettings {
  loadFromDiskOnce();
  const current = getGuildSettings(guildId);
  const merged = mergeSettings({
    modules: { ...current.modules, ...(partial.modules ?? {}) },
    protection: { ...current.protection, ...(partial.protection ?? {}) },
    entertainment: {
      ...current.entertainment,
      ...(partial.entertainment ?? {}),
      unoCustomAssets: {
        ...current.entertainment.unoCustomAssets,
        ...(partial.entertainment?.unoCustomAssets ?? {}),
      },
    },
    welcome: { ...current.welcome, ...(partial.welcome ?? {}) },
    roles: { ...current.roles, ...(partial.roles ?? {}) },
    logs: { ...current.logs, ...(partial.logs ?? {}) },
  });
  storeMap.set(guildId, merged);
  saveToDisk();
  return merged;
}
