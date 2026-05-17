# Architecture Research

**Domain:** Claude Code status-word theme plugin
**Researched:** 2026-05-17
**Confidence:** HIGH

Sources: direct inspection of Claude Code binary v2.1.140 (Mach-O arm64), live
`~/.claude/settings.json`, and the `gsd-statusline.js` hook already installed on this machine.
No WebSearch or WebFetch was used — all findings come from first-party artifacts on this system.

---

## How Status Words Work (Critical Finding)

### The thinking spinner words are hardcoded in the Claude Code binary

The rotating words displayed while Claude processes a request ("baking", "pondering",
"cooking", "wibbling", etc.) are string literals embedded in the Claude Code native binary
(`~/.local/share/claude/versions/2.1.140`, a Mach-O arm64 executable, 206 MB). Two distinct
word lists exist in the binary:

**List A (~80 words):** baking, beaming, booping, bouncing, brewing, bubbling, chasing,
churning, coalescing, conjuring, cooking, crafting, crunching, cuddling, dancing, discovering,
doodling, dreaming, enchanting, exploring, finding, foraging, forging, gathering, giggling,
gliding, greeting, growing, hatching, herding, honking, hopping, hugging, imagining, inventing,
jingling, juggling, jumping, kindling, knitting, launching, leaping, mapping, marinating,
meandering, mixing, moseying, munching, napping, nibbling, noodling, orbiting, painting,
percolating, petting, plotting, pondering, popping, prancing, puzzling, questing, riding,
roaming, rolling, sauteeing, scribbling, seeking, singing, skipping, sleeping, snacking,
sniffing, snuggling, soaring, sparking, spinning, splashing, sprouting, squishing, stargazing,
stirring, strolling, swimming, swinging, tickling, tinkering, toasting, tumbling, twirling,
waddling, wandering, watching, weaving, whistling, wibbling, wiggling, wishing, wobbling,
wondering, yawning

**List B (~105 words):** the above plus: dazzling, drifting, floating, fluttering, frolicking,
humming, purring, shimmying, zooming (and a few others — appears to be the "fuller" list used
for the extended spinner animation)

There is NO settings key, NO environment variable, NO config file field, and NO plugin hook
that influences which words the spinner displays or replaces them. Exhaustive search of the
binary for every plausible identifier (`thinkingWords`, `statusWords`, `vibeWords`,
`spinnerWords`, `thinkingVerbs`, `THINKING_WORDS`, etc.) found nothing. The words are hardcoded
in the rendering component.

### The `statusLine` API is the viable delivery surface

`statusLine` is one of eight official "shell settings" keys recognized by Claude Code
(confirmed from binary source strings):

```
["apiKeyHelper", "awsAuthRefresh", "awsCredentialExport", "fileSuggestion",
 "gcpAuthRefresh", "otelHeadersHelper", "proxyAuthHelper", "statusLine"]
```

`statusLine` configures a command that Claude Code invokes to render the persistent bottom
status bar displayed between conversation turns. The command receives a rich JSON object via
stdin and writes a rendered string to stdout. Claude Code displays that string as the status
bar.

This is what delivers the themed-words experience: instead of replacing the spinner, the plugin
cycles themed words in the status bar — visible during and between turns.

### The two surfaces are entirely separate

| Surface | What it is | Controllable? |
|---------|-----------|---------------|
| Thinking spinner | Rotating words shown while Claude streams a response | NO — binary-hardcoded |
| Status bar (`statusLine`) | Persistent bottom bar shown between turns | YES — official API |

No hook type (`PreToolUse`, `PostToolUse`, `Notification`, `Stop`, `SessionStart`,
`PreCompact`, `SubagentStop`) fires during the streaming/thinking phase. None has write access
to the spinner display. Hooks are lifecycle callbacks, not display middleware.

---

## Standard Architecture

### System Overview

