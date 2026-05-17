---
description: List all available Fabulous Claude themes
allowed-tools: Bash(node:*)
---

Show all available Fabulous Claude spinner themes and indicate which is currently active.

Run: !`node ${CLAUDE_PLUGIN_ROOT}/scripts/list-themes.js`

Parse the JSON output (a `{ themes, activeTheme }` object) and present a formatted table:

## Fabulous Claude Themes

| Theme | Type | Verbs | Status |
|-------|------|-------|--------|
| cooking | bundled | N | [active] |
| space | bundled | N | |
| fantasy | bundled | N | |
| (custom themes from `customThemes`, if any) | | | |

Mark the theme whose `active` field is `true` with `[active]` in the Status column.

If a custom theme exists in the output, include it with type = "custom".

Add: "Use `/fabulous-claude:set-theme <theme-name>` to switch themes."

If the script fails or config.json does not exist:
- Show all three bundled themes (cooking, space, fantasy) without an active marker
- Note: "No active theme configured — run `npm install` or `node scripts/postinstall.js` to initialize."
