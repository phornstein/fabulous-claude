# Phase 1: Scaffold + Postinstall - Research

**Researched:** 2026-05-17
**Domain:** npm postinstall script + Claude Code `spinnerVerbs` settings injection
**Confidence:** HIGH

---

## Summary

Phase 1 proves the delivery mechanism end-to-end: an npm package whose `postinstall` script writes `spinnerVerbs` to `~/.claude/settings.json`. All prior domain research confirming `spinnerVerbs` as the correct API surface is fully applicable here — the research below goes deeper on the implementation specifics the planner needs.

The core mechanism is verified. `spinnerVerbs` is a first-class key in Claude Code settings since v2.1.23 (January 28, 2026). The JSON schema at SchemaStore confirms it requires an object with `mode` ("replace" | "append") and `verbs` (array of strings, **minimum 1 item**). Plugin-bundled `settings.json` cannot inject `spinnerVerbs` — only `agent` and `subagentStatusLine` are supported. A `postinstall` npm script is the only reliable delivery path.

The user's live `~/.claude/settings.json` already contains `statusLine`, `hooks`, and `theme` keys. Non-destructive merge is mandatory. Atomic write (write-to-temp + rename) is the correct pattern; both tmp dir and `~/.claude/` are on the same filesystem (device 16777232), so `fs.renameSync` is atomic on this machine. Node.js v26.0.0 is installed on the system, well above the minimum v18 requirement.

**Primary recommendation:** Build `scripts/postinstall.js` as a single-file CommonJS script using only `node:fs`, `node:path`, and `node:os` built-ins. Read existing `settings.json`, merge only the `spinnerVerbs` key, write atomically. Guard against: missing HOME, unparseable existing JSON, empty verbs array (schema requires minItems: 1).

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| CORE-01 | Plugin writes `spinnerVerbs` to `~/.claude/settings.json` during `npm install` (postinstall script), activating the default theme immediately | `spinnerVerbs` confirmed real since v2.1.23; `package.json` `scripts.postinstall` runs on `npm install`; delivery path verified |
| CORE-02 | Plugin reads the active theme from a config file (`~/.claude/fabulous-claude.json`) to determine which word list to write to `spinnerVerbs` | Config file pattern is standard; Phase 1 can hardcode cooking theme and create the config file with default as part of postinstall; full config support is Phase 2 |
| CORE-03 | Postinstall script performs a non-destructive merge — it does not overwrite unrelated keys in `settings.json` | Atomic read-merge-write pattern verified in Node.js against the real settings.json; `statusLine` preserved in test run |

</phase_requirements>

---

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Write `spinnerVerbs` to settings | npm postinstall script | — | Runs at install time in user's shell; only path plugin manifests don't support |
| Settings.json non-destructive merge | postinstall.js (Node.js) | — | Must be done in a script, not in the manifest |
| Default theme selection | postinstall.js | themes/ data files | Phase 1 hardcodes cooking; Phase 2 reads config |
| Config file creation | postinstall.js | — | Create `~/.claude/fabulous-claude/config.json` with default theme on first install |
| Plugin manifest | `.claude-plugin/plugin.json` | — | Required for `claude plugin install` discovery |
| Theme word data | `themes/cooking.json` | — | Pure JSON data; no logic |

---

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Node.js | >=18 (system v26.0.0 on this machine) | Postinstall script runtime | Ubiquitous; Claude Code itself requires Node 18+ |
| Plain JavaScript (CommonJS) | ES2020 | Plugin logic | All official Anthropic plugins use plain JS — no build step |
| `node:fs` | built-in | Read/write `settings.json` atomically | No third-party deps needed |
| `node:path` | built-in | Resolve settings file path cross-platform | Built-in |
| `node:os` | built-in | `os.homedir()` for `~` resolution | Built-in; safer than `$HOME` env var |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `node:crypto` | built-in | Generate random suffix for temp file name | Only for atomic write pattern |
| JSON | n/a | Theme data files | No parser dependency |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `node:fs` write-to-temp + rename | `write-file-atomic` npm package | Third-party dep adds install friction; built-in pattern is 5 lines of code |
| Plain CommonJS | TypeScript | No benefit for a config-patching script; adds compile step |
| JSON theme files | YAML | Adds `js-yaml` dependency; JSON requires no parser |

