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
import * as Uno from './uno.mjs';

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

// ---------- UNO CARD GAME (المحرك بملف uno.mjs، والبطاقات من إيموجي ديسكورد) ----------
function unoFallbackIcons(settings) {
  const a = settings.entertainment.unoCustomAssets || {};
  const pick = (v, d) => (v && !String(v).startsWith('http') ? v : d);
  return {
    red: pick(a.redEmojiOrUrl, '🟥'),
    blue: pick(a.blueEmojiOrUrl, '🟦'),
    green: pick(a.greenEmojiOrUrl, '🟩'),
    yellow: pick(a.yellowEmojiOrUrl, '🟨'),
    wild: pick(a.wildEmojiOrUrl, '🃏'),
  };
}

function unoCard(card, settings) {
  return Uno.cardView(card, unoFallbackIcons(settings));
}

function buildUnoTableEmbed(match, settings) {
  const top = match.topCard;
  const view = unoCard(top, settings);
  const currentPlayerId = match.players[match.turnIdx];
  const playersLine = match.players
    .map((pid, idx) => `${idx === match.turnIdx ? '▶ ' : ''}<@${pid}> (${match.hands[pid]?.length || 0} أوراق)`)
    .join('\n');
  const colorLine = top.wildPlayed ? ` — اللون المختار: **${Uno.COLOR_AR[top.color]}**` : '';

  const embed = new EmbedBuilder()
    .setColor(0x0a0a0d)
    .setTitle('Valk UNO Arena — طاولة اللعب')
    .setDescription(
      `**الورقة الحالية:** ${view.text}${colorLine}\n**الاتجاه:** ${match.dir === 1 ? '↻' : '↺'}\n**الدور الآن على:** <@${currentPlayerId}>\n\n${playersLine}`
    );
  if (view.asset) embed.setThumbnail(view.asset.url);
  return embed;
}

function unoControlRow() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('uno_hand').setLabel('عرض أوراقي واللعب').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('uno_draw').setLabel('سحب ورقة').setStyle(ButtonStyle.Secondary)
  );
}