```
npm install -g fabulous-claude
          │
          ▼
  bin/install.js (post-install)
  ┌─────────────────────────────────────────────────────┐
  │  1. Copy src/statusline.js → ~/.claude/hooks/       │
  │  2. Merge statusLine entry into ~/.claude/settings.json │
  │  3. Copy commands/fabulous-theme.md → ~/.claude/commands/ │
  │  4. Write default theme to ~/.claude/fabulous-theme.json │
  └─────────────────────────────────────────────────────┘
          │
          ▼ (per Claude Code session)

  Claude Code
  ┌─────────────────────────────────────────────────────┐
  │                                                     │
  │  [User prompt] ──→ Claude streaming response        │
  │                    ↑ spinner words (hardcoded,      │
  │                      NOT controllable)              │
  │                                                     │
  │  Status bar: polls statusLine command every ~N sec  │
  │                ↓                                    │
  │  JSON (session, model, context, workspace) → stdin  │
  └───────────────────────┬─────────────────────────────┘
                          │
                          ▼
           ~/.claude/hooks/fabulous-claude-status.js
           ┌────────────────────────────────────────┐
           │  1. Parse stdin JSON                   │
           │  2. Read ~/.claude/fabulous-theme.json │
           │  3. Select word from active theme      │
           │     (seed = Math.floor(Date.now()/3000)│
           │      → rotates every ~3 seconds)       │
           │  4. Write rendered string to stdout    │
           └────────────────────────────────────────┘
                          │
                          ▼
           "[cooking] sauteeing | claude-sonnet | myproject | [████░] 38%"
           (displayed as the bottom status bar)

  /fabulous-theme cooking  (slash command)
  ┌────────────────────────────────────────────────────┐
  │  ~/.claude/commands/fabulous-theme.md              │
  │  Instructs Claude to run:                          │
  │    node ~/.claude/hooks/fabulous-claude-config.js  │
  │         --set-theme <name>                         │
  │  which writes to ~/.claude/fabulous-theme.json     │
  └────────────────────────────────────────────────────┘
```

### Component Responsibilities

| Component | Responsibility | Communicates With |
|-----------|---------------|-------------------|
| `bin/install.js` | One-time setup: patch settings.json, copy files | `~/.claude/settings.json`, filesystem |
| `src/statusline.js` | Read theme config, select word, render status bar string | stdin (Claude Code), `~/.claude/fabulous-theme.json` |
| `src/themes/index.js` | Export bundled theme word lists | `statusline.js`, `config.js` |
| `src/config.js` | Read/write active theme selection to config file | `~/.claude/fabulous-theme.json` |
| `bin/fabulous-claude-config.js` | CLI: `--set-theme <name>`, `--list` | `~/.claude/fabulous-theme.json` |
| `commands/fabulous-theme.md` | Slash command template: instructs Claude to run config CLI | Bash (via Claude) |
| `~/.claude/fabulous-theme.json` | Persisted active theme + optional custom word lists | `statusline.js`, config CLI |

---

## Recommended Project Structure

```
fabulous-claude/
├── package.json              # name: "fabulous-claude", bin.fabulous-claude, postinstall
├── README.md
├── bin/
│   ├── install.js            # postinstall: patches settings.json, deploys hook + command
│   └── fabulous-claude.js    # CLI entry: fabulous-claude --set-theme cooking
├── src/
│   ├── statusline.js         # The statusLine hook (deployed to ~/.claude/hooks/)
│   ├── config.js             # Read/write ~/.claude/fabulous-theme.json
│   └── themes/
│       ├── index.js          # { cooking, space, fantasy } exports
│       ├── cooking.js        # ["sauteeing", "marinating", "simmering", ...]
│       ├── space.js          # ["orbiting", "warping", "launching", ...]
│       └── fantasy.js        # ["conjuring", "enchanting", "questing", ...]
├── commands/
│   └── fabulous-theme.md     # Slash command: /fabulous-theme <name>
└── test/
    ├── statusline.test.js    # Test word selection, rendering
    └── config.test.js        # Test theme read/write
```

### Deployment targets (after install)

```
~/.claude/
├── settings.json             # Patched: statusLine entry added/merged
├── hooks/
│   └── fabulous-claude-status.js   # Deployed copy of src/statusline.js
├── commands/
│   └── fabulous-theme.md    # Deployed copy of commands/fabulous-theme.md
└── fabulous-theme.json      # Active theme + optional custom words
```

---

## Architectural Patterns

### Pattern 1: statusLine as the display surface

**What:** Configure `~/.claude/settings.json` with a `statusLine` command. Claude Code invokes
this command each time it refreshes the status bar, passing a JSON object via stdin. The command
writes a rendered string to stdout.

**When:** This is the only official mechanism for custom text in Claude Code's display. Use it
as the primary delivery surface for themed words.