**Installation:**
```bash
# No install-time dependencies — the plugin itself has zero runtime deps
npm install
```

**Version verification (conducted 2026-05-17):**
```
node --version → v26.0.0     [VERIFIED: bash]
npm --version  → 11.12.1     [VERIFIED: bash]
```

---

## Architecture Patterns

### System Architecture Diagram

```
User runs: npm install -g fabulous-claude
                    |
                    v
         package.json: "postinstall": "node scripts/postinstall.js"
                    |
                    v
         scripts/postinstall.js
         ┌─────────────────────────────────────────────────┐
         │ 1. Resolve settings path                        │
         │    os.homedir() → ~/.claude/settings.json       │
         │    (or $CLAUDE_CONFIG_DIR/settings.json)        │
         │                                                 │
         │ 2. Read existing settings (or default to {})    │
         │    JSON.parse with try/catch on malformed JSON  │
         │                                                 │
         │ 3. Load default theme word list                 │
         │    require('./themes/cooking.json').verbs       │
         │                                                 │
         │ 4. Merge spinnerVerbs key only                  │
         │    settings.spinnerVerbs = {                    │
         │      mode: 'replace',                           │
         │      verbs: cookingVerbs   // minItems: 1       │
         │    }                                            │
         │    (statusLine, hooks, theme untouched)         │
         │                                                 │
         │ 5. Atomic write                                 │
         │    writeFileSync(tmp, JSON.stringify(...))      │
         │    renameSync(tmp, settingsPath)                │
         │                                                 │
         │ 6. Create config file (if not exists)           │
         │    ~/.claude/fabulous-claude/config.json        │
         │    { "active": "cooking" }                      │
         │                                                 │
         │ 7. Log success to stdout                        │
         └─────────────────────────────────────────────────┘
                    |
                    v
    ~/.claude/settings.json (updated — spinnerVerbs added)
                    |
                    v
    Next Claude Code session: new spinner verbs appear
```

### Recommended Project Structure

```
fabulous-claude/
├── package.json                    # name, version, scripts.postinstall, files
├── .claude-plugin/
│   └── plugin.json                 # { name, description, version, author }
├── themes/
│   ├── cooking.json                # { "name": "cooking", "verbs": [...] }
│   ├── space.json                  # Placeholder for Phase 2
│   └── fantasy.json                # Placeholder for Phase 2
└── scripts/
    └── postinstall.js              # Patches ~/.claude/settings.json on npm install
```

Note: `skills/` and `scripts/set-theme.js` are Phase 2-3 concerns. Phase 1 delivers only `postinstall.js` and one theme data file.

### Pattern 1: Non-Destructive Settings.json Merge

**What:** Read existing settings.json, set only the `spinnerVerbs` key, write back. All other keys (statusLine, hooks, theme, etc.) are untouched.

**When to use:** Always. The user's settings.json has `statusLine`, `hooks` (6 entries), and `theme` that must survive the install.

**Example:**
```javascript
// Source: verified against live ~/.claude/settings.json on 2026-05-17
const { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync } = require('fs');
const { join } = require('path');
const { homedir } = require('os');
const { randomBytes } = require('crypto');

function getSettingsPath() {
  const configDir = process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude');
  return join(configDir, 'settings.json');
}

function patchSettings(verbs) {
  const settingsPath = getSettingsPath();
  // Ensure .claude dir exists
  const dir = require('path').dirname(settingsPath);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });

  // Read existing (tolerate missing file or empty file)
  let settings = {};
  if (existsSync(settingsPath)) {
    const raw = readFileSync(settingsPath, 'utf8').trim();
    if (raw) {
      try {
        settings = JSON.parse(raw);
      } catch (e) {
        console.error('[fabulous-claude] WARNING: ~/.claude/settings.json is not valid JSON.');
        console.error('[fabulous-claude] Creating backup and proceeding with empty settings.');
        const backup = settingsPath + '.backup.' + Date.now();
        writeFileSync(backup, raw, 'utf8');
        settings = {};
      }
    }
  }

  // Non-destructive merge: only touch spinnerVerbs
  settings.spinnerVerbs = { mode: 'replace', verbs };

  // Atomic write: write temp, then rename (same filesystem → atomic on macOS/Linux)
  const tmp = settingsPath + '.tmp.' + randomBytes(4).toString('hex');
  writeFileSync(tmp, JSON.stringify(settings, null, 2) + '\n', 'utf8');
  renameSync(tmp, settingsPath);
}
```