function unoCardButton(card, customId, settings, enabled) {
  const view = unoCard(card, settings);
  const btn = new ButtonBuilder()
    .setCustomId(customId)
    .setDisabled(!enabled)
    .setStyle(enabled ? ButtonStyle.Success : ButtonStyle.Secondary);
  if (view.asset) btn.setEmoji({ id: view.asset.id, name: view.asset.name, animated: view.asset.animated });
  else btn.setLabel(view.text.slice(0, 40));
  return btn;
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

  // بطاقات الأونو: من bot/uno-cards.json + إيموجي التطبيق المرفوعة على ديسكورد
  Uno.loadCardsFile();
  await Uno.discoverApplicationEmojis(client.rest, CLIENT_ID);
  const cov = Uno.reportCoverage();
  console.log(
    `✓ UNO cards recognized: ${cov.found}/${cov.total}` +
      (cov.missing.length ? ` — missing: ${cov.missing.join(', ')}` : '')
  );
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
        await interaction.reply({ content: 'لعبة أونو متوقفة من لوحة التحكم (قسم الترفيه).', ephemeral: true });
        return;
      }

      const match = Uno.createMatch(interaction.user.id);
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
    if (!interaction.customId.startsWith('uno_')) return;
    const match = unoMatches.get(interaction.channelId);
    if (!match) {
      await interaction.reply({ content: 'لا توجد طاولة أونو نشطة في هذه القناة — استخدم `/uno`.', ephemeral: true });
      return;
    }
    const uid = interaction.user.id;

    // يكمل لعب الورقة بعد نجاحها: رسالة للاعب + تحديث الطاولة بالقناة
    const finishPlay = async (card, res) => {
      const view = unoCard(card, settings);
      if (res.winner) {
        unoMatches.delete(interaction.channelId);
        await interaction.update({ content: `✓ لعبت ${view.text}`, components: [] });
        await interaction.channel?.send({ content: `🏆 فاز <@${uid}> في طاولة UNO!` }).catch(() => {});
        return;
      }
      await interaction.update({ content: `✓ لعبت ${view.text}`, components: [] });
      const notes = [];
      if (res.drew) notes.push(`📥 <@${res.drew.playerId}> سحب ${res.drew.count} أوراق وفقد دوره.`);
      if (res.note === 'skip') notes.push('⏭ تم تخطي اللاعب التالي.');
      if (res.note === 'reverse') notes.push('🔄 انعكس اتجاه اللعب.');
      const stickerId = settings.entertainment.unoCustomAssets?.drawTwoStickerId;
      if (card.val === '+2' && stickerId && interaction.channel) {
        await interaction.channel.send({ stickers: [stickerId] }).catch(() => {});
      }
      await interaction.channel
        ?.send({ content: notes.join('\n') || undefined, embeds: [buildUnoTableEmbed(match, settings)], components: [unoControlRow()] })
        .catch(() => {});
    };

    if (interaction.customId === 'uno_join') {
      if (match.started) {
        await interaction.reply({ content: 'اللعبة بدأت بالفعل!', ephemeral: true });
        return;
      }
      if (!match.players.includes(uid)) match.players.push(uid);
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
      if (uid !== match.hostId) {
        await interaction.reply({ content: 'فقط منشئ الطاولة يبدأ اللعبة.', ephemeral: true });
        return;
      }
      if (match.started) {
        await interaction.reply({ content: 'اللعبة بدأت بالفعل!', ephemeral: true });
        return;
      }
      if (match.players.length < 2) {
        await interaction.reply({ content: 'تحتاج لاعبين اثنين على الأقل — اضغط «انضمام للطاولة».', ephemeral: true });
        return;
      }
      Uno.startMatch(match, settings.entertainment.unoStartingCards || 7);
      await interaction.update({
        embeds: [buildUnoTableEmbed(match, settings)],
        components: [unoControlRow()],
      });
      return;
    }

    if (interaction.customId === 'uno_hand') {
      const hand = match.hands[uid];
      if (!hand) {
        await interaction.reply({ content: 'أنت لست مشاركاً في هذه الطاولة.', ephemeral: true });
        return;
      }
      const myTurn = match.players[match.turnIdx] === uid;
      const shown = hand.slice(0, 25); // حد ديسكورد: 5 صفوف × 5 أزرار
      const rows = [];
      for (let i = 0; i < shown.length; i += 5) {
        rows.push(
          new ActionRowBuilder().addComponents(
            shown
              .slice(i, i + 5)
              .map((c, j) => unoCardButton(c, `uno_play_${i + j}`, settings, myTurn && Uno.canPlayCard(c, match.topCard)))
          )
        );
      }
      const list = hand.map((c) => unoCard(c, settings).text).join(' ');
      await interaction.reply({
        content: `${myTurn ? '🟢 دورك!' : '⏳ ليس دورك'} أوراقك (${hand.length}): ${list}`.slice(0, 1900),
        components: rows,
        ephemeral: true,
      });
      return;
    }

    if (interaction.customId === 'uno_draw') {
      const res = Uno.drawForPlayer(match, uid);
      if (!res.ok) {
        await interaction.reply({ content: res.error, ephemeral: true });
        return;
      }
      await interaction.update({ embeds: [buildUnoTableEmbed(match, settings)] });
      return;
    }

    if (interaction.customId.startsWith('uno_play_')) {
      const idx = Number(interaction.customId.replace('uno_play_', ''));
      const card = match.hands[uid]?.[idx];
      const res = Uno.playCard(match, uid, idx);
      if (!res.ok) {
        await interaction.reply({ content: res.error, ephemeral: true });
        return;
      }
      if (res.needColor) {
        const colorRow = new ActionRowBuilder().addComponents(
          Uno.COLORS.map((color) =>
            new ButtonBuilder()
              .setCustomId(`uno_color_${idx}_${color}`)
              .setLabel(`${unoFallbackIcons(settings)[color]} ${Uno.COLOR_AR[color]}`)
              .setStyle(ButtonStyle.Secondary)
          )
        );
        await interaction.update({ content: 'اختر لون الورقة البرّية:', components: [colorRow] });
        return;
      }
      await finishPlay(card, res);
      return;
    }

    if (interaction.customId.startsWith('uno_color_')) {
      const [, , idxStr, color] = interaction.customId.split('_');
      const idx = Number(idxStr);
      const card = match.hands[uid]?.[idx];
      const res = Uno.playCard(match, uid, idx, color);
      if (!res.ok || res.needColor) {
        await interaction.update({ content: res.error || 'تعذّر لعب الورقة.', components: [] });
        return;
      }
      await finishPlay(card, res);
    }
  }
});

client.login(TOKEN);
