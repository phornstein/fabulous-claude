# Feature Research

**Domain:** Claude Code status-word theme plugin
**Researched:** 2026-05-17
**Confidence:** MEDIUM

> Confidence note: Claude Code's plugin API is well-documented in Context7/official sources (HIGH confidence for plugin mechanics). The status-word intercept mechanism is unconfirmed — no hook event in the documented set (`PreToolUse`, `PostToolUse`, `Stop`, `SubagentStop`, `SessionStart`, `SessionEnd`, `UserPromptSubmit`, `PreCompact`, `Notification`) explicitly exposes the "thinking status" word displayed during processing. This is the primary technical unknown; feature scope below assumes intercept is achievable and notes where feasibility affects features.

---

## Feature Landscape

### Table Stakes (Users Expect These)

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Bundled themes (cooking, space, fantasy) | Advertised as core value; users install for this | Low | Pure data — word lists in JSON/YAML |
| Theme switching via slash command (`/theme cooking`) | Power users expect in-session switching without editing files | Low | Slash command is a first-class Claude Code plugin primitive; `.md` file in `commands/` |
| Config file for active theme | Durable persistence across sessions | Low | `.claude/status-themes.json` or markdown frontmatter pattern (established Claude Code pattern) |
| Custom theme definition | Any user who outgrows bundled themes will want this | Low | Accept arbitrary word lists in config file |
| `npm install` / marketplace install | Standard distribution for Claude Code power users | Low | Both `npm` global install + `/plugin install name@claude-code-marketplace` are standard paths |
| Clear README: install, configure, use | Every published npm/marketplace package needs this | Low | Failure here is the most common reason plugins get ignored |
| Plugin manifest (`plugin.json`) with name, version, description | Required by Claude Code plugin system | Low | Documented required structure |

### Differentiators (Competitive Advantage)

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Curated, on-theme word lists (not obvious filler) | Quality word lists are the actual product — bad words kill the fun | Low | Effort investment, not code complexity |
| `/theme list` command | Discoverability; users don't remember theme names after install | Low | Simple slash command listing bundled + custom themes |
| `/theme random` command | Delight; surprises users; increases engagement | Low | Pick a random theme on session start |
| Theme preview in README (GIF or ASCII art) | Visual demo dramatically increases install rate for cosmetic tools | Low | Marketing asset, not code |
| `SessionStart` hook for auto-loading active theme | Ensures the right theme is active without user action each session | Low | `SessionStart` is a documented hook event |
| Sensible defaults (theme active immediately on install, no config required) | Zero-friction onboarding; user sees value before they configure anything | Low | Default to one bundled theme |
| Word count per theme visible in `/theme list` | Reduces user anxiety about repetitiveness | Low | Trivial to add to list command output |

### Anti-Features

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| GUI / web theme editor | Users think "would be cool" | Massively out of scope; no GUI surface in Claude Code plugins | Config file is the editor; good docs eliminate the need |
| Per-project theme | Power users want project-specific personality | Adds config resolution complexity (global vs local); out of scope for v1 | Single global active theme; plan hook in global config to override in v1.x |
| Community theme marketplace / sharing | Natural "what's next" request | Requires infrastructure (server, auth, moderation); kills shipping speed | Ship with great bundled themes; GitHub PRs for community contribution |
| Animated / sequential word playback | "Make it cycle in order, not random" | Requires stateful intercept; likely not possible given hook architecture | Random selection is simpler and may be the only option depending on intercept mechanism |
| Word frequency / weight tuning | "Show 'simmering' more than 'flambéing'" | Unnecessary complexity; nobody actually needs this | If word lists are large enough, statistical frequency matters less |
| Auto-detection of task type to pick theme | "Use space theme when writing TypeScript" | Requires semantic analysis in a hook; high LLM cost, slow, fragile | User controls theme; that's the product |

---

## MVP Definition

### Launch With (v1)

1. Plugin manifest (`plugin.json`) with name, version, description, keywords
2. Three bundled themes: cooking/culinary, space/sci-fi, fantasy/RPG — minimum 12 words each
3. Custom theme support via config file (`.claude/status-themes.json`)
4. `/theme [name]` slash command — switches active theme, persists to config
5. `/theme list` slash command — shows available themes (bundled + custom) with word count
6. `SessionStart` hook — reads active theme from config and loads it for the session
7. Status-word intercept mechanism (the core technical unknown — feasibility research required first)
8. README with: one-command install, 60-second quickstart, config reference, all bundled theme word lists
9. npm-publishable package + marketplace-compatible structure

### Add After Validation (v1.x)