**Trade-offs:**
- Pro: Official API, no binary patching, survives Claude Code upgrades
- Pro: Rich context available (session, model, context window, workspace)
- Con: Does NOT replace the thinking spinner — it is a different UI surface (bottom bar)
- Con: Polling frequency determines how often the word rotates; must test in practice
- Con: Conflicts with any existing `statusLine` configuration (GSD, custom setups)

**Example `settings.json` entry:**
```json
{
  "statusLine": {
    "type": "command",
    "command": "node /Users/you/.claude/hooks/fabulous-claude-status.js"
  }
}
```

**Example hook stdout:**
```
[cooking] sauteeing | claude-sonnet-4-5 | myproject | [████░░░░░░] 38%
```

### Pattern 2: Time-seeded word rotation

**What:** Select the active word by seeding from `Math.floor(Date.now() / ROTATION_MS)`.
Since the statusLine command is re-polled on a timer, this produces visible word cycling
without any persistent state file.

**When:** Use as the default rotation strategy. Fall back to a tmp-file counter if the polling
interval turns out to be too slow for visible rotation.

**Trade-offs:**
- Pro: Stateless — no tmp files, no race conditions
- Con: All concurrent sessions show the same word (same time seed)
- Con: Rotation speed is tied to Claude Code's internal poll interval (unknown; needs empirical testing)

```javascript
function selectWord(words) {
  const ROTATION_MS = 3000; // rotate every 3 seconds
  const idx = Math.floor(Date.now() / ROTATION_MS) % words.length;
  return words[idx];
}
```

### Pattern 3: Non-destructive settings.json merge

**What:** The install script reads the existing `~/.claude/settings.json`, merges only the
`statusLine` key (preserving all other keys including hooks), and writes back. If `statusLine`
is already set, prompt the user or set a `fabulous.wrapStatusLine` flag to chain calls.

**When:** Always — never overwrite the user's settings.json wholesale.

**Trade-offs:**
- Pro: Safe for users who already have GSD or custom statusLine hooks
- Con: Chaining two statusLine commands requires a wrapper script

```javascript
// bin/install.js
const settings = JSON.parse(fs.readFileSync(settingsPath, 'utf8') || '{}');
if (settings.statusLine) {
  console.warn('WARNING: settings.json already has a statusLine entry.');
  console.warn('Fabulous Claude will not overwrite it automatically.');
  console.warn('See README for manual chaining instructions.');
  process.exit(1);
}
settings.statusLine = { type: 'command', command: `node ${hookPath}` };
fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2));
```

### Pattern 4: Slash command via Markdown instruction file

**What:** Place a `.md` file in `~/.claude/commands/fabulous-theme.md`. When the user types
`/fabulous-theme cooking`, Claude Code injects the file contents as a system prompt. The
Markdown instructs Claude to run the config CLI (`fabulous-claude --set-theme cooking`), which
writes the theme choice to `~/.claude/fabulous-theme.json`.

**When:** For theme switching during a session.

**Trade-offs:**
- Pro: Official slash command mechanism, no extra registration needed
- Con: Requires Claude to execute a Bash command — indirect (Claude must use the Bash tool)
- Con: Bash tool execution may be blocked in restricted environments

**Example `commands/fabulous-theme.md`:**
```markdown
The user wants to switch their Fabulous Claude theme to: $ARGUMENTS

Run this command to apply the change:
node ~/.claude/hooks/fabulous-claude-config.js --set-theme "$ARGUMENTS"

Then confirm: "Theme switched to [name]. Words like [word1], [word2] will appear in your status bar."
```

---

## Data Flow

```
User types: /fabulous-theme cooking
        │
        ▼
Claude Code injects fabulous-theme.md system prompt
        │
        ▼
Claude runs: node ~/.claude/hooks/fabulous-claude-config.js --set-theme cooking
        │
        ▼
~/.claude/fabulous-theme.json  ←── writes: { "active": "cooking" }
        │
        ▼ (next statusLine poll)
fabulous-claude-status.js reads fabulous-theme.json
        │
        ▼
Loads cooking theme words: ["sauteeing", "marinating", "simmering", ...]
        │
        ▼
Selects word by time seed: "simmering"
        │
        ▼
Writes to stdout: "[cooking] simmering | claude-sonnet-4-5 | myproject | [████░] 38%"
        │
        ▼
Claude Code displays this as the status bar
```

---

## Integration Points

### settings.json (required)

