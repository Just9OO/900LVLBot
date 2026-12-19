'use strict';
/**
 * Message builders shared by several commands (leaderboard, rewards and the buttons on /level),
 * so every entry point looks and behaves the same.
 */
const {
  AttachmentBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
  StringSelectMenuBuilder, StringSelectMenuOptionBuilder,
} = require('discord.js');
const { getGuild, getLeaderboardPage, getPosition, getLevelRoles, getUser, PAGE_SIZE } = require('../database/db');
const { generateLeaderboardCard } = require('./cardRenderer');
const { resolveTheme } = require('./themes');
const { rewardsFor } = require('./rewards');
const { progressBar, fmt } = require('./ui');

const PERIOD_LABEL = { all: 'All time', week: 'This week', month: 'This month' };
const row = (...c) => new ActionRowBuilder().addComponents(...c);

// ─── Leaderboard ─────────────────────────────────────────────────────────────
// customIds (the last segment is always whoever opened the message):
//   leaderboard:go:<type>:<period>:<page>:<owner>   buttons
//   leaderboard:per:<type>:<page>:<owner>           period select (value = period)
//   leaderboard:me:<type>:<period>:<owner>          "Find me"

async function leaderboardPayload(interaction, { type = 'text', period = 'all', page = 0, ownerId }) {
  const guildId = interaction.guildId;
  const theme = resolveTheme(getGuild(guildId));
  type = type === 'voice' ? 'voice' : 'text';
  period = PERIOD_LABEL[period] ? period : 'all';
  const data = getLeaderboardPage(guildId, type, period, page);
  const go = (t, p, pg) => `leaderboard:go:${t}:${p}:${pg}:${ownerId}`;

  const period_select = new StringSelectMenuBuilder()
    .setCustomId(`leaderboard:per:${type}:${data.page}:${ownerId}`).setPlaceholder('Time range')
    .addOptions(Object.entries(PERIOD_LABEL).map(([id, label]) =>
      new StringSelectMenuOptionBuilder().setLabel(label).setValue(id).setDefault(id === period)
        .setDescription(id === 'all' ? 'Everything since the bot started counting' : `XP earned in the last ${id === 'week' ? 7 : 30} days`)));

  const buttons = row(
    new ButtonBuilder().setCustomId(go('text', period, 0)).setLabel('Text').setEmoji('💬')
      .setStyle(type === 'text' ? ButtonStyle.Primary : ButtonStyle.Secondary).setDisabled(type === 'text'),
    new ButtonBuilder().setCustomId(go('voice', period, 0)).setLabel('Voice').setEmoji('🎙️')
      .setStyle(type === 'voice' ? ButtonStyle.Primary : ButtonStyle.Secondary).setDisabled(type === 'voice'),
    new ButtonBuilder().setCustomId(go(type, period, data.page - 1)).setEmoji('◀️').setLabel('Prev')
      .setStyle(ButtonStyle.Secondary).setDisabled(data.page <= 0),
    new ButtonBuilder().setCustomId(go(type, period, data.page + 1)).setEmoji('▶️').setLabel('Next')
      .setStyle(ButtonStyle.Secondary).setDisabled(data.page >= data.pages - 1),
    new ButtonBuilder().setCustomId(`leaderboard:me:${type}:${period}:${ownerId}`).setEmoji('🎯').setLabel('Find me')
      .setStyle(ButtonStyle.Success),
  );
  const components = [row(period_select), buttons];

  if (data.total === 0) {
    return {
      content: null, files: [], attachments: [], components,
      embeds: [new EmbedBuilder().setColor(theme.primary).setTitle('Nothing here yet')
        .setDescription(period === 'all'
          ? 'No one has earned XP yet. Start chatting or hop into a voice channel!'
          : `No XP earned ${PERIOD_LABEL[period].toLowerCase()} yet. Try **All time**.`)],
    };
  }

  // One bulk request instead of ten serial member fetches.
  const members = new Map();
  try {
    for (const [id, m] of await interaction.guild.members.fetch({ user: data.entries.map(e => e.user_id) })) members.set(id, m);
  } catch { /* placeholder names are used */ }

  const entries = data.entries.map(e => {
    const m = members.get(e.user_id);
    return {
      ...e,
      [`${type}_xp`]: e.xp, [`${type}_level`]: e.level,
      tag: m?.displayName || `Former member ${e.user_id.slice(-4)}`,
      avatarUrl: m?.user.displayAvatarURL({ extension: 'png', size: 64 }),
    };
  });
  const buffer = await generateLeaderboardCard(entries, type, theme, {
    offset: data.page * PAGE_SIZE, periodLabel: period === 'all' ? '' : PERIOD_LABEL[period],
  });
  return {
    content: `**${type === 'voice' ? '🎙️ Voice' : '💬 Text'} leaderboard** · ${PERIOD_LABEL[period]} · page ${data.page + 1}/${data.pages} · ${fmt(data.total)} members`,
    embeds: [], components, attachments: [],
    files: [new AttachmentBuilder(buffer, { name: 'leaderboard.png' })],
  };
}

