# Phase 2: Bundled Themes + Config - Research

**Researched:** 2026-05-17
**Domain:** JSON theme data files + config.json active-theme persistence + set-theme.js switching script
**Confidence:** HIGH

---

## Summary

Phase 2 is almost entirely content and plumbing work. The hard infrastructure was proven in Phase 1: `postinstall.js` exists, the atomic write + non-destructive merge pattern is tested and working, and `~/.claude/fabulous-claude/config.json` is already on disk with `{ "active": "cooking" }`. Phase 2 adds the two remaining theme data files, expands the config schema to support custom themes, and writes `scripts/set-theme.js` — the script that Phase 3 slash commands will invoke.

The only real design decision in Phase 2 is the config.json schema for custom themes. The requirement is that the user can add a custom theme to config.json and it is recognized alongside bundled themes. Two viable approaches exist: (1) embed custom theme verbs inline in config.json under a `customThemes` key, or (2) keep config.json thin (only `active` + a list of custom theme names/paths) and store custom theme data in separate JSON files in `~/.claude/fabulous-claude/themes/`. Approach (1) is simpler for the user and aligns with how the REQUIREMENTS.md describes CUSTOM-01. Approach (2) mirrors the package's own `themes/` structure but adds a second lookup location. Research recommends Approach (1): custom themes live inline in config.json. This is the simplest pattern that satisfies the requirements with no new file conventions.

`postinstall.js` currently always writes the cooking theme hardcoded. In Phase 2 it must be updated to read `config.json` first and use the active theme — this is the idempotency gap identified in Phase 1 Pitfall 6. This is a small targeted edit to `postinstall.js`, not a rewrite.

**Primary recommendation:** Write `themes/space.json` and `themes/fantasy.json` (15 verbs each), expand config.json schema with a `customThemes` object, write `scripts/set-theme.js` as a standalone CommonJS script that reads config + resolves themes + patches settings, and update `postinstall.js` to read config instead of hardcoding cooking.

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| THEME-01 | Plugin ships with cooking theme (~15 words) | `themes/cooking.json` already exists with 14 verbs — needs count check against "at least 12" success criterion (14 satisfies it) |
| THEME-02 | Plugin ships with space/sci-fi theme (~15 words) | `themes/space.json` does not exist yet — must be created with 15 verbs |
| THEME-03 | Plugin ships with fantasy/RPG theme (~15 words) | `themes/fantasy.json` does not exist yet — must be created with 15 verbs |
| CUSTOM-01 | User can define custom themes in config.json with a name and arbitrary word list | Requires config.json schema expansion: add `customThemes` object; set-theme.js resolves it |
| CUSTOM-02 | Custom themes available alongside bundled themes in the theme switcher | set-theme.js must enumerate both `themes/` directory AND `config.customThemes` keys |
</phase_requirements>

---

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Theme word data (cooking/space/fantasy) | `themes/*.json` files (package) | — | Static data files require()'d at runtime; no logic |
| Active theme persistence | `~/.claude/fabulous-claude/config.json` (user config) | — | Survives across sessions; user-owned, not package-owned |
| Custom theme storage | `~/.claude/fabulous-claude/config.json` (user config) | — | User-defined data belongs in user config, not package |
| Theme resolution (bundled + custom lookup) | `scripts/set-theme.js` | `scripts/postinstall.js` | Both scripts need to resolve a theme name to a verb array |
| Patching spinnerVerbs | `scripts/set-theme.js` + `scripts/postinstall.js` | — | `patchSettings()` can be a shared function or duplicated (two scripts, no third file needed for Phase 2) |
| Enumerating valid themes | `scripts/set-theme.js` | — | Phase 3 slash command will call set-theme.js; list-themes is Phase 3 |

---

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Node.js | >=18 (v26.0.0 on this machine) | Runtime for all scripts | Already declared in package.json; no change needed |
| Plain CommonJS JS | ES2020 | All script logic | CLAUDE.md mandate: no TypeScript, no build step |
| `node:fs` | built-in | Read config.json, read theme files, write settings | Already used in postinstall.js |
| `node:path` | built-in | Resolve paths to themes/ and config.json | Already used in postinstall.js |
| `node:os` | built-in | `os.homedir()` for config path resolution | Already used in postinstall.js |
| `node:crypto` | built-in | Random suffix for temp files in atomicWrite | Already used in postinstall.js |