`~/.claude/settings.json` is the global Claude Code configuration file. The `statusLine`
object with `type: "command"` and a `command` string is the integration point. Claude Code
executes this command, passes JSON via stdin, and displays the stdout string as the status bar.

**Scope levels:**
- `~/.claude/settings.json` — global (all sessions, all projects)
- `<project>/.claude/settings.local.json` — project-local (observed in the wild on this machine)

For a theme plugin, global scope is appropriate.

**Existing conflict risk:** HIGH for users who already use GSD (which sets `statusLine` in this
very file). The plugin must handle this case explicitly.

### Hook input JSON (confirmed schema from binary v2.1.140)

```json
{
  "session_id": "string",
  "session_name": "string",
  "transcript_path": "string",
  "cwd": "string",
  "model": {
    "id": "string",
    "display_name": "string"
  },
  "workspace": {
    "current_dir": "string",
    "project_dir": "string",
    "added_dirs": ["string"],
    "git_worktree": "string"
  },
  "version": "string",
  "output_style": { "name": "string" },
  "context_window": {
    "total_input_tokens": "number",
    "total_output_tokens": "number",
    "context_window_size": "number",
    "current_usage": { "input_tokens": "number", "output_tokens": "number" } ,
    "used_percentage": "number | null",
    "remaining_percentage": "number | null"
  },
  "effort": { "level": "low | medium | high | xhigh | max" },
  "thinking": { "enabled": "boolean" },
  "rate_limits": {
    "five_hour": { "used_percentage": "number", "resets_at": "number" },
    "seven_day": { "used_percentage": "number", "resets_at": "number" }
  },
  "vim": { "mode": "INSERT | NORMAL | VISUAL | VISUAL LINE" },
  "agent": { "name": "string", "type": "string" },
  "worktree": { "name": "string", "path": "string", "branch": "string" }
}
```

### Slash commands directory

- Global: `~/.claude/commands/<name>.md`
- Project: `<project>/.claude/commands/<name>.md`

Files are plain Markdown. The filename (without `.md`) becomes the slash command name.
`$ARGUMENTS` is substituted with anything the user types after the command name.

### Config file

`~/.claude/fabulous-theme.json` (proposed location, consistent with Claude Code's config dir):

```json
{
  "active": "cooking",
  "themes": {
    "custom": ["word1", "word2", "word3"]
  }
}
```

---

## Open Questions

1. **StatusLine polling frequency.** How often does Claude Code re-invoke the statusLine
   command during an active response? If only at turn boundaries (not mid-stream), word
   rotation will not be visible while Claude is thinking — significantly reducing the UX
   value. This must be tested empirically in Phase 1.

2. **"Active vs. idle" detection.** The stdin JSON includes `"thinking": { "enabled": boolean }`
   which means "extended thinking mode is on," not "currently generating." There is no field
   indicating whether Claude is mid-response or waiting for user input. The plugin cannot
   distinguish these states from the statusLine hook.

3. **GSD conflict resolution.** The user who requested this plugin already has GSD's
   `gsd-statusline.js` set as their `statusLine`. The plugin must document a chaining/wrapping
   strategy clearly. One approach: fabulous-claude becomes a "module" that GSD-statusline.js
   can import (a library call rather than a standalone command), so GSD users can opt in by
   editing their existing hook.

4. **Uninstall.** The post-install script patches `settings.json`. An uninstall command
   (`fabulous-claude --uninstall`) must cleanly remove the `statusLine` entry and deployed
   files without corrupting the rest of settings.json.

---

## Sources

- Claude Code binary v2.1.140 (`~/.local/share/claude/versions/2.1.140`, Mach-O arm64,
  206 MB) — inspected via `strings` to extract word lists, settings schema documentation,
  and internal variable names
- `~/.claude/settings.json` — live configuration showing `statusLine` in use
- `~/.claude/hooks/gsd-statusline.js` — working reference implementation of a statusLine hook,
  demonstrating stdin JSON structure and stdout rendering patterns
- Binary string: `sA7=["apiKeyHelper","awsAuthRefresh","awsCredentialExport","fileSuggestion","gcpAuthRefresh","otelHeadersHelper","proxyAuthHelper","statusLine"]` — confirms statusLine as an official shell settings key
- Binary documentation string for statusLine input schema (full JSON schema with comments,
  embedded in the binary for the `statusline-setup` agent)

---

*Architecture research for: Claude Code status-word theme plugin*
*Researched: 2026-05-17*
