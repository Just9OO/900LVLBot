const {
  SlashCommandBuilder, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, AttachmentBuilder,
  StringSelectMenuBuilder, StringSelectMenuOptionBuilder, ChannelSelectMenuBuilder, ChannelType,
} = require('discord.js');
const { getGuild, updateGuild, getAllLevelRoles } = require('../database/db');
const T = require('../utils/themes');
const { EPHEMERAL, canManage } = require('../utils/ui');
const { generateThemePreview } = require('../utils/cardRenderer');
const { createDefaultRoles } = require('../utils/roleManager');
const { checkHealth, summarize, inspectGuild } = require('../utils/health');

const row = (...c) => new ActionRowBuilder().addComponents(...c);
const tick = ok => (ok ? '✅' : '⬜');

/** The first-run wizard: three optional steps and a Finish button. Everything saves as you go. */
async function wizard(interaction, notice = null) {
  const guild = interaction.guild;
  const s = getGuild(guild.id);
  const t = T.resolveTheme(s);
  const roles = getAllLevelRoles(guild.id).filter(r => r.role_id && guild.roles.cache.has(r.role_id));
  const hasChannel = Boolean(s.levelup_channel && guild.channels.cache.has(s.levelup_channel));

  const embed = new EmbedBuilder().setColor(t.primary)
    .setAuthor({ name: `${guild.name} · Quick setup`, iconURL: guild.iconURL() ?? undefined })
    .setTitle('Get your level system running')
    .setDescription(
      'The bot already works with sensible defaults: members earn XP right now. These steps are optional and take seconds.\n\n' +
      `${tick(hasChannel)} **1. Level-up channel** — ${hasChannel ? `<#${s.levelup_channel}>` : 'announcements appear where people chat'}\n` +
      `${tick(true)} **2. Card theme** — ${t.emoji} ${t.name}\n` +
      `${tick(roles.length > 0)} **3. Reward roles** — ${roles.length ? `${roles.length} configured` : 'none yet'}`)
    .setImage('attachment://preview.png')
    .setFooter({ text: 'Changes save instantly · press Finish when you are done' });

  const chan = new ChannelSelectMenuBuilder().setCustomId('setup:channel').setPlaceholder('1 · Where should level-ups be announced?')
    .setChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement).setMinValues(1).setMaxValues(1);
  if (hasChannel) chan.setDefaultChannels(s.levelup_channel);

  const themes = T.listThemesFor(s).slice(0, 25);
  const theme = new StringSelectMenuBuilder().setCustomId('setup:theme').setPlaceholder('2 · Pick a card theme (preview updates)')
    .addOptions(themes.map(th => new StringSelectMenuOptionBuilder().setLabel(th.name).setValue(th.id).setEmoji(th.emoji).setDefault(th.id === t.id)));

  const buttons = row(
    new ButtonBuilder().setCustomId('setup:roles').setLabel(roles.length ? 'Add missing reward roles' : '3 · Create reward roles').setEmoji('🎭')
      .setStyle(roles.length ? ButtonStyle.Secondary : ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('setup:here').setLabel('Post where it happens').setEmoji('📍').setStyle(ButtonStyle.Secondary).setDisabled(!s.levelup_channel),
    new ButtonBuilder().setCustomId('setup:done').setLabel('Finish').setEmoji('🏁').setStyle(ButtonStyle.Success),
  );

  return {
    content: notice, embeds: [embed], components: [row(chan), row(theme), buttons], attachments: [],
    files: [new AttachmentBuilder(await generateThemePreview(t), { name: 'preview.png' })],
  };
}

async function finished(interaction) {
  const guild = interaction.guild;
  const s = getGuild(guild.id);
  const t = T.resolveTheme(s);
  const health = summarize(checkHealth(inspectGuild(guild, s, getAllLevelRoles(guild.id))));
  const embed = new EmbedBuilder().setColor(t.primary).setTitle('🏁 All set')
    .setDescription('Members are earning XP. Here is what they can do:')
    .addFields(
      { name: 'Members', value: '`/level` your card\n`/leaderboard` rankings\n`/rewards` roles to unlock\n`/theme` browse card styles' },
      { name: 'You', value: '`/config` every setting in one panel\n`/xp-boost` run a double-XP event\n`/setup` this wizard, any time' },
      { name: 'Health check', value: health },
    );
  return { content: null, embeds: [embed], components: [], attachments: [] };
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('setup')
    .setDescription('Quick setup: level-up channel, theme and reward roles (Manage Server)')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  async execute(interaction) {
    await interaction.deferReply({ flags: EPHEMERAL });
    await interaction.editReply(await wizard(interaction));
  },

  async component(interaction) {
    if (!canManage(interaction)) {
      return interaction.reply({ content: '🔒 You need the **Manage Server** permission to use this.', flags: EPHEMERAL });
    }
    const action = interaction.customId.split(':')[1];
    const guildId = interaction.guildId;
    await interaction.deferUpdate();
    let notice = null;

    if (action === 'done') return interaction.editReply(await finished(interaction));

    if (action === 'channel') {
      updateGuild(guildId, { levelup_channel: interaction.values[0] });
      notice = `📣 Level-ups will be posted in <#${interaction.values[0]}>.`;
    } else if (action === 'here') {
      updateGuild(guildId, { levelup_channel: null });
      notice = '📍 Level-ups will be posted where they happen.';
    } else if (action === 'theme') {
      const th = T.listThemesFor(getGuild(guildId)).find(x => x.id === interaction.values[0]);
      if (th) { updateGuild(guildId, { theme_id: th.id }); notice = `🎨 Theme: **${th.name}**.`; }
    } else if (action === 'roles') {
      const out = [];
      for (const type of ['text', 'voice']) out.push(await createDefaultRoles(interaction.guild, type));
      const made = out.reduce((n, r) => n + r.created.length + r.reused.length, 0);
      const failed = out.flatMap(r => r.failed);
      notice = failed.length
        ? `⚠️ Created ${made} role(s), but couldn't create: ${failed.join(', ')}. The bot needs **Manage Roles**.`
        : made ? `🎭 ${made} reward role(s) ready. Drag the bot's role above them in Server Settings → Roles.` : '🎭 All reward roles already exist.';
    }
    return interaction.editReply(await wizard(interaction, notice));
  },
};