/** Page that holds a member, or 0 if they have no XP there. */
function pageOf(guildId, userId, type, period) {
  const pos = getPosition(guildId, userId, type, period);
  return pos ? Math.floor((pos - 1) / PAGE_SIZE) : 0;
}

// ─── Rewards ─────────────────────────────────────────────────────────────────
// customId: rewards:t:<type>:<targetUserId>

function rewardsPayload(interaction, targetUser, type = 'text') {
  const guild = interaction.guild;
  const guildId = guild.id;
  const settings = getGuild(guildId);
  const theme = resolveTheme(settings);
  type = type === 'voice' ? 'voice' : 'text';

  const u = getUser(guildId, targetUser.id);
  const level = type === 'voice' ? u.voice_level : u.text_level;
  const xp = type === 'voice' ? u.voice_xp : u.text_xp;
  const rows = getLevelRoles(guildId, type);
  const r = rewardsFor(rows, level, xp);

  const embed = new EmbedBuilder().setColor(theme.primary)
    .setAuthor({ name: `${targetUser.displayName || targetUser.username} · ${type === 'voice' ? 'Voice' : 'Text'} rewards`, iconURL: targetUser.displayAvatarURL({ size: 64 }) })
    .setFooter({ text: settings.stack_roles ? 'You keep every reward you earn' : 'You keep only your highest reward' });

  if (!r.items.length) {
    embed.setDescription('No rewards are set up for this yet.\n*Admins: run `/setup` to create them in one click.*');
  } else {
    const lines = r.items.map(i => {
      const exists = i.roleId && guild.roles.cache.has(i.roleId);
      const name = exists ? `<@&${i.roleId}>` : `**${i.name}**${i.missing || !exists ? ' ⚠️ *role missing*' : ''}`;
      return `${i.unlocked ? '✅' : '🔒'} Level **${i.level}** · ${name}`;
    });
    embed.setDescription(lines.join('\n'));
    embed.addFields(r.next
      ? { name: `Next: Level ${r.next.level}`, value: `${progressBar(r.fraction, 12)} **${Math.round(r.fraction * 100)}%**\n${fmt(r.xpLeft)} XP to go · you are level **${level}**` }
      : { name: 'All rewards unlocked', value: `🏆 Level **${level}** — nothing left to unlock.` });
  }

  const toggle = row(
    new ButtonBuilder().setCustomId(`rewards:t:text:${targetUser.id}`).setLabel('Text').setEmoji('💬')
      .setStyle(type === 'text' ? ButtonStyle.Primary : ButtonStyle.Secondary).setDisabled(type === 'text'),
    new ButtonBuilder().setCustomId(`rewards:t:voice:${targetUser.id}`).setLabel('Voice').setEmoji('🎙️')
      .setStyle(type === 'voice' ? ButtonStyle.Primary : ButtonStyle.Secondary).setDisabled(type === 'voice'),
  );
  return { embeds: [embed], components: [toggle], allowedMentions: { parse: [] } };
}

module.exports = { PERIOD_LABEL, leaderboardPayload, pageOf, rewardsPayload };
