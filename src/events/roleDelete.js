const { clearDeletedRole } = require('../database/db');

// A deleted reward role stays on the roadmap as "missing" until someone re-creates or replaces it.
module.exports = {
  name: 'roleDelete',
  execute(role) { clearDeletedRole(role.guild.id, role.id); },
};
