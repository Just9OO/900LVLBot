'use strict';
/**
 * Voice XP: one tick a minute, decided from who is in voice RIGHT NOW (no join-time bookkeeping to
 * drift out of sync). Who earns:
 *   - humans, not muted or deafened
 *   - not in the AFK channel, not in an ignored channel, no "no-XP" role
 *   - when "needs company" is on (default), only with at least one other human in the channel
 */
const { getUser, saveUser, getGuild, levelFromXp, getActiveBoost, addDailyXp, db } = require('../database/db');
const { assignLevelRole } = require('./roleManager');
const { announceLevelUp } = require('./levelUp');

/**
 * @param {{userId:string, channelId:string|null, bot:boolean, silent:boolean, roleIds:string[]}[]} states
 * @returns {string[]} ids of members who earn XP this minute
 */
function eligibleVoiceUsers(states, { afkChannelId = null, ignored = new Set(), noXpRoles = new Set(), needCompany = true } = {}) {
  const humans = new Map();
  for (const s of states) if (s.channelId && !s.bot) humans.set(s.channelId, (humans.get(s.channelId) ?? 0) + 1);
  return states.filter(s =>
    s.channelId && !s.bot && !s.silent
    && s.channelId !== afkChannelId
    && !ignored.has(s.channelId)
    && !s.roleIds.some(r => noXpRoles.has(r))
    && (!needCompany || humans.get(s.channelId) >= 2)).map(s => s.userId);
}

/** Writes this minute's XP in one transaction. Returns the members who levelled up. */
function awardVoiceXp(guildId, userIds, settings) {
  if (!userIds.length) return [];
  const boost = getActiveBoost(guildId);
  const earned = Math.floor(settings.voice_xp_rate * (boost ? boost.multiplier : settings.xp_multiplier));
  const levelUps = [];
  db.transaction(() => {
    for (const userId of userIds) {
      const user = getUser(guildId, userId);
      const before = user.voice_level;
      user.voice_xp += earned;
      user.voice_level = levelFromXp(user.voice_xp);
      saveUser(user);
      addDailyXp(guildId, userId, 'voice', earned);
      if (user.voice_level > before) levelUps.push({ guildId, userId, userData: user, settings });
    }
  })();
  return levelUps;
}

function statesOf(guild) {
  const out = [];
  for (const vs of guild.voiceStates.cache.values()) {
    const member = vs.member ?? guild.members.cache.get(vs.id);
    out.push({
      userId: vs.id,
      channelId: vs.channelId,
      bot: Boolean(member?.user?.bot),
      silent: Boolean(vs.selfMute || vs.serverMute || vs.selfDeaf || vs.serverDeaf),
      roleIds: member ? [...member.roles.cache.keys()] : [],
    });
  }
  return out;
}

async function handleVoiceLevelUp({ guildId, userId, userData, settings }, client) {
  const guild = client.guilds.cache.get(guildId);
  const member = await guild?.members.fetch(userId).catch(() => null);
  if (!member) return;
  const roleAwarded = await assignLevelRole(guild, member, userData.voice_level, 'voice', !!settings.stack_roles);
  await announceLevelUp({ client, guild, user: member.user, member, type: 'voice', userData, settings, roleAwarded });
}

let timer = null;
function startVoiceXp(client) {
  if (timer) return;
  timer = setInterval(() => {
    for (const guild of client.guilds.cache.values()) {
      try {
        const settings = getGuild(guild.id);
        const ids = eligibleVoiceUsers(statesOf(guild), {
          afkChannelId: guild.afkChannelId, ignored: settings._ignoredChannels,
          noXpRoles: settings._noXpRoles, needCompany: Boolean(settings.voice_need_company),
        });
        for (const lu of awardVoiceXp(guild.id, ids, settings)) {
          handleVoiceLevelUp(lu, client).catch(err => console.error('[VoiceLevelUp] Error:', err));
        }
      } catch (err) {
        console.error('[VoiceXP] Error in guild', guild.id, err);
      }
    }
  }, 60_000);
  timer.unref?.();
}

module.exports = { eligibleVoiceUsers, awardVoiceXp, statesOf, startVoiceXp };
