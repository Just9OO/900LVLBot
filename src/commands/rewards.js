const { SlashCommandBuilder } = require('discord.js');
const { rewardsPayload } = require('../utils/views');
const { EPHEMERAL } = require('../utils/ui');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('rewards')
    .setDescription('See the roles you can unlock by levelling up')
    .addUserOption(o => o.setName('user').setDescription('Check someone else (defaults to you)')),

  async execute(interaction) {
    const target = interaction.options.getUser('user') || interaction.user;
    await interaction.reply({ ...rewardsPayload(interaction, target, 'text'), flags: EPHEMERAL });
  },

  // rewards:t:<type>:<userId>
  async component(interaction) {
    const [, , type, userId] = interaction.customId.split(':');
    const target = await interaction.client.users.fetch(userId).catch(() => interaction.user);
    await interaction.update(rewardsPayload(interaction, target, type));
  },
};
