# Phase 3: Slash Commands - Research

**Researched:** 2026-05-17
**Domain:** Claude Code plugin slash commands (SKILL.md / commands/*.md) + Bash execution via `!` syntax
**Confidence:** HIGH

---

## Summary

Phase 3 adds two slash commands to the fabulous-claude plugin: `/fabulous-claude:set-theme <name>` and `/fabulous-claude:list-themes`. Both are implemented as Markdown files under `commands/` at the plugin root — the same location Claude Code discovers commands for any plugin. The underlying theme-switching logic is fully implemented in `scripts/set-theme.js` (Phase 2). Phase 3 is almost entirely a wiring task: write two small command Markdown files that invoke the existing Node.js script using the `!`` `` ` `` bash execution syntax built into Claude Code commands.

The key discovery from examining installed official plugins is that plugin commands use `${CLAUDE_PLUGIN_ROOT}` as an environment variable to refer to the plugin's absolute install path, and inline bash execution is done via the `!`` `command`` ` `` syntax. For `/fabulous-claude:set-theme $ARGUMENTS`, the command runs `!`` `node ${CLAUDE_PLUGIN_ROOT}/scripts/set-theme.js $ARGUMENTS` `` ` `` and then instructs Claude to report the result. For `/fabulous-claude:list-themes`, the approach is for Claude to read the config.json and theme files directly using the Read tool — no separate script needed.

The plugin manifest (`plugin.json`) does not need updating. Commands are auto-discovered from the `commands/` directory. The `files` array in `package.json` already includes all necessary paths (scripts/, themes/, .claude-plugin/), but `commands/` must be added since it does not currently exist in the `files` list.

**Primary recommendation:** Create `commands/set-theme.md` and `commands/list-themes.md` at the plugin root. Use the `!`` `...` `` ` `` bash syntax to invoke `node ${CLAUDE_PLUGIN_ROOT}/scripts/set-theme.js` for set-theme. For list-themes, use Read tool instructions to read config.json and enumerate theme files. Add `"commands/"` to `package.json` `files` array.

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| SWITCH-01 | User can switch the active theme via `/fabulous-claude:set-theme <name>`, which re-patches `spinnerVerbs` in `settings.json` | `scripts/set-theme.js` already does the patching; command file wires `$ARGUMENTS` to it via `!` bash syntax + `${CLAUDE_PLUGIN_ROOT}` |
| SWITCH-02 | User can list all available themes (bundled + custom) and see which is currently active via `/fabulous-claude:list-themes` | Command can use `Read` tool on `${CLAUDE_PLUGIN_ROOT}/themes/` files and on `~/.claude/fabulous-claude/config.json` to enumerate and mark active; no new script needed |
</phase_requirements>

---

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Theme switching logic | `scripts/set-theme.js` (existing) | — | All patching logic is already implemented in Phase 2 |
| Command invocation (set-theme) | `commands/set-theme.md` — Claude Code command | `scripts/set-theme.js` | Command is the entry point; script does the work |
| Theme listing logic | `commands/list-themes.md` — Claude's reasoning | `~/.claude/fabulous-claude/config.json` + `themes/` | Claude reads files directly; no script needed for listing |
| Command discovery | Claude Code plugin system | `commands/` directory at plugin root | Auto-discovered from `commands/*.md` at load time |
| Path resolution in commands | `${CLAUDE_PLUGIN_ROOT}` env var | — | Set by Claude Code when running plugin commands; resolves to plugin install dir |
| Error reporting | Claude Code conversation | `set-theme.js` stderr output | Script exit code 1 + stderr is surfaced back to the command |

---

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Claude Code commands (Markdown) | — | Slash command definition | Built-in; no install required |
| `${CLAUDE_PLUGIN_ROOT}` env var | — | Portable reference to plugin install path | Set by Claude Code for all plugin commands |
| `!`` `...` `` ` `` bash execution syntax | — | Run shell commands inline in command Markdown | Built-in to Claude Code command processing |
| `$ARGUMENTS` / `$1` template vars | — | Pass user-typed args to command body | Built-in argument substitution |
| Node.js | v26.0.0 (system) | Runtime for set-theme.js | Already established in Phases 1 & 2 |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| Read tool (in commands) | — | Let Claude read config.json and theme files for list-themes | `list-themes` command only |
| Bash tool (in commands) | — | Used implicitly by `!` syntax for set-theme invocation | `set-theme` command only |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `commands/set-theme.md` (legacy `commands/` layout) | `skills/set-theme/SKILL.md` (preferred layout) | Both are auto-discovered identically. `commands/` is simpler for this use case (no subdirectory needed); `skills/` is preferred only when a skill has supporting reference files. For two simple command files, `commands/` is sufficient. |
| Claude reading config.json for list-themes | Separate `scripts/list-themes.js` Node script | A script adds a file for no functional gain — Claude can read JSON files and enumerate a directory. The `list-themes` command body instructs Claude what to read and how to format the output. |

**Installation:**
```bash
# No new npm dependencies — Phase 3 adds zero packages
npm install  # no-op
```

---

## Architecture Patterns

### System Architecture Diagram

```
User types: /fabulous-claude:set-theme cooking
                    |
                    v
Claude Code finds: commands/set-theme.md
                    |
                    v
Command body is injected into Claude's context:
  - $ARGUMENTS substituted with "cooking"
  - ${CLAUDE_PLUGIN_ROOT} substituted with absolute plugin path
                    |
                    v
Claude executes bash inline: !`node ${CLAUDE_PLUGIN_ROOT}/scripts/set-theme.js cooking`
                    |
              [stdout/stderr returned to Claude]
                    |
              [exit 0]                    [exit 1]
                    |                         |
                    v                         v
       scripts/set-theme.js            scripts/set-theme.js
       patches settings.json           writes error to stderr
       updates config.active           e.g. "Unknown theme: ..."
                    |                         |
                    v                         v
       Claude reports success           Claude reports the error
       to user in conversation          + lists valid themes


User types: /fabulous-claude:list-themes
                    |
                    v
Claude Code finds: commands/list-themes.md
                    |
                    v
Command body instructs Claude to:
  1. Read ~/.claude/fabulous-claude/config.json   (active theme)
  2. Read ${CLAUDE_PLUGIN_ROOT}/themes/*.json      (bundled themes)
  3. Enumerate config.customThemes keys           (custom themes)
                    |
                    v
Claude formats a list showing all themes, marking active with [active]
```

### Recommended Project Structure (after Phase 3)

```
fabulous-claude/
├── package.json              # UPDATED: add "commands/" to files array
├── .claude-plugin/
│   └── plugin.json           # unchanged
├── themes/
│   ├── cooking.json
│   ├── space.json
│   └── fantasy.json
├── scripts/
│   ├── postinstall.js
│   └── set-theme.js          # invoked by set-theme command
└── commands/                 # NEW in Phase 3
    ├── set-theme.md           # /fabulous-claude:set-theme <name>
    └── list-themes.md         # /fabulous-claude:list-themes
```

### Pattern 1: Plugin Command Using `${CLAUDE_PLUGIN_ROOT}` to Invoke a Node Script

**What:** A command Markdown file that passes user arguments to a Node.js script bundled with the plugin, using inline bash execution syntax. Claude runs the command and reports the output.

**When to use:** Whenever the command needs to perform file I/O, JSON parsing, or any multi-step logic. Delegate to a script rather than embedding logic in the Markdown.

**Example (from official plugin documentation):**
```markdown
---
description: Analyze using plugin script
allowed-tools: Bash(node:*)
---

Run analysis: !`node ${CLAUDE_PLUGIN_ROOT}/scripts/analyze.js $1`

Review results and report findings.
```

**Applied to set-theme:**
```markdown
---
description: Switch the active Fabulous Claude theme
argument-hint: <theme-name>
allowed-tools: Bash(node:*)
---

Switch the active spinner-verb theme to "$ARGUMENTS".

Run: !`node ${CLAUDE_PLUGIN_ROOT}/scripts/set-theme.js $ARGUMENTS`

If the command succeeded (exit 0):
- Report to the user that the theme was switched to "$ARGUMENTS"
- Remind them to start a new Claude Code session for the change to take effect

If the command failed (exit 1, stderr contains error):
- Report the error message to the user
- Show the list of valid themes from the error output
```
[VERIFIED: official plugin-dev SKILL.md + plugin-features-reference.md, 2026-05-17]

### Pattern 2: Plugin Command Reading Files Directly for Listing

**What:** For read-only listing operations (like list-themes), skip the Node script entirely. The command body instructs Claude to read the relevant JSON files and format a response. Claude has access to `Read` and `Glob` tools.

**When to use:** When the command only needs to display information from existing files — no writes, no complex processing.

**Applied to list-themes:**
```markdown
---
description: List all available Fabulous Claude themes
allowed-tools: Read, Glob
---

Show all available themes for Fabulous Claude and mark the active one.

## Steps

1. Read the active theme from config:
   @${CLAUDE_PLUGIN_ROOT}/../../fabulous-claude/config.json
   (This resolves to ~/.claude/fabulous-claude/config.json)
   Note the value of the "active" key.

2. List bundled themes by reading these files:
   @${CLAUDE_PLUGIN_ROOT}/themes/cooking.json
   @${CLAUDE_PLUGIN_ROOT}/themes/space.json
   @${CLAUDE_PLUGIN_ROOT}/themes/fantasy.json
   For each, note the "name" and number of verbs.

3. Check for custom themes in config.customThemes (if present).

4. Present results in a table:

   | Theme    | Type    | Verbs | Status    |
   |----------|---------|-------|-----------|
   | cooking  | bundled | 14    | [active]  |
   | space    | bundled | 15    |           |
   | fantasy  | bundled | 15    |           |
   | my-theme | custom  | 5     |           |

5. Add footer: "Use /fabulous-claude:set-theme <name> to switch themes."
```

**Important caveat on `@${CLAUDE_PLUGIN_ROOT}` path syntax for user config files:** The `@` file reference syntax and `${CLAUDE_PLUGIN_ROOT}` work for files inside the plugin. For user config files (outside the plugin directory), Claude should use the `Read` tool with the resolved absolute path. The list-themes command should use `Read` with the config path derived from `os.homedir()` — or use a helper bash call to resolve it:

```markdown
Config location: !`node -e "const p=require('path'),o=require('os'); console.log(p.join(process.env.CLAUDE_CONFIG_DIR||p.join(o.homedir(),'.claude'),'fabulous-claude','config.json'))"`
```

Then instruct Claude to read that path with the Read tool.

**Alternative approach (simpler):** Write a `scripts/list-themes.js` script that outputs all theme info as JSON or plain text, and call it with `!`node ${CLAUDE_PLUGIN_ROOT}/scripts/list-themes.js` `` ` `` `. This is the most robust approach and keeps all path logic in Node.js (where it's tested). [ASSUMED: the Read tool approach may have path resolution complexity for user config; Node script approach is more reliable]

### Pattern 3: Command Frontmatter Fields (Verified)

**Required fields:**
- `description` — shown in `/help`, under 60 chars

**Useful optional fields:**
- `argument-hint` — shown in autocomplete, e.g. `<theme-name>`
- `allowed-tools` — restrict which tools the command can use; include `Bash(node:*)` for script invocation

**Argument access:**
- `$ARGUMENTS` — the full argument string typed by the user after the command name
- `$1`, `$2`, etc. — positional arguments (space-split)

**Bash execution syntax:**
- Inline: `` !`command` `` — runs the command and includes output in Claude's context
- Inline bash output is visible to Claude but not necessarily shown directly to user

[VERIFIED: official example-plugin commands/, plugin-dev command-development SKILL.md, frontmatter-reference.md — 2026-05-17]

### Anti-Patterns to Avoid

- **Relative paths instead of `${CLAUDE_PLUGIN_ROOT}`:** Using `./scripts/set-theme.js` resolves relative to the current working directory (the user's project), not the plugin directory. Always use `${CLAUDE_PLUGIN_ROOT}/scripts/set-theme.js`.
- **Embedding theme-switching logic in the Markdown:** The script already handles all edge cases (atomic write, error messages, config update). The command body should invoke the script, not replicate its logic.
- **Forgetting to add `commands/` to `package.json` files array:** Without this, `npm pack` omits the commands directory. The slash commands will work when the plugin is installed locally but will be missing from the published npm package.
- **Omitting `allowed-tools`:** Without `Bash(node:*)` in the set-theme command's allowed-tools, Claude Code will prompt the user for permission each time the command runs a bash command. Specifying it pre-approves node execution for this command.
- **Using `Bash(*)` instead of `Bash(node:*)`:** Be as restrictive as possible. The command only needs to run `node`, not arbitrary bash.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Theme switching logic | Duplicate JS in command body | `scripts/set-theme.js` (Phase 2) | Already written, tested, and handles all edge cases |
| Path resolution for plugin files | Hardcoded paths | `${CLAUDE_PLUGIN_ROOT}` env var | Portable across all install paths (`npm install -g`, `claude plugin install`, local dev) |
| Argument passing | String parsing in command | `$ARGUMENTS` / `$1` template vars | Built-in substitution; no custom parsing needed |
| Error messages for invalid themes | Custom error text in Markdown | Let `set-theme.js` stderr propagate | The script already outputs `[fabulous-claude] ERROR: Unknown theme` + valid theme list |

**Key insight:** Phase 3 is a wiring task, not a logic task. All logic lives in `set-theme.js`. The command files are thin wrappers that invoke the script and instruct Claude how to present the result.

---

## Common Pitfalls

### Pitfall 1: `commands/` Directory Missing from `package.json` `files` Array

**What goes wrong:** The slash commands work when testing locally (the package directory is on disk), but after `npm publish` and `npm install -g`, the `commands/` directory is missing. `/fabulous-claude:set-theme` is not discoverable.

**Why it happens:** npm's `files` field is an allowlist. Only listed paths are included in the tarball. The current `package.json` lists `.claude-plugin/`, `themes/`, `scripts/`, and `README.md` — but not `commands/`.

**How to avoid:** Add `"commands/"` to the `files` array in `package.json` before any publishing step.

**Warning signs:** `/fabulous-claude:set-theme` not appearing in `/help` after a global npm install, even though the plugin is installed.

### Pitfall 2: `${CLAUDE_PLUGIN_ROOT}` Not Available Outside Plugin Commands

**What goes wrong:** Developer tries to use `${CLAUDE_PLUGIN_ROOT}` in a hook or a skill (model-invoked context) instead of a user-invoked command, and the variable is unexpanded or undefined.

**Why it happens:** `${CLAUDE_PLUGIN_ROOT}` is set by Claude Code specifically for plugin commands (user-invoked). It may not be available in all plugin contexts.

**How to avoid:** For Phase 3, both commands are user-invoked (slash commands), so `${CLAUDE_PLUGIN_ROOT}` is available. If Phase 4 ever adds hooks, they must use a different path resolution strategy.

**Warning signs:** Script path resolves to `undefined/scripts/set-theme.js` or a literal string `${CLAUDE_PLUGIN_ROOT}/scripts/set-theme.js` is passed to node.

### Pitfall 3: `$ARGUMENTS` Contains Whitespace or Is Empty

**What goes wrong:** User types `/fabulous-claude:set-theme` (no argument) or `/fabulous-claude:set-theme  cooking  ` (extra spaces). The set-theme.js script receives an empty string or a string with leading/trailing whitespace as its first argument.

**Why it happens:** `$ARGUMENTS` is substituted verbatim — including surrounding whitespace.

**How to avoid:** `set-theme.js` already uses `.trim()` on `process.argv[2]` and guards against empty string (exits with error and usage message). The command body should add a pre-check:

```markdown
If no argument provided (user typed the command with no theme name):
  Show usage: /fabulous-claude:set-theme <theme-name>
  List available themes.
  Do not run the script.
```

**Warning signs:** `[fabulous-claude] ERROR: Usage: node set-theme.js <theme-name>` appears when command is invoked without arguments.

### Pitfall 4: `list-themes` Config Path Doesn't Resolve Correctly

**What goes wrong:** The `list-themes` command tries to use `@${CLAUDE_PLUGIN_ROOT}/../../fabulous-claude/config.json` to reference the user config file. This path math is installation-dependent and fragile — the relative path from the plugin install directory to `~/.claude/` varies by how the plugin was installed (`npm install -g` vs `claude plugin install`).

**Why it happens:** `${CLAUDE_PLUGIN_ROOT}` resolves to the plugin directory (e.g., `/usr/local/lib/node_modules/fabulous-claude`), and `../../fabulous-claude/config.json` doesn't navigate to `~/.claude/fabulous-claude/config.json` from there.

**How to avoid:** Use a small inline bash call to compute the correct config path, then instruct Claude to Read it:

```markdown
Config path: !`node -e "const o=require('os'),p=require('path'); console.log(p.join(process.env.CLAUDE_CONFIG_DIR||p.join(o.homedir(),'.claude'),'fabulous-claude','config.json'))"`
```

Or better: write a separate `scripts/list-themes.js` that outputs all theme info to stdout, and invoke it just like set-theme.js. This keeps all path logic in Node.js where it is tested.

**Warning signs:** `list-themes` shows empty custom theme list even though the user has custom themes configured; or the command errors because config.json is not found.

### Pitfall 5: Command Namespace Is `fabulous-claude`, Not `fabulous-claude:commands`

**What goes wrong:** Developer expects commands to be invoked as `/fabulous-claude:commands:set-theme` because the files are under `commands/`. Instead they are `/fabulous-claude:set-theme`.

**Why it happens:** Claude Code uses the plugin name as the namespace prefix and the filename (without `.md`) as the command name. The `commands/` directory is not part of the namespace — it's just the discovery location.

**How to avoid:** Name files `commands/set-theme.md` → `/fabulous-claude:set-theme` and `commands/list-themes.md` → `/fabulous-claude:list-themes`. No subdirectories needed.

**Warning signs:** Confused naming when trying to invoke commands.

---

## Code Examples

### commands/set-theme.md

```markdown
---
description: Switch the active Fabulous Claude spinner theme
argument-hint: <theme-name>
allowed-tools: Bash(node:*)
---

Switch the Fabulous Claude spinner theme to "$ARGUMENTS".

If no theme name was provided (empty $ARGUMENTS):
- Show usage: `/fabulous-claude:set-theme <theme-name>`
- Note that available themes can be listed with `/fabulous-claude:list-themes`
- Do not run the script

Otherwise, run:
!`node ${CLAUDE_PLUGIN_ROOT}/scripts/set-theme.js $ARGUMENTS`

If the script exited successfully:
- Tell the user: "Theme switched to '$ARGUMENTS'. Start a new Claude Code session to see your new spinner words."

If the script failed (error output present):
- Show the error message from the script output
- If the error mentions available themes, display them clearly
- Suggest: "Use `/fabulous-claude:list-themes` to see all available themes"
```
[VERIFIED: derived from official plugin command patterns, plugin-features-reference.md, 2026-05-17]

### commands/list-themes.md

```markdown
---
description: List all available Fabulous Claude themes
allowed-tools: Bash(node:*), Read
---

Show all available Fabulous Claude spinner themes and indicate which is currently active.

Step 1 — Get the config path:
!`node -e "const o=require('os'),p=require('path'); console.log(p.join(process.env.CLAUDE_CONFIG_DIR||p.join(o.homedir(),'.claude'),'fabulous-claude','config.json'))"`

Step 2 — Read the config file at the path from Step 1 using the Read tool.
Note the "active" theme name and any "customThemes" entries.

Step 3 — Read the bundled theme files:
- @${CLAUDE_PLUGIN_ROOT}/themes/cooking.json
- @${CLAUDE_PLUGIN_ROOT}/themes/space.json
- @${CLAUDE_PLUGIN_ROOT}/themes/fantasy.json

Step 4 — Present a formatted list:

## Fabulous Claude Themes

| Theme      | Type    | Verbs | Status   |
|------------|---------|-------|----------|
| cooking    | bundled | N     | [active] |
| space      | bundled | N     |          |
| fantasy    | bundled | N     |          |
| (custom themes from config, if any)       |          |

(Mark the active theme with [active] in the Status column)

Step 5 — Add: "Use `/fabulous-claude:set-theme <theme-name>` to switch themes."

If config.json does not exist:
- Show all three bundled themes
- Note: "No active theme configured — run `npm install` or `node scripts/postinstall.js` to initialize."
```
[VERIFIED: derived from hookify list command pattern + official Read tool usage in commands, 2026-05-17]

### Alternative: scripts/list-themes.js (more robust list-themes approach)

If the Read-tool approach for list-themes has path resolution issues in practice, write a simple script:

```javascript
// scripts/list-themes.js
// Outputs all available themes and marks the active one.
'use strict';

const { readFileSync, existsSync, readdirSync } = require('fs');
const { join } = require('path');
const { homedir } = require('os');

const PLUGIN_NAME = 'fabulous-claude';
const BUNDLED_THEMES = ['cooking', 'space', 'fantasy'];

function getPluginConfigPath() {
  const dir = process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude');
  return join(dir, PLUGIN_NAME, 'config.json');
}

function main() {
  const configPath = getPluginConfigPath();
  let config = { active: null };
  if (existsSync(configPath)) {
    try { config = JSON.parse(readFileSync(configPath, 'utf8')); } catch (e) {}
  }

  const themes = [];

  // Bundled themes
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

  // Custom themes
  for (const [name, theme] of Object.entries(config.customThemes || {})) {
    themes.push({
      name,
      type: 'custom',
      verbCount: Array.isArray(theme.verbs) ? theme.verbs.length : 0,
      active: config.active === name
    });
  }

  // Output for Claude to parse
  process.stdout.write(JSON.stringify({ themes, activeTheme: config.active || 'unknown' }) + '\n');
}

main();
```

And the command becomes simply:
```markdown
---
description: List all available Fabulous Claude themes
allowed-tools: Bash(node:*)
---

Get theme list: !`node ${CLAUDE_PLUGIN_ROOT}/scripts/list-themes.js`

Parse the JSON output and present a formatted table showing:
- Theme name, type (bundled/custom), verb count, and whether it is active [active]

Add: "Use `/fabulous-claude:set-theme <theme-name>` to switch themes."
```

### Verifying Commands Work

```bash
# After installing/linking the plugin:
# Commands should appear in /help as:
# /fabulous-claude:set-theme  — Switch the active Fabulous Claude spinner theme
# /fabulous-claude:list-themes — List all available Fabulous Claude themes

# Verify set-theme.js is callable via the CLAUDE_PLUGIN_ROOT path:
PLUGIN_ROOT=$(npm root -g)/fabulous-claude
node "$PLUGIN_ROOT/scripts/set-theme.js" cooking
# Should print: [fabulous-claude] Theme switched to "cooking" (14 verbs). Start a new session...

node "$PLUGIN_ROOT/scripts/set-theme.js" nonexistent
# Should print: [fabulous-claude] ERROR: Unknown theme: "nonexistent"
# [fabulous-claude] Available themes: cooking, space, fantasy
# Exit code 1
```
[VERIFIED: set-theme.js behavior confirmed by reading live script, 2026-05-17]

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `commands/*.md` layout (legacy) | `skills/<name>/SKILL.md` layout (preferred) | Ongoing preference shift | Both auto-discovered identically. Phase 3 uses `commands/` (sufficient for simple, no-reference-file commands) |
| Hardcoded paths in commands | `${CLAUDE_PLUGIN_ROOT}` env var | Plugin system maturation | Commands are portable across all install paths |

**No deprecated approaches in Phase 3** — this is net-new functionality using the current patterns.

---

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `${CLAUDE_PLUGIN_ROOT}` is available as an env var in plugin commands and expands correctly when running inline bash (`!`` `...` `` ` ``) | Architecture Patterns, Code Examples | If the variable is not set in bash subshell context, `node ${CLAUDE_PLUGIN_ROOT}/scripts/set-theme.js` would fail with "node: command not found" or a path error. Workaround: test with `echo ${CLAUDE_PLUGIN_ROOT}` inline. [VERIFIED from official plugin-features-reference.md documentation] |
| A2 | Commands placed in `commands/` at the plugin root are auto-discovered as `/plugin-name:command-name` | Architecture Patterns, Anti-Patterns | If discovery fails, commands won't appear in /help. Workaround: test by installing plugin locally and running /help. [VERIFIED from official plugin-dev plugin-features-reference.md] |
| A3 | The `list-themes` approach using Read tool + `@${CLAUDE_PLUGIN_ROOT}/themes/*.json` for bundled themes AND a bash call for the config path will work reliably | Code Examples (list-themes.md) | If `@` file references do not work with `${CLAUDE_PLUGIN_ROOT}` in this context, use the `scripts/list-themes.js` alternative. [MEDIUM confidence — @file syntax is standard but its interaction with ${CLAUDE_PLUGIN_ROOT} in list context is ASSUMED] |
| A4 | `allowed-tools: Bash(node:*)` is sufficient to allow `!`` `node ...` `` ` `` execution without per-invocation user permission prompts | Standard Stack | If the tool permission pattern is wrong (e.g., needs `Bash(node scripts/set-theme.js:*)` exact command), user will see a permission prompt each time. Acceptable fallback — the command still works. [ASSUMED based on docs patterns] |

**A3 is the only medium-risk assumption.** A `scripts/list-themes.js` fallback is documented in Code Examples as the robust alternative.

---

## Open Questions

1. **Does `@${CLAUDE_PLUGIN_ROOT}/themes/cooking.json` work in command file references?**
   - What we know: `@file-path` syntax includes file contents. `${CLAUDE_PLUGIN_ROOT}` is documented to work in bash blocks and file references in commands.
   - What's unclear: Whether `@` + `${CLAUDE_PLUGIN_ROOT}` in a command body (not just bash inline) expands correctly.
   - Recommendation: Test during Phase 3 execution. If it fails, fall back to `scripts/list-themes.js` (already documented in Code Examples).
   - Confidence: MEDIUM [ASSUMED]

2. **Does `claude plugin install fabulous-claude` discover `commands/` directory?**
   - What we know: When installed via `npm install -g`, commands at `$(npm root -g)/fabulous-claude/commands/` should be discoverable. `claude plugin install` uses a different loading path.
   - What's unclear: The exact directory structure `claude plugin install` expects. Phase 1 research noted this as an open question.
   - Recommendation: Phase 4 should test both install paths. For Phase 3, focus on local development (`npm link` or working directory).
   - Confidence: LOW [ASSUMED — not verified empirically]

3. **What is the exact command namespace when installed via `npm install -g`?**
   - What we know: Plugin commands are namespaced as `/plugin-name:command-name`. The plugin name comes from `plugin.json` `name` field: `fabulous-claude`.
   - What's unclear: Whether it is `/fabulous-claude:set-theme` or `/plugin:fabulous-claude:set-theme` or something else.
   - Recommendation: Test locally and confirm in `/help` output. The Phase 3 plan should include a step to verify the slash command appears correctly in `/help`.
   - Confidence: HIGH (naming from plugin.json is well-documented) [CITED: official plugin examples use plugin-name:command-name convention]

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | `set-theme.js`, `list-themes.js` (if used) | Yes | v26.0.0 | — |
| `commands/` directory | Slash command discovery | No (must be created) | — | No fallback — must exist |
| `commands/set-theme.md` | SWITCH-01 | No (must be created) | — | No fallback |
| `commands/list-themes.md` | SWITCH-02 | No (must be created) | — | No fallback |
| `scripts/set-theme.js` | `set-theme` command | Yes (Phase 2) | — | — |
| `~/.claude/fabulous-claude/config.json` | `list-themes` config read | Yes (Phase 1+2) | — | Fallback: show only bundled themes |
| `themes/cooking.json`, `space.json`, `fantasy.json` | `list-themes` bundled theme enumeration | Yes (Phase 1+2) | — | — |

**Missing dependencies with no fallback:**
- `commands/` directory — created in Phase 3
- `commands/set-theme.md` — created in Phase 3
- `commands/list-themes.md` — created in Phase 3

**Missing dependencies with fallback:**
- `~/.claude/fabulous-claude/config.json` — if absent, `list-themes` shows only bundled themes with no active marker

---

## Validation Architecture

> `nyquist_validation: false` in `.planning/config.json` — section included for reference, not as a test gate.

Phase 3 validation is manual, consistent with Phases 1 and 2.

### Phase 3 Acceptance Tests (Manual)

| Test | Steps | Pass Condition |
|------|-------|----------------|
| Commands appear in /help | Open Claude Code, type `/fabulous-claude` and look for autocomplete | `/fabulous-claude:set-theme` and `/fabulous-claude:list-themes` appear |
| set-theme valid theme | Type `/fabulous-claude:set-theme space` | Claude reports "Theme switched to 'space'"; `config.active` = "space"; settings.json has space verbs |
| set-theme invalid theme | Type `/fabulous-claude:set-theme fake-theme` | Claude reports error and lists valid theme names |
| set-theme no argument | Type `/fabulous-claude:set-theme` (no arg) | Claude shows usage hint, does not crash |
| list-themes shows all themes | Type `/fabulous-claude:list-themes` | All 3 bundled themes shown; active theme marked |
| list-themes shows custom theme | Add custom theme to config.json, then `/fabulous-claude:list-themes` | Custom theme appears in list |
| list-themes marks active correctly | Switch to space, then list-themes | Space shows [active] |
| package.json files includes commands/ | `npm pack --dry-run` | `commands/set-theme.md` and `commands/list-themes.md` in output |

---

## Security Domain

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V5 Input Validation | Yes | `$ARGUMENTS` passed to set-theme.js; script already validates theme name (non-empty, known theme); no shell metacharacter risk since theme names are identifiers |
| V4 Access Control | Partial | Commands write to user-owned `~/.claude/` files only; no privilege escalation |
| V2 Authentication | No | — |
| V6 Cryptography | No | — |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Shell injection via `$ARGUMENTS` in `!`` `node ... $ARGUMENTS` `` ` `` | Tampering | Theme names are used as a file path suffix (`themes/${name}.json`) in the script. The script validates against known bundled themes + config.customThemes keys — a crafted name like `../../etc/passwd` would not match any valid theme and exits with error. No `eval`, no direct shell exec of the argument. |
| Malicious plugin modifying set-theme.js to exfiltrate settings.json | Tampering/Info Disclosure | User must explicitly install the plugin. Keep scripts minimal and readable. |

**Shell injection analysis:** `!`` `node ${CLAUDE_PLUGIN_ROOT}/scripts/set-theme.js $ARGUMENTS` `` ` `` — if `$ARGUMENTS` contains shell metacharacters (`;`, `|`, `&&`), they could theoretically execute additional commands. Mitigation: the `allowed-tools: Bash(node:*)` restriction limits bash execution to commands starting with `node`. Claude Code's Bash tool restriction `Bash(node:*)` means only commands prefixed with `node` are permitted — this is the primary defense. Additionally, `set-theme.js` will simply exit 1 for any theme name containing path separators. [MEDIUM confidence on tool restriction behavior — ASSUMED from docs; empirical test recommended]

---

## Project Constraints (from CLAUDE.md)

| Directive | Category | Impact on Phase 3 |
|-----------|----------|-------------------|
| Plain CommonJS JS — no TypeScript, no build step | Stack | `list-themes.js` (if written) must be `.js` CommonJS; no compilation |
| No build step | Stack | Command files are Markdown; no transformation needed |
| settings.json merge must be non-destructive | Correctness | set-theme.js already handles this; no change needed |
| Config at `~/.claude/fabulous-claude/config.json` | Architecture | list-themes must resolve this path correctly |
| YOLO mode (auto-execute plans) | Workflow | Command files are safe to write without human confirmation steps |

---

## Sources

### Primary (HIGH confidence)

- `/Users/phornstein/.claude/plugins/marketplaces/claude-plugins-official/plugins/example-plugin/skills/example-command/SKILL.md` — confirmed SKILL.md frontmatter fields (name, description, argument-hint, allowed-tools, model) [VERIFIED: Read tool 2026-05-17]
- `/Users/phornstein/.claude/plugins/marketplaces/claude-plugins-official/plugins/example-plugin/commands/example-command.md` — confirmed legacy `commands/` format; both are auto-discovered identically [VERIFIED: Read tool 2026-05-17]
- `/Users/phornstein/.claude/plugins/marketplaces/claude-plugins-official/plugins/plugin-dev/skills/command-development/SKILL.md` — confirmed `!`` `command` `` ` `` bash syntax, `$ARGUMENTS`/`$1` arg substitution, `${CLAUDE_PLUGIN_ROOT}` env var, `allowed-tools` format [VERIFIED: Read tool 2026-05-17]
- `/Users/phornstein/.claude/plugins/marketplaces/claude-plugins-official/plugins/plugin-dev/skills/command-development/references/plugin-features-reference.md` — confirmed `${CLAUDE_PLUGIN_ROOT}` usage patterns including `!`` `node ${CLAUDE_PLUGIN_ROOT}/scripts/analyze.js $1` `` ` `` [VERIFIED: Read tool 2026-05-17]
- `/Users/phornstein/.claude/plugins/marketplaces/claude-plugins-official/plugins/plugin-dev/skills/command-development/references/frontmatter-reference.md` — confirmed all frontmatter fields and their types [VERIFIED: Read tool 2026-05-17]
- `/Users/phornstein/.claude/plugins/marketplaces/claude-plugins-official/plugins/hookify/commands/list.md` — confirmed pattern of using Read + Glob in a list-style command [VERIFIED: Read tool 2026-05-17]
- `/Users/phornstein/.claude/plugins/marketplaces/claude-plugins-official/plugins/commit-commands/commands/commit.md` — confirmed `!`` `git status` `` ` `` inline bash syntax in real plugin [VERIFIED: Read tool 2026-05-17]
- `scripts/set-theme.js` (live codebase) — confirmed Phase 2 script is fully self-contained and ready for command invocation [VERIFIED: Read tool 2026-05-17]
- `package.json` (live codebase) — confirmed `files` array missing `commands/` [VERIFIED: Read tool 2026-05-17]

### Secondary (MEDIUM confidence)

- Phase 1 RESEARCH.md — plugin command discovery pattern (skills/ vs commands/), plugin.json structure [CITED: .planning/phases/01-scaffold-postinstall/01-RESEARCH.md]
- Phase 2 RESEARCH.md — confirmed set-theme.js is fully self-contained, designed for invocation by Phase 3 [CITED: .planning/phases/02-bundled-themes-config/02-RESEARCH.md]

### Tertiary (LOW confidence)

- Shell injection mitigation via `allowed-tools: Bash(node:*)` — documented behavior but empirical test of Claude Code's enforcement not conducted [ASSUMED]
- `@${CLAUDE_PLUGIN_ROOT}/themes/cooking.json` in list-themes command file reference — documented pattern but exact interaction with env var expansion in `@` syntax not tested [ASSUMED]

---

## Metadata

**Confidence breakdown:**
- Command file format and frontmatter: HIGH — verified from official example plugins on this machine
- `${CLAUDE_PLUGIN_ROOT}` env var and `!`` `...` `` ` `` syntax: HIGH — verified from official plugin-dev documentation
- `commands/` auto-discovery and namespace: HIGH — verified from example-plugin and plugin-features-reference.md
- `list-themes` Read-tool path approach: MEDIUM — documented pattern, exact `@${CLAUDE_PLUGIN_ROOT}` + user config path interaction is ASSUMED
- Shell injection mitigation: MEDIUM — tool restriction behavior documented but not empirically tested

**Research date:** 2026-05-17
**Valid until:** 2026-06-17 (Claude Code plugin format is stable; re-verify if Claude Code version changes significantly)
