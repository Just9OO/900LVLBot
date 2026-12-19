const { PermissionFlagsBits: P, EmbedBuilder } = require('discord.js');
const { getGuild, updateGuild } = require('../database/db');

/** First message after the bot is invited: one instruction, `/setup`. */
module.exports = {
  name: 'guildCreate',
  async execute(guild) {
    const settings = getGuild(guild.id); // creates the row with defaults
    if (settings.welcomed) return;
    updateGuild(guild.id, { welcomed: 1 });

    const me = guild.members.me;
    const channel = [guild.systemChannel, ...guild.channels.cache.values()].find(c =>
      c && c.isTextBased?.() && !c.isThread?.() && c.permissionsFor?.(me)?.has([P.ViewChannel, P.SendMessages, P.EmbedLinks]));
    if (!channel) return;

    const embed = new EmbedBuilder().setColor('#5865F2').setTitle('👋 Thanks for adding me!')
      .setDescription('I give your members **levels, rank cards and reward roles** for chatting and spending time in voice.\n\n' +
        '**Admins: run `/setup`** — it takes about 30 seconds.\nEveryone else: try `/level`, `/leaderboard` and `/rewards`.');
    await channel.send({ embeds: [embed] }).catch(() => {});
  },
};
