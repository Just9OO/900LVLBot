<div align="center">

# 900LVLBot

**Text and voice levelling for Discord, set up entirely from inside Discord.**

![Node](https://img.shields.io/badge/Node.js-20%2B-22C55E)
![discord.js](https://img.shields.io/badge/discord.js-14-5865F2)
![Database](https://img.shields.io/badge/Database-SQLite-3B82F6)
![Themes](https://img.shields.io/badge/Themes-17-F97316)
![License](https://img.shields.io/badge/License-MIT-8B919C)

[Features](#features) · [Setup](#setup) · [Commands](#commands) · [Themes](#themes) · [Troubleshooting](#troubleshooting)

<img src="docs/banner.png" width="100%" alt="900LVLBot">

</div>

---

## Features

- Separate text and voice XP, levels and ranks
- Reward roles at chosen levels, either stacked or highest-only
- 17 card themes, or a custom theme built from three colors
- Leaderboards for all time, the last 7 days and the last 30 days
- First-run wizard (`/setup`) and a settings panel (`/config`), no config files
- Level-up messages as a card, an embed, plain text, or off
- Timed XP boost events
- One SQLite file, upgraded automatically on start

<p>
  <img src="docs/level.png" alt="Level card" width="49%">
  <img src="docs/leaderboard.png" alt="Leaderboard" width="49%">
</p>

## Requirements

- Node.js 20 or newer
- A Discord application with a bot user

## Setup

### 1. Create the bot

1. Open the [Developer Portal](https://discord.com/developers/applications) and create an application.
2. Under **Bot**, reset the token and copy it. Keep it private.
3. Under **Bot > Privileged Gateway Intents**, enable **Message Content Intent** and **Server Members Intent**.

### 2. Invite it

In **OAuth2 > URL Generator**, select the scopes `bot` and `applications.commands`, and these permissions:
View Channels, Send Messages, Embed Links, Attach Files, Manage Roles.
Open the generated link and pick your server.

### 3. Install and run

```bash
git clone https://github.com/Just9OO/900LVLBot.git
cd 900LVLBot
npm install
cp .env.example .env     # add your token and application ID
npm start
```

Slash commands register on startup. Run `/setup` in your server to finish.

### Environment variables

| Variable | Required | Description |
|---|---|---|
| `DISCORD_TOKEN` | yes | Bot token |
| `CLIENT_ID` | yes | Application ID |
| `GUILD_ID` | no | Register commands to one server (instant). Leave empty for global commands, which can take up to an hour |
| `DB_PATH` | no | Database file. Default `./data/bot.db`. Point it at a persistent disk when hosting |

## Commands

Members

| Command | Description |
|---|---|
| `/level [user]` | Level card, with buttons for the leaderboard and rewards |
| `/leaderboard [type] [period]` | Rankings for all time, this week or this month, with paging and a button that jumps to your own position |
| `/rewards [user]` | Roles that can be unlocked and progress to the next one |
| `/stats` | Server totals and recent activity |
| `/theme` | Browse the card themes |
| `/help` | Command list |

Admins (Manage Server unless noted)

| Command | Description |
|---|---|
| `/setup` | First-run wizard: level-up channel, theme, reward roles |
| `/config` | Settings panel: XP rates, rewards and roles, level-up messages, appearance, filters, boosts, health check |
| `/xp-boost` | Start, stop or check a timed boost (Administrator) |
| `/set-xp <user> <type> <level>` | Set a member's level (Administrator) |
| `/reset-user <user> <type>` | Reset a member's XP (Administrator) |

## How XP works

- Text: 15 to 25 XP per message, at most once per 60 seconds. Messages under 5 characters do not count.
- Voice: 10 XP per minute while unmuted and undeafened. The AFK channel, ignored channels and bots never earn XP. By default another person must be in the channel too.
- Rates, cooldown, the voice rule and the multiplier are all adjustable in `/config`.
- Threads follow the filter of their parent channel.

The XP needed for level `n` is `floor(100 * (n + 1)^1.5)`.

| Level | XP for that level | Total XP |
|---|---|---|
| 1 | 100 | 100 |
| 5 | 1,118 | 2,819 |
| 10 | 3,162 | 14,264 |
| 25 | 12,500 | 131,300 |
| 50 | 35,355 | 724,849 |
| 100 | 100,000 | 4,050,079 |

## Reward roles

Create the default set from `/setup` or `/config` > Rewards & Roles, or pick any existing role and give it a level. Defaults:

| Level | Text | Voice |
|---|---|---|
| 5 | Newcomer | Listener |
| 10 | Chatter | Talker |
| 20 | Regular | Regular |
| 35 | Veteran | Veteran |
| 50 | Elite | Elite |
| 75 | Legend | Voice King |

With stacking on, members keep every role they earn. With it off they keep only the highest. After changing roles or stacking, use **Sync everyone** on the same page to update existing members.

The bot's own role must sit above the reward roles in Server Settings > Roles. The health report on `/config` > Overview points out the problem if it does not.

## Themes

Inferno, Sunset, Midnight, Ocean, Synthwave, Toxic, Cyberpunk, Sakura, Royal, Aurora, Frost, Amethyst, Matrix, Mocha, Carbon, Classic and Daylight, plus one custom theme per server. Admins apply a theme in `/setup` or `/config` > Appearance.

![Themes](docs/themes.png)

The cards fall back to system fonts. For the intended look, put `Montserrat-Bold.ttf` and `Montserrat-Regular.ttf` in `assets/fonts/` and restart.

## Hosting

The bot is one Node process and one SQLite file, so any host with a persistent disk works.

```bash
npm install -g pm2
pm2 start src/index.js --name 900lvlbot
pm2 save && pm2 startup
```

On container hosts, mount a volume and set `DB_PATH` to a file on it, otherwise the database is lost on redeploy. `render.yaml` and `railway.json` are included for those two platforms.

To update: `git pull`, `npm install`, restart. The database migrates itself.

## Troubleshooting

- **Commands do not appear.** Global commands can take up to an hour. Set `GUILD_ID` while testing.
- **The bot is online but ignores messages.** Enable the Message Content Intent in the Developer Portal.
- **Level-ups are not shown.** In `/config` > Level-up Messages, the style must not be Off, and the bot needs Send Messages and Attach Files in the channel.
- **Roles are not assigned.** Check the Health field in `/config` > Overview.
- **`npm install` fails on `@napi-rs/canvas`.** On older Linux, install `libcairo2-dev libpango1.0-dev libjpeg-dev libgif-dev librsvg2-dev`.
- **A button says it has expired.** Run the command again.

## Project layout

```
src/
  index.js          start-up: loads commands and events, registers commands
  commands/         one file per slash command
  events/           Discord event handlers
  database/db.js    SQLite schema, migrations and queries
  utils/            XP maths, themes, card renderer, role handling
assets/fonts/       bundled display font
docs/               README images
```

Interactions use `command:action:args` custom IDs. The first part selects the command module, which handles its own buttons, menus and modals.

## License

[MIT](LICENSE)
