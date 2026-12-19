const { EPHEMERAL } = require('../utils/ui');
const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const { db, getGuild, resetDailyXp, getUser } = require('../database/db');
const { syncMemberRoles } = require('../utils/roleManager');

// BUG FIX: was preparing these statements inside execute() on every command invocation.
// Prepared once at module load instead.
const stmtResetText  = db.prepare(`UPDATE users SET text_xp  = 0, text_level  = 0 WHERE guild_id = ? AND user_id = ?`);
const stmtResetVoice = db.prepare(`UPDATE users SET voice_xp = 0, voice_level = 0 WHERE guild_id = ? AND user_id = ?`);
const stmtResetAll   = db.prepare(`DELETE FROM users WHERE guild_id = ? AND user_id = ?`);

module.exports = {
  data: new SlashCommandBuilder()
    .setName('reset-user')
    .setDescription("Reset a user's XP (Admin only)")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addUserOption(opt =>
      opt.setName('user').setDescription('User to reset').setRequired(true)
    )
    .addStringOption(opt =>
      opt.setName('type')
        .setDescription('What to reset')
        .setRequired(true)
        .addChoices(
          { name: '💬 Text XP only',  value: 'text'  },
          { name: '🎙️ Voice XP only', value: 'voice' },
          { name: '💥 Everything',    value: 'all'   },
        )
    ),

  async execute(interaction) {
    const target   = interaction.options.getUser('user');
    const type     = interaction.options.getString('type');
    const guildId  = interaction.guildId;
    const settings = getGuild(guildId);

    if (type === 'text')       stmtResetText.run(guildId, target.id);
    else if (type === 'voice') stmtResetVoice.run(guildId, target.id);
    else                       stmtResetAll.run(guildId, target.id);

    resetDailyXp(guildId, target.id, type); // also clears their weekly/monthly totals

    // Take away reward roles they no longer qualify for.
    let rolesNote = '';
    const member = await interaction.guild.members.fetch(target.id).catch(() => null);
    if (member) {
      const u = getUser(guildId, target.id);
      await syncMemberRoles(interaction.guild, member, u.text_level, u.voice_level, !!settings.stack_roles).catch(() => { rolesNote = '\n⚠️ Could not update roles; check the bot\'s role position.'; });
    }

    await interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setColor('#ED4245')
          .setTitle('🔄 User Reset')
          .setDescription(`**${target.username}**'s ${type === 'all' ? 'all XP' : type + ' XP'} has been reset to 0. Roles updated.${rolesNote}`)
          .setTimestamp(),
      ],
      flags: EPHEMERAL,
    });
  },
};