### Supporting

None. Zero new dependencies — all needed primitives exist in Node.js builtins and the patterns already established in `postinstall.js`.

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Inline custom themes in config.json | Separate `~/.claude/fabulous-claude/themes/` directory | Config.json approach keeps everything in one file; separate dir adds a second lookup location and file-creation burden on the user |
| Duplicate `patchSettings` in set-theme.js | Extract to shared `scripts/lib/settings.js` | Shared lib is cleaner but adds a third file; duplication is ~15 lines; acceptable for Phase 2, Phase 3 can refactor if needed |
| CLI arg parsing via `process.argv` | `minimist` or `yargs` | Two args (`set-theme.js <name>`) don't justify a dependency; `process.argv[2]` is sufficient |

**Installation:**
```bash
# No new dependencies — Phase 2 adds zero npm packages
npm install  # no-op; existing package-lock.json unchanged
```

---

## Architecture Patterns

### System Architecture Diagram

```
Phase 2 adds two paths: postinstall (updated) and set-theme.js (new)

POSTINSTALL PATH (updated in Phase 2):
npm install
    |
    v
scripts/postinstall.js
    |
    +--[config.json exists?]--YES--> read ~/.claude/fabulous-claude/config.json
    |                                   |
    |                                   v
    |                              config.active = e.g. "cooking"
    |                                   |
    +--[config.json missing]--NO--> default theme = "cooking"
                                        |
                                        v
                               resolveTheme(themeName)
                               |
                               +--[bundled?]--> require('../themes/{name}.json').verbs
                               |
                               +--[custom?]---> config.customThemes[name].verbs
                                        |
                                        v
                               patchSettings(verbs)
                               atomicWrite(~/.claude/settings.json)


SET-THEME PATH (new in Phase 2):
node scripts/set-theme.js <themeName>
    |
    v
1. Validate argv[2] is a non-empty string
    |
    v
2. Read ~/.claude/fabulous-claude/config.json
    |
    v
3. resolveTheme(themeName, config)
    |
    +--[bundled theme]--------> require('../themes/{name}.json').verbs
    |   (cooking/space/fantasy)
    |
    +--[custom theme]---------> config.customThemes[name].verbs
    |   (in config.json)
    |
    +--[not found]------------> stderr: "Unknown theme '{name}'"
                                list available themes
                                exit(1)
    |
    v
4. patchSettings(verbs)          <-- same atomic write pattern as postinstall.js
    |
    v
5. update config.active = themeName
   atomicWrite(config.json)
    |
    v
6. stdout: "Theme switched to '{name}' (N verbs). Start a new session to see changes."
```

### Recommended Project Structure

```
fabulous-claude/
├── package.json                        # unchanged from Phase 1
├── .claude-plugin/
│   └── plugin.json                     # unchanged from Phase 1
├── themes/
│   ├── cooking.json                    # already exists (14 verbs) — no change needed
│   ├── space.json                      # NEW: 15 space/sci-fi verbs
│   └── fantasy.json                    # NEW: 15 fantasy/RPG verbs
└── scripts/
    ├── postinstall.js                  # UPDATED: read config.active instead of hardcoding
    └── set-theme.js                    # NEW: theme switcher invoked by Phase 3 slash commands
```

User config (not in package):
```
~/.claude/fabulous-claude/
└── config.json    # created by postinstall.js; Phase 2 expands schema
```

### Pattern 1: Config JSON Schema (Phase 2 expanded format)

**What:** `config.json` holds the active theme name and optional user-defined custom themes. Custom themes are keyed by name, matching bundled theme naming conventions.

**When to use:** Reading active theme in postinstall.js; reading and writing active theme in set-theme.js; resolving custom themes in both.

**Schema:**
```json
{
  "active": "cooking",
  "customThemes": {
    "my-theme": {
      "name": "my-theme",
      "verbs": ["pondering", "noodling", "vibing"]
    }
  }
}
```

