# Requirements: Fabulous Claude

**Defined:** 2026-05-17
**Core Value:** Users see their own words — not Claude's defaults — while waiting for a response.

## v1 Requirements

### Core Mechanism

- [ ] **CORE-01**: Plugin writes `spinnerVerbs` to `~/.claude/settings.json` during `npm install` (postinstall script), activating the default theme immediately
- [ ] **CORE-02**: Plugin reads the active theme from a config file (`~/.claude/fabulous-claude.json`) to determine which word list to write to `spinnerVerbs`
- [ ] **CORE-03**: Postinstall script performs a non-destructive merge — it does not overwrite unrelated keys in `settings.json`

### Bundled Themes

- [ ] **THEME-01**: Plugin ships with a cooking/culinary theme (~15 words, e.g. "braising", "simmering", "whisking", "julienning")
- [ ] **THEME-02**: Plugin ships with a space/sci-fi theme (~15 words, e.g. "calculating trajectory", "scanning", "engaging warp")
- [ ] **THEME-03**: Plugin ships with a fantasy/RPG theme (~15 words, e.g. "consulting the oracle", "casting runes", "divining")

### Custom Themes

- [ ] **CUSTOM-01**: User can define custom themes in `~/.claude/fabulous-claude.json` with a name and arbitrary word list
- [ ] **CUSTOM-02**: Custom themes are available alongside bundled themes in the theme switcher

### Theme Switching

- [ ] **SWITCH-01**: User can switch the active theme via `/fabulous-claude:set-theme <name>` slash command, which re-patches `spinnerVerbs` in `settings.json`
- [ ] **SWITCH-02**: User can list all available themes (bundled + custom) and see which is currently active via `/fabulous-claude:list-themes` slash command

### Distribution & Setup

- [ ] **DIST-01**: Package is published to npm and installable with `npm install -g fabulous-claude`
- [ ] **DIST-02**: Package is installable as a Claude Code plugin via `claude plugin install fabulous-claude`
- [ ] **DOCS-01**: README documents installation, configuration (custom themes), and usage (slash commands) — setup achievable in under 5 minutes

## v2 Requirements

### Enhanced Customization

- **ENH-01**: `append` mode — add words to Claude's default list rather than replacing entirely
- **ENH-02**: Per-project theme overrides (project-level config alongside user-level)
- **ENH-03**: Random theme on each session start

### Developer Experience

- **DEV-01**: `/fabulous-claude:preview-theme <name>` shows the word list before activating
- **DEV-02**: Validation feedback when a custom theme JSON is malformed

## Out of Scope

| Feature | Reason |
|---------|--------|
| GUI / web theme editor | Config file is sufficient for v1; adds complexity with low return |
| Theme marketplace / community sharing | Beyond what ships in the package; keep v1 focused |
| CLI script (`node set-theme.js`) | Slash command covers the switching use case; two mechanisms redundant |
| Binary patching / terminal interception | `spinnerVerbs` is the official API; fragile approaches excluded |
| Windows support | Claude Code runs on macOS/Linux; defer Windows path handling to v2 |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| CORE-01 | Phase 1 — Scaffold + Postinstall | Pending |
| CORE-02 | Phase 1 — Scaffold + Postinstall | Pending |
| CORE-03 | Phase 1 — Scaffold + Postinstall | Pending |
| THEME-01 | Phase 2 — Bundled Themes + Config | Pending |
| THEME-02 | Phase 2 — Bundled Themes + Config | Pending |
| THEME-03 | Phase 2 — Bundled Themes + Config | Pending |
| CUSTOM-01 | Phase 2 — Bundled Themes + Config | Pending |
| CUSTOM-02 | Phase 2 — Bundled Themes + Config | Pending |
| SWITCH-01 | Phase 3 — Slash Commands | Complete |
| SWITCH-02 | Phase 3 — Slash Commands | Complete |
| DIST-01 | Phase 4 — Polish + Publish | Pending |
| DIST-02 | Phase 4 — Polish + Publish | Pending |
| DOCS-01 | Phase 4 — Polish + Publish | Pending |

**Coverage:**
- v1 requirements: 13 total
- Mapped to phases: 13
- Unmapped: 0 ✓

---
*Requirements defined: 2026-05-17*
*Last updated: 2026-05-17 after roadmap creation*