### Pattern 2: Atomic File Write via Rename

**What:** Write new content to a temp file alongside the target, then use `fs.renameSync` to atomically replace the target. Prevents partial-write corruption.

**When to use:** Any time you write user config files. Critical for `settings.json` since Claude Code reads it on session start.

**Why this works:** `~/.claude/` and the temp file are on the same filesystem (device 16777232 on this machine — verified). `renameSync` on the same filesystem is an atomic kernel operation on macOS and Linux.

**Example:**
```javascript
// Source: verified pattern, tested against real settings.json 2026-05-17
const tmp = settingsPath + '.tmp.' + randomBytes(4).toString('hex');
try {
  writeFileSync(tmp, content, 'utf8');
  renameSync(tmp, settingsPath);
} catch (e) {
  // Clean up temp file if rename failed
  try { require('fs').unlinkSync(tmp); } catch {}
  throw e;
}
```

### Pattern 3: Config Directory Resolution

**What:** Resolve the Claude config directory via `$CLAUDE_CONFIG_DIR` (if set) or `~/.claude/` (default), using `os.homedir()` not `$HOME` env var.

**When to use:** Any script that reads or writes Claude config files.

**Example:**
```javascript
// Source: confirmed from binary strings inspection + official docs [VERIFIED]
function getClaudeConfigDir() {
  return process.env.CLAUDE_CONFIG_DIR || require('path').join(require('os').homedir(), '.claude');
}
```

**Why `os.homedir()` over `process.env.HOME`:** `os.homedir()` works on all platforms and in environments where `$HOME` may not be set. `process.env.HOME` is undefined on some Windows configurations and in certain Docker environments.

### Pattern 4: package.json for Claude Code Plugin

**What:** The `package.json` must declare `scripts.postinstall`, include the `files` array to ensure scripts and theme data are published, and carry a `.claude-plugin/plugin.json` manifest.

**When to use:** Phase 1 deliverable.

**Example:**
```json
{
  "name": "fabulous-claude",
  "version": "0.1.0",
  "description": "Themed spinner verbs for Claude Code",
  "license": "MIT",
  "engines": { "node": ">=18" },
  "scripts": {
    "postinstall": "node scripts/postinstall.js"
  },
  "files": [
    ".claude-plugin/",
    "themes/",
    "scripts/",
    "README.md"
  ]
}
```

**The `files` field is mandatory.** Without it, npm's default publish excludes directories that don't match standard patterns. `scripts/` and `.claude-plugin/` will be missing from the tarball.

### Pattern 5: plugin.json Manifest

**What:** The plugin manifest lives at `.claude-plugin/plugin.json`. Only `plugin.json` goes inside `.claude-plugin/` — all other directories (`skills/`, `themes/`, `scripts/`) must be at the plugin root.

**Example:**
```json
{
  "name": "fabulous-claude",
  "description": "Replace Claude's thinking spinner words with themed word sets (cooking, space, fantasy)",
  "version": "0.1.0",
  "author": {
    "name": "Parker Hornstein",
    "email": "parker.hornstein@gmail.com"
  }
}
```

### Anti-Patterns to Avoid