1. `/theme random` — picks a random theme each session
2. Additional bundled themes based on user feedback (cooking sub-themes, cyberpunk, sports, etc.)
3. Per-project theme override (project-level config file)
4. Validation of custom theme word lists (warn if fewer than 5 words, detect duplicates)
5. Theme export/import — share a theme as a JSON snippet
6. `--preview` flag or command to see what the active theme looks like without switching

---

## Suggested Theme Word Lists

### Cooking/Culinary

Words and phrases inspired by kitchen labor — active, physical, sensory verbs that parallel cognitive work.

1. braising
2. simmering
3. whisking
4. folding
5. reducing
6. marinating
7. tempering
8. deglazing
9. blanching
10. emulsifying
11. caramelizing
12. rendering
13. proofing
14. seasoning

### Space/Sci-fi

Phrases that evoke mission control, starship operations, and science-fiction computation. Slightly longer phrases work here — they fit the genre's love of jargon.

1. calculating trajectory
2. scanning sector
3. engaging warp
4. initializing sensors
5. calibrating thrusters
6. running diagnostics
7. charging shields
8. decrypting signal
9. triangulating coordinates
10. compiling star charts
11. aligning deflectors
12. querying deep space
13. processing telemetry
14. stabilizing orbit

### Fantasy/RPG

Phrases from the vocabulary of divination, alchemy, and adventuring — slightly formal register, as if read from a spellbook.

1. consulting the oracle
2. casting runes
3. divining
4. scrying the ether
5. consulting the grimoire
6. attuning to the arcane
7. communing with spirits
8. reading the omens
9. drawing from the ley lines
10. deciphering ancient script
11. preparing the incantation
12. studying the constellation
13. invoking the familiar
14. seeking the vision

---

## Technical Notes for Feature Implementers

The following observations from Claude Code's official plugin API are directly relevant to feature implementation:

**Hook events available** (documented, HIGH confidence): `PreToolUse`, `PostToolUse`, `Stop`, `SubagentStop`, `SessionStart`, `SessionEnd`, `UserPromptSubmit`, `PreCompact`, `Notification`. None of these are documented as carrying or mutating the status-display word. The `Notification` hook is the most plausible candidate for intercept but requires feasibility verification.

**Slash commands** are `.md` files in the plugin's `commands/` directory — auto-discovered, no registration needed. This makes `/theme`, `/theme list`, etc. straightforward to implement.

**Config patterns**: The established Claude Code plugin config pattern is a markdown file with YAML frontmatter (e.g., `.claude/plugin-name.local.md`) or a JSON file (e.g., `.claude/settings.json`). Both are supported patterns. JSON is simpler for structured data like word lists.

**Distribution**: The Claude Code plugin marketplace uses `/plugin install name@claude-code-marketplace`. npm is also a valid distribution channel but is noted as deprecated for Claude Code itself. Plugin directory structure must match the documented layout (`plugin.json` in `.claude-plugin/`, commands in `commands/`, hooks in `hooks/hooks.json`).

**No GUI surface**: Claude Code plugins have no mechanism to render custom UI. All interaction is via slash commands and config files.

---

## Sources

- Context7 `/anthropics/claude-code` — Hook events, plugin structure, manifest format, slash command mechanics, environment variables, SessionStart hook: https://github.com/anthropics/claude-code/blob/main/plugins/plugin-dev/skills/hook-development/SKILL.md
- Context7 `/anthropics/claude-code` — Plugin manifest reference: https://github.com/anthropics/claude-code/blob/main/plugins/plugin-dev/skills/plugin-structure/references/manifest-reference.md
- Context7 `/anthropics/claude-code` — Plugin structure and directory layout: https://github.com/anthropics/claude-code/blob/main/plugins/plugin-dev/skills/plugin-structure/SKILL.md
- Context7 `/anthropics/claude-code` — Plugin install and marketplace: https://github.com/anthropics/claude-code/blob/main/plugins/plugin-dev/README.md
- Context7 `/anthropics/claude-code` — Hookify plugin (real-world plugin example): https://github.com/anthropics/claude-code/blob/main/plugins/hookify/README.md
- Context7 `/anthropics/claude-code` — Plugin settings patterns: https://github.com/anthropics/claude-code/blob/main/plugins/plugin-dev/skills/plugin-settings/SKILL.md
- Context7 `/websites/code_claude` — Slash command SDK docs: https://code.claude.com/docs/en/agent-sdk/slash-commands
- Context7 `/zebbern/claude-code-guide` — Hook event types and configuration: https://github.com/zebbern/claude-code-guide/blob/main/guides/CLAUDE.md

---

*Feature research for: Claude Code status-word theme plugin*
*Researched: 2026-05-17*
