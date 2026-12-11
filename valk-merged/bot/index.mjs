import 'dotenv/config';
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  Client,
  EmbedBuilder,
  GatewayIntentBits,
  PermissionFlagsBits,
  REST,
  Routes,
  SlashCommandBuilder,
} from 'discord.js';

const TOKEN = process.env.DISCORD_BOT_TOKEN?.trim();
const CLIENT_ID = process.env.DISCORD_CLIENT_ID?.trim();
const DASHBOARD_URL = process.env.VALK_DASHBOARD_URL?.replace(/\/+$/, '') || '';

if (!TOKEN || !CLIENT_ID) {
  console.error('❌ Missing DISCORD_BOT_TOKEN or DISCORD_CLIENT_ID in bot/.env');
  process.exit(1);
}

const localGuildSettings = new Map();
const xpMap = new Map();
const joinTimestamps = new Map();
const spamTracker = new Map();
const unoMatches = new Map(); // channelId -> match state

function createDefaultSettings() {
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

async function getGuildSettings(guildId) {
  const cached = localGuildSettings.get(guildId);
  if (cached && Date.now() - cached.fetchedAt < 10_000) {
    return cached.settings;
  }

  let settings = cached?.settings || createDefaultSettings();
  if (DASHBOARD_URL) {
    try {
      const resp = await fetch(`${DASHBOARD_URL}/api/bot/config/${encodeURIComponent(guildId)}`, {
        headers: { Authorization: `Bearer ${TOKEN}` },
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data?.settings) {
          settings = data.settings;
        }
      }
    } catch {
      // Keep cached settings if dashboard is temporarily unreachable
    }
  }

  localGuildSettings.set(guildId, { settings, fetchedAt: Date.now() });
  return settings;
}

async function sendAuditLog(guild, settings, title, description) {
  if (!settings.modules.logs || !settings.logs.logChannelId) return;
  const ch = guild.channels.cache.get(settings.logs.logChannelId);
  if (!ch || !ch.isTextBased()) return;
  const embed = new EmbedBuilder().setColor(0x0a0a0d).setTitle(title).setDescription(description).setTimestamp();
  await ch.send({ embeds: [embed] }).catch(() => {});
}

// ---------- UNO CARD GAME ENGINE ----------
const UNO_COLORS = ['red', 'blue', 'green', 'yellow'];
const UNO_VALUES = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '+2', 'Skip'];

