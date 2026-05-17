# Fabulous Claude — Project Guide

## What This Is

A Claude Code plugin that replaces the rotating thinking-status words with user-defined themed word sets. Published to npm and installable as a Claude Code plugin.

## Core Mechanism

`spinnerVerbs` in `~/.claude/settings.json` is the official API for customizing thinking-spinner words:
```json
{ "spinnerVerbs": { "mode": "replace", "verbs": ["braising", "simmering", ...] } }
```
Plugin manifests **cannot** inject `spinnerVerbs` directly (silently ignored). The plugin uses a `postinstall` npm script to patch `~/.claude/settings.json`.

## Key Technical Facts

- **Stack**: Plain CommonJS JS + Markdown. No build step, no TypeScript, no compilation.
- **Config**: `~/.claude/fabulous-claude/config.json` tracks the active theme
- **Theme switching**: SKILL.md slash commands invoke a bundled Node.js script
- **settings.json merge**: Must be non-destructive — never overwrite unrelated keys
- **GSD statusLine conflict**: This user's `~/.claude/settings.json` already has a `statusLine` entry. Postinstall must preserve it.

## Roadmap

| Phase | Goal | Status |
|-------|------|--------|
| 1: Scaffold + Postinstall | Prove `spinnerVerbs` write works end-to-end | Not started |
| 2: Bundled Themes + Config | Ship cooking, space, fantasy + custom theme support | Not started |
| 3: Slash Commands | `/fabulous-claude:set-theme` and `/fabulous-claude:list-themes` | Not started |
| 4: Polish + Publish | npm + Claude Code plugin marketplace, README | Not started |

## GSD Workflow

This project uses the GSD (Get Shit Done) planning framework.

- **Planning docs**: `.planning/` — contains PROJECT.md, REQUIREMENTS.md, ROADMAP.md
- **Next step**: `/gsd-discuss-phase 1` or `/gsd-plan-phase 1`
- **Check status**: `/gsd-progress`
- **YOLO mode**: Plans execute automatically without step-by-step confirmation

## Open Questions (Phase 1 must answer)

1. Does `spinnerVerbs` take effect immediately or requires session restart?
2. What is the minimum Claude Code version that supports `spinnerVerbs`?
3. What happens with an empty `verbs` array?
