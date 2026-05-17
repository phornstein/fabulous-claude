# Phase 4: Polish + Publish - Context

**Gathered:** 2026-05-17
**Status:** Ready for planning

<domain>
## Phase Boundary

Get the fabulous-claude package onto npm under the `fabulous-claude` name (unscoped), update all package metadata, write a README that gets someone installed and using it in under 5 minutes, sync plugin.json version, and verify the full install path from npm registry end-to-end.

</domain>

<decisions>
## Implementation Decisions

### npm Package Identity
- **D-01:** Publish as `fabulous-claude` — unscoped, the name is available on npm.
- **D-02:** Bump version to `1.0.0` in both `package.json` and `.claude-plugin/plugin.json`. Both files must stay in sync.
- **D-03:** Fix repo URL placeholder — set to `https://github.com/phornstein/fabulous-claude`.
- **D-04:** Add keywords to `package.json`: `["claude-code", "plugin", "spinner", "themes"]`.

### README Content
- **D-05:** Primary goal: get someone installed and using it in under 5 minutes. Lead with the install command, not background.
- **D-06:** Include an ASCII/text demo showing the spinner words in context (before/after style). No GIF required.
- **D-07:** Document custom themes with the config.json snippet format + one concrete 3-verb example. Not exhaustive — just enough to get started.
- **D-08:** Required sections: install, what it does (with demo), slash commands reference, custom themes snippet. Keep it tight.

### Plugin Manifest
- **D-09:** Keep `plugin.json` minimal — current fields (name, description, version, author) are sufficient for `claude plugin install`. No marketplace extras for v1.
- **D-10:** Sync `plugin.json` version to `1.0.0` alongside `package.json`.

### Publish Flow
- **D-11:** Plan includes `npm pack --dry-run` verification step before `npm publish`. Gate must pass before publish proceeds.
- **D-12:** Claude executes `npm publish` — user has npm credentials configured. Phase is not complete until publish succeeds.
- **D-13:** Post-publish verification: run `npm install -g fabulous-claude` from the live registry and confirm postinstall ran and `spinnerVerbs` is set in `~/.claude/settings.json`. This is the phase's true done condition.
- **D-14:** Note the ROADMAP success criterion mentions `skills/` in the tarball — there is no `skills/` directory. This is a stale reference from an earlier design; ignore it. Current `files` array is correct.

### Claude's Discretion
- README tone and exact wording — keep it fun and concise, matching the playful spirit of the plugin.
- Whether to add a `## Themes` section listing all 4 bundled themes with sample verbs — reasonable to include.
- Ordering of README sections — user wants fast time-to-value, so install first.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project Planning
- `.planning/ROADMAP.md` — Phase 4 success criteria and requirements (DIST-01, DIST-02, DOCS-01)
- `.planning/REQUIREMENTS.md` — Full requirement definitions for DIST-01, DIST-02, DOCS-01

### Current Package State
- `package.json` — Current metadata; needs version bump, repo URL fix, keywords added
- `.claude-plugin/plugin.json` — Plugin manifest; needs version bump to match package.json

### Existing Implementation (README must document these accurately)
- `scripts/postinstall.js` — What runs on `npm install`; README install section must match its behavior
- `scripts/set-theme.js` — Entry point for `/fabulous-claude:set-theme`; README slash commands section
- `scripts/list-themes.js` — Entry point for `/fabulous-claude:list-themes`; README slash commands section
- `commands/set-theme.md` — Slash command definition
- `commands/list-themes.md` — Slash command definition
- `themes/` — 4 bundled themes: cooking, fantasy, ranger, space

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `npm pack --dry-run` already passes: 11 files, all scripts/themes/commands/plugin included. No new `files` entries needed.
- 4 bundled themes exist: cooking (14 verbs), space (15 verbs), fantasy (15 verbs), ranger (14 verbs)
- postinstall.js default theme is `ranger` — README must document this as the initial experience

### Established Patterns
- Plain CommonJS, no build step — no compilation or bundling before publish
- Non-destructive settings.json merge — a key selling point worth mentioning in README

### Integration Points
- `~/.claude/fabulous-claude/config.json` — where custom themes go; README custom themes section must document this path
- `CLAUDE_PLUGIN_ROOT` — how slash commands find scripts; only relevant if documenting the plugin internals (not needed in user-facing README)

</code_context>

<specifics>
## Specific Ideas

- README demo should show the before (Claude's default words like "thinking", "pondering") vs after (ranger/cooking/space words)
- The 5-minute setup goal is non-negotiable — README must be scannable, not an essay

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 4-Polish + Publish*
*Context gathered: 2026-05-17*