function buildDeck() {
  const deck = [];
  for (const color of UNO_COLORS) {
    for (const val of UNO_VALUES) {
      deck.push({ color, val });
      deck.push({ color, val });
    }
  }
  for (let i = 0; i < 4; i++) {
    deck.push({ color: 'wild', val: 'Wild' });
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function getCardBadge(card, settings) {
  const a = settings.entertainment.unoCustomAssets;
  const iconMap = {
    red: a.redEmojiOrUrl || '🟥',
    blue: a.blueEmojiOrUrl || '🟦',
    green: a.greenEmojiOrUrl || '🟩',
    yellow: a.yellowEmojiOrUrl || '🟨',
    wild: a.wildEmojiOrUrl || '🃏',
  };
  const badge = iconMap[card.color] || '⬜';
  const label = badge.startsWith('http') ? `${card.color.toUpperCase()} ${card.val}` : `${badge} ${card.val}`;
  return { badge, label };
}

function canPlayCard(card, topCard) {
  return card.color === 'wild' || card.color === topCard.color || card.val === topCard.val;
}

function buildUnoTableEmbed(match, settings) {
  const top = match.topCard;
  const { label, badge } = getCardBadge(top, settings);
  const currentPlayerId = match.players[match.turnIdx];
  const playersLine = match.players
    .map((pid, idx) => `${idx === match.turnIdx ? '▶ ' : ''}<@${pid}> (${match.hands[pid]?.length || 0} أوراق)`)
    .join('\n');

  const embed = new EmbedBuilder()
    .setColor(0x0a0a0d)
    .setTitle('Valk UNO Arena — طاولة اللعب')
    .setDescription(
      `**الورقة الحالية:** ${label}\n**الدور الآن على:** <@${currentPlayerId}>\n\n${playersLine}`
    );

  if (badge.startsWith('http')) {
    embed.setThumbnail(badge);
  }
  return embed;
}

const TRIVIA_QUESTIONS = [
  { q: 'ما هو أكبر كوكب في المجموعة الشمسية؟', choices: ['المريخ', 'المشتري', 'زحل'] },
  { q: 'كم عدد ألوان قوس قزح؟', choices: ['5', '6', '7'] },
  { q: 'ما هي لغة برمجة الويب الأساسية في المتصفح؟', choices: ['JavaScript', 'C++', 'Swift'] },
];

const commands = [
  new SlashCommandBuilder()
    .setName('protect')
    .setDescription('تفعيل أو إيقاف وحدات حماية Valk في السيرفر')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption((opt) =>
      opt
        .setName('module')
        .setDescription('اختر الوحدة')
        .setRequired(true)
        .addChoices(
          { name: 'مانع السب (antiswear)', value: 'antiswear' },
          { name: 'منع الانقلاب (antiraid)', value: 'antiraid' },
          { name: 'المشرف الذكي (automod)', value: 'automod' },
          { name: 'الترحيب التلقائي (welcome)', value: 'welcome' },
          { name: 'المستويات (levels)', value: 'levels' },
          { name: 'الألعاب (games)', value: 'games' }
        )
    )
    .addBooleanOption((opt) =>
      opt.setName('enabled').setDescription('تفعيل أو إيقاف').setRequired(true)
    ),
  new SlashCommandBuilder().setName('uno').setDescription('بدء لعبة أونو التفاعلية بأزرار وملصقات Valk'),
  new SlashCommandBuilder().setName('rank').setDescription('عرض مستواك ونقاط التفاعل'),
  new SlashCommandBuilder().setName('quiz').setDescription('سؤال ترفيهي سريع من Valk'),
  new SlashCommandBuilder().setName('serverinfo').setDescription('إحصائيات السيرفر وحالة الحماية'),
].map((c) => c.toJSON());

async function registerSlashCommands() {
  const rest = new REST({ version: '10' }).setToken(TOKEN);
  await rest.put(Routes.applicationCommands(CLIENT_ID), { body: commands });
  console.log('✓ Valk Discord slash commands (/protect, /uno, /rank, /quiz, /serverinfo) registered.');
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
  ],
});

client.once('ready', async () => {
  console.log(`✓ Valk Bot online as ${client.user.tag} across ${client.guilds.cache.size} servers`);
  try {
    await registerSlashCommands();
  } catch (err) {
    console.error('Slash command registration failed:', err);
  }
});

client.on('guildMemberAdd', async (member) => {
  const guildId = member.guild.id;
  const settings = await getGuildSettings(guildId);

  // 1. Anti-Raid join burst detection
  if (settings.modules.antiraid) {
    const now = Date.now();
    const list = (joinTimestamps.get(guildId) || []).filter((ts) => now - ts < 10_000);
    list.push(now);
    joinTimestamps.set(guildId, list);

    if (list.length >= settings.protection.raidJoinThreshold && member.kickable) {
      await member.kick('Valk Anti-Raid: Suspicious join spike detected').catch(() => {});
      await sendAuditLog(member.guild, settings, '🛡️ Anti-Raid Triggered', `تم طرد <@${member.id}> بسبب اشتباه ريد.`);
      return;
    }
  }

  // 2. Auto-Role Assignment
  if (settings.modules.autorole && settings.roles.autoRoleId) {
    await member.roles.add(settings.roles.autoRoleId).catch(() => {});
  }

  // 3. Auto-Welcome Message
  if (settings.modules.welcome) {
    const targetCh =
      (settings.welcome.channelId && member.guild.channels.cache.get(settings.welcome.channelId)) ||
      member.guild.systemChannel;

    const text = settings.welcome.messageTemplate
      .replace('{user}', `<@${member.id}>`)
      .replace('{server}', member.guild.name)
      .replace('{count}', String(member.guild.memberCount));

    if (targetCh && targetCh.isTextBased()) {
      if (settings.welcome.useEmbed) {
        const embed = new EmbedBuilder()
          .setColor(0x0a0a0d)
          .setTitle(`Valk — ${member.guild.name}`)
          .setDescription(text)
          .setThumbnail(member.user.displayAvatarURL());
        await targetCh.send({ embeds: [embed] }).catch(() => {});
      } else {
        await targetCh.send({ content: text }).catch(() => {});
      }
    }

    if (settings.welcome.dmWelcome) {
      await member.send(`أهلاً بك في **${member.guild.name}**!`).catch(() => {});
    }
  }

  if (settings.logs.logMemberJoins) {
    await sendAuditLog(member.guild, settings, '👋 عضو جديد', `انضم <@${member.id}> إلى السيرفر.`);
  }
});

