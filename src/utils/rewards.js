'use strict';
/**
 * Reward roadmap maths (pure: no Discord, no database).
 * `rows` are level_roles rows for ONE type (text or voice).
 */
const { totalXpForLevel } = require('./xpMath');

function rewardsFor(rows, level, xp) {
  const items = rows
    .filter(r => r.level > 0)
    .sort((a, b) => a.level - b.level)
    .map(r => ({ level: r.level, name: r.role_name, roleId: r.role_id, missing: !r.role_id, unlocked: level >= r.level }));

  const next = items.find(i => !i.unlocked) || null;
  let fraction = items.length ? 1 : 0;
  let xpLeft = 0;
  if (next) {
    const previous = [...items].reverse().find(i => i.unlocked);
    const from = totalXpForLevel(previous ? previous.level : 0);
    const to = totalXpForLevel(next.level);
    fraction = to > from ? Math.max(0, Math.min(1, (xp - from) / (to - from))) : 0;
    xpLeft = Math.max(0, to - xp);
  }
  return { items, next, fraction, xpLeft, unlocked: items.filter(i => i.unlocked).length };
}

/** Level to suggest when adding a milestone: the next default step that is still free. */
function suggestLevel(rows) {
  const used = new Set(rows.map(r => r.level));
  for (const l of [5, 10, 20, 35, 50, 75, 100]) if (!used.has(l)) return l;
  return Math.min(100, Math.max(...used, 0) + 5);
}

module.exports = { rewardsFor, suggestLevel };
