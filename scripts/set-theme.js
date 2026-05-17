// scripts/set-theme.js
// Switches the active theme: patches ~/.claude/settings.json and updates config.active.
// Invoked by Phase 3 slash commands: node scripts/set-theme.js <theme-name>
'use strict';

const { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, renameSync, unlinkSync } = require('fs');
const { join, dirname } = require('path');
const { homedir } = require('os');
const { randomBytes } = require('crypto');

const PLUGIN_NAME = 'fabulous-claude';

function getBundledThemes() {
  const themesDir = join(__dirname, '..', 'themes');
  try {
    return readdirSync(themesDir)
      .filter(f => f.endsWith('.json'))
      .map(f => f.slice(0, -5))
      .sort();
  } catch (e) {
    return [];
  }
}

function log(msg) { process.stdout.write('[' + PLUGIN_NAME + '] ' + msg + '\n'); }
function err(msg) { process.stderr.write('[' + PLUGIN_NAME + '] ERROR: ' + msg + '\n'); }

function getClaudeConfigDir() {
  return process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude');
}
function getSettingsPath()     { return join(getClaudeConfigDir(), 'settings.json'); }
function getPluginConfigPath() { return join(getClaudeConfigDir(), PLUGIN_NAME, 'config.json'); }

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

function patchSettings(verbs) {
  const settingsPath = getSettingsPath();
  let settings = {};
  if (existsSync(settingsPath)) {
    const raw = readFileSync(settingsPath, 'utf8').trim();
    if (raw) {
      try { settings = JSON.parse(raw); }
      catch (e) {
        const backup = settingsPath + '.backup.' + Date.now();
        err('settings.json is not valid JSON. Writing backup to: ' + backup);
        writeFileSync(backup, raw, 'utf8');
        settings = {};
      }
    }
  }
  settings.spinnerVerbs = { mode: 'replace', verbs: verbs };
  atomicWrite(settingsPath, JSON.stringify(settings, null, 2) + '\n');
}

// Resolve a theme name to its verbs array.
// Bundled themes (cooking/space/fantasy) take priority over custom themes with the same name.
// Returns the verbs array, or null if the theme is not found.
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

function readConfig() {
  const configPath = getPluginConfigPath();
  if (!existsSync(configPath)) return { active: 'cooking' };
  try {
    return JSON.parse(readFileSync(configPath, 'utf8'));
  } catch (e) {
    err('Could not parse config.json, using defaults.');
    return { active: 'cooking' };
  }
}

function listAvailableThemes(config) {
  return [...getBundledThemes(), ...Object.keys(config.customThemes || {})];
}

function main() {
  const themeName = (process.argv[2] || '').trim();
  if (!themeName) {
    err('Usage: node set-theme.js <theme-name>');
    process.exit(1);
  }

  const config = readConfig();
  const verbs = resolveTheme(themeName, config);

  if (!verbs) {
    err('Unknown theme: "' + themeName + '"');
    err('Available themes: ' + listAvailableThemes(config).join(', '));
    process.exit(1);
  }

  patchSettings(verbs);
  config.active = themeName;
  atomicWrite(getPluginConfigPath(), JSON.stringify(config, null, 2) + '\n');
  log('Theme switched to "' + themeName + '" (' + verbs.length + ' verbs). Start a new session to see changes.');
}

main();
