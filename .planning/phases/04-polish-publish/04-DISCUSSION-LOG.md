# Phase 4: Polish + Publish - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-05-17
**Phase:** 4-polish-publish
**Areas discussed:** npm package identity, README content, Plugin manifest, Publish flow

---

## npm Package Identity

| Option | Description | Selected |
|--------|-------------|----------|
| fabulous-claude (unscoped) | Easier to install — `npm install -g fabulous-claude`. Public, anyone can find it. | ✓ |
| @phornstein/fabulous-claude (scoped) | Scoped to npm username. More namespaced but more to type. | |

**User's choice:** fabulous-claude (unscoped)
**Notes:** Name confirmed available on npm registry at time of discussion.

| Option | Description | Selected |
|--------|-------------|----------|
| 0.1.0 (already set) | Honest about pre-1.0 status. Easy to bump later. | |
| 1.0.0 | Signals stable and production-ready. | ✓ |

**User's choice:** 1.0.0

| Option | Description | Selected |
|--------|-------------|----------|
| https://github.com/phornstein/fabulous-claude | Matches git user name from commits. | ✓ |
| Set manually later | Leave placeholder. | |

**User's choice:** https://github.com/phornstein/fabulous-claude

| Option | Description | Selected |
|--------|-------------|----------|
| Yes — claude-code, plugin, spinner, themes | Helps discoverability on npmjs.com. | ✓ |
| No keywords | Keep package.json minimal. | |

**User's choice:** Add keywords: claude-code, plugin, spinner, themes

---

## README Content

| Option | Description | Selected |
|--------|-------------|----------|
| Get someone installed in under 5 min | Lead with install, quick demo, slash commands. | ✓ |
| Full reference doc | Comprehensive with all options and troubleshooting. | |

**User's choice:** Fast time-to-value — install first

| Option | Description | Selected |
|--------|-------------|----------|
| Yes — ASCII/text demo | Show spinner words in context, before/after style. | ✓ |
| No demo | Text description only. | |

**User's choice:** ASCII/text demo (no GIF needed)

| Option | Description | Selected |
|--------|-------------|----------|
| Config snippet + one example | config.json format with 3-verb example. | ✓ |
| Full custom theme reference | All fields, validation, edge cases. | |
| Just mention it exists | One sentence + link. | |

**User's choice:** Config snippet + one example

---

## Plugin Manifest

| Option | Description | Selected |
|--------|-------------|----------|
| Keep minimal | Current fields sufficient for claude plugin install. | ✓ |
| Add optional fields | homepage, keywords, icon URL if spec supports them. | |

**User's choice:** Keep minimal for v1

| Option | Description | Selected |
|--------|-------------|----------|
| Keep in sync (both 1.0.0) | Single version to update. | ✓ |
| They can diverge | npm and plugin versions are independent. | |

**User's choice:** Sync versions — both 1.0.0

---

## Publish Flow

| Option | Description | Selected |
|--------|-------------|----------|
| End at npm publish + verify install from registry | Full end-to-end done condition. | ✓ |
| End at npm publish | Publish is the goal; registry install is manual. | |

**User's choice:** Full end-to-end — publish + verify install from live registry

| Option | Description | Selected |
|--------|-------------|----------|
| Yes — dry-run gate in the plan | npm pack --dry-run before npm publish. | ✓ |
| No — just publish directly | Faster but no safety net. | |

**User's choice:** Include dry-run gate

| Option | Description | Selected |
|--------|-------------|----------|
| I run npm publish manually | Plan prepares everything, user publishes. | |
| Claude executes npm publish | Requires npm credentials in environment. | ✓ |

**User's choice:** Claude executes npm publish

---

## Claude's Discretion

- README tone and exact wording — fun and concise, matching the plugin's playful spirit
- Whether to include a Themes section listing all 4 bundled themes with sample verbs
- Ordering of README sections (user wants fast time-to-value, so install comes first)

## Deferred Ideas

None — discussion stayed within phase scope.
