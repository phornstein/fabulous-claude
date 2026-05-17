# Fabulous Claude

## What This Is

A Claude Code plugin that replaces the rotating thinking-status words (like "sussing", "cooking", "pondering") with user-defined themed word sets. Users choose from bundled themes (cooking, space/sci-fi, fantasy/RPG) or define custom themes, then switch between them via a config file or slash command. Published to npm so the entire Claude Code community can install and use it.

## Core Value

Users see their own words — not Claude's defaults — while waiting for a response.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] Intercept and replace Claude Code's thinking status words with words from the active theme
- [ ] Bundle built-in themes: cooking/culinary, space/sci-fi, fantasy/RPG
- [ ] Support user-defined custom themes with arbitrary word lists
- [ ] Theme configuration via a file (e.g. `~/.claude/status-themes.json` or project-level)
- [ ] Theme switching via a Claude Code slash command (e.g. `/status-theme cooking`)
- [ ] npm-publishable package with one-command install
- [ ] Clear README with installation, configuration, and usage instructions

### Out of Scope

- GUI/web theme editor — v1 is config-file based
- Theme marketplace or community sharing beyond what ships in the package — keep it simple
- Per-project theme overrides — single active theme for v1

## Context

- Claude Code displays rotating "thinking" words in its status bar while processing (e.g. "sussing", "cooking", "pondering"). The exact mechanism by which these words are surfaced — and whether they can be intercepted via hooks, settings, or a plugin API — is the primary technical unknown. Research is needed before planning.
- Target audience: Claude Code power users who want personality/fun in their workflow. Plugin must be discoverable and easy to install via npm.
- Claude Code has a hook system (PreToolUse, PostToolUse, Notification, etc.) and a slash-command plugin API. Whether either mechanism can intercept status-display text requires investigation.

## Constraints

- **Compatibility**: Must work within Claude Code's official extension/hook architecture — no binary patching or fragile terminal interception
- **Distribution**: npm package targeting macOS and Linux (where Claude Code runs)
- **Simplicity**: Setup must be achievable in under 5 minutes with a README

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Themed sets over single replacement | More fun, more replayable, matches the playful spirit of the original words | — Pending |
| Config file + slash command for switching | Config file for durable setup; slash command for quick switching mid-session | — Pending |
| npm distribution | Broadest reach for Claude Code users; standard install path | — Pending |
| Technical interception mechanism | Unknown — requires research into Claude Code plugin API | — Pending |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-05-17 after initialization*
