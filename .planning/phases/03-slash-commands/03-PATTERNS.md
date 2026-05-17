# Phase 3: Slash Commands - Pattern Map

**Mapped:** 2026-05-17
**Files analyzed:** 4 new/modified files
**Analogs found:** 4 / 4

---

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `commands/set-theme.md` | command (Markdown) | request-response | `/Users/phornstein/.claude/plugins/marketplaces/claude-plugins-official/plugins/commit-commands/commands/commit.md` | exact — bash inline execution + $ARGUMENTS pattern |
| `commands/list-themes.md` | command (Markdown) | request-response + file-I/O | `/Users/phornstein/.claude/plugins/marketplaces/claude-plugins-official/plugins/hookify/commands/list.md` | exact — Read/Glob listing with formatted table output |
| `scripts/list-themes.js` | utility script | file-I/O + transform | `scripts/set-theme.js` | exact — same role, same CommonJS conventions, same path resolution pattern |
| `package.json` | config | — | `package.json` (self) | self-modification — add `"commands/"` to `files` array |

---

## Pattern Assignments

### `commands/set-theme.md` (command, request-response)

**Primary analog:** `/Users/phornstein/.claude/plugins/marketplaces/claude-plugins-official/plugins/commit-commands/commands/commit.md`
**Secondary analog:** `/Users/phornstein/.claude/plugins/marketplaces/claude-plugins-official/plugins/example-plugin/commands/example-command.md`

**Frontmatter pattern** (commit.md lines 1-4):
```markdown
---
allowed-tools: Bash(git add:*), Bash(git status:*), Bash(git commit:*)
description: Create a git commit
---
```

Applied to set-theme — restrict to node only:
```markdown
---
description: Switch the active Fabulous Claude spinner theme
argument-hint: <theme-name>
allowed-tools: Bash(node:*)
---
```

**Inline bash execution pattern** (commit.md lines 8-10):
```markdown
- Current git status: !`git status`
- Current git diff (staged and unstaged changes): !`git diff HEAD`
- Current branch: !`git branch --show-current`
```

Applied to set-theme — invoke Node script with `${CLAUDE_PLUGIN_ROOT}` and `$ARGUMENTS`:
```markdown
!`node ${CLAUDE_PLUGIN_ROOT}/scripts/set-theme.js $ARGUMENTS`
```

**Argument substitution pattern** (example-command.md line 15):
```markdown
The user invoked this command with: $ARGUMENTS
```

**Empty-argument guard** (no analog in existing commands — derived from RESEARCH.md Pitfall 3):
```markdown
If no theme name was provided (empty $ARGUMENTS):
- Show usage: `/fabulous-claude:set-theme <theme-name>`
- Note that available themes can be listed with `/fabulous-claude:list-themes`
- Do not run the script
```

**Result-reporting pattern** (commit.md lines 14-17 — instruction prose after bash block):
```markdown
## Your task

Based on the above changes, create a single git commit.
```

Applied to set-theme — success/failure branching after bash block:
```markdown
If the script exited successfully:
- Tell the user: "Theme switched to '$ARGUMENTS'. Start a new Claude Code session to see your new spinner words."

If the script failed (error output present):
- Show the error message from the script output
- If the error mentions available themes, display them clearly
- Suggest: "Use `/fabulous-claude:list-themes` to see all available themes"
```

---

### `commands/list-themes.md` (command, request-response + file-I/O)

**Primary analog:** `/Users/phornstein/.claude/plugins/marketplaces/claude-plugins-official/plugins/hookify/commands/list.md`

**Frontmatter pattern** (hookify/list.md lines 1-3):
```markdown
---
description: List all configured hookify rules
allowed-tools: ["Glob", "Read", "Skill"]
---
```

Applied to list-themes — bash for config path resolution, Read for file content:
```markdown
---
description: List all available Fabulous Claude themes
allowed-tools: Bash(node:*), Read
---
```

**Numbered-steps structure** (hookify/list.md lines 14-46):
```markdown
## Steps

1. Use Glob tool to find all hookify rule files:
   ...
2. For each file found:
   - Use Read tool to read the file
   ...
3. Present results in a table:
```