**Notes:**
- `customThemes` key is optional (may be absent from existing config.json files written by Phase 1 postinstall). Any code reading it must guard: `config.customThemes || {}`.
- `active` may be a bundled theme name ("cooking", "space", "fantasy") or a custom theme name.
- Custom theme verbs must still satisfy spinnerVerbs schema: non-empty string array.
- `name` inside the custom theme object is optional/redundant but mirrors the bundled theme JSON format for consistency.

**Backward compatibility:** Existing `{ "active": "cooking" }` config files written by Phase 1 postinstall are valid Phase 2 configs. No migration needed.

### Pattern 2: Theme Resolution Function

**What:** A function that takes a theme name and config object, and returns the verbs array or null.

**When to use:** Both postinstall.js and set-theme.js need this logic. Options: (a) duplicate it, or (b) extract to a shared module. For Phase 2, duplication is acceptable (~15 lines). Phase 3 can refactor.

**Example:**
```javascript
// Source: derived from postinstall.js loadThemeVerbs() + config schema above [VERIFIED: codebase]
function resolveTheme(themeName, config) {
  // 1. Check bundled themes first
  const themePath = require('path').join(__dirname, '..', 'themes', themeName + '.json');
  if (require('fs').existsSync(themePath)) {
    try {
      const data = JSON.parse(require('fs').readFileSync(themePath, 'utf8'));
      if (Array.isArray(data.verbs) && data.verbs.length > 0) return data.verbs;
    } catch (e) {}
  }
  // 2. Check custom themes from config
  const custom = (config.customThemes || {})[themeName];
  if (custom && Array.isArray(custom.verbs) && custom.verbs.length > 0) {
    return custom.verbs;
  }
  return null;  // not found
}
```

**Resolution order:** bundled themes checked first (package-owned), custom themes second (user-owned). This prevents a user custom theme named "cooking" from shadowing the bundled one, which would be confusing.

### Pattern 3: Updated postinstall.js (minimal diff from Phase 1)

**What:** Add config reading before theme resolution. The existing `loadThemeVerbs(DEFAULT_THEME)` call in `main()` becomes `resolveActiveTheme()` which reads config first.

**Exact change to main():**
```javascript
// BEFORE (Phase 1):
function main() {
  const verbs = loadThemeVerbs(DEFAULT_THEME);
  // ...

// AFTER (Phase 2):
function main() {
  // Read active theme from config (falls back to DEFAULT_THEME if config absent)
  const configPath = getPluginConfigPath();
  let activeTheme = DEFAULT_THEME;
  if (existsSync(configPath)) {
    try {
      const config = JSON.parse(readFileSync(configPath, 'utf8'));
      if (config.active) activeTheme = config.active;
    } catch (e) {
      log('Could not read config.json, using default theme: ' + DEFAULT_THEME);
    }
  }

  const verbs = resolveTheme(activeTheme, config || {});
  // ...
```

**Why this matters:** Without this change, every subsequent `npm install` (e.g., when updating the package version) would reset the user's active theme to cooking, undoing any set-theme.js calls. This is the idempotency gap from Phase 1 Pitfall 6.

### Pattern 4: set-theme.js Structure

**What:** A standalone CommonJS script that takes a theme name as `process.argv[2]`, resolves it, patches settings.json, and updates config.active.

**When to use:** Phase 3 SKILL.md slash command will call this as `node set-theme.js <name>`. It must be safe to run outside of npm install context.

**Exit codes:**
- `0` — success
- `1` — theme not found, bad argv, or write failure

**stdout/stderr discipline:** Success messages go to stdout (Phase 3 slash commands read stdout to report back to the user). Error messages go to stderr.

