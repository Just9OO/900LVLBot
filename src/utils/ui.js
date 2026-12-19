'use strict';
/**
 * Shared look-and-feel helpers for embeds and interactive panels.
 */
const { EmbedBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');
const { resolveTheme, toRgb } = require('./themes');

const EPHEMERAL = MessageFlags.Ephemeral;

/** The server's current theme. */
const themeOf = settings => resolveTheme(settings);

/** Embed accent colour = the server's primary theme colour. */
const accent = settings => resolveTheme(settings).primary;

/** An embed pre-styled with the server's theme and a consistent footer. */
function baseEmbed(settings, footer) {
  const t = resolveTheme(settings);
  const e = new EmbedBuilder().setColor(t.primary);
  e.setFooter({ text: footer ? `${footer}  ·  ${t.name} theme` : `${t.name} theme` });
  return e;
}

/** Text progress bar, e.g. ▰▰▰▱▱▱▱▱ */
function progressBar(fraction, length = 10) {
  const f = Math.max(0, Math.min(1, fraction));
  const filled = Math.round(f * length);
  return '▰'.repeat(filled) + '▱'.repeat(length - filled);
}

/** Admin / Manage Server — the check used by every interactive admin control. */
function canManage(interaction) {
  const p = interaction.memberPermissions;
  return !!p && (p.has(PermissionFlagsBits.Administrator) || p.has(PermissionFlagsBits.ManageGuild));
}

const fmt = n => Number(n || 0).toLocaleString();

module.exports = { EPHEMERAL, themeOf, accent, baseEmbed, progressBar, canManage, fmt };
