const {
  SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder,
  StringSelectMenuBuilder, StringSelectMenuOptionBuilder,
} = require('discord.js');
const { getGuild, getActiveBoost } = require('../database/db');
const { resolveTheme } = require('../utils/themes');
const { EPHEMERAL } = require('../utils/ui');

// One entry per help section. `admin: true` sections are only shown to admins.
const SECTIONS = [
  {
    id: 'member', emoji: '🌟', label: 'Everyday commands', description: 'Cards, rankings and rewards',
    commands: [
      ['/level [user]', 'Your level card. Buttons jump to the leaderboard and your rewards'],
      ['/leaderboard [type] [period]', 'Rankings: all time, this week or this month, with page buttons and **Find me**'],
      ['/rewards [user]', 'Roles you can unlock, what you have and how close the next one is'],
      ['/stats', 'Server-wide XP statistics and the last 7 days'],
      ['/theme', 'Browse every card theme with live previews'],
      ['/help', 'This menu'],
    ],
  },
  {
    id: 'config', emoji: '⚙️', label: 'Setup & settings', description: 'Everything is in two commands', admin: true,
    commands: [
      ['/setup', '**Start here.** A 30-second wizard: level-up channel, theme and reward roles'],
      ['/config', '**The control panel**: XP rates, rewards & roles, level-up messages, themes, filters, boosts and a health check'],
    ],
  },
  {
    id: 'admin', emoji: '🛡️', label: 'XP tools & events', description: 'Boosts and manual adjustments', admin: true,
    commands: [
      ['/xp-boost start <duration> [multiplier]', 'Start a server-wide boost (also available in /config → XP & Rates)'],
      ['/xp-boost stop · status', 'Cancel or check the active boost'],
      ['/set-xp <user> <type> <level>', 'Force-set a level (syncs roles)'],
      ['/reset-user <user> <type>', 'Wipe a member\'s XP (and roles they no longer qualify for)'],
    ],
  },
  { id: 'how', emoji: '💡', label: 'How XP works', description: 'Rates, cooldowns and the level curve', commands: [] },
];

const isAdmin = i => i.memberPermissions?.has(PermissionFlagsBits.Administrator) || i.memberPermissions?.has(PermissionFlagsBits.ManageGuild);
const visible = i => SECTIONS.filter(s => !s.admin || isAdmin(i));

function payload(interaction, sectionId) {
  const settings = getGuild(interaction.guildId);
  const theme = resolveTheme(settings);
  const sections = visible(interaction);
  const section = sections.find(s => s.id === sectionId) || sections[0];

  const embed = new EmbedBuilder().setColor(theme.primary)
    .setAuthor({ name: `${interaction.guild.name} · Help`, iconURL: interaction.guild.iconURL() ?? undefined })
    .setTitle(`${section.emoji} ${section.label}`)
    .setFooter({ text: 'Use the menu to switch sections' });

  if (section.id === 'how') {
    const boost = getActiveBoost(interaction.guildId);
    embed.setDescription(
      [
        `**Text XP** — ${settings.text_xp_min}–${settings.text_xp_max} XP per message, one reward every ${settings.text_cooldown}s`,
        `**Voice XP** — +${settings.voice_xp_rate} XP per minute while unmuted and undeafened${settings.voice_need_company ? ', with at least one other person in the channel' : ''}. The AFK channel earns nothing`,
        `**Multiplier** — ${settings.xp_multiplier}×${boost ? `  ·  ⚡ boost ${boost.multiplier}× ends <t:${Math.floor(boost.expires_at / 1000)}:R>` : ''}`,
        `**Roles** — ${settings.stack_roles ? 'you keep every role you earn' : 'only your highest role is kept'}`,
        '',
        'Levels follow an exponential curve, so each one takes a little more effort than the last.',
      ].join('\n'));
  } else {
    embed.setDescription(section.commands.map(([c, d]) => `**\`${c}\`**\n${d}`).join('\n\n'));
  }

  const select = new StringSelectMenuBuilder().setCustomId('help:section').setPlaceholder('Choose a section…')
    .addOptions(sections.map(s => new StringSelectMenuOptionBuilder()
      .setLabel(s.label).setValue(s.id).setDescription(s.description).setEmoji(s.emoji).setDefault(s.id === section.id)));

  return { embeds: [embed], components: [new ActionRowBuilder().addComponents(select)] };
}

module.exports = {
  data: new SlashCommandBuilder().setName('help').setDescription('Show what the bot can do'),

  async execute(interaction) {
    await interaction.reply({ ...payload(interaction, 'member'), flags: EPHEMERAL });
  },

  async component(interaction) {
    await interaction.update(payload(interaction, interaction.values[0]));
  },
};
