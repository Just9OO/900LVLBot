'use strict';
/**
 * "Why aren't roles / announcements working?" — turns the server's state into a short list of
 * fixes. `checkHealth` is pure (plain objects in, list out); `inspectGuild` gathers the plain
 * objects from discord.js.
 */

/**
 * @param {object} i
 * @param {Array}  i.levelRoles     level_roles rows (all types)
 * @param {(id:string)=>({position:number, managed:boolean}|null)} i.roleInfo  Discord role lookup
 * @param {{manageRoles:boolean, topPosition:number}} i.bot
 * @param {object} i.settings       guild settings (levelup_mode, levelup_channel)
 * @param {null|{found:boolean, canSend:boolean, canAttach:boolean}} i.channel  null = no channel set
 * @returns {{severity:'problem'|'tip', text:string}[]}
 */
function checkHealth({ levelRoles, roleInfo, bot, settings, channel }) {
  const out = [];
  const label = r => `${r.type === 'voice' ? 'Voice' : 'Text'} L${r.level} ${r.role_name}`;

  if (!levelRoles.length) {
    out.push({ severity: 'tip', text: 'No reward roles yet. Open **/config → Rewards & Roles** and press **Create default roles**.' });
  } else {
    const gone = levelRoles.filter(r => !r.role_id || !roleInfo(r.role_id));
    const present = levelRoles.filter(r => r.role_id && roleInfo(r.role_id));
    if (gone.length) {
      out.push({ severity: 'problem', text: `${gone.length} reward role(s) no longer exist in Discord (${gone.slice(0, 3).map(label).join(', ')}${gone.length > 3 ? '…' : ''}). Press **Create default roles** or pick a new role in **/config → Rewards & Roles**.` });
    }
    if (!bot.manageRoles) {
      out.push({ severity: 'problem', text: 'The bot is missing the **Manage Roles** permission, so it cannot hand out reward roles.' });
    } else {
      const high = present.filter(r => roleInfo(r.role_id).position >= bot.topPosition);
      if (high.length) out.push({ severity: 'problem', text: `The bot's role must be **above** these reward roles: ${high.slice(0, 3).map(label).join(', ')}${high.length > 3 ? '…' : ''}. Drag the bot's role up in **Server Settings → Roles**.` });
    }
    const managed = present.filter(r => roleInfo(r.role_id).managed);
    if (managed.length) out.push({ severity: 'problem', text: `${managed.length} reward role(s) belong to an integration and cannot be assigned: ${managed.slice(0, 3).map(label).join(', ')}.` });
  }

  const mode = settings.levelup_mode || 'card';
  if (settings.levelup_channel && channel) {
    if (!channel.found) out.push({ severity: 'problem', text: 'The level-up channel was deleted. Pick a new one in **/config → Level-up Messages**.' });
    else if (mode !== 'off' && !channel.canSend) out.push({ severity: 'problem', text: 'The bot cannot send messages in the level-up channel.' });
    else if (mode === 'card' && !channel.canAttach) out.push({ severity: 'problem', text: 'The bot needs **Attach Files** in the level-up channel to post level-up cards.' });
  } else if (mode !== 'off') {
    out.push({ severity: 'tip', text: 'No level-up channel is set: text level-ups appear where members chat, and voice level-ups are sent by DM.' });
  }
  return out;
}

function summarize(items, max = 900) {
  if (!items.length) return 'Everything looks good.';
  let text = '';
  for (const i of items) {
    const line = `${i.severity === 'problem' ? 'Problem:' : 'Tip:'} ${i.text}\n`;
    if (text.length + line.length > max) { text += '…'; break; }
    text += line;
  }
  return text.trim();
}

function inspectGuild(guild, settings, levelRoles) {
  const { PermissionFlagsBits: P } = require('discord.js');
  const me = guild.members.me;
  let channel = null;
  if (settings.levelup_channel) {
    const ch = guild.channels.cache.get(settings.levelup_channel);
    const perms = ch && me ? ch.permissionsFor(me) : null;
    channel = {
      found: Boolean(ch),
      canSend: Boolean(perms?.has([P.ViewChannel, P.SendMessages])),
      canAttach: Boolean(perms?.has([P.AttachFiles])),
    };
  }
  return {
    levelRoles, settings, channel,
    roleInfo: id => { const r = guild.roles.cache.get(id); return r ? { position: r.position, managed: r.managed } : null; },
    bot: { manageRoles: Boolean(me?.permissions.has(P.ManageRoles)), topPosition: me?.roles.highest.position ?? 0 },
  };
}

module.exports = { checkHealth, summarize, inspectGuild };
