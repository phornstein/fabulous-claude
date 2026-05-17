# Stack Research

**Domain:** Claude Code plugin (thinking-status word replacement)
**Researched:** 2026-05-17
**Confidence:** HIGH (official docs + local filesystem inspection + live binary inspection)

---

## Recommended Stack

### Core Technologies

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| Node.js | >=18 (system) | Plugin runtime | Claude Code ships its own Node; install scripts need a system Node for postinstall |
| Plain JavaScript (CommonJS) | ES2020 | Plugin logic + install script | All official Anthropic plugins use plain JS — no TypeScript compile step, no bundler, zero build friction |
| `settings.json` (`spinnerVerbs`) | Claude Code 2.x | Status word replacement | First-class official API; confirmed in official changelog and settings docs |
| Claude Code Plugin format | current | Packaging + slash command | Official extension mechanism; npm-distributable |

### Supporting Libraries

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `node:fs` / `node:path` / `node:os` | built-in | Read/write `~/.claude/settings.json` at install time | Install script only |
| `js-yaml` | ^4.1 | Parse YAML theme config (optional) | Only if supporting YAML theme files alongside JSON |
| None (for plugin runtime) | — | Theme JSON is read directly with `JSON.parse` | All theme logic is pure JS |

### Development Tools

| Tool | Purpose | Notes |
|------|---------|-------|
| npm (package manager) | Publish to registry, manage postinstall scripts | Standard; `claude plugin install` pulls from npm |
| Node.js (system, ≥18) | Run postinstall script that patches `~/.claude/settings.json` | Do NOT use Bun/Deno — must be portable to any user's machine |
| `package.json` `postinstall` script | Write `spinnerVerbs` into user's settings on `npm install` | The only reliable way to activate `spinnerVerbs` from an npm package |
| Markdown (`.md`) | Slash command definitions (`commands/*.md` or `skills/<name>/SKILL.md`) | No compilation needed |
| JSON | Theme definition files bundled in package | Simple, no parser dependency |

---

## Installation

```bash
# User install path (via Claude Code plugin system)
claude plugin install fabulous-claude

# Or via settings.json manual entry (npm-sourced)
# Add to ~/.claude/settings.json:
# {
#   "plugins": [{ "name": "fabulous-claude", "source": { "source": "npm", "package": "fabulous-claude" } }]
# }

# Development / local testing
npm install   # triggers postinstall which writes spinnerVerbs to ~/.claude/settings.json
```

---

## Alternatives Considered

| Category | Recommended | Alternative | Why Not |
|----------|-------------|-------------|---------|
| Interception mechanism | `spinnerVerbs` in `settings.json` | `statusLine` hook | `statusLine` controls the bottom status bar display, NOT the rotating thinking words. Different surface. |
| Interception mechanism | `spinnerVerbs` in `settings.json` | Binary patching / terminal interception | Explicitly ruled out by project constraints; binary is compiled Mach-O arm64, no source access |
| Interception mechanism | `spinnerVerbs` in `settings.json` | `PreToolUse`/`PostToolUse` hooks | These fire around tool calls, not during thinking/streaming — wrong lifecycle point |
| Build tooling | Plain JS | TypeScript + esbuild | Zero users need to compile to install a plugin; TypeScript adds friction for no benefit in a config-heavy package |
| Config format | JSON | YAML | JSON is simpler, requires no parser dep; YAML adds `js-yaml` dep for marginal readability benefit |
| Distribution | npm package | GitHub-only plugin | npm gives `npm install` fallback path and version pinning; GitHub is also valid but npm is more universally accessible |
| Slash command format | `skills/<name>/SKILL.md` | `commands/<name>.md` (legacy) | `SKILL.md` is the current preferred format per official docs and example plugins |

---

## What NOT to Use

| Approach | Reason |
|----------|--------|
| TypeScript + tsc/esbuild | No compilation needed; plain JS works and reduces install complexity |
| Binary patching or monkey-patching Claude's terminal renderer | Explicitly out of scope; Claude binary is compiled Mach-O arm64 |
| `statusLine` hook to replace thinking words | Wrong surface — `statusLine` controls the bottom info bar, NOT the rotating verb in the thinking spinner |
| Plugin `settings.json` to inject `spinnerVerbs` | Plugin-bundled `settings.json` only officially supports `agent` and `subagentStatusLine` keys; unknown keys are ignored |
| MCP server | Massive overkill for theme switching; `spinnerVerbs` is a static config value |
| Separate CLI tool (non-plugin) | Harder to discover; misses Claude Code's native plugin install and slash command integration |

---

## Key Finding: Status Word Interception

### The Mechanism: `spinnerVerbs` in `settings.json`