**Example skeleton:**
```javascript
// scripts/set-theme.js
// Source: derived from Phase 1 postinstall.js patterns [VERIFIED: codebase]
'use strict';

const { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync, unlinkSync } = require('fs');
const { join, dirname } = require('path');
const { homedir } = require('os');
const { randomBytes } = require('crypto');

// [atomicWrite, getClaudeConfigDir, getSettingsPath, getPluginConfigPath,
//  resolveTheme, patchSettings — same implementations as postinstall.js]

function readConfig() {
  const configPath = getPluginConfigPath();
  if (!existsSync(configPath)) return { active: 'cooking' };
  try {
    return JSON.parse(readFileSync(configPath, 'utf8'));
  } catch (e) {
    return { active: 'cooking' };
  }
}

function writeConfig(config) {
  atomicWrite(getPluginConfigPath(), JSON.stringify(config, null, 2) + '\n');
}

function listThemes(config) {
  const bundled = ['cooking', 'space', 'fantasy'];
  const custom = Object.keys(config.customThemes || {});
  return [...bundled, ...custom];
}

function main() {
  const themeName = process.argv[2];
  if (!themeName) {
    process.stderr.write('[fabulous-claude] Usage: set-theme.js <theme-name>\n');
    process.exit(1);
  }

  const config = readConfig();
  const verbs = resolveTheme(themeName, config);

  if (!verbs) {
    process.stderr.write('[fabulous-claude] Unknown theme: "' + themeName + '"\n');
    process.stderr.write('[fabulous-claude] Available themes: ' + listThemes(config).join(', ') + '\n');
    process.exit(1);
  }

  patchSettings(verbs);
  config.active = themeName;
  writeConfig(config);
  process.stdout.write('[fabulous-claude] Theme switched to "' + themeName + '" (' + verbs.length + ' verbs). Start a new session to see changes.\n');
}

main();
```

### Anti-Patterns to Avoid

- **Reading config.customThemes without null guard:** `config.customThemes[name]` throws if `customThemes` is absent. Always use `(config.customThemes || {})[name]`.
- **Letting custom theme shadow bundled theme:** Resolve bundled first. A user naming their custom theme "cooking" should not silently override the bundled cooking theme.
- **argv[2] without validation:** `process.argv[2]` is undefined if no argument passed — must guard before using as a theme name.
- **Not updating config.active after theme switch:** set-theme.js must write the new active theme back to config.json, otherwise postinstall on re-install would reset to cooking.
- **Writing config.json non-atomically:** Use `atomicWrite` for config.json writes too, not a direct `writeFileSync` — partial writes to config.json would corrupt the active theme state.
- **Hardcoded bundled theme list in multiple places:** The list `['cooking', 'space', 'fantasy']` should only appear in one place (set-theme.js `listThemes` function). postinstall.js doesn't need to enumerate all themes.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Atomic config write | Manual backup + overwrite | `atomicWrite()` from postinstall.js | Already proven; partial writes to config.json corrupt active theme |
| Theme enumeration UI | Directory scanning + dynamic discovery | Hardcoded `['cooking', 'space', 'fantasy']` + `Object.keys(config.customThemes)` | Dynamic discovery via `fs.readdirSync` adds complexity; the bundled set is stable at 3 themes for v1 |
| Custom theme validation | Schema validation library | Inline guard: `Array.isArray(verbs) && verbs.length > 0` | Already the pattern; no library needed for 3-field schema |

**Key insight:** Phase 2 is content and plumbing, not architecture. The atomic write, path resolution, and JSON merge patterns from Phase 1 are reused verbatim. New code is ~100 lines (set-theme.js) plus data files.

---

## Theme Word Lists (Content Research)

The success criteria require "at least 12 curated verbs." The cooking theme already has 14. Phase 2 needs space/sci-fi (THEME-02) and fantasy/RPG (THEME-03).

Word selection criteria for spinner verbs:
- Progressive present participle ("-ing" form) — matches the grammar of Claude's default words (thinking, reasoning, etc.)
- 1–4 syllables preferred — shorter words are more legible in a spinner context
- Thematically coherent — the set should feel like a genre, not a random word list
- Contextually appropriate for AI thinking — words that suggest computation, analysis, or effort

### Proposed space.json verbs (15 words) [ASSUMED — content, not a technical claim]

```json
{
  "name": "space",
  "verbs": [
    "scanning",
    "calculating",
    "triangulating",
    "navigating",
    "boosting",
    "docking",
    "launching",
    "orbiting",
    "transmitting",
    "decrypting",
    "calibrating",
    "propelling",
    "targeting",
    "hyperdriving",
    "beaming"
  ]
}
```

### Proposed fantasy.json verbs (15 words) [ASSUMED — content, not a technical claim]

```json
{
  "name": "fantasy",
  "verbs": [
    "divining",
    "conjuring",
    "enchanting",
    "scrying",
    "weaving",
    "summoning",
    "inscribing",
    "transmuting",
    "gazing",
    "prophesying",
    "channeling",
    "beseeching",
    "unraveling",
    "communing",
    "forging"
  ]
}
```

