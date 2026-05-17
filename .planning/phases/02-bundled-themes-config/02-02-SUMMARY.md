---
plan: 02-02
phase: 02-bundled-themes-config
status: complete
completed: 2026-05-17
requirements_addressed:
  - THEME-01
  - CUSTOM-01
  - CUSTOM-02
---

# Plan 02-02: Create scripts/set-theme.js and update scripts/postinstall.js

## What Was Built

### scripts/set-theme.js (new)

Standalone CommonJS theme-switcher script invoked by Phase 3 slash commands as `node scripts/set-theme.js <theme-name>`. Self-contained — no shared lib dependencies, only Node.js built-ins.

Key behaviors:
- Resolves bundled themes (`themes/{name}.json`) first, then custom themes from `config.customThemes`
- Patches `~/.claude/settings.json` spinnerVerbs atomically (same pattern as postinstall.js)
- Updates `config.active` in `~/.claude/fabulous-claude/config.json` atomically
- Exit 0 on success; exit 1 with helpful stderr on unknown theme or missing arg
- `BUNDLED_THEMES = ['cooking', 'space', 'fantasy']` hardcoded exactly once

### scripts/postinstall.js (updated)

Minimal diff to fix the idempotency gap (Phase 1 Pitfall 6):
- Replaced `loadThemeVerbs(DEFAULT_THEME)` with `resolveTheme(config.active, config)` in `main()`
- Added `resolveTheme()` function (checks bundled themes first, then custom)
- `main()` now reads `config.json` at startup; falls back to DEFAULT_THEME if absent

## Key Files

- `scripts/set-theme.js` — created (107 lines), fully self-contained
- `scripts/postinstall.js` — updated (minimal diff, ~28 lines changed)

## Verification

All 18 static checks passed on `set-theme.js`.
All 10 static checks passed on updated `postinstall.js`.

End-to-end suite (all 7 checks passed):
1. ✓ Syntax: `node --check` exits 0 for both files
2. ✓ All bundled themes switch correctly (cooking, space, fantasy)
3. ✓ Unknown theme: exit 1, stderr lists available themes
4. ✓ No args: exit 1, stderr shows usage
5. ✓ `config.active` updated after switch (`space` confirmed)
6. ✓ `settings.json` spinnerVerbs updated (`scanning` confirmed as verbs[0])
7. ✓ Idempotency: `npm install` after `set-theme.js space` keeps space verbs (not reset to cooking)
8. ✓ Custom theme: added to `config.customThemes`, switched via `set-theme.js`, verbs reflected in settings.json

## Self-Check: PASSED

All must-haves satisfied:
- ✓ scripts/set-theme.js exists and switches active theme end-to-end
- ✓ set-theme.js patches settings.json with correct verbs for any valid bundled theme
- ✓ set-theme.js updates config.active in config.json after successful switch
- ✓ set-theme.js resolves custom themes from config.customThemes alongside bundled themes
- ✓ set-theme.js exits 1 with helpful stderr when given unknown theme name
- ✓ scripts/postinstall.js reads config.active instead of hardcoding cooking
- ✓ Theme switched via set-theme.js survives subsequent npm install (idempotency gap closed)

Requirements addressed: THEME-01, CUSTOM-01, CUSTOM-02

## Commits

- `feat(02-02): create scripts/set-theme.js — theme switcher script`
- `fix(02-02): postinstall reads config.active instead of hardcoding cooking`