Claude Code displays rotating action verbs ("sussing", "pondering", "cooking") in its thinking spinner while processing a response. These words are rendered entirely inside the compiled Claude Code binary — they are NOT controlled by a hook that fires during generation.

**The official API is `spinnerVerbs`**, a first-class key in `~/.claude/settings.json`:

```json
{
  "spinnerVerbs": {
    "mode": "replace",
    "verbs": ["Simmering", "Braising", "Reducing", "Plating"]
  }
}
```

- `"mode": "replace"` — use ONLY these verbs (all defaults removed)
- `"mode": "append"` — add these verbs to the default set

**Confirmed sources:**
- Official changelog: "The `spinnerVerbs` setting allows for customizable spinner verbs."
- Official settings docs: "The `spinnerVerbs` setting allows customization of action verbs displayed in the spinner and turn duration messages."
- Changelog fix entry: "Fixed teammate spinners to respect custom `spinnerVerbs` from settings." (confirms it applies to subagents too)

### How the Plugin Delivers It

The **critical constraint**: a plugin's bundled `settings.json` only supports `agent` and `subagentStatusLine` keys — unknown keys including `spinnerVerbs` are ignored. The plugin cannot auto-inject `spinnerVerbs` through the plugin manifest.

**Solution**: A `postinstall` npm script that runs at `npm install` time and writes the active theme's `spinnerVerbs` to `~/.claude/settings.json` (or `CLAUDE_CONFIG_DIR/settings.json`).

```
install flow:
  npm install fabulous-claude
    → postinstall.js runs
    → reads ~/.claude/fabulous-claude/config.json (or creates default)
    → reads theme word list
    → patches ~/.claude/settings.json with { spinnerVerbs: { mode: "replace", verbs: [...] } }
    → Claude Code picks up new words on next session
```

**Theme switching via slash command**: The slash command (`/fabulous-claude:set-theme cooking`) is implemented as a `SKILL.md` that instructs Claude to run a Bash tool call which executes a bundled Node.js script that re-patches `settings.json` with the new theme's verbs. This is the only way to trigger settings changes from within a Claude Code session — there is no hook that can mutate `settings.json` at runtime without Bash.

### What `statusLine` Is (and Is Not)

The `statusLine` hook (`settings.json → statusLine → { type: "command", command: "..." }`) controls the bottom info bar in Claude Code (model name, context %, directory, etc.). It receives rich JSON including `effort.level` and `thinking.enabled` fields, but it does NOT control the rotating thinking verbs. Confirmed by reading the existing `gsd-statusline.js` implementation and official statusLine docs.

### Settings File Locations

| Scope | Path | Precedence |
|-------|------|------------|
| User (global) | `~/.claude/settings.json` or `$CLAUDE_CONFIG_DIR/settings.json` | Default; our postinstall target |
| Project (shared) | `.claude/settings.json` in project root | Overrides user |
| Project (local) | `.claude/settings.local.json` | Overrides project |

The plugin should write to the user-scope settings so `spinnerVerbs` applies across all sessions.

---

## npm Package Structure

```
fabulous-claude/
├── package.json                    ← name, version, scripts.postinstall
├── .claude-plugin/
│   └── plugin.json                 ← { name, description, author }
├── commands/
│   └── set-theme.md                ← slash command (legacy format, simple)
├── skills/
│   └── set-theme/
│       └── SKILL.md                ← preferred format for /fabulous-claude:set-theme
├── themes/
│   ├── cooking.json                ← { "name": "cooking", "verbs": [...] }
│   ├── space.json
│   ├── fantasy.json
│   └── default.json
├── scripts/
│   ├── postinstall.js              ← patches ~/.claude/settings.json on npm install
│   └── set-theme.js               ← called by slash command to switch theme
└── README.md
```

---

## Sources

- Official Claude Code docs (via Context7 `/websites/code_claude`): settings.json spinnerVerbs key, statusLine hook, plugin structure, hooks system, UserPromptExpansion, plugin marketplace npm sources
- Official changelog entries confirming `spinnerVerbs` release and teammate spinner fix
- Live inspection of `~/.claude/settings.json` (confirms `statusLine` hook shape)
- Live inspection of `~/.claude/hooks/gsd-statusline.js` (confirms statusLine is a bottom info bar, not thinking words)
- Live inspection of `~/.claude/plugins/marketplaces/claude-plugins-official/` (confirms plugin directory structure, plugin.json schema, commands/*.md format)
- Context7 `/ericbuess/claude-code-docs` (secondary confirmation of `spinnerVerbs` schema with `mode`/`verbs` fields)
- Official plugin marketplace README at `~/.claude/plugins/marketplaces/claude-plugins-official/README.md`

---

*Stack research for: Claude Code plugin (thinking-status word replacement)*
*Researched: 2026-05-17*
