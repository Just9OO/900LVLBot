# Changelog

## 3.0.0

### Added
- **`/setup`**: a guided first-run wizard (level-up channel, card theme with live preview, reward roles). The bot also posts a short hello pointing admins to it when it joins a server.
- **`/rewards`**: every role you can unlock, what you have, and progress to the next one. Also a button on `/level`.
- **Leaderboard v2**: all time, this week or this month; page through every member; **Find me** jumps to your own page; Text / Voice toggle. Anyone can click: other people get a private copy instead of "not your button".
- **`/level` buttons** for the leaderboard and your rewards.
- **Rewards & Roles page in `/config`**: add or move a reward by picking a role and typing a level, remove rewards, create the default set, and **Sync everyone** (with confirmation and progress).
- **Health check** in `/config` (Overview and Rewards & Roles) and at the end of `/setup`: bot role too low, missing Manage Roles, deleted reward roles, unusable level-up channel.
- XP boost presets and a stop button in `/config` → XP & Rates.
- Voice option **needs company** (on by default): voice XP only when another person is in the channel.
- `/stats` shows the last 7 days of activity.
- Daily XP tallies back the weekly and monthly boards (kept for 45 days).

### Changed
- Settings commands now require **Manage Server** instead of Administrator.
- The ignored-channels filter accepts voice, stage and forum channels; threads follow their parent channel.
- Voice XP is decided every minute from who is in voice right now, instead of join/leave bookkeeping.
- Role names shown on cards and `/rewards` follow renames made in Discord.
- Users with no XP no longer appear on leaderboards.
- Database is closed cleanly on shutdown.

### Fixed
- Bots (for example music bots) earned voice XP.
- The AFK channel earned voice XP.
- Ignored channels and no-XP roles were not applied to voice XP.
- Messages in threads ignored the parent channel's filter.
- One deleted reward role broke the whole role assignment for a member.
- Default roles were treated as existing after being deleted in Discord.
- `/reset-user` left reward roles in place and the weekly totals untouched.

### Removed
- The test suite, preview script, contributing guide and issue templates. CI now only checks that the source parses.
- `/set-channel`, `/set-xp-rate`, `/ignore-channel`, `/no-xp-role`, `/setup-roles`, `/manage-roles`, `/sync-roles` and `/set-theme`. Everything they did is in `/setup` and `/config`, in menus instead of arguments. `/custom-theme` is now opened from `/config` → Appearance and `/theme`.

### Migration
- No manual steps. The database upgrades itself on first start. Existing servers do not get the welcome message.
- Removed commands disappear on the next start (the bot re-registers its commands). Allow up to an hour for global commands.
- **Voice XP now needs company by default.** Turn it off in `/config` → XP & Rates if you want solo voice XP.
- Weekly and monthly boards start empty and fill from the update onwards; existing all-time XP is untouched.
- Run `/setup` or open `/config` → Overview to see the health check.

## 2.0.0

### Added
- **Theme system**: 17 presets (Inferno, Sunset, Midnight, Ocean, Synthwave, Toxic, Cyberpunk, Sakura, Royal, Aurora, Frost, Amethyst, Matrix, Mocha, Carbon, Classic, Daylight), each with its own background artwork. Every card follows the server theme.
- **Custom themes**: `/custom-theme` builds a theme from three colors (background, primary, secondary) and one of 12 background styles. Text color is chosen automatically and accent colors are adjusted so cards stay readable. Includes an interactive editor with presets as starting points, a colors form and a random palette button.
- `/theme` gallery with an overview sheet, per-theme previews and one-click apply for admins.
- `/set-theme` with autocomplete.
- `/config` control panel: XP & rates, level-up messages, appearance, filters. Menus, buttons and forms.
- Level-up announcement modes (card, embed, plain text, off) and a custom message with `{user}`, `{username}`, `{level}`, `{type}`, `{role}`, `{server}`. Mentions are restricted so announcements can never ping `@everyone` or roles.
- Configurable text-XP cooldown (5–600 s).
- Leaderboard cards show member avatars and have Text / Voice toggle buttons.
- Interactive `/help` with sections; `/stats` shows a text and voice podium.
- `npm test` (unit tests) and `npm run previews` (render themes without Discord).
- `.env.example`.

### Changed
- Cards, embeds and leaderboards are all driven by the theme.
- XP maths moved to `utils/xpMath.js` so it can be used without opening the database.
- Interactions are routed by `command:action:args` custom IDs; commands own their own button, menu and modal handlers.
- Level-up announcements for text and voice share one implementation.
- Role badges on cards have emoji stripped (they rendered as boxes on hosts without an emoji font).
- Uses `flags: MessageFlags.Ephemeral` instead of the deprecated `ephemeral` option.
- `package.json` lists `better-sqlite3` (the library the code actually uses); `discord.js` minimum raised to 14.16.3.
- README rewritten, including a corrected XP table.

### Removed
- `/set-card-color`: replaced by `/custom-theme` and `/config`. Servers that had customised colors are migrated to an equivalent custom theme named *Migrated*.
- The `duration` option of `/leaderboard`: rankings were always all-time.

### Migration
The database upgrades itself on first start (new columns only; nothing is deleted).
