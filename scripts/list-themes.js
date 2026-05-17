// scripts/list-themes.js
// Enumerates all available Fabulous Claude themes and outputs JSON to stdout.
// Invoked by /fabulous-claude:list-themes slash command.
'use strict';

const { readFileSync, existsSync } = require('fs');
const { join } = require('path');
const { homedir } = require('os');

const PLUGIN_NAME = 'fabulous-claude';
const BUNDLED_THEMES = ['cooking', 'space', 'fantasy'];

function log(msg) { process.stdout.write('[' + PLUGIN_NAME + '] ' + msg + '\n'); }
function err(msg) { process.stderr.write('[' + PLUGIN_NAME + '] ERROR: ' + msg + '\n'); }

function getClaudeConfigDir() {
  return process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude');
}
function getPluginConfigPath() { return join(getClaudeConfigDir(), PLUGIN_NAME, 'config.json'); }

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

function main() {
  const config = readConfig();
  const themes = [];

  // Bundled themes — read verb count from theme JSON files
  for (const name of BUNDLED_THEMES) {
    const themePath = join(__dirname, '..', 'themes', name + '.json');
    let verbCount = 0;
    if (existsSync(themePath)) {
      try {
        const data = JSON.parse(readFileSync(themePath, 'utf8'));
        verbCount = Array.isArray(data.verbs) ? data.verbs.length : 0;
      } catch (e) {}
    }
    themes.push({ name, type: 'bundled', verbCount, active: config.active === name });
  }

  // Custom themes from config.customThemes
  for (const [name, theme] of Object.entries(config.customThemes || {})) {
    themes.push({
      name,
      type: 'custom',
      verbCount: Array.isArray(theme.verbs) ? theme.verbs.length : 0,
      active: config.active === name
    });
  }

  process.stdout.write(JSON.stringify({ themes, activeTheme: config.active || null }) + '\n');
}

main();
