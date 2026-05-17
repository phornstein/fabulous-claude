# Research Summary

**Project:** Fabulous Claude — Claude Code status-word theme plugin
**Domain:** Claude Code plugin (thinking-spinner verb customization)
**Researched:** 2026-05-17
**Confidence:** HIGH (core mechanism confirmed via official docs + local binary inspection + changelog)

---

## The Core Mechanism (Critical Finding)

**`spinnerVerbs` in `settings.json` is the right delivery surface — and it is confirmed real.**

The architecture agent concluded that spinner words are hardcoded in the binary with no override. That finding is **incorrect and superseded.** Direct inspection of the Claude Code v2.1.140 binary AND the official changelog both confirm that `spinnerVerbs` is a first-class settings key:

- Changelog entry: "Added customizable spinner verbs setting (`spinnerVerbs`)"
- Changelog fix entry: "Fixed teammate spinners not respecting custom `spinnerVerbs` from settings"
- Official settings docs: "`spinnerVerbs` allows customization of action verbs displayed in the spinner and turn duration messages"

The `spinnerVerbs` schema:

```json
{
  "spinnerVerbs": {
    "mode": "replace",
    "verbs": ["Simmering", "Braising", "Reducing", "Plating"]
  }
}
```

- `"mode": "replace"` — use only these verbs (remove all defaults)
- `"mode": "append"` — add these verbs to the existing default set

**Critical constraint on delivery:** A plugin's bundled `settings.json` only officially supports `agent` and `subagentStatusLine` keys. Unknown keys including `spinnerVerbs` are ignored by the plugin manifest loader. The plugin cannot auto-inject `spinnerVerbs` through the plugin manifest.

**Solution:** A `postinstall` npm script patches `~/.claude/settings.json` (or `$CLAUDE_CONFIG_DIR/settings.json`) at install time, writing the active theme's `spinnerVerbs` block. Theme switching is handled by a bundled Node.js script invoked via a SKILL.md slash command.

**What `statusLine` is (and is not):** The `statusLine` hook controls the bottom info bar (model name, context %, workspace). It does NOT control the rotating spinner verbs. The architecture agent's statusLine-based design was a valid fallback but is not necessary given that `spinnerVerbs` works.

---

## Recommended Stack

Plain JavaScript (CommonJS, ES2020) with zero build tooling. All official Anthropic plugins use plain JS — no TypeScript compile step, no bundler, zero install friction.

**Core technologies:**

- **`spinnerVerbs` in `settings.json`** — first-class official API for verb replacement; this is the entire interception mechanism
- **Node.js >=18 (system)** — needed only for the `postinstall` script and the `set-theme.js` script; Claude Code ships its own Node for runtime
- **Plain JavaScript (CommonJS)** — plugin logic and install script; matches all official plugin examples
- **`node:fs` / `node:path` / `node:os`** — built-ins for reading/writing `~/.claude/settings.json`; no third-party deps needed
- **npm** — standard distribution; `claude plugin install` pulls from npm; also supports GitHub source

**Package structure:**

```
fabulous-claude/
├── package.json                    # postinstall points to scripts/postinstall.js
├── .claude-plugin/
│   └── plugin.json                 # manifest: name, description, author
├── skills/
│   └── set-theme/
│       └── SKILL.md                # /fabulous-claude:set-theme <name>
├── themes/
│   ├── cooking.json
│   ├── space.json
│   ├── fantasy.json
│   └── default.json
└── scripts/
    ├── postinstall.js              # patches ~/.claude/settings.json on npm install
    └── set-theme.js               # called by slash command to switch theme
```

**What not to use:** TypeScript (no compile needed), `statusLine` as the primary delivery surface, MCP server (massive overkill), binary patching (out of scope).

---

## Table Stakes

Features users expect in v1:

- **Three bundled themes** (cooking, space, fantasy) — minimum 12 words each — this IS the product
- **Theme switching via slash command** (`/fabulous-claude:set-theme cooking`) — power users expect in-session switching without file editing
- **Active theme persistence** — durable across sessions via `~/.claude/fabulous-claude/config.json`
- **Custom theme support** — accept arbitrary word lists in the config file
- **`npm install` / marketplace install path** — standard Claude Code power-user distribution
- **Zero-friction onboarding** — theme active immediately on install, no config required before value is delivered
- **Clear README** — one-command install, 60-second quickstart, config reference, all word lists shown

**Should-have differentiators (v1 or close to it):**

- `/fabulous-claude:list` — shows bundled + custom themes with word counts
- `/fabulous-claude:random` — picks a random theme each session
- Curated, on-theme word lists with genuine flavor (quality of words is the entire UX)
- Theme preview in README (GIF or ASCII art) — visual demos dramatically increase install rate for cosmetic tools

**Defer to v1.x:**