Note: These word lists are proposed starting points. The user may prefer different words — the phase plan should include a checkpoint for the user to review/edit the verb lists before they are committed.

---

## Common Pitfalls

### Pitfall 1: postinstall.js Not Updated to Read Config

**What goes wrong:** Phase 2 is considered complete, but postinstall.js still hardcodes the cooking theme. Every subsequent `npm install` (e.g., upgrading the package in Phase 4) resets the user's active theme, undoing any `set-theme.js` call.

**Why it happens:** postinstall.js works fine as-is for Phase 1 goals. Easy to forget the update in Phase 2.

**How to avoid:** Updating postinstall.js to read config.active is a Phase 2 requirement (it's what enables CUSTOM-01 — a custom theme set via set-theme.js survives reinstall only if postinstall reads it back). Include it as a task in the plan.

**Warning signs:** After running `node scripts/set-theme.js space` then `npm install`, the spinner reverts to cooking verbs.

### Pitfall 2: Config Schema Drift Between Phase 1 and Phase 2

**What goes wrong:** Phase 1 wrote `{ "active": "cooking" }`. Phase 2 adds `customThemes`. Any code that assumes the config always has `customThemes` will crash on Phase 1-created config files.

**Why it happens:** Incremental schema evolution without backward-compat guards.

**How to avoid:** All config reads must treat `customThemes` as optional: `config.customThemes || {}`. No migration script needed — the schema is additive.

**Warning signs:** `TypeError: Cannot read properties of undefined (reading 'my-theme')` — accessing a key on a missing `customThemes` object.

### Pitfall 3: Custom Theme Name Collides With Bundled Theme Name

**What goes wrong:** User adds `"cooking": { "verbs": ["boiling"] }` to customThemes. The resolution function returns either the bundled or custom cooking theme depending on which is checked first.

**Why it happens:** No uniqueness check between bundled and custom namespaces.

**How to avoid:** Resolve bundled themes first; custom themes only apply when there is no matching bundled theme. Document this in the README (Phase 4). Optionally, warn the user in set-theme.js if they try to switch to a custom theme name that shadows a bundled one.

**Warning signs:** `node scripts/set-theme.js cooking` selects different verbs than expected.

### Pitfall 4: set-theme.js argv Handling

**What goes wrong:** Phase 3 SKILL.md slash command calls `node set-theme.js` with theme name as an argument. If argv parsing is fragile (e.g., assumes exactly 3 args, doesn't handle spaces in names), the slash command fails.

**Why it happens:** `process.argv` includes the node executable and script path as [0] and [1]; theme name is [2].

**How to avoid:** Always use `process.argv[2]` for the first user argument. Trim whitespace. Guard against undefined. Theme names should be simple identifiers (no spaces) — document the naming convention.

**Warning signs:** `process.argv[2]` is undefined when called as `node set-theme.js` with no args; `.trim()` guards against whitespace injected by SKILL.md template substitution.

### Pitfall 5: SKILL.md Path to set-theme.js

**What goes wrong:** SKILL.md (Phase 3) will reference `set-theme.js` by some path. If the path assumption is wrong (e.g., assumes global install vs. local), the slash command fails. This is a Phase 3 concern but Phase 2 must not make it harder.

**Why it happens:** `npm install -g` puts the package at a different path than a local install or `claude plugin install`.

**How to avoid:** Phase 2 should not hardcode the path assumption in set-theme.js itself. The script should be self-contained: it resolves all paths via `__dirname` (the script's own directory) relative navigation to themes/ and via `os.homedir()` for user config. No hardcoded absolute paths.

**Warning signs:** `Error: Cannot find module '../themes/cooking.json'` if set-theme.js is called from an unexpected working directory — `__dirname`-based resolution prevents this.

---

## Code Examples

### Complete set-theme.js

```javascript
// scripts/set-theme.js
// Switches the active theme: patches ~/.claude/settings.json and updates config.active.
// Source: derived from postinstall.js patterns [VERIFIED: codebase 2026-05-17]
'use strict';

const { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync, unlinkSync } = require('fs');
const { join, dirname } = require('path');
const { homedir } = require('os');
const { randomBytes } = require('crypto');

const PLUGIN_NAME = 'fabulous-claude';
const BUNDLED_THEMES = ['cooking', 'space', 'fantasy'];

function log(msg)  { process.stdout.write('[' + PLUGIN_NAME + '] ' + msg + '\n'); }
function err(msg)  { process.stderr.write('[' + PLUGIN_NAME + '] ERROR: ' + msg + '\n'); }

function getClaudeConfigDir() {
  return process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude');
}
function getSettingsPath()    { return join(getClaudeConfigDir(), 'settings.json'); }
function getPluginConfigPath(){ return join(getClaudeConfigDir(), PLUGIN_NAME, 'config.json'); }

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

function resolveTheme(themeName, config) {
  // Bundled themes take priority over custom themes with the same name.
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

function patchSettings(verbs) {
  const settingsPath = getSettingsPath();
  let settings = {};
  if (existsSync(settingsPath)) {
    const raw = readFileSync(settingsPath, 'utf8').trim();
    if (raw) {
      try { settings = JSON.parse(raw); }
      catch (e) {
        const backup = settingsPath + '.backup.' + Date.now();
        err('settings.json is not valid JSON. Backup: ' + backup);
        writeFileSync(backup, raw, 'utf8');
      }
    }
  }
  settings.spinnerVerbs = { mode: 'replace', verbs };
  atomicWrite(settingsPath, JSON.stringify(settings, null, 2) + '\n');
}

function listAvailableThemes(config) {
  return [...BUNDLED_THEMES, ...Object.keys(config.customThemes || {})];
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
```

### Updated section of postinstall.js main()

```javascript
// PHASE 2 UPDATE to postinstall.js main():
// Replace hardcoded DEFAULT_THEME with config-aware active theme resolution.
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
```

### Custom theme in config.json (user-edited manually)

```json
{
  "active": "my-theme",
  "customThemes": {
    "my-theme": {
      "name": "my-theme",
      "verbs": ["pondering", "noodling", "vibing", "riffing", "iterating"]
    }
  }
}
```

### Verifying set-theme.js works

```bash
# Switch to space theme
node scripts/set-theme.js space
# Should print: [fabulous-claude] Theme switched to "space" (15 verbs). Start a new session to see changes.

# Verify config.active updated
node -e "console.log(require(require('os').homedir() + '/.claude/fabulous-claude/config.json').active)"
# Should print: space

# Verify settings.json updated
node -e "const s = require(require('os').homedir() + '/.claude/settings.json'); console.log(s.spinnerVerbs.verbs.slice(0,3))"
# Should print: [ 'scanning', 'calculating', 'triangulating' ]
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| postinstall hardcodes cooking (Phase 1) | postinstall reads config.active (Phase 2) | Phase 2 | Reinstall preserves user's chosen theme |
| Config has only `active` field | Config also has `customThemes` object | Phase 2 | User can define custom themes without editing package files |

**No deprecated approaches in Phase 2** — this is net-new functionality.

---

## Project Constraints (from CLAUDE.md)

| Directive | Category | Impact on Phase 2 |
|-----------|----------|-------------------|
| Plain CommonJS JS — no TypeScript, no build step | Stack | set-theme.js must be `.js` CommonJS; no types |
| No build step, no TypeScript, no compilation | Stack | Do not add tsc, babel, or any compiler |
| settings.json merge must be non-destructive | Correctness | set-theme.js must use the same patchSettings() pattern as postinstall.js |
| Config at `~/.claude/fabulous-claude/config.json` | Architecture | Already established in Phase 1; do not change the path |
| statusLine entry in settings.json must be preserved | Correctness | patchSettings() in set-theme.js must be identical to postinstall.js's version |
| YOLO mode (auto-execute plans) | Workflow | Plans should be self-contained and safe to auto-execute |

---

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Custom theme verbs inline in config.json (not separate files in ~/.claude/fabulous-claude/themes/) is the right design for CUSTOM-01 | Architecture Patterns, Pattern 1 | If user expects file-based custom themes, config.json approach requires a different UX; low impact for Phase 2 since Phase 3 slash commands haven't been written yet |
| A2 | Bundled theme list is fixed at ['cooking', 'space', 'fantasy'] for v1 (no dynamic discovery) | Code Examples (listAvailableThemes) | If user wants dynamic theme discovery from themes/ dir, the hardcoded list would miss newly added files; acceptable for v1 |
| A3 | Proposed space.json and fantasy.json verb lists (content) | Theme Word Lists section | User may prefer different words; low risk — verbs are easily changed and should be reviewed before commit |
| A4 | Resolution order: bundled themes checked before custom themes | Pattern 2 | If user expects custom themes to override bundled themes with the same name, this would surprise them; document behavior clearly |

**If this table is empty:** All claims in this research were verified or cited — no user confirmation needed.

---

## Open Questions (RESOLVED)

1. **Verb list review: are the proposed space.json and fantasy.json words right?**
   - What we know: Requirements say "~15 words" for each. Space examples: "calculating trajectory, scanning, engaging warp." Fantasy examples: "consulting the oracle, casting runes, divining."
   - What's unclear: User preference. The proposed lists are generic but may not match the user's vision.
   - Recommendation: Include a checkpoint task in the plan for user review of the word lists before committing the data files. This is a content decision, not a technical one.
   - **RESOLVED:** 02-01-PLAN.md Task 3 is a `checkpoint:human-verify` gate that pauses execution for user review and approval of space.json and fantasy.json verb lists before they are locked in.

2. **Should the postinstall.js update be a minimal diff or a refactor?**
   - What we know: The existing postinstall.js is 134 lines and works correctly for Phase 1 goals. Phase 2 adds ~15 lines to read config before theme resolution.
   - What's unclear: Whether to also add `resolveTheme()` as a named function to postinstall.js, or keep the inline `loadThemeVerbs()` and add a small wrapper.
   - Recommendation: Minimal diff. Add `resolveTheme()` to postinstall.js (same implementation as set-theme.js) and update `main()` to call it. Avoids a shared lib file and keeps changes localized.
   - **RESOLVED:** 02-02-PLAN.md Task 2 uses the minimal diff approach — only `resolveTheme()` is added and `main()` is updated to call it. No refactor.

3. **Can a user switch to a custom theme before postinstall has been run again?**
   - What we know: set-theme.js writes directly to settings.json and config.json. postinstall is only invoked by `npm install`. A user can run set-theme.js manually at any time.
   - What's unclear: Whether Phase 3 SKILL.md will invoke set-theme.js directly or replicate its logic. This affects whether set-theme.js needs to be entirely self-contained.
   - Recommendation: set-theme.js should be fully self-contained (no shared dependencies) so Phase 3 can call it as `node path/to/set-theme.js <name>` without any setup.
   - **RESOLVED:** 02-02-PLAN.md Task 1 designs set-theme.js as fully self-contained (no shared lib, no external deps beyond built-in node: modules). Phase 3 will invoke it as `node scripts/set-theme.js <name>`.

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | set-theme.js, postinstall.js | Yes | v26.0.0 | — |
| `~/.claude/fabulous-claude/config.json` | Theme resolution in postinstall.js | Yes (created by Phase 1) | — | Falls back to DEFAULT_THEME if missing |
| `~/.claude/settings.json` | spinnerVerbs target | Yes | — | Created from scratch if missing |
| `themes/cooking.json` | Already exists | Yes | — | — |
| `themes/space.json` | THEME-02 | No (must be created) | — | No fallback — must be created in Phase 2 |
| `themes/fantasy.json` | THEME-03 | No (must be created) | — | No fallback — must be created in Phase 2 |
| `scripts/set-theme.js` | CUSTOM-01, CUSTOM-02, Phase 3 | No (must be created) | — | No fallback — must be created in Phase 2 |

**Missing dependencies with no fallback:**
- `themes/space.json` — created in Phase 2 (THEME-02)
- `themes/fantasy.json` — created in Phase 2 (THEME-03)
- `scripts/set-theme.js` — created in Phase 2 (enables CUSTOM-01, CUSTOM-02, and Phase 3 slash commands)

**Missing dependencies with fallback:**
- None relevant.

---

## Validation Architecture

> `nyquist_validation: false` in `.planning/config.json` — section included for reference, not as a test gate.

Phase 2 validation is manual, consistent with Phase 1. No automated test framework required.

### Phase 2 Acceptance Tests (Manual)

| Test | Steps | Pass Condition |
|------|-------|----------------|
| space.json has 15+ verbs | `node -e "const t = require('./themes/space.json'); console.log(t.verbs.length)"` | `>= 12` (success criterion says "at least 12") |
| fantasy.json has 15+ verbs | `node -e "const t = require('./themes/fantasy.json'); console.log(t.verbs.length)"` | `>= 12` |
| set-theme.js switches to space | `node scripts/set-theme.js space` then read settings.json | `spinnerVerbs.verbs` matches space.json verbs |
| set-theme.js switches to custom theme | Add custom theme to config.json, then `node scripts/set-theme.js my-theme` | `spinnerVerbs.verbs` matches custom verbs |
| set-theme.js invalid theme error | `node scripts/set-theme.js nonexistent` | Exit code 1; stderr shows "Unknown theme"; stderr lists available themes |
| postinstall respects config.active | Run `node scripts/set-theme.js fantasy`, then `npm install` | After reinstall, settings.json still has fantasy verbs (not cooking) |
| config.json backward compat | Config file with only `{ "active": "cooking" }` (no customThemes) | set-theme.js and postinstall.js run without error |
| No new npm dependencies | `cat package.json` | `dependencies` key absent or empty |

---

## Security Domain

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V5 Input Validation | Yes | Theme name from argv: trim + non-empty check; verbs array: `Array.isArray` + `length > 0`; config.json: JSON.parse with try/catch |
| V4 Access Control | Partial | set-theme.js writes to user-owned `~/.claude/` — no privilege escalation |
| V2 Authentication | No | — |
| V6 Cryptography | No | — |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Malicious custom theme verbs (e.g., empty array) | Tampering | Guard: `Array.isArray(verbs) && verbs.length > 0` before writing to settings.json |
| config.json with unexpected schema (e.g., `verbs` not an array) | Tampering | Defensive reads with try/catch and type guards everywhere |
| set-theme.js process.argv injection | Tampering | Theme name is used only as a key/filename suffix; no eval, no shell exec, no template interpolation of the value |

---

## Sources

### Primary (HIGH confidence)

- `scripts/postinstall.js` (Phase 1 deliverable, live codebase) — atomicWrite, patchSettings, getPluginConfigPath, resolveTheme patterns [VERIFIED: Read tool 2026-05-17]
- `themes/cooking.json` (live codebase) — confirms JSON schema: `{ "name": string, "verbs": string[] }` [VERIFIED: Read tool 2026-05-17]
- `~/.claude/fabulous-claude/config.json` (live filesystem) — confirms current schema: `{ "active": "cooking" }` [VERIFIED: Bash 2026-05-17]
- `.planning/phases/01-scaffold-postinstall/01-02-SUMMARY.md` — confirms Phase 1 complete, postinstall idempotency gap documented (Pitfall 6), cooking verbs confirmed in new session [VERIFIED: Read tool 2026-05-17]
- `.planning/config.json` — confirms `nyquist_validation: false`, `commit_docs: true`, `mode: yolo` [VERIFIED: Bash 2026-05-17]
- `CLAUDE.md` — confirms Plain CommonJS, no TypeScript, no build step constraint [VERIFIED: Read tool 2026-05-17]
- `REQUIREMENTS.md` — THEME-01/02/03, CUSTOM-01/02 definitions [VERIFIED: Read tool 2026-05-17]

### Secondary (MEDIUM confidence)

- Phase 1 RESEARCH.md — spinnerVerbs schema, plugin.json constraints, atomic write rationale [CITED: .planning/phases/01-scaffold-postinstall/01-RESEARCH.md]

### Tertiary (LOW confidence)

- Proposed verb word lists for space.json and fantasy.json — content judgment, not verified against any external source [ASSUMED]

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — zero new dependencies; all patterns proven in Phase 1
- Architecture (config schema): HIGH — design is simple, additive, backward-compatible
- set-theme.js pattern: HIGH — direct derivation from existing postinstall.js with proven patterns
- Theme word content: LOW — proposed words are reasonable but user preference is unknown

**Research date:** 2026-05-17
**Valid until:** 2026-06-17 (Phase 2 is entirely internal; no external API changes expected)