Applied to list-themes — steps 1-5 matching the same structure pattern:
```markdown
Step 1 — Get the config path:
!`node -e "const o=require('os'),p=require('path'); console.log(p.join(process.env.CLAUDE_CONFIG_DIR||p.join(o.homedir(),'.claude'),'fabulous-claude','config.json'))"`

Step 2 — Read the config file at the path from Step 1 using the Read tool.
Note the "active" theme name and any "customThemes" entries.

Step 3 — Read the bundled theme files:
- @${CLAUDE_PLUGIN_ROOT}/themes/cooking.json
- @${CLAUDE_PLUGIN_ROOT}/themes/space.json
- @${CLAUDE_PLUGIN_ROOT}/themes/fantasy.json
```

**Formatted table output pattern** (hookify/list.md lines 27-34):
```markdown
| Name | Enabled | Event | Pattern | File |
|------|---------|-------|---------|------|
| warn-dangerous-rm | ✅ Yes | bash | rm\s+-rf | hookify.dangerous-rm.local.md |
```

Applied to list-themes:
```markdown
| Theme      | Type    | Verbs | Status   |
|------------|---------|-------|----------|
| cooking    | bundled | N     | [active] |
| space      | bundled | N     |          |
| fantasy    | bundled | N     |          |
```

**"No results" fallback pattern** (hookify/list.md lines 62-80):
```markdown
## If No Rules Found

If no hookify rules exist:
...
```

Applied to list-themes:
```markdown
If config.json does not exist:
- Show all three bundled themes
- Note: "No active theme configured — run `npm install` or `node scripts/postinstall.js` to initialize."
```

**Footer pattern** (hookify/list.md lines 54-59):
```markdown
To modify a rule: Edit the .local.md file directly
...
**Remember**: Changes take effect immediately - no restart needed
```

Applied to list-themes:
```markdown
Use `/fabulous-claude:set-theme <theme-name>` to switch themes.
```

---

### `scripts/list-themes.js` (utility script, file-I/O + transform)

**Primary analog:** `scripts/set-theme.js`

**File header and strict mode** (set-theme.js lines 1-4):
```javascript
// scripts/set-theme.js
// Switches the active theme: patches ~/.claude/settings.json and updates config.active.
// Invoked by Phase 3 slash commands: node scripts/set-theme.js <theme-name>
'use strict';
```

**Import pattern** (set-theme.js lines 6-9):
```javascript
const { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync, unlinkSync } = require('fs');
const { join, dirname } = require('path');
const { homedir } = require('os');
const { randomBytes } = require('crypto');
```

list-themes.js needs only a subset:
```javascript
const { readFileSync, existsSync } = require('fs');
const { join } = require('path');
const { homedir } = require('os');
```

**Constants block** (set-theme.js lines 11-12):
```javascript
const PLUGIN_NAME = 'fabulous-claude';
const BUNDLED_THEMES = ['cooking', 'space', 'fantasy'];
```

**Logging helpers** (set-theme.js lines 14-15):
```javascript
function log(msg) { process.stdout.write('[' + PLUGIN_NAME + '] ' + msg + '\n'); }
function err(msg) { process.stderr.write('[' + PLUGIN_NAME + '] ERROR: ' + msg + '\n'); }
```

**Path resolution helpers** (set-theme.js lines 17-21):
```javascript
function getClaudeConfigDir() {
  return process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude');
}
function getSettingsPath()     { return join(getClaudeConfigDir(), 'settings.json'); }
function getPluginConfigPath() { return join(getClaudeConfigDir(), PLUGIN_NAME, 'config.json'); }
```

list-themes.js copies `getClaudeConfigDir()` and `getPluginConfigPath()` verbatim; does not need `getSettingsPath()`.

**Config reader** (set-theme.js lines 70-79):
```javascript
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
```

list-themes.js copies this function verbatim.

**`__dirname`-relative theme path resolution** (set-theme.js lines 58-63):
```javascript
const themePath = join(__dirname, '..', 'themes', themeName + '.json');
if (existsSync(themePath)) {
  try {
    const data = JSON.parse(readFileSync(themePath, 'utf8'));
    if (Array.isArray(data.verbs) && data.verbs.length > 0) return data.verbs;
  } catch (e) {}
}
```

list-themes.js uses the same `join(__dirname, '..', 'themes', name + '.json')` pattern to locate bundled theme files.

**Custom themes enumeration** (set-theme.js lines 81-83):
```javascript
function listAvailableThemes(config) {
  return [...BUNDLED_THEMES, ...Object.keys(config.customThemes || {})];
}
```

list-themes.js expands this to include verb count and active marker per theme.