client.on('messageDelete', async (message) => {
  if (!message.guild || message.author?.bot) return;
  const settings = await getGuildSettings(message.guild.id);
  if (settings.logs.logDeletedMessages) {
    await sendAuditLog(
      message.guild,
      settings,
      '🗑️ رسالة محذوفة',
      `العضو: ${message.author ? `<@${message.author.id}>` : 'غير معروف'}\nالقناة: <#${message.channelId}>\nالمحتوى: ${message.content || '[مرفق]'}`
    );
  }
});

client.on('messageCreate', async (message) => {
  if (message.author.bot || !message.guild) return;

  const guildId = message.guild.id;
  const settings = await getGuildSettings(guildId);
  const contentLower = message.content.toLowerCase();

  // 1. Anti-Swear word filter (synced with Ministry of Protection)
  if (
    settings.modules.antiswear &&
    settings.protection.bannedWords.some((w) => w && contentLower.includes(w.toLowerCase()))
  ) {
    if (message.deletable) await message.delete().catch(() => {});
    const warn = await message.channel
      .send(`⚠️ <@${message.author.id}> يُرجى الالتزام بقوانين السيرفر ومنع الكلمات المسيئة.`)
      .catch(() => null);
    if (warn) setTimeout(() => warn.delete().catch(() => {}), 4500);
    if (settings.logs.logModActions) {
      await sendAuditLog(message.guild, settings, '🛡️ مانع السب', `تم حذف رسالة من <@${message.author.id}> في <#${message.channelId}>.`);
    }
    return;
  }

  // 2. Smart Auto-Mod (links + flood spam)
  if (settings.modules.automod) {
    const isAdmin = message.member?.permissions.has(PermissionFlagsBits.ManageMessages);
    if (
      !isAdmin &&
      settings.protection.antiLinkEnabled &&
      /(discord\.gg\/|discord\.com\/invite\/)/i.test(contentLower)
    ) {
      if (message.deletable) await message.delete().catch(() => {});
      const warn = await message.channel
        .send(`🛡️ <@${message.author.id}> يمنع نشر روابط الدعوة الخارجية.`)
        .catch(() => null);
      if (warn) setTimeout(() => warn.delete().catch(() => {}), 4500);
      return;
    }

    const key = `${guildId}:${message.author.id}`;
    const now = Date.now();
    const history = (spamTracker.get(key) || []).filter((ts) => now - ts < 4000);
    history.push(now);
    spamTracker.set(key, history);
    if (!isAdmin && history.length >= settings.protection.antiSpamLimit) {
      if (message.deletable) await message.delete().catch(() => {});
      return;
    }
  }

  // 3. XP & Levels tracking
  if (settings.modules.levels) {
    const key = `${guildId}:${message.author.id}`;
    const cur = xpMap.get(key) || { xp: 0, level: 1 };
    cur.xp += settings.entertainment.xpPerMessage || 10;
    if (cur.xp >= cur.level * 100) {
      cur.level += 1;
      await message.channel
        .send(`🎉 مبروك <@${message.author.id}>! ارتقيت إلى المستوى **${cur.level}** في Valk.`)
        .catch(() => {});
    }
    xpMap.set(key, cur);
  }
});

