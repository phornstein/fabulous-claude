---
description: Switch the active Fabulous Claude spinner theme
argument-hint: <theme-name>
allowed-tools: Bash(node:*)
---

Switch the Fabulous Claude spinner theme to "$ARGUMENTS".

If no theme name was provided (empty $ARGUMENTS):
- Show usage: `/fabulous-claude:set-theme <theme-name>`
- Note that available themes can be listed with `/fabulous-claude:list-themes`
- Do not run the script

Otherwise, run:
!`node ${CLAUDE_PLUGIN_ROOT}/scripts/set-theme.js "$ARGUMENTS"`

If the script exited successfully:
- Tell the user: "Theme switched to '$ARGUMENTS'. Start a new Claude Code session to see your new spinner words."

If the script failed (error output present):
- Show the error message from the script output
- If the error mentions available themes, display them clearly
- Suggest: "Use `/fabulous-claude:list-themes` to see all available themes"