**`main()` + `process.stdout.write` output pattern** (set-theme.js lines 85-107):
```javascript
function main() {
  const themeName = (process.argv[2] || '').trim();
  if (!themeName) {
    err('Usage: node set-theme.js <theme-name>');
    process.exit(1);
  }
  // ... logic ...
  log('Theme switched to "' + themeName + '" (' + verbs.length + ' verbs). Start a new session to see changes.');
}

main();
```

list-themes.js uses the same `function main() { ... } main();` structure, outputs JSON to stdout for Claude to parse:
```javascript
process.stdout.write(JSON.stringify({ themes, activeTheme: config.active || null }) + '\n');
```

**Theme JSON structure** (themes/cooking.json lines 1-19):
```json
{
  "name": "cooking",
  "verbs": ["braising", "simmering", ...]
}
```

list-themes.js reads the `verbs` array length from each theme file using `data.verbs.length`.

---

### `package.json` (config, self-modification)

**Existing `files` array** (package.json lines 17-22):
```json
"files": [
  ".claude-plugin/",
  "themes/",
  "scripts/",
  "README.md"
]
```

Add `"commands/"` as the fifth entry — alphabetical order not required, but place it after `".claude-plugin/"` for logical grouping:
```json
"files": [
  ".claude-plugin/",
  "commands/",
  "themes/",
  "scripts/",
  "README.md"
]
```

No other fields in `package.json` are modified.

---

## Shared Patterns

### Inline Bash Execution Syntax
**Source:** `/Users/phornstein/.claude/plugins/marketplaces/claude-plugins-official/plugins/commit-commands/commands/commit.md` lines 8-11
**Apply to:** `commands/set-theme.md`, `commands/list-themes.md` (Step 1 config path resolution)
```markdown
!`<shell-command>`
```
Output of the command is included in Claude's context for the command to act on. The backtick-wrapped form (not code block) is what triggers execution.

### `${CLAUDE_PLUGIN_ROOT}` Path Variable
**Source:** Verified in `plugin-features-reference.md` (cited in RESEARCH.md sources)
**Apply to:** Both command files
```markdown
!`node ${CLAUDE_PLUGIN_ROOT}/scripts/set-theme.js $ARGUMENTS`
@${CLAUDE_PLUGIN_ROOT}/themes/cooking.json
```
Always use `${CLAUDE_PLUGIN_ROOT}` for paths to files inside the plugin. Never use `./` (resolves to user's project, not plugin directory).

### CommonJS `'use strict'` + `require` Pattern
**Source:** `scripts/set-theme.js` lines 1-9, `scripts/postinstall.js` lines 1-9
**Apply to:** `scripts/list-themes.js`
```javascript
'use strict';
const { readFileSync, existsSync } = require('fs');
const { join } = require('path');
const { homedir } = require('os');
```
No `import`/`export`. No TypeScript. No build step. CommonJS only.

### Path Resolution for User Config
**Source:** `scripts/set-theme.js` lines 17-21
**Apply to:** `scripts/list-themes.js`
```javascript
function getClaudeConfigDir() {
  return process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude');
}
function getPluginConfigPath() { return join(getClaudeConfigDir(), PLUGIN_NAME, 'config.json'); }
```
Always check `CLAUDE_CONFIG_DIR` env var before defaulting to `~/.claude`. This is the established project convention used in both existing scripts.

### Config Reader with Fallback
**Source:** `scripts/set-theme.js` lines 70-79
**Apply to:** `scripts/list-themes.js`
```javascript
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
```
Copy verbatim into list-themes.js.

### Allowed-Tools Frontmatter Restriction
**Source:** `/Users/phornstein/.claude/plugins/marketplaces/claude-plugins-official/plugins/commit-commands/commands/commit.md` line 2
**Apply to:** Both command files
```markdown
allowed-tools: Bash(node:*)
```
Use the narrowest tool restriction that works. `Bash(node:*)` pre-approves node execution without prompting the user on each invocation. Do not use `Bash(*)` (too broad).

---

## No Analog Found

All four files have analogs. No entries in this section.

---

## Metadata

**Analog search scope:** `scripts/` (local), `.claude/plugins/marketplaces/claude-plugins-official/plugins/` (official plugins)
**Files read:** 8 (set-theme.js, postinstall.js, package.json, cooking.json, example-command.md, hookify/list.md, commit.md, RESEARCH.md)
**Pattern extraction date:** 2026-05-17
