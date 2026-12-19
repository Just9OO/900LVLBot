const { getRolesForLevel, getAllLevelRoles, setLevelRole, db } = require('../database/db');

// Default level role thresholds and names the bot creates automatically
const DEFAULT_TEXT_ROLES = [
  { level: 5,  name: '📝 Newcomer'   },
  { level: 10, name: '💬 Chatter'    },
  { level: 20, name: '🗣️ Regular'   },
  { level: 35, name: '⭐ Veteran'    },
  { level: 50, name: '🔥 Elite'      },
  { level: 75, name: '💎 Legend'     },
];

const DEFAULT_VOICE_ROLES = [
  { level: 5,  name: '🎧 Listener'   },
  { level: 10, name: '🎙️ Talker'    },
  { level: 20, name: '📻 Regular'    },
  { level: 35, name: '🔊 Veteran'    },
  { level: 50, name: '🎵 Elite'      },
  { level: 75, name: '👑 Voice King' },
];

const roleExists = (guild, id) => Boolean(id && guild.roles.cache.has(id));

/**
 * Creates the default reward roles that are missing. Safe to run repeatedly:
 *  - a milestone whose Discord role still exists is left alone
 *  - a role with the same name is reused instead of duplicated (e.g. after a database reset)
 * @returns {{created:object[], reused:object[], kept:number, failed:string[]}}
 */
async function createDefaultRoles(guild, type = 'text') {
  const defaults = type === 'voice' ? DEFAULT_VOICE_ROLES : DEFAULT_TEXT_ROLES;
  const result = { created: [], reused: [], kept: 0, failed: [] };

  for (const def of defaults) {
    const existing = getAllLevelRoles(guild.id).find(r => r.level === def.level && r.type === type);
    if (existing && roleExists(guild, existing.role_id)) { result.kept++; continue; }

    const sameName = guild.roles.cache.find(r => r.name === def.name && !r.managed && r.id !== guild.id);
    if (sameName) {
      setLevelRole(guild.id, def.level, sameName.id, sameName.name, type);
      result.reused.push({ level: def.level, role: sameName });
      continue;
    }
    try {
      const role = await guild.roles.create({
        name: def.name,
        reason: `Level bot: ${type} level ${def.level} reward role`,
        mentionable: false,
      });
      setLevelRole(guild.id, def.level, role.id, role.name, type);
      result.created.push({ level: def.level, role });
    } catch (err) {
      console.error(`[Roles] Failed to create role "${def.name}":`, err.message);
      result.failed.push(def.name);
    }
  }
  return result;
}

/** Adds or removes roles; if the batch is refused, retries one by one so a single bad role cannot block the rest. */
async function change(member, action, ids, reason) {
  if (!ids.length) return [];
  try {
    await member.roles[action](ids, reason);
    return [];
  } catch {
    const failed = [];
    for (const id of ids) {
      try { await member.roles[action](id, reason); } catch { failed.push(id); }
    }
    if (failed.length) console.error(`[Roles] Could not ${action} ${failed.length} role(s) for ${member.user?.tag ?? member.id}`);
    return failed;
  }
}

/**
 * Makes the member's reward roles match their level.
 * Roles deleted from Discord are ignored; roles the member should no longer have are removed
 * (single mode, or after a reset).
 * @returns {{level:number, roleId:string, roleName:string}|null}  the highest role NEWLY gained, for the announcement
 */
async function assignLevelRole(guild, member, level, type, stackRoles) {
  const reachable = getRolesForLevel(guild.id, level, type, true).filter(r => roleExists(guild, r.role_id));
  const earned = stackRoles ? reachable : reachable.slice(0, 1);
  const keep = new Set(earned.map(r => r.role_id));

  const managed = getAllLevelRoles(guild.id).filter(r => r.type === type && roleExists(guild, r.role_id)).map(r => r.role_id);
  const toRemove = managed.filter(id => !keep.has(id) && member.roles.cache.has(id));
  const toAdd = [...keep].filter(id => !member.roles.cache.has(id));
  if (!toRemove.length && !toAdd.length) return null;

  const reason = `Level bot: ${type} level ${level}`;
  await change(member, 'remove', toRemove, reason);
  const failed = await change(member, 'add', toAdd, reason);

  const gained = earned.find(r => toAdd.includes(r.role_id) && !failed.includes(r.role_id));
  return gained ? { level: gained.level, roleId: gained.role_id, roleName: gained.role_name } : null;
}

/** Rebuilds roles for a member from their levels (after /set-xp, /reset-user or a sync). */
async function syncMemberRoles(guild, member, textLevel, voiceLevel, stackRoles) {
  await assignLevelRole(guild, member, textLevel,  'text',  stackRoles);
  await assignLevelRole(guild, member, voiceLevel, 'voice', stackRoles);
}

/**
 * Re-applies reward roles to everyone the bot tracks. Members are fetched 100 at a time.
 * @returns {{synced:number, skipped:number, failed:number}}  skipped = no longer in the server
 */
async function syncEveryone(guild, settings, onProgress = () => {}) {
  const rows = db.prepare('SELECT user_id, text_level, voice_level FROM users WHERE guild_id = ?').all(guild.id);
  const result = { synced: 0, skipped: 0, failed: 0 };
  for (let i = 0; i < rows.length; i += 100) {
    const chunk = rows.slice(i, i + 100);
    let members;
    try {
      members = await guild.members.fetch({ user: chunk.map(r => r.user_id) });
    } catch (err) {
      console.error('[Sync] Could not fetch members:', err.message);
      result.failed += chunk.length;
      continue;
    }
    for (const row of chunk) {
      const member = members.get(row.user_id);
      if (!member) { result.skipped++; continue; }
      try {
        await syncMemberRoles(guild, member, row.text_level, row.voice_level, !!settings.stack_roles);
        result.synced++;
      } catch { result.failed++; }
    }
    onProgress({ done: Math.min(i + 100, rows.length), total: rows.length });
  }
  return result;
}

module.exports = {
  createDefaultRoles, assignLevelRole, syncMemberRoles, syncEveryone,
  DEFAULT_TEXT_ROLES, DEFAULT_VOICE_ROLES,
};
