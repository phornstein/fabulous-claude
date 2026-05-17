// scripts/postinstall.js
// Patches ~/.claude/settings.json with spinnerVerbs on npm install.
// Source: pattern verified against live ~/.claude/settings.json, 2026-05-17
'use strict';

const { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync, unlinkSync } = require('fs');
const { join, dirname } = require('path');
const { homedir } = require('os');
const { randomBytes } = require('crypto');

const PLUGIN_NAME = 'fabulous-claude';
const DEFAULT_THEME = 'cooking';

function log(msg) {
  process.stdout.write('[' + PLUGIN_NAME + '] ' + msg + '\n');
}

function err(msg) {
  process.stderr.write('[' + PLUGIN_NAME + '] ERROR: ' + msg + '\n');
}

function getClaudeConfigDir() {
  return process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude');
}

function getSettingsPath() {
  return join(getClaudeConfigDir(), 'settings.json');
}

function getPluginConfigPath() {
  return join(getClaudeConfigDir(), PLUGIN_NAME, 'config.json');
}

/**
 * Resolve a theme name to its verbs array.
 * Checks bundled themes (themes/ directory) first, then custom themes from config.
 * Bundled themes take priority over custom themes with the same name.
 * Returns the verbs array, or null if not found.
 */
function resolveTheme(themeName, config) {
  const themePath = join(__dirname, '..', 'themes', themeName + '.json');
  if (existsSync(themePath)) {
    try {
      const data = JSON.parse(readFileSync(themePath, 'utf8'));
      if (Array.isArray(data.verbs) && data.verbs.length > 0) return data.verbs;
    } catch (e) {}
  }
  const custom = (config.customThemes || {})[themeName];
  if (custom && Array.isArray(custom.verbs) && custom.verbs.length > 0) return custom.verbs;
  return null;
}

/**
 * Write content to filePath atomically via temp file + renameSync.
 * Temp file is created in the same directory as filePath so that renameSync
 * is guaranteed to be on the same filesystem (atomic on POSIX).
 */
function atomicWrite(filePath, content) {
  const tmp = filePath + '.tmp.' + randomBytes(4).toString('hex');
  try {
    mkdirSync(dirname(filePath), { recursive: true });
    writeFileSync(tmp, content, 'utf8');
    renameSync(tmp, filePath);
  } catch (e) {
    try { unlinkSync(tmp); } catch (_) {}
    throw e;
  }
}

/**
 * Read existing settings.json, merge only the spinnerVerbs key, write back.
 * All other keys (statusLine, hooks, theme, etc.) are preserved untouched.
 */
function patchSettings(verbs) {
  const settingsPath = getSettingsPath();
  let settings = {};

  if (existsSync(settingsPath)) {
    const raw = readFileSync(settingsPath, 'utf8').trim();
    if (raw) {
      try {
        settings = JSON.parse(raw);
      } catch (e) {
        // Back up the corrupt file so the user can recover, then proceed
        // with an empty base so postinstall doesn't abort.
        const backup = settingsPath + '.backup.' + Date.now();
        err('settings.json is not valid JSON. Writing backup to: ' + backup);
        writeFileSync(backup, raw, 'utf8');
        settings = {};
      }
    }
  }

  // Non-destructive merge: assign only spinnerVerbs; all other keys untouched.
  settings.spinnerVerbs = { mode: 'replace', verbs: verbs };
  atomicWrite(settingsPath, JSON.stringify(settings, null, 2) + '\n');
}

/**
 * Create ~/.claude/fabulous-claude/config.json if it doesn't already exist.
 * Idempotent: a second install leaves an existing config file untouched.
 */
function ensurePluginConfig() {
  const configPath = getPluginConfigPath();
  if (!existsSync(configPath)) {
    atomicWrite(configPath, JSON.stringify({ active: DEFAULT_THEME }, null, 2) + '\n');
    log('Created plugin config: ' + configPath);
  }
}

function main() {
  // Determine which theme to activate: read config if it exists, else use default.
  const configPath = getPluginConfigPath();
  let config = { active: DEFAULT_THEME };
  if (existsSync(configPath)) {
    try {
      const parsed = JSON.parse(readFileSync(configPath, 'utf8'));
      if (parsed && parsed.active) config = parsed;
    } catch (e) {
      log('Could not read config.json, using default theme: ' + DEFAULT_THEME);
    }
  }

  const verbs = resolveTheme(config.active, config);
  if (!Array.isArray(verbs) || verbs.length === 0) {
    err('Postinstall aborted — could not load theme "' + config.active + '".');
    process.exit(1);
  }

  try {
    patchSettings(verbs);
    log('spinnerVerbs written (' + verbs.length + ' ' + config.active + ' verbs)');
    ensurePluginConfig();
    log('Start a new Claude Code terminal session to see your new spinner words.');
  } catch (e) {
    err('Failed to patch settings.json: ' + e.message);
    process.exit(1);
  }
}

main();