- **Putting scripts/ inside .claude-plugin/**: Only `plugin.json` goes in `.claude-plugin/`. Other files at the root.
- **`process.env.HOME` for home directory**: Use `os.homedir()` instead; more portable.
- **Wholesale settings.json overwrite**: Always read-merge-write, never write from scratch.
- **`JSON.parse` without try/catch**: Malformed settings.json should produce a helpful error + backup, not a crash that blocks install.
- **Empty verbs array**: Schema enforces `minItems: 1`. Postinstall must guard against this — fall back to at least one word rather than writing an invalid empty array.
- **Skipping the `files` field**: npm will silently exclude `scripts/` and `.claude-plugin/` from the tarball.
- **Writing to temp then cross-filesystem rename**: The temp file must be in the same directory as the target (`settingsPath + '.tmp.xxx'`), not in `/tmp`, to guarantee atomicity.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Atomic file write | Custom locking / backup scheme | `writeFileSync(tmp) + renameSync` | `rename` is atomic on same-filesystem on macOS/Linux; no third-party dep needed |
| JSON merge | Deep merge utility | Shallow spread `{ ...settings, spinnerVerbs: ... }` | `spinnerVerbs` is a top-level key; no deep merge needed |
| Home dir resolution | String parsing of `$HOME` | `os.homedir()` | Handles edge cases (Windows, Docker) automatically |

**Key insight:** The entire postinstall.js is ~60 lines. Resist adding abstractions — this script runs once at install time and its failure mode must be obvious.

---

## Common Pitfalls

### Pitfall 1: `spinnerVerbs` Not Taking Effect

**What goes wrong:** User runs `npm install`, postinstall succeeds, but spinner words don't change.

**Why it happens:** Two known causes:
1. **Requires new session**: `spinnerVerbs` is read at Claude Code session start. An already-running session won't pick up changes. This is unconfirmed via official docs but consistent with how all `settings.json` changes work.
2. **VSCode extension ignores it**: Issue #23764 (closed) reports `spinnerVerbs` is silently ignored in the VSCode extension. The terminal CLI (`claude`) respects it; the extension may not.

**How to avoid:** Postinstall success message should say "Start a new Claude Code terminal session to see your new spinner words." Do not promise immediate effect in the same session.

**Warning signs:** Postinstall logs success, settings.json has the `spinnerVerbs` key, but current session still shows old words — this is expected behavior, not a bug.

**Confidence:** MEDIUM — activation latency is [ASSUMED] based on how settings.json works generally. The CLAUDE.md open question "Does spinnerVerbs take effect immediately or requires session restart?" remains unverified via official documentation. Empirical test in Phase 1 is required.

### Pitfall 2: Empty Verbs Array

**What goes wrong:** If the theme JSON is empty or the verbs list is constructed incorrectly, postinstall writes `{ "verbs": [] }` which violates the JSON schema (`minItems: 1`). Claude Code's behavior with an empty array is unknown — it may fall back to defaults or error silently.

**Why it happens:** The cooking theme data file is read at postinstall time. A malformed `themes/cooking.json` or a logic error could produce an empty array.

**How to avoid:** Guard in postinstall.js:
```javascript
if (!Array.isArray(verbs) || verbs.length === 0) {
  console.error('[fabulous-claude] ERROR: Theme has no verbs. Postinstall aborted.');
  process.exit(1);  // Non-zero exit → npm prints install warning but doesn't block install
}
```
Note: exiting non-zero from postinstall causes npm to print a warning ("npm WARN lifecycle") but does NOT fail `npm install`. This is acceptable behavior — the package installs but the user sees the warning.

**Warning signs:** `themes/cooking.json` with empty `verbs` array; logic that constructs verb list from conditional code paths.

### Pitfall 3: Malformed Existing settings.json

**What goes wrong:** User has manually edited `~/.claude/settings.json` and introduced invalid JSON (trailing comma, comment, etc.). `JSON.parse` throws, postinstall crashes, and npm prints an alarming error.

**Why it happens:** Claude Code may tolerate certain non-standard JSON (JSONC / JSON with comments). The binary shows JSONC parsing strings. A user editing with a text editor may add comments. `JSON.parse` is strict.

**How to avoid:** Wrap `JSON.parse` in try/catch. On failure: write a backup, warn the user, and proceed with an empty object base (preserving no existing keys). This is a lossy recovery — but the alternative (crashing install) is worse. Log the backup file path.

**Warning signs:** `settings.json` that contains `//` comments or trailing commas.

### Pitfall 4: `npm install --ignore-scripts` Silences Postinstall

**What goes wrong:** The user runs `npm install -g fabulous-claude --ignore-scripts` (or has `ignore-scripts=true` in their `.npmrc`). The postinstall never runs. `spinnerVerbs` is never written. The package installs silently and does nothing.

**Why it happens:** `ignore-scripts` is a legitimate security practice. Some corporate npm configurations enforce it.

**How to avoid:** Document in README: if `spinnerVerbs` isn't active after install, run manually:
```bash
node $(npm root -g)/fabulous-claude/scripts/postinstall.js
```
Cannot detect this at postinstall time (postinstall doesn't run when --ignore-scripts is active).

**Warning signs:** No warning is possible. The package appears to install correctly.

**Confidence:** HIGH — this is documented npm behavior. [VERIFIED: npm docs]

### Pitfall 5: Plugin Manifest Keys (settings.json Only Supports Two Keys)

**What goes wrong:** Developer adds `spinnerVerbs` to the plugin's bundled `settings.json` (at plugin root), expecting Claude Code to inject it into user settings. Claude Code silently ignores unknown keys.

**Why it happens:** Intuitive assumption that plugin settings propagate to user settings.

**How to avoid:** The official docs state explicitly: "Currently, only the `agent` and `subagentStatusLine` keys are supported" in a plugin's `settings.json`. `spinnerVerbs` **must** go through postinstall. This is the architectural foundation of the entire plugin. [VERIFIED: code.claude.com/docs/en/plugins]

### Pitfall 6: Idempotency on Re-install

**What goes wrong:** User runs `npm install` twice (e.g., updating the package). The second run overwrites whatever theme was active (possibly set by a slash command in Phase 3) back to the default cooking theme.

**Why it happens:** Naive postinstall always writes the cooking theme regardless of existing config.

**How to avoid:** In Phase 1, postinstall always writes cooking (acceptable for a proof-of-concept). In Phase 2, when the config file exists, postinstall reads the active theme from config and writes that theme's verbs instead. Document this behavior gap for Phase 2. For Phase 1: this is a known limitation, not a bug.

---

## Code Examples

### Complete postinstall.js Skeleton

```javascript
// scripts/postinstall.js
// Source: pattern verified against live ~/.claude/settings.json, 2026-05-17
'use strict';

const { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync } = require('fs');
const { join, dirname } = require('path');
const { homedir } = require('os');
const { randomBytes } = require('crypto');

const PLUGIN_NAME = 'fabulous-claude';
const DEFAULT_THEME = 'cooking';

function log(msg) {
  process.stdout.write(`[${PLUGIN_NAME}] ${msg}\n`);
}

function err(msg) {
  process.stderr.write(`[${PLUGIN_NAME}] ${msg}\n`);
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

function loadThemeVerbs(themeName) {
  const themePath = join(__dirname, '..', 'themes', themeName + '.json');
  if (!existsSync(themePath)) {
    err(`Theme file not found: ${themePath}`);
    return null;
  }
  try {
    const data = JSON.parse(readFileSync(themePath, 'utf8'));
    if (!Array.isArray(data.verbs) || data.verbs.length === 0) {
      err(`Theme "${themeName}" has no verbs.`);
      return null;
    }
    return data.verbs;
  } catch (e) {
    err(`Failed to parse theme file: ${e.message}`);
    return null;
  }
}

function atomicWrite(filePath, content) {
  const tmp = filePath + '.tmp.' + randomBytes(4).toString('hex');
  try {
    mkdirSync(dirname(filePath), { recursive: true });
    writeFileSync(tmp, content, 'utf8');
    renameSync(tmp, filePath);
  } catch (e) {
    try { require('fs').unlinkSync(tmp); } catch {}
    throw e;
  }
}

function patchSettings(verbs) {
  const settingsPath = getSettingsPath();
  let settings = {};

  if (existsSync(settingsPath)) {
    const raw = readFileSync(settingsPath, 'utf8').trim();
    if (raw) {
      try {
        settings = JSON.parse(raw);
      } catch (e) {
        const backup = settingsPath + '.backup.' + Date.now();
        err(`settings.json is not valid JSON. Backing up to: ${backup}`);
        err(`Proceeding with empty settings — YOUR OTHER SETTINGS WILL BE PRESERVED ONLY IF BACKUP SUCCEEDS.`);
        writeFileSync(backup, raw, 'utf8');
        settings = {};
      }
    }
  }

  settings.spinnerVerbs = { mode: 'replace', verbs };
  atomicWrite(settingsPath, JSON.stringify(settings, null, 2) + '\n');
}

function ensurePluginConfig() {
  const configPath = getPluginConfigPath();
  if (!existsSync(configPath)) {
    atomicWrite(configPath, JSON.stringify({ active: DEFAULT_THEME }, null, 2) + '\n');
    log(`Created plugin config: ${configPath}`);
  }
}

function main() {
  const verbs = loadThemeVerbs(DEFAULT_THEME);
  if (!verbs) {
    err('Postinstall aborted — could not load theme verbs.');
    process.exit(1);
  }

  try {
    patchSettings(verbs);
    log(`spinnerVerbs written to settings.json (${verbs.length} cooking verbs)`);
    ensurePluginConfig();
    log('Start a new Claude Code terminal session to see your new spinner words.');
  } catch (e) {
    err(`Failed to patch settings.json: ${e.message}`);
    process.exit(1);
  }
}

main();
```

### themes/cooking.json

```json
{
  "name": "cooking",
  "verbs": [
    "braising",
    "simmering",
    "whisking",
    "folding",
    "reducing",
    "marinating",
    "tempering",
    "deglazing",
    "blanching",
    "emulsifying",
    "caramelizing",
    "rendering",
    "proofing",
    "seasoning"
  ]
}
```

### Verifying the install worked

```bash
# Check settings.json has spinnerVerbs
node -e "const s = require(require('os').homedir() + '/.claude/settings.json'); console.log(JSON.stringify(s.spinnerVerbs, null, 2));"
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `statusLine` hook for word display | `spinnerVerbs` in settings.json | v2.1.23, Jan 28 2026 | Direct control of the actual spinner words — cleaner API |
| Hardcoded spinner words in binary | `spinnerVerbs` setting | v2.1.23, Jan 28 2026 | Officially supported customization path |
| `commands/*.md` for slash commands | `skills/<name>/SKILL.md` | Ongoing preference shift | Both work; `skills/` is preferred for new plugins |

**Deprecated/outdated (in prior domain research):**
- `ARCHITECTURE.md` design: Used `statusLine` as primary surface — superseded; `spinnerVerbs` is correct.
- `PITFALLS.md` Pitfall 1: "Status Words Are Not a Hook-Addressable Surface" — technically correct (hooks can't intercept the spinner) but the `spinnerVerbs` setting resolves the underlying problem.

---

## Project Constraints (from CLAUDE.md)

| Directive | Category | Must Comply |
|-----------|----------|-------------|
| Plain CommonJS JS — no TypeScript, no build step | Stack | Yes — postinstall.js must be `.js`, no compilation |
| No build step, no TypeScript, no compilation | Stack | Yes — do not add tsc, esbuild, or any compiler |
| settings.json merge must be non-destructive | Correctness | Yes — preserve all existing keys |
| statusLine entry in settings.json must be preserved | Correctness | Yes — verified in test: `statusLine` survives merge |
| Config at `~/.claude/fabulous-claude/config.json` | Architecture | Yes — create this path in postinstall, not `~/.claude/fabulous-claude.json` |
| YOLO mode (auto-execute plans) | Workflow | Plans should be self-contained and safe to auto-execute |

---

## Open Questions

1. **Does `spinnerVerbs` take effect immediately (same session) or requires session restart?**
   - What we know: All `settings.json` changes are generally read at session start. No official documentation states activation timing. VSCode extension issue (#23764) suggests the extension may not pick it up at all.
   - What's unclear: Terminal CLI behavior specifically. The changelog says "customizable spinner verbs setting" but doesn't address timing.
   - Recommendation: Phase 1 success verification MUST include starting a new Claude Code session after install and observing the spinner. The postinstall log message should say "Start a new session to see your words" rather than "Active immediately."
   - **Confidence: LOW** — [ASSUMED] based on general settings.json read-on-startup behavior.

2. **What happens with an empty `verbs` array?**
   - What we know: JSON schema at SchemaStore enforces `minItems: 1` on the `verbs` array. Claude Code likely validates against this schema before applying the setting.
   - What's unclear: Exact behavior — does Claude Code silently fall back to defaults, show no spinner, or error? The guard in postinstall.js prevents writing an empty array, so this is moot in practice.
   - Recommendation: The postinstall guard (exit with error if verbs array is empty) is the right approach. Do not rely on Claude Code's handling of the invalid state.
   - **Confidence: HIGH** — schema constraint is [VERIFIED: schemastore.org].

3. **Does `claude plugin install fabulous-claude` run postinstall scripts?**
   - What we know: Official plugin docs describe a marketplace-based install that downloads and loads the plugin directory structure. npm `scripts.postinstall` is specific to `npm install`. The two mechanisms are different.
   - What's unclear: Whether `claude plugin install` invokes `npm install` under the hood for npm-sourced plugins, which would trigger postinstall.
   - Recommendation: Phase 1 should test BOTH `npm install -g fabulous-claude` and `claude plugin install fabulous-claude` paths. If `claude plugin install` does not run postinstall, the plugin must include setup instructions telling users to run postinstall manually, OR the plugin must use an alternative activation mechanism (e.g., a setup skill that writes `spinnerVerbs` when invoked).
   - **Confidence: LOW** — [ASSUMED]. The binary inspection showed npm install flag strings but no clear evidence that claude plugin install invokes npm.

4. **Minimum Claude Code version for `spinnerVerbs`?**
   - What we know: v2.1.23 introduced `spinnerVerbs`. [VERIFIED: multiple web sources, changelog tweet] The current version is 2.1.140.
   - What's unclear: Whether the `minimumVersion` field exists in `plugin.json` and how to specify it.
   - Recommendation: Document `"Requires Claude Code >= 2.1.23"` in README. Test on current version (2.1.140). In Phase 4, investigate `plugin.json` `minimumVersion` field before publish.
   - **Confidence: HIGH** for the version number; MEDIUM for how to enforce it in plugin manifest.

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | postinstall.js runtime | Yes | v26.0.0 | — |
| npm | Package manager / publish | Yes | 11.12.1 | — |
| `~/.claude/settings.json` | Merge target | Yes (exists, 3 keys) | — | Create from scratch if missing |
| `~/.claude/` directory | Config location | Yes | — | Create via `mkdirSync({ recursive: true })` |

**Live settings.json contents (verified 2026-05-17):**
```json
Keys: hooks (6 rules), statusLine, theme
Has spinnerVerbs: NO (will be added by postinstall)
```

**Missing dependencies with no fallback:** None — all required tools are available.

---

## Validation Architecture

> `nyquist_validation: false` in `.planning/config.json` — this section is included for planning reference only, not as a test gate requirement.

Phase 1 has no automated test framework requirement. Validation is manual:

### Phase 1 Acceptance Tests (Manual)

| Test | Steps | Pass Condition |
|------|-------|----------------|
| Postinstall runs on `npm install` | `cd fabulous-claude && npm install` | No npm error; output shows `[fabulous-claude]` log lines |
| spinnerVerbs written | `node -e "console.log(require('path').join(require('os').homedir(), '.claude/settings.json'))" \| xargs cat \| python3 -m json.tool` | `spinnerVerbs` key present with 14 cooking verbs |
| Non-destructive merge | Inspect settings.json after install | `statusLine`, `hooks`, and `theme` keys still present and unchanged |
| Config file created | `cat ~/.claude/fabulous-claude/config.json` | `{ "active": "cooking" }` |
| Idempotency | Run `npm install` a second time | Same result; no corruption; no duplicate keys |
| New session shows verbs | Start a new `claude` terminal session, wait for spinner | Cooking verbs appear (or question is answered: does it require restart?) |

### Wave 0 Gaps (if test framework were added)

No test framework is needed for Phase 1. If added:
- `test/postinstall.test.js` — unit test for `patchSettings()` against a temp file

---

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `spinnerVerbs` requires a new Claude Code session to take effect (not immediate) | Common Pitfalls #1, Open Questions #1 | Postinstall success message says wrong thing; low impact |
| A2 | `claude plugin install` does NOT run npm postinstall scripts | Open Questions #3 | Plugin install path delivers nothing; users must run postinstall manually; HIGH impact for Phase 4 |
| A3 | Claude Code validates `spinnerVerbs` against JSON schema (rejecting minItems: 0) | Common Pitfalls #2 | Empty array guard is unnecessary; low impact |

**A2 is the highest-risk assumption.** If `claude plugin install` does NOT invoke postinstall, the delivery mechanism only works for `npm install -g`, not for the marketplace install path. This could require a fallback (e.g., a `/fabulous-claude:setup` skill that runs the settings patch on demand). Empirical test in Phase 1 or Phase 4.

---

## Security Domain

> `security_enforcement` not explicitly disabled in config — included for completeness.

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V5 Input Validation | Yes (reading JSON files) | `JSON.parse` with try/catch; schema guard on verbs array |
| V6 Cryptography | No | — |
| V2 Authentication | No | — |
| V4 Access Control | Partial | Postinstall writes to `~/.claude/` — user-owned directory; no privilege escalation |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Postinstall script overwriting critical config | Tampering | Atomic write + non-destructive merge; backup on JSON parse failure |
| Malicious theme JSON injecting executable code | Tampering | Theme files contain only string arrays; no `eval`; `JSON.parse` is safe |
| npm supply chain (postinstall as attack vector) | Elevation of Privilege | Unavoidable for postinstall plugins; document clearly; keep script minimal |

**Supply chain note:** npm postinstall scripts run with user permissions on install. This is the standard delivery mechanism for Claude Code's own install. Users who set `--ignore-scripts` will not be affected (but will also not get the feature). The postinstall.js should be kept minimal and readable to allow user inspection.

---

## Sources

### Primary (HIGH confidence)

- `~/.claude/settings.json` (live inspection) — confirmed keys: hooks, statusLine, theme; no spinnerVerbs yet [VERIFIED: bash]
- `node -e "...merge test..."` (live Node.js execution) — confirmed atomic write + non-destructive merge works against real file [VERIFIED: bash]
- `~/.claude/plugins/marketplaces/claude-plugins-official/plugins/example-plugin/` — confirmed `.claude-plugin/` + `skills/` + `commands/` structure [VERIFIED: bash]
- `code.claude.com/docs/en/plugins` — confirmed plugin settings.json only supports `agent` and `subagentStatusLine`; `spinnerVerbs` must go through postinstall [VERIFIED: WebFetch]
- SchemaStore `claude-code-settings.json` schema — confirmed `spinnerVerbs` requires `mode` (enum: replace|append) and `verbs` (array of strings, minItems: 1) [VERIFIED: WebFetch]

### Secondary (MEDIUM confidence)

- X/Twitter post by @oikon48 citing Claude Code changelog — `spinnerVerbs` introduced in v2.1.23 [CITED: x.com/oikon48/status/2016693917216100529]
- lust.dev article on spinnerVerbs — confirmed `mode: replace|append` schema [CITED: lust.dev/2026/01/28/claude-code-custom-spinner-verbs/]
- GitHub issue #23764 — `spinnerVerbs` not working in VSCode extension (but may work in terminal) [CITED: github.com/anthropics/claude-code/issues/23764]
- GitHub issue #23347 — `spinnerVerbs` ignored on Linux (NixOS) — platform-specific bug, closed [CITED: github.com/anthropics/claude-code/issues/23347]

### Tertiary (LOW confidence)

- Claude Code binary strings grep — showed `spinnerVerbs` string present in v2.1.140 binary; cannot extract behavior from minified bundle [ASSUMED partial]

---

## Metadata

**Confidence breakdown:**
- Core mechanism (`spinnerVerbs`): HIGH — confirmed via schema + multiple sources + binary presence
- Non-destructive merge pattern: HIGH — tested in Node.js against live settings.json
- Package.json / plugin.json structure: HIGH — official docs + live plugin examples
- Activation timing (immediate vs. restart): LOW — unconfirmed, must be empirically tested in Phase 1
- `claude plugin install` runs postinstall: LOW — assumed NOT, must be tested

**Research date:** 2026-05-17
**Valid until:** 2026-06-17 (Claude Code releases frequently; re-verify plugin docs if more than 30 days old)