- Per-project theme overrides (config resolution complexity)
- Community theme marketplace (requires infrastructure)
- Animated or sequential (non-random) word playback
- Auto-detection of task type to pick theme

---

## Watch Out For

**Pitfall 1: Plugin manifest cannot inject `spinnerVerbs` directly.**
Only `agent` and `subagentStatusLine` are supported in a plugin's bundled `settings.json`. Use a `postinstall` npm script to patch `~/.claude/settings.json` instead. This is the only reliable delivery path.

**Pitfall 2: Non-destructive settings.json merge is mandatory.**
Users likely already have content in `~/.claude/settings.json`. The install script must read, merge only the `spinnerVerbs` key, and write back. Never overwrite the file wholesale.

**Pitfall 3: Plugin directory structure mistakes cause silent failures.**
Only `plugin.json` lives in `.claude-plugin/`. All other files (`skills/`, `commands/`, hooks) must be at the plugin root. Putting commands inside `.claude-plugin/commands/` causes silent non-registration.

**Pitfall 4: npm publish missing files.**
Explicitly list `scripts/`, `themes/`, `skills/`, `.claude-plugin/` in the `files` field of `package.json`. Run `npm pack --dry-run` before every publish. Missing scripts are the most common reason plugins install silently and do nothing.

**Pitfall 5: Hook scripts that crash fall back silently.**
The `set-theme.js` and `postinstall.js` scripts must wrap all JSON.parse in try/catch, fall back to a default theme rather than crashing, and log clear errors to stderr. A hung or crashed script stalls Claude Code.

---

## Architecture Approach

The plugin's job is simple: write the right `spinnerVerbs` block to `~/.claude/settings.json` at install time, and provide a mechanism to switch which word list is written.

**Install-time flow:**
```
npm install fabulous-claude
  → scripts/postinstall.js runs
  → reads ~/.claude/fabulous-claude/config.json (or creates it with default theme)
  → reads themes/cooking.json (default)
  → patches ~/.claude/settings.json:
      { "spinnerVerbs": { "mode": "replace", "verbs": [...] } }
  → Claude Code picks up new words on next session
```

**Theme-switch flow:**
```
User types: /fabulous-claude:set-theme space
  → Claude Code injects SKILL.md prompt
  → Claude runs: node <package-path>/scripts/set-theme.js space
  → set-theme.js reads themes/space.json
  → patches ~/.claude/settings.json spinnerVerbs block
  → writes { "active": "space" } to ~/.claude/fabulous-claude/config.json
  → next Claude Code session uses space words
```

**Major components:**

1. `scripts/postinstall.js` — one-time setup; patches `~/.claude/settings.json` on npm install
2. `scripts/set-theme.js` — theme switcher; called by slash command; re-patches `settings.json`
3. `themes/*.json` — pure data; word lists per theme
4. `skills/set-theme/SKILL.md` — slash command definition; instructs Claude to invoke `set-theme.js` via Bash tool
5. `~/.claude/fabulous-claude/config.json` — persists active theme selection across sessions

**Correction vs. architecture agent:** The agent proposed using `statusLine` as the primary delivery surface. This was a reasonable fallback under the (incorrect) assumption that `spinnerVerbs` does not exist. Given `spinnerVerbs` is confirmed real, the statusLine approach is unnecessary. The statusLine architecture diagram should be disregarded in favor of the `spinnerVerbs`-based approach above. The architecture agent's patterns for non-destructive settings.json merge and slash command via Markdown instruction file remain valid.

---

## Suggested Theme Word Lists

### Cooking / Culinary

braising, simmering, whisking, folding, reducing, marinating, tempering, deglazing, blanching, emulsifying, caramelizing, rendering, proofing, seasoning

### Space / Sci-fi

calculating trajectory, scanning sector, engaging warp, initializing sensors, calibrating thrusters, running diagnostics, charging shields, decrypting signal, triangulating coordinates, compiling star charts, aligning deflectors, querying deep space, processing telemetry, stabilizing orbit

### Fantasy / RPG

consulting the oracle, casting runes, divining, scrying the ether, consulting the grimoire, attuning to the arcane, communing with spirits, reading the omens, drawing from the ley lines, deciphering ancient script, preparing the incantation, studying the constellation, invoking the familiar, seeking the vision

---

## Open Questions (Unresolved)

1. **Does `spinnerVerbs` take effect immediately or only on next Claude Code restart?** The changelog confirms it works, but activation latency is unknown. The slash command confirmation message should reflect whichever is true.

2. **What happens when `spinnerVerbs.verbs` is an empty array?** Does Claude Code fall back to defaults or show nothing? The install script must guard against writing an empty verbs list.

3. **Minimum Claude Code version for `spinnerVerbs`.** The changelog entries do not include a version number. Identify the exact version before publishing; document it in `plugin.json` and README.

4. **Does `spinnerVerbs` apply to teammate/subagent spinners?** The changelog fix entry confirms it does, but this should be verified in practice since it affects the UX pitch.

