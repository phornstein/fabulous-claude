# Roadmap: Fabulous Claude

## Overview

Four phases deliver a working npm-publishable Claude Code plugin. Phase 1 proves the core write mechanism end-to-end. Phase 2 ships the themed word lists and config persistence. Phase 3 adds slash commands for in-session switching. Phase 4 publishes to npm and documents everything.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Scaffold + Postinstall** - Prove spinnerVerbs writes end-to-end on npm install
- [x] **Phase 2: Bundled Themes + Config** - Ship all three word lists and active-theme persistence
- [x] **Phase 3: Slash Commands** - /set-theme and /list-themes via SKILL.md
- [ ] **Phase 4: Polish + Publish** - README demo, npm pack verification, plugin manifest, npm publish

## Phase Details

### Phase 1: Scaffold + Postinstall
**Goal**: An installable npm package that writes spinnerVerbs to ~/.claude/settings.json on npm install, proving the delivery mechanism works before any theme content is built
**Depends on**: Nothing (first phase)
**Requirements**: CORE-01, CORE-02, CORE-03
**Success Criteria** (what must be TRUE):
  1. Running `npm install` (or `npm install -g fabulous-claude`) triggers the postinstall script without error
  2. After install, ~/.claude/settings.json contains a `spinnerVerbs` block with the cooking theme verbs
  3. Unrelated keys in ~/.claude/settings.json are untouched (non-destructive merge verified)
  4. Subsequent installs are idempotent — re-running postinstall does not corrupt settings
**Plans**: 2 plans in 2 waves

Plans:
- [x] 01-01-PLAN.md — Create package.json, plugin manifest, cooking theme data (Wave 1)
- [x] 01-02-PLAN.md — Implement postinstall script and verify delivery mechanism (Wave 2)

### Phase 2: Bundled Themes + Config
**Goal**: All three bundled themes exist as data files, custom themes are supported via config, and the active theme persists across sessions
**Depends on**: Phase 1
**Requirements**: THEME-01, THEME-02, THEME-03, CUSTOM-01, CUSTOM-02
**Success Criteria** (what must be TRUE):
  1. themes/cooking.json, themes/space.json, and themes/fantasy.json each contain at least 12 curated verbs
  2. ~/.claude/fabulous-claude/config.json is created on first install and tracks the active theme name
  3. User can add a custom theme to config.json and it is recognized alongside bundled themes
  4. Running set-theme.js with any valid theme name patches spinnerVerbs with that theme's word list
**Plans**: 2 plans in 2 waves

Plans:

**Wave 1**
- [x] 02-01-PLAN.md — Create themes/space.json and themes/fantasy.json with verb review checkpoint (Wave 1)

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 02-02-PLAN.md — Create scripts/set-theme.js and update scripts/postinstall.js for config-aware theme resolution (Wave 2)

Cross-cutting constraints:
- All scripts must remain plain CommonJS — no TypeScript, no build step
- settings.json writes must be non-destructive (preserve statusLine and all other keys)

### Phase 3: Slash Commands
**Goal**: Users can switch themes and list available themes from within a Claude Code session via slash commands, without manually editing any file
**Depends on**: Phase 2
**Requirements**: SWITCH-01, SWITCH-02
**Success Criteria** (what must be TRUE):
  1. Typing `/fabulous-claude:set-theme cooking` in Claude Code patches spinnerVerbs to the cooking word list and confirms success
  2. Typing `/fabulous-claude:set-theme <invalid-name>` returns a helpful error listing valid theme names instead of crashing
  3. Typing `/fabulous-claude:list-themes` shows all bundled themes plus any custom themes, with the active theme marked
**Plans**: 1 plan in 1 wave

Plans:
- [x] 03-01-PLAN.md — Create commands/set-theme.md, commands/list-themes.md, scripts/list-themes.js; update package.json files array (Wave 1)

### Phase 4: Polish + Publish
**Goal**: The package is published to npm, installable as a Claude Code plugin, and documented well enough that setup takes under 5 minutes
**Depends on**: Phase 3
**Requirements**: DIST-01, DIST-02, DOCS-01
**Success Criteria** (what must be TRUE):
  1. `npm pack --dry-run` confirms scripts/, themes/, commands/, and .claude-plugin/ are all included in the tarball (note: no skills/ directory)
  2. `npm install -g fabulous-claude` from npm registry installs the package and triggers postinstall correctly
  3. `claude plugin install fabulous-claude` installs the plugin and slash commands are available in Claude Code
  4. README documents one-command install, custom theme config format, and slash command usage — readable in under 5 minutes
**Plans**: 2 plans in 2 waves

Plans:

**Wave 1**
- [ ] 04-01-PLAN.md — Bump version to 1.0.0, fix package metadata, write README.md (Wave 1)

**Wave 2** *(blocked on Wave 1 completion)*
- [ ] 04-02-PLAN.md — npm pack gate, npm publish, post-publish end-to-end verification (Wave 2)

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Scaffold + Postinstall | 2/2 | Complete | 2026-05-17 |
| 2. Bundled Themes + Config | 2/2 | Complete | 2026-05-17 |
| 3. Slash Commands | 1/1 | Complete | 2026-05-17 |
| 4. Polish + Publish | 0/2 | Not started | - |
