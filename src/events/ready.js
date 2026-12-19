const { startVoiceXp } = require('../utils/voiceXp');

module.exports = {
  name: 'ready',
  once: true,

  execute(client) {
    console.log(`✅ Logged in as ${client.user.tag}`);
    console.log(`📡 Serving ${client.guilds.cache.size} guild(s)`);

    client.user.setPresence({
      activities: [{ name: '/level — track your XP!', type: 0 }],
      status: 'online',
    });

    // Voice XP is decided every minute from who is in voice right now, so nothing needs
    // pre-populating after a restart.
    startVoiceXp(client);
  },
};