client.on('interactionCreate', async (interaction) => {
  if (!interaction.guild) return;
  const guildId = interaction.guild.id;
  const settings = await getGuildSettings(guildId);

  if (interaction.isChatInputCommand()) {
    if (interaction.commandName === 'protect') {
      const mod = interaction.options.getString('module', true);
      const enabled = interaction.options.getBoolean('enabled', true);
      settings.modules[mod] = enabled;
      localGuildSettings.set(guildId, { settings, fetchedAt: Date.now() });
      await interaction.reply({
        content: `✓ تم تحديث وحدة **${mod}** إلى: **${enabled ? 'مفعّلة' : 'متوقفة'}**`,
        ephemeral: true,
      });
      return;
    }

    if (interaction.commandName === 'rank') {
      const key = `${guildId}:${interaction.user.id}`;
      const cur = xpMap.get(key) || { xp: 0, level: 1 };
      await interaction.reply(`📊 مستواك الحالي: **${cur.level}** | نقاطك: **${cur.xp} XP**`);
      return;
    }

    if (interaction.commandName === 'quiz') {
      if (!settings.modules.games) {
        await interaction.reply({ content: 'الألعاب متوقفة حالياً من لوحة التحكم.', ephemeral: true });
        return;
      }
      const item = TRIVIA_QUESTIONS[Math.floor(Math.random() * TRIVIA_QUESTIONS.length)];
      await interaction.reply(`🎮 **تحدي Valk:**\n${item.q}\nالخيارات: \`${item.choices.join(' | ')}\``);
      return;
    }

    if (interaction.commandName === 'serverinfo') {
      const embed = new EmbedBuilder()
        .setColor(0x0a0a0d)
        .setTitle(`Valk Monitor — ${interaction.guild.name}`)
        .addFields(
          { name: 'الأعضاء', value: String(interaction.guild.memberCount), inline: true },
          { name: 'مانع السب', value: settings.modules.antiswear ? 'مفعّل ✓' : 'متوقف', inline: true },
          { name: 'منع الانقلاب', value: settings.modules.antiraid ? 'مفعّل ✓' : 'متوقف', inline: true },
          { name: 'لعبة UNO', value: settings.entertainment.unoEnabled ? 'مفعّلة ✓' : 'متوقفة', inline: true }
        );
      await interaction.reply({ embeds: [embed] });
      return;
    }

    if (interaction.commandName === 'uno') {
      if (!settings.modules.games || !settings.entertainment.unoEnabled) {
        await interaction.reply({ content: 'لعبة أونو متوقفة من لوحة تحكم وزارة الترفيه.', ephemeral: true });
        return;
      }

      const match = {
        hostId: interaction.user.id,
        started: false,
        players: [interaction.user.id],
        hands: {},
        deck: buildDeck(),
        topCard: null,
        turnIdx: 0,
      };
      unoMatches.set(interaction.channelId, match);

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('uno_join').setLabel('انضمام للطاولة').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('uno_start').setLabel('بدء اللعب').setStyle(ButtonStyle.Success)
      );

      await interaction.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0x0a0a0d)
            .setTitle('🃏 طاولة Valk UNO')
            .setDescription(`فتح <@${interaction.user.id}> طاولة UNO جديدة!\nاللاعبون: <@${interaction.user.id}>`),
        ],
        components: [row],
      });
      return;
    }
  }

  // Handle interactive UNO buttons
  if (interaction.isButton()) {
    const match = unoMatches.get(interaction.channelId);
    if (!match && interaction.customId.startsWith('uno_')) {
      await interaction.reply({ content: 'لا توجد طاولة أونو نشطة في هذه القناة — استخدم `/uno`.', ephemeral: true });
      return;
    }

    if (interaction.customId === 'uno_join') {
      if (match.started) {
        await interaction.reply({ content: 'اللعبة بدأت بالفعل!', ephemeral: true });
        return;
      }
      if (!match.players.includes(interaction.user.id)) {
        match.players.push(interaction.user.id);
      }
      await interaction.update({
        embeds: [
          new EmbedBuilder()
            .setColor(0x0a0a0d)
            .setTitle('🃏 طاولة Valk UNO')
            .setDescription(
              `اللاعبون الجاهزون (${match.players.length}):\n${match.players.map((p) => `• <@${p}>`).join('\n')}`
            ),
        ],
      });
      return;
    }

    if (interaction.customId === 'uno_start') {
      if (interaction.user.id !== match.hostId) {
        await interaction.reply({ content: 'فقط منشئ الطاولة يبدأ اللعبة.', ephemeral: true });
        return;
      }
      match.started = true;
      const startCount = settings.entertainment.unoStartingCards || 7;
      for (const pid of match.players) {
        match.hands[pid] = match.deck.splice(0, startCount);
      }
      match.topCard = match.deck.find((c) => c.color !== 'wild') || { color: 'red', val: '5' };

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('uno_hand').setLabel('عرض أوراقي واللعب').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('uno_draw').setLabel('سحب ورقة').setStyle(ButtonStyle.Secondary)
      );

      await interaction.update({
        embeds: [buildUnoTableEmbed(match, settings)],
        components: [row],
      });
      return;
    }

    if (interaction.customId === 'uno_hand') {
      const hand = match.hands[interaction.user.id];
      if (!hand) {
        await interaction.reply({ content: 'أنت لست مشاركاً في هذه الطاولة.', ephemeral: true });
        return;
      }
      const playable = hand.slice(0, 5);
      const row = new ActionRowBuilder().addComponents(
        playable.map((c, idx) => {
          const { label } = getCardBadge(c, settings);
          return new ButtonBuilder()
            .setCustomId(`uno_play_${idx}`)
            .setLabel(label.slice(0, 40))
            .setDisabled(match.players[match.turnIdx] !== interaction.user.id || !canPlayCard(c, match.topCard))
            .setStyle(canPlayCard(c, match.topCard) ? ButtonStyle.Success : ButtonStyle.Secondary);
        })
      );
      await interaction.reply({
        content: `أوراقك (${hand.length}): ${hand.map((c) => getCardBadge(c, settings).label).join(' | ')}`,
        components: row.components.length > 0 ? [row] : [],
        ephemeral: true,
      });
      return;
    }

    if (interaction.customId === 'uno_draw') {
      if (match.players[match.turnIdx] !== interaction.user.id) {
        await interaction.reply({ content: 'ليس دورك الآن!', ephemeral: true });
        return;
      }
      if (match.deck.length === 0) match.deck = buildDeck();
      const card = match.deck.pop();
      match.hands[interaction.user.id].push(card);
      match.turnIdx = (match.turnIdx + 1) % match.players.length;
      await interaction.update({ embeds: [buildUnoTableEmbed(match, settings)] });
      return;
    }

    if (interaction.customId.startsWith('uno_play_')) {
      if (match.players[match.turnIdx] !== interaction.user.id) {
        await interaction.reply({ content: 'ليس دورك الآن!', ephemeral: true });
        return;
      }
      const idx = Number(interaction.customId.replace('uno_play_', ''));
      const hand = match.hands[interaction.user.id];
      const chosen = hand?.[idx];
      if (!chosen || !canPlayCard(chosen, match.topCard)) {
        await interaction.reply({ content: 'هذه الورقة لا تطابق الورقة الحالية.', ephemeral: true });
        return;
      }

      hand.splice(idx, 1);
      match.topCard =
        chosen.color === 'wild'
          ? { color: UNO_COLORS[Math.floor(Math.random() * UNO_COLORS.length)], val: 'Wild' }
          : chosen;

      if (hand.length === 0) {
        unoMatches.delete(interaction.channelId);
        await interaction.reply({ content: `🏆 فاز <@${interaction.user.id}> في طاولة UNO!` });
        return;
      }

      if (chosen.val === '+2') {
        const nextIdx = (match.turnIdx + 1) % match.players.length;
        const victimId = match.players[nextIdx];
        if (match.deck.length < 2) match.deck = buildDeck();
        match.hands[victimId].push(...match.deck.splice(0, 2));
        if (settings.entertainment.unoCustomAssets.drawTwoStickerId && interaction.channel) {
          await interaction.channel
            .send({ stickers: [settings.entertainment.unoCustomAssets.drawTwoStickerId] })
            .catch(() => {});
        }
      }

      const step = chosen.val === 'Skip' ? 2 : 1;
      match.turnIdx = (match.turnIdx + step) % match.players.length;

      await interaction.reply({ content: `✓ لعبت ${getCardBadge(chosen, settings).label}`, ephemeral: true });
      if (interaction.channel) {
        await interaction.channel.send({ embeds: [buildUnoTableEmbed(match, settings)] }).catch(() => {});
      }
    }
  }
});

client.login(TOKEN);
