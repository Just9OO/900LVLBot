const { syncRoleName } = require('../database/db');

// Keeps the names shown on cards, /rewards and level-ups in step with renamed Discord roles.
module.exports = {
  name: 'roleUpdate',
  execute(oldRole, newRole) {
    if (oldRole.name !== newRole.name) syncRoleName(newRole.guild.id, newRole.id, newRole.name);
  },
};
