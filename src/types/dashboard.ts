export type MinistryId = 'protection' | 'entertainment' | 'welcome' | 'roles' | 'logs';

export interface DiscordUserProfile {
  id: string;
  username: string;
  global_name: string | null;
  avatar: string | null;
}

export interface DiscordGuildInfo {
  id: string;
  name: string;
  icon: string | null;
  owner: boolean;
  permissions: string;
  roleLabel?: 'owner' | 'administrator' | 'manage_server' | 'member';
}

export interface BotStatusInfo {
  configured: boolean;
  verified: boolean;
  botUsername: string | null;
  botId: string | null;
  botAvatar: string | null;
  guildCount: number;
  botGuildIds: string[];
  /** مجموع أعضاء كل السيرفرات اللي فيها البوت (تقريبي من Discord) */
  totalMembers?: number | null;
}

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

export interface GuildChannelItem {
  id: string;
  name: string;
  slowmode: number;
}

export interface GuildRoleItem {
  id: string;
  name: string;
}

export interface GuildStickerItem {
  id: string;
  name: string;
}

export interface GuildDetailsResponse {
  botPresent: boolean;
  roleLabel: 'owner' | 'administrator' | 'manage_server' | 'member';
  guildInfo: {
    id: string;
    name: string;
    icon: string | null;
    memberCount: number | null;
    onlineCount: number | null;
    boostCount: number | null;
  };
  channels: GuildChannelItem[];
  roles: GuildRoleItem[];
  stickers: GuildStickerItem[];
  autoModRulesCount: number;
  settings: GuildDashboardSettings;
}