5. **`skills/` vs `commands/` format.** STACK.md recommends `skills/<name>/SKILL.md` (current preferred). PITFALLS.md references `commands/*.md` (legacy). Pick one — `SKILL.md` is recommended per official docs.

---

## Implications for Roadmap

### Phase 1: Package Scaffold + Postinstall Mechanism
**Rationale:** The entire product is one settings.json write. Proving the postinstall works — and that Claude Code picks up `spinnerVerbs` — is the only technical spike. Do this before any theme content.
**Delivers:** Installable npm package that writes `spinnerVerbs` to `settings.json` with the cooking theme on `npm install`. Immediately verifiable.
**Addresses:** npm install path, zero-friction onboarding, non-destructive merge
**Avoids:** Plugin manifest injection pitfall; settings.json overwrite pitfall

### Phase 2: Bundled Themes + Config Persistence
**Rationale:** Once the write mechanism is proven, ship all three themes and the config layer. Pure data + simple file I/O — low risk, high value.
**Delivers:** `themes/cooking.json`, `themes/space.json`, `themes/fantasy.json`; `set-theme.js` script; `~/.claude/fabulous-claude/config.json` for active theme tracking
**Avoids:** Config silent failure pitfall (wrap JSON.parse in try/catch from day one)

### Phase 3: Slash Command
**Rationale:** Theme switching is a key differentiator but requires theme files to exist first.
**Delivers:** `/fabulous-claude:set-theme <name>` via `SKILL.md`; graceful no-arg handling (list themes); confirmation message with sample words
**Avoids:** Slash command argument pitfall; scope confusion (install to global `~/.claude/commands/`)

### Phase 4: Polish + Publish
**Rationale:** Cosmetic and publishing concerns that don't block functionality.
**Delivers:** README with demo, `npm pack --dry-run` verified, `files` field confirmed, minimum Claude Code version documented, `/fabulous-claude:list` command
**Avoids:** npm publish missing files pitfall; version incompatibility pitfall

### Phase Ordering Rationale

Phase 1 must come first — proving `spinnerVerbs` works is the only real unknown. Phases 2 and 3 could technically be parallelized but theme data must exist before the slash command has anything to switch between. Phase 4 is last because polish doesn't block functionality.

### Research Flags

Phases needing deeper research during planning:
- **Phase 1:** Confirm exact Claude Code version that introduced `spinnerVerbs`; confirm whether changes take effect immediately or require session restart.

Phases with standard patterns (skip research):
- **Phase 2:** Pure data + file I/O. No research needed.
- **Phase 3:** SKILL.md slash commands are well-documented in official plugin examples.
- **Phase 4:** npm publish flow is fully documented.

---

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Core mechanism (`spinnerVerbs`) | HIGH | Confirmed in official changelog (two entries), official settings docs, and binary inspection |
| Stack | HIGH | Official docs + live filesystem inspection + existing plugin examples |
| Features | HIGH | Plugin mechanics well-documented; word lists are editorial judgment |
| Architecture | HIGH | Corrected from architecture agent's flawed finding; postinstall + set-theme.js pattern is straightforward |
| Pitfalls | HIGH | Well-documented plugin API constraints; the "spinnerVerbs not real" concern is resolved |

**Overall confidence: HIGH**

The single largest unknown at research time — whether the spinning words are customizable at all — is now resolved with HIGH confidence. The implementation path is clear.

### Gaps to Address

- **`spinnerVerbs` activation latency:** Test in Phase 1 before writing the slash command confirmation message.
- **Minimum Claude Code version:** Identify from changelog; add to plugin.json before publish.
- **Empty verbs array behavior:** Confirm fallback; add guard in `set-theme.js` and `postinstall.js`.

---

## Sources

### Primary (HIGH confidence)
- Official Claude Code settings docs — `spinnerVerbs` schema (`mode`/`verbs` fields)
- Official Claude Code changelog — `spinnerVerbs` introduction entry + teammate spinner fix entry
- Claude Code binary v2.1.140 (Mach-O arm64, 206 MB) — default word lists, settings schema strings
- `~/.claude/settings.json` (live) — confirms settings.json structure in use
- `~/.claude/hooks/gsd-statusline.js` (live) — confirms statusLine is the bottom bar, not the spinner
- Official plugin marketplace README at `~/.claude/plugins/marketplaces/claude-plugins-official/README.md`

### Secondary (MEDIUM confidence)
- Context7 `/websites/code_claude` — hook events, plugin structure, manifest format, slash commands
- Context7 `/ericbuess/claude-code-docs` — secondary confirmation of `spinnerVerbs` schema
- Context7 `/anthropics/claude-code` — plugin manifest reference, hook development SKILL.md
- Context7 `/zebbern/claude-code-guide` — hook event types

---

*Research completed: 2026-05-17*
*Ready for roadmap: yes*
