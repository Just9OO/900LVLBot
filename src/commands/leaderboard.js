const { SlashCommandBuilder } = require('discord.js');
const { leaderboardPayload, pageOf } = require('../utils/views');
const { EPHEMERAL } = require('../utils/ui');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('leaderboard')
    .setDescription('See who is on top: all time, this week or this month')
    .addStringOption(o => o.setName('type').setDescription('Text or Voice (default: Text)')
      .addChoices({ name: '💬 Text', value: 'text' }, { name: '🎙️ Voice', value: 'voice' }))
    .addStringOption(o => o.setName('period').setDescription('Time range (default: all time)')
      .addChoices({ name: 'All time', value: 'all' }, { name: 'This week', value: 'week' }, { name: 'This month', value: 'month' })),

  async execute(interaction) {
    await interaction.deferReply();
    await interaction.editReply(await leaderboardPayload(interaction, {
      type: interaction.options.getString('type') || 'text',
      period: interaction.options.getString('period') || 'all',
      page: 0, ownerId: interaction.user.id,
    }));
  },

  async component(interaction) {
    const p = interaction.customId.split(':');
    const kind = p[1];
    const owner = p[p.length - 1];
    let state;
    if (kind === 'go')       state = { type: p[2], period: p[3], page: Number(p[4]) || 0 };
    else if (kind === 'per') state = { type: p[2], period: interaction.values[0], page: 0 };
    else if (kind === 'me')  state = { type: p[2], period: p[3], page: pageOf(interaction.guildId, interaction.user.id, p[2], p[3]) };
    else return;

    // Anyone can click. The owner flips the shared message; everyone else gets their own private copy.
    if (interaction.user.id === owner) {
      await interaction.deferUpdate();
      return interaction.editReply(await leaderboardPayload(interaction, { ...state, ownerId: owner }));
    }
    await interaction.deferReply({ flags: EPHEMERAL });
    return interaction.editReply(await leaderboardPayload(interaction, { ...state, ownerId: interaction.user.id }));
  },
};
